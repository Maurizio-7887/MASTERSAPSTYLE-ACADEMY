# WAREHOUSE 5.0 — FASE 3 · RELAZIONE DI CHATGPT

## Aggiornamento operativo del 20 dicembre 2026 (successivo a ddb6eb5)

**Stato:** consulenza interattiva sui documenti ERP, ancora isolata sul ramo Fase 3. Questa sezione sostituisce le limitazioni e i risultati di collaudo precedenti dove incompatibili.

### Interventi

- `warehouse5/__init__.py` e nuovo `templates/warehouse5/consulente.html`: la modalità contestuale autenticata ha una pagina propria, responsive; il motore dimostrativo non viene nemmeno caricato. Le lezioni libere continuano a usare i sei HTML originali. Nessun dato dimostrativo viene scambiato per reale.
- `consulente_routes.py`: proiezioni firmate di sola lettura dei dati ERP, ordinamento PICK secondo la sequenza del motore, peso UdC secondo WM4, esclusione dei mezzi con controllo non idoneo del giorno (C01 nel caso reale), riutilizzo degli effettivi trasferimenti di slotting; prima della generazione delle missioni AS/RS, posti liberi distinti e più vicini alla porta come **verifica preliminare**, non come calcolo economico ERP. Yard distingue baia e orari TMS: preferisce la prenotazione esistente, propone una finestra compatibile secondo le regole SP4 06:00–22:00 e durata didattica 10 min + 3 min/collo, rispettando prenotazioni/targa/visite note; se mancano dati, chiede di completarli. Vision esclude colli caricati; Drone usa inventari attivi o in riconta, tutte le posizioni del documento del ferro, incluse le vuote, senza restituire quantità a libro.
- Nuovo `consulente_piano.py`: verifica individuale dei riferimenti, sequenza, quantità e destinazioni, oltre ai totali; Vision confronta SSCC e peso osservati dichiarati dall'allieva e obbliga a fermare il collo se discordante. Il registro conserva l'esito e le decisioni, senza creare movimenti.
- `guida/static/warehouse5-consulente.js`: form operativo per ogni missione/collo/posizione, dati ERP e stato di avanzamento, verifica online esplicita, correzione in italiano. **Il browser non invia più automaticamente la proposta precalcolata**.
- `magazziniere-5-v2-consulenti.js`: abbinamenti mirati sui passi reali, non più per parole del gruppo generico. Vision è nel passo Bau Alpen del 22/01 ma apre il contesto dell'imballo del 21/01 (come previsto dai motori); non compare più nel conteggio dei kit. Yard compare prima del carico, Drone durante conta/riconta e Robot prima della conferma RF.
- `tests/esercizio-gennaio-v2-scenario.js` + nuovo `tests/w5_consulente_scenario.py`: otto fotografie dei motori reali nell'esatto punto operativo; non cambia nessuna operazione o verifica precedente. Il test extra valida anche che Robot escluda C01 e suggerisca C02, AS/RS usi i compiti veri, Picking legga 6 compiti/300 pz, Vision 253 kg, Yard 2 consegne e partenza TMS 14:30, Drone tutte le tre righe del 27/01 senza dati a libro.
- `tests/test_warehouse5_fase3.py`: aggiunti errori per destinazione errata con totale corretto, firma non ASCII, decisione Vision incoerente e registrazione coerente del blocco.
- `tests/warehouse5-fase3-html.test.js`: verifica collegamenti su tutti i 126 passi reali e assenza di mutazioni. Nuovo `tests/warehouse5-fase3-interazione.test.js`: test jsdom che compila la prima missione e verifica l'invio esplicito dei dati digitati, senza copiare la proposta.

### Collaudi dell'aggiornamento

| Comando | Esito |
|---|---|
| `node tests/esercizio-gennaio-v2.js` | ✓ Gennaio V2 dai saldi reali di Dicembre [fixture]: 1034 controlli, 0 errori |
| `MSA_DICEMBRE_VARIANTE=ferro600 node tests/esercizio-gennaio-v2.js` | ✓ Gennaio V2 dai saldi reali di Dicembre [ferro600]: 1034 controlli, 0 errori |
| `MSA_DICEMBRE_VARIANTE=kit18 node tests/esercizio-gennaio-v2.js` | ✓ Gennaio V2 dai saldi reali di Dicembre [kit18]: 1034 controlli, 0 errori |
| Tutti i `tests/warehouse5-*.test.js` | Verdi; PASS warehouse safety: safe/unsafe, portata, deduplication, handover, no stock movements. |
| Nuovo test interazione jsdom | OK: compilazione reale, invio esplicito, esito server; nessuna risposta automatica |
| `python3 -m pytest -q tests/test_warehouse5*.py` | 82 passed, 10 subtests passed; ricontrollo mirato successivo verde |
| `python3 -m pytest -q tests/test_warehouse5_fase3.py` | 5 passed, 7 subtests passed dopo l'ultimo affinamento |
| `PYTHONPATH=. python3 tests/test_rotte.py` | ✅ 429 rotte verificate |
| `PYTHONPATH=. python3 tests/test_guida_completa.py` | OK: 239 controlli rotte, guide, materiali e isolamento della selezione. |
| `node tests/esercizio-dicembre-magazzino.js` | ✓ dicembre-magazzino (senza ragioneria): 2486 controlli, 94 passi |
| `node tests/s4.js` (baseline identico allo ZIP, prima delle correzioni) | TypeError: Cannot read properties of undefined (reading 'da') in tests/s4.js:367; precedenti errori RF SSCC e partenza. |
| `PYTHONPATH=. python3 tests/test_accessi.py` | FileNotFoundError: tests/lab-erp-finale.json |
| `PYTHONPATH=. python3 tests/test_solo_integrato.py` | FileNotFoundError: tests/lab-erp-finale.json |

I due test legacy sono rimasti rossi anche dopo la rigenerazione dei file ausiliari disponibili. Non si falsificano fixture né si disattivano verifiche. La causa storica S4 richiede un lavoro separato sul percorso integrato.

### Limiti ancora aperti e decisioni

- I sei simulatori liberi storici **non sono stati trasformati integralmente in digital twin**: in modalità contestuale si usa un nuovo motore consultivo interattivo sui dati ERP per i compiti del giorno. Non si inventano batterie, sensori, portate AS/RS o una nuova flotta robot; si usano i mezzi WM4 registrati e si richiede verifica preuso. Le decisioni Vision sono simulazioni di letture, non certificazioni fisiche. Il drone prepara le visite, il conteggio effettivo si registra in ERP.
- Le disponibilità AS/RS preliminari e le finestre Yard proposte sono suggerimenti da verificare nei motori esistenti, non prenotazioni o trasferimenti effettuati. La trama non richiede una prenotazione Yard preventiva per il viaggio V20; senza veicolo o altri dati il consulente indica cosa manca invece di inventare valori.
- Non è stato eseguito il collaudo manuale su browser PC/cellulare né su PostgreSQL di staging; verifica automatica su jsdom e DB di test. Non attivare V2 in produzione.
- Non modificati i file protetti, i validatori dei 126 passi, il vecchio Gennaio, i motori ERP, le tabelle o i dati esistenti. Nessuna modifica a Railway, nessun merge, nessuna PR a main.

---

## Relazione originale al commit ddb6eb5

**Progetto:** `Maurizio-7887/MASTERSAPSTYLE-ACADEMY` (Flask, WMS/ERP didattico, Node/jsdom).  
**Base richiesta e verificata:** ramo `feature/warehouse-5-fase2-claude`, commit `5f176b62897fe669ba242fe41c2cb6ae09a740c7`.  
**Ramo esclusivo sviluppato e pubblicato:** `feature/warehouse-5-fase3-chatgpt`.  
**Stato:** implementazione consultiva parziale ma funzionante nei test; consegna a Claude per verifica, rifinitura e collaudo operativo. **Non rilasciata in produzione.** Nessun merge, pull request verso main o modifica Railway.

## 1. Modifiche eseguite, file per file

| File | Cosa è stato modificato |
|---|---|
| `app/db.py` | **Solo aggiunta** tabella `W5ConsulenzaRisultato`: ID utente, simulatore, data operativa, contesto, risultato, esito e data di creazione. Nessuna tabella preesistente modificata. |
| `app/blueprints/warehouse5/consulente_routes.py` (**nuovo**) | GET del contesto ERP realmente salvato per sei consulenti e per le sole date ammesse; POST risultato con CSRF, firma HMAC-SHA256 del contesto associata all'utente, ricalcolo dei numeri dal server e rifiuto di firme o quantità incoerenti. Scrive solo nella nuova tabella. |
| `app/blueprints/warehouse5/__init__.py` | Registra il blueprint delle consulenze e include nella pagina HTML l'interfaccia condivisa con token CSRF. Conserva l'identificativo tecnico legacy `KEY` per compatibilità, ma senza salvataggio nel browser. |
| `app/blueprints/warehouse5/simulatori/master_robot_wms.html` | Rimuove comando di esportazione JSON, pulsante salvataggio e uso di memoria locale. |
| `app/blueprints/warehouse5/simulatori/master_asrs.html` | Come sopra, senza riscrivere il motore AS/RS. |
| `app/blueprints/warehouse5/simulatori/master_smart_picking.html` | Come sopra, senza cambiare la logica didattica dei prelievi. |
| `app/blueprints/warehouse5/simulatori/master_yard_management.html` | Come sopra, senza cambiare il motore simulato del piazzale. |
| `app/blueprints/warehouse5/simulatori/master_vision_control.html` | Come sopra, senza cambiare l'autovalutazione della linea di controllo. |
| `app/blueprints/warehouse5/simulatori/master_drone_wms.html` | Come sopra: nessun salvataggio locale e nessun pulsante di esportazione JSON. |
| `app/blueprints/guida/static/warehouse5-consulente.js` (**nuovo**) | Se `?contesto=1`, nasconde la simulazione con dati inventati e presenta il **contesto reale del server** in tre blocchi (cosa fare, quali dati verificare, risultato atteso), con invio online del consiglio. Nessuna scrittura ERP. Senza parametro resta visibile la simulazione didattica libera. |
| `app/blueprints/guida/static/esercizi/magazziniere-5-v2-consulenti.js` (**nuovo**) | Produce facoltativamente «Chiedi al consulente» per giorno e tipo di passo, senza mutare né una data, né un testo, né i controlli `fatto`. |
| `app/blueprints/guida/templates/guida/_pannello.html` | Carica il nuovo file dei collegamenti **dopo** il compositore V2. |
| `app/blueprints/guida/static/pannello.js` | Aggiunge unicamente la resa del collegamento consulente se presente. |
| `app/blueprints/warehouse5/january_v2_teacher.py` | Recupera le 200 consulenze registrate più recenti per il docente; nessun azzeramento delle prove. |
| `app/blueprints/warehouse5/templates/warehouse5/gennaio_docente.html` | Tabella docente: persona, consulente, data operativa, registrazione, esito. |
| `tests/test_warehouse5_fase3.py` (**nuovo**) | Test API con nessun dato, tutti i sei contesti, firma manomessa, numero incoerente, CSRF, assenza di modifiche a StatoLavoro, divieto di accesso non autenticato e report docente. |
| `tests/warehouse5-fase3-html.test.js` (**nuovo**) | Test dei sei HTML: nessun pulsante import/export JSON, nessuna memoria locale, sintassi script; test di otto esempi di link e assenza di modifiche ai passi. |
| `.github/workflows/warehouse5-fase3.yml` (**nuovo**) | Pipeline di test richiesti; esegue anche le verifiche indipendenti quando il vecchio S4 fallisce, ma **segnala esplicitamente il fallimento complessivo** senza mascherarlo. |
| `docs/WAREHOUSE5_FASE3_chatgpt.md` (**questo file**) | Relazione di handoff, evidenze, ipotesi e lavori residui. |

## 2. Collegamenti ai dati reali

La sorgente è esclusivamente `StatoLavoro` della persona autenticata con versione `erp-ft`. I nomi delle collezioni e i valori sono stati rilevati dai motori ERP `wm-logica.js`, `sp-logica.js`, `inv-logica.js`, `w5-safety-logica.js`; nessuna funzione di movimentazione nuova è stata inventata.

| Consulente | Data | Contesto letto | Suggerimento attuale |
|---|---|---|---|
| Robot | 13/01/2027 | Missioni TRASF di reintegro aperte verso 01-04-1 | Riferimento, origine, destinazione e quantità complessiva da trasferire |
| AS/RS | 13/01/2027 | Pallet TR-STD/TR-ALTA nello scaffale e posti disponibili | Ubicazione libera da verificare **prima** di trasferire |
| Smart Picking | 14/01/2027 | PICK aperti con ondata e cliente Beta/Delta | Elenco delle missioni e quantità da prelevare |
| Yard | 15/01 e 22/01/2027 | Trasporti con vettori V10/V20 e relative consegne | Verifica baia, documenti e numero di consegne |
| Vision | 21/01/2027 | Colli SSCC di Bau Alpen C510 e peso lordo | Controllo dell'etichetta e del peso, con segnalazione delle discrepanze |
| Drone | 21/01 e 27/01/2027 | Documento inventario attivo classe C / ferro, ubicazioni e UdC | Lista per conta cieca, **senza quantità a libro nemmeno nel JSON di risposta** |

GET senza contesto operativo restituisce HTTP 409 e il motivo formativo in italiano; POST su contesto cambiato risponde HTTP 409; firma o numeri incoerenti sono rifiutati. I numeri approvati sono **ricalcolati dal server**, non accettati semplicemente dal browser. La nuova tabella è l'unico punto di scrittura di questo modulo.

## 3. Test richiesti: ultime righe verificate

Riferimento: **GitHub Actions `50626462243`**, codice `156977a1cb4f05ce3f88e189a747f63a966dcfac`. I test sono stati eseguiti tramite workflow temporaneo; i file ausiliari in `tests/` sono generati dalla suite, non importati dagli allievi.

| Comando richiesto | Stato | Ultima riga / esito |
|---|---|---|
| `node tests/esercizio-gennaio-v2.js` | **VERDE** | `✓ Gennaio V2 dai saldi reali di Dicembre [fixture]: 1033 controlli, 0 errori` |
| `MSA_DICEMBRE_VARIANTE=ferro600 node tests/esercizio-gennaio-v2.js` | **VERDE** | `✓ Gennaio V2 dai saldi reali di Dicembre [ferro600]: 1033 controlli, 0 errori` |
| `MSA_DICEMBRE_VARIANTE=kit18 node tests/esercizio-gennaio-v2.js` | **VERDE** | `✓ Gennaio V2 dai saldi reali di Dicembre [kit18]: 1033 controlli, 0 errori` |
| `for f in tests/warehouse5-*.test.js; do node $f; done` | **VERDE** | `PASS warehouse safety: safe/unsafe, portata, deduplication, handover, no stock movements.` |
| `python3 -m pytest -q tests/test_warehouse5*.py` | **VERDE** | `81 passed, 10 subtests passed in 30.51s` |
| `PYTHONPATH=. python3 tests/test_rotte.py` | **VERDE** | `✅ 429 rotte verificate` |
| `PYTHONPATH=. python3 tests/test_accessi.py` | **ROSSO, dipendenza storica** | `FileNotFoundError: .../tests/lab-erp-finale.json` |
| `PYTHONPATH=. python3 tests/test_guida_completa.py` | **VERDE** | `OK: 239 controlli rotte, guide, materiali e isolamento della selezione.` |
| `PYTHONPATH=. python3 tests/test_solo_integrato.py` | **ROSSO, dipendenza storica** | `FileNotFoundError: .../tests/lab-erp-finale.json` (prima: `OK: 316 pagine e configurazioni del percorso unico integrato`) |
| `node tests/esercizio-dicembre-magazzino.js` | **VERDE** | `✓ dicembre-magazzino (senza ragioneria): 2486 controlli, 94 passi` |

**Test nuovi:**
- `tests/test_warehouse5_fase3.py`: incluso nel gruppo Python verde (controlli di accesso, firma, quantità e nessuna mutazione ERP).
- `node tests/warehouse5-fase3-html.test.js`: `OK: 6 simulatori senza import/export JSON, file locali o persistenza browser`; `OK: 8 collegamenti nei giorni giusti, nessun passo modificato; sintassi HTML valida`.

**Difetto precedente, NON corretto qui:** `node tests/s4.js` termina in `tests/s4.js:367` con `TypeError: Cannot read properties of undefined (reading 'da')` dopo errori di SSCC/carico RF. Come indicato nel mandato, **fallisce già su main**. Senza la sua esecuzione non viene prodotto `lab-erp-finale.json`, necessario ai test `test_accessi.py` e `test_solo_integrato.py`. Non ho sostituito il file con dati inventati né fatto finta che i due test fossero verdi. Per questo la pipeline complessiva è **ROSSA**.

## 4. Lavori NON completati e dubbi da risolvere con Claude

1. **Importante limite di implementazione:** quando si apre `?contesto=1`, la nuova schermata di consulenza utilizza veramente l'ERP. Tuttavia il vecchio *motore grafico interno* di ogni simulatore è ancora quello didattico originale, nascosto in questa modalità: **non è stato riadattato a gestire fisicamente missioni reali, batterie/robot o programmazione baie**. Questa è una consulenza vera sui documenti, non un digital twin ottimizzante completo.
2. Il consiglio attuale è un **controllo documentale numerico**, non un algoritmo di ottimizzazione dell'ordine missioni robot, slotting vincolato a peso e altezza, percorso picking, saturazione di baia o riconoscimento ottico. Per esempio l'AS/RS indica la prima cella libera ma ne richiede esplicitamente la verifica di portata e compatibilità in ERP.
3. I pulsanti consulente sono aggiunti alle schede con **associazione per data e parole nel titolo**; verifica manuale da completare su tutti i 126 passi e su monitor piccoli. Otto abbinamenti sono coperti dal nuovo test.
4. **Dubbio cronologico:** il mandato chiede Vision il **21/01**, mentre la Fase 2 prevede l'imballo per Bau Alpen il **22/01**; se il collo non esiste ancora, l'API risponde correttamente 409 con la procedura propedeutica. Non ho anticipato né modificato la trama.
5. Il drone non presenta le quantità a libro. Non legge sensori o droni veri e non simula una certificazione di conteggio; serve alla pianificazione della lista cieca. Ogni differenza deve essere registrata con il percorso ERP esistente.
6. Nessun test **manuale** in browser PC/cellulare, né migrazione reale delle nuove tabelle su **PostgreSQL di staging**. I test automatizzati Flask usano il DB temporaneo di test; la produzione usa PostgreSQL.
7. La schermata docente mostra al massimo gli ultimi 200 consigli senza filtro per classe e non attribuisce crediti professionali.
8. Il docente mantiene il meccanismo preesistente di login e password da variabili di ambiente Railway: non è stata modificata nessuna password, nemmeno quella di `maurizio`.
9. Non ho riscritto i controlli `fatto`, i validatori, i tre file originali della trama Gennaio V2, il file Gennaio V1, né i materiali di Dicembre. Qualsiasi perfezionamento che li coinvolga deve essere proposto e collaudato separatamente da Claude.
10. L'interruttore `MASTER_WAREHOUSE_JAN_V2_ENABLE` **non è stato attivato**. Nessuna modifica ai dati esistenti, nessun reset, merge, PR o deploy Railway.

## 5. Istruzioni per il passaggio a Claude

Aprire il ramo `feature/warehouse-5-fase3-chatgpt` e leggere prima `app/blueprints/warehouse5/consulente_routes.py`, questo documento e il workflow `.github/workflows/warehouse5-fase3.yml`. Riprodurre il guasto preesistente S4 in modo indipendente, poi eseguire le due suite dipendenti **senza falsificare le fixture**. Verificare che gli esempi di contesto siano aderenti a tutti i 126 passi della Fase 2 e affinare le raccomandazioni operative. Collaudare PC/cellulare e PostgreSQL di staging prima di qualsiasi proposta di merge.

**Il risultato è un ramo isolato per verifica e integrazione da parte di Claude, NON una dichiarazione di prodotto finito o di rilascio.**
