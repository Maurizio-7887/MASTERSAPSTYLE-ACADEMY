# Consegna a Claude — Ragioneria integrata e Amministrazione Firenze

**20 dicembre 2026 — consegna parziale, collaudata; non autorizza la pubblicazione.**

Repository: `Maurizio-7887/MASTERSAPSTYLE-ACADEMY`. Ramo di lavoro: `feature/ragioneria-firenze-chatgpt`.
Base remota verificata: `main` a `82b952353d6a2c6ac656729d620d1a5e83371e4a`. Nessun merge su main, nessuna PR, nessun accesso a Railway. L'interruttore Magazzino Gennaio V2 non è stato modificato. Nessun dato, tabella, migrazione o riga esistente degli allievi è stato toccato: tutti i test Python hanno usato basi SQLite temporanee.

L'unico file comune del suggeritore modificato è `app/blueprints/guida/static/pannello.js`: le nuove istruzioni di layout sono limitate ai codici dei corsi di ragioneria. Nessun motore ERP `*-logica.js`, file protetto di Magazzino o relativo test è stato modificato. `app/static/js/lab-copioni.js` contiene una correzione limitata al copione integrato S4. Nessuna fixture è stata ritoccata a mano; i JSON ignorati da Git sono prodotti dagli scenari.

## 1. S4: difetti, causa, correzione e prove

### 1.1 RF, messaggio SSCC e operazioni successive

- **Prima:** `node tests/s4.js` su main: messaggio SSCC atteso non più corrispondente; errori dopo il carico RF, KPI e slotting non coerenti, poi `TypeError: Cannot read properties of undefined (reading 'da')` alla riga 367, ultima riga `Node.js v24.24.0`.
- **Causa:** il test assegnava la data RF con `.value` senza emettere `change`; cambiando pagina la data non veniva ripresa dal modello come avviene con l'interazione ordinaria. Un secondo problema era l'attesa del vecchio messaggio di errore SSCC. Erano difetti del collaudo, non del motore dimostrati in browser.
- **Correzione:** helper `dataRF` nel test che emette `change`, verifica persistenza della data e usa il testo reale del rifiuto SSCC; mantiene il rifiuto della lettura errata. Nessun motore alterato.
- **Dopo:** scenario continua oltre il punto in cui prima abortiva. Restano inizialmente 12 errori su 910 per aspettative incoerenti di maggio, trattati sotto. Nessun bisogno di sopprimere verifiche.

### 1.2 KPI, slotting economico e ondata di maggio

La quantità di compiti prevista dal vecchio esercizio non corrispondeva più alla convenienza economica implementata nel gestionale. Dopo il fix RF sono emersi i numeri veri, ottenuti eseguendo le pagine.

| Indicatore | Risultato ottenuto |
|---|---:|
| Accuratezza inventariale a inizio maggio | 66,67% |
| Ordini perfetti | 100% |
| Compiti PICK completati prima dell'innovazione | 8 |
| Tragitti andata/ritorno dei PICK | 12, 18, 18, 24, 24, 6, 6, 30 m |
| Media verificata | 138 / 8 = 17,25 m (non 19,25) |
| Slotting: orizzonte 30 giorni | 0 spostamenti convenienti |
| Slotting: orizzonte 60 giorni | 0 |
| Slotting: orizzonte 90 giorni | 1 |
| UdC da trasferire | 1000010, TR-PED |
| Origine → destinazione | 01-05-2 → 01-01-1 |
| Lunghezza andata, prima → dopo | 15 → 3 m |
| Prelievi previsti | 6 |
| Risparmio stimato | 144 m; 2,28 € |
| Costo trasferimento | 1,67 € |
| Beneficio netto, rientro | 0,61 €; 65,92 giorni |
| Ondata | 4 PICK; metri 64 separati / 52 in ondata = 18,75% di risparmio |
| Ordine ondata | 01-01-1 → 01-02-1 → 01-05-1 → 02-01-1 |

Classi ottenute: TR-PED, 6/8 prelievi (75%), A; TR-STD, 2/8 (25%), anch'essa A secondo l'algoritmo; TR-ALTA C.

- **Prima:** `12 errori su 910` dopo aver rimesso in funzione il percorso RF. Due passi chiedevano ancora tre missioni; anche l'attesa numerica del report era obsoleta. `test_accessi.py` con i nuovi file generati: `❌ 1 errori su 125 controlli`.
- **Correzione:** nella guida S4, nelle spiegazioni, nel copione S4 e nel report `app/esercizi.py` riprodotto il caso reale (una missione e ondata 52/64). Il test esegue il calcolo a 30/60/90 giorni, verifica risultati, selettori/valori del modulo slotting, spiega il confronto costi-benefici e controlla la sequenza di prelievo. Il nome storico del passo è preservato; il riconoscimento storico delle tre missioni già confermate è preservato.
- **Decisione didattica:** scelti 90 giorni per ottenere un trasferimento realmente conveniente, non per imporre un numero al motore. Con 30 giorni il risultato giusto è zero. Verificare che il docente approvi l'orizzonte didattico. 
- **Avvertenza per Claude:** il report integrato ha criteri aggiornati. Non vengono ricalcolate o riscritte consegne esistenti, ma una verifica/report calcolata in diretta su un vecchio archivio S4 potrebbe avere un esito diverso; valutare compatibilità puntuale dei report storici prima della pubblicazione.

### 1.3 Paghe dicembre

La spiegazione del netto indicava 3.171,26 €, mentre il collaudo operativo già controllava 3.199,26 €: a dicembre le addizionali rateizzate non sono trattenute. Aggiornata solo la spiegazione, mantenuta l'asserzione preesistente. Non è stato fatto un test rosso isolato per la singola frase: questa incongruenza è stata rilevata confrontando il testo e il test operativo già presente.

### 1.4 Guida luminosa: avvio, condizioni, ordini e acconti

- **Prima (nuovo audit):** `❌ 9 errori su 1004`. La guida non chiedeva di aprire «Azienda già avviata» prima di agire sul modulo nascosto dei saldi pronti, non individuava esattamente il campo data/pulsante, selezionava campi cliente/materiale della simulazione anziché della creazione condizione, suggeriva una descrizione generica invece del documento esatto per F-37 e non illuminava la richiesta di F-29.
- **Correzione:** punti espliciti in sei passi S4 (avvio, tre condizioni, richiesta e incasso acconto); identificazione dinamica dell'ordine e della richiesta Sigma dallo stato, senza numeri documento inseriti a mano. Spiegazione concreta della scelta, del significato e dell'esito. I quattro passi di ordine cliente erano già coerenti e sono ora sottoposti all'audit.
- **Test:** `tests/s4.js` carica gli stessi script di guida, verifica i campi e pulsanti effettivi prima della registrazione e confronta i valori consigliati con quelli compilati nel collaudo; la variazione degli identificativi documentali è gestita dal modello. L'apertura della scheda viene effettuata con il vero clic. jsdom simula la visibilità dei pannelli nascosti ma non la geometria del browser.
- **Dopo:** `1010 controlli` tutti verdi. Sono verificati i primi 10 passi operativi di S4, oltre ai punti dello slotting e ai numeri dell'ondata; **non** è completato l'audit dei 173 passi S4 né degli altri sette esercizi in `CORSI_GUIDE["ragioneria"]`. L'intero scenario operativo S4 è comunque verde e i suoi controlli automatici di avanzamento vengono esercitati.
- Entrambi i file `tests/lab-erp-finale.json` e `tests/lab-erp-agosto.json` sono stati effettivamente generati dal collaudo. Test accessi e percorso integrato verdi con questi file.

## 2. Firenze Amministrazione: piano trovato e attività

Ho cercato il piano nella radice e in `docs/`. `GUIDA_FIRENZE_30_ORE.md` e `GUIDA_DOCENTE_MAGAZZINIERE_5_FIRENZE_PISTOIA_PASSO_PASSO.md` riguardano il corso magazzino, escluso dall'incarico.

`docs/PIANO_GUIDA_LUMINOSA.md` dà lo standard comune e indica Firenze ERP già attivo, ma richiede prova del robot, spiegazioni per ogni campo/pulsante, guida coerente e assenza di errori. `docs/masterledger-fico/PIANO_MIGRAZIONE.md` e `integrations/masterledger_fico/service/FIRENZE_FICO_PIANO_INTEGRAZIONE.md` riguardano invece la futura integrazione FI/CO: entrambi vietano di inventare la sequenza dei circa 162 passaggi; le 12 attività presenti sono soltanto preparatorie. Non è stata individuata in questa repository una traccia autonoma completa del piano Amministrazione e Segreteria che autorizzi nuovi casi oltre quelli esistenti.

| Voce del piano verificabile | Stato |
|---|---|
| Percorso ERP integrato | Ripristinato operativamente; 1010 controlli |
| Guida luminosa S4 | Audit parziale: avvio, condizioni, acconti, ordini gennaio, slotting |
| Laboratorio aziende di servizi | 4 casi, 33 passi, già operativo; collaudo integrale riconfermato |
| Correzione formativa nei servizi | Esistente e ricollaudata: errore spiegato, nessuna scrittura se errato, riquadro di esito |
| Il mio percorso | Già online, 43 controlli verdi |
| Virgilio | Script esistente, caricato per il laboratorio; 5 fasi da verificare in Chromium |
| Monitor docente | Corretto archivio servizi, report, checkpoint e tempo totale |
| Nuvoletta | Correzione mirata, test di geometria sintetica verde; prova reale pendente |
| Robot vero PC e telefono | Workflow predisposto, prima esecuzione remota rossa sul briefing; test corretto, esito nuovo da confermare |
| Online senza memoria del browser | **Non completato**: sincronizzazione attuale usa ancora localStorage/sessionStorage, vedi §5 |
| Integrazione MasterLedger FI/CO | Non avviata: serve la traccia originale, non confondere con il laboratorio servizi |

### 2.1 Monitoraggio docente: leggeva un archivio estraneo

In `/docente/allievo/<uid>/monitoraggio` e nel controllo rapido, per chi lavorava ai casi Firenze veniva letto sempre `erp-ft`. Il docente poteva vedere un giornale ERP estraneo o nessuno, anche se il lavoro servizi era già stato salvato in `lab-srv`.

- **Prima:** nuovo `tests/test_firenze_monitoraggio.py`: `1 failed, 1 warning in 1.05s`.
- **Dopo:** se l'esercizio è servizi, il monitor legge esclusivamente `lab-srv`, mostra la revisione, il numero di registrazioni, le 16 verifiche e il checkpoint del caso. Il controllo rapido carica i componenti corretti; non offre il backup di un lavoro ERP estraneo. Il tempo mostrato è esplicitamente «Tempo attivo complessivo», non un tempo servizi falsamente dedotto. Il test usa un utente con due archivi separati (revisioni 7 e 99), verifica restrizioni di accesso e immutabilità di entrambi gli stati.
- **Verde:** `1 passed, 2 warnings in 1.19s`; con il test catalogo `2 passed, 2 warnings in 2.00s`. Test generale monitoraggio già riconfermato: `OK: salvataggi non più rifiutati per sempre`.
- **Limite:** il monitor segue l'ultimo esercizio attivo, non offre ancora scelta fra tutti gli archivi didattici della stessa persona. Il tempo è quello di sessione del portale, non una durata disaggregata per caso.

### 2.2 Titoli catalogo obsoleti

Allievi/docenti potevano leggere «tre casi pratici» nelle intestazioni di catalogo/archivio, quando il laboratorio implementa quattro casi. Test `test_catalogo_quattro_casi` in `tests/test_servizi_firenze.py`.
- Rosso: `1 failed, 1 warning in 1.60s` (tre anziché quattro).
- Corretto il titolo nelle due definizioni di `app/pagine.py`. Il catalogo ordinario integrato esclude intenzionalmente i laboratori storici; non lo si è modificato.
- Verde: `1 passed, 1 warning in 1.33s`. Il test precedente conteneva asserzioni eseguite all'import ma nessuna funzione pytest, quindi la vecchia esecuzione con pytest terminava codice 5 pur avendo eseguito le asserzioni.

### 2.3 La nuvoletta poteva coprire testi ed esiti

Nel posizionamento di `pannello.js` si considerava il rettangolo del campo selezionato ma non il testo del documento e i messaggi del tutor.

- Rosso: `tests/ragioneria-bolla.test.js`, `AssertionError: servizi-amministrazione 1366: nuvoletta copre testo, messaggio o campo`.
- Correzione strettamente circoscritta ai codici di ragioneria (quelli elencati in `CORSI_GUIDE`): se la posizione standard interseca testo, campo, messaggio o riquadro di esito, cerca una posizione libera vicina. Se non c'è spazio nasconde solo la copia flottante: il campo resta illuminato e il suggerimento resta nel pannello. Nessun controllo di completamento è stato alterato.
- Verde: `OK guida ragioneria: 5 scenari geometrici, testo e messaggi leggibili, magazzino invariato`. Riconfermati `OK guida punto per punto: 172 controlli` e `OK guida viste V2: 165 controlli, 0 errori · 120 bersagli`.
- Limite: rettangoli deterministici in jsdom, non una certificazione grafica su Chromium. Alcuni testi in layout particolari al di fuori dei selettori controllati potrebbero ancora sovrapporsi: la prova vera va completata.

## 3. Browser Chromium — PC e cellulare

Il tentativo locale `python3 -m playwright install chromium` fallisce con HTTP 403 dal CDN Playwright; non vi è un binario Chromium eseguibile installato. `python3 tests/browser_firenze.py` si ferma all'avvio del browser, non al sito. Non esistono screenshot PC/cellulare verificati localmente.

Consegnato `tests/browser_firenze.py` con database temporaneo, un allievo per schermo, password di prova generate in memoria e docente maurizio con variabile di test `MSA_TEST_DOCENTE_PASSWORD` (nessuna credenziale reale). Il test percorre i 33 passaggi usando moduli e pulsanti, registra quattro casi per schermo (1366×768 e 390×844), verifica Virgilio alle 5 macrofasi, visibilità dei campi, sovrapposizioni, scroll orizzontale, console, documenti salvati sul server, ripresa da contesto browser nuovo e monitor docente. Non imposta direttamente flag di avanzamento.

Preparazione locale verificata: `OK preparazione QA browser Firenze: DB temporaneo, account, URL e guida reali; Chromium non eseguito`. Script compilato Python. Workflow `.github/workflows/firenze-amministrazione-qa.yml`: installa con `python -m playwright install --with-deps chromium` e salva `tests/browser-firenze-screens/` (ignorata da Git) come artifact `firenze-browser-screens`. Attivo solo sul ramo feature, oppure avvio manuale; non deploya.

Prima esecuzione GitHub Actions, terminata con failure, sul commit `f69bf7fbeae6f2ac7f3827565d2af3fef95fe471`: [run 50661155942](https://github.com/Maurizio-7887/MASTERSAPSTYLE-ACADEMY/actions/runs/50661155942). Chromium è stato installato con successo nel runner, il login e la pagina servizi hanno risposto, ma il test si è fermato al passo introduttivo: `ValidationError: selector: expected string, got undefined`. La luce automatica genera punti di lettura senza selettore nel briefing. È un difetto del test, non una dimostrazione di un errore dell'allievo. Corretto il robot affinché spunti l'introduzione a mano dopo avere verificato che i punti siano tutti di lettura; i passi operativi continuano a richiedere selettori espliciti. [Artifact del primo run (parziale)](https://github.com/Maurizio-7887/MASTERSAPSTYLE-ACADEMY/actions/runs/50661155942/artifacts/17379423695), due file caricati; non ho ispezionato l'immagine.
**Non dichiarare verde finché una nuova esecuzione non termina con successo.** Esaminare artefatti Virgilio, primo campo e relativo esito di ciascun caso, ripresa e monitor docente in entrambe le dimensioni. Se il workflow segnala un difetto, non ignorarlo: correggere e rieseguire. Il percorso browser completo non è ancora collaudato dal sottoscritto.

## 4. Test richiesti: ultima riga prima/dopo

I test iniziali sono stati eseguiti sulla fotografia esatta del tree remoto di main. I risultati segnati «FileNotFound» sono dovuti al fallimento dello scenario che deve produrre il file, non sono prove che il codice delle route fallisca se il file esiste. Prima sono stati generati i prerequisiti con gli scenari reali di Dicembre, laboratorio, riconciliazione e guida completa. Le righe di esito sono riportate dal terminale; i log temporanei della prima sessione non sono più presenti dopo il riavvio dell'ambiente.

| Comando | Prima | Dopo |
|---|---|---|
| `node tests/s4.js` | `Node.js v24.24.0` dopo TypeError reading 'da' | ✅ sistema integrato S/4 dalle pagine — gennaio vendite e CO-PA, febbraio CO-PC e Material Ledger, marzo WMS e inventario, aprile spedizione, maggio innovazione, giugno tesoreria e paghe, luglio valute, agosto ruoli, crediti, storni e SdI, acquisti approvati, lotti e seriali, dicembre tredicesima e conguaglio: 1010 controlli |
| `PYTHONPATH=. python3 tests/test_accessi.py` | FileNotFoundError: lab-erp-finale.json (poi 1 errore su 125 dopo aver generato lo stato reale, prima del fix report) | ✅ accessi, tempi, costi, consegne e report: 125 controlli |
| `PYTHONPATH=. python3 tests/test_solo_integrato.py` | FileNotFoundError: lab-erp-finale.json | OK: area allievo, persistenza condivisa SD/MM/PP/WMS, consegna e conservazione archivio |
| `PYTHONPATH=. python3 tests/test_rotte.py` | ✅ 429 rotte verificate | ✅ 429 rotte verificate |
| `PYTHONPATH=. python3 tests/test_guida_completa.py` | OK: 239 controlli rotte, guide, materiali e isolamento della selezione. | OK: 239 controlli rotte, guide, materiali e isolamento della selezione. |
| `node tests/servizi.js` | ✅ Aziende di servizi: 4 casi superati seguendo la guida (33 passi), correzione formativa, «Cosa è successo nel sistema?» dopo ogni salvataggio, cronologia in sola lettura | identico, exit 0 |
| `node tests/servizi-caso4-compat.js` | ✅ Aziende di servizi: stato salvato prima del caso 4 riaperto senza perdite, conti aggiunti, caso 4 completabile, passi 1–3 invariati | identico, exit 0 |
| `node tests/percorso.js` | ✅ percorso: 43 controlli — scheda «Che cosa hai registrato», equilibrio, ripasso, «Hai appena fatto», cronologia con filtri, giornale, relazione, retrocompatibilità | identico, exit 0 |
| `python3 -m pytest -q tests/test_servizi_firenze.py` | 1 warning in 1.19s (exit 5, nessuna funzione raccolta) | 1 passed, 1 warning in 1.33s |
| `node tests/esercizio-dicembre-wms.js` | ✓ dicembre dalla costituzione alla riapertura: 18214 controlli | identico, exit 0 |
| `node tests/esercizio-dicembre-magazzino.js` | ✓ dicembre-magazzino (senza ragioneria): 2486 controlli, 94 passi | identico, exit 0 |
| `node tests/warehouse5-moduli-audit.test.js` | OK audit moduli ERP: 306 pagine/stati, 420 moduli, 1609 campi, 0 difetti | identico, exit 0 |
| `python3 -m pytest -q tests/test_firenze_monitoraggio.py` | 1 failed, 1 warning in 1.05s | 1 passed, 2 warnings in 1.19s |
| `node tests/ragioneria-bolla.test.js` | AssertionError: nuvoletta copre testo, messaggio o campo | OK guida ragioneria: 5 scenari geometrici, testo e messaggi leggibili, magazzino invariato |
| `python3 tests/browser_firenze.py` | nuovo test, Chromium assente | bloccato all'avvio Chromium, prima CI rossa sul briefing (selector undefined); robot corretto, nuova CI da verificare |

## 5. Cosa resta da fare prima del merge

1. **Audit completo della guida:** S4 173 passi, non solamente i primi 10 più slotting/ondata; completare anche `dicembre-wms`, `ragioneria-wms`, `ragioneria-wms-chiusura`, `guidato-dic-2026`, `completo-formas`, `riconciliazione-mastrini`. Per `servizi-amministrazione` lo scenario jsdom già percorre tutti i 33 passi e accetta tutti i valori. Il nuovo metodo di `tests/s4.js` è riutilizzabile per gli altri passi: caricare gli script effettivi, catturare le operazioni quando avvengono, confrontare puntatori, valori, pulsanti e schermate. Non considerare un semplice riscontro del validatore di completamento una prova della correttezza della luce.
2. **Online senza memoria browser:** il laboratorio e le guide utilizzano ancora il sistema generale `LabMotore` + `sincronia.js` con copie locali e pendenti. Il server conserva il lavoro e il browser test predisposto verifica la ripresa da contesto nuovo, ma questo non elimina localStorage/sessionStorage. Non ho rimosso la copia locale perché esistono allievi con dati pendenti non necessariamente arrivati al server: occorre progettare e provare una transizione sicura, isolata dalla warehouse, che confermi la sincronizzazione prima di dismettere una copia e protegga le sessioni multiple. Non cancellare chiavi o resettare dati. Gli strumenti condivisi ERP potrebbero inoltre mostrare controlli di backup/reset in schermate generali: non sono stati eliminati. Il lavoro solo online non è quindi certificato.
3. **Prova Chromium:** aspettare l'esito Actions, prendere le schermate, correggere gli eventuali difetti con test rosso/verde. Non considerare i rettangoli sintetici come sostituzione del browser reale.
4. **Piano Firenze originale:** richiedere la traccia Amministrazione e Segreteria se distinta da ERP esistente + quattro servizi. Non costruire fasi FI/CO o valutazioni sulla sola base della traccia preparatoria.
5. Verificare la retrocompatibilità dei report S4 storici e, se necessario, versionare il criterio senza riscrivere consegne. Verificare granularità temporale se si desidera il tempo per caso di Firenze, non solo il totale di portale.
6. Prima di pubblicare: riacquisire main, integrare sul proprio ramo (mai il contrario senza revisione), verificare l'assenza di conflitti Magazzino, eseguire i test richiesti e i test browser. Nessun deploy effettuato da ChatGPT.

## 6. Commits e trasferimento

Commit locali, trasferiti come commit GitHub equivalenti per tree esattamente verificato (l'ambiente non aveva un remote git utilizzabile via rete; ho usato il connettore GitHub, riacquisendo main prima di ogni aggiornamento e verificando il tree locale e remoto identico, con aggiornamento del solo ref feature, senza force):

- `3a60751`: RF, cambio data e messaggio SSCC.
- `04e4a03`: slotting economico, ondate, guida, report allineati.
- `713e466` → remoto `166fe906`: monitoraggio servizi.
- `4841e9d` → remoto `8cbfb850`: titoli catalogo.
- `b88b03d` → remoto `8bb7ae04`: luce esatta sui moduli iniziali.
- `a870230` → remoto `4b8f004a`: geometria della nuvoletta limitata alle guide di ragioneria.
- `383183f` → remoto `f69bf7fb`: workflow browser e script, esplicitamente non collaudato in Chromium locale.

Un ulteriore commit QA distingue il briefing di lettura dai campi con selettori, dopo il fallimento CI reale.

Il branch remoto è pronto per revisione, **non** per un merge automatico. Il requisito prioritario S4 1a–1b è completato. La parte 1c, 2b e 2c è parzialmente completata; la parte 2a è stata analizzata e le attività fattibili sono state affrontate senza inventare la traccia mancante.

## 7. Verifica e completamento di Claude (20/12/2026)

- **Chromium (Actions run 50670097916): verde.** I due rossi di ChatGPT erano un difetto vero del telefono: barra in alto
  che non andava a capo (pagina larga 476 px su 390) e pannello con le parti fisse che schiacciavano il passo a 77 px,
  per cui «✓ Fatto» restava coperto. Ora sul telefono il pannello scorre tutto, la barra va a capo, la pagina lascia
  spazio sotto il pannello e il «🎯 ORA TOCCA A TE» sale in cima al foglio.
- **Nuvoletta ragioneria:** la regola «non coprire testi» la nascondeva quasi sempre (sulle schermate fitte non c'era
  mai un posto libero). Ora non copre mai la casella, i messaggi del tutor/esiti e il testo della scheda su cui si
  lavora; può coprire schede chiuse o già fatte. Il test browser ora pretende la nuvoletta (PC) o il riquadro in cima
  al pannello (telefono).
- **Audit guida luminosa** (`npm run test:audit-luce`, nuovo): S4 173 passi, Dicembre WMS 214, Ragioneria WMS 67
  (+ chiusura), sulle schermate vere fotografate durante i collaudi. Errori trovati e corretti: ~60 (ruolo nella
  barra mai illuminato; «Ore» finiva in «Ore di attrezzaggio»; testi descrittivi suggeriti in caselle data;
  «Rottama/Sblocca», CK24, OB08, MIGO, nota di credito G2, paghe dic. senza casella). Rimangono contati a parte i
  pulsanti della pistola RF che compaiono solo dopo una lettura. **Non ancora auditati:** guidato-dic-2026,
  completo-formas, riconciliazione-mastrini.
- **Solo online:** una modifica non confermata dal server per 20 s ferma la pagina; non si perde, si riprova da sola;
  con accesso scaduto chiede di rientrare. La copia locale resta solo come cache di transito (nessuna chiave
  cancellata, i dati in sospeso vengono caricati per primi alla pagina seguente).
- **Report S4 storici:** i lavori di maggio salvati con lo slotting a 3 trasferimenti si confrontano con i numeri di
  allora (3 · 22 m · 34 m), quelli nuovi con 1 · 52 m · 64 m.
- Restano dal §5: piano Firenze originale (serve la traccia), tempo per singolo caso di Firenze.
