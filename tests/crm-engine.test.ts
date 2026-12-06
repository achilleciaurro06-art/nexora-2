import { describe, expect, it } from "vitest";
import { applyMail, applyOverdue, calendarDaysBetween, createsCustomerCard, delayDays, emptyRel, type MailEvent } from "@/modules/crm/engine";

const ev = (o: Partial<MailEvent>): MailEvent => ({ direction: "inbound", at: "2026-12-01T10:00:00Z", category: "info_request", needsReply: true, urgency: "normal", isQuoteRequest: false, isConfirmation: false, isQuoteSent: false, ...o });

describe("CRM engine", () => {
  it("A: nuova richiesta → Da gestire", () => expect(applyMail(emptyRel(), ev({})).rel.status).toBe("to_handle"));
  it("B: richiesta di preventivo → Preventivo da preparare", () => {
    const c = applyMail(emptyRel(), ev({ category: "quote_request", isQuoteRequest: true }));
    expect(c.rel.status).toBe("quote_to_prepare"); expect(c.rel.quoteRequested).toBe(true);
  });
  it("C: preventivo inviato → In attesa, conteggio dalla data d'invio", () => {
    const c = applyMail(applyMail(emptyRel(), ev({ isQuoteRequest: true })).rel, ev({ direction: "outbound", at: "2026-12-02T09:00:00Z", isQuoteSent: true, needsReply: false }));
    expect(c.rel.status).toBe("awaiting_reply"); expect(c.rel.awaitingSince).toBe("2026-12-02T09:00:00Z");
  });
  it("D: dopo 3 giorni di calendario → Da ricontattare; prima no", () => {
    const w = applyMail(emptyRel(), ev({ direction: "outbound", at: "2026-12-02T09:00:00Z", needsReply: true })).rel;
    expect(applyOverdue(w, "2026-12-04T21:00:00Z", 3).changed).toBe(false);
    const late = applyOverdue(w, "2026-12-05T08:00:00Z", 3);
    expect(late.rel.status).toBe("to_recontact"); expect(delayDays(late.rel, "2026-12-07T08:00:00Z", 3)).toBe(2);
  });
  it("D: il conteggio parte dall'ultimo invio che richiede risposta, non dall'ultima email", () => {
    let r = applyMail(emptyRel(), ev({ direction: "outbound", at: "2026-12-01T09:00:00Z", needsReply: true })).rel;
    r = applyMail(r, ev({ direction: "outbound", at: "2026-12-04T09:00:00Z", needsReply: true })).rel;
    expect(r.awaitingSince).toBe("2026-12-04T09:00:00Z");
    expect(applyOverdue(r, "2026-12-05T09:00:00Z", 3).changed).toBe(false);
  });
  it("D: un'email inviata che non richiede risposta non avvia il conteggio", () => {
    const r = applyMail(emptyRel(), ev({ direction: "outbound", needsReply: false })).rel;
    expect(r.status).toBe("contacted"); expect(r.awaitingSince).toBeNull();
    expect(applyOverdue(r, "2027-01-01T00:00:00Z", 3).changed).toBe(false);
  });
  it("E: la risposta del cliente toglie l'attesa e torna da gestire", () => {
    const w = applyMail(emptyRel(), ev({ direction: "outbound", needsReply: true })).rel;
    const c = applyMail(w, ev({ at: "2026-12-03T10:00:00Z", category: "customer_reply" }));
    expect(c.rel.status).toBe("to_handle"); expect(c.rel.awaitingSince).toBeNull();
  });
  it("E: risposta senza azione richiesta → Già contattato", () => {
    const w = applyMail(emptyRel(), ev({ direction: "outbound", needsReply: true })).rel;
    expect(applyMail(w, ev({ category: "customer_reply", needsReply: false })).rel.status).toBe("contacted");
  });
  it("F: conferma del cliente segnalata", () => {
    const c = applyMail(emptyRel(), ev({ category: "order_confirmation", isConfirmation: true, needsReply: false }));
    expect(c.rel.confirmed).toBe(true); expect(c.rel.status).toBe("to_handle");
  });
  it("stato manuale: non sovrascritto, si chiede verifica", () => {
    const locked = { ...emptyRel(), status: "done" as const, manualLock: true };
    const c = applyMail(locked, ev({}));
    expect(c.rel.status).toBe("done"); expect(c.rel.needsVerification).toBe(true); expect(c.changed).toBe(false);
    expect(applyOverdue({ ...locked, status: "awaiting_reply", awaitingSince: "2026-01-01T00:00:00Z" }, "2026-12-01T00:00:00Z", 3).changed).toBe(false);
  });
  it("giorni di calendario, non ore", () => {
    expect(calendarDaysBetween("2026-12-01T22:30:00Z", "2026-12-04T00:30:00Z")).toBe(3); // 23:30 → 01:30 del giorno dopo (Roma)
    expect(calendarDaysBetween("2026-12-01T08:00:00Z", "2026-12-01T20:00:00Z")).toBe(0);
  });
  it("newsletter, spam, fornitori non creano schede", () => {
    for (const c of ["newsletter", "advertising", "spam", "automatic", "supplier", "collaborator", "commercial"] as const) expect(createsCustomerCard(c)).toBe(false);
    for (const c of ["quote_request", "info_request", "new_customer", "other"] as const) expect(createsCustomerCard(c)).toBe(true);
  });
});

import { ruleClassify } from "@/modules/crm/rules";
describe("CRM rules (pre-filtro senza AI)", () => {
  const base = { direction: "inbound" as const, subject: "x", body: "ciao" };
  it("no-reply e risposte automatiche", () => {
    expect(ruleClassify({ ...base, fromAddress: "noreply@banca.it" })?.category).toBe("automatic");
    expect(ruleClassify({ ...base, fromAddress: "mario@x.it", subject: "Risposta automatica: fuori sede" })?.category).toBe("automatic");
  });
  it("newsletter con disiscrizione", () => {
    expect(ruleClassify({ ...base, fromAddress: "newsletter@shop.it", body: "Offerte… Annulla l'iscrizione qui" })?.category).toBe("newsletter");
  });
  it("una persona normale passa all'AI; l'inviata non è mai scartata", () => {
    expect(ruleClassify({ ...base, fromAddress: "cliente@azienda.it", body: "Vorrei un preventivo" })).toBeNull();
    expect(ruleClassify({ ...base, direction: "outbound", fromAddress: "noreply@mia.it" })).toBeNull();
  });
});

import { detect } from "@/modules/email/autodetect";
describe("riconoscimento automatico della casella", () => {
  it("provider noti", () => {
    expect(detect("a@libero.it").candidates[0]?.imap.host).toBe("imapmail.libero.it");
    expect(detect("a@gmail.com").oauth).toBe("gmail");
    expect(detect("a@hotmail.it").oauth).toBe("outlook");
  });
  it("dominio aziendale ospitato su Google/Microsoft/Aruba riconosciuto dall'MX", () => {
    expect(detect("info@azienda.it", ["aspmx.l.google.com."]).oauth).toBe("gmail");
    expect(detect("info@azienda.it", ["azienda-it.mail.protection.outlook.com"]).oauth).toBe("outlook");
    expect(detect("info@azienda.it", ["mx.aruba.it"]).candidates[0]?.imap.host).toBe("imaps.aruba.it");
  });
  it("dominio sconosciuto: nomi comuni, indirizzo non valido: nessun tentativo", () => {
    const d = detect("info@azienda.it", ["mail.altro.net"]);
    expect(d.oauth).toBeNull(); expect(d.candidates.length).toBe(4); expect(d.candidates[0]?.imap.host).toBe("mail.azienda.it");
    expect(detect("non-un-indirizzo").candidates).toEqual([]);
  });
});
