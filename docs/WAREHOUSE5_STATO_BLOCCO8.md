# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`.
- **Tappa in corso**: 3 — interfaccia server e tutor; eseguire CI.
- **Tappe completate**: 1 — snapshot immutabile (`4cda8d1`, test verdi); 2 — POST verifica + tentativi/audit (`8bb5552`, test verdi).
- **File di questa tappa**: `app/blueprints/warehouse5/january_v2_step_routes.py` (GET stato), `app/blueprints/guida/static/warehouse5-v2-server.js`, `app/blueprints/guida/static/pannello.js`, `app/blueprints/guida/templates/guida/_pannello.html`, workflow e questo file.
- **Realizzato**: per i 44 passi il solo esito del server attribuisce spunta; 3 blocchi di istruzioni, correzione, livelli di aiuto e differenze delle giacenze; ripristino delle spunte salvate dopo refresh. La guida storica non cambia.
- **Test**: tappa 1 e 2 verdi; tappa 3 in controllo GitHub Actions (test JS syntax + Python).
- **Problemi aperti**: modulo V2 ancora chiuso alle allieve e anteprima docente senza assegnazione; UI ancora da collaudare su PC/cellulare, tempi e storico progressi.
- **Prossima azione**: verificare CI; aggiungere introduzioni alle 11 fasi e pulsante 🧭 (tappa 4).
- **Regola**: nessun merge, nessun deploy, nessun cambiamento a dati esistenti.
