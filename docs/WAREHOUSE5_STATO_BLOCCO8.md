# WAREHOUSE 5.0 — STATO BLOCCO 8

**Ramo:** `feature/warehouse-5-block8-chatgpt` da Claude `55835d6`. **Nessun merge/deploy su main/Railway.**

## Tappe

| Tappa | Stato | Risultato |
|---|---|---|
| 1 — Fotografia | Completata, test verdi | W5GennaioBase immutabile |
| 2 — Verifica passo | Completata, test verdi | POST verifica + log tentativi e aiuti |
| 3 — Guida server | Completata, test verdi | Tre blocchi e differenze scorte/movimenti |
| 4 — Virgilio | Completata, test verdi | 11 fasi + pulsante 🧭 |
| 5 — Docente | Completata, test verdi | 44 passi, tentativi, aiuti, riapertura |
| 6 — Attivazione | Completata nel codice, test verdi | Solo nuovi iscritti con flag, baseline e continuità |
| 7 — Regressioni | **Parzialmente superata: guasto S4 aperto** | Suite Warehouse e rotte verdi; legacy S4 e accessi ancora rossi |

## Test effettivamente eseguiti

- GitHub Actions incrementale `50598331257`: **verde**, include tutti i nuovi test Block 8, test browser delle spunte ID canonici, validatori Claude ed esame.
- GitHub Actions completo `50598331234`: **rosso**. Sono VERDI: `tests/test_warehouse5_*.py`, `tests/warehouse5-*.test.js`, `tests/test_rotte.py` (**429 rotte**), `tests/test_dicembre_magazzino.py`, `tests/test_magazzino_lezioni.py`. Sono ROSSI: generazione con `tests/s4.js` e `tests/test_accessi.py` per `lab-erp-finale.json` assente.
- Riscontro del problema `tests/s4.js:367`: `TypeError: Cannot read properties of undefined (reading 'da')` dopo errori nel carico RF, 7 colli, uscita e DDT.
- `tests/s4.js`, `wm-logica.js`, `sp-logica.js`, `sd-logica.js` non sono cambiati rispetto al commit Claude `55835d6` (SHA identici). Non è ancora dimostrato che il guasto sia preesistente senza eseguire il test anche sul vecchio commit.
- I generatori file-unico (48 passi), laboratori HMLV/REM, Riconciliazione, Servizi e Magazzino funzionano.
- Il workflow elimina i temporanei e ripristina `tests/fixtures/dicembre-magazzino-finale.json` dopo l'esecuzione.

## File principali realizzati

`app/db.py`, `app/blueprints/warehouse5/january_v2_base.py`,
`app/blueprints/warehouse5/january_v2_step_routes.py`,
`app/blueprints/warehouse5/january_v2_teacher.py`,
`app/blueprints/warehouse5/january_v2_activation.py`,
`app/accesso.py`, `app/blueprints/guida/__init__.py`,
`app/blueprints/guida/static/warehouse5-v2-server.js`,
`app/blueprints/guida/static/warehouse5-v2-phases.js`,
`app/blueprints/guida/static/pannello.js`,
`app/blueprints/guida/templates/guida/_pannello.html`,
`app/report.py`, `app/blueprints/warehouse5/templates/warehouse5/gennaio_docente.html`,
`tests/test_warehouse5_block8_*.py`,
`tests/warehouse5-block8-browser.test.js`,
`.github/workflows/warehouse5-block8.yml`,
`.github/workflows/warehouse5-block8-full.yml`.

## Problemi aperti

1. Riprodurre e correggere senza espedienti il guasto SSCC/RF nello scenario storico S4 e poi rifare `test_accessi.py`.
2. Validare il passaggio operativo delle 82 fasi storiche Gennaio partendo dai saldi veri di Dicembre; non basta il piano quantitativo.
3. Collaudi manuali PC/cellulare su tutor, correttezza UI e scenari.
4. Test di deployment delle tabelle nuove su PostgreSQL di staging.

## Prossimo passo esatto

Claude deve eseguire `node tests/s4.js` sul commit `55835d6` per attribuire il guasto, aprire il ramo Block8 e risolverlo, rieseguire la full suite e l'esercizio Gennaio end-to-end. Nessuna attivazione del flag Railway fino a test e autorizzazione.

**Non cancellare `StatoLavoro`, i progressi V1 o le fixture del corso.**

---

## Aggiornamento Claude — 20/12/2026 (ramo `feature/warehouse-5-gennaio-v2-claude`)

**Guasto S4 attribuito:** `node tests/s4.js` fallisce identico su `main` (f87931c): difetto preesistente, non causato dal Blocco 8.

**Problema aperto n. 2 risolto — gli 82 passi storici ripartono dai saldi reali di Dicembre.**
- Nuovo `app/blueprints/guida/static/esercizi/magazziniere-5-v2-gennaio.js`, caricato tra `magazziniere-5.js` e il compositore
  (il file originale V1 non cambia). Numeri: Beta 200 TR-STD, Delta 100 TR-ALTA, Gamma 80 TR-STD, 3.000 kg di ferro,
  100 kg rifiutati dal QM e resi con il 122, due ordini di produzione (TR-ALTA con conferma unica, articolo senza fasi),
  inventario su F-01/F-03/03-05-2 (−12 kg), trasferimento dei 9 kit SL-TAGLIO a D200. Ogni controllo guarda solo i documenti 2027.
- Dati concreti per i 9 passi nuovi qualità/reso (`MSA_W5V2_DATI`, applicati dal compositore).
- Nuovo collaudo end-to-end `tests/esercizio-gennaio-v2.js` (+ `-scenario.js`): pagine e motori veri dallo stato reale
  di fine Dicembre, 350 controlli, 0 errori; i validatori server riconoscono qm01–05 e ret01–04 sullo stato prodotto
  (`test_warehouse5_block6_validators.GiocatoSuiMotoriVeriTest`).
- Corretti: `p_qm05` (la parte rifiutata può essere già uscita con 122/555), configurazione (3.000 kg, i kit SL-TAGLIO
  non sostituiscono il ferro nella distinta TR-STD), piano di continuità (ferro 388 kg prima della conta).

**Ancora aperto (non blocca la sicurezza, blocca l'attivazione alle allieve):**
1. 35 dei 44 passi nuovi (sicurezza, FEFO, conto lavoro, reintegro, inventario ciclico, TMS/POD, EPAL, cross-dock,
   CMR/ADR) hanno istruzioni ancora generiche e non sono giocati nel collaudo end-to-end sui motori veri.
2. Collaudo manuale PC/cellulare e prova delle tabelle nuove su PostgreSQL.
3. Flag `MASTER_WAREHOUSE_JAN_V2_ENABLE` da lasciare spento fino al punto 1.

---

## Fase 0 completata — 20/12/2026 (ramo `feature/warehouse-5-fase0-claude`)

Base: studio indipendente «Magazziniere 5.0 avanzato — studio indipendente e progetto definitivo». Errori confermati e corretti:
- Testi degli 82 passi storici: tutti i risultati attesi e le note riscritti con i numeri del gestionale (staging, 261, CO11N,
  101, slotting, ondata da 6 PICK, colli 4/2/2, piano di carico 6 colli, 601, reso, rottamazione, Gamma 2 colli, inventario
  F-03 376 kg, quadratura e scorta minima 2.624 kg). Nessun riferimento a TR-PED, 438 kg, numeri di documento fissi.
- Date: nessun passo nel fine settimana o il 06/01; Taglio 11/01, Piegatura e Saldatura 12/01; deposito D200 25–26/01;
  inventario 27/01; chiusura 28/01; tutti i passi hanno una data; nulla il 29/01 (esame).
- Passi nuovi: nessuno mostra più «BLOCCATO»; dati concreti per sicurezza (04/01), trasporti/POD (15–18/01), EPAL (15–28/01);
  EPAL e Trasporti inseriti dopo la partenza del 15/01; inventario ciclico 27/01; conto lavoro 11/01; tolto «W5_CYCLE».
- Consegna Delta 15/01 anche nella configurazione.
- Il collaudo di Dicembre non riscrive più la fixture (solo con MSA_AGGIORNA_FIXTURE=1); fixture aggiornata una volta al
  motore attuale (lotti sulle UdC di prodotto finito).
- Nuovo collaudo dei testi in `tests/esercizio-gennaio-v2-scenario.js`: parole vietate, date lavorative, e per ogni passo con
  numeri il testo deve contenere il valore calcolato dal gestionale (776 controlli, 0 errori).

Decisione sui kit SL-TAGLIO (per la Fase 2): opzione A — il terzista Officina Tosi (F498) li trasforma in 19 SL-PIEGA che
restano a scorta; le 19 TR-STD per Bau Alpen si producono in casa (152 kg di ferro). Motivo: nel gestionale la TR-STD ha in
distinta 8 kg di FERRO, non il kit; non si cambia la distinta.

Prossime fasi: 1 continuità vera (numeri calcolati dai saldi della singola allieva), 2 nuova trama giorno per giorno,
3 ponte dei simulatori, 4 esame. Interruttore V2 spento.

## Fase 1 completata — 20/12/2026 (ramo `feature/warehouse-5-fase1-claude`)

- `continuity_audit.profilo_gennaio(base)`: numeri personali dalla fotografia di inizio Gennaio (ferro, catasta e colate,
  kit in W100 e a D200, ferro dopo entrata/reso/produzione, conta finale, riordino).
- `continuity_audit.requisiti_gennaio(base)`: motivi che bloccano l'attivazione (transenne rimaste, merce in transito o
  quarantena, F-01/F-03 occupate, compiti aperti, consegne non uscite, ferro su più cataste o fuori 353–851 kg,
  contabilità e ubicazioni che non quadrano, kit assenti o sparsi). L'attivazione risponde 409 con il primo motivo e
  l'elenco completo; il piano di continuità nel pannello docente li mostra.
- La guida riceve il profilo dal server (`MSA_W5V2_PROFILO`, prima di magazziniere-5-v2-gennaio.js) e riempie i testi
  (segnaposto §…§) e i controlli (conta finale) con i numeri dell'allieva; senza profilo vale la fixture.
- Collaudo su tre finali di Dicembre (`MSA_DICEMBRE_VARIANTE` = fixture, ferro600, kit18): 777 controlli, 0 errori ciascuno;
  il profilo usato dal collaudo è calcolato dal codice Python del server.

## Fase 2 completata — 20/12/2026 (ramo `feature/warehouse-5-fase2-claude`)

Trama di Gennaio giorno per giorno, tutti i 126 passi in ordine di calendario e **tutti i 44 passi nuovi giocati sui
motori veri** (prima ne erano collaudati 9 su 44; gli altri 35 solo su stati costruiti a mano).

- 04/01 sicurezza (DPI, preuso C01, portata della cella dei kit, pedoni). 13/01 il carrello C01 urta il pallet di TR-ALTA:
  controllo «non idoneo» con il difetto (safe04) e passaggio di consegne al turno 2 (safe06).
- 11/01 Bau Alpen (C510) ordina 19 TR-STD per il 22/01. La linea è piena: le fa l'Officina Tosi (F498) in conto lavoro
  con il nostro ferro (ordine L 9,50 €/pz, 541 di 152 kg). 21/01 entrata 101 + 543; differenza PRD −271,70 € nel conto 63.
  **Cambia la decisione sui kit della Fase 0**: il gestionale non ha SL-PIEGA né distinte modificabili, quindi i kit
  restano a scorta e Tosi lavora il ferro (unico conto lavoro possibile senza cambiare le anagrafiche).
- 13/01 reintegro: 01-04-1 posto di picking delle TR-STD (min 0 / max 50), missione e conferma RF.
- 15/01 TMS prima del carico (giro Beta → Delta), arrivo, POD di Beta con riserva sulle 10 saldature, POD di Delta,
  rientro; EPAL: 6 usciti con V10. 18/01 il reso di Beta è collegato alla consegna con POD (pod04) e consuntivo 404,60 €.
- 21/01 inventario a rotazione della classe C (W5_CYCLE): manca 1 kit, riconta di un collega, approvazione di un terzo,
  LI20/LI21 (711 di 14,60 €). Al deposito D200 vanno i kit rimasti (profilo `kitDep`).
- 21/01 cross-docking: le 19 transenne di Tosi vanno da GR-ZONE a GI-ZONE senza scaffale; 22/01 imballo, trasporto V20,
  partenza, CMR-2027-001 (253 kg, IT → AT) e verifica ADR «non applicabile».
- 22/01 il fornitore richiama la colata di Dicembre più recente (al posto del FEFO, che con il ferro non ha senso):
  tracciabilità → Beta e Comune di Gamma, richiamo aperto, due riscontri; 25/01 conferme scritte; il richiamo resta
  aperto. Gli ID restano `fefo01–04` per pannello docente ed esame, l'allieva non li vede.
- 22/01 rientro di 4 EPAL e saldo 2; 28/01 contestazione dei 2 EPAL.
- Numeri personali: ferro finale = ferro di Dicembre − 504 kg (fixture 728 → 224), riordino 3.000 − conta (2.776).
  Requisito ferro di fine Dicembre ora 505–1003 kg; almeno 2 kit in W100.
- Compositore: ogni passo nuovo ha un'ancora (passo storico) e una data; poi tutta la guida si ordina per data.
- Validatori server riscritti per safe04, fefo01–04 (richiamo), pod04 (reso + POD), sub03 (documento d'invio, resta
  dopo il 543), cyc02 (contatori letti sulle righe); testi e aiuti dei 44 passi con i dati della trama.
- Esame (provvisorio, da rifare in Fase 4): l'evento «carrello che urta» al posto del pallet rotto, nuovo evento «avviso
  del fornitore su una colata» (fefo01).
- Collaudo: `tests/esercizio-gennaio-v2.js` gioca tutto il mese, controlla che l'ordine delle operazioni sia quello della
  guida e che i numeri nei testi siano quelli del gestionale: 1033 controlli, 0 errori su fixture, ferro600, kit18.
  Il test Python verifica che il server riconosca **tutti e 44** i passi sui tre finali di Dicembre.

Restano: Fase 3 (simulatori come consulenti), Fase 4 (esame nuovo). Interruttore V2 spento.

## Fase 3 — lavoro di ChatGPT verificato da Claude, 20/12/2026 (ramo `feature/warehouse-5-fase3-claude`)

Base: `feature/warehouse-5-fase3-chatgpt` (84aef4e), relazione in `docs/WAREHOUSE5_FASE3_chatgpt.md`.

Verifica:
- Tutti i test richiesti verdi, compresi `test_accessi` e `test_solo_integrato`, che ChatGPT dava rossi solo perché nel
  suo ambiente mancavano i file generati (`tests/lab-*-finale.json`). Gennaio V2: 1034 controlli, 0 errori × 3 varianti.
- Consulenti in sola lettura: contesti dai dati veri dell'allieva, firma HMAC, numeri ricalcolati dal server, nessuna
  scrittura sul gestionale (solo la nuova tabella `w5_consulenza_risultato`); il drone non mostra il dato a libro.
- Il dubbio di ChatGPT su Vision non c'è: l'imballo di Bau Alpen è del 21/01, Vision si apre dal passo del 22/01 prima del carico.

Correzione di Claude (bloccante): ChatGPT aveva tolto il salvataggio dei sei simulatori liberi senza sostituirlo; una volta
pubblicato, chi ricarica la pagina avrebbe perso il lavoro, compreso quello già fatto. Ora:
- il lavoro si salva sul server per utente (StatoLavoro «w5sim-<nome>», righe nuove; nessuna riga esistente toccata),
  automaticamente a ogni azione, ogni 30 s e all'uscita dalla pagina; nessun file, nessuna memoria del browser;
- il lavoro rimasto nel browser da prima viene recuperato UNA volta, mandato al server e tolto dal browser;
- il JSON salvato è scritto nella pagina con «</» neutralizzato (test con `</script>`).
Test: `SalvataggioOnlineSimulatoriTest` (6 simulatori) e prova jsdom del recupero (6/6: recuperato, inviato, tolto).

Restano: Fase 4 (esame nuovo); collaudo a mano su PC e cellulare prima di accendere V2. Interruttore V2 spento.

## Fase 4 — esame del 29/01 di ChatGPT verificato da Claude, 20/12/2026 (ramo `feature/warehouse-5-fase4-claude`)

Base: `feature/warehouse-5-fase4-chatgpt` (bf7b7ff), relazione `docs/WAREHOUSE5_FASE4_chatgpt.md`.

Verificato: giornata nuova del 29/01 con prove solo su documenti nuovi del giorno (nessuna prova di Gennaio conta),
pesi 25/20/20/15/10/10, soglia 75; bocciatura per credito aggirato, collo discordante caricato, DPI/C02 mancanti,
merce rifiutata nello stock libero, giacenze negative. Collaudo sui motori veri dalle schermate: 69 controlli × 3 varianti,
100/100 per l'allieva perfetta, 0 per quella che non fa nulla. `test_accessi` e `test_solo_integrato` sono verdi
(ChatGPT li dava rossi per file generati mancanti nel suo ambiente).

Corretto da Claude:
- **Riordino dalla fotografia reale**, non dal profilo teorico (`scorta_ferro`, stessa formula di WM4.scorte): se a
  Gennaio l'allieva ha fatto qualcosa di diverso, l'esame resta coerente con il suo monitor. L'esame non parte se il
  ferro non è sotto la minima.
- **Motivi di blocco all'avvio scritti uno per uno** (prima «Gennaio non è chiuso, avvisa il docente» senza dire perché).
- **Percorsi delle schermate** nei briefing e nei 44 passi allineati ai titoli veri del gestionale (es. il viaggio, i POD e
  il consuntivo sono in «WMS → Monitor del magazzino · Transportation Management», non in Spedizione → Trasporti).
- **Due moduli rotti anche in produzione** (stesso difetto del modulo del richiamo trovato da ChatGPT: un campo chiamato
  «esito» ha lo stesso id del riquadro del messaggio e il gestionale non lo legge):
  · QM → Supplier Quality, «Apri pratica di reso»: rifiutava sempre («Scegli movimento 122/161 e accordo»);
  · WMS → Monitor → Transportation Management, «Registra prova di consegna (POD)»: rifiutava sempre.
  Campi rinominati («accordo», «riscontro») e passati al motore come esito. Provato: con il codice precedente il collaudo
  fallisce, con la correzione passa.
- **Il collaudo di Gennaio ora usa le schermate vere** per tutti i passi nuovi (sicurezza, reso fornitore, reintegro, TMS
  e POD, EPAL, inventario a rotazione, CMR/ADR, richiamo): 1158 controlli, 0 errori × 3 varianti. Prima molti passi
  chiamavano direttamente il motore, ed è così che i due moduli rotti non erano emersi.

Restano: prova a mano in un browser vero (PC e cellulare) con un'allieva di prova; durata reale dell'esame. Interruttore V2 spento.

## Rifinitura — lavoro di ChatGPT verificato e completato da Claude, 20/12/2026 (ramo `feature/warehouse-5-rifinitura-claude`)

Base: `feature/warehouse-5-rifinitura-chatgpt` (72d11bb), relazione `docs/WAREHOUSE5_RIFINITURA_chatgpt.md`.
Verificato: correzioni A (test vecchi, non difetti del sito), audit dei moduli B (un id doppio nello slotting), viste
speciali C; `test_accessi` e `test_solo_integrato` verdi nel mio ambiente.

Corretto e aggiunto da Claude:
- **Indicazioni della guida luminosa ereditate dal vecchio Gennaio** (nuvolette con 3.000 kg, 2.850 kg, 438 kg, 29/01,
  ordini 10000001, «Cerca TR-ALTA» nel passo del ferro, caselle di un'operazione diversa): un passo storico tiene le sue
  indicazioni scritte a mano solo se ogni numero, data, codice e coppia casella→valore compare nel testo V2 del passo;
  altrimenti si rigenerano da luce-automatica.js sui campi V2 (77 passi su 80). Il collaudo controlla sia questo sia che
  ogni valore indicato sia quello davvero accettato dal gestionale.
- Campi della guida con data e ora insieme («15/01/2027 ore 16:30») o con spiegazioni tra parentesi nel valore: la
  casella non poteva mai risultare compilata. Separati in righe distinte.
- Tolte le righe «Pagina» dai 44 passi nuovi: il percorso c'è già nel riquadro 📍, e la prima indicazione ora è la casella vera.
- **Prova in Chrome vero** (`tests/browser_gennaio_v2.py`, Playwright, database temporaneo): 10 passi nuovi in 10
  giornate, PC 1366×768 e cellulare 390×844. Ha trovato un difetto bloccante: due titoli con l'apostrofo diverso fra
  guida e server → il server rifiutava (400) il salvataggio della posizione per TUTTE le allieve di Gennaio V2.
  Corretto, con test che confronta i 44 titoli carattere per carattere.
- Nuvoletta della guida (tutti i corsi): resta sempre dentro lo schermo anche sul cellulare.
- Simulatori liberi in Chrome: il lavoro resta dopo la ricarica, niente nel browser (6/6).
- Esame: data mostrata come 29/01/2027.

Esito browser: 20 schermate, nessun errore nella console, casella illuminata e visibile, nuvoletta che non copre la
casella né i messaggi. Unico limite: sul cellulare, quando la casella è sotto il pannello della guida, l'allieva deve
scorrere (passo cross-docking).

Restano: prova con una persona vera per la durata dell'esame (stima ChatGPT 2h30–3h45); S4 di ragioneria (diagnosi di
ChatGPT, fuori dal corso di magazzino). Interruttore V2 spento.
