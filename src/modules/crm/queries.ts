import type { SupabaseClient } from "@supabase/supabase-js";
import type { CrmPriority, CrmStatus } from "./types";

export type BoardRow = {
  id: string; customerId: string; name: string; email: string | null; status: CrmStatus; priority: CrmPriority; summary: string; nextAction: string;
  lastSubject: string; lastEmailAt: string | null; awaitingSince: string | null; threadId: string | null; manualLock: boolean; needsVerification: boolean;
  quoteRequested: boolean; confirmed: boolean;
};
export type Filters = { q?: string; status?: CrmStatus; priority?: CrmPriority; from?: string; to?: string };

/** Schede del CRM. `db` è il client dell'utente: la RLS esclude altre organizzazioni e caselle riservate. */
export async function listBoard(db: SupabaseClient, orgId: string, f: Filters): Promise<BoardRow[]> {
  let q = db.from("crm_relationships").select("id, customer_id, status, priority, summary, next_action, last_subject, last_email_at, awaiting_since, last_thread_id, manual_lock, needs_verification, quote_requested, confirmed")
    .eq("organization_id", orgId).order("last_email_at", { ascending: false, nullsFirst: false }).limit(500);
  if (f.status) q = q.eq("status", f.status);
  if (f.priority) q = q.eq("priority", f.priority);
  if (f.from) q = q.gte("last_email_at", `${f.from}T00:00:00+01:00`);
  if (f.to) q = q.lte("last_email_at", `${f.to}T23:59:59+01:00`);
  const { data } = await q;
  const rels = data ?? [];
  if (!rels.length) return [];
  const { data: cs } = await db.from("customers").select("id, name, email").eq("organization_id", orgId).is("deleted_at", null).is("archived_at", null).in("id", rels.map((r) => r.customer_id as string));
  const byId = new Map((cs ?? []).map((c) => [c.id as string, c]));
  const term = (f.q ?? "").trim().toLowerCase();
  return rels.flatMap((r) => {
    const c = byId.get(r.customer_id as string);
    if (!c) return [];
    const row: BoardRow = { id: r.id as string, customerId: r.customer_id as string, name: c.name as string, email: (c.email as string | null) ?? null, status: r.status as CrmStatus, priority: r.priority as CrmPriority,
      summary: r.summary as string, nextAction: r.next_action as string, lastSubject: r.last_subject as string, lastEmailAt: r.last_email_at as string | null, awaitingSince: r.awaiting_since as string | null,
      threadId: r.last_thread_id as string | null, manualLock: r.manual_lock as boolean, needsVerification: r.needs_verification as boolean, quoteRequested: r.quote_requested as boolean, confirmed: r.confirmed as boolean };
    if (term && !`${row.name} ${row.email ?? ""} ${row.lastSubject} ${row.summary}`.toLowerCase().includes(term)) return [];
    return [row];
  });
}
export async function listReviews(db: SupabaseClient, orgId: string) {
  const { data } = await db.from("crm_review_items").select("id, kind, note, thread_id, created_at, email_threads(subject)").eq("organization_id", orgId).eq("status", "open").order("created_at", { ascending: false }).limit(20);
  return (data ?? []).map((r) => ({ id: r.id as string, kind: r.kind as "identity" | "classification", note: r.note as string, threadId: r.thread_id as string, createdAt: r.created_at as string,
    subject: ((Array.isArray(r.email_threads) ? r.email_threads[0] : r.email_threads) as { subject: string } | null)?.subject ?? "" }));
}
