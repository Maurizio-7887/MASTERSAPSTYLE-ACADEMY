/* Laboratorio «Aziende di servizi» (corso Amministrazione, Firenze) — logica senza interfaccia (provata da tests/servizi.js).
   Azienda didattica: Studio Delta Servizi S.r.l., Firenze — consulenza organizzativa e assistenza gestionale.
   Quattro casi pratici, ognuno con briefing, dati di partenza, operazioni in ordine e controllo finale automatico:
     1. consulenza con acconto e saldo (SAL): fattura d'acconto, fattura finale che chiude l'acconto, incasso parziale e saldo;
     2. canone periodico: fattura passiva anticipata con RISCONTO attivo, canone posticipato con RATEO attivo;
     3. parcella di un professionista: cassa previdenziale, ritenuta d'acconto, pagamento del netto, F24 codice 1040;
     4. noleggio e posa di transenne (cespite, non magazzino): acconto, costi di commessa, penale e sollecito, eliminazione del cespite,
        ente pubblico in scissione dei pagamenti, risconto passivo, ammortamento. Scelte fiscali didattiche, da validare.
   Ogni operazione chiede all'allievo di CALCOLARE gli importi: se sbaglia, la correzione dice che cosa scrivere e perché
   (correzione formativa) e non registra nulla. Ogni scrittura porta: caso, operazione, documento e stato del documento
   prima → dopo, che il pannello «Cosa è successo nel sistema?» mostra dopo il salvataggio.
   Stato: S.srv = {corrente, fatte{opId: idScrittura}, verificati{caso: data}}. Libro giornale proprio (slot lab-srv). */
window.SRV = (function () {
  'use strict';
  var L = window.LabMotore, M = null;
  var r2 = L.r2, eur = L.eur;

  var CONTI = [
    ['05', 'Ratei attivi', 'ATTIVO'], ['06', 'Risconti attivi', 'ATTIVO'], ['10', 'Banca c/c', 'ATTIVO'],
    ['11', 'Crediti verso clienti', 'ATTIVO'], ['14', 'IVA a credito', 'ATTIVO'],
    ['19', 'Acconti da clienti', 'PASSIVO'], ['20', 'Debiti verso fornitori', 'PASSIVO'], ['21', 'IVA a debito', 'PASSIVO'],
    ['29.10', 'Erario c/ritenute lavoro autonomo (cod. 1040)', 'PASSIVO'],
    ['44', 'Ricavi per servizi', 'RICAVO'], ['54', 'Consulenze e servizi professionali', 'COSTO'],
    ['54.70', 'Canoni software e assistenza', 'COSTO'],
    // caso 4 (noleggio e posa di transenne): conti aggiunti il 20/12/2026, inseriti anche negli stati già salvati (vedi avvia)
    ['01.50', 'Attrezzature per noleggio (transenne)', 'ATTIVO'], ['02.50', 'Fondo ammortamento attrezzature per noleggio', 'ATTIVO'],
    ['34', 'Risconti passivi', 'PASSIVO'], ['44.20', 'Ricavi da noleggio e posa', 'RICAVO'], ['44.30', 'Penali e risarcimenti da clienti', 'RICAVO'],
    ['46', 'Minusvalenze ed eliminazione cespiti', 'COSTO'], ['50', 'Ammortamenti', 'COSTO'],
    ['57.20', 'Trasporti da terzi', 'COSTO'], ['57.30', 'Servizi di posa da terzi', 'COSTO']
  ];
  var AZIENDA = 'Studio Delta Servizi S.r.l. — Firenze (consulenza organizzativa, assistenza gestionale e, dal 2027, noleggio di transenne per eventi)';

  // campo da calcolare: [id, etichetta, valore atteso, perché (spiegazione mostrata se sbaglia)]
  // dato: informazione già nota (non si scrive): [etichetta, valore]
  var CASI = [
    {n: 1, codice: 'sal', titolo: 'Consulenza con acconto e saldo (SAL)', icona: '🤝',
     cliente: 'Officine Arno S.p.A. (cliente)',
     briefing: 'Studio Delta firma con Officine Arno S.p.A. un contratto di consulenza organizzativa da 12.000 € + IVA 22%. ' +
       'Alla firma chiede un acconto del 30%: per i servizi la fattura d\'acconto si emette quando si incassa (o prima, se il cliente la chiede). ' +
       'Il lavoro finisce il 30 giugno: lo stato di avanzamento (SAL) è al 100% e si emette la fattura finale, che tiene conto dell\'acconto già fatturato. ' +
       'Il cliente paga il saldo in due volte.',
     partenza: [['Corrispettivo del contratto', '12.000,00 € + IVA 22%'], ['Acconto alla firma', '30% del corrispettivo'], ['SAL finale', '100% al 30/06/2027'], ['Incasso del saldo', '5.000,00 € il 15/07, il resto il 31/07']],
     documento: 'Fatture a Officine Arno',
     operazioni: [
       {id: 'sal-acconto', data: '2027-03-10', titolo: 'Emetti la fattura d\'acconto n. 1/2027 (30%)', tcode: 'FB70 · fattura d\'acconto',
        cosa: 'Il servizio non è ancora stato reso: l\'acconto NON è un ricavo, è un debito verso il cliente (conto 19 Acconti da clienti). Il cliente però ti deve i soldi della fattura (conto 11) e l\'IVA è già dovuta allo Stato (conto 21).',
        campi: [['imponibile', 'Imponibile dell\'acconto (30% di 12.000)', 3600, '12.000 × 30% = 3.600,00: è la parte del corrispettivo che il cliente anticipa.'],
                ['iva', 'IVA 22% sull\'acconto', 792, '3.600 × 22% = 792,00: anche sull\'acconto l\'IVA è dovuta, perché la fattura d\'acconto è una fattura vera.'],
                ['totale', 'Totale della fattura', 4392, '3.600 + 792 = 4.392,00: è quanto il cliente deve pagare.']],
        righe: function (v) { return [['11', 'DARE', v.totale, 'credito verso Officine Arno'], ['19', 'AVERE', v.imponibile, 'acconto: servizio ancora da rendere'], ['21', 'AVERE', v.iva, 'IVA 22% a debito']]; },
        doc: 'Fattura d\'acconto 1/2027', stato: ['—', 'Emessa (da incassare)']},
       {id: 'sal-incasso-acconto', data: '2027-03-20', titolo: 'Registra l\'incasso della fattura d\'acconto', tcode: 'F-28 · incasso',
        cosa: 'Il bonifico entra in banca (conto 10 sale in Dare) e il credito verso il cliente si chiude (conto 11 in Avere).',
        campi: [['importo', 'Importo del bonifico ricevuto', 4392, 'Il cliente paga il TOTALE della fattura d\'acconto, IVA compresa: 4.392,00.']],
        righe: function (v) { return [['10', 'DARE', v.importo, 'bonifico Officine Arno'], ['11', 'AVERE', v.importo, 'incasso fattura 1/2027']]; },
        doc: 'Fattura d\'acconto 1/2027', stato: ['Emessa (da incassare)', 'Saldata']},
       {id: 'sal-fattura-finale', data: '2027-06-30', titolo: 'Emetti la fattura finale SAL 100% n. 7/2027', tcode: 'FB70 · fattura a saldo',
        cosa: 'Il servizio è reso: ora nasce TUTTO il ricavo (12.000 al conto 44). La fattura però si fa solo per la parte non ancora fatturata (12.000 − 3.600): l\'acconto si chiude in Dare al conto 19, così il debito verso il cliente si azzera.',
        campi: [['corrispettivo', 'Ricavo totale del servizio', 12000, 'Il servizio completato vale tutto il contratto: 12.000,00 vanno a ricavo, anche se 3.600 erano già stati fatturati come acconto.'],
                ['acconto', 'Acconto da stornare (chiude il conto 19)', 3600, 'L\'acconto fatturato a marzo era 3.600,00: adesso non è più un debito verso il cliente ma parte del ricavo, quindi si chiude in Dare.'],
                ['imponibile', 'Imponibile della fattura finale', 8400, '12.000 − 3.600 = 8.400,00: si fattura solo ciò che manca, altrimenti il cliente pagherebbe due volte l\'acconto.'],
                ['iva', 'IVA 22% della fattura finale', 1848, '8.400 × 22% = 1.848,00: l\'IVA sull\'acconto è già stata addebitata a marzo.'],
                ['totale', 'Totale della fattura finale', 10248, '8.400 + 1.848 = 10.248,00: è il nuovo credito verso il cliente.']],
        controlla: function (v) { if (r2(v.corrispettivo - v.acconto) !== r2(v.imponibile)) throw Error('Ricavo − acconto deve dare l\'imponibile della fattura.'); },
        righe: function (v) { return [['11', 'DARE', v.totale, 'credito fattura 7/2027'], ['19', 'DARE', v.acconto, 'chiusura acconto fatturato a marzo'], ['44', 'AVERE', v.corrispettivo, 'ricavo del servizio completato (SAL 100%)'], ['21', 'AVERE', v.iva, 'IVA 22% a debito']]; },
        doc: 'Fattura finale 7/2027', stato: ['—', 'Emessa (da incassare: 10.248,00)']},
       {id: 'sal-incasso-parziale', data: '2027-07-15', titolo: 'Registra l\'incasso parziale di 5.000 €', tcode: 'F-28 · incasso parziale',
        cosa: 'Il cliente paga solo una parte: il credito al conto 11 scende ma non si chiude. La fattura resta aperta per il residuo.',
        dati: [['Bonifico ricevuto', '5.000,00 €']],
        campi: [['importo', 'Importo incassato', 5000, 'Il bonifico ricevuto è di 5.000,00: registri quello che è entrato davvero in banca.'],
                ['residuo', 'Residuo ancora da incassare sulla fattura 7/2027', 5248, '10.248 − 5.000 = 5.248,00: è quanto resta aperto sul conto 11.']],
        controlla: function (v) { if (r2(10248 - v.importo) !== r2(v.residuo)) throw Error('Totale fattura − incasso deve dare il residuo.'); },
        righe: function (v) { return [['10', 'DARE', v.importo, 'bonifico parziale Officine Arno'], ['11', 'AVERE', v.importo, 'incasso parziale fattura 7/2027']]; },
        doc: 'Fattura finale 7/2027', stato: ['Emessa (da incassare: 10.248,00)', 'Incasso parziale (residuo 5.248,00)']},
       {id: 'sal-saldo', data: '2027-07-31', titolo: 'Registra l\'incasso del saldo', tcode: 'F-28 · pareggio',
        cosa: 'Con l\'ultimo bonifico il conto 11 di Officine Arno torna a zero: la partita è pareggiata.',
        campi: [['importo', 'Importo del saldo', 5248, 'Il residuo aperto era 5.248,00: incassandolo il credito si chiude.']],
        righe: function (v) { return [['10', 'DARE', v.importo, 'bonifico a saldo Officine Arno'], ['11', 'AVERE', v.importo, 'saldo fattura 7/2027']]; },
        doc: 'Fattura finale 7/2027', stato: ['Incasso parziale (residuo 5.248,00)', 'Saldata']}
     ],
     verifiche: [['44', 'AVERE', 12000, 'Ricavi per servizi del caso', 'Tutto il contratto è ricavo nell\'anno in cui il servizio è reso.'],
                 ['19', null, 0, 'Acconti da clienti', 'L\'acconto si chiude con la fattura finale: se resta aperto, il ricavo è sottostimato.'],
                 ['11', null, 0, 'Crediti verso Officine Arno', 'Entrambe le fatture sono incassate.'],
                 ['21', 'AVERE', 2640, 'IVA a debito del caso', '792 + 1.848 = 2.640 = 22% di 12.000: l\'IVA totale torna sul corrispettivo intero.'],
                 ['10', 'DARE', 14640, 'Banca: entrate del caso', '4.392 + 5.000 + 5.248 = 14.640 = 12.000 + IVA.']]},

    {n: 2, codice: 'canone', titolo: 'Canone periodico con risconti e ratei', icona: '🔁',
     cliente: 'Cloudia S.r.l. (fornitore) · Hotel Lungarno (cliente)',
     briefing: 'Il 1° ottobre 2027 Studio Delta riceve e paga in anticipo la fattura del canone ANNUO di assistenza del software gestionale (periodo 01/10/2027 – 30/09/2028). ' +
       'Al 31 dicembre solo 3 mesi su 12 sono di competenza del 2027: gli altri 9 si rinviano al 2028 con un RISCONTO attivo. ' +
       'Studio Delta, a sua volta, assiste l\'Hotel Lungarno con un canone trimestrale POSTICIPATO di 1.500 € (01/11/2027 – 31/01/2028), fatturato il 31/01/2028: al 31/12 due mesi sono già maturati e vanno rilevati con un RATEO attivo. ' +
       'Calcolo a mesi, come nella pratica di studio.',
     partenza: [['Canone annuo Cloudia', '2.400,00 € + IVA 22%, periodo 01/10/2027 – 30/09/2028, pagato in anticipo'], ['Canone Hotel Lungarno', '1.500,00 € a trimestre, 01/11/2027 – 31/01/2028, fattura a fine periodo'], ['Data di bilancio', '31/12/2027'], ['Metodo', 'quota a mesi interi']],
     documento: 'Canoni del periodo',
     operazioni: [
       {id: 'can-fattura', data: '2027-10-01', titolo: 'Registra la fattura passiva del canone annuo Cloudia n. 455', tcode: 'FB60 · fattura passiva',
        cosa: 'Il costo si registra tutto adesso (conto 54.70), con l\'IVA a credito (conto 14) e il debito verso il fornitore (conto 20). La parte che appartiene al 2028 si rinvia solo a fine anno, con il risconto.',
        dati: [['Imponibile in fattura', '2.400,00 €']],
        campi: [['iva', 'IVA 22%', 528, '2.400 × 22% = 528,00: IVA detraibile, va a credito (conto 14).'],
                ['totale', 'Totale della fattura', 2928, '2.400 + 528 = 2.928,00: è il debito verso Cloudia.']],
        righe: function (v) { return [['54.70', 'DARE', 2400, 'canone annuo assistenza 01/10/2027 – 30/09/2028'], ['14', 'DARE', v.iva, 'IVA 22% a credito'], ['20', 'AVERE', v.totale, 'debito verso Cloudia']]; },
        doc: 'Fattura Cloudia 455', stato: ['—', 'Ricevuta (da pagare)']},
       {id: 'can-pagamento', data: '2027-10-05', titolo: 'Paga la fattura Cloudia con bonifico', tcode: 'F-53 · pagamento',
        cosa: 'Il debito verso il fornitore si chiude (conto 20 in Dare) ed esce denaro dalla banca (conto 10 in Avere). Il pagamento non cambia il costo: la competenza non dipende dal pagamento.',
        campi: [['importo', 'Importo del bonifico', 2928, 'Si paga il totale della fattura, IVA compresa: 2.928,00.']],
        righe: function (v) { return [['20', 'DARE', v.importo, 'pagamento fattura 455'], ['10', 'AVERE', v.importo, 'bonifico a Cloudia']]; },
        doc: 'Fattura Cloudia 455', stato: ['Ricevuta (da pagare)', 'Pagata']},
       {id: 'can-risconto', data: '2027-12-31', titolo: 'Rileva il risconto attivo al 31/12/2027', tcode: 'assestamento · risconto attivo',
        cosa: 'Hai già registrato tutto il costo annuo, ma 9 mesi su 12 servono nel 2028. Togli quella parte dal conto economico 2027 (Avere 54.70) e la «parcheggi» nell\'attivo (Dare 06 Risconti attivi): è un costo sospeso, che il 1° gennaio tornerà a conto economico.',
        campi: [['mesi', 'Mesi di competenza del 2028 (gen–set)', 9, 'Da gennaio a settembre 2028 sono 9 mesi: sono quelli già pagati ma non ancora «consumati».'],
                ['quota', 'Quota del risconto (2.400 × mesi / 12)', 1800, '2.400 × 9 / 12 = 1.800,00. Si calcola sull\'imponibile: l\'IVA non è un costo e non si risconta.']],
        controlla: function (v) { if (r2(2400 * v.mesi / 12) !== r2(v.quota)) throw Error('La quota deve essere 2.400 × mesi / 12.'); },
        righe: function (v) { return [['06', 'DARE', v.quota, 'risconto attivo: quota 2028 del canone'], ['54.70', 'AVERE', v.quota, 'rinvio al 2028 di ' + v.mesi + '/12 del canone']]; },
        doc: 'Canone Cloudia (competenza)', stato: ['12/12 a costo nel 2027', '3/12 a costo nel 2027 · 9/12 rinviati al 2028']},
       {id: 'can-rateo', data: '2027-12-31', titolo: 'Rileva il rateo attivo del canone Hotel Lungarno', tcode: 'assestamento · rateo attivo',
        cosa: 'Il servizio di novembre e dicembre è già stato reso, ma la fattura arriverà solo il 31/01/2028. Il ricavo maturato appartiene al 2027: si rileva subito (Avere 44) con un credito «da fatturare» (Dare 05 Ratei attivi).',
        dati: [['Canone trimestrale', '1.500,00 € per 01/11/2027 – 31/01/2028']],
        campi: [['mesi', 'Mesi già maturati nel 2027 (nov–dic)', 2, 'Novembre e dicembre: 2 mesi su 3 del trimestre sono già lavorati nel 2027.'],
                ['quota', 'Quota del rateo (1.500 × mesi / 3)', 1000, '1.500 × 2 / 3 = 1.000,00. Il rateo è sull\'importo netto: l\'IVA nascerà con la fattura del 2028.']],
        controlla: function (v) { if (r2(1500 * v.mesi / 3) !== r2(v.quota)) throw Error('La quota deve essere 1.500 × mesi / 3.'); },
        righe: function (v) { return [['05', 'DARE', v.quota, 'rateo attivo: canone maturato da fatturare'], ['44', 'AVERE', v.quota, 'ricavo maturato nov–dic 2027 Hotel Lungarno']]; },
        doc: 'Canone Hotel Lungarno (competenza)', stato: ['Non rilevato (fattura nel 2028)', 'Ricavo 2027 rilevato con rateo (1.000,00)']}
     ],
     verifiche: [['54.70', 'DARE', 600, 'Costo del canone di competenza 2027', '2.400 × 3/12 = 600: solo ottobre–dicembre restano a costo.'],
                 ['06', 'DARE', 1800, 'Risconti attivi', 'La quota 2028 del canone pagato in anticipo.'],
                 ['05', 'DARE', 1000, 'Ratei attivi', 'Il ricavo maturato ma non ancora fatturato.'],
                 ['44', 'AVERE', 1000, 'Ricavi per servizi del caso', 'Solo i due mesi maturati nel 2027.'],
                 ['20', null, 0, 'Debito verso Cloudia', 'La fattura è pagata.']]},

    {n: 3, codice: 'parcella', titolo: 'Parcella del professionista: cassa, ritenuta, netto e F24', icona: '⚖️',
     cliente: 'Avv. Giulia Bianchi (professionista)',
     briefing: 'L\'avvocata Giulia Bianchi ha assistito Studio Delta nella revisione dei contratti. La sua parcella comprende l\'onorario, il contributo integrativo alla Cassa Forense (4%) e l\'IVA 22% calcolata anche sulla cassa. ' +
       'Studio Delta è sostituto d\'imposta: quando paga trattiene la ritenuta d\'acconto del 20% sull\'onorario (il contributo integrativo NON è soggetto a ritenuta), paga all\'avvocata il netto e versa la ritenuta all\'Erario con F24, codice tributo 1040, entro il 16 del mese successivo al pagamento.',
     partenza: [['Onorario', '2.000,00 €'], ['Contributo integrativo Cassa Forense', '4% dell\'onorario'], ['IVA', '22% su onorario + cassa'], ['Ritenuta d\'acconto', '20% dell\'onorario'], ['Pagamento', '15/04/2027 · F24 entro il 17/05/2027 (il 16 è domenica)']],
     documento: 'Parcella Avv. Bianchi 12/2027',
     operazioni: [
       {id: 'parc-registra', data: '2027-04-08', titolo: 'Registra la parcella n. 12/2027 dell\'Avv. Bianchi', tcode: 'FB60 · parcella',
        cosa: 'Il costo della consulenza comprende onorario + cassa (conto 54): la cassa è un costo, non un\'imposta. L\'IVA va a credito (14) e il debito verso l\'avvocata (20) è per il TOTALE: la ritenuta si toglie solo al pagamento.',
        dati: [['Onorario', '2.000,00 €']],
        campi: [['cassa', 'Contributo integrativo 4%', 80, '2.000 × 4% = 80,00: la cassa si calcola sull\'onorario.'],
                ['imponibile', 'Imponibile IVA (onorario + cassa)', 2080, '2.000 + 80 = 2.080,00: l\'IVA si applica anche al contributo integrativo.'],
                ['iva', 'IVA 22%', 457.6, '2.080 × 22% = 457,60.'],
                ['totale', 'Totale della parcella', 2537.6, '2.080 + 457,60 = 2.537,60: è il debito verso l\'avvocata.']],
        controlla: function (v) { if (r2(2000 + v.cassa) !== r2(v.imponibile)) throw Error('Onorario + cassa deve dare l\'imponibile.'); },
        righe: function (v) { return [['54', 'DARE', v.imponibile, 'onorario 2.000 + cassa 4% ' + eur(v.cassa)], ['14', 'DARE', v.iva, 'IVA 22% a credito'], ['20', 'AVERE', v.totale, 'debito verso Avv. Bianchi']]; },
        doc: 'Parcella 12/2027', stato: ['—', 'Ricevuta (da pagare)']},
       {id: 'parc-paga', data: '2027-04-15', titolo: 'Paga il netto e trattieni la ritenuta d\'acconto', tcode: 'pagamento parcella · ritenuta',
        cosa: 'Il debito verso l\'avvocata si chiude per intero (Dare 20 = 2.537,60), ma in banca esce solo il netto: la ritenuta resta a Studio Delta come debito verso l\'Erario (Avere 29.10), da versare con F24.',
        campi: [['ritenuta', 'Ritenuta d\'acconto 20% (solo sull\'onorario)', 400, '2.000 × 20% = 400,00. La cassa (80) e l\'IVA non sono soggette a ritenuta.'],
                ['netto', 'Netto da bonificare all\'avvocata', 2137.6, '2.537,60 − 400 = 2.137,60: è quanto esce davvero dalla banca.']],
        controlla: function (v) { if (r2(2537.6 - v.ritenuta) !== r2(v.netto)) throw Error('Totale parcella − ritenuta deve dare il netto.'); },
        righe: function (v) { return [['20', 'DARE', 2537.6, 'chiusura debito parcella 12/2027'], ['29.10', 'AVERE', v.ritenuta, 'ritenuta d\'acconto 20% da versare (cod. 1040)'], ['10', 'AVERE', v.netto, 'bonifico netto Avv. Bianchi']]; },
        doc: 'Parcella 12/2027', stato: ['Ricevuta (da pagare)', 'Pagata (ritenuta 400,00 da versare)']},
       {id: 'parc-f24', data: '2027-05-14', titolo: 'Versa la ritenuta con F24 (codice tributo 1040)', tcode: 'F24 · 1040',
        cosa: 'Il versamento estingue il debito verso l\'Erario (Dare 29.10) con un\'uscita di banca (Avere 10). Il codice tributo 1040 identifica le ritenute sui compensi di lavoro autonomo.',
        campi: [['tributo', 'Codice tributo', '1040', 'Le ritenute sui compensi di lavoro autonomo (professionisti) si versano con il codice tributo 1040.'],
                ['mese', 'Mese di riferimento (mese del pagamento, aaaa-mm)', '2027-04', 'Il riferimento è il mese in cui hai PAGATO la parcella: aprile 2027 → «2027-04».'],
                ['importo', 'Importo da versare', 400, 'Si versa la ritenuta trattenuta: 400,00.']],
        righe: function (v) { return [['29.10', 'DARE', v.importo, 'F24 cod. 1040 rif. ' + v.mese], ['10', 'AVERE', v.importo, 'addebito F24']]; },
        doc: 'Ritenuta 1040 aprile 2027', stato: ['Da versare entro il 17/05/2027', 'Versata con F24']}
     ],
     verifiche: [['54', 'DARE', 2080, 'Costo della consulenza (onorario + cassa)', 'La cassa integrativa è parte del costo.'],
                 ['14', 'DARE', 457.6, 'IVA a credito', '22% su onorario + cassa.'],
                 ['20', null, 0, 'Debito verso Avv. Bianchi', 'Chiuso per intero al pagamento, compresa la ritenuta.'],
                 ['29.10', null, 0, 'Erario c/ritenute', 'La ritenuta è stata versata con F24.'],
                 ['10', 'AVERE', 2537.6, 'Banca: uscite del caso', '2.137,60 all\'avvocata + 400 all\'Erario = 2.537,60, il totale della parcella.']]},
    {n: 4, codice: 'noleggio', titolo: 'Noleggio e posa di transenne per eventi (con un ente pubblico in split payment)', icona: '🚧',
     cliente: 'Arezzo Fiere S.r.l. e Comune di Gamma (clienti) · Ferro & Transenne S.r.l., Trasporti Toscani, Coop Montaggi Valdarno (fornitori)',
     briefing: 'Studio Delta apre un ramo «Eventi»: compra 100 transenne da Ferro & Transenne S.r.l. (la stessa azienda del corso ERP) e invece di rivenderle le NOLEGGIA, con posa e ritiro, a fiere e Comuni. ' +
       'Le transenne restano di Studio Delta e servono per anni: sono un cespite da ammortizzare, non merce di magazzino. Per questo le fatture di noleggio sono fatture di servizi e non muovono nessun magazzino. ' +
       'La prima commessa è la fiera di Arezzo Fiere (acconto, costi di trasporto e di posa, fattura finale); il cliente perde 2 transenne e paga la penale solo dopo un sollecito. ' +
       'Poi lavori per il Comune di Gamma, un ente pubblico: con la scissione dei pagamenti (split payment, art. 17-ter DPR 633/72) il Comune paga solo l\'imponibile e versa lui l\'IVA all\'Erario. ' +
       'In autunno Arezzo Fiere paga in anticipo un canone annuo di disponibilità: al 31/12 la parte del 2028 si rinvia con un RISCONTO passivo. Infine calcoli l\'ammortamento delle transenne. ' +
       '⚠ Le scelte fiscali di questo caso (penale fuori campo IVA, scissione dei pagamenti, aliquota di ammortamento 15%) sono didattiche: in azienda vanno validate da un professionista.',
     partenza: [['Acquisto delle transenne', '100 TR-STD da Ferro & Transenne a 60,00 € l\'una + IVA 22%, il 01/03/2027'],
                ['Commessa Arezzo Fiere', '80 transenne × 3 giorni × 2,50 € = 600,00 € + posa e ritiro 400,00 € = 1.000,00 € + IVA 22%, acconto 30% alla firma'],
                ['Costi della commessa', 'trasporto 250,00 € + IVA (Trasporti Toscani) · squadra di posa 2 persone × 6 ore × 25,00 € + IVA (Coop Montaggi Valdarno)'],
                ['Transenne non restituite', '2 pezzi: penale da contratto 75,00 € l\'una, senza IVA (risarcimento)'],
                ['Commessa Comune di Gamma', '60 transenne × 2 giorni × 2,50 € = 300,00 € + posa 200,00 € = 500,00 € + IVA 22% in scissione dei pagamenti'],
                ['Canone di disponibilità Arezzo Fiere', '1.200,00 € + IVA per il periodo 01/10/2027 – 30/09/2028, fatturato il 15/10/2027'],
                ['Ammortamento delle transenne', '15% all\'anno, dal mese di acquisto: 10 mesi su 12 nel 2027']],
     documento: 'Commesse eventi',
     operazioni: [
       {id: 'nol-acquisto', data: '2027-03-01', titolo: 'Registra l\'acquisto delle 100 transenne come cespite', tcode: 'FB60 · acquisto di un cespite',
        cosa: 'Le transenne non si rivendono: si noleggiano per anni. Per questo vanno tra le immobilizzazioni (conto 01.50 Attrezzature per noleggio), non tra i costi e non in magazzino. L\'IVA va a credito (14) e nasce il debito verso Ferro & Transenne (20).',
        campi: [['imponibile', 'Costo delle 100 transenne (100 × 60,00)', 6000, '100 × 60,00 = 6.000,00: è il valore del cespite che entra nel patrimonio.'],
                ['iva', 'IVA 22%', 1320, '6.000 × 22% = 1.320,00: IVA detraibile, va a credito.'],
                ['totale', 'Totale della fattura', 7320, '6.000 + 1.320 = 7.320,00: è il debito verso Ferro & Transenne.']],
        righe: function (v) { return [['01.50', 'DARE', v.imponibile, '100 transenne TR-STD per il noleggio'], ['14', 'DARE', v.iva, 'IVA 22% a credito'], ['20', 'AVERE', v.totale, 'debito verso Ferro & Transenne']]; },
        doc: 'Fattura Ferro & Transenne 31/2027', stato: ['—', 'Ricevuta (da pagare)']},
       {id: 'nol-acconto', data: '2027-03-15', titolo: 'Emetti la fattura d\'acconto n. 15/2027 ad Arezzo Fiere (30%)', tcode: 'FB70 · fattura d\'acconto',
        cosa: 'Come nel caso 1: il servizio non è ancora reso, quindi l\'acconto non è un ricavo ma un debito verso il cliente (19). Il cliente ti deve il totale della fattura (11) e l\'IVA è già dovuta (21).',
        campi: [['corrispettivo', 'Corrispettivo della commessa (noleggio + posa)', 1000, '80 × 3 × 2,50 = 600,00 di noleggio + 400,00 di posa e ritiro = 1.000,00.'],
                ['imponibile', 'Imponibile dell\'acconto (30%)', 300, '1.000 × 30% = 300,00.'],
                ['iva', 'IVA 22% sull\'acconto', 66, '300 × 22% = 66,00: la fattura d\'acconto è una fattura vera, con IVA.'],
                ['totale', 'Totale della fattura', 366, '300 + 66 = 366,00.']],
        controlla: function (v) { if (r2(v.corrispettivo * 0.3) !== r2(v.imponibile)) throw Error('L\'acconto deve essere il 30% del corrispettivo.'); },
        righe: function (v) { return [['11', 'DARE', v.totale, 'credito verso Arezzo Fiere'], ['19', 'AVERE', v.imponibile, 'acconto: servizio ancora da rendere'], ['21', 'AVERE', v.iva, 'IVA 22% a debito']]; },
        doc: 'Fattura d\'acconto 15/2027', stato: ['—', 'Emessa (da incassare)']},
       {id: 'nol-incasso-acconto', data: '2027-03-25', titolo: 'Registra l\'incasso dell\'acconto', tcode: 'F-28 · incasso',
        cosa: 'Entra il bonifico (10 in Dare) e il credito verso il cliente si chiude (11 in Avere).',
        campi: [['importo', 'Importo del bonifico ricevuto', 366, 'Il cliente paga il totale della fattura d\'acconto, IVA compresa: 366,00.']],
        righe: function (v) { return [['10', 'DARE', v.importo, 'bonifico Arezzo Fiere'], ['11', 'AVERE', v.importo, 'incasso fattura 15/2027']]; },
        doc: 'Fattura d\'acconto 15/2027', stato: ['Emessa (da incassare)', 'Saldata']},
       {id: 'nol-trasporto', data: '2027-04-09', titolo: 'Registra la fattura del trasporto delle transenne alla fiera', tcode: 'FB60 · servizio passivo',
        cosa: 'Il trasporto lo fa un subfornitore: è un costo diretto della commessa (57.20), con IVA a credito (14) e debito verso il trasportatore (20).',
        dati: [['Imponibile in fattura', '250,00 €']],
        campi: [['iva', 'IVA 22%', 55, '250 × 22% = 55,00.'],
                ['totale', 'Totale della fattura', 305, '250 + 55 = 305,00: è il debito verso Trasporti Toscani.']],
        righe: function (v) { return [['57.20', 'DARE', 250, 'trasporto transenne fiera di Arezzo'], ['14', 'DARE', v.iva, 'IVA 22% a credito'], ['20', 'AVERE', v.totale, 'debito verso Trasporti Toscani']]; },
        doc: 'Fattura Trasporti Toscani 88/2027', stato: ['—', 'Ricevuta (da pagare)']},
       {id: 'nol-posa', data: '2027-04-12', titolo: 'Registra la fattura della squadra di posa', tcode: 'FB60 · servizio passivo',
        cosa: 'La posa la fa una cooperativa a ore: è il secondo costo diretto della commessa (57.30). Sommando i costi diretti saprai quanto ha reso davvero la fiera.',
        campi: [['imponibile', 'Costo della posa (2 persone × 6 ore × 25,00)', 300, '2 × 6 × 25,00 = 300,00.'],
                ['iva', 'IVA 22%', 66, '300 × 22% = 66,00.'],
                ['totale', 'Totale della fattura', 366, '300 + 66 = 366,00.']],
        righe: function (v) { return [['57.30', 'DARE', v.imponibile, 'posa e ritiro transenne fiera di Arezzo'], ['14', 'DARE', v.iva, 'IVA 22% a credito'], ['20', 'AVERE', v.totale, 'debito verso Coop Montaggi Valdarno']]; },
        doc: 'Fattura Coop Montaggi 41/2027', stato: ['—', 'Ricevuta (da pagare)']},
       {id: 'nol-fattura-finale', data: '2027-04-12', titolo: 'Emetti la fattura finale n. 22/2027 ad Arezzo Fiere', tcode: 'FB70 · fattura di servizi',
        cosa: 'La fiera è finita: nasce tutto il ricavo del noleggio e della posa (44.20). È una fattura di SERVIZI: le transenne tornano a Studio Delta, quindi nessuna uscita di magazzino. Si fattura solo ciò che manca dopo l\'acconto, che si chiude in Dare al conto 19.',
        campi: [['acconto', 'Acconto già fatturato da chiudere', 300, 'A marzo hai fatturato 300,00 di acconto: ora diventa ricavo e si toglie dal conto 19.'],
                ['imponibile', 'Imponibile della fattura finale', 700, '1.000 − 300 = 700,00.'],
                ['iva', 'IVA 22%', 154, '700 × 22% = 154,00.'],
                ['totale', 'Totale della fattura', 854, '700 + 154 = 854,00.']],
        controlla: function (v) { if (r2(1000 - v.acconto) !== r2(v.imponibile)) throw Error('Corrispettivo − acconto deve dare l\'imponibile.'); },
        righe: function (v) { return [['11', 'DARE', v.totale, 'credito fattura 22/2027'], ['19', 'DARE', v.acconto, 'chiusura acconto fatturato a marzo'], ['44.20', 'AVERE', 1000, 'noleggio e posa fiera di Arezzo'], ['21', 'AVERE', v.iva, 'IVA 22% a debito']]; },
        doc: 'Fattura finale 22/2027', stato: ['—', 'Emessa (da incassare: 854,00)']},
       {id: 'nol-danni', data: '2027-04-20', titolo: 'Addebita la penale per le 2 transenne non restituite', tcode: 'FB70 · nota di addebito senza IVA',
        cosa: 'Il contratto prevede una penale per ogni transenna persa. È un risarcimento, non il prezzo di un servizio: qui lo trattiamo fuori campo IVA (art. 15 DPR 633/72) e lo registriamo come ricavo a parte (44.30). Scelta fiscale da validare con un professionista.',
        campi: [['importo', 'Penale da addebitare (2 × 75,00)', 150, '2 × 75,00 = 150,00. Nessuna IVA: il risarcimento di un danno non è il corrispettivo di un servizio.']],
        righe: function (v) { return [['11', 'DARE', v.importo, 'penale 2 transenne non restituite'], ['44.30', 'AVERE', v.importo, 'risarcimento danni da Arezzo Fiere (fuori campo IVA)']]; },
        doc: 'Nota di addebito 3/2027', stato: ['—', 'Emessa (da incassare)']},
       {id: 'nol-eliminazione', data: '2027-04-20', titolo: 'Elimina dal registro dei cespiti le 2 transenne perse', tcode: 'ABAVN · eliminazione di un cespite',
        cosa: 'Le 2 transenne non ci sono più: escono dal patrimonio (Avere 01.50). Sono state comprate a marzo e non sono ancora ammortizzate, quindi tutto il loro costo diventa una perdita (46). La penale di 150,00 la copre e ne avanza.',
        campi: [['costo', 'Costo storico delle 2 transenne (2 × 60,00)', 120, '2 × 60,00 = 120,00: senza ammortamenti, il valore da eliminare è tutto il costo d\'acquisto.']],
        righe: function (v) { return [['46', 'DARE', v.costo, 'eliminazione 2 transenne perse dal cliente'], ['01.50', 'AVERE', v.costo, 'uscita dal registro dei cespiti']]; },
        doc: 'Registro cespiti: transenne', stato: ['100 transenne in uso', '98 transenne in uso']},
       {id: 'nol-incasso-finale', data: '2027-05-10', titolo: 'Registra l\'incasso della fattura finale (la penale resta aperta)', tcode: 'F-28 · incasso',
        cosa: 'Arezzo Fiere paga la fattura finale ma contesta la penale: il credito della fattura 22/2027 si chiude, quello della nota di addebito resta aperto e parte un sollecito.',
        campi: [['importo', 'Importo incassato', 854, 'Il cliente paga la fattura 22/2027: 854,00.'],
                ['aperto', 'Credito che resta aperto verso Arezzo Fiere', 150, 'Resta da incassare la penale di 150,00: è il motivo del sollecito.']],
        righe: function (v) { return [['10', 'DARE', v.importo, 'bonifico Arezzo Fiere fattura 22/2027'], ['11', 'AVERE', v.importo, 'incasso fattura 22/2027']]; },
        doc: 'Fattura finale 22/2027', stato: ['Emessa (da incassare: 854,00)', 'Saldata']},
       {id: 'nol-incasso-danni', data: '2027-06-15', titolo: 'Dopo il sollecito del 25/05 incassa la penale', tcode: 'F-28 · incasso dopo sollecito',
        cosa: 'Il sollecito ha funzionato: entra la penale e il conto del cliente per la fiera è finalmente a zero.',
        campi: [['importo', 'Importo incassato', 150, 'È la penale rimasta aperta: 150,00.']],
        righe: function (v) { return [['10', 'DARE', v.importo, 'bonifico Arezzo Fiere penale'], ['11', 'AVERE', v.importo, 'incasso nota di addebito 3/2027']]; },
        doc: 'Nota di addebito 3/2027', stato: ['Emessa (sollecitata il 25/05)', 'Saldata']},
       {id: 'nol-comune', data: '2027-09-08', titolo: 'Emetti la fattura n. 41/2027 al Comune di Gamma in scissione dei pagamenti', tcode: 'FB70 · fattura alla PA (split payment)',
        cosa: 'Al Comune fatturi noleggio e posa con l\'IVA esposta e la dicitura «scissione dei pagamenti – art. 17-ter DPR 633/72». In un primo momento registri la fattura come sempre: credito per il totale, ricavo e IVA.',
        campi: [['corrispettivo', 'Corrispettivo (noleggio + posa)', 500, '60 × 2 × 2,50 = 300,00 di noleggio + 200,00 di posa = 500,00.'],
                ['iva', 'IVA 22% esposta in fattura', 110, '500 × 22% = 110,00.'],
                ['totale', 'Totale della fattura', 610, '500 + 110 = 610,00.']],
        righe: function (v) { return [['11', 'DARE', v.totale, 'credito verso Comune di Gamma'], ['44.20', 'AVERE', v.corrispettivo, 'noleggio e posa festa patronale'], ['21', 'AVERE', v.iva, 'IVA 22% in scissione dei pagamenti']]; },
        doc: 'Fattura 41/2027 Comune di Gamma', stato: ['—', 'Emessa (totale 610,00)']},
       {id: 'nol-split', data: '2027-09-08', titolo: 'Giroconto dell\'IVA in scissione dei pagamenti', tcode: 'giroconto · split payment',
        cosa: 'L\'IVA di questa fattura la versa il Comune direttamente all\'Erario: Studio Delta non la incassa e non la versa. Si chiude il debito IVA (Dare 21) contro il credito verso il Comune (Avere 11): dal Comune arriverà solo l\'imponibile. Trattamento da validare con un professionista.',
        campi: [['iva', 'IVA che versa il Comune', 110, 'È l\'IVA della fattura 41/2027: 110,00. Non è più un tuo debito verso l\'Erario né un credito verso il Comune.'],
                ['incassare', 'Importo che il Comune ti pagherà', 500, '610 − 110 = 500,00: il Comune paga solo l\'imponibile.']],
        controlla: function (v) { if (r2(610 - v.iva) !== r2(v.incassare)) throw Error('Totale fattura − IVA deve dare l\'importo da incassare.'); },
        righe: function (v) { return [['21', 'DARE', v.iva, 'IVA versata dal Comune (art. 17-ter)'], ['11', 'AVERE', v.iva, 'parte IVA non incassabile dal Comune']]; },
        doc: 'Fattura 41/2027 Comune di Gamma', stato: ['Emessa (totale 610,00)', 'Da incassare 500,00 (IVA a carico del Comune)']},
       {id: 'nol-incasso-comune', data: '2027-10-08', titolo: 'Registra il pagamento del Comune di Gamma', tcode: 'F-28 · incasso',
        cosa: 'Il Comune paga a 30 giorni solo l\'imponibile: il credito si chiude.',
        campi: [['importo', 'Importo incassato', 500, 'In scissione dei pagamenti il Comune paga l\'imponibile: 500,00.']],
        righe: function (v) { return [['10', 'DARE', v.importo, 'mandato di pagamento Comune di Gamma'], ['11', 'AVERE', v.importo, 'incasso fattura 41/2027']]; },
        doc: 'Fattura 41/2027 Comune di Gamma', stato: ['Da incassare 500,00 (IVA a carico del Comune)', 'Saldata']},
       {id: 'nol-canone', data: '2027-10-15', titolo: 'Emetti la fattura del canone annuo di disponibilità ad Arezzo Fiere', tcode: 'FB70 · canone anticipato',
        cosa: 'Arezzo Fiere si assicura le transenne per un anno, dal 01/10/2027 al 30/09/2028, e paga in anticipo. Ora registri tutto il canone a ricavo (44.20): a fine anno toglierai la parte del 2028.',
        dati: [['Imponibile in fattura', '1.200,00 €']],
        campi: [['iva', 'IVA 22%', 264, '1.200 × 22% = 264,00.'],
                ['totale', 'Totale della fattura', 1464, '1.200 + 264 = 1.464,00.']],
        righe: function (v) { return [['11', 'DARE', v.totale, 'credito canone disponibilità 2027-2028'], ['44.20', 'AVERE', 1200, 'canone annuo 01/10/2027 – 30/09/2028'], ['21', 'AVERE', v.iva, 'IVA 22% a debito']]; },
        doc: 'Fattura canone 48/2027', stato: ['—', 'Emessa (da incassare)']},
       {id: 'nol-risconto', data: '2027-12-31', titolo: 'Rileva il risconto passivo del canone al 31/12/2027', tcode: 'assestamento · risconto passivo',
        cosa: 'Hai registrato a ricavo tutto il canone annuo, ma 9 mesi su 12 sono del 2028. Togli quella parte dai ricavi 2027 (Dare 44.20) e la sposti tra le passività (Avere 34 Risconti passivi): è un ricavo sospeso, che tornerà a conto economico nel 2028. È il caso opposto del risconto attivo del caso 2.',
        campi: [['mesi', 'Mesi di competenza del 2028 (gen–set)', 9, 'Da gennaio a settembre 2028 sono 9 mesi.'],
                ['quota', 'Quota del risconto (1.200 × mesi / 12)', 900, '1.200 × 9 / 12 = 900,00. Si calcola sull\'imponibile: l\'IVA non è un ricavo.']],
        controlla: function (v) { if (r2(1200 * v.mesi / 12) !== r2(v.quota)) throw Error('La quota deve essere 1.200 × mesi / 12.'); },
        righe: function (v) { return [['44.20', 'DARE', v.quota, 'rinvio al 2028 di ' + v.mesi + '/12 del canone'], ['34', 'AVERE', v.quota, 'risconto passivo: quota 2028 del canone']]; },
        doc: 'Canone Arezzo Fiere (competenza)', stato: ['12/12 a ricavo nel 2027', '3/12 a ricavo nel 2027 · 9/12 rinviati al 2028']},
       {id: 'nol-ammortamento', data: '2027-12-31', titolo: 'Calcola e registra l\'ammortamento delle transenne', tcode: 'AFAB · ammortamento',
        cosa: 'Le transenne si consumano con l\'uso: ogni anno una quota del loro costo diventa costo dell\'esercizio (50 Ammortamenti) e si accumula nel fondo (02.50), che riduce il valore del cespite. Si ammortizzano solo le 98 rimaste, dal mese di acquisto.',
        campi: [['base', 'Costo delle transenne ancora in uso (98 × 60,00)', 5880, '100 − 2 eliminate = 98 transenne × 60,00 = 5.880,00.'],
                ['quota', 'Quota di ammortamento 2027 (15% × 10/12)', 735, '5.880 × 15% = 882,00 all\'anno; da marzo a dicembre sono 10 mesi: 882 × 10/12 = 735,00.']],
        controlla: function (v) { if (r2(v.base * 0.15 * 10 / 12) !== r2(v.quota)) throw Error('La quota deve essere costo × 15% × 10/12.'); },
        righe: function (v) { return [['50', 'DARE', v.quota, 'ammortamento transenne 2027 (15% × 10/12)'], ['02.50', 'AVERE', v.quota, 'fondo ammortamento attrezzature per noleggio']]; },
        doc: 'Registro cespiti: transenne', stato: ['98 transenne in uso', '98 transenne · fondo ammortamento 735,00']}
     ],
     verifiche: [['44.20', 'AVERE', 1800, 'Ricavi da noleggio e posa di competenza 2027', '1.000 Arezzo Fiere + 500 Comune + 300 del canone (3/12 di 1.200) = 1.800.'],
                 ['44.30', 'AVERE', 150, 'Penali per danni', 'Il risarcimento delle 2 transenne perse (fuori campo IVA, da validare).'],
                 ['01.50', 'DARE', 5880, 'Attrezzature per noleggio', '100 transenne − 2 eliminate = 98 × 60,00.'],
                 ['02.50', 'AVERE', 735, 'Fondo ammortamento delle transenne', '5.880 × 15% × 10/12.'],
                 ['34', 'AVERE', 900, 'Risconti passivi', '9/12 del canone fatturato in anticipo appartengono al 2028.'],
                 ['19', null, 0, 'Acconti da clienti', 'L\'acconto si chiude con la fattura finale.'],
                 ['11', 'DARE', 1464, 'Crediti verso clienti', 'Fiera e Comune sono incassati: resta aperto solo il canone.'],
                 ['21', 'AVERE', 484, 'IVA a debito del caso', '66 + 154 + 264 = 484: l\'IVA della fattura al Comune la versa il Comune (split payment).'],
                 ['10', 'DARE', 1870, 'Banca: incassi del caso', '366 + 854 + 150 + 500 = 1.870.']]}

  ];

  function nuovo(S) {
    S.pianoDeiConti = CONTI.map(function (c) { return {codice: c[0], nome: c[1], tipo: c[2]}; });
    S.srv = {corrente: 1, fatte: {}, verificati: {}};
  }
  function avvia(chiave) {
    M = L.crea({chiave: chiave, tipo: 'srv', nuovo: nuovo}); if (!M.S.srv) nuovo(M.S);
    // stati salvati prima del caso 4: si AGGIUNGONO solo i conti mancanti, nulla viene tolto o cambiato
    var piano = M.S.pianoDeiConti = M.S.pianoDeiConti || [];
    CONTI.forEach(function (c) { if (!piano.some(function (x) { return x.codice === c[0]; })) piano.push({codice: c[0], nome: c[1], tipo: c[2]}); });
    return M;
  }
  var X = function () { return M.S.srv; };
  var caso = function (n) { var c = CASI.filter(function (x) { return x.n === Number(n); })[0]; if (!c) throw Error('Scegli uno dei quattro casi.'); return c; };
  var nomeConto = function (cod) { var c = CONTI.filter(function (x) { return x[0] === cod; })[0]; return c ? c[1] : cod; };

  // numero all'italiana o testo esatto (codice tributo, mese)
  function leggi(v, atteso, etichetta) {
    if (typeof atteso === 'string') return String(v == null ? '' : v).trim();
    var t = String(v == null ? '' : v).trim();
    if (!t) throw Error('«' + etichetta + '»: casella vuota. Calcola l\'importo e scrivilo (es. 1.234,56).');
    return L.num(t, etichetta);
  }
  function operazione(id) {
    for (var i = 0; i < CASI.length; i++) for (var k = 0; k < CASI[i].operazioni.length; k++) if (CASI[i].operazioni[k].id === id) return {caso: CASI[i], op: CASI[i].operazioni[k], k: k};
    throw Error('Operazione sconosciuta.');
  }
  // registra un'operazione: controlla l'ordine, i calcoli dell'allievo (correzione formativa) e scrive in partita doppia
  function esegui(id, valori) {
    var t = operazione(id), op = t.op, c = t.caso, x = X();
    if (x.fatte[id]) throw Error('Operazione già registrata (scrittura n. ' + x.fatte[id] + '): non si ripete. Se è sbagliata, chiedi al docente.');
    var prima = c.operazioni.slice(0, t.k).filter(function (o) { return !x.fatte[o.id]; })[0];
    if (prima) throw Error('Prima devi registrare «' + prima.titolo + '»: le operazioni del caso seguono l\'ordine dei documenti.');
    var v = {}, errori = [];
    op.campi.forEach(function (f) {
      var dato;
      try { dato = leggi(valori[f[0]], f[2], f[1]); } catch (e) { errori.push(e.message); return; }
      var giusto = typeof f[2] === 'string' ? dato.toUpperCase() === f[2].toUpperCase() : Math.abs(dato - f[2]) < 0.005;
      if (!giusto) errori.push('«' + f[1] + '»: hai scritto ' + (typeof f[2] === 'string' ? '«' + dato + '»' : eur(dato)) + ', va scritto ' + (typeof f[2] === 'string' ? '«' + f[2] + '»' : eur(f[2])) + '. Perché: ' + f[3]);
      v[f[0]] = dato;
    });
    if (errori.length) throw Error(errori.join(' · '));
    if (op.controlla) op.controlla(v);
    var righe = op.righe(v).map(function (r) { return {conto: r[0], dareAvere: r[1], importo: r[2], testo: r[3]}; });
    var testi = righe.map(function (r) { return r.testo; });
    var reg = M.post({data: op.data, tipo: 'SRV_' + c.codice.toUpperCase(), rif: op.doc, descrizione: 'Caso ' + c.n + ' · ' + op.titolo, righe: righe});
    reg.righe.forEach(function (r, i) { r.testo = testi[i] || ''; });   // il motore comune non conserva il testo di riga
    reg.caso = c.n; reg.operazione = op.id; reg.documento = op.doc; reg.statoDoc = {prima: op.stato[0], dopo: op.stato[1]}; reg.spiega = op.cosa;
    x.fatte[id] = reg.id; x.corrente = c.n;
    M.salva();
    return reg;
  }
  // saldo di un conto limitato alle scritture di un caso (Dare positivo)
  function saldoCaso(n, conto, finoId) {
    return r2(M.S.registrazioni.filter(function (r) { return r.caso === n && (!finoId || r.id < finoId); }).reduce(function (t, r) {
      return t + r.righe.filter(function (y) { return y.conto === conto; }).reduce(function (u, y) { return u + (y.dareAvere === 'DARE' ? y.importo : -y.importo); }, 0);
    }, 0));
  }
  function statoDocumenti(n) {
    var c = caso(n), out = {}, x = X();
    c.operazioni.forEach(function (o) { if (!out[o.doc]) out[o.doc] = o.stato[0] === '—' ? 'Da emettere / registrare' : o.stato[0]; if (x.fatte[o.id]) out[o.doc] = o.stato[1]; });
    return Object.keys(out).map(function (k) { return {doc: k, stato: out[k]}; });
  }
  function controlli(n) {
    var c = caso(n);
    return c.verifiche.map(function (v) {
      var s = saldoCaso(c.n, v[0]), atteso = v[1] === 'AVERE' ? -v[2] : v[2];
      return {conto: v[0], nome: nomeConto(v[0]), etichetta: v[3], perche: v[4], atteso: Math.abs(v[2]), lato: v[1], saldo: s, ok: Math.abs(s - atteso) < 0.005};
    });
  }
  function verifica(n) {
    var c = caso(n), x = X();
    var mancanti = c.operazioni.filter(function (o) { return !x.fatte[o.id]; });
    if (mancanti.length) throw Error('Il controllo finale si fa a caso completato: manca ancora «' + mancanti[0].titolo + '».');
    var k = controlli(n), sbagliati = k.filter(function (y) { return !y.ok; });
    if (sbagliati.length) throw Error('Controllo non superato: ' + sbagliati.map(function (y) { return y.conto + ' ' + y.etichetta + ' = ' + eur(Math.abs(y.saldo)) + ', atteso ' + eur(y.atteso) + ' (' + y.perche + ')'; }).join(' · '));
    x.verificati[c.n] = new Date().toISOString().slice(0, 10);
    M.salva();
    return '<p class="lab-nota">✅ <b>Caso ' + c.n + ' superato</b>: tutti i saldi tornano. ' + k.map(function (y) { return y.conto + ' ' + y.etichetta + ' ' + eur(Math.abs(y.saldo)); }).join(' · ') + '.</p>';
  }
  function scegli(n) { X().corrente = caso(n).n; M.salva(); return '<!--info-->'; }

  return {avvia: avvia, CASI: CASI, CONTI: CONTI, AZIENDA: AZIENDA, caso: caso, operazione: operazione, esegui: esegui, saldoCaso: saldoCaso,
          statoDocumenti: statoDocumenti, controlli: controlli, verifica: verifica, scegli: scegli, nomeConto: nomeConto, X: X, M: function () { return M; }};
})();
