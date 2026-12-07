import { redirect } from "next/navigation";
import { requireContext } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";
import { can } from "@/server/auth/permissions";
import { listAccounts } from "@/modules/email/queries";
import { detect } from "@/modules/email/autodetect";
import { oauthConfigured } from "@/modules/email/providers/oauth";
import { analysisProgress } from "@/modules/crm/status";
import { ConnectedSummary, WelcomeConnect } from "@/modules/email/ui/onboarding";

export const metadata = { title: "Benvenuto in Nexora" };

export default async function ConnectEmailPage({ searchParams }: { searchParams: Promise<{ ok?: string; errore?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext();
  if (!can(ctx.org.role, "data:write")) redirect("/dashboard");
  if (sp.ok === "1") {
    const accounts = (await listAccounts(await createClient(), ctx.org.organizationId)).filter((a) => a.status !== "disconnected");
    const acc = accounts[accounts.length - 1];
    if (acc) {
      const p = await analysisProgress(ctx.org.organizationId);
      const known = detect(acc.address).candidates[0]?.label;
      const providerLabel = acc.provider === "gmail" ? "Google / Gmail" : acc.provider === "outlook" ? "Microsoft Outlook / 365" : known && !known.includes(".") ? known : "Altra email aziendale";
      return <ConnectedSummary info={{ id: acc.id, address: acc.address, providerLabel, status: acc.status, readOnly: acc.read_only, ...p }} />;
    }
  }
  return <WelcomeConnect error={sp.errore} googleReady={oauthConfigured("gmail")} microsoftReady={oauthConfigured("outlook")} />;
}
