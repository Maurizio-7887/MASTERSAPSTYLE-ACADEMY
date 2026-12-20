# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`; da commit Claude `55835d6`.
- **Tappa in corso**: 7 — test completi; prima esecuzione corretta per i test script-style.
- **Tappe completate**: 1 baseline `4cda8d1`; 2 POST verifica `8bb5552`; 3 guida server `582152a`; 4 Virgilio fasi `98e3edc`; 5 report `d6e201c`; 6 attivazione `db8aac2`; i test incrementali di ciascuna tappa sono verdi.
- **File di questa correzione**: `.github/workflows/warehouse5-block8-full.yml`, questo stato.
- **Test eseguiti**: test incrementali verdi (`50597308543`). Regressione `50597308610` bloccata dal metodo di esecuzione di `tests/test_rotte.py`: lo script termina con `SystemExit(0)` durante la raccolta pytest. Non è un errore dell'applicazione. Ora gli script storici sono lanciati con `python tests/...` e soltanto i moduli Warehouse con pytest.
- **Problemi aperti**: attendere nuova CI, eventuali regressioni rimanenti e verifica della fixture.
- **Prossima azione esatta**: leggere le tracce del nuovo workflow; correggere eventuali test falliti, senza modificare la fixture o il vecchio Gennaio; ripetere CI.
- **Deploy**: nessun merge, nessuna modifica su Railway.
