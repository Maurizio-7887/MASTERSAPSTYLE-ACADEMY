# Consegna a Claude – Amministrazione 5.0 Firenze (Ragioneria avanzata)

**21/12/2026 • checkpoint di sviluppo, non rilascio**
Repository Maurizio-7887/MASTERSAPSTYLE-ACADEMY. Base: main `88b01fdf5591d229d21182a7a39b822d2c3da6e4`. Ramo: `feature/amministrazione5-varianti-chatgpt`.
Nessun merge, PR, deploy, intervento Railway o accesso ai dati reali. Test locali con utenti, documenti e database fittizi.

## Implementazione

- Pacchetto 0, commit remoto `547225c` (tree identico al commit locale `0fbbfc3`): raccordo normativo centralizzato `app/static/js/erp/norme-fiscali.js`, funzione legata alla data, applicazione ai testi esplicativi della guida Dicembre e ai riferimenti del docente; scheda di raccordo nei moduli ERP. Non modificato il file originale dei passi di Dicembre, né controlli, importi, ordine, titoli o documenti salvati. Il raccordo puntuale nei testi statici dei moduli ERP, oltre alla scheda generale, rimane da rifinire; il testo fiscale 2027 richiede approvazione.
- Pacchetto 1, checkpoint remoto `1c48ead` (tree identico al commit locale `5b60531`): laboratorio autonomo 18 casi, 16 numeri obbligatori più amministratore e bollo a carico del professionista. Slot `lab-var`, 18 aperture indipendenti di 10.000 euro in banca/capitale, giornale e bilancio separati. Motore con validazione per campo, blocco fuori sequenza, duplicati e rollback locale, verifica dei saldi dei singoli casi. 76 passi di guida (comprensivi di introduzione), operazioni per caso, tre blocchi, correzione formativa e codice transazione. Ricevute e fatture sintetiche, non documenti da inviare.
- Accesso quinto nella pagina Amministrazione 5.0 (immagine esistente riutilizzata provvisoriamente); nuove route `/vuoto/varianti/` e `/vuoto/varianti/giornale`, solo per utenti autorizzati a ragioneria. Salvataggio standard del portale, nessun import/export; rifiuto operazioni offline lato client. Report docente e progressi collegati esclusivamente al nuovo slot: 36 risultati attesi (controllo e banca per ciascun caso).
- FIN: rivalsa opzionale separata dalla cassa; calcolo ritenuta sul compenso + rivalsa, cassa esclusa; nessuna ritenuta da versare a zero e nessuna descrizione F24 nel pagamento senza ritenuta. Logica precedente di parcella ordinaria preservata nelle regressioni.
- Stato dettagliato delle 41 casistiche in [VARIANTI_STATO.md](VARIANTI_STATO.md), fonti e ipotesi da validare in [VARIANTI_DA_APPROVARE.md](VARIANTI_DA_APPROVARE.md).

## Importi attesi dei 18 casi autonomi

Parametri dello scenario 2026 usati come ipotesi didattica 2027. Per i casi Enasarco il costo comprende la quota azienda e l'accantonamento FIRR (80); per l'occasionale oltre soglia la quota INPS azienda. Non sono certificazioni fiscali.

| Caso | Totale | IVA | Ritenuta | Altre trattenute | Netto | Costo azienda |
|---|---:|---:|---:|---:|---:|---:|
| 1 · Professionista ordinario con cassa professionale | 2537,60 | 457,60 | 400,00 | 0,00 | 2137,60 | 2080,00 |
| 2 · Professionista ordinario con cassa professionale | 2488,80 | 448,80 | 400,00 | 0,00 | 2088,80 | 2040,00 |
| 3 · Professionista ordinario con cassa professionale | 2562,00 | 462,00 | 400,00 | 0,00 | 2162,00 | 2100,00 |
| 4 · Professionista ordinario Gestione separata con rivalsa | 2537,60 | 457,60 | 416,00 | 0,00 | 2121,60 | 2080,00 |
| 5 · Professionista ordinario Gestione separata senza rivalsa | 2440,00 | 440,00 | 400,00 | 0,00 | 2040,00 | 2000,00 |
| 6 · Forfettario senza rivalsa | 2002,00 | 0,00 | 0,00 | 0,00 | 2002,00 | 2002,00 |
| 7 · Forfettario con rivalsa INPS | 2082,00 | 0,00 | 0,00 | 0,00 | 2082,00 | 2082,00 |
| 8 · Forfettario con cassa | 2082,00 | 0,00 | 0,00 | 0,00 | 2082,00 | 2082,00 |
| 9 · Lavoratore autonomo occasionale | 2000,00 | 0,00 | 400,00 | 0,00 | 1600,00 | 2000,00 |
| 10 · Lavoratore autonomo occasionale | 2000,00 | 0,00 | 400,00 | 168,60 | 1431,40 | 2337,20 |
| 11 · Agente ordinario | 2440,00 | 440,00 | 230,00 | 170,00 | 2040,00 | 2250,00 |
| 12 · Agente ordinario con collaboratori | 2440,00 | 440,00 | 92,00 | 170,00 | 2178,00 | 2250,00 |
| 13 · Agente forfettario | 2002,00 | 0,00 | 0,00 | 170,00 | 1832,00 | 2252,00 |
| 14 · Società di consulenza | 2440,00 | 440,00 | 0,00 | 0,00 | 2440,00 | 2000,00 |
| 15 · Professionista ordinario con cassa professionale | 2635,60 | 457,60 | 400,00 | 0,00 | 2235,60 | 2178,00 |
| 16 · Professionista ordinario con cassa professionale | 2918,24 | 526,24 | 460,00 | 0,00 | 2458,24 | 2392,00 |
| 17 · Amministratore assimilato | 2000,00 | 0,00 | 406,29 | 233,53 | 1360,18 | 2467,07 |
| 18 · Forfettario senza rivalsa | 2000,00 | 0,00 | 0,00 | 0,00 | 2000,00 | 2000,00 |

### Scritture attese (tutti gli importi in euro)

Ogni caso inizia con **10 Dare 10.000,00 / 30 Avere 10.000,00**. Seguono le scritture specifiche, senza righe a zero. D = Dare, A = Avere.

**Caso 1 – Avvocata Arno**

- 2027-01-15 · FB60 · documento passivo: 54 D 2080,00; 14 D 457,60; 20 A 2537,60.
- 2027-01-29 · F-53 · pagamento: 20 D 2537,60; 29.10 A 400,00; 10 A 2137,60.
- 2027-02-16 · FB50 · F24: 29.10 D 400,00; 10 A 400,00.

**Caso 2 – Consulente Olmo**

- 2027-01-15 · FB60 · documento passivo: 54 D 2040,00; 14 D 448,80; 20 A 2488,80.
- 2027-01-29 · F-53 · pagamento: 20 D 2488,80; 29.10 A 400,00; 10 A 2088,80.
- 2027-02-16 · FB50 · F24: 29.10 D 400,00; 10 A 400,00.

**Caso 3 – Professionista Cedro**

- 2027-01-15 · FB60 · documento passivo: 54 D 2100,00; 14 D 462,00; 20 A 2562,00.
- 2027-01-29 · F-53 · pagamento: 20 D 2562,00; 29.10 A 400,00; 10 A 2162,00.
- 2027-02-16 · FB50 · F24: 29.10 D 400,00; 10 A 400,00.

**Caso 4 – Grafico Iris**

- 2027-01-15 · FB60 · documento passivo: 54 D 2080,00; 14 D 457,60; 20 A 2537,60.
- 2027-01-29 · F-53 · pagamento: 20 D 2537,60; 29.10 A 416,00; 10 A 2121,60.
- 2027-02-16 · FB50 · F24: 29.10 D 416,00; 10 A 416,00.

**Caso 5 – Traduttrice Giglio**

- 2027-01-15 · FB60 · documento passivo: 54 D 2000,00; 14 D 440,00; 20 A 2440,00.
- 2027-01-29 · F-53 · pagamento: 20 D 2440,00; 29.10 A 400,00; 10 A 2040,00.
- 2027-02-16 · FB50 · F24: 29.10 D 400,00; 10 A 400,00.

**Caso 6 – Grafica Ginestra**

- 2027-01-15 · FB60 · documento passivo: 54 D 2000,00; 87 D 2,00; 20 A 2002,00.
- 2027-01-29 · F-53 · pagamento: 20 D 2002,00; 10 A 2002,00.

**Caso 7 – Consulente Viola**

- 2027-01-15 · FB60 · documento passivo: 54 D 2080,00; 87 D 2,00; 20 A 2082,00.
- 2027-01-29 · F-53 · pagamento: 20 D 2082,00; 10 A 2082,00.

**Caso 8 – Professionista Edera**

- 2027-01-15 · FB60 · documento passivo: 54 D 2080,00; 87 D 2,00; 20 A 2082,00.
- 2027-01-29 · F-53 · pagamento: 20 D 2082,00; 10 A 2082,00.

**Caso 9 – Prestatore occasionale Quercia**

- 2027-01-15 · FB60 · documento passivo: 54 D 2000,00; 20 A 2000,00.
- 2027-01-29 · F-53 · pagamento: 20 D 2000,00; 29.10 A 400,00; 10 A 1600,00.
- 2027-02-16 · FB50 · F24: 29.10 D 400,00; 10 A 400,00.

**Caso 10 – Prestatore occasionale Faggio**

- 2027-01-15 · FB60 · documento passivo: 54 D 2000,00; 20 A 2000,00.
- 2027-01-29 · F-53 · pagamento: 20 D 2000,00; 81 D 337,20; 29.10 A 400,00; 28 A 505,80; 10 A 1431,40.
- 2027-02-16 · FB50 · F24: 29.10 D 400,00; 28 D 505,80; 10 A 905,80.

**Caso 11 – Agente Acero**

- 2027-01-15 · FB60 · documento passivo: 57 D 2000,00; 14 D 440,00; 26 A 2440,00.
- 2027-01-29 · F-53 · pagamento: 26 D 2440,00; 81.10 D 170,00; 29.10 A 230,00; 28.10 A 340,00; 10 A 2040,00.
- 2027-02-16 · FB50 · F24: 29.10 D 230,00; 10 A 230,00.
- 2027-05-20 · FB50 · versamento ente: 28.10 D 340,00; 10 A 340,00.
- 2027-12-31 · FB50 · competenza: 81.20 D 80,00; 28.20 A 80,00.
- 2028-03-31 · FB50 · versamento: 28.20 D 80,00; 10 A 80,00.

**Caso 12 – Agente Pioppo**

- 2027-01-15 · FB60 · documento passivo: 57 D 2000,00; 14 D 440,00; 26 A 2440,00.
- 2027-01-29 · F-53 · pagamento: 26 D 2440,00; 81.10 D 170,00; 29.10 A 92,00; 28.10 A 340,00; 10 A 2178,00.
- 2027-02-16 · FB50 · F24: 29.10 D 92,00; 10 A 92,00.
- 2027-05-20 · FB50 · versamento ente: 28.10 D 340,00; 10 A 340,00.
- 2027-12-31 · FB50 · competenza: 81.20 D 80,00; 28.20 A 80,00.
- 2028-03-31 · FB50 · versamento: 28.20 D 80,00; 10 A 80,00.

**Caso 13 – Agente Salice**

- 2027-01-15 · FB60 · documento passivo: 57 D 2000,00; 87 D 2,00; 26 A 2002,00.
- 2027-01-29 · F-53 · pagamento: 26 D 2002,00; 81.10 D 170,00; 28.10 A 340,00; 10 A 1832,00.
- 2027-05-20 · FB50 · versamento ente: 28.10 D 340,00; 10 A 340,00.
- 2027-12-31 · FB50 · competenza: 81.20 D 80,00; 28.20 A 80,00.
- 2028-03-31 · FB50 · versamento: 28.20 D 80,00; 10 A 80,00.

**Caso 14 – Studio Loto S.r.l.**

- 2027-01-15 · FB60 · documento passivo: 54 D 2000,00; 14 D 440,00; 20 A 2440,00.
- 2027-01-29 · F-53 · pagamento: 20 D 2440,00; 10 A 2440,00.

**Caso 15 – Avvocata Rugiada**

- 2027-01-15 · FB60 · documento passivo: 54 D 2178,00; 14 D 457,60; 20 A 2635,60.
- 2027-01-29 · F-53 · pagamento: 20 D 2635,60; 29.10 A 400,00; 10 A 2235,60.
- 2027-02-16 · FB50 · F24: 29.10 D 400,00; 10 A 400,00.

**Caso 16 – Avvocato Abete**

- 2027-01-15 · FB60 · documento passivo: 54 D 2392,00; 14 D 526,24; 20 A 2918,24.
- 2027-01-29 · F-53 · pagamento: 20 D 2918,24; 29.10 A 460,00; 10 A 2458,24.
- 2027-02-16 · FB50 · F24: 29.10 D 460,00; 10 A 460,00.

**Caso 17 – Amministratrice Tiglio**

- 2027-01-15 · FB50 · compenso: 80.40 D 2000,00; 27.10 A 2000,00.
- 2027-01-29 · F-53 · pagamento: 27.10 D 2000,00; 81.40 D 467,07; 29 A 406,29; 28 A 700,60; 10 A 1360,18.
- 2027-02-16 · FB50 · F24: 29 D 406,29; 28 D 700,60; 10 A 1106,89.

**Caso 18 – Grafico Melo (bollo a suo carico)**

- 2027-01-15 · FB60 · documento passivo: 54 D 2000,00; 20 A 2000,00.
- 2027-01-29 · F-53 · pagamento: 20 D 2000,00; 10 A 2000,00.

## File e collegamenti

- Nuovi: `app/blueprints/varianti/__init__.py`, `templates/varianti/{casi,giornale}.html`, `static/var-{parametri,conti,professionisti,motore,pagine}.js`, `app/blueprints/guida/static/esercizi/varianti-amministrazione.js`, `app/static/js/erp/norme-fiscali.js`, test nuovi sotto `tests/`.
- Aggiornati: registrazione blueprint (`app/__init__.py`), `app/{accesso,esercizi,pagine,report}.py`, sincronia, docente (route, monitoraggio, cosa manca, caricamento guida), guida (route suggeritore e fasi Virgilio), shell, base laboratori, portale e CSS di ingresso/laboratorio, FIN logica e pagine.
- Test storici aggiornati esclusivamente per cinque tappe invece di quattro: `tests/test_amministrazione5_ingresso.py`, `tests/test_tre_accessi_corsi.py` e la navigazione `tests/browser_amministrazione5.py`. Gli altri controlli, incluse quattro tessere dei corsi sulla home, restano invariati.
- Nessun file in WMS, warehouse5, magazziniere, casi_magazzino, dicembre-magazzino, dicembre-wms o servizi-amministrazione è stato modificato.

## Verifiche realmente eseguite

Dipendenze Python e Node installate nel workspace; su questo ambiente, dalla root del worktree, `PYTHONPATH="$PWD/../.test-deps:$PWD"` e `NODE_PATH="$PWD/../repo/node_modules"`. Nella normale installazione del repo bastano le dipendenze documentate. I file fixture generati dai test sono ignorati da git.

| Comando | Base | Dopo P0 | Dopo P1 |
|---|---|---|---|
| node tests/esercizio-dicembre-wms.js | PASS 18.571 | PASS | PASS 18.571 |
| node tests/finanza.js | PASS 123 | PASS | PASS 123 |
| node tests/servizi.js | PASS | PASS | PASS |
| node tests/nuove-operazioni-2027.js | PASS | PASS | PASS |
| node tests/s4.js && node tests/s4-storni.js | PASS | PASS | PASS |
| node tests/esercizio-ragioneria-wms.js && node tests/iva-mensile.js | PASS | PASS | PASS |
| python -m pytest tests/test_report_2027_invariato.py tests/test_amministrazione5_ingresso.py tests/test_ragioneria_internazionale.py | PASS | PASS | PASS (15 test complessivi, inclusi i nuovi test Firenze) |
| node tests/norme-fiscali-2027.js | — | PASS | funzione comune invariata da P0 |
| node tests/varianti.js | — | — | PASS: 16 confronti al centesimo, 18 casi da guida, 75 scritture quadrate; rollback locale, ripresa, archivi storici identici |
| node tests/finanza-varianti.js | — | — | PASS: FIN nuova rivalsa e zero ritenuta |
| python -m pytest -q tests/test_varianti_firenze.py tests/test_servizi_firenze.py (insieme alle verifiche mirate sopra, secondo gruppi) | — | — | PASS |
| python tests/test_rotte.py | — | — | PASS, 429 rotte |
| python tests/test_accessi.py | — | — | PASS, 125 controlli, dopo generazione fixture preesistente con node tests/casi-magazzino.js |
| python tests/browser_varianti.py | — | — | PASS Chromium 1366×768 e 390×844, nessun pageerror, errore su profilo, registrazione, ripresa nuova sessione da server, docente |
| npm test | — | — | Primo tentativo interrotto per fixture preesistente tests/lab-mag-finale.json mancante, corretta con il suo generatore; test accessi passato separatamente. Secondo tentativo ha raggiunto il test magazziniere, fermandosi soltanto sul vecchio conteggio di quattro tappe in test_tre_accessi_corsi.py. Aggiornato a cinque come autorizzato; test_tre_accessi_corsi, test_chiudi_firenze e magazzino-integrazione passati singolarmente. La coda restante è stata avviata separatamente; full suite da rieseguire in blocco e non attestata come interamente verde. |

Note:
- Un primo pytest comprensivo di `tests/test_rotte.py` non è raccoglibile (script con sys.exit al caricamento): eseguito separatamente con successo.
- Esecuzione browser iniziale: Chromium di sistema mancante; usato Chromium headless installato nel workspace. Prima prova del secondo clic con forza fallita (posizione dopo scroll), corretta la procedura di automazione ripopolando i campi e attivando il pulsante DOM; la registrazione è stata verificata anche in database locale. Il collaudo non è una prova estesa di tutti i casi nei due viewport: questi sono verificati da jsdom seguendo la guida.
- Test del report con fixture completa: 36 risultati esatti su 36, quadratura del giornale.
- Rollback verificato per errore sincrono di salvataggio locale; non promette atomicità su interruzioni HTTP o due browser contemporanei. La sincronizzazione segue il comportamento standard del portale.

Per riprodurre le schermate: Playwright Python con Chromium installato; opzionalmente `VAR_CHROMIUM` (eseguibile) e `VAR_CHROMIUM_ARGS` (array JSON di argomenti); `VAR_SCREENSHOTS` per la destinazione. Lo script usa database temporaneo e password casuali, non usa Railway.

- Regressione browser storica aggiornata a cinque tappe: `python tests/browser_amministrazione5.py` PASS su PC e cellulare, 10 accessi e 10 ritorni, immagini caricate, nessuno scroll orizzontale, nessun errore console.
- Il controllo della coda residua di npm non ha potuto essere concluso: la verifica di sicurezza ha bloccato l'accesso all'esito del comando per possibile coinvolgimento di un endpoint Railway. Non sono stati effettuati interventi di produzione; non sono stati dichiarati esiti non verificati. Claude deve rieseguire la coda e la full suite in ambiente isolato e senza rete verso servizi Railway.

## Schermate (solo dati fittizi)

- [Ingresso PC](screenshots/varianti/ingresso-pc.png), [ingresso telefono](screenshots/varianti/ingresso-telefono.png)
- [Profilo PC](screenshots/varianti/profilo-pc.png), [profilo telefono](screenshots/varianti/profilo-telefono.png)
- [Errore spiegato](screenshots/varianti/errore-pc.png), [registrazione corretta](screenshots/varianti/registrazione-pc.png), [monitoraggio docente](screenshots/varianti/docente.png)

## Limiti e prossime operazioni per Claude

Il push HTTPS da terminale non aveva credenziali; i commit sono stati ricreati via GitHub API verificando l’identità dei due alberi Git, e pubblicati sul ramo dedicato.

Questa è una base funzionante ma NON un pacchetto completo da pubblicare. Da completare P0 (tutti i testi ERP applicabili), P1 (prova finale mista in autonomia senza tutor, questionario sequenziale di riconoscimento del profilo invece della tabella di codici, documenti dettagliati e comunicazione occasionale, massimali/minimali Enasarco, verifica annuale CU, verifica motore/guida Virgilio su ogni caso, valutazione finale docente e interruzioni di rete). I controlli finali del singolo caso esistono ma non sostituiscono la prova finale. La scheda confronto usa i casi superati, non una seconda anagrafica o contabilizzazione. Nessun motore dei pacchetti 2–7 ancora realizzato: vedi 41 righe della matrice. Completare in ordine e collaudare poi tutto; non creare schede finte. Confermare i parametri fiscali e le scadenze con Maurizio. Ottenere l'intera regressione npm verde prima di consegnare per un eventuale rilascio.

# Seconda tranche — P0–P7 (21/12/2026)

**Sostituisce lo stato del checkpoint precedente** sopra riportato. L'intero percorso dei sei laboratori è ora navigabile, con 58 casi guidati e 6 prove miste indipendenti. La matrice contiene 36 righe fatto, 5 parziale, 0 non fatto; non è una certificazione di conformità fiscale o di rilascio.

- Professionisti: questionario opzionale progressivo di riconoscimento del profilo, caso 63 comunicazione occasionale simulata, caso 64 massimale Enasarco/scaglioni FIRR con versamenti distinti.
- IVA ed estero: 13 casi, natura e aliquote, intento con residuo/blocco, reverse charge, omaggi, fattura mista, auto e acconto, integrazione TD17 UE in EUR e dogana. Extra UE TD17 resta nel percorso preesistente; è richiamato nel fascicolo.
- Banca: 5 casi, POS, fido, compensazione, rimborso, prestito soci.
- Personale: 8 casi, ratei e ferie, INAIL, TFR, trasferte, malattia/maternità, fringe.
- Cespiti: 5 casi, distruzione, incentivo ipotetico, contributo, capex e OIC 9, registro dalla contabilità.
- Bilancio: 7 casi, assestamenti, fondi, dividendi, differite, perdita, LIPE/schema annuale.
- Prove in autonomia: 6 scenari aggiuntivi, soluzioni e tutor nascosti fino alla chiusura, tentativi non corretti nel monitoraggio (non esame proctorizzato).
- Motore: aperture distinte, eventi senza scritture, controllo campi e ordine, importi normalizzati dopo verifica, registri IVA/cespiti ricavati dalle scritture, rollback locale. Un solo archivio lab-var; nessun export/import o invio effettivo.
- Docente: contratto di riferimento versionato (attesi.json, generato con tests/genera-varianti-attesi.js), confronto in centesimi delle scritture, date, documenti, valori, eventi, IVA, cespiti e saldi, 128 indicatori complessivi, riepilogo delle prove. Resoconto esattezza e correzione/voto sfruttano il report esistente. Tempi sono quelli del portale, non una durata misurata per singolo caso.
- P0: aggiunto raccordo ex art. 83/106 TUIR → art. 92/115 D.Lgs. 117/2026, affinati testi FIN/FI/chiusura. Titoli guida storici, ordine e validatori di Dicembre rimasti inalterati. Alcuni testi storici nelle altre aree richiedono comunque revisione puntuale.

## File e collaudo
I sette file var-iva, var-banca, var-personale, var-estero, var-cespiti, var-bilancio, var-perfezionamenti sono i fascicoli separati. Var-catalogo, var-motore, var-parametri, var-conti, var-pagine integrano i nuovi scenari; blueprint, template, pagine, guida ed esiti docente collegano i sei accessi. Nessun nuovo modello o tabella database; non modificare gli stati esistenti. I dati dei test sono locali e fittizi. Vedi VARIANTI_CASI_19_64.md per ogni scrittura, VARIANTI_STATO.md per i limiti e VARIANTI_DA_APPROVARE.md per la validazione fiscale.

Esiti della seconda tranche:
- 64 casi completati automaticamente via DOM/guida (58 guidati + 6 prove), 256 passi, 268 scritture quadrate e 13 controlli documentali; controlli espliciti su IVA, acconto 3.520, POS 603,90, dividendi 7.400/2.600, dogana 2.420, svalutazione e saldi. I controlli documentali non generano scritture.
- Report sul libro completo: 128/128, quadrato; test di manomissione di scritture, evento e registro IVA rifiutati.
- Regressioni mirate tutte verdi: dicembre 18.571, finanza, servizi, nuove operazioni 2027, S4/storni, ragioneria/IVA mensile; 16 test Python del comando regressioni. Rotte: 429 verificate.
- Chromium: 14 viste a 1366×768 e 390×844, nessun errore JS/overflow; prova senza soluzione iniziale. Il test browser storico per il profilo ha richiesto il click DOM del bottone (click forzato intercettato dal tutor flottante); ripetuto e passato con rifiuto del dato errato, salvataggio, ripresa su telefono e monitoraggio docente. Da confermare UX del click manuale e comportamento sulle reti instabili.
- Suite npm generale non certificata: non ripeterla fuori da una copia isolata finché non è escluso qualunque accesso/configurazione di produzione. Non è stato eseguito alcun deploy. I test qui sopra sono eseguiti localmente.

Schermate aggiuntive: [IVA PC](screenshots/varianti/completo-iva-pc.png), [IVA telefono](screenshots/varianti/completo-iva-telefono.png), [prova PC](screenshots/varianti/completo-prova-pc.png), [prova telefono](screenshots/varianti/completo-prova-telefono.png).

**Consegna per Claude:** partire dal ramo dedicato, rivedere le cinque righe parziali, verificare norme/parametri 2027 con Maurizio e le regole specifiche, completare regressione generale e verifica del tutor/rete. Nessun merge o deploy automatico, dati allievi intatti. Non considerare gli importi ipotetici un'applicazione fiscale reale.
