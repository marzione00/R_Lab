# Lab_R 2.0.2 · Verifica della revisione

Revisione del 3 dicembre 2026 del pacchetto 2.0.1 fornito. Sono state corrette la concorrenza nella rinomina del progetto e nell’esecuzione del notebook, la complessità del tokenizer e la segnalazione degli errori di salvataggio. Il template è conservato.

| Verifica | Esito e perimetro |
|---|---|
| JavaScript | 59 test Node superati: i 43 originari e 16 nuove regressioni. |
| Concorrenza | Prove con funzioni applicative originali estratte e promesse controllate per storage/R; rinomina, modifiche durante il commit, transazione fallita e operazioni sovrapposte. |
| Notebook | Controlli di riordino/eliminazione/aggiunta bloccati per tutta la sequenza; A,B eseguite una volta ciascuna; arresto su errore e rilascio del blocco. |
| Salvataggio | Un errore resta visibile dopo salvataggi riusciti di risorse diverse; recupero dopo il salvataggio corretto, sospensione e cancellazione durante un’operazione pendente. Un vecchio salvataggio riuscito non cancella un errore più recente. |
| Tokenizer | Test di correttezza e prova in sottoprocesso con limite di 5 secondi, fino al prefisso di 200.000 caratteri. Misura puntuale: circa 1 ms per 200.000 lettere in Node 24.22.3; non è una misura browser. |
| Template | Hash di CSS, icone, marchio e manifesto identici all’originale. HTML identico dopo normalizzazione dei soli hash SRI e del numero di release. |
| Integrità | Manifesto SHA-256 e SRI rigenerati e verificati dopo la revisione; runtime e licenze non modificati. |
| Browser e R reale | NON completati per la 2.0.2 in questo ambiente: il launcher Chromium è presente ma il binario manca. Il download del browser nella sessione di analisi è stato bloccato da HTTP 403. Il runner con --browser deve fallire se manca il requisito. |
| Dispositivi, sito pubblico, pacchetti live | Non verificati nella revisione. Restano necessari i controlli in COLLAUDO.md. |

Ambiente disponibile: Node 24.22.3, Python 3.12.16; Playwright 1.62.0, pyee 13.0.1, greenlet 3.5.5. Le versioni Python sono registrate in `tests/requirements.txt`; il browser va installato separatamente. Le prove Node con doppi di test non sono un sostituto delle suite browser/R reali.

```sh
python3 tools/check.py
python3 tools/check.py --browser
```

Il primo comando esegue Node e integrità; il secondo richiede anche tutte le quattro suite Chromium locali. Nessun download viene effettuato dal runner. Un errore o un requisito browser assente produce un codice di uscita diverso da zero.

Il report originario è conservato in `REPORT-2.0.1.md` come storico della versione precedente. I suoi risultati con Chromium, WebKit e pacchetti non sono nuovi risultati della 2.0.2.
