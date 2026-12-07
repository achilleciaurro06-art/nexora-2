import "server-only";
import { createAdminClient } from "@/server/supabase/admin";

/**
 * Crea l'ambiente aziendale isolato dell'utente appena registrato (idempotente: se ne ha già uno non ne crea altri).
 * Il nome dell'azienda arriva dai metadati scelti in fase di registrazione.
 */
export async function bootstrapOrganization(userId: string, meta: { org_name?: unknown; full_name?: unknown } | null | undefined): Promise<string | null> {
  const orgName = typeof meta?.org_name === "string" ? meta.org_name : "";
  const fullName = typeof meta?.full_name === "string" ? meta.full_name : "";
  if (orgName.trim().length < 2) return null;
  const { data, error } = await createAdminClient().rpc("rpc_bootstrap_organization", { p_user_id: userId, p_org_name: orgName.trim().slice(0, 120), p_full_name: fullName.trim().slice(0, 120) });
  if (error) { console.error("bootstrapOrganization fallito:", error.message); return null; }
  return (data as string | null) ?? null;
}
