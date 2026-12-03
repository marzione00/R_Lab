# Collaudo pre-distribuzione — Lab_R 2.0.1

La verifica automatica comprende test JavaScript, prove Chromium con simulazione e prove del runtime incluso su HTTPS locale. Prima di distribuire il link, completare su un'origine HTTPS dedicata e browser reali. Registrare data, modello dispositivo, OS, versione browser, versione R, versione WebR, operazioni ed esito; non convertire una mancata verifica in PASS.

## Deployment e sicurezza

- Caricare i contenuti ZIP, `.nojekyll` compreso; verificare HTTPS, console browser senza violazioni inattese della CSP, SRI e MIME dei moduli; verificare URL e scope di `sw.js`. Testare prima senza service worker e poi dopo attivazione; una nuova release deve aggiornare il nome cache e non miscelare risorse.
- Attivare protezioni account/repo documentate. Su percorso GitHub condiviso verificare avviso/avvio manuale; su hostname dedicato verificare separazione da Lab_Geo. Nessuna credenziale nelle risorse, nessuna scrittura GitHub dalle pagine degli studenti, nessuna Action attivata da R.
- Verificare che CSP blocchi script inline/handler/richieste non consentite nel documento e che non blocchi WebR valido. Non equiparare CSP a isolamento dei worker. Verificare cancellazione dati e chiusura schede, anche con cache libreria; se la cancellazione fallisce, usare impostazioni del browser.

## Motore WebR reale

1. Avviare R e controllare R.version.string, `sessionInfo()`, output console, errori/warning, grafici. Eseguire `tests/smoke.R`, scaricare CSV/RDS prodotti e verificare contenuto. Provare codice errato e reset in caso di blocco; verificare watchdog senza aspettarsi interruzione immediata.
2. Nel Package Manager caricare catalogo, confrontare con `webr_pkg_repos` e versione R; installare almeno ggplot2, dplyr, readxl, writexl e provare i blocchi commentati nello smoke test. Testare a parte sf, terra, gstat e randomForest se disponibili; se assenti registrare non disponibile, se presenti ma l'installazione fallisce registrare errore reale. Eseguire anche `install.packages()` da console. Esportare JSON e ripristinare, confrontare versioni.
3. Cache pacchetti opt-in su HTTPS dedicato: abilitare cache, installare un pacchetto compatibile tramite gestore, salvare cache, reset, ripristinare cache e usare `library()`. Misurare spazio. Provare fallimento quota, modalità senza salvataggio, cancellazione cache e dati locali. Non distribuire questa funzione se il percorso o il tipo di DB non sono confermati sul browser target.

## Dati, progetti e notebook

- CSV/Excel/TXT/RDS caricamento multiplo da file OS, download singolo/ZIP, rinomina e cartelle, output R. Wizard italiano (punto e virgola, decimale virgola); Data Viewer filtro e ordinamento; confrontare CSV esportato. Verificare archivi grandi, percorsi invalidi, HTML/SVG come testo, conferme di sovrascrittura.
- Creare progetto A, due script, file, notebook. Cambiare in B e controllare che oggetti R e file A siano assenti; tornare ad A, controllare bozze e file. Rinominare, duplicare, eliminare archivio. Riaprire dopo chiusura browser e crash. Verificare reset, salvataggio attivo/disattivo, altri tab. Verificare backup/restore ZIP senza runtime e backup RData con consenso separato. Non aprire contemporaneamente due schede per lavoro produttivo.
- Notebook: Markdown, MathML, due celle R, errore nella seconda, esecuzione sequenziale, salvataggio JSON, HTML offline inerte, stampa PDF; grafico salvato separatamente. Verificare esercizio JSON con test locale e consegna ZIP. Manifesto: confrontare SHA-256 dei file con strumento locale, sessionInfo e versioni.

## Device matrix

| Ambiente | Verifiche da effettuare |
|---|---|
| Windows/Linux Chrome e Firefox | layout desktop, tastiera, shortcut, focus, più schede, export |
| macOS Safari/Chrome | download, tastiera, CSP, WebR |
| iPad Safari verticale/orizzontale, Split View | touch, selezione, tastiera virtuale, barra simboli, file iPadOS, cambio orientamento |
| Android Chrome su tablet base e recente | memoria Lite/Standard, sospensione, tastiera, download |
| PWA installata (iPad/Android/desktop) | aggiunta Home, avvio, aggiornamento cache, offline shell e backup; non aspettarsi R offline |
| Accessibilità | navigazione tastiera, zoom 200%, focus visibile, lettori VoiceOver/TalkBack/NVDA, contrasto, controlli touch 44px |

Accettazione: studente completa un'esercitazione con soli browser e tablet, e con PC senza sacrificare il layout professionale. Ogni fallimento bloccante del motore, persistenza o CSP va risolto prima della distribuzione.
