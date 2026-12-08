import Link from "next/link";
import { AlertTriangle, Clock, FileText, Mail, RefreshCw, Repeat, Sparkles } from "lucide-react";
import { requireContext } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";
import { can } from "@/server/auth/permissions";
import { Alert, Card, EmptyState, PageHeader, Table } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusChip, type Tone } from "@/components/ui/status-chip";
import { fmtDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { listBoard, listReviews, type BoardRow } from "@/modules/crm/queries";
import { followUpDays } from "@/modules/crm/pipeline";
import { calendarDaysBetween, delayDays } from "@/modules/crm/engine";
import { NON_CUSTOMER, PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, type CrmCategory, type CrmPriority, type CrmStatus } from "@/modules/crm/types";
import { refreshCrmAction, resolveReviewAction, setFollowUpDaysAction } from "@/modules/crm/actions";
import { StatusSelect } from "@/modules/crm/ui/status-select";
import { AutoRefresh } from "@/modules/crm/ui/auto-refresh";
import { fmtDateTime } from "@/lib/datetime";

export const metadata = { title: "Controllo clienti" };
type SP = { vista?: string; q?: string; stato?: string; priorita?: string; da?: string; a?: string };
const isStale = (iso: string | null) => !iso || Date.now() - new Date(iso).getTime() > 5 * 60_000;
const isoDay = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

const STATUS_TONE: Record<CrmStatus, Tone> = { to_handle: "warning", quote_to_prepare: "progress", awaiting_reply: "info", to_recontact: "danger", contacted: "progress", done: "success" };
const PRIO_TONE: Record<CrmPriority, Tone> = { low: "neutral", normal: "info", high: "warning" };

function Card1({ r, now, days, canWrite }: { r: BoardRow; now: string; days: number; canWrite: boolean }) {
  const late = delayDays(r, now, days);
  const waiting = r.awaitingSince ? calendarDaysBetween(r.awaitingSince, now) : 0;
  return (
    <li data-testid="crm-card" data-status={r.status} data-customer={r.customerId} className="nx-card rounded-lg border border-line bg-card p-3 text-sm shadow-card">
      <div className="flex items-start justify-between gap-2">
        <Link href={`/clienti/${r.customerId}`} className="min-w-0 break-words text-base font-bold leading-snug text-foreground hover:underline">{r.name}</Link>
        <StatusChip tone={PRIO_TONE[r.priority]} className="shrink-0">{PRIORITY_LABEL[r.priority]}</StatusChip>
      </div>
      {r.email && <p className="break-all text-xs text-muted">{r.email}</p>}
      {r.lastSubject && <p className="mt-1.5 line-clamp-2 break-words font-medium text-foreground">{r.lastSubject}</p>}
      {r.summary && <p className="nx-surface-ai mt-1.5 rounded-md p-2 text-xs"><Sparkles className="mr-1 inline size-3" aria-hidden />{r.summary}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <StatusChip tone={STATUS_TONE[r.status]} round>{STATUS_LABEL[r.status]}</StatusChip>
        {r.quoteRequested && r.status === "quote_to_prepare" && <StatusChip tone="progress" icon={FileText} round>Preventivo richiesto</StatusChip>}
        {r.confirmed && <StatusChip tone="success" round>Confermato</StatusChip>}
        {r.needsVerification && <StatusChip tone="warning" icon={AlertTriangle} round data-testid="crm-verify">Da verificare</StatusChip>}
        {(r.status === "awaiting_reply" || r.status === "to_recontact") && r.awaitingSince && (
          <StatusChip tone={late > 0 ? "danger" : "info"} icon={Clock} round data-testid="crm-delay">{late > 0 ? `In ritardo di ${late} g (${waiting} g senza risposta)` : `${waiting} g senza risposta`}</StatusChip>
        )}
      </div>
      {r.nextAction && <p className="mt-2 text-xs"><span className="font-semibold text-foreground">Prossima azione:</span> {r.nextAction}</p>}
      <p className="mt-1 text-xs text-muted">Ultima email: {r.lastEmailAt ? fmtDate(r.lastEmailAt) : "—"}</p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {r.threadId && <Link href={`/email/${r.threadId}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1")}><Mail className="size-3.5" />Conversazione</Link>}
        {canWrite && <Link href={`/preventivi/nuovo?cliente=${r.customerId}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1")}><FileText className="size-3.5" />Preventivo</Link>}
        {canWrite && <Link href={`/followup/nuovo?cliente=${r.customerId}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1")}><Repeat className="size-3.5" />Follow-up</Link>}
      </div>
      {canWrite && <div className="mt-2"><StatusSelect customerId={r.customerId} status={r.status} locked={r.manualLock} /></div>}
    </li>
  );
}

export default async function ControlloClientiPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await requireContext();
  const db = await createClient();
  const orgId = ctx.org.organizationId;
  const canWrite = can(ctx.org.role, "data:write");
  const status = STATUSES.find((s) => s === sp.stato);
  const priority = PRIORITIES.find((p) => p === sp.priorita);
  const f = { q: (sp.q ?? "").slice(0, 80), status, priority, from: isoDay(sp.da), to: isoDay(sp.a) };
  const [rows, reviews, days] = await Promise.all([listBoard(db, orgId, f), listReviews(db, orgId), followUpDays(orgId)]);
  const [{ data: accs }, { data: lastMsg }, { count: totalMsgs }, { data: cats }] = await Promise.all([
    db.from("email_accounts").select("last_sync_at, status").eq("organization_id", orgId).is("disconnected_at", null),
    db.from("email_messages").select("message_at").eq("organization_id", orgId).eq("direction", "inbound").order("message_at", { ascending: false }).limit(1),
    db.from("email_messages").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
    db.from("crm_message_analysis").select("category").eq("organization_id", orgId).limit(2000),
  ]);
  const analyzed = (cats ?? []).length;
  const ignored = (cats ?? []).filter((c) => NON_CUSTOMER.has(c.category as CrmCategory)).length;
  const connected = (accs ?? []).length > 0;
  const lastSync = (accs ?? []).map((a) => a.last_sync_at as string | null).filter(Boolean).sort().pop() ?? null;
  const lastMail = (lastMsg?.[0]?.message_at as string | undefined) ?? null;
  const stale = (accs ?? []).length > 0 && isStale(lastSync);
  const list = sp.vista === "elenco";
  const now = new Date().toISOString();
  const cols = status ? [status] : [...STATUSES];
  return (
    <>
      <PageHeader title="Controllo clienti" description="Le email dell'azienda, trasformate in un CRM: chi aspetta una risposta, chi aspetta un preventivo, chi va ricontattato."
        actions={canWrite ? <form action={refreshCrmAction}><Button variant="outline" className="gap-1.5" data-testid="crm-refresh"><RefreshCw className="size-4" />Aggiorna dalla posta</Button></form> : null} />

      <AutoRefresh stale={stale} />
      <p className="mb-1 text-xs text-muted" data-testid="crm-freshness">
        {(accs ?? []).length === 0 ? "Nessuna casella collegata." : <>Ultima email ricevuta: <strong>{lastMail ? fmtDateTime(lastMail) : "—"}</strong> · Posta aggiornata: <strong>{lastSync ? fmtDateTime(lastSync) : "mai"}</strong></>}
      </p>
      <p className="mb-3 text-xs text-muted">L&apos;AI classifica, organizza e suggerisce: non invia mai email ai clienti da sola. Il contenuto delle email è trattato come dato non attendibile.</p>

      <form method="get" className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-6" data-testid="crm-filters">
        <Input name="q" defaultValue={f.q} placeholder="Cerca cliente, email, oggetto…" aria-label="Cerca" className="lg:col-span-2" />
        <Select name="stato" defaultValue={status ?? ""} aria-label="Stato"><option value="">Tutti gli stati</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</Select>
        <Select name="priorita" defaultValue={priority ?? ""} aria-label="Priorità"><option value="">Ogni priorità</option>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</Select>
        <Input name="da" type="date" defaultValue={f.from ?? ""} aria-label="Ultima email dal" />
        <Input name="a" type="date" defaultValue={f.to ?? ""} aria-label="Ultima email fino al" />
        <input type="hidden" name="vista" value={list ? "elenco" : "bacheca"} />
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-6">
          <Button type="submit" size="sm">Filtra</Button>
          <Link href="/controllo-clienti" className={buttonVariants({ variant: "outline", size: "sm" })}>Azzera</Link>
          <span className="ml-auto inline-flex overflow-hidden rounded-md border border-line text-sm" role="group" aria-label="Vista">
            <Link href={{ pathname: "/controllo-clienti", query: { ...sp, vista: "bacheca" } }} aria-current={!list ? "true" : undefined} className={cn("px-3 py-1.5", !list ? "nx-grad-brand text-white" : "text-foreground")}>Bacheca</Link>
            <Link href={{ pathname: "/controllo-clienti", query: { ...sp, vista: "elenco" } }} aria-current={list ? "true" : undefined} className={cn("px-3 py-1.5", list ? "nx-grad-brand text-white" : "text-foreground")}>Elenco</Link>
          </span>
        </div>
      </form>

      {reviews.length > 0 && (
        <Card className="mb-4" data-testid="crm-reviews">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-foreground"><AlertTriangle className="size-4 text-warning" />Da verificare ({reviews.length})</h2>
          <ul className="divide-y divide-line text-sm">
            {reviews.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0"><strong className="break-words">{r.subject || "(senza oggetto)"}</strong><span className="block text-xs text-muted">{r.kind === "identity" ? "Identità ambigua" : "Classificazione incerta"}: {r.note.replace(/^(Classificazione incerta|Più clienti possibili): ?/i, "")}</span></span>
                <span className="flex gap-2">
                  <Link href={`/email/${r.threadId}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Apri conversazione</Link>
                  {canWrite && <form action={async () => { "use server"; await resolveReviewAction(r.id, true); }}><Button size="sm" variant="outline">Ignora</Button></form>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {rows.length === 0 && !f.q && !status && !priority && !f.from && !f.to ? (
        connected ? (
          <EmptyState icon={<Mail className="size-6" />} title="Nessun cliente da mostrare, per ora"
            description={`La casella è collegata. Email importate: ${totalMsgs ?? 0} · analizzate: ${analyzed}${analyzed < (totalMsgs ?? 0) ? " (le altre vengono analizzate a gruppi di 15: premi «Aggiorna dalla posta» per continuare)" : ""} · ignorate perché newsletter, pubblicità, spam, automatiche o fornitori: ${ignored}. Le email di clienti e richieste compariranno qui da sole.`} />
        ) : (
          <EmptyState icon={<Mail className="size-6" />} title="Ancora nessuna scheda" description="Collega una casella e premi «Aggiorna dalla posta»: i clienti che scrivono compariranno qui da soli, organizzati per cosa serve fare." action={<Link href="/email/caselle" className={buttonVariants()}>Collega la posta</Link>} />
        )
      ) : rows.length === 0 ? (
        <Alert kind="info">Nessun cliente corrisponde ai filtri.</Alert>
      ) : list ? (
        <Card className="overflow-x-auto p-0">
          <Table data-testid="crm-list">
            <thead><tr><th>Cliente</th><th>Ultima conversazione</th><th>Stato</th><th>Priorità</th><th>Prossima azione</th><th>Ultima email</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-testid="crm-row" data-status={r.status}>
                  <td><Link href={`/clienti/${r.customerId}`} className="font-semibold text-foreground hover:underline">{r.name}</Link><div className="text-xs text-muted">{r.email}</div></td>
                  <td className="max-w-[18rem]"><div className="truncate">{r.lastSubject}</div><div className="truncate text-xs text-muted">{r.summary}</div></td>
                  <td><StatusChip tone={STATUS_TONE[r.status]} round>{STATUS_LABEL[r.status]}</StatusChip></td>
                  <td><StatusChip tone={PRIO_TONE[r.priority]}>{PRIORITY_LABEL[r.priority]}</StatusChip></td>
                  <td className="max-w-[14rem] text-xs">{r.nextAction}</td>
                  <td className="whitespace-nowrap text-xs">{r.lastEmailAt ? fmtDate(r.lastEmailAt) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : (
        <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-3" data-testid="crm-board">
          {cols.map((s) => {
            const items = rows.filter((r) => r.status === s);
            return (
              <section key={s} data-column={s} aria-label={STATUS_LABEL[s]} className="w-[17.5rem] shrink-0 snap-start sm:w-[19rem]">
                <p role="heading" aria-level={2} className="mb-2 flex items-center justify-between gap-2 rounded-md bg-head px-3 py-2 text-sm font-bold leading-tight text-white"><span>{STATUS_LABEL[s]}</span><span data-testid="crm-count" className="rounded-sm bg-white/20 px-1.5 text-xs">{items.length}</span></p>
                <ul className="space-y-2.5">
                  {items.map((r) => <Card1 key={r.id} r={r} now={now} days={days} canWrite={canWrite} />)}
                  {items.length === 0 && <li className="rounded-md border border-dashed border-line p-3 text-center text-xs text-muted">Nessuno</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {can(ctx.org.role, "settings:manage") && (
        <form action={setFollowUpDaysAction} className="mt-6 flex flex-wrap items-center gap-2 text-sm" data-testid="crm-settings">
          <label htmlFor="days">Segna «Da ricontattare» dopo</label>
          <Input id="days" name="days" type="number" min={1} max={30} defaultValue={days} className="w-20" />
          <span>giorni senza risposta (di calendario)</span>
          <Button size="sm" variant="outline">Salva</Button>
        </form>
      )}
    </>
  );
}
