# Il 2027 dell'ufficio amministrativo — 10 nuove operazioni di ragioneria per Firenze Amministrazione

Ramo `feature/ragioneria-10-operazioni` (da `main` 7fbceb1). **Nessun merge, nessuna pubblicazione, Railway non toccato.**
Corso: FIRENZE · AMMINISTRAZIONE, percorso `dicembre-wms` (ragioneria; il nome del file è storico).
Corsi di magazzino (`magazziniere-5*`, `dicembre-magazzino*`, `casi_magazzino`, `warehouse5`) e `ragioneria-wms` non sono stati modificati.

## 1. Dove sono i passi nuovi e perché l'avanzamento delle allieve non si sposta

- Verifica fatta sul codice:
  - `AvanzamentoGuida` (`app/db.py`) salva `posizione`, `posizione_massima`, `totale` e i passi completati **per indice**.
  - `registra_progresso` (`app/blueprints/guida/__init__.py`) aggiorna gli stessi campi numerici.
  - Il docente legge i passi per numero (`docente/__init__.py`: `range(item.totale)`, `0 <= numero < g.totale`).
  - `pannello.js` ripristina il cursore per titolo, con l'indice come riserva.
- I 28 passi nuovi sono quindi **in coda**, dopo «Consegna il lavoro al docente» (indice 232).
- Gli indici 0–232 restano identici: stessi titoli, stesso ordine, stessi dati e controlli. Lo verifica il collaudo (`passi[232]` è ancora la consegna; tutti i nuovi hanno indice > 232).
- Cambia solo il `totale` (233 → 261). Nessun passo vecchio è stato toccato.
- Solo per l'esercizio `dicembre-wms`: con `MSA_GUIDA.esercizio` diverso (completo-formas, dicembre-magazzino) il blocco non viene aggiunto.
- La guida *legacy* (lavori col vecchio modello di produzione) non riceve i passi nuovi.
- Calendario in ordine: maggio 2027 → febbraio 2028, tutto dopo l'approvazione del bilancio 2026 (30/04/2027).
- Ogni passo ha:
  - il banner «🚧 UNDER CONSTRUCTION 😈» (`p.cantiere`, nuovo stile `.msa-g-cantiere`);
  - la guida in tre blocchi: `grande` (sei qui e farai questo); `campi` + `punti` luminosi (compila questi punti con questi dati); `attesa`/`vedi` (il tuo risultato sarà questo).
- Il riquadro «Cosa è successo nel sistema?» (`cosa-successo.js`) compare da solo dopo ogni salvataggio.
- Virgilio ha un testo per ognuno dei tre blocchi (`fasi-virgilio.js`).

**Correzione formativa**
- Ogni punto della guida luminosa ha un `attenzione`: che cosa scrivere e perché.
- I passi contabili hanno una `diagnosi`. Dice se la prima nota del giorno esiste ma con conti o importi sbagliati, qual è la scrittura giusta e il perché. Indica come stornare invece di registrare sopra.

**Calcolo dallo stato**
- Nuovo hook `p.prepara(h)` in `pannello.js`, solo lettura: ricalcola campi, punti e risultato atteso dallo stato vero dell'allieva.
- Riguarda: imposte 2026 del passo «Calcola e registra IRES e IRAP», fondo svalutazione, fondo TFR al 31/12/2026, vendite 2027, numeri delle fatture e delle Ri.Ba.
- Il controllo `fatto` è sempre sullo stato salvato.

## 2. Le 10 operazioni (importi del lavoro di riferimento del collaudo)

Gruppo «17 · Il 2027 dell'ufficio amministrativo: maggio–luglio», «18 · … settembre–dicembre», «19 · … febbraio 2028 e consegna».
Le prime note libere hanno i punti esatti: `#fi-free-form [name=…]`, `#fi-free-rows tbody tr:nth-child(n) .fi-conto/.fi-da/.fi-val/.fi-partner`, `#fi-free-add`, `#fi-free-check`, `#fi-free-post`.
I moduli hanno i punti `#prefisso-campo` e `[data-prefisso="x"] [data-azione="y"]`.

| # | Operazione | Data | Passi | Scrittura (importi) | Motore |
|---|---|---|---|---|---|
| 1 | Ri.Ba. SBF, buon fine e INSOLUTO | 03/05–05/07/2027 | FB70 Edil Sigma 2.000+440; FB70 Usato Epsilon 1.500+330; SdI; presentazione 80% + 4 € (×2); esito buon fine; insoluto con spese 7,50; sollecito | D 10 / A 36 1.952 e 1.464; D 58 / A 10 4 (×2); buon fine D 36 1.952 + D 10 488 / A 11 2.440; insoluto D 36 / A 10 1.464, D 58 / A 10 7,50, credito 1.830 resta aperto | `fs-logica.js` (FB70), `rb-logica.js` |
| 5 | Sopravvenienze | 20/05, 24/05, 31/05/2027 | FB60 trasporto del 22/12/2026 fatturato il 20/05/2027; rimborso premio Omega; incasso | D 85 150 + D 14 33 / A 20 F460 183; D 09 / A 84 180; D 10 / A 09 180 | `fs-logica.js` (FB60 con il nuovo conto 85, pagina Sopravvenienze) |
| 8 | Soci: conto capitale e finanziamento | 25/05/2027 | due prime note | D 10 / A 30.20 10.000; D 10 / A 37.20 15.000 | prima nota |
| 2 | F24 saldo e acconti IRES/IRAP (storico) | 30/06 e 30/11/2027 | saldo IRES + 1° acconto; 2° acconto IRES + acconto IRAP unica rata | 30/06: D 23 264,88 + D 17.10 132,44 / A 10 397,32; 30/11: D 17.10 132,44 + D 17.20 40,73 / A 10 173,17 | prima nota; importi da `chiusura.imposte[2026]` |
| 7 | Ravvedimento operoso | 10/07/2027 | saldo IRAP 2026 dimenticato il 30/06, versato con 10 giorni di ritardo | D 35 40,73 + D 85.10 0,34 + D 60.20 0,04 / A 10 41,11 (codici 3800, 8907, 1993) | prima nota |
| 4 | Credito perso davvero | 20/09/2027 | liquidazione giudiziale di Usato Epsilon: nota di variazione IVA, fondo, perdita | D 21 330 + D 11.90 64,56 + D 62 1.435,44 / A 11 C600 1.830 | prima nota; fondo dal saldo 11.90 |
| 10 | Anticipo di cassa, nota spese, carta aziendale | 05/10–15/11/2027 | anticipo di cassa; nota spese con treno, hotel, cena di rappresentanza, carburante; estratto carta; addebito e riconciliazione | D 09.40 / A 10.50 150; D 54.40 162 + D 54.50 44 + D 54.30 28,30 + D 14 12,20 / A 09.40 150 + A 10 96,50; D 54.40 180 + D 54.60 40 + D 14 26,80 / A 38.20 246,80; D 38.20 / A 10 246,80 (38.20 = 0) | prima nota |
| 3 | TFR di fine anno | 16/12/2027, 31/12/2027, 16/02/2028 | passo di lettura (fondo, acconto 1712 = 0); rivalutazione e imposta sostitutiva; saldo F24 1713 | D 82 12,02 / A 31 9,98 + A 29.20 2,04; D 29.20 / A 10 2,04 | prima nota; fondo 31 al 31/12/2026 (520,07) |
| 6 | Acconto IVA di dicembre | 27/12/2027 | passo di lettura con i tre metodi | nessun versamento (vedi fonti) | — |
| 9 | Fondo garanzia prodotti | 31/12/2027 e 15/02/2028 | accantonamento 2% delle vendite 2027 (conto 40); riparazione Officina Tosi | D 89.20 / A 39.50 120; D 39.50 80 + D 14 17,60 / A 20 F498 97,60 | prima nota |
| — | Consegna al docente | fine blocco | passo «Consegna al docente il 2027 dell'ufficio amministrativo» | — | — |

Scelte e loro motivo:
- **Ri.Ba.** Non duplica la Ri.Ba. di Delta né il factoring di Beta di `ragioneria-wms`: usa altri due clienti (Edil Sigma, Usato Epsilon) e aggiunge l'insoluto. Il credito insoluto poi diventa il «credito perso» di settembre: un solo racconto.
- **F24.** Il 2026 era il primo anno, quindi nessun acconto 2026 da scalare.
  - Gli acconti 2027 vanno su crediti verso l'Erario nuovi (17.10, 17.20), non a costo: «iscrizione dei crediti per acconti». I debiti 23 e 35 del 2026 si chiudono.
  - IRES 264,88 > 257,52 → due rate del 50% (soggetto ISA).
  - IRAP 40,73 ≤ 257,52 → unica rata a novembre.
- **Ravvedimento.** È sul saldo IRAP dimenticato nell'F24 del 30/06, così cade a luglio come chiesto.
- **TFR.** La quota mensile c'è già (D 82 / A 31 + 0,50% INPS): non è duplicata. Il fondo è nato a dicembre 2026, quindi l'acconto 1712 del 16/12/2027 col metodo storico è zero: tutta l'imposta va a saldo il 16/02/2028 (1713).
  - L'indice ISTAT di dicembre 2027 non esiste ancora (esce a gennaio 2028): il caso usa l'ultimo coefficiente ufficiale, dicembre 2025 = 2,311148%. Lo dice il documento del passo.
- **Acconto IVA.** È un passo di lettura perché nel caso non è dovuto:
  - nel 2026 la società era esonerata per inizio attività;
  - nel 2027 la base storica (liquidazione di dicembre 2026) è a credito.

  Il passo spiega i tre metodi, i codici 6013/6035 e la scrittura che servirebbe (D 25 / A 10).
- **Garanzia.** Accantonamento al 31/12/2027 e utilizzo a febbraio 2028: è l'ordine coerente indicato nell'ordine di lavoro.

Conti aggiunti al piano dei conti (`nucleo.js`, a saldo zero; chi ha già un lavoro se li trova in più, nessuna scrittura cambia):
- 85 Sopravvenienze passive
- 85.10 Sanzioni tributarie
- 60.20 Interessi su ravvedimento
- 89.20 Accantonamento garanzia
- 09.40 Anticipi a dipendenti
- 30.20 Riserva versamenti in conto capitale
- 37.20 Debiti verso soci per finanziamenti
- 38.20 Carta di credito aziendale
- 39.50 Fondo garanzia prodotti
- 17.10 Erario c/acconti IRES
- 17.20 Erario c/acconti IRAP
- 29.20 Erario c/imposta sostitutiva TFR

## 3. Fonti normative

- **Acconto IVA.**
  - 88% (storico/previsionale), metodo analitico.
  - Codici 6013/6035.
  - Esonero per chi ha iniziato l'attività nell'anno o aveva l'ultima liquidazione dell'anno prima a credito.
  - Art. 6 L. 405/1990; ris. AdE 157/E/2004; scheda «Come si versa» dell'Agenzia delle Entrate.
- **Acconti IRES/IRAP.**
  - 100% storico.
  - Due rate del 50% per i soggetti ISA, anche con causa di esclusione (art. 58 DL 124/2019; ris. AdE 93/E del 12/11/2019).
  - Soglie 20,66 € e 257,52 €.
  - Codici 2001/2002/2003, 3812/3813/3800.
  - Termine del 30 giugno (art. 17 DPR 435/2001). Le eventuali proroghe annuali per i soggetti ISA non sono considerate.
- **Ravvedimento.**
  - Sanzione 25%, 12,5% entro 90 giorni, 1/15 per giorno entro 15 giorni: art. 13 D.Lgs. 471/97 come modificato dal D.Lgs. 87/2024, per le violazioni dal 01/09/2024.
  - Riduzione a 1/10 entro 30 giorni: art. 13 c. 1 lett. a D.Lgs. 472/97.
  - Interessi legali 3,40% dal 01/01/2027: DM MEF 14/12/2026, GU n. 291 del 15/12/2026.
  - Codici 8907 (sanzione IRAP) e 1993 (interessi IRAP); per l'IRES 8918 e 1990 (ris. AdE 109/E/2007).
- **TFR.**
  - Art. 2120 c.c.: quota retribuzione/13,5; rivalutazione 1,5% + 75% FOI.
  - Imposta sostitutiva 17%: D.Lgs. 47/2000.
  - Acconto 16/12 sul 90% (codice 1712), saldo 16/02 (codice 1713).
  - Coefficiente ISTAT dicembre 2025 = 2,311148% (nota ISTAT del 16/01/2026).
- **Nota di variazione IVA nelle procedure concorsuali.**
  - Dalla data di apertura della procedura: art. 26 c. 3-bis lett. a DPR 633/72, introdotto dall'art. 18 DL 73/2021, per le procedure avviate dal 26/05/2021; circ. AdE 20/E del 29/12/2021.
  - Detrazione entro la dichiarazione IVA dell'anno (art. 19 DPR 633/72).
  - Il cessionario in procedura non registra la nota (art. 26 c. 5).
  - Perdita su crediti deducibile dalla data della sentenza: art. 101 c. 5 TUIR.
  - Il fondo svalutazione si usa per primo: art. 106 TUIR.
- **Sopravvenienze.**
  - Correzione di errori non rilevanti a conto economico dell'esercizio: OIC 29.
  - Sopravvenienza attiva tassata: art. 88 TUIR.
  - Competenza fiscale del costo 2026 e dichiarazione integrativa: art. 109 TUIR; art. 2 c. 8 DPR 322/98.
- **Soci.**
  - Versamenti senza obbligo di restituzione a patrimonio netto: OIC 28.
  - Finanziamenti come debito: OIC 19.
  - Postergazione: art. 2467 c.c.
  - Presunzione di mutuo se dal bilancio non risulta altro titolo: art. 46 TUIR.
- **Garanzia prodotti.** Fondo oneri (OIC 31, voce B13), accantonamento indeducibile (art. 107 c. 4 TUIR).
- **Note spese.**
  - Rappresentanza con IVA indetraibile: art. 19-bis1 lett. h DPR 633/72.
  - Carburante dell'auto a uso promiscuo con IVA al 40%: art. 19-bis1 lett. c.
  - Rimborsi analitici di trasferta: art. 51 c. 5 TUIR.
  - Tracciabilità di vitto e alloggio dal 2025: L. 207/2024.

## 4. Come sono protetti i lavori consegnati (report)

- **Numeri attesi a condizione.** In `app/esercizi.py` c'è `_dicembre_2027_attesi(stato)`, che aggiunge i controlli `d7_*` **solo** se nel lavoro c'è il conto dell'operazione e **solo in coda** alla lista. In `app/report.py` ci sono le misure `d7_*` corrispondenti.
  - Controlli: anticipi SBF chiusi, perdita su crediti = 1.500 − fondo, sopravvenienza passiva, capitale e finanziamento soci, anticipi e carta a zero, fondo garanzia, acconti = 100% delle imposte 2026, debiti 2026 chiusi, imposta sostitutiva versata.
  - Stesso schema di `_dicembre_con_affitto` e degli altri; nessuna migrazione.
- **Numeri del 2026 invariati.** Tutti i numeri del 2026 (`dc_*`) sono calcolati al 31/12/2026 e non cambiano.
- **Un'unica correzione a un controllo esistente**, necessaria perché la nota spese 2027 contiene una cena di rappresentanza (conto 54.50).
  - `_dicembre_con_spese` ora guarda solo le scritture fino al 31/12/2026: le spese generali che quel controllo riconosce sono tutte di dicembre 2026.
  - Per i lavori salvati prima non cambia nulla. Lo prova il test, confrontando il codice di oggi con quello di `main` letto con `git show`.
- **Prova sul report** con `tests/test_report_2027_invariato.py`:
  - 12 lavori salvati senza le operazioni nuove: finale CPM, fotografia al 31/12, lavoro legacy e le loro varianti senza finanza, senza affitto, senza spese generali;
  - stessi numeri attesi di `main`;
  - nessun controllo `d7_`;
  - una spesa 2027 aggiunge un solo controllo in coda.
- **Prova sul collaudo completo.** Nel collaudo completo (`tests/nuove-operazioni-2027.js`) il report del lavoro prima delle operazioni e quello dopo:
  - sono entrambi tutti verdi;
  - hanno i 35 controlli di prima identici, più 13 nuovi;
  - nessuna scrittura precedente è cambiata;
  - le scritture nuove sono tutte da maggio 2027.

## 5. Collaudi (ultima riga, prima su `main` 7fbceb1 e dopo sul ramo)

| Prova | Prima (`main` 7fbceb1) | Dopo (ramo) |
|---|---|---|
| `npm test` (tutta la catena, 93/94 comandi + 4 extra del corso) | 92/93 verdi; l'unico rosso è `tests/test_accessi.py` per un file generato più avanti nella catena (`tests/lab-srv-finale.json` mancante): non dipende da questo lavoro | **94/94 verdi** (in più `test:operazioni-2027`) |
| `python3 -m tests.test_warehouse5` | OK: sei schede illustrate, anteprime accessibili, teoria e pratica collegate dal corso e dall'indice | identico |
| `node tests/percorso-cpm-completo.js` | OK: CPM completo …: 21050 controlli E2E originali + 29 controlli CPM/snapshot/report | OK: CPM completo …: **21423** controlli E2E originali + 29 (con le 10 operazioni dalle pagine) · «OK report 2027: 35 controlli di prima invariati, 13 nuovi solo con le operazioni 2027» |
| `node tests/esercizio-dicembre-wms.js` | ✓ dicembre dalla costituzione alla riapertura: 18214 controlli | ✓ …: **18571** controlli |
| `node tests/esercizio-ragioneria-wms.js`, `…-chiusura.js` | verdi (chiusura: 282 controlli) | identici, verdi (file non toccati) |
| `npm run test:audit-luce` | `{"controlli":2274,"errori":0}` (dicembre-wms 233 passi) | `{"controlli":2359,"errori":0}` (dicembre-wms **261** passi, 85 schermate) |
| `node tests/soluzione-nascosta.js` | 1638 verifiche | 1751 verifiche |
| `python3 -m tests.test_report_2027_invariato` (nuovo) | — | OK: 12 lavori salvati senza le operazioni 2027 hanno gli stessi numeri attesi di prima |
| `tests/browser_firenze.py` (`MSA_CHROME=/usr/bin/google-chrome`, PC 1366×768 e cellulare 390×844) | OK browser Firenze: 33 passi x 2 schermi, 4 casi per allievo, salvataggi e monitoraggio verificati, 16 misure layout | identico |

Nota: `browser_firenze.py` prova i quattro casi «Aziende di servizi», non il blocco nuovo di `dicembre-wms`. Il blocco nuovo è verificato in jsdom dalle pagine vere e dall'audit della guida luminosa sulle schermate vere; un giro Chrome dedicato ai passi 2027 non è stato scritto.
`tests/esercizio-dicembre-wms.js` ora esegue in coda, DALLE PAGINE, tutte le operazioni nuove (`tests/nuove-operazioni-2027.js`), sul lavoro finito.
- Pagine usate: FB70, SdI, Ri.Ba., FB60, Sopravvenienze e prima nota compilata riga per riga, con cliente/fornitore.
- Controlla anche: saldi, spunta della guida dallo stato, guida luminosa sulla fattura vera, report prima/dopo.
- La fotografia `dicembre-wms-finale.json` resta quella di prima: è scritta prima delle operazioni nuove.

## 6. Cosa NON è stato fatto

- La chiusura dell'esercizio 2027 non è nel percorso. Quindi non ci sono:
  - le imposte 2027 con le variazioni (sanzione indeducibile, accantonamento garanzia indeducibile, sopravvenienza passiva di competenza 2026);
  - la compensazione degli acconti 17.10/17.20 con il debito 2027;
  - le liquidazioni IVA 2027.
- Le paghe di febbraio–dicembre 2027 non sono nel caso: la rivalutazione TFR usa il fondo al 31/12/2026 come prevede l'art. 2120.
- Coefficiente TFR: ipotesi didattica con l'ultimo indice ufficiale noto (dicembre 2025), da aggiornare quando ISTAT pubblicherà dicembre 2027.
- La guida *legacy* (vecchio modello di produzione) non ha i passi nuovi.
- La tabella delle spiegazioni «perché» (`esercizi/spiegazioni/dicembre-wms-perche.js`) non ha voci nuove: i testi «perché» sono dentro i passi (`perche`).
