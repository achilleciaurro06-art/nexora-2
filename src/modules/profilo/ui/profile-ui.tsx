"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { useFormAction } from "@/lib/use-form-action";
import { analyzeProfileAction, saveProfileAction, skipProfileAction } from "../actions";
import { PROFILE_FIELDS, type CompanyProfile } from "../profile";

/** Campi del profilo, modificabili. Usato nel riepilogo dell'onboarding e nelle Impostazioni. */
export function ProfileEditor({ profile, readOnly = false, redirectTo, submitLabel = "Salva profilo" }: { profile: CompanyProfile; readOnly?: boolean; redirectTo?: string; submitLabel?: string }) {
  const { state, pending, onSubmit } = useFormAction(saveProfileAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-5" data-testid="profile-editor">
      {redirectTo && <input type="hidden" name="next" value="dashboard" />}
      {PROFILE_FIELDS.map((f) => (
        <div key={f.key}>
          <Label htmlFor={`pf-${f.key}`} className="!text-base !font-semibold">{f.label}</Label>
          <Textarea id={`pf-${f.key}`} name={f.key} rows={f.rows} defaultValue={profile[f.key]} disabled={readOnly} className="text-base" />
        </div>
      ))}
      {state && !state.ok && <Alert>{state.error}</Alert>}
      {state?.ok && !redirectTo && <Alert kind="success">Profilo salvato</Alert>}
      {!readOnly && <div><Button size="lg" disabled={pending}>{pending ? "Salvataggio…" : submitLabel}</Button></div>}
    </form>
  );
}

export function ProfileOnboarding({ profile, canSkip }: { profile: CompanyProfile; canSkip: boolean }) {
  const router = useRouter();
  const [again, setAgain] = useState<{ s: unknown } | null>(null);
  const [, start] = useTransition();
  const { state, pending, onSubmit } = useFormAction(analyzeProfileAction);
  useEffect(() => { if (state?.ok) router.refresh(); }, [state, router]);
  // «Riscrivi» vale finché non parte una nuova analisi (lo stato dell'azione cambia)
  const review = profile.status === "draft" && !(again && again.s === state);

  if (review) {
    return (
      <div data-testid="profile-review">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Ecco cosa ho capito della tua azienda</h1>
        <p className="mt-2 text-lg text-muted">Correggi quello che non è giusto, poi conferma.</p>
        <div className="mt-8"><ProfileEditor profile={profile} redirectTo="/dashboard" submitLabel="Conferma e inizia" /></div>
        <button type="button" onClick={() => setAgain({ s: state })} className="mt-4 text-base font-medium text-link hover:underline">Riscrivi la descrizione</button>
      </div>
    );
  }
  return (
    <div data-testid="profile-describe">
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Prima di iniziare, conosciamo la tua azienda.</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">Raccontaci cosa fai. La nostra intelligenza artificiale imparerà a conoscere la tua attività per aiutarti concretamente nella gestione quotidiana.</p>
      <form onSubmit={onSubmit} className="mt-8 grid gap-4">
        <Label htmlFor="description" className="!text-lg !font-semibold">Descrivi brevemente la tua azienda...</Label>
        <Textarea id="description" name="description" rows={8} maxLength={2000} required defaultValue={profile.description} className="!min-h-48 text-lg"
          placeholder="Es. Siamo un'azienda che produce e installa serramenti in PVC e alluminio. Lavoriamo principalmente con clienti privati e imprese edili nella provincia di Novara." />
        {state && !state.ok && <Alert>{state.error}</Alert>}
        <div className="flex flex-wrap items-center gap-4">
          <Button size="lg" disabled={pending} data-testid="analyze-company"><Sparkles className="size-5" />{pending ? "Analizzo la tua azienda…" : "Analizza la mia azienda"}</Button>
          {canSkip && <button type="button" className="text-base font-medium text-muted hover:underline" onClick={() => start(async () => { await skipProfileAction(); router.push("/dashboard"); })}>Più tardi</button>}
        </div>
      </form>
    </div>
  );
}
