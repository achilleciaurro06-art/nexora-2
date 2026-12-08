import { redirect } from "next/navigation";
import { requireContext } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { PageHeader } from "@/components/ui/card";
import { EmailAnalyzer } from "@/modules/email-manuale/ui/analyzer";

export const metadata = { title: "Analizza email" };
export const maxDuration = 60;

export default async function AnalyzeEmailPage() {
  const ctx = await requireContext();
  if (!can(ctx.org.role, "ai:use")) redirect("/dashboard");
  return (<><PageHeader title="Analizza email" /><EmailAnalyzer /></>);
}
