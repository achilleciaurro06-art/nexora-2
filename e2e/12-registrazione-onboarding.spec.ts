import { expect, test } from "@playwright/test";
import { sql } from "./helpers";

test.describe.configure({ mode: "serial" });

const TAG = Date.now();
const A = { name: "Giulia Verdi", org: `Verdi Impianti ${TAG}`, email: `giulia${TAG}@verdi-impianti.test`, password: "Password-lunga-123" };
const B = { name: "Paolo Neri", org: `Neri Serramenti ${TAG}`, email: `paolo${TAG}@neri-serramenti.test`, password: "Password-lunga-456" };

async function register(page: import("@playwright/test").Page, u: typeof A) {
  await page.goto("/registrazione");
  await page.getByLabel("Nome e cognome").fill(u.name);
  await page.getByLabel("Nome azienda").fill(u.org);
  await page.getByLabel("Email", { exact: true }).fill(u.email);
  await page.getByLabel(/^Password/).fill(u.password);
  await page.getByLabel("Conferma password").fill(u.password);
  await page.getByRole("button", { name: "Crea account" }).click();
}

test("pagine pubbliche: registrazione, recupero password e collegamenti dal login", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Password dimenticata?" })).toBeVisible();
  await page.getByRole("link", { name: "Registrati" }).click();
  await expect(page).toHaveURL(/\/registrazione/);
  await expect(page.getByLabel("Conferma password")).toBeVisible();
  await page.goto("/password-dimenticata");
  await page.getByLabel("Email").fill("qualcuno@nessuna-azienda.test");
  await page.getByRole("button", { name: "Invia il link" }).click();
  // risposta identica per email registrate e non registrate
  await expect(page.getByText("Se l'indirizzo è registrato, ti abbiamo inviato un'email")).toBeVisible();
  await page.goto("/reimposta-password");
  await expect(page).toHaveURL(/\/login/); // senza sessione di recupero non si può cambiare la password
});

test("registrazione: password diverse rifiutate", async ({ page }) => {
  await page.goto("/registrazione");
  await page.getByLabel("Nome e cognome").fill(A.name);
  await page.getByLabel("Nome azienda").fill(A.org);
  await page.getByLabel("Email", { exact: true }).fill(A.email);
  await page.getByLabel(/^Password/).fill(A.password);
  await page.getByLabel("Conferma password").fill("Un-altra-password-1");
  await page.getByRole("button", { name: "Crea account" }).click();
  await expect(page.getByText("Le password non coincidono")).toBeVisible();
});

test("nuovo account: ambiente aziendale creato e schermata «Collega la tua email aziendale»", async ({ page }) => {
  await register(page, A);
  await expect(page).toHaveURL(/\/collega-email/);
  await expect(page.getByRole("heading", { name: "Collega la tua email aziendale" })).toBeVisible();
  await expect(page.getByText("Collega la tua casella di posta e lascia che Nexora analizzi automaticamente le comunicazioni con i tuoi clienti.")).toBeVisible();
  expect(sql(`select count(*) from public.memberships m join public.organizations o on o.id = m.organization_id where o.name = '${A.org}' and m.role = 'owner'`)).toBe("1");
  expect(sql(`select email_onboarding_pending from public.organizations where name = '${A.org}'`)).toBe("t");
});

test("provider riconosciuto dal dominio: Google → autorizzazione; altro → password; indirizzo non valido → errore", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(A.email);
  await page.getByLabel("Password").fill(A.password);
  await page.getByRole("button", { name: "Accedi" }).click();
  await expect(page).toHaveURL(/\/collega-email/);
  // Gmail: qui le chiavi OAuth non ci sono, quindi si propone la password per le app
  await page.getByLabel("Indirizzo email").fill("azienda@gmail.com");
  await page.getByRole("button", { name: "Collega email" }).click();
  await expect(page.getByText("non è ancora attivo su questo ambiente")).toBeVisible();
  await expect(page.getByLabel("Password per le app")).toBeVisible();
  await page.getByRole("button", { name: "Cambia" }).click();
  // dominio qualsiasi: IMAP, solo password
  await page.getByLabel("Indirizzo email").fill(`info@dominio-inesistente-${TAG}.invalid`);
  await page.getByRole("button", { name: "Collega email" }).click();
  await expect(page.getByLabel("Password della casella")).toBeVisible();
  await page.getByLabel("Password della casella").fill("qualcosa");
  await page.getByRole("button", { name: "Collega email" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /impostazioni|server|trovare/i })).toBeVisible({ timeout: 40_000 });
  expect(sql(`select count(*) from public.email_accounts a join public.organizations o on o.id = a.organization_id where o.name = '${A.org}'`)).toBe("0"); // niente salvato se la verifica fallisce
});

test("messaggio di conferma dopo il collegamento e ingresso nella dashboard", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(A.email);
  await page.getByLabel("Password").fill(A.password);
  await page.getByRole("button", { name: "Accedi" }).click();
  await expect(page).toHaveURL(/\/collega-email/);
  await page.goto("/collega-email?ok=1");
  await expect(page.getByText("La tua email è stata collegata correttamente. Nexora sta analizzando le tue comunicazioni.")).toBeVisible();
  await page.getByRole("link", { name: "Vai alla dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
});

test("«Lo farò dopo»: si entra nella dashboard e la schermata non ricompare", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(A.email);
  await page.getByLabel("Password").fill(A.password);
  await page.getByRole("button", { name: "Accedi" }).click();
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
  await register(page, B);
  await expect(page).toHaveURL(/\/collega-email/);
  await page.getByRole("button", { name: "Lo farò dopo" }).click();
  await page.goto("/clienti");
  await expect(page.getByText(`Cliente riservato ${TAG}`)).toHaveCount(0);
  expect(sql(`select count(distinct organization_id) from public.memberships where user_id = (select id from auth.users where email = '${B.email}')`)).toBe("1");
  expect(sql(`select count(*) from public.memberships where organization_id = '${orgA}'`)).toBe("1");
});
