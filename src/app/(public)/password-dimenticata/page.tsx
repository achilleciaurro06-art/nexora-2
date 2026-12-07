import Link from "next/link";
import { ForgotPasswordForm } from "@/modules/auth/ui/forms";

export const metadata = { title: "Recupera la password" };

export default function PasswordDimenticataPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Recupera la password</h1>
      <p className="mb-6 text-sm text-muted">Inserisci la tua email: ti inviamo un link per sceglierne una nuova.</p>
      <ForgotPasswordForm />
      <p className="mt-4 text-center text-sm text-muted"><Link className="text-link underline" href="/login">Torna all&apos;accesso</Link></p>
    </>
  );
}
