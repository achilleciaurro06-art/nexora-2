import { expect, test, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import JSZip from "jszip";
import { sql } from "./helpers";

test.describe.configure({ mode: "serial" });
const TAG = Date.now();
const mk = (n: string) => ({ name: `Titolare ${n}`, org: `Azienda ${n} ${TAG}`, email: `prof-${n.toLowerCase()}${TAG}@azienda-test.it`, password: "Password-lunga-123" });
const A = mk("Alfa"), B = mk("Beta");

async function register(page: Page, u: ReturnType<typeof mk>, n: number) {
  const code = `PRF${n}${String(TAG).slice(-8)}`.toUpperCase();
  sql(`select public.rpc_create_activation_code('${createHash("sha256").update(code).digest("hex")}', now() + interval '1 day', 1, null, null, null)`);
  await page.goto("/registrazione");
  await page.getByLabel("Codice di attivazione").fill(code);
  await page.getByLabel("Nome e cognome").fill(u.name);
  await page.getByLabel("Nome azienda").fill(u.org);
  await page.getByLabel(/^Email/).fill(u.email);
  await page.getByLabel(/^Password/).fill(u.password);
  await page.getByLabel("Conferma password").fill(u.password);
  await page.getByRole("button", { name: "Crea account" }).click();
  await expect(page).toHaveURL(/\/(dashboard|benvenuto|collega-email)/);
  sql(`update public.organizations set email_onboarding_pending = false where name = '${u.org}'`); // qui non interessa il collegamento email
}

test("onboarding: descrizione libera → analisi → riepilogo modificabile → conferma; il profilo è nelle impostazioni", async ({ page }) => {
  await register(page, A, 1);
  await page.goto("/benvenuto");
  await expect(page.getByRole("heading", { name: "Prima di iniziare, conosciamo la tua azienda." })).toBeVisible();
  await page.getByLabel("Descrivi brevemente la tua azienda...").fill("Siamo un'azienda che produce e installa serramenti in PVC e alluminio. Lavoriamo con clienti privati e imprese edili nella provincia di Novara.");
  await page.getByRole("button", { name: "Analizza la mia azienda" }).click();
  await expect(page.getByTestId("profile-review")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByLabel("Settore", { exact: true })).toHaveValue("Serramenti e infissi");
  await expect(page.getByLabel("Area geografica")).toHaveValue(/Novara/);
  await page.getByLabel("Obiettivi").fill("Più preventivi a imprese edili");
  await page.getByRole("button", { name: "Conferma e inizia" }).click();
  await expect(page).toHaveURL(/\/(dashboard|collega-email)/);
  expect(sql(`select settings->'profile'->>'status' from public.organizations where name = '${A.org}'`)).toBe("confirmed");
  await page.goto("/impostazioni/ai");
  await expect(page.getByTestId("company-profile").getByLabel("Obiettivi")).toHaveValue("Più preventivi a imprese edili");
  await page.getByTestId("company-profile").getByLabel("Area geografica").fill("Novara e Vercelli");
  await page.getByRole("button", { name: "Salva profilo" }).click();
  await expect(page.getByText("Profilo salvato")).toBeVisible();
  expect(sql(`select settings->'profile'->>'area' from public.organizations where name = '${A.org}'`)).toBe("Novara e Vercelli");
});

test("conoscenza dai documenti e Copilot: il listino letto dall'AI è consultabile, solo dalla propria azienda", async ({ page, browser }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(A.email); await page.getByLabel("Password").fill(A.password);
  await page.getByRole("button", { name: "Accedi" }).click();
  await expect(page).toHaveURL(/\/(dashboard|collega-email)/);
  const zip = new JSZip();
  zip.file("word/document.xml", "<w:document><w:body><w:p><w:r><w:t>Listino 2027</w:t></w:r></w:p><w:p><w:r><w:t>Finestra PVC 120x140 bianca: 410 euro + IVA</w:t></w:r></w:p></w:body></w:document>");
  const buffer = Buffer.from(await zip.generateAsync({ type: "uint8array" }));
  await page.goto("/documenti");
  await page.locator("#file").setInputFiles({ name: "listino-alfa.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer });
  await page.getByRole("button", { name: "Carica", exact: true }).click();
  await expect(page.getByText("Documento caricato")).toBeVisible();
  await page.getByRole("button", { name: "Usa come conoscenza" }).click();
  await expect(page.getByRole("button", { name: "Rileggi" })).toBeVisible({ timeout: 30_000 });
  expect(sql(`select knowledge from public.documents where name = 'listino-alfa.docx'`)).toContain("410 euro");

  await page.goto("/dashboard");
  const box = page.getByTestId("dashboard-chat");
  await box.getByLabel("Domanda").fill(`Quanto costa la finestra? @@calls ${JSON.stringify([{ tool: "search_documents", args: { query: "finestra PVC" } }])}`);
  await box.getByRole("button", { name: "Invia" }).click();
  await expect(box.getByTestId("assistant-message").last()).toContainText("410 euro", { timeout: 30_000 });

  // un'altra azienda non vede né il profilo né il listino
  const ctx = await browser.newContext(); const p2 = await ctx.newPage();
  await register(p2, B, 2);
  await p2.goto("/benvenuto");
  await expect(p2.getByLabel("Descrivi brevemente la tua azienda...")).toHaveValue("");
  await p2.goto("/dashboard");
  const box2 = p2.getByTestId("dashboard-chat");
  await box2.getByLabel("Domanda").fill(`Quanto costa la finestra? @@calls ${JSON.stringify([{ tool: "search_documents", args: { query: "finestra PVC" } }])}`);
  await box2.getByRole("button", { name: "Invia" }).click();
  const reply = box2.getByTestId("assistant-message").last();
  await expect(reply).toContainText("search_documents", { timeout: 30_000 });
  await expect(reply).not.toContainText("410 euro");
  await ctx.close();
});

test("email manuale: incolla una conversazione → riassunto, cliente riconosciuto, bozza di risposta", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(A.email); await page.getByLabel("Password").fill(A.password);
  await page.getByRole("button", { name: "Accedi" }).click();
  await expect(page).toHaveURL(/\/(dashboard|collega-email)/);
  const org = sql(`select id from public.organizations where name = '${A.org}'`);
  sql(`insert into public.customers (organization_id, name, email, status) values ('${org}', 'Rossi Costruzioni', 'rossi@costruzioni.it', 'active')`);
  await page.goto("/analizza-email");
  await expect(page.getByRole("heading", { name: "Analizza email", level: 1 })).toBeVisible();
  await page.getByLabel("Incolla la conversazione").fill("Da: Luca Rossi <rossi@costruzioni.it>\nBuongiorno, vorremmo un preventivo urgente per 12 finestre in PVC.");
  await page.getByTestId("analyze-email").click();
  await expect(page.getByTestId("matched-customer")).toContainText("Rossi Costruzioni", { timeout: 30_000 });
  await expect(page.getByTestId("reply-body")).toContainText("preventivo");
  await expect(page.getByTestId("email-result")).toContainText("richiesta di preventivo");
  await expect(page.getByText("Nulla viene inviato")).toBeVisible();
});
