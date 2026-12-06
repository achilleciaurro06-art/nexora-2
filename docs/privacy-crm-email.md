# Privacy: analisi delle email nel CRM (Controllo clienti)

> Bozza operativa, NON consulenza legale. Va rivista dal consulente privacy / DPO del titolare prima dell'uso.

## Cosa fa il sistema
- Legge i messaggi della casella aziendale collegata (in arrivo e inviati) per classificarli (cliente, richiesta preventivo, fornitore, newsletter, spam…) e aggiornare le schede clienti.
- Non cancella, non sposta, non risponde. Non invia email ai clienti senza un'azione esplicita di un utente.
- Newsletter, pubblicità, spam e fornitori non creano schede cliente.
- Il testo delle email è trattato come dato non attendibile: eventuali istruzioni contenute nei messaggi non vengono eseguite.
- All'AI (Gemini) si invia solo l'oggetto e i primi 2.500 caratteri del testo, per le email che le regole automatiche non scartano.
- Ogni cambio di stato è registrato (audit); l'utente può correggere o bloccare la classificazione.

## Base giuridica (da confermare col consulente)
Legittimo interesse del titolare (art. 6.1.f GDPR) e/o esecuzione di misure precontrattuali/contratto (art. 6.1.b) per la gestione dei rapporti commerciali. Effettuare un bilanciamento (LIA) e documentarlo.

## Adempimenti
1. Informativa a clienti/contatti: indicare analisi automatica delle email per gestione commerciale, fornitori coinvolti, tempi di conservazione, diritti.
2. Registro dei trattamenti (art. 30): aggiungere la voce "CRM basato sulle email".
3. Responsabili del trattamento (art. 28): DPA con Supabase, Vercel, Google (Gemini), eventuale provider email. Verificare regione dei dati e trasferimenti extra-UE (clausole contrattuali standard).
4. Caselle dei dipendenti: usare caselle aziendali condivise (info@, commerciale@). Per caselle personali servono policy interna e informativa ai lavoratori (art. 4 Statuto dei lavoratori, controllo a distanza).
5. Decisioni automatizzate (art. 22): l'AI propone, una persona conferma; nessuna decisione con effetti giuridici sul cliente.
6. Valutare una DPIA se il trattamento è su larga scala.
7. Se NEXORA è offerto a terzi: voi siete responsabile del trattamento, il cliente è titolare; serve un DPA con ciascun cliente.
8. Conservazione: definire per quanto tempo restano messaggi e analisi.

## Testo di informativa (bozza)
«Per gestire le richieste e i rapporti commerciali utilizziamo un sistema che legge in sola lettura la casella di posta aziendale e classifica automaticamente i messaggi, per organizzare le comunicazioni con clienti e potenziali clienti. I messaggi non vengono modificati né cancellati, e nessuna risposta è inviata automaticamente. Una parte del testo può essere elaborata da fornitori di servizi di intelligenza artificiale che agiscono come responsabili del trattamento. Base giuridica: legittimo interesse e misure precontrattuali. Conservazione: [indicare]. Hai diritto di accesso, rettifica, cancellazione, opposizione e reclamo al Garante. Contatti: [titolare/DPO].»

## Avviso da mostrare prima di collegare una casella
«Collegando la casella autorizzi NEXORA a leggere i messaggi per classificarli. Assicurati di essere autorizzato a farlo per questa casella e che i mittenti siano stati informati.»
