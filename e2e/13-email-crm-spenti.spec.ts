import { expect, test, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { sql } from "./helpers";

/** Si esegue solo con le funzioni email/CRM SPENTE (stato di produzione): FEATURE_EMAIL_CRM=false bash scripts/verify-stack/run-app.sh --no-build */
test.skip(process.env.FEATURE_EMAIL_CRM !== "false", "serve l'app avviata con FEATURE_EMAIL_CRM=false");
test.describe.configure({ mode: "serial" });

const TAG = Date.now();
const U = { name: "Chiara Test", org: `Test Spento ${TAG}`, email: `spento${TAG}@azienda-test.it`, password: "Password-lunga-123" };

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(U.email);
  await page.getByLabel("Password").fill(U.password);
  await page.getByRole("button", { name: "Accedi" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("nuova registrazione con codice: va diritta alla dashboard, senza schermata di collegamento email", async ({ page }) => {
  const code = `OFF${String(TAG).slice(-9)}`.toUpperCase();
  sql(`select public.rpc_create_activation_code('${createHash("sha256").update(code).digest("hex")}', now() + interval '1 day', 1, null, null, null)`);
  await page.goto("/registrazione");
  await page.getByLabel("Codice di attivazione").fill(code);
  await page.getByLabel("Nome e cognome").fill(U.name);
  await page.getByLabel("Nome azienda").fill(U.org);
  await page.getByLabel(/^Email/).fill(U.email);
  await page.getByLabel(/^Password/).fill(U.password);
  await page.getByLabel("Conferma password").fill(U.password);
  await page.getByRole("button", { name: "Crea account" }).click();
  await expect(page).toHaveURL(/\/(dashboard|benvenuto)/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/benvenuto/); // nuova azienda: prima il profilo AI, mai il collegamento email
  await page.getByRole("button", { name: "Più tardi" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText(`Panoramica di ${U.org}`)).toBeVisible();
});

test("menu: niente Email né Controllo clienti, il resto resta", async ({ page }) => {
  await login(page);
  const nav = page.getByRole("complementary").first();
  await expect(nav.getByRole("link", { name: "Clienti", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Preventivi" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Email", exact: true })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Controllo clienti" })).toHaveCount(0);
});

test("rotte email/CRM non raggiungibili: si torna alla dashboard; API chiuse", async ({ page, request }) => {
  await login(page);
  for (const path of ["/email", "/email/caselle", "/controllo-clienti", "/collega-email", "/impostazioni/email"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/dashboard$/);
  }
  const sync = await request.get("/api/email/sync");
  expect(sync.status()).toBe(200);
  expect(await sync.json()).toEqual({ disabled: true });
  expect((await request.get("/api/email/oauth/gmail/start", { maxRedirects: 0 })).status()).toBe(404);
});

test("impostazioni e scheda cliente senza voci email/CRM", async ({ page }) => {
  await login(page);
  await page.goto("/impostazioni");
  await expect(page.getByRole("navigation", { name: "Sezioni delle impostazioni" }).getByRole("link", { name: "Email" })).toHaveCount(0);
  const org = sql(`select id from public.organizations where name = '${U.org}'`);
  const c = sql(`insert into public.customers (organization_id, name, email, status) values ('${org}', 'Cliente prova', 'p@x.it', 'active') returning id`).split("\n")[0]!;
  await page.goto(`/clienti/${c}`);
  await expect(page.getByRole("heading", { name: "Cliente prova" }).first()).toBeVisible();
  await expect(page.getByTestId("customer-emails")).toHaveCount(0);
  await expect(page.getByTestId("customer-crm")).toHaveCount(0);
});
