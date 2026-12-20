# Amministrazione 5.0 — nuovo ingresso per Firenze

Base remota esatta: `main` a `6fdd1b07b469c05882a5a41464a09b0ccc92568e` (include le dieci nuove operazioni 2027 e l'ultima verifica Claude). Ramo `feature/amministrazione-5-navigazione-chatgpt`. Nessun merge, PR o pubblicazione.

## Navigazione e grafica

- Un solo accesso Amministrazione 5.0 da home e Launchpad. Rimosse soltanto le tre mattonelle duplicate del corso. Identificativo storico `firenze-amministrazione`, abilitazione `ragioneria` e URL dei moduli conservati.
- `/vuoto/amministrazione-5-0` (anche versione `completo`): titolo, spiegazione dell'ordine raccomandato e quattro portali, ognuno con fotografia generata per questa grafica, colori distinguibili e focus da tastiera. Nessuna modifica allo stato o selezione della guida aprendo la pagina.
- 01 Ragioneria (manuale, 20 unità, prima nota, quiz), 02 ERP industriale (guida `dicembre-wms`, comprese le attività 2027 già in main), 03 quattro casi Studio Delta (stesso slot `lab-srv`, 28 operazioni/33 passi), 04 ragioneria internazionale (12 moduli, OIC/IFRS). Accessi diretti alle quattro funzionalità esistenti, nessun vincolo nuovo di completamento. Le pagine dei moduli consentono il ritorno esplicito ad Amministrazione 5.0. Il testo IFRS ora indica la quarta tappa invece della terza.
- Nei soli contesti `dicembre-wms`, `servizi-amministrazione` e ingresso Amministrazione adattate etichetta e collegamento della shell; in ERP restano i moduli operativi. Nessuna funzione di magazzino modificata. **Claude:** conciliare le piccole modifiche comuni a `portale/__init__.py` e `_shell.html` con l'altro ramo `feature/warehouse-5-ingresso-futuro-chatgpt`; preservare entrambe le condizioni di occultamento del menu sulle rispettive pagine e il ritorno «Tutti i corsi».
- I vecchi nomi Firenze nelle guide/esercizi, le classi e i permessi non sono stati rinominati. Gli allievi già iscritti ritrovano gli stessi archivi, non occorre una nuova assegnazione. Nessuna scrittura o migrazione di tabelle/stati, nessun cambiamento ai motori, nessun cambio al flag Gennaio V2. Modifica grafica e navigazionale, non nuovi esercizi.

## Collaudi

- Nuovo `tests/test_amministrazione5_ingresso.py`: rosso prima, 2 failed (vecchia destinazione e 404); verde dopo, 2 passed. Verifica quattro URL/ritorni, assenza doppioni, restrizioni per allievi di altri corsi, sessione e due archivi/checkpoint invariati usando database temporaneo.
- 37 passed nella suite con ingresso, servizi, monitoraggio, teoria, internazionali. Aggiornate solo le aspettative degli accessi dei test preesistenti (compreso il passaggio IFRS da terzo a quarto); i test del lavoro didattico restano invariati.
- `test_tre_accessi_corsi.py`: OK: three separate course tiles with correct guided access on Home and Launchpad.
- `test_launchpad_wms.py`: OK: 204 controlli WMS/launchpad sulle due versioni.
- `test_rotte.py`: 429 rotte verificate.
- `node tests/servizi.js`: 4 casi superati seguendo la guida (33 passi), correzione formativa e cronologia.
- `node tests/servizi-caso4-compat.js`: stato precedente riaperto senza perdite, caso 4 completabile, passi 1–3 invariati.
- `node tests/percorso.js`: 43 controlli.
- Test browser `tests/browser_amministrazione5.py` e workflow dedicato: login allievo temporaneo, PC e telefono, quattro immagini, click e ritorni, layout della sola pagina nuova, assenza errori console; screenshot come artifact. Chromium locale non eseguibile: `/usr/lib/chromium/chromium` mancante, collaudo remoto terminato con successo (vedi sotto). Il collaudo non ricertifica tutti i moduli in tutte le risoluzioni.
- Anteprima HTML autonoma consegnata al docente (grafica resa dal template Flask, immagini inline, pannelli dimostrativi; nessun dato, nessuna richiesta server). Non è un sito pubblicato né un esercizio operativo.

## Verifica remota conclusa

- `node tests/guida-completa.js`: 3.374 controlli su 412 passi; poi `PYTHONPATH=. python3 tests/test_guida_completa.py`: 239 controlli superati (i file generati mancanti sono stati prodotti dal collaudo, non modificando fixture).
- GitHub Actions [run 50692455754](https://github.com/Maurizio-7887/MASTERSAPSTYLE-ACADEMY/actions/runs/50692455754), commit `40fd7f9df0287487e6e08a7ed99458f4c0d2d49b`: **success**. Chromium headless, PC 1366×768 e telefono 390×844, quattro immagini caricate, otto accessi e otto ritorni, assenza di errori JS in console e overflow orizzontale nella pagina nuova.
- [Artifact delle dieci schermate](https://github.com/Maurizio-7887/MASTERSAPSTYLE-ACADEMY/actions/runs/50692455754/artifacts/17392987494). Controllo visivo: sul PC griglia 2×2, sul telefono colonna singola, testo leggibile e pulsanti visibili; quattro colori e immagini originali. Le schermate dei moduli documentano il raggiungimento degli accessi, non un nuovo collaudo integrale delle operazioni.
- Resta la revisione di Claude prima di un eventuale rilascio. Nessun aggiornamento del sito di produzione.
