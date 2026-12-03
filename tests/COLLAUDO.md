# Collaudo pre-distribuzione — Lab_R 2.0.2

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

## Regressioni specifiche 2.0.2

- Con storage rallentato, rinominare il progetto e verificare che notebook e schede restino intatti; durante l’operazione i controlli del laboratorio sono temporaneamente inerti. Ripetere simulando un errore di scrittura: nome precedente conservato e controlli nuovamente disponibili.
- Eseguire un notebook con prima cella lenta: aggiunta, riordino ed eliminazione devono restare disabilitati fino alla fine. Le celle devono essere eseguite una sola volta nell’ordine iniziale. Verificare anche l’arresto su errore.
- Importare uno script di 50.000 lettere e provare parentesi/virgolette dopo un prefisso lungo: l’interfaccia deve restare utilizzabile. Confrontare anche evidenziazione e inserimento di parentesi su codice R normale.
- Simulare quota IndexedDB esaurita per i file, poi salvare solo lo script: l’avviso sui file non salvati deve rimanere. Dopo un salvataggio file riuscito deve scomparire. Controllare i messaggi con tastiera, tablet e lettore di schermo.
- Eseguire `python3 tools/check.py --browser` e registrare browser, sistema e risultati prima della distribuzione della nuova versione.

## Workbench 2.1.0

1. Aprire «Script e progetto» per i comandi secondari, «Gestisci progetto» per backup e gestione, «Preferenze e sessione» per la sospensione salvataggi.
2. Ctrl/⌘ K: cercare «Notebook», eseguire il comando e chiudere con Escape. Verificare che il focus torni al controllo precedente e che i comandi R siano disabilitati durante un calcolo.
3. Aprire due script e usare «Cerca negli script»: la selezione deve saltare alla riga e al file corretti. Verificare completamento di `mtcars$`, `lm(mpg ~ wt, da`, `stats::` con R attivo; verificare il fallback offline.
4. Sul desktop trascinare il divisore editor/risultati, poi usare frecce/Home/End da tastiera. Ricaricare e verificare la proporzione salvata. A 390 px e in modalità tablet il divisore deve sparire e i comandi restare accessibili.
5. Creare un data.frame con 251 righe e 35 colonne e un valore cercato alla riga 230. Verificare filtro case-insensitive, azzeramento del filtro, paginazione e navigazione delle colonne; ordinare numeri, fattori e date con NA in coda. Verificare CSV completo e CSV della sola pagina.
6. In una cella notebook eseguire `plot(1:10)`, salvare, ricaricare ed esportare HTML. La stessa figura deve comparire nel report; nessuna immagine remota deve essere caricata. Modificare la cella e verificare l’avviso di risultato da aggiornare; riordinarla e verificare l’invalidazione degli altri risultati.
7. Con un notebook in esecuzione provare riordino, eliminazione e cambio progetto: devono restare bloccati. Superare il budget delle figure: il messaggio deve spiegare l’omissione senza impedire il salvataggio delle celle.
8. Verificare zoom dei grafici, chiusura del dialogo e stampa del notebook con figure. Controllare il footer compatto e i link a licenze/attribuzioni.

Per ripetere le regressioni R con le espressioni generate dal workbench, aprire `tests/workspace-smoke.R` nell’editor ed eseguire tutto in una sessione di prova. L’ultima riga deve stampare `PASS`.
