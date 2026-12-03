# Politica di sicurezza — Lab_R

Versione sottoposta a verifica locale: 2.0.1. I risultati aggiornati sono in `tests/REPORT.md`. Non è un servizio di esecuzione remota né una sandbox per contenuti non fidati. È un ambiente didattico per script e pacchetti scelti consapevolmente dagli studenti; non impiegarlo per dati sensibili o come servizio multi-tenant isolato.

## Segnalazioni

Usare, quando la repository sarà pubblicata, la funzione privata **Security → Report a vulnerability** di GitHub se abilitata dal titolare; in alternativa contattare privatamente il responsabile didattico tramite i recapiti istituzionali già disponibili. Non pubblicare credenziali, dataset, exploit funzionanti o dettagli di una vulnerabilità non corretta nelle issue pubbliche. Indicare versione/commit, browser e sistema, impatto, riproduzione minima con dati sintetici e comportamento atteso. Non effettuare test di carico o attacchi contro GitHub, CDN o dispositivi di terzi.

## Gestione

Riprodurre in ambiente locale con dati sintetici; valutare il rischio e correggere su branch separato; eseguire suite di regressione e collaudo WebR; pubblicare la correzione con tag e hash aggiornati. In caso di compromissione del codice o di una dipendenza, sospendere Pages, revocare eventuali credenziali interessate, verificare commit e release, ripristinare una versione fidata e informare gli utenti. Nessun tempo di risposta è promesso.

Vedi `docs/THREAT_MODEL.md` e `docs/SECURITY_CONFIGURATION.md` per controlli e rischi residui.
