import Link from "next/link";
import { Alert } from "@/components/ui/card";
import { LoginForm } from "@/modules/auth/ui/forms";

export const metadata = { title: "Accesso" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ errore?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Accedi</h1>
      <p className="mb-6 text-sm text-muted">Bentornato: entra nel tuo spazio di lavoro.</p>
      {sp.errore === "link" && <Alert>Il link non è valido o è scaduto. Accedi oppure richiedine uno nuovo.</Alert>}
      <LoginForm />
      <p className="mt-4 text-center text-sm text-muted">
        Non hai un account? <Link className="text-link underline" href="/registrazione">Registrati</Link>
      </p>
      <p className="mt-1 text-center text-xs text-muted">
        Hai un codice di attivazione? <Link className="text-link underline" href="/attivazione">Attiva la tua azienda</Link>
      </p>
    </>
  );
}
