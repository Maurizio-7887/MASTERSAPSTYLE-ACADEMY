/* Magazziniere 5.0 (Pistoia) e Firenze 30 ore: per ogni passo «cosa stiamo facendo» (g), «perché» (r) e, dove il testo originale era generico, il risultato atteso (a). */
(function(){
  window.MSA_PERCHE_PASSI = window.MSA_PERCHE_PASSI || {};
  var P = {
 "Avvia il percorso logistico": {
  "g": "PARTIAMO DAL MAGAZZINO DI UN'AZIENDA CHE HA GIÀ MERCE: transenne finite a scaffale e nessun ferro.",
  "r": "In azienda non si comincia mai da zero: si eredita un magazzino con giacenze da controllare. Avviare il percorso carica la situazione di partenza su cui lavorerai."
 },
 "Attiva il magazzino a ubicazioni W100": {
  "g": "ACCENDIAMO IL MAGAZZINO A INDIRIZZI. Il programma crea gli scaffali con il loro indirizzo e mette la merce esistente in unità di carico (pallet) da 50 pezzi.",
  "r": "Senza indirizzi il carrellista non sa dove portare né dove prendere. Con l'attivazione ogni pallet ha un posto preciso e si può ritrovare."
 },
 "Leggi la mappa: corsie, ubicazioni, aree di servizio": {
  "g": "GUARDIAMO IL MAGAZZINO DALL'ALTO. La mappa mostra corsie, scaffali e le aree di servizio (arrivo merci, quarantena, spedizione).",
  "r": "Chi lavora in magazzino deve avere in testa la pianta: sapere dove sta cosa fa risparmiare passi e riduce gli errori.",
  "a": "Hai riconosciuto le corsie 01 e 02 con i pallet, e le aree di servizio (ricevimento, quarantena, spedizione, differenze). Una lettura: non si registra niente."
 },
 "Dove si trova? Cerca le TR-ALTA": {
  "g": "CHIEDIAMO AL PROGRAMMA DOVE SONO LE TRANSENNE ALTE. Scegli l'articolo e la mappa colora i pallet che le contengono.",
  "r": "È la domanda che il capo magazzino si sente fare dieci volte al giorno: «dov'è questa merce?». Con il programma si risponde in pochi secondi."
 },
 "Stampa le etichette di un’ubicazione e di una UdC": {
  "g": "STAMPIAMO LE ETICHETTE: una per lo scaffale e una per il pallet. Sono i codici che la pistola leggerà.",
  "r": "La pistola RF non vede la merce: legge l'etichetta. Senza etichette non si può confermare nessuno spostamento.",
  "a": "Vedi l'anteprima delle due etichette (ubicazione e pallet) con il codice a barre e il QR. Stampare non crea e non sposta merce."
 },
 "RF Interroga: che cosa c’è in 01-03-1?": {
  "g": "USIAMO LA PISTOLA PER UNA DOMANDA: che cosa c'è in questo scaffale?",
  "r": "Quando un'etichetta non torna o un carrellista è in dubbio, la pistola risponde senza cambiare niente. È la prova che interrogare non è movimentare."
 },
 "VA01: Beta ordina 350 TR-STD": {
  "g": "IL CLIENTE BETA ORDINA 350 TRANSENNE STANDARD. L'ordine del cliente è il punto di partenza di tutto.",
  "r": "L'ordine dice cosa, quanto e per quando. Il programma confronta subito con ciò che c'è a scaffale: ne abbiamo solo 200, quindi il semaforo è giallo. Un ordine non muove merce."
 },
 "VA01: Delta ordina 150 TR-ALTA": {
  "g": "IL CLIENTE DELTA ORDINA 150 TRANSENNE ALTE. Stessa procedura, un altro articolo.",
  "r": "Qui la merce c'è (200 disponibili): vedi la differenza fra un ordine servibile subito (verde) e uno parziale (giallo)."
 },
 "VA01: il Comune di Gamma ordina 150 TR-STD": {
  "g": "ORDINA ANCHE IL COMUNE DI GAMMA: 150 TRANSENNE STANDARD.",
  "r": "Chi ordina prima è servito prima: i 200 TR-STD sono già promessi a Beta, quindi Gamma dovrà aspettare la produzione. Si vede come le priorità nascono dall'ordine di arrivo."
 },
 "VA05 e CO09: quanto manca? Il fabbisogno": {
  "g": "FACCIAMO IL CONTO DI QUANTO MANCA. Mettiamo insieme i tre ordini e confrontiamoli con la merce disponibile e con quella in arrivo.",
  "r": "È il lavoro del responsabile acquisti e produzione ogni mattina: dal totale delle richieste alla decisione di produrre o comprare.",
  "a": "Hai visto i tre ordini con i loro semafori e la quantità che manca da produrre. Una lettura: non si registra niente."
 },
 "Scorta minima del ferro: 500 kg": {
  "g": "DECIDIAMO QUANTO FERRO DEVE SEMPRE ESSERCI: scorta minima 500 kg.",
  "r": "La scorta minima è la rete di sicurezza: sotto quel numero il programma avvisa e propone di riordinare, prima che la produzione si fermi."
 },
 "ME21N: ordina 3.000 kg di ferro a 1,00 €/kg": {
  "g": "ORDINIAMO IL FERRO AL FORNITORE: 3.000 kg a un euro al chilo.",
  "r": "L'ordine d'acquisto è un impegno scritto con quantità e prezzo. Finché il camion non arriva il magazzino non cambia: la merce in arrivo si vede ma non si può usare.",
  "a": "Ordine d'acquisto registrato per 3.000 kg a un euro al chilo. Nessuna merce è ancora entrata: il ferro in magazzino è ancora zero."
 },
 "MIGO 101: ricevi il ferro, 150 kg sono piegati": {
  "g": "ARRIVA IL CAMION DEL FERRO. Il magazziniere conta, confronta con il DDT e segnala che 150 kg sono piegati.",
  "r": "Registrare subito i danneggiati dà la prova per reclamare al fornitore e impedisce che ferro piegato finisca fra quello buono: i 150 kg vanno bloccati in quarantena.",
  "a": "Movimento 101: entrano 3.000 kg. 2.850 kg buoni nella zona di arrivo, con 3 compiti per metterli a scaffale; 150 kg bloccati in quarantena."
 },
 "Merce da mettere a posto: che cosa aspetta in ricevimento?": {
  "g": "GUARDIAMO COSA ASPETTA DI ESSERE MESSO A SCAFFALE: il ferro è arrivato ma è ancora nella zona di scarico.",
  "r": "Un fascio nella zona di arrivo è già nostro ma nessuno sa dove sia: finché non ha un indirizzo, il carrellista non lo trova."
 },
 "RF: metti a dimora i 3 fasci buoni": {
  "g": "METTIAMO A SCAFFALE IL FERRO CON LA PISTOLA. I tre fasci buoni vanno nelle cataste F-01 e F-02.",
  "r": "La pistola guida il carrellista e registra l'indirizzo: così il ferro si ritrova sempre, anche dopo mesi."
 },
 "Quarantena: rottama i 150 kg piegati (555)": {
  "g": "DECIDIAMO COSA FARE DEL FERRO PIEGATO: dopo il controllo non è recuperabile, quindi si rottama (movimento 555).",
  "r": "Il ferro rovinato non può tornare in vendita né restare fra i buoni. Rottamare è una perdita per l'azienda e il programma la registra: per questo si decide solo dopo il controllo.",
  "a": "Movimento 555: i 150 kg piegati escono dal magazzino come rottame. La quarantena è vuota e il ferro in magazzino è 2.850 kg."
 },
 "MIRO: la fattura arriva a 1,02 €/kg": {
  "g": "ARRIVA LA FATTURA DEL FORNITORE: costa 1,02 € al chilo invece di 1,00 €.",
  "r": "Il prezzo in fattura può essere diverso da quello dell'ordine: la differenza va controllata e registrata, altrimenti si paga più di quanto concordato senza accorgersene.",
  "a": "Fattura registrata a 1,02 €/kg. Il programma segnala la differenza di prezzo rispetto all'ordine."
 },
 "CO01: ordine di produzione per 300 TR-STD": {
  "g": "APRIAMO L'ORDINE DI PRODUZIONE per 300 transenne: il foglio di lavoro dei reparti.",
  "r": "Un ordine solo per tutta la lavorazione (taglio, piegatura, saldatura): così ferro e ore si sommano su un unico foglio e il costo si calcola giusto."
 },
 "WMS: approvvigiona la linea (staging) con 2.400 kg": {
  "g": "PREPARIAMO IL FERRO PER LA PRODUZIONE: il programma crea i compiti per portarlo dalla catasta alla macchina.",
  "r": "Il ferro non va da solo dallo scaffale alla linea. Il programma prende prima il più vecchio (FIFO), così non invecchia in magazzino."
 },
 "RF: porta il ferro a bordo linea": {
  "g": "PORTIAMO IL FERRO ALLA LINEA CON LA PISTOLA.",
  "r": "Muovere non è consumare: il ferro cambia posto ma per il gestionale è ancora a magazzino. Il consumo si registra al passo dopo."
 },
 "261: preleva 2.400 kg per l’ordine": {
  "g": "REGISTRIAMO IL CONSUMO: il ferro entra in lavorazione sull'ordine (movimento 261).",
  "r": "Solo ora il ferro esce dal magazzino e va sull'ordine: da qui si capisce quanto costa davvero produrre.",
  "a": "Movimento 261: 2.400 kg di ferro escono dal magazzino e vanno sull'ordine di produzione. La zona di bordo linea è vuota."
 },
 "CO11N: conferma il Taglio (75 ore)": {
  "g": "IL REPARTO TAGLIO DICHIARA LE ORE LAVORATE: 75 ore.",
  "r": "Le ore sono un costo come il ferro: senza dichiararle non si sa quanto costa una transenna.",
  "a": "Fase Taglio confermata sull'ordine: 75 ore. Nessun carico a magazzino: la lavorazione resta sull'ordine."
 },
 "CO11N: conferma la Piegatura (60 ore)": {
  "g": "IL REPARTO PIEGATURA DICHIARA 60 ORE sullo stesso ordine.",
  "r": "Le ore si sommano sullo stesso foglio di lavoro. Nessun semilavorato entra a magazzino finché l'ordine non è finito.",
  "a": "Fase Piegatura confermata: 60 ore sullo stesso ordine."
 },
 "CO11N: conferma la Saldatura (120 ore)": {
  "g": "IL REPARTO SALDATURA DICHIARA 120 ORE: è l'ultima fase.",
  "r": "Dopo l'ultima fase l'ordine è completo. Le transenne sono finite in officina ma non ancora in magazzino: lo diventeranno al passo dopo.",
  "a": "Tre fasi su tre confermate: l'ordine è completo, le transenne non sono ancora a magazzino."
 },
 "101: versa a magazzino le 300 transenne": {
  "g": "CARICHIAMO LE TRANSENNE FINITE A MAGAZZINO (movimento 101).",
  "r": "Solo ora le transenne esistono per il magazzino e si possono vendere. Il programma rifiuta il carico se le fasi non sono tutte dichiarate: così non entra merce non finita.",
  "a": "300 TR-STD finite entrano nella zona di arrivo: 6 pallet, con 6 compiti per metterli a scaffale. Beta e Gamma diventano confermabili."
 },
 "RF: metti a scaffale i 6 pallet": {
  "g": "METTIAMO A SCAFFALE I 6 PALLET DI TRANSENNE.",
  "r": "Prima di essere prelevati per i clienti i pallet devono avere un indirizzo."
 },
 "Tracciabilità: da quale colata vengono le transenne?": {
  "g": "RISALIAMO DALLE TRANSENNE AL FERRO: da quale colata vengono?",
  "r": "Se un cliente segnala un difetto, la tracciabilità dei lotti permette di risalire al fornitore in un minuto e di sapere chi altro ha ricevuto lo stesso lotto.",
  "a": "Hai visto da quale colata di ferro vengono le transenne e il fornitore del lotto. Una consultazione: non cambia niente."
 },
 "Blocca un pallet di TR-ALTA urtato dal carrello (344)": {
  "g": "UN PALLET È STATO URTATO: LO BLOCCHIAMO finché non lo controlliamo (movimento 344).",
  "r": "Un urto può aver danneggiato il carico: finché non è controllato non deve partire per un cliente. Resta nostro, ma non disponibile."
 },
 "RF: porta il pallet in quarantena": {
  "g": "PORTIAMO IL PALLET URTATO NELLA ZONA DI QUARANTENA CON LA PISTOLA.",
  "r": "Il blocco è sulla carta, ma il pallet deve anche andare fisicamente in quarantena: così nessuno lo preleva per sbaglio."
 },
 "Controllo superato: sblocca il pallet (343)": {
  "g": "IL CONTROLLO È ANDATO BENE: SBLOCCHIAMO IL PALLET (movimento 343).",
  "r": "La merce torna vendibile. Attenzione a non confonderlo con «Rottama»: lo sblocco è per la merce buona."
 },
 "RF: rimetti a scaffale il pallet sbloccato": {
  "g": "RIMETTIAMO IL PALLET A SCAFFALE CON LA PISTOLA.",
  "r": "Dopo lo sblocco il pallet è ancora in quarantena: serve un compito per riportarlo al suo posto."
 },
 "LT10: sposta un pallet di TR-PED in fondo al magazzino": {
  "g": "SPOSTIAMO UN PALLET DI TR-PED IN FONDO AL MAGAZZINO.",
  "r": "Capita che uno spazio vada liberato: si sposta la merce, non si perde, e il programma tiene traccia del nuovo indirizzo."
 },
 "RF: conferma lo spostamento": {
  "g": "CONFERMIAMO LO SPOSTAMENTO CON LA PISTOLA.",
  "r": "Finché non confermi con la pistola il programma crede che il pallet sia ancora nel posto di prima."
 },
 "Slotting: ogni pallet al posto giusto": {
  "g": "RIORDINIAMO IL MAGAZZINO (slotting): ciò che esce spesso va vicino alla porta, le scorte in fondo.",
  "r": "Il carrellista cammina meno e si risparmia tempo ogni giorno: l'ordine dei pallet si decide guardando quante volte escono."
 },
 "RF: conferma i trasferimenti dello slotting": {
  "g": "CONFERMIAMO I TRASFERIMENTI DELLO SLOTTING CON LA PISTOLA.",
  "r": "Solo con la conferma gli indirizzi cambiano davvero: guarda la mappa dopo."
 },
 "Attiva il prelievo a ondate": {
  "g": "DECIDIAMO DI PRELEVARE «A ONDATE»: le consegne aspettano e si prelevano tutte insieme.",
  "r": "Un solo giro per più consegne invece di un giro per ordine: meno strada e meno tempo per il carrellista."
 },
 "Arretrato e scadenze: chi aspetta la merce?": {
  "g": "CONTROLLIAMO CHI ASPETTA LA MERCE: rosso = in ritardo, arancio = scade oggi, giallo = fra pochi giorni.",
  "r": "Si guarda ogni mattina: è la lista da cui il capo magazzino decide da dove cominciare."
 },
 "VL01N: consegna per Beta": {
  "g": "PREPARIAMO LA CONSEGNA PER BETA: è l'ordine al magazzino di preparare la merce.",
  "r": "Registrata la consegna il magazzino sa cosa prelevare e per quando. La merce non è ancora partita e non si scrive nulla in contabilità."
 },
 "VL01N: consegna per Delta": {
  "g": "PREPARIAMO LA CONSEGNA PER DELTA.",
  "r": "Seconda consegna, per un altro cliente: finché non parte il prelievo restano due ordini separati. L'ondata le raggrupperà."
 },
 "Rilascia l’ondata ONDA-1": {
  "g": "FACCIAMO PARTIRE IL PRELIEVO: un solo giro per le due consegne, nell'ordine del percorso.",
  "r": "Rilasciare l'ondata trasforma le consegne in compiti di prelievo già ordinati: il giro è più corto di quello fatto ordine per ordine."
 },
 "Stampa la lista di prelievo": {
  "g": "STAMPIAMO LA LISTA DI PRELIEVO che il carrellista porta con sé.",
  "r": "Non è il carrellista a decidere cosa prelevare: la decide il programma, e la lista lo mette nero su bianco.",
  "a": "Hai la lista di prelievo con scaffale, pallet e quantità di ogni riga. Stampare non muove merce."
 },
 "RF: preleva i 10 pallet (FIFO)": {
  "g": "PRELEVIAMO I 10 PALLET CON LA PISTOLA, partendo dai più vecchi.",
  "r": "FIFO: si preleva il più vecchio per primo. I pallet vanno in spedizione ma non sono ancora partiti: sono ancora giacenza del magazzino."
 },
 "Misure del pallet EUR e regole: quante transenne per collo": {
  "g": "SCRIVIAMO LE MISURE DEL PALLET E QUANTE TRANSENNE CI STANNO.",
  "r": "Un camion ha limiti di spazio e peso: per sapere quanti pallet ci stanno servono misure e peso di ogni collo."
 },
 "Imballa Beta in colli SSCC": {
  "g": "CREIAMO I COLLI DI BETA, ognuno con il suo SSCC.",
  "r": "L'SSCC è il numero unico di 18 cifre del pallet: il cliente lo legge in arrivo e sa cosa contiene prima di aprirlo.",
  "a": "Sono stati creati i colli di Beta, ognuno con il suo SSCC, uno per ogni pallet."
 },
 "Imballa Delta in colli SSCC": {
  "g": "CREIAMO I COLLI DI DELTA con i loro SSCC.",
  "r": "Un codice diverso per ogni pallet, mai uguale a quello di un altro cliente."
 },
 "VT01N: un camion per le due consegne": {
  "g": "PRENOTIAMO UN CAMION PER LE DUE CONSEGNE.",
  "r": "Un camion per due clienti: si risparmia un viaggio. Il trasporto raggruppa le consegne."
 },
 "Piano di carico: quale camion per Beta e Delta?": {
  "g": "DECIDIAMO SU QUALE CAMION VIAGGIANO I COLLI e come stanno dentro.",
  "r": "Un mezzo troppo piccolo lascia colli a terra: meglio scoprirlo qui davanti al piano di carico che al momento di caricare."
 },
 "RF Carico: carica i 7 colli di Beta con la pistola": {
  "g": "CARICHIAMO I COLLI DI BETA LEGGENDO GLI SSCC.",
  "r": "La pistola conferma che il collo giusto sale sul camion giusto: un collo letto due volte viene rifiutato, così non parte il pallet di un altro."
 },
 "Varco RFID: carica i 3 colli di Delta in un passaggio": {
  "g": "CARICHIAMO I COLLI DI DELTA PASSANDO DAL VARCO RFID.",
  "r": "Il varco legge tutti i colli in un solo passaggio: più rapido, ma bisogna controllare che li abbia letti tutti."
 },
 "Partenza: uscita merci 601 e DDT": {
  "g": "IL CAMION PARTE: LA MERCE ESCE DAL MAGAZZINO (movimento 601) e nascono i DDT.",
  "r": "Da questo momento la merce non è più giacenza nostra. Il DDT viaggia con il camion: è il documento che cliente e trasportatore controllano.",
  "a": "Movimento 601 registrato: Beta e Delta risultano spedite, con i loro DDT. Dopo la partenza la spedizione non si cambia più."
 },
 "Monitor delle consegne e DDT": {
  "g": "CONTROLLIAMO CHE LE CONSEGNE SIANO PARTITE e guardiamo i DDT.",
  "r": "Una consegna rimasta indietro si scopre qui, non dalla telefonata del cliente.",
  "a": "Le consegne risultano partite e i DDT sono disponibili. Una consultazione: non cambia niente."
 },
 "VF01: l’ufficio fattura Beta": {
  "g": "L'UFFICIO AMMINISTRATIVO FATTURA LA CONSEGNA A BETA.",
  "r": "La fattura nasce dopo la partenza della merce: magazzino e amministrazione lavorano in sequenza, e chi lavora in magazzino deve sapere cosa succede dopo di lui.",
  "a": "Fattura di vendita registrata per la consegna a Beta."
 },
 "Beta rende 10 transenne difettose": {
  "g": "BETA CI RESTITUISCE 10 TRANSENNE DIFETTOSE: apriamo l'ordine di reso.",
  "r": "Il reso comincia con un ordine: finché la merce non rientra davvero non si muove niente. Serve a sapere cosa aspettarsi."
 },
 "Entrata del reso (651)": {
  "g": "LA MERCE RESA È ARRIVATA: LA REGISTRIAMO IN ENTRATA (movimento 651).",
  "r": "La merce rientra ma non è affatto detto che sia buona: va controllata prima di rimetterla in vendita.",
  "a": "Movimento 651: le 10 transenne rese rientrano nella zona di arrivo, in attesa del controllo."
 },
 "RF: metti a posto il reso": {
  "g": "PORTIAMO A SCAFFALE IL RESO CON LA PISTOLA.",
  "r": "Anche il reso ha bisogno di un indirizzo: senza non si ritrova.",
  "a": "Le transenne rese hanno un indirizzo a scaffale. Subito dopo andranno bloccate perché vanno controllate."
 },
 "Blocca il reso: va controllato": {
  "g": "BLOCCHIAMO IL RESO: non deve finire in una nuova spedizione.",
  "r": "Un reso difettoso non può essere venduto di nuovo. Bloccarlo (344) lo tiene lontano dalla merce buona."
 },
 "RF: porta il reso in quarantena": {
  "g": "PORTIAMO IL RESO IN QUARANTENA CON LA PISTOLA.",
  "r": "Il blocco vale sulla carta, ma il pezzo deve anche stare fisicamente nella zona di quarantena.",
  "a": "Il reso è in quarantena: lo scaffale da cui è partito è libero."
 },
 "Rottama il reso non riparabile (555)": {
  "g": "IL CONTROLLO DICE CHE IL RESO NON SI RIPARA: LO ROTTAMIAMO (movimento 555).",
  "r": "È una perdita per l'azienda e il programma la registra: per questo si decide solo dopo il controllo. Non si disfa con un clic.",
  "a": "Movimento 555: le transenne rese escono dal magazzino come rottame. La quarantena è vuota."
 },
 "Spegni le ondate: consegna per Gamma": {
  "g": "TORNIAMO ALLA SPEDIZIONE NORMALE: spegniamo le ondate e creiamo la consegna per Gamma.",
  "r": "Con una sola consegna il giro unico non serve: senza ondate i compiti di prelievo nascono subito."
 },
 "RF: preleva i 3 pallet di Gamma": {
  "g": "PRELEVIAMO I 3 PALLET DI GAMMA CON LA PISTOLA.",
  "r": "Stesso lavoro di prima, ma consegna singola: il prelievo avviene subito, senza aspettare l'ondata.",
  "a": "I 3 pallet di TR-STD sono nella zona di spedizione, pronti per l'imballo."
 },
 "Imballa Gamma in 3 colli": {
  "g": "CREIAMO I 3 COLLI DI GAMMA con i loro SSCC.",
  "r": "Ogni pallet ha il suo codice: serve alla pistola per verificarlo al carico.",
  "a": "Tre colli di Gamma creati, ognuno con il suo SSCC."
 },
 "Trasporto e carico da scrivania": {
  "g": "CREIAMO IL TRASPORTO E CARICHIAMO I COLLI DA SCRIVANIA, senza pistola.",
  "r": "Si può fare, ma è più lento e con più rischio di errore di battitura: serve per capire perché la pistola esiste."
 },
 "Partenza di Gamma (601)": {
  "g": "PARTE ANCHE LA CONSEGNA DI GAMMA (movimento 601).",
  "r": "La merce esce dal magazzino e non è più nostra giacenza: da qui la spedizione non si cambia.",
  "a": "Movimento 601 registrato per Gamma: la consegna risulta partita."
 },
 "Classificazione ABC: che cosa contare più spesso": {
  "g": "CLASSIFICHIAMO I MATERIALI IN A, B E C.",
  "r": "Non tutti i materiali meritano la stessa attenzione: quelli di classe A valgono di più e si contano più spesso.",
  "a": "Hai visto la classe (A, B o C) di ogni materiale e il motivo. Una consultazione: non cambia niente."
 },
 "LI01N: documento d’inventario per F-01, F-02 e 01-05-1": {
  "g": "PREPARIAMO IL DOCUMENTO D'INVENTARIO: la lista degli scaffali da contare.",
  "r": "Si contano anche quelli che dovrebbero essere vuoti: gli errori si scoprono anche lì."
 },
 "Attiva l’inventario e stampa la lista di conta cieca": {
  "g": "BLOCCHIAMO GLI SCAFFALI DA CONTARE e stampiamo la lista senza quantità (conta cieca).",
  "r": "Nessuno deve spostare merce mentre la contiamo. La lista non mostra le quantità attese per costringere a contare davvero, non a copiare."
 },
 "RF Inventario: conta F-01 con la pistola": {
  "g": "CONTIAMO LA CATASTA F-01 CON LA PISTOLA.",
  "r": "Anche un'ubicazione vuota si conta: serve per essere sicuri che lo sia davvero."
 },
 "LI11N: alla catasta F-02 mancano 12 kg": {
  "g": "REGISTRIAMO ALLA SCRIVANIA LA CONTA DELLA CATASTA F-02: mancano 12 kg.",
  "r": "Il programma confronta quanto trovato con la giacenza e calcola la differenza: se supera la tolleranza chiede una seconda conta."
 },
 "LI14: riconta F-02": {
  "g": "RICONTIAMO LA CATASTA F-02.",
  "r": "Prima di toccare la giacenza si conta due volte: un errore di conta non deve diventare un errore di magazzino."
 },
 "LI20: chiudi l’inventario nel WMS": {
  "g": "CHIUDIAMO L'INVENTARIO NEL MAGAZZINO: gli scaffali si allineano alla conta e si sbloccano.",
  "r": "I 12 kg mancanti vanno in un'area di controllo (differenze) e il magazzino torna operativo."
 },
 "LI21: registra la differenza in contabilità (711)": {
  "g": "ALLINEIAMO IL GESTIONALE ALLA CONTA con il movimento 711.",
  "r": "Gestionale e scaffali devono dire la stessa cosa: l'ammanco diventa un costo e va spiegato.",
  "a": "Movimento 711: i 12 kg mancanti escono dalla giacenza contabile, che ora coincide con la conta."
 },
 "Trasferimento: 100 TR-PED al deposito esterno D200": {
  "g": "MANDIAMO 100 TRANSENNE PEDONALI AL DEPOSITO ESTERNO D200: prepariamo il trasferimento.",
  "r": "Il deposito esterno ha bisogno di merce: il trasferimento la sposta fra due magazzini dell'azienda e la tiene tracciata."
 },
 "RF: preleva i 2 pallet per il deposito": {
  "g": "PRELEVIAMO I 2 PALLET PER IL DEPOSITO CON LA PISTOLA.",
  "r": "I pallet vanno in banchina, pronti per il camion: il prelievo è fisico."
 },
 "Uscita 351: il camion parte, la merce è in viaggio": {
  "g": "IL CAMION PARTE PER IL DEPOSITO (movimento 351): la merce è in viaggio.",
  "r": "Durante il viaggio la merce è nostra ma non sta in nessun magazzino: va tracciata, altrimenti sembra sparita."
 },
 "Dove si trova? Le TR-PED sul camion": {
  "g": "CHIEDIAMO AL PROGRAMMA DOVE SONO LE TR-PED A FINE VIAGGIO PARZIALE.",
  "r": "È la risposta alla telefonata «le transenne dove sono?»: 200 a Pistoia e 100 sulla strada.",
  "a": "Hai visto 300 TR-PED in contabilità, ma solo 200 prelevabili: le altre 100 sono in viaggio. Una consultazione."
 },
 "Entrata 101 al deposito: il viaggio è finito": {
  "g": "IL CAMION È ARRIVATO AL DEPOSITO: registriamo l'entrata (movimento 101).",
  "r": "Il viaggio finisce: la merce in viaggio torna a zero e le transenne diventano giacenza del deposito."
 },
 "Valorizza la rimanenza di ferro: FIFO, LIFO, costo medio, standard": {
  "g": "CONFRONTIAMO QUATTRO MODI DI VALORIZZARE LO STESSO FERRO.",
  "r": "Lo stesso ferro vale cifre diverse a seconda del metodo: chi prepara il bilancio deve saperlo e dire quale ha usato.",
  "a": "Hai visto lo stesso quantitativo di ferro con quattro valori diversi (FIFO, LIFO, costo medio, standard). Una consultazione."
 },
 "Monitor: quadratura scorte contabili (IM) e WMS": {
  "g": "CONTROLLIAMO CHE GESTIONALE E SCAFFALI DICANO LA STESSA COSA.",
  "r": "È il controllo più semplice: se non tornano c'è un errore da cercare adesso, non a fine anno."
 },
 "Scorta minima: il ferro è sotto il minimo": {
  "g": "GUARDIAMO L'AVVISO CHE DICE DI RIORDINARE IL FERRO.",
  "r": "È la differenza fra fermare la produzione e non fermarla: l'avviso arriva prima che il ferro finisca."
 },
 "Controlla il valore delle scorte e le differenze inventariali": {
  "g": "CONTROLLIAMO QUANTO VALGONO LE SCORTE E COSA È MANCATO ALLA CONTA.",
  "r": "Una differenza inventariale è un costo: va riconosciuta, spiegata e riportata ai numeri.",
  "a": "Hai visto il valore delle scorte per materiale e le differenze emerse dall'inventario. Una consultazione: non cambia niente."
 },
 "KPI di magazzino del mese": {
  "g": "GUARDIAMO I NUMERI DEL MAGAZZINO DEL MESE: precisione, velocità, ordini perfetti.",
  "r": "Sono gli indicatori con cui il responsabile giudica il magazzino e decide dove migliorare.",
  "a": "Hai visto i KPI del mese (accuratezza dell'inventario, ordini perfetti, tempi). Una consultazione."
 },
 "Consegna l’esercitazione al docente": {
  "g": "CONSEGNIAMO IL LAVORO.",
  "r": "Il docente vede cosa hai fatto, quanto tempo hai lavorato e dove ti sei bloccata: è anche il tuo modo per chiedere aiuto.",
  "a": "Il lavoro risulta consegnato al docente, con i numeri di controllo."
 },
 "Firenze: avvia il percorso logistico SENZA ragioneria": {
  "g": "PARTIAMO DAL MAGAZZINO DI UN'AZIENDA CHE HA GIÀ MERCE, e lavoriamo solo sulla parte di magazzino.",
  "r": "In azienda non si comincia da zero: si eredita un magazzino con giacenze da controllare. Qui ci concentriamo su ciò che fa il magazziniere."
 }
};
  window.MSA_PERCHE_PASSI['magazziniere-5'] = P;
  window.MSA_PERCHE_PASSI['firenze-30'] = P;
})();
