# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`; da commit Claude `55835d6`.
- **Tappa in corso**: 7 — test globali e fixture temporanea per lo script degli accessi.
- **Tappe completate**: 1–6, test incrementali verdi (`50597444681`), compresa l'attivazione V2 senza toccare il V1.
- **File di questa correzione**: `.github/workflows/warehouse5-block8-full.yml`, questo stato.
- **Test eseguiti**: regressione `50597444717`: **429 rotte verificate**, nessuna anomalia alle rotte. Lo script legacy `tests/test_accessi.py` non parte perché usa il file generato `tests/stato-finale.json`, non versionato. Questa versione del workflow lo costruisce in modo temporaneo usando la fixture didattica `tests/fixtures/dicembre-wms-legacy.json` e lo elimina sempre alla fine.
- **Problemi aperti**: le altre regressioni non sono state ancora eseguite perché il test accessi interrompeva il job; occorre rileggere il nuovo log e correggere veri errori, se presenti.
- **Prossima azione esatta**: verificare run completo; poi aggiornare i risultati e indicare a Claude i collaudi manuali delle 82 operazioni storiche di Gennaio.
- **Nessun merge/deploy su main/Railway**.
