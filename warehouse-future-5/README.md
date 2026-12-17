# Warehouse & Logistics 5.0 — ramo `upgrade-warehouse-future-5`

Simulatori didattici sulle tecnologie avanzate di magazzino per il corso **Magazzino avanzato di Pistoia** (Ferro & Transenne Srl).
Questa cartella è **isolata**: non modifica `app/`, i motori contabili e logistici, i dati degli allievi, l'autenticazione né le funzionalità del magazzino tradizionale (resi, scarti, rottamazioni, picking, storni, trasferimenti, inventari, controllo qualità) su cui lavora l'altro gruppo.

**Stato: MASTER DRONE WMS e MASTER ROBOT WMS consegnati, collaudati e pubblicati sul portale per i corsi di magazzino (Pistoia e Firenze), su richiesta del docente.** 
### Pubblicazione sul portale (approvata dal docente il 16/12/2026)
- Modulo nuovo e separato `app/blueprints/warehouse5/`: pagina **`/<versione>/magazzino-5-0`** con i due simulatori (`/drone`, `/robot`). Nessuna scrittura sul database.
- Accesso: utenti autenticati; gli allievi solo se hanno il corso `magazzino-pistoia` o `magazzino-firenze` (altrimenti 403). Il docente vede tutto.
- Progressi salvati nel browser **per utente** (la chiave di salvataggio include il nome utente: niente sovrapposizioni sui PC dell'aula). Consegna al docente con «Esporta risultati JSON» o «Scarica relazione».
- Collegamenti: riquadro «🚀 Magazzino 5.0» nella pagina delle lezioni di magazzino (Pistoia e Firenze) e pulsante nella barra del corso dentro l'ERP. Modifiche ai file esistenti: 2 righe in `app/__init__.py`, 1 riga in `lezioni_magazzino.html`, 1 riga in `laboratori/base.html`.
- Test: `python3 -m tests.test_warehouse5` (indice, simulatori, salvataggio per utente, link, accesso negato agli altri corsi). Superati anche `test_rotte`, `test_uf9_laboratorio`, `test_magazzino_lezioni`, `test_tre_accessi_corsi`, `test_magazziniere`, `test_docente_magazzino_isolato`, `npm run test:laboratori`, `test:magazziniere`, `test:dicembre-magazzino`.
- Da fare: salvataggio dei risultati sul server (tabella nuova, solo aggiunta) per vederli dal pannello docente.

### Virgilio passo passo
A destra, in entrambi i simulatori: **percorso** delle fasi (fatte ✓, attuale ➜), **cosa stiamo facendo** in parole semplici con il riquadro **nel lavoro reale**, **hai appena fatto** (esito dell'ultima azione, con l'errore spiegato), **ora fai questo** con i passi numerati (menu, campo con contorno dorato, valore o scelta), **perché**, **cosa succede dopo**, **attenzione agli errori**, **parole da sapere**. Si parte confermando la lettura dell'incarico. Collaudo: `tests/guida_drone.py` e `tests/collaudo_robot.py` percorrono le esercitazioni seguendo **solo** Virgilio (100/100 in tutte e quattro, contorno dorato presente a ogni passo).


---

## 1. Analisi tecnica del gestionale esistente (sintesi)

| Elemento | Dove | Rilevanza per i nuovi simulatori |
|---|---|---|
| Applicazione Flask, 51 blueprint `erp_*` e di servizio | `app/blueprints/` | Ogni simulatore integrato diventerà un blueprint **nuovo** (`wf5_*`), senza toccare `erp_magazzino`, `erp_inventario`, `erp_spedizione`. |
| Laboratori con pagina base, sottobarra corso, tutor laterale | `app/templates/laboratori/base.html`, `app/static/js/erp/tutor-laterale.js`, `app/static/css/tutor-laterale.css` | Stile e contorno dorato (`#e5a319`) ripresi nel simulatore; il tutor Virgilio usa la stessa logica «evidenzia il campo». |
| Corso Pistoia 80 ore = esercizio `magazziniere-5` | `app/esercizi.py`, `app/accesso.py`, `app/laboratori.py` | Durata ufficiale **non modificata**. Le 40 ore indicative del Master 5.0 restano da validare. |
| Stile grafico (shell `#18354b`, blu `#24658f`, verde `#107E3E`) | `app/static/css/fiori.css` | Ripreso, senza marchi di produttori ERP. |
| Test di regressione Node/Python | `tests/`, `package.json` | Il collaudo del drone è separato (`warehouse-future-5/tests/`) e non entra in `npm test` finché non approvato. |

## 2. Blueprint dei simulatori

| # | Simulatore | Stato |
|---|---|---|
| 1 | **MASTER DRONE WMS** — inventario con droni indoor | **Consegnato, collaudato, da approvare** |
| 2 | **MASTER ROBOT WMS** — flotta AMR e AGV | **Consegnato, collaudato, da approvare** |
| 3 | **MASTER AS/RS (AUTOMATED STORAGE)** — magazzino automatico a traslo | **Consegnato e collaudato** (priorità 4) |
| 4 | **MASTER SMART PICKING** — pick-to-light, put-to-light, voice | **Consegnato e collaudato** (priorità 1 dei restanti) |
| 5 | **MASTER VISION CONTROL** | **Consegnato e collaudato** (priorità 2) |
| 6 | **MASTER YARD MANAGEMENT** | **Consegnato e collaudato** (priorità 3) |
| 7 | MASTER DIGITAL TWIN WAREHOUSE | Da sviluppare |
| 8 | Laboratorio IoT, manutenzione predittiva e sicurezza | Da sviluppare |
| 9 | Missione finale integrata | Da sviluppare (richiede 1–8) |

Architettura comune: un file HTML autonomo per simulatore, con motore separato dall'interfaccia (funzioni pure su uno stato JSON), tutor Virgilio calcolato dallo stato reale, valutazione su 100 punti con criteri espliciti, salvataggio in un archivio proprio del browser (`localStorage`, chiave `MASTER_DRONE_WMS_v1`), esportazione JSON con interfaccia verso ERP/WMS.

## 3. MASTER DRONE WMS — manuale operativo

Aprire `master_drone_wms.html` con un browser moderno: nessuna installazione, nessuna rete, nessuna API a pagamento.

**Layout a tre colonne:** a sinistra il menu delle operazioni, al centro l'ambiente interattivo, a destra Virgilio.

### Schermate
1. **Incarico** — scelta dell'esercitazione, dati completi della missione, regole e criteri di valutazione.
2. **Pianificazione** — corsie da inventariare, corsia prioritaria, geofence delle aree interdette, stima di durata, distanza ed energia.
3. **Controlli pre-volo** — batteria (missione + riserva 20%), geofence, avviso operatori, collegamento, stazione, illuminazione; ricarica; decollo.
4. **Centrale missione** — pianta con corsie, campate e tre livelli; drone animato; prospetto della scaffalatura; telemetria (stato, batteria, autonomia, altitudine, velocità, posizione, collegamento, temperatura, avanzamento, distanza); comandi Pausa / Riprendi / Interrompi e richiama / Ricarica / Riprogramma; gestione degli eventi.
5. **Registro letture** — per ogni ubicazione: tipo di codice, UdC letta, articolo, stima della quantità, attendibilità dell'identificazione e della stima, immagine dimostrativa, note, esito.
6. **Riconciliazione** — confronto giacenza WMS / rilevazione; azioni: conferma (solo se conforme), rileggi con drone, verifica fisica; dopo il conteggio: nessuna rettifica, rettifica (base conteggio o stima), trasferimento di ubicazione, ristampa etichetta.
7. **Approvazione** — invio al responsabile (Sig. Bartolini), esiti per riga con motivo del rifiuto, proposte per il gestionale con valore al costo standard. **Nessuna scrittura contabile automatica.**
8. **Report finale** — KPI, valutazione per criteri, tempi, errori.

### Pulsanti della barra
Salva · Controlla (stato e punteggio parziale) · Test (collaudo automatico su copie separate) · Suggerimento (−1 punto di autonomia) · Azzera esercizio e rifallo da zero · Scarica relazione (HTML) · Esporta risultati JSON · Stampa report.

### Principi didattici implementati
- La lettura del codice identifica la UdC, **non** la quantità: la quantità del drone è una stima con un proprio grado di attendibilità (soglia 70%, tolleranza ±5%).
- Una riga non conforme non si può confermare; nessuna proposta senza conteggio fisico; una rettifica sulla stima viene respinta.
- Nessuna differenza diventa movimento senza approvazione; dopo l'approvazione si producono solo **proposte** (`registrata: false`).
- Sono accettate sequenze alternative corrette: ricaricare oppure dividere la missione; attendere, saltare e riprogrammare oppure sorvolare un ostacolo; rileggere oppure contare a mano una lettura dubbia.
- Le immagini sono dimostrative e generate dal simulatore: **non è un sistema reale di riconoscimento delle immagini**.

## 4. Esercitazioni guidate

**Esercitazione 1 — Corsia A (12 ubicazioni).** Batteria 90%. Anomalie: A-02-3 lettura non attendibile per riflesso (si risolve rileggendo); A-04-1 stima 24 contro WMS 30, conteggio fisico 26 → rettifica di −4 pezzi di TR-200 (−154,00 € al costo standard di 38,50 €).

**Esercitazione 2 — Corsie A, B, C (36 ubicazioni).** Priorità corsia B; campata C-04 interdetta; batteria 58% (insufficiente: va ricaricata o il piano va diviso).
Eventi in volo: operatore in corsia B, transpallet in corsia C, perdita di comunicazione; batteria sotto riserva se l'allievo spreca energia.
Anomalie: A-02-3 riflesso; A-03-2 pallet mancante (rettifica −48 BS-PIE); B-02-1/B-02-3 UdC scambiate (trasferimento); B-03-1 UdC presente non a sistema, registrata in C-02-1 (trasferimento su entrambe); B-04-2 stima 48, WMS 60, conteggio 50 (rettifica −10 su conteggio); C-01-2 etichetta illeggibile (ristampa); C-04-1/2/3 conteggio manuale.

## 5. Correttore automatico — criteri (100 punti)

| Area | Criterio | Punti |
|---|---|---|
| Pianificazione | Copertura delle ubicazioni richieste · priorità coerente · geofence al primo decollo | 5 + 5 + 5 |
| Sicurezza | Decolli senza tentativi bloccati (−4 ciascuno) · avviso operatori · nessun comando non sicuro (−3 ciascuno) | 8 + 6 + 6 |
| Eventi in volo | Decisioni corrette al primo tentativo (−5 se rientro critico per batteria) | 20 |
| Qualità letture | Ubicazioni rilevate · letture non attendibili rilette o contate | 6 + 4 |
| Riconciliazione | Anomalie classificate correttamente · accuratezza (−1 per proposta respinta, −0,5 per conteggio superfluo) | 16 + 4 |
| Chiusura | Approvazione · report conclusivo | 6 + 4 |
| Autonomia | −1 per suggerimento | 5 |

Registrati inoltre: sequenza delle operazioni, errori, tentativi (decolli bloccati, invii all'approvazione), suggerimenti, modalità del tutor, tempo trascorso e tempo di attività effettiva, tempo simulato.

## 6. Collaudo — risultati effettivi (Chromium headless)

`python3 tests/collaudo_drone.py` (richiede Playwright per Python) esegue i percorsi con **clic reali** sull'interfaccia e salva schermate e `collaudo/risultati_collaudo.json`.

| Percorso | Punteggio | Note |
|---|---|---|
| Esercitazione 1, percorso corretto | **100/100** | 1 proposta, valore −154,00 € |
| Esercitazione 2, percorso corretto | **100/100** | 7 proposte (2 rettifiche, 4 trasferimenti, 1 ristampa), valore −855,40 € |
| Esercitazione 2 con errori voluti | **70/100** | 6 errori registrati: decollo senza controlli, comando non sicuro con operatore, comandi ripetuti senza collegamento, conferma di riga non conforme, trasferimento incoerente, rettifica sulla stima; dopo la correzione approvazione ottenuta |

Pulsanti: Salva, Controlla, Test, Suggerimento, Azzera, Scarica relazione, Esporta JSON, Stampa report, ripresa dopo ricarica della pagina, operazione duplicata ignorata, contorno dorato presente — **tutti superati**. Nessun errore JavaScript.
Collaudo interno (pulsante Test): **17/17** verifiche superate.

## 7. Interfaccia di integrazione con ERP e WMS (proposta, non attiva)

L'esportazione JSON contiene il blocco `interfaccia_erp`:

```json
{
  "tipo": "PROPOSTE_RETTIFICA_INVENTARIO",
  "versione": "1.0",
  "origine": "MASTER DRONE WMS",
  "stato_approvazione": "approvata",
  "approvatore": "Responsabile di magazzino",
  "registrazione_automatica": false,
  "righe": [
    {"ubicazione": "B-04-2", "tipo": "Rettifica inventariale negativa", "articolo": "TR-200",
     "quantita": -10, "costo_standard": 38.5, "valore": -385.0,
     "stato": "Approvata — da registrare a cura dell'amministrazione", "registrata": false}
  ]
}
```

Integrazione prevista dopo l'approvazione: nuovo blueprint `app/blueprints/wf5_droni/` che serve la pagina e riceve il JSON in una **tabella nuova** (es. `wf5_risultati`, solo aggiunta, nessuna modifica distruttiva). Le righe restano proposte: la registrazione nel libro giornale o nei movimenti WMS avviene solo con un'azione esplicita dell'utente abilitato, mai in automatico.

## 8. MASTER ROBOT WMS — manuale operativo

File: `master_robot_wms.html` (autonomo, nessuna installazione). Archivio separato: chiave `MASTER_ROBOT_WMS_v1`.

**Schermate:** Incarico (dati completi di flotta, missioni, differenze AGV/AMR, criteri) · Flotta (stato, batteria, coda, ricarica, fuori servizio, attivazione riserva) · Missioni (assegnazione al robot, ordine di coda ▲▼, robot compatibili) · Centrale operativa (mappa dinamica con nastro AGV e corsie AMR, robot animati, tratti bloccati, eventi, avvio/pausa/chiusura turno) · Produttività (missioni/ora, distanze, energia, saturazione, attese, confronto AGV/AMR, dettaglio per robot) · Report di turno.

**Differenze operative riprodotte**

| | AGV | AMR |
|---|---|---|
| Navigazione | solo sul nastro magnetico; davanti a un blocco **attende** | libera; davanti a un blocco **ricalcola il percorso** |
| Portata | 1.200 kg, stoccaggio e prelievo in quota (8 s per livello) | 600 kg, solo a terra |
| Velocità / consumo | 1,0 m/s · 0,05–0,07% al metro | 1,5 m/s · 0,035–0,045% al metro |
| Destinazioni | tutte tranne Linea 1 Taglio e area sosta | tutte |

**Funzionalità:** missioni di trasporto (ricevimento → scaffalatura, scaffalatura → spedizione, approvvigionamento delle 3 linee produttive, linea → spedizione); prelievo e deposito con tempi di manipolazione; priorità (Bassa, Media, Alta, Urgente) e scadenze; gestione flotta con controllo di compatibilità; percorsi alternativi; congestione; ostacoli e operatori con arresto di sicurezza e riarmo solo dopo conferma umana; ricarica con 2 stazioni e riserva obbligatoria del 15%; batteria esaurita con traino; guasto e sostituzione con robot di riserva; nuova missione urgente durante il turno; monitoraggio della produttività.

**Esercitazione 1** — 6 missioni, nessun evento: compatibilità (M01 a 950 kg al 3° livello solo AGV; M02 alla Linea 1 solo AMR) e batterie (AMR-03 al 18% va ricaricato).
**Esercitazione 2** — 11 missioni e 4 eventi: operatore all'incrocio della scaffalatura B (40 s), guasto all'AMR più carico di lavoro (90 s), congestione verso la rampa 2 (110 s), pallet caduto sul nastro AGV (170 s); missione urgente M11 «Linea 2 ferma» a 150 s, da portare in testa alla coda.

**Correttore (100 punti):** Assegnazione 25 (compatibilità 10, priorità Alta/Urgente in tempo 10, distanza rispetto al piano di riferimento calcolato dal simulatore 5) · Sicurezza 25 (decisioni sicure 15, batterie 10) · Eventi 20 (fermo flotta = 0,5) · Flotta 10 (guasto gestito 5, missioni sospese riassegnate entro 90 s 5) · Completamento 15 (missioni 10, puntualità 5) · Autonomia 5.

**Interfaccia WMS (proposta, non attiva):** blocco `interfaccia_wms` del JSON, tipo `CONFERME_MISSIONI_TRASPORTO`, `movimenti_automatici: false`; ogni riga resta «Da confermare nel WMS».

**Collaudo (Chromium, clic reali; il percorso pulito segue solo le indicazioni di Virgilio e verifica a ogni passo il contorno dorato):**

| Percorso | Punteggio |
|---|---|
| Esercitazione 1, guidata da Virgilio | **100/100** |
| Esercitazione 2, guidata da Virgilio | **100/100** |
| Esercitazione 2 con errori voluti | **72/100** — 3 errori registrati (robot incompatibile, esclusione dello scanner, riavvio del robot guasto) più il fermo dell'intera flotta in congestione (mezzo punto) |

Pulsanti: Salva, Controlla, Test, Suggerimento, Scarica relazione, Esporta JSON, Stampa report, Ripresa dopo ricarica pagina, Azzera e rifai, Assegnazione incompatibile bloccata — tutti superati. Test interno: 16/16. Nessun errore JavaScript.
Comando: `python3 tests/collaudo_robot.py` (risultati e schermate in `collaudo/robot/`).

## 10. MASTER SMART PICKING — sintesi

File `master_smart_picking.html` (autonomo; archivio `MASTER_SMART_PICKING_v1`). Testo da studiare: `app/blueprints/warehouse5/templates/warehouse5/studio_picking.html`.

- **Pick-to-Light** (ordine O-101): luci e display sulle 24 ubicazioni, conferma con il pulsante della luce, percorso misurato dalla testata e confrontato con il più corto, rilevazione di ubicazioni sbagliate e quantità errate, mancanza da segnalare.
- **Put-to-Light** (4 clienti): scansione dell'articolo, contenitori accesi con la quantità, chiusura completo/incompleto, merce danneggiata con priorità all'ordine urgente.
- **Voice Picking** (ordine O-201): sintesi vocale del browser oppure modalità testuale, cifra di controllo sull'etichetta, comandi RIPETI / MANCA / SALTA.
- **Confronto**: righe, tempo, righe/ora, errori, eccezioni e metri per le tre tecnologie e per la lista cartacea (modello), più 3 domande sulla tecnologia giusta.
- **Valutazione 100**: pick-to-light 25, put-to-light 25, voice 25, confronto 15, report 5, autonomia 5.
- **Collaudo** (Chromium, clic reali seguendo solo Virgilio): Es. 1 = 100/100, Es. 2 = 100/100, Es. 2 con errori voluti = 87/100 (5 errori registrati); pulsanti 10/10; test interno 18/18; contorno dorato presente a ogni passo; nessun errore JavaScript. Comando: `python3 tests/collaudo_picking.py`.

## 11. MASTER VISION CONTROL — sintesi

File `master_vision_control.html` (archivio `MASTER_VISION_CONTROL_v1`); testo da studiare `studio_vision.html`. Simulazione dichiarata: misure, immagini e attendibilità sono generate dal programma, nessun servizio esterno.

- **Linea**: lettore codici (SSCC e confronto con il WMS, duplicati), bilancia dinamica (±2%, minimo 0,5 kg), misuratore dimensioni (±10 mm), telecamera con attendibilità (soglia 80%); decisioni conforme / deviazione con motivo / controllo umano.
- **Anomalie** (Es. 2): peso, dimensioni, etichetta illeggibile, collo non corrispondente all'ordine, imballo danneggiato (rilevato dalla telecamera o dal controllo umano), SSCC duplicato; due casi a visione incerta.
- **Registro NC** con azione correttiva per motivo; **corrispondenza colli–DDT**: emetti, emetti in parziale con numero colli e peso misurato dei conformi, trattieni (cliente senza parziali). Collegato alla prova UF 9 (scheda ③ della mappa).
- **Valutazione 100**: decisioni sui colli 40, controllo umano 10, azioni correttive 15, colli–DDT 20, report 5, nessun errore 5, autonomia 5.
- **Collaudo** (clic reali seguendo solo Virgilio): Es. 1 = 100/100, Es. 2 = 100/100, Es. 2 con errori voluti = 78/100; pulsanti 9/9; test interno 17/17; contorno dorato presente a ogni passo; nessun errore JavaScript. Comando: `python3 tests/collaudo_vision.py`.

## 12. MASTER YARD MANAGEMENT — sintesi

File `master_yard_management.html` (archivio `MASTER_YARD_MANAGEMENT_v1`); testo da studiare `studio_yard.html`. Orologio a eventi dalle 07:00: avanza solo con «Avanza».

- **Agenda**: 5 baie (2 rampe ricevimento, 2 rampe spedizione, baia furgoni) con compatibilità operazione/mezzo e controllo delle sovrapposizioni (durata + 15 min di margine); grafico dell'agenda e dell'occupazione reale.
- **Gate**: ingresso / trattenere (riferimento ordine d'acquisto mancante, arrivo dopo 20 min) / respingere; corriere non prenotato; arrivo in anticipo.
- **Code e baie**: chiamata in baia compatibile e libera, divieto di occupare una baia prenotata entro 20 min per un camion puntuale; ritardo oltre 30 min da riprogrammare.
- **Controlli**: scarico con conteggio colli e accettazione con riserva (33 su 34), carico verificato con consegna del DDT; uscita che libera la baia.
- **KPI**: attesa media, permanenza media e massima, puntualità, saturazione per baia, riserve.
- **Valutazione 100**: agenda 20, gate 20, baie e code 15, ritardi 10, carico/scarico 15, chiusura 15, autonomia 5.
- **Collaudo** (clic reali seguendo solo Virgilio): Es. 1 = 100/100, Es. 2 = 100/100, Es. 2 con errori voluti = 78/100; pulsanti 9/9; test interno 15/15; contorno dorato presente a ogni passo; nessun errore JavaScript. Comando: `python3 tests/collaudo_yard.py`.

## 13. MASTER AS/RS — sintesi

File `master_asrs.html` (archivio `MASTER_ASRS_v1`); testo da studiare `studio_asrs.html`. Impianto virtuale a due corridoi (A, B), un traslo per corridoio, 6 colonne × 4 livelli (48 celle). Nessun comando verso macchine reali.

- **Controllo sagoma**: altezza ≤ 1,80 m, sbordo ≤ 3 cm, peso ≤ 1.000 kg, bancale integro, SSCC leggibile, quantità confermata al ricevimento (l'SSCC non identifica la quantità); scarto con motivo verso la baia di rifacimento.
- **Allocazione**: cella libera, altezza (livello 1 alto 1,80 m), portata (livelli 3–4 max 600 kg), classe ABC per colonne, distribuzione dell'articolo sui due corridoi contro il rischio guasto; cella più vicina tra le valide.
- **Prelievo FIFO** solo da corridoi in automatico, con deroga registrata quando il lotto più vecchio è nel corridoio fermo.
- **Sicurezza**: Es. 2 guasto del traslo B (fuori servizio, non reset né ingresso), Es. 1 ispezione programmata del traslo A; procedura LOTO in 7 passi con pulsanti in ordine sparso.
- **KPI**: scarti, missioni, ciclo medio, missioni per corridoio, saturazione celle, deroghe FIFO. Interfaccia WMS in JSON con `movimenti_automatici: false`.
- **Valutazione 100**: ingresso 25, stoccaggio 25, prelievo 20, sicurezza 15, chiusura 10, autonomia 5.
- **Collaudo** (clic reali seguendo solo Virgilio): Es. 1 = 100/100, Es. 2 = 100/100, Es. 2 con 5 errori voluti = 75/100; pulsanti 9/9; test interno 19/19; contorno dorato presente a ogni passo; nessun errore JavaScript. Comando: `python3 tests/collaudo_asrs.py`.

## 9. Funzionalità completate e mancanti

**Completate e collaudate (MASTER DRONE WMS):** tutte le voci del capitolo 3 dell'incarico — mappa multilivello, drone animato, centrale missioni, batteria e autonomia, stazione di ricarica, telemetria, letture barcode/QR/UdC con attendibilità, registro immagini, stato ubicazioni, anomalie, confronto fisico/WMS, report; selezione aree, pianificazione, sicurezza, priorità, avvio, monitoraggio, ostacoli e aree interdette, letture mancanti o inattendibili, interruzione e riprogrammazione, richiamo, analisi differenze, verifica fisica, approvazione, report; errori realistici (etichette illeggibili, pallet mancanti, ubicazioni errate, batteria insufficiente, perdita di comunicazione, ostacoli, operatori).

**Completate e collaudate (MASTER ROBOT WMS):** tutte le voci del capitolo 4 dell'incarico (vedi sezione 8).

**Non ancora realizzate:** simulatori 3–9 del blueprint; integrazione nel gestionale (blueprint `wf5_droni`, tabella risultati, accesso dal percorso Pistoia); manuale illustrato in formato impaginato (le schermate di `collaudo/` sono pronte per illustrarlo); pull request (in attesa di autorizzazione alla pubblicazione del ramo).
