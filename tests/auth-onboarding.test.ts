import { describe, expect, it, beforeEach, vi } from "vitest";
import { activationSchema, forgotPasswordSchema, resetPasswordSchema } from "@/modules/auth/schemas";

const base = { code: "ABCD-EFGH-IJKL", fullName: "Mario Rossi", orgName: "Rossi Srl", email: "Mario@Rossi.it", password: "una-password-lunga", confirmPassword: "una-password-lunga" };

describe("registrazione con codice di attivazione: validazione", () => {
  it("accetta dati corretti e normalizza l'email", () => {
    const r = activationSchema.safeParse(base);
    expect(r.success && r.data.email).toBe("mario@rossi.it");
  });
  it("rifiuta password diverse", () => {
    const r = activationSchema.safeParse({ ...base, confirmPassword: "un'altra-password" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.flatten().fieldErrors.confirmPassword?.[0]).toMatch(/non coincidono/);
  });
  it("rifiuta password corta, nome e azienda mancanti, email non valida", () => {
    expect(activationSchema.safeParse({ ...base, password: "corta", confirmPassword: "corta" }).success).toBe(false);
    expect(activationSchema.safeParse({ ...base, fullName: "" }).success).toBe(false);
    expect(activationSchema.safeParse({ ...base, orgName: " " }).success).toBe(false);
    expect(activationSchema.safeParse({ ...base, code: "" }).success).toBe(false); // il codice di attivazione è obbligatorio
    expect(activationSchema.safeParse({ ...base, email: "non-email" }).success).toBe(false);
  });
  it("recupero e reimpostazione password", () => {
    expect(forgotPasswordSchema.safeParse({ email: "a@b.it" }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "x" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "una-password-lunga", confirmPassword: "diversa-diversa" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "una-password-lunga", confirmPassword: "una-password-lunga" }).success).toBe(true);
  });
});

describe("OAuth: solo permessi di lettura", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://x.test"; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "pk-0123456789"; process.env.SUPABASE_SERVICE_ROLE_KEY = "sk-0123456789";
    process.env.EMAIL_ENCRYPTION_KEY = "a".repeat(64);
    process.env.GOOGLE_OAUTH_CLIENT_ID = "google-client-id"; process.env.GOOGLE_OAUTH_CLIENT_SECRET = "google-client-secret";
    process.env.MS_OAUTH_CLIENT_ID = "ms-client-id-xx"; process.env.MS_OAUTH_CLIENT_SECRET = "ms-client-secret-x";
  });
  it("Google: solo gmail.readonly (+ identità); nessun invio, modifica o cancellazione", async () => {
    const { oauthConfig } = await import("@/modules/email/providers/oauth");
    const g = oauthConfig("gmail").scopes;
    expect(g).toContain("https://www.googleapis.com/auth/gmail.readonly");
    expect(g.filter((x) => x.includes("googleapis.com/auth/gmail") || x.includes("mail.google.com"))).toEqual(["https://www.googleapis.com/auth/gmail.readonly"]);
  });
  it("Microsoft: solo Mail.Read + permessi tecnici (accesso, rinnovo, profilo); niente Mail.Send né ReadWrite", async () => {
    const { oauthConfig } = await import("@/modules/email/providers/oauth");
    const m = oauthConfig("outlook").scopes;
    expect(m).toContain("https://graph.microsoft.com/Mail.Read");
    expect(m.filter((x) => /Mail\./.test(x))).toEqual(["https://graph.microsoft.com/Mail.Read"]);
    expect(m).toEqual(expect.arrayContaining(["offline_access", "openid", "email"]));
  });
});
