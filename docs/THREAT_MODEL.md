# Modello delle minacce — Lab_R 2.0.2

## Confini e asset

Utente → GitHub Pages (file statici) → documento Lab_R / WebR (worker nel browser) → runtime sulla stessa origine e repository esterno dei pacchetti. Non esistono endpoint del laboratorio per esecuzione remota, autenticazione, database o scrittura nella repository. La sicurezza dell'account GitHub e del browser è essenziale. Asset: codice pubblicato, integrità delle release, dataset e script locali, disponibilità del dispositivo, credenziali dell'amministratore. Il CDN e i pacchetti sono dipendenze fidate solo nella misura in cui sono stati verificati; non vengono automaticamente considerati sicuri.

| Minaccia | Controlli nel codice | Residuo / requisito di pubblicazione |
|---|---|---|
| Compromissione del maintainer | nessun segreto o token necessario nel sito; manifest SHA-256 | 2FA/passkey, recovery codes, regole branch e revisione effettive su GitHub |
| Modifica del frontend / supply chain | WebR 0.6.0 incluso e verificabile nel manifesto SHA-256; CSP; SRI per entrypoint e CSS; manifest di release | CDN e import transitivi non verificati a runtime via SRI, pacchetti non bloccati per versione/hash; controllare upstream; aggiornamenti controllati. Una modifica di HTML e hash insieme non è rilevata senza copia fidata |
| XSS da file, nomi, output R | textContent, anteprime solo testuali, niente markup utente, CSP senza unsafe-inline/unsafe-eval; blocco oggetti/frame | vulnerabilità del browser o delle dipendenze, policy worker distinta; controllare CSP effettiva online |
| ZIP bomb, traversal, header manipolati | STORE-only, CRC32, offset contigui, header coerenti, niente extra field/commenti/attributi link, path normalizzati, collisioni case-insensitive, quote e manifest validati | CRC32 non è autenticazione crittografica; non aprire archivi non fidati; il limite compresso non è un limite sulla memoria R |
| Ripristino oggetti malevoli | conferma separata per `.RData`, script non eseguito automaticamente | R può eseguire codice o comportamenti imprevisti durante deserializzazione/uso; annullare se origine incerta |
| Esaurimento memoria o tempo | una esecuzione via UI, watchdog di 60 s, reset, quote file/script/output/plot | R e Wasm possono consumare RAM/CPU prima della cattura; watchdog informativo, non timeout rigido. Nessuna garanzia anti-DoS del dispositivo |
| Esfiltrazione / isolamento | nessun upload applicativo; CSP con elenco sorgenti, avviso e conferma su project path `github.io`; salvataggio sospendibile e purge | codice R/pacchetti possono comunicare con la rete; origini uguali condividono storage. Usare un hostname dedicato. Non è un confine contro codice arbitrario |
| File binari attivi / link simbolici | niente anteprima binaria o SVG renderizzato; download attachment; controllo link virtuali via R prima di lettura/scrittura | i file scaricati possono essere malevoli fuori dal sito. I controlli FS operano dentro WebR, non confinano il codice R; verifica live richiesta |
| Clickjacking | verifica `window.top !== window.self`, rifiuto di inizializzazione se incorniciato | guardia JS non equivale a `frame-ancestors` HTTP; Pages standard non permette header personalizzati. Se necessari, hosting con header controllabili |
| DDoS / abuso pubblico | hosting statico, nessun job di calcolo azionabile dagli studenti | protezioni e quote GitHub/CDN, possibili sospensioni. Nessun test di carico contro infrastrutture pubbliche |

## Limiti applicativi

32 MiB per file, 96 MiB dati per progetto, 1000 voci ZIP, 200.000 caratteri per script; evidenziazione semplificata oltre 50.000 caratteri; 500 righe/500.000 caratteri di console; massimo 20 grafici e budget cumulativo di pixel; anteprima tabellare 100 righe × 30 colonne. I limiti si applicano ai punti di ingresso e alle risorse dell'interfaccia, non all'esecuzione arbitraria del motore R. `PostMessage` è compatibile con Pages senza header COOP/COEP personalizzati, ma non supporta l'interruzione puntuale delle elaborazioni; reset = nuova pagina/sessione.

## Criterio di rilascio

Non distribuire agli studenti finché i test in `tests/COLLAUDO.md` non sono stati completati sul sito pubblicato e su un iPad e un tablet Android reali. Rieseguire dopo aggiornamenti del motore o della CSP. Nessuna attestazione di assenza di vulnerabilità o certificazione.

Riferimenti: https://docs.r-wasm.org/webr/v0.6.0/communication.html ; https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy ; https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits .

## Delta 2.0 RC

Nuove superfici: registry multiprogetto, metadati notebook e dipendenze, formula rendering, PWA e cache libreria opt-in. Contromisure: validazione schema e dimensioni, progetto identificato da id random (non path), transazione IndexedDB per il cambio, chiusura runtime e avviso a schede concorrenti, escape HTML prima del Markdown/MathML e whitelist dei nodi, CSV anteprima con neutralizzazione formule, service worker limitato a URL statici esatti, cache pacchetti solo su origine dedicata e con conferma esplicita, limiti di dimensione al sync e cancellazione. Residui: nessuna sandbox forte per R, corse possibili tra schede, cache e dipendenze non firmate, decoder/runtime browser e memory exhaustion, errori di storage e perdita degli oggetti in RAM al reset, pacchetti eseguibili conservati in cache. Il backup offline e i checkpoint non sono un backup remoto. Verificare il sito effettivo seguendo `tests/COLLAUDO.md`.
