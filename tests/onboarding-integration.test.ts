/**
 * Collegamento della casella dall'onboarding, PROVATO DAVVERO contro lo stack di verifica locale: database (Supabase locale),
 * posta di prova (IMAP reale), importazione, analisi AI (provider simulato) e scollegamento.
 * Se lo stack o la posta di prova non sono avviati i test vengono saltati. Non prova Gmail, Microsoft né server di posta reali.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

const up = (port: number) => new Promise<boolean>((res) => { const s = net.connect(port, "127.0.0.1"); s.on("connect", () => { s.destroy(); res(true); }); s.on("error", () => res(false)); setTimeout(() => { s.destroy(); res(false); }, 1500); });
const reachable = (await up(1143)) && (await up(2525)) && (await up(54321)) && (await up(54399));

const envFile = (): Record<string, string> => Object.fromEntries(readFileSync(path.resolve(__dirname, "../.env.verify"), "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
let E: Record<string, string> = {};
const sql = (q: string) => execFileSync("psql", ["-h", E.DB_HOST!, "-p", E.DB_PORT!, "-U", "postgres", "-d", E.DB_NAME!, "-At", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8", env: { ...process.env, PGPASSWORD: E.DB_PASSWORD ?? "verify" } }).trim();
const inject = (subject: string, text: string, from = "cliente@esterno.it") => execFileSync("node", ["scripts/verify-stack/mail-inject.mjs", "--from", from, "--to", "ufficio@test.local", "--subject", subject, "--text", text], { encoding: "utf8" });

const TAG = Date.now();
const PASSWORD = "secret123";

describe.skipIf(!reachable)("onboarding: collegamento IMAP in sola lettura → importazione → analisi AI → scollegamento", () => {
  let orgA = "", orgB = "", owner = "", accountId = "";
  let accounts: typeof import("@/modules/email/accounts");
  let service: typeof import("@/modules/email/service");
  let crm: typeof import("@/modules/crm/pipeline");
  let status: typeof import("@/modules/crm/status");

  beforeAll(async () => {
    E = envFile();
    Object.assign(process.env, {
      NEXT_PUBLIC_SUPABASE_URL: E.API_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: E.ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: E.SERVICE_ROLE_KEY,
      EMAIL_ENCRYPTION_KEY: Buffer.from("nexora-verify-key-0123456789abcd").toString("base64"), EMAIL_ALLOW_PRIVATE_HOSTS: "true", AI_PROVIDER: "mock",
    });
    const mk = (n: string, email: string, org: string) => {
      const id = sql(`insert into auth.users (id, email) values (gen_random_uuid(), '${email}') returning id`).split("\n")[0]!;
      const h = createHash("sha256").update(`ONB-${n}-${TAG}`).digest("hex");
      sql(`select public.rpc_create_activation_code('${h}', now() + interval '1 day', 1, null, null, null)`);
      const o = sql(`select public.rpc_redeem_activation_code('${h}', '${email}', '${org}', '${id}', 'Titolare ${n}')`).split("\n")[0]!;
      return { id, org: o };
    };
    const a = mk("A", `onb-a-${TAG}@t.it`, `Onboarding A ${TAG}`), b = mk("B", `onb-b-${TAG}@t.it`, `Onboarding B ${TAG}`);
    owner = a.id; orgA = a.org; orgB = b.org;
    sql(`update public.organizations set email_onboarding_pending = true where id = '${orgA}'`);
    accounts = await import("@/modules/email/accounts"); service = await import("@/modules/email/service"); crm = await import("@/modules/crm/pipeline"); status = await import("@/modules/crm/status");
  });

  it("password applicazione sbagliata: errore comprensibile e NIENTE salvato", async () => {
    const r = await accounts.connectImapReadOnly({ userId: owner, orgId: orgA, role: "owner" }, { address: "ufficio@test.local", imapHost: "127.0.0.1", imapPort: 1143, imapSecurity: "none", imapUser: "", imapPassword: "sbagliata" });
    expect(r.ok).toBe(false);
    expect(sql(`select count(*) from public.email_accounts where organization_id = '${orgA}'`)).toBe("0");
    expect(sql(`select email_onboarding_pending from public.organizations where id = '${orgA}'`)).toBe("t");
  });

  it("collegamento riuscito: sola lettura, nessun SMTP, segreti cifrati, associato all'azienda giusta", async () => {
    const r = await accounts.connectImapReadOnly({ userId: owner, orgId: orgA, role: "owner" }, { address: "ufficio@test.local", imapHost: "127.0.0.1", imapPort: 1143, imapSecurity: "none", imapUser: "", imapPassword: PASSWORD });
    expect(r.ok).toBe(true);
    accountId = (r as { accountId: string }).accountId;
    const row = JSON.parse(sql(`select row_to_json(t) from (select organization_id, provider, status, settings from public.email_accounts where id = '${accountId}') t`));
    expect(row.organization_id).toBe(orgA);
    expect(row.status).toBe("connected");
    expect(row.settings.readOnly).toBe(true);
    expect(row.settings.smtp).toBeUndefined();
    expect(JSON.stringify(row)).not.toContain(PASSWORD); // nessuna password nelle impostazioni
    const secret = sql(`select public.rpc_email_secret_get('${accountId}')`);
    expect(secret.length).toBeGreaterThan(20);
    expect(secret).not.toContain(PASSWORD); // a riposo è cifrato
    expect(sql(`select email_onboarding_pending from public.organizations where id = '${orgA}'`)).toBe("f");
    expect(sql(`select count(*) from public.email_accounts where organization_id = '${orgB}'`)).toBe("0"); // l'altra azienda non ha nulla
  });

  it("l'invio da una casella in sola lettura è rifiutato", async () => {
    const { createAdminClient } = await import("@/server/supabase/admin");
    const res = await service.sendEmail({ userId: owner, org: { organizationId: orgA, role: "owner", name: "x" } } as never, createAdminClient(), { accountId, to: [{ address: "x@esterno.it" }], cc: [], bcc: [], subject: "no", bodyHtml: "<p>no</p>", idempotencyKey: `k-${TAG}`, attachments: [], uploaded: [], documentIds: [], attachQuotePdf: false } as never);
    expect(res.ok).toBe(false);
    expect(JSON.stringify(res)).toMatch(/sola lettura/);
  });

  it("importazione senza duplicati e analisi AI collegata al controllo clienti", async () => {
    inject(`Richiesta ${TAG}`, "Buongiorno, vorrei un preventivo per la fornitura di 10 finestre.");
    inject(`Newsletter ${TAG}`, "Le nostre offerte del mese. Per annullare l'iscrizione clicca qui: unsubscribe.", "newsletter@promozioni-esterne.it");
    // la sincronizzazione iniziale partita dal collegamento può essere ancora in corso (blocco per casella): si riprova
    for (let i = 0; i < 20; i++) {
      await service.syncAccount(accountId, { limit: 100 });
      if (Number(sql(`select count(*) from public.email_messages where account_id = '${accountId}' and subject like '%${TAG}'`)) >= 2) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    const n1 = Number(sql(`select count(*) from public.email_messages where account_id = '${accountId}' and subject like '%${TAG}'`));
    expect(n1).toBe(2);
    await service.syncAccount(accountId, { limit: 100 });
    expect(Number(sql(`select count(*) from public.email_messages where account_id = '${accountId}' and subject like '%${TAG}'`))).toBe(n1); // nessuna duplicazione
    // lo stato di lettura sul server non cambia
    const sum = await crm.processOrg(orgA, { userId: owner });
    expect(sum.error).toBeUndefined();
    expect(Number(sql(`select count(*) from public.crm_message_analysis where organization_id = '${orgA}'`))).toBeGreaterThanOrEqual(2);
    expect(sql(`select category from public.crm_message_analysis a join public.email_messages m on m.id = a.message_id where m.subject = 'Newsletter ${TAG}'`)).toBe("newsletter");
    const card = (email: string) => Number(sql(`select count(*) from public.crm_relationships r join public.customers c on c.id = r.customer_id where r.organization_id = '${orgA}' and c.email = '${email}'`));
    expect(card("cliente@esterno.it")).toBe(1); // la richiesta di preventivo crea la scheda del cliente
    expect(card("newsletter@promozioni-esterne.it")).toBe(0); // la newsletter non crea scheda cliente
    expect(sql(`select count(*) from public.crm_relationships where organization_id = '${orgB}'`)).toBe("0");
    const p = await status.analysisProgress(orgA);
    expect(p.messages).toBeGreaterThanOrEqual(2); expect(p.analyzed).toBeGreaterThanOrEqual(2);
  });

  it("scollegamento: casella disconnessa, credenziali eliminate, storico conservato", async () => {
    await accounts.disconnectAccount(accountId);
    expect(sql(`select status from public.email_accounts where id = '${accountId}'`)).toBe("disconnected");
    expect(sql(`select coalesce(public.rpc_email_secret_get('${accountId}'), 'NULL')`)).toBe("NULL");
    expect(Number(sql(`select count(*) from public.email_messages where account_id = '${accountId}'`))).toBeGreaterThanOrEqual(2);
  });
});
