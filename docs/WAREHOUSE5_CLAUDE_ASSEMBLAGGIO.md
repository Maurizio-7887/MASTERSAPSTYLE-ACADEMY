# CONSEGNA A CLAUDE — MASTER CAMPUS WAREHOUSE 5.0

## Stato e perimetro del ramo

**Ramo esclusivo:** `feature/warehouse-5-decision-lab-claude`, derivato da `main`.

**NON fare merge automatico.** Verificare e integrare per moduli, mantenendo la cronologia degli allievi. Le modifiche sono isolate nell'area Warehouse 5.0 esistente; nessun file originale di Dicembre, Gennaio, contabilità o WMS viene sostituito.

### Cosa è implementato in questo ramo

1. `app/blueprints/warehouse5/decision_lab_engine.py`: **22 missioni e 72 decisioni**, realmente verificate sul server (16 competenze e 6 casi complessi). Ogni errore produce spiegazione e impedisce il passaggio; le decisioni valide aggiornano KPI *simulati*. Le opzioni sono presentate con identificatori non indovinabili.
2. `app/blueprints/warehouse5/decision_lab_routes.py`: API con controllo utente/corso, CSRF, revisioni per conflitti multi-scheda, salvataggio della cronologia e rapporti individuali.
3. `app/blueprints/warehouse5/templates/warehouse5/decision_lab.html`: Control Tower didattica con Virgilio (spiegazione → dimostrazione → azione → controllo → correzione → passaggio), scenari, KPI, export JSON.
4. `app/blueprints/warehouse5/__init__.py`: registra le nuove rotte del laboratorio nel blueprint già esistente.
5. `app/blueprints/warehouse5/templates/warehouse5/indice.html`: una tile dedicata per il laboratorio.
6. `tests/test_warehouse5_decision_lab.py`: test sul numero delle missioni, sicurezza, credenziali, isolamento dei dati, concorrenza, punteggi, verifica risposte e persistenza.
7. `.github/workflows/warehouse5-decision-lab.yml`: controllo del ramo e regressione dei simulatori esistenti.

### Endpoint

- `GET /vuoto/magazzino-5-0/decision-lab` — pagina (anche `/completo/...`, secondo le versioni esistenti).
- `GET /api/warehouse5/decision-lab` — stato personale, 72 passi, prossima decisione (senza soluzione).
- `POST /api/warehouse5/decision-lab/answer` — JSON `{mission, choice, rev}`, header `X-CSRF`.
- `GET /api/warehouse5/decision-lab/report` — rapporto con audit, punteggi, rischi, esportazione JSON.

### Persistenza

Utilizza una **riga separata** di `StatoLavoro` per ogni utente:
`versione = "w5-decision-v1"`. L'applicazione in produzione usa **PostgreSQL da DATABASE_URL**, come già fa l'Academy. Non vengono introdotti database nuovi o fallback: la scelta SQLite del test locale appartiene all'applicazione preesistente, non a questo nuovo modulo.

Legge eventualmente una **istantanea sola lettura** delle giacenze dello stato ERP `versione = "erp-ft"`. **Non è ancora un trasferimento validato del saldo Dicembre → Gennaio.** La simulazione non produce movimenti di stock, contabili, DDT, qualità o ordini: è volutamente una sandbox decisionale. Il modulo non sovrascrive i progressi `magazziniere-5` esistenti.

### Funzioni GIÀ esistenti nello ZIP: riutilizzare

- Guida gennaio: `app/blueprints/guida/static/esercizi/magazziniere-5.js` (**83 definizioni di passo** nello ZIP, non 82: verifica se titoli/contenuti sono cambiati sul ramo principale).
- Guida dicembre: `app/blueprints/guida/static/esercizi/dicembre-magazzino.js`.
- Tutor: `app/blueprints/guida/static/pannello.js` e `app/blueprints/guida/static/fasi-virgilio.js`.
- Stato e audit: `StatoLavoro`, `AvanzamentoGuida`, `EventoGuida`.
- WMS/ERP: `erp_magazzino`, `erp_acquisti`, `erp_spedizione`, `erp_inventario`, `erp_qualita`, `erp_innovazione`, `erp_produzione`.
- Simulatori già funzionanti: droni, robot AMR/AGV, Smart Picking, Vision, Yard, AS/RS in `warehouse5`.

**NON duplicare** le funzioni già implementate. Esistono oggi resi fornitore 122/161, conto lavoro 541/543, parte della logica FEFO, cross-docking e TMS/POD: l'intervento necessario è **insegnarne l'esecuzione con passo guidato e verifiche reali**, non ricreare tabelle equivalenti.

## Lavoro ancora NECESSARIO per completare il piano originale

Questa consegna NON pretende di aver trasformato Gennaio in 126+ passi operativi: le 72 decisioni sono un **laboratorio parallelo**, non sostituiscono le registrazioni reali di gennaio.

### A. Nuova versione gennaio per i soli nuovi allievi

1. Creare una guida distinta `magazziniere-5-v2` o identificatore equivalente, senza modificare `magazziniere-5` storico.
2. Fare **assegnazione server-side e persistente della versione** al primo accesso a gennaio, con conferma del termine di Dicembre; non scegliere in base a cookie soltanto.
3. Mai azzerare il cursore `AvanzamentoGuida` precedente, né migrare tacitamente progressi in corso.
4. Ricontare i passi effettivi: nello ZIP esaminato la guida Gennaio contiene 83 definizioni; se aggiungi 44 passi, il totale atteso è **127**, non 126. Il numero ufficiale va derivato dal codice, non da una stima.

### B. 44 integrazioni operative da verificare contro lo stato ERP/WMS

| Area | Passi stimati | Criteri di completamento |
|---|---:|---|
| Controllo sicurezza | 6 | Check documentato prima delle manovre; blocco se carrello, DPI o portata non idonei |
| Qualità in accettazione | 5 | Lotto di controllo, quarantena, decisione d'impiego; saldo bloccato/libero corretto |
| Reso fornitore 122 con DDT | 4 | Ordine/101 originario → verifica → DDT reso → 122; niente scarichi duplicati |
| Lotti FEFO | 4 | Scadenze validate, scelta lotto, effettivo prelievo coerente |
| Conto lavoro 541/543 | 5 | Ordine L, stock presso terzista, ritorno 101, consumo 543 e quadratura |
| Reintegro picking | 3 | Ubicazione riserva → picking, min/max, task RF confermato |
| Conte cicliche | 3 | Conta cieca, riconta, differenza e autorizzazione rettifica |
| Viaggio TMS/POD/reclamo | 5 | Trasporto, partenza, POD per DDT, anomalia e pratica RMA |
| Interscambio pallet EPAL | 4 | Uscite/rientri/saldo per vettore verificati |
| Cross-docking | 3 | Ricevimento, task GR→GI, conferma RF e uscita senza PUTAWAY fittizio |
| CMR/ADR | 2 | Documenti internazionali e riconoscimento obblighi speciali, senza simulare abilitazioni |
| **Totale** | **44** | Eventi realmente salvati, non 'cliccato Fatto' |

Per ogni nuovo passo: campi/widget specifici, pulsante, `fatto(h)` basato su prova effettiva nella struttura `h.S`, spiegazione del 'perché', controllo, correzione assistita e audit docente. Se un modulo WMS non produce la prova necessaria, implementare PRIMA una registrazione verificabile nel gestionale e aggiungere i test.

### C. Scenario decisionale e transazionale

La nuova Control Tower verifica **decisioni in sandbox**; una seconda fase deve collegare eventuali scenari a operazioni effettive WMS/ERP. Realizzare adapter dedicati, idempotenti, senza che le risposte degli allievi possano modificare l'ERP con API non autorizzate. Separare le simulazioni valutative dalle registrazioni operativamente valide.

### D. Esame

Valutazione su 100 punti con prove realmente registrate, tolleranza ai suggerimenti di Virgilio, differenze tra addestramento ed esame, blocchi di sicurezza e separazione ruoli/autorizzazioni. **Il punteggio attuale** valuta solo le decisioni simulate: non usarlo come certificazione finale del corso.

## Collaudo PRIMA di qualsiasi merge

- Compilazione e test di questo ramo.
- Accesso negato a chi non ha corso di magazzino; logout/CSRF.
- Due allievi simultanei: stato e risultati indipendenti; test doppia scheda con rev obsoleto → 409.
- Completamento automatico illegittimo non possibile; nessuna risposta giusta in chiaro nella API.
- Dicembre e Gennaio storici identici prima/dopo; nessuna regressione su FIFO, inventario, RF, DDT.
- Giacenze ERP, ordini e registrazioni immutati dopo un intero laboratorio decisionale.
- Quando completato l'upgrade di Gennaio: ponte Dicembre → Gennaio v2 con **saldo reconciliato**, semilavorati, lotti e ubicazioni preservati, senza duplicazioni.
- Railway: test contro PostgreSQL reale, poi deploy controllato; **questo ramo NON va deployato automaticamente su produzione**.

## Procedura per Claude

1. Aprire il ramo e leggere questo documento e i test.
2. Risolvere eventuali regressioni della pipeline isolata.
3. Confrontare le modifiche con il `main` più recente (lo ZIP è una fotografia, non necessariamente il commit più aggiornato).
4. Portare prima il modulo decisionale come feature isolata, poi sviluppare Gennaio v2 e gli adapter WMS.
5. Eseguire i test specifici e di regressione del corso, poi richiedere approvazione umana prima di un merge che tocchi l'ambiente attivo.

**Non sono incluse password, API key o dati personali reali.**
