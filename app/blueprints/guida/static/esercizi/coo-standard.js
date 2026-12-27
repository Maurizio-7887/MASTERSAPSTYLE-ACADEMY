/* «Dal piano alle varianze» — secondo bonus dell'Executive Master COO (MASTER-ACADEMY), dentro il ciclo CO del corso Amministrazione di Firenze.
   Stessa azienda, stesse pagine e stesso costo standard di «Ragioneria con WMS» (35,08 €): qui però l'ordine reale NON va come il piano,
   e dopo KP06, LTP, KSPI, CK11N e CK24 il COO deve spiegare le varianze. Magazzino senza ubicazioni e niente quiz Dare/Avere.
   Le domande di giudizio stanno nel corso (executive/standard.py): i numeri qui sotto e quelli del corso devono coincidere. */
(function () {
  'use strict';
  var CO = 'erp_controllo.', CP = 'erp_costi.', MM = 'erp_acquisti.', PP = 'erp_produzione.', DT = 'erp_dati.';
  var cpm = function (h) { var m = (h.S.costing || {}).cpm; return m && m.versione === 'cpm-centri-v1' ? m : null; };
  var circa = function (a, b) { return Math.abs(Number(a || 0) - b) < 0.006; };
  var acquisto = function (h) { return (h.S.acquisti || []).find(function (o) { return o.materiale === 'FERRO' && o.qta === 1000; }); };
  var ordine = function (h) { return (h.S.produzione || []).find(function (o) { return o.materiale === 'TR-STD' && o.qta === 80; }); };
  var eventi = function (h, tipo, fase) { var o = ordine(h); return o ? o.eventi.filter(function (e) { return e.tipo === tipo && !e.stornato && (!fase || e.fase === fase || e.centro === fase); }) : []; };
  var annota = function (h) { return ((h.S.cooStandard || {}).ltpAlto) === true; };

  var campo = function (sel, nome, valore, serve) { return {auto: true, t: 'campo', sel: sel, etichetta: nome, nome: nome, valore: String(valore), serve: serve || 'Scrivi nel campo «' + nome + '».'}; };
  var scegli = function (sel, nome, valore, testo, serve) { return {auto: true, t: 'campo', sel: sel, etichetta: nome, nome: nome, valore: valore, testo: testo || valore, serve: serve || 'Scegli «' + (testo || valore) + '».'}; };
  var premi = function (sel, nome, serve) { return {auto: true, t: 'pulsante', sel: sel, bottone: nome, nome: nome, serve: serve || 'Premi il pulsante una volta sola.'}; };
  var leggi = function (testo) { return {auto: true, t: 'leggi', nome: testo, dove: '', serve: testo}; };
  var btn = function (pref, az) { return '[data-prefisso="' + pref + '"] [data-azione="' + (az || pref) + '"]'; };

  var KP = {'4210': ['Taglio', {'80': 36000}], '4220': ['Piegatura', {'80': 36000}], '4230': ['Saldatura', {'80': 36000}], '4200': ['Produzione, costi comuni', {'86': 12000, '54': 6000}]};
  var G = {ruolo: '1 · Il tuo ruolo', budget: '2 · Il budget dei centri', ltp: '3 · LTP: il piano di lungo periodo', std: '4 · Il costo standard', cons: '5 · Il consuntivo', var: '6 · Le varianze'};
  var VIRGILIO = {};
  VIRGILIO[G.ruolo] = 'Un COO promette volumi. Il budget dice quanto costeranno, lo standard dice quanto dovrebbe costare un pezzo, il consuntivo dice com’è andata. Le varianze sono la distanza tra le due cose. Oggi le costruisci tutte tu, nell’ordine giusto.';
  VIRGILIO[G.budget] = 'Adesso che l’azienda esiste, si parte dai centri di costo. Non dal prodotto: dal reparto. Un reparto costa anche quando non produce, e qualcuno ne risponde. Scrivi il costo di un anno per i tre reparti e per i costi comuni.';
  VIRGILIO[G.ltp] = 'Hai i costi. Ora servono i volumi. Il commerciale vorrebbe 4.200 transenne. Prima di dire sì, provale nel piano di lungo periodo: è una simulazione, non muove un ordine. Guarda quale reparto si rompe per primo.';
  VIRGILIO[G.std] = 'Costi dei reparti e ore pianificate: diviso gli uni per le altre nasce la tariffa. Tariffa, distinta e ciclo danno il costo standard. Da questo momento è la promessa della fabbrica: ogni pezzo entrerà a magazzino a quel valore, qualunque cosa succeda.';
  VIRGILIO[G.cons] = 'Lo standard è rilasciato. Adesso arriva la realtà, e arriva storta: il ferro costa di più, il lotto è più piccolo, la saldatura ci mette più tempo. Registra quello che succede, senza aggiustare niente.';
  VIRGILIO[G.var] = 'Il lavoro è finito e i conti non tornano. Bene: è qui che comincia il tuo mestiere. Un totale non dice niente. Dividilo per causa, dai a ogni causa un nome, e poi decidi che cosa cambiare. Lo standard, di solito, è l’ultima.';

  var kp06 = function (cdc) {
    var nome = KP[cdc][0], a = KP[cdc][1];
    return {id: 'cs-kp06-' + cdc, g: G.budget, data: '03/02/2027', titolo: 'KP06: budget annuo del centro ' + cdc + ' ' + nome, dove: {ep: CO + 'kp06'}, percorso: 'CO → Controllo di gestione → 2 · Pianificazione costi per centro',
      punti: [scegli('#cdc', 'Centro di costo', cdc, cdc + ' ' + nome)].concat(['80', '81', '82', '50', '54', '83', '86'].map(function (k) { return campo('#kp06-k' + k, 'Classe ' + k, a[k] || 0); })).concat([premi(btn('kp06'), 'Salva il piano del centro')]),
      campi: [['Centro', cdc + ' ' + nome]].concat(Object.keys(a).map(function (k) { return ['Classe ' + k, String(a[k])]; })).concat([['Altre classi', '0']]),
      attesa: cdc === '4200' ? 'Costi comuni di stabilimento: 18.000 € (fitto 12.000, energia e manutenzioni 6.000). Con i tre reparti il budget di produzione è 126.000 €.' : 'Reparto ' + nome + ': 36.000 € di personale per un anno.',
      reale: cdc === '4200' ? 'Il capannone non appartiene a un reparto solo. Per questo ha un centro suo, che dopo si distribuisce.' : 'È il costo di avere quel reparto pronto a lavorare, non il costo dei pezzi che farà.',
      fatto: function (h) { var m = cpm(h), p = m && ((m.piano || {})['0'] || {})[cdc] || {}; return !!m && !!(m.fattiPerCentro || {})[cdc] && ['80', '81', '82', '50', '54', '83', '86'].every(function (k) { return circa(p[k], a[k] || 0); }); }};
  };
  var conferma = function (fase, set, ore, att, reale) {
    return {id: 'cs-co11n-' + fase.toLowerCase(), g: G.cons, data: '09/02/2027', titolo: 'CO11N: conferma le ore del reparto ' + fase, dove: {ep: PP + 'avanzamento'}, percorso: 'PP → Prelievi, conferme, entrate → Conferma delle ore',
      punti: [scegli('#cf-ordine', 'Ordine', '1000001'), scegli('#cf-fase', 'Fase', fase), campo('#cf-attrezzaggio', 'Attrezzaggio', set), campo('#cf-ore', 'Ore', ore), campo('#cf-data', 'Data', '2027-02-09'), premi(btn('cf'), 'Conferma')],
      campi: [['Ordine', '1000001'], ['Fase', fase], ['Attrezzaggio h', String(set)], ['Ore', String(ore)], ['Data', '09/02/2027']], attesa: att, reale: reale,
      fatto: function (h) { var e = eventi(h, 'CO11N', fase); return e.length > 0 && circa(e.reduce(function (t, x) { return t + x.ore; }, 0), ore) && circa(e.reduce(function (t, x) { return t + (x.attrezzaggio || 0); }, 0), set); }};
  };
  var volumi = function (n) { return [campo('#ltp-vol_TR-STD', 'TR-STD, pezzi/anno', n)].concat(['TR-ALTA', 'TR-PED'].map(function (m) { return campo('#ltp-vol_' + m, m + ', pezzi/anno', 0); })).concat([premi(btn('ltp'), 'Salva i volumi')]); };

  var passi = [
    {id: 'cs-ruolo', g: G.ruolo, titolo: 'Sei il COO: il filo che seguirai oggi', dove: {ep: DT + 'avvio'}, percorso: 'Executive Master COO → Dal piano alle varianze → «Entra nel programma»',
     punti: [leggi('Budget dei centri (KP06) → ore e volumi (KP26, LTP) → tariffa (KSPI) → costo standard (CK11N, CK24)'), leggi('Poi un ordine vero, che va peggio del piano → varianze per causa (KKS2) → liquidazione (KO88)')],
     campi: [['Azienda', 'Ferro & Transenne, anno 2027'], ['Prodotto', 'TR-STD: 8 kg di ferro, tre reparti']], attesa: 'Sai in che ordine nascono budget, standard e varianze.', nota: 'Lettura: spunta con «Fatto».'},
    {id: 'cs-avvio', g: G.ruolo, data: '02/01/2027', titolo: 'Avvia l’azienda 2027', dove: {ep: DT + 'avvio'}, percorso: 'Avvio e dati di base → Dal piano alle varianze',
     punti: [campo('#sv-data', 'Data di avvio (fissa)', '2027-01-02'), premi(btn('sv'), 'Avvia l’azienda 2027')], campi: [['Data di avvio', '02/01/2027'], ['Pulsante', 'Avvia l’azienda 2027']],
     attesa: 'Azienda aperta con 500 TR-STD a magazzino, valutate al vecchio standard di 31,40 €.', fatto: function (h) { return !!h.S.corsoStandard && h.S.avviato === '2027-01-02'; }},

    {id: 'cs-co', g: G.budget, data: '03/02/2027', titolo: 'Apri il piano CO e leggi i centri di costo', dove: {ep: CO + 'centri'}, percorso: 'CO → Controllo di gestione → 1 · Centri, attività e classi di costo',
     punti: [campo('#cpm-start-conferma', 'Per confermare scrivi ATTIVA', 'ATTIVA'), premi(btn('cpm-start', 'start'), 'Apri il piano CO'), leggi('4210 Taglio, 4220 Piegatura, 4230 Saldatura producono. 4200 raccoglie i costi comuni.')],
     campi: [['Per confermare scrivi ATTIVA', 'ATTIVA'], ['Pulsante', 'Apri il piano CO']], attesa: 'Piano CO 2027 aperto, versione 0. Nessuna scrittura contabile.', fatto: function (h) { return !!cpm(h) && cpm(h).anno === 2027; }},
    kp06('4210'), kp06('4220'), kp06('4230'), kp06('4200'),

    {id: 'cs-kp26', g: G.ltp, data: '03/02/2027', titolo: 'KP26: le ore che ogni reparto mette a disposizione', dove: {ep: CO + 'kp26'}, percorso: 'CO → Controllo di gestione → 3 · Pianificazione attività e volumi',
     punti: ['Taglio', 'Piegatura', 'Saldatura'].reduce(function (a, k) { return a.concat([campo('#kp26-' + k + '_capacita', k + ', capacità h/anno', 1500), campo('#kp26-' + k + '_orePiano', k + ', ore pianificate h/anno', 1500)]); }, []).concat([premi(btn('kp26'), 'Salva le attività pianificate')]),
     campi: [['Capacità e ore pianificate', '1500 e 1500 per ognuno dei tre reparti'], ['Pulsante', 'Salva le attività pianificate']], attesa: '4.500 ore in tutto: è il divisore con cui nasceranno le tariffe.',
     reale: 'Se qui scrivi ore che non lavorerai, la tariffa sembra bassa oggi e il conto arriva a fine anno.', fatto: function (h) { var m = cpm(h); return !!m && !!(m.fatti || {}).kp26 && ['Taglio', 'Piegatura', 'Saldatura'].every(function (k) { return circa(m.centri[k].orePiano, 1500) && circa(m.centri[k].capacita, 1500); }); }},
    {id: 'cs-ltp-alto', g: G.ltp, data: '03/02/2027', titolo: 'LTP, scenario A: prova le 4.200 transenne del commerciale', dove: {ep: CO + 'kp26'}, percorso: 'CO → 3 · Pianificazione attività e volumi → riquadro LTP',
     punti: volumi(4200).concat([leggi('Leggi la tabella «Ore richieste e saturazione»: un reparto è in sovraccarico')]), campi: [['TR-STD', '4200 pezzi l’anno'], ['Altri prodotti', '0'], ['Leggi', 'La saturazione dei tre reparti']],
     attesa: 'Un reparto supera la sua capacità. Annota quale, e di quanto: te lo chiederà il corso.', reale: 'Una simulazione costa un minuto. Lo stesso errore scoperto a settembre costa straordinari, terzisti e un cliente.',
     fatto: function (h) { return annota(h) || (!!cpm(h) && circa(cpm(h).volumi['TR-STD'], 4200)); }},
    {id: 'cs-ltp-base', g: G.ltp, data: '03/02/2027', titolo: 'LTP, scenario B: conferma il piano sostenibile da 3.000', dove: {ep: CO + 'kp26'}, percorso: 'CO → 3 · Pianificazione attività e volumi → riquadro LTP',
     punti: volumi(3000).concat([leggi('Rileggi la saturazione: adesso il piano sta dentro la capacità')]), campi: [['TR-STD', '3000 pezzi l’anno'], ['Altri prodotti', '0']],
     attesa: 'Saldatura all’80%: il piano regge. È il volume su cui costruisci budget e impegni con il commerciale.', fatto: function (h) { return !!cpm(h) && circa(cpm(h).volumi['TR-STD'], 3000) && !!(cpm(h).fatti || {}).ltp; }},
    {id: 'cs-ksu', g: G.ltp, data: '03/02/2027', titolo: 'KSU7: distribuisci i costi comuni sui reparti', dove: {ep: CO + 'ksu'}, percorso: 'CO → Controllo di gestione → 4 · Ribaltamento dei costi comuni',
     punti: [scegli('#ksu1-driver', 'Regola del ciclo', 'ore', 'Ore pianificate dei centri ricevitori (KP26)'), premi(btn('ksu1'), 'Salva il ciclo')], campi: [['Regola del ciclo', 'Ore pianificate dei centri ricevitori'], ['Pulsante', 'Salva il ciclo']],
     attesa: '18.000 € divisi per ore uguali: 6.000 € a reparto. Ogni reparto ora costa 42.000 €.', fatto: function (h) { return !!cpm(h) && !!(cpm(h).fatti || {}).ksu; }},

    {id: 'cs-scheda', g: G.std, data: '03/02/2027', titolo: 'Scheda di calcolo: sovraccosti e lotto', dove: {ep: CP + 'scheda'}, percorso: 'CO → Distinta, ciclo e scheda di calcolo',
     punti: [campo('#sk-sovrMat', 'Sovraccosto materiale %', 5), campo('#sk-sovrProd', 'Sovraccosto di produzione %', 10), campo('#sk-tariffa', 'Tariffa €/h', 28), campo('#sk-lotto', 'Lotto di calcolo', 100), premi(btn('sk'), 'Salva la scheda')],
     campi: [['Sovraccosto materiale %', '5'], ['Sovraccosto di produzione %', '10'], ['Tariffa €/h', '28'], ['Lotto di calcolo', '100']], attesa: 'Lo standard sarà calcolato su lotti da 100 pezzi. Ricordatelo quando ne lancerai 80.',
     fatto: function (h) { var s = (h.S.costing || {}).scheda || {}; return !!s.confermata && s.lotto === 100 && s.sovrMat === 5 && s.sovrProd === 10; }},
    {id: 'cs-distinta', g: G.std, data: '03/02/2027', titolo: 'Distinta e ciclo: chili, minuti e attrezzaggio', dove: {ep: CP + 'scheda'}, percorso: 'CO → Distinta, ciclo e scheda di calcolo → Distinta e ciclo standard',
     punti: [scegli('#cpm-standard-materiale', 'Prodotto', 'TR-STD'), scegli('#cpm-standard-componente', 'Componente', 'FERRO'), campo('#cpm-standard-quantita', 'Quantità per pezzo', 8), campo('#cpm-standard-Taglio', 'Taglio h/pz', '0,25'), campo('#cpm-standard-Piegatura', 'Piegatura h/pz', '0,20'), campo('#cpm-standard-Saldatura', 'Saldatura h/pz', '0,40'), campo('#cpm-standard-attrezzaggio', 'Attrezzaggio h/lotto', 3), scegli('#cpm-standard-centroSet', 'Centro del setup', 'Taglio'), premi(btn('cpm-standard', 'standard'), 'Salva distinta/ciclo versionati')],
     campi: [['Prodotto', 'TR-STD'], ['Ferro per pezzo', '8 kg'], ['Taglio, Piegatura, Saldatura h/pz', '0,25 · 0,20 · 0,40'], ['Attrezzaggio', '3 ore per lotto, al Taglio']], attesa: 'È la tua parte dello standard: quantità e tempi li garantisce la produzione, non l’amministrazione.',
     fatto: function (h) { var m = cpm(h), x = m && m.standard['TR-STD']; return !!x && x.attrezzaggio === 3 && circa(x.componente.q, 8) && circa(x.ore.Taglio, .25) && circa(x.ore.Piegatura, .2) && circa(x.ore.Saldatura, .4); }},
    {id: 'cs-kspi', g: G.std, data: '03/02/2027', titolo: 'KSPI: calcola la tariffa oraria dei reparti', dove: {ep: CO + 'kspi'}, percorso: 'CO → Controllo di gestione → 5 · Calcolo delle tariffe',
     punti: [campo('#kspi-data', 'Data di esecuzione', '2027-02-03'), premi(btn('kspi'), 'Esegui il calcolo delle tariffe')], campi: [['Data di esecuzione', '03/02/2027'], ['Leggi', 'Costo del reparto diviso ore pianificate']],
     attesa: 'La stessa tariffa per i tre reparti. Il corso ti chiederà che cosa le succede se le ore pianificate scendono.', fatto: function (h) { var m = cpm(h); return !!m && !!m.kspi && m.kspi.revisione === m.revisione && ['Taglio', 'Piegatura', 'Saldatura'].every(function (k) { return circa(m.kspi.tariffe[k], 28); }); }},
    {id: 'cs-ck11n', g: G.std, data: '03/02/2027', titolo: 'CK11N: calcola il costo standard della TR-STD', dove: {ep: CP + 'calcolo'}, percorso: 'CO → Calcolo del costo standard',
     punti: [scegli('#ck-materiale', 'Materiale', 'TR-STD'), campo('#ck-data', 'Data di calcolo', '2027-02-03'), premi(btn('ck'), 'Calcola')], campi: [['Materiale', 'TR-STD'], ['Data di calcolo', '03/02/2027'], ['Leggi', 'Ferro, ore, attrezzaggio e sovraccosti, per lotto e per pezzo']],
     attesa: 'Una stima per 100 pezzi, voce per voce. Non è ancora il costo ufficiale: lo diventa quando lo rilasci.', fatto: function (h) { var s = ((h.S.costing || {}).stime || {})['TR-STD']; return !!s && s.data === '2027-02-03' && s.lotto === 100; }},
    {id: 'cs-ck24', g: G.std, data: '03/02/2027', titolo: 'CK24: marca e rilascia lo standard', dove: {ep: CP + 'calcolo'}, percorso: 'CO → Calcolo del costo standard → Marca e rilascia',
     punti: [campo('#cr-data', 'Data di rilascio', '2027-02-03'), premi(btn('cr', 'marca'), 'Marca tutte le stime calcolate'), campo('#cr-data', 'Di nuovo la data di rilascio', '2027-02-03', 'Dopo «Marca» la pagina si aggiorna e la data si svuota: riscrivila.'), premi(btn('cr'), 'Rilascia')], campi: [['Data di rilascio', '03/02/2027'], ['Prima', 'Marca'], ['Poi', 'Riscrivi la data e premi Rilascia']],
     attesa: 'Il nuovo standard vale da oggi. Le 500 transenne in magazzino cambiano valore senza che nessuno le abbia toccate.', reale: 'Rilasciare uno standard sposta l’utile. Per questo si fa in una data precisa, con una firma, e non ogni volta che i conti non tornano.',
     fatto: function (h) { return ((h.S.costing || {}).rilasci || []).some(function (r) { return r.materiale === 'TR-STD' && r.data === '2027-02-03'; }); }},

    {id: 'cs-me21n', g: G.cons, data: '04/02/2027', titolo: 'ME21N: ordina 1.000 kg di ferro', dove: {ep: MM + 'ordini'}, percorso: 'MM → Ordini d’acquisto e rilascio',
     punti: [scegli('#me-fornitore', 'Fornitore', 'F100'), scegli('#me-materiale', 'Materiale', 'FERRO'), campo('#me-qta', 'Quantità', 1000), campo('#me-prezzo', 'Prezzo netto €/unità', '1,02'), campo('#me-data', 'Data', '2027-02-04'), premi(btn('me'), 'Salva ordine')],
     campi: [['Fornitore', 'F100 Acciaierie Umbre'], ['Quantità', '1000 kg'], ['Prezzo', '1,02 €/kg'], ['Data', '04/02/2027']], attesa: 'Lo standard del ferro è 0,95 €/kg. Lo hai appena pagato di più.', fatto: function (h) { return !!acquisto(h); }},
    {id: 'cs-migo', g: G.cons, data: '05/02/2027', titolo: 'MIGO: ricevi il ferro', dove: {ep: MM + 'entrate'}, percorso: 'MM → Entrata merci',
     punti: [scegli('#mi-ordine', 'Ordine', '4500000001'), campo('#mi-data', 'Data', '2027-02-05'), premi(btn('mi'), 'Registra entrata')], campi: [['Ordine', '4500000001'], ['Quantità', 'vuoto = tutto'], ['Data', '05/02/2027']],
     attesa: 'A magazzino il ferro vale lo standard. La differenza di prezzo finisce subito in un conto suo: è degli acquisti, non della produzione.', fatto: function (h) { var o = acquisto(h); return !!o && o.entrato === 1000; }},
    {id: 'cs-co01', g: G.cons, data: '07/02/2027', titolo: 'CO01: lancia un ordine da 80 pezzi', dove: {ep: PP + 'ordini'}, percorso: 'PP → Ordini di produzione',
     punti: [scegli('#co-materiale', 'Materiale', 'TR-STD'), campo('#co-qta', 'Quantità', 80), campo('#co-data', 'Data di inizio', '2027-02-07'), premi(btn('co'), 'Rilascia ordine')], campi: [['Materiale', 'TR-STD'], ['Quantità', '80, non 100'], ['Data', '07/02/2027']],
     attesa: 'L’attrezzaggio dura 3 ore anche per 80 pezzi. La varianza di lotto è già scritta qui, prima ancora di cominciare.', reale: 'Il commerciale ha fretta e il lotto si accorcia. Non è un errore del reparto, eppure comparirà nei suoi costi.', fatto: function (h) { return !!ordine(h); }},
    {id: 'cs-261', g: G.cons, data: '08/02/2027', titolo: 'Movimento 261: preleva 680 kg di ferro', dove: {ep: PP + 'avanzamento'}, percorso: 'PP → Prelievi, conferme, entrate → Prelievo per l’ordine',
     punti: [scegli('#pr-ordine', 'Ordine', '1000001'), campo('#pr-kg', 'Ferro kg', 680), campo('#pr-data', 'Data', '2027-02-08'), premi(btn('pr'), 'Registra prelievo')], campi: [['Ordine', '1000001'], ['Ferro', '680 kg'], ['Data', '08/02/2027']],
     attesa: 'La distinta ne chiedeva 640. Quaranta chili in più: sfridi, prove, un fascio tagliato male.', fatto: function (h) { var e = eventi(h, '261'); return e.length > 0 && circa(e.reduce(function (t, x) { return t + (x.kg || x.qta || 0); }, 0), 680); }},
    conferma('Taglio', 3, 20, 'Venti ore di taglio e tre di attrezzaggio: come da ciclo.', 'Il reparto ha rispettato i tempi. L’attrezzaggio però pesa su 80 pezzi invece che su 100.'),
    conferma('Piegatura', 0, 16, 'Sedici ore: in linea con il ciclo.', 'Quando un reparto è in linea, dillo. Le riunioni sulle varianze parlano solo di chi sbaglia.'),
    conferma('Saldatura', 0, 36, 'Il ciclo ne prevedeva 32. Quattro ore in più sul reparto che fa da vincolo.', 'Le stesse quattro ore costano di più qui che altrove: la saldatura è quella che si riempie per prima nel piano di lungo periodo.'),
    {id: 'cs-101', g: G.cons, data: '10/02/2027', titolo: 'Movimento 101: versa le 80 transenne', dove: {ep: PP + 'avanzamento'}, percorso: 'PP → Prelievi, conferme, entrate → Entrata del prodotto finito',
     punti: [scegli('#en-ordine', 'Ordine', '1000001'), campo('#en-qta', 'Pezzi', 80), campo('#en-data', 'Data', '2027-02-10'), premi(btn('en'), 'Registra entrata')], campi: [['Ordine', '1000001'], ['Pezzi', '80'], ['Data', '10/02/2027']],
     attesa: 'Entrano a magazzino a costo standard. Quello che hai speso in più resta sull’ordine, in attesa di una spiegazione.', fatto: function (h) { return eventi(h, '101').length > 0; }},

    {id: 'cs-kgi2', g: G.var, data: '28/02/2027', titolo: 'KGI2: aggiungi i sovraccosti all’ordine', dove: {ep: CP + 'chiusura'}, percorso: 'CO → Chiusura degli ordini e varianze → Sovraccosti',
     punti: [campo('#kg-data', 'Data', '2027-02-28'), premi(btn('kg'), 'Calcola e addebita')], campi: [['Data', '28/02/2027']], attesa: 'L’ordine ora porta anche la sua quota di magazzino e di servizi.', fatto: function (h) { return eventi(h, 'KGI2').length > 0; }},
    {id: 'cs-kks2', g: G.var, data: '28/02/2027', titolo: 'KKS2: leggi le varianze causa per causa', dove: {ep: CP + 'chiusura'}, percorso: 'CO → Chiusura degli ordini e varianze → scheda dell’ordine 1000001',
     punti: [leggi('Quantità di materiale: 40 kg in più'), leggi('Quantità di attività: 4 ore in più in saldatura'), leggi('Varianza di lotto: l’attrezzaggio su 80 pezzi invece di 100'), leggi('Il prezzo del ferro qui non c’è: è già rimasto sugli acquisti')],
     campi: [['Ordine', '1000001'], ['Annota', 'L’importo di ogni categoria e il totale']], attesa: 'Hai i numeri da portare nel corso, ognuno con la sua causa.', nota: 'Lettura: annota gli importi e spunta con «Fatto».', reale: 'Positivo vuol dire sfavorevole. Un totale vicino a zero può nascondere due errori grandi di segno opposto.'},
    {id: 'cs-ko88', g: G.var, data: '28/02/2027', titolo: 'KO88: liquida l’ordine', dove: {ep: CP + 'chiusura'}, percorso: 'CO → Chiusura degli ordini e varianze → Varianze e liquidazione',
     punti: [campo('#ko-data', 'Data (fine mese)', '2027-02-28'), premi(btn('ko'), 'Calcola varianze e liquida')], campi: [['Data', '28/02/2027']], attesa: 'L’ordine si chiude a zero e la varianza passa in contabilità. Da qui in poi nessuno può più dire che non c’era.', fatto: function (h) { return !!(ordine(h) || {}).liquidazione; }},
    {id: 'cs-ml', g: G.var, data: '28/02/2027', titolo: 'CKMLCP: dal costo standard al costo effettivo', dove: {ep: CP + 'ml'}, percorso: 'CO → Material Ledger',
     punti: [campo('#cm-periodo', 'Periodo', '2027-02'), campo('#cm-data', 'Data', '2027-02-28'), premi(btn('cm'), 'Esegui la chiusura (a più livelli) e registra')], campi: [['Periodo', '2027-02'], ['Data', '28/02/2027']],
     attesa: 'Le differenze si distribuiscono tra ciò che è venduto e ciò che è rimasto. Il magazzino ora racconta quello che hai speso davvero.', fatto: function (h) { return ((h.S.costing || {}).ml || []).some(function (x) { return x.periodo === '2027-02'; }); }},
    {id: 'cs-report', g: G.var, data: '28/02/2027', titolo: 'Piano e consuntivo dei centri: ore pagate e ore usate', dove: {ep: CO + 'report'}, percorso: 'CO → Controllo di gestione → Piano/consuntivo e scostamenti',
     punti: [leggi('Confronta le ore pianificate del periodo con quelle dichiarate'), leggi('Le ore pagate e non usate sono capacità vuota: non è colpa dell’ordine')], campi: [['Leggi', 'Ore piano del periodo e ore dichiarate, reparto per reparto']],
     attesa: 'Vedi la differenza che l’ordine non mostra: quanto costa tenere aperto un reparto che lavora poco.', nota: 'Lettura: gli stipendi di gennaio e febbraio qui non sono registrati, quindi il consuntivo dei centri è parziale. Conta il confronto tra le ore.'},
    {id: 'cs-consegna', g: G.var, titolo: 'Consegna il lavoro e torna al corso', dove: {ep: 'allievo.consegna'}, percorso: 'La mia area → Consegna',
     punti: [leggi('Scegli l’esercizio «Dal piano alle varianze» e premi «Consegna»'), leggi('Poi torna al corso: le sei tappe e il memo ti aspettano lì')], campi: [['Lavoro', 'Sistema integrato'], ['Esercizio', 'Dal piano alle varianze (Executive Master COO)'], ['Nota', 'La varianza che attaccheresti per prima, in una riga']],
     attesa: 'Il docente vede i tuoi numeri. Adesso devi spiegarli.', nota: 'Spunta con «Fatto» dopo la consegna.'}
  ];
  var visti = {};
  passi.forEach(function (p) { if (!visti[p.g]) { visti[p.g] = true; p.virgilio = VIRGILIO[p.g]; } });
  window.MSA_ESERCIZIO = {codice: 'coo-standard', titolo: 'Dal piano alle varianze (Executive Master COO)', versione: 'erp-ft', pannelloAutomatico: true, verificaRagioneria: false, passi: passi};
})();
