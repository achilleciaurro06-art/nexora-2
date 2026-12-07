"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { useFormAction } from "@/lib/use-form-action";
import { connectQuickAction, detectProviderAction, skipEmailOnboardingAction, type ProviderDetection } from "../actions";

/** «Collega la tua email aziendale»: solo indirizzo (e password quando serve). Il provider si riconosce da solo. */
export function ConnectEmailOnboarding({ error }: { error?: string }) {
  const [address, setAddress] = useState("");
  const [det, setDet] = useState<ProviderDetection | null>(null);
  const [usePassword, setUsePassword] = useState(false);
  const [detErr, setDetErr] = useState<string | null>(null);
  const [detecting, startDetect] = useTransition();
  const { state, pending, onSubmit } = useFormAction(connectQuickAction);

  const detect = () => {
    setDetErr(null);
    startDetect(async () => {
      const r = await detectProviderAction(address).catch(() => null);
      if (!r || r.kind === "invalid") { setDet(null); setDetErr("Inserisci un indirizzo email valido"); return; }
      setDet(r); setUsePassword(r.kind === "password" || !r.available);
    });
  };
  const changeAddress = () => { setDet(null); setUsePassword(false); };

  return (
    <div data-testid="onboarding-email">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Collega la tua email aziendale</h1>
      <p className="mb-6 text-sm text-muted">Collega la tua casella di posta e lascia che Nexora analizzi automaticamente le comunicazioni con i tuoi clienti.</p>
      {error && <Alert>{decodeURIComponent(error) === "negato" ? "Autorizzazione non concessa: puoi riprovare quando vuoi." : decodeURIComponent(error)}</Alert>}

      {!det ? (
        <form onSubmit={(e) => { e.preventDefault(); detect(); }} className="space-y-4">
          <div><Label htmlFor="onb-address">Indirizzo email</Label><Input id="onb-address" type="email" required autoComplete="email" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="nome@azienda.it" /></div>
          {detErr && <Alert>{detErr}</Alert>}
          <Button className="w-full" disabled={detecting || !address}>{detecting ? "Controllo…" : "Collega email"}</Button>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-sm"><strong>{address}</strong> <button type="button" className="text-link underline" onClick={changeAddress}>Cambia</button></p>

          {det.kind === "oauth" && det.available && !usePassword && (
            <div className="space-y-3">
              <p className="text-sm text-muted">Questo indirizzo usa {det.label}: ti porto sulla pagina di {det.label} per autorizzare la <strong>sola lettura</strong>. La password non passa da Nexora.</p>
              <a data-testid="onb-oauth" className={buttonVariants({ className: "w-full" })} href={`/api/email/oauth/${det.provider}/start?from=onboarding&hint=${encodeURIComponent(address)}`}>Autorizza con {det.label}</a>
              <button type="button" className="block w-full text-center text-xs text-link underline" onClick={() => setUsePassword(true)}>Preferisco usare una password per le app</button>
            </div>
          )}

          {det.kind === "oauth" && !det.available && (
            <Alert kind="warning">Il collegamento automatico con {det.label} non è ancora attivo su questo ambiente. Puoi usare una password per le app (creala dalle impostazioni di sicurezza del tuo account {det.label}) oppure collegare la casella più tardi.</Alert>
          )}

          {usePassword && (
            <form onSubmit={onSubmit} className="space-y-4" data-testid="onb-password-form">
              <input type="hidden" name="address" value={address} />
              <input type="hidden" name="next" value="onboarding" />
              <div>
                <Label htmlFor="onb-password">{det.kind === "oauth" ? "Password per le app" : "Password della casella"}</Label>
                <Input id="onb-password" name="password" type="password" required autoComplete="off" />
                <p className="mt-1 text-xs text-muted">Nexora riconosce da sola il server di posta{det.kind === "password" && det.label ? ` (${det.label})` : ""} e legge i messaggi in sola lettura. La password è cifrata e non torna mai al browser.</p>
              </div>
              {state && !state.ok && <Alert>{state.error}</Alert>}
              <Button className="w-full" disabled={pending}>{pending ? "Verifico la casella…" : "Collega email"}</Button>
            </form>
          )}
        </div>
      )}

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted">
        <span>Nexora non invia, non cancella e non sposta le tue email.</span>
        <form action={skipEmailOnboardingAction}><button className="text-link underline">Lo farò dopo</button></form>
      </div>
      <p className="mt-2 text-xs text-muted">Caselle con impostazioni particolari? <Link className="text-link underline" href="/email/caselle">Impostazioni manuali</Link></p>
    </div>
  );
}

/** Conferma: messaggio e ingresso automatico nella dashboard. */
export function ConnectedNotice() {
  const router = useRouter();
  const [left, setLeft] = useState(4);
  useEffect(() => {
    const t = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (left <= 0) router.push("/dashboard"); }, [left, router]);
  return (
    <div data-testid="onboarding-done" className="text-center">
      <Alert kind="success">La tua email è stata collegata correttamente. Nexora sta analizzando le tue comunicazioni.</Alert>
      <Link href="/dashboard" className={buttonVariants({ className: "mt-4 w-full" })}>Vai alla dashboard</Link>
      <p className="mt-2 text-xs text-muted">Entro nella dashboard tra {Math.max(left, 0)} secondi…</p>
    </div>
  );
}
