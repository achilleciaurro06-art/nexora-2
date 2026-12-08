"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, ShieldCheck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { useFormAction } from "@/lib/use-form-action";
import { refreshCrmAction } from "@/modules/crm/actions";
import { connectManualReadOnlyAction, connectQuickAction, disconnectAccountAction, skipEmailOnboardingAction } from "../actions";

const ERRORS: Record<string, string> = {
  negato: "Autorizzazione non concessa. Puoi riprovare quando vuoi.",
  state: "Il collegamento è scaduto: riprova.",
  permessi: "Non hai i permessi per collegare una casella.",
  "non-configurato": "Questo collegamento non è ancora disponibile.",
};

function Option({ title, hint, href, onClick, disabled, testId }: { title: string; hint: string; href?: string; onClick?: () => void; disabled?: boolean; testId: string }) {
  const cls = "flex w-full items-center gap-3 rounded-lg border border-border bg-card p-3 text-left transition hover:border-primary/60 hover:bg-surface disabled:cursor-not-allowed disabled:opacity-55";
  const body = (<><span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-violet-soft"><Mail className="size-5" /></span><span className="min-w-0"><span className="block text-sm font-semibold text-foreground">{title}</span><span className="block text-xs text-muted">{hint}</span></span></>);
  return href && !disabled
    ? <a data-testid={testId} href={href} className={cls}>{body}</a>
    : <button type="button" data-testid={testId} disabled={disabled} onClick={onClick} className={cls}>{body}</button>;
}

/** «Benvenuto in Nexum»: tre scelte semplici. Nessuna terminologia tecnica per il cliente. */
export function WelcomeConnect({ error, googleReady, microsoftReady }: { error?: string; googleReady: boolean; microsoftReady: boolean }) {
  const [other, setOther] = useState(false);
  const [manual, setManual] = useState(false);
  const quick = useFormAction(connectQuickAction);
  const man = useFormAction(connectManualReadOnlyAction);
  const msg = error ? (ERRORS[error] ?? decodeURIComponent(error)) : null;
  return (
    <div data-testid="onboarding-email">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Benvenuto in Nexum</h1>
      <p className="mb-5 text-sm text-muted">Collega la tua email aziendale per permettere a Nexum di analizzare automaticamente le comunicazioni con i tuoi clienti.</p>
      {msg && <div className="mb-3"><Alert>{msg} Puoi riprovare.</Alert></div>}

      <div className="space-y-2">
        <Option testId="onb-google" title="Google / Gmail" hint={googleReady ? "Autorizza l'accesso con il tuo account Google" : "Non ancora disponibile su questo ambiente"} href="/api/email/oauth/gmail/start?from=onboarding" disabled={!googleReady} />
        <Option testId="onb-microsoft" title="Outlook / Microsoft 365" hint={microsoftReady ? "Autorizza l'accesso con il tuo account Microsoft" : "Non ancora disponibile su questo ambiente"} href="/api/email/oauth/outlook/start?from=onboarding" disabled={!microsoftReady} />
        <Option testId="onb-other" title="Altra email aziendale" hint="Aruba, Register.it e altri provider" onClick={() => setOther((v) => !v)} />
      </div>

      {other && (
        <form onSubmit={quick.onSubmit} className="mt-4 space-y-4 rounded-lg border border-border p-4" data-testid="onb-other-form">
          <input type="hidden" name="next" value="onboarding" />
          <div><Label htmlFor="onb-address">Indirizzo email</Label><Input id="onb-address" name="address" type="email" required autoComplete="email" placeholder="nome@azienda.it" /></div>
          <div>
            <Label htmlFor="onb-password">Password applicazione</Label>
            <Input id="onb-password" name="password" type="password" required autoComplete="off" />
            <p className="mt-1 text-xs text-muted">È una password dedicata, diversa da quella con cui accedi alla posta: la crei dalle impostazioni di sicurezza del tuo provider. Resta cifrata e non torna mai al browser.</p>
          </div>
          {quick.state && !quick.state.ok && <Alert>{quick.state.error}</Alert>}
          <Button className="w-full" disabled={quick.pending}>{quick.pending ? "Verifico la casella…" : "Collega email"}</Button>
          <button type="button" className="block w-full text-center text-xs text-link underline" onClick={() => setManual((v) => !v)}>Il mio provider non viene riconosciuto: configurazione manuale</button>
        </form>
      )}

      {other && manual && (
        <form onSubmit={man.onSubmit} className="mt-3 space-y-3 rounded-lg border border-border p-4" data-testid="onb-manual-form">
          <p className="text-xs text-muted">Inserisci i dati forniti dal tuo provider per la <strong>posta in arrivo (IMAP)</strong>. Nexum legge soltanto: nessun dato per l&apos;invio.</p>
          <div><Label htmlFor="m-address">Indirizzo email</Label><Input id="m-address" name="address" type="email" required /></div>
          <div className="grid grid-cols-[1fr_90px] gap-2">
            <div><Label htmlFor="m-host">Server</Label><Input id="m-host" name="imapHost" required placeholder="imap.esempio.it" /></div>
            <div><Label htmlFor="m-port">Porta</Label><Input id="m-port" name="imapPort" type="number" required defaultValue={993} /></div>
          </div>
          <div><Label htmlFor="m-sec">Sicurezza</Label><Select id="m-sec" name="imapSecurity" defaultValue="ssl"><option value="ssl">SSL/TLS</option><option value="starttls">STARTTLS</option></Select></div>
          <div><Label htmlFor="m-user">Utente (se diverso dall&apos;indirizzo)</Label><Input id="m-user" name="imapUser" /></div>
          <div><Label htmlFor="m-pass">Password applicazione</Label><Input id="m-pass" name="imapPassword" type="password" required autoComplete="off" /></div>
          {man.state && !man.state.ok && <Alert>{man.state.error}</Alert>}
          <Button className="w-full" disabled={man.pending}>{man.pending ? "Verifico…" : "Collega email"}</Button>
        </form>
      )}

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><ShieldCheck className="size-4 text-violet-soft" />Nexum legge soltanto: non invia, non cancella e non sposta le tue email.</span>
        <form action={skipEmailOnboardingAction}><button className="shrink-0 text-link underline">Lo farò dopo</button></form>
      </div>
    </div>
  );
}

export type ConnectedInfo = { id: string; address: string; providerLabel: string; status: string; readOnly: boolean; messages: number; analyzed: number; pending: number };

/** «Email collegata correttamente!»: stato del collegamento e dell'analisi AI; mentre l'analisi procede avanza a gruppi. */
export function ConnectedSummary({ info }: { info: ConnectedInfo }) {
  const router = useRouter();
  const [busy, startBusy] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const rounds = useRef(0);
  const working = info.messages === 0 || info.pending > 0;

  useEffect(() => {
    if (!working || info.status !== "connected") return;
    const t = setTimeout(async () => {
      if (rounds.current >= 4) { router.refresh(); return; } // al massimo 4 passaggi qui: il resto prosegue dal Controllo clienti
      rounds.current += 1;
      try { await refreshCrmAction(); } catch { /* si riprova al prossimo giro */ }
      router.refresh();
    }, info.messages === 0 ? 4000 : 1500);
    return () => clearTimeout(t);
  }, [working, info.messages, info.pending, info.status, router]);

  const statusLabel = info.status === "connected" ? "Collegata" : info.status === "needs_reauth" ? "Da ricollegare" : "Problema di collegamento";
  const ai = info.messages === 0 ? "Importazione delle email in corso…"
    : info.pending > 0 ? `Analisi in corso: ${info.analyzed} email analizzate, ${info.pending} da analizzare`
    : `Analisi completata: ${info.analyzed} email analizzate su ${info.messages} importate`;
  return (
    <div data-testid="onboarding-done">
      <Alert kind="success">Email collegata correttamente!</Alert>
      <dl className="mt-4 divide-y divide-border rounded-lg border border-border text-sm">
        {[["Indirizzo", info.address], ["Provider", info.providerLabel], ["Collegamento", statusLabel], ["Analisi AI", ai], ["Accesso", info.readOnly ? "Sola lettura: Nexum non può inviare, cancellare né modificare le tue email" : "Lettura e invio"]].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 px-3 py-2"><dt className="text-muted">{k}</dt><dd className="text-right font-medium text-foreground" data-testid={`done-${k}`}>{v}</dd></div>
        ))}
      </dl>
      <Link href="/dashboard" className={buttonVariants({ className: "mt-4 w-full" })}>Vai alla dashboard</Link>
      <div className="mt-3 text-center text-xs">
        {!confirm
          ? <button type="button" className="text-muted underline" onClick={() => setConfirm(true)}>Scollega questa casella</button>
          : <span className="text-muted">Scollegare {info.address}? <button type="button" disabled={busy} className="text-danger underline" onClick={() => startBusy(async () => { await disconnectAccountAction(info.id, null, new FormData()); router.replace("/collega-email"); })}>Sì, scollega</button> · <button type="button" className="underline" onClick={() => setConfirm(false)}>Annulla</button></span>}
      </div>
    </div>
  );
}
