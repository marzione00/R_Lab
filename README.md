# GeoStat Lab · R Scientific Workbench — Lab_R 2.0.1

Laboratorio didattico R per PC, Mac e tablet, con identità grafica derivata da [GeoStat Lab](https://marzione00.github.io/Lab_Geo/). Un'unica codebase statica; l'interprete R WebAssembly (WebR 0.6.0) lavora nel browser, non su GitHub Actions. Il runtime webR 0.6.0 è incluso nella cartella `vendor/webr/`. Il browser carica il motore dallo stesso sito del laboratorio. I pacchetti aggiuntivi si installano dal repository binario webR.

## Avvio e pubblicazione

1. Creare una repository pubblica `Lab_R` su <https://github.com/new>. Per isolamento più forte, usare un'organizzazione/hostname dedicato. Non sovrascrivere Lab_Geo.
2. Estrarre lo ZIP della distribuzione e caricare i contenuti nella radice della repository, compresi `index.html`, `assets/`, `vendor/`, `sw.js`, `manifest.webmanifest` e `.nojekyll`. Se il file `.nojekyll` nascosto non viene caricato, crearlo esplicitamente.
3. GitHub → Settings → Pages → Build and deployment → Deploy from a branch → `main`, `/ (root)` → Save. Attendere il deployment GitHub e usare il link pubblicato. Il percorso personale `https://marzione00.github.io/Lab_R/` è un indirizzo previsto, non una conferma di pubblicazione. Su un percorso `github.io` condiviso l'avvio di R richiede una conferma esplicita.
4. Attivare le protezioni amministrative secondo [SECURITY_CONFIGURATION](docs/SECURITY_CONFIGURATION.md) ed eseguire [COLLAUDO](tests/COLLAUDO.md) e `tests/smoke.R` prima della distribuzione agli studenti.

Per lo sviluppo locale, dalla directory che contiene `index.html` eseguire `python3 -m http.server 8000 --bind 127.0.0.1` e aprire `http://localhost:8000/`. Non aprire `index.html` con `file://`. Per PWA e hash usare HTTPS; l'app registra il service worker solo su HTTPS. Non serve Node o Python sul dispositivo dello studente.

## Funzioni e limiti

| Area | Implementazione 2.0.1 |
|---|---|
| Interfaccia | Tema blu notte/oro/azzurro; desktop a più pannelli (explorer, editor, console, ispettore), tablet a schede; selettore Auto/Desktop/Tablet, modalità lavoro, navigazione rapida, focus pannello, font regolabile, proporzioni predefinite, scorciatoie, simboli touch. Non drag-resize continuo né validazione completa WCAG. |
| IDE | Editor R numerato/colorato, fino a 24 schede con bozze separate, ricerca/sostituzione, completamento manuale di funzioni comuni e oggetti, parentesi/indentazione per tastiera fisica, controllo sintattico R, help locale, cronologia console e 8 checkpoint manuali. Non include language server R completo, argomenti contestuali o linting continuo. |
| Progetti | Fino a 20 progetti locali; crea, cambia, rinomina, duplica, elimina progetti archiviati. Transazione IndexedDB per cambio progetto con riavvio sessione e archivio di script/file/notebook. Evitare più schede concorrenti. Gli oggetti R in RAM non passano al nuovo progetto. |
| File | Import multiplo, drag/drop, filtro, explorer, percorso relativo e spostamento/rinomina, anteprima inerte, download singolo o ZIP. File in `/lab-r`, 32 MiB max singolo (16 MiB profilo Lite per import), 96 MiB complessivi, 1000 voci. ZIP STORE rigoroso, non accetta archivi compressi generici. |
| Dati | Wizard CSV/TXT con suggerimento separatore, decimale, header, encoding e NA; supporto Excel tramite pacchetti compatibili. Data Viewer limitato a 100 × 30, filtro e ordinamento sulla sola anteprima, CSV con neutralizzazione formule; summary dell'oggetto completo. |
| Pacchetti | Catalogo dinamico della versione R in esecuzione (`webr_pkg_repos`/`bin/emscripten/contrib/major.minor`, esattamente come install.R WebR 0.6.0), ricerca/paginazione, installati/caricati, versioni differenti, informazioni dipendenze, profili disciplinari, installazione, ripristino JSON, confronto versioni e diagnostica. Non è compatibile con tutto CRAN; non compila dai sorgenti. |
| Cache pacchetti | Esperimento esplicito IDBFS: su HTTPS e origine dedicata, abilita/ripristina, installa via gestore con `mount=FALSE` nel percorso dedicato, salva manualmente (`syncfs`), elimina. Default OFF; non garantisce il riuso dei pacchetti installati via console. Le prove su Chromium e sui dispositivi da verificare sono riportate in `tests/REPORT.md`. |
| Notebook | Celle testo Markdown/MathML (sottoinsieme LaTeX) e R, esecuzione singola/sequenziale con output testuale, riordino, JSON nel progetto, HTML statico sicuro, script R, stampa/PDF. I grafici sono consultabili ed esportabili PNG nel pannello Grafici, anche salvandoli nei file del progetto; non ancora incorporati automaticamente nelle relazioni. Non è Quarto/R Markdown completo. |
| Riproducibilità | Manifesto JSON con SHA-256 dei file e script, versioni R/WebR/pacchetti, sessionInfo e seed corrente. Non è un lockfile a versioni garantite: i binari potrebbero cambiare/scomparire. |
| Didattica | Due esercitazioni dimostrative, editor testo/script/test docente, import/export JSON, autovalutazione volontaria in R, consegna ZIP. Non certifica voti. |
| PWA | Manifesto, icone, cache dei soli file statici noti, installazione browser compatibile; offline editor e progetti locali dopo prima visita riuscita. Non garantisce avvio R offline né pacchetti offline. |
| Sicurezza | Protezioni 1.2 conservate e testate; nuovi limiti di metadati, escape HTML/MathML, convalida progetti, SHA/SRI locali, nessun workflow, cancellazione e sospensione salvataggi. Non è una sandbox inviolabile. |

Funzioni non incluse in questa versione: localizzazione IT/EN completa, visualizzatore cartografico dedicato, language server completo, grafici incorporati automaticamente nei notebook, cache offline garantita dell'interprete, ridimensionamento libero dei pannelli tramite drag, certificazione WCAG. Le analisi spaziali restano possibili in R con pacchetti compatibili. PDF/SVG vettoriali possono essere generati via `pdf()`, `svg()` o device compatibili e scaricati dal pannello File, previa verifica WebR.

## R, catalogo e compatibilità

```r
install.packages("ggplot2")
library(ggplot2)
ggplot(mtcars, aes(wt, mpg)) + geom_point()
```

Il sito serve il motore incluso e contatta il repository dei pacchetti quando richiesto. Il catalogo è interrogato dal runtime; un risultato positivo non certifica l'intero pacchetto. Non viene installato alcun pacchetto automaticamente all'apertura di un progetto dal frontend; la shim `library()` di WebR può scaricare un pacchetto mancante su richiesta del codice dell'utente. Il canale `PostMessage` è scelto per GitHub Pages; non garantisce interruzione immediata o input R interattivi. Reset ricarica la pagina e perde oggetti in RAM.

## Salvataggio, recupero e sicurezza

Bozze e metadati in IndexedDB; copia di emergenza del solo script attivo in localStorage vincolata al progetto. Il profilo Standard/Avanzato prova a sincronizzare i file di R dopo l'esecuzione nei limiti del progetto; Lite evita tale sincronizzazione automatica. Il backup ZIP senza RData funziona anche senza runtime R. L'esportazione completa con RData richiede R; l'importazione di RData richiede conferma separata perché può eseguire codice. Importare esclusivamente progetti e pacchetti fidati; la lettura sostituisce il contenuto corrente, fare backup prima. Il browser può eliminare storage e cache senza preavviso. I limiti UI non sono quote assolute di CPU/RAM. La CSP non garantisce isolamento completo di worker e R. I file e gli script non vengono inviati intenzionalmente al server; codice/pacchetti possono comunicare con la rete. Non usare dati sensibili. I siti sullo stesso `github.io` condividono origine. Non tenere aperte più schede concorrenti. Il servizio non raccoglie intenzionalmente dati personali e non è una dichiarazione di conformità GDPR.

La cache pacchetti è separata dai progetti, esplicitamente attivata solo su HTTPS e hostname dedicato. Il pulsante di cancellazione richiede la cancellazione del database locale del laboratorio e, quando applicabile, della cache libreria e dello shell PWA. L'esito dipende dalle API browser e da eventuali altre schede. Le cache generali del browser e i download non sono cancellati; per un dispositivo condiviso chiudere tutte le schede e cancellare i dati del sito dal browser. Leggere [PRIVACY](PRIVACY.md), [SECURITY](SECURITY.md), [THREAT_MODEL](docs/THREAT_MODEL.md).

## Verifiche e riproduzione

```bash
node --test tests/*.test.mjs
python3 tests/browser.test.py   # richiede Chromium e Python Playwright; R/storage simulati
python3 tools/verify_release.py
```

La suite Chromium indicata sopra usa doppi di test per webR e per lo storage. Per esercitare il runtime contenuto nella distribuzione, IndexedDB e il service worker su HTTPS locale eseguire anche

```bash
python3 tests/runtime.test.py
python3 tests/project_restore.test.py
python3 tests/ui_regressions.py
```

Le prove richiedono Python Playwright e Chromium. Per il test HTTPS serve OpenSSL e per il controllo della stampa serve pdftotext. Il test facoltativo `tests/package_manager_live.py` verifica anche pacchetti e cache con accesso al repository pubblico. Per un eseguibile di Chromium installato nel sistema si può indicare il percorso con la variabile di ambiente `CHROMIUM`. Le prove sui dispositivi e sul sito effettivo sono descritte in [COLLAUDO](tests/COLLAUDO.md). I risultati di questa versione sono in [REPORT](tests/REPORT.md).

## Provenienza del runtime

La distribuzione originale [webR v0.6.0](https://github.com/r-wasm/webr/releases/tag/v0.6.0) ha fornito il runtime. Lo SHA-256 del file upstream `webr-0.6.0.tar.gz` è `04c56d16c3ad29265a2c4ffcb800ee0b72ab6dd64dd678c9c8fec81a832cb8cc`. La cartella `vendor/webr/` contiene i 149 file upstream e il loro manifesto `VERIFIED_SHA256SUMS`. Il manifesto di release `SHA256SUMS` copre anche questi file. Per confrontare o ricostruire la copia locale da una distribuzione originale estratta, usare `tools/vendor_runtime.py` con un manifesto SHA-256 fidato. Licenze e attribuzioni si trovano in [NOTICE](NOTICE.md) e in `vendor/notices/`.

## Licenze

I materiali didattici e la documentazione originali di Lab_R sono distribuiti con **CC BY-NC-SA 4.0**. Il codice originale del laboratorio e gli stili derivati da GeoStat Lab sono distribuiti con **PolyForm Noncommercial 1.0.0**. Per webR, R e i pacchetti valgono le rispettive licenze. La repository include i testi integrali, l’attribuzione a Marzio De Corato per gli stili e i riferimenti ai componenti di terzi. [Licenze per tipo di contenuto](LICENSE.md) · [Crediti e avvisi dei componenti inclusi](NOTICE.md)
