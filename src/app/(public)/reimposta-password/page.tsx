import { ResetPasswordForm } from "@/modules/auth/ui/forms";

export const metadata = { title: "Nuova password" };

export default function ReimpostaPasswordPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Scegli una nuova password</h1>
      <p className="mb-6 text-sm text-muted">Dopo il salvataggio entri direttamente in NEXORA.</p>
      <ResetPasswordForm />
    </>
  );
}
