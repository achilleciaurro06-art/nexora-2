export const STATUSES = ["to_handle", "quote_to_prepare", "awaiting_reply", "to_recontact", "contacted", "done"] as const;
export type CrmStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<CrmStatus, string> = {
  to_handle: "Da gestire", quote_to_prepare: "Preventivo da preparare", awaiting_reply: "In attesa di risposta",
  to_recontact: "Da ricontattare", contacted: "Già contattato", done: "Completato / Archiviato",
};
export const PRIORITIES = ["low", "normal", "high"] as const;
export type CrmPriority = (typeof PRIORITIES)[number];
export const PRIORITY_LABEL: Record<CrmPriority, string> = { low: "Bassa", normal: "Normale", high: "Alta" };

export const CATEGORIES = [
  "quote_request", "info_request", "new_customer", "customer_reply", "order_confirmation", "complaint", "support_request",
  "commercial", "supplier", "collaborator", "newsletter", "advertising", "spam", "automatic", "other",
] as const;
export type CrmCategory = (typeof CATEGORIES)[number];
export const CATEGORY_LABEL: Record<CrmCategory, string> = {
  quote_request: "Richiesta di preventivo", info_request: "Richiesta di informazioni", new_customer: "Nuovo cliente", customer_reply: "Risposta di un cliente",
  order_confirmation: "Conferma ordine/preventivo", complaint: "Reclamo o problema", support_request: "Richiesta di assistenza", commercial: "Comunicazione commerciale",
  supplier: "Fornitore", collaborator: "Collaboratore", newsletter: "Newsletter", advertising: "Pubblicità", spam: "Spam", automatic: "Comunicazione automatica", other: "Da verificare",
};
/** Categorie che NON creano mai una scheda cliente. */
export const NON_CUSTOMER: ReadonlySet<CrmCategory> = new Set(["supplier", "collaborator", "newsletter", "advertising", "spam", "automatic", "commercial"]);
/** Sotto questa soglia la classificazione dell'AI non viene applicata: finisce in «Da verificare». */
export const MIN_CONFIDENCE = 0.6;
