/* MASTER CAMPUS · Gennaio V2 — gli 82 passi storici riscritti per ripartire dai saldi REALI di fine Dicembre.
 * Si carica DOPO magazziniere-5.js e PRIMA del compositore magazziniere-5-v2.js: non tocca il file originale
 * (chi è su Gennaio V1 continua a vedere i suoi passi), cambia solo la copia usata da Gennaio V2.
 * Situazione di partenza (guida di Dicembre completata): 0 TR-STD, 0 TR-ALTA, 0 TR-PED, 728 kg di ferro
 * (COL-1204 240 kg e COL-1206 488 kg in F-02), 19 kit SL-TAGLIO (9 in 03-05-2, 10 nel deposito D200), WMS già attivo.
 * Numeri del mese = app/blueprints/warehouse5/january_v2_config.py (Beta 200 TR-STD, Delta 100 TR-ALTA,
 * Gamma 80 TR-STD, 3.000 kg di ferro di cui 100 kg resi con il 122). Ogni controllo guarda SOLO i documenti di Gennaio 2027.
 * Percorso collaudato dall'inizio alla fine sui motori veri: tests/esercizio-gennaio-v2.js. */
(function (root) {
  'use strict';
  var E = root.MSA_ESERCIZIO;
  if (!E || E.codice !== 'magazziniere-5' || !Array.isArray(E.passi) || E.passi.length !== 82)
    throw Error('Gennaio V2: serve la guida Magazziniere 5.0 originale (82 passi).');
  var GEN = '2027-01-01';
  var D = 'erp_dati.', M = 'erp_magazzino.', A = 'erp_acquisti.', P = 'erp_produzione.', V = 'erp_vendite.', X = 'erp_spedizione.',
      I = 'erp_inventario.', Z = 'erp_innovazione.', Q = 'erp_qualita.';
  var s = function (h) { return (h && h.S) || {}; };
  var wm = function (h) { return s(h).wm || {}; };
  var gen = function (d) { return String(d || '') >= GEN; };
  var regs = function (h, tipo, f) { return (s(h).registrazioni || []).filter(function (r) { return r.tipo === tipo && gen(r.data) && (!f || f(r)); }); };
  var compiti = function (h, tipo, f) { return (wm(h).compiti || []).filter(function (t) { return t.tipo === tipo && t.stato !== 'annullato' && gen(t.creato) && (!f || f(t)); }); };
  var confermati = function (h, tipo, f) { return compiti(h, tipo, f).filter(function (t) { return t.stato === 'confermato'; }); };
  var tutti = function (h, tipo, f) { var c = compiti(h, tipo, f); return c.length > 0 && c.every(function (t) { return t.stato === 'confermato'; }); };
  var ordine = function (h, rif) { return (s(h).ordini || []).find(function (o) { return String(o.rif || '').toUpperCase() === rif; }); };
  var consegna = function (h, rif) { var o = ordine(h, rif); return o && (s(h).consegne || []).find(function (c) { return c.ordine === o.numero; }); };
  var colli = function (h, rif) { var c = consegna(h, rif); return c ? ((s(h).sped || {}).colli || []).filter(function (x) { return x.consegna === c.numero; }) : []; };
  var trasporto = function (h, rif) { var c = consegna(h, rif); return c && ((s(h).sped || {}).trasporti || []).find(function (t) { return (t.consegne || []).indexOf(c.numero) >= 0; }); };
  var acquisto = function (h) { return (s(h).acquisti || []).find(function (o) { return o.materiale === 'FERRO' && gen(o.data) && o.fornitore === 'F100'; }); };
  var prod = function (h, mat) { return (s(h).produzione || []).find(function (o) { return o.materiale === mat && gen(o.data); }); };
  var lottoQM = function (h) { var o = acquisto(h); return o && ((s(h).qm || {}).lotti || []).find(function (l) { return l.operativo && l.rif === o.numero; }); };
  var fase = function (h, mat, nome) { var o = prod(h, mat); return !!o && regs(h, 'CONFERMA', function (r) { return r.descrizione.indexOf(o.numero) >= 0 && r.descrizione.indexOf('fase ' + nome) >= 0; }).length > 0; };
  var resoCliente = function (h) { return (s(h).ordini || []).find(function (o) { return o.tipo === 'RE' && gen(o.data); }); };
  var inv = function (h) { return (wm(h).inventari || []).find(function (d) { return gen(d.data) && d.tipo === 'ubicazioni' && (d.righe || []).some(function (r) { return r.ubic === 'F-03'; }); }); };
  var ub = function (h) { return (wm(h).trasferimenti || []).find(function (t) { return gen(t.data) && t.mat === 'SL-TAGLIO' && t.a === 'D200'; }); };
  var giac = function (h, m) { return Number((s(h).giacenze || {})[m] || 0); };

  function passo(i, d) {
    var p = E.passi[i];
    if (!p) throw Error('Gennaio V2: passo ' + i + ' assente');
    var n = Object.assign({}, p, d);
    if (d.fatto === null) delete n.fatto;
    n.gennaioV2 = true;
    E.passi[i] = n;
  }

  // ── 0 · avvio: i passi 0 e 1 (continuità e WMS invariato) li sostituisce il compositore con il controllo del server ──
  passo(2, {titolo: 'Leggi la mappa: dove è rimasto il magazzino a fine Dicembre', data: '04/01/2027',
    campi: [['Corsie', '01 e 02 vuote: a fine Dicembre tutte le transenne sono state spedite'], ['Cataste del ferro', 'F-02: due colate di Dicembre, COL-1204 (240 kg) e COL-1206 (488 kg)'],
      ['Semilavorati', '03-05-2: 9 kit SL-TAGLIO; altri 10 kit sono già nel deposito esterno D200'], ['Tocca', 'l’ubicazione F-02: sopra la mappa compaiono materiale, quantità, lotto e UdC']],
    attesa: 'Il magazzino riparte esattamente da dove l’hai lasciato il 31/12: nessuna giacenza nuova, nessun pallet rigenerato.',
    nota: 'Lettura: spunta a mano con «Fatto». Gennaio non è un esercizio nuovo: è il mese successivo della stessa azienda.', fatto: null});
  passo(3, {titolo: 'Dove si trova? Cerca il FERRO', data: '04/01/2027',
    campi: [['Articolo', 'FERRO'], ['Guarda la mappa', 'si illumina solo la catasta F-02'], ['Leggi la tabella', 'due righe: COL-1204 240 kg e COL-1206 488 kg, entrambe ✅ «LIBERA a scaffale»'],
      ['Ricorda', 'la colata più vecchia (COL-1204) è quella che dovrà uscire per prima']],
    attesa: '728 kg prelevabili = 728 nelle ubicazioni = 728 in contabilità; 0 bloccati.',
    nota: 'Lettura: spunta a mano. Prima di ordinare si guarda che cosa c’è già: è la base di tutto il fabbisogno del mese.', fatto: null});
  passo(4, {titolo: 'Stampa le etichette della catasta F-02 e di una UdC di ferro', data: '04/01/2027',
    campi: [['Primo foglio', 'Ubicazioni (scaffale) → F-02 → Stampa / salva PDF'], ['Secondo foglio', 'Unità di carico → l’UdC della colata COL-1204 → Stampa / salva PDF'], ['Differenza', 'ubicazione = indirizzo della catasta, UdC = singolo fascio con la sua colata']],
    fatto: null});
  passo(5, {titolo: 'RF Interroga: che cosa c’è in F-02?', data: '04/01/2027',
    campi: [['Risorsa', 'MAG01 Marco'], ['Leggi', 'F-02 e premi Invio'], ['Poi', 'leggi l’UdC della colata COL-1206'], ['Infine', 'leggi il codice articolo SL-TAGLIO e premi Invio']],
    attesa: 'F-02 contiene due UdC di FERRO; per SL-TAGLIO la pistola mostra i 9 kit in 03-05-2. Interrogare non cambia nulla.', fatto: null});

  // ── 1 · ordini dei clienti ──
  [[6, 'C100 Beta Costruzioni', 'TR-STD', 200, 'BETA-GEN', '15/01/2027', 'Beta ordina 200 TR-STD'],
   [7, 'C200 Delta Noleggi', 'TR-ALTA', 100, 'DELTA-GEN', '15/01/2027', 'Delta ordina 100 TR-ALTA'],
   [8, 'C300 Comune di Gamma', 'TR-STD', 80, 'GAMMA-GEN', '22/01/2027', 'il Comune di Gamma ordina 80 TR-STD']].forEach(function (x) {
    passo(x[0], {titolo: 'VA01: ' + x[6], data: '05/01/2027',
      campi: [['Committente', x[1]], ['Materiale', x[2]], ['Quantità', String(x[3])], ['Riferimento cliente', x[4]], ['Data', '05/01/2027'], ['Data di consegna richiesta', x[5]]],
      attesa: 'Ordine registrato ma NON confermabile subito: a magazzino ci sono 0 ' + x[2] + '. La disponibilità arriverà dalla produzione.',
      nota: 'L’ordine non sposta merce: impegna il magazzino per una data. Il programma ti mostra quanto è confermabile oggi.',
      fatto: (function (rif) { return function (h) { var o = ordine(h, rif); return !!o && gen(o.data); }; })(x[4])});
  });
  passo(9, {titolo: 'VA05 e CO09: quanto manca? Il fabbisogno del mese', data: '05/01/2027',
    campi: [['Domanda TR-STD', 'Beta 200 + Gamma 80 = 280; a scaffale 0 → 280 da produrre'], ['Domanda TR-ALTA', 'Delta 100; a scaffale 0 → 100 da produrre'],
      ['Ferro necessario', '280 × 8 kg + 100 × 10 kg = 3.240 kg'], ['Ferro disponibile', '728 kg di Dicembre → mancano 2.512 kg, si ordinano 3.000 kg'],
      ['Semilavorati', 'i 19 kit SL-TAGLIO non servono a questi ordini: restano a scorta e a fine mese vanno tutti nel deposito D200']],
    attesa: 'Hai calcolato da solo il fabbisogno partendo dalle giacenze vere: è il lavoro che il programma fa con l’MRP.', fatto: null});

  // ── 2 · acquisto e ricevimento (i passi qualità e reso 122 li inserisce il compositore dopo l’ordine d’acquisto) ──
  passo(10, {titolo: 'Scorta minima del ferro: 500 kg', data: '05/01/2027',
    campi: [['Materiale', 'FERRO'], ['Scorta minima (punto di riordino)', '500'], ['Scorta massima', '3000'], ['Pulsante', 'Salva la scorta minima']],
    attesa: 'A Dicembre la minima era 1.000 kg: la abbassi a 500 perché da Gennaio il fornitore consegna in due giorni.',
    fatto: function (h) { return !!(s(h).scorte && s(h).scorte.FERRO && s(h).scorte.FERRO.min === 500); }});
  passo(11, {titolo: 'ME21N: ordina 3.000 kg di ferro a 1,00 €/kg', data: '05/01/2027',
    campi: [['Fornitore', 'F100 Acciaierie Umbre'], ['Materiale', 'FERRO'], ['Quantità', '3000'], ['Prezzo', '1,00'], ['Data', '05/01/2027'], ['Data di consegna prevista', '07/01/2027']],
    attesa: 'Ordine d’acquisto 3.000 kg: nel monitor scorte il ferro passa «in arrivo».', fatto: function (h) { return !!acquisto(h); }});
  passo(12, {titolo: 'Merce da mettere a posto: il ricevimento è vuoto?', data: '07/01/2027',
    dove: {ep: M + 'allocare'}, percorso: 'WMS → Merce da mettere a posto',
    campi: [['Data di oggi', '07/01/2027'], ['Controlla', 'nessuna riga di FERRO in GR-ZONE: la parte buona è già in F-01 e F-03, i 100 kg piegati in Q-ZONE e poi resi']],
    attesa: 'Elenco vuoto: tutta la merce accettata dal controllo qualità è stata messa a scaffale con la pistola.',
    fatto: function (h) { var l = lottoQM(h); return !!l && !!l.decisione && !compiti(h, 'PUTAWAY', function (t) { return t.mat === 'FERRO' && t.stato !== 'confermato'; }).length; }});
  passo(13, {titolo: 'Dove si trova? Il ferro dopo il controllo qualità', data: '08/01/2027', dove: {ep: M + 'mappa'}, percorso: 'WMS → Mappa → 🔎 Dove si trova? FERRO',
    campi: [['Leggi', 'COL-1204 240 kg e COL-1206 488 kg in F-02; COL-0107 2.900 kg tra F-01 e F-03'], ['Nessuna riga', 'in Q-ZONE: i 100 kg rifiutati sono usciti con il 122']],
    attesa: '3.628 kg prelevabili = in contabilità.', nota: 'Lettura: spunta a mano.', fatto: null});
  passo(14, {titolo: 'Tracciabilità: la colata COL-0107 dal DDT al reso', data: '08/01/2027', dove: {ep: M + 'lotti'}, percorso: 'WMS → Lotti e tracciabilità',
    campi: [['A monte', 'COL-0107 → DDT-AU-0107 → ordine d’acquisto → lotto QM'], ['A valle', 'reso 122 di 100 kg con il suo DDT di reso; il resto è a scaffale']],
    nota: 'Lettura: spunta a mano. Un lotto si segue avanti e indietro: chi ha fornito, chi ha controllato, dove è finito.', fatto: null});
  passo(15, {titolo: 'Avviso qualità Q2 al fornitore', data: '08/01/2027', dove: {ep: Q + 'avvisi'}, percorso: 'QM → Avvisi qualità',
    campi: [['Avviso', 'il Q2 creato dalla decisione d’impiego sul ferro piegato'], ['Leggi', 'fornitore, quantità rifiutata, motivo e documento d’entrata']],
    attesa: 'Un avviso Q2 aperto per Acciaierie Umbre: è la base della valutazione del fornitore a fine mese.',
    fatto: function (h) { return ((s(h).qm || {}).avvisi || []).some(function (a) { return a.tipo === 'Q2' && a.mat === 'FERRO' && gen(a.data); }); }});
  passo(16, {titolo: 'MIRO: la fattura arriva a 1,02 €/kg per 2.900 kg', data: '08/01/2027',
    campi: [['Ordine', 'quello dei 3.000 kg di Gennaio'], ['Numero fattura', 'FR-2027-014'], ['Quantità', '2900 (i 100 kg resi non si pagano)'], ['Prezzo', '1,02'], ['Accetta la differenza di prezzo', 'sì'], ['Data', '08/01/2027']],
    attesa: 'Si fattura solo ciò che è rimasto: 2.900 kg. La differenza 0,02 €/kg va sulle differenze prezzo.',
    fatto: function (h) { var o = acquisto(h); return !!o && regs(h, 'FATTURA_FORNITORE', function (r) { return r.descrizione.indexOf(o.numero) >= 0; }).length > 0; }});

  // ── 3 · produzione: due ordini ──
  passo(17, {titolo: 'CO01: ordini di produzione per 280 TR-STD e 100 TR-ALTA', data: '08/01/2027',
    campi: [['Primo ordine', 'TR-STD · 280 · 08/01/2027 · fine 13/01/2027'], ['Secondo ordine', 'TR-ALTA · 100 · 08/01/2027 · fine 13/01/2027']],
    attesa: 'Due ordini: 2.240 kg di ferro per le standard e 1.000 kg per le alte.',
    fatto: function (h) { return !!prod(h, 'TR-STD') && prod(h, 'TR-STD').qta === 280 && !!prod(h, 'TR-ALTA') && prod(h, 'TR-ALTA').qta === 100; }});
  passo(18, {titolo: 'WMS: approvvigiona la linea (staging) con 3.240 kg', data: '08/01/2027',
    campi: [['Ordine TR-STD', 'vuoto = 2.240 kg'], ['Ordine TR-ALTA', 'vuoto = 1.000 kg'], ['Data', '08/01/2027']],
    attesa: 'I compiti partono dalle colate più vecchie: prima COL-1204, poi COL-1206, poi COL-0107 (FIFO).',
    fatto: function (h) { var a = prod(h, 'TR-STD'), b = prod(h, 'TR-ALTA'); return !!a && !!b && compiti(h, 'STAGING', function (t) { return t.rif === a.numero || t.ordine === a.numero; }).length > 0 && compiti(h, 'STAGING', function (t) { return t.rif === b.numero || t.ordine === b.numero; }).length > 0; }});
  passo(19, {titolo: 'RF: porta il ferro a bordo linea', data: '08/01/2027', campi: [['Data di lavoro', '08/01/2027'], ['Compiti', 'tutti gli STAGING verso PSA-L1']],
    fatto: function (h) { return tutti(h, 'STAGING'); }});
  passo(20, {titolo: '261: preleva 2.240 kg e 1.000 kg per i due ordini', data: '08/01/2027',
    campi: [['Ordine TR-STD', '2240 kg'], ['Ordine TR-ALTA', '1000 kg'], ['Data', '08/01/2027']],
    fatto: function (h) { var a = prod(h, 'TR-STD'), b = prod(h, 'TR-ALTA'); return !!a && !!b && [a, b].every(function (o) { return regs(h, 'PRELIEVO_261', function (r) { return r.descrizione.indexOf(o.numero) >= 0; }).length > 0; }); }});
  [[21, 'Taglio', '70', '09/01/2027'], [22, 'Piegatura', '56', '11/01/2027']].forEach(function (x) {
    passo(x[0], {titolo: 'CO11N: conferma la fase ' + x[1] + ' delle TR-STD', data: x[3],
      campi: [['Ordine', 'quello delle 280 TR-STD'], ['Fase', x[1]], ['Attrezzaggio', '0'], ['Ore', x[2]], ['Quantità fase', '280'], ['Data', x[3]]],
      fatto: (function (nome) { return function (h) { return fase(h, 'TR-STD', nome); }; })(x[1])});
  });
  passo(23, {titolo: 'CO11N: Saldatura delle TR-STD e conferma unica delle TR-ALTA', data: '12/01/2027',
    campi: [['TR-STD', 'fase Saldatura · 0 di attrezzaggio · 112 ore · 280 pezzi'], ['TR-ALTA', 'nessuna fase da scegliere: una conferma unica con 3 ore di attrezzaggio e 95 ore di lavorazione (taglio 25 + piegatura 20 + saldatura 50)'], ['Data', '12/01/2027']],
    attesa: 'Le TR-STD si confermano fase per fase, le TR-ALTA (prolunghe con numero di serie) con un’unica conferma: lo decide il ciclo di lavoro di ciascun articolo.',
    fatto: function (h) { var a = prod(h, 'TR-ALTA'); return fase(h, 'TR-STD', 'Saldatura') && !!a && regs(h, 'CONFERMA', function (r) { return r.descrizione.indexOf(a.numero) >= 0; }).length > 0; }});
  passo(24, {titolo: '101: versa a magazzino 280 TR-STD e 100 TR-ALTA', data: '13/01/2027', campi: [['Ordini', 'i due di Gennaio'], ['Pezzi', 'vuoto = tutti'], ['Data', '13/01/2027']],
    fatto: function (h) { return regs(h, 'ENTRATA_PRODUZIONE').length >= 2; }});
  passo(25, {titolo: 'RF: metti a scaffale gli 8 pallet', data: '13/01/2027', campi: [['Data di lavoro', '13/01/2027'], ['Compiti', '6 PUTAWAY di TR-STD (5 da 50 e 1 da 30) e 2 di TR-ALTA']],
    attesa: 'A scaffale 280 TR-STD e 100 TR-ALTA; ferro rimasto 388 kg, tutto della colata COL-0107 in F-03.',
    fatto: function (h) { return confermati(h, 'PUTAWAY', function (t) { return t.mat === 'TR-STD' || t.mat === 'TR-ALTA'; }).length >= 8; }});
  passo(26, {titolo: 'Tracciabilità: da quali colate vengono le transenne?', data: '13/01/2027',
    campi: [['A monte', 'le TR-STD di Gennaio → colate COL-1204, COL-1206 (Dicembre) e COL-0107 (Gennaio)'], ['Perché', 'lo staging ha preso prima le colate più vecchie']], fatto: null});

  // ── 4 · movimenti interni ──
  passo(27, {titolo: 'Blocca un pallet di TR-ALTA urtato dal carrello (344)', data: '13/01/2027',
    fatto: function (h) { return compiti(h, 'BLOCCO', function (t) { return t.mat === 'TR-ALTA'; }).length > 0; }});
  passo(28, {fatto: function (h) { return confermati(h, 'BLOCCO', function (t) { return t.mat === 'TR-ALTA'; }).length > 0; }, data: '13/01/2027'});
  passo(29, {data: '13/01/2027', fatto: function (h) { return (s(h).movimenti || []).some(function (m) { return m.tipo === '343' && gen(m.data) && m.mat === 'TR-ALTA'; }); }});
  passo(30, {data: '13/01/2027', fatto: function (h) { return confermati(h, 'PUTAWAY', function (t) { return t.mat === 'TR-ALTA' && t.da === 'Q-ZONE'; }).length > 0; }});
  passo(31, {titolo: 'LT10: sposta il pallet da 30 TR-STD in fondo al magazzino', data: '13/01/2027',
    campi: [['Unità di carico da spostare', 'dal menu, la riga «… · 30 pz TR-STD»'], ['Destinazione', '03-04-1'], ['Motivo', 'riordino della corsia 01'], ['Data', '13/01/2027']],
    fatto: function (h) { return compiti(h, 'TRASF', function (t) { return t.a === '03-04-1' && t.mat === 'TR-STD'; }).length > 0; }});
  passo(32, {data: '13/01/2027', fatto: function (h) { return confermati(h, 'TRASF', function (t) { return t.a === '03-04-1' && t.mat === 'TR-STD'; }).length > 0; }});
  passo(33, {data: '13/01/2027', fatto: function (h) { return compiti(h, 'TRASF', function (t) { return /slotting/i.test(t.motivo || ''); }).length > 0; }});
  passo(34, {data: '13/01/2027', fatto: function (h) { return tutti(h, 'TRASF', function (t) { return /slotting/i.test(t.motivo || ''); }); }});

  // ── 6 · spedizione a ondate: Beta e Delta ──
  passo(35, {data: '14/01/2027', fatto: function (h) { return !!ordine(h, 'BETA-GEN') && (wm(h).ondate === true || !!consegna(h, 'BETA-GEN')); }});
  passo(36, {data: '14/01/2027', campi: [['Data di oggi', '14/01/2027'], ['Clienti', 'Beta 200 TR-STD e Delta 100 TR-ALTA: 🟡 promessi il 15/01; Gamma 80 TR-STD: 🟢 promessa il 22/01']], fatto: null});
  passo(37, {titolo: 'VL01N: consegna per Beta', data: '14/01/2027', campi: [['Ordine', 'Beta 200 TR-STD (BETA-GEN)'], ['Data', '14/01/2027']], fatto: function (h) { return !!consegna(h, 'BETA-GEN'); }});
  passo(38, {titolo: 'VL01N: consegna per Delta', data: '14/01/2027', campi: [['Ordine', 'Delta 100 TR-ALTA (DELTA-GEN)'], ['Data', '14/01/2027']], fatto: function (h) { return !!consegna(h, 'DELTA-GEN'); }});
  passo(39, {data: '14/01/2027', fatto: function (h) { return (wm(h).ondateRilasciate || []).some(function (o) { return gen(o.data || o.rilascio || ''); }) || confermati(h, 'PICK').length > 0 || compiti(h, 'PICK').length > 0; }});
  passo(41, {titolo: 'RF: preleva i 6 pallet (FIFO)', data: '14/01/2027', campi: [['Data di lavoro', '14/01/2027'], ['Compiti', '4 PICK di TR-STD e 2 di TR-ALTA, senza differenze']],
    fatto: function (h) { return confermati(h, 'PICK').length >= 6; }});
  passo(43, {titolo: 'Imballa Beta in 4 colli SSCC', data: '14/01/2027', campi: [['Consegna', 'quella di Beta'], ['Imballo', 'EUR'], ['Pezzi per collo', '50'], ['Data', '14/01/2027']],
    fatto: function (h) { return colli(h, 'BETA-GEN').length === 4; }});
  passo(44, {titolo: 'Imballa Delta in 2 colli SSCC', data: '14/01/2027', campi: [['Consegna', 'quella di Delta'], ['Imballo', 'EUR'], ['Pezzi per collo', '50'], ['Data', '14/01/2027']],
    fatto: function (h) { return colli(h, 'DELTA-GEN').length === 2; }});
  passo(45, {data: '15/01/2027', campi: [['Consegne', 'Beta e Delta di Gennaio'], ['Vettore', 'V10'], ['Targa fittizia', 'AB123CD'], ['Autista fittizio', 'Mario Esempio'], ['Porto', 'franco'], ['Data di carico', '15/01/2027']],
    fatto: function (h) { var t = trasporto(h, 'BETA-GEN'); return !!t && (t.consegne || []).indexOf((consegna(h, 'DELTA-GEN') || {}).numero) >= 0; }});
  passo(46, {data: '15/01/2027', campi: [['Trasporto', 'quello di Beta e Delta'], ['Prova il furgone', '«Furgone 3,5 t»: ci sta 1 collo su 6'], ['Scegli', 'MOTRICE: 6 colli in 4 posti, 2 pile'], ['Criterio', 'ordine delle fermate']],
    fatto: function (h) { var t = trasporto(h, 'BETA-GEN'); return !!(t && t.piano && t.piano.veicolo === 'MOTRICE'); }});
  passo(47, {titolo: 'RF Carico: carica i 4 colli di Beta con la pistola', data: '15/01/2027', campi: [['Data', '15/01/2027'], ['SSCC', 'leggi uno alla volta i 4 SSCC della consegna di Beta e premi Invio']],
    fatto: function (h) { var c = colli(h, 'BETA-GEN'); return c.length === 4 && c.every(function (x) { return x.caricato; }); }});
  passo(48, {titolo: 'Varco RFID: carica i 2 colli di Delta in un passaggio', data: '15/01/2027',
    fatto: function (h) { var c = colli(h, 'DELTA-GEN'); return c.length === 2 && c.every(function (x) { return x.caricato; }); }});
  passo(49, {data: '15/01/2027', fatto: function (h) { var t = trasporto(h, 'BETA-GEN'); return !!(t && (t.partito || t.partenza || t.stato === 'partito')) || regs(h, 'USCITA_MERCI').length >= 2; }});
  passo(51, {data: '15/01/2027', campi: [['Consegna', 'quella di Beta'], ['Data', '15/01/2027']], fatto: function (h) { return regs(h, 'FATTURA').length > 0; }});

  // ── 7 · resi del cliente ──
  passo(52, {data: '18/01/2027', campi: [['Con riferimento alla fattura', 'quella di Beta di Gennaio'], ['Quantità', '10'], ['Motivo', 'transenne con saldatura difettosa'], ['Data', '18/01/2027']],
    fatto: function (h) { return !!resoCliente(h); }});
  passo(53, {data: '19/01/2027', campi: [['Ordine di reso', 'quello di Beta di Gennaio'], ['Data', '19/01/2027']], fatto: function (h) { return regs(h, 'ENTRATA_RESO').length > 0; }});
  passo(54, {data: '19/01/2027', fatto: function (h) { return confermati(h, 'PUTAWAY', function (t) { return t.mat === 'TR-STD' && Number(t.qta) === 10; }).length > 0; }});
  passo(55, {data: '19/01/2027', fatto: function (h) { return compiti(h, 'BLOCCO', function (t) { return t.mat === 'TR-STD'; }).length > 0; }});
  passo(56, {data: '19/01/2027', fatto: function (h) { return confermati(h, 'BLOCCO', function (t) { return t.mat === 'TR-STD'; }).length > 0; }});
  passo(57, {data: '19/01/2027', fatto: function (h) { return regs(h, 'ROTTAMAZIONE', function (r) { return /TR-STD/.test(r.descrizione); }).length > 0; }});

  // ── 8 · spedizione standard: Gamma ──
  passo(58, {data: '20/01/2027', campi: [['Prelievo a ondate', 'no'], ['Poi VL01N', 'ordine del Comune di Gamma (GAMMA-GEN), data 20/01/2027']], fatto: function (h) { return !!consegna(h, 'GAMMA-GEN'); }});
  passo(59, {titolo: 'RF: preleva i 2 pallet di Gamma', data: '20/01/2027', campi: [['Data di lavoro', '20/01/2027'], ['Compiti', 'i 2 PICK (50 + 30 TR-STD)']],
    fatto: function (h) { return confermati(h, 'PICK').length >= 8; }});
  passo(60, {titolo: 'Imballa Gamma in 2 colli', data: '20/01/2027', fatto: function (h) { return colli(h, 'GAMMA-GEN').length === 2; }});
  passo(61, {data: '21/01/2027', fatto: function (h) { var c = colli(h, 'GAMMA-GEN'); return c.length === 2 && c.every(function (x) { return x.caricato; }); }});
  passo(62, {data: '21/01/2027', fatto: function (h) { return regs(h, 'USCITA_MERCI').length >= 3 && giac(h, 'TR-STD') === 0; }});

  // ── 9 · inventario ──
  passo(63, {data: '29/01/2027', fatto: null});
  passo(64, {titolo: 'LI01N: documento d’inventario per F-01, F-03 e 03-05-2', data: '29/01/2027',
    campi: [['Tipo', 'ubicazioni scelte'], ['Ubicazioni', 'F-01, F-03, 03-05-2'], ['Tolleranza', '10 (euro)'], ['Data', '29/01/2027']],
    fatto: function (h) { return !!inv(h); }});
  passo(65, {data: '29/01/2027', fatto: function (h) { var d = inv(h); return !!d && d.stato !== 'creato' && d.stato !== 'nuovo'; }});
  passo(66, {data: '29/01/2027', fatto: function (h) { var d = inv(h); return !!d && d.righe.filter(function (r) { return r.ubic === 'F-01'; }).every(function (r) { return r.conta1 != null; }); }});
  passo(67, {titolo: 'LI11N: alla catasta F-03 mancano 12 kg', data: '29/01/2027',
    campi: [['F-03 · Quantità effettivamente contata', '376'], ['03-05-2 · Quantità effettivamente contata', '9'], ['Contato da', 'il tuo nome']],
    attesa: 'F-03: a sistema 388 kg, contati 376: 12 kg × 0,95 € = 11,40 € oltre la tolleranza di 10 € → serve la riconta.',
    fatto: function (h) { var d = inv(h); return !!d && d.righe.every(function (r) { return r.conta1 != null; }) && d.righe.some(function (r) { return r.ubic === 'F-03' && Number(r.conta1) === 376; }); }});
  passo(68, {titolo: 'LI14: riconta F-03', data: '29/01/2027', campi: [['F-03 FERRO · Quantità ricontata', '376'], ['Contato da', 'nome del secondo contatore']],
    fatto: function (h) { var d = inv(h); return !!d && (d.stato === 'contato' || d.stato === 'chiuso'); }});
  passo(69, {data: '29/01/2027', fatto: function (h) { var d = inv(h); return !!d && d.stato === 'chiuso'; }});
  passo(70, {data: '29/01/2027', fatto: function (h) { return regs(h, 'DIFFERENZA_INVENTARIO').length > 0; }});

  // ── 10 · deposito esterno: i 9 kit rimasti raggiungono gli altri 10 a D200 ──
  passo(71, {titolo: 'Trasferimento: 9 kit SL-TAGLIO al deposito esterno D200', data: '30/01/2027',
    campi: [['Da dove parte', 'dal magazzino W100 al deposito esterno D200'], ['Materiale', 'SL-TAGLIO'], ['Quantità da trasferire', '9'], ['Data', '30/01/2027'], ['Arrivo previsto', '31/01/2027']],
    attesa: 'A D200 ci sono già i 10 kit portati il 31/12: alla fine i 19 kit saranno tutti lì.',
    fatto: function (h) { return !!ub(h); }});
  passo(72, {titolo: 'RF: preleva il pallet per il deposito', data: '30/01/2027', campi: [['Data di lavoro', '30/01/2027'], ['Compiti', 'il «Prelievo per il deposito esterno» da 03-05-2 verso GI-ZONE']],
    fatto: function (h) { var t = ub(h); return !!t && tutti(h, 'DEPOSITO', function (c) { return c.trasf === t.numero || c.rif === t.numero; }); }});
  passo(73, {data: '30/01/2027', campi: [['Trasferimento', 'quello di Gennaio · W100 → D200 · 9 SL-TAGLIO'], ['Data di partenza', '30/01/2027'], ['Pulsante', 'Registra l’uscita 351 (merce in viaggio)']],
    fatto: function (h) { var t = ub(h); return !!(t && t.partito); }});
  passo(74, {titolo: 'Dove si trova? I kit SL-TAGLIO sul camion', data: '30/01/2027',
    campi: [['Dove si trova', 'SL-TAGLIO: 10 nel deposito D200, 9 ⛔ «SUL CAMION tra due depositi», 0 in W100']],
    attesa: '19 SL-TAGLIO in contabilità, 0 prelevabili da W100: i 9 sul camion non sono né qua né là finché non arrivano.', fatto: null});
  passo(75, {data: '31/01/2027', campi: [['Trasferimento', 'quello di Gennaio, in viaggio'], ['Quantità contata all’arrivo', 'vuoto = tutti i 9'], ['Data di arrivo', '31/01/2027']],
    fatto: function (h) { var t = ub(h); return !!(t && t.arrivato); }});

  // ── valori e controlli di fine mese ──
  passo(76, {titolo: 'Valorizza la rimanenza di ferro: FIFO, LIFO, costo medio, standard', data: '31/01/2027',
    campi: [['Materiale', 'FERRO, 376 kg, tutti della colata COL-0107 (fatturata a 1,02 €/kg)'], ['Costo standard (in bilancio)', '376 × 0,95 = 357,20 €'], ['Domanda', 'perché con FIFO il valore è più alto dello standard?']], fatto: null});
  passo(78, {titolo: 'Scorta minima: il ferro è sotto il minimo', data: '31/01/2027',
    campi: [['Riga FERRO', 'libera 376 + in arrivo 0 = 376 kg, minima 500, massima 3.000'], ['Stato', '🔴 SOTTO SCORTA: riordina'], ['Proposta', '3.000 − 376 = 2.624 kg']], fatto: null});
  passo(79, {titolo: 'Controlla il valore delle scorte e le differenze inventariali', data: '31/01/2027',
    campi: [['Ferro residuo', '376 kg × 0,95 €/kg = 357,20 € a costo standard'], ['Prodotti finiti', 'zero: tutto spedito'], ['Semilavorati', '19 SL-TAGLIO nel deposito D200'], ['Differenza inventariale', '11,40 € di ferro mancante']], fatto: null});


  // Dati concreti dei passi nuovi di qualità e reso 122 che stanno dentro questo flusso d'acquisto
  // (collaudati sui motori veri): il compositore li applica ai 44 passi aggiuntivi con lo stesso ID.
  root.MSA_W5V2_DATI = {
    'w5v2-qm01': {data: '05/01/2027', campi: [['Pagina', 'QM → Piani di controllo · Controllo qualità operativo'], ['Materiale con piano', 'FERRO · origine 01'], ['Controllo automatico', 'Attiva'], ['Campionamento', 'numero fisso: 5 prelievi, Ac 0'], ['Giorni per il controllo', '2'], ['Data', '05/01/2027 (prima che arrivi il camion)']],
      attesa: 'Da ora ogni entrata 101 di ferro finisce in Q-ZONE con un lotto di controllo: nessun chilo va a scaffale senza decisione.'},
    'w5v2-qm02': {data: '07/01/2027', campi: [['Pagina', 'MM → Entrate merci (MIGO 101)'], ['Ordine', 'quello dei 3.000 kg di Gennaio'], ['Quantità contata', 'vuoto = 3.000 come sul DDT'], ['Numero DDT', 'DDT-AU-0107'], ['Lotto (colata dal certificato)', 'COL-0107'], ['Visibilmente danneggiati', '100 · tubi piegati nel trasporto'], ['Data', '07/01/2027']],
      attesa: 'Entrata 101 registrata e lotto QM aperto: i 3.000 kg sono in magazzino ma bloccati in Q-ZONE fino alla decisione.'},
    'w5v2-qm03': {data: '07/01/2027', campi: [['Pagina', 'QM → Lotti di controllo e risultati'], ['Lotto', 'quello appena creato dalla MIGO'], ['Diametro (5 misure)', '20;20,1;19,9;20;20'], ['Spessore (5 misure)', '2;2;2,1;2;2'], ['Certificato 3.1', 'si;si;si;si;si'], ['Nessuna piega', 'si;si;si;no;si'], ['Addetto', 'il tuo nome'], ['Data', '07/01/2027']],
      attesa: '1 osservazione difettosa su 5 con Ac 0: il lotto non si può accettare così com’è.'},
    'w5v2-qm04': {data: '07/01/2027', campi: [['Pagina', 'QM → Decisione d’impiego (QA11)'], ['Codice', 'RP · rifiuto parziale'], ['Quantità rifiutata', '100'], ['Motivo', 'tubi piegati nel trasporto'], ['Verbale della cernita', 'cernita integrale dei fasci: 100 kg piegati, resto conforme'], ['Data', '07/01/2027']],
      attesa: '2.900 kg accettati con 3 missioni RF verso F-01 e F-03; 100 kg restano isolati in Q-ZONE e nasce l’avviso Q2 al fornitore.'},
    'w5v2-qm05': {data: '07/01/2027', campi: [['Pistola RF', 'conferma i 3 PUTAWAY del ferro accettato (GR/Q-ZONE → F-01, F-01, F-03)'], ['Merce bloccata', 'controlla che i 100 kg rifiutati siano ancora in Q-ZONE']],
      attesa: 'Ferro libero 728 + 2.900 kg; i 100 kg rifiutati non sono prelevabili.'},
    'w5v2-ret01': {data: '08/01/2027', campi: [['Pagina', 'QM → Decisione d’impiego · Supplier Quality'], ['Lotto QM rifiutato', 'quello del ferro di Gennaio'], ['Quantità da rendere', '100'], ['Movimento', '122 · reso sul ricevimento'], ['Accordo', 'rimborso · RMA AU-0107'], ['Scadenza', '15/01/2027'], ['Data', '08/01/2027']],
      attesa: 'Pratica di reso aperta collegata alla MIGO originale e un compito RF da Q-ZONE a GI-ZONE.'},
    'w5v2-ret02': {data: '08/01/2027', campi: [['Pistola RF', 'conferma il compito RESO da Q-ZONE a GI-ZONE: 100 kg, colata COL-0107']]},
    'w5v2-ret03': {data: '08/01/2027', campi: [['Pratica', 'quella di Gennaio'], ['Numero DDT di reso', 'DR-2027-001'], ['Data', '08/01/2027']],
      attesa: 'Il DDT documenta la merce che esce, ma il magazzino non scende ancora: lo scarico lo fa il 122.'},
    'w5v2-ret04': {data: '08/01/2027', campi: [['Pratica', 'quella di Gennaio'], ['Pulsante', 'Registra l’uscita 122'], ['Data', '08/01/2027']],
      attesa: 'Ferro: 3.728 → 3.628 kg. La MIRO successiva fatturerà solo 2.900 kg.'}
  };
  E.gennaioV2 = {partenza: 'saldi reali di fine Dicembre', ordini: ['BETA-GEN', 'DELTA-GEN', 'GAMMA-GEN'], ferro: 3000, reso122: 100, fineFerro: 376};
})(typeof window === 'undefined' ? globalThis : window);
