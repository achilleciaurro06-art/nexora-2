import "server-only";
import { createAdminClient } from "@/server/supabase/admin";
import { addrsFromJson } from "@/modules/email/addresses";
import { counterparties, decideLink, type MatchRow } from "@/modules/email/matching";
import { applyConfidence, classifyWithAi, type Classification } from "./classify";
import { applyMail, applyOverdue, createsCustomerCard, emptyRel, type MailEvent, type Rel } from "./engine";
import { ruleClassify } from "./rules";
import type { CrmCategory, CrmPriority, CrmStatus } from "./types";
import { NON_CUSTOMER } from "./types";

const admin = () => createAdminClient();
export const DEFAULT_FOLLOW_UP_DAYS = 3;
export const BACKLOG_DAYS = 60;          // storico iniziale: solo gli ultimi 60 giorni (il resto non si analizza)
export const MAX_AI_PER_RUN = 15;        // tetto di chiamate AI per esecuzione: contiene i costi sul primo caricamento

type RelRow = {
  id: string; status: CrmStatus; priority: CrmPriority; summary: string; next_action: string; last_email_at: string | null; last_inbound_at: string | null;
  last_outbound_at: string | null; awaiting_since: string | null; quote_requested: boolean; confirmed: boolean; manual_lock: boolean; needs_verification: boolean;
};
const toRel = (r: RelRow): Rel => ({ status: r.status, priority: r.priority, summary: r.summary, nextAction: r.next_action, lastEmailAt: r.last_email_at, lastInboundAt: r.last_inbound_at,
  lastOutboundAt: r.last_outbound_at, awaitingSince: r.awaiting_since, quoteRequested: r.quote_requested, confirmed: r.confirmed, manualLock: r.manual_lock, needsVerification: r.needs_verification });

export async function followUpDays(orgId: string): Promise<number> {
  const { data } = await admin().from("crm_settings").select("follow_up_days").eq("organization_id", orgId).maybeSingle();
  return (data?.follow_up_days as number | undefined) ?? DEFAULT_FOLLOW_UP_DAYS;
}
/** Chi risulta autore delle chiamate AI automatiche: il titolare dell'organizzazione (l'AI usa la quota dell'organizzazione). */
async function orgOwner(orgId: string): Promise<string | null> {
  const { data } = await admin().from("memberships").select("user_id").eq("organization_id", orgId).eq("role", "owner").limit(1).maybeSingle();
  return (data?.user_id as string | undefined) ?? null;
}
async function matchRows(orgId: string, addresses: string[]): Promise<MatchRow[]> {
  if (!addresses.length) return [];
  const { data } = await admin().rpc("email_match_addresses", { p_org: orgId, p_addresses: addresses.slice(0, 50) });
  return (data ?? []) as MatchRow[];
}
const local = (a: string) => (a.split("@")[0] ?? a).replace(/[._-]+/g, " ").trim();

export type RunSummary = { processed: number; ai: number; rules: number; cards: number; reviews: number; overdue: number; quotaStopped: boolean; error?: string };

type Msg = { id: string; organization_id: string; account_id: string; thread_id: string; direction: "inbound" | "outbound"; from_address: string; from_name: string | null; to_addrs: unknown; cc_addrs: unknown; subject: string; body_text: string | null; message_at: string; has_attachments: boolean };

async function resolveCustomer(m: Msg, own: string, cat: CrmCategory, lowConf: boolean, sum: RunSummary): Promise<string | null> {
  const db = admin();
  const { data: t } = await db.from("email_threads").select("customer_id, link_status").eq("id", m.thread_id).maybeSingle();
  if (t?.customer_id) return t.customer_id as string;                       // già collegata (da una persona o in modo certo)
  const to = addrsFromJson(m.to_addrs), cc = addrsFromJson(m.cc_addrs);
  const parties = counterparties({ direction: m.direction, from: { address: m.from_address, name: m.from_name ?? undefined }, to, cc }, [own]);
  const d = decideLink(await matchRows(m.organization_id, parties));
  if (d.status === "auto") {
    await db.from("email_threads").update({ customer_id: d.customerId, contact_id: d.contactId, link_status: "auto", link_candidates: [] }).eq("id", m.thread_id).eq("organization_id", m.organization_id);
    return d.customerId;
  }
  if (d.status === "suggested") {                                          // identità ambigua: mai fusione automatica
    await db.from("email_threads").update({ link_status: "suggested", link_candidates: d.candidates }).eq("id", m.thread_id).eq("organization_id", m.organization_id);
    const r = await db.from("crm_review_items").insert({ organization_id: m.organization_id, account_id: m.account_id, thread_id: m.thread_id, message_id: m.id, kind: "identity", candidates: d.candidates, note: "Più clienti possibili: scegli quello giusto" });
    if (!r.error) sum.reviews++;
    return null;
  }
  // nessun cliente: nuovo contatto SOLO per posta ricevuta, di categoria da cliente e classificata con sicurezza
  if (m.direction !== "inbound" || lowConf || cat === "other" || !createsCustomerCard(cat) || parties.length === 0) {
    if (m.direction === "inbound" && (lowConf || cat === "other") && !NON_CUSTOMER.has(cat)) {
      const r = await db.from("crm_review_items").insert({ organization_id: m.organization_id, account_id: m.account_id, thread_id: m.thread_id, message_id: m.id, kind: "classification", note: "Classificazione incerta: controlla il mittente" });
      if (!r.error) sum.reviews++;
    }
    return null;
  }
  const addr = parties[0]!.toLowerCase();
  const name = (m.from_address.toLowerCase() === addr && m.from_name?.trim()) || local(addr) || addr;
  const c = await db.from("customers").insert({ organization_id: m.organization_id, name: name.slice(0, 200), email: addr, status: "lead", notes: "Creato automaticamente dal CRM email" }).select("id").single();
  if (c.error) return null;
  await db.from("customer_contacts").insert({ organization_id: m.organization_id, customer_id: c.data.id, full_name: name.slice(0, 200), email: addr });
  await db.from("email_threads").update({ customer_id: c.data.id, link_status: "auto", link_candidates: [] }).eq("id", m.thread_id).eq("organization_id", m.organization_id);
  sum.cards++;
  return c.data.id as string;
}

async function saveRelationship(m: Msg, customerId: string, ev: MailEvent) {
  const db = admin();
  const { data: row } = await db.from("crm_relationships").select("*").eq("organization_id", m.organization_id).eq("customer_id", customerId).maybeSingle();
  const prev = row ? toRel(row as RelRow) : emptyRel();
  const res = applyMail(prev, ev);
  const { rel } = res;
  const body = { organization_id: m.organization_id, customer_id: customerId, account_id: m.account_id, status: rel.status, priority: rel.priority, summary: rel.summary, next_action: rel.nextAction,
    last_thread_id: m.thread_id, last_subject: m.subject.slice(0, 998), last_email_at: rel.lastEmailAt, last_inbound_at: rel.lastInboundAt, last_outbound_at: rel.lastOutboundAt, awaiting_since: rel.awaitingSince,
    quote_requested: rel.quoteRequested, confirmed: rel.confirmed, needs_verification: rel.needsVerification, updated_at: new Date().toISOString(),
    ...(res.changed || !row ? { status_changed_at: new Date().toISOString() } : {}) };
  await db.from("crm_relationships").upsert(body, { onConflict: "organization_id,customer_id" });
  if (res.changed || !row) {
    await db.from("crm_status_log").insert({ organization_id: m.organization_id, customer_id: customerId, from_status: row ? prev.status : null, to_status: rel.status, origin: "auto", reason: res.reason || "Nuova scheda", message_id: m.id });
  }
}

/** Elabora i messaggi nuovi di un'organizzazione. Idempotente: l'analisi di un messaggio si registra UNA volta (chiave unica), anche con esecuzioni simultanee. */
export async function processOrg(orgId: string, opts: { userId?: string | null; maxAi?: number; sinceDays?: number; limit?: number } = {}): Promise<RunSummary> {
  const db = admin();
  const sum: RunSummary = { processed: 0, ai: 0, rules: 0, cards: 0, reviews: 0, overdue: 0, quotaStopped: false };
  const userId = opts.userId ?? (await orgOwner(orgId));
  if (!userId) return { ...sum, error: "Organizzazione senza titolare" };
  const maxAi = opts.maxAi ?? MAX_AI_PER_RUN;
  const since = new Date(Date.now() - (opts.sinceDays ?? BACKLOG_DAYS) * 86_400_000).toISOString();
  const { data: ids } = await db.rpc("crm_unprocessed_messages", { p_org: orgId, p_since: since, p_limit: opts.limit ?? 40 });
  const idList = ((ids ?? []) as { id: string }[]).map((r) => r.id);
  if (idList.length) {
    const { data: msgs } = await db.from("email_messages").select("id, organization_id, account_id, thread_id, direction, from_address, from_name, to_addrs, cc_addrs, subject, body_text, message_at, has_attachments").in("id", idList).order("message_at", { ascending: true });
    const accounts = new Map<string, string>();
    for (const m of (msgs ?? []) as Msg[]) {
      if (!accounts.has(m.account_id)) accounts.set(m.account_id, ((await db.from("email_accounts").select("address").eq("id", m.account_id).single()).data?.address as string) ?? "");
      const own = accounts.get(m.account_id) ?? "";
      const body = m.body_text ?? "";
      let cls: { category: CrmCategory; confidence: number; reason: string; summary: string; needsReply: boolean; urgency: "low" | "normal" | "high"; isQuoteRequest: boolean; isConfirmation: boolean; isQuoteSent: boolean; nextAction: string; source: "rule" | "ai"; low: boolean } | null = null;
      const rule = ruleClassify({ fromAddress: m.from_address, subject: m.subject, body, direction: m.direction });
      if (rule) { cls = { ...rule, summary: "", needsReply: false, urgency: "low", isQuoteRequest: false, isConfirmation: false, isQuoteSent: false, nextAction: "", source: "rule", low: false }; sum.rules++; }
      else {
        if (sum.ai >= maxAi || sum.quotaStopped) continue;                // resta in coda per la prossima esecuzione (nessuna chiamata)
        const { data: prior } = await db.from("crm_message_analysis").select("summary").eq("organization_id", orgId).eq("thread_id", m.thread_id).order("created_at", { ascending: false }).limit(3);
        const previousSummary = ((prior ?? []).find((p) => p.summary)?.summary as string | undefined) ?? "";
        const { data: att } = m.has_attachments ? await db.from("email_attachments").select("filename").eq("message_id", m.id).limit(5) : { data: [] as { filename: string }[] };
        const r = await classifyWithAi({ orgId, userId, direction: m.direction, fromName: m.from_name, fromAddress: m.from_address, to: addrsFromJson(m.to_addrs).map((a) => a.address).join(", "), subject: m.subject, body,
          attachmentNames: (att ?? []).map((a) => a.filename as string), context: { previousSummary, recent: [] } }, `crm:${m.id}`);
        if (!r.ok) { if (r.quota) sum.quotaStopped = true; continue; }   // nessuna analisi registrata → verrà ritentata
        sum.ai++;
        const c: Classification = r.c; const ac = applyConfidence(c);
        cls = { category: ac.category, confidence: c.confidence, reason: ac.lowConfidence ? `Confidenza bassa (${c.confidence.toFixed(2)}): ${c.reason}` : c.reason, summary: c.summary, needsReply: c.needs_reply, urgency: c.urgency,
          isQuoteRequest: !ac.lowConfidence && c.is_quote_request, isConfirmation: !ac.lowConfidence && c.is_confirmation, isQuoteSent: m.direction === "outbound" && c.is_quote_sent, nextAction: c.next_action, source: "ai", low: ac.lowConfidence };
      }
      // chiave unica sul messaggio: se un'altra esecuzione l'ha già registrato, si salta
      const ins = await db.from("crm_message_analysis").insert({ organization_id: orgId, account_id: m.account_id, message_id: m.id, thread_id: m.thread_id, category: cls.category, confidence: cls.confidence, reason: cls.reason.slice(0, 400),
        summary: cls.summary.slice(0, 800), needs_reply: cls.needsReply, urgency: cls.urgency, is_quote_request: cls.isQuoteRequest, is_confirmation: cls.isConfirmation, is_quote_sent: cls.isQuoteSent, source: cls.source });
      if (ins.error) continue;
      sum.processed++;
      if (cls.source === "rule" && m.direction === "inbound") continue;
      if (m.direction === "inbound" && NON_CUSTOMER.has(cls.category)) continue; // fornitori, collaboratori, newsletter, spam…: nessuna scheda cliente
      const cust = await resolveCustomer(m, own, cls.category, cls.low, sum);
      if (!cust) continue;
      const { data: cu } = await db.from("customers").select("archived_at, deleted_at").eq("id", cust).eq("organization_id", orgId).single();
      if (cu?.archived_at || cu?.deleted_at) continue;
      await saveRelationship(m, cust, { direction: m.direction, at: m.message_at, category: cls.category, needsReply: cls.needsReply, urgency: cls.urgency, isQuoteRequest: cls.isQuoteRequest,
        isConfirmation: cls.isConfirmation, isQuoteSent: cls.isQuoteSent, summary: cls.summary || undefined, nextAction: cls.nextAction || undefined });
    }
  }
  sum.overdue = await sweepOverdue(orgId);
  return sum;
}

/** Passaggio a «Da ricontattare» dopo N giorni di calendario senza risposta. Nessuna AI: solo date. */
export async function sweepOverdue(orgId: string, now = new Date()): Promise<number> {
  const db = admin();
  const days = await followUpDays(orgId);
  const { data } = await db.from("crm_relationships").select("*").eq("organization_id", orgId).eq("status", "awaiting_reply").not("awaiting_since", "is", null).limit(500);
  let n = 0;
  for (const r of (data ?? []) as (RelRow & { customer_id: string })[]) {
    const res = applyOverdue(toRel(r), now.toISOString(), days);
    if (!res.changed) continue;
    const u = await db.from("crm_relationships").update({ status: res.rel.status, status_changed_at: now.toISOString(), updated_at: now.toISOString() }).eq("id", r.id).eq("status", "awaiting_reply");
    if (u.error) continue;
    await db.from("crm_status_log").insert({ organization_id: orgId, customer_id: r.customer_id, from_status: "awaiting_reply", to_status: "to_recontact", origin: "auto", reason: res.reason });
    n++;
  }
  return n;
}

/** Elaborazione di tutte le organizzazioni con posta collegata (pianificazione). */
export async function processAllOrgs(budgetMs: number): Promise<{ orgs: number; processed: number }> {
  const { data } = await admin().rpc("crm_orgs_with_mail");
  const start = Date.now();
  let orgs = 0, processed = 0;
  for (const o of (data ?? []) as { organization_id: string }[]) {
    if (Date.now() - start > budgetMs) break;
    const r = await processOrg(o.organization_id);
    orgs++; processed += r.processed;
  }
  return { orgs, processed };
}
