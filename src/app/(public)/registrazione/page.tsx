import Link from "next/link";
import { ActivationForm } from "@/modules/auth/ui/forms";

export const metadata = { title: "Crea il tuo account" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Crea il tuo account</h1>
      <p className="mb-6 text-sm text-muted">Usa il codice di attivazione ricevuto con l&apos;acquisto di Nexora.</p>
      <ActivationForm />
      <p className="mt-4 text-center text-sm text-muted">Hai già un account? <Link className="text-link underline" href="/login">Accedi</Link></p>
    </>
  );
}
