# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`; da commit Claude `55835d6`.
- **Tappa in corso**: 7 — regressioni e allineamento degli ID delle prove sul server/browser.
- **Tappe completate**: 1–6, test incrementali verdi; tappa 7 in verifica.
- **File di questa correzione**: `app/blueprints/guida/static/warehouse5-v2-server.js`, questo stato.
- **Correzione**: il browser deve associare la prova server `p.id` (es. `w5v2-safe01`) alla scheda originale, non `p.id_manifest` (`w5-safe-01`). Se lo sbagliasse, dopo il refresh tutte le 44 spunte apparirebbero mancanti pur avendo dati ERP.
- **Test pregressi**: i test Warehouse Python e JavaScript, 429 rotte e le lezioni Dicembre/Magazzino passati in `50597982589`. Pipeline completa rossa per il generatore storico `tests/s4.js`, che impedisce i file ERP richiesti da `test_accessi.py`.
- **Problemi aperti**: collaudo UI end-to-end delle 44 spunte e prova di responsabilità del difetto S4 sul commit iniziale Claude.
- **Prossima azione esatta**: CI corrente; aggiungere test browser sugli ID reali, raccogliere i risultati finali per Claude.
- **Nessun merge/deploy su main/Railway.**
