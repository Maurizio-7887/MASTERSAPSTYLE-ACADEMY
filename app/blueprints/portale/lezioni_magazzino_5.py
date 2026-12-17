"""Programma comune e lezioni teoriche propedeutiche ai laboratori Magazzino 5.0.

Nessuna modifica ai dati ERP, agli identificativi delle guide o ai salvataggi.
"""
PROGRAMMA_UNICO = {
    "titolo": "Magazziniere 5.0 · UF 8, 9, 10, 11",
    "descrizione": "Un unico percorso: logistica operativa, contabilità di magazzino, inventari, sistemi informativi e tecnologie 5.0 (simulatori Smart Picking, Vision Control, Yard Management, magazzino automatico AS/RS, droni e robot AMR/AGV). Studia ogni argomento e passa al laboratorio collegato, senza perdere il tuo avanzamento.",
    "ordine": [
        "fondamenti", "ordini", "acquisti", "produzione", "flussi", "mappa",
        "rf", "spedizioni", "inventario", "valori", "chiusura", "qualita",
        "innovazione", "rfid", "regex", "drone", "robot", "control-tower",
    ],
}

# Ogni lezione condivide lo stesso schema delle lezioni ERP: testo, caso,
# procedura, verifica, competenza, sezioni, KPI ed errore da prevenire.
LEZIONI_5 = {
    "rfid": {
        "id": "rfid", "uf": "UF 10 / UF 11 · INT10",
        "titolo": "RFID e Smart Warehouse: riconoscere automaticamente le merci",
        "teoria": """RFID significa Radio Frequency Identification. Un tag contiene un chip e un'antenna; un lettore invia un segnale radio e riceve l'identificativo del tag. A differenza del codice a barre, il tag non deve essere necessariamente visibile all'operatore. Un tag passivo non ha batteria propria; un tag attivo dispone di una sorgente di energia. Non confondere l'identificativo del tag con l'articolo o la quantità: questi valori si ricavano dai dati associati nel WMS.

Un varco RFID comprende lettore, antenne e software che interpreta le letture. Può riconoscere più tag rapidamente mentre una pallettizzazione attraversa il varco; può però leggere due volte lo stesso tag, rilevare un pallet fuori corsia oppure non leggere un tag schermato da metallo o liquidi. Per questo la lettura grezza va filtrata, confrontata con il documento atteso e validata prima di registrare il movimento.""",
        "esempio": "Il DDT prevede tre pallet di transenne da 50 pezzi: A, B e C. Il lettore restituisce A, A, B e D. Abbiamo tre identificativi distinti, ma solo due corrispondono al DDT: C manca e D è inatteso. Non è lecito registrare automaticamente l'entrata di 150 pezzi; occorre una verifica fisica e documentale.",
        "operativo": "Apri INT10 dopo aver letto questa lezione; controlla i parametri e le letture del varco simulato; confronta gli identificativi distinti con il DDT atteso; indaga le differenze senza duplicare il movimento; completa il laboratorio e invia il lavoro al docente.",
        "quiz": "Un tag letto due volte rappresenta due pallet?|No, bisogna identificare e deduplicare la lettura del singolo pallet.\nUn tag valido dimostra che la merce è conforme?|No, conferma un'identità rilevata: qualità, quantità e documento vanno controllati.\nPerché il ferro può richiedere tag e installazioni specifiche?|Il metallo può alterare la propagazione radio; il sistema va provato nelle condizioni di lavoro reali.",
    },
    "regex": {
        "id": "regex", "uf": "UF 10 / UF 11 · INT11",
        "titolo": "REGEX, OCR e XML: dai documenti ai dati del magazzino",
        "teoria": r"""Una REGEX (espressione regolare) è una regola che cerca una sequenza di caratteri in un testo. Ad esempio \d{4} riconosce quattro cifre; \s+ riconosce uno o più spazi; ^ e $ delimitano rispettivamente l'inizio e la fine del testo o della riga, secondo le opzioni del motore. Una regola può estrarre il numero del DDT, ma non comprende il significato economico o la validità del documento.

Se il DDT è una scansione, l'OCR trasforma l'immagine in testo e può commettere errori (O al posto di 0). Su un documento digitale strutturato, come XML, si usano invece gli elementi dello schema, senza cercare visivamente parole e numeri. La validazione successiva controlla presenza, formato, coerenza con l'ordine e duplicati. Il software deve segnalare i casi incerti all'operatore, non inventare i dati mancanti.""",
        "esempio": r"Nel testo «DDT N. 0042 — Data 04/01/2027» la regola DDT\s+N\.\s*(\d+) estrae 0042. Il gruppo tra parentesi conserva le cifre, compreso lo zero iniziale. La lettura non prova che il DDT esista nell'ERP: bisogna controllare fornitore, anno, ordine e consegne già registrate.",
        "operativo": "Leggi un documento del laboratorio completo INT11; riconosci prima tipo e provenienza del documento; costruisci e prova una regola di estrazione; controlla il risultato su un formato diverso; confronta campi, totali e merce con l'ordine; segnala le anomalie e completa la prova.",
        "quiz": "REGEX significa comprendere il contenuto del documento?|No, riconosce configurazioni di caratteri.\nUn numero DDT estratto correttamente è sufficiente per caricare la merce?|No, servono controlli su ordine, fornitore, quantità e duplicati.\nChe strumento è preferibile per leggere una fattura XML strutturata?|Un parser XML che utilizza gli elementi e lo schema del documento.",
    },
    "drone": {
        "id": "drone", "uf": "UF 11",
        "titolo": "Droni indoor: inventario in quota e controllo delle ubicazioni",
        "teoria": """Un drone indoor è un mezzo aereo che può raggiungere livelli elevati delle scaffalature e acquisire immagini delle etichette. Telecamere, sensori e navigazione indoor gli permettono di osservare la posizione senza affidarsi necessariamente al GPS. La missione è una lista di corsie, campate e livelli da ispezionare, con condizioni di interruzione e rientro.

L'obiettivo non è far volare il drone più velocemente, ma raccogliere evidenze affidabili senza creare rischi. Il drone può leggere un codice visibile, ma non conta necessariamente i pezzi che si trovano dentro un imballo chiuso. L'inventario mette a confronto l'identità rilevata, l'ubicazione e l'eventuale conteggio con il WMS; un codice illeggibile è un dato non verificato, non uno zero. Le differenze devono passare attraverso una riconta e un'autorizzazione prima della rettifica.""",
        "esempio": "Lo scaffale 01-03-1 dovrebbe ospitare il pallet A. Il drone fotografa il pallet B; nello scaffale 01-03-2 l'etichetta non si legge. Il primo caso è una discrepanza di identità; il secondo è un esito incerto. L'addetto verifica entrambe le posizioni con un metodo sicuro e conserva l'evidenza della missione.",
        "operativo": "Apri il simulatore drone dopo la teoria; definisci l'area, il piano di ispezione e le condizioni di sospensione; verifica che il simulatore segnali la disponibilità e la sicurezza della missione; osserva le letture ottenute; confronta le evidenze con il WMS; completa il rapporto delle differenze senza forzare l'inventario.",
        "quiz": "Un codice illeggibile equivale a scaffale vuoto?|No, serve una verifica successiva.\nIl drone può conoscere sempre il contenuto di un pallet sigillato?|No, le etichette e le immagini non provano il contenuto interno.\nChi autorizza una rettifica inventariale?|La persona incaricata secondo la procedura aziendale, dopo i controlli previsti.",
    },
    "robot": {
        "id": "robot", "uf": "UF 11",
        "titolo": "AGV, AMR e gestione della flotta robotizzata",
        "teoria": """Un AGV (Automated Guided Vehicle) è un veicolo a guida automatica che tipicamente segue percorsi e riferimenti predisposti. Un AMR (Autonomous Mobile Robot) dispone di navigazione e pianificazione più dinamiche, all'interno di un ambiente configurato. La distinzione descrive approcci tipici, non tutte le capacità di un modello reale. Entrambi eseguono missioni di trasporto; il WMS genera le attività, mentre il sistema di gestione della flotta assegna il mezzo e coordina i percorsi.

La missione specifica origine, destinazione, tipo di unità di carico, peso, priorità e vincoli. L'assegnazione deve considerare capacità del mezzo, autonomia residua, disponibilità della corsia, compatibilità del carico e ricarica. Se una persona o un ostacolo occupa la zona, la priorità è la sicurezza: il mezzo si ferma o ripianifica secondo il sistema validato. Non si disattivano sensori o interblocchi per accelerare.""",
        "esempio": "Due mezzi sono disponibili: R1 può trasportare 500 kg e ha batteria al 25%; R2 può trasportare 800 kg e ha batteria al 70%. Un pallet pesa 650 kg. R1 è più vicino, ma non ha portata sufficiente. R2 è candidato solo dopo verifica degli altri vincoli; se il percorso è bloccato si sospende o si riassegna la missione.",
        "operativo": "Apri il simulatore robot dopo aver studiato AGV e AMR; leggi peso, destinazione e priorità della missione; seleziona un mezzo compatibile; gestisci ricarica, incroci e ostacoli secondo le regole del simulatore; verifica la conferma di consegna al WMS; confronta i tempi e gli errori con il risultato atteso.",
        "quiz": "Il robot più vicino è sempre il migliore?|No, deve rispettare portata, percorso, autonomia e priorità.\nUn ostacolo giustifica l'esclusione dei dispositivi di sicurezza?|No, la missione va gestita in sicurezza.\nQuando si aggiorna la posizione logica del pallet?|Dopo la conferma prevista dal sistema; non semplicemente quando si assegna la missione.",
    },
    "control-tower": {
        "id": "control-tower", "uf": "UF 10 / UF 11",
        "titolo": "Logistics Control Tower: pianificare tutto il flusso logistico",
        "teoria": """La Control Tower riunisce informazioni della catena logistica: ordini, appuntamenti camion, baie, ricevimento, capacità delle ubicazioni, rifornimento alla produzione, attività di picking, packing, etichette SSCC, spedizioni e inventario. Non sostituisce ERP e WMS: mette in relazione i dati e aiuta il responsabile a decidere prima che le criticità si traducano in ritardi.

Un piano è sostenibile quando rispetta vincoli di risorse e tempo. Una baia occupata non può ricevere contemporaneamente due camion; un carrello o un operatore non possono essere duplicati. Lo slotting sceglie ubicazioni coerenti con frequenza, dimensioni, peso e sicurezza. Per valutare i percorsi si misurano metri e minuti di viaggio, attese e congestione. Il confronto dei costi interni richiede unità omogenee: ore del personale, ore mezzo, distanza, energia e costo delle attese.""",
        "esempio": "Sono disponibili due baie per quattro appuntamenti da 60 minuti tra le 8 e le 10: capacità teorica 240 minuti-baia, carico 240 minuti-baia. Saturazione teorica 100%, senza margine per ritardi. Se una baia è indisponibile per 30 minuti, la capacità scende a 210 minuti: il piano richiede una riprogrammazione.",
        "operativo": "Riprendi l'esercitazione ERP in corso senza azzerarla; ricostruisci i flussi già registrati dagli ordini alle spedizioni; controlla disponibilità fisiche e compiti WMS; confronta richieste e risorse; individua una criticità e proponi una riprogrammazione motivata. Apri la Logistics Control Tower dal pulsante della lezione, imposta l'orizzonte di previsione, leggi la matrice delle saturazioni e confronta gli scenari what-if senza registrare movimentazioni.",
        "quiz": "Saturazione al 100% significa piano senza rischi?|No, non resta capacità per assorbire imprevisti.\nLo slotting migliore è sempre l'ubicazione più vicina?|No, conta anche capacità, accessibilità, sicurezza e frequenza.\nQual è lo scopo degli allarmi anticipati?|Intervenire prima che una criticità diventi un fermo o una mancata spedizione.",
    },
}

TEORIA_5 = {
    "rfid": {
        "ob": "Distinguere identificazione, lettura, validazione e registrazione della merce in un processo RFID.",
        "sections": [
            ("Tag, lettori e zona di lettura", "Il tag identifica un oggetto, il lettore acquisisce un evento, il software lo collega al pallet e alla sua anagrafica. La direzione del transito e la zona di lettura consentono di distinguere una possibile entrata da una possibile uscita. Una sequenza di letture non è ancora un movimento di magazzino: l'applicazione deve verificare quale processo è attivo."),
            ("Riconciliazione con DDT e ordine", "Il confronto deve avvenire tra insiemi di identificativi attesi e rilevati. Separare le corrispondenze, i mancanti, i duplicati e gli inattesi. Per ogni anomalia si verifica il pallet fisico; se il documento autorizza una consegna parziale, si registra solo quanto accertato e si lascia aperto il residuo secondo procedura."),
            ("Dal varco al WMS", "Una lettura validata può alimentare un evento di ricevimento, stoccaggio o spedizione. Occorre evitare che il medesimo passaggio produca due movimenti. Il sistema conserva identificativo, istante, zona, operazione e documento associato; il responsabile controlla le eccezioni e confronta le quantità logiche con quelle accertate."),
        ],
        "kpi": "Percentuale di tag letti correttamente, anomalie per transito, tempo medio di controllo, accuratezza del ricevimento.",
        "error": "Scambiare il numero di letture radio per numero di colli e caricare due volte lo stesso pallet.",
    },
    "regex": {
        "ob": "Estrarre campi da documenti simulati e distinguere dato riconosciuto, dato validato e dato registrato.",
        "sections": [
            ("Pattern e gruppi", "Una regola va costruita partendo da esempi rappresentativi. Si distinguono caratteri letterali e simboli speciali; un gruppo cattura soltanto il campo utile. Per verificare la robustezza occorre provare maiuscole, spazi, zeri iniziali, documenti con campi mancanti e più corrispondenze, controllando anche i falsi positivi."),
            ("OCR, testo digitale e XML", "Il testo di una scansione può essere incompleto o errato; è necessario mantenere il collegamento al documento originale per il controllo umano. Anche un PDF digitale può estrarre le colonne in ordine inatteso. Un XML strutturato si legge attraverso i suoi elementi: si verificano schema, campi obbligatori e coerenza applicativa."),
            ("Controlli e cassetta documenti", "Una volta estratti numero, data, fornitore e righe, si confrontano con anagrafiche, ordini e registrazioni già esistenti. Si normalizzano le date e gli importi senza perdere il testo originario. I casi incerti vengono sospesi per revisione; solo un esito validato prosegue nel processo previsto dal gestionale."),
        ],
        "kpi": "Campi estratti correttamente su campi attesi, documenti da rivedere, duplicati intercettati, tempo medio di lavorazione.",
        "error": "Usare una corrispondenza testuale come autorizzazione automatica alla registrazione o interpretare una mancata lettura come importo zero.",
    },
    "drone": {
        "ob": "Progettare una missione inventariale didattica e interpretare le evidenze raccolte senza rettifiche arbitrarie.",
        "sections": [
            ("Pianificazione di una missione", "Si selezionano ubicazioni e obiettivi, si verifica la disponibilità dell'area e si definiscono le condizioni che richiedono la sospensione. Nel simulatore si osservano autonomia dichiarata, ostacoli e qualità della lettura. In azienda un'operazione reale richiede valutazione dei rischi, attrezzature adeguate, personale formato e procedure del sito."),
            ("Dal rilievo all'evidenza", "Ogni osservazione deve essere collegata a una posizione e, quando disponibile, a un codice identificativo. Un'immagine sfocata, una posizione non raggiunta e un pallet diverso dall'atteso sono tre esiti distinti. Il sistema non deve trasformare un dato mancante in una quantità certa: conserva l'esito e chiede una verifica."),
            ("Riconciliazione con inventario", "Si confronta il rilievo con la fotografia logica del WMS nello stesso momento di riferimento. Se la merce si è spostata durante la missione, occorre considerare i movimenti intervenuti. Il responsabile decide le ricontate, documenta le cause e autorizza le eventuali differenze secondo le regole della procedura."),
        ],
        "kpi": "Ubicazioni osservate su quelle pianificate, letture interpretabili, tempo di missione, anomalie confermate.",
        "error": "Deducere una mancanza di merce da una sola immagine incerta o continuare una missione che deve essere sospesa.",
    },
    "robot": {
        "ob": "Assegnare una missione compatibile, gestire le priorità e interpretare le conferme verso il WMS.",
        "sections": [
            ("Missione, portata e compatibilità", "Prima dell'assegnazione si escludono i mezzi che non supportano il peso, le dimensioni, la presa o il tipo di percorso. Tra quelli compatibili si confrontano arrivo stimato, autonomia, eventuali missioni in coda e priorità della destinazione. L'assegnazione più rapida non è necessariamente la più efficiente."),
            ("Percorsi, conflitti e batterie", "La flotta condivide aree di transito, punti di attesa e postazioni di carica. Una programmazione efficace evita di inviare molti mezzi nello stesso spazio o di consumare tutta la disponibilità contemporaneamente. I percorsi reali devono rispettare la configurazione validata dell'impianto e le regole di sicurezza."),
            ("Chiusura della missione e gestione eccezioni", "Il WMS deve distinguere missioni richieste, accettate, in corso, completate e sospese. La conferma è collegata al movimento effettivamente terminato, non al semplice comando inviato. In caso di guasto si verifica dove si trova il carico, si gestisce la missione secondo procedura e si evita di assegnare due trasporti concorrenti."),
        ],
        "kpi": "Missioni concluse nei tempi, tempo di attesa, chilometri a vuoto, disponibilità della flotta, missioni sospese.",
        "error": "Assegnare un mezzo incompatibile o confermare una consegna non avvenuta.",
    },
    "control-tower": {
        "ob": "Leggere la pianificazione integrata, riconoscere saturazioni e proporre azioni prima di un ritardo.",
        "sections": [
            ("Piano, capacità e vincoli", "Per ogni processo si confrontano carico previsto e capacità disponibile nella stessa unità e finestra temporale. Si valutano baie, persone, carrelli, posti pallet e linee. Il piano deve mostrare i vincoli effettivi: non si risolve una saturazione spostando attività su una risorsa già prenotata."),
            ("Percorsi, slotting e costo interno", "Si confrontano tragitti consentiti considerando distanze, tempi di servizio e passaggi a vuoto. Un articolo ad alta rotazione può beneficiare di un'ubicazione più accessibile, compatibilmente con peso e capacità. Il costo del processo include il tempo totale delle risorse e le attese, non soltanto i metri percorsi."),
            ("KPI, previsioni ed eccezioni", "Un cruscotto misura lo stato corrente; una previsione usa ordini aperti, tempi attesi, risorse e vincoli per stimare ciò che potrebbe accadere. Un allarme deve indicare motivo, intervallo critico, attività coinvolte e possibile decisione. Dopo la decisione si confrontano piano, consuntivo e cause di scostamento."),
        ],
        "kpi": "Saturazione baie, ritardi per fascia oraria, occupazione posti pallet, produttività picking, puntualità spedizioni e costo per unità movimentata.",
        "error": "Confondere la previsione con un fatto accaduto o pianificare oltre la capacità senza un piano di recupero.",
    },
}
