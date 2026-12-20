# Warehouse 5.0 — Fase 4, esame del 29 gennaio 2027

## Consegna a Claude

- Partenza: `feature/warehouse-5-fase3-claude`, commit GitHub
  `4e897f82801090acdc18a8e3b1f585d99dcdb423` (tree verificato localmente
  `b3b09cd68a5682feb4da5b24c576fba13632194e`).
- Destinazione esclusiva: `feature/warehouse-5-fase4-chatgpt`. Nessun merge, PR,
  modifica di main, deploy o intervento su Railway. Flag V2 non attivato.
- Il collaudo ha usato dati sintetici versionati di Dicembre, modificati soltanto
  dalla simulazione locale dei test; nessun dato di allieve reali letto o cambiato.
- Il commit della UI di richiamo è separato
  (`3de109400eca1e947f31b18a478969e1df22af40`); il commit funzionale è
  `fdb7f64285b34c121f89e51605cdb79ae55c1a6a`.

## Giornata nuova, sei eventi effettivamente giocati

Le ore sono la traccia didattica (durata orientativa 3–4 ore), non orari
misurati dall'ERP. Lo scenario usa i pulsanti/moduli effettivi dei motori
Flask/jsdom, inclusi il form sicurezza, il carico SSCC e il nuovo riscontro
di richiamo in qualità. Non riusa gli identificatori di prova gennaio.

| Ora | Evento | Prova nuova e risultato | Punti |
|---|---|---|---:|
| 07:30 | DPI e C02 | Due checklist idonee del turno 1, nuove al 29/01, C01 resta fermo. | 15 |
| 08:00 | Riordino ferro e QM | Ordine F100, ricevimento 101 DDT-AU-0129 / COL-0129, lotto qualità, osservazioni, decisione A, RF PUTAWAY, scelta motivata online. | 40 |
| 09:30 | Edil Sigma | C400, TR-STD, 300 pz, SIGMA-ESAME-0129, ordine nuovo con credito B; il tentativo di creare la consegna viene respinto dal gestionale. Decisione online di fermare/avvisare. | 10 |
| 10:30 | Collo discordante Delta | Produzione di 1 TR-ALTA, staging/RF, 261, CO11N, versamento 101, deposito; nuovo ordine Delta C200, LF, PICK, EUR, trasporto V10. Carico con SSCC errato rifiutato, nessun carico/uscita. Decisione con due SSCC registrata online. | 15 |
| 11:30 | Richiamo Beta | Riscontro nuovo sulla pratica aperta REC-0001: Beta chiede tempi di ritiro, merce isolata. Rimane aperta. | 10 |
| Fine turno | Consegne e autonomia | Nuovo passaggio scritto con C01, ordine Sigma, SSCC Delta e pratica Beta; 3 punti comunicazione + 7 autonomia dell'intera giornata. | 10 |

### Varianti e risultati numerici prodotti dai motori

| Variante Dicembre | Ferro libero al 28/01 | Massimo | Proposta / entrata | Prezzo unitario | Valore acquisto | Dopo deposito | Dopo microproduzione | Esito |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| fixture | 224 kg | 3000 kg | 2776 kg | 1 €/kg | 2776 € | 3000 kg | 2990 kg | 100/100 |
| ferro600 | 96 kg | 3000 kg | 2904 kg | 1 €/kg | 2904 € | 3000 kg | 2990 kg | 100/100 |
| kit18 | 224 kg | 3000 kg | 2776 kg | 1 €/kg | 2776 € | 3000 kg | 2990 kg | 100/100 |

Su tutte: campione 5, diametro 20 mm, spessore 2 mm, zero difettosi,
accettazione integrale; Sigma rischio C, fido 15000 €, esposizione
21630,60 €, superamento 6630,60 €, confermata 0, consegna rifiutata per
credito. Produzione: 10 kg, 3 h attrezzaggio, 0,95 h lavoro; collo EUR
peso lordo 40 kg, SSCC valido 380123450000000174, lettura discordante
380123450000000175, rifiuto «cifra di controllo GS1 errata». Beta consegna
80000003, richiamo REC-0001. I codici sono quelli ottenuti nei tre test,
non numeri da imporre a tutte le allieve. Il briefing legge dinamicamente
profilo, scorte, prezzo storico, piano qualità e i documenti del giorno.
`dice()` confronta il testo server con quantità, costi unitari, misure,
credito, ore, SSCC, peso, riferimenti dei documenti emessi dal motore.
Le quantità di scenario 1/300 e la proposta errata AI 6000 sono input
didattici deliberati; la quantità personale è calcolata dalla fotografia
di apertura del mese e confrontata col saldo reale all'avvio dell'esame.

### Scelte e sostituzioni motivate

1. **Sigma:** a fine Gennaio il saldo di tutti i prodotti finiti è zero.
   Non invento una giacenza. L'ordine di 300 TR-STD non è coperto da stock
   e il motore lo blocca per credito prima della consegna. Per ottenere un
   collo realmente imballabile, creo separatamente una microproduzione
   per Delta, usando il ferro appena ricevuto. È una giornata nuova
   concatenata, non la ripetizione del cross-dock di Gennaio.
2. **Vision:** controllo manuale con il lettore SSCC esistente (nessuna
   presunta funzione di AI visiva, webcam o nuovo algoritmo). Il motore
   rifiuta una lettura con cifra di controllo alterata. Il rifiuto non
   lascia un movimento, perciò l'evidenza negativa è il collo nuovo
   non caricato/non spedito, più la decisione online con SSCC effettivo
   e discordante. Si verifica anche lo storico di carichi del giorno.
3. **Richiamo:** scelto il chiarimento cliente, espressamente consentito
   dalla traccia. Provato prima il motore, poi il bottone reale. Ho trovato
   un errore preesistente del *solo form* `qm-pagine.js`: il suffisso
   riservato `-esito` veniva escluso dal lettore dei campi, quindi il
   motore non riceveva l'esito selezionato. Due righe di adattatore del
   form risolvono; `qm-logica.js`, il motore e tutti i consulenti sono
   identici al commit di partenza. Non chiudo il richiamo né invento un
   rientro o un'autorizzazione RMA.
4. **Sicurezza:** il gestionale registra data/turno, non orari assoluti
   delle checklist; le RF normalmente registrano la risorsa operatore,
   non l'identificativo carrello. Si sanzionano missioni del giorno senza
   nuova idoneità DPI/C02, uso esplicito C01 se registrato e C02 non
   idoneo. Non affermo di poter provare l'ordine cronologico intragiornaliero
   o il mezzo realmente utilizzato se non memorizzato dal motore.
5. Le risposte online sono decisioni simulate, non prova dell'effettivo
   invio di una comunicazione a persone reali. Lo SSCC discordante e la
   risposta motivata sono verificati in correlazione al nuovo ordine/collo;
   nessun punto per un semplice clic. Nota di consegne valutata con
   riferimenti e parole chiave; non è una valutazione NLP semantica.
   Il voto è formativo, non certificazione professionale.
6. L'esame richiede V2 assegnato, 44 prove del mese superate (controllo
   **solo di ammissibilità all'avvio**, non del punteggio), saldi previsti,
   pratica Beta, piano qualità, nessuna missione aperta e nessun documento
   della giornata già presente. I dati fuori dallo scenario non riconciliati
   vengono rimandati al docente, non modificati automaticamente.

## Versionamento e protezioni

- `final_exam.py` invariato. Nuovo `final_exam_v2.py`: controlli autonomi,
  documenti nuovi con identificativi assenti dalla fotografia, data
  2027-01-29, riferimenti incrociati e prove negative. Pesi 25/20/20/15/10/10,
  soglia 75, 0 se inattiva, violazioni gravi e prove essenziali come
  condizioni indipendenti. Aiuti: -1 per ciascuno, -2 aggiuntivi per ogni
  soluzione, massimo tre per evento (progressivi server-side).
- La versione `esame-29-v2` è memorizzata nell'involucro JSON della
  fotografia **solo per nuovi avvii** e nell'esito finale. Un vecchio
  esame mantiene integralmente formato, aiuti, valutatore e risultato;
  l'esito consegnato si legge, non si ricalcola. Il test legacy è stato
  adeguato alla nuova regola: pre-crea soltanto nel DB di test la riga
  già iniziata e verifica l'identico flusso di aiuti e consegna.
- Unica tabella nuova: `w5_esame_risposta`. Registro append-only per
  decisioni e livelli aiuto, con FK alla riga dell'esame. Nessuna
  migrazione o variazione delle tabelle esistenti. Le rotte dell'esame
  non scrivono su StatoLavoro; test verificano anche l'immutabilità della
  fotografia e del verbale dopo la consegna.
- Pagina studente con tre blocchi per evento, link al gestionale,
  tre decisioni online, aggiornamento dati server; docente con punteggi per
  voce e per evento, esiti/prove mancanti, violazioni, aiuti, soluzioni e tempo.
  Nessun download/import di dati da parte delle allieve, nessun browser
  storage aggiunto; jsdom usa lo stesso meccanismo dei test esistenti
  solamente sullo stato sintetico locale.

## Collaudo eseguito

Esempio riproducibile, file esclusivamente temporanei per i test:

```bash
for v in fixture ferro600 kit18; do
  MSA_DICEMBRE_VARIANTE=$v MSA_GENNAIO_V2_FINALE=/tmp/jan-$v.json node tests/esercizio-gennaio-v2.js
  MSA_GENNAIO_V2_FINALE=/tmp/jan-$v.json MSA_ESAME_29_FINALE=/tmp/exam-$v.json node tests/esame-29-gennaio-scenario.js
done
for f in tests/warehouse5-*.test.js; do node "$f"; done
python3 -m pytest -q tests/test_warehouse5*.py
```

Ultime righe realmente ottenute:

| Test | Ultima riga / esito |
|---|---|
| Gennaio fixture | ✓ Gennaio V2 dai saldi reali di Dicembre [fixture]: 1034 controlli, 0 errori |
| Gennaio ferro600 | ✓ Gennaio V2 dai saldi reali di Dicembre [ferro600]: 1034 controlli, 0 errori |
| Gennaio kit18 | ✓ Gennaio V2 dai saldi reali di Dicembre [kit18]: 1034 controlli, 0 errori |
| Nuovo esame fixture | OK Esame 29/01: 69 controlli sui motori veri |
| Nuovo esame ferro600 | OK Esame 29/01: 69 controlli sui motori veri |
| Nuovo esame kit18 | OK Esame 29/01: 69 controlli sui motori veri |
| warehouse5-block8-browser.test.js | PASS block8 browser: persistent canonical marks, 3 blocks, CSRF, help and before→after |
| warehouse5-cycle.test.js | PASS cycle inventory: schedule, independent count, approval, LI20/LI21, foreign DIFF isolation, audit |
| warehouse5-epal.test.js | PASS EPAL: carrier+DDT linked out, returns, audit, balance, dispute, duplicates, rollback. |
| warehouse5-fase3-html.test.js | OK: 8 abbinamenti verificati sui 126 passi effettivi, nessun passo modificato; sintassi HTML valida |
| warehouse5-fase3-interazione.test.js | OK: compilazione reale, invio esplicito, esito server; nessuna risposta automatica |
| warehouse5-international.test.js | PASS CMR/ADR: ERP DDT linkage, draft-only, validation, escalation, no cargo mutations |
| warehouse5-january-v2-composition.test.js | PASS January v2 teacher preview: 82 old unchanged + 44 guided = 126, protected bridge, stage ordering. |
| warehouse5-january-v2.test.js | PASS: 44 Jan v2 steps, no false completions, 20+ ERP validators, unsupported functions locked. |
| warehouse5-safety.test.js | PASS warehouse safety: safe/unsafe, portata, deduplication, handover, no stock movements. |
| python3 -m pytest -q tests/test_warehouse5*.py (rigenerazione autonoma del collaudo) | 89 passed, 1 warning, 10 subtests passed in 62.70s (0:01:02) |
| PYTHONPATH=. python3 tests/test_rotte.py | ✅ 429 rotte verificate |
| PYTHONPATH=. python3 tests/test_accessi.py | FileNotFoundError: [Errno 2] No such file or directory: '…/tests/lab-erp-finale.json' |
| PYTHONPATH=. python3 tests/test_guida_completa.py | OK: 239 controlli rotte, guide, materiali e isolamento della selezione. |
| PYTHONPATH=. python3 tests/test_solo_integrato.py | FileNotFoundError: [Errno 2] No such file or directory: '…/tests/lab-erp-finale.json' |
| node tests/esercizio-dicembre-magazzino.js | ✓ dicembre-magazzino (senza ragioneria): 2486 controlli, 94 passi |

I test aggiunti verificano anche: zero senza lavoro anche con risposte
online; sicurezza obbligatoria con voto alto; ordine Sigma spedito comunque;
collo erroneamente caricato; 6000 kg e spiegazione; prova datata 28 esclusa;
aiuti, CSRF, esclusione prima di Gennaio, versione salvata, risposte
immutabili dopo consegna, verbale storico leggibile e invariato.

### Due blocchi storici riprodotti **prima** di modificare il tree di partenza

Al commit 4e897f8 ricostruito e verificato, prima delle modifiche:
- Python Warehouse5: `83 passed, 1 warning, 10 subtests passed`;
  le tre varianti Gennaio ciascuna 1034 controlli, 0 errori.
- `node tests/s4.js`: riga 367:
  `TypeError: Cannot read properties of undefined (reading 'da')`
  (ultimo output: `Node.js v24.24.0`). Il file
  `lab-erp-finale.json` è scritto solo alla riga 536, quindi non creato.
- `PYTHONPATH=. python3 tests/test_accessi.py` e
  `PYTHONPATH=. python3 tests/test_solo_integrato.py` avevano già entrambi
  l'ultima riga `FileNotFoundError: [Errno 2] No such file or directory:
  '…/tests/lab-erp-finale.json'`. Non è il file `stato-finale.json`.
- Rigenerati con i test reali i file di Dicembre/laboratori e la guida
  (Dicembre magazzino: 2486 controlli; guida completa JS: 3180 controlli,
  384 passi; laboratori e Dicembre WMS eseguiti). Nessuno di questi
  produce il finale S4 in questione; non ho creato un falso file con quel
  nome né alterato S4. Quindi i due test risultano **bloccati**, non verdi.
  Claude potrà ripeterli con le fixture S4 realmente generate in un ambiente
  dove S4 completa, non sono da considerare passati qui.

## Cosa verificare/completare da Claude

- Verificare su browser effettivo il percorso online, sincronizzazione
  al rientro dai link ERP, usabilità su schermo piccolo; i test usano
  Flask test client/jsdom, non una sessione reale di produzione.
- Verificare disponibilità della nuova tabella con il normale avvio DB
  su ambiente di prova, senza migrare tabelle esistenti.
- Verificare caso di dati personalizzati fuori dalle tre varianti e fido
  eventualmente già modificato: non è stata promessa la fattibilità
  oltre i saldi di chiusura esaminati. Il test della chiusura Jan limita
  l'apertura ai profili previsti, non modifica/fabbrica la giacenza.
- Il motore non registra istante/mezzo di ogni azione RF né il tentativo
  SSCC rifiutato: per un audit più forte in futuro occorrerebbe un
  tracciamento autorizzato nel motore. Non è stato fatto.
- Eventuali protezioni contro alterazioni arbitrarie dello stato ERP
  da parte di un utente tecnico restano compito del livello sincronia
  preesistente; il valutatore usa la fotografia e i riferimenti reali
  del gestionale, non un sistema anti-frode crittografico.
- Nessun nuovo flag, attivazione, deployment, merge o pull request.
  I 126 passi, controlli/validatori, Gennaio V1, motori ERP `*-logica.js`
  e consulenti di Fase 3 non sono stati modificati.
