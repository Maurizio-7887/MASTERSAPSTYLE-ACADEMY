# Magazzino 5.0 — nuovo ingresso futuristico
Richiesta di Maurizio successiva alla navigazione: niente doppioni, niente
"Torna al Launchpad", conservare il testo fornito, quattro pulsanti di forte
impatto visivo.

- Base remota: `feature/warehouse-5-navigazione-chatgpt` commit
  `ffda3e4cafd9dc4a3d6ec097696f94c20ac0c406`. Ramo successivo:
  `feature/warehouse-5-ingresso-futuro-chatgpt`.
- Home `/vuoto/magazziniere`: titolo e testo di Maurizio, quattro soli accessi
  fotografici, numeri 01–04, sfondo blu notte, colore dedicato, focus da
  tastiera, layout responsive, immagini reali/illustrate già nel repository
  (Virgilio, RFID, REGEX, Control Tower).
- Tappe 3 e 4 in pagine effettivamente distinte (`?tappa=3`, `?tappa=4`),
  ciascuna con ritorno alle quattro tappe. Nessun catalogo né anteprima
  avanzata in home. Conservato l'esame nella quarta tappa. Vecchi frammenti
  #mappa e #magazzino-avanzato reindirizzati. La spiegazione WIP e dell'intero
  flusso di Dicembre è conservata nella prima lezione.
- Nel solo contesto della pagina del corso la barra comune
  `app/templates/simulatore/_shell.html` dice "Tutti i corsi" e non mostra
  il menu tecnico dei moduli. Altrove resta invariata.
- Identificativi, motori, guide, permessi, attivazione, flag e dati allievi
  invariati. Nessun deployment o merge. Il percorso consigliato non
  inventa nuovi requisiti per bloccare il catalogo.

## Prove
- Rosso nuovo test `tests/test_magazzino_ingresso_futuro.py`: 2 fallimenti
  (Launchpad e duplicazione di catalogo/avanzato).
- Verde: 2 passati. Suite mirata con navigazione, attivazione e vecchio
  esame: 34 passati. Test autonomi `test_magazzino_lezioni.py`,
  `test_warehouse5.py`, `test_tre_accessi_corsi.py`,
  `test_chiudi_firenze.py`, `test_magazziniere.py` verdi.
- Aspettative aggiornate per le nuove pagine (non rimossi i controlli):
  stesso contenuto e stessi accessi nei rispettivi URL, assenza dei
  duplicati nella home; il riepilogo WIP è verificato nella lezione.
- Aggiornato lo script Chromium: 6 screenshot a due dimensioni, controlli
  disponibilità delle immagini, navigazione distinta, vecchi frammenti,
  nessun overflow e nessun errore JS. Esito da verificare su Actions.
