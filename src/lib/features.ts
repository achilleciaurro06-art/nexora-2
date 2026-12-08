/**
 * Interruttore delle funzioni «collegamento email» e «Controllo clienti» (CRM dalle email).
 * Spente di default: il codice e i dati restano, ma interfaccia, rotte e sincronizzazione sono nascosti.
 * Per riaccenderle: variabile d'ambiente FEATURE_EMAIL_CRM=true e nuovo deploy.
 */
export const emailCrmEnabled = (): boolean => process.env.FEATURE_EMAIL_CRM === "true";
