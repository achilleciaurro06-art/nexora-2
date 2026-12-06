# Attivare «Collega con Google / Microsoft»

Il codice è già pronto: servono solo le chiavi in Vercel (Production + Preview, tipo Sensitive), poi un nuovo deploy.
Dominio di produzione: sostituisci `<dominio>` (es. `nexora-2-achillesweb.vercel.app` o il dominio definitivo).

## Opzione sola lettura
Imposta `EMAIL_OAUTH_READONLY=true`: chiede solo `gmail.readonly` / `Mail.Read` (nessun permesso di invio). Con questa opzione l'invio dalle caselle OAuth non funziona.

## Google (Gmail)
1. https://console.cloud.google.com → nuovo progetto.
2. API e servizi → Libreria → abilita **Gmail API**.
3. Schermata consenso OAuth → Esterno → nome app, email assistenza, dominio, link a informativa privacy. Scope: `gmail.readonly` (+ `gmail.send` se non usi la sola lettura), `openid`, `email`.
4. Credenziali → Crea ID client OAuth → Applicazione web. URI di reindirizzamento autorizzato: `https://<dominio>/api/email/oauth/gmail/callback`.
5. Copia ID client e segreto → Vercel: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`.
6. Stato «Test»: aggiungi gli utenti in «Utenti di test» (max 100; il token scade dopo 7 giorni). Per uso pubblico serve la **verifica Google**: `gmail.readonly` è uno scope ristretto e richiede valutazione di sicurezza esterna (CASA), con informativa privacy pubblica e dominio verificato. Richiede settimane e ha un costo.

## Microsoft (Outlook / Microsoft 365)
1. https://entra.microsoft.com → Applicazioni → Registrazioni app → Nuova.
2. Tipi di account: «Account in qualsiasi directory e account Microsoft personali» (tenant `common`).
3. URI di reindirizzamento (Web): `https://<dominio>/api/email/oauth/outlook/callback`.
4. Certificati e segreti → nuovo segreto client (copia subito il VALORE).
5. Autorizzazioni API → Microsoft Graph, delegate: `Mail.Read`, `offline_access`, `openid`, `email`, `User.Read` (+ `Mail.Send` se non sola lettura).
6. Vercel: `MS_OAUTH_CLIENT_ID` (ID applicazione), `MS_OAUTH_CLIENT_SECRET`, facoltativa `MS_OAUTH_TENANT`.
7. Per organizzazioni con consenso amministratore, l'amministratore del tenant deve approvare i permessi.

## Dopo
Redeploy → in «Collega una casella» compare il pulsante «Collega con Google/Microsoft».
