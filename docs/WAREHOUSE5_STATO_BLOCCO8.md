# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`; da commit Claude `55835d6`.
- **Tappa in corso**: 7 — sicurezza del controllo server e regressioni.
- **Tappe completate**: 1–6, test incrementali verdi (`50597858102`).
- **File di questa correzione**: `app/blueprints/guida/__init__.py`, questo stato.
- **Correzione**: nel controllo di integrità dei 44 passi, usare `p.id` (es. `w5v2-safe01`) come restituito dalla guida, non `p.id_manifest` (`w5-safe-01`). Entrambi i formati sono riconosciuti da `passo()`, ma la guida invia il primo. Necessario affinché un'avanzamento genuino non venga rifiutato.
- **Test pregressi**: tutte le suite Warehouse Python e JavaScript, 429 rotte e le lezioni Dicembre/Magazzino sono passati nel run `50597982589`. La pipeline completa è rossa per il generatore storico `tests/s4.js` (errore RF) e quindi anche `test_accessi.py`, che dipende dai saldi generati da S4.
- **Problemi aperti**: confermare i test sulla nuova protezione anti-falsificazione e attribuire il difetto legacy S4 al commit precedente.
- **Prossima azione esatta**: verificare CI; aggiungere test con progressi autentici di tutti i 44 passi e prova di blocco bypass di ID.
- **Nessun merge/deploy su main/Railway.**
