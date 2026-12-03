# GeoStat Lab · R Workbench — 2.1.0

Ambiente di analisi scientifica in R per computer e tablet. Importa dati, scrivi codice, esplora gli oggetti e prepara grafici e report direttamente nel browser. L’identità visiva riprende [GeoStat Lab](https://marzione00.github.io/Lab_Geo/).

L’applicazione è statica: il motore **webR 0.6.0**, incluso in `vendor/webr/`, esegue R sul dispositivo. I pacchetti aggiuntivi provengono dal repository binario webR; non serve un account né un server di calcolo.

## Workspace

- **Editor:** fino a 24 script, evidenziazione, ricerca/sostituzione, ricerca nelle schede aperte, vai a riga, controllo della sintassi e checkpoint. Il completamento esplicito (Ctrl+Spazio) interroga R per colonne, argomenti di chiamate semplici e funzioni dei namespace già caricati. Non è un language server.
- **Dati:** pagine da 100 righe e 30 colonne, navigazione anche nelle colonne successive, tipi e conteggio dei valori mancanti. Filtro letterale senza distinzione di maiuscole e ordinamento vengono applicati in R all’intero oggetto. Le celle a video sono limitate a 500 caratteri. Si può scaricare la pagina o il CSV completo filtrato; le formule testuali vengono neutralizzate per i fogli di calcolo.
- **Grafici e notebook:** galleria PNG e vista ingrandita. Le celle R conservano testo e figure PNG, inclusi nel backup del progetto e nell’HTML esportato. Sono ammessi quattro grafici per cella, 512 KiB per immagine e 2 MiB complessivi. Le figure oltre i limiti restano nella galleria nei limiti del profilo. Le modifiche al codice, il riordino e nuove esecuzioni segnalano gli output da aggiornare. L’indicatore è conservativo, non analizza le dipendenze R.
- **Progetti:** fino a 20 archivi locali, albero delle cartelle, importazione multipla, file rinominabili, backup ZIP con bozze e notebook, ripristino opzionale degli oggetti R. Le richieste di conferma precedono sostituzioni o cancellazioni.
- **Interfaccia:** tema originale blu notte/oro/azzurro; comandi secondari raggruppati, palette Ctrl/⌘ K, divisore editor/risultati trascinabile e accessibile da tastiera su desktop. La proporzione viene ricordata nel progetto. Tablet e finestre strette usano il layout adattivo esistente.
- **Pacchetti:** catalogo della versione R in esecuzione, profili disciplinari, dipendenze JSON e cache IDBFS sperimentale, esplicitamente attivabile solo su origine dedicata.
- **Riproducibilità:** manifesto con SHA-256, versioni, `sessionInfo()` e seed; esportazione del notebook come script o HTML e stampa PDF.

Le esercitazioni già presenti restano disponibili come funzione secondaria. La guida formativa e l’atlante sono in Lab_Geo.

## Uso e pubblicazione

Pubblicare la radice della repository `R_Lab` con GitHub Pages, includendo `assets/`, `vendor/`, `sw.js`, `manifest.webmanifest` e `.nojekyll`. Per l’isolamento tra applicazioni è preferibile un hostname dedicato. Su un percorso `github.io` condiviso l’avvio di R è manuale e richiede conferma.

Per lo sviluppo locale:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Aprire `http://localhost:8000/`. Non usare `file://`. Per PWA e hash usare HTTPS o localhost; il service worker dell’app si registra solo su HTTPS.

## Salvataggio e limiti

Script, file e notebook vengono salvati in IndexedDB quando disponibile. Una copia di emergenza dello script attivo è associata al progetto in localStorage. Gli errori di salvataggio restano visibili fino al successivo salvataggio riuscito della risorsa interessata. Il browser può eliminare questi dati: esportare regolarmente il progetto.

Limiti: 32 MiB per file (16 MiB per import nel profilo Lite), 96 MiB complessivi, 1000 file, 50 celle notebook e 9 MiB per i metadati esportati. Lo ZIP usa il formato STORE del workbench; archivi compressi generici non sono supportati. Il cambio progetto riavvia la sessione: gli oggetti R in RAM non vengono trasferiti.

I pacchetti devono essere compilati per WebAssembly. Non sono incluse compatibilità completa con CRAN, compilazione di pacchetti nativi, debugger R, language server, editor multicursore, pannelli statistici guidati, wizard Excel avanzato o visualizzatore cartografico dedicato. L’export vettoriale usa i device R compatibili (`pdf()`, `svg()`) e il pannello File. Il notebook esporta output testuali e figure; non implementa tabelle HTML interattive o Quarto.

I controlli del visualizzatore limitano il trasferimento al frontend, non la memoria impiegata da R per filtrare e ordinare. Il canale PostMessage non garantisce un’interruzione immediata: Reset ricarica la pagina e perde gli oggetti non esportati. La PWA conserva lo shell; l’avvio R e i pacchetti offline non sono garantiti.

## Sicurezza e riservatezza

L’app non invia intenzionalmente script o dataset a GitHub. Codice R e pacchetti possono comunicare con la rete: eseguire soltanto codice fidato e non usare dati sensibili. Le anteprime testuali sono inerti; HTML e SVG importati non vengono eseguiti. Le figure dei notebook accettano solo PNG incorporati con limiti di dimensione e pixel. Nessun programma R viene avviato automaticamente da un progetto importato; gli RData richiedono conferma separata.

Sospendere il salvataggio non elimina dati precedenti. Per un dispositivo condiviso scaricare il lavoro, cancellare i dati locali e chiudere le altre schede. Evitare più schede concorrenti sullo stesso progetto. La CSP e i limiti UI non costituiscono una sandbox inviolabile.

[Privacy](PRIVACY.md) · [Segnalazioni di sicurezza](SECURITY.md) · [Modello delle minacce](docs/THREAT_MODEL.md) · [Configurazione](docs/SECURITY_CONFIGURATION.md)

## Verifiche

```sh
python3 tools/check.py
```

Il controllo esegue test Node e verifica SHA-256/SRI. Per le suite browser, installare le dipendenze di `tests/requirements.txt` e Chromium in un ambiente di test, quindi usare `python3 tools/check.py --browser`. Servono anche OpenSSL e `pdftotext`. Il comando segnala errore se il browser manca; non installa software automaticamente.

[Esiti e limiti del collaudo](tests/REPORT.md) · [Protocollo manuale](tests/COLLAUDO.md) · [Revisione correttiva 2.0.2](REVISIONE_2.0.2.md)

La 2.1.0 include le correzioni 2.0.2 per rinomina dei progetti, concorrenza del notebook, tokenizer e salvataggio. CSS del template, icone, manifesto PWA e runtime originari restano invariati; i nuovi controlli usano un foglio di stile separato che eredita il tema.

## Provenienza e licenze

Il runtime proviene da [webR v0.6.0](https://github.com/r-wasm/webr/releases/tag/v0.6.0). SHA-256 dell’archivio upstream: `04c56d16c3ad29265a2c4ffcb800ee0b72ab6dd64dd678c9c8fec81a832cb8cc`. I 149 file originali e il manifesto `VERIFIED_SHA256SUMS` sono conservati.

[Licenze e attribuzioni](LICENSE.md) · [Componenti di terzi](NOTICE.md). Questa revisione conserva tutti i testi di licenza già presenti nella repository, compreso `LICENSE`.
