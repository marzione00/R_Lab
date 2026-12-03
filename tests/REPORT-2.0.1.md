# Lab_R 2.0.1 · Collaudo della versione corretta

Il collaudo del 3 dicembre 2026 ha usato Chromium headless su Linux con Playwright, R 4.6.0 e webR 0.6.0 inclusi nella repository. I dati di prova sono sintetici.

| Verifica | Esito osservato |
|---|---|
| Integrità | SHA-256 dell’intero contenuto della distribuzione, escluso il manifesto stesso, e SRI dei due punti di ingresso coerenti. I 149 file del runtime corrispondono alla distribuzione ufficiale verificata. |
| Test JavaScript | 43 test superati. I quattro test sui progetti aggiunti dopo la RC comprendono conflitti di nomi, annullamento del backup, sottocartelle e compatibilità con archivi precedenti. |
| Suite Chromium con simulazione | 26 scenari dell’interfaccia superati, inclusi i layout desktop e tablet. Questa suite usa doppi di test per il motore e per lo storage. |
| Avvio e calcolo reali | Su HTTPS locale in una sottodirectory, il nuovo tentativo funziona dopo un errore temporaneo di caricamento. Smoke test con media, regressione, grafico, ritorno CSV/RDS e download del CSV confrontato byte per byte. |
| Backup e progetto | Un JSON personale omonimo dei metadati conserva i suoi byte. Annullare il backup al secondo conflitto lascia i file originali intatti. Il salvataggio di uno script conserva la sottocartella. Il manifesto scaricato riflette il progetto aperto. |
| Ripristino transazionale | Con un file RData incompleto il progetto precedente resta utilizzabile. Un errore indotto nella transazione IndexedDB dopo lo scambio delle cartelle ripristina i file e gli oggetti R precedenti. Un nuovo tentativo completa l’importazione. |
| Editor, viewer, notebook | Digitazione delle chiusure, filtro dopo aggiornamento, ordinamento R con negativi, decimali, infiniti e valori mancanti, stampa di un notebook breve in una pagina A4 e arresto su errore dopo 550 righe di output. |
| Pacchetti | Il gestore ha installato e usato ggplot2, dplyr, writexl, readxl, randomForest, sf, terra e gstat. Le prove includono grafico, filtro, andata e ritorno Excel, foresta di dieci alberi, punti, raster e variogramma. Le verifiche si riferiscono ai binari disponibili durante il test. |
| Versioni e cache pacchetti | Aggiornamento del binario dopo una differenza di versione riprodotta con metadati locali di prova. Salvataggio in IDBFS, ripristino dopo reload, svuotamento e riapertura nella stessa sessione. |
| Modalità offline | Il service worker recupera i file dell’interfaccia anche dopo la cancellazione dei dati seguita da una visita online. Il test verifica il successivo avvio offline di editor e file. I pacchetti aggiuntivi richiedono il repository di rete. |
| Secondo motore browser | WebKitGTK 2.54.3 su Linux ha avviato R reale tramite HTTPS, calcolato la media, ordinato correttamente i valori e recuperato un file binario e una bozza offline. |

## Ripetere le prove

Dalla radice della repository:

```sh
python3 tools/verify_release.py
node --test tests/*.test.mjs
python3 tests/browser.test.py
python3 tests/runtime.test.py
python3 tests/project_restore.test.py
python3 tests/ui_regressions.py
```

Il test online del ciclo di aggiornamento e cache usa una copia servita su HTTPS di loopback e un profilo Chromium temporaneo. Passare l’URL locale a `python3 tests/package_manager_live.py`. I requisiti di ciascuna prova sono riportati all’inizio del relativo script.

Il collaudo sul dominio pubblico, le impostazioni amministrative GitHub e le prove su iPad e tablet Android fisici restano aperti. La matrice per completare queste verifiche è in [COLLAUDO.md](COLLAUDO.md).
