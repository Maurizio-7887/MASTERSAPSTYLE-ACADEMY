# MASTER CAMPUS — CONSEGNA A CLAUDE, BLOCCO 4

**Repository:** `Maurizio-7887/MASTERSAPSTYLE-ACADEMY`  
**Ramo:** `feature/warehouse-5-block4-cycle-counts`

Questo ramo discende dal blocco 3 e contiene dunque **tutti i blocchi 1, 2, 3 e 4**. Non sovrapporre manualmente ZIP. Non creare merge in `main` né deploy Railway prima dei collaudi e dell'assegnazione protetta del nuovo Gennaio.

## Realizzato

1. **Governance dei conteggi ciclici**, `app/blueprints/erp_inventario/static/w5-cycle-governance.js`: usa il vero motore IV4 (LI01N, attivazione, LI11N/LI14, LI20 e LI21) anziché replicarne la logica. Pianifica A 12/anno, B 4/anno, C 1/anno (valori didattici del motore esistente); crea documento rotazione, blocca ubicazioni con IV4, registra conte cieche, impone che un eventuale ricontatore sia diverso dal primo, richiede approvatore indipendente dal pianificatore e dai contatori; registra eventi e documenti dell'operazione.
2. **Blocco LI21 di terzi**: rifiuta la registrazione quando la zona differenze 999 contiene movimenti non appartenenti al documento autorizzato; evita rettifiche appartenenti ad altre conte e doppi LI21.
3. **Maschera guidata** `app/blueprints/erp_inventario/static/w5-cycle-ui.js` integrata solo su richiesta con parametro `w5_lab=cycle` nella pagina esistente `erp_inventario/documenti.html`.
4. **Tile di accesso** nella pagina Warehouse 5.0, con modulo sperimentale separato.
5. **Tre verifiche di gennaio V2 sbloccate** nel file `magazziniere-5-v2-operazioni.js`: creazione rotazione vera, conta cieca + riconta di secondo operatore, approvazione + contabilizzazione LI21 (711/712).
6. **Test** `tests/warehouse5-cycle.test.js`, aggiornamenti a `tests/warehouse5-january-v2.test.js`, pipeline GitHub `.github/workflows/warehouse5-block4.yml`.

## Ciclo atteso dall'allieva

1. Seleziona classe ABC e pianificatore.
2. Attiva documento: inventario iniziale fotografato e ubicazioni congelate.
3. Conta cieca indicando UdC e quantità, senza che le venga mostrata la quantità contabile.
4. Se la differenza supera la tolleranza, una persona diversa esegue LI14.
5. Approvatore distinto verifica gli scostamenti e documenta il motivo.
6. Solo dopo l'approvazione il responsabile chiude LI20.
7. Se la zona 999 contiene soltanto differenze del documento autorizzato, contabilizza LI21 e verifica 711/712.
8. Il docente può consultare eventi, persone e riferimenti.

## Da perfezionare nell'assemblaggio

- Il motore IV4 già esistente può ancora essere aperto direttamente nelle schermate standard. Prima di considerare obbligatoria la catena di approvazione, Claude deve imporla anche nel **percorso server-side V2**, senza influire sui vecchi esercizi.
- I registri in `S.wm` sono veri salvataggi nel gestionale didattico, ma i comandi partono dal client: **non sono ancora prova antifrode certificata sul server**. Serve il blocco 6, con validazione del salvataggio PostgreSQL e audit autorizzativo.
- Integrare le tre verifiche nel nuovo percorso completo `magazziniere-5-v2` dopo il versionamento e il ponte Dicembre → Gennaio (blocco 5).
- Verificare che schede GUI, conte parziali e conte di ubicazioni vuote corrispondano alle schermate standard IV4. Aggiungere gestione errori UI, modalità stampa e data coerente con lo scenario personale.
- Il conteggio ciclico **esisteva già in IV4**. Qui è stato aggiunto ciò che mancava: controllo di governance e percorso didattico verificato; non presentare come una nuova implementazione da zero del motore inventariale.
- Il valore di frequenza A/B/C è didattico, non una scadenza normativa.
- La rettifica automatica non deve mai essere un permesso generale: l'approvazione della conta va collegata al ruolo e alla persona nel sistema.

## Criteri di accettazione prima del merge

- Gli esercizi storici sono immutati; il nuovo percorso continua a essere disabilitato.
- Test di sicurezza contro approvazione da chi ha contato o pianificato.
- Test doppio LI21, DIFF appartenente a documento differente, riconta con stesso contatore.
- Verifica reale su dataset WMS e PostgreSQL con più allieve, senza duplicazione delle scorte.
- Test della continuità saldi e progressi Dicembre → Gennaio.
- Conferma dei percorsi di navigazione e del tutor Virgilio, senza loop.

**Prossimi blocchi:** 5 — Gennaio V2 completo e ponte Dicembre/Gennaio; 6 — tutor e verifiche server; 7 — esame pratico e collaudo generale. 
