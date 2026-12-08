"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setStatusAction, unlockAction } from "@/modules/crm/actions";
import { STATUSES, STATUS_LABEL, type CrmStatus } from "@/modules/crm/types";

/** Cambio manuale dello stato: la scheda resta «bloccata» finché una persona non la sblocca (l'AI non la sovrascrive). */
export function StatusSelect({ customerId, status, locked }: { customerId: string; status: CrmStatus; locked: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select aria-label="Cambia stato" data-testid="crm-status-select" disabled={pending} value={status} className="h-8 rounded-md border border-input bg-card px-2 text-xs font-medium text-foreground"
        onChange={(e) => { setErr(null); start(async () => { const r = await setStatusAction(customerId, e.target.value); if (!r.ok) setErr(r.error); else router.refresh(); }); }}>
        {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
      </select>
      {locked && (
        <button type="button" disabled={pending} data-testid="crm-unlock" className="text-xs font-medium text-violet-soft underline-offset-2 hover:underline"
          onClick={() => start(async () => { await unlockAction(customerId); router.refresh(); })}>Sblocca (torna automatico)</button>
      )}
      {err && <span role="alert" className="text-xs text-danger">{err}</span>}
    </div>
  );
}
