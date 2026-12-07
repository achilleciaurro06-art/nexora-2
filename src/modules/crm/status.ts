import "server-only";
import { createAdminClient } from "@/server/supabase/admin";
import { BACKLOG_DAYS } from "./pipeline";

export type AnalysisProgress = { messages: number; analyzed: number; pending: number };

/** Avanzamento dell'importazione e dell'analisi AI per un'azienda (solo conteggi). */
export async function analysisProgress(orgId: string): Promise<AnalysisProgress> {
  const db = createAdminClient();
  const since = new Date(Date.now() - BACKLOG_DAYS * 86_400_000).toISOString();
  const [{ count: messages }, { count: analyzed }, { data: pending }] = await Promise.all([
    db.from("email_messages").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
    db.from("crm_message_analysis").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
    db.rpc("crm_unprocessed_messages", { p_org: orgId, p_since: since, p_limit: 500 }),
  ]);
  return { messages: messages ?? 0, analyzed: analyzed ?? 0, pending: ((pending ?? []) as unknown[]).length };
}
