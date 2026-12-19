# CONSEGNA A CLAUDE — BLOCCO 2 / GENNAIO MAGAZZINIERE 5.0

## Ramo separato per l'assemblaggio

**`feature/warehouse-5-january-v2-operational`**

Deriva dal ramo `feature/warehouse-5-decision-lab-claude`, e ne contiene **tutte le funzioni del primo blocco** più le modifiche di questo secondo blocco. Non fare merge su `main` prima di aver integrato e collaudato i moduli.

## Sviluppato in questo secondo blocco

### 1) Quarantaquattro schede guida operative con controlli sulle registrazioni

`app/blueprints/guida/static/esercizi/magazziniere-5-v2-operazioni.js`

- 44 schede con indicazioni di modulo, schermata, attività e verifica `fatto(h)`.
- 30 schede hanno **un validatore sullo stato ERP/WMS** (qualità, resi 122, FEFO, conto lavoro 541/543, reintegro, TMS/POD, cross-docking ecc.). **L'esistenza del validatore non equivale ancora a un test end-to-end delle relative funzioni**.
- 14 schede sono **intenzionalmente bloccate** perché mancano i registri effettivi o vanno verificati: sicurezza, inventari ciclici, EPAL, CMR/ADR.
- Nessuna scheda è completata solo da un click; un passo senza prova non viene dichiarato eseguito.
- Il modulo è caricato *soltanto se incluso esplicitamente*; **non modifica l'esercizio storico** `magazziniere-5.js` e non cambia `window.MSA_ESERCIZIO`.
- **`readyForActivation: false`** resta obbligatorio fino all'integrazione dei dati e dei controlli mancanti.

### 2) Protezione server-side per la continuità Dicembre → Gennaio

`app/blueprints/warehouse5/january_v2_activation.py`

- API `GET /api/warehouse5/january-v2/eligibility` **in sola lettura**: valuta completamento di Dicembre, eventuale avvio del vecchio Gennaio, esistenza di stato ERP e WMS; restituisce motivo e fingerprint dei dati, non le giacenze.
- API `POST /api/warehouse5/january-v2/activate` **volutamente bloccata**, anche se viene configurata la variabile `MASTER_WAREHOUSE_JAN_V2_ENABLE`. È necessaria l'integrazione transazionale e il collaudo prima di attivarla.
- L'assegnazione futura della versione deve essere persistente, idempotente, transazionale e immutabile per le allieve già in corso; la chiave è `w5-january-v2-<utente_id>` nella tabella Impostazione.
- L'esercizio originario di Gennaio va protetto: la sola presenza di progressi storici validi vieta la migrazione automatica.

**La funzione di continuità attuale NON copia i saldi di dicembre in un nuovo esercizio, NON avvia gennaio e NON genera scorte fittizie.** I dati reali sono conservati nel medesimo `StatoLavoro` `erp-ft`. Per completare il ponte occorre definire con test come far ripartire gennaio sullo stato finale di dicembre senza applicare il preset `logistica` che azzera l'azienda.

### 3) Collaudi GitHub

- `tests/warehouse5-january-v2.test.js`: sintassi, 44 schede, isolamento, assenza di spunte fittizie, fixture con movimenti 122/541, qualità, FEFO, POD, cross-docking e blocchi di sicurezza.
- `tests/test_warehouse5_january_v2_activation.py`: nove test sul versionamento, esclusione delle allieve già in Gennaio, completamento Dicembre, giacenze presenti, WMS attivo, fingerprint ERP e accessi.
- `.github/workflows/warehouse5-january-v2.yml`: controlli Node 22 e Python 3.12 nel ramo; verifica la compatibilità sintattica con il vecchio Gennaio.

## Interventi che Claude DEVE ancora eseguire

1. **Saldi reali**: confermare l'oggetto `StatoLavoro` dopo Dicembre; non reinizializzare l'azienda con il preset Gennaio. Prova di idempotenza, materiale/lotti/ubicazioni/ordini identici all'istante di transizione.
2. **Versione 2 guidata**: creare un nuovo esercizio `magazziniere-5-v2` completo con i passi preesistenti e i 44 nuovi passi nelle date operative corrette (non tutti in coda), integrato in `_pannello.html`, `config_guida`, `guida_autorizzata` e nel controllo server di avanzamento. Conservare separatamente il progresso per titolo e versione.
3. **Validazione non falsificabile**: i `fatto(h)` sul browser aiutano Virgilio, ma NON sono sufficienti per certificare al server operazioni reali. Realizzare attestazioni lato server legate ai movimenti dello stato ERP autorevole, senza accettare `auto`/titoli dal client come prova ufficiale.
4. **Rivedere i 30 validatori** rispetto ai veri dati salvati: documenti FI/IM, struttura `contoLavoro.stock`, lotti ed etichette, cross-dock e TMS. Alcune verifiche di esempio sono volutamente generiche; rafforzare il riferimento all'ordine, alla data e al lotto del passo, per evitare che una registrazione precedente completi erroneamente un nuovo passo.
5. **Sviluppare i 14 registri/adapter mancanti**, con mutazioni idempotenti e autorizzazioni: checklist sicurezza, ledger EPAL, conte cicliche, CMR e cenni ADR. Mai sostituire una prova reale con una spunta manuale.
6. **Separare ruoli operativi**, autorizzazioni, audit dei responsabili e finale esame da 100 punti con un laboratorio transazionale vero. Il primo blocco valuta solo decisioni simulate.
7. **Integrare Virgilio** con pulsante esatto, dati da inserire, conseguenze ERP, causa dell'errore e correzione senza cancellare o ripetere movimenti già eseguiti.
8. **Test di carico/restart PostgreSQL**, isolamento tra allieve e rollback; la produzione Railway usa `DATABASE_URL` come da applicazione esistente.
9. **Sbloccare l'attivazione solo alla fine**, in una PR separata dopo test e approvazione.

## Numeri realistici

Il manifesto prevede 44 nuovi passi. La guida di gennaio esistente **nello ZIP analizzato** conta 83 definizioni: **83 + 44 = 127**, non 126. Ricalcolare il numero dal repository finale perché altre modifiche potrebbero cambiare il totale. I 22 scenari / 72 decisioni del primo blocco sono un ambiente aggiuntivo, NON 72 movimenti di magazzino.

## Rischi specifici da non ignorare

- Il reso 122 non è una rottamazione: DDT e RF devono precedere lo scarico.
- Conto lavoro 541 invia presso terzista, 543 consuma componenti; niente doppio decremento.
- FEFO richiede gestione dei lotti scaduti e delle scadenze non documentate.
- POD non è un'uscita 601; il reclamo deve collegarsi a POD e DDT.
- EPAL sono bancali a rendere, non giacenza degli articoli.
- Qualità QA11 e merce in quarantena non devono essere bypassate.
- Un allarme di sicurezza blocca sempre il passaggio, anche se la parte logistica è completa.

**Non modificare la versione attiva per le allieve e non fare deploy di questo ramo prima dell'assemblaggio.**

## Integrazione aggiuntiva: registro EPAL sullo stato ERP

È stato aggiunto anche `app/blueprints/erp_spedizione/static/epal-logica.js`, che implementa `window.W5_EPAL` con `uscita`, `rientro`, `saldo`, `confermaSaldo` e `contestazione`. L'adapter legge/scrive nel medesimo `SD4.N.S.sped` ERP, con invocazione `salva()`, gestione delle duplicazioni, controllo del DDT appartenente alla consegna del vettore, bilancio usciti-rientrati e rollback in caso di errore.

**Da assemblare ancora:** caricare lo script nelle pagine di spedizione con ordine di dipendenze corretto, aggiungere maschere HTML/azioni e autorizzazioni per il controllo interscambio. Le 4 schede EPAL della guida rimangono bloccate finché la UI e i collaudi integrati non rendono le funzioni realmente eseguibili.

Test: `tests/warehouse5-epal.test.js`, in GitHub Actions. Il registro EPAL non cambia le giacenze commerciali degli articoli.
