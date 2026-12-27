"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/server/supabase/server";
import { createAdminClient } from "@/server/supabase/admin";
import { ORG_COOKIE, requireContext } from "@/server/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { fail, ok, type ActionResult } from "@/lib/result";
import { activationSchema, forgotPasswordSchema, invitationAcceptSchema, loginSchema, resetPasswordSchema } from "./schemas";
import { hashSecret } from "./crypto";
import { emailCrmEnabled } from "@/lib/features";

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

export async function loginAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Credenziali non valide");
  const ip = await clientIp();
  if (!rateLimit(`login:${ip}`, 20, 15 * 60_000) || !rateLimit(`login:${parsed.data.email}`, 8, 15 * 60_000)) {
    return fail("Troppi tentativi. Riprova tra qualche minuto.");
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return fail("Email o password non corretti");
  redirect("/dashboard");
}

async function appOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") || host?.startsWith("127.") ? "http" : "https");
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? `${proto}://${host}`;
}

/** Recupero password: risposta sempre identica, così non si scopre quali email sono registrate. */
export async function forgotPasswordAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Inserisci un indirizzo email valido");
  const ip = await clientIp();
  if (!rateLimit(`forgot:${ip}`, 10, 60 * 60_000) || !rateLimit(`forgot:${parsed.data.email}`, 3, 60 * 60_000)) return fail("Troppi tentativi. Riprova più tardi.");
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${await appOrigin()}/auth/callback?next=/reimposta-password` });
  return ok();
}

/** Imposta la nuova password dopo il link di recupero (sessione di recupero attiva). */
export async function resetPasswordAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Controlla i campi", parsed.error.flatten().fieldErrors);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return fail("Il link non è più valido: richiedine uno nuovo.");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail("Non è stato possibile cambiare la password. Richiedi un nuovo link.");
  redirect("/dashboard");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function switchOrganizationAction(formData: FormData) {
  await requireContext();
  const orgId = String(formData.get("organizationId") ?? "");
  const supabase = await createClient();
  const { data } = await supabase.from("memberships").select("organization_id").eq("organization_id", orgId).maybeSingle();
  if (data) (await cookies()).set(ORG_COOKIE, orgId, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 90 });
  redirect("/dashboard");
}

const GENERIC_ACTIVATION_ERROR = "Codice di attivazione non valido, scaduto o non associato a questa email.";

/** Registrazione di una nuova azienda: richiede un codice di attivazione (licenza). Nessuna registrazione pubblica libera. */
export async function activateAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = activationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Controlla i campi", parsed.error.flatten().fieldErrors);
  const { code, email, fullName, orgName, password } = parsed.data;

  const ip = await clientIp();
  if (!rateLimit(`activate:${ip}`, 10, 60 * 60_000)) return fail("Troppi tentativi. Riprova più tardi.");

  const admin = createAdminClient();
  const codeHash = hashSecret(code.toUpperCase());

  const { data: valid } = await admin.rpc("rpc_check_activation_code", { p_code_hash: codeHash, p_email: email });
  if (valid !== true) return fail(GENERIC_ACTIVATION_ERROR);

  // Il codice è legato all'email (flusso standard): la consegna del codice verifica la proprietà dell'email.
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (createError || !created.user) return fail(GENERIC_ACTIVATION_ERROR);

  const { data: newOrg, error: redeemError } = await admin.rpc("rpc_redeem_activation_code", {
    p_code_hash: codeHash,
    p_email: email,
    p_org_name: orgName,
    p_user_id: created.user.id,
    p_full_name: fullName,
  });
  if (redeemError) {
    await admin.auth.admin.deleteUser(created.user.id); // compensazione: nessun utente orfano
    return fail(GENERIC_ACTIVATION_ERROR);
  }

  // primo accesso: la schermata «Benvenuto in Nexum» propone di collegare la posta
  // nuova azienda: al primo accesso la dashboard propone «conosciamo la tua azienda» (profilo AI)
  if (newOrg) {
    const { data: o } = await admin.from("organizations").select("settings").eq("id", newOrg as string).maybeSingle();
    const base = (o?.settings && typeof o.settings === "object" ? o.settings : {}) as Record<string, unknown>;
    await admin.from("organizations").update({ settings: { ...base, profile: { status: "pending" } } }).eq("id", newOrg as string);
  }
  if (newOrg && emailCrmEnabled()) await admin.from("organizations").update({ email_onboarding_pending: true }).eq("id", newOrg as string);
  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) redirect("/login");
  redirect("/dashboard");
}

/** Accettazione di un invito: l'utente imposta la password; il token è l'unico segreto. */
export async function acceptInvitationAction(token: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = invitationAcceptSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Controlla i campi", parsed.error.flatten().fieldErrors);
  const { email, fullName, password } = parsed.data;
  const ip = await clientIp();
  if (!rateLimit(`invite:${ip}`, 15, 60 * 60_000)) return fail("Troppi tentativi. Riprova più tardi.");

  const admin = createAdminClient();
  const tokenHash = hashSecret(token);
  const GENERIC = "Invito non valido, scaduto o non associato a questa email.";

  // prima si verifica l'invito, così l'errore dice davvero cosa non va (e nessun account viene toccato se l'invito non è valido)
  const { data: inv } = await admin.from("invitations").select("email, expires_at, accepted_at").eq("token_hash", tokenHash).maybeSingle();
  if (!inv || inv.accepted_at || new Date(inv.expires_at as string).getTime() <= Date.now()) {
    return fail("Questo invito non è più valido: è scaduto, è già stato usato o è stato annullato. Chiedi a chi ti ha invitato di crearne uno nuovo.");
  }
  if ((inv.email as string) !== email) return fail("Questa email non corrisponde a quella dell'invito. Usa l'indirizzo a cui è stato inviato.");

  let userId: string | undefined;
  let existing = false;
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (created?.user) {
    userId = created.user.id;
  } else if (createError) {
    // account già esistente: si accetta solo dimostrando di conoscere la password
    existing = true;
    const probe = await createClient();
    const { data: signed } = await probe.auth.signInWithPassword({ email, password });
    userId = signed.user?.id;
  }
  if (!userId) {
    return fail(existing
      ? "Esiste già un account NEXUM con questa email: inserisci la password che usi già per accedere. Se non la ricordi, reimpostala dalla pagina di accesso («Password dimenticata») e poi riapri questo link."
      : GENERIC);
  }

  const { error } = await admin.rpc("rpc_accept_invitation", { p_token_hash: tokenHash, p_user_id: userId, p_email: email });
  if (error) {
    if (created?.user) await admin.auth.admin.deleteUser(userId);
    return fail(GENERIC);
  }
  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email, password });
  redirect("/dashboard");
}
