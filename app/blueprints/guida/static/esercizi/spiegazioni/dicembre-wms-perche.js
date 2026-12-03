/* Dicembre WMS completo e Esercizio completo: per ogni passo che aveva un testo generico «cosa stiamo facendo» (g), «perché» (r) e, dove mancava, il risultato atteso (a). Le chiavi sono i titoli dei passi. */
(function(){
  window.MSA_PERCHE_PASSI = window.MSA_PERCHE_PASSI || {};
  var P = {
 "I soci versano il capitale in banca": {
  "g": "I SOCI PORTANO I SOLDI PROMESSI: 80.000 euro di capitale sottoscritto entrano in banca.",
  "r": "Una società nasce con un capitale che i soci si sono impegnati a versare: finché non lo versano è solo un credito verso di loro. Con il bonifico l'azienda ha davvero i soldi per pagare affitto, ferro e macchinari."
 },
 "F-53: paga in anticipo il primo trimestre di affitto": {
  "g": "PAGHIAMO IN ANTICIPO I PRIMI TRE MESI DI AFFITTO del capannone a Immobiliare Arno (fattura AFF-2026-12): 3.000 euro.",
  "r": "Il contratto prevede il canone anticipato, come succede nelle locazioni vere. Il pagamento chiude il debito verso il proprietario e fa scendere la banca: da questo momento il capannone è tuo da usare."
 },
 "F24: versa l’imposta di registro del contratto d’affitto": {
  "g": "VERSIAMO L'IMPOSTA DI REGISTRO DEL CONTRATTO D'AFFITTO: 120 euro con F24. Per legge si divide a metà con il proprietario, ma la anticipiamo tutta noi.",
  "r": "Ogni contratto di locazione va registrato all'Agenzia delle Entrate e l'imposta si paga subito. La metà del proprietario resta un credito verso di lui, da chiedergli indietro: solo la nostra metà è un costo."
 },
 "Leggi il ciclo a fasi e il semilavorato autonomo": {
  "g": "LEGGIAMO COME È FATTA LA PRODUZIONE: una transenna TR-STD nasce da 8 kg di ferro e da tre lavorazioni (taglio, piegatura, saldatura); il semilavorato SL-TAGLIO invece si può produrre da solo e tenere a scorta.",
  "r": "Prima di produrre devi sapere quanto costa ogni pezzo: ferro più ore di lavoro per la tariffa oraria. È la scheda che ufficio tecnico e controllo di gestione usano per fissare il costo standard con cui poi si valuta tutto.",
  "a": "Costo standard TR-STD 31,40 € (ferro 7,60 + 0,85 ore × 28 €) e SL-TAGLIO 14,60 € (ferro 7,60 + taglio 7,00). Una lettura: non si registra niente."
 },
 "F-53: paga la polizza": {
  "g": "PAGHIAMO ASSICURAZIONI OMEGA: la fattura POL-2026-118 (polizza di 1.200 euro per dodici mesi) è un debito già registrato e ora esce il bonifico dalla banca.",
  "r": "Finché non paghi, il debito resta aperto e la banca non scende: i due saldi sarebbero falsi. Pagare porta a zero il conto del fornitore e fa tornare l'estratto conto della banca uguale alla contabilità. Questo pagamento copre un anno intero: a fine dicembre la parte che riguarda il 2027 andrà 'risconstata' (lo vedrai più avanti)."
 },
 "MIRO: registra la fattura del ferro": {
  "g": "REGISTRIAMO LA FATTURA CHE ACCIAIERIE UMBRE CI HA MANDATO per il ferro già arrivato (FR-2026-871, ordine 4500000001).",
  "r": "Merce e fattura arrivano in momenti diversi: all'arrivo della merce si carica il magazzino, con la fattura si registrano debito verso il fornitore e IVA. Il programma confronta fattura e ordine: se il prezzo non coincide te lo segnala prima di pagare."
 },
 "MIRO: fattura del riordino": {
  "g": "REGISTRIAMO ANCHE LA FATTURA DEL RIORDINO (FR-2026-902): stesso fornitore, secondo ordine.",
  "r": "Ogni ordine ha la sua fattura: abbinarle una per una evita di pagare due volte o di pagare merce che non è mai arrivata."
 },
 "CO11N: Taglio 75 ore, WIP 4.380": {
  "g": "CONFERMIAMO LE ORE DI TAGLIO sull'ordine 1000001 (300 transenne): 75 ore di lavoro a 28 euro l'ora.",
  "r": "Il costo di una transenna non è solo ferro: sono anche ore di operaio e di macchina. Dichiarare le ore fa crescere il lavoro in corso sull'ordine: così sai quanto ti è già costato il lotto prima di finirlo."
 },
 "CO11N: Piegatura 60 ore, WIP 6.060": {
  "g": "CONFERMIAMO LE ORE DI PIEGATURA sullo STESSO ordine: 60 ore, seconda fase.",
  "r": "In questo ordine le fasi si sommano sullo stesso lavoro in corso: non nascono semilavorati intermedi né magazzini a metà. È il modo di lavorare quando le fasi sono in sequenza nello stesso reparto."
 },
 "CO11N: Saldatura 120 ore, WIP 9.420": {
  "g": "CONFERMIAMO LE ORE DI SALDATURA: 120 ore, terza e ultima fase. L'ordine è completo di lavorazioni ma i pezzi non sono ancora a magazzino.",
  "r": "Finché non carichi i pezzi finiti a magazzino, tutto il costo (ferro più ore) resta 'in lavorazione': non è né un costo del mese né una scorta. È il lavoro in corso, che si chiude con l'entrata della merce."
 },
 "261: consuma 160 kg per il HALB": {
  "g": "PRELEVIAMO 160 KG DI FERRO PER IL SEMILAVORATO a scorta (ordine 1000002).",
  "r": "Il semilavorato SL-TAGLIO è un prodotto a sé: ha il suo ordine, il suo ferro e le sue ore. Il prelievo toglie il ferro dal magazzino e lo mette sul costo di quell'ordine, non su quello delle transenne."
 },
 "CO11N: conferma 5 ore del HALB": {
  "g": "CONFERMIAMO LE 5 ORE DI TAGLIO DEL SEMILAVORATO sull'ordine 1000002.",
  "r": "Anche l'ordine autonomo accumula le sue ore: ferro più lavoro fanno il costo del lotto (292 euro per 20 pezzi). Sapere quanto costa un semilavorato permette di valorizzarlo quando resta a scorta."
 },
 "Controlla WIP e stock: due concetti distinti": {
  "g": "FACCIAMO IL PUNTO SU DUE COSE CHE SI CONFONDONO: lo STOCK (merce finita o semilavorata a magazzino) e il WIP (lavori ancora in corso sugli ordini).",
  "r": "Il capo magazzino dice 'ho 20 semilavorati', il controller dice 'ho 292 euro di costo del lotto'. Sono due viste della stessa realtà e devono combaciare: se non combaciano c'è un errore da cercare prima di andare avanti.",
  "a": "Ferro 740 kg (703 euro) · 20 SL-TAGLIO (292 euro) · 300 TR-STD (9.420 euro) · WIP delle transenne a zero; magazzino fisico (WMS) e contabile (IM) uguali. Una lettura: non si registra niente."
 },
 "VF01: fattura Beta": {
  "g": "FATTURIAMO A BETA le transenne spedite il 15/12 (consegna 80000001).",
  "r": "La fattura è il momento in cui la vendita diventa un credito: finché non fatturi, il cliente non ti deve niente. Qui nascono anche lo sconto concordato e la provvigione al 3% dovuta all'agente."
 },
 "VF01: fattura Delta": {
  "g": "FATTURIAMO A DELTA le transenne della seconda consegna (80000002).",
  "r": "Stessa regola della fattura a Beta: la consegna fisica chiude il magazzino, la fattura apre il credito. Sono due eventi distinti, anche se nel programma li lega il numero di consegna."
 },
 "Trasmetti le due fatture allo SdI": {
  "g": "INVIAMO LE DUE FATTURE ALLO SDI, il sistema che in Italia riceve tutte le fatture elettroniche.",
  "r": "Per un'impresa italiana una fattura non passata dallo SdI non esiste. Dopo l'invio non si può più correggere: se hai sbagliato, si emette una nota di credito. Per questo si controlla prima di trasmettere."
 },
 "FB60: fattura del corriere per le due spedizioni": {
  "g": "REGISTRIAMO LA FATTURA DEL CORRIERE che ha portato le due spedizioni a Beta e Delta (140 euro + IVA).",
  "r": "Il trasporto è un costo di vendita: va in contabilità nel mese in cui è sostenuto, con l'IVA che recuperiamo. Registrarlo con la data giusta ti dà il margine vero delle due vendite."
 },
 "Anticipo su fattura: la banca anticipa l’80% di Beta": {
  "g": "CHIEDIAMO ALLA BANCA UN ANTICIPO SULLA FATTURA DI BETA: ci dà subito l'80% (circa 10.330 euro) in cambio di una commissione.",
  "r": "Beta pagherà tra trenta giorni, ma fornitori e macchinari vanno pagati adesso. L'anticipo dà liquidità subito. Attenzione: non è un incasso, è un prestito garantito dalla fattura; il credito verso Beta resta aperto finché Beta non paga."
 },
 "F-53: paga il ferro": {
  "g": "PAGHIAMO ACCIAIERIE UMBRE: la fattura (le due del ferro) (4.318,80 euro in totale) è un debito già registrato e ora esce il bonifico dalla banca.",
  "r": "Finché non paghi, il debito resta aperto e la banca non scende: i due saldi sarebbero falsi. Pagare porta a zero il conto del fornitore e fa tornare l'estratto conto della banca uguale alla contabilità. Qui si paga prima della scadenza (60 giorni) proprio grazie ai soldi dell'anticipo."
 },
 "F-53: paga i macchinari": {
  "g": "PAGHIAMO MACCHINE ALFA: la fattura dei macchinari (52.460 euro) è un debito già registrato e ora esce il bonifico dalla banca.",
  "r": "Finché non paghi, il debito resta aperto e la banca non scende: i due saldi sarebbero falsi. Pagare porta a zero il conto del fornitore e fa tornare l'estratto conto della banca uguale alla contabilità."
 },
 "FB60: bolletta del telefono e internet di dicembre": {
  "g": "REGISTRIAMO LA BOLLETTA DEL TELEFONO E INTERNET di dicembre (60 euro + IVA).",
  "r": "Le spese generali sono costi di periodo: si registrano nel mese a cui appartengono, anche se le paghi dopo. L'IVA della bolletta è detraibile perché il servizio serve all'attività."
 },
 "FB60: hotel della trasferta alla fiera di Bologna": {
  "g": "REGISTRIAMO L'HOTEL DELLA TRASFERTA ALLA FIERA DI BOLOGNA (150 euro, IVA al 10%).",
  "r": "Gli alberghi hanno l'aliquota IVA ridotta al 10%: è un buon esempio di come l'aliquota cambia secondo il servizio. La trasferta è un costo di viaggio dell'azienda."
 },
 "FB60: riparazione della saldatrice": {
  "g": "REGISTRIAMO LA RIPARAZIONE DELLA SALDATRICE: manutenzione ordinaria, 300 euro + IVA.",
  "r": "Una riparazione che ripristina il funzionamento è un costo del periodo; se invece allungasse la vita della macchina sarebbe incrementativa e si capitalizzerebbe. Qui è ordinaria: va tutta a costo."
 },
 "F-53: paga il corriere": {
  "g": "PAGHIAMO TRASPORTI TOSCANI: la fattura TT-2026-881 (trasporto delle due spedizioni) è un debito già registrato e ora esce il bonifico dalla banca.",
  "r": "Finché non paghi, il debito resta aperto e la banca non scende: i due saldi sarebbero falsi. Pagare porta a zero il conto del fornitore e fa tornare l'estratto conto della banca uguale alla contabilità."
 },
 "F-53: paga il telefono": {
  "g": "PAGHIAMO TELECOMUNICAZIONI ETRURIA: la fattura TEL-2026-1201 (telefono e internet di dicembre) è un debito già registrato e ora esce il bonifico dalla banca.",
  "r": "Finché non paghi, il debito resta aperto e la banca non scende: i due saldi sarebbero falsi. Pagare porta a zero il conto del fornitore e fa tornare l'estratto conto della banca uguale alla contabilità."
 },
 "F-53: paga l’hotel": {
  "g": "PAGHIAMO HOTEL FIERA BOLOGNA: la fattura HFB-3317 (una notte alla fiera) è un debito già registrato e ora esce il bonifico dalla banca.",
  "r": "Finché non paghi, il debito resta aperto e la banca non scende: i due saldi sarebbero falsi. Pagare porta a zero il conto del fornitore e fa tornare l'estratto conto della banca uguale alla contabilità."
 },
 "F-53: paga il carburante": {
  "g": "PAGHIAMO CARBURANTI VALDARNO: la fattura CV-2026-0457 (carburante) è un debito già registrato e ora esce il bonifico dalla banca.",
  "r": "Finché non paghi, il debito resta aperto e la banca non scende: i due saldi sarebbero falsi. Pagare porta a zero il conto del fornitore e fa tornare l'estratto conto della banca uguale alla contabilità."
 },
 "F-53: paga la cena di rappresentanza": {
  "g": "PAGHIAMO ENOTECA IL CEPPO: la fattura ENO-2026-212 (cena di rappresentanza) è un debito già registrato e ora esce il bonifico dalla banca.",
  "r": "Finché non paghi, il debito resta aperto e la banca non scende: i due saldi sarebbero falsi. Pagare porta a zero il conto del fornitore e fa tornare l'estratto conto della banca uguale alla contabilità."
 },
 "F-53: paga l’officina": {
  "g": "PAGHIAMO OFFICINA MECCANICA TOSI: la fattura OT-2026-77 (riparazione della saldatrice) è un debito già registrato e ora esce il bonifico dalla banca.",
  "r": "Finché non paghi, il debito resta aperto e la banca non scende: i due saldi sarebbero falsi. Pagare porta a zero il conto del fornitore e fa tornare l'estratto conto della banca uguale alla contabilità."
 },
 "Mutuo: la banca presta 30.000 € per le macchine": {
  "g": "OTTENIAMO UN MUTUO DI 30.000 EURO dalla Banca Popolare dell'Umbria per pagare i macchinari: 24 rate mensili al 4,8%.",
  "r": "I soldi del mutuo entrano in banca ma non sono un ricavo: sono un debito da restituire con gli interessi. Prima di firmare si calcola il piano per vedere la rata (1.313,46 euro) senza registrare nulla: è quello che chiede qualunque cliente alla banca."
 },
 "Leggi il piano di ammortamento del mutuo": {
  "g": "LEGGIAMO IL PIANO DI AMMORTAMENTO: ogni rata contiene una parte di capitale e una di interessi.",
  "r": "Gli interessi sono un costo, il capitale restituito no. Nelle prime rate gli interessi pesano di più perché il debito è tutto da restituire. A fine anno devi sapere quanta parte del debito scade entro 12 mesi e quanta oltre: il bilancio le separa.",
  "a": "Rata 1 = 1.313,46 (capitale 1.193,46 + interessi 120). Rata 24 quasi tutta capitale. A fine anno il debito è 30.000: una parte entro 12 mesi e il resto oltre. Una lettura: non si registra niente."
 },
 "Parcella del commercialista con ritenuta d’acconto": {
  "g": "REGISTRIAMO LA PARCELLA DEL COMMERCIALISTA (onorario 1.000 + cassa previdenza 4% + IVA 22%) con la RITENUTA D'ACCONTO del 20%.",
  "r": "Il professionista ti addebita onorario, cassa e IVA; sul solo onorario tu trattieni il 20% e lo versi tu all'Erario al posto suo. Alla registrazione la ritenuta non si scrive: nasce quando paghi."
 },
 "FB70: noleggio di transenne a Edil Sigma": {
  "g": "FATTURIAMO IL NOLEGGIO DELLE TRANSENNE A EDIL SIGMA (1.000 euro + IVA).",
  "r": "Non si vendono solo prodotti: anche i servizi, come il noleggio, generano ricavi e IVA. Il credito verso Edil Sigma sarà saldato con una cambiale."
 },
 "Edil Sigma accetta una cambiale tratta": {
  "g": "EDIL SIGMA ACCETTA UNA CAMBIALE TRATTA: invece di pagare subito si impegna a pagare il 20/02/2027.",
  "r": "Un cliente senza liquidità ti firma una cambiale: il credito cambia forma, da fattura a titolo che puoi anche portare in banca. La cambiale ha un bollo, a carico di chi la emette."
 },
 "L’assicurazione riconosce un indennizzo": {
  "g": "L'ASSICURAZIONE CI RICONOSCE 500 EURO per un sinistro del 10/12.",
  "r": "Un indennizzo non è un ricavo di vendita: è una sopravvenienza attiva (evento fuori dall'attività normale), senza fattura e senza IVA. Rilevarlo ora crea il credito verso la compagnia, che incasseremo dopo."
 },
 "Paga il commercialista con un assegno: trattieni la ritenuta": {
  "g": "PAGHIAMO LA PARCELLA DEL COMMERCIALISTA CON UN ASSEGNO, TRATTENENDO LA RITENUTA: il professionista riceve il netto (1.068,80) e i 200 di ritenuta restano da versare all'Erario.",
  "r": "Chi paga un professionista fa da sostituto d'imposta: trattiene il 20% dell'onorario e lo versa lui. L'assegno emesso non muove subito la banca: lo farà quando il commercialista lo incassa."
 },
 "Vendi il carrello elevatore: minusvalenza": {
  "g": "VENDIAMO IL CARRELLO ELEVATORE (CE-0004) A 10.500 euro: in bilancio vale di più, quindi ci rimettiamo.",
  "r": "Prima si calcola l'ammortamento fino al giorno della vendita, poi si confronta il prezzo con il valore netto contabile. Prezzo più basso del valore = minusvalenza (perdita); più alto = plusvalenza (utile). Nella cessione c'è anche l'IVA al 22%."
 },
 "Vendi la sega circolare: plusvalenza": {
  "g": "VENDIAMO LA SEGA CIRCOLARE (CE-0005) A 2.800 euro: qui il prezzo supera il valore in bilancio, quindi guadagniamo.",
  "r": "Stesso procedimento del carrello, risultato opposto: prezzo di vendita meno valore netto contabile dà una plusvalenza. Il cespite esce dal registro e il fondo ammortamento si azzera."
 },
 "Leasing: il nuovo carrello elevatore a batteria": {
  "g": "FIRMIAMO UN CONTRATTO DI LEASING per un carrello elevatore a batteria (valore 18.000, maxicanone 1.800, 35 canoni da 480, riscatto 180).",
  "r": "Con il leasing usi il bene ma non lo possiedi fino al riscatto: per questo non entra tra i cespiti e paghi canoni che sono costi. Il maxicanone, pagato subito, riguarda tutta la durata del contratto."
 },
 "La banca addebita l’assegno del commercialista": {
  "g": "LA BANCA ADDEBITA L'ASSEGNO emesso al commercialista (1.068,80).",
  "r": "Un assegno emesso non muove subito la banca: ci vuole il giorno in cui chi lo riceve lo incassa. Fino ad allora c'è un debito 'in circolazione'; ora l'estratto conto e la contabilità tornano uguali."
 },
 "Sconta in banca la cambiale di Edil Sigma": {
  "g": "SCONTIAMO IN BANCA LA CAMBIALE DI EDIL SIGMA: la banca ci dà subito 1.206,17 euro trattenendo interessi e commissione.",
  "r": "Sconto vuol dire 'ti pago oggi la cambiale che scade a febbraio, togliendo un interesse'. Il rischio però resta nostro: se Edil Sigma non paga, la banca ci riaddebita la cambiale."
 },
 "Incassa l’indennizzo": {
  "g": "INCASSIAMO I 500 EURO DELL'INDENNIZZO dell'assicurazione.",
  "r": "Il ricavo era già stato rilevato quando la compagnia ha riconosciuto il rimborso: adesso arrivano solo i soldi, e il credito verso la compagnia si chiude. Non si raddoppia il ricavo."
 },
 "F-28: incassa le due cessioni": {
  "g": "INCASSIAMO DA USATO EPSILON le due cessioni (carrello e sega): 16.226 euro in un unico bonifico.",
  "r": "Il cliente ti ha già pagato o sta per farlo: l'incasso trasforma il credito in soldi in banca e chiude la partita nel partitario del cliente."
 },
 "F-28: Delta paga in anticipo": {
  "g": "DELTA NOLEGGI PAGA IN ANTICIPO la sua fattura: 8.608,32 euro.",
  "r": "Un cliente che paga prima della scadenza trasforma un credito in liquidità. Resta aperto solo Beta, la cui fattura è già stata anticipata dalla banca."
 },
 "Calcola le paghe di dicembre": {
  "g": "CALCOLIAMO LE PAGHE DI DICEMBRE per i tre dipendenti: lordo, trattenute, tredicesima e netto.",
  "r": "Il cedolino è un calcolo, non una registrazione: prima si controlla che i numeri siano giusti (netti 5.865,08, costo per l'azienda 10.426,96), poi si porta in contabilità. Gli assunti a dicembre hanno un solo mese."
 },
 "Registra le paghe in contabilità": {
  "g": "REGISTRIAMO IN CONTABILITÀ IL COSTO DEL PERSONALE: salari, oneri sociali e TFR, con i debiti verso dipendenti, INPS, INAIL ed Erario.",
  "r": "Il costo del lavoro non è solo il netto in busta: ci sono i contributi a carico dell'azienda, il TFR che matura e le trattenute da versare. Tutto questo diventa debito, da estinguere in momenti diversi."
 },
 "Paga gli stipendi": {
  "g": "PAGHIAMO IL NETTO AI DIPENDENTI: 5.865,08 euro.",
  "r": "Gli stipendi si pagano entro fine mese; contributi e ritenute no: si versano con l'F24 a gennaio e a fine anno restano debiti. Le addizionali 2026 non sono ancora state trattenute, quindi non sono un debito di dicembre."
 },
 "Risconto attivo sull’assicurazione": {
  "g": "RISCONTIAMO L'ASSICURAZIONE: della polizza pagata 1.200 euro, solo 31 giorni (101,92) sono costo 2026; il resto (1.098,08) riguarda il 2027.",
  "r": "È il principio di competenza: un costo appartiene all'anno in cui si usa il servizio, non a quello in cui paghi. Senza il risconto il 2026 sembrerebbe più povero e il 2027 più ricco."
 },
 "Rateo passivo sugli interessi del mutuo": {
  "g": "REGISTRIAMO IL RATEO DEGLI INTERESSI DEL MUTUO: 14 giorni di interessi (54,19 euro) sono del 2026 anche se li pagheremo il 18/01.",
  "r": "Il rateo è l'opposto del risconto: un costo già maturato ma non ancora pagato. Senza di esso il bilancio 2026 non mostrerebbe un debito per interessi che esiste davvero."
 },
 "Risconto attivo sul maxicanone del leasing": {
  "g": "RISCONTIAMO IL MAXICANONE DEL LEASING: pagati 1.800 euro il 23/12 per tutti i 36 mesi, quasi tutto (1.785,22) appartiene agli anni futuri.",
  "r": "Il maxicanone è un anticipo su tutta la durata del contratto: solo pochi giorni sono del 2026. Mettere tutto a costo ora deformerebbe il risultato dell'anno."
 },
 "Svalutazione crediti: lo 0,5% dei crediti verso clienti": {
  "g": "ACCANTONIAMO LA SVALUTAZIONE CREDITI dello 0,5% sul solo credito rimasto (Beta, 12.912,48 euro): 64,56 euro.",
  "r": "Qualche cliente può non pagare mai: la prudenza chiede di mettere da parte un fondo. Lo 0,5% è il limite entro cui il fisco ammette la deduzione, e si calcola solo sui crediti ancora aperti."
 },
 "Imposta di bollo del 4° trimestre": {
  "g": "CONTROLLIAMO SE C'È IMPOSTA DI BOLLO DA VERSARE per il quarto trimestre.",
  "r": "Il bollo si applica alle fatture senza IVA di importo oltre 77,47 euro. Le nostre hanno tutte l'IVA e la cambiale ha già la marca da bollo: quindi non c'è niente da versare. Capirlo è parte del lavoro.",
  "a": "Nessuna fattura senza IVA oltre 77,47 € e bollo della cambiale già pagato: non si registra niente."
 },
 "AFAB: ammortamenti di dicembre": {
  "g": "CALCOLIAMO GLI AMMORTAMENTI DI DICEMBRE sulle tre macchine rimaste: 241,67 euro.",
  "r": "Una macchina si paga una volta ma serve per anni: il costo si divide in quote annuali (qui mensili). Carrello e sega sono già ammortizzati fino al giorno della vendita, quindi non hanno quota di dicembre."
 },
 "Prepara l’inventario periodico: perimetro, cut-off e documenti": {
  "g": "PREPARIAMO L'INVENTARIO PRIMA DI CONTARE: decidiamo che cosa si conta, fino a quale momento e con quali documenti.",
  "r": "Un inventario fatto senza regole non si può verificare: bisogna sapere dove si conta, fino a quando vale il conteggio (cut-off) e con quali liste. Senza questa preparazione le differenze non si spiegano.",
  "a": "Hai preso nota di che cosa si conta (ferro, semilavorati, prodotti finiti), dove, del cut-off al 31/12 e della lista di conta cieca. Controllato che non ci siano compiti RF aperti. Una lettura: non si registra niente."
 },
 "Ammanco di ferro: cerca la causa e fatti autorizzare la rettifica": {
  "g": "CERCHIAMO LA CAUSA DEL FERRO MANCANTE prima di rettificare la giacenza.",
  "r": "Una differenza di inventario non si rettifica a occhi chiusi: si cerca prima il documento che la spiega e si fa autorizzare. Qui un buono di prelievo cartaceo non registrato spiega i 12 kg.",
  "a": "Hai trovato il buono di prelievo in reparto, il responsabile ha autorizzato la rettifica con AUT-2026-12 e hai scritto la causale nella lista di conta. Una lettura: non si registra niente."
 },
 "LI21: registra le differenze in contabilità": {
  "g": "REGISTRIAMO IN CONTABILITÀ LE DIFFERENZE DI INVENTARIO: mancano 12 kg di ferro e un semilavorato (26 euro in tutto).",
  "r": "Finora la differenza è solo fisica, nel magazzino. Con questo passo diventa un costo, al valore standard: altrimenti il magazzino contabile mostrerebbe merce che non c'è."
 },
 "Valorizza la rimanenza di ferro con i quattro metodi": {
  "g": "VALORIZZIAMO LA RIMANENZA DI FERRO CON QUATTRO METODI: FIFO, LIFO, costo medio ponderato e costo standard.",
  "r": "La stessa merce può valere importi diversi secondo il metodo scelto: il bilancio ha regole proprie, ma conoscere i quattro metodi serve a capire da dove nascono le differenze di valore.",
  "a": "728 kg: FIFO 768 · LIFO 728 · medio ponderato 736,82 · standard 691,60 (quello usato in bilancio). Una lettura: non si registra niente."
 },
 "Controllo di gestione: separa centri di costo, responsabilità di ricavo e margini": {
  "g": "SEPARIAMO IL CONTROLLO DI GESTIONE IN QUATTRO DOMANDE: dove nasce il costo, chi ne è responsabile, su quale commessa lo carico e quale mercato ha prodotto il ricavo.",
  "r": "Il controller non guarda solo il totale: guarda dove i soldi sono stati spesi e da chi. È ciò che permette di dire 'questa commessa guadagna, quella no' e di non contare due volte lo stesso costo."
 },
 "KO88: chiudi i due ordini indipendenti": {
  "g": "CHIUDIAMO I DUE ORDINI DI PRODUZIONE INDIPENDENTI: confrontiamo costi effettivi e costi standard.",
  "r": "Chiudere un ordine vuol dire 'è finito, non ci metto più nulla'. Il programma calcola la varianza (effettivo meno standard) e la porta a conto economico; qui è zero, quindi non si scrive niente."
 },
 "Rileggi il giornale dopo il tentativo di ragioneria": {
  "g": "RILEGGIAMO IL GIORNALE DOPO IL TENTATIVO fatto nel laboratorio di ragioneria.",
  "r": "Una cosa è provare a scrivere la scrittura, un'altra è vedere che cosa ha registrato il programma. Il confronto è il punto in cui si impara: ogni errore resta come evidenza per il docente."
 },
 "Apri i mastrini e riconciliali con il giornale": {
  "g": "APRIAMO I MASTRINI E LI RICONCILIAMO CON IL GIORNALE: per ogni conto somma Dare e Avere e confronta con il saldo.",
  "r": "Il giornale è la cronologia, il mastrino è la storia di un solo conto. Devono dire la stessa cosa: se un saldo non torna, c'è un'operazione registrata male o sul conto sbagliato."
 },
 "FBL1N: interroga il partitario di Immobiliare Arno": {
  "g": "INTERROGHIAMO IL PARTITARIO DI UN FORNITORE (Immobiliare Arno): fatture, pagamenti e saldo.",
  "r": "Il partitario è l'estratto conto di un fornitore: tutte le fatture e tutti i pagamenti. È ciò che apri quando il fornitore telefona e dice 'mi dovete dei soldi'."
 },
 "FBL5N: interroga il partitario del cliente Beta": {
  "g": "INTERROGHIAMO IL PARTITARIO DEL CLIENTE BETA: la fattura del 15/12 è aperta e vale 12.912,48 euro.",
  "r": "Il partitario del cliente mostra cosa ci deve e da quando. Qui la fattura è aperta perché Beta ha 30 giorni; è il credito che andrà in bilancio."
 },
 "Riconcilia i conti 11 e 20 con i partitari al 31/12": {
  "g": "CONFRONTIAMO I CONTI GENERALI DI CLIENTI E FORNITORI CON LA SOMMA DEI LORO PARTITARI al 31/12.",
  "r": "Il conto generale dei clienti deve essere uguale alla somma dei saldi dei singoli clienti. Se non lo è, qualcuno ha scritto direttamente sul conto generale senza passare dalla fattura: è un errore da cercare prima della chiusura."
 },
 "Liquida l’IVA di dicembre": {
  "g": "LIQUIDIAMO L'IVA DI DICEMBRE: IVA sulle vendite meno IVA sugli acquisti.",
  "r": "L'IVA incassata dai clienti si compensa con quella pagata ai fornitori. A dicembre l'IVA a credito supera quella a debito per i grossi acquisti di macchinari: ne esce un credito che si porta in avanti."
 },
 "Leggi il conto economico di dicembre": {
  "g": "LEGGIAMO IL CONTO ECONOMICO DI DICEMBRE: ricavi, costi di produzione, personale, ammortamenti e finanza.",
  "r": "Prima di chiudere l'esercizio devi capire se il risultato ha senso: ricavi e costi che conosci devono ritrovarsi nelle voci. Se qualcosa non torna, è il momento di accorgersene.",
  "a": "Vedi vendite nette 17.640 con costo del venduto 9.420, produzione, magazzino, paghe, ammortamenti, minusvalenza e plusvalenza, finanza. Una lettura: non si registra niente."
 },
 "Chiudi l’esercizio 2026": {
  "g": "CHIUDIAMO L'ESERCIZIO 2026: i conti economici si azzerano nell'utile e quelli patrimoniali si chiudono nel bilancio.",
  "r": "A fine anno costi e ricavi devono ripartire da zero: il loro saldo diventa utile (o perdita) dell'esercizio. Dopo la chiusura nessuna scrittura può più avere data 2026."
 },
 "Riapri i conti al 1° gennaio 2027": {
  "g": "RIAPRIAMO I CONTI AL 1° GENNAIO 2027: i saldi di bilancio diventano i saldi iniziali del nuovo anno.",
  "r": "L'azienda non ricomincia da zero: crediti, debiti, macchine e banca passano al nuovo anno. Solo costi e ricavi ripartono da capo."
 },
 "Storna i risconti e i ratei": {
  "g": "STORNIAMO RISCONTI E RATEI al 1° gennaio: ciò che a dicembre abbiamo rinviato o accantonato torna nell'anno giusto.",
  "r": "Il risconto sposta un costo al futuro, lo storno lo riporta nell'anno di competenza. Così il 2027 si trova con undici mesi di polizza e il 2026 con il suo mese."
 },
 "F-28: Beta paga la fattura alla scadenza": {
  "g": "BETA PAGA LA SUA FATTURA ALLA SCADENZA (14/01/2027): 12.912,48 euro.",
  "r": "Il credito verso Beta si trasforma in soldi. Quei soldi servono a restituire l'anticipo che la banca ci aveva già dato (passo successivo)."
 },
 "La banca si ripaga l’anticipo con gli interessi": {
  "g": "LA BANCA SI RIPAGA L'ANTICIPO: ci addebita 10.329,98 euro più 25 di interessi.",
  "r": "L'anticipo era un prestito garantito dalla fattura di Beta: appena Beta paga, la banca si riprende il capitale e addebita gli interessi. Il debito verso la banca si chiude."
 },
 "F24: versa ritenute e contributi di dicembre": {
  "g": "VERSIAMO CON F24 RITENUTE E CONTRIBUTI DI DICEMBRE: 972,16 euro di ritenute e 2.956,71 di INPS.",
  "r": "Ciò che hai trattenuto ai dipendenti e i contributi non sono tuoi: sono debiti verso Erario e INPS, da pagare entro il 16 del mese dopo."
 },
 "F24 codice 1040: versa la ritenuta del commercialista": {
  "g": "VERSIAMO LA RITENUTA DEL COMMERCIALISTA (codice tributo 1040): 200 euro.",
  "r": "Hai trattenuto 200 euro al professionista: devi versarli tu all'Erario con F24. Il 16/01 cade di sabato, quindi la scadenza slitta a lunedì 18."
 },
 "Paga la prima rata del mutuo": {
  "g": "PAGHIAMO LA PRIMA RATA DEL MUTUO: 1.313,46 euro.",
  "r": "Ogni rata restituisce una parte di capitale e paga gli interessi. Per gli interessi di dicembre avevamo già messo da parte il rateo: per questo a gennaio ne restano meno."
 },
 "Primo canone del leasing": {
  "g": "PAGHIAMO IL PRIMO CANONE DEL LEASING: 480 euro + IVA.",
  "r": "Ogni mese un canone, che è un costo del periodo. Il carrello non è tuo, quindi non lo ammortizzi."
 },
 "Preleva 200 € dalla banca per la cassa contanti": {
  "g": "PRELEVIAMO 200 EURO DALLA BANCA PER LA CASSA CONTANTI.",
  "r": "Per le piccole spese serve contante in cassa. Il prelievo non è un costo: è solo un giro di soldi da un conto all'altro."
 },
 "Scontrino della ferramenta: dischi da taglio pagati in contanti": {
  "g": "REGISTRIAMO UNO SCONTRINO PAGATO IN CONTANTI: dischi da taglio e guanti, 48,80 euro.",
  "r": "Lo scontrino non è una fattura: l'IVA non è detraibile, quindi tutto l'importo diventa costo. È ciò che capita nelle piccole spese di ogni azienda."
 },
 "Fattura o scontrino? Leggi la differenza": {
  "g": "CONFRONTIAMO I DOCUMENTI CHE UN'AZIENDA RICEVE: fattura elettronica, scontrino, ricevuta del POS, biglietto del treno.",
  "r": "Il tipo di documento decide se l'IVA si recupera e se il costo è deducibile. Sbagliare documento vuol dire perdere IVA o dedurre un costo che il fisco non ammette.",
  "a": "Hai letto la differenza: fattura = IVA detraibile se inerente; scontrino = IVA mai detraibile; ricevuta del POS = prova della tracciabilità; biglietto = costo senza IVA recuperabile. Una lettura: non si registra niente."
 },
 "Nota spese dell’amministratore: trasferta a Milano": {
  "g": "REGISTRIAMO LA NOTA SPESE DELL'AMMINISTRATORE per la trasferta a Milano: 124 euro.",
  "r": "Un rimborso spese non è un compenso: niente contributi e niente ritenute. È un debito della società verso l'amministratore, da restituire."
 },
 "Rimborsa la nota spese all’amministratore": {
  "g": "RIMBORSIAMO LA NOTA SPESE ALL'AMMINISTRATORE con un bonifico di 124 euro.",
  "r": "Il rimborso chiude il debito della nota spese: l'amministratore ha anticipato soldi suoi e li riavuti indietro."
 },
 "Compenso dell’amministratore di gennaio": {
  "g": "REGISTRIAMO IL COMPENSO DI GENNAIO DELL'AMMINISTRATORE: 2.000 euro, con contributi INPS e ritenuta.",
  "r": "Il compenso, a differenza del rimborso, ha contributi e ritenute. Dal lordo si ricava il netto: lordo meno INPS a carico suo e meno ritenuta."
 },
 "Paga il netto all’amministratore": {
  "g": "PAGHIAMO IL NETTO DEL COMPENSO all'amministratore: 1.360,18 euro.",
  "r": "Si paga solo il netto: INPS e ritenute restano debiti da versare con l'F24 entro il 16/02."
 },
 "Leggi: compenso, rimborso e principio di cassa": {
  "g": "LEGGIAMO I MASTRINI per distinguere compenso e rimborso e capire il principio di cassa.",
  "r": "Un compenso di dicembre pagato a gennaio si deduce l'anno dopo (principio di cassa per gli amministratori): sapere quando è deducibile evita errori nella dichiarazione.",
  "a": "Conto 27.10 a zero; INPS 700,60 e ritenute 406,29 ancora aperti fino all'F24 di febbraio. Una lettura: non si registra niente."
 },
 "OB08: inserisci i cambi del dollaro": {
  "g": "INSERIAMO I CAMBI DEL DOLLARO: due tassi (1,0850 dal 25/01 e 1,0700 dal 29/01).",
  "r": "Le fatture in dollari vanno trasformate in euro al cambio del giorno. Senza il tasso il programma non sa convertire: è come cambiare soldi in banca."
 },
 "Acquisto dalla Germania: la fattura di Farben Müller (UE)": {
  "g": "REGISTRIAMO LA FATTURA DI UN FORNITORE TEDESCO (Farben Müller): 1.000 euro senza IVA.",
  "r": "Dentro l'Unione Europea il fornitore fattura senza IVA: l'IVA la aggiungiamo noi con l'integrazione (passo successivo). Il costo è quello netto."
 },
 "Integra la fattura UE: IVA a debito e a credito (TD18)": {
  "g": "INTEGRIAMO LA FATTURA UE: aggiungiamo l'IVA italiana (220 euro) a debito e a credito.",
  "r": "L'IVA a debito e a credito si compensano: l'effetto sulla liquidazione è zero, ma l'operazione deve comparire nei registri IVA (documento TD18)."
 },
 "Consulenza dagli USA in dollari: Gamma Steel (reverse charge TD17)": {
  "g": "REGISTRIAMO UNA CONSULENZA DAGLI USA IN DOLLARI: 1.200 USD di Gamma Steel, con reverse charge.",
  "r": "La fattura è in dollari: la si trasforma in euro al cambio del giorno (1,0850). Il servizio è reso da un'impresa extra-UE, quindi l'IVA la assolviamo noi con il reverse charge."
 },
 "Servizio a un’impresa austriaca: fattura senza IVA a Bau Alpen": {
  "g": "FATTURIAMO UN SERVIZIO A UN'IMPRESA AUSTRIACA (Bau Alpen): 2.500 euro senza IVA.",
  "r": "Un servizio a un'impresa estera non è soggetto a IVA in Italia (art. 7-ter): il cliente la assolve nel suo paese. Ricavo pieno, IVA zero."
 },
 "Servizio a un cliente USA in dollari: fattura a Zeta Barriers": {
  "g": "FATTURIAMO UN SERVIZIO A UN CLIENTE USA IN DOLLARI (Zeta Barriers): 3.000 USD, circa 2.765 euro.",
  "r": "La fattura è in dollari: nel programma nasce in euro al cambio del giorno. Il cambio di oggi sarà diverso da quello del giorno in cui ti pagheranno: la differenza sarà un utile o una perdita su cambi."
 },
 "F-53: paga Farben Müller con un bonifico SEPA": {
  "g": "PAGHIAMO FARBEN MÜLLER: la fattura FM-2027-0042 (vernice antiruggine, 1.000 euro) è un debito già registrato e ora esce il bonifico dalla banca.",
  "r": "Finché non paghi, il debito resta aperto e la banca non scende: i due saldi sarebbero falsi. Pagare porta a zero il conto del fornitore e fa tornare l'estratto conto della banca uguale alla contabilità. Il bonifico è in euro, quindi non ci sono differenze di cambio."
 },
 "Paga Gamma Steel in dollari: perdita su cambi": {
  "g": "PAGHIAMO GAMMA STEEL IN DOLLARI: 1.200 USD al cambio del giorno (1,0700), cioè 1.121,50 euro.",
  "r": "Il cambio è passato da 1,0850 a 1,0700: il dollaro vale meno in euro, ma noi paghiamo di più (1.121,50 contro 1.105,99). La differenza di 15,51 euro è una perdita su cambi."
 },
 "F-28: incassa Bau Alpen": {
  "g": "INCASSIAMO DA BAU ALPEN i 2.500 euro del servizio.",
  "r": "Il cliente ti ha già pagato o sta per farlo: l'incasso trasforma il credito in soldi in banca e chiude la partita nel partitario del cliente."
 },
 "Incassa Zeta Barriers in dollari: utile su cambi": {
  "g": "INCASSIAMO ZETA BARRIERS IN DOLLARI: 3.000 USD al cambio del giorno (1,0700), cioè 2.803,74 euro.",
  "r": "Il credito era iscritto a 2.764,98 euro. Incassiamo di più perché il dollaro è salito rispetto all'euro: la differenza di 38,76 euro è un utile su cambi."
 },
 "VA01: Kraus Bau ordina 60 transenne (Germania)": {
  "g": "REGISTRIAMO L'ORDINE DI KRAUS BAU (Germania): 60 transenne TR-STD, 3.600 euro, consegna richiesta entro il 10/02.",
  "r": "L'ordine è l'impegno del cliente. Verso un'impresa UE con partita IVA verificata la cessione è non imponibile (art. 41). Il semaforo rosso ti dice che le transenne non ci sono ancora: bisogna produrle."
 },
 "VA01: Liberty Barriers ordina 40 transenne (USA)": {
  "g": "REGISTRIAMO L'ORDINE DI LIBERTY BARRIERS (USA): 40 transenne TR-STD, 2.400 euro, resa FCA Livorno.",
  "r": "Verso un cliente extra-UE l'operazione è un'esportazione: non imponibile (art. 8). L'ordine fissa prezzo, quantità e resa: la resa FCA decide fino a dove arriva la nostra responsabilità."
 },
 "ME21N: ordina 1.000 kg di ferro": {
  "g": "ORDINIAMO 1.000 KG DI FERRO ad Acciaierie Umbre (1.000 euro).",
  "r": "Per le 100 transenne servono 800 kg di ferro (8 kg ciascuna) e ne abbiamo 728: il resto va comprato. Si ordina 1.000 kg per tenere una scorta."
 },
 "MIGO 101: ricevi i 1.000 kg di ferro": {
  "g": "RICEVIAMO I 1.000 KG DI FERRO (entrata merci con DDT-AU-0203 e colata COL-0203).",
  "r": "All'arrivo del camion si controlla il documento di trasporto e si registra la colata dal certificato: la tracciabilità parte da qui. L'entrata merci carica il magazzino contabile; il fascio resta in ricevimento finché non è messo in catasta."
 },
 "RF: metti a dimora il fascio di febbraio": {
  "g": "METTIAMO IN CATASTA IL FASCIO DI FERRO con la pistola RF: dal ricevimento all'ubicazione.",
  "r": "Finché il fascio è in ricevimento il magazzino non sa dove prenderlo. Il carrellista legge l'unità di carico e la ubicazione e conferma: da quel momento il ferro è utilizzabile."
 },
 "MIRO: fattura del ferro di febbraio": {
  "g": "REGISTRIAMO LA FATTURA DEL FERRO DI FEBBRAIO (FR-2027-061): 1.000 euro + IVA.",
  "r": "Merce e fattura arrivano in tempi diversi: all'entrata merci si carica il magazzino, con la fattura si registrano il debito e l'IVA. Il fornitore è italiano, quindi IVA normale."
 },
 "CO01: un ordine per 100 transenne": {
  "g": "APRIAMO UN ORDINE DI PRODUZIONE PER 100 TRANSENNE (budget 3.140 euro, 100 × 31,40).",
  "r": "L'ordine dice all'officina cosa produrre e quanto dovrebbe costare. Appena esiste, i due ordini esteri diventano 'verdi': c'è chi li soddisferà."
 },
 "WMS: porta alla linea gli 800 kg di ferro": {
  "g": "PORTIAMO ALLA LINEA GLI 800 KG DI FERRO: il magazzino prepara l'approvvigionamento in ordine FIFO.",
  "r": "Il primo ferro entrato deve essere il primo usato (FIFO): prima i resti delle colate di dicembre, poi il fascio nuovo. È la regola che evita ferro vecchio dimenticato in catasta."
 },
 "RF: conferma l’approvvigionamento di febbraio": {
  "g": "CONFERMIAMO CON LA PISTOLA RF IL TRASPORTO DEL FERRO ALLA LINEA (3 compiti).",
  "r": "Fino alla conferma il ferro è ancora in magazzino sulla carta: la pistola dice al sistema che il carrellista l'ha davvero portato alla produzione."
 },
 "261: consuma 800 kg sull’ordine": {
  "g": "CONSUMIAMO 800 KG DI FERRO SULL'ORDINE di produzione.",
  "r": "Il prelievo toglie il ferro dal magazzino e lo carica sul costo dell'ordine: da qui il lavoro in corso comincia a valere qualcosa."
 },
 "CO11N: Taglio 25 ore": {
  "g": "CONFERMIAMO LE ORE DI TAGLIO: 25 ore a 28 euro (700).",
  "r": "Il costo cresce con le ore dichiarate. Dichiarare le ore al momento giusto fa sapere in ogni momento quanto è costato il lotto."
 },
 "CO11N: Piegatura 20 ore": {
  "g": "CONFERMIAMO LE ORE DI PIEGATURA: 20 ore a 28 euro (560).",
  "r": "Seconda fase, stessa regola: le ore si sommano sul lavoro in corso dell'ordine."
 },
 "CO11N: Saldatura 40 ore": {
  "g": "CONFERMIAMO LE ORE DI SALDATURA: 40 ore a 28 euro (1.120). A questo punto il lavoro in corso vale 3.140 euro, cioè 100 × 31,40.",
  "r": "Con la terza fase l'ordine è completo: il costo effettivo coincide con il costo standard. Se non coincidesse, ci sarebbe una varianza da spiegare."
 },
 "101: carica a magazzino le 100 transenne": {
  "g": "CARICHIAMO A MAGAZZINO LE 100 TRANSENNE FINITE (entrata prodotto).",
  "r": "L'entrata del prodotto chiude il lavoro in corso: tutto il costo accumulato diventa il valore della scorta di prodotti finiti. Fisicamente le transenne sono in due pallet da 50 in ricevimento."
 },
 "RF: metti a scaffale i 2 pallet di transenne": {
  "g": "METTIAMO A SCAFFALE I DUE PALLET DI TRANSENNE con la pistola RF.",
  "r": "Finché i pallet sono in ricevimento la spedizione non sa dove prelevare. Con il putaway ogni pallet ha il suo scaffale."
 },
 "VL01N: consegna per Kraus": {
  "g": "CREIAMO LA CONSEGNA PER KRAUS (60 TR-STD).",
  "r": "La consegna è il documento che dice 'questa merce deve uscire per questo cliente'. Con il prelievo a ondate attivo aspetta di essere inclusa nella prossima ondata."
 },
 "VL01N: consegna per Liberty": {
  "g": "CREIAMO LA CONSEGNA PER LIBERTY (40 TR-STD).",
  "r": "Stessa cosa per il secondo cliente: due consegne distinte, perché hanno destinazioni, rese e documenti diversi."
 },
 "Rilascia l’ondata di febbraio": {
  "g": "RILASCIAMO L'ONDATA DI FEBBRAIO: il programma raggruppa le due consegne in tre compiti di prelievo.",
  "r": "Prelevare insieme per più clienti riduce i giri del carrellista. L'ondata decide ordine e raggruppamento: 50 + 10 per Kraus e 40 per Liberty, sempre FIFO sui pallet."
 },
 "RF: preleva le transenne per l’estero": {
  "g": "PRELEVIAMO CON LA PISTOLA RF LE TRANSENNE PER L'ESTERO (3 compiti PICK).",
  "r": "Il carrellista porta la merce in zona spedizione. Fino alla conferma le transenne sono ancora a scaffale per il sistema: la pistola garantisce che il prelievo sia davvero avvenuto."
 },
 "Imballa Kraus in 2 colli SSCC": {
  "g": "IMBALLIAMO LE TRANSENNE DI KRAUS in 2 colli da 30 con etichetta SSCC.",
  "r": "Il collo con codice SSCC è identificabile in tutto il viaggio: se si perde, si ritrova. Per l'estero l'etichetta è anche una prova di cosa c'era dentro."
 },
 "Imballa Liberty in 1 collo SSCC": {
  "g": "IMBALLIAMO LE TRANSENNE DI LIBERTY in un collo da 40 con etichetta SSCC.",
  "r": "Un solo collo perché l'ordine è più piccolo: stessa regola di etichetta, pezzi per collo diversi."
 },
 "Trasporto per Kraus: camion per la Germania (CMR)": {
  "g": "CREIAMO IL TRASPORTO PER KRAUS: camion con vettore Trasporti Toscani verso la Germania.",
  "r": "Il trasporto lega le consegne al mezzo, al vettore e alla data di carico. Per la Germania il documento di viaggio è la CMR (lettera di vettura internazionale), prova che la merce è partita."
 },
 "Trasporto per Liberty: al porto di Livorno": {
  "g": "CREIAMO IL TRASPORTO PER LIBERTY: dal magazzino al porto di Livorno.",
  "r": "Con resa FCA Livorno il nostro compito finisce quando consegniamo la merce allo spedizioniere al porto. Da lì il viaggio per mare lo gestisce il cliente."
 },
 "Varco RFID: carica i colli per l’estero": {
  "g": "FACCIAMO PASSARE I COLLI DAL VARCO RFID (uno per trasporto).",
  "r": "Il varco legge le etichette e carica i colli sul trasporto giusto: così non parte per la Germania un collo destinato agli USA."
 },
 "Partenza per la Germania: uscita merci 601": {
  "g": "FACCIAMO PARTIRE IL CAMION PER LA GERMANIA: uscita merci con DDT e CMR.",
  "r": "L'uscita merci toglie le transenne dal magazzino e le porta nel costo del venduto. Con questa uscita nasce il costo della vendita a Kraus."
 },
 "Partenza per il porto di Livorno: uscita merci 601": {
  "g": "FACCIAMO PARTIRE LE MERCI PER IL PORTO DI LIVORNO: uscita merci per Liberty.",
  "r": "Stessa regola: l'uscita chiude il magazzino e rileva il costo del venduto. Dopo questa uscita le transenne a magazzino tornano a zero."
 },
 "VF01: fattura Kraus (non imponibile art. 41)": {
  "g": "FATTURIAMO A KRAUS: 3.600 euro, IVA zero (cessione intracomunitaria, art. 41).",
  "r": "La fattura dice al cliente cosa deve e perché non c'è IVA: l'operazione è non imponibile perché la merce arriva in un altro paese UE. Qui si calcola anche la provvigione all'agente."
 },
 "VF01: fattura Liberty (non imponibile art. 8)": {
  "g": "FATTURIAMO A LIBERTY: 2.400 euro, IVA zero (esportazione, art. 8).",
  "r": "Una merce che esce dall'Unione è non imponibile, ma solo se l'esportazione è provata. La fattura indica il regime con la natura N3.1."
 },
 "Trasmetti le fatture estere allo SdI": {
  "g": "TRASMETTIAMO ALLO SDI LE DUE FATTURE ESTERE.",
  "r": "Anche per i clienti esteri la fattura passa dallo SdI, con codice destinatario XXXXXXX. La natura (N3.2 per la UE, N3.1 per l'extra-UE) dice al fisco perché non c'è IVA."
 },
 "Documenti per l’estero: CMR, Intrastat e prova dell’esportazione": {
  "g": "LEGGIAMO I DOCUMENTI CHE PROVANO LE VENDITE ALL'ESTERO: CMR, Intrastat, dichiarazione doganale.",
  "r": "Senza la prova di uscita il fisco può contestare la non imponibilità e chiedere l'IVA. Per la Germania basta la CMR firmata; per gli USA serve l'esportazione doganale con numero MRN.",
  "a": "Hai letto: Germania = CMR firmato dal vettore e dal cliente; USA = dichiarazione doganale con MRN; DAP e FCA decidono il passaggio del rischio. Una lettura: non si registra niente."
 },
 "F-28: incassa Kraus": {
  "g": "INCASSIAMO DA KRAUS i 3.600 euro del bonifico SEPA.",
  "r": "Il cliente tedesco paga in euro: nessuna IVA da incassare e nessuna differenza di cambio. Il credito si chiude."
 },
 "F-28: incassa Liberty": {
  "g": "INCASSIAMO DA LIBERTY i 2.400 euro del bonifico.",
  "r": "Pagamento in euro: nessuna differenza di cambio nonostante il cliente sia americano. Con questo incasso la banca sale e il credito si azzera."
 },
 "L’assemblea approva il bilancio e destina l’utile": {
  "g": "L'ASSEMBLEA APPROVA IL BILANCIO E DESTINA L'UTILE: il 5% a riserva legale.",
  "r": "L'utile non è subito dei soci: l'assemblea lo approva e la legge impone di accantonare il 5% a riserva legale. Il resto va a riserva o si distribuisce."
 },
 "Controller: verifica il costo della commessa TR-STD": {
  "g": "VERIFICHIAMO IL COSTO DELLA COMMESSA TR-STD (ordine 1000001): previsto, effettivo e chiusura.",
  "r": "Il controller confronta quanto doveva costare l'ordine con quanto è costato davvero. Se la differenza è zero significa che ferro e ore sono stati usati come da standard.",
  "a": "Budget 9.420 = ferro 2.280 + taglio 2.100 + piegatura 1.680 + saldatura 3.360. Il consuntivo è uguale e la varianza a chiusura è zero. Una lettura: non si registra niente."
 },
 "Controller: controlla il lotto HALB e distingui il margine commerciale": {
  "g": "CONTROLLIAMO IL LOTTO DI SEMILAVORATI (ordine 1000002) E DISTINGUIAMOLO DAL MARGINE COMMERCIALE.",
  "r": "Il lotto di semilavorati è prodotto per magazzino, non per un cliente: non ha una fattura di vendita, quindi non ha un margine. Il costo è solo costo, finché non diventa parte di un prodotto venduto.",
  "a": "Costo previsto 20 × 14,60 = 292; costo effettivo ferro 152 + taglio 140 = 292; varianza zero; nessun margine perché non c'è vendita. Una lettura: non si registra niente."
 },
 "Verifica finale": {
  "g": "FACCIAMO LA VERIFICA FINALE: bilancio di verifica e monitor del magazzino.",
  "r": "Prima di consegnare, controlli che i numeri di tutta l'azienda tornino: banca, cassa, cambi, affitto, magazzino fisico e contabile. È l'ultimo controllo che farebbe un controller.",
  "a": "Banca, ricavi esteri, cassa e amministratore, cambi e affitto coincidono con i numeri dell'esercizio; WMS e contabilità sono uguali. Una lettura: non si registra niente."
 },
 "Consegna il lavoro al docente": {
  "g": "CONSEGNIAMO IL LAVORO AL DOCENTE.",
  "r": "Il docente vede cosa hai fatto, quanto tempo hai lavorato e dove ti sei bloccata: consegnare è anche il modo di chiedere aiuto.",
  "a": "Il lavoro risulta consegnato al docente con i numeri di controllo."
 }
};
  ['dicembre-wms', 'completo-formas'].forEach(function (c) {
    var Q = window.MSA_PERCHE_PASSI[c] = window.MSA_PERCHE_PASSI[c] || {};
    Object.keys(P).forEach(function (k) { Q[k] = Object.assign({}, Q[k] || {}, P[k]); });
  });
})();
