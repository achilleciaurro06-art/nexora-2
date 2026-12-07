import { redirect } from "next/navigation";
import { requireContext } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { ConnectEmailOnboarding, ConnectedNotice } from "@/modules/email/ui/onboarding";

export const metadata = { title: "Collega la tua email" };

export default async function ConnectEmailPage({ searchParams }: { searchParams: Promise<{ ok?: string; errore?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext();
  if (!can(ctx.org.role, "data:write")) redirect("/dashboard");
  if (sp.ok === "1") return <ConnectedNotice />;
  return <ConnectEmailOnboarding error={sp.errore} />;
}
