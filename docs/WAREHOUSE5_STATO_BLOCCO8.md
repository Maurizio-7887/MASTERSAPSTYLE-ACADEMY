# WAREHOUSE 5.0 — STATO BLOCCO 8

- Ramo: `feature/warehouse-5-block8-chatgpt`; commit base Claude `55835d6`.
- **Tappa in corso:** 2, correzione test dopo esecuzione CI.
- **Completate:** tappa 1 — snapshot immutabile PostgreSQL/SQLAlchemy: CI verde (`4cda8d1`).
- **File modificati:** `tests/test_warehouse5_block8_verifica.py`, questo stato. Tappa 2 prima sviluppata in `b3c7f86` con `january_v2_step_routes.py`, import blueprint, test e CI.
- **Test:** `b3c7f86` falliva perché il test cercava un campo hidden CSRF, ma il template dell'esame contiene `var csrf="..."`. Il test è corretto per la vera UI; nuova CI in corso.
- **Problemi aperti:** tappa 2 deve diventare verde; la UI non usa ancora il server; le allieve V2 non vengono ancora abilitate.
- **Prossima azione:** verificare la CI tappa 2, poi implementare il pannello a tre parti e correzione server-side (tappa 3). Conservare la guida storica e non toccare Railway/main.
