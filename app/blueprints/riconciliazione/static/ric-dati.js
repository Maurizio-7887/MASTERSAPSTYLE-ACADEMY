/* Laboratorio «Riconciliazione mastrini» — dati del faldone (6 mastri, escluso il mastro Banca).
   Ogni riga: id, chiave (controparte), desc, data, doc (come scritto nel gestionale), dare, avere,
   esito e livello CORRETTI, riscontro (da dove arriva la prova), nota (perché), indizio (domanda, senza dare la risposta).
   Esiti: RIC riconciliato · TOL con tolleranza · NC con nota di credito · PARZ parziale · APERTA partita aperta · ANOM anomalia. */
window.RIC_DATI = (function () {
  'use strict';
  var ESITI = [['', '— scegli —'], ['RIC', 'RICONCILIATO'], ['TOL', 'RICONCILIATO CON TOLLERANZA'], ['NC', 'RICONCILIATO CON NOTA DI CREDITO'],
               ['PARZ', 'RICONCILIATO PARZIALE'], ['APERTA', 'PARTITA APERTA'], ['ANOM', 'ANOMALIA / DA VERIFICARE']];
  var LIVELLI = [['', '— scegli —'], ['L1', 'L1 · match esatto'], ['L2', 'L2 · tolleranza'], ['L3', 'L3 · aggregazione 1:N'], ['L4', 'L4 · solo riscontro / pattern']];
  var ESITO_NOME = {RIC: 'RICONCILIATO', TOL: 'RICONCILIATO CON TOLLERANZA', NC: 'RICONCILIATO CON NOTA DI CREDITO', PARZ: 'RICONCILIATO PARZIALE', APERTA: 'PARTITA APERTA', ANOM: 'ANOMALIA / DA VERIFICARE'};
  var LIVELLO_NOME = {L1: 'L1 · match esatto', L2: 'L2 · tolleranza', L3: 'L3 · aggregazione 1:N', L4: 'L4 · solo riscontro / pattern'};
  var r = function (id, chiave, desc, data, doc, dare, avere, esito, livello, nota, indizio, extra) {
    var o = {id: id, chiave: chiave, desc: desc, data: data, doc: doc, dare: dare, avere: avere, esito: esito, livello: livello, nota: nota, indizio: indizio};
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  };
  var MASTRI = [
    {cod: '01', nome: 'Fornitori', saldoIniziale: -1250, saldoErp: -4751,
     file: '01_mastro_fornitori.csv', fileRisc: '01_riscontro_fornitori.csv',
     fonte: 'Estratti conto dei fornitori, portali fornitori e distinte di pagamento (spesso PDF o Excel: vanno portati in una tabella con controparte, data, documento e importo).',
     esempio: 'Alfa Srl ti manda l\'estratto conto: ci sono la fattura 10/2026 da 2.440 e il tuo bonifico del 10/02. Se i due numeri coincidono, il debito verso Alfa è chiuso.',
     riscontro: [['F001 Alfa Srl', 'Fattura 10/2026 del 12/01/2026', '2.440,00', 'pagata con BON-2026-01'],
                 ['F002 Beta Spa', 'Fattura 45 del 18/02/2026', '1.800,00', 'nota credito NC-0012 (-300,00); pagata con DIST-05 (1.500,00)'],
                 ['F003 Gamma Snc', 'Fattura 88/2026 del 02/04/2026', '950,00', 'pagata con BON-2026-09 (949,00)'],
                 ['F004 Delta Srl', 'Fattura 210 del 10/05/2026', '3.200,00', 'acconto BON-2026-14 (1.200,00); residuo 2.000,00 da pagare'],
                 ['F005 Epsilon Sas', 'Fattura 99 del 15/06/2026', '1.500,00', 'non pagata'],
                 ['F006 Zeta Srl', 'Fattura 77/2026 del 22/06/2026', '850,00', 'presente nel portale del fornitore']],
     righe: [
       r('f1', 'F001', 'Fattura acquisto materie prime', '12/01/2026', 'FT. 0010/2026', 0, 2440, 'RIC', 'L1', 'Il numero normalizzato (10/2026) e l\'importo (2.440,00) coincidono con la fattura del fornitore: aggancio diretto.', 'Il documento, una volta normalizzato, è uguale a quello del fornitore? L\'importo è identico?'),
       r('f2', 'F001', 'Bonifico pagamento fattura 10/2026', '10/02/2026', 'BON-2026-01', 2440, 0, 'RIC', 'L1', 'Il bonifico da 2.440,00 chiude esattamente la fattura: debito azzerato.', 'Quanto hai pagato rispetto alla fattura? Resta qualcosa?'),
       r('f3', 'F002', 'Fattura fornitura servizi', '18/02/2026', '000045', 0, 1800, 'NC', 'L3', 'La fattura 45 (1.800) si chiude con DUE movimenti: nota di credito 300 e pagamento 1.500. Più movimenti per un solo documento = aggregazione 1:N.', 'Un solo pagamento basta a chiuderla? Guarda la nota di credito e il distinto.'),
       r('f4', 'F002', 'Nota credito parziale su fattura 45', '19/02/2026', 'NC-0012', 300, 0, 'RIC', 'L3', 'La nota di credito da 300 è una delle due parti che chiudono la fattura 45: fa parte dello stesso gruppo 1:N.', 'A quale fattura si riferisce? Chiude la fattura da sola o insieme ad altri movimenti?'),
       r('f5', 'F002', 'Pagamento saldo fattura 45 al netto NC', '15/03/2026', 'DIST-05', 1500, 0, 'RIC', 'L3', 'Il distinto da 1.500 paga il netto (1.800 − 300) della fattura 45: terza gamba dello stesso gruppo 1:N.', 'Che somma si ottiene dalla fattura meno la nota di credito?'),
       r('f6', 'F003', 'Fattura trasporti e logistica', '02/04/2026', 'Fatt 88/2026', 0, 950, 'RIC', 'L1', '«Fatt 88/2026» e «88/2026» sono lo stesso documento: dopo la normalizzazione il match è esatto.', 'Togli il prefisso: il numero coincide con il fornitore?'),
       r('f7', 'F003', 'Bonifico pagamento con abbuono 1,00', '28/04/2026', 'BON-2026-09', 949, 0, 'TOL', 'L2', 'Hai pagato 949 su 950: la differenza di 1,00 è un abbuono dentro la soglia di tolleranza. Non è un errore: è un arrotondamento accettato.', 'Pagato e dovuto sono uguali? Di quanto differiscono, e rientra nella soglia di 1,00?'),
       r('f8', 'F004', 'Fattura consulenza tecnica', '10/05/2026', 'FT-210', 0, 3200, 'APERTA', 'L3', 'La fattura 210 (3.200) è stata pagata solo in parte: l\'acconto è 1.200, restano 2.000 da pagare. È una partita APERTA, non un errore.', 'Quanto è stato pagato finora? La fattura è chiusa o resta un residuo?'),
       r('f9', 'F004', 'Acconto pagamento fattura 210', '30/05/2026', 'BON-2026-14', 1200, 0, 'PARZ', 'L1', 'Il bonifico da 1.200 è agganciato alla fattura 210 ma non la chiude: riconciliato PARZIALE.', 'Il pagamento copre tutta la fattura o solo una parte?'),
       r('f10', 'F005', 'Fattura non ancora pagata a fine periodo', '15/06/2026', 'FT_99', 0, 1500, 'APERTA', 'L1', 'La fattura 99 è nel mastro E nel riscontro (non pagata): quadra, ma è ancora da pagare. Partita aperta.', 'Esiste un pagamento? La fattura è presente nel riscontro del fornitore?'),
       r('f11', 'F006', '[SOLO RISCONTRO] Fattura 77/2026 Zeta Srl', '22/06/2026', 'FT. 77/2026', 0, 0, 'ANOM', 'L4', 'La fattura c\'è nel portale del fornitore (850,00) ma NON è nel mastro: non è stata registrata. È l\'anomalia tipica «presente solo nel riscontro».', 'Trovi questa fattura nel mastro? E nel riscontro del fornitore?', {soloRiscontro: true, importoRisc: 850})
     ]},
    {cod: '02', nome: 'Clienti', saldoIniziale: 2000, saldoErp: 4300,
     file: '02_mastro_clienti.csv', fileRisc: '02_riscontro_clienti.csv',
     fonte: 'Estratti conto bancari (incassi, bonifici, Ri.Ba.), distinte di presentazione e nostri solleciti. Gli incassi cumulativi vanno scomposti nelle fatture che chiudono.',
     esempio: 'Rossi Commercio ti paga 2.000 con un solo bonifico: nel mastro ci sono due fatture (1.220 e 780). Il bonifico le chiude entrambe.',
     riscontro: [['C001 Rossi Commercio', 'Bonifico INC-101 del 15/02/2026', '2.000,00', 'copre fatture 1 (1.220) e 2 (780)'],
                 ['C002 Bianchi Industrie', 'Ri.Ba. 22 del 25/03/2026', '2.500,00', 'incasso parziale sulla fattura 3 (4.500)'],
                 ['C003 Verdi Costruzioni', 'Nota di credito NC-0001 del 20/04/2026', '400,00', 'reso merce su fattura 4 (1.600)'],
                 ['C004 Neri Holding', 'Bonifico del 10/05/2026', '900,00', 'causale: «saldo FAT-0009» — fattura non presente nel mastro']],
     righe: [
       r('c1', 'C001', 'Fattura vendita merci', '10/01/2026', 'FAT-0001', 1220, 0, 'RIC', 'L3', 'La fattura 1 (1.220) è chiusa insieme alla 2 da UN solo bonifico (INC-101): aggregazione 1:N.', 'Il bonifico incassato è di 1.220 o di più? Cosa chiude oltre a questa fattura?'),
       r('c2', 'C001', 'Fattura vendita accessori', '12/01/2026', 'FAT-0002', 780, 0, 'RIC', 'L3', 'La fattura 2 (780) è l\'altra metà del bonifico cumulativo: 1.220 + 780 = 2.000.', 'Somma la fattura 1 e la 2: che importo ottieni? Lo ritrovi nel bonifico?'),
       r('c3', 'C001', 'Bonifico cumulativo fatture 1 e 2', '15/02/2026', 'INC-101', 0, 2000, 'RIC', 'L3', 'Il bonifico da 2.000 copre per intero due fatture: è il lato «1» della relazione 1:N.', 'Quante fatture chiude questo incasso?'),
       r('c4', 'C002', 'Fattura fornitura impianti', '03/03/2026', 'FAT-0003', 4500, 0, 'APERTA', 'L3', 'La fattura 3 (4.500) è incassata solo per 2.500: restano 2.000 di credito aperto.', 'Il cliente ha pagato tutta la fattura? Quanto manca?'),
       r('c5', 'C002', 'Incasso Ri.Ba. parziale su fattura 3', '25/03/2026', 'RIBA-22', 0, 2500, 'PARZ', 'L1', 'La Ri.Ba. da 2.500 è agganciata alla fattura 3 ma non la chiude: riconciliato PARZIALE.', 'L\'incasso copre tutta la fattura 3?'),
       r('c6', 'C003', 'Fattura lavorazione', '14/04/2026', 'FAT-0004', 1600, 0, 'NC', 'L3', 'La fattura 4 (1.600) è collegata alla nota di credito NC-0001 (400): fattura + NC = abbinamento 1:N. Il residuo di 1.200 resta da incassare.', 'C\'è un\'altra registrazione che riduce questa fattura? Di che tipo?'),
       r('c7', 'C003', 'Nota credito per reso merce', '20/04/2026', 'NC-0001', 0, 400, 'RIC', 'L1', 'La nota di credito da 400 è presente nel riscontro (reso merce) con lo stesso importo: match esatto.', 'La nota di credito è presente nel riscontro con lo stesso importo?'),
       r('c8', 'C004', 'Bonifico ricevuto da abbinare', '10/05/2026', 'INC-NON-ABB', 0, 900, 'ANOM', 'L4', 'Hai incassato 900 ma la fattura indicata nella causale (FAT-0009) non è registrata nel mastro: incasso senza fattura. Da indagare.', 'Il riferimento nella causale (FAT-0009) corrisponde a una fattura del mastro?')
     ]},
    {cod: '03', nome: 'Cassa', saldoIniziale: 500, saldoErp: 295,
     file: '03_mastro_cassa.csv', fileRisc: '03_riscontro_cassa.csv',
     fonte: 'Prima nota di cassa con le pezze giustificative (scontrini, ricevute, nota spese) e verbale di conta fisica del contante.',
     esempio: 'A fine mese conti le banconote nel cassetto: ne trovi 280. Il mastro dice 295. Mancano 15 euro.',
     riscontro: [['PZ-01', 'Incasso contanti banco 08/01/2026', '320,00', 'pezza presente in prima nota'],
                 ['PZ-02', 'Cancelleria e postali 14/01/2026', '85,00', 'scontrino presente'],
                 ['PZ-03', 'Nota spese trasferta tecnico 22/01/2026', '140,00', 'nota spese firmata'],
                 ['PZ-04', 'Versamento contanti in banca 31/01/2026', '300,00', 'ricevuta di versamento'],
                 ['VERB-01', 'Conta fisica del 31/01/2026', '280,00', 'banconote e monete contate']],
     righe: [
       r('s1', 'CS01', 'Incasso contanti banco', '08/01/2026', 'PZ-01', 320, 0, 'RIC', 'L1', 'La pezza PZ-01 è in prima nota con lo stesso importo: match esatto.', 'Esiste la pezza giustificativa con lo stesso numero e importo?'),
       r('s2', 'CS01', 'Acquisto cancelleria e postali', '14/01/2026', 'PZ-02', 0, 85, 'RIC', 'L1', 'Lo scontrino PZ-02 da 85 è presente: match esatto.', 'La pezza c\'è? Importo uguale?'),
       r('s3', 'CS01', 'Nota spese trasferta tecnico', '22/01/2026', 'PZ-03', 0, 140, 'RIC', 'L1', 'La nota spese PZ-03 da 140 è presente e firmata: match esatto.', 'La pezza c\'è? Importo uguale?'),
       r('s4', 'CS01', 'Versamento contanti in banca', '31/01/2026', 'PZ-04', 0, 300, 'RIC', 'L1', 'Il versamento PZ-04 da 300 ha la ricevuta della banca: match esatto.', 'La ricevuta di versamento corrisponde?'),
       r('s5', 'CS01', '[CONTA FISICA] Verbale VERB-01: 280,00 contro 295,00', '31/01/2026', 'VERB-01', 0, 0, 'ANOM', 'L4', 'Il saldo contabile quadra con il programma (295) ma la cassa fisica contiene 280: AMMANCO di 15. Quadrare il saldo non basta: va confrontato anche il contante vero.', 'La somma delle banconote contate è uguale al saldo del mastro?', {soloRiscontro: true, importoRisc: -15})
     ]},
    {cod: '04', nome: 'IVA, Ritenute e F24', saldoIniziale: -1850, saldoErp: -200,
     file: '04_mastro_iva_f24.csv', fileRisc: '04_riscontro_iva_f24.csv',
     fonte: 'Liquidazioni IVA, modelli F24 quietanzati (PDF dell\'Agenzia) e prospetto ritenute. Si abbina per codice tributo + periodo + importo.',
     esempio: 'A gennaio l\'IVA da versare è 2.100. Paghi con F24 solo 1.900: restano 200 da versare, e li devi trovare.',
     riscontro: [['IVA_MENS 12/2025', 'Liquidazione LIQ-12-25', '1.850,00', 'versata con F24-01-26 il 16/01/2026'],
                 ['1040 01/2026', 'Ritenute lavoro dipendente gennaio', '4.200,00', 'versate con F24-02-26 il 16/02/2026'],
                 ['IVA_MENS 01/2026', 'Liquidazione LIQ-01-26', '2.100,00', 'versati 1.900,00 con F24-02-26']],
     righe: [
       r('i1', 'IVA_MENS|12/2025', 'Versamento F24 IVA dicembre 2025', '16/01/2026', 'F24-01-26', 1850, 0, 'RIC', 'L1', 'Debito IVA 12/2025 (1.850) e F24 del 16/01 coincidono per tributo, periodo e importo.', 'Tributo, periodo e importo coincidono con la liquidazione di dicembre?'),
       r('i2', '1040|01/2026', 'Ritenute lavoro dipendente gennaio', '16/02/2026', 'F24-02-26', 0, 4200, 'RIC', 'L1', 'Le ritenute di gennaio (4.200) sono il debito: trovano il loro versamento nella riga successiva.', 'C\'è un versamento F24 per codice tributo 1040 e periodo 01/2026 dello stesso importo?'),
       r('i3', '1040|01/2026', 'Versamento F24 ritenute 1040', '16/02/2026', 'F24-02-26', 4200, 0, 'RIC', 'L1', 'Il versamento da 4.200 chiude esattamente il debito per ritenute di gennaio.', 'Il versamento azzera il debito delle ritenute?'),
       r('i4', 'IVA_MENS|01/2026', 'Debito IVA gennaio 2026', '16/02/2026', 'LIQ-01-26', 0, 2100, 'APERTA', 'L3', 'Il debito IVA di gennaio è 2.100 ma ne sono stati versati 1.900: restano 200 da versare.', 'Quanto è stato versato rispetto al debito? Resta qualcosa?'),
       r('i5', 'IVA_MENS|01/2026', 'Versamento parziale F24 IVA gennaio', '16/02/2026', 'F24-02-26', 1900, 0, 'PARZ', 'L1', 'L\'F24 da 1.900 è agganciato alla liquidazione di gennaio ma non la copre tutta: riconciliato PARZIALE.', 'L\'F24 copre tutto il debito IVA di gennaio?')
     ]},
    {cod: '05', nome: 'Carte, Telepass e Carburanti', saldoIniziale: -450, saldoErp: -890,
     file: '05_mastro_carte_utenze.csv', fileRisc: '05_riscontro_carte_utenze.csv',
     fonte: 'Estratto conto della carta di credito, fatture riepilogative del Telepass e dei carburanti (area riservata del gestore, CSV o PDF).',
     esempio: 'La carta addebita in banca 770 euro il 28/03: dentro ci sono i 450 del mese prima e 320 di hotel. L\'estratto conto lo mostra riga per riga.',
     riscontro: [['CARTA-VISA-01', 'Estratto EC-03-01: hotel e ristoranti', '320,00', 'addebito mensile ADDEB-03 di 770,00 (450 + 320)'],
                 ['TELEPASS-123', 'Fattura FT-TP-03 pedaggi', '280,00', 'in attesa di addebito'],
                 ['TARGA-AB123CD', 'Fattura FT-CARB-03 carburanti', '610,00', 'in attesa di pagamento'],
                 ['CARTA-VISA-01', 'Estratto EC-03-02: Stazione Servizio Autostrada del 29/03/2026', '65,00', 'NON ancora contabilizzato']],
     righe: [
       r('k1', 'CARTA-VISA-01', 'Spese hotel e ristoranti trasferta', '04/03/2026', 'EC-03-01', 0, 320, 'RIC', 'L3', 'Le spese di marzo (320) si ritrovano nell\'estratto carta e vengono pagate dall\'addebito mensile: estratto + addebito = 1:N.', 'La spesa è nell\'estratto conto della carta? Chi la paga?'),
       r('k2', 'TELEPASS-123', 'Fattura riepilogativa pedaggi autostradali', '10/03/2026', 'FT-TP-03', 0, 280, 'APERTA', 'L1', 'La fattura Telepass (280) è nel riscontro del gestore ma non è ancora stata addebitata: partita aperta in attesa di pagamento.', 'La fattura del gestore c\'è? È già stata pagata?'),
       r('k3', 'TARGA-AB123CD', 'Fattura carburanti flotta aziendale', '18/03/2026', 'FT-CARB-03', 0, 610, 'APERTA', 'L1', 'La fattura carburanti (610) è riscontrata ma ancora da pagare: partita aperta.', 'La fattura del gestore c\'è? È già stata pagata?'),
       r('k4', 'CARTA-VISA-01', 'Addebito estratto conto carta marzo', '28/03/2026', 'ADDEB-03', 770, 0, 'RIC', 'L3', 'L\'addebito da 770 chiude il saldo iniziale (450) più le spese di marzo (320): un movimento per più voci, 1:N.', 'Che cosa somma 770? Guarda il saldo iniziale e le spese del mese.'),
       r('k5', 'CARTA-VISA-01', '[SOLO ESTRATTO CARTA] Stazione Servizio Autostrada', '29/03/2026', 'EC-03-02', 0, 0, 'ANOM', 'L4', 'Il movimento da 65 è nell\'estratto carta ma NON è stato contabilizzato: manca nel mastro.', 'Questo movimento dell\'estratto è presente nel mastro?', {soloRiscontro: true, importoRisc: 65})
     ]},
    {cod: '06', nome: 'Transitori e Anticipi-Acconti', saldoIniziale: 1000, saldoErp: -2900,
     file: '06_mastro_transitori_anticipi.csv', fileRisc: '06_riscontro_transitori_anticipi.csv',
     fonte: 'Magazzino/DDT di ricevimento, ordini e contratti, piani di acconto e schede extracontabili. Si abbina per riferimento ordine / DDT / anticipo.',
     esempio: 'Hai ricevuto merce con il DDT 501 ma il fornitore non ha ancora mandato la fattura: il debito esiste, e sta nei transitori finché non arriva.',
     riscontro: [['ORD-100', 'Anticipo a Delta Srl', '1.000,00', 'CHIUSO: stornato sulla fattura definitiva FT-DEF-100'],
                 ['DDT-501', 'Merce ricevuta da Alfa Srl', '1.400,00', 'APERTO_DA_FATTURARE'],
                 ['ORD-205', 'Anticipo da cliente Verdi Snc', '2.500,00', 'APERTO_DA_STORNARE (in attesa della fattura finale)']],
     righe: [
       r('t1', 'ORD-100', 'Storno anticipo su fattura definitiva', '10/04/2026', 'FT-DEF-100', 0, 1000, 'RIC', 'L1', 'L\'ordine ORD-100 risulta CHIUSO: l\'anticipo da 1.000 è stato stornato sulla fattura definitiva.', 'Lo stato dell\'ordine nel riscontro è chiuso o aperto?'),
       r('t2', 'DDT-501', 'Merci ricevute in attesa fattura', '15/04/2026', 'DDT-501', 0, 1400, 'APERTA', 'L1', 'Il DDT 501 (1.400) trova il suo riscontro ma la fattura non è ancora arrivata: è aperto «da fatturare».', 'La fattura del fornitore è già arrivata? Cosa dice lo stato nel riscontro?'),
       r('t3', 'ORD-205', 'Anticipo ricevuto da cliente su commessa', '22/04/2026', 'ANT-205', 0, 2500, 'APERTA', 'L1', 'L\'anticipo da 2.500 resta aperto «da stornare» finché non emetti la fattura finale.', 'La fattura finale è già stata emessa? Cosa dice lo stato nel riscontro?')
     ]}
  ];
  // Anomalie e scostamenti su cui il docente chiede un'AZIONE (pagina «Pratica di chiusura»)
  var AZIONI = [
    {id: 'a_f006', mastro: '01', titolo: 'Fattura Zeta Srl 77/2026 da 850,00 presente solo nel portale del fornitore',
     opzioni: ['Verificare che sia davvero nostra e registrarla in contabilità fornitori (poi pagarla alla scadenza)', 'Ignorarla: tanto è solo nel portale', 'Pagarla subito senza registrarla', 'Stornare la fattura 45 di Beta per compensare'], giusta: 0,
     perche: 'Una fattura che esiste per il fornitore ma non per te è un debito non registrato: il bilancio sarebbe sbagliato. Prima si verifica che sia nostra, poi si registra.'},
    {id: 'a_c004', mastro: '02', titolo: 'Bonifico da 900,00 di Neri Holding senza fattura registrata (causale FAT-0009)',
     opzioni: ['Cercare FAT-0009: se è stata emessa e non registrata, registrarla e abbinare l\'incasso; se non esiste, chiedere al cliente e intanto tenere i 900 come acconto', 'Girarlo direttamente a ricavi', 'Lasciarlo com\'è, tanto i soldi sono arrivati', 'Cancellare la riga dal mastro'], giusta: 0,
     perche: 'I soldi sono entrati ma non sai per cosa: finché non lo scopri il credito verso il cliente e il tuo incasso sono falsati.'},
    {id: 'a_cassa', mastro: '03', titolo: 'Ammanco di cassa: contati 280,00 contro 295,00 del mastro (−15,00)',
     opzioni: ['Rifare la conta e ricontrollare le pezze; se la differenza resta, redigere il verbale e rilevare l\'ammanco di 15,00 come perdita', 'Mettere 15,00 di tasca propria senza registrare niente', 'Cambiare l\'importo della pezza PZ-03', 'Non fare nulla: il saldo del programma quadra'], giusta: 0,
     perche: 'La cassa si riconcilia anche col contante vero. La differenza non si nasconde né si «aggiusta»: si verbalizza e si registra.'},
    {id: 'a_carta', mastro: '05', titolo: 'Movimento carta da 65,00 (Stazione Servizio Autostrada, 29/03/2026) non contabilizzato',
     opzioni: ['Registrare il costo da 65,00 con l\'addebito carta, richiedendo lo scontrino o la fattura per la deducibilità', 'Ignorarlo perché è piccolo', 'Rimborsare l\'importo al dipendente in contanti senza scrittura', 'Attendere il prossimo anno'], giusta: 0,
     perche: 'L\'estratto carta è la prova esterna: se c\'è un addebito che non hai registrato, il debito verso la carta è sottostimato.'},
    {id: 'a_trans', mastro: '06', titolo: 'Scostamento di 1.000,00 tra i movimenti (−3.900) e il saldo finale del programma (−2.900)',
     opzioni: ['Cercare il documento che spiega la differenza: l\'ipotesi è che lo storno FT-DEF-100 da 1.000 non sia incluso nel saldo del programma (controllare data di estrazione e registrazione)', 'Allineare il saldo del programma a −3.900 senza capire il perché', 'Aggiungere una scrittura da 1.000 a ricavi', 'Cancellare l\'ordine ORD-100'], giusta: 0,
     perche: 'Uno scostamento di saldo non si copre mai a forza: ha sempre una causa documentabile, e qui la cifra coincide con uno storno preciso.'}
  ];
  var NORMALIZZA = {
    documenti: [['FT. 0010/2026', '10/2026'], ['Fatt 88/2026', '88/2026'], ['000045', '45'], ['NC-0012', '12'], ['FT-210', '210'], ['PZ-01', '1']],
    importi: [['2.440,00', 2440], ['949,00', 949], ['1.220,50', 1220.5]]
  };
  return {ESITI: ESITI, LIVELLI: LIVELLI, ESITO_NOME: ESITO_NOME, LIVELLO_NOME: LIVELLO_NOME, MASTRI: MASTRI, AZIONI: AZIONI, NORMALIZZA: NORMALIZZA};
})();
