# MASTER CAMPUS — TERZO BLOCCO WAREHOUSE 5.0

**Ramo**: `feature/warehouse-5-block3-safety-epal`

Discende da `feature/warehouse-5-january-v2-operational` e include tutti i file dei blocchi 1 e 2. Non fare merge su main né distribuire su Railway senza completare l'integrazione.

## Componenti effettivamente scritti

### A. Sicurezza operativa e passaggio consegne

- Motore `app/blueprints/erp_magazzino/static/w5-safety-logica.js`.
- Registri salvati nella stessa azienda didattica: `S.wm.sicurezza.checklist` e `S.wm.sicurezza.handover`.
- Check DPI, carrello, portata scaffale, separazione pedoni/carrelli.
- Non è possibile registrare "idoneo" per una scaffalatura con portata insufficiente, né ignorare anomalie conosciute.
- Doppia registrazione dello stesso controllo/turno/oggetto bloccata. Correzioni richiedono un flusso di nuova verifica da sviluppare; non eliminare lo storico.
- Passaggio consegne registra autore, ricevente distinto, data, turno e anomalie.
- Non abilita realmente alla guida dei carrelli né sostituisce valutazione rischi, D.Lgs. 81/08 o formazione obbligatoria.

### B. Interscambio pallet EPAL

- Motore scritto nel blocco 2: `app/blueprints/erp_spedizione/static/epal-logica.js`.
- In questo blocco sono state aggiunte schermate operative per uscita, rientro, saldo e contestazione.
- Gli EPAL sono tracciati in `S.sped.scambioPallet`, `saldoPallet` e `contestazioniPallet`; non alterano `S.giacenze` dei materiali.
- Uscite vincolate a vettore, trasporto e DDT esistenti. Duplicazioni impedite.

### C. CMR e verifica ADR

- Motore `app/blueprints/erp_spedizione/static/w5-international-logica.js`.
- Salva bozze CMR con riferimento a trasporto, DDT, vettore, origine/destinazione, colli e massa.
- Salva controlli ADR preliminari: non applicabile / da valutare / richiede specialista, sempre senza concedere autorizzazioni.
- Non produce documenti firmati né sostituisce classificazione e abilitazioni richieste dalla normativa.

### D. Schermate collegate all'ERP (opt-in)

- `app/blueprints/erp_magazzino/static/w5-operations-ui.js` è il generatore dei formulari.
- `/vuoto/s4/magazzino/monitor?w5_lab=safety`
- `/vuoto/s4/spedizione/imballi?w5_lab=epal`
- `/vuoto/s4/spedizione/ddt?w5_lab=international`
- Il pannello è disponibile soltanto aprendo queste pagine con parametro `w5_lab`; il normale uso delle pagine originali rimane visivamente invariato.
- Tre accessi distinti sono riportati nella pagina `/<versione>/magazzino-5-0`.

### E. Test

- `tests/warehouse5-safety.test.js`
- `tests/warehouse5-epal.test.js`
- `tests/warehouse5-international.test.js`
- `tests/test_warehouse5_block3_screens.py`
- `tests/warehouse5-january-v2.test.js` e test dei blocchi precedenti.
- Pipeline dedicata: `.github/workflows/warehouse5-block3.yml`.

## Ancora da fare prima di attivare Gennaio V2

1. **Confermare le strutture dati e rafforzare i validatori** delle 44 nuove attività con riferimenti a date, documenti, partite e operazioni specifiche; una vecchia movimentazione non deve mai completare un nuovo passo.
2. **Collegare la nuova guida al pannello Virgilio** con progressi e attestazioni server-side. Il file `magazziniere-5-v2-operazioni.js` NON è ancora un esercizio attivabile.
3. **Mantenere attivo il blocco all'accesso**: `january_v2_activation.py` non deve permettere migrazioni prima del collaudo.
4. **Completare inventari ciclici**, regole di autorizzazione, check di scadenza per ogni turno e possibilità di seconda ispezione senza perdere la prima.
5. **Verificare sicurezza e autenticità** dei record: i moduli JS possono guidare il lavoro, ma le prove ufficiali del docente richiedono validazione server sullo stato salvato.
6. **Testare PostgreSQL**, backup e rollback con più allieve, l'interfaccia mobile e i collegamenti di navigation.
7. **Verificare il ponte Dicembre → Gennaio**: l'ERP finale di dicembre non deve essere reinizializzato.

## Istruzioni operative per Claude

Integrare i tre blocchi **solo a partire dal ramo più recente** `feature/warehouse-5-block3-safety-epal`, che contiene già i due precedenti. Non assemblare gli ZIP sovrapponendo file senza controllare i commit. Eseguire i test di regressione, completare i punti mancanti, poi aprire una PR esplicita con elenco delle migrazioni e screenshot dei test. Non attivare direttamente Gennaio V2 né modificare i progressi delle allieve esistenti.

**Nota importante**: i form in questo ramo costituiscono un prototipo didattico da collaudare in un ambiente separato. Non dichiarare che tutte le 44 operazioni sono già integrate o che il corso avanzato è finito.
