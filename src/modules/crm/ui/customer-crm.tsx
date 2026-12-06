import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusChip } from "@/components/ui/status-chip";
import { fmtDate, fmtDateTime } from "@/lib/datetime";
import { calendarDaysBetween } from "@/modules/crm/engine";
import { PRIORITY_LABEL, STATUS_LABEL, type CrmPriority, type CrmStatus } from "@/modules/crm/types";
import { StatusSelect } from "./status-select";

/** Relazione email del cliente: stato commerciale, riassunto AI, prossima azione e storico dei cambi di stato (automatici e manuali). */
export async function CustomerCrmCard({ db, orgId, customerId, canWrite }: { db: SupabaseClient; orgId: string; customerId: string; canWrite: boolean }) {
  const [{ data: r }, { data: log }] = await Promise.all([
    db.from("crm_relationships").select("status, priority, summary, next_action, last_email_at, awaiting_since, manual_lock, needs_verification").eq("organization_id", orgId).eq("customer_id", customerId).maybeSingle(),
    db.from("crm_status_log").select("to_status, origin, reason, created_at").eq("organization_id", orgId).eq("customer_id", customerId).order("created_at", { ascending: false }).limit(5),
  ]);
  if (!r) return null;
  const waiting = r.awaiting_since ? calendarDaysBetween(r.awaiting_since as string, new Date().toISOString()) : null;
  return (
    <Card data-testid="customer-crm">
      <div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-medium">Controllo clienti</h2><Link className="text-sm text-link hover:underline" href="/controllo-clienti">Apri la bacheca</Link></div>
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusChip tone="progress" round data-testid="customer-crm-status">{STATUS_LABEL[r.status as CrmStatus]}</StatusChip>
        <StatusChip tone="info" round>Priorità {PRIORITY_LABEL[r.priority as CrmPriority].toLowerCase()}</StatusChip>
        {waiting !== null && <StatusChip tone="warning" round>{waiting} g senza risposta</StatusChip>}
        {r.needs_verification && <StatusChip tone="warning" round>Da verificare</StatusChip>}
      </div>
      {r.summary && <p className="nx-surface-ai mt-2 rounded-md p-2 text-sm"><Sparkles className="mr-1 inline size-3.5" aria-hidden />{r.summary as string}</p>}
      {r.next_action && <p className="mt-2 text-sm"><span className="font-semibold">Prossima azione:</span> {r.next_action as string}</p>}
      <p className="mt-1 text-xs text-muted">Ultima email: {r.last_email_at ? fmtDate(r.last_email_at as string) : "—"}</p>
      {canWrite && <div className="mt-2"><StatusSelect customerId={customerId} status={r.status as CrmStatus} locked={Boolean(r.manual_lock)} /></div>}
      {(log ?? []).length > 0 && (
        <ul className="mt-3 space-y-0.5 border-t border-line pt-2 text-xs text-muted" data-testid="customer-crm-log">
          {(log ?? []).map((l, i) => <li key={i}>{fmtDateTime(l.created_at as string)} · {STATUS_LABEL[l.to_status as CrmStatus]} · {l.origin === "manual" ? "manuale" : "automatico"}{l.reason ? ` — ${l.reason}` : ""}</li>)}
        </ul>
      )}
    </Card>
  );
}
