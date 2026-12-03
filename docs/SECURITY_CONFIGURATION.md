# Configurazione GitHub e pubblicazione sicura — checklist del titolare

Le seguenti impostazioni NON possono essere abilitate inserendo un file nella repository: vanno configurate dal proprietario nell'account GitHub. Non sono attive né verificate in questa consegna.

## 1. Separazione dell'origine

Per la classe, raccomandazione: creare un'organizzazione GitHub Free dedicata al laboratorio con un nome disponibile, poi una repository pubblica `<nome-organizzazione>.github.io`, pubblicando alla radice. L'URL sarà `https://<nome-organizzazione>.github.io/`. Non riutilizzare l'origine per altri siti con dati o accessi importanti. Non serve acquistare un dominio. Se si sceglie `marzione00.github.io/Lab_R/` per una prova, Lab_Geo e Lab_R hanno la stessa origine: il sito presenta un avviso e richiede un avvio manuale di R. Non trattare dati riservati. Non modificare la repository Lab_Geo.

## 2. Account e permessi

- [ ] Account protetto da 2FA/passkey e recovery codes custoditi offline; abilitare 2FA obbligatoria nell'organizzazione se possibile.
- [ ] Repository pubblica; scrittura limitata ai manutentori fidati. Studenti senza accesso in scrittura, nessun token o segreto nel frontend.
- [ ] Ridurre GitHub App, PAT e chiavi SSH ai permessi minimi; revocare quelli inutilizzati. Nessuna credenziale necessaria per l'app.
- [ ] Settings → Pages: deploy da branch `main`, root; **Enforce HTTPS** se disponibile. Controllare URL e commit effettivamente pubblicati.

## 3. Regole dei branch e analisi

Dopo il primo commit, Settings → Rules → Rulesets / Branches: creare una regola attiva per `main`. Bloccare force push e cancellazione del branch; richiedere PR prima del merge quando il gruppo ha almeno un revisore indipendente. Limitare i bypass; non configurare requisiti che blocchino l'unico titolare senza un percorso di recupero. Valutare commit firmati e regole sui tag di release. Testare la regola con un branch innocuo prima di procedere. Non accettare o eseguire automaticamente codice proposto da terzi.

- [ ] Settings → Security and quality: abilitare secret scanning/push protection e gli avvisi di dipendenza disponibili per repository pubbliche; private vulnerability reporting se disponibile.
- [ ] Valutare CodeQL/code scanning per JS (workflow opzionale: non presente nella release), senza workflow che eseguano il codice R degli studenti. Se si abilitano scansioni, controllare le policy di utilizzo/costi GitHub.
- [ ] Dependabot non segue automaticamente URL CDN hardcoded o tutti i pacchetti R scaricati dagli studenti: monitorare manualmente gli aggiornamenti di WebR, R, browser e servizi CDN.
- [ ] Issues, wiki, discussions: disabilitare ciò che non serve, moderare segnalazioni e contributi. Non usare `pull_request_target` per eseguire codice non fidato; eventuali workflow futuri con permessi di sola lettura salvo necessità documentata.

## 4. Integrità e release

Prima di pubblicare: `python3 tools/verify_release.py`, `node --test tests/*.test.mjs` e `python3 tests/browser.test.py` (Playwright/Chromium già installati o disponibili in un ambiente di test). Conservare il ZIP e il suo SHA-256 in un luogo fidato, separato dalla repository. Creare tag `v2.0.2` e registrare commit. Se si modificano i file, ricalcolare SRI per CSS/entrypoint e manifesto SHA-256 con `python3 tools/verify_release.py --refresh` solo dopo revisione. Il manifesto non è una firma e non autentica i CDN.

Il runtime verificato è incluso in `vendor/webr/` e va pubblicato sotto la stessa origine di `index.html`. Il repository dei pacchetti è esterno. Identità dell’archivio upstream, hash e licenze sono in README e NOTICE.

## 5. Collaudo e incidenti

Prima della distribuzione eseguire tutta la tabella in `tests/COLLAUDO.md` con dati sintetici. Verificare assenza di errori CSP bloccanti, avvio reale, installazione pacchetti, download, persistenza, cancellazione su due schede, reset dopo calcolo lungo e comportamento da iPad/Android. Se CSP blocca una risorsa necessaria, identificare la sorgente ufficiale e restringere l'eventuale modifica al minimo; non aggiungere `unsafe-inline`, `unsafe-eval` o domini wildcard per aggirare un errore.

In caso di compromissione, sospendere Pages e seguire `SECURITY.md`. Non fare test di carico o attacchi sulle infrastrutture pubbliche. Usare solo fixture locali.

## 6. Costi e limiti

Nessun workflow personalizzato è incluso. Le attività R degli studenti non attivano Actions. Il deploy Pages può utilizzare il workflow gestito da GitHub; per repository pubblica e runner standard non si prevedono costi di elaborazione ordinaria, ferme restando policy e quote. Non abilitare runner a pagamento o servizi proxy. GitHub Pages può limitare il traffico e la disponibilità; la sicurezza non è un SLA.

Documentazione ufficiale: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches ; https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-security-and-analysis-settings-for-your-repository ; https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits ; https://docs.github.com/en/billing/concepts/product-billing/github-actions .

## Distribuzione 2.0.2

Pubblicare anche `manifest.webmanifest`, `sw.js` e icone. Controllare che lo scope del service worker sia soltanto la directory del laboratorio. Incrementare il nome della cache dello shell per ogni release; non cacheare risposte arbitrarie o dati degli studenti. Preferire origine HTTPS dedicata; la cache libreria IDBFS è sperimentale e non si abilita su percorsi GitHub Pages condivisi. Verificarne cancellazione e compatibilità prima di proporla agli studenti.
