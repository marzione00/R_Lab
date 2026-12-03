# Lab_R 2.1.0 · Stato delle verifiche

Verifica del 3 dicembre 2026. La revisione trasforma il workbench in uno strumento operativo e conserva le correzioni della 2.0.2.

| Verifica | Esito e perimetro |
|---|---|
| JavaScript | 69 test Node superati: regressioni pregresse, completamento, ricerche, protocollo dati, limiti figure, report e associazione degli output alle celle. |
| HTML | Struttura annidata, ID univoci e corrispondenza tra controlli HTML e riferimenti applicativi verificati. |
| Tema | CSS originale, marchio, icone e manifesto PWA identici alla distribuzione iniziale. Il test HTML immutabile della 2.0.2 non si applica ai nuovi controlli e ai testi richiesti. |
| Integrità | SHA-256 di tutti i file distribuiti e SRI di CSS originale, CSS dei controlli ed entrypoint verificati. |
| R reale | Prove manuali nel browser sul runtime webR 0.6.0 / R 4.6.0 del sito 2.0.1: algoritmo di paginazione oltre 100 righe, colonne oltre 30, filtro globale e senza distinzione di maiuscole, ordine numerico/NA, argomenti `lm`, CSV filtrato con neutralizzazione formule, zero risultati, tabella vuota e vettori. Tutte superate dopo aver corretto l’uso di `ignore.case` con ricerca letterale. |
| UI completa 2.1.0 | Da collaudare sul checkout: le prove R sopra non validano DOM, CSS, dialoghi, trascinamento, PNG e storage della nuova interfaccia. Chromium locale non disponibile. |
| Dispositivi | Tablet, Safari, Firefox e modalità touch della nuova versione non verificati. |

Le prove JavaScript con DOM/R simulati verificano il comportamento delle funzioni, non il rendering o le API effettive del browser. Completare il collaudo della nuova UI prima della pubblicazione.

Comandi: `python3 tools/check.py`; suite Chromium: `python3 tools/check.py --browser`.

Risultati storici: [2.0.2](REPORT-2.0.2.md), [2.0.1](REPORT-2.0.1.md).
