# Magazzino 5.0 — Rifinitura ChatGPT, consegna parziale a Claude

**20/12/2026 — non pronta per la pubblicazione.** A e B collaudati per le cause effettivamente individuate; C parziale; D bloccato dall'ambiente; E stima, non misura cronometrata.

## Provenienza e protezioni

- Repository `Maurizio-7887/MASTERSAPSTYLE-ACADEMY`. Ramo di partenza `feature/warehouse-5-fase4-claude` `a2d0009`; nuovo ramo `feature/warehouse-5-rifinitura-chatgpt`.
- Primo commit remoto è il merge `a6d4abdfff7999429fe4e6e12424ca9702b6cfd3`, con i due genitori richiesti: `a2d0009` e `9538c651def4395960dea91c7de720b14418a14b` (main, include `fb73199`). Un solo conflitto di commento in QM UI, mantenuta la funzionalità Claude e il commento di main.
- Lavoro tramite snapshot locale e oggetti GitHub: ogni SHA dell'albero remoto è stato confrontato con quello locale. Nessun force push. Nessun merge su main, PR, Railway. Le sole modifiche sono sul ramo dedicato. L'interruttore `MASTER_WAREHOUSE_JAN_V2_ENABLE` non è stato cambiato nel repository o in produzione. Il tentativo browser prevedeva flag acceso soltanto in un processo locale con SQLite temporaneo.
- Nessuno stato o dato reale di allievi consultato o modificato, nessuna migrazione/reset, nessun `*-logica.js`, nessuna fixture versionata cambiata, nessun cambiamento ai validatori o punteggi. I test usano fixture e database isolati.

## A — Collaudi pubblicati

### A1 — Magazziniere: domanda di ragioneria inesistente, non un guasto del sito

`tests/esercizio-magazziniere.js` pretendeva per impostazione predefinita «APERTURA» e una ricostruzione delle scritture, ma l'esercizio V1 dichiara `verificaRagioneria:false`. Il sito passa `MSA_CORSO_GUIDA` e la query `esercizio_guida=magazziniere-5`: la pagina dati impone correttamente il percorso logistico e non offre la domanda. Il test non simulava quel contesto e cercava poi un bottone nullo. Non ho cambiato motore, guida o controllo.

- ROSSO: `✗ domanda immediata per APERTURA` e `TypeError: Cannot read properties of null (reading 'click')`; ultima riga `Node.js v24.24.0`.
- Controprova prima della correzione: comando con `senza-quiz` → `✓ Magazziniere 5.0 (senza ricostruzione delle scritture): 2602 controlli, 0 errori`.
- Correzione del test: contesto vero della pagina, modalità senza ricostruzione come default, verifica messaggio “Percorso magazzino già avviato” e stato logistico. Restano le prove di coda zero e giornale non alterato.
- VERDE: `✓ Magazziniere 5.0 (senza ricostruzione delle scritture): 2602 controlli, 0 errori`.
- Commit remoto: `bb5a1e3bad60c2b93cdf70d1607d62431488ebe3`.

### A2 — Accessi: il report dei servizi contiene 16 prove, non 11

Il test aspettò 11/11 per `lab-srv`, prima dell'aggiunta del quarto caso. Ho rigenerato `lab-srv-finale.json` da `node tests/servizi.js` sui motori effettivi: 4 casi/33 passi superati. Il `report` genera **16/16** con tutte le prove vere; le cinque aggiunte sono conferma del caso, ricavi 1.800, risconto 900, fondo 735, IVA 484. La relazione docente correttamente espone 16; non è un difetto visibile alle allieve.

- ROSSO: `✗ lab-srv: report 11 su 11`.
- Correzione: aspettativa 16, senza cambiare fixture o report.
- VERDE del controllo specifico: prova `report` 16/16, nessuna riga `✗ lab-srv` dopo la correzione. **Non affermo che tutta la suite accessi sia verde:** al commit di partenza e dopo si arresta su `FileNotFoundError ... tests/lab-erp-finale.json` (dipendenza da S4, sotto). Ho veramente rigenerato Dicembre, servizi e altri laboratori; non ho creato un finale S4 finto per superare la prova. Anche `test_solo_integrato.py` si arresta sulla medesima dipendenza.
- Commit remoto `58042394bb7b26d496023220fd159a4d3a3b90f9`.

### A3 — Diagnosi S4, nessuna modifica al percorso ragioneria

Sul merge di partenza `tests/s4.js:345` confronta il testo con “sconosciuto”; il motore oggi risponde esattamente `⛔ SSCC non valido: leggi 18 cifre oppure il codice GS1 (00).` Il trasporto 1001 risulta effettivamente selezionato. È una aspettativa vecchia, non un difetto di validazione GS1.

Il **primo carico** valido dopo aver impostato `2027-04-08` riesce, ma il rendering del terminale riporta la data a `2027-03-01`; i successivi 6 ricevono `⛔ Data carico precedente a trasporto, imballo o letture già registrate.` Ho registrato in una copia diagnostica i messaggi e i valori effettivi. `wm-pagine.js` salva la data del terminale con `onchange`; il test assegna solamente `.value`, quindi non simula l'evento reale e alla ridisegnatura perde la data. Il comportamento reale dell'interazione con il campo va confermato in Chromium. Impostando la data prima di ogni scansione, in una copia diagnostica non versionata, tutti e sette i colli sono caricati e la partenza e fatture non falliscono più. Restano indipendentemente KPI e slotting (proposta vuota e nessun compito aperto, quindi `t.da` a riga 367 è `undefined`). Non ho scritto i file di output di quella copia: non sono un finale S4 certificato.

Proposta a Claude: simulare `change` della data come nel browser; cambiare l'assertion del codice malformato in quello del messaggio vero; verificare data dopo il primo scan e tutte le 7 letture; poi analizzare regola economica di slotting e periodo osservato con saldo corretto, senza pretendere tre missioni se non risultano dal motore. Non modificare attesi KPI senza nuova prova. Solo dopo un S4 realmente verde generare `lab-erp-finale.json`, `lab-erp-agosto.json` e ripetere accessi/solo integrato. Nessun `s4.js` cambiato.

## B — Audit di tutti i moduli ERP

Nuovo `tests/warehouse5-moduli-audit.test.js`: ottiene l'elenco di tutte le pagine ERP da `app.pagine.LABORATORI`, carica i file JS effettivi in jsdom, apertura con stato nuovo, fine Dicembre e (facoltativo) fine Gennaio ottenuto dal collaudo; comprende viste Monitor e schede speciali. Intercetta i moduli costruiti da `LabMotore.modulo`, collega su DOM staccato con `LabMotore.collega` reale e controlla che **ogni** nome/valore sia consegnato alla callback, rileva ID duplicati nel modulo e nel DOM della pagina. Non registra transazioni ERP con questi moduli staccati; non è un controllo del rendering di tutte le combinazioni possibili di stato.

Difetto reale: in `erp_innovazione.slotting`, il filtro Data riferimento e il campo Data del modulo Crea compiti condividevano `sl-data`; il filtro precedeva il modulo. `document.querySelector` può puntare al controllo sbagliato, il suggeritore è ambiguo. Correzione in `in-pagine.js`: solo ID del filtro `sl-filtro-data` e relativo handler Ricalcola; il campo Data del modulo conservato. Nessun motore modificato. Audit identico su worktree del merge iniziale (`c159560` rappresentazione locale del merge remoto) e finale con argomento `/tmp/rif-tests/jan-before-fixture.json`:

- ROSSO: `✗ erp_innovazione.slotting [dicembre] · id duplicato nel DOM sl-data (2)`; stessa anomalia a fine Gennaio; `KO audit moduli ERP: 459 pagine/stati, 652 moduli, 2513 campi, 2 difetti`.
- VERDE: `OK audit moduli ERP: 459 pagine/stati, 652 moduli, 2513 campi, 0 difetti`.
- Esecuzione default senza argomento: `OK audit moduli ERP: 306 pagine/stati, 420 moduli, 1609 campi, 0 difetti`.
- Non rilevati altri campi `LabMotore.modulo` non letti negli stati esaminati. Il test segnala il conflitto ID anche in form costruiti ma non esposti. Per le schede W5 che usano `FormData` nativo, l'audit B verifica gli ID; i collaudi operativi di Gennaio coprono i salvataggi veri.
- Commit remoto `0d2daca6ab2723e4619791839b293562793df051`.

## C — Guida luminosa: correzione PARZIALE

Ho trovato due problemi distinti: (1) i primi due passi di continuità in V2 ereditavano da V1 i suggerimenti di inizializzazione `lg` e attivazione `at`, pur dovendo SOLO leggere; rischio per la sicurezza dei dati se seguiti. (2) le schede W5 hanno lo stesso endpoint delle pagine base; `urlPasso` non trasmetteva `w5_lab` o `vista` e `suQuestaPagina` confrontava solo il pathname, così non si apriva necessariamente la vista del passo. Il generatore automatico cercava i campi per nome, anche su moduli sbagliati.

Intervento solo V2 in `magazziniere-5-v2-luce.js`, dopo `luce-automatica.js`: mappa selettori espliciti per 21 passi (sicurezza 6, EPAL 4, internazionale 2, ciclico 3, reintegro 2, TMS 4) + navigazione TMS per la consultazione POD04. I primi due passi usano le righe di sola lettura **già** presenti in `campi`, non i comandi di avvio della copia V1. `pannello.js` porta i parametri della vista **solo** per V2 e verifica che coincidano prima di decidere di non navigare. Non ho cambiato i testi canonici (titolo/campi/attesa/nota), dati, ordine o `fatto`. Le indicazioni composte cui corrispondono più campi illuminano il primo campo pertinente o il comando; non certifico che tutti i singoli campi raggruppati abbiano una luce separata.

- Prima: `KO guida viste V2: 45 controlli, 44 errori` (21 viste e selettori mancanti, 2 suggerimenti di avvio pericolosi). 
- Dopo: `OK guida viste V2: 162 controlli, 0 errori · 117 bersagli`. Il test gioca il mese, intercetta le vere pagine jsdom e verifica la presenza del bersaglio prima di click/submit, con visibilità dei campi condizionali; collaudo del mese stesso 1158/0. Non certifica la posizione fisica della nuvoletta.
- Commit remoto `372e7d8e6faf9ebd0fc61953f67e0adacb0efa2e`.

**Da fare prioritariamente per Claude:** audit completo di tutti i punti dei 126 passi, non soltanto 21 viste speciali e 2 controlli iniziali. In particolare i passi V2 ereditano `punti` e `fai` V1 con valori/istruzioni superati (es. indicazione 3.000 kg nel suggeritore MIRO, mentre `campi` V2 indica 2.900; etichetta TR-ALTA invece delle UdC del ferro; `preparaGamma` nel pannello inietta quantità V1 150). Sono evidenze della composizione, non correzioni certificate in questa consegna. Per Gamma verificare anche la seconda schermata del passo composto. Non ho toccato questi contenuti o i validatori, come richiesto. Per un audit davvero completo bisogna riprodurre le schermate dinamiche RF e i passi di sola lettura sullo stato immediatamente precedente, e testare sia l'esistenza sia l'identità semantica dei bersagli; il test attualmente committato non afferma che tutti i 126 siano corretti.

## D — Playwright Chromium: bloccato prima dell'avvio del browser

Playwright Python importato, tentato test con server Flask locale e SQLite temporaneo, due utenti fittizi e docente `maurizio` con password di prova. Il wrapper `/usr/bin/chromium` esiste ma manca `/usr/lib/chromium/chromium`. Risultato: `TargetClosedError: BrowserType.launch` / `exec: /usr/lib/chromium/chromium: not found`. Ho tentato `python3 -m playwright install chromium`: download CDN respinto HTTP 403, ultima riga `Error: Failed to download Chrome for Testing ... Download failure, code=1`. Nessuna sessione Chromium avviata. Nessuna schermata PC o mobile esistente e nessun artifact caricato; nessuna affermazione su sovrapposizioni, overflow, console, persistenza al reload o report docente in browser. La bozza non collaudata del test non è stata committata, coerentemente con l'ordine “committa solo ciò che è collaudato”. Nessuna modifica di produzione a layout/nuvoletta senza prova rossa. Non è stato svolto l'esame browser.

Claude: utilizzare runner dove `python -m playwright install --with-deps chromium` è disponibile; avviare app con DB temporaneo, docente con segreto di prova, creare allieva con il vero finale di Dicembre, attivare V2 nel test soltanto. Far girare i passaggi 04, 13, 15, 21, 22, consulente e consegna esame nelle due dimensioni. Salvare screenshot in `tests/browser-screens/` (aggiungere a `.gitignore`) e caricarli via `actions/upload-artifact@v4` anche in caso di fallimento. Controllare i rettangoli di `msa-g-bolla` e messaggi/istruzioni, non solo il codice HTTP. Il controllo JS `warehouse5-block8-browser.test.js` è jsdom, non sostituisce Chromium.

## E — Durata stimata dell'esame (non misura cronometrata)

Stima basata sulle schermate e sui campi del `tests/esame-29-gennaio-scenario.js` e sui briefing reali. “Schermate” = aperture di moduli distinti lungo il flusso (una schermata può essere riaperta); “campi” = compilazioni indicative, incluse ripetizioni RF; intervalli per allieva che ha già svolto il mese e con correzioni normali.

| Evento | Schermate / compilazioni indicative | Minuti |
|---|---|---:|
| 07:30 DPI e preuso C02 | 1 vista, 2 moduli; circa 14 campi | 10–15 |
| 08:00 riordino ferro, qualità e RF, risposta | 6 viste + risposta, circa 30–40 campi | 35–50 |
| 09:30 credito Sigma | ordini, consegne, risposta; circa 11 campi | 12–18 |
| 10:30 collo discordante | produzione, staging, RF, avanzamento, ordini, consegne, RF, imballo, trasporti e risposta; circa 45–55 campi | 55–85 |
| 11:30 richiamo | QM report, 5 campi | 10–15 |
| Consegne fine turno | sicurezza/handover, 5 campi + rilettura documenti | 10–15 |
| Lettura iniziale, navigazione/riepilogo, ricariche/controllo finale | margine | 20–25 |
| **Totale** | | **152–223 minuti (2h32–3h43)** |

Non emerge, da questa stima, la necessità di una variante più corta. L'evento collo è di gran lunga il più lungo; per chi è lenta o ha difficoltà di interfaccia è possibile superare 4 ore. Claude misuri una prova con una vera persona o un browser temporizzato, prima della decisione finale: non ho modificato scenario o punteggio d'esame né introdotto operazioni ERP non dimostrate. Se fosse necessario un collo più breve, occorre una prova nuova reale (non recuperare un SSCC già spedito, non creare giacenze fittizie) e mantenere il rifiuto della lettura discordante/assenza di carico.

Numeri veri delle varianti nei collaudi, invariati: fixture ferro 224 kg, proposta 2.776 kg; ferro600 96 kg, proposta 2.904 kg; kit18 224 kg, proposta 2.776 kg. Massimo 3.000 kg; Sigma C400 esposizione 21.630,60 € su fido 15.000 € (blocco); collo Delta 40 kg, SSCC `380123450000000174`, lettura `380123450000000175` respinta. Tutte le varianti danno 69 controlli e verbale perfetto secondo lo scenario.

## Collaudi richiesti, prima e dopo

Baseline = unione richiesta dei due genitori, prima delle mie modifiche. I log dopo A/B sono stati raccolti con le stesse dipendenze; C è stato inoltre collaudato separatamente sul mese reale. Riporto l'ultima riga, con i dettagli dell'errore nel punto precedente. L'assoluto percorso locale dei `FileNotFoundError` è abbreviato per leggibilità.

| Comando | Prima | Dopo |
|---|---|---|
| `esercizio-gennaio-v2.js [fixture]` | ✓ Gennaio V2 dai saldi reali di Dicembre [fixture]: 1158 controlli, 0 errori | ✓ Gennaio V2 dai saldi reali di Dicembre [fixture]: 1158 controlli, 0 errori |
| `esame-29-gennaio-scenario.js [fixture]` | OK Esame 29/01: 69 controlli sui motori veri | OK Esame 29/01: 69 controlli sui motori veri |
| `esercizio-gennaio-v2.js [ferro600]` | ✓ Gennaio V2 dai saldi reali di Dicembre [ferro600]: 1158 controlli, 0 errori | ✓ Gennaio V2 dai saldi reali di Dicembre [ferro600]: 1158 controlli, 0 errori |
| `esame-29-gennaio-scenario.js [ferro600]` | OK Esame 29/01: 69 controlli sui motori veri | OK Esame 29/01: 69 controlli sui motori veri |
| `esercizio-gennaio-v2.js [kit18]` | ✓ Gennaio V2 dai saldi reali di Dicembre [kit18]: 1158 controlli, 0 errori | ✓ Gennaio V2 dai saldi reali di Dicembre [kit18]: 1158 controlli, 0 errori |
| `esame-29-gennaio-scenario.js [kit18]` | OK Esame 29/01: 69 controlli sui motori veri | OK Esame 29/01: 69 controlli sui motori veri |
| `warehouse5-block8-browser.test.js` | PASS block8 browser: persistent canonical marks, 3 blocks, CSRF, help and before→after | PASS block8 browser: persistent canonical marks, 3 blocks, CSRF, help and before→after |
| `warehouse5-cycle.test.js` | PASS cycle inventory: schedule, independent count, approval, LI20/LI21, foreign DIFF isolation, audit | PASS cycle inventory: schedule, independent count, approval, LI20/LI21, foreign DIFF isolation, audit |
| `warehouse5-epal.test.js` | PASS EPAL: carrier+DDT linked out, returns, audit, balance, dispute, duplicates, rollback. | PASS EPAL: carrier+DDT linked out, returns, audit, balance, dispute, duplicates, rollback. |
| `warehouse5-fase3-html.test.js` | OK: 8 abbinamenti verificati sui 126 passi effettivi, nessun passo modificato; sintassi HTML valida | OK: 8 abbinamenti verificati sui 126 passi effettivi, nessun passo modificato; sintassi HTML valida |
| `warehouse5-fase3-interazione.test.js` | OK: compilazione reale, invio esplicito, esito server; nessuna risposta automatica | OK: compilazione reale, invio esplicito, esito server; nessuna risposta automatica |
| `warehouse5-international.test.js` | PASS CMR/ADR: ERP DDT linkage, draft-only, validation, escalation, no cargo mutations | PASS CMR/ADR: ERP DDT linkage, draft-only, validation, escalation, no cargo mutations |
| `warehouse5-january-v2-composition.test.js` | PASS January v2 teacher preview: 82 old unchanged + 44 guided = 126, protected bridge, stage ordering. | PASS January v2 teacher preview: 82 old unchanged + 44 guided = 126, protected bridge, stage ordering. |
| `warehouse5-january-v2.test.js` | PASS: 44 Jan v2 steps, no false completions, 20+ ERP validators, unsupported functions locked. | PASS: 44 Jan v2 steps, no false completions, 20+ ERP validators, unsupported functions locked. |
| `warehouse5-safety.test.js` | PASS warehouse safety: safe/unsafe, portata, deduplication, handover, no stock movements. | PASS warehouse safety: safe/unsafe, portata, deduplication, handover, no stock movements. |
| `pytest warehouse5` | 89 passed, 1 warning, 10 subtests passed in 58.53s | 89 passed, 1 warning, 10 subtests passed in 52.71s |
| `test_rotte.py` | ✅ 429 rotte verificate | ✅ 429 rotte verificate |
| `test_accessi.py` | FileNotFoundError: [Errno 2] No such file or directory: 'tests/lab-erp-finale.json' | FileNotFoundError: [Errno 2] No such file or directory: 'tests/lab-erp-finale.json' |
| `test_guida_completa.py` | OK: 239 controlli rotte, guide, materiali e isolamento della selezione. | OK: 239 controlli rotte, guide, materiali e isolamento della selezione. |
| `test_solo_integrato.py` | FileNotFoundError: [Errno 2] No such file or directory: 'tests/lab-erp-finale.json' | FileNotFoundError: [Errno 2] No such file or directory: 'tests/lab-erp-finale.json' |
| `esercizio-dicembre-magazzino.js` | ✓ dicembre-magazzino (senza ragioneria): 2486 controlli, 94 passi | ✓ dicembre-magazzino (senza ragioneria): 2486 controlli, 94 passi |
| `esercizio-dicembre-wms.js` | ✓ dicembre dalla costituzione alla riapertura: 18214 controlli | ✓ dicembre dalla costituzione alla riapertura: 18214 controlli |
| `esercizio-magazziniere.js` | Node.js v24.24.0 | ✓ Magazziniere 5.0 (senza ricostruzione delle scritture): 2602 controlli, 0 errori |
| `casi-magazzino.js` | ✅ Magazzino 5.0: 3 casi superati seguendo la guida (15 passi), correzione formativa, riquadro con giacenze e documenti | ✅ Magazzino 5.0: 3 casi superati seguendo la guida (15 passi), correzione formativa, riquadro con giacenze e documenti |
| `magazzino-integrazione.js` | ✓ integrazione magazzino (deposito, disponibilità, arretrato, inventario, imballi, piano di carico, carico RF, DDT): 66 controlli, 0 errori | ✓ integrazione magazzino (deposito, disponibilità, arretrato, inventario, imballi, piano di carico, carico RF, DDT): 66 controlli, 0 errori |
| `moduli-qm-pm-ps.js` | ✓ moduli Qualità, Manutenzione e Progetti: 75 controlli | ✓ moduli Qualità, Manutenzione e Progetti: 75 controlli |
| `audit moduli ERP, tre stati` | KO audit moduli ERP: 459 pagine/stati, 652 moduli, 2513 campi, 2 difetti | OK audit moduli ERP: 459 pagine/stati, 652 moduli, 2513 campi, 0 difetti |
| `guida viste speciali: test rosso statico, poi anche DOM reale` | KO guida viste V2: 45 controlli, 44 errori | OK guida viste V2: 162 controlli, 0 errori · 117 bersagli |
| Playwright (D) | binario mancante / TargetClosedError | installazione Chromium HTTP 403: non eseguito |

## Esattamente dove mi sono fermato

- A: correzioni specifiche completate; suite globale accessi/solo integrato bloccata dalla mancata fixture S4; diagnosi S4, nessuna modifica al suo percorso.
- B: audit e correzione ID Slotting completati negli stati indicati.
- C: 21 schede operative mappate, 2 passi iniziali messi in sicurezza, POD04 destinazione; resta audit/correzione completa di tutti i 126 passi, soprattutto punti ereditati.
- D: nessuna prova Chromium completata, nessuna schermata o artifact.
- E: stima, non tempo effettivo; nessuna variante nuova.
- Non ho modificato main, pubblicato, aperto PR, riscritto i motori, toccato dati degli allievi, alterato il flag, oppure cambiato i risultati d’esame. Claude deve verificare tutto prima di qualsiasi consegna definitiva.
