# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`; da commit Claude `55835d6`.
- **Tappa in corso**: 7 — test globali e generazione delle fixture storiche effettive.
- **Tappe completate**: 1–6, test incrementali verdi (`50597587906`).
- **File di questa correzione**: `.github/workflows/warehouse5-block8-full.yml`, questo stato.
- **Test eseguiti**: `50597587904` ha verificato **429 rotte OK**, poi lo script legacy accessi ha segnalato che il campione temporaneo non era corretto (mancavano 78 scritture, 15 numeri e anche `lab-hmlv-finale.json`). Questi file **devono essere prodotti dai test originali**: `npm run test:file-unico` e `npm run test:laboratori`.
- **Problemi aperti**: attendere la nuova CI che esegue npm, quindi i test script-style e i moduli Warehouse pytest; nessuna fixture viene caricata o modificata su produzione.
- **Prossima azione esatta**: verificare run completo; sistemare eventuali regressioni nel solo ramo; ripristinare fixture e registrare esito.
- **Nessun merge/deploy su main/Railway**.
