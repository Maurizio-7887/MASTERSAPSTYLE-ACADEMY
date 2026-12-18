"""Programma comune e lezioni teoriche propedeutiche ai laboratori Magazzino 5.0.

Nessuna modifica ai dati ERP, agli identificativi delle guide o ai salvataggi.
"""
PROGRAMMA_UNICO = {
    "titolo": "Magazziniere 5.0 · UF 8, 9, 10, 11",
    "descrizione": "Un unico percorso: logistica operativa, contabilità di magazzino, inventari, sistemi informativi e tecnologie 5.0 (simulatori Smart Picking, Vision Control, Yard Management, magazzino automatico AS/RS, droni e robot AMR/AGV). Studia ogni argomento e passa al laboratorio collegato, senza perdere il tuo avanzamento.",
    "ordine": [
        "fondamenti", "ordini", "acquisti", "produzione", "flussi", "mappa",
        "rf", "spedizioni", "inventario", "valori", "chiusura", "qualita",
        "innovazione", "picking", "vision", "yard", "asrs", "rfid", "regex", "drone", "robot", "control-tower", "sop",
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


# Le tecnologie hanno una lezione autonoma nell'indice comune. Il manuale
# integrale viene renderizzato nello stesso articolo, prima della verifica.
_NUOVE_LEZIONI = [
    (
        "picking", "Smart Picking: prelievo con luci, voce e smistamento",
        "Il picking è il prelievo della quantità richiesta da una precisa ubicazione, per un ordine. Il WMS comunica all'operatore quale articolo prendere, dove e quanto. Nel Pick-to-Light si accende la luce dell'ubicazione; nel Put-to-Light si accende quella del contenitore di destinazione. Nel Voice Picking il sistema comunica per voce e riceve una conferma. La tecnologia aiuta a lavorare senza perdere la corrispondenza tra merce fisica e ordini.",
        "Immagina quattro clienti che richiedono lo stesso articolo: prelevi la quantità complessiva, poi la distribuisci nei quattro contenitori in base alle singole richieste. Se il contenitore di un cliente richiede 3 pezzi, non confermarne 4 solo perché ne hai ancora in mano.",
        "Riconosci l'ubicazione illuminata; verifica quantità e articolo; conferma il prelievo; smista nei contenitori corretti; gestisci le anomalie e confronta i risultati delle prove.",
        "Che cosa indica la luce nel Pick-to-Light?|L'ubicazione sorgente e la quantità da prelevare.\nE nel Put-to-Light?|Il contenitore di destinazione e la quantità da depositare.\nSe mancano pezzi, posso confermare il totale richiesto?|No, si segnala lo scostamento e si conferma solo quello effettivamente gestito.",
        "Scegliere e utilizzare il metodo di prelievo più adatto, conservando la tracciabilità delle conferme.",
        [
            ("Dal WMS al gesto fisico", "Quando il sistema assegna una missione, specifica la sorgente, l'articolo, la quantità e la destinazione. Prima di confermare l'operatore riconosce l'ubicazione e controlla i pezzi: il display è un'istruzione, non la prova che il materiale sia stato prelevato. Una conferma errata rende inattendibile la giacenza."),
            ("Prelievo singolo, batch e smistamento", "Con il prelievo singolo si serve un ordine alla volta; con il batch si raggruppano richieste compatibili e si smistano poi gli articoli nelle destinazioni. Il Put-to-Light riduce il rischio di confondere i clienti, ma bisogna contare per ogni destinazione e riconciliare il totale depositato con quello prelevato."),
            ("Voce, anomalie e qualità", "La guida vocale lascia libere le mani e richiede un riscontro identificativo e quantitativo. In caso di articolo danneggiato o quantità insufficiente si segue il percorso di eccezione, senza fingere una conferma positiva. Confronta i tempi e gli errori in condizioni equivalenti, senza confondere velocità e accuratezza."),
        ],
        "Righe corrette/righe gestite, tempo per riga, errori di destinazione, righe con differenza.",
        "Confermare una luce prima dell'operazione fisica o depositare nella destinazione di un altro cliente.",
    ),
    (
        "vision", "Vision Control: controllo automatico dei colli e riconciliazione DDT",
        "Il sistema Vision Control associa informazioni lette dall'etichetta a misure fisiche: peso, ingombro e immagine del collo. Confronta questi dati con l'unità logistica attesa. Il lettore identifica il collo; la bilancia e il misuratore verificano caratteristiche; la telecamera evidenzia difetti visibili. Il software decide se il collo supera i controlli o richiede un intervento. Nessun dispositivo può certificare da solo la correttezza dell'intera consegna.",
        "Il DDT prevede quattro pallet identificati. Alla linea arrivano quattro unità, ma una ha un SSCC estraneo e un'altra pesa troppo poco. Il numero dei pallet coincide, ma non il contenuto atteso: occorre controllare le due eccezioni prima del carico.",
        "Leggi il collo atteso e i risultati delle misure; confronta peso e dimensioni con tolleranze; valuta il risultato visivo; scegli l'esito motivato; riconcilia colli e DDT prima di autorizzare il carico.",
        "Basta che il numero dei colli sia giusto?|No, devono coincidere anche identità e controlli.\nChe cosa accade a un codice non leggibile?|Il collo va verificato, non identificato per supposizione.\nUna foto dimostra sempre il contenuto del collo?|No, evidenzia caratteristiche e difetti visibili.",
        "Riconoscere i controlli automatici e decidere correttamente quando fermare un collo.",
        [
            ("Identità e caratteristiche fisiche", "L'SSCC identifica l'unità logistica; non descrive da solo il suo contenuto. Peso, dimensioni e rilevazione di danni aggiungono evidenze indipendenti. Ogni misura si confronta con una soglia coerente con imballo e prodotto, anziché dichiarare conforme tutto ciò che attraversa la linea."),
            ("Tolleranze e non conformità", "La misura può variare entro una tolleranza prevista; fuori dai limiti va ricercata la causa. Un'etichetta piegata, una lettura doppia o un imballo danneggiato richiedono un trattamento diverso. Se il sistema chiede un controllo umano, non significa che la merce sia automaticamente scartata oppure accettata."),
            ("Dal collo alla consegna", "Prima di emettere i documenti di spedizione si confronta l'insieme degli SSCC ammessi al carico con quelli attesi. Un collo accantonato per non conformità non può essere conteggiato come spedito. Se il cliente non accetta parziali, anche un collo mancante può impedire il completamento dell'intera consegna."),
        ],
        "Colli conformi al primo passaggio, eccezioni, falsi scarti, colli estranei e completezza del DDT.",
        "Usare il peso corretto come prova sufficiente, ignorando codice, integrità e destinatario.",
    ),
    (
        "yard", "Yard Management: piazzale, appuntamenti, baie e camion",
        "Lo Yard Management governa i mezzi dal loro arrivo al cancello fino all'uscita dal piazzale. Un appuntamento è una finestra pianificata; il check-in documenta l'arrivo reale; l'assegnazione della baia stabilisce dove caricare o scaricare. La disponibilità dipende da compatibilità della rampa, durata prevista e stato delle altre visite. Una baia occupata non si può assegnare contemporaneamente a due camion.",
        "Una consegna inbound ha appuntamento alle 9:00, ma il mezzo arriva alle 9:35. Il camion successivo è puntuale e la baia è ancora impegnata. Si aggiorna il piano controllando rampe compatibili, documenti, priorità e capacità, senza simulare la fine di uno scarico non avvenuto.",
        "Pianifica gli appuntamenti; registra l'arrivo al gate; verifica documenti e compatibilità della baia; gestisci attese ed eccezioni; registrane la conclusione effettiva; analizza tempi e saturazioni.",
        "Prenotazione equivale a ricevimento?|No, il ricevimento si conferma quando la merce è controllata.\nCosa misuro fra ingresso e uscita?|Il tempo di permanenza.\nPerché una baia libera può non essere utilizzabile?|Può essere incompatibile con mezzo o tipo di operazione.",
        "Pianificare il piazzale conciliando orari, risorse, vincoli e controlli documentali.",
        [
            ("Appuntamenti e capacità", "Una finestra oraria prenota una parte della capacità, anche se il mezzo non è ancora arrivato. Per costruire il piano servono durata realistica, operazione in entrata o uscita e tipo di baia. La coda si forma quando la domanda effettiva supera la capacità disponibile nella stessa fascia."),
            ("Dal cancello alla baia", "Al gate si controllano la visita, la targa e i documenti richiesti. Un arrivo anticipato, tardivo o senza documenti non deve essere trattato come uno scarico concluso. Valuta l'assegnazione compatibile e registra gli stati reali, separando l'attesa dal tempo di lavorazione in baia."),
            ("Priorità, saturazione e recupero", "La saturazione confronta minuti di occupazione con i minuti utili di una risorsa nello stesso intervallo. Se una rampa da 240 minuti utili ne ha 210 impegnati, restano 30 minuti. Per recuperare un ritardo si valuta una fascia alternativa o una rampa idonea; non si azzera il tempo necessario al lavoro."),
        ],
        "Permanenza, attesa, tempo in baia, puntualità appuntamenti, saturazione delle rampe.",
        "Sovrapporre appuntamenti incompatibili o registrare uno scarico prima dell'arrivo reale.",
    ),
    (
        "asrs", "AS/RS: magazzino automatico con trasloelevatori",
        "AS/RS significa Automated Storage and Retrieval System: un impianto che stocca e recupera unità di carico in scaffalature tramite dispositivi automatici. Il sistema di controllo dell'impianto esegue le missioni ricevute dal WMS e ne comunica l'esito. Il WMS mantiene identificativo, ubicazione e disponibilità. Il deposito deve rispettare sagoma, portata e compatibilità della cella, oltre alle regole di rotazione.",
        "Un pallet pesante ha una cella libera in quota ma quella cella non è compatibile con il suo peso. La libertà della posizione non basta: seleziona una cella idonea e conferma il deposito solo dopo l'esito della missione automatica.",
        "Controlla SSCC, peso e ingombro; scegli una cella compatibile e coerente con la classe ABC; verifica l'esito del deposito; pianifica il prelievo FIFO; sospendi o ripianifica le missioni non eseguibili.",
        "Una cella libera è sempre utilizzabile?|No, deve rispettare portata, sagoma e vincoli.\nChe cosa dimostra il completamento di una missione?|Che l'impianto ha confermato il deposito o recupero.\nPosso ignorare un guasto per completare il prelievo?|No, si sospende e si segue la procedura autorizzata.",
        "Interpretare le missioni automatiche e i vincoli di stoccaggio e prelievo.",
        [
            ("Anagrafica cella e unità logistica", "La cella è una posizione identificata con vincoli tecnici. Il pallet deve essere riconosciuto all'ingresso e rispettare peso e dimensioni; una misura incompatibile non si risolve scegliendo a caso una cella vuota. L'anagrafica corretta permette di evitare missioni irrealizzabili e di ritrovare il carico."),
            ("Rotazione, distanze e disponibilità", "La classificazione ABC può favorire posizioni più accessibili per i prodotti a maggiore frequenza di movimento, nel rispetto dei vincoli. La regola FIFO riguarda l'anzianità delle unità ammissibili. Se il corridoio è fermo, il sistema deve rendere visibile l'indisponibilità e gestire l'eccezione."),
            ("Tra WMS e controllo impianto", "Una richiesta di deposito o recupero genera una missione; solo una conferma di esecuzione rende valida la nuova posizione o la disponibilità in uscita. In presenza di guasti si applicano procedure di sicurezza e interventi da personale autorizzato: il simulatore insegna decisioni logistiche, non abilita ad operare sull'impianto."),
        ],
        "Missioni concluse, tempo ciclo, occupazione celle idonee, indisponibilità e rispetto FIFO.",
        "Confondere missione inviata con movimento completato o ignorare i limiti tecnici della cella.",
    ),
]
for _id, _tit, _testo, _caso, _pratica, _quiz, _ob, _sezioni, _kpi, _errore in _NUOVE_LEZIONI:
    LEZIONI_5[_id] = dict(id=_id, uf="UF 10 / UF 11", titolo=_tit, teoria=_testo,
                          esempio=_caso, operativo=_pratica, quiz=_quiz)
    TEORIA_5[_id] = dict(ob=_ob, sections=_sezioni, kpi=_kpi, error=_errore)

# Laboratorio conclusivo: la pianificazione completa il percorso WMS, senza
# cambiare la durata dichiarata, gli slot ERP o i passi delle guide storiche.
LEZIONI_5["sop"] = dict(
    id="sop", uf="UF 10 / UF 11 · Pianificazione integrata",
    titolo="Demand Planning e S&OP — dalla domanda alle decisioni di magazzino",
    teoria="""Il responsabile del magazzino anticipa i flussi invece di limitarsi a reagire quando la merce manca. Il Demand Planning stima la domanda futura per prodotto e periodo. Lo storico delle spedizioni è una misura osservata: se la scorta era esaurita, le vendite perdute non vi compaiono. Il dato è quindi una stima imperfetta della domanda.

Il Sales & Operations Planning riconcilia la previsione commerciale, gli ordini acquisiti, la disponibilità utilizzabile, gli acquisti e le ore dei centri di lavoro. Si confrontano scenari prima di autorizzare documenti. Le scorte bloccate, in quarantena, scadute o non disponibili non possono coprire i fabbisogni; gli arrivi con data o qualità non confermata vanno separati.

La previsione può essere calcolata con media mobile, regressione lineare o stagionalità. Un modello va verificato su dati non usati per stimarlo; non si sceglie perché assomiglia di più allo storico di addestramento. Gli indicatori MAE, RMSE, MAPE, WAPE e Bias aiutano a distinguere accuratezza e direzione degli errori. Nessuno garantisce le vendite future.""",
    esempio="Un cliente richiede 200 pezzi; la previsione del mese è 260. Il piano commerciale è 260, non 460. Con 80 pezzi disponibili, 40 attesi e scorta obiettivo 20, occorrono 160 pezzi di nuova produzione (260 + 20 − 80 − 40). Con 8 kg di ferro per pezzo sono 1.280 kg di fabbisogno dipendente. Se la saldatura richiede 0,4 h/pezzo, servono 64 ore più eventuali attrezzaggi. Si confrontano le ore disponibili e la data di approvvigionamento prima di concordare il piano.",
    operativo="Apri il laboratorio autonomo S&OP senza azzerare l’esercitazione (scenario didattico disponibile anche senza WMS attivo); seleziona lo scenario didattico e confronta i modelli su 36 mesi di storico artificiale; leggi il forecast mensile e confronta gli ordini aperti; simula una promozione del 25% nel terzo mese e una domanda al 150%, poi ipotizza un ritardo del fornitore di 15 giorni; confronta il fabbisogno di acquisto, la distinta e le ore di Taglio, Piegatura e Saldatura; cambia le ore disponibili e identifica i mesi a rischio; ripeti con i tuoi dati ERP se hai storico sufficiente; rispondi ai tre quesiti di Virgilio, salva e stampa la relazione senza creare ordini.",
    quiz="Perché non sommare sempre previsione e ordini?|Perché gli ordini possono essere già inclusi nella previsione.\nCosa significa WAPE al 10%?|La somma degli errori assoluti è pari al 10% della domanda effettiva aggregata del test.\nBias positivo significa sottostima?|No: previsione meno effettivo è positivo, quindi sovrastima.\nIl piano mensile è una schedulazione fattibile?|No: vanno verificati vincoli di capacità, scadenze, forniture e sequenza delle fasi.",
)
TEORIA_5["sop"] = dict(
    ob="Stimare la domanda, trasformarla in un piano di produzione e acquisto, riconoscere i vincoli e motivare una decisione comune.",
    sections=[
        ("Dati e calendario", "Confronta mesi completi, verifica i movimenti 601 e gli storni 602 abbinati; non modificare gli ordini per creare uno storico fittizio. Lo scenario didattico ha 36 mesi sintetici, separati dal gestionale. Con storico insufficiente si considerano gli ordini documentati. I mesi a zero appartengono allo storico osservato, mentre quelli antecedenti all’avvio non possono essere interpretati come domanda nulla."),
        ("Previsione statistica", "La media mobile di tre mesi attenua le oscillazioni, la regressione lineare stima il trend e il modello stagionale usa il corrispondente mese dell’anno precedente. L’algoritmo automatico confronta al massimo sei previsioni rolling a un passo, con dati precedenti al mese verificato. Confronta gli errori sui medesimi mesi per non avvantaggiare un metodo; per la stagionalità servono almeno due anni completi di osservazioni."),
        ("Forecast accuracy", "MAE è la media degli errori assoluti. RMSE penalizza gli errori grandi. MAPE è la media degli errori percentuali assoluti sui mesi con effettivo positivo. WAPE = somma errori assoluti / somma effettivi. Il Bias medio = forecast meno effettivo; il suo segno indica la direzione. Non confrontare MAPE di serie con diversa copertura senza cautela."),
        ("Demand Review", "Varia la domanda generale e la promozione di un mese senza alterare gli ordini già acquisiti. Per ogni mese si usa il massimo fra forecast residuo e ordini aperti. Il residuo del mese corrente esclude le spedizioni già registrate. Discuti col commerciale se l’incremento promozionale è realistico: non deve diventare automaticamente un ordine o una promessa al cliente."),
        ("Supply Review", "Bilancia stock utilizzabile, arrivi datati, fabbisogni e scorta obiettivo. Esplodi la nuova produzione nella distinta, anche a più livelli; netta il fabbisogno dei semilavorati rispetto a stock e arrivi. Le proposte MM richiedono un anticipo coerente col lead time. Se la data di lancio è già passata, evidenzia la criticità e concorda una nuova data con il fornitore."),
        ("Capacity Review e riunione S&OP", "Confronta le ore richieste dagli ordini PP esistenti e dalla nuova produzione, per ogni centro. Le ore mensili teoriche sono giorni feriali per ore/giorno. Se la capacità non basta, confronta scenari e negozia consegne o risorse. Non confondere saldo ottenuto ipotizzando tutte le proposte con disponibilità confermata."),
        ("Decisione e monitoraggio", "Registra una motivazione che consideri servizio, scorte, tempi e costo standard. Verifica gli scostamenti al ciclo successivo. Il correttore valuta tre risposte numeriche/decisionali, mentre il docente giudica la motivazione. I progetti di acquisto e produzione restano simulazioni. Il report è stampabile e l’azzeramento riguarda solo la missione finale, non la guida ERP."),
    ],
    kpi="MAE, RMSE, MAPE, WAPE, Bias, domanda non coperta senza proposte, mesi sovraccarichi, acquisti proposti e capitale finale teorico a standard.",
    error="Sommare forecast e ordini senza nettare; credere che le proposte mensili siano ordini approvati o una capacità disponibile garantita.",
)
