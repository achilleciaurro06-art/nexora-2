import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { emailCrmEnabled } from "@/lib/features";

// /api/email/sync si autentica da sé con CRON_SECRET (chiamata da uno scheduler, senza sessione)
const PUBLIC_PATHS = ["/login", "/attivazione", "/invito", "/registrazione", "/password-dimenticata", "/auth/callback", "/api/email/sync"];

const EMAIL_CRM_PAGES = ["/email", "/controllo-clienti", "/collega-email", "/impostazioni/email"];
const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** Rinnova la sessione Supabase e protegge le aree autenticate. */
export async function proxy(request: NextRequest) {
  // funzioni email/CRM spente: rotte e interfaccia non raggiungibili (nessuna sincronizzazione, nessun collegamento)
  if (!emailCrmEnabled()) {
    const path = request.nextUrl.pathname;
    if (path === "/api/email/sync") return NextResponse.json({ disabled: true });
    if (path.startsWith("/api/email/")) return NextResponse.json({ error: "Non disponibile" }, { status: 404 });
    if (EMAIL_CRM_PAGES.some((b) => under(path, b))) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const isPublic = PUBLIC_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));

  if (!data?.claims && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  if (data?.claims && request.nextUrl.pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
