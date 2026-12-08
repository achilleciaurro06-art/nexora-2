"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase/server";
import { requirePermission } from "@/server/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { fail, type ActionResult } from "@/lib/result";
import { mergeOrgSettings, parseOrgSettings } from "@/modules/impostazioni/settings";
import { analyzeCompanyProfile } from "./analyze";
import { descriptionSchema, profileFieldsSchema, type CompanyProfile } from "./profile";

/** Salva la sezione `profile` solo per l'organizzazione dell'utente (RLS + filtro esplicito): nessuna contaminazione tra aziende. */
async function saveProfile(orgId: string, patch: Partial<CompanyProfile>): Promise<boolean> {
  const db = await createClient();
  const { data } = await db.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  const current = parseOrgSettings(data?.settings).profile;
  const { error } = await db.from("organizations").update({ settings: mergeOrgSettings(data?.settings, "profile", { ...current, ...patch }) }).eq("id", orgId);
  return !error;
}

/** Analizza la descrizione con Gemini (crediti AI conteggiati) e salva una BOZZA: la conferma resta dell'utente. */
export async function analyzeProfileAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("settings:manage");
  const d = descriptionSchema.safeParse({ description: formData.get("description") ?? "" });
  if (!d.success) return fail(d.error.issues[0]?.message ?? "Descrizione non valida");
  if (!rateLimit(`profile:${ctx.userId}`, 8, 10 * 60_000)) return fail("Troppe analisi ravvicinate, attendi qualche minuto.");
  const orgId = ctx.org.organizationId;
  const r = await analyzeCompanyProfile({ orgId, userId: ctx.userId, description: d.data.description, requestKey: `profile:${randomUUID()}` });
  if (!r.ok) return fail(r.error);
  if (!(await saveProfile(orgId, { ...r.fields, description: d.data.description, status: "draft" }))) return fail("Impossibile salvare il profilo");
  revalidatePath("/benvenuto");
  return { ok: true };
}

/** Conferma o aggiorna il profilo con i campi corretti dall'utente (anche dalle impostazioni). */
export async function saveProfileAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ctx = await requirePermission("settings:manage");
  const p = profileFieldsSchema.safeParse(Object.fromEntries(Array.from(formData.entries()).filter(([, v]) => typeof v === "string")));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Controlla i campi");
  if (!Object.values(p.data).some(Boolean)) return fail("Compila almeno un campo del profilo");
  if (!(await saveProfile(ctx.org.organizationId, { ...p.data, status: "confirmed" }))) return fail("Impossibile salvare il profilo");
  revalidatePath("/", "layout");
  if (formData.get("next") === "dashboard") redirect("/dashboard"); // onboarding: si prosegue dal server (la pagina corrente cambia con la revalidazione)
  return { ok: true };
}

/** «Più tardi»: l'onboarding non si ripropone, il profilo resta compilabile da Impostazioni → AI. */
export async function skipProfileAction(): Promise<void> {
  const ctx = await requirePermission("settings:manage");
  await saveProfile(ctx.org.organizationId, { status: "skipped" });
  revalidatePath("/", "layout");
}
