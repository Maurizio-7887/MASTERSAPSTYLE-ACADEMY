# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`.
- **Tappa in corso**: 5 — report e riaperture docente, controlli CI.
- **Tappe completate**: 1 baseline `4cda8d1`; 2 verifica API `8bb5552`; 3 guida server `582152a`; 4 Virgilio tra le 11 fasi `98e3edc` (CI verde).
- **File nuovi/toccati**: `app/db.py` (W5GennaioRiapertura), `app/report.py` (report_w5_gennaio), `app/blueprints/warehouse5/january_v2_teacher.py`, `app/blueprints/warehouse5/january_v2_step_routes.py`, `app/blueprints/warehouse5/__init__.py`, `app/blueprints/warehouse5/templates/warehouse5/gennaio_docente.html`, `app/blueprints/docente/templates/docente/pannello.html`, `tests/test_warehouse5_block8_teacher.py`, workflow e stato.
- **Realizzato**: report V2 per ciascuna allieva, 44 stati, aiuti, tentativi e tempo di collegamento complessivo, link piano/esame; docente può riaprire un passo senza cancellare movimenti o esiti storici: il nuovo controllo richiede una prova successiva alla riapertura.
- **Test**: stage 4 CI verde; stage 5 in verifica.
- **Problemi aperti**: logica di assegnazione V2 ancora chiusa; report deve essere collaudato con più utenti su PostgreSQL; approvazioni e progressi non equivalgono a certificazione professionale.
- **Prossima azione**: verificare CI; poi tappa 6: attivare soltanto V2 nuovi iscritti con flag, piano fattibile e assegnazione atomica+foto iniziale immutabile.
- **Sicurezza**: nessun merge, nessun deploy, nessun dato esistente alterato.
