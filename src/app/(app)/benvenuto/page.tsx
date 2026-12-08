import { redirect } from "next/navigation";
import { requireContext } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";
import { can } from "@/server/auth/permissions";
import { parseOrgSettings } from "@/modules/impostazioni/settings";
import { ProfileOnboarding } from "@/modules/profilo/ui/profile-ui";

export const metadata = { title: "Benvenuto" };
export const maxDuration = 60;

export default async function WelcomePage() {
  const ctx = await requireContext();
  if (!can(ctx.org.role, "settings:manage")) redirect("/dashboard");
  const { data: org } = await (await createClient()).from("organizations").select("settings").eq("id", ctx.org.organizationId).maybeSingle();
  const profile = parseOrgSettings(org?.settings).profile;
  return <div className="mx-auto max-w-3xl py-6 md:py-12"><ProfileOnboarding profile={profile} canSkip /></div>;
}
