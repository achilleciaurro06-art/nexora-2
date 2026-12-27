import "server-only";
import { createAdminClient } from "@/server/supabase/admin";
import { hashSecret } from "./crypto";

export type InviteInfo = { email: string; role: string; orgName: string } | null;

/** Dati dell'invito se è ancora utilizzabile (esistente, non scaduto, non già accettato); altrimenti null. Solo lato server. */
export async function lookupInvitation(token: string): Promise<InviteInfo> {
  const { data } = await createAdminClient().from("invitations")
    .select("email, role, expires_at, accepted_at, organizations(name)").eq("token_hash", hashSecret(token)).maybeSingle();
  if (!data || data.accepted_at || new Date(data.expires_at as string).getTime() <= Date.now()) return null;
  const org = Array.isArray(data.organizations) ? data.organizations[0] : data.organizations;
  return { email: data.email as string, role: data.role as string, orgName: (org as { name?: string } | null)?.name ?? "l'organizzazione" };
}
