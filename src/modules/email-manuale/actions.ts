"use server";

import { randomUUID } from "node:crypto";
import { createClient } from "@/server/supabase/server";
import { requirePermission } from "@/server/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { fail, type ActionResult } from "@/lib/result";
import { MAX_EMAIL_CHARS, analyzeEmailText, type EmailAnalysis } from "./analyze";

const MAX_FILE = 200 * 1024;

/** Testo incollato oppure file .txt/.eml esportato dal programma di posta. Nessun collegamento alla casella: l'utente porta il testo. */
export async function analyzeEmailAction(_prev: ActionResult<EmailAnalysis> | null, formData: FormData): Promise<ActionResult<EmailAnalysis>> {
  const ctx = await requirePermission("ai:use");
  let text = String(formData.get("text") ?? "").trim();
  const file = formData.get("file");
  if (!text && file instanceof File && file.size > 0) {
    if (file.size > MAX_FILE) return fail("Il file è troppo grande (max 200 KB)");
    if (!/\.(txt|eml)$/i.test(file.name) && !/^text\//.test(file.type) && file.type !== "message/rfc822") return fail("Carica un file di testo o un'email esportata (.eml, .txt)");
    text = (await file.text()).trim();
  }
  if (text.length < 20) return fail("Incolla il testo della conversazione o carica un file");
  if (text.length > MAX_EMAIL_CHARS * 2) return fail("Testo troppo lungo: incolla solo gli ultimi messaggi");
  if (!rateLimit(`email-manual:${ctx.userId}`, 15, 10 * 60_000)) return fail("Troppe analisi ravvicinate, attendi qualche minuto.");
  const r = await analyzeEmailText({ db: await createClient(), orgId: ctx.org.organizationId, userId: ctx.userId, text, requestKey: `email_manual:${randomUUID()}` });
  return r.ok ? { ok: true, data: r.analysis } : fail(r.error);
}
