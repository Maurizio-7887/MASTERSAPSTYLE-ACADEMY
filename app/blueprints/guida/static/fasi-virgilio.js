/* MASTERSAPSTYLE Academy — «Virgilio ti porta nella fase successiva» (richiesta di Maurizio, dicembre 2026).
   Prima di cominciare ogni MACRO-BLOCCO dell'esercizio (cambio del gruppo «g» dei passi) Virgilio interviene e racconta
   la successione delle fasi operative: che cosa si è appena concluso, perché ora tocca a questa fase, che cosa si farà.
   Es.: «Adesso che il ferro del fornitore è entrato a magazzino e il magazziniere l'ha messo negli scaffali, puoi partire
   con la commessa di produzione e con gli ordini di lavoro ai reparti».
   Non cambia la logica del pannello (pannello.js): legge MSA_ESERCIZIO e MSA_GUIDA_API, mostra una finestra una sola volta
   per fase (la lettura resta nello stato: S.msaFasi[codice]) e un pulsante nel pannello per rileggere il racconto.
   Mentre il laboratorio di ragioneria chiede di ricostruire una scrittura, la finestra aspetta.
   I testi scritti a mano sono qui sotto, per esercizio e per nome del gruppo («#2» = la seconda volta che il gruppo ricompare);
   dove manca un testo Virgilio costruisce il ponte dai passi (fine della fase precedente → prima azione della nuova). */
(function () {
  'use strict';
  var E = window.MSA_ESERCIZIO, API = window.MSA_GUIDA_API;
  if (!E || !API || !E.passi || window.MSA_FASI_VIRGILIO) return;
  window.MSA_FASI_VIRGILIO = true;
  var PASSI = E.passi;

  var TESTI = {
    'dicembre-wms': {
      '0 · Preparazione azienda': 'Benvenuti: è il 1° dicembre 2026 e la Ferro & Transenne S.r.l. non esiste ancora. Prima di tutto controlliamo che il sistema sia vuoto: costruiremo l\'azienda da zero, un documento alla volta, come succede davvero.',
      '1 · Costituzione': 'Il sistema è pronto, ma l\'azienda non ha ancora un euro. Si parte dai soci: costituiscono la società con 80.000 € di capitale e li versano in banca. Senza questi soldi non potremmo comprare né macchine né ferro.',
      '1 · Preparazione: WMS': 'Adesso che i soci hanno versato il capitale e i soldi sono in banca, prima di comprare qualsiasi cosa accendiamo il magazzino a ubicazioni W100: tutto ciò che entrerà (ferro, semilavorati, transenne) dovrà avere il suo scaffale preciso.',
      '2 · Macchinari': 'Capitale in banca e magazzino acceso: ora compriamo le macchine dei reparti — taglierina, piegatubi, saldatrice — più il carrello del magazzino e una sega d\'occasione. Sono cespiti: dureranno anni, quindi vanno nell\'attivo dello stato patrimoniale, non tra i costi del mese.',
      '2b · Affitto del capannone': 'Le macchine ci sono, ma serve un posto dove metterle e far lavorare gli operai: firmiamo il contratto d\'affitto del capannone, versiamo la cauzione, registriamo e paghiamo in anticipo il primo trimestre e versiamo l\'imposta di registro.',
      '2 · Preparazione: budget e standard': 'Capannone e macchine sono pronti. Prima di produrre leggiamo come si fabbrica una transenna: il ciclo a fasi (taglio → piegatura → saldatura) e il semilavorato. Da qui nasce il costo standard con cui valuteremo produzione e magazzino.',
      '3 · Assicurazione': 'L\'azienda è attrezzata: prima di far lavorare persone e macchine la assicuriamo. Registriamo la polizza annuale e la paghiamo; a fine anno rinvieremo al 2027 la parte che non appartiene a dicembre (risconto).',
      '4 · CICLO OPERATIVO: ordini dei clienti': 'Fine della preparazione: adesso parte il ciclo operativo, e tutto comincia dal cliente. Beta e Delta ordinano in totale 300 transenne. Registriamo i due ordini e leggiamo il semaforo di disponibilità: è rosso, perché a magazzino non c\'è ancora niente.',
      '4 · CICLO OPERATIVO: fabbisogni': 'Con i due ordini dei clienti in mano trasformiamo la domanda in fabbisogni: 300 transenne da produrre e 20 kit da tenere a scorta. Da qui si calcola quanto ferro dobbiamo comprare.',
      '5 · Acquisto del ferro': 'Adesso che sappiamo quanto ferro serve, lo compriamo. Ordine al fornitore; arrivo della merce, dove 200 kg schiacciati vanno in quarantena; il magazziniere mette i fasci buoni negli scaffali con la pistola RF; registriamo la fattura e facciamo un riordino urgente per coprire lo scarto.',
      '6 · Ordine transenne': 'Adesso che il ferro del fornitore è entrato a magazzino e il magazziniere l\'ha messo negli scaffali, puoi partire con la produzione: apri l\'ordine di produzione (la commessa) per le 300 transenne, il magazzino porta il ferro alla linea, consumi il ferro sull\'ordine e gli operai del reparto Taglio confermano le loro ore.',
      '7 · Fasi sullo stesso ordine': 'I tubi sono tagliati e passano ai reparti successivi: prima gli operai della Piegatura, poi quelli della Saldatura confermano le ore sullo stesso ordine (il valore del semilavorato in corso, il WIP, cresce a ogni fase). Alla fine le 300 transenne finite entrano a magazzino e il magazziniere le mette a scaffale.',
      '8 · HALB autonomo a scorta': 'Le transenne per i clienti sono pronte. La linea del Taglio è libera: la usiamo per produrre a scorta 20 kit di tubi tagliati, con un ordine separato, il suo ferro e le sue ore. Poi impari a trovare la merce nel magazzino e a spostarla.',
      '8b · Pistola RF, quarantena e slotting': 'Il magazzino adesso è pieno. Prima di spedire impari a governarlo con la pistola RF: interrogare un\'ubicazione, bloccare e mettere in quarantena un pallet urtato, sbloccarlo dopo il controllo, spostare la merce e avvicinare le transenne alla porta di spedizione (slotting).',
      '9 · Consegna con picking': 'Ora che le transenne sono a scaffale e vicine alla porta, evadiamo gli ordini di Beta e Delta: consegne, prelievo a ondate con la pistola (FIFO), imballo in colli con etichetta SSCC, scelta del camion, carico e uscita merci con il DDT.',
      '10 · Fatture e anticipo': 'La merce è partita con il DDT: adesso, e non prima, si fattura. Fatture a Beta e Delta, invio allo SdI, fattura del corriere; poi la banca ci anticipa l\'80% della fattura di Beta e con quei soldi paghiamo il ferro e i macchinari ai fornitori.',
      '10b · Spese generali e trasferte': 'Il ciclo del cliente è chiuso. Nel frattempo arrivano le spese di tutti i giorni: telefono, hotel della fiera, carburante, cena di rappresentanza, riparazione della saldatrice. Le registri una per una — attenzione all\'IVA che non sempre si detrae — e poi le paghi.',
      '10 · Finanza: mutuo, ritenuta, cambiale': 'Passiamo alla finanza: la banca ci presta 30.000 € di mutuo per le macchine, arriva la parcella del commercialista con la ritenuta d\'acconto, noleggiamo transenne a Edil Sigma, che ci paga con una cambiale.',
      '11 · Sopravvenienza': 'Succede un fatto che nessuno aveva previsto: l\'assicurazione riconosce un indennizzo, una sopravvenienza attiva. Poi paghi il commercialista con un assegno, trattenendo la ritenuta d\'acconto da versare all\'Erario.',
      '12 · Rivendita dei macchinari': 'Rinnoviamo le attrezzature: vendiamo il vecchio carrello (minusvalenza) e la sega circolare (plusvalenza). Il prezzo di vendita si confronta sempre con il valore residuo del cespite, non con il prezzo d\'acquisto.',
      '12 · Leasing e assegno': 'Al posto del carrello venduto ne prendiamo uno nuovo in leasing. Intanto la banca addebita l\'assegno del commercialista e sconti la cambiale di Edil Sigma per avere subito i soldi.',
      '11 · Sopravvenienza#2': 'Arriva il bonifico dell\'assicurazione: incassiamo l\'indennizzo riconosciuto pochi giorni fa, e il credito verso la compagnia si chiude.',
      '12 · Rivendita dei macchinari#2': 'Incassiamo i due macchinari venduti e Delta ci paga in anticipo la sua fattura: le partite aperte di dicembre si stanno chiudendo.',
      '13 · Stipendi': 'È il 31 dicembre: prima di chiudere l\'anno paghiamo chi ha lavorato. Calcolo delle paghe, registrazione in contabilità (costo del personale, contributi, ritenute) e pagamento dei netti in busta.',
      '14 · Ratei, risconti, ammortamenti': 'Tutte le operazioni dell\'anno sono registrate: comincia la chiusura. Con le scritture di assestamento a dicembre resta solo ciò che è di sua competenza: risconti di assicurazione, fitto e leasing, rateo degli interessi; poi svalutazione dei crediti, bollo e ammortamenti.',
      '14 · Inventario di fine anno': 'I conti sono assestati, ora contiamo davvero la merce: inventario fisico di fine anno con la pistola, riconta, ricerca della causa dell\'ammanco e rettifica autorizzata, valorizzazione del ferro e trasferimento dei kit al deposito esterno.',
      '14 · Ratei, risconti, ammortamenti#2': 'Inventario chiuso: chiudiamo anche i due ordini di produzione (KO88), così le loro varianze finiscono nel conto economico dell\'anno.',
      '14 · Controllo contabile': 'Prima di calcolare le imposte controlliamo il lavoro: rileggi il libro giornale e riconcilia i mastrini. Un errore trovato adesso costa poco; dopo la chiusura costa molto.',
      '14 · Partitari e riconciliazione': 'Ora i partitari: per ogni cliente e fornitore il saldo deve coincidere con i conti 11 Crediti e 20 Debiti. Se non coincidono, c\'è una fattura o un pagamento registrato male.',
      '15 · IVA, imposte e chiusura': 'Tutto è controllato: liquidiamo l\'IVA di dicembre, calcoliamo IRES e IRAP sull\'utile, leggiamo il conto economico e chiudiamo l\'esercizio 2026.',
      '16 · Riapertura e gennaio': 'Il 2026 è chiuso. Il 1° gennaio 2027 si riaprono i conti e si stornano ratei e risconti; poi chiudiamo le partite rimaste aperte: i kit arrivano al deposito, Beta paga, la banca si ripaga l\'anticipo, versiamo con F24 ritenute e contributi, paghiamo la prima rata del mutuo e il primo canone del leasing.',
      '16b · Amministratore e scontrini': 'Gennaio prosegue con le spese minute che un\'amministrazione gestisce ogni settimana: la cassa contanti, gli scontrini, la nota spese dell\'amministratore e il suo compenso.',
      '16c · Acquisti e vendite con l\'estero': 'Ora l\'azienda lavora con l\'estero: inseriamo i cambi del dollaro, compriamo dalla Germania e dagli USA (reverse charge), fatturiamo servizi a clienti esteri senza IVA, poi paghiamo e incassiamo con utili e perdite su cambi.',
      '16d · Vendite di merci all\'estero (con il magazzino)': 'Ultimo ciclo completo, stavolta verso l\'estero: ordini dalla Germania e dagli USA, acquisto del ferro, produzione di 100 transenne nei tre reparti, picking e spedizione con CMR, fatture non imponibili, Intrastat e incassi. Rifai tutta la successione delle fasi, da solo.',
      '17 · Il 2027 dell\'ufficio amministrativo: maggio–luglio': 'Il bilancio 2026 è approvato e consegnato: adesso vivi il 2027 di un ufficio amministrativo vero. Fatturi due noleggi e li trasformi subito in liquidità con la Ri.Ba. salvo buon fine; arrivano un costo dimenticato del 2026 e un rimborso inatteso (le sopravvenienze); i soci portano altri soldi, in due modi diversi; a fine giugno scopri chi ha pagato la Ri.Ba., versi con l\'F24 l\'IRES 2026 e il primo acconto 2027 e a luglio rimedi con il ravvedimento all\'IRAP dimenticata.',
      '18 · Il 2027 dell\'ufficio amministrativo: settembre–dicembre': 'Il cliente insoluto di giugno fallisce: recuperi l\'IVA e usi il fondo svalutazione di dicembre 2026. Poi un dipendente va in trasferta con un anticipo di cassa e porta la nota spese, la carta aziendale va riconciliata con la banca, a novembre versi gli acconti e a dicembre chiudi l\'anno: acconto IVA, rivalutazione del TFR e fondo garanzia sulle vendite.',
      '19 · Il 2027 dell\'ufficio amministrativo: febbraio 2028 e consegna': 'Il fondo garanzia stanziato a dicembre adesso lavora: arriva la prima riparazione e la paghi con il fondo, non con un costo nuovo. Versi il saldo dell\'imposta sostitutiva sul TFR e consegni il lavoro al docente.',
      '16 · Riapertura e gennaio#2': 'Ad aprile l\'assemblea dei soci approva il bilancio 2026 e decide come destinare l\'utile: riserva legale e utili portati a nuovo.',
      '16 · Controllo economico e decisioni': 'Il controller guarda i numeri con gli occhi della direzione: quanto è costata davvero la commessa TR-STD e quanto margine commerciale ci ha lasciato.',
      '16 · Riapertura e gennaio#3': 'Il percorso è completo: verifica finale dei numeri e consegna del lavoro al docente.'
    },
    'ragioneria-wms': {
      '0 · Preparazione sicura': 'Prima di cominciare controlliamo di essere nel lavoro giusto: questo percorso usa la sua azienda e non deve mescolarsi con altri esercizi.',
      '1 · Apertura e WMS': 'Avviamo l\'azienda didattica e, prima di qualsiasi movimento, accendiamo il magazzino a ubicazioni W100: ogni chilo di ferro e ogni transenna dovrà avere il suo posto.',
      '2 · Costo standard': 'Prima di comprare e produrre stabiliamo quanto DEVE costare una transenna: costi dei reparti, ore, tariffe orarie, distinta e ciclo. È il costo standard: il metro con cui misureremo tutto il resto.',
      '3 · Acquisto e ricevimento': 'Adesso che sappiamo quanto costa una transenna e quanto ferro serve, lo compriamo: ordine al fornitore, entrata merci in zona di ricevimento, il magazziniere mette i fasci negli scaffali con la pistola RF e registriamo la fattura.',
      '4 · Produzione e WMS': 'Adesso che il ferro del fornitore è entrato a magazzino e il magazziniere l\'ha messo negli scaffali, puoi partire con l\'ordine di produzione: il magazzino porta il ferro alla linea, lo consumi sull\'ordine, i reparti confermano le loro tre fasi e le transenne finite tornano a scaffale.',
      '5 · Vendita e spedizione': 'Le transenne sono a scaffale: arriva l\'ordine di Beta. Apri la consegna, prelevi con la pistola in ordine FIFO, imballi in pallet con SSCC, crei il trasporto, carichi e registri una sola uscita merci con il DDT.',
      '6 · Fattura e incassi': 'La merce è uscita con il DDT: ora si fattura. Poi incassi in due volte: un acconto che lascia un residuo aperto, e il saldo che chiude il credito.',
      '7 · Chiusura costi del periodo': 'Fine febbraio: si chiudono i costi del periodo. Applichi i sovraccosti effettivi, liquidi la varianza dell\'ordine e ripartisci le differenze di prezzo con il Material Ledger.',
      '8 · Fornitore e banca': 'Arriva la scadenza del fornitore: lo paghi, carichi l\'estratto conto e abbini l\'addebito, così il conto «banca in transito» torna a zero.',
      '9 · Verifica e consegna': 'Prima parte conclusa: verifica che quantità e valori tornino (non sono la stessa cosa) e consegna il lavoro al docente.',
      '10 · Cespiti': 'Seconda parte: l\'azienda cresce e investe. Compri la saldatrice robotizzata e un carrello elettrico: sono cespiti, entrano nel registro e si ammortizzeranno negli anni.',
      '11 · Servizi, Ri.Ba. e factoring': 'Con le nuove macchine l\'azienda vende anche servizi: noleggio e posa. Fatturi, trasmetti allo SdI e poi trasformi i crediti in liquidità: Ri.Ba. salvo buon fine per Delta, factoring pro soluto per Beta.',
      '12 · IVA trimestrale': 'Chiuso il trimestre, si fa il conto con lo Stato: liquidi l\'IVA del primo trimestre e la versi con F24.',
      '13 · Scadenze di giugno': 'Giugno è il mese delle scadenze: paghi il fornitore delle macchine, controlli l\'estratto conto, ricevi l\'esito della Ri.Ba. e il saldo del factor, liquidi l\'IVA del secondo trimestre.',
      '14 · Cessione': 'Il vecchio carrello non serve più: lo vendi e poi incassi. Il risultato (plus o minusvalenza) dipende dal valore residuo.',
      '15 · Fine anno': 'È il 31 dicembre: ammortamenti dell\'anno, IVA del quarto trimestre, doppio binario civilistico/fiscale, IRES, IRAP e imposte anticipate, poi la chiusura dell\'esercizio.',
      '16 · Riapertura': 'Il 1° gennaio 2028 si riaprono i conti: verifica il bilancio di apertura e consegna la seconda parte.'
    },
    'varianti-amministrazione': {'Prima di cominciare': 'Lavora su documenti simulati indipendenti. Prima riconosci il profilo, poi registra il documento, paga e chiudi i debiti. Ogni caso riparte da un saldo di apertura proprio.'},
    'servizi-amministrazione': {
      'Prima di cominciare': 'Oggi lavori nell\'amministrazione di Studio Delta Servizi, una società di consulenza. Niente magazzino né produzione: in un\'azienda di servizi i momenti chiave sono quando il servizio è reso, quando si fattura e quando si incassa o si paga. Vedrai che non coincidono quasi mai.',
      'Caso 1 · Consulenza con acconto e saldo (SAL)': 'Primo caso: un contratto di consulenza. La successione è questa: alla firma il cliente anticipa il 30% (fattura d\'acconto e incasso: è un debito verso il cliente, non ancora un ricavo); a lavoro finito si emette la fattura finale che chiude l\'acconto e fa nascere tutto il ricavo; infine il cliente paga in due rate.',
      'Caso 2 · Canone periodico con risconti e ratei': 'Adesso che sai distinguere incasso e ricavo, passiamo alla competenza nel tempo. Prima registri e paghi un canone annuo anticipato; poi, al 31 dicembre, rinvii al 2028 la parte che non è del 2027 (risconto) e rilevi un ricavo già maturato ma non ancora fatturato (rateo).',
      'Caso 3 · Parcella del professionista: cassa, ritenuta, netto e F24': 'Terzo caso: Studio Delta è sostituto d\'imposta. Prima registri la parcella dell\'avvocata (onorario + cassa + IVA); al pagamento trattieni la ritenuta e bonifichi il netto; entro il 16 del mese dopo versi la ritenuta all\'Erario con F24 1040.',
      'Caso 4 · Noleggio e posa di transenne per eventi (con un ente pubblico in split payment)': 'Ultimo caso, il più vicino a una vera azienda di servizi: Studio Delta compra le transenne e le noleggia. La successione è questa: le transenne entrano come cespite (non in magazzino); per la fiera di Arezzo fatturi l\'acconto, registri i costi di trasporto e di posa, emetti la fattura finale; il cliente perde 2 transenne, gli addebiti la penale ed elimini il cespite; incassi, anche dopo un sollecito. Poi il Comune di Gamma, in scissione dei pagamenti: ti paga solo l\'imponibile. A fine anno risconti il canone incassato in anticipo e ammortizzi le transenne.'
    }
  };

  var MAG5 = {
    'Avvio': 'Si parte: avvii il percorso logistico della Ferro & Transenne. Prima di muovere un solo pallet controlli l\'azienda, il magazzino a ubicazioni e gli strumenti (pistola RF, etichette): un magazzino ordinato comincia da qui.',
    'Ordini dei clienti': 'Tutto parte dal cliente: Beta, Delta e Gamma ordinano transenne. Registri gli ordini e guardi la disponibilità: la merce promessa ai clienti diventa IMPEGNATA, anche se a scaffale non c\'è ancora.',
    'Acquisto e ricevimento': 'Adesso che sai quanto serve ai clienti, controlli la scorta minima del ferro e ordini al fornitore. Quando arriva il camion confronti il DDT con la merce: i fasci buoni il magazziniere li mette a scaffale con la pistola RF, quelli piegati vanno in quarantena e poi si rottamano.',
    'Produzione': 'Adesso che il ferro del fornitore è entrato a magazzino e il magazziniere l\'ha messo negli scaffali, la produzione può partire: si apre l\'ordine di produzione, il magazzino preleva il ferro e lo porta alla linea (261), i reparti lavorano e le transenne finite tornano a magazzino e vanno a scaffale.',
    'Movimenti interni': 'Il magazzino è pieno di transenne: ora impari a gestire gli imprevisti di tutti i giorni. Un pallet urtato dal carrello va bloccato e portato in quarantena; dopo il controllo si sblocca o si sposta. La merce bloccata c\'è fisicamente, ma non si può vendere.',
    'Innovazione: slotting': 'Prima di spedire riorganizzi gli scaffali: con lo slotting i prodotti che escono più spesso vanno vicino alla porta. Meno strada per il carrellista, prelievi più veloci.',
    'Spedizione a ondate': 'La merce è a scaffale e al posto giusto: adesso si spedisce. Raggruppi le consegne in un\'ondata, stampi la lista, prelevi con la pistola in ordine FIFO, imballi in colli con SSCC, carichi il camion (anche con il varco RFID) e registri l\'uscita 601 con il DDT. Solo dopo l\'ufficio può fatturare.',
    'Resi': 'Dopo la consegna un cliente rende 10 transenne difettose. Il reso entra in magazzino bloccato (651), il magazziniere lo mette a posto, si controlla: quello che non si ripara si rottama.',
    'Spedizione standard': 'Non tutte le consegne passano dalle ondate: per Gamma spegni le ondate e fai una spedizione singola, dal prelievo all\'uscita 601.',
    'Inventario': 'Le operazioni del mese sono finite: ora si conta. Classifichi i materiali (ABC), prepari l\'inventario, conti con la pistola, riconti le differenze e le registri: la giacenza del sistema torna uguale a quella vera.',
    'Deposito esterno': 'Lo spazio è poco: trasferisci le transenne pedonali al deposito esterno. Finché sono sul camion la merce è «in viaggio»: non è più qui e non è ancora là.',
    'Valori e controlli': 'Ultimo passo da responsabile di magazzino: dai un valore alle scorte (FIFO, LIFO, costo medio, standard), controlli la scorta minima e leggi i KPI del mese.',
    'Consegna': 'Il percorso è completo: consegna l\'esercitazione al docente, che vedrà quello che hai fatto e in quanto tempo.',
    'Prima di cominciare': 'È il 1° dicembre 2026 e il sistema è vuoto. Costruirai il magazzino della Ferro & Transenne da zero, seguendo la merce dal primo ordine del cliente fino all\'inventario di fine anno.',
    'L\'azienda nasce e il magazzino si accende': 'Prima di tutto l\'azienda deve esistere: la crei e accendi il magazzino a ubicazioni W100. Da questo momento ogni chilo di ferro e ogni transenna avrà uno scaffale preciso.',
    'Distinta base e ciclo di lavoro': 'Prima di comprare capiamo che cosa serve per fare una transenna: 8 kg di ferro e tre fasi (taglio, piegatura, saldatura). Senza questa ricetta non sapremmo quanto ferro ordinare.',
    'Vendite: gli ordini dei clienti': 'Tutto parte dal cliente: Beta e Delta ordinano 300 transenne. La merce promessa diventa IMPEGNATA; il semaforo è rosso perché a scaffale non c\'è ancora niente.',
    'Fabbisogni: quanto ferro serve': 'Con gli ordini in mano calcoli il fabbisogno: 300 transenne per i clienti e 20 kit a scorta. Moltiplicando per la distinta base sai quanto ferro comprare.',
    'Acquisti: ordina, ricevi e metti a scaffale il ferro': 'Adesso che sai quanto ferro serve, lo ordini al fornitore. Quando arriva confronti merce e DDT: 200 kg schiacciati vanno in quarantena, i fasci buoni il magazziniere li mette a scaffale con la pistola RF.',
    'Produzione: 300 transenne su un solo ordine': 'Adesso che il ferro del fornitore è entrato a magazzino e il magazziniere l\'ha messo negli scaffali, puoi partire con l\'ordine di produzione per le 300 transenne: il magazzino porta il ferro alla linea, i reparti di taglio, piegatura e saldatura lavorano e le transenne finite tornano a scaffale.',
    'Produzione: 20 kit tagliati a scorta': 'Le transenne per i clienti sono pronte: con la linea libera produci 20 kit tagliati da tenere a scorta. È un ordine a parte, con il suo prelievo di ferro e il suo versamento a magazzino.',
    'Pistola RF, quarantena e slotting': 'Il magazzino è pieno: impari a governarlo con la pistola RF. Interroghi un\'ubicazione, blocchi un pallet urtato, lo porti in quarantena, lo sblocchi dopo il controllo e avvicini le transenne alla porta di spedizione.',
    'Spedizione: ondata, picking, SSCC, camion e DDT': 'Ora che le transenne sono a scaffale e vicine alla porta, spedisci a Beta e Delta: ondata di prelievo, picking FIFO con la pistola, colli con SSCC, camion, carico e uscita merci con il DDT.',
    'Inventario di fine anno e deposito esterno': 'È il 31 dicembre: si conta tutto. Inventario fisico con la pistola, riconta, rettifica autorizzata delle differenze, valorizzazione del ferro e trasferimento dei kit al deposito esterno.',
    'Inventario di fine anno': 'È il 31 dicembre: si conta tutto. Prepari l\'inventario (perimetro, cut-off, documenti), conti con la pistola, riconti le differenze e le registri: la giacenza del sistema torna uguale a quella vera.',
    'Gennaio: i kit arrivano al deposito': 'A gennaio il camion arriva al deposito esterno: registri l\'entrata dei kit e la merce «in viaggio» torna a essere una giacenza vera.',
    'La ragioneria del tuo magazzino: il libro giornale spiegato': 'Ogni movimento che hai fatto ha lasciato una traccia anche in amministrazione. Ora leggi il libro giornale per capire come entrate, prelievi, spedizioni e differenze inventariali diventano numeri di bilancio.',
    'Verifica e consegna': 'Il percorso è completo: verifica finale del magazzino e consegna del lavoro al docente.'
  };
  ['magazziniere-5', 'firenze-30', 'dicembre-magazzino', 'dicembre-magazzino-30'].forEach(function (k) { TESTI[k] = MAG5; });
  TESTI['casi-magazzino'] = {
    'Prima di cominciare': 'Oggi segui la merce in tre situazioni reali del magazzino W100. In ognuna il documento viene prima del movimento e il movimento viene prima della contabilità: è la catena che tiene vero il magazzino.',
    'Caso 1 · Ricevimento merce con difformità': 'Primo caso, il ricevimento: il camion di Acciaierie Umbre è in banchina. La successione è questa: prima confronti DDT, ordine e merce; poi carichi solo quello che c\'è (i piegati in quarantena); poi apri la non conformità; infine metti a scaffale.',
    'Caso 2 · Picking e spedizione al cliente': 'Adesso che sai far entrare la merce, la fai uscire: crei la consegna per Delta Strade, prelevi in ordine FIFO, registri l\'uscita 601 con il DDT e, siccome la giacenza scende, controlli la scorta minima e proponi il riordino.',
    'Caso 3 · Trasferimento magazzino → produzione con lotti': 'Ultimo caso, la merce che va in produzione: prima porti il ferro alla linea seguendo il FIFO dei lotti, poi lo prelevi sull\'ordine di produzione e infine registri da quali lotti vengono le transenne.'
  };

  // ── i blocchi: un blocco nuovo comincia ogni volta che cambia il gruppo «g» ──
  // il macro-blocco è l'ultima coppia «numero · titolo» del gruppo: «UF 10 · 2 · Acquisto» e «UF 8 · 2 · Acquisto» sono la stessa fase
  var macro = function (g) { g = String(g || ''); if ((g.match(/·/g) || []).length < 2) return g; var m = g.match(/(\d+[a-z]?\s*·\s*[^·]+)$/); return m ? m[1].trim() : g; };
  var titoloFase = function (g) { return macro(g).replace(/^\d+[a-z]?\s*·\s*/, ''); };
  var BLOCCHI = [], visti = {};
  PASSI.forEach(function (p, i) {
    var g = macro(p.g);
    if (i === 0 || g !== macro(PASSI[i - 1].g)) {
      visti[g] = (visti[g] || 0) + 1;
      BLOCCHI.push({inizio: i, fine: i, g: g, chiave: g + (visti[g] > 1 ? '#' + visti[g] : '')});
    } else BLOCCHI[BLOCCHI.length - 1].fine = i;
  });
  var bloccoDi = function (i) { for (var k = BLOCCHI.length - 1; k >= 0; k--) if (BLOCCHI[k].inizio <= i) return k; return 0; };

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var testo = function (h) { var d = document.createElement('div'); d.innerHTML = String(h == null ? '' : h); return (d.textContent || '').trim(); };
  var pulisci = function (g) { return String(g || '').replace(/^\s*(Passo\s+)?\d+[a-z]?\s*[·—-]\s*/i, ''); };
  function racconto(k) {
    var b = BLOCCHI[k], T = TESTI[E.codice] || {}, n = function (x) { return String(x).replace(/[’‘]/g, '\''); };   // apostrofo tipografico o dritto
    var t = T[n(b.chiave)] || T[n(b.g)] || T[n(titoloFase(b.g)) + (b.chiave.indexOf('#') > 0 ? b.chiave.slice(b.chiave.indexOf('#')) : '')] || T[n(titoloFase(b.g))];
    if (t) return t;
    if (E.codice === "varianti-amministrazione") return "Ogni caso è indipendente: puoi iniziare da questo documento senza avere completato il precedente. Riconosci il profilo, registra e paga; poi controlla che i debiti siano chiusi.";
    // ponte costruito dai passi: fine della fase precedente → prima azione di questa
    var p = PASSI[b.inizio], prima = k > 0 ? BLOCCHI[k - 1] : null;
    return (prima ? 'Adesso che hai concluso «' + pulisci(prima.g) + '» (ultimo passo: ' + testo(PASSI[prima.fine].titolo) + '), ' : 'Cominciamo: ') +
      'passiamo a «' + pulisci(b.g) + '». Si parte con: ' + testo(p.titolo) + '. ' + testo(p.grande || '').replace(/^(SEI QUI|ORA DEVI)[^:]*:\s*/i, '').slice(0, 320);
  }

  function stato() {
    try { if (typeof window.MSA_STATO_CORRENTE === 'function') { var s = window.MSA_STATO_CORRENTE(); if (s) return s; } } catch (e) { /* non pronto */ }
    try { if (typeof STATO !== 'undefined' && STATO) return STATO; } catch (e) { /* nessun simulatore */ }
    return null;
  }
  var LS = 'msa-fasi-' + E.codice;
  function letti() {
    var S = stato(), m = S && S.msaFasi && S.msaFasi[E.codice];
    var l = {}; try { l = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { l = {}; }
    Object.keys(m || {}).forEach(function (k) { l[k] = m[k]; });
    return l;
  }
  function segnaLetto(b) {
    var oggi = new Date().toISOString().slice(0, 10), l = letti(); l[b.chiave] = oggi;
    try { localStorage.setItem(LS, JSON.stringify(l)); } catch (e) { /* memoria piena */ }
    var S = stato();
    if (S && Array.isArray(S.registrazioni)) {   // solo nello stato di un simulatore vero: la lettura viaggia con il lavoro
      S.msaFasi = S.msaFasi || {}; S.msaFasi[E.codice] = S.msaFasi[E.codice] || {}; S.msaFasi[E.codice][b.chiave] = oggi;
      try { if (typeof window.MSA_SALVA_STATO_CORRENTE === 'function') window.MSA_SALVA_STATO_CORRENTE(); } catch (e) { /* lo salva il simulatore */ }
    }
  }
  var stati = function () { try { return API.stati() || []; } catch (e) { return []; } };
  var corrente = function () { try { return API.passo(); } catch (e) { return 0; } };
  function quizInCorso() {
    var Q = window.MSA_RAGIONERIA, S = stato();
    try { return !!(Q && S && typeof Q.pendente === 'function' && E.verificaRagioneria !== false && Q.pendente(S)); } catch (e) { return false; }
  }

  var CSS = '.msa-fv-modale{position:fixed;inset:0;z-index:2147483000;background:#0007;display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.msa-fv{background:#fff;color:#1e2b3a;border-radius:14px;width:min(760px,100%);max-height:90vh;overflow:auto;box-shadow:0 12px 44px #0006;border-top:6px solid #c69b37}' +
    '.msa-fv header{display:flex;gap:12px;align-items:center;padding:16px 20px 6px}.msa-fv header .ic{font-size:40px}.msa-fv header h2{margin:0;font-size:1.25rem}.msa-fv header small{display:block;color:#6b5a2a;font-weight:600}' +
    '.msa-fv .corpo{padding:6px 20px 18px;font-size:1.04rem;line-height:1.55}.msa-fv .fatto{background:#e9f5ed;border-left:4px solid #23794d;border-radius:8px;padding:8px 12px;margin:8px 0}' +
    '.msa-fv .racconto{background:#fff9e6;border-left:4px solid #c69b37;border-radius:8px;padding:12px 14px;margin:10px 0;font-size:1.08rem}' +
    '.msa-fv ol{margin:6px 0 0 1.2em;padding:0}.msa-fv ol li{margin:2px 0}' +
    '.msa-fv .linea{display:flex;flex-wrap:wrap;gap:4px;margin:12px 0}.msa-fv .linea span{font-size:.78rem;padding:3px 7px;border-radius:9px;background:#eef0f3;color:#56616c}' +
    '.msa-fv .linea span.ok{background:#e3f4e8;color:#17643a}.msa-fv .linea span.qui{background:#c69b37;color:#fff;font-weight:700}' +
    '.msa-fv .azioni{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.msa-fv button{padding:10px 16px;border-radius:8px;border:1px solid #185abd;background:#185abd;color:#fff;font-weight:700;cursor:pointer;font-size:1rem}' +
    '.msa-fv button.sec{background:#fff;color:#185abd}' +
    '.msa-fv-apri{display:block;width:calc(100% - 16px);margin:4px 8px;padding:8px 10px;border:1px solid #c69b37;border-radius:6px;background:#fff9e6;color:#5a4410;font-weight:700;cursor:pointer;text-align:left}';
  function stile() { if (document.getElementById('msa-fv-stile')) return; var s = document.createElement('style'); s.id = 'msa-fv-stile'; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }

  var aperta = null;
  function chiudi() { if (aperta) { aperta.remove(); aperta = null; } }
  function mostra(k, rilettura) {
    stile(); chiudi();
    var b = BLOCCHI[k], prima = k > 0 ? BLOCCHI[k - 1] : null, st = stati();
    var passi = PASSI.slice(b.inizio, b.fine + 1);
    var fatti = function (x) { for (var i = x.inizio; i <= x.fine; i++) if (!st[i]) return false; return true; };
    aperta = document.createElement('div'); aperta.className = 'msa-fv-modale'; aperta.setAttribute('role', 'dialog'); aperta.setAttribute('aria-modal', 'true'); aperta.setAttribute('aria-label', 'Virgilio: la fase successiva');
    aperta.innerHTML = '<div class="msa-fv"><header><span class="ic" aria-hidden="true">🧭</span><div><small>Virgilio · fase ' + (k + 1) + ' di ' + BLOCCHI.length + '</small><h2>' + esc(pulisci(b.g) || 'Si comincia') + '</h2></div></header><div class="corpo">' +
      (prima ? '<div class="fatto">' + (fatti(prima) ? '✅' : '↩️') + ' <b>Fase precedente:</b> ' + esc(pulisci(prima.g)) + (fatti(prima) ? ' — conclusa.' : ' — qualche passo è ancora da spuntare: puoi tornarci dalla Cronologia passaggi.') + '</div>' : '') +
      '<div class="racconto">' + esc(racconto(k)) + '</div>' +
      '<b>In questa fase farai ' + passi.length + (passi.length === 1 ? ' passo' : ' passi') + ', in quest\'ordine:</b><ol>' + passi.map(function (p) { return '<li>' + esc(testo(p.titolo)) + (p.data ? ' <small>(' + esc(p.data) + ')</small>' : '') + '</li>'; }).join('') + '</ol>' +
      '<div class="linea" aria-label="Dove siamo nel percorso"><b style="width:100%;font-size:.85rem">Dove siamo nel percorso:</b>' + (k > 1 ? '<span>…</span>' : '') + BLOCCHI.map(function (x, j) {
        if (j < k - 1 || j > k + 2) return null;   // solo la fase prima, questa e le due dopo: la successione, non l'elenco completo
        return '<span class="' + (j === k ? 'qui' : fatti(x) ? 'ok' : '') + '" title="' + esc(x.g) + '">' + (j === k ? '▶ ' : j < k ? '✓ ' : '') + (j + 1) + '. ' + esc(pulisci(x.g)) + '</span>'; }).filter(function (x) { return x !== null; }).join(' → ') + (k + 3 < BLOCCHI.length ? '<span>… ' + BLOCCHI.length + ' fasi</span>' : '') + '</div>' +
      '<div class="azioni"><button type="button" class="msa-fv-ok">' + (rilettura ? 'Chiudi' : 'Ho capito, cominciamo la fase ▶') + '</button></div></div></div>';
    aperta.querySelector('.msa-fv-ok').addEventListener('click', function () { if (!rilettura) segnaLetto(b); chiudi(); });
    document.body.appendChild(aperta);
    aperta.querySelector('.msa-fv-ok').focus();
  }
  // all'inizio di ogni blocco non ancora letto (e non già tutto svolto) Virgilio interviene una volta
  function controlla() {
    if (aperta || document.querySelector('.msa-cr-modale') || quizInCorso()) return;
    var pos = corrente(), k = bloccoDi(pos), b = BLOCCHI[k];
    if (!b || pos !== b.inizio || letti()[b.chiave]) return;
    var st = stati(), tutto = true;
    for (var i = b.inizio; i <= b.fine; i++) if (!st[i]) { tutto = false; break; }
    if (tutto) return;
    mostra(k, false);
  }
  function aggancia() {
    var guida = document.getElementById('msa-guida'); if (!guida || guida.querySelector('.msa-fv-apri')) return;
    stile();
    var b = document.createElement('button'); b.type = 'button'; b.className = 'msa-fv-apri'; b.textContent = '🧭 Virgilio: in che fase siamo e che cosa viene dopo';
    b.addEventListener('click', function () { mostra(bloccoDi(corrente()), true); });
    var el = guida.querySelector('.msa-cr-apri') || guida.querySelector('.msa-g-elenco');
    if (el && el.parentNode) el.parentNode.insertBefore(b, el.nextSibling); else (guida.querySelector('.msa-g-pannello') || guida).appendChild(b);
  }
  window.MSA_FASI_VIRGILIO_API = {blocchi: BLOCCHI, racconto: racconto, mostra: mostra, chiudi: chiudi, controlla: controlla, testi: TESTI};
  aggancia(); setTimeout(aggancia, 600);
  setTimeout(controlla, 900);
  setInterval(controlla, 800);
})();
