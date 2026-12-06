import type { CrmCategory } from "./types";

/**
 * Pre-filtro SENZA AI: riconosce posta automatica o di massa da indirizzo, oggetto e testo, così non si spendono token
 * e newsletter/pubblicità/spam non arrivano mai al CRM. È volutamente prudente: nel dubbio non decide (→ null) e passa all'AI.
 */
export type RuleInput = { fromAddress: string; subject: string; body: string; direction: "inbound" | "outbound" };
export type RuleResult = { category: CrmCategory; confidence: number; reason: string } | null;

const AUTO_LOCAL = /^(no-?reply|do-?not-?reply|donotreply|mailer-daemon|postmaster|bounce[s]?|notifications?|notification|automated?|auto-?reply|system)(\b|[._+-])/i;
const BULK_LOCAL = /^(newsletter|news|marketing|promo(zioni)?|offerte|info-?mailing|mailing|digest)(\b|[._+-])/i;
const AUTO_SUBJECT = /(risposta automatica|auto-?reply|automatic reply|out of office|fuori sede|non sono in ufficio|delivery status notification|undeliverable|mail delivery failed|messaggio non recapitato)/i;
const UNSUB = /(annulla (la |l['’])?(tua )?iscrizione|disiscriv|cancella (la )?(tua )?iscrizione|unsubscribe|opt[- ]?out|gestisci le tue preferenze|manage (your )?(email )?preferences|view (this email )?in (your )?browser|visualizza (questa email )?nel browser)/i;

export function ruleClassify(i: RuleInput): RuleResult {
  if (i.direction === "outbound") return null; // la posta inviata dall'azienda non si scarta mai con queste regole
  const local = i.fromAddress.split("@")[0] ?? "";
  if (AUTO_SUBJECT.test(i.subject)) return { category: "automatic", confidence: 0.95, reason: "Risposta o notifica automatica (oggetto)" };
  if (AUTO_LOCAL.test(local)) return { category: "automatic", confidence: 0.9, reason: "Mittente automatico (no-reply)" };
  if (BULK_LOCAL.test(local) && UNSUB.test(i.body)) return { category: "newsletter", confidence: 0.92, reason: "Mittente di newsletter con link di disiscrizione" };
  if (UNSUB.test(i.body) && i.body.length > 1500) return { category: "newsletter", confidence: 0.75, reason: "Messaggio di massa con link di disiscrizione" };
  return null;
}
