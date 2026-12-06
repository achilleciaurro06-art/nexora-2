"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/server/supabase/server";
import { requirePermission } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { isUuid } from "@/lib/ids";
import { fail, type ActionResult } from "@/lib/result";
import { syncAccount } from "@/modules/email/service";
import { processOrg } from "./pipeline";
import { CATEGORIES, PRIORITIES, STATUSES } from "./types";

const refresh = () => { revalidatePath("/controllo-clienti"); revalidatePath("/clienti"); };
const oneOf = <T extends readonly string[]>(list: T, v: unknown): v is T[number] => typeof v === "string" && (list as readonly string[]).includes(v);

/** Cambio manuale dello stato di un cliente (blocca la scheda finché non si sblocca). Il controllo di ruolo e organizzazione è nella funzione SQL. */
export async function setStatusAction(customerId: string, status: string, priority?: string): Promise<ActionResult> {
  await requirePermission("data:write");
  if (!isUuid(customerId) || !oneOf(STATUSES, status) || (priority !== undefined && !oneOf(PRIORITIES, priority))) return fail("Dati non validi");
  const { error } = await (await createClient()).rpc("rpc_crm_set_status", { p_customer: customerId, p_status: status, p_priority: priority ?? null });
  if (error) return fail("Non è stato possibile aggiornare lo stato");
  refresh();
  return { ok: true };
}
export async function unlockAction(customerId: string): Promise<ActionResult> {
  await requirePermission("data:write");
  if (!isUuid(customerId)) return fail("Dati non validi");
  const { error } = await (await createClient()).rpc("rpc_crm_unlock", { p_customer: customerId });
  if (error) return fail("Non è stato possibile sbloccare la scheda");
  refresh();
  return { ok: true };
}
export async function setCategoryAction(messageId: string, category: string): Promise<ActionResult> {
  await requirePermission("data:write");
  if (!isUuid(messageId) || !oneOf(CATEGORIES, category)) return fail("Dati non validi");
  const { error } = await (await createClient()).rpc("rpc_crm_set_category", { p_message: messageId, p_category: category });
  if (error) return fail("Non è stato possibile correggere la classificazione");
  refresh();
  return { ok: true };
}
export async function resolveReviewAction(itemId: string, dismiss: boolean): Promise<ActionResult> {
  await requirePermission("data:write");
  if (!isUuid(itemId)) return fail("Dati non validi");
  const { error } = await (await createClient()).rpc("rpc_crm_resolve_review", { p_item: itemId, p_dismiss: dismiss });
  if (error) return fail("Non è stato possibile chiudere la voce");
  refresh();
  return { ok: true };
}
export async function setFollowUpDaysAction(formData: FormData): Promise<void> {
  const ctx = await requirePermission("data:write");
  if (!can(ctx.org.role, "settings:manage")) return;
  const days = Number(formData.get("days"));
  if (!Number.isInteger(days)) return;
  await (await createClient()).rpc("rpc_crm_set_follow_up_days", { p_org: ctx.org.organizationId, p_days: days });
  refresh();
}
/** «Aggiorna»: sincronizza le caselle dell'utente e classifica SOLO i messaggi nuovi. */
export async function refreshCrmAction(): Promise<void> {
  const ctx = await requirePermission("data:write");
  const db = await createClient();
  const { data } = await db.from("email_accounts").select("id").eq("organization_id", ctx.org.organizationId).is("disconnected_at", null).in("status", ["connected", "error"]);
  for (const a of data ?? []) await syncAccount(a.id as string, { limit: 60 });
  await processOrg(ctx.org.organizationId, { userId: ctx.userId });
  refresh();
}
