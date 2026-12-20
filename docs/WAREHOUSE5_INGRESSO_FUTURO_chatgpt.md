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
  nessun overflow e nessun errore JS. Collaudo remoto superato.

## Verifica remota
- GitHub Actions: [run 50675527920](https://github.com/Maurizio-7887/MASTERSAPSTYLE-ACADEMY/actions/runs/50675527920), conclusione **success**, commit `a8e0074a8642f05079fc604f8f64a1e091bd6c36`.
- Chromium reale: PC 1366×768 e mobile 390×844, navigazione e immagini verificate. Artifact con sei screenshot: `magazzino-4-tappe-pc.png`, `magazzino-4-tappe-mobile.png`, `magazzino-laboratori-pc.png`, `magazzino-laboratori-mobile.png`, `magazzino-avanzato-pc.png`, `magazzino-avanzato-mobile.png`.
- Anteprima HTML autonoma fornita a Maurizio, solo dimostrativa della grafica, senza accesso ai dati o esecuzione dei gestionali. Non sostituisce il sito.
- Claude deve verificare ed eventualmente integrare e pubblicare; nessun deploy eseguito da ChatGPT.
