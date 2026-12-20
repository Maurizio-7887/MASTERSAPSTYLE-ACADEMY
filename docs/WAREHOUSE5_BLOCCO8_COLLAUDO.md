# CONSEGNA A CLAUDE — BLOCCO 8 MASTER CAMPUS WAREHOUSE 5.0

**Repository:** `Maurizio-7887/MASTERSAPSTYLE-ACADEMY`  
**Ramo:** `feature/warehouse-5-block8-chatgpt`  
**Derivato da:** `feature/warehouse-5-block6-7-claude`, commit `55835d64eb1fc84a32a43180fdf29e3a6042033c`.

Non è stato creato alcun merge in `main`; nessun deployment Railway o impostazione di `MASTER_WAREHOUSE_JAN_V2_ENABLE` è stato modificato. La produzione e le allieve esistenti non vengono toccate.

## Le 7 tappe sviluppate

1. **Fotografia** — `W5GennaioBase` in `app/db.py`, unica per allieva. `january_v2_base.py` salva il JSON di `StatoLavoro(erp-ft)` senza sovrascriverlo. Salvataggio nella stessa transazione dell'assegnazione.
2. **API di verifica** — `january_v2_step_routes.py`: POST `/api/warehouse5/january-v2/verifica`, CSRF obbligatorio, confronto tramite i validatori preesistenti di Claude, registro `W5GennaioTentativo`, livello di aiuto determinato dal numero reale di tentativi sul server. GET `.../stato` per ripristino delle prove.
3. **Guida** — `warehouse5-v2-server.js`, `guida/static/pannello.js`, `guida/templates/guida/_pannello.html`. I 44 passi ricevono le spunte dal server: istruzioni in tre parti, correzione, tre livelli di aiuto e «Cosa è successo nel sistema?» con scorte prima/dopo e movimenti. Identità corretta `w5v2-safe01`, distinta dall'alias manifest `w5-safe-01`.
4. **Virgilio nelle fasi** — `warehouse5-v2-phases.js`, GET `.../fasi`: 11 presentazioni tratte da `FASI_VIRGILIO`, pulsante 🧭 per rileggere, niente nuvoletta sopra la correzione.
5. **Docente** — `app/report.py` + `january_v2_teacher.py` + `gennaio_docente.html`: report dei 44 stati, tentativi, aiuti, tempo cumulato di collegamento (anche ad altri corsi), link ai piani e all'esame, riapertura di una singola prova con `W5GennaioRiapertura`. Il documento ERP resta intatto.
6. **Attivazione** — `january_v2_activation.py`, `app/accesso.py`, `guida/__init__.py`: flag obbligatoria, solo se Dicembre completato e gennaio V1 mai aperto, `piano_continuita.fattibile=True`, serializzazione della richiesta tramite lock DB, fotografia e assegnazione `Impostazione` nello stesso commit. L'assegnazione resta appiccicosa. Nessun preset né azzeramento dell'azienda; i primi due passi di raccordo hanno prova server. **A oggi l'attivazione in produzione non è stata abilitata.**
7. **Regressioni e sicurezza** — test Python e browser Node, protezione contro ID mancanti/falsi e spunte client senza prova, pipeline incrementale e full suite, ripristino fixture Dicembre a fine esecuzione.

## Risultati AUTOMATICI verificati

- CI incrementale delle tappe 1–6 e del nuovo test contrattuale browser verde (es. run `50598331257`).
- Workflow completo `50598331234`: tutti i moduli Python Warehouse 5.0 **verdi**; tutti i test `tests/warehouse5-*.test.js` **verdi**; **429 rotte** Flask verificate; test di Dicembre e delle lezioni Magazziniere **verdi**.
- **Resta ROSSA la pipeline complessiva**, per motivi specifici:
  - Il test storico `node tests/s4.js` registra anomalie nelle spedizioni e fallisce a `tests/s4.js:367` (compito RF atteso inesistente, accesso alla proprietà `da` di un valore undefined).
  - Di conseguenza non viene generato `tests/lab-erp-finale.json`, necessario a `tests/test_accessi.py`, che quindi non può concludersi.
  - Lo script `tests/s4.js` e i motori `wm-logica.js`, `sp-logica.js`, `sd-logica.js` hanno gli stessi SHA del commit di partenza `55835d6`, ma il guasto va comunque attribuito con un'esecuzione di riferimento su quel commit.
- Non dichiarare la regressione completa verde o il corso già rilasciabile.

## Prove manuali ancora necessarie prima del merge

- Allieva nuova: completamento reale Dicembre, inventario/WMS con lotti e semilavorati conservati; assegnazione Gennaio V2 una volta soltanto.
- Allieva V1 già iniziata: non migrare MAI, nemmeno se in fase 0.
- Ogni passo nuovo: movimento autentico salvato → `POST verifica` → spunta; errore → niente spunta e messaggio contestuale; refresh → spunta persistente.
- Verificare su PC e telefono visualizzazione delle tre parti, pulsante 🧭, errori e correzioni.
- Con i saldi di Dicembre, collaudare l'esecuzione reale delle **82 attività storiche** di Gennaio: l'algoritmo `piano_continuita` accerta copertura quantitativa, non garantisce da solo che tutti gli ordini, lotti e RF già narrati dal vecchio esercizio possano essere eseguiti.
- Eseguire i test di accesso ed esame dopo la correzione mirata del guasto legacy S4 e prova PostgreSQL Railway in un servizio di staging, non in produzione.
- Prima della produzione, testare aggiunta delle nuove tabelle su schema PostgreSQL aggiornato e backup, poi scelta esplicita di attivazione da parte del proprietario.

## Istruzioni per riprendere

1. Aprire `docs/WAREHOUSE5_STATO_BLOCCO8.md` per l'ultimo esito.
2. Esaminare la CI `Warehouse 5.0 Block 8 — complete regression suite` e i log del test storico S4.
3. Riprodurre il problema sul commit Claude `55835d6` per stabilire se era preesistente; **non mascherarlo** per far risultare verde il workflow.
4. Correggere il difetto di carico SSCC/RF senza cambiare arbitrariamente le quantità, né bypassare i blocchi di sicurezza.
5. Ripetere tutti i test, collaudare realmente Gennaio su stato Dicembre e proporre un merge SOLO dopo accettazione umana.

**Qualsiasi cambio di codice deve restare nel ramo feature fino all'approvazione.**
