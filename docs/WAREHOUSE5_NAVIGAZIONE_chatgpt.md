# Magazzino 5.0 — navigazione in quattro tappe

Richiesta di Maurizio: 1) teoria, 2) primo simulatore, 3) tutti i laboratori
specialistici/digitali, incluso inventario, 4) secondo simulatore avanzato.
Esame pratico finale dopo la quarta tappa. Pagina: `/vuoto/magazziniere`.

## Modifiche
- Quattro accessi numerati nella pagina del corso, nell'ordine richiesto,
  con spiegazione nel Launchpad e nella mappa. Il primo simulatore rimane
  Dicembre, il secondo è Gennaio V2. Nessuna duplicazione dei movimenti.
- Tappa 3: inventario fisico e contabile UF9; sei simulatori (Smart Picking,
  Vision, Yard, AS/RS, drone, robot); RFID; REGEX/OCR/XML; Control Tower;
  S&OP; Decision Lab. Conservati anche i tre casi pratici come allenamento.
- Tappa 4: anteprima docente, ripresa V2 se assegnato, ripresa V1 se già
  aperto (anche a posizione zero), avviso se flag spento o prerequisiti
  mancanti. Se abilitato e idoneo, il pulsante usa la POST già esistente
  con CSRF e mostra il motivo del rifiuto. Non attiva nulla sulla GET.
- Aprire la teoria non sostituisce una guida di Gennaio già attiva.
- L'indice storico dei simulatori continua a esistere; aggiornati i
  riferimenti alla tappa 3/4 e il testo obsoleto sul salvataggio.
- Le indicazioni sui laboratori del punto 3 sono didattiche, non un nuovo
  blocco automatico: il sistema attuale non ha un'unica prova di fine
  catalogo. Non introduco un blocco basato su dati inventati.

## Test
- Rosso prima della modifica: `test_magazzino_navigazione.py`: 3 fallimenti
  (tappe mancanti, nessun accesso idoneo V2, nessuna ripresa V1).
- Verde dopo: 3 passati; insieme alle prove di attivazione, 9 passati.
- Suite mirata estesa (navigazione, attivazione, autorizzazioni ed esame
  storico): 32 passati. `test_magazzino_lezioni.py`,
  `test_warehouse5.py`, `test_integrativi_magazzino.py`,
  `test_corso_magazzino_sessione.py`: OK.
- Aggiornata un'aspettativa obsoleta di `test_magazzino_lezioni.py`: vietava
  qualsiasi link ERP dopo la mappa, mentre ora serve il link distinto
  a Gennaio. Resta il controllo del divieto di duplicare il pulsante
  Dicembre e viene aggiunta la verifica specifica di Gennaio.
- Playwright: script PC 1366×768/cellulare 390×844, dati temporanei,
  6 schermate. **Non eseguito con successo localmente**: /usr/bin/chromium
  non trova il binario; installazione Playwright non riesce a scaricare
  il browser. Workflow dedicato `warehouse5-navigazione.yml` usa Chromium
  e carica le schermate come artifact; verificare il risultato Actions.

## Limiti e consegna
Partenza remota: main 7fbceb1f4ec7666d56d173cf4abf2dd6d5149e12 (i file
modificati di navigazione coincidono con lo snapshot locale di main
82b9523). Ramo dedicato `feature/warehouse-5-navigazione-chatgpt`.
Nessun deploy, merge, PR, variazione flag, migrazione, modifica dati degli
allievi, modifica ai motori, ai 126 passi o al punteggio d'esame.
L'accesso web effettivo si vedrà dopo integrazione e pubblicazione di Claude.

## Verifica remota conclusa

**VERDE**: GitHub Actions run [50674095778](https://github.com/Maurizio-7887/MASTERSAPSTYLE-ACADEMY/actions/runs/50674095778), commit `106f5d997ecf4067139cdf4311a5b8acabdd42fc`. Tutti i passi del job, inclusi installazione Chromium, test browser PC/mobile e upload artifact, sono `success`. Artifact `anteprima-magazzino-PC-cellulare` id 17385585811 (1.846.484 byte). Nessun errore JavaScript o overflow secondo le asserzioni del test. Niente deploy.
