import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/server/supabase/server";

/** Atterraggio dei link inviati via email (conferma registrazione, recupero password). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawNext = url.searchParams.get("next") ?? "/dashboard";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard"; // mai redirect verso altri siti
  const supabase = await createClient();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  let okAuth = false;
  if (code) okAuth = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) okAuth = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  if (!okAuth) return NextResponse.redirect(`${url.origin}/login?errore=link`);
  return NextResponse.redirect(`${url.origin}${next}`);
}
