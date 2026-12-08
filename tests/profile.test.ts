import { describe, expect, it } from "vitest";
import { parseOrgSettings, mergeOrgSettings } from "@/modules/impostazioni/settings";
import { descriptionSchema, profileForPrompt, profileFieldsSchema } from "@/modules/profilo/profile";

describe("profilo aziendale", () => {
  it("le impostazioni senza profilo tornano ai default (nessuna rottura per aziende esistenti)", () => {
    const s = parseOrgSettings({ quotes: { default_vat_rate: 10 } });
    expect(s.profile.status).toBe("none");
    expect(s.profile.sector).toBe("");
  });
  it("una sezione profilo corrotta non azzera le altre", () => {
    const s = parseOrgSettings({ ai: { context: "ciao", tone: "detailed" }, profile: { status: "boh" } });
    expect(s.ai.tone).toBe("detailed");
    expect(s.profile.status).toBe("none");
  });
  it("il salvataggio del profilo mantiene le altre sezioni", () => {
    const m = mergeOrgSettings({ ai: { context: "x" } }, "profile", { status: "confirmed" });
    expect((m.ai as { context: string }).context).toBe("x");
  });
  it("la descrizione deve avere un minimo di contenuto", () => {
    expect(descriptionSchema.safeParse({ description: "corto" }).success).toBe(false);
    expect(descriptionSchema.safeParse({ description: "Produciamo serramenti in PVC a Novara." }).success).toBe(true);
  });
  it("i campi hanno un tetto di lunghezza", () => {
    expect(profileFieldsSchema.safeParse({ sector: "x".repeat(121), activity: "", offering: "", clients: "", area: "", goals: "", terminology: "", notes: "" }).success).toBe(false);
  });
  it("nel prompt il profilo è delimitato come dato e omette i campi vuoti", () => {
    const p = parseOrgSettings({ profile: { status: "confirmed", sector: "Serramenti", area: "Novara" } }).profile;
    const t = profileForPrompt(p);
    expect(t).toContain("<PROFILO_AZIENDA");
    expect(t).toContain("Settore: Serramenti");
    expect(t).not.toContain("Obiettivi");
    expect(profileForPrompt(parseOrgSettings({}).profile)).toBe("");
  });
});
