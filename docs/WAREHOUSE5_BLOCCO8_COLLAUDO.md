# WAREHOUSE 5.0 — COLLAUDO BLOCCO 8

## Lavoro consegnato, esclusivamente nel ramo
`feature/warehouse-5-block8-chatgpt` derivato da `feature/warehouse-5-block6-7-claude` al commit `55835d6`.

Il nuovo codice comprende:
- Fotografia ERP di Gennaio V2 in `W5GennaioBase`, immutabile dopo il primo inserimento.
- API `POST /api/warehouse5/january-v2/verifica`, CSRF obbligatorio, registro `W5GennaioTentativo`, confronto con dati realmente salvati.
- API `GET .../stato`: 44 passi e prova di continuità, consultabile solo dall'allieva assegnata.
- Guida con tre blocchi operativi, prova del server, spiegazione dell'errore e differenze delle giacenze e dei movimenti, recuperabili dopo riavvio.
- Virgilio all'inizio delle undici fasi con pulsante 🧭 e testo originale `FASI_VIRGILIO`.
- Report docente con 44 risultati per allieva, tentativi e aiuti, tempo complessivo di accesso; collegamenti a piano di continuità ed esame.
- Riapertura docente di un singolo passo `W5GennaioRiapertura`, con fotografia dell'ERP alla riapertura, senza cancellare movimenti o esiti precedenti.
- Attivazione V2 con `MASTER_WAREHOUSE_JAN_V2_ENABLE=1`, solo dopo Dicembre completato, assenza di guida V1 e `piano_continuita.fattibile=True`, con transazione unica per assegnazione e fotografia.
- Nessun merge, nessun deployment Railway, nessun intervento sulle tabelle di lavoro storiche.

## Limiti e rischi rimasti

La fattibilità del piano di Gennaio è una verifica *quantitativa* sulle scorte e i fabbisogni; i primi due passi di raccordo hanno prova server, ma le attività storiche del Gennaio V1 contengono ancora riferimenti narrativi e numerici allo scenario preimpostato. Prima di assegnare davvero nuovi allievi V2 occorrono un collaudo operativo completo sulla fixture di Dicembre e l'analisi dei dati richiesti per ciascuna azione dei 82 passi storici; non basta che i test Python siano verdi.

Il flag di attivazione rimane configurato esternamente: **non abilitarlo su Railway finché questi controlli non sono conclusi**.

Le approvazioni in checklist didattiche conservano dati dell'azienda; le autorizzazioni non equivalgono a verifiche di competenza professionale o abilitazioni di sicurezza.

## Regressioni automatiche

Il workflow `.github/workflows/warehouse5-block8-full.yml` esegue tutte le suite richieste, non solo i test nuovi. La fixture di Dicembre viene ripristinata dopo i test, anche in caso di fallimento.

Il file `docs/WAREHOUSE5_STATO_BLOCCO8.md` indica tappa, commit, test e eventuali guasti.
