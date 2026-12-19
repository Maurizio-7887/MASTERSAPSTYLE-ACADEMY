/* Laboratorio «Magazzino 5.0 · tre casi pratici» — logica senza interfaccia (provata da tests/casi-magazzino.js).
   Corsi Magazzino 5.0 (Firenze e Pistoia), richiesta degli allievi di dicembre 2026. Ferro & Transenne, marzo 2027:
     1. ricevimento merce con difformità: DDT del fornitore non conforme, carico parziale, quarantena, non conformità;
     2. picking e spedizione al cliente: prelievo FIFO per lotti, uscita 601 con DDT, allarme di sotto-scorta e riordino;
     3. trasferimento magazzino → produzione: approvvigionamento della linea (311), prelievo 261 per lotti, tracciabilità.
   Ogni operazione chiede all'allievo di calcolare quantità e valori: se sbaglia, la correzione dice che cosa scrivere e perché.
   Lo stato ha la stessa forma del simulatore ERP (giacenze, bloccato, wm.quant, wm.compiti, movimenti, ordini, consegne,
   produzione, acquisti): così il riquadro «Cosa è successo nel sistema?» mostra giacenza fisica / bloccata / impegnata /
   disponibile, ubicazioni, movimenti, stato dei documenti e l'impatto su produzione e amministrazione.
   Stato proprio: slot lab-mag (non tocca l'azienda dei corsi né gli esercizi in corso). */
window.MAGCASI = (function () {
  'use strict';
  var L = window.LabMotore, M = null;
  var r2 = L.r2, eur = L.eur;
  var PREZZO = {'TUBO-30': 0.95, 'TR-STD': 31.40, 'FERRO': 0.95};
  var CONTI = [['12', 'Magazzino materie prime (tubi e ferro)', 'ATTIVO'], ['13', 'Magazzino prodotti finiti', 'ATTIVO'], ['15', 'Prodotti in corso di lavorazione (WIP)', 'ATTIVO'],
    ['20.10', 'Fornitori: fatture da ricevere (entrate merci)', 'PASSIVO'], ['41', 'Costo del venduto', 'COSTO']];

  var CASI = [
    {n: 1, codice: 'difformita', titolo: 'Ricevimento merce con difformità', icona: '🚚',
     briefing: 'Il 2 marzo 2027 arriva il camion di Acciaierie Umbre con l\'ordine d\'acquisto 4500000101: 2.000 kg di tubo Ø30 zincato (TUBO-30) a 0,95 €/kg. Il DDT n. 778 dichiara 2.000 kg, ma alla pesata ne risultano 1.900, e di questi 100 kg sono piegati. Il magazziniere non firma «tutto a posto»: carica solo quello che c\'è, mette in quarantena il danneggiato, apre la non conformità al fornitore e mette a scaffale i fasci buoni.',
     partenza: [['Ordine d\'acquisto 4500000101', '2.000 kg TUBO-30 a 0,95 €/kg'], ['DDT del fornitore n. 778', 'dichiara 2.000 kg'], ['Pesata al ricevimento', '1.900 kg arrivati, di cui 100 kg piegati'], ['Ubicazioni', 'ricevimento GR-ZONE · scaffale F-01 · quarantena Q-ZONE']],
     operazioni: [
       {id: 'dif-controllo', data: '2027-03-02', titolo: 'Confronta DDT, ordine e merce arrivata', tcode: 'verbale di ricevimento',
        cosa: 'Prima di caricare qualsiasi cosa si confronta il documento con la realtà: quello che dice il DDT, quello che dice l\'ordine e quello che c\'è davvero sul camion. Le differenze si scrivono subito, con il trasportatore presente.',
        campi: [['mancanti', 'Kg mancanti rispetto al DDT', 100, '2.000 dichiarati − 1.900 pesati = 100 kg che non sono arrivati.'],
                ['danneggiati', 'Kg danneggiati (piegati)', 100, 'Sono i fasci piegati trovati al controllo visivo: 100 kg.'],
                ['buoni', 'Kg buoni da caricare liberi', 1800, '1.900 arrivati − 100 piegati = 1.800 kg utilizzabili.']],
        applica: function (S) { S.statoDocumenti['Verbale di ricevimento DDT 778'] = 'Firmato con riserva: −100 kg mancanti, 100 kg piegati'; },
        doc: 'DDT 778 · Acciaierie Umbre', stato: ['Da controllare', 'Controllato con riserva']},
       {id: 'dif-carico', data: '2027-03-02', titolo: 'MIGO 101: carico parziale (buoni liberi, piegati in quarantena)', tcode: 'MIGO 101 · stock bloccato',
        cosa: 'Si carica a magazzino solo la merce arrivata: 1.800 kg liberi e 100 kg come stock bloccato. Il valore entra in contabilità sul magazzino, con il debito verso il fornitore «da fatturare»: la fattura dovrà tenere conto di quello che manca.',
        campi: [['libera', 'Kg in entrata liberi', 1800, 'Solo i fasci buoni diventano disponibili: 1.800 kg.'],
                ['bloccata', 'Kg in entrata bloccati (quarantena)', 100, 'I 100 kg piegati entrano ma restano bloccati: ci sono fisicamente, non si possono usare.'],
                ['valore', 'Valore dell\'entrata merci (kg arrivati × 0,95)', 1805, '1.900 kg × 0,95 € = 1.805,00 €: si valorizza tutto ciò che è arrivato, anche il bloccato.']],
        applica: function (S, v, X) {
          S.giacenze['TUBO-30'] = r2((S.giacenze['TUBO-30'] || 0) + 1800); S.bloccato['TUBO-30'] = r2((S.bloccato['TUBO-30'] || 0) + 100);
          X.quant(S, 'GR-ZONE', 'TUBO-30', 1900, 'COL-0302');
          S.movimenti.push({data: '2027-03-02', mat: 'TUBO-30', qta: 1900, tipo: '101', rif: '4500000101', lotti: [{lotto: 'COL-0302', qta: 1900}]});
          var a = S.acquisti[0]; a.entrato = 1900;
          return X.post({data: '2027-03-02', tipo: 'MIGO_101', rif: 'DDT 778', descrizione: 'Entrata merci 101 da Acciaierie Umbre: 1.900 kg TUBO-30 (1.800 liberi + 100 in quarantena)',
            righe: [['12', 'DARE', 1805, '1.900 kg × 0,95'], ['20.10', 'AVERE', 1805, 'fattura da ricevere Acciaierie Umbre']]});
        },
        doc: 'Ordine d\'acquisto 4500000101', stato: ['Ordinato', 'Entrato in parte (1.900 su 2.000)']},
       {id: 'dif-nc', data: '2027-03-02', titolo: 'Apri la non conformità al fornitore', tcode: 'QM · reclamo fornitore',
        cosa: 'La differenza va comunicata subito al fornitore, con i numeri: quanti kg mancano (li deve consegnare o togliere dalla fattura) e quanti sono danneggiati (da rendere o da accreditare).',
        campi: [['kg', 'Kg totali da reclamare (mancanti + danneggiati)', 200, '100 mancanti + 100 piegati = 200 kg.'],
                ['valore', 'Valore della contestazione (kg × 0,95)', 190, '200 × 0,95 = 190,00 €: è quanto la fattura del fornitore dovrà ridursi se non sostituisce la merce.'],
                ['residuo', 'Kg ancora da ricevere sull\'ordine', 100, '2.000 ordinati − 1.900 entrati = 100 kg: l\'ordine resta aperto per questa quantità.']],
        applica: function (S) { S.statoDocumenti['Non conformità NC-0302 (Acciaierie Umbre)'] = 'Aperta: 200 kg contestati, 190,00 €, in attesa della risposta'; },
        doc: 'Non conformità NC-0302', stato: ['—', 'Aperta e inviata al fornitore']},
       {id: 'dif-dimora', data: '2027-03-02', titolo: 'RF: metti a scaffale i buoni e in quarantena i piegati', tcode: 'LT0F · pistola RF',
        cosa: 'Per ultimo il magazziniere svuota la zona di ricevimento: i fasci buoni vanno allo scaffale F-01, quelli piegati nella zona di quarantena Q-ZONE, separati e riconoscibili.',
        campi: [['scaffale', 'Ubicazione dei fasci buoni', 'F-01', 'I tubi liberi vanno allo scaffale delle materie prime F-01.'],
                ['quarantena', 'Ubicazione dei fasci piegati', 'Q-ZONE', 'La merce bloccata sta sempre nella zona di quarantena, mai mescolata a quella buona.']],
        applica: function (S, v, X) {
          X.quant(S, 'GR-ZONE', 'TUBO-30', -1900, 'COL-0302'); X.quant(S, 'F-01', 'TUBO-30', 1800, 'COL-0302'); X.quant(S, 'Q-ZONE', 'TUBO-30', 100, 'COL-0302');
          X.compito(S, 'PUTAWAY', 'TUBO-30', 1800, 'GR-ZONE', 'F-01', 'DDT 778'); X.compito(S, 'BLOCCO', 'TUBO-30', 100, 'GR-ZONE', 'Q-ZONE', 'NC-0302');
        },
        doc: 'Zona di ricevimento GR-ZONE', stato: ['1.900 kg da mettere a posto', 'Vuota: 1.800 kg in F-01, 100 kg in Q-ZONE']}
     ],
     verifiche: [['TUBO-30 libero', function (S) { return S.giacenze['TUBO-30']; }, 1800, 'Solo i fasci buoni sono disponibili.'],
                 ['TUBO-30 in quarantena', function (S) { return S.bloccato['TUBO-30']; }, 100, 'Il danneggiato è bloccato, non sparito.'],
                 ['Kg entrati sull\'ordine', function (S) { return S.acquisti[0].entrato; }, 1900, 'L\'ordine resta aperto per 100 kg.'],
                 ['Kg in F-01', function (S, X) { return X.inUbic(S, 'F-01', 'TUBO-30'); }, 1800, 'La merce buona è a scaffale, la zona di ricevimento è vuota.']]},

    {n: 2, codice: 'picking', titolo: 'Picking e spedizione al cliente', icona: '📦',
     briefing: 'Delta Strade ha ordinato 120 transenne TR-STD (ordine 10000101). A scaffale ce ne sono 150 in due lotti: L-0101 (90 pz, prodotti a gennaio, ubicazione A-01-01) e L-0215 (60 pz, febbraio, A-01-02). Si preleva in ordine FIFO, si spedisce con l\'uscita merci 601 e il DDT. Dopo la spedizione si controlla la scorta: la scorta minima delle TR-STD è 50 pezzi, la scorta massima 200.',
     partenza: [['Ordine cliente 10000101', 'Delta Strade · 120 TR-STD'], ['Giacenza TR-STD', '150 pz: L-0101 90 pz (A-01-01) · L-0215 60 pz (A-01-02)'], ['Costo standard TR-STD', '31,40 € al pezzo'], ['Scorta minima / massima', '50 pz / 200 pz']],
     operazioni: [
       {id: 'pk-consegna', data: '2027-03-10', titolo: 'VL01N: crea la consegna per Delta Strade', tcode: 'VL01N · consegna',
        cosa: 'La consegna è il documento che dice al magazzino che cosa preparare. Non muove ancora la merce: la merce era già impegnata dall\'ordine del cliente e lo resta finché non esce.',
        campi: [['qta', 'Quantità da consegnare', 120, 'È la quantità dell\'ordine di Delta Strade: 120 pezzi.'],
                ['disponibile', 'Disponibile dopo l\'impegno (fisica − impegnata)', 30, '150 a scaffale − 120 promessi a Delta = 30 pezzi ancora promettibili ad altri clienti.']],
        applica: function (S) { S.consegne.push({numero: '80000101', tipo: 'LF', ordine: '10000101', cliente: 'Delta Strade', materiale: 'TR-STD', qta: 120, data: '2027-03-10', pgi: null}); },
        doc: 'Consegna 80000101', stato: ['—', 'Bozza (da prelevare)']},
       {id: 'pk-prelievo', data: '2027-03-10', titolo: 'RF: preleva in ordine FIFO', tcode: 'LT03 · pistola RF',
        cosa: 'Il FIFO dice che esce per primo il lotto più vecchio: si svuota L-0101 e si completa con L-0215. La merce lascia gli scaffali e va nella zona di spedizione GI-ZONE.',
        campi: [['lotto', 'Lotto da prelevare per primo', 'L-0101', 'FIFO = first in, first out: il lotto di gennaio è il più vecchio.'],
                ['primo', 'Pezzi dal primo lotto', 90, 'Si prende tutto il lotto L-0101: 90 pezzi.'],
                ['secondo', 'Pezzi dal secondo lotto (L-0215)', 30, '120 − 90 = 30 pezzi dal lotto di febbraio.']],
        applica: function (S, v, X) {
          X.quant(S, 'A-01-01', 'TR-STD', -90, 'L-0101'); X.quant(S, 'A-01-02', 'TR-STD', -30, 'L-0215'); X.quant(S, 'GI-ZONE', 'TR-STD', 120, 'L-0101+L-0215');
          X.compito(S, 'PICK', 'TR-STD', 90, 'A-01-01', 'GI-ZONE', '80000101'); X.compito(S, 'PICK', 'TR-STD', 30, 'A-01-02', 'GI-ZONE', '80000101');
        },
        doc: 'Consegna 80000101', stato: ['Bozza (da prelevare)', 'Prelevato (pronto a partire)']},
       {id: 'pk-uscita', data: '2027-03-11', titolo: 'Uscita merci 601 e DDT', tcode: 'VL02N · 601',
        cosa: 'Il camion parte: l\'uscita 601 toglie le transenne dalla giacenza, chiude l\'impegno verso Delta e genera il DDT. In amministrazione il loro costo passa dal magazzino al costo del venduto.',
        campi: [['qta', 'Pezzi in uscita', 120, 'Escono tutti i pezzi prelevati: 120.'],
                ['giacenza', 'Giacenza fisica dopo l\'uscita', 30, '150 − 120 = 30 pezzi (tutti del lotto L-0215).'],
                ['costo', 'Costo del venduto (pezzi × 31,40)', 3768, '120 × 31,40 € = 3.768,00 €: il magazzino prodotti finiti scende, il costo del venduto sale.']],
        applica: function (S, v, X) {
          S.giacenze['TR-STD'] = r2(S.giacenze['TR-STD'] - 120); X.quant(S, 'GI-ZONE', 'TR-STD', -120, 'L-0101+L-0215');
          S.movimenti.push({data: '2027-03-11', mat: 'TR-STD', qta: -120, tipo: '601', rif: '80000101', lotti: [{lotto: 'L-0101', qta: 90}, {lotto: 'L-0215', qta: 30}]});
          var c = S.consegne.filter(function (x) { return x.numero === '80000101'; })[0]; c.pgi = '2027-03-11'; c.ddt = '0311-1';
          return X.post({data: '2027-03-11', tipo: 'USCITA_601', rif: 'DDT 0311-1', descrizione: 'Uscita merci 601 consegna 80000101 a Delta Strade: 120 TR-STD',
            righe: [['41', 'DARE', 3768, '120 × 31,40'], ['13', 'AVERE', 3768, 'scarico prodotti finiti']]});
        },
        doc: 'Consegna 80000101', stato: ['Prelevato (pronto a partire)', 'Spedito (DDT 0311-1)']},
       {id: 'pk-riordino', data: '2027-03-11', titolo: 'Controlla la scorta: allarme di sotto-scorta e riordino', tcode: 'MD04 · punto di riordino',
        cosa: 'Dopo ogni uscita si guarda la scorta: se scende sotto il minimo scatta l\'allarme e si propone di produrre quanto serve per tornare alla scorta massima.',
        campi: [['sotto', 'La giacenza è sotto la scorta minima? (SI/NO)', 'SI', '30 pezzi < 50 di scorta minima: allarme di sotto-scorta.'],
                ['riordino', 'Pezzi da produrre per tornare alla scorta massima', 170, '200 − 30 = 170 pezzi.']],
        applica: function (S) { S.statoDocumenti['Proposta di riordino TR-STD'] = 'Creata: produrre 170 pz (giacenza 30 < scorta minima 50)'; },
        doc: 'Proposta di riordino TR-STD', stato: ['—', 'Creata: 170 pezzi']}
     ],
     verifiche: [['Giacenza TR-STD', function (S) { return S.giacenze['TR-STD']; }, 30, 'Restano 30 pezzi del lotto L-0215.'],
                 ['Lotto L-0101 a scaffale', function (S, X) { return X.inUbic(S, 'A-01-01', 'TR-STD'); }, 0, 'FIFO: il lotto più vecchio è uscito per primo.'],
                 ['Impegno verso i clienti', function (S, X) { return X.impegnata(S, 'TR-STD'); }, 0, 'Con la spedizione l\'impegno si chiude.'],
                 ['Costo del venduto', function (S) { return X_saldo(S, '41'); }, 3768, '120 × 31,40.']]},

    {n: 3, codice: 'linea', titolo: 'Trasferimento magazzino → produzione con lotti', icona: '🏭',
     briefing: 'L\'ordine di produzione 1000101 deve fare 50 transenne: servono 400 kg di ferro (8 kg a pezzo). Il ferro è in due lotti: COL-A (250 kg, entrato il 2 febbraio, scaffale F-02) e COL-B (600 kg, entrato il 20 febbraio, scaffale F-03). Il magazzino porta il ferro alla linea PSA-L1 seguendo il FIFO, poi lo si preleva sull\'ordine. La tracciabilità deve dire da quali lotti vengono le transenne.',
     partenza: [['Ordine di produzione 1000101', '50 TR-STD · 8 kg di ferro a pezzo'], ['Lotto COL-A', '250 kg · entrato il 02/02 · scaffale F-02'], ['Lotto COL-B', '600 kg · entrato il 20/02 · scaffale F-03'], ['Valore standard del ferro', '0,95 €/kg']],
     operazioni: [
       {id: 'ln-staging', data: '2027-03-15', titolo: 'Approvvigiona la linea (trasferimento 311 alla PSA-L1)', tcode: 'LP10 · 311',
        cosa: 'Prima di produrre il materiale si avvicina alla linea: il trasferimento cambia il posto del ferro (dallo scaffale all\'area di produzione PSA-L1), non la quantità totale in azienda.',
        campi: [['kg', 'Kg da portare alla linea', 400, '50 transenne × 8 kg = 400 kg.'],
                ['lotto', 'Lotto da usare per primo', 'COL-A', 'FIFO: COL-A è entrato prima (2 febbraio).'],
                ['da_a', 'Kg dal lotto COL-A', 250, 'Si usa tutto COL-A: 250 kg.'],
                ['da_b', 'Kg dal lotto COL-B', 150, '400 − 250 = 150 kg da COL-B.']],
        applica: function (S, v, X) {
          X.quant(S, 'F-02', 'FERRO', -250, 'COL-A'); X.quant(S, 'F-03', 'FERRO', -150, 'COL-B'); X.quant(S, 'PSA-L1', 'FERRO', 400, 'COL-A+COL-B');
          X.compito(S, 'STAGING', 'FERRO', 250, 'F-02', 'PSA-L1', '1000101'); X.compito(S, 'STAGING', 'FERRO', 150, 'F-03', 'PSA-L1', '1000101');
          S.movimenti.push({data: '2027-03-15', mat: 'FERRO', qta: 0, tipo: '311', rif: '1000101', lotti: [{lotto: 'COL-A', qta: 250}, {lotto: 'COL-B', qta: 150}]});
        },
        doc: 'Ordine di produzione 1000101', stato: ['Aperto (da lavorare)', 'Materiale in linea, da prelevare']},
       {id: 'ln-prelievo', data: '2027-03-15', titolo: '261: preleva il ferro sull\'ordine di produzione', tcode: 'MIGO 261',
        cosa: 'Il ferro in linea viene consumato dall\'ordine: esce dalla giacenza e diventa semilavorato in corso. In amministrazione il suo valore passa dal magazzino materie prime al WIP dell\'ordine.',
        campi: [['kg', 'Kg prelevati sull\'ordine', 400, 'Tutto il ferro portato in linea: 400 kg.'],
                ['valore', 'Valore del prelievo (kg × 0,95)', 380, '400 × 0,95 € = 380,00 €.'],
                ['residuo', 'Ferro rimasto in magazzino', 450, '850 − 400 = 450 kg (tutti del lotto COL-B).']],
        applica: function (S, v, X) {
          S.giacenze.FERRO = r2(S.giacenze.FERRO - 400); X.quant(S, 'PSA-L1', 'FERRO', -400, 'COL-A+COL-B');
          S.movimenti.push({data: '2027-03-15', mat: 'FERRO', qta: -400, tipo: '261', rif: '1000101', lotti: [{lotto: 'COL-A', qta: 250}, {lotto: 'COL-B', qta: 150}]});
          S.produzione[0].eventi.push({tipo: '261', data: '2027-03-15', qta: 400});
          return X.post({data: '2027-03-15', tipo: 'PRELIEVO_261', rif: '1000101', descrizione: 'Prelievo 261 per l\'ordine 1000101: 400 kg di ferro (COL-A 250 + COL-B 150)',
            righe: [['15', 'DARE', 380, 'WIP ordine 1000101'], ['12', 'AVERE', 380, '400 kg × 0,95']]});
        },
        doc: 'Ordine di produzione 1000101', stato: ['Materiale in linea, da prelevare', 'Materiale prelevato, in lavorazione']},
       {id: 'ln-traccia', data: '2027-03-15', titolo: 'Registra la tracciabilità e controlla la disponibilità', tcode: 'MB56 · tracciabilità lotti',
        cosa: 'Se un domani un cliente segnala un difetto, devi sapere da quale ferro vengono le transenne. La scheda di tracciabilità lega l\'ordine ai lotti; poi si controlla quanto ferro resta per i prossimi ordini.',
        campi: [['lotti', 'Lotti usati dall\'ordine (separati da virgola)', 'COL-A, COL-B', 'L\'ordine ha consumato 250 kg di COL-A e 150 kg di COL-B.'],
                ['rimasto', 'Lotto rimasto a scaffale', 'COL-B', 'COL-A è finito; restano 450 kg di COL-B in F-03.'],
                ['pezzi', 'Transenne producibili con il ferro rimasto (450 / 8, intere)', 56, '450 / 8 = 56,25: 56 transenne intere.']],
        applica: function (S) { S.statoDocumenti['Scheda di tracciabilità ordine 1000101'] = 'Lotti COL-A 250 kg + COL-B 150 kg'; S.statoDocumenti['Disponibilità ferro'] = '450 kg (COL-B): 56 transenne'; },
        doc: 'Scheda di tracciabilità 1000101', stato: ['—', 'Registrata']}
     ],
     verifiche: [['Ferro in magazzino', function (S) { return S.giacenze.FERRO; }, 450, '850 − 400.'],
                 ['Ferro nella linea PSA-L1', function (S, X) { return X.inUbic(S, 'PSA-L1', 'FERRO'); }, 0, 'Tutto il ferro portato in linea è stato prelevato.'],
                 ['Lotto COL-A a scaffale', function (S, X) { return X.inUbic(S, 'F-02', 'FERRO'); }, 0, 'FIFO: il lotto più vecchio è stato usato per primo.'],
                 ['WIP dell\'ordine', function (S) { return X_saldo(S, '15'); }, 380, 'Il valore del ferro è passato all\'ordine.']]}
  ];
  var X_saldo = function (S, conto) { return M.saldo(conto); };

  function nuovo(S) {
    S.pianoDeiConti = CONTI.map(function (c) { return {codice: c[0], nome: c[1], tipo: c[2]}; });
    S.materiali = {'TUBO-30': {nome: 'Tubo Ø30 zincato', um: 'kg'}, 'TR-STD': {nome: 'Transenna standard', um: 'pz'}, 'FERRO': {nome: 'Tubo di ferro', um: 'kg'}};
    S.giacenze = {'TUBO-30': 0, 'TR-STD': 150, 'FERRO': 850}; S.bloccato = {'TUBO-30': 0, 'TR-STD': 0, 'FERRO': 0};
    S.wm = {attivo: true, quant: [], compiti: []};
    S.movimenti = []; S.statoDocumenti = {};
    S.ordini = [{numero: '10000101', tipo: 'OR', cliente: 'Delta Strade', materiale: 'TR-STD', qta: 120, data: '2027-03-08'}];
    S.consegne = [];
    S.acquisti = [{numero: '4500000101', fornitore: 'Acciaierie Umbre', materiale: 'TUBO-30', qta: 2000, prezzo: 0.95, entrato: 0, fatturato: 0}];
    S.produzione = [{numero: '1000101', materiale: 'TR-STD', qta: 50, eventi: []}];
    var q = function (u, m, n, l) { S.wm.quant.push({id: 'Q' + (S.wm.quant.length + 1), ubic: u, mat: m, qta: n, lotto: l}); };
    q('A-01-01', 'TR-STD', 90, 'L-0101'); q('A-01-02', 'TR-STD', 60, 'L-0215'); q('F-02', 'FERRO', 250, 'COL-A'); q('F-03', 'FERRO', 600, 'COL-B');
    S.mag = {corrente: 1, fatte: {}, verificati: {}};
  }
  function avvia(chiave) { M = L.crea({chiave: chiave, tipo: 'mag', nuovo: nuovo}); if (!M.S.mag) nuovo(M.S); return M; }
  var X = {
    quant: function (S, ubic, mat, qta, lotto) {
      var q = S.wm.quant.filter(function (x) { return x.ubic === ubic && x.mat === mat; })[0];
      if (!q) { q = {id: 'Q' + (S.wm.quant.length + 1), ubic: ubic, mat: mat, qta: 0, lotto: lotto}; S.wm.quant.push(q); }
      q.qta = r2(q.qta + qta);
    },
    compito: function (S, tipo, mat, qta, da, a, rif) { S.wm.compiti.push({numero: String(100100 + S.wm.compiti.length + 1), tipo: tipo, mat: mat, qta: qta, qtaEff: qta, da: da, a: a, rif: rif, stato: 'confermato', risorsa: 'MAG01'}); },
    inUbic: function (S, ubic, mat) { return r2(S.wm.quant.filter(function (x) { return x.ubic === ubic && x.mat === mat; }).reduce(function (t, x) { return t + x.qta; }, 0)); },
    impegnata: function (S, mat) { var t = 0; S.ordini.forEach(function (o) { if (o.materiale === mat) t += o.qta; }); S.consegne.forEach(function (c) { if (c.materiale === mat && c.pgi) t -= c.qta; }); return Math.max(0, t); },
    post: function (reg) {
      var testi = reg.righe.map(function (r) { return r[3]; });
      var r = M.post({data: reg.data, tipo: reg.tipo, rif: reg.rif, descrizione: reg.descrizione, righe: reg.righe.map(function (x) { return {conto: x[0], dareAvere: x[1], importo: x[2]}; })});
      r.righe.forEach(function (y, i) { y.testo = testi[i] || ''; });
      return r;
    }
  };
  var caso = function (n) { var c = CASI.filter(function (x) { return x.n === Number(n); })[0]; if (!c) throw Error('Scegli uno dei tre casi.'); return c; };
  function operazione(id) {
    for (var i = 0; i < CASI.length; i++) for (var k = 0; k < CASI[i].operazioni.length; k++) if (CASI[i].operazioni[k].id === id) return {caso: CASI[i], op: CASI[i].operazioni[k], k: k};
    throw Error('Operazione sconosciuta.');
  }
  var testoNorm = function (t) { return String(t == null ? '' : t).toUpperCase().replace(/\s+/g, '').replace(/[;+]/g, ','); };
  function esegui(id, valori) {
    var t = operazione(id), op = t.op, c = t.caso, S = M.S, x = S.mag;
    if (x.fatte[id]) throw Error('Operazione già registrata: non si ripete.');
    var prima = c.operazioni.slice(0, t.k).filter(function (o) { return !x.fatte[o.id]; })[0];
    if (prima) throw Error('Prima devi completare «' + prima.titolo + '»: in magazzino le operazioni seguono il percorso della merce.');
    var v = {}, errori = [];
    op.campi.forEach(function (f) {
      var dato = String(valori[f[0]] == null ? '' : valori[f[0]]).trim();
      if (!dato) { errori.push('«' + f[1] + '»: casella vuota. ' + f[3]); return; }
      var giusto;
      if (typeof f[2] === 'string') giusto = testoNorm(dato) === testoNorm(f[2]);
      else { try { dato = L.num(dato, f[1]); } catch (e) { errori.push(e.message); return; } giusto = Math.abs(dato - f[2]) < 0.005; }
      if (!giusto) errori.push('«' + f[1] + '»: hai scritto ' + (typeof f[2] === 'string' ? '«' + dato + '»' : eur(dato)) + ', va scritto ' + (typeof f[2] === 'string' ? '«' + f[2] + '»' : (Number.isInteger(f[2]) ? f[2] : eur(f[2]))) + '. Perché: ' + f[3]);
      v[f[0]] = dato;
    });
    if (errori.length) throw Error(errori.join(' · '));
    var reg = op.applica(S, v, X) || null;
    if (reg) { reg.caso = c.n; reg.operazione = op.id; reg.documento = op.doc; reg.statoDoc = {prima: op.stato[0], dopo: op.stato[1]}; reg.spiega = op.cosa; }
    x.fatte[id] = reg ? reg.id : true; x.corrente = c.n; x.ultimo = id;
    M.salva();
    return reg || '<p class="lab-nota">✓ ' + L.esc(op.doc) + ': ' + L.esc(op.stato[0]) + ' → <b>' + L.esc(op.stato[1]) + '</b>. ' + L.esc(op.cosa) + '</p>';
  }
  function controlli(n) {
    var c = caso(n);
    return c.verifiche.map(function (v) { var val = v[1](M.S, X); return {etichetta: v[0], valore: val, atteso: v[2], ok: Math.abs(Number(val) - v[2]) < 0.005, perche: v[3]}; });
  }
  function verifica(n) {
    var c = caso(n), x = M.S.mag;
    var manca = c.operazioni.filter(function (o) { return !x.fatte[o.id]; })[0];
    if (manca) throw Error('Il controllo finale si fa a caso completato: manca «' + manca.titolo + '».');
    var ko = controlli(n).filter(function (k) { return !k.ok; });
    if (ko.length) throw Error('Controllo non superato: ' + ko.map(function (k) { return k.etichetta + ' = ' + k.valore + ', atteso ' + k.atteso + ' (' + k.perche + ')'; }).join(' · '));
    x.verificati[c.n] = new Date().toISOString().slice(0, 10); M.salva();
    return '<p class="lab-nota">✅ <b>Caso ' + c.n + ' superato.</b> 🧭 Virgilio: hai seguito la merce passo per passo — documento, movimento fisico, effetto in amministrazione. È così che il magazzino resta vero.</p>';
  }
  function scegli(n) { M.S.mag.corrente = caso(n).n; M.salva(); return '<!--info-->'; }
  return {avvia: avvia, CASI: CASI, caso: caso, esegui: esegui, controlli: controlli, verifica: verifica, scegli: scegli, X: X, M: function () { return M; }};
})();
