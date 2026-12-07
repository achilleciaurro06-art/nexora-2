import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import { sql } from "./helpers";

test.describe.configure({ mode: "serial" });

const TAG = Date.now();
const mkCode = (n: string, email: string | null = null) => {
  const code = `T${n}${String(TAG).slice(-7)}`.toUpperCase().padEnd(12, "X").slice(0, 12);
  sql(`select public.rpc_create_activation_code('${createHash("sha256").update(code).digest("hex")}', now() + interval '1 day', 1, ${email ? `'${email}'` : "null"}, null, null)`);
  return code;
};
const A = { name: "Giulia Verdi", org: `Verdi Impianti ${TAG}`, email: `giulia${TAG}@verdi-impianti.test`, password: "Password-lunga-123" };
const B = { name: "Paolo Neri", org: `Neri Serramenti ${TAG}`, email: `paolo${TAG}@neri-serramenti.test`, password: "Password-lunga-456" };

async function register(page: import("@playwright/test").Page, u: typeof A, code: string, confirm = u.password) {
  await page.goto("/registrazione");
  await page.getByLabel("Codice di attivazione").fill(code);
  await page.getByLabel("Nome e cognome").fill(u.name);
  await page.getByLabel("Nome azienda").fill(u.org);
  await page.getByLabel(/^Email/).fill(u.email);
  await page.getByLabel(/^Password/).fill(u.password);
  await page.getByLabel("Conferma password").fill(confirm);
  await page.getByRole("button", { name: "Crea account" }).click();
}
const login = async (page: import("@playwright/test").Page, u: typeof A) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(u.email);
  await page.getByLabel("Password").fill(u.password);
  await page.getByRole("button", { name: "Accedi" }).click();
  await expect(page).toHaveURL(/\/(collega-email|dashboard)/);
};

test("pagine pubbliche: registrazione con codice, vecchio indirizzo, recupero password", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Password dimenticata?" })).toBeVisible();
  await page.getByRole("link", { name: "Crea il tuo account" }).click();
  await expect(page).toHaveURL(/\/registrazione/);
  await expect(page.getByLabel("Codice di attivazione")).toBeVisible();
  await expect(page.getByLabel("Conferma password")).toBeVisible();
  await page.goto("/attivazione");
  await expect(page).toHaveURL(/\/registrazione/);
  await page.goto("/password-dimenticata");
  await page.getByLabel("Email").fill(`qualcuno${TAG}@nessuna-azienda.test`);
  await page.getByRole("button", { name: "Invia il link" }).click();
  await expect(page.getByText("Se l'indirizzo è registrato, ti abbiamo inviato un'email")).toBeVisible(); // risposta identica per email registrate e non
  await page.goto("/reimposta-password");
  await expect(page).toHaveURL(/\/login/); // senza sessione di recupero non si cambia la password
});

test("senza codice valido non si crea nessun account; password diverse rifiutate", async ({ page }) => {
  await register(page, A, "CODICE-FALSO-1");
  await expect(page.getByText(/non valido, scaduto/)).toBeVisible();
  expect(sql(`select count(*) from auth.users where email = '${A.email}'`)).toBe("0");
  await register(page, A, mkCode("A1"), "Un-altra-password-1");
  await expect(page.getByText("Le password non coincidono")).toBeVisible();
  expect(sql(`select count(*) from auth.users where email = '${A.email}'`)).toBe("0");
  // la registrazione pubblica libera di Supabase non è un'alternativa: il sistema delle licenze resta l'unico ingresso
  const e = (await import("./helpers")).env();
  const res = await fetch(`${e.API_URL}/auth/v1/signup`, { method: "POST", headers: { apikey: e.ANON_KEY!, "Content-Type": "application/json" }, body: JSON.stringify({ email: `libero${TAG}@x.test`, password: "Password-lunga-123" }) });
  expect(res.ok).toBe(false);
});

test("registrazione con codice: ambiente aziendale creato e schermata «Benvenuto in Nexora» con tre opzioni", async ({ page }) => {
  await register(page, A, mkCode("A2", A.email));
  await expect(page).toHaveURL(/\/collega-email/);
  await expect(page.getByRole("heading", { name: "Benvenuto in Nexora" })).toBeVisible();
  await expect(page.getByText("Collega la tua email aziendale per permettere a Nexora di analizzare automaticamente le comunicazioni con i tuoi clienti.")).toBeVisible();
  for (const id of ["onb-google", "onb-microsoft", "onb-other"]) await expect(page.getByTestId(id)).toBeVisible();
  expect(sql(`select count(*) from public.memberships m join public.organizations o on o.id = m.organization_id where o.name = '${A.org}' and m.role = 'owner'`)).toBe("1");
  expect(sql(`select email_onboarding_pending from public.organizations where name = '${A.org}'`)).toBe("t");
  await page.context().clearCookies();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/); // logout/sessione assente: area protetta
});

test("Google e Microsoft: senza chiavi OAuth sull'ambiente non sono selezionabili; «Altra email»: errore chiaro e nuovo tentativo", async ({ page }) => {
  await login(page, A);
  await expect(page).toHaveURL(/\/collega-email/);
  await expect(page.getByTestId("onb-google")).toBeDisabled();
  await expect(page.getByTestId("onb-microsoft")).toBeDisabled();
  await page.getByTestId("onb-other").click();
  await expect(page.getByLabel("Password applicazione").first()).toBeVisible();
  await page.getByLabel("Indirizzo email").first().fill(`info@dominio-inesistente-${TAG}.invalid`);
  await page.getByLabel("Password applicazione").first().fill("qualcosa");
  await page.getByRole("button", { name: "Collega email" }).first().click();
  await expect(page.getByRole("alert").filter({ hasText: /impostazioni|server|trovare/i })).toBeVisible({ timeout: 40_000 });
  expect(sql(`select count(*) from public.email_accounts a join public.organizations o on o.id = a.organization_id where o.name = '${A.org}'`)).toBe("0");
  // configurazione manuale come alternativa: compare e accetta di riprovare
  await page.getByRole("button", { name: /configurazione manuale/ }).click();
  await expect(page.getByTestId("onb-manual-form")).toBeVisible();
});

test("conferma: indirizzo, provider, stato, analisi AI, sola lettura; scollegamento", async ({ page }) => {
  await login(page, A);
  const org = sql(`select id from public.organizations where name = '${A.org}'`);
  const owner = sql(`select id from auth.users where email = '${A.email}'`);
  const acc = sql(`insert into public.email_accounts (organization_id, provider, address, status, visibility, created_by, settings) values ('${org}', 'imap_smtp', 'info@verdi-impianti.test', 'connected', 'restricted', '${owner}', '{"readOnly":true,"imap":{"host":"127.0.0.1","port":1143,"security":"none","username":"x"}}') returning id`).split("\n")[0]!;
  await page.goto("/collega-email?ok=1");
  await expect(page.getByText("Email collegata correttamente!")).toBeVisible();
  await expect(page.getByTestId("done-Indirizzo")).toHaveText("info@verdi-impianti.test");
  await expect(page.getByTestId("done-Provider")).toBeVisible();
  await expect(page.getByTestId("done-Collegamento")).toHaveText("Collegata");
  await expect(page.getByTestId("done-Analisi AI")).toBeVisible();
  await expect(page.getByTestId("done-Accesso")).toContainText("Sola lettura");
  await page.getByRole("button", { name: "Scollega questa casella" }).click();
  await page.getByRole("button", { name: "Sì, scollega" }).click();
  await expect(page.getByTestId("onboarding-email")).toBeVisible({ timeout: 15_000 });
  expect(sql(`select status from public.email_accounts where id = '${acc}'`)).toBe("disconnected");
});

test("«Lo farò dopo» e «Vai alla dashboard»: ingresso nella dashboard senza ricomparsa della schermata", async ({ page }) => {
  await login(page, A);
  await expect(page).toHaveURL(/\/collega-email/);
  await page.getByRole("button", { name: "Lo farò dopo" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard/);
  expect(sql(`select email_onboarding_pending from public.organizations where name = '${A.org}'`)).toBe("f");
});

test("isolamento: un secondo account ha un'azienda separata e non vede i dati del primo", async ({ page }) => {
  const orgA = sql(`select id from public.organizations where name = '${A.org}'`);
  sql(`insert into public.customers (organization_id, name, email, status) values ('${orgA}', 'Cliente riservato ${TAG}', 'r@x.it', 'active')`);
  await register(page, B, mkCode("B1"));
  await expect(page).toHaveURL(/\/collega-email/);
  await page.getByRole("button", { name: "Lo farò dopo" }).click();
  await page.goto("/clienti");
  await expect(page.getByText(`Cliente riservato ${TAG}`)).toHaveCount(0);
  expect(sql(`select count(distinct organization_id) from public.memberships where user_id = (select id from auth.users where email = '${B.email}')`)).toBe("1");
  expect(sql(`select count(*) from public.memberships where organization_id = '${orgA}'`)).toBe("1");
});
