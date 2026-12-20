# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`; deriva da Claude `55835d6`.
- **Tappa in corso**: 7 — test browser end-to-end delle spunte server e regressioni generali.
- **Tappe completate**: 1–6, test incrementali verdi; tappa 7 in verifica.
- **File di questa tappa**: `tests/warehouse5-block8-browser.test.js`, `.github/workflows/warehouse5-block8.yml`, questo stato.
- **Test implementato**: contratto browser GET stato → IDs canonici `w5v2-safe01`, 3 blocchi di istruzioni, POST verifica con CSRF e tentativi, aiuto e differenze `728 → 700`, non attribuisce una spunta senza prova.
- **Correzione precedente**: `warehouse5-v2-server.js` legge `p.id`, non `p.id_manifest`; `guida/__init__.py` impedisce ID omessi o falsificati e spunte non documentate.
- **Test pregressi**: tutte le suite Warehouse Python e JavaScript, 429 rotte e le lezioni Dicembre/Magazzino passati in `50597982589`. Pipeline completa rossa per il test legacy `tests/s4.js`, che impedisce la generazione di `lab-erp-finale.json` necessaria a `test_accessi.py`.
- **Problemi aperti**: verificare CI del browser e attribuire al ramo di partenza il difetto legacy S4; non rilasciare in produzione fino a test manuale dei 82 passi storici.
- **Prossima azione**: leggere CI, completare report di collaudo con esiti verificati, consegnare a Claude.
- **Nessun merge/deploy su main/Railway.**
