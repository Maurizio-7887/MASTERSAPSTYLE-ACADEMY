# Warehouse & Logistics 5.0 — ramo `upgrade-warehouse-future-5`

Simulatori didattici sulle tecnologie avanzate di magazzino per il corso **Magazzino avanzato di Pistoia** (Ferro & Transenne Srl).
Questa cartella è **isolata**: non modifica `app/`, i motori contabili e logistici, i dati degli allievi, l'autenticazione né le funzionalità del magazzino tradizionale (resi, scarti, rottamazioni, picking, storni, trasferimenti, inventari, controllo qualità) su cui lavora l'altro gruppo.

**Stato: prima consegna da approvare — MASTER DRONE WMS (HTML autonomo).** Nessuna integrazione nel gestionale prima dell'approvazione del docente. Nessun merge in `main`.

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
| 2 | MASTER ROBOT WMS — AMR e AGV | Da sviluppare dopo l'approvazione del n. 1 |
| 3 | MASTER AUTOMATED STORAGE — AS/RS | Da sviluppare |
| 4 | MASTER SMART PICKING — pick/put-to-light, voice | Da sviluppare |
| 5 | MASTER VISION CONTROL | Da sviluppare |
| 6 | MASTER YARD MANAGEMENT | Da sviluppare |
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

## 8. Funzionalità completate e mancanti

**Completate e collaudate (MASTER DRONE WMS):** tutte le voci del capitolo 3 dell'incarico — mappa multilivello, drone animato, centrale missioni, batteria e autonomia, stazione di ricarica, telemetria, letture barcode/QR/UdC con attendibilità, registro immagini, stato ubicazioni, anomalie, confronto fisico/WMS, report; selezione aree, pianificazione, sicurezza, priorità, avvio, monitoraggio, ostacoli e aree interdette, letture mancanti o inattendibili, interruzione e riprogrammazione, richiamo, analisi differenze, verifica fisica, approvazione, report; errori realistici (etichette illeggibili, pallet mancanti, ubicazioni errate, batteria insufficiente, perdita di comunicazione, ostacoli, operatori).

**Non ancora realizzate:** simulatori 2–9 del blueprint; integrazione nel gestionale (blueprint `wf5_droni`, tabella risultati, accesso dal percorso Pistoia); manuale illustrato in formato impaginato (le schermate di `collaudo/` sono pronte per illustrarlo); pull request (in attesa di autorizzazione alla pubblicazione del ramo).
