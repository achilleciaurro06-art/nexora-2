# Attivare «Collega con Google / Microsoft»

Il codice è già pronto: servono solo le chiavi in Vercel (Production + Preview, tipo Sensitive), poi un nuovo deploy.
Dominio di produzione: sostituisci `<dominio>` (es. `nexora-2-achillesweb.vercel.app` o il dominio definitivo).

## Sola lettura (predefinita)
Di default il collegamento chiede SOLO `gmail.readonly` / `Mail.Read`: NEXORA non può inviare, rispondere, cancellare, spostare né cambiare lo stato di lettura. Solo se serve inviare dalle caselle OAuth, imposta `EMAIL_OAUTH_ALLOW_SEND=true` (aggiunge `gmail.send` / `Mail.Send`; per le nuove connessioni).

## Google (Gmail)
1. https://console.cloud.google.com → nuovo progetto.
2. API e servizi → Libreria → abilita **Gmail API**.
3. Schermata consenso OAuth → Esterno → nome app, email assistenza, dominio, link a informativa privacy. Scope: `gmail.readonly` (+ `gmail.send` solo con `EMAIL_OAUTH_ALLOW_SEND=true`), `openid`, `email`.
4. Credenziali → Crea ID client OAuth → Applicazione web. URI di reindirizzamento autorizzato: `https://<dominio>/api/email/oauth/gmail/callback`.
5. Copia ID client e segreto → Vercel: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`.
6. Stato «Test»: aggiungi gli utenti in «Utenti di test» (max 100; il token scade dopo 7 giorni). Per uso pubblico serve la **verifica Google**: `gmail.readonly` è uno scope ristretto e richiede valutazione di sicurezza esterna (CASA), con informativa privacy pubblica e dominio verificato. Richiede settimane e ha un costo.

## Microsoft (Outlook / Microsoft 365)
1. https://entra.microsoft.com → Applicazioni → Registrazioni app → Nuova.
2. Tipi di account: «Account in qualsiasi directory e account Microsoft personali» (tenant `common`).
3. URI di reindirizzamento (Web): `https://<dominio>/api/email/oauth/outlook/callback`.
4. Certificati e segreti → nuovo segreto client (copia subito il VALORE).
5. Autorizzazioni API → Microsoft Graph, delegate: `Mail.Read`, `offline_access`, `openid`, `email`, `User.Read` (+ `Mail.Send` solo con `EMAIL_OAUTH_ALLOW_SEND=true`).
6. Vercel: `MS_OAUTH_CLIENT_ID` (ID applicazione), `MS_OAUTH_CLIENT_SECRET`, facoltativa `MS_OAUTH_TENANT`.
7. Per organizzazioni con consenso amministratore, l'amministratore del tenant deve approvare i permessi.

## Dopo
Redeploy → in «Collega una casella» compare il pulsante «Collega con Google/Microsoft».

## Registrazione autonoma: impostazioni di Supabase Auth (progetto di produzione)
Authentication → Sign In / Providers → Email: **Allow new users to sign up** acceso e **Confirm email** acceso.
Authentication → URL Configuration: **Site URL** = il dominio di produzione; **Redirect URLs** deve includere `https://<dominio>/auth/callback`.
Le email di conferma e di recupero password partono da Supabase: per un uso reale configura un SMTP tuo (Authentication → SMTP Settings), perché il mittente predefinito ha limiti molto bassi.
Prima di usare la registrazione in produzione va applicata la migrazione `20261207000001_self_signup.sql`.
