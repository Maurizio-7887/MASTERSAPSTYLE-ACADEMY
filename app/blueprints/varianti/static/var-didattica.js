/* Ragioneria avanzata — testi per l'allieva: che cosa è successo, esempio concreto, come si trova ogni dato, errori tipici.
   Solo parole: nessun importo, conto o controllo nasce qui. Il motore applica le spiegazioni ai casi; la guida le mostra. */
window.VAR_DIDATTICA = (function () {
  'use strict';
  // ── storia: [che cosa è successo in azienda, esempio concreto] ──
  var PROFILI = {
    'CASSA': ['Un professionista iscritto alla cassa della sua categoria ci ha mandato la parcella.', 'L’avvocata iscritta alla Cassa Forense aggiunge il 4% per la sua cassa: su quel 4% c’è l’IVA, ma non la ritenuta.'],
    'GS-R': ['Un professionista senza cassa di categoria ci manda la fattura e ci addebita la rivalsa INPS del 4%.', 'Il grafico freelance non ha una cassa sua: paga l’INPS. Il 4% che ti chiede è parte del suo compenso, quindi la ritenuta si calcola anche su quello.'],
    'GS-0': ['Un professionista senza cassa di categoria ci manda la fattura e sceglie di non chiederci la rivalsa.', 'La traduttrice poteva aggiungere il 4%, ma la rivalsa è una sua facoltà. Se non è in fattura, tu non la aggiungi.'],
    'FORF-0': ['Un professionista in regime forfettario ci manda la fattura.', 'La grafica forfettaria chiede 2.000 € e basta: niente IVA e niente ritenuta. Se trattieni il 20% le togli soldi che le spettano.'],
    'FORF-R': ['Un forfettario ci manda la fattura e ci addebita la rivalsa INPS del 4%.', 'La rivalsa si paga, ma il regime resta forfettario: nessuna IVA e nessuna ritenuta, nemmeno sul 4%.'],
    'FORF-C': ['Un forfettario iscritto a una cassa professionale ci manda la fattura.', 'L’ingegnere forfettario aggiunge il contributo della sua cassa. Per noi il totale è uguale a quello con rivalsa INPS; cambia per lui, perché la rivalsa è un suo compenso e il contributo della cassa no.'],
    'OCC': ['Una persona senza partita IVA ha fatto per noi un lavoro saltuario e ci lascia una ricevuta.', 'Chi ci aiuta tre giorni a riordinare il magazzino non emette fattura: firma una ricevuta e noi tratteniamo il 20%.'],
    'AG': ['L’agente che vende le nostre transenne ci manda la fattura delle provvigioni.', 'L’agente ha portato ordini e matura le provvigioni. La ritenuta si calcola solo su metà, perché l’altra metà si considera spesa.'],
    'AG-C': ['L’agente ci manda la fattura e ha dichiarato di lavorare con collaboratori fissi.', 'Chi paga dei collaboratori ha più spese: per questo la ritenuta si calcola solo sul 20% delle provvigioni.'],
    'AG-F': ['Un agente in regime forfettario ci manda la fattura delle provvigioni.', 'Il forfettario non ha IVA né ritenuta, ma resta un agente: Enasarco si trattiene lo stesso.'],
    'SRL': ['Una società di consulenza ci manda la sua fattura.', 'Se il consulente è una S.r.l. il compenso è reddito d’impresa: paghi tutto il totale, senza trattenere nulla.'],
    'AMM': ['L’assemblea ha deliberato il compenso dell’amministratrice: non arriva una fattura, si prepara un prospetto.', 'L’amministratrice senza partita IVA è trattata quasi come una dipendente: trattieni IRPEF e la sua parte di INPS.']
  };
  var STORIE = {
    19: ['Abbiamo venduto ad Aurora beni e servizi con trattamenti IVA diversi, tutti nella stessa fattura.', 'Due righe possono avere entrambe «IVA zero» per motivi opposti: una è esente, l’altra non è nemmeno nel campo dell’IVA. Il codice Natura dice quale.'],
    20: ['Un cliente che esporta molto ci chiede di comprare senza IVA e ha mandato la dichiarazione d’intento.', 'È come un buono con un tetto di spesa: finché c’è capienza vendi senza IVA, oltre no.'],
    21: ['Abbiamo venduto gli scarti di ferro della produzione.', 'Quando vendi rottami non incassi l’IVA: la registra chi compra. Così nessuno può incassarla e sparire.'],
    22: ['Abbiamo comprato rottami e la fattura è arrivata senza IVA.', 'Il fornitore scrive N6.1. Tocca a noi aggiungere l’IVA, sia a debito sia a credito, senza pagarla a lui.'],
    23: ['Un’impresa edile ci ha affidato in subappalto una posa in cantiere.', 'Vale solo nei subappalti edili veri. Consegnare o noleggiare transenne a una fiera non è un subappalto edile.'],
    24: ['Abbiamo regalato a un cliente due prodotti fatti da noi.', 'Regalare un bene di nostra produzione non è gratis per il Fisco: l’IVA si versa, e la paga chi regala.'],
    25: ['Abbiamo comprato confezioni regalo per i clienti: non sono prodotti nostri.', 'Il cesto di Natale da 30 € è sotto la soglia di 50 €: l’IVA dell’acquisto si detrae e il regalo esce senza IVA.'],
    26: ['Un fornitore ci ha regalato del materiale di consumo.', 'Non c’è nessuna fattura da pagare, ma in magazzino è entrato qualcosa che vale: va registrato.'],
    27: ['È arrivata una fattura con servizio, spese d’incasso, una spesa anticipata per noi e il bollo.', 'Il fornitore ha pagato per te una visura intestata a te: ti chiede il rimborso, non ci guadagna. Per questo non c’è IVA.'],
    28: ['L’azienda ha comprato un’auto e per un anno ne sostiene i costi.', 'L’auto usata anche fuori dal lavoro è una spesa «a metà» per il Fisco: IVA al 40%, costi al 20%.'],
    29: ['È dicembre: oltre alle liquidazioni normali va versato l’acconto IVA.', 'È un anticipo su quello che pagherai a gennaio. A gennaio lo togli, altrimenti paghi due volte.'],
    30: ['Un cliente ha pagato con la carta al POS.', 'Lo scontrino dice 610 €, ma in banca ne arrivano 603,90: la differenza è la commissione del gestore.'],
    31: ['Per tre mesi l’azienda ha usato il fido della banca.', 'Il fido è come una carta prepagata a debito: paghi gli interessi solo sui soldi usati e per i giorni in cui li hai usati.'],
    32: ['La dichiarazione IVA ha chiuso a credito e a giugno c’è da pagare l’IRES.', 'Il credito verso lo Stato paga il debito verso lo Stato: in banca non si muove niente, ma l’F24 si presenta lo stesso.'],
    33: ['La dichiarazione IVA ha chiuso a credito e l’azienda chiede indietro i soldi.', 'Se hai chiesto il rimborso di 6.000 €, quei 6.000 non puoi usarli anche in F24: sono già prenotati.'],
    34: ['Un socio ha prestato soldi alla società, senza interessi.', 'Il prestito del socio va restituito: è un debito. Il versamento in conto capitale invece no.'],
    35: ['È il 31 dicembre: i dipendenti hanno maturato mensilità aggiuntive e ferie che riceveranno l’anno prossimo.', 'Le ferie non godute di dicembre sono un costo di dicembre, anche se il dipendente andrà al mare a giugno.'],
    36: ['A febbraio si chiudono i conti con l’INAIL: conguaglio dell’anno passato e anticipo del nuovo.', 'È come la bolletta con conguaglio: paghi la differenza su ieri e l’acconto su oggi.'],
    37: ['Un dipendente ha lasciato l’azienda e va liquidato il suo TFR.', 'Il TFR è stato messo da parte anno dopo anno: quando lo paghi non è un nuovo costo.'],
    38: ['Un dipendente chiede in anticipo una parte del suo TFR per una spesa prevista dalla legge.', 'Prende 3.000 € dal suo fondo di 10.000 €: gli altri 7.000 restano accantonati.'],
    39: ['Un dipendente è andato in trasferta con un anticipo e ha riportato la nota spese; a fine mese arrivano anche i buoni pasto.', 'Gli hai dato 150 € prima di partire: al ritorno gli paghi solo quello che manca, non tutta la nota.'],
    40: ['Un’operaia è stata in malattia: l’azienda le paga anche la parte che spetta all’INPS.', 'L’azienda fa da cassa per l’INPS e poi si riprende i soldi versando meno contributi. Non vale per tutti i settori e le qualifiche.'],
    41: ['Una lavoratrice è in maternità: l’azienda anticipa l’indennità dell’INPS.', 'L’indennità passa dalla busta paga, ma non è un costo nostro: è un credito verso l’INPS.'],
    42: ['Un dipendente usa l’auto aziendale anche nel tempo libero.', 'Usare l’auto è come ricevere uno stipendio in più, ma non in soldi: ci paga i contributi, però in banca non gli arriva.'],
    43: ['Un consulente francese ci ha mandato la fattura senza IVA.', 'Paghi 2.000 € al consulente. L’IVA la registri tu due volte, a debito e a credito: non esce denaro.'],
    44: ['Una merce comprata fuori dall’Unione europea è arrivata in dogana.', 'L’IVA la paghi in dogana, non al fornitore. Lo spedizioniere la anticipa e poi te la chiede.'],
    45: ['Un incendio ha distrutto un macchinario e l’assicurazione risarcisce una parte.', 'La macchina non è stata venduta: non c’è fattura. La perdita e l’indennizzo sono due fatti separati.'],
    46: ['L’azienda immagina di avere un credito d’imposta su un macchinario. È un’ipotesi per esercitarsi, non un incentivo vero.', 'Il beneficio dura quanto la macchina: non lo metti tutto nei ricavi del primo anno.'],
    47: ['Un ente pubblico ha concesso un contributo per comprare un impianto.', 'Se il contributo serve per una macchina che dura 5 anni, ogni anno ne diventa ricavo un quinto.'],
    48: ['Un intervento ha reso una macchina più potente e più duratura.', 'Cambiare l’olio è manutenzione. Montare un motore che la fa durare altri quattro anni ne aumenta il valore.'],
    49: ['Una perizia dice che un impianto vale molto meno di quanto risulta in contabilità, e non si riprenderà.', 'Se la macchina non serve quasi più, tenerla in bilancio a 10.000 € vuol dire raccontare una bugia.'],
    50: ['A dicembre abbiamo finito un lavoro, ma la fattura parte a gennaio.', 'Il ricavo è di dicembre perché il lavoro è di dicembre. La fattura di gennaio non crea un secondo ricavo.'],
    51: ['A dicembre abbiamo ricevuto un servizio, ma la fattura arriva a gennaio.', 'Il consulente ha lavorato a dicembre: il costo è di dicembre, anche se la fattura ha la data di gennaio.'],
    52: ['Un cliente ci ha fatto causa e il legale pensa che dovremo pagare.', 'Non sai ancora la cifra esatta, ma il rischio è concreto: metti da parte la stima migliore.'],
    53: ['L’assemblea ha deciso di distribuire una parte dell’utile ai soci.', 'Prima si mette da parte la riserva legale, poi si paga il socio. Il 26% lo tratteniamo noi per lo Stato.'],
    54: ['Un ricavo è già in bilancio, ma il Fisco lo tasserà negli anni prossimi.', 'Sai già che pagherai domani: il fondo serve a non far sembrare l’utile di oggi più ricco di quello che è.'],
    55: ['L’esercizio si è chiuso in perdita e l’assemblea decide come coprirla.', 'Prima si usano le riserve, poi si rinvia il resto, poi i soci mettono soldi veri.'],
    56: ['Ogni trimestre bisogna comunicare al Fisco come è andata l’IVA.', 'La LIPE è la pagella dell’IVA: i voti sono già nei registri, tu li riporti.'],
    63: ['L’azienda ha bisogno di una persona per tre giorni di lavoro saltuario.', 'La comunicazione all’Ispettorato va fatta prima che inizi a lavorare, non quando porta la ricevuta.'],
    64: ['L’agente ha venduto molto e supera il tetto delle provvigioni su cui si paga Enasarco.', 'Oltre il massimale il contributo si ferma. Il FIRR no: continua, con percentuali più basse.'],
    65: ['Un agente nuovo ha venduto poco e i suoi contributi non arrivano al minimo.', 'Ha maturato contributi per 170 €, ma il minimo per sei mesi è 257,50 €: i restanti 87,50 € li mette l’azienda.'],
    66: ['L’anno IVA è finito: si riepiloga tutto e il credito serve a pagare altri tributi.', 'Il credito IVA è come un buono verso lo Stato: lo spendi nell’F24 per le ritenute.']
  };
  function storia(c) { return STORIE[c.n] || (c.risultato && PROFILI[c.risultato.profilo]) || [c.briefing, '']; }

  // ── come si trova il dato: le note troppo corte diventano una frase intera ──
  var FRASI = {
    'Fattura.': 'Copia l’importo scritto sulla fattura.', 'Fattura del fornitore.': 'Copia l’importo della fattura ricevuta.', 'Fattura originale.': 'Copia l’imponibile della fattura ricevuta.', 'Valore fattura.': 'Copia l’importo della fattura estera.',
    'Fattura imponibile.': 'È l’importo della fattura senza IVA.', 'Importo fattura.': 'È il totale della fattura emessa.', 'Contabile.': 'Copia l’importo della contabile bancaria.', 'Contabile bancaria.': 'Copia l’importo della contabile bancaria.',
    'Contabile ricevuta.': 'Copia l’accredito che vedi sull’estratto conto.', 'Bonifico.': 'Copia l’importo del bonifico.', 'Contratto.': 'Copia l’importo scritto nel contratto.', 'Lettera.': 'Copia il compenso scritto nella lettera d’incarico.', 'Compenso.': 'È il compenso lordo della ricevuta.',
    'Somma.': 'Somma gli importi che hai appena scritto.', 'Somma debiti.': 'Somma i debiti da versare: ritenute e contributi.', 'Somma scaglioni.': 'Somma le tre fasce.', 'Scheda.': 'Leggilo nella scheda del cespite.', 'Piano.': 'Leggilo nel piano di ammortamento.',
    'Prospetto.': 'Copia il dato dal prospetto.', 'Da prospetto.': 'Copia il dato dal prospetto del consulente.', 'Da prospetto paghe.': 'Copia la trattenuta dal prospetto paghe: è già calcolata.', 'Dal cedolino.': 'È il netto che hai calcolato nel cedolino.', 'Dichiarazione.': 'Leggi il credito nella dichiarazione IVA.',
    'Dichiarazione presentata.': 'Leggi il credito nella dichiarazione IVA già presentata.', 'Istanza separata.': 'È l’importo scritto nella richiesta di rimborso.', 'Saldo.': 'È il debito rimasto aperto dopo il pagamento.', 'Saldo debito.': 'È il debito rilevato nell’operazione precedente.',
    'Saldo dovuto.': 'È il debito rilevato con l’accordo.', 'Saldo precedente.': 'È la differenza che hai verificato nell’operazione precedente.', 'Saldo netto cedolino.': 'È il netto calcolato nell’operazione precedente.', 'Saldo accantonato.': 'È il FIRR accantonato al 31 dicembre.',
    'Saldo debiti maturati.': 'È il debito rilevato al 31 dicembre.', 'Saldo conto 22.': 'È il debito rilevato al 31 dicembre sul conto 22.', 'Saldo conto acconto.': 'È l’acconto versato a dicembre: lo trovi sul conto 25.10.', 'Saldo conto ritenute dividendi.': 'È la ritenuta trattenuta al socio.', 'Saldo perdite portate a nuovo.': 'È la perdita rinviata dalla prima delibera.',
    'Importo residuo.': 'È quello che resta dopo aver tolto l’anticipo.', 'Residuo dichiarazione.': 'È il credito non ancora destinato: 6.000 − 4.500.', 'Residuo utile.': 'Utile meno riserva legale meno dividendo.', 'Debito originale.': 'È l’importo della fattura del professionista: l’IVA integrata non si paga a lui.',
    'Debito contabilizzato.': 'È il totale della fattura registrata.', 'Debito fornitore estero.': 'È l’importo della fattura estera.', 'Debito effettivo residuo.': 'È il capitale non ancora restituito.', 'Debito ritenute.': 'È la ritenuta trattenuta nel cedolino.', 'Debito IRPEF.': 'È la ritenuta trattenuta nel cedolino.', 'Debito Erario sorto.': 'È la ritenuta trattenuta sul TFR.',
    'Debito IRES di apertura.': 'Leggilo nei saldi di apertura, conto 23.', 'Debito − credito.': 'Debito meno credito: se si pareggiano, dalla banca non esce niente.', 'Quota vincolata sopra.': 'È la quota che hai destinato alla compensazione.', 'Solo l’importo del debito.': 'Destina solo quello che serve a coprire l’IRES.',
    'Quota a carico azienda.': 'Leggi nel cedolino la retribuzione pagata dall’azienda.', 'Quota da recuperare.': 'Leggi nel cedolino l’indennità che spetta all’INPS.', 'Lordo meno 200 e 100.': 'Retribuzione + indennità − IRPEF 200 − contributi della lavoratrice 100.', 'Quota azienda + lavoratore.': 'Contributi dell’azienda (600) più quelli trattenuti al dipendente.', 'Netto calcolato.': 'È il netto in denaro del cedolino: il benefit non si paga.',
    'Km × costo × quota /12.': 'Km annui × costo al km × percentuale del benefit, diviso 12 mesi.', 'Stesso criterio, quota plug-in.': 'Stesso conto, con la percentuale delle ibride plug-in.', 'Stesso criterio, quota elettrica.': 'Stesso conto, con la percentuale delle elettriche.', 'Imponibile × aliquota prospetto.': 'Imponibile × l’aliquota INPS del dipendente indicata nel prospetto.',
    'Aliquota ordinaria.': 'Imponibile × 22%.', 'Un terzo.': 'Un terzo del contributo: gli altri due terzi li paga l’azienda.', 'Metà del contributo.': 'Metà del contributo Enasarco: l’altra metà è dell’azienda.', 'Delibera definitiva.': 'Copia l’importo della delibera.', 'Credito delibera.': 'È il contributo deliberato.', 'Credito aperto.': 'È l’indennizzo riconosciuto dalla compagnia.',
    'Importo riconosciuto.': 'Copia l’importo della lettera della compagnia.', 'Fondo dopo quota.': 'È il fondo aggiornato nell’operazione precedente.', 'Da piano contabile.': 'Leggi la quota nel piano di ammortamento.', 'Prestazione conclusa.': 'È il corrispettivo del verbale: il lavoro è finito a dicembre.', 'Servizio ricevuto.': 'È il costo indicato nel verbale: il servizio è stato ricevuto a dicembre.',
    'Già registrato nel 2027.': 'Zero: è già stato registrato nel 2027. Riscriverlo lo raddoppierebbe.', 'Documento non ancora ricevuto.': 'Zero: senza la fattura l’IVA non si può ancora detrarre.', 'Assestamento del 31/12.': 'È l’importo rilevato al 31 dicembre.', 'Migliore stima documentata.': 'Copia la stima scritta nel parere del legale.', 'Accordo definitivo.': 'Copia l’importo dell’accordo.',
    'Distribuzione deliberata.': 'Copia il dividendo scritto nel verbale.', 'Riserva disponibile.': 'Leggila nei saldi di apertura, conto 30.10.', 'Delibera e contabile.': 'È il versamento dei soci: delibera e contabile devono coincidere.', 'Nessun corrispettivo.': 'Zero: è un omaggio, non si paga niente.', 'Valore del documento.': 'Copia il valore scritto sul documento di trasporto.', 'Intero bene ricevuto.': 'È stato usato tutto il materiale ricevuto.',
    'IVA assolta in dogana.': 'Zero: l’IVA si paga in dogana, non al fornitore estero.', 'Non duplicare il credito.': 'Zero: l’IVA doganale è già stata registrata con la bolletta.', 'Storno del debito doganale.': 'È il dazio più l’IVA che lo spedizioniere ha pagato per noi.', 'Rottami nazionali.': 'N6.1 è il codice dei rottami in inversione contabile.', 'Reverse charge interno.': 'TD16 è l’integrazione per l’inversione contabile interna.', 'Fornitore UE, fattura ricevuta.': 'Con un fornitore UE si integra la sua fattura; con un extra-UE si fa un’autofattura.',
    'Imposta integrata.': 'È l’IVA che hai aggiunto con il TD16.', 'Stessa imposta detraibile.': 'È la stessa IVA, dal lato del credito.', 'Differenza zero.': 'Debito e credito sono uguali: non si versa niente.', 'Non addebitare IVA al cliente.': 'Zero: l’IVA la registra il cliente.', 'Importo del contratto.': 'Copia l’importo del contratto.', 'Importo del documento cliente.': 'È il totale della fattura emessa.', 'Chiudi la partita fornitore.': 'È il totale della fattura registrata: deve chiudere il debito.',
    'Esenzione documentata.': 'N4 è il codice delle operazioni esenti.', 'IVA detraibile del documento.': 'È l’IVA della fattura di acquisto.', 'Un solo versamento.': 'Il caso chiede il metodo storico. Se ne sceglie uno solo.', 'Versa il solo storico.': 'È il risultato del metodo scelto.', 'Registro vendite.': 'Leggi l’IVA nel registro vendite di dicembre.', 'Registro acquisti.': 'Leggi l’IVA nel registro acquisti di dicembre.', '100% del debito al 20/12.': 'Con questo metodo si versa tutta l’IVA maturata fino al 20 dicembre.',
    'Ricevuta iniziale.': 'È il totale pagato dal cliente con la carta.', 'Importo del prospetto.': 'Copia gli oneri aziendali dal prospetto.', 'Dato dell’apertura.': 'Leggi l’acconto nel prospetto: è già stato pagato.', 'Copia il dato già calcolato.': 'Copia la ritenuta dal prospetto: la calcola il consulente con la tassazione separata.', 'Da mastrino del finanziamento.': 'È il saldo del conto 37.20 dopo il primo rimborso.', 'Copia il riferimento DID.': 'Copia il numero della comunicazione.', 'Luogo del lavoro.': 'Copia la città scritta nella lettera.', 'Fine esercizio.': 'È l’ultimo giorno dell’esercizio: 31 dicembre.', 'Data del modello F24 didattico.': 'È la scadenza del versamento: il 16 del mese dopo il pagamento.', 'Data della distinta del caso.': 'È la scadenza Enasarco: il 20 del secondo mese dopo il trimestre.', 'Scadenza annuale del caso.': 'Il FIRR si versa entro il 31 marzo dell’anno dopo.',
    'Somma delle due quote.': 'Quota dell’azienda più quota trattenuta all’agente.', 'Saldo del debito FIRR.': 'È il FIRR accantonato al 31 dicembre.', 'Somma i debiti effettivi.': 'Ritenuta più contributi INPS, se ci sono.', 'Cessione gratuita senza rivalsa.': 'TD27 è l’autofattura per i beni regalati: l’IVA non si chiede al cliente.', 'IVA a debito non riaddebitata.': 'È l’IVA dell’autofattura: la paga chi regala.',
    'Numero x eccedenza unitaria.': 'Zero: il buono vale 10 € e la soglia esente è 10 €, quindi non c’è eccedenza.', 'Maggiore dei due valori.': 'Confronta valore d’uso e valore di vendita e prendi il più alto.', '20% del compenso.': 'Compenso lordo × 20%.', 'Somma basi, IVA e somme escluse.': 'Somma tutte le righe della fattura, l’IVA e gli importi senza IVA.', 'Stesso importo sui due registri.': 'È l’IVA integrata: compare uguale a debito e a credito.',
    'Occasionale senza partita IVA.': 'Zero: chi non ha partita IVA non applica l’IVA.'
  };
  function comeSiTrova(f) {
    var t = String(f[3] || '').trim();
    if (FRASI[t]) return FRASI[t];
    t = t.replace('aliquota ordinaria', '22%');
    // una formula senza verbo: si dice che è un calcolo
    if (t.length < 60 && /[×−+\/]/.test(t) && !/eventual|^Marzo|^Servizio/.test(t) && !/[a-zà-ú]{4,}.*[.:].*[a-zà-ú]{4,}/i.test(t)) return 'Fai il conto: ' + t.replace(/\.$/, '') + '.';
    return t;
  }

  // ── errori tipici: [caso o operazione, casella, valore sbagliato, spiegazione] ──
  var ERRORI = [
    [/^pr4-paga$/, 'ritenuta', 400, 'Hai calcolato il 20% solo sul compenso. Qui il 4% è una rivalsa INPS, non una cassa: per il Fisco fa parte del compenso. Se fosse stato un avvocato con la Cassa Forense, 400,00 sarebbe stato giusto.'],
    [/^pr4-paga$/, 'base', 2000, 'Hai lasciato fuori la rivalsa INPS. La rivalsa fa parte del compenso e quindi entra nella base della ritenuta.'],
    [/^pr(1|15)-paga$/, 'ritenuta', 416, 'Hai messo nella base anche il contributo della cassa. La cassa professionale non è compenso: la ritenuta si calcola solo sull’onorario.'],
    [/^pr(1|15)-paga$/, 'base', 2080, 'Hai messo nella base anche il contributo della cassa. Quello va alla cassa del professionista: la ritenuta si calcola solo sull’onorario.'],
    [/^pr(6|7|8|18)-paga$/, 'ritenuta', 400, 'Hai trattenuto il 20%, ma il fornitore è forfettario: non subisce ritenuta. Lo dice la dichiarazione in fattura.'],
    [/^pr14-paga$/, 'ritenuta', 400, 'Hai trattenuto il 20% a una S.r.l. Il suo compenso è reddito d’impresa: la ritenuta d’acconto non si applica.'],
    [/^pr1[12]-paga$/, 'ritenuta', 400, 'Hai usato il 20% dei professionisti. Per gli agenti si usa il 23% su una parte delle provvigioni.'],
    [/^pr11-paga$/, 'ritenuta', 460, 'Hai applicato il 23% a tutte le provvigioni. Senza collaboratori la base è il 50%.'],
    [/^pr12-paga$/, 'ritenuta', 230, 'Hai usato il 50% delle provvigioni. L’agente ha dichiarato collaboratori fissi: la base scende al 20%.'],
    [/^pr10-paga$/, 'eccedenza', 2000, 'I contributi non si calcolano su tutto il compenso, ma solo sulla parte che supera 5.000 € nell’anno: 4.500 + 2.000 − 5.000.'],
    [/^v27-fatt$/, 'base', 1022, 'Hai messo il bollo nella base IVA. Il bollo segue la parte senza IVA della fattura: resta fuori.'],
    [/^v27-fatt$/, 'base', 1120, 'Hai messo nella base anche la spesa anticipata. È stata fatta per conto nostro: è esclusa dall’IVA.'],
    [/^v28-acq$/, 'detraibile', 4400, 'Hai detratto tutta l’IVA. Per l’auto usata anche fuori dal lavoro si detrae solo il 40%.'],
    [/^v28-acq$/, 'costo', 20000, 'Manca l’IVA che non puoi detrarre: non la recuperi, quindi fa parte del costo dell’auto.'],
    [/^v29-liq$/, 'saldo', 4400, 'Hai dimenticato di togliere l’acconto di dicembre: così lo paghi due volte.'],
    [/^v30-accredito$/, 'netto', 610, 'Questo è l’importo pagato dal cliente. Il gestore trattiene la commissione prima di accreditare.'],
    [/^v44-dogana$/, 'baseiva', 10000, 'Hai usato solo il valore della merce. In dogana la base IVA comprende anche il dazio e il trasporto fino a destinazione.'],
    [/^v44-dogana$/, 'baseiva', 10500, 'Manca una voce: anche il dazio entra nella base IVA.'],
    [/^v50-fatt$/, 'ricavo', 3000, 'Il ricavo è già stato registrato il 31 dicembre. Se lo registri di nuovo, lo conti due volte.'],
    [/^v51-fatt$/, 'nuovo', 2400, 'Il costo è già stato registrato il 31 dicembre. Se lo registri di nuovo, lo conti due volte.'],
    [/^v53-del$/, 'legale', 500, 'Hai calcolato il 5% sul dividendo. La riserva legale si calcola su tutto l’utile: 13.000.'],
    [/^v65-cong$/, 'minimale', 515, 'Hai usato il minimale di un anno intero. Il mandato dura due trimestri: se ne deve la metà.'],
    [/^v65-cong$/, 'quota', 43.75, 'L’integrazione al minimale non si divide a metà: la paga tutta l’azienda.'],
    [/^v64-paga$/, 'residuo', 3000, 'Hai usato tutta la fattura. Il contributo si ferma al massimale: conta solo la parte che manca per arrivarci.'],
    [/^v64-paga$/, 'contributo', 510, 'Hai calcolato il 17% su tutta la fattura. Oltre il massimale il contributo non si paga.'],
    [/^v66-uso$/, 'usato', 440, 'Hai usato tutto il credito. Per pareggiare il debito ne bastano 300: il resto rimane disponibile.'],
    [/^v32-dest$/, 'prenotato', 6000, 'Hai destinato tutto il credito. Serve solo quello che copre il debito IRES.']
  ];
  var vicini = function (a, b) { return Math.abs(a - b) < 0.005; };
  // riconosce l'errore: prima quelli del caso, poi quelli di scrittura che si ripetono ovunque
  function diagnosi(op, f, scritto) {
    var atteso = f[2];
    if (typeof atteso === 'string') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(atteso)) return 'Controlla la data sul documento.';
      return '';
    }
    for (var i = 0; i < ERRORI.length; i++) if (ERRORI[i][0].test(op.id) && ERRORI[i][1] === f[0] && vicini(ERRORI[i][2], scritto)) return ERRORI[i][3];
    if (atteso && vicini(scritto, atteso * 100)) return 'Sembra mancare la virgola: hai scritto un importo cento volte più grande.';
    if (atteso && vicini(scritto, atteso * 1000)) return 'Attenzione a punto e virgola: hai scritto un importo mille volte più grande.';
    if (atteso && vicini(scritto, -atteso)) return 'Il numero è giusto ma il segno no: scrivilo senza il meno.';
    var gemella = op.campi.filter(function (g) { return g[0] !== f[0] && typeof g[2] === 'number' && g[2] !== 0 && vicini(g[2], scritto); })[0];
    if (gemella) return 'Questo è il valore di «' + gemella[1] + '»: hai scambiato due caselle.';
    if (atteso && Math.abs(scritto - atteso) < 0.02) return 'Ci sei quasi: è un arrotondamento. Tieni due decimali solo alla fine del conto.';
    if (!atteso && scritto) return 'Qui la risposta è zero.';
    return '';
  }

  // ── che cosa succede nei conti: una frase per riga, dalla natura del conto ──
  function effetti(righe, tipoDi, nomeDi) {
    var verbo = {ATTIVO: {DARE: 'aumenta', AVERE: 'diminuisce'}, PASSIVO: {DARE: 'diminuisce', AVERE: 'aumenta'}, COSTO: {DARE: 'aumenta il costo', AVERE: 'si riduce il costo'}, RICAVO: {AVERE: 'aumenta il ricavo', DARE: 'si riduce il ricavo'}};
    return righe.map(function (r) {
      var t = tipoDi(r[0]), v = (verbo[t] || {})[r[1]] || 'si muove';
      return r[0] + ' ' + nomeDi(r[0]) + ': ' + v + ' di ' + window.LabMotore.eur(r[2]);
    }).join('; ') + '.';
  }
  return {storia: storia, comeSiTrova: comeSiTrova, diagnosi: diagnosi, effetti: effetti, ERRORI: ERRORI};
})();
