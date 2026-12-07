import { describe, expect, it, beforeEach, vi } from "vitest";
import { registerSchema, forgotPasswordSchema, resetPasswordSchema } from "@/modules/auth/schemas";

const base = { fullName: "Mario Rossi", orgName: "Rossi Srl", email: "Mario@Rossi.it", password: "una-password-lunga", confirmPassword: "una-password-lunga" };

describe("registrazione: validazione", () => {
  it("accetta dati corretti e normalizza l'email", () => {
    const r = registerSchema.safeParse(base);
    expect(r.success && r.data.email).toBe("mario@rossi.it");
  });
  it("rifiuta password diverse", () => {
    const r = registerSchema.safeParse({ ...base, confirmPassword: "un'altra-password" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.flatten().fieldErrors.confirmPassword?.[0]).toMatch(/non coincidono/);
  });
  it("rifiuta password corta, nome e azienda mancanti, email non valida", () => {
    expect(registerSchema.safeParse({ ...base, password: "corta", confirmPassword: "corta" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, fullName: "" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, orgName: " " }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, email: "non-email" }).success).toBe(false);
  });
  it("recupero e reimpostazione password", () => {
    expect(forgotPasswordSchema.safeParse({ email: "a@b.it" }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "x" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "una-password-lunga", confirmPassword: "diversa-diversa" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "una-password-lunga", confirmPassword: "una-password-lunga" }).success).toBe(true);
  });
});

describe("OAuth: permessi minimi (sola lettura) di default", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://x.test"; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "pk-0123456789"; process.env.SUPABASE_SERVICE_ROLE_KEY = "sk-0123456789";
    process.env.EMAIL_ENCRYPTION_KEY = "a".repeat(64);
    process.env.GOOGLE_OAUTH_CLIENT_ID = "google-client-id"; process.env.GOOGLE_OAUTH_CLIENT_SECRET = "google-client-secret";
    process.env.MS_OAUTH_CLIENT_ID = "ms-client-id-xx"; process.env.MS_OAUTH_CLIENT_SECRET = "ms-client-secret-x";
    delete process.env.EMAIL_OAUTH_ALLOW_SEND;
  });
  it("senza opzioni chiede solo lettura (Google e Microsoft)", async () => {
    const { oauthConfig, oauthReadOnly } = await import("@/modules/email/providers/oauth");
    expect(oauthReadOnly()).toBe(true);
    const g = oauthConfig("gmail").scopes.join(" "), m = oauthConfig("outlook").scopes.join(" ");
    expect(g).toContain("gmail.readonly"); expect(g).not.toMatch(/send|modify|compose/);
    expect(m).toContain("Mail.Read"); expect(m).not.toMatch(/Send|ReadWrite/);
  });
  it("l'invio si abilita solo con EMAIL_OAUTH_ALLOW_SEND=true", async () => {
    process.env.EMAIL_OAUTH_ALLOW_SEND = "true";
    const { oauthConfig, oauthReadOnly } = await import("@/modules/email/providers/oauth");
    expect(oauthReadOnly()).toBe(false);
    expect(oauthConfig("gmail").scopes.join(" ")).toContain("gmail.send");
  });
});
