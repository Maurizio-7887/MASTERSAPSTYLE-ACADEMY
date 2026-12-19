"""Warehouse 5.0 Decision Lab — deterministic scenarios, server-verified actions.

Independent of ERP: simulated decisions NEVER write to real stock, accounting,
shipping or production. Claude can integrate adapters after independent tests.
All student decisions are validated on the server; the correct answer is never
included in the client-side scenario payload.
"""
from copy import deepcopy
from hashlib import sha256
from secrets import token_hex

VERSION = "w5-decision-v1"
SCENARIOS = []

def add(code, name, category, brief, steps):
    SCENARIOS.append({"id": code, "title": name, "category": category,
                      "brief": brief, "steps": steps})

def step(prompt, correct, wrong1, wrong2, why, effect=None, critical=False):
    """Options: (id, label). Wrong options are deliberate and evaluated."""
    return {"prompt": prompt,
            "options": [{"id": str(i), "label": t} for i, t in
                        [correct, wrong1, wrong2]],
            "correct": str(correct[0]), "why": why, "effect": effect or {},
            "critical": critical}

add("turno", "Pianificare il turno", "Control Tower",
    "35 ordini, 8 urgenti, tre baie su quattro disponibili, un carrellista assente.",
    [
     step("Quale operazione esegui prima?", ("a","Valuto priorità, scadenze e risorse disponibili"), ("b","Assegno tutto al carrellista presente"), ("c","Spedisco in ordine alfabetico"),
          "Un piano realistico combina servizio, capacità e sicurezza.",{"service":3}),
     step("La baia 4 è fuori servizio. Come gestisci gli slot?", ("a","Riassegno le finestre alle tre baie funzionanti"), ("b","Uso comunque la baia guasta"), ("c","Annullò tutti gli arrivi"),
          "Le baie indisponibili devono essere escluse dalla pianificazione.",{"risk":-2},True),
     step("Un camion prioritario rischia il ritardo. Che cosa registri?", ("a","Nuovo ETA, priorità approvata e comunicazione a spedizioni"), ("b","Cancello la prenotazione senza traccia"), ("c","Segno consegnato per chiudere il KPI"),
          "Ogni ripianificazione deve essere tracciata e comunicata.",{"service":2})
    ])
add("emergenze", "Gestire imprevisti", "Control Tower",
    "Un fornitore ritarda, il picking urgente è già iniziato e un operatore è assente.",
    [
     step("Arrivo fornitore posticipato: prima azione?", ("a","Ricalcolo disponibilità e ordini coinvolti"), ("b","Creo giacenza inesistente"), ("c","Ignoro la notizia"),
          "La promessa al cliente deve basarsi su stock e arrivi realistici.",{"accuracy":3}),
     step("L'operatore assegnato è assente. Come procedi?", ("a","Ridistribuisco attività a personale abilitato"), ("b","Affido il carrello a chiunque"), ("c","Lascio gli ordini senza responsabile"),
          "Le abilitazioni e i limiti di turno sono vincoli.",{"risk":-2},True),
     step("Dopo la riprogrammazione, come chiudi il turno?", ("a","Consegna attività aperte, scostamenti e motivazioni"), ("b","Elimino gli allarmi non risolti"), ("c","Confermo tutti i lavori come finiti"),
          "Il passaggio di consegne deve essere verificabile.",{"service":2})
    ])
add("erp-wms-mes", "Riconciliare ERP, WMS e MES", "Digitalizzazione",
    "Il MES dichiara 100 pezzi; il WMS ne registra 82; l'ERP ne considera 100 disponibili.",
    [
     step("Qual è il primo controllo?", ("a","Blocco la disponibilità incerta e verifico registrazioni e ubicazioni"), ("b","Raddoppio la merce nel WMS"), ("c","Fatturo comunque 100 pezzi"),
          "I tre sistemi devono essere riconciliati con documenti e movimenti.",{"accuracy":5}),
     step("Trovi 18 pezzi in quarantena. Che fai?", ("a","Collego i 18 al blocco qualità e correggo l'ATP senza inventare stock"), ("b","Li vendo come liberi"), ("c","Cancello i movimenti"),
          "Merce presente non significa merce liberamente prelevabile.",{"risk":-2},True),
     step("Quale evidenza prepari per il responsabile?", ("a","Report differenze MES–WMS–ERP, causali e proposta firmabile"), ("b","Una rettifica senza motivazione"), ("c","Un'e-mail senza riferimenti"),
          "Una rettifica che impatta i conti richiede approvazione.",{"accuracy":3})
    ])
add("mrp", "MRP e disponibilità futura", "Pianificazione",
    "Stock 100, fabbisogno confermato 180, arrivo affidabile 50 tra sette giorni.",
    [
     step("Quanta disponibilità residua prima dei nuovi ordini?", ("a","Riconosco un deficit di 30 pezzi"), ("b","Considero 150 pezzi liberi"), ("c","Sottraggo solo gli ordini urgenti"),
          "100 + 50 − 180 = −30; i tempi di consegna restano da verificare.",{"accuracy":3}),
     step("Il fornitore comunica un lead time doppio: cosa aggiorni?", ("a","Data prevista e piano di copertura"), ("b","Solo il costo standard"), ("c","La giacenza fisica"),
          "La disponibilità futura dipende dal tempo, non solo dalla quantità.",{"service":2}),
     step("L'AI propone 500 pezzi, ma il prodotto sarà dismesso: decidi?", ("a","Rifiuto il suggerimento e documento la copertura minima"), ("b","Ordino 500 senza controllo"), ("c","Lascio il suggerimento in approvazione automatica"),
          "L'AI è un supporto decisionale, non una fonte di autorizzazione.",{"cost":-80})
    ])
add("picking", "Ottimizzare il picking", "Operazioni",
    "Ordini multiriga distribuiti in tre corsie; due urgenze richiedono uscita oggi.",
    [
     step("Quale piano scegli?", ("a","Wave per scadenza con raggruppamento per zona"), ("b","Ordine alfabetico dei clienti"), ("c","Ogni operatore percorre tutte le corsie"),
          "Ridurre percorsi senza perdere il controllo degli ordini.",{"time":-12}),
     step("Una ubicazione è vuota: quale attività apri?", ("a","Reintegro dalla riserva con movimento tracciato"), ("b","Prelevo da un pallet senza registrare"), ("c","Rinvio ogni ordine"),
          "I reintegri devono mantenere la quadratura WMS.",{"accuracy":2}),
     step("Come misuri il beneficio?", ("a","Confronto righe/ora, distanza e errori prima/dopo"), ("b","Conto soltanto gli ordini stampati"), ("c","Guardo il numero di dipendenti"),
          "Il miglioramento deve essere misurabile.",{"time":-5})
    ])
add("amr", "Supervisionare AMR e AGV", "Automazione",
    "L'AMR-04 si blocca in un corridoio con pedoni mentre trasporta un pallet.",
    [
     step("Come reagisci all'allarme?", ("a","Metto in sicurezza l'area e seguo la procedura del costruttore"), ("b","Spingo il robot a mano nel corridoio"), ("c","Disattivo gli scanner di sicurezza"),
          "Un allarme è un vincolo di sicurezza, non un ostacolo da aggirare.",{"risk":-4},True),
     step("La missione urgente deve continuare. Che fai?", ("a","Assegno un robot alternativo e verifico portata e percorso"), ("b","Forzo la missione sul robot guasto"), ("c","Cancello il collo dal WMS"),
          "La missione si sposta, mantenendo identificazione e tracciabilità.",{"service":2}),
     step("Quale ticket apri?", ("a","Codice AMR, allarme, posizione, foto e orario"), ("b","Solo 'non funziona'"), ("c","Nessun ticket se il pallet arriva"),
          "La manutenzione richiede dati utilizzabili.",{"accuracy":2})
    ])
add("asrs", "Supervisionare AS/RS e WCS", "Automazione",
    "Trasloelevatore in allarme, pallet fuori sagoma e missione di prelievo prioritaria.",
    [
     step("Il pallet supera la sagoma: come lo gestisci?", ("a","Lo rifiuto e apro non conformità"), ("b","Disattivo il sensore"), ("c","Lo mando a cella più piccola"),
          "Sagoma e portata sono condizioni di sicurezza.",{"risk":-3},True),
     step("Per il guasto del trasloelevatore?", ("a","Isolo secondo procedure autorizzate e avviso manutenzione"), ("b","Entro nella zona automatica senza permesso"), ("c","Azzerò l'allarme ripetutamente"),
          "Intervento tecnico solo da personale autorizzato.",{"risk":-4},True),
     step("Come gestisci l'ordine in attesa?", ("a","Ricalcolo ATP e segnalo l'ETA aggiornato"), ("b","Confermo il prelievo mai eseguito"), ("c","Cambio il codice articolo"),
          "Lo stato dell'ordine deve riflettere la realtà.",{"service":2})
    ])
add("manutenzione", "Manutenzione di primo livello", "Sicurezza",
    "Il carrello mostra spia anomala prima del turno.",
    [
     step("Qual è la prima decisione?", ("a","Fermo il mezzo, segnalo e registro il preuso"), ("b","Ignoro la spia"), ("c","Disattivo l'indicatore"),
          "Un mezzo non sicuro non entra in servizio.",{"risk":-3},True),
     step("L'intervento richiede una riparazione elettrica:", ("a","Escalation al personale abilitato"), ("b","Smonto il quadro"), ("c","Chiedo al collega senza formazione"),
          "I controlli operativi non autorizzano riparazioni tecniche.",{"risk":-2},True),
     step("Il mezzo torna disponibile. Cosa controlli?", ("a","Chiusura ticket, esito autorizzato e nuova assegnazione"), ("b","Lo rimetto in servizio senza evidenza"), ("c","Elimino la segnalazione originale"),
          "Serve una prova di ripristino.",{"accuracy":2})
    ])
add("digital-twin", "Riprogettare il layout", "Digital Twin",
    "Gli articoli A ad alta rotazione sono in fondo al magazzino.",
    [
     step("Come valuti l'ipotesi di spostamento?", ("a","Simulo percorsi, vincoli e portata senza toccare la realtà"), ("b","Sposto tutto senza piano"), ("c","Ottimizzo solo per altezza scaffale"),
          "Il digital twin consente di confrontare scenari a rischio controllato.",{"time":-6}),
     step("Lo spostamento riduce i tempi ma supera la portata:", ("a","Scarto il layout non sicuro"), ("b","Lo approvo perché è veloce"), ("c","Ometto il limite dal rapporto"),
          "La sicurezza ha priorità sui KPI.",{"risk":-4},True),
     step("Come dimostri l'efficacia del layout?", ("a","Confronto tempi, percorrenze, saturazione e rischi"), ("b","Mostro solo un render 3D"), ("c","Misuro soltanto il numero di scaffali"),
          "Il risultato è un miglioramento quantitativo.",{"time":-5})
    ])
add("ai-data", "Decisioni con AI e dati", "Intelligenza artificiale",
    "L'algoritmo prevede un picco di domanda; lo storico include una promozione non ripetibile.",
    [
     step("Quale verifica fai?", ("a","Controllo qualità, contesto e stagionalità dei dati"), ("b","Accetto la previsione senza verifica"), ("c","Cancello lo storico"),
          "Un modello può imparare effetti non ripetibili.",{"accuracy":3}),
     step("Il sistema suggerisce acquistare articoli obsoleti:", ("a","Confronto ordini certi, ciclo di vita e copertura"), ("b","Acquisto il massimo suggerito"), ("c","Nascondo la scadenza del prodotto"),
          "L'esperto deve motivare la revisione del suggerimento.",{"cost":-120}),
     step("Come documenti la scelta?", ("a","Salvo dati, motivazione, revisore ed esito"), ("b","Solo un voto all'AI"), ("c","Nessuna evidenza"),
          "Le decisioni AI devono essere spiegabili.",{"accuracy":2})
    ])
add("costi", "Controllo economico logistico", "Controllo di gestione",
    "Spedizione urgente: vettore dedicato 180 €, standard 65 € con un giorno di ritardo.",
    [
     step("Che cosa confronti?", ("a","Penali, servizio promesso, costo e alternative"), ("b","Solo il prezzo minimo"), ("c","Solo la preferenza del vettore"),
          "Il costo di trasporto è un elemento del costo totale.",{"cost":-15}),
     step("Penale certa 300 € per il ritardo: cosa proponi?", ("a","Dedicato 180 €, con autorizzazione prevista"), ("b","Standard 65 € senza avvisare"), ("c","Dichiaro consegnato un ordine non spedito"),
          "Il dedicato costa meno della penale certa, ma va autorizzato.",{"service":4,"cost":-180}),
     step("Come misuri il costo logistico?", ("a","Costo per riga, spedizione e non qualità"), ("b","Solo costo di acquisto"), ("c","Solo salario mensile"),
          "I KPI vanno collegati all'attività.",{"accuracy":2})
    ])
add("lean", "Lean Logistics e 5 Perché", "Miglioramento",
    "Errore ripetuto nella preparazione dello stesso articolo.",
    [
     step("Come inizi la diagnosi?", ("a","Raccolgo dati dei casi, processi e condizioni operative"), ("b","Cerco un colpevole"), ("c","Nascondo gli errori"),
          "L'analisi delle cause viene prima della soluzione.",{"accuracy":2}),
     step("Trovi etichette simili su ubicazioni vicine:", ("a","Propongo codifica visiva e verifica anti-scambio"), ("b","Aumento il ritmo dei prelievi"), ("c","Elimino il doppio controllo"),
          "Le contromisure devono affrontare la causa.",{"risk":-1}),
     step("Come controlli che la modifica funzioni?", ("a","Misuro errori pre/post e rivaluto dopo un periodo"), ("b","Chiudo il caso senza verifica"), ("c","Misuro solo la velocità"),
          "Senza follow-up non c'è miglioramento continuo.",{"accuracy":3})
    ])
add("richiamo", "Richiamo lotti e tracciabilità", "Qualità",
    "Una colata di acciaio difettosa è stata usata per produzione e spedizioni.",
    [
     step("Qual è la prima azione?", ("a","Blocco gli stock identificati dal lotto e avvio la genealogia"), ("b","Blocco qualsiasi articolo presente"), ("c","Lascio disponibili i lotti in attesa"),
          "Il richiamo deve essere puntuale ma prudente.",{"risk":-4},True),
     step("Come trovi i clienti coinvolti?", ("a","Traccio lotto → produzione → SSCC/DDT → destinatari"), ("b","Invio mail a tutti senza identificare i lotti"), ("c","Consulto soltanto l'ultimo ordine"),
          "La tracciabilità end-to-end collega eventi e documenti.",{"accuracy":5}),
     step("Chi decide lo sblocco?", ("a","Qualità/responsabile autorizzato con evidenza"), ("b","L'operatore che ha trovato il difetto"), ("c","Il sistema automaticamente dopo 24 ore"),
          "Le responsabilità non si aggirano.",{"risk":-3},True)
    ])
add("cyber", "Resilienza e cybersecurity", "Continuità operativa",
    "Terminale RF sospetto e disallineamento ERP/WMS durante una spedizione.",
    [
     step("Arriva una richiesta di credenziali via messaggio:", ("a","Non condivido credenziali, segnalo il tentativo"), ("b","Invio la password per non fermare il turno"), ("c","Uso l'account di un collega"),
          "Identità individuali e segnalazioni sono obbligatorie.",{"risk":-3},True),
     step("Il WMS non risponde. Cosa fai?", ("a","Attivo la procedura di continuità autorizzata"), ("b","Registro doppie uscite senza controllo"), ("c","Spedisco senza identificativi"),
          "Le procedure di emergenza devono preservare la catena documentale.",{"accuracy":3}),
     step("Dopo il ripristino:", ("a","Riconcilio movimenti, duplicati e documenti"), ("b","Ricarico ogni movimento due volte"), ("c","Ignoro le differenze"),
          "Una riconciliazione post-incidente è necessaria.",{"accuracy":4})
    ])
add("sostenibilita", "Sostenibilità logistica", "ESG",
    "Due spedizioni compatibili occupano metà del camion ciascuna.",
    [
     step("Come riduci i viaggi inutili?", ("a","Verifico consolidamento nel rispetto di tempi e compatibilità"), ("b","Spedisco due camion semi-vuoti"), ("c","Unisco merci incompatibili"),
          "La sostenibilità non supera vincoli ADR e sicurezza.",{"cost":-40}),
     step("Come gestisci gli EPAL a rendere?", ("a","Registro usciti, rientrati e saldo per vettore"), ("b","Li considero merce venduta"), ("c","Non registro i rientri"),
          "Il saldo pallet è una responsabilità tracciabile.",{"accuracy":3}),
     step("Quali indicatori misuri?", ("a","Saturazione, viaggi, imballi e scarti"), ("b","Solo costo dei pallet"), ("c","Solo numero di colli"),
          "Gli indicatori sostenibili sono misurabili.",{"time":-2})
    ])
add("ruoli", "Responsabilità, autorizzazioni e handover", "Governance",
    "Rettifica inventariale rilevante e richiesta di chiusura immediata del turno.",
    [
     step("Un operatore trova 18 pezzi mancanti:", ("a","Conservo evidenze e propongo rettifica al responsabile"), ("b","Rettifico senza autorizzazione"), ("c","Ignoro la differenza"),
          "Le soglie autorizzative distinguono esecuzione e approvazione.",{"accuracy":3}),
     step("Chi approva la propria rettifica?", ("a","Una seconda persona abilitata"), ("b","L'autore stesso"), ("c","Qualsiasi operatore"),
          "La separazione dei compiti è una misura di controllo.",{"risk":-3},True),
     step("Cosa consegni al turno successivo?", ("a","Registro attività aperte, criticità, decisioni e destinatari"), ("b","Nessuna nota se il turno è finito"), ("c","Solo il conteggio dei pallet"),
          "Un passaggio di consegne affidabile evita errori ripetuti.",{"service":2})
    ])
# Integrated missions: four decisions each, intended for autonomous application.
add("missione-a", "Missione A — Turno sotto pressione", "Missione integrata",
    "Due camion, 35 ordini, baia fuori uso, carrellista assente, 8 ordini urgenti.",
    [
     step("Quale cruscotto controlli per primo?", ("a","Priorità ordini, risorse e vincoli di baia"), ("b","Solo numero camion"), ("c","Solo costo trasporto"), "Una decisione integra più dati.",{"accuracy":1}),
     step("Chi autorizzi sul carrello?", ("a","Operatore abilitato e disponibile"), ("b","Primo operatore libero anche non abilitato"), ("c","Personale esterno senza verifica"), "La qualifica resta obbligatoria.",{"risk":-3},True),
     step("Come gestisci gli arrivi?", ("a","Riassegno slot e comunico nuovi ETA"), ("b","Lascio camion in coda senza informazione"), ("c","Segno già scaricati"), "Le baie devono seguire un piano realistico.",{"service":3}),
     step("Quale report lasci al capoturno?", ("a","Ordini evasi e non evasi, scelte, responsabilità"), ("b","Solo orario fine turno"), ("c","Nessun report"), "Gli scostamenti si documentano.",{"accuracy":2})
    ])
add("missione-b", "Missione B — AMR fermo, linea a rischio", "Missione integrata",
    "AMR bloccato in area pedoni; una linea produttiva attende componenti.",
    [
     step("Prima decisione:", ("a","Isolo la zona secondo procedura"), ("b","Sblocco i sensori"), ("c","Sposto il robot manualmente"), "La sicurezza prevale.",{"risk":-3},True),
     step("La linea resta senza materiale:", ("a","Verifico stock e percorso alternativo"), ("b","Creo un trasferimento fittizio"), ("c","Segno missione riuscita"), "Mai creare movimenti inesistenti.",{"accuracy":2}),
     step("L'alternativa richiede un operatore:", ("a","Scelgo risorsa e attrezzatura abilitate"), ("b","Usiamo chiunque sia presente"), ("c","Lascio passare gli autisti esterni"), "Le risorse devono essere idonee.",{"risk":-2},True),
     step("Dopo la consegna:", ("a","Riconcilio missioni WCS/WMS e ticket"), ("b","Elimino l'allarme"), ("c","Nessun controllo"), "Le code e i movimenti devono quadrare.",{"accuracy":3})
    ])
add("missione-c", "Missione C — Differenza inventariale", "Missione integrata",
    "ERP 100, WMS 82, produzione richiede 90, ordine cliente 20.",
    [
     step("Come tratti l'ATP?", ("a","Sospendo la disponibilità incerta"), ("b","Prometto 120 pezzi"), ("c","Creo 38 pezzi"), "ATP richiede stock realmente libero.",{"accuracy":3}),
     step("Dove cerchi i 18 mancanti?", ("a","Movimenti, quarantena, ubicazioni e log interfacce"), ("b","Solo nei documenti fiscali"), ("c","Solo nella fattura"), "La causa può dipendere da più sistemi.",{"accuracy":3}),
     step("I 18 risultano in quarantena:", ("a","Allineo gli stati e preservo il blocco"), ("b","Li considero spedibili"), ("c","Li cancello"), "Bloccato non equivale a libero.",{"risk":-3},True),
     step("La rettifica:", ("a","Va proposta e approvata con evidenze"), ("b","Si esegue a intuito"), ("c","Si affida all'AI senza controllo"), "Separazione responsabilità.",{"accuracy":2})
    ])
add("missione-d", "Missione D — L'AI vuole acquistare troppo", "Missione integrata",
    "Proposta automatica 500 unità, materiale in uscita di catalogo, fornitore con lead time 14 giorni.",
    [
     step("Prima verifica:", ("a","Ordini confermati, consumo reale e obsolescenza"), ("b","Fiducia cieca all'AI"), ("c","Cancello la previsione"), "La previsione può essere distorta.",{"accuracy":2}),
     step("Quale rischio prevale?", ("a","Obsolescenza e immobilizzo di capitale"), ("b","Solo mancanza di scaffali"), ("c","Solo prezzo dell'energia"), "L'eccesso di stock costa.",{"cost":-80}),
     step("Come agisci?", ("a","Propongo acquisto minimo motivato, soggetto ad autorizzazione"), ("b","Ordino le 500 unità subito"), ("c","Sospendo ogni ordine senza analisi"), "Un suggerimento AI non autorizza un ordine.",{"accuracy":2}),
     step("Come mantieni traccia?", ("a","Motivazione, dati usati e approvatore"), ("b","Solo messaggio orale"), ("c","Nessun audit"), "L'audit è parte del processo.",{"accuracy":2})
    ])
add("missione-e", "Missione E — Layout e digital twin", "Missione integrata",
    "Nuovo layout riduce percorsi del 20%, ma alcune celle superano il carico ammesso.",
    [
     step("Che cosa simuli?", ("a","Percorsi, saturazione, ingombri e portate"), ("b","Solo numero scaffali"), ("c","Solo colori delle corsie"), "La simulazione deve usare vincoli reali.",{"time":-5}),
     step("Come tratti la cella sovraccarica?", ("a","Escludo la soluzione e riprogetto"), ("b","Applico il layout per il risparmio"), ("c","Rimuovo l'indicazione di portata"), "La portata non è negoziabile.",{"risk":-3},True),
     step("La proposta valida riduce i percorsi dell'11%:", ("a","Confronto il baseline e documentò l'11%"), ("b","Dichiaro il 20% ipotetico"), ("c","Non misuro nulla"), "Si misura il risultato validato.",{"time":-10}),
     step("Come rendi il cambiamento sicuro?", ("a","Piano trasferimenti e aggiornamento ubicazioni WMS"), ("b","Sposto senza registrazioni"), ("c","Elimino codici precedenti senza tracciabilità"), "I trasferimenti devono essere rintracciabili.",{"accuracy":3})
    ])
add("missione-f", "Missione F — Richiamo urgente", "Missione integrata",
    "Una colata difettosa è in scaffale, in produzione, in transito e presso clienti.",
    [
     step("Cosa blocchi immediatamente?", ("a","Solo lotti e materiali coinvolti, con tracciabilità"), ("b","Ogni materiale dell'azienda"), ("c","Niente finché non arriva il cliente"), "Blocco proporzionato e rigoroso.",{"risk":-4},True),
     step("Quale catena ricostruisci?", ("a","Colata → semilavorato → prodotto → SSCC/DDT"), ("b","Solo cliente finale"), ("c","Solo ordine acquisto"), "Il richiamo attraversa ERP, WMS e MES.",{"accuracy":4}),
     step("Le merci in viaggio?", ("a","Avviso responsabile e vettore, verifico procedure di fermo"), ("b","Segno tutte consegnate"), ("c","Cancello i DDT"), "Il transito va gestito documentando i contatti.",{"service":3}),
     step("Chi può sbloccare?", ("a","Qualità autorizzata dopo verifica e documentazione"), ("b","Primo magazziniere libero"), ("c","AI al superamento soglia"), "Servono evidenze e autorizzazioni.",{"risk":-3},True)
    ])

INDEX = {x["id"]: x for x in SCENARIOS}

def create_state(baseline=None):
    """A new independent profile. Snapshot is read-only and never mutates ERP."""
    return {"schema": VERSION, "cursor": 0, "step": 0, "attempts": 0,
            "completed": [], "answers": [], "critical_errors": 0,
            "points": 0, "nonce": token_hex(16), "kpis": {"service": 70, "accuracy": 85, "risk": 10,
                                  "cost": 600, "time": 100},
            "baseline": baseline or {"source": "not_available"},
            "last_event": None}

def current(state):
    if state["cursor"] >= len(SCENARIOS):
        return None, None
    mission = SCENARIOS[state["cursor"]]
    return mission, mission["steps"][state["step"]]

def _choice_token(state, mission_id, step_index, option_id):
    return sha256((state["nonce"] + ":" + mission_id + ":" + str(step_index) + ":" + option_id).encode()).hexdigest()[:20]


def status(state, include_audit=False):
    mission, stage = current(state)
    data = {"schema": VERSION,
            "progress": {"missions": len(state["completed"]), "total_missions": len(SCENARIOS),
                         "completed_steps": sum(len(INDEX[k]["steps"]) for k in state["completed"]) + state["step"],
                         "total_steps": sum(len(x["steps"]) for x in SCENARIOS)},
            "score": round(state["points"] / max(1, sum(len(x["steps"]) for x in SCENARIOS) * 10) * 100, 1),
            "critical_errors": state["critical_errors"], "kpis": state["kpis"],
            "baseline": state.get("baseline"),
            "current": None if mission is None else {
                "id": mission["id"], "title": mission["title"], "category": mission["category"],
                "brief": mission["brief"], "step": state["step"] + 1,
                "steps": len(mission["steps"]), "prompt": stage["prompt"],
                "options": sorted([{"id": _choice_token(state, mission["id"], state["step"], opt["id"]),
                                    "label": opt["label"]} for opt in stage["options"]],
                                   key=lambda opt: opt["id"])},
            "finished": mission is None, "last_event": state.get("last_event")}
    if include_audit:
        data["audit"] = deepcopy(state["answers"])
    return data

def answer(state, mission_id, option_id):
    """Server checks the actual current step; never trusts client-supplied scores."""
    if state.get("schema") != VERSION:
        raise ValueError("Versione del percorso non compatibile")
    mission, stage = current(state)
    if mission is None:
        raise ValueError("Percorso già completato")
    if mission_id != mission["id"]:
        raise ValueError("Missione non corrente: recupera lo stato prima di proseguire")
    allowed = {_choice_token(state, mission_id, state["step"], o["id"]): o["id"] for o in stage["options"]}
    if option_id not in allowed:
        raise ValueError("Scelta non prevista per questa fase")
    correct = allowed[option_id] == stage["correct"]
    attempts = state["attempts"] + 1
    entry = {"mission": mission_id, "step": state["step"], "choice": allowed[option_id],
             "correct": correct, "why": stage["why"] if not correct else ""}
    state["answers"].append(entry)
    state["answers"] = state["answers"][-250:]
    if correct:
        state["points"] += max(2, 10 - (attempts - 1) * 3)
        for key, delta in stage["effect"].items():
            state["kpis"][key] += delta
        state["step"] += 1
        state["attempts"] = 0
        if state["step"] == len(mission["steps"]):
            state["completed"].append(mission_id)
            state["cursor"] += 1
            state["step"] = 0
    else:
        state["attempts"] = attempts
        if stage["critical"]:
            state["critical_errors"] += 1
    state["last_event"] = {"ok": correct, "why": stage["why"],
                           "message": "Scelta corretta, operazione simulata registrata." if correct
                                      else "Scelta non corretta: nessuna operazione eseguita; correggi la decisione.",
                           "phase": "CONTROLLO → PASSAGGIO" if correct else "CORREZIONE"}
    return status(state)

def final_report(state):
    snap=status(state, include_audit=True)
    total=snap["progress"]["total_steps"]
    completed=snap["progress"]["completed_steps"]
    snap["assessment"] = {
        "complete": completed == total,
        "score_100": snap["score"],
        "passed": completed == total and snap["score"] >= 75 and state["critical_errors"] == 0,
        "reason": "Superamento richiede almeno 75/100, tutte le decisioni e nessun errore critico di sicurezza.",
        "scope": "Simulazione didattica decisionale, non certificazione professionale né movimento ERP."
    }
    return snap
