# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`; da commit Claude `55835d6`.
- **Tappa in corso**: 7 — regressioni e rafforzamento del salvataggio dei 44 passi.
- **Tappe completate**: 1–6, test incrementali verdi (`50597858102`).
- **File di questa tappa**: `app/blueprints/guida/__init__.py`, `tests/test_warehouse5_block8_activate.py`, questo stato.
- **Rafforzamento sicurezza**: l'API di avanzamento verifica i 44 ID e titoli contro la mappa originale `PASSI` sul server; rifiuta l'omissione degli ID, i duplicati, un numero di passi diverso da 126, progressi non convalidati ERP e la spunta del raccordo Dicembre senza piano fattibile. La normale guida V1 resta invariata.
- **Test pregressi**: tutti i test Warehouse Python e JavaScript, 429 rotte e le lezioni Dicembre/Magazzino risultano passati nel run `50597982589`; la pipeline completa resta rossa per il generatore storico `tests/s4.js` (errore RF) e il suo report accessi, ma tutte le altre suite sono verdi.
- **Problemi aperti**: attribuire formalmente al commit Claude il difetto legacy S4 e completare il test end-to-end delle 82 attività storiche con saldi Dicembre reali.
- **Prossima azione esatta**: CI di questo commit e diagnosi S4 su base `55835d6`; non alterare numeri o movimenti per fare diventare artificialmente verde la pipeline.
- **Nessun merge/deploy su main/Railway.**
