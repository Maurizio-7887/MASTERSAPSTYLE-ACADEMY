# MASTER CAMPUS — BLOCCO 5 · GENNAIO V2 E CONTINUITÀ DICEMBRE

## Base di assemblaggio Claude

**Repository:** `Maurizio-7887/MASTERSAPSTYLE-ACADEMY`  
**Ramo attuale:** `feature/warehouse-5-block5-january-v2-integration`  
**Derivazione:** blocco 4 → blocco 3 → blocco 2 → blocco 1; quindi il ramo 5 **include i quattro precedenti**. Non sovrapporre manualmente ZIP.

Questo blocco non altera `main`, non pubblica su Railway e non modifica il Gennaio originale delle allieve.

## Correzione fondamentale: 82, non 83

La guida originale `app/blueprints/guida/static/esercizi/magazziniere-5.js` risulta contenere **82 passi EFFETTIVAMENTE ISTANZIATI** quando eseguita sotto Node. La precedente stima di 83 era errata. **82 + 44 = 126 passi.** I documenti dei blocchi precedenti che parlano di 127 sono superati da questa verifica automatica.

## Codice aggiunto

1. **`app/blueprints/guida/static/esercizi/magazziniere-5-v2.js`**: compone un percorso di **126 passi**, mantenendo l’ordine relativo dei 82 storici e inserendo i 44 del blocco 2 nelle fasi corrette (sicurezza, acquisti e qualità, produzione, movimenti, spedizioni, resi, inventario, estero). Il compositore fallisce esplicitamente se il numero non coincide.
2. **Ponte iniziale non distruttivo**: sostituisce le prime due indicazioni di Gennaio ("Avvia il percorso logistico" e "Attiva il WMS W100") con attività di controllo della continuità. Le prime due attività non possono essere autocompletate dal browser. **Non produce mai un reset, un nuovo preset o una seconda attivazione del WMS.**
3. **`app/blueprints/guida/__init__.py`** e **`app/blueprints/guida/templates/guida/_pannello.html`**: renderizzano i 126 passi attraverso l’attuale tutor, ma soltanto in **anteprima docente**. Le allieve continuano a usare `magazziniere-5` o Dicembre senza cambi di corso.
4. **`app/laboratori.py`**: anteprima docente su slot privato `erp-ft-doc-w5v2`. Non utilizza lo slot dell’allieva `erp-ft` né gli altri slot di prova del docente.
5. **Pagina Warehouse 5.0**: tile **visibile solo al docente** per aprire il nuovo percorso in uno spazio di prova; nessun pulsante di migrazione per l'allieva.
6. **`app/blueprints/warehouse5/continuity_audit.py`**: diagnostica **in sola lettura** su giacenze, WMS attivo, UdC, movimenti, compiti aperti, inventari incompleti e differenze rispetto allo storico preset logistico.
7. **`GET /api/warehouse5/january-v2/continuity-review`**: rapporto personale su un’eventuale differenza Dicembre→Gennaio; non aggiorna o trasferisce scorte.
8. **Test**: `tests/warehouse5-january-v2-composition.test.js`, `tests/test_warehouse5_block5_preview.py`, `tests/test_warehouse5_block5_continuity.py` e workflow `.github/workflows/warehouse5-block5.yml`.

## Significato dei dati — NON equivocare

Il Gennaio originale iniziava con un **preset rigido**: 200 TR-STD, 200 TR-ALTA, 300 TR-PED, e una procedura che creava WMS e pallet da zero. Dicembre, invece, mantiene le scorte reali dei movimenti svolti dall’allieva. Confrontare soltanto la presenza di `S.giacenze` e `S.wm` non garantisce che l’intera serie di ordini, produzione, lotti e resi di Gennaio sia eseguibile.

Per questo il **V2 NON È ATTIVATO**, neppure quando i 126 passi sono montati sul pannello. La prima transizione NON si autocompleta: Claude deve ancora verificare **sul server** il completamento di Dicembre e la quadratura dei dati, riscrivere gli esempi a quantità fisse in base alle scorte realmente presenti o predisporre attività transazionali integrative, testare poi la migrazione persistente.

La diagnosi di continuità restituisce `safe_to_switch: false` finché non è stata implementata una riconciliazione verificata di ordini, lotti, date e progressivi. **Non cambiare questo valore per sbloccare gli allievi**.

## Cosa deve fare Claude nel blocco 6

1. Produrre prova server-side dell’ultimo stato di Dicembre e dello `StatoLavoro` abbinato, evitando un secondo preset.
2. Rendere l'assegnazione della versione immutabile e transazionale per i nuovi allievi idonei, senza modificare gli 82 passi e il cursore delle allieve già in corso.
3. Adattare le attività del Gennaio originale (ordini, acquisti, missioni RF, spedizioni e inventario) agli effettivi saldi Dicembre, oppure progettare una continuità documentata e validata con ordini di raccordo NON fittizi.
4. Validare su PostgreSQL il movimento concreto: non fidarsi della sola spunta client `auto`, `mano` o di nomi/ruoli inseriti in campi liberi. Per ruoli e approvazioni usare l’identità autenticata.
5. Verificare che ogni istruzione di Virgilio indichi schermata, campo, comando, quantità realmente applicabile, riscontro di salvataggio, eventuale correzione senza duplicazione.
6. Rendere navigazione e ritorno al passo corrente coerenti con il nuovo codice `magazziniere-5-v2`; prevenire link che riportano al primo preset.
7. Gli 11 adattatori ancora segnalati come incompleti nei 44 passi devono essere collaudati/aggiornati prima di dichiarare la guida interamente eseguibile.
8. Ultimo blocco: esame su 100 punti con validazioni transazionali, test accessi, rollback, volumi, mobile e deploy controllato.

## Collaudi da fare prima di una PR

- Testare scenari con stock Dicembre differenti dal preset Gennaio (TR-STD 182, TR-ALTA 200, TR-PED 289) e con compiti aperti.
- Verificare che l'audit non modifichi neppure una registrazione.
- Due allieve con progressi differenti; una ha già avviato Gennaio storico e **non cambia guida**.
- Docente che apre l'anteprima non tocca `erp-ft` delle allieve o la sua prova Pistoia.
- Non vi siano scorciatoie di "spunta manuale" nei primi due passi di raccordo.
- Gli 82 passi storici vengano conservati nello stesso ordine e i 44 nuovi nelle aree didattiche coerenti.
- Il passaggio che crea ordini Gennaio non deve duplicare una pratica Dicembre.

**Stato:** blocco 5 consegnato come **anteprima tecnica sicura**, NON come rilascio del nuovo Gennaio agli allievi. Per il rilascio servono ancora il blocco 6 (convalida server + tutor) e il blocco 7 (esame + collaudo), nonché l'adattamento delle quantità dei passi storici.
