/* Sistema integrato — gennaio: vendite e redditività (condizioni, acconto, resi, note di credito, CO-PA);
   febbraio: costi del prodotto (sovraccosti, CK11N/CK24, ordini di produzione, varianza di lotto, Material Ledger). */
(function () {
  var V = 'erp_vendite.', D = 'erp_dati.', K = 'erp_copa.', F = 'erp_fi.', A = 'erp_acquisti.', P = 'erp_produzione.', C = 'erp_costi.', M = 'erp_magazzino.', I = 'erp_inventario.';
  var inv = function (h) { return ((h.S.wm || {}).inventari || [])[0]; };
  var X = 'erp_spedizione.', Z = 'erp_innovazione.', T = 'erp_tesoreria.', Y = 'erp_paghe.', W = 'erp_valute.';
  var agoOrd = function (h, cli, mat, d) { return h.S.ordini.filter(function (o) { return o.tipo === 'OR' && o.cliente === cli && o.materiale === mat && o.data === d; })[0]; };
  var agoSigma = function (h) { return agoOrd(h, 'C400', 'TR-PED', '2027-08-02'); }, agoDelta = function (h) { return agoOrd(h, 'C200', 'TR-ALTA', '2027-08-03'); };
  var agoOP = function (h) { return (h.S.produzione || []).filter(function (o) { return o.materiale === 'TR-ALTA' && o.data === '2027-08-04'; })[0]; };
  var agoCons = function (h) { var o = [agoSigma(h), agoDelta(h)].filter(Boolean).map(function (x) { return x.numero; }); return h.S.consegne.filter(function (c) { return c.tipo === 'LF' && o.indexOf(c.ordine) >= 0; }); };
  var agoFatt = function (h) { var c = agoCons(h).map(function (x) { return x.numero; }); return h.S.fatture.filter(function (f) { return f.tipo === 'F2' && !f.stornata && c.indexOf(f.consegna) >= 0; }); };
  var agoG2 = function (h) { return h.S.ordini.filter(function (o) { return o.tipo === 'G2' && o.data === '2027-08-09'; })[0]; };
  var agoRdA = function (h) { return (h.S.rda || []).filter(function (r) { return r.materiale === 'FERRO' && r.qta === 12000 && r.data === '2027-08-10'; })[0]; };
  var putawayFatti = function (h, docs) { var t = ((h.S.wm || {}).compiti || []).filter(function (x) { return x.tipo === 'PUTAWAY' && docs.indexOf(x.rif) >= 0; }); return t.length > 0 && t.every(function (x) { return x.stato !== 'aperto'; }); };
  var agoOA = function (h) { var r = agoRdA(h); return r && r.ordine ? h.S.acquisti.filter(function (o) { return o.numero === r.ordine; })[0] : null; };
  var fxDoc = function (h, lato, imp) { return (((h.S.fx || {}).documenti) || []).filter(function (d) { return d.lato === lato && d.importo === imp; })[0]; };
  var trasf = function (h) { return ((h.S.wm || {}).compiti || []).filter(function (t) { return t.tipo === 'TRASF' && /slotting/.test(t.motivo || ''); }); };
  var magO = function (h, c) { return (h.S.ordini || []).some(function (o) { return o.tipo === 'OR' && o.cliente === c && o.data >= '2027-05-01'; }); };
  var magC = function (h) { return (h.S.consegne || []).filter(function (k) { return k.wm && k.data >= '2027-05-01' && k.data < '2027-06-01'; }); };
  var aprO = function (h, c) { return (h.S.ordini || []).some(function (o) { return o.tipo === 'OR' && o.cliente === c && o.data >= '2027-04-01'; }); };
  var aprC = function (h, c) { return (h.S.consegne || []).filter(function (k) { return k.cliente === c && k.wm; })[0]; };
  var prelevato = function (h, c) { var k = aprC(h, c); if (!k) return false; var t = ((h.S.wm || {}).compiti || []).filter(function (x) { return x.consegna === k.numero; }); return t.length > 0 && t.every(function (x) { return x.stato === 'confermato'; }); };
  var imballato = function (h, c) { var k = aprC(h, c); return !!k && ((h.S.sped || {}).colli || []).some(function (x) { return x.consegna === k.numero; }); };
  var ord = function (h, c, tipo, feb) { return (h.S.ordini || []).filter(function (o) { return o.cliente === c && o.tipo === (tipo || 'OR') && (feb ? o.data >= '2027-02-01' : o.data < '2027-02-01'); }); };
  var cond = function (h, tipo, c, m) { return (h.S.condizioni || []).some(function (x) { return x.origine === 'VK11' && x.tipo === tipo && x.cliente === c && (!m || x.materiale === m); }); };
  var fatt = function (h, c, tipo) { return (h.S.fatture || []).filter(function (f) { return f.cliente === c && f.tipo === (tipo || 'F2') && f.data < '2027-02-01'; }); };
  var tutti = function (h, f) { var o = (h.S.ordini || []).filter(function (x) { return x.tipo === 'OR' && x.data < '2027-02-01'; }); return o.length >= 4 && o.every(f); };
  var va01 = function (c, nomeC, mat, q, rif, attesa, nota) {
    return {g: 'Ordini cliente', data: c === 'C400' ? '05/01/2027' : '10/01/2027', titolo: 'VA01: ' + nomeC + ' — ' + q + ' ' + mat, dove: {ep: V + 'ordini'}, percorso: 'Sistema integrato → Ordini cliente (VA01)',
      campi: [['Committente', c + ' ' + nomeC], ['Materiale', mat], ['Quantità', String(q)], ['Riferimento cliente', rif], ['Data', c === 'C400' ? '05/01/2027' : '10/01/2027']],
      attesa: attesa, nota: (nota || '') + ' Prima di salvare premi «Mostra condizioni»: è la videata prezzi della posizione.', fatto: function (h) { return ord(h, c).length > 0; }};
  };
  var feb = function (h) { return (h.S.ordini || []).filter(function (o) { return o.tipo === 'OR' && o.data >= '2027-02-01' && o.data < '2027-03-01'; }); };
  var pord = function (h, m) { return (h.S.produzione || []).filter(function (o) { return o.materiale === m; })[0]; };
  var ev = function (h, m, t) { var o = pord(h, m); return !!o && o.eventi.some(function (e) { return e.tipo === t; }); };
  var ck = function (m, attesa) {
    return {g: 'Febbraio — costo standard', data: '01/02/2027', titolo: 'CK11N: costo standard della ' + m, dove: {ep: C + 'calcolo'}, percorso: 'Costi del prodotto → Calcolo del costo (CK11N)',
      campi: [['Materiale', m], ['Data di calcolo', '01/02/2027']], attesa: attesa,
      fatto: function (h) { var s = (((h.S.costing || {}).stime) || {})[m]; return !!s && s.data >= '2027-02-01'; }};
  };
  var ordine = function (m, q, kg, set, ore, nota) {
    var g = 'Febbraio — ordine ' + m;
    return [
      {g: g, data: '06/02/2027', titolo: 'CO01: ordine di produzione ' + q + ' ' + m, dove: {ep: P + 'ordini'}, percorso: 'Sistema integrato → Produzione → Ordini di produzione (CO01)',
       campi: [['Materiale', m], ['Quantità', String(q)], ['Data', '06/02/2027']], attesa: 'Nessuna scrittura. Premi prima «Mostra costi pianificati».', nota: nota, fatto: function (h) { return !!pord(h, m); }},
      {g: g, data: '08/02/2027', titolo: '261: ferro all\'ordine ' + m, dove: {ep: P + 'avanzamento'}, percorso: 'Produzione → Avanzamento · Prelievo (261)',
       campi: [['Ordine', 'quello della ' + m], ['Ferro (kg)', String(kg)], ['Data', '08/02/2027']], attesa: 'D 70 / A 12 ' + (kg * 0.95).toLocaleString('it-IT', {minimumFractionDigits: 2}) + ' (a standard 0,95)',
       fatto: function (h) { return ev(h, m, '261'); }},
      {g: g, data: '10/02/2027', titolo: 'CO11N: ore dell\'ordine ' + m, dove: {ep: P + 'avanzamento'}, percorso: 'Produzione → Avanzamento · Conferma (CO11N)',
       campi: [['Ordine', 'quello della ' + m], ['Attrezzaggio', String(set) + ' h'], ['Lavorazione', String(ore) + ' h'], ['Data', '10/02/2027']],
       attesa: 'D 72 / A 75 ' + ((set + ore) * 28).toLocaleString('it-IT', {minimumFractionDigits: 2}), fatto: function (h) { return ev(h, m, 'CO11N'); }},
      {g: g, data: '12/02/2027', titolo: '101: entrata ' + q + ' ' + m, dove: {ep: P + 'avanzamento'}, percorso: 'Produzione → Avanzamento · Entrata (101)',
       campi: [['Ordine', 'quello della ' + m], ['Pezzi', 'vuoto (tutti)'], ['Data', '12/02/2027']], attesa: 'D 13 / A 73 al nuovo standard',
       fatto: function (h) { var o = pord(h, m); return !!o && o.eventi.filter(function (e) { return e.tipo === '101'; }).reduce(function (t, e) { return t + e.qta; }, 0) >= o.qta; }},
    ];
  };
  var vendita = function (c, nomeC, m, q, rif, attesa) {
    return {g: 'Febbraio — vendite', data: '15/02/2027', titolo: 'Febbraio — VA01: ' + nomeC + ' ' + q + ' ' + m, dove: {ep: V + 'ordini'}, percorso: 'Sistema integrato → Ordini cliente (VA01)',
      campi: [['Committente', c], ['Materiale', m], ['Quantità', String(q)], ['Riferimento', rif], ['Data', '15/02/2027']], attesa: attesa, fatto: function (h) { return ord(h, c, 'OR', true).length > 0; }};
  };
  window.MSA_ESERCIZIO = {
    codice: 's4-integrato', titolo: 'Sistema integrato: vendite, costi, magazzino, spedizione, innovazione, tesoreria e paghe, valute, controlli e correzioni (gennaio – dicembre)', versione: 'erp-ft',
    passi: [
      {g: 'Prima di cominciare', data: '', titolo: 'Che cosa è il sistema integrato', dove: {ep: D + 'avvio'}, percorso: 'Launchpad → ERP Sistema integrato → Avvio del sistema',
       campi: [['Un solo libro giornale', 'ogni documento logistico scrive la sua registrazione'], ['Prezzi', 'non si digitano: li determina la procedura ZFT001 dalle condizioni'],
               ['Redditività', 'ogni fattura scrive una riga CO-PA per cliente, materiale, regione, canale']],
       nota: 'Gennaio 2027, quattro clienti: Beta (imprese, Umbria), Delta (noleggio, Toscana), Comune di Gamma (ente pubblico), Edil Sigma (imprese, Lazio). Spunta il passo e cominciamo.'},
      {g: 'Dati di base', data: '02/01/2027', titolo: 'Avvia il sistema', dove: {ep: D + 'avvio'}, percorso: 'Dati di base → Avvio del sistema',
       campi: [['Data di avvio', '02/01/2027']], attesa: 'D 10 Banca 50.000 · D 13 Magazzino 33.795 (500 × 31,40 + 200 × 36,10 + 300 × 29,55) / A 30 Capitale 83.795',
       fatto: function (h) { return !!h.S.avviato; }},
      {g: 'Dati di base', data: '02/01/2027', titolo: 'VK11: prezzo speciale per Delta Noleggi', dove: {ep: D + 'condizioni'}, percorso: 'Dati di base → Condizioni di prezzo (VK11)',
       campi: [['Tipo condizione', 'PR00 Prezzo'], ['Cliente', 'C200 Delta Noleggi'], ['Materiale', 'TR-ALTA'], ['Valore', '70']],
       attesa: 'Nessuna scrittura. La sequenza di accesso legge prima cliente/materiale (70 €), poi il listino materiale (72 €).', fatto: function (h) { return cond(h, 'PR00', 'C200', 'TR-ALTA'); }},
      {g: 'Dati di base', data: '02/01/2027', titolo: 'VK11: sconto cliente 5% a Beta', dove: {ep: D + 'condizioni'}, percorso: 'Condizioni di prezzo (VK11)',
       campi: [['Tipo condizione', 'K007 Sconto cliente'], ['Cliente', 'C100 Beta Costruzioni'], ['Valore', '5']], fatto: function (h) { return cond(h, 'K007', 'C100'); }},
      {g: 'Dati di base', data: '02/01/2027', titolo: 'VK11: sconto cliente 3% al Comune di Gamma', dove: {ep: D + 'condizioni'}, percorso: 'Condizioni di prezzo (VK11)',
       campi: [['Tipo condizione', 'K007 Sconto cliente'], ['Cliente', 'C300 Comune di Gamma'], ['Valore', '3']],
       nota: 'Prova la simulazione accanto: C100, TR-STD, 300 pz → netto 16.380 (60 × 300 − 4% scaglione − 5% cliente).', fatto: function (h) { return cond(h, 'K007', 'C300'); }},
      va01('C400', 'Edil Sigma', 'TR-STD', 150, 'SIGMA-150', 'Prezzi: 9.000 − ZSCA 2% 180 + trasporto KF00 Lazio 225 = netto 9.045 · IVA 1.989,90 · totale 11.034,90 · costo 4.710 · margine 4.335',
        'Nessuna scrittura: l\'ordine è un documento logistico.'),
      {g: 'Acconto', data: '05/01/2027', titolo: 'F-37: richiesta di acconto a Edil Sigma', dove: {ep: V + 'acconti'}, percorso: 'Sistema integrato → Acconti clienti (F-37)',
       campi: [['Ordine', 'l\'ordine di Edil Sigma'], ['Acconto (imponibile)', '5000'], ['Data', '05/01/2027']], attesa: 'Partita statistica: nessun effetto sul bilancio.',
       fatto: function (h) { return (h.S.acconti || []).length > 0; }},
      {g: 'Acconto', data: '08/01/2027', titolo: 'F-29: incasso dell\'acconto', dove: {ep: V + 'acconti'}, percorso: 'Acconti clienti · Incasso (F-29)',
       campi: [['Richiesta', 'quella appena creata'], ['Data incasso', '08/01/2027']], attesa: 'D 10 Banca 6.100 / A 19 Acconti da clienti 5.000 · A 21 IVA 1.100',
       nota: 'L\'IVA dell\'acconto è dovuta all\'incasso (fattura d\'acconto).', fatto: function (h) { return (h.S.acconti || []).some(function (a) { return a.pagato; }); }},
      va01('C100', 'Beta Costruzioni', 'TR-STD', 300, 'BETA-300', 'Netto 18.000 − ZSCA 4% 720 − K007 5% 900 = 16.380 · totale 19.983,60'),
      va01('C200', 'Delta Noleggi', 'TR-ALTA', 150, 'DELTA-150', 'PR00 da cliente/materiale 70 € · 10.500 − ZSCA 2% 210 = netto 10.290 · totale 12.553,80'),
      va01('C300', 'Comune di Gamma', 'TR-PED', 200, 'GAMMA-200', 'Netto 11.000 − ZSCA 2% 220 − K007 3% 330 = 10.450 · totale 12.749'),
      {g: 'Consegne e fatture', data: '15/01/2027', titolo: 'VL01N: consegna i quattro ordini', dove: {ep: V + 'consegne'}, percorso: 'Sistema integrato → Consegne (VL01N)',
       campi: [['Ordini', 'uno alla volta, tutti e quattro'], ['Data uscita merci', '15/01/2027']], attesa: 'Per ogni consegna (601): D 41 Costo del venduto / A 13 Magazzino — 4.710 · 9.420 · 5.415 · 5.910',
       fatto: function (h) { return tutti(h, function (o) { return o.consegnato >= o.qta; }); }},
      {g: 'Consegne e fatture', data: '20/01/2027', titolo: 'VF01: fattura le quattro consegne', dove: {ep: V + 'fatture'}, percorso: 'Sistema integrato → Fatturazione (VF01)',
       campi: [['Consegne', 'una alla volta, tutte e quattro'], ['Data fattura', '20/01/2027']],
       attesa: 'Edil Sigma: D 11 4.934,90 · D 19 5.000 · D 47 180 / A 40 9.000 · A 48 225 · A 21 889,90 — più D 57 / A 26 provvigione 271,35. Le altre: D 11 per il totale.',
       nota: 'La condizione AZWB detrae l\'acconto: l\'IVA si calcola solo sul residuo (4.045 × 22%) e il conto 19 torna a zero.', fatto: function (h) { return tutti(h, function (o) { return o.fatturato >= o.qta; }); }},
      {g: 'Resi e note di credito', data: '25/01/2027', titolo: 'Reso: Beta restituisce 20 transenne danneggiate', dove: {ep: V + 'resi'}, percorso: 'Sistema integrato → Resi e note di credito · 1 Ordine di reso (RE)',
       campi: [['Fattura di riferimento', 'quella di Beta'], ['Quantità resa', '20'], ['Motivo', 'merce danneggiata nel trasporto'], ['Data', '25/01/2027']],
       attesa: 'Nessuna scrittura. Prezzi copiati dalla fattura in proporzione: 20 × 54,60 = 1.092 + IVA.', fatto: function (h) { return ord(h, 'C100', 'RE').length > 0; }},
      {g: 'Resi e note di credito', data: '26/01/2027', titolo: 'Entrata merci di reso (651)', dove: {ep: V + 'resi'}, percorso: 'Resi e note di credito · 2 Consegna di reso',
       campi: [['Ordine di reso', 'quello di Beta'], ['Data entrata', '26/01/2027']], attesa: 'D 13 Magazzino / A 41 Costo del venduto 628 (20 × 31,40)',
       fatto: function (h) { return ord(h, 'C100', 'RE').some(function (o) { return o.rientrato; }); }},
      {g: 'Resi e note di credito', data: '27/01/2027', titolo: 'Nota di credito per il reso', dove: {ep: V + 'resi'}, percorso: 'Resi e note di credito · 3 Nota di credito (RE)',
       campi: [['Ordine di reso', 'quello di Beta'], ['Data', '27/01/2027']], attesa: 'D 49 Resi 1.092 · D 21 IVA 240,24 / A 11 Beta 1.332,24 — e storno della provvigione D 26 / A 57 32,76',
       fatto: function (h) { return fatt(h, 'C100', 'RE').length > 0; }},
      {g: 'Resi e note di credito', data: '28/01/2027', titolo: 'Abbuono senza reso al Comune di Gamma', dove: {ep: V + 'resi'}, percorso: 'Resi e note di credito · 1 Richiesta di nota di credito (G2)',
       campi: [['Fattura di riferimento', 'quella del Comune di Gamma'], ['Abbuono (imponibile)', '300'], ['Motivo', 'difetto di verniciatura'], ['Data', '28/01/2027']],
       attesa: 'Nessuna scrittura: la richiesta nasce con il blocco fatturazione 08.', fatto: function (h) { return ord(h, 'C300', 'G2').length > 0; }},
      {g: 'Resi e note di credito', data: '28/01/2027', titolo: 'Approva l\'abbuono (togli il blocco 08)', dove: {ep: V + 'resi'}, percorso: 'Resi e note di credito · 2 Approvazione',
       campi: [['Richiesta G2', 'quella del Comune di Gamma']], nota: 'In azienda lo fa il responsabile commerciale: è il controllo a quattro occhi.',
       fatto: function (h) { return ord(h, 'C300', 'G2').some(function (o) { return !o.blocco; }); }},
      {g: 'Resi e note di credito', data: '29/01/2027', titolo: 'Nota di credito G2', dove: {ep: V + 'resi'}, percorso: 'Resi e note di credito · 3 Nota di credito (G2)',
       campi: [['Richiesta G2', 'quella del Comune di Gamma'], ['Data', '29/01/2027']], attesa: 'D 49 300 · D 21 66 / A 11 Comune di Gamma 366. Nessun movimento di magazzino.',
       fatto: function (h) { return fatt(h, 'C300', 'G2').length > 0; }},
      {g: 'Incassi', data: '31/01/2027', titolo: 'F-28: incasso da Delta Noleggi', dove: {ep: V + 'incassi'}, percorso: 'Sistema integrato → Incassi e partite (F-28)',
       campi: [['Cliente', 'C200 Delta Noleggi'], ['Importo', '12553,80'], ['Riferimento', 'BONIFICO DELTA'], ['Data', '31/01/2027']], attesa: 'D 10 / A 11 12.553,80 — la partita di Delta va a zero (FBL5N).',
       fatto: function (h) { return (h.S.registrazioni || []).some(function (r) { return r.tipo === 'INCASSO'; }); }},
      {g: 'Analisi', data: '', titolo: 'Flusso documenti dell\'ordine di Beta', dove: {ep: V + 'flusso'}, percorso: 'Sistema integrato → Flusso documenti (VA03)',
       campi: [['Documento', 'l\'ordine di Beta']], nota: 'Si vede tutta la catena: ordine → consegna → fattura → reso → consegna di reso → nota di credito. Spunta quando l\'hai letta.'},
      {g: 'Analisi', data: '', titolo: 'KE30: quanto guadagni su ogni cliente', dove: {ep: K + 'ke30'}, percorso: 'Sistema integrato → Redditività per segmento (KE30) · per cliente',
       campi: [['Beta', 'netti dopo rettifiche 15.288 · MdC I 6.496 · MdC II 6.037,36'], ['Delta', '10.290 · 4.875 · 4.566,30'], ['Comune di Gamma', '10.150 · 4.240 · 3.926,50'],
               ['Edil Sigma', '9.045 · 4.335 · 4.063,65'], ['Totale', '44.773 · MdC I 19.946 · MdC II 18.593,81']],
       nota: 'Cambia «Analizza per»: materiale, regione, canale. Lo sconto del 5% e il reso fanno di Beta il cliente più grande ma non il più redditizio in percentuale.'},
      {g: 'Analisi', data: '', titolo: 'Bilancio di verifica', dove: {ep: F + 'bilancio'}, percorso: 'Sistema integrato → Bilancio di verifica (F.08)',
       campi: [['Banca', '68.653,80'], ['Crediti verso clienti', '35.969,26'], ['Acconti da clienti (19)', '0'], ['IVA a debito', '9.850,06']], nota: 'Deve quadrare: Dare = Avere.'},
      {g: 'Fine di gennaio', data: '', titolo: 'Consegna gennaio al docente (facoltativo)', dove: {ep: 'allievo.consegna'}, percorso: '👤 La mia area → Consegna il lavoro',
       campi: [['Lavoro', 'Sistema integrato'], ['Esercizio', 'Sistema integrato — vendite, resi, acconti e redditività']], nota: 'Si può consegnare anche solo alla fine di febbraio: il report di gennaio legge i numeri al 31/01.'},
      // ═══ FEBBRAIO — costi del prodotto ═══
      {g: 'Febbraio — costo standard', data: '', titolo: 'Febbraio: dal costo standard al costo effettivo', dove: {ep: C + 'scheda'}, percorso: 'Sistema integrato → Costi del prodotto → Scheda di calcolo',
       campi: [['Il problema', 'il costo standard di gennaio (31,40 la TR-STD) conteneva solo ferro e ore'], ['Febbraio', 'nuovi standard con i sovraccosti, tre ordini di produzione, il ferro pagato più dello standard'],
               ['Alla fine', 'il Material Ledger calcola il costo effettivo e lo porta nel venduto e nel CO-PA']],
       nota: 'Se non hai fatto gennaio: Dati di base → Avvio del sistema → «Carica la situazione di fine gennaio».'},
      {g: 'Febbraio — costo standard', data: '01/02/2027', titolo: 'KZZ2: scheda di calcolo e sovraccosti', dove: {ep: C + 'scheda'}, percorso: 'Costi del prodotto → Scheda di calcolo (KZS2 · KZZ2)',
       campi: [['Sovraccosto materiale', '5 %'], ['Sovraccosto di produzione', '10 %'], ['Tariffa', '28 €/h'], ['Lotto di calcolo', '300 pz']], attesa: 'Nessuna scrittura: anagrafica del controllo di gestione.',
       fatto: function (h) { return !!((h.S.costing || {}).scheda || {}).confermata; }},
      ck('TR-STD', 'ferro 2.280 · sovr. mat. 114 · lavorazione 7.140 (255 h) · attrezzaggio 84 · sovr. prod. 722,40 = 10.340,40 / 300 = 34,47 €/pz (era 31,40)'),
      ck('TR-ALTA', '2.850 · 142,50 · 7.980 (285 h) · 84 · 806,40 = 11.862,90 / 300 = 39,54 €/pz (era 36,10)'),
      ck('TR-PED', '2.565 · 128,25 · 6.300 (225 h) · 84 · 638,40 = 9.715,65 / 300 = 32,39 €/pz (era 29,55)'),
      {g: 'Febbraio — costo standard', data: '01/02/2027', titolo: 'CK24: marca e rilascia i nuovi standard', dove: {ep: C + 'calcolo'}, percorso: 'Costi del prodotto → Calcolo del costo (CK24)',
       campi: [['1', 'Marca tutte le stime calcolate'], ['2', 'Rilascia con data 01/02/2027']],
       attesa: 'Rivalutazione del magazzino: TR-STD 70 × 3,07 = 214,90 · TR-ALTA 50 × 3,44 = 172 · TR-PED 100 × 2,84 = 284 → D 13 / A 64 670,90',
       fatto: function (h) { return ((h.S.costing || {}).rilasci || []).filter(function (r) { return r.data >= '2027-02-01'; }).length >= 3; }},
      {g: 'Febbraio — acquisti', data: '02/02/2027', titolo: 'ME21N: ordine d\'acquisto di 9.000 kg di ferro', dove: {ep: A + 'ordini'}, percorso: 'Sistema integrato → Acquisti → Ordini d\'acquisto (ME21N)',
       campi: [['Fornitore', 'F100 Acciaierie Umbre'], ['Materiale', 'FERRO'], ['Quantità', '9000'], ['Prezzo', '1,00'], ['Data', '02/02/2027']], attesa: 'Nessuna scrittura. Lo standard del ferro è 0,95: si paga 5 centesimi in più al kg. Poi, nella stessa pagina, riquadro «Conferma d’ordine del fornitore»: il fornitore deve rispedirti la sua conferma. Scegli l’ordine, scrivi il riferimento (es. CONF-001) e premi «Registra la conferma tornata»: finché non torna, l’ordine resta «⏳ in attesa». Non cambia la contabilità, ma ti dice che il fornitore ha accettato prezzo e quantità.',
       fatto: function (h) { return (h.S.acquisti || []).length > 0; }},
      {g: 'Febbraio — acquisti', data: '03/02/2027', titolo: 'MIGO 101: entrata del ferro', dove: {ep: A + 'entrate'}, percorso: 'Acquisti → Entrata merci (MIGO 101)',
       campi: [['Ordine', 'quello del ferro'], ['Quantità', 'vuoto (tutto)'], ['Data', '03/02/2027']], attesa: 'D 12 Magazzino 8.550 (a standard) · D 63 Differenza prezzo 450 / A 22 WE/RE 9.000',
       fatto: function (h) { return (h.S.acquisti || []).some(function (o) { return o.entrato >= 9000; }); }},
      {g: 'Febbraio — acquisti', data: '05/02/2027', titolo: 'MIRO: fattura del fornitore', dove: {ep: A + 'fatture'}, percorso: 'Acquisti → Fattura fornitore (MIRO)',
       campi: [['Ordine', 'quello del ferro'], ['Numero fattura', 'FT 245/2027'], ['Prezzo', 'vuoto (come l\'ordine)'], ['Data', '05/02/2027']], attesa: 'D 22 WE/RE 9.000 · D 14 IVA 1.980 / A 20 Acciaierie Umbre 10.980',
       fatto: function (h) { return (h.S.fattureFornitore || []).length > 0; }},
    ].concat(ordine('TR-STD', 300, 2400, 3, 255, 'il lotto è uguale al lotto di calcolo'), ordine('TR-ALTA', 100, 1000, 3, 95, 'lotto di 100: un terzo del lotto di calcolo'),
             ordine('TR-PED', 300, 2790, 3, 240, '90 kg di sfrido e 15 ore in più'), [
      vendita('C100', 'Beta', 'TR-STD', 300, 'BETA-FEB', 'netto 16.380 · costo standard nuovo 300 × 34,47 = 10.341'),
      vendita('C200', 'Delta', 'TR-ALTA', 120, 'DELTA-FEB', 'PR00 70 × 120 = 8.400 − ZSCA 2% 168 = netto 8.232 · costo 120 × 39,54 = 4.744,80'),
      {g: 'Febbraio — vendite', data: '20/02/2027', titolo: 'Febbraio — VL01N: consegna i due ordini', dove: {ep: V + 'consegne'}, percorso: 'Sistema integrato → Consegne (VL01N)',
       campi: [['Ordini', 'Beta e Delta di febbraio'], ['Data', '20/02/2027']], attesa: 'D 41 / A 13 a standard nuovo: 10.341 e 4.744,80',
       fatto: function (h) { return feb(h).length >= 2 && feb(h).every(function (o) { return o.consegnato >= o.qta; }); }},
      {g: 'Febbraio — vendite', data: '21/02/2027', titolo: 'Febbraio — VF01: fattura le due consegne', dove: {ep: V + 'fatture'}, percorso: 'Sistema integrato → Fatturazione (VF01)',
       campi: [['Consegne', 'le due di febbraio'], ['Data', '21/02/2027']], attesa: 'Beta: D 11 19.983,60 · Delta: D 11 10.043,04',
       fatto: function (h) { return feb(h).length >= 2 && feb(h).every(function (o) { return o.fatturato >= o.qta; }); }},
      {g: 'Febbraio — chiusura', data: '28/02/2027', titolo: 'KGI2: sovraccosti di fine mese', dove: {ep: C + 'chiusura'}, percorso: 'Costi del prodotto → Chiusura degli ordini · 1 Sovraccosti (KGI2)',
       campi: [['Data', '28/02/2027']], attesa: 'D 78 / A 76: TR-STD 836,40 · TR-ALTA 321,90 · TR-PED 812,93 (5% del ferro + 10% delle attività effettive)',
       fatto: function (h) { return (h.S.produzione || []).some(function (o) { return o.eventi.some(function (e) { return e.tipo === 'KGI2'; }); }); }},
      {g: 'Febbraio — chiusura', data: '28/02/2027', titolo: 'KO88: varianze e liquidazione degli ordini', dove: {ep: C + 'chiusura'}, percorso: 'Chiusura degli ordini · 2 Varianze e liquidazione (KKS2 · KO88)',
       campi: [['Data', '28/02/2027']], attesa: 'D 61 / A 73: TR-STD −0,60 · TR-ALTA 61,90 · TR-PED 550,43 = 611,73',
       fatto: function (h) { var p = (h.S.produzione || []).filter(function (o) { return !o.data || o.data < '2027-03-01'; }); return p.length >= 3 && p.every(function (o) { return o.liquidazione; }); }},
      {g: 'Febbraio — chiusura', data: '', titolo: 'KKS2: leggi le categorie di varianza', dove: {ep: C + 'chiusura'}, percorso: 'Chiusura degli ordini · schede degli ordini',
       campi: [['TR-STD (300)', 'solo prezzo dell\'output −0,60: lo standard 34,47 arrotonda 34,468'], ['TR-ALTA (100)', 'varianza di LOTTO 61,60: attrezzaggio 84 + 10% su 100 pz invece di 300 · output 0,30'],
               ['TR-PED (300)', 'quantità ferro 85,50 · ore 420 · sovraccosti 46,28 · output −1,35']], nota: 'Stessa efficienza, lotto più piccolo: la TR-ALTA costa 0,62 €/pz in più. Spunta quando hai spiegato le tre schede.'},
      {g: 'Febbraio — Material Ledger', data: '28/02/2027', titolo: 'CKMLCP: chiusura del Material Ledger', dove: {ep: C + 'ml'}, percorso: 'Costi del prodotto → Material Ledger (CKM3 · CKMLCP)',
       campi: [['Periodo', '2027-02'], ['Data', '28/02/2027']],
       attesa: 'Ferro: 450 di differenze → 309,50 sul consumato (sale sui tre ordini) e 140,50 sulla rimanenza. Prezzi effettivi: TR-STD 34,79 · TR-ALTA 40,29 · TR-PED 34,11. Scrittura: D 12 140,50 · D 13 734,90 · D 42 186,33 / A 63 450 · A 61 611,73',
       fatto: function (h) { return (((h.S.costing || {}).ml) || []).some(function (c) { return c.periodo === '2027-02'; }); }},
      {g: 'Febbraio — analisi', data: '', titolo: 'KE30: margine di febbraio a costo effettivo', dove: {ep: K + 'ke30'}, percorso: 'Sistema integrato → Redditività per segmento (KE30) · periodo 2027-02',
       campi: [['Beta', 'MdC I a standard 6.039 − differenze 96,81 = 5.942,19'], ['Delta', '3.487,20 − 89,52 = 3.397,68'], ['Totale febbraio', 'MdC I 9.339,87 · MdC II 8.601,51']],
       nota: 'Le differenze di prezzo arrivano al cliente: è il costo vero del venduto.'},
      {g: 'Febbraio — analisi', data: '', titolo: 'Bilancio di verifica di febbraio', dove: {ep: F + 'bilancio'}, percorso: 'Sistema integrato → Bilancio di verifica (F.08)',
       campi: [['Magazzino ferro (12)', '2.810 = 2.810 kg × 1,00 effettivo'], ['Prodotti finiti (13)', '17.290'], ['Conti 61 e 63', 'a zero dopo la chiusura del Material Ledger'], ['Rivalutazione (64)', '670,90']], nota: 'Deve quadrare: Dare = Avere.'},
      {g: 'Fine di febbraio', data: '', titolo: 'Consegna il lavoro al docente', dove: {ep: 'allievo.consegna'}, percorso: '👤 La mia area → Consegna il lavoro',
       campi: [['Lavoro', 'Sistema integrato'], ['Esercizio', 'Sistema integrato — costi del prodotto e Material Ledger']]},
      // ═══ MARZO — magazzino a ubicazioni (WMS) e inventari fisici e contabili (UF 9) ═══
      {g: 'Marzo — il magazzino a ubicazioni', data: '', titolo: 'Marzo: il magazzino a ubicazioni e l\'inventario', dove: {ep: M + 'struttura'}, percorso: 'Sistema integrato → Magazzino (WMS) → Struttura e attivazione',
       campi: [['Fino a febbraio', 'la contabilità di magazzino sa QUANTO c\'è, non DOVE'], ['Da marzo', 'magazzino W100: ubicazioni, unità di carico, compiti, pistola RF'], ['Poi', 'inventario a rotazione: conta cieca, riconta, differenze, registrazione']],
       nota: 'Se non hai fatto gennaio e febbraio: Struttura e attivazione → «Carica la situazione di fine febbraio».'},
      {g: 'Marzo — il magazzino a ubicazioni', data: '01/03/2027', titolo: 'Attiva il magazzino W100', dove: {ep: M + 'struttura'}, percorso: 'Magazzino → Struttura e attivazione',
       campi: [['Data di attivazione', '01/03/2027']], attesa: '41 ubicazioni (con la quarantena Q-ZONE) · 14 unità di carico dal carico iniziale: TR-STD 50 + 20 · TR-ALTA 30 · TR-PED 8 pallet da 50 · ferro 1.000 + 1.000 + 810 kg. Nessuna scrittura.',
       fatto: function (h) { return !!(h.S.wm && h.S.wm.attivo); }},
      {g: 'Marzo — il magazzino a ubicazioni', data: '', titolo: 'Mappa: guarda dove sono le giacenze', dove: {ep: M + 'mappa'}, percorso: 'Magazzino → Mappa delle ubicazioni',
       campi: [['Scaffali 001', 'corsia-campata-livello, un pallet per ubicazione'], ['Catasta 002', 'F-01 … F-06, due fasci ciascuna'], ['Tocca 01-01-2', 'quanto: 20 TR-STD, UdC 1000002, data di entrata']], nota: 'Spunta quando hai spiegato quanto, ubicazione e unità di carico.'},
      {g: 'Marzo — il magazzino a ubicazioni', data: '', titolo: 'Stampa le etichette delle ubicazioni', dove: {ep: M + 'etichette'}, percorso: 'Magazzino → Etichette',
       campi: [['Code 128', 'per la pistola'], ['QR', 'per la fotocamera dello smartphone']], nota: 'Facoltativo: attaccale agli scaffali (o a scatole) per provare la pistola RF dal vero.'},
      {g: 'Marzo — entrata a magazzino', data: '02/03/2027', titolo: 'ME21N: 5.000 kg di ferro a 0,98', dove: {ep: A + 'ordini'}, percorso: 'Sistema integrato → Acquisti → Ordini d\'acquisto',
       campi: [['Fornitore', 'F100'], ['Materiale', 'FERRO'], ['Quantità', '5000'], ['Prezzo', '0,98'], ['Data', '02/03/2027']], fatto: function (h) { return (h.S.acquisti || []).length >= 2; }},
      {g: 'Marzo — entrata a magazzino', data: '03/03/2027', titolo: 'MIGO 101: entrata del ferro in zona di ricevimento', dove: {ep: A + 'entrate'}, percorso: 'Acquisti → Entrata merci',
       campi: [['Ordine', 'quello di marzo'], ['Data', '03/03/2027']], attesa: 'D 12 4.750 · D 63 150 / A 22 4.900. Nel WMS: 5 fasci da 1.000 kg in GR-ZONE e 5 compiti di messa a posto (F-02, F-03, F-03, F-04, F-04: aggiunta a scorta esistente).',
       fatto: function (h) { return (h.S.acquisti || []).length >= 2 && h.S.acquisti[1].entrato >= 5000; }},
      {g: 'Marzo — entrata a magazzino', data: '03/03/2027', titolo: 'RF: metti a posto i 5 fasci di ferro', dove: {ep: M + 'rf'}, percorso: 'Magazzino → Pistola RF → Compiti',
       campi: [['1', 'leggi l\'ubicazione di origine GR-ZONE'], ['2', 'leggi l\'unità di carico'], ['3', 'leggi l\'ubicazione di destinazione proposta'], ['Risorsa', 'MAG01 Marco · data 03/03/2027']],
       attesa: 'Ogni conferma sposta il quanto dalla GR-ZONE alla catasta. Nessuna scrittura contabile.',
       fatto: function (h) { var t = ((h.S.wm || {}).compiti || []).filter(function (x) { return x.tipo === 'PUTAWAY'; }); return t.length >= 5 && t.every(function (x) { return x.stato === 'confermato'; }); }},
      {g: 'Marzo — entrata a magazzino', data: '', titolo: 'Prova l\'errore: leggi l\'ubicazione sbagliata', dove: {ep: M + 'rf'}, percorso: 'Pistola RF', campi: [['Prova', 'su un compito leggi un\'altra ubicazione']],
       nota: 'La pistola rifiuta la conferma: è il controllo che evita la merce «persa» nel magazzino. Spunta a mano.'},
      {g: 'Marzo — inventario (UF 9)', data: '', titolo: 'ABC: classifica i materiali', dove: {ep: I + 'abc'}, percorso: 'Sistema integrato → Inventari → Classificazione ABC',
       campi: [['A', 'TR-STD 52% · TR-ALTA (74% cumulato): conta mensile'], ['B', 'TR-PED (88%): trimestrale'], ['C', 'FERRO: annuale']], nota: 'Spunta quando hai spiegato Pareto e frequenze.'},
      {g: 'Marzo — inventario (UF 9)', data: '10/03/2027', titolo: 'Crea il documento d\'inventario a rotazione (classe A)', dove: {ep: I + 'documenti'}, percorso: 'Inventari → Documenti d\'inventario (LI01N)',
       campi: [['Tipo', 'Inventario a rotazione'], ['Selezione', 'A'], ['Tolleranza', '20 €'], ['Data', '10/03/2027']], attesa: '3 posizioni: 01-01-1 TR-STD, 01-01-2 TR-STD, 01-02-1 TR-ALTA',
       fatto: function (h) { return ((h.S.wm || {}).inventari || []).length > 0; }},
      {g: 'Marzo — inventario (UF 9)', data: '10/03/2027', titolo: 'Attiva il documento e stampa la lista di conta', dove: {ep: I + 'documenti'}, percorso: 'Inventari → Documenti · Attiva · poi Lista di conta',
       campi: [['Data di riferimento', '10/03/2027']], attesa: 'Le 3 ubicazioni si bloccano. La lista è «cieca»: niente quantità a sistema.',
       fatto: function (h) { var d = inv(h); return !!d && d.stato !== 'creato'; }},
      {g: 'Marzo — inventario (UF 9)', data: '10/03/2027', titolo: 'Prima conta', dove: {ep: I + 'documenti'}, percorso: 'Inventari → Documenti · Conta (o pistola RF → Inventario)',
       campi: [['01-01-1', '50'], ['01-01-2', '18'], ['01-02-1', '31'], ['Contato da', 'MAG02 Sara']], attesa: '2 posizioni oltre la tolleranza di 20 €: 01-01-2 (−2 × 34,47 = −68,94) e 01-02-1 (+1 × 39,54) → riconta',
       fatto: function (h) { var d = inv(h); return !!d && ['riconta', 'contato', 'chiuso'].indexOf(d.stato) >= 0; }},
      {g: 'Marzo — inventario (UF 9)', data: '11/03/2027', titolo: 'Riconta le posizioni oltre tolleranza', dove: {ep: I + 'documenti'}, percorso: 'Inventari → Documenti · Riconta (LI14)',
       campi: [['01-01-2', '18 (confermato: mancano 2 pezzi)'], ['01-02-1', '30 (la prima conta era sbagliata)'], ['Contato da', 'MAG03 Luca']],
       nota: 'Un altro magazziniere riconta: l\'errore di conta sulla TR-ALTA sparisce, la mancanza sulla TR-STD resta.', fatto: function (h) { var d = inv(h); return !!d && ['contato', 'chiuso'].indexOf(d.stato) >= 0; }},
      {g: 'Marzo — inventario (UF 9)', data: '11/03/2027', titolo: 'LI20: chiudi il documento nel WMS', dove: {ep: I + 'documenti'}, percorso: 'Inventari → Documenti · Chiudi',
       campi: [['Data', '11/03/2027']], attesa: '01-01-2 passa a 18 pezzi; i 2 mancanti vanno nella zona 999. IM e WMS restano uguali (70). Ubicazioni sbloccate.',
       fatto: function (h) { var d = inv(h); return !!d && d.stato === 'chiuso'; }},
      {g: 'Marzo — inventario (UF 9)', data: '12/03/2027', titolo: 'LI21: registra le differenze in contabilità', dove: {ep: I + 'differenze'}, percorso: 'Inventari → Differenze inventariali',
       campi: [['Data', '12/03/2027']], attesa: 'Movimento 711 di 2 TR-STD: D 65 Differenze inventariali / A 13 Magazzino 68,94. Giacenza TR-STD 68.',
       fatto: function (h) { return (((h.S.wm || {}).registrazioni) || []).length > 0; }},
      {g: 'Marzo — inventario (UF 9)', data: '', titolo: 'LX23: quadratura IM – WMS', dove: {ep: M + 'monitor'}, percorso: 'Magazzino → Monitor',
       campi: [['TR-STD', '68 = 68'], ['FERRO', '7.810 = 7.810'], ['999', 'vuota']], nota: 'Spunta quando hai spiegato perché contabilità e magazzino devono sempre quadrare.'},
      {g: 'Marzo — inventario (UF 9)', data: '', titolo: 'Valorizzazione delle rimanenze: FIFO, LIFO, costo medio', dove: {ep: I + 'valorizzazione'}, percorso: 'Inventari → Valorizzazione delle rimanenze',
       campi: [['Esempio da manuale', 'FIFO 1.660 · LIFO 1.360 · CMP 1.560 · standard 1.430'], ['Ferro del sistema', '7.810 kg: FIFO = LIFO = CMP 7.710 (tutto il consumo è avvenuto prima del secondo acquisto) · standard 7.419,50']], nota: 'Spunta quando hai confrontato i metodi (art. 2426 c.c., OIC 13).'},
      {g: 'Fine di marzo', data: '', titolo: 'Consegna il lavoro di marzo al docente', dove: {ep: 'allievo.consegna'}, percorso: '👤 La mia area → Consegna il lavoro',
       campi: [['Lavoro', 'Sistema integrato'], ['Esercizio', 'Sistema integrato — magazzino WMS e inventario']]},
      // ═══ APRILE — spedizione (UF 10) ═══
      {g: 'Aprile — spedizione (UF 10)', data: '', titolo: 'Aprile: la spedizione dal magazzino al cliente', dove: {ep: X + 'monitor'}, percorso: 'Sistema integrato → Spedizione → Monitor delle consegne in uscita',
       campi: [['Due ordini', 'Comune di Gamma 250 TR-PED · Edil Sigma 60 TR-STD'], ['Il percorso', 'consegna → prelievo con la pistola → imballo con SSCC → camion → carico → uscita merci e DDT → fattura'], ['Un imprevisto', 'su un pallet mancano 2 transenne']],
       nota: 'Se non hai fatto i mesi precedenti: Magazzino → Struttura → «Carica la situazione di fine febbraio», poi rifai marzo, oppure usa la lezione «Spedisci senza sapere cosa sale sul camion?».'},
      {g: 'Aprile — ordini e consegne', data: '05/04/2027', titolo: 'Aprile — VA01: Comune di Gamma 250 TR-PED', dove: {ep: V + 'ordini'}, percorso: 'Sistema integrato → Ordini cliente',
       campi: [['Committente', 'C300'], ['Materiale', 'TR-PED'], ['Quantità', '250'], ['Riferimento', 'GAMMA-APR'], ['Data', '05/04/2027']], attesa: '13.750 − ZSCA 2% 275 − K007 3% 412,50 = netto 13.062,50',
       fatto: function (h) { return aprO(h, 'C300'); }},
      {g: 'Aprile — ordini e consegne', data: '05/04/2027', titolo: 'Aprile — VA01: Edil Sigma 60 TR-STD', dove: {ep: V + 'ordini'}, percorso: 'Sistema integrato → Ordini cliente',
       campi: [['Committente', 'C400'], ['Materiale', 'TR-STD'], ['Quantità', '60'], ['Riferimento', 'SIGMA-APR'], ['Data', '05/04/2027']], attesa: '3.600 + trasporto Lazio 90 = netto 3.690', fatto: function (h) { return aprO(h, 'C400'); }},
      {g: 'Aprile — ordini e consegne', data: '06/04/2027', titolo: 'Aprile — VL01N: crea le due consegne', dove: {ep: V + 'consegne'}, percorso: 'Sistema integrato → Consegne (VL01N)',
       campi: [['Ordini', 'i due di aprile'], ['Data', '06/04/2027']], attesa: 'Nessuna uscita merci: il WMS crea 7 compiti di prelievo FIFO verso GI-ZONE (5 pallet di TR-PED, 50 + 10 TR-STD).',
       fatto: function (h) { return aprC(h, 'C300') && aprC(h, 'C400'); }},
      {g: 'Aprile — prelievo', data: '', titolo: 'Lista di prelievo: stampala', dove: {ep: X + 'prelievo'}, percorso: 'Spedizione → Lista di prelievo', campi: [['Ordine delle ubicazioni', 'FIFO: prima i pallet entrati prima']], nota: 'Facoltativo: chi non ha la pistola preleva con la lista e conferma da scrivania.'},
      {g: 'Aprile — prelievo', data: '07/04/2027', titolo: 'RF: preleva la consegna del Comune di Gamma', dove: {ep: M + 'rf'}, percorso: 'Magazzino → Pistola RF → Compiti',
       campi: [['Risorsa', 'MAG02 Sara'], ['5 compiti', '01-02-2 · 01-03-1 · 01-03-2 · 01-04-1 · 01-04-2 → GI-ZONE'], ['In 01-03-2', 'trovi solo 48 pezzi: scrivi 48 nella quantità'], ['Poi', 'il sistema crea un compito per i 2 mancanti da 01-05-1: prelevali']],
       attesa: 'I 2 pezzi mancanti vanno nella zona 999; prelevati 250.', fatto: function (h) { return prelevato(h, 'C300'); }},
      {g: 'Aprile — prelievo', data: '07/04/2027', titolo: 'RF: preleva la consegna di Edil Sigma', dove: {ep: M + 'rf'}, percorso: 'Pistola RF → Compiti',
       campi: [['Risorsa', 'MAG03 Luca'], ['Compiti', '01-01-1 (50) · 01-01-2 (10 dei 18)']], fatto: function (h) { return prelevato(h, 'C400'); }},
      {g: 'Aprile — imballo', data: '07/04/2027', titolo: 'Imballo: 5 pallet per il Comune di Gamma', dove: {ep: X + 'imballo'}, percorso: 'Spedizione → Imballo e etichette SSCC',
       campi: [['Consegna', 'quella del Comune di Gamma'], ['Imballo', 'Pallet EUR 120×80'], ['Pezzi per collo', 'vuoto (50)']], attesa: '5 colli × (50 × 9 kg + 25 di tara) = 2.375 kg lordi', fatto: function (h) { return imballato(h, 'C300'); }},
      {g: 'Aprile — imballo', data: '07/04/2027', titolo: 'Imballo: 2 pallet per Edil Sigma', dove: {ep: X + 'imballo'}, percorso: 'Spedizione → Imballo',
       campi: [['Consegna', 'quella di Edil Sigma'], ['Imballo', 'Pallet EUR']], attesa: '2 colli: 50 pz 625 kg · 10 pz 145 kg', fatto: function (h) { return imballato(h, 'C400'); }},
      {g: 'Aprile — imballo', data: '', titolo: 'Stampa le etichette SSCC', dove: {ep: X + 'imballo'}, percorso: 'Imballo · Stampa le etichette', campi: [['SSCC', '18 cifre, GS1-128 «(00)»'], ['Sull\'etichetta', 'destinatario, pezzi, peso, collo n di m']], nota: 'Spunta a mano.'},
      {g: 'Aprile — carico', data: '08/04/2027', titolo: 'VT01N: un camion per le due consegne', dove: {ep: X + 'trasporti'}, percorso: 'Spedizione → Trasporti e carico',
       campi: [['Consegne', 'le due di aprile'], ['Vettore', 'V10 Trasporti Toscani'], ['Targa', 'FI 123 AB'], ['Autista', 'Paolo Bini'], ['Porto', 'franco'], ['Data', '08/04/2027']],
       attesa: 'Un trasporto, un giro: Umbria e Lazio. Due destinatari = due DDT.', fatto: function (h) { return ((h.S.sped || {}).trasporti || []).length > 0; }},
      {g: 'Aprile — carico', data: '08/04/2027', titolo: 'RF: carica i 7 colli leggendo gli SSCC', dove: {ep: M + 'rf'}, percorso: 'Pistola RF → Carico',
       campi: [['Per ogni collo', 'leggi l\'SSCC sull\'etichetta'], ['Controllo', 'un collo di un altro camion viene rifiutato']],
       fatto: function (h) { var c = ((h.S.sped || {}).colli || []).filter(function (x) { return x.data <= '2027-04-30'; }); return c.length >= 7 && c.every(function (x) { return x.caricato; }); }},
      {g: 'Aprile — carico', data: '', titolo: 'Prova: leggi un codice che non è un SSCC', dove: {ep: M + 'rf'}, percorso: 'Pistola RF → Carico', campi: [['Prova', 'leggi l\'etichetta di un\'ubicazione invece del collo']], nota: 'La pistola rifiuta: spunta a mano.'},
      {g: 'Aprile — carico', data: '08/04/2027', titolo: 'Partenza: uscita merci del trasporto', dove: {ep: X + 'trasporti'}, percorso: 'Spedizione → Trasporti · Fine carico e uscita merci',
       campi: [['Trasporto', 'quello di oggi'], ['Data', '08/04/2027']], attesa: 'Uscita merci 601 per le due consegne: D 41 / A 13 8.097,50 (TR-PED) e 2.068,20 (TR-STD). DDT n. 1 e 2.',
       fatto: function (h) { return ((h.S.sped || {}).trasporti || []).some(function (t) { return t.partenza; }); }},
      {g: 'Aprile — documenti', data: '', titolo: 'Stampa i due DDT', dove: {ep: X + 'ddt'}, percorso: 'Spedizione → Documento di trasporto',
       campi: [['DDT 1', 'Comune di Gamma · 250 pz · 5 colli · 2.375 kg'], ['DDT 2', 'Edil Sigma · 60 pz · 2 colli · 770 kg']], nota: 'Firma del conducente alla partenza. Spunta a mano.'},
      {g: 'Aprile — documenti', data: '09/04/2027', titolo: 'Aprile — VF01: fattura le due consegne', dove: {ep: V + 'fatture'}, percorso: 'Sistema integrato → Fatturazione',
       campi: [['Consegne', 'le due di aprile'], ['Data', '09/04/2027']], attesa: 'Gamma 15.936,25 · Sigma 4.501,80', fatto: function (h) { return aprC(h, 'C300') && aprC(h, 'C300').fatturata && aprC(h, 'C400') && aprC(h, 'C400').fatturata; }},
      {g: 'Aprile — documenti', data: '10/04/2027', titolo: 'Registra la differenza di prelievo (2 TR-PED)', dove: {ep: I + 'differenze'}, percorso: 'Inventari → Differenze inventariali',
       campi: [['Data', '10/04/2027']], attesa: 'Movimento 711: D 65 / A 13 64,78 (2 × 32,39). Conto 65 a 133,72.', fatto: function (h) { return (((h.S.wm || {}).registrazioni) || []).length >= 2; }},
      {g: 'Aprile — documenti', data: '', titolo: 'Monitor VL06O: tutto in stato C', dove: {ep: X + 'monitor'}, percorso: 'Spedizione → Monitor', campi: [['Le due consegne', 'prelievo C · imballo C · carico C · uscita C · fattura C']], nota: 'Spunta a mano.'},
      {g: 'Fine di aprile', data: '', titolo: 'Consegna il lavoro di aprile al docente', dove: {ep: 'allievo.consegna'}, percorso: '👤 La mia area → Consegna il lavoro',
       campi: [['Lavoro', 'Sistema integrato'], ['Esercizio', 'Sistema integrato — spedizione']]},
      // ═══ MAGGIO — innovazione del magazzino (UF 11) ═══
      {g: 'Maggio — innovazione (UF 11)', data: '', titolo: 'Maggio: innovare il magazzino', dove: {ep: Z + 'kpi'}, percorso: 'Sistema integrato → Innovazione logistica',
       campi: [['Misurare', 'KPI dai dati veri del sistema'], ['Camminare meno', 'slotting e prelievo a ondate'], ['Leggere di più', 'varco RFID al carico']]},
      {g: 'Maggio — innovazione (UF 11)', data: '', titolo: 'KPI di maggio: la fotografia di partenza', dove: {ep: Z + 'kpi'}, percorso: 'Innovazione → KPI di magazzino',
       campi: [['Accuratezza', '66,67 % (3 posizioni, una sbagliata)'], ['Ordini perfetti', '100 %'], ['Metri per riga', '17,25 m (138 m di andata e ritorno su 8 righe)']], nota: 'Annota i numeri: li confronti a fine mese. Spunta a mano.'},
      {g: 'Maggio — slotting', data: '03/05/2027', titolo: 'Slotting: avvicina alla porta gli articoli più prelevati', dove: {ep: Z + 'slotting'}, percorso: 'Innovazione → Slotting ABC',
       campi: [['Data', '03/05/2027'], ['Osservazione giorni', '30'], ['Orizzonte giorni', '90']],
       punti: [
         {t:'campo', sel:'#sl-filtro-data', nome:'Data riferimento', valore:'2027-05-03', serve:'Usa il giorno della decisione per leggere soltanto i prelievi già effettuati.'},
         {t:'campo', sel:'#sl-oss', nome:'Osservazione (giorni)', valore:'30', serve:'Osserva un mese di prelievi effettivi.'},
         {t:'campo', sel:'#sl-ori', nome:'Orizzonte (giorni)', valore:'90', serve:'Valuta il risparmio nei prossimi tre mesi, non soltanto nel prossimo mese.'},
         {t:'pulsante', sel:'#sl-simula', nome:'Ricalcola', serve:'Confronta risparmio stimato e costo della ricollocazione.'},
         {t:'campo', sel:'#sl-data', nome:'Data', valore:'2027-05-03', serve:'Registra la decisione al giorno della simulazione.'},
         {t:'campo', sel:'#sl-osservazione', nome:'Osservazione giorni', valore:'30', serve:'Mantieni lo stesso periodo osservato.'},
         {t:'campo', sel:'#sl-orizzonte', nome:'Orizzonte giorni', valore:'90', serve:'Mantieni lo stesso periodo di investimento.'},
         {t:'pulsante', sel:'[data-prefisso="sl"] [data-azione="sl"]', nome:'Crea i compiti di trasferimento proposti', serve:'Crea la missione solo dopo aver verificato che il beneficio netto sia positivo.', finale:true}
       ],
       attesa: 'Con 30 giorni di osservazione TR-PED e TR-STD sono in classe A, TR-ALTA in C. Su 90 giorni conviene spostare TR-PED da 01-05-2 a 01-01-1: risparmio 2,28 €, costo 1,67 €, beneficio netto 0,61 €. Se la tua situazione è diversa, leggi la proposta effettiva: non forzare movimenti non convenienti.',
       fatto: function (h) { var t=trasf(h); return t.length >= 3 || ((h.S.wm || {}).slottingVerificato === '2027-05-03' && t.some(function(x){return x.creato === '2027-05-03' && x.mat === 'TR-PED' && x.da === '01-05-2' && x.a === '01-01-1';})); }},
      {g: 'Maggio — slotting', data: '03/05/2027', id: 'RF: conferma i 3 trasferimenti di slotting', titolo: 'RF: conferma i trasferimenti di slotting', dove: {ep: M + 'rf'}, percorso: 'Pistola RF → Compiti',
       campi: [['Risorsa', 'MAG01 Marco'], ['Data', '03/05/2027'], ['Compiti', 'Conferma i trasferimenti effettivamente proposti']], attesa: 'La missione creata è confermata; il pallet è nella nuova ubicazione.', fatto: function (h) { var t = trasf(h); return (t.length >= 3 || ((h.S.wm || {}).slottingVerificato === '2027-05-03' && t.some(function(x){return x.creato === '2027-05-03' && x.mat === 'TR-PED' && x.da === '01-05-2' && x.a === '01-01-1';}))) && t.every(function (x) { return x.stato === 'confermato'; }); }},
      {g: 'Maggio — ondate', data: '05/05/2027', titolo: 'Attiva il prelievo a ondate', dove: {ep: Z + 'ondate'}, percorso: 'Innovazione → Prelievo a ondate e cross-docking',
       campi: [['Prelievo a ondate', 'sì'], ['Cross-docking', 'no (per ora)']], fatto: function (h) { return !!(h.S.wm && h.S.wm.ondate); }},
      {g: 'Maggio — ondate', data: '05/05/2027', titolo: 'Maggio — VA01: Beta 120 TR-PED', dove: {ep: V + 'ordini'}, percorso: 'Sistema integrato → Ordini cliente',
       campi: [['Committente', 'C100'], ['Materiale', 'TR-PED'], ['Quantità', '120'], ['Riferimento', 'BETA-MAG'], ['Data', '05/05/2027']], fatto: function (h) { return magO(h, 'C100'); }},
      {g: 'Maggio — ondate', data: '05/05/2027', titolo: 'Maggio — VA01: Delta 20 TR-ALTA', dove: {ep: V + 'ordini'}, percorso: 'Sistema integrato → Ordini cliente',
       campi: [['Committente', 'C200'], ['Materiale', 'TR-ALTA'], ['Quantità', '20'], ['Riferimento', 'DELTA-MAG'], ['Data', '05/05/2027']], fatto: function (h) { return magO(h, 'C200'); }},
      {g: 'Maggio — ondate', data: '06/05/2027', titolo: 'Maggio — VL01N: due consegne in attesa d\'ondata', dove: {ep: V + 'consegne'}, percorso: 'Sistema integrato → Consegne',
       campi: [['Ordini', 'i due di maggio'], ['Data', '06/05/2027']], attesa: 'Nessun compito: le consegne aspettano l\'ondata.', fatto: function (h) { return magC(h).length >= 2; }},
      {g: 'Maggio — ondate', data: '06/05/2027', titolo: 'Rilascia l\'ondata ONDA-1', dove: {ep: Z + 'ondate'}, percorso: 'Innovazione → Rilascia l\'ondata',
       campi: [['Data', '06/05/2027']], attesa: '4 compiti in un giro teorico consolidato: 52 m invece di 64 m con un giro per consegna (−18,75 %). Verifica nella tabella i metri effettivi del tuo giro, distinti dalle missioni del carrello.',
       fatto: function (h) { return ((h.S.wm || {}).ondateRilasciate || []).length > 0; }},
      {g: 'Maggio — ondate', data: '07/05/2027', titolo: 'RF: preleva l\'ondata nell\'ordine del percorso', dove: {ep: M + 'rf'}, percorso: 'Pistola RF → Compiti',
       campi: [['Risorsa', 'MAG04 Giulia'], ['Ordine', '01-01-1 → 01-02-1 → 01-05-1 → 02-01-1: segui sempre la sequenza proposta dalla coda']],
       fatto: function (h) { var t = ((h.S.wm || {}).compiti || []).filter(function (x) { return x.ondata; }); return t.length >= 4 && t.every(function (x) { return x.stato === 'confermato'; }); }},
      {g: 'Maggio — carico RFID', data: '07/05/2027', titolo: 'Maggio — imballo delle due consegne', dove: {ep: X + 'imballo'}, percorso: 'Spedizione → Imballo',
       campi: [['Beta', '3 colli: 50 · 50 · 20'], ['Delta', '1 collo da 20']], fatto: function (h) { var c = magC(h); return c.length >= 2 && c.every(function (k) { return ((h.S.sped || {}).colli || []).some(function (x) { return x.consegna === k.numero; }); }); }},
      {g: 'Maggio — carico RFID', data: '08/05/2027', titolo: 'Maggio — VT01N: un trasporto per l\'ondata', dove: {ep: X + 'trasporti'}, percorso: 'Spedizione → Trasporti',
       campi: [['Consegne', 'le due di maggio'], ['Vettore', 'V20 Corriere Centro Italia'], ['Targa', 'PT 456 CD'], ['Data', '08/05/2027']], fatto: function (h) { return ((h.S.sped || {}).trasporti || []).length >= 2; }},
      {g: 'Maggio — carico RFID', data: '08/05/2027', titolo: 'Varco RFID: carica tutto in un passaggio', dove: {ep: Z + 'rfid'}, percorso: 'Innovazione → Varco RFID',
       campi: [['Trasporto', 'quello di maggio'], ['Data', '08/05/2027']], attesa: '4 tag letti insieme: urn:epc:id:sscc:8012345.3000000008 …',
       fatto: function (h) { return ((h.S.sped || {}).colli || []).some(function (x) { return x.rfid; }); }},
      {g: 'Maggio — carico RFID', data: '08/05/2027', titolo: 'Maggio — partenza e uscita merci', dove: {ep: X + 'trasporti'}, percorso: 'Spedizione → Fine carico e uscita merci',
       campi: [['Trasporto', 'quello di maggio'], ['Data', '08/05/2027']], attesa: 'DDT 3 (Beta) e 4 (Delta).', fatto: function (h) { var t = (h.S.sped || {}).trasporti || []; return t.length >= 2 && !!t[t.length - 1].partenza; }},
      {g: 'Maggio — carico RFID', data: '10/05/2027', titolo: 'Maggio — VF01: fattura le due consegne', dove: {ep: V + 'fatture'}, percorso: 'Sistema integrato → Fatturazione',
       campi: [['Consegne', 'le due di maggio'], ['Data', '10/05/2027']], fatto: function (h) { var c = magC(h); return c.length >= 2 && c.every(function (k) { return k.fatturata; }); }},
      {g: 'Maggio — chiusura', data: '', titolo: 'Cross-docking: come funziona', dove: {ep: Z + 'ondate'}, percorso: 'Innovazione → Prelievo a ondate e cross-docking',
       campi: [['Con il cross-docking attivo', 'se una consegna trova merce in zona di ricevimento, il sistema annulla la messa a posto e la porta subito in spedizione']], nota: 'Spunta quando l\'hai spiegato.'},
      {g: 'Maggio — chiusura', data: '', titolo: 'KPI di fine maggio: confronta', dove: {ep: Z + 'kpi'}, percorso: 'Innovazione → KPI', campi: [['Metri per riga', 'confrontali con i dati di inizio del mese; un insieme diverso di prelievi può cambiare la media'], ['Produttività', 'compiti per risorsa']], nota: 'Spunta a mano.'},
      {g: 'Fine di maggio', data: '', titolo: 'Consegna il lavoro di maggio al docente', dove: {ep: 'allievo.consegna'}, percorso: '👤 La mia area → Consegna il lavoro',
       campi: [['Lavoro', 'Sistema integrato'], ['Esercizio', 'Sistema integrato — innovazione del magazzino']]},
      // ═══ GIUGNO — tesoreria e paghe · LUGLIO — valute ═══
      {g: 'Giugno — tesoreria', data: '', titolo: 'Giugno: tesoreria e paghe', dove: {ep: T + 'posizione'}, percorso: 'Sistema integrato → Tesoreria',
       campi: [['Tesoreria', 'quanta cassa, chi deve pagare, chi pagare, che cosa dice la banca'], ['Paghe', 'tre dipendenti, il cedolino, la contabilità, gli stipendi'], ['Luglio', 'un cliente e un fornitore in dollari']]},
      {g: 'Giugno — tesoreria', data: '01/06/2027', titolo: 'Posizione di cassa e previsione', dove: {ep: T + 'posizione'}, percorso: 'Tesoreria → Posizione di cassa e previsione',
       campi: [['Previsione dal', '01/06/2027'], ['Banca', '68.653,80'], ['Crediti scaduti', '70.497,70 da sollecitare'], ['Debiti scaduti', '10.980 (Acciaierie Umbre, scaduta il 6 aprile)']], nota: 'Spunta a mano.'},
      {g: 'Giugno — tesoreria', data: '01/06/2027', titolo: 'Partite aperte e anzianità dei crediti', dove: {ep: T + 'partite'}, percorso: 'Tesoreria → Partite aperte e scadenze',
       campi: [['Beta', '18.651,36 (fattura di gennaio meno il reso) + 19.983,60 + 7.488,36'], ['Edil Sigma', '4.934,90 scaduta da febbraio']], nota: 'Spunta a mano.'},
      {g: 'Giugno — tesoreria', data: '07/06/2027', titolo: 'F110: paga il fornitore scaduto', dove: {ep: T + 'pagamenti'}, percorso: 'Tesoreria → Pagamenti automatici',
       campi: [['Data di esecuzione', '07/06/2027']], attesa: 'Distinta F110-001: D 20 Acciaierie Umbre / A 18 Banca c/transito 10.980. File SEPA pain.001 con l\'IBAN del fornitore.',
       fatto: function (h) { return (((h.S.tes || {}).pagamenti) || []).length > 0; }},
      {g: 'Giugno — tesoreria', data: '15/06/2027', titolo: 'Carica l\'estratto conto di giugno', dove: {ep: T + 'estratti'}, percorso: 'Tesoreria → Estratto conto elettronico',
       campi: [['Movimenti', 'pulsante «Usa l\'estratto di esempio di giugno»'], ['Data', '15/06/2027']], fatto: function (h) { return (((h.S.tes || {}).estratti) || []).length > 0; }},
      {g: 'Giugno — tesoreria', data: '15/06/2027', titolo: 'Abbinamento automatico dell\'estratto', dove: {ep: T + 'estratti'}, percorso: 'Estratto conto · Abbina e registra',
       campi: [['Regole', 'distinta F110 · riferimento fattura · importo univoco · parole chiave']], attesa: '6 righe su 7 registrate da sole; resta il bonifico di Edil Sigma da 4.800.',
       fatto: function (h) { var e = (((h.S.tes || {}).estratti) || [])[0]; return !!e && e.righe.filter(function (x) { return x.stato === 'abbinata in automatico'; }).length >= 6; }},
      {g: 'Giugno — tesoreria', data: '15/06/2027', titolo: 'FEBAN: registra a mano il bonifico di Edil Sigma', dove: {ep: T + 'estratti'}, percorso: 'Estratto conto · Abbinamento manuale',
       campi: [['Riga', '5 · BONIFICO EDIL SIGMA · 4.800'], ['Cliente', 'C400 Edil Sigma'], ['Fattura', 'vuoto (in conto: chiude le più vecchie)']], attesa: 'D 10 / A 11 Sigma 4.800: la fattura di gennaio resta aperta per 134,90.',
       fatto: function (h) { var e = (((h.S.tes || {}).estratti) || [])[0]; return !!e && e.righe.every(function (x) { return x.contabile; }); }},
      {g: 'Giugno — tesoreria', data: '', titolo: 'Riconciliazione: estratto e conto banca quadrano', dove: {ep: T + 'estratti'}, percorso: 'Estratto conto · Riconciliazione', campi: [['Saldo', '103.535,81 = 103.535,81'], ['Conto 18', 'a zero: la distinta è stata addebitata']], nota: 'Spunta a mano.'},
      {g: 'Giugno — paghe', data: '30/06/2027', titolo: 'Presenze di giugno: 8 ore di straordinario a Marco Rossi', dove: {ep: Y + 'cedolino'}, percorso: 'Sistema integrato → Paghe → Presenze e cedolino',
       campi: [['Dipendente', '00001 Marco Rossi'], ['Periodo', '2027-06'], ['Straordinari', '8']], fatto: function (h) { return !!(((h.S.hr || {}).presenze || {})['2027-06/00001']); }},
      {g: 'Giugno — paghe', data: '30/06/2027', titolo: 'Calcola i cedolini di giugno', dove: {ep: Y + 'cedolino'}, percorso: 'Paghe → Calcolo della paga',
       campi: [['Periodo', '2027-06']], attesa: 'Netti 1.786,73 · 1.802,16 · 2.005,66 = 5.594,55 · costo azienda 9.792,99',
       fatto: function (h) { return (((h.S.hr || {}).cedolini) || []).filter(function (c) { return c.periodo === '2027-06'; }).length >= 3; }},
      {g: 'Giugno — paghe', data: '', titolo: 'Stampa il cedolino di Marco Rossi', dove: {ep: Y + 'cedolino'}, percorso: 'Paghe → Cedolino · Stampa', campi: [['Lordo', '2.221,39 (con 121,39 di straordinario)'], ['Netto', '1.786,73']], nota: 'Spunta a mano.'},
      {g: 'Giugno — paghe', data: '30/06/2027', titolo: 'Registra la paga in contabilità', dove: {ep: Y + 'contabilita'}, percorso: 'Paghe → Registrazione, stipendi e F24 · 1',
       campi: [['Periodo', '2027-06'], ['Data', '30/06/2027']], attesa: 'D 80 7.071,39 · D 81 2.197,79 · D 82 523,81 per centro di costo / A 27 5.594,55 · A 28 2.776,95 · A 24 106,07 · A 29 826,97 · A 31 488,45',
       fatto: function (h) { return (((h.S.hr || {}).registrati) || []).some(function (x) { return x.periodo === '2027-06'; }); }},
      {g: 'Giugno — paghe', data: '30/06/2027', titolo: 'Paga gli stipendi di giugno', dove: {ep: Y + 'contabilita'}, percorso: 'Paghe → 2 · Pagamento degli stipendi',
       campi: [['Periodo', '2027-06'], ['Data', '30/06/2027']], attesa: 'D 27 / A 10 5.594,55', fatto: function (h) { return (((h.S.hr || {}).registrati) || []).some(function (x) { return x.periodo === '2027-06' && x.pagato; }); }},
      {g: 'Luglio — valute', data: '', titolo: 'Luglio: le valute', dove: {ep: W + 'tassi'}, percorso: 'Sistema integrato → Valute estere',
       campi: [['Cliente', 'C500 Zeta Barriers Inc. (USA)'], ['Fornitore', 'F200 Gamma Steel Engineering LLC (USA)'], ['Valuta', 'USD']]},
      {g: 'Luglio — valute', data: '01/07/2027', titolo: 'OB08: inserisci i tassi del dollaro', dove: {ep: W + 'tassi'}, percorso: 'Valute → Tassi di cambio',
       campi: [['01/07/2027', '1,10'], ['20/07/2027', '1,08'], ['25/07/2027', '1,09'], ['31/07/2027', '1,12']], fatto: function (h) { return (((h.S.fx || {}).tassi) || []).length >= 4; }},
      {g: 'Luglio — valute', data: '01/07/2027', titolo: 'FB70: fattura 22.000 USD a Zeta Barriers', dove: {ep: W + 'documenti'}, percorso: 'Valute → Fatture in valuta · cliente',
       campi: [['Cliente', 'C500'], ['Importo', '22000'], ['Descrizione', 'progettazione impianto'], ['Data', '01/07/2027']], attesa: 'D 11 / A 44 20.000,00 (22.000 ÷ 1,10). Non soggetta IVA (art. 7-ter).', fatto: function (h) { return fxDoc(h, 'cliente', 22000); }},
      {g: 'Luglio — valute', data: '02/07/2027', titolo: 'FB60: fattura 5.500 USD di Gamma Steel', dove: {ep: W + 'documenti'}, percorso: 'Valute → Fatture in valuta · fornitore',
       campi: [['Fornitore', 'F200'], ['Importo', '5500'], ['Numero fattura', 'INV-7781'], ['Data', '02/07/2027']], attesa: 'D 54 / A 20 5.000,00 · reverse charge D 14 / A 21 1.100', fatto: function (h) { return fxDoc(h, 'fornitore', 5500); }},
      {g: 'Luglio — valute', data: '15/07/2027', titolo: 'FB70: fattura 11.000 USD a Zeta Barriers', dove: {ep: W + 'documenti'}, percorso: 'Valute → Fatture in valuta · cliente',
       campi: [['Cliente', 'C500'], ['Importo', '11000'], ['Descrizione', 'assistenza tecnica'], ['Data', '15/07/2027']], attesa: 'D 11 / A 44 10.000,00', fatto: function (h) { return fxDoc(h, 'cliente', 11000); }},
      {g: 'Luglio — valute', data: '16/07/2027', titolo: 'F24: versa ritenute e contributi di giugno', dove: {ep: Y + 'contabilita'}, percorso: 'Paghe → 3 · Versamento F24',
       campi: [['Periodo', '2027-06'], ['Data', '16/07/2027']], attesa: 'D 29 826,97 · D 28 2.776,95 / A 10 3.603,92', fatto: function (h) { return (((h.S.hr || {}).registrati) || []).some(function (x) { return x.periodo === '2027-06' && x.f24; }); }},
      {g: 'Luglio — valute', data: '20/07/2027', titolo: 'Luglio — F-28: incasso 22.000 USD al cambio 1,08', dove: {ep: W + 'regolazioni'}, percorso: 'Valute → Incassi e pagamenti in valuta',
       campi: [['Partita', 'la fattura da 22.000 USD'], ['Data', '20/07/2027']], attesa: 'D 10 20.370,37 / A 11 20.000 · A 66 utile su cambi 370,37', fatto: function (h) { var d = fxDoc(h, 'cliente', 22000); return !!d && !!d.chiuso; }},
      {g: 'Luglio — valute', data: '25/07/2027', titolo: 'Luglio — F-53: pagamento 5.500 USD al cambio 1,09', dove: {ep: W + 'regolazioni'}, percorso: 'Valute → Incassi e pagamenti in valuta',
       campi: [['Partita', 'la fattura di Gamma Steel'], ['Data', '25/07/2027']], attesa: 'D 20 5.000 · D 67 perdita su cambi 45,87 / A 10 5.045,87', fatto: function (h) { var d = fxDoc(h, 'fornitore', 5500); return !!d && !!d.chiuso; }},
      {g: 'Luglio — valute', data: '31/07/2027', titolo: 'FAGL_FCV: valutazione al 31 luglio', dove: {ep: W + 'valutazione'}, percorso: 'Valute → Valutazione di fine periodo',
       campi: [['Data', '31/07/2027'], ['Storno', 'sì']], attesa: '11.000 USD a 1,12 = 9.821,43: perdita non realizzata 178,57 (D 68 / A 16), stornata il 01/08',
       fatto: function (h) { return (((h.S.fx || {}).valutazioni) || []).length > 0; }},
      {g: 'Luglio — valute', data: '', titolo: 'Utili e perdite su cambi in bilancio', dove: {ep: F + 'bilancio'}, percorso: 'Sistema integrato → Bilancio di verifica',
       campi: [['66 Utili su cambi', '370,37 realizzati'], ['67 Perdite su cambi', '45,87 realizzate'], ['68', 'a zero dopo lo storno del 01/08']], nota: 'Spunta a mano.'},
      {g: 'Fine di luglio', data: '', titolo: 'Consegna il lavoro di giugno e luglio al docente', dove: {ep: 'allievo.consegna'}, percorso: '👤 La mia area → Consegna il lavoro',
       campi: [['Lavoro', 'Sistema integrato'], ['Esercizi', 'tesoreria e paghe · valute']]},
      // ═══ AGOSTO — ruoli, crediti e disponibilità, storni e SdI, richieste d'acquisto, lotti e numeri di serie · DICEMBRE — tredicesima e conguaglio ═══
      {g: 'Agosto — ruoli', data: '', titolo: 'Agosto: ogni transazione al ruolo giusto', dove: {ep: D + 'ruoli'}, percorso: 'Sistema integrato → Dati di base → Ruoli e autorizzazioni',
       campi: [['Chi', 'sempre tu, ma con il «cappello» del ruolo indicato in ogni passo'], ['Se sbagli ruolo', 'il sistema blocca con il messaggio SU53 e dice chi può farlo'], ['Cambio ruolo', 'menu «Stai lavorando come» in cima alla pagina']]},
      {g: 'Agosto — ruoli', data: '02/08/2027', titolo: 'Attiva le autorizzazioni', dove: {ep: D + 'ruoli'}, percorso: 'Ruoli e autorizzazioni · SU01 / PFCG',
       campi: [['Controllo delle autorizzazioni', 'attivo'], ['Ruolo', '💳 Responsabile crediti']], fatto: function (h) { return !!(h.S.auth && h.S.auth.attivo); }},
      {g: 'Agosto — crediti', data: '02/08/2027', titolo: 'FD32: abbassa il fido di Edil Sigma', dove: {ep: V + 'crediti'}, percorso: 'Vendite → Gestione crediti e disponibilità · FD32',
       campi: [['Ruolo', '💳 Responsabile crediti'], ['Cliente', 'C400 Edil Sigma'], ['Fido', '5000'], ['Rischio', 'C — alto']], nota: 'Sigma ha pagato a giugno solo una parte: il responsabile crediti riduce l\'esposizione accettata.',
       fatto: function (h) { return (h.S.clienti.C400 || {}).fido === 5000; }},
      {g: 'Agosto — crediti', data: '02/08/2027', titolo: 'VA01: 20 TR-PED a Edil Sigma — blocco crediti', dove: {ep: V + 'ordini'}, percorso: 'Vendite → Ordini cliente',
       campi: [['Ruolo', '📝 Addetto vendite'], ['Cliente', 'C400'], ['Materiale', 'TR-PED'], ['Quantità', '20'], ['Data', '02/08/2027']],
       attesa: 'Ordine creato ma bloccato: esposizione 6.015,30 € contro un fido di 5.000 (sforamento 1.015,30). La disponibilità c\'è (28 pezzi).',
       fatto: function (h) { return !!agoSigma(h); }},
      {g: 'Agosto — crediti', data: '02/08/2027', titolo: 'Prova a consegnare l\'ordine bloccato', dove: {ep: V + 'consegne'}, percorso: 'Vendite → Consegne',
       campi: [['Ruolo', '🏬 Capo magazzino'], ['Ordine', 'quello di Edil Sigma']], attesa: 'Rifiutato: «serve il rilascio del responsabile crediti (VKM1)». Un ordine bloccato non va in magazzino.', nota: 'Spunta a mano.'},
      {g: 'Agosto — crediti', data: '03/08/2027', titolo: 'VKM1: il responsabile crediti rilascia l\'ordine', dove: {ep: V + 'crediti'}, percorso: 'Gestione crediti · Ordini bloccati (VKM1)',
       campi: [['Ruolo', '💳 Responsabile crediti'], ['Ordine', 'quello di Edil Sigma'], ['Decisione', 'autorizza lo sforamento (solo questo ordine)'], ['Nota', 'acconto promesso'], ['Data', '03/08/2027']],
       attesa: 'Ordine rilasciato; la decisione resta nel registro (chi, quando, perché).', fatto: function (h) { var o = agoSigma(h); return !!o && o.credito && o.credito.stato === 'D'; }},
      {g: 'Agosto — disponibilità', data: '03/08/2027', titolo: 'VA01: 30 TR-ALTA a Delta — conferma parziale', dove: {ep: V + 'ordini'}, percorso: 'Vendite → Ordini cliente',
       campi: [['Ruolo', '📝 Addetto vendite'], ['Cliente', 'C200'], ['Materiale', 'TR-ALTA'], ['Quantità', '30'], ['Data', '03/08/2027']],
       attesa: 'ATP: in giacenza ci sono 10 pezzi → confermati 10 su 30. Gli altri 20 aspettano la produzione.', fatto: function (h) { return !!agoDelta(h); }},
      {g: 'Agosto — produzione', data: '04/08/2027', titolo: 'CO01: 20 TR-ALTA per completare Delta', dove: {ep: P + 'ordini'}, percorso: 'Produzione → Ordini di produzione',
       campi: [['Ruolo', '🏭 Capo reparto produzione'], ['Materiale', 'TR-ALTA'], ['Quantità', '20'], ['Data', '04/08/2027']], fatto: function (h) { return !!agoOP(h); }},
      {g: 'Agosto — produzione', data: '04/08/2027', titolo: 'Approvvigiona la linea: 200 kg di ferro', dove: {ep: M + 'compiti'}, percorso: 'Magazzino → Compiti di magazzino · Approvvigionamento',
       campi: [['Ruolo', '🏭 Capo reparto produzione'], ['Ordine', 'quello delle TR-ALTA'], ['Ferro kg', '200'], ['Data', '04/08/2027']],
       fatto: function (h) { var o = agoOP(h); return !!o && ((h.S.wm || {}).compiti || []).some(function (t) { return t.tipo === 'STAGING' && t.ordine === o.numero; }); }},
      {g: 'Agosto — produzione', data: '04/08/2027', titolo: 'RF: porta il ferro alla linea', dove: {ep: M + 'rf'}, percorso: 'Pistola RF → Compiti',
       campi: [['Ruolo', '👷 Magazziniere'], ['Compito', 'approvvigionamento verso PSA-L1']],
       fatto: function (h) { var o = agoOP(h); return !!o && ((h.S.wm || {}).compiti || []).some(function (t) { return t.tipo === 'STAGING' && t.ordine === o.numero && t.stato === 'confermato'; }); }},
      {g: 'Agosto — produzione', data: '04/08/2027', titolo: '261, CO11N e 101: le 20 transenne alte', dove: {ep: P + 'avanzamento'}, percorso: 'Produzione → Prelievi, conferme, entrate',
       campi: [['Ruolo', '🏭 Capo reparto produzione'], ['261', '200 kg il 04/08'], ['CO11N', 'attrezzaggio 3 h, lavorazione 16 h, il 05/08'], ['101', '20 pz il 05/08']],
       attesa: 'Ogni transenna riceve il suo numero di serie (profilo Z001) e il lotto dell\'ordine di produzione.',
       fatto: function (h) { var o = agoOP(h); return !!o && (o.eventi || []).some(function (e) { return e.tipo === '101'; }); }},
      {g: 'Agosto — produzione', data: '05/08/2027', titolo: 'RF: metti a scaffale le transenne', dove: {ep: M + 'rf'}, percorso: 'Pistola RF → Compiti', campi: [['Ruolo', '👷 Magazziniere']],
       fatto: function (h) { var o = agoOP(h), d = o && (o.eventi || []).filter(function (e) { return e.tipo === '101'; }).map(function (e) { return e.doc; }); return putawayFatti(h, d || []); }},
      {g: 'Agosto — disponibilità', data: '05/08/2027', titolo: 'Conferma automatica: Delta ora ha 30 su 30', dove: {ep: V + 'crediti'}, percorso: 'Gestione crediti e disponibilità · ATP',
       campi: [['Ordine Delta', 'confermati 30 su 30'], ['Perché', 'all\'entrata di produzione il sistema riassegna la disponibilità (V_V2) a chi ha ordinato prima']],
       fatto: function (h) { var o = agoDelta(h); return !!o && o.confermata === 30; }},
      {g: 'Agosto — consegne', data: '06/08/2027', titolo: 'VL01N: consegne di Edil Sigma e di Delta', dove: {ep: V + 'consegne'}, percorso: 'Vendite → Consegne',
       campi: [['Ruolo', '🏬 Capo magazzino'], ['Ordini', 'Edil Sigma e Delta (uno alla volta)'], ['Data', '06/08/2027']], fatto: function (h) { return agoCons(h).length >= 2; }},
      {g: 'Agosto — consegne', data: '06/08/2027', titolo: 'Rilascia l\'ondata e preleva con la pistola', dove: {ep: Z + 'ondate'}, percorso: 'Innovazione → Prelievo a ondate, poi Pistola RF',
       campi: [['Ruolo', '🏬 Capo magazzino (ondata), 👷 Magazziniere (RF)'], ['Data', '06/08/2027']],
       fatto: function (h) { var c = agoCons(h); return c.length >= 2 && ((h.S.wm || {}).compiti || []).filter(function (t) { return c.some(function (k) { return k.numero === t.consegna; }); }).every(function (t) { return t.stato !== 'aperto'; }) && ((h.S.wm || {}).compiti || []).some(function (t) { return c.some(function (k) { return k.numero === t.consegna; }); }); }},
      {g: 'Agosto — consegne', data: '06/08/2027', titolo: 'VL02N: uscita merci delle due consegne', dove: {ep: V + 'consegne'}, percorso: 'Vendite → Consegne · Uscita merci',
       campi: [['Ruolo', '🏬 Capo magazzino'], ['Data', '06/08/2027']], attesa: 'Delta riceve 30 transenne alte: 10 dal lotto di febbraio e 20 da quello di agosto, ognuna col suo numero di serie.',
       fatto: function (h) { var c = agoCons(h); return c.length >= 2 && c.every(function (k) { return !!k.pgi; }); }},
      {g: 'Agosto — storno e SdI', data: '17/08/2027', titolo: 'VF01: fattura Edil Sigma con la data sbagliata', dove: {ep: V + 'fatture'}, percorso: 'Vendite → Fatturazione',
       campi: [['Ruolo', '📝 Addetto vendite'], ['Consegna', 'quella di Edil Sigma'], ['Data', '17/08/2027 (errore voluto: doveva essere 07/08)']],
       fatto: function (h) { return h.S.fatture.some(function (f) { return f.data === '2027-08-17' && f.tipo === 'F2'; }); }},
      {g: 'Agosto — storno e SdI', data: '17/08/2027', titolo: 'VF11: storna la fattura sbagliata (non è ancora allo SdI)', dove: {ep: F + 'storni'}, percorso: 'Contabilità → Storni e annullamenti · VF11',
       campi: [['Ruolo', '📝 Addetto vendite'], ['Fattura', 'quella del 17/08'], ['Data dello storno', '17/08/2027 (la stessa del documento)']],
       attesa: 'Documento di storno S1 con scrittura inversa: il credito verso Sigma, i ricavi, l\'IVA e la CO-PA tornano a zero; la consegna è di nuovo da fatturare.',
       fatto: function (h) { return h.S.fatture.some(function (f) { return f.data === '2027-08-17' && f.tipo === 'F2' && f.stornata; }); }},
      {g: 'Agosto — storno e SdI', data: '07/08/2027', titolo: 'VF01: rifai le fatture di Edil Sigma e di Delta', dove: {ep: V + 'fatture'}, percorso: 'Vendite → Fatturazione',
       campi: [['Ruolo', '📝 Addetto vendite'], ['Consegne', 'Edil Sigma, poi Delta'], ['Data', '07/08/2027']],
       fatto: function (h) { var c = agoCons(h); return c.length >= 2 && c.every(function (k) { return k.fatturata; }); }},
      {g: 'Agosto — storno e SdI', data: '07/08/2027', titolo: 'Trasmetti le due fatture allo SdI', dove: {ep: F + 'sdi'}, percorso: 'Contabilità → Fattura elettronica (SdI)',
       campi: [['Ruolo', '📒 Contabile'], ['Documenti', 'le due fatture del 07/08, una alla volta'], ['Data', '07/08/2027']], attesa: 'Tipo documento TD01, ricevuta di consegna con l\'identificativo SdI. Guarda l\'anteprima XML FatturaPA.',
       fatto: function (h) { var f = agoFatt(h); return f.length >= 2 && f.every(function (x) { return !!x.sdi; }); }},
      {g: 'Agosto — storno e SdI', data: '09/08/2027', titolo: 'Prova a stornare la fattura di Delta', dove: {ep: F + 'storni'}, percorso: 'Storni e annullamenti · VF11',
       campi: [['Ruolo', '📝 Addetto vendite'], ['Fattura', 'quella di Delta']], attesa: 'Rifiutato: è già stata trasmessa allo SdI e per l\'Agenzia delle Entrate esiste. Si corregge con una nota di credito (TD04).', nota: 'Spunta a mano.'},
      {g: 'Agosto — storno e SdI', data: '09/08/2027', titolo: 'VA01 G2: richiesta di nota di credito per Delta', dove: {ep: V + 'resi'}, percorso: 'Vendite → Resi e note di credito · Richiesta G2',
       campi: [['Ruolo', '📝 Addetto vendite'], ['Fattura', 'quella di Delta'], ['Importo', '200'], ['Motivo', '2 transenne graffiate'], ['Data', '09/08/2027']],
       fatto: function (h) { return !!agoG2(h); }},
      {g: 'Agosto — storno e SdI', data: '09/08/2027', titolo: 'Approva la richiesta e emetti la nota di credito', dove: {ep: V + 'resi'}, percorso: 'Resi e note di credito · Approvazione (VA02) e Nota di credito (VF01 G2)',
       campi: [['Approvazione', '💳 Responsabile crediti'], ['Nota di credito', '📝 Addetto vendite, data 09/08/2027']], attesa: 'Nota di credito 200 € + IVA 44 = 244 €: D 40 / D 21 / A 11 Delta.',
       fatto: function (h) { var o = agoG2(h); return !!o && o.accreditato; }},
      {g: 'Agosto — storno e SdI', data: '09/08/2027', titolo: 'Trasmetti la nota di credito allo SdI (TD04)', dove: {ep: F + 'sdi'}, percorso: 'Contabilità → Fattura elettronica (SdI)',
       campi: [['Ruolo', '📒 Contabile'], ['Documento', 'la nota di credito G2'], ['Data', '09/08/2027']],
       fatto: function (h) { return h.S.fatture.some(function (f) { return f.tipo === 'G2' && f.data === '2027-08-09' && f.sdi; }); }},
      {g: 'Agosto — acquisti', data: '10/08/2027', titolo: 'ME51N: richiesta d\'acquisto di 12.000 kg di ferro', dove: {ep: A + 'richieste'}, percorso: 'Acquisti → Richieste d\'acquisto e approvazione',
       campi: [['Ruolo', '🏭 Capo reparto produzione'], ['Materiale', 'FERRO'], ['Quantità', '12000'], ['Serve per il', '20/08/2027'], ['Richiedente', 'Produzione'], ['Data', '10/08/2027']],
       attesa: 'Valore stimato a standard 11.400 €: la richiesta aspetta l\'approvazione.', fatto: function (h) { return !!agoRdA(h); }},
      {g: 'Agosto — acquisti', data: '10/08/2027', titolo: 'ME54N: il responsabile acquisti approva', dove: {ep: A + 'richieste'}, percorso: 'Richieste d\'acquisto · Approvazione',
       campi: [['Ruolo', '✅ Responsabile acquisti (prima prova come capo reparto: SU53)'], ['Decisione', 'approva'], ['Data', '10/08/2027']],
       fatto: function (h) { var r = agoRdA(h); return !!r && r.stato !== 'da approvare'; }},
      {g: 'Agosto — acquisti', data: '11/08/2027', titolo: 'ME21N: ordine con riferimento alla richiesta', dove: {ep: A + 'ordini'}, percorso: 'Acquisti → Ordini d\'acquisto e rilascio',
       campi: [['Ruolo', '🛒 Buyer'], ['Richiesta', 'quella approvata'], ['Fornitore', 'F100'], ['Prezzo', '0,97'], ['Data', '11/08/2027']],
       attesa: 'Ordine di 11.640 € sopra la soglia di 10.000: nasce bloccato.', fatto: function (h) { var r = agoRdA(h); return !!r && !!r.ordine; }},
      {g: 'Agosto — acquisti', data: '11/08/2027', titolo: 'ME29N: rilascia l\'ordine sopra soglia', dove: {ep: A + 'ordini'}, percorso: 'Ordini d\'acquisto · Rilascio',
       campi: [['Ruolo', '✅ Responsabile acquisti'], ['Decisione', 'rilascia'], ['Data', '11/08/2027']],
       fatto: function (h) { var o = agoOA(h); return !!o && o.rilascio && o.rilascio.stato !== 'bloccato'; }},
      {g: 'Agosto — acquisti', data: '16/08/2027', titolo: 'MIGO: prima consegna di 4.000 kg, colata COL-0816', dove: {ep: A + 'entrate'}, percorso: 'WMS → Entrata merci (controllo DDT e danni)',
       campi: [['Ruolo', '🏬 Capo magazzino'], ['Ordine', 'quello rilasciato'], ['Quantità contata', '4000 (consegna parziale)'], ['DDT fornitore', 'AU-0816'], ['Lotto / colata', 'COL-0816'],
         ['Di cui danneggiati', '1000 (un fascio)'], ['Descrizione del danno', 'fascio piegato in scarico'], ['Data', '16/08/2027']],
       attesa: '3.000 kg in zona di ricevimento con i compiti di messa a posto; 1.000 kg in stock bloccato, nell\'area di quarantena Q-ZONE. In contabilità entrano tutti i 4.000 kg (D 12 / A 22).',
       fatto: function (h) { return !!((h.S.lotti || {}).FERRO || {})['COL-0816']; }},
      {g: 'Agosto — acquisti', data: '16/08/2027', titolo: 'RF: metti a catasta il ferro', dove: {ep: M + 'rf'}, percorso: 'Pistola RF → Compiti', campi: [['Ruolo', '👷 Magazziniere']],
       fatto: function (h) { var o = agoOA(h); return !!o && putawayFatti(h, (o.entrate || []).map(function (e) { return e.doc; })); }},
      {g: 'Agosto — merce bloccata', data: '17/08/2027', titolo: 'Quarantena: rottama il fascio piegato', dove: {ep: M + 'bloccato'}, percorso: 'WMS → Merce bloccata e danneggiata · Decisione',
       campi: [['Ruolo', '🏬 Capo magazzino'], ['UdC', 'quella in Q-ZONE (1.000 kg FERRO)'], ['Motivo', 'tubi piegati, non raddrizzabili'], ['Pulsante', 'Rottama (555)'], ['Data', '17/08/2027']],
       attesa: 'Movimento 555: 1.000 kg escono dal magazzino e dal lotto COL-0816; D 69 Rottamazioni / A 12 Magazzino 950 € (a standard 0,95). Il reclamo al fornitore è una pratica a parte.',
       fatto: function (h) { return (((h.S.wm || {}).blocchi) || []).some(function (x) { return x.tipo.indexOf('555') === 0; }); }},
      {g: 'Agosto — merce bloccata', data: '18/08/2027', titolo: 'Pallet urtato: bloccalo e portalo in quarantena', dove: {ep: M + 'bloccato'}, percorso: 'WMS → Merce bloccata e danneggiata · Blocca, poi Pistola RF',
       campi: [['Ruolo', '👷 Magazziniere'], ['UdC', 'il pallet di TR-PED rimasto a scaffale (8 pz)'], ['Motivo', 'pallet urtato dal carrello'], ['Data', '18/08/2027'], ['Poi', 'Pistola RF: conferma il compito verso Q-ZONE']],
       attesa: 'Movimento 344: le 8 TR-PED restano in giacenza ma non sono più disponibili (ATP 0).',
       fatto: function (h) { return (((h.S.wm || {}).blocchi) || []).some(function (x) { return x.tipo.indexOf('344') === 0; }) && !((h.S.wm || {}).compiti || []).some(function (t) { return t.tipo === 'BLOCCO' && t.stato === 'aperto'; }); }},
      {g: 'Agosto — merce bloccata', data: '19/08/2027', titolo: 'Controllo: è integro, sbloccalo e rimettilo a scaffale', dove: {ep: M + 'bloccato'}, percorso: 'WMS → Merce bloccata e danneggiata · Decisione, poi Pistola RF',
       campi: [['Ruolo', '🏬 Capo magazzino (sblocco), 👷 Magazziniere (RF)'], ['Esito', 'controllato: integro'], ['Pulsante', 'Sblocca (343)'], ['Data', '19/08/2027']],
       attesa: 'Movimento 343: le 8 TR-PED tornano disponibili; un compito di messa a posto le riporta a scaffale.',
       fatto: function (h) { return (((h.S.wm || {}).blocchi) || []).some(function (x) { return x.tipo.indexOf('343') === 0; }) && !((h.S.wm || {}).compiti || []).some(function (t) { return t.rif === 'Q-ZONE' && t.stato === 'aperto'; }); }},
      {g: 'Agosto — tracciabilità', data: '', titolo: 'MB56: Delta reclama, risali alle colate', dove: {ep: M + 'lotti'}, percorso: 'Magazzino → Lotti, numeri di serie e tracciabilità',
       campi: [['Consegna', 'quella di Delta del 06/08'], ['Lotti', 'L1000002 (10 pz, febbraio) e L1000004 (20 pz, agosto)'], ['A monte', 'colate del ferro e fornitore']], nota: 'Spunta a mano.'},
      {g: 'Agosto — tracciabilità', data: '', titolo: 'IQ03: la storia di un pezzo', dove: {ep: M + 'lotti'}, percorso: 'Lotti, numeri di serie · Numeri di serie',
       campi: [['Numero di serie', 'SN000291'], ['Stato', 'presso il cliente Delta'], ['Storia', 'entrata 12/02 dall\'ordine 1000002 → uscita 06/08 con la consegna di Delta']], nota: 'Spunta a mano.'},
      {g: 'Dicembre — paghe', data: '31/12/2027', titolo: 'Calcola le paghe da luglio a dicembre', dove: {ep: Y + 'cedolino'}, percorso: 'Paghe → Presenze e cedolino · Calcolo',
       campi: [['Ruolo', '🧾 Addetto paghe'], ['Periodi', '2027-07, 2027-08, 2027-09, 2027-10, 2027-11, 2027-12 (uno dopo l\'altro)']],
       attesa: 'Ogni mese matura ratei di tredicesima, ferie e ROL; a dicembre si paga la tredicesima e si fa il conguaglio IRPEF.',
       fatto: function (h) { return (((h.S.hr || {}).cedolini) || []).filter(function (c) { return c.periodo === '2027-12'; }).length >= 3; }},
      {g: 'Dicembre — paghe', data: '', titolo: 'Il cedolino di dicembre di Marco Rossi', dove: {ep: Y + 'cedolino'}, percorso: 'Paghe → Cedolino · 2027-12',
       campi: [['Tredicesima', '2.100,00 (tassata all\'aliquota marginale)'], ['Conguaglio IRPEF', '4,51 a debito (per gli straordinari di giugno)'], ['Netto', '3.199,26'], ['Ferie residue', 'quelle maturate e non godute passano all\'anno dopo']], nota: 'Spunta a mano.'},
      {g: 'Fine di agosto', data: '', titolo: 'Consegna il lavoro di agosto e dicembre al docente', dove: {ep: 'allievo.consegna'}, percorso: '👤 La mia area → Consegna il lavoro',
       campi: [['Lavoro', 'Sistema integrato'], ['Esercizio', 'Sistema integrato — controlli, correzioni e fine anno']]},
    ]),
  };

  // Le schede affiancate hanno spesso le stesse etichette (cliente, materiale,
  // data): per l'avvio, le condizioni e gli acconti indichiamo il modulo esatto.
  // Non cambiano i titoli, i controlli di completamento o i dati del caso.
  function campo(sel, nome, valore, perche) {
    return {t: 'campo', sel: sel, nome: nome, valore: valore, serve: perche, perche: perche};
  }
  function premi(sel, nome, perche) {
    return {t: 'pulsante', sel: sel, nome: nome, serve: perche};
  }
  function registra(pref, nome) {
    var d = premi('[data-prefisso="' + pref + '"] [data-azione="' + pref + '"]', nome,
      'Premi una volta sola per registrare il documento e controllarne l’esito.');
    d.finale = true;
    return d;
  }
  function dataIso(v) { return v.split('/').reverse().join('-'); }
  function numeroSigma(h) {
    var o = ord(h, 'C400')[0];
    return o && o.numero;
  }
  window.MSA_ESERCIZIO.passi.forEach(function (p) {
    if (p.titolo === 'Avvia il sistema') {
      var scelta = premi('[data-scelta="avviata"]', 'Azienda già avviata',
        'Apri i saldi di apertura pronti: questo esercizio parte da un’azienda già esistente, non dal percorso logistico e non da una nuova costituzione.');
      scelta.fatto = function (h, el) { return !!el && el.classList.contains('att'); };
      p.punti = [
        scelta,
        campo('#av-data', 'Data di avvio (saldi già pronti)', dataIso(p.campi[0][1]), 'È la data di apertura del giornale di questo esercizio.'),
        registra('av', 'Carica saldi pronti (NON caso da zero)')
      ];
    } else if (p.titolo.indexOf('VK11:') === 0 && p.g === 'Dati di base') {
      var c = p.campi, prezzo = c[0][1].indexOf('PR00') === 0;
      p.punti = [
        campo('#vk-tipo', 'Tipo condizione', c[0][1].split(' ')[0], prezzo ? 'Il prezzo speciale sostituisce il prezzo di listino per questo cliente e materiale.' : 'Lo sconto cliente diminuisce il ricavo sulla vendita.'),
        campo('#vk-cliente', 'Cliente', c[1][1].split(' ')[0], 'Scegli il cliente nel riquadro Crea condizione, non nella simulazione dei prezzi.')
      ];
      if (prezzo) p.punti.push(campo('#vk-materiale', 'Materiale', c[2][1], 'Il prezzo speciale vale solo per questo articolo.'));
      p.punti.push(campo('#vk-valore', 'Valore (€ o %)', c[c.length - 1][1], prezzo ? 'Inserisci il prezzo unitario in euro.' : 'Inserisci la percentuale di sconto, non un importo in euro.'));
      p.punti.push(registra('vk', 'Salva condizione'));
    } else if (p.titolo === 'F-37: richiesta di acconto a Edil Sigma') {
      var ordineSigma = campo('#ra-ordine', 'Ordine cliente', '', 'Seleziona l’ordine di Edil Sigma: l’acconto deve essere collegato al documento corretto.');
      ordineSigma.valoreDaStato = numeroSigma;
      p.punti = [
        ordineSigma,
        campo('#ra-importo', 'Acconto (imponibile €)', p.campi[1][1], 'È l’imponibile richiesto, prima dell’IVA. La richiesta non è ancora un incasso.'),
        campo('#ra-data', 'Data', dataIso(p.campi[2][1]), 'Indica la data di emissione della richiesta.'),
        registra('ra', 'Crea richiesta')
      ];
    } else if (p.titolo === "F-29: incasso dell'acconto") {
      var richiesta = campo('#ia-richiesta', 'Richiesta di acconto', '', 'Seleziona la richiesta aperta di Edil Sigma, per registrare l’incasso sul documento già emesso.');
      richiesta.valoreDaStato = function (h) {
        var o = numeroSigma(h);
        var a = (h.S.acconti || []).find(function (x) { return x.ordine === o && !x.pagato; });
        return a && a.numero;
      };
      p.punti = [
        richiesta,
        campo('#ia-data', 'Data incasso', dataIso(p.campi[1][1]), 'È il giorno in cui arriva il denaro in banca e diventa dovuta l’IVA sull’acconto.'),
        registra('ia', 'Registra incasso')
      ];
    }
  });

  // AUDIT 20/12/2026 (tests/audit-luce-ragioneria.js): in questi passi la luce automatica non trovava la casella
  // giusta (righe numerate o descrittive, quattro tassi nello stesso modulo, il ruolo nella barra in alto, due
  // moduli con le stesse etichette nella stessa pagina). Qui indichiamo il modulo esatto. Titoli, controlli di
  // completamento e dati del caso restano quelli di prima.
  function ruolo(v, perche) {
    return {t: 'campo', sel: '#au-barra-ruolo', nome: 'Ruolo («👤 Stai lavorando come», in alto)', testo: v,
      serve: perche || 'Prima scegli il ruolo in alto: l’ERP lascia fare a ogni ruolo solo le sue transazioni (separazione dei compiti).'};
  }
  function leggi(nome, perche) { return {t: 'leggi', nome: nome, serve: perche}; }
  var ESATTI = {
    'CK24: marca e rilascia i nuovi standard': [
      campo('#cr-data', 'Data di rilascio', '2027-02-01', 'Dal 1° febbraio il costo standard nuovo valorizza magazzino e produzione.'),
      premi('[data-prefisso="cr"] [data-azione="marca"]', 'Marca tutte le stime calcolate', 'Prima si «marca»: le stime calcolate diventano candidate a costo standard.'),
      registra('cr', 'Rilascia')],
    'CKMLCP: chiusura del Material Ledger': [
      campo('#cm-periodo', 'Periodo', '2027-02', 'Il mese da chiudere: le differenze di prezzo di febbraio vanno sui materiali e sul venduto.'),
      campo('#cm-data', 'Data', '2027-02-28', 'Ultimo giorno del mese chiuso.'),
      registra('cm', 'Esegui la chiusura')],
    "Crea il documento d'inventario a rotazione (classe A)": [
      campo('#in-tipo', 'Tipo', 'rotazione', 'A rotazione si contano a turno solo alcuni articoli, non tutto il magazzino.'),
      campo('#in-selezione', 'Classe ABC', 'A', 'Si parte dagli articoli di classe A: quelli di valore più alto.'),
      campo('#in-tolleranza', 'Tolleranza di riconta (€)', '20', 'Sotto i 20 € di differenza non si riconta: non conviene.'),
      campo('#in-data', 'Data', '2027-03-10', 'Il giorno della conta.'),
      registra('in', 'Crea documento')],
    'Maggio — imballo delle due consegne': [
      leggi('Una consegna alla volta: Beta in 3 colli (50 · 50 · 20), poi Delta in 1 collo da 20', 'Ogni collo riceve il suo SSCC: è l’etichetta che il trasportatore leggerà.'),
      registra('im', 'Crea i colli (SSCC)')],
    'OB08: inserisci i tassi del dollaro': [campo('#tx-valuta', 'Valuta', 'USD', 'I tassi sono del dollaro USA.')].concat(
      [['2027-07-01', '1,10'], ['2027-07-20', '1,08'], ['2027-07-25', '1,09'], ['2027-07-31', '1,12']].reduce(function (a, r) {
        return a.concat([campo('#tx-data', 'Valido dal', r[0], 'Un tasso per ogni giorno di cui hai bisogno: fatture, incasso e fine mese.'),
          campo('#tx-tasso', '1 EUR = … USD', r[1], '1 euro vale ' + r[1] + ' dollari quel giorno.'),
          premi('[data-prefisso="tx"] [data-azione="tx"]', 'Salva tasso', 'Salva questo tasso, poi inserisci il successivo.')]);
      }, [])),
    'Approvvigiona la linea: 200 kg di ferro': [
      ruolo('🏭 Capo reparto produzione'),
      campo('#sg-kg', 'Ferro kg', '200', 'Il fabbisogno dell’ordine delle transenne alte.'),
      campo('#sg-data', 'Data', '2027-08-04', 'Il giorno in cui la linea deve avere il ferro.'),
      registra('sg', 'Crea compiti (FIFO)')],
    'RF: porta il ferro alla linea': [
      ruolo('👷 Magazziniere', 'La pistola RF la usa il magazziniere.'),
      leggi('Nella pistola apri «📦 Compiti» e conferma il compito di approvvigionamento verso PSA-L1', 'Il ferro si sposta fisicamente solo quando il magazziniere conferma il compito.')],
    '261, CO11N e 101: le 20 transenne alte': [
      ruolo('🏭 Capo reparto produzione'),
      campo('#pr-kg', 'Quantità del componente (ferro kg)', '200', '261: il ferro esce dal magazzino e va sull’ordine di produzione.'),
      campo('#pr-data', 'Data', '2027-08-04', 'Il giorno del prelievo.'),
      registra('pr', 'Registra prelievo'),
      campo('#cf-attrezzaggio', 'Ore di attrezzaggio', '3', 'CO11N: il tempo per preparare la macchina.'),
      campo('#cf-ore', 'Ore di lavorazione', '16', 'Il tempo di lavoro sui pezzi.'),
      campo('#cf-data', 'Data', '2027-08-05', 'Il giorno della conferma.'),
      registra('cf', 'Conferma'),
      campo('#en-qta', 'Pezzi', '20', '101: le transenne finite entrano a magazzino.'),
      campo('#en-data', 'Data', '2027-08-05', 'Il giorno dell’entrata.'),
      registra('en', 'Registra entrata')],
    'Conferma automatica: Delta ora ha 30 su 30': [
      leggi('Ordine di Delta: ora confermati 30 su 30', 'All’entrata di produzione il sistema riassegna la disponibilità (V_V2) a chi ha ordinato prima.')],
    'VA01 G2: richiesta di nota di credito per Delta': [
      ruolo('📝 Addetto vendite'),
      leggi('Fattura di riferimento: quella di Delta (menu «Con riferimento alla fattura» del riquadro abbuono)'),
      campo('#ab-importo', 'Abbuono (imponibile €)', '200', 'Lo sconto riconosciuto a Delta per le 2 transenne graffiate.'),
      campo('#ab-motivo', 'Motivo', '2 transenne graffiate', 'Il motivo resta nel documento e spiega la nota di credito.'),
      campo('#ab-data', 'Data', '2027-08-09', 'Il giorno della richiesta.'),
      registra('ab', 'Crea richiesta')],
    'Approva la richiesta e emetti la nota di credito': [
      ruolo('💳 Responsabile crediti', 'Approva chi non l’ha chiesta: il responsabile crediti.'),
      registra('ap', 'Togli il blocco fatturazione'),
      ruolo('📝 Addetto vendite', 'La nota di credito la emette l’addetto vendite.'),
      campo('#ng-data', 'Data', '2027-08-09', 'Il giorno della nota di credito.'),
      registra('ng', 'Crea nota di credito')],
    'MIGO: prima consegna di 4.000 kg, colata COL-0816': [
      ruolo('🏬 Capo magazzino'),
      campo('#mi-qta', 'Quantità contata', '4000', 'Consegna parziale: arriva solo una parte dell’ordine.'),
      campo('#mi-ddt', 'DDT fornitore', 'AU-0816', 'Il numero del documento di trasporto del fornitore.'),
      campo('#mi-lotto', 'Lotto / colata', 'COL-0816', 'La colata permette di rintracciare il ferro fino al prodotto finito.'),
      campo('#mi-danneggiati', 'Di cui danneggiati', '1000', 'Un fascio piegato: va in quarantena, non a scaffale.'),
      campo('#mi-danno', 'Descrizione del danno', 'fascio piegato in scarico', 'Serve per il reclamo al fornitore.'),
      campo('#mi-data', 'Data', '2027-08-16', 'Il giorno dell’entrata merci.'),
      registra('mi', 'Registra entrata')],
    'Quarantena: rottama il fascio piegato': [
      ruolo('🏬 Capo magazzino'),
      leggi('Unità di carico: quella in Q-ZONE (1.000 kg FERRO), nel riquadro «Decisione»'),
      campo('#dq-motivo', 'Esito del controllo / motivo', 'tubi piegati, non raddrizzabili', 'Il motivo giustifica la rottamazione.'),
      campo('#dq-data', 'Data', '2027-08-17', 'Il giorno della decisione.'),
      premi('[data-prefisso="dq"] [data-azione="ro"]', 'Rottama: da buttare (555)', 'Movimento 555: il ferro esce dal magazzino come perdita.')],
    'Controllo: è integro, sbloccalo e rimettilo a scaffale': [
      ruolo('🏬 Capo magazzino', 'Lo sblocco lo decide il capo magazzino; dopo, la messa a scaffale la fa il magazziniere con la pistola.'),
      campo('#dq-motivo', 'Esito del controllo / motivo', 'controllato: integro', 'Scrivi l’esito del controllo.'),
      campo('#dq-data', 'Data', '2027-08-19', 'Il giorno del controllo.'),
      premi('[data-prefisso="dq"] [data-azione="sb"]', 'Sblocca: è buona (343)', 'Movimento 343: la merce torna disponibile.'),
      leggi('Poi come 👷 Magazziniere, nella pistola RF, conferma il compito che la rimette a scaffale')],
    'Calcola le paghe da luglio a dicembre': [ruolo('🧾 Addetto paghe')].concat(
      ['2027-07', '2027-08', '2027-09', '2027-10', '2027-11', '2027-12'].reduce(function (a, m) {
        return a.concat([campo('#ca-periodo', 'Periodo', m, 'Un mese alla volta, in ordine: ogni cedolino riparte dai progressivi del mese prima.'),
          premi('[data-prefisso="ca"] [data-azione="ca"]', 'Calcola i cedolini', 'Calcola i cedolini di questo mese, poi passa al successivo.')]);
      }, []))
  };
  window.MSA_ESERCIZIO.passi.forEach(function (p) { if (ESATTI[p.titolo] && !p.punti) p.punti = ESATTI[p.titolo]; });
})();
