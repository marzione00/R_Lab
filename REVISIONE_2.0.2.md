# Lab_R 2.0.2 — Revisione conservativa

La revisione corregge i difetti confermati nell’analisi senza cambiare il template. Layout, colori, foglio di stile, marchio, icone, manifesto PWA e struttura HTML sono conservati. Nell’HTML cambiano soltanto il numero di versione e l’hash SRI necessario a caricare il JavaScript aggiornato. Un test automatico confronta gli hash con il pacchetto originario.

| Area | Correzione |
|---|---|
| Progetti | Rinomina ed eliminazione dei progetti archiviati attendono la coda dei salvataggi e impediscono operazioni concorrenti. La rinomina aggiorna il titolo senza sostituire notebook e schede con una copia vecchia. Anche il cambio progetto rende temporaneamente inerte l’area di lavoro. |
| Notebook | Riordino, eliminazione e aggiunta sono bloccati durante l’esecuzione; il ciclo conserva la sequenza iniziale e rilascia il blocco anche in caso di errore. I controlli mantengono aspetto e testo, con etichette accessibili più esplicite per le frecce. |
| Editor | Il tokenizer consuma ciascun identificatore una sola volta prima di classificare le chiamate di funzione. Il gestore della tastiera usa la stessa implementazione corretta. |
| Persistenza | Un’unica funzione gestisce le scritture ordinarie in coda, restituisce l’esito e conserva gli errori per risorsa. Un successo relativo allo script non nasconde un errore sui file; un salvataggio vecchio non cancella un errore più recente. Gli avvisi usano gli elementi già presenti. |
| Release | Cache dello shell incrementata, SRI e SHA-256 aggiornati, versioni Python registrate e comando unico di verifica con fallimento esplicito quando mancano requisiti. |

La suite Node comprende 59 test: 43 originari e 16 nuovi, inclusa la conservazione del template. I test di concorrenza eseguono le funzioni reali con storage/R controllati. I risultati e i limiti sono in `tests/REPORT.md`.

Il runtime webR, i pacchetti inclusi e le licenze sono rimasti invariati. Non sono stati aggiunti framework, servizi esterni, telemetria, workflow automatici o nuove dipendenze di produzione.

Prima di distribuire la 2.0.2 completare le prove browser/R reale e sui dispositivi in `tests/COLLAUDO.md`: Chromium non era eseguibile nell’ambiente di questa revisione. Origine dedicata, configurazione dell’hosting e permessi GitHub richiedono il controllo del deployment effettivo; questa correzione non trasforma R in una sandbox per codice non fidato.
