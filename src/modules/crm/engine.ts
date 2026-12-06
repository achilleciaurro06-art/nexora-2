import type { CrmCategory, CrmPriority, CrmStatus } from "./types";
import { NON_CUSTOMER } from "./types";

/** Motore di stato del CRM: funzioni PURE (nessun accesso a database o AI), quindi verificabili una per una. */
export type Rel = {
  status: CrmStatus; priority: CrmPriority; summary: string; nextAction: string;
  lastEmailAt: string | null; lastInboundAt: string | null; lastOutboundAt: string | null; awaitingSince: string | null;
  quoteRequested: boolean; confirmed: boolean; manualLock: boolean; needsVerification: boolean;
};
export const emptyRel = (): Rel => ({
  status: "to_handle", priority: "normal", summary: "", nextAction: "", lastEmailAt: null, lastInboundAt: null, lastOutboundAt: null, awaitingSince: null,
  quoteRequested: false, confirmed: false, manualLock: false, needsVerification: false,
});

export type MailEvent = {
  direction: "inbound" | "outbound"; at: string; category: CrmCategory;
  needsReply: boolean; urgency: "low" | "normal" | "high"; isQuoteRequest: boolean; isConfirmation: boolean; isQuoteSent: boolean;
  summary?: string; nextAction?: string;
};
export type Change = { rel: Rel; changed: boolean; reason: string };

const later = (a: string | null, b: string) => (a && new Date(a) > new Date(b) ? a : b);

/** Giorno di calendario (Europe/Rome) di un istante, come AAAA-MM-GG. */
export function calendarDay(iso: string, tz = "Europe/Rome"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}
/** Giorni di calendario trascorsi tra due istanti (non ore: «3 giorni» = 3 date di calendario). */
export function calendarDaysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${calendarDay(fromIso)}T00:00:00Z`), b = Date.parse(`${calendarDay(toIso)}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/**
 * Applica una nuova email a una relazione. Regole (casi A–F):
 *  - con stato bloccato da una persona lo stato NON cambia: se arriva qualcosa che richiede azione si segnala «da verificare»;
 *  - email in arrivo → si toglie l'attesa; richiesta di preventivo → «Preventivo da preparare»; conferma → «Da gestire» con conferma segnalata;
 *  - email inviata dall'azienda → preventivo inviato o richiesta di risposta ⇒ «In attesa di risposta» (conteggio dalla data d'invio), altrimenti «Già contattato».
 */
export function applyMail(prev: Rel, ev: MailEvent): Change {
  const r: Rel = { ...prev, lastEmailAt: later(prev.lastEmailAt, ev.at) };
  if (ev.summary) r.summary = ev.summary;
  if (ev.nextAction) r.nextAction = ev.nextAction;
  let target: CrmStatus = prev.status, reason = "";

  if (ev.direction === "inbound") {
    r.lastInboundAt = later(prev.lastInboundAt, ev.at);
    r.awaitingSince = null;
    if (ev.urgency === "high" || ev.category === "complaint") r.priority = "high";
    if (ev.isQuoteRequest || ev.category === "quote_request") { target = "quote_to_prepare"; r.quoteRequested = true; reason = "Richiesta di preventivo ricevuta"; }
    else if (ev.isConfirmation || ev.category === "order_confirmation") { target = "to_handle"; r.confirmed = true; reason = "Il cliente ha confermato"; r.priority = r.priority === "low" ? "normal" : r.priority; }
    else if (ev.needsReply || ev.category === "complaint" || ev.category === "support_request" || ev.category === "info_request" || ev.category === "new_customer") { target = "to_handle"; reason = "Nuova email da gestire"; }
    else if (prev.status === "awaiting_reply" || prev.status === "to_recontact") { target = "contacted"; reason = "Il cliente ha risposto: nessuna azione richiesta"; }
    else if (prev.status === "done") { target = "done"; }
  } else {
    r.lastOutboundAt = later(prev.lastOutboundAt, ev.at);
    if (ev.isQuoteSent) { target = "awaiting_reply"; r.awaitingSince = ev.at; r.quoteRequested = prev.quoteRequested; reason = "Preventivo inviato"; }
    else if (ev.needsReply) { target = "awaiting_reply"; r.awaitingSince = ev.at; reason = "Email inviata che richiede risposta"; }
    else { target = "contacted"; r.awaitingSince = null; reason = "Email inviata"; }
  }

  if (prev.manualLock) {
    // lo stato scelto da una persona non si tocca: se la nuova email richiede azione, si chiede una verifica
    const wouldChange = target !== prev.status;
    r.status = prev.status; r.awaitingSince = prev.awaitingSince;
    r.needsVerification = prev.needsVerification || wouldChange;
    return { rel: r, changed: false, reason: wouldChange ? "Stato bloccato: da verificare" : "" };
  }
  r.status = target;
  r.needsVerification = false;
  return { rel: r, changed: target !== prev.status, reason };
}

/** Passa ad «Da ricontattare» dopo N giorni di calendario dall'ultimo invio che richiedeva risposta. */
export function applyOverdue(prev: Rel, nowIso: string, days: number): Change {
  if (prev.manualLock || prev.status !== "awaiting_reply" || !prev.awaitingSince) return { rel: prev, changed: false, reason: "" };
  if (calendarDaysBetween(prev.awaitingSince, nowIso) < days) return { rel: prev, changed: false, reason: "" };
  return { rel: { ...prev, status: "to_recontact" }, changed: true, reason: `Nessuna risposta da ${days} giorni` };
}

/** Giorni di ritardo oltre la soglia (0 se in tempo o non in attesa). */
export function delayDays(rel: Pick<Rel, "status" | "awaitingSince">, nowIso: string, days: number): number {
  if (!rel.awaitingSince || (rel.status !== "awaiting_reply" && rel.status !== "to_recontact")) return 0;
  return Math.max(0, calendarDaysBetween(rel.awaitingSince, nowIso) - days);
}
export const daysWaiting = (rel: Pick<Rel, "awaitingSince">, nowIso: string): number => (rel.awaitingSince ? calendarDaysBetween(rel.awaitingSince, nowIso) : 0);

export const createsCustomerCard = (c: CrmCategory): boolean => !NON_CUSTOMER.has(c);
