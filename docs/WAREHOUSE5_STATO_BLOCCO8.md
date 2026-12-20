# WAREHOUSE 5.0 — STATO BLOCCO 8

**Ramo:** `feature/warehouse-5-block8-chatgpt` da Claude `55835d6`. **Nessun merge/deploy su main/Railway.**

## Tappe

| Tappa | Stato | Risultato |
|---|---|---|
| 1 — Fotografia | Completata, test verdi | W5GennaioBase immutabile |
| 2 — Verifica passo | Completata, test verdi | POST verifica + log tentativi e aiuti |
| 3 — Guida server | Completata, test verdi | Tre blocchi e differenze scorte/movimenti |
| 4 — Virgilio | Completata, test verdi | 11 fasi + pulsante 🧭 |
| 5 — Docente | Completata, test verdi | 44 passi, tentativi, aiuti, riapertura |
| 6 — Attivazione | Completata nel codice, test verdi | Solo nuovi iscritti con flag, baseline e continuità |
| 7 — Regressioni | **Parzialmente superata: guasto S4 aperto** | Suite Warehouse e rotte verdi; legacy S4 e accessi ancora rossi |

## Test effettivamente eseguiti

- GitHub Actions incrementale `50598331257`: **verde**, include tutti i nuovi test Block 8, test browser delle spunte ID canonici, validatori Claude ed esame.
- GitHub Actions completo `50598331234`: **rosso**. Sono VERDI: `tests/test_warehouse5_*.py`, `tests/warehouse5-*.test.js`, `tests/test_rotte.py` (**429 rotte**), `tests/test_dicembre_magazzino.py`, `tests/test_magazzino_lezioni.py`. Sono ROSSI: generazione con `tests/s4.js` e `tests/test_accessi.py` per `lab-erp-finale.json` assente.
- Riscontro del problema `tests/s4.js:367`: `TypeError: Cannot read properties of undefined (reading 'da')` dopo errori nel carico RF, 7 colli, uscita e DDT.
- `tests/s4.js`, `wm-logica.js`, `sp-logica.js`, `sd-logica.js` non sono cambiati rispetto al commit Claude `55835d6` (SHA identici). Non è ancora dimostrato che il guasto sia preesistente senza eseguire il test anche sul vecchio commit.
- I generatori file-unico (48 passi), laboratori HMLV/REM, Riconciliazione, Servizi e Magazzino funzionano.
- Il workflow elimina i temporanei e ripristina `tests/fixtures/dicembre-magazzino-finale.json` dopo l'esecuzione.

## File principali realizzati

`app/db.py`, `app/blueprints/warehouse5/january_v2_base.py`,
`app/blueprints/warehouse5/january_v2_step_routes.py`,
`app/blueprints/warehouse5/january_v2_teacher.py`,
`app/blueprints/warehouse5/january_v2_activation.py`,
`app/accesso.py`, `app/blueprints/guida/__init__.py`,
`app/blueprints/guida/static/warehouse5-v2-server.js`,
`app/blueprints/guida/static/warehouse5-v2-phases.js`,
`app/blueprints/guida/static/pannello.js`,
`app/blueprints/guida/templates/guida/_pannello.html`,
`app/report.py`, `app/blueprints/warehouse5/templates/warehouse5/gennaio_docente.html`,
`tests/test_warehouse5_block8_*.py`,
`tests/warehouse5-block8-browser.test.js`,
`.github/workflows/warehouse5-block8.yml`,
`.github/workflows/warehouse5-block8-full.yml`.

## Problemi aperti

1. Riprodurre e correggere senza espedienti il guasto SSCC/RF nello scenario storico S4 e poi rifare `test_accessi.py`.
2. Validare il passaggio operativo delle 82 fasi storiche Gennaio partendo dai saldi veri di Dicembre; non basta il piano quantitativo.
3. Collaudi manuali PC/cellulare su tutor, correttezza UI e scenari.
4. Test di deployment delle tabelle nuove su PostgreSQL di staging.

## Prossimo passo esatto

Claude deve eseguire `node tests/s4.js` sul commit `55835d6` per attribuire il guasto, aprire il ramo Block8 e risolverlo, rieseguire la full suite e l'esercizio Gennaio end-to-end. Nessuna attivazione del flag Railway fino a test e autorizzazione.

**Non cancellare `StatoLavoro`, i progressi V1 o le fixture del corso.**
