"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { acceptInvitationAction, activateAction, forgotPasswordAction, loginAction, resetPasswordAction } from "../actions";
import { useFormAction } from "@/lib/use-form-action";

function FieldError({ state, name }: { state: { ok: boolean; fieldErrors?: Record<string, string[] | undefined> } | null; name: string }) {
  const msg = state && !state.ok ? state.fieldErrors?.[name]?.[0] : undefined;
  return msg ? <p className="mt-1 text-xs text-danger">{msg}</p> : null;
}

export function LoginForm() {
  const { state, pending, onSubmit } = useFormAction(loginAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required /></div>
      <div><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      {state && !state.ok && <Alert>{state.error}</Alert>}
      <Button className="w-full" disabled={pending}>{pending ? "Accesso…" : "Accedi"}</Button>
      <p className="text-center text-sm"><Link className="text-link underline" href="/password-dimenticata">Password dimenticata?</Link></p>
    </form>
  );
}

export function ActivationForm() {
  const { state, pending, onSubmit } = useFormAction(activateAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4" data-testid="register-form">
      <div><Label htmlFor="code">Codice di attivazione</Label><Input id="code" name="code" required autoComplete="off" placeholder="XXXX-XXXX-XXXX" /><FieldError state={state} name="code" /></div>
      <div><Label htmlFor="fullName">Nome e cognome</Label><Input id="fullName" name="fullName" required autoComplete="name" /><FieldError state={state} name="fullName" /></div>
      <div><Label htmlFor="orgName">Nome azienda</Label><Input id="orgName" name="orgName" required autoComplete="organization" /><FieldError state={state} name="orgName" /></div>
      <div><Label htmlFor="email">Email (quella a cui è stato inviato il codice)</Label><Input id="email" name="email" type="email" required autoComplete="email" /><FieldError state={state} name="email" /></div>
      <div><Label htmlFor="password">Password (min. 10 caratteri)</Label><Input id="password" name="password" type="password" minLength={10} required autoComplete="new-password" /><FieldError state={state} name="password" /></div>
      <div><Label htmlFor="confirmPassword">Conferma password</Label><Input id="confirmPassword" name="confirmPassword" type="password" minLength={10} required autoComplete="new-password" /><FieldError state={state} name="confirmPassword" /></div>
      {state && !state.ok && <Alert>{state.error}</Alert>}
      <Button className="w-full" disabled={pending}>{pending ? "Creazione…" : "Crea account"}</Button>
      <p className="text-xs text-muted">Ogni azienda ha un ambiente separato: nessun altro può vedere i tuoi dati.</p>
    </form>
  );
}

export function InvitationForm({ token, email }: { token: string; email?: string }) {
  const { state, pending, onSubmit } = useFormAction(acceptInvitationAction.bind(null, token));
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div><Label htmlFor="fullName">Il tuo nome</Label><Input id="fullName" name="fullName" required autoComplete="name" /><FieldError state={state} name="fullName" /></div>
      <div><Label htmlFor="email">Email invitata</Label><Input id="email" name="email" type="email" required autoComplete="email" defaultValue={email} /><FieldError state={state} name="email" /></div>
      <div><Label htmlFor="password">Password (min. 10 caratteri)</Label><Input id="password" name="password" type="password" minLength={10} required autoComplete="current-password" /><FieldError state={state} name="password" />
        <p className="mt-1.5 text-xs text-muted">Primo accesso a NEXUM: scegli una password. Hai già un account con questa email: inserisci la password che usi già.</p></div>
      {state && !state.ok && <Alert>{state.error}</Alert>}
      <Button className="w-full" disabled={pending}>{pending ? "Attendi…" : "Accetta invito"}</Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const { state, pending, onSubmit } = useFormAction(forgotPasswordAction);
  if (state?.ok) return <Alert kind="success">Se l&apos;indirizzo è registrato, ti abbiamo inviato un&apos;email con il link per scegliere una nuova password.</Alert>;
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required autoComplete="email" /></div>
      {state && !state.ok && <Alert>{state.error}</Alert>}
      <Button className="w-full" disabled={pending}>{pending ? "Invio…" : "Invia il link"}</Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const { state, pending, onSubmit } = useFormAction(resetPasswordAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div><Label htmlFor="password">Nuova password (min. 10 caratteri)</Label><Input id="password" name="password" type="password" minLength={10} required autoComplete="new-password" /><FieldError state={state} name="password" /></div>
      <div><Label htmlFor="confirmPassword">Conferma password</Label><Input id="confirmPassword" name="confirmPassword" type="password" minLength={10} required autoComplete="new-password" /><FieldError state={state} name="confirmPassword" /></div>
      {state && !state.ok && <Alert>{state.error}</Alert>}
      <Button className="w-full" disabled={pending}>{pending ? "Salvataggio…" : "Salva la nuova password"}</Button>
    </form>
  );
}
