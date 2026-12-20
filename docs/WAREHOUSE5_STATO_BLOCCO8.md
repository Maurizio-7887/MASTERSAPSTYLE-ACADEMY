# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`.
- **Tappa in corso**: 6 — attivazione controllata soltanto per nuove allieve, collaudo CI.
- **Tappe completate**: 1 baseline `4cda8d1`; 2 POST verifica `8bb5552`; 3 guida server `582152a`; 4 Virgilio fasi `98e3edc`; 5 report e riaperture `d6e201c`, tutti con CI verde.
- **File di questa tappa**: `app/blueprints/warehouse5/january_v2_activation.py`, `app/accesso.py`, `app/blueprints/guida/__init__.py`, `app/blueprints/guida/static/pannello.js`, `app/blueprints/guida/static/esercizi/magazziniere-5-v2.js`, `app/blueprints/guida/static/warehouse5-v2-server.js`, `app/blueprints/warehouse5/january_v2_step_routes.py`, test e workflow.
- **Realizzato**: flag obbligatoria, consenso solo nuove allieve con Dicembre concluso, nessun progresso V1 iniziato, `piano_continuita.fattibile` con spiegazione ordini scoperti, blocco transazionale per utente, assegnazione stabile e fotografia nello stesso commit, zero reset ERP. La guida si sblocca dall'assegnazione persistente; i primi due passaggi di raccordo hanno prova server.
- **Test**: stage 5 CI verde; stage 6 in verifica.
- **Problemi aperti**: le 82 operazioni storiche hanno vincoli di scenario e quantità da verificare end-to-end con l'azienda di Dicembre; tappa 7 deve eseguire regressioni generali, full suite e campioni PostgreSQL.
- **Prossima azione**: verificare CI tappa 6, poi tappa 7: batterie di test richieste, sistemare anomalie e documentare eventuali blocchi prima di merge.
- **Sicurezza**: nessun merge, nessun deploy, nessun accesso a dati reali.
