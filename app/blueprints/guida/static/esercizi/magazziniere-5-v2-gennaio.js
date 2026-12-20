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
  // Fase 1: i numeri personali dell'allieva arrivano dal server (fotografia di inizio Gennaio);
  // senza profilo valgono quelli della guida di Dicembre completata (fixture di riferimento).
  var P0 = {ferro: 728, ubic: 'F-02', lotti: [{lotto: 'COL-1204', qta: 240}, {lotto: 'COL-1206', qta: 488}],
            kitW100: 9, kitDep: 8, ubicKit: '03-05-2', kitD200: 10, dopoEntrata: 3728, dopoReso: 3628, dopoProd: 388, dopoTerzista: 236,
            conta: 224, proposta: 2776};
  var PR = Object.assign({}, P0, root.MSA_W5V2_PROFILO || {});
  var it = function (n, dec) { var x = Number(n).toFixed(dec || 0).split('.'); return x[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (x[1] ? ',' + x[1] : ''); };
  var VAL = {UBIC: PR.ubic, FERRO: it(PR.ferro), MANCANO: it(3240 - PR.ferro), UBIC_KIT: PR.ubicKit,
    KIT_W100: String(PR.kitW100), KIT_D200: String(PR.kitD200), KIT_TOT: String(PR.kitW100 + PR.kitD200),
    LOTTI: PR.lotti.map(function (l) { return l.lotto + ' ' + it(l.qta) + ' kg'; }).join(' e '),
    LOTTI_PAR: PR.lotti.map(function (l) { return l.lotto + ' (' + it(l.qta) + ' kg)'; }).join(' e '),
    LOTTI_NOMI: PR.lotti.map(function (l) { return l.lotto; }).join(', '),
    LOTTI_FIFO: PR.lotti.map(function (l, i) { return (i ? 'poi ' : 'prima ') + l.lotto; }).join(', '),
    LOTTO1: (PR.lotti[0] || {}).lotto || '', LOTTO2: (PR.lotti[PR.lotti.length - 1] || {}).lotto || '',
    NRIGHE: PR.lotti.length === 1 ? 'una riga' : PR.lotti.length + ' righe',
    DOPO_ENTRATA: it(PR.dopoEntrata), DOPO_RESO: it(PR.dopoReso), DOPO_PROD: it(PR.dopoProd), CONTA: it(PR.conta),
    VALORE: it(PR.conta * 0.95, 2), PROPOSTA: it(PR.proposta),
    // Fase 2: conto lavoro (−152 kg presso Tosi), inventario a rotazione dei kit (−1), richiamo della colata più recente
    DOPO_TERZISTA: it(PR.dopoTerzista), KIT_DEP: String(PR.kitDep), KIT_TOT_CICLICO: String(PR.kitDep + PR.kitD200),
    COLATA: (PR.lotti[PR.lotti.length - 1] || {}).lotto || ''};
  function riempi(x) {
    if (typeof x === 'string') return x.replace(/§([A-Z0-9_]+)§/g, function (m, k) { return k in VAL ? VAL[k] : m; });
    if (Array.isArray(x)) return x.map(riempi);
    return x;
  }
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
    campi: [['Corsie', '01 e 02 vuote: a fine Dicembre tutte le transenne sono state spedite'], ['Cataste del ferro', '§UBIC§: le colate di Dicembre, §LOTTI_PAR§'],
      ['Semilavorati', '§UBIC_KIT§: §KIT_W100§ kit SL-TAGLIO; altri §KIT_D200§ kit sono già nel deposito esterno D200'], ['Tocca', 'l’ubicazione F-02: sopra la mappa compaiono materiale, quantità, lotto e UdC']],
    attesa: 'Il magazzino riparte esattamente da dove l’hai lasciato il 31/12: nessuna giacenza nuova, nessun pallet rigenerato.',
    nota: 'Lettura: spunta a mano con «Fatto». Gennaio non è un esercizio nuovo: è il mese successivo della stessa azienda.', fatto: null});
  passo(3, {titolo: 'Dove si trova? Cerca il FERRO', data: '04/01/2027',
    campi: [['Articolo', 'FERRO'], ['Guarda la mappa', 'si illumina solo la catasta §UBIC§'], ['Leggi la tabella', '§NRIGHE§: §LOTTI§, ✅ «LIBERA a scaffale»'],
      ['Ricorda', 'la colata più vecchia (§LOTTO1§) è quella che dovrà uscire per prima']],
    attesa: '§FERRO§ kg prelevabili = §FERRO§ nelle ubicazioni = §FERRO§ in contabilità; 0 bloccati.',
    nota: 'Lettura: spunta a mano. Prima di ordinare si guarda che cosa c’è già: è la base di tutto il fabbisogno del mese.', fatto: null});
  passo(4, {titolo: 'Stampa le etichette della catasta §UBIC§ e di una UdC di ferro', data: '04/01/2027',
    campi: [['Primo foglio', 'Ubicazioni (scaffale) → §UBIC§ → Stampa / salva PDF'], ['Secondo foglio', 'Unità di carico → l’UdC della colata §LOTTO1§ → Stampa / salva PDF'], ['Differenza', 'ubicazione = indirizzo della catasta, UdC = singolo fascio con la sua colata']],
    fatto: null});
  passo(5, {titolo: 'RF Interroga: che cosa c’è in §UBIC§?', data: '04/01/2027',
    campi: [['Risorsa', 'MAG01 Marco'], ['Leggi', '§UBIC§ e premi Invio'], ['Poi', 'leggi l’UdC della colata §LOTTO2§'], ['Infine', 'leggi il codice articolo SL-TAGLIO e premi Invio']],
    attesa: '§UBIC§ contiene le UdC di FERRO di Dicembre; per SL-TAGLIO la pistola mostra i §KIT_W100§ kit in §UBIC_KIT§. Interrogare non cambia nulla.', fatto: null});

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
      ['Ferro necessario', '280 × 8 kg + 100 × 10 kg = 3.240 kg'], ['Ferro disponibile', '§FERRO§ kg di Dicembre → mancano §MANCANO§ kg, si ordinano 3.000 kg'],
      ['Semilavorati', 'i §KIT_TOT§ kit SL-TAGLIO non servono a questi ordini: restano a scorta; il 21/01 si contano a rotazione e il 25/01 quelli di §UBIC_KIT§ vanno nel deposito D200']],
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
    campi: [['Leggi', '§LOTTI§ in §UBIC§; COL-0107 2.900 kg tra F-01 e F-03'], ['Nessuna riga', 'in Q-ZONE: i 100 kg rifiutati sono usciti con il 122']],
    attesa: '§DOPO_RESO§ kg prelevabili = in contabilità.', nota: 'Lettura: spunta a mano.', fatto: null});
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
    attesa: 'I compiti partono dalle colate più vecchie: §LOTTI_FIFO§, poi COL-0107 (FIFO).',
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
    attesa: 'A scaffale 280 TR-STD e 100 TR-ALTA; ferro rimasto §DOPO_PROD§ kg, tutto della colata COL-0107 in F-03.',
    fatto: function (h) { return confermati(h, 'PUTAWAY', function (t) { return t.mat === 'TR-STD' || t.mat === 'TR-ALTA'; }).length >= 8; }});
  passo(26, {titolo: 'Tracciabilità: da quali colate vengono le transenne?', data: '13/01/2027',
    campi: [['A monte', 'le TR-STD di Gennaio → colate §LOTTI_NOMI§ (Dicembre) e COL-0107 (Gennaio)'], ['Perché', 'lo staging ha preso prima le colate più vecchie']], fatto: null});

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
  passo(64, {titolo: 'LI01N: documento d’inventario per F-01, F-03 e §UBIC_KIT§', data: '29/01/2027',
    campi: [['Tipo', 'ubicazioni scelte'], ['Ubicazioni', 'F-01, F-03, §UBIC_KIT§'], ['Tolleranza', '10 (euro)'], ['Data', '29/01/2027']],
    fatto: function (h) { return !!inv(h); }});
  passo(65, {data: '29/01/2027', fatto: function (h) { var d = inv(h); return !!d && d.stato !== 'creato' && d.stato !== 'nuovo'; }});
  passo(66, {data: '29/01/2027', fatto: function (h) { var d = inv(h); return !!d && d.righe.filter(function (r) { return r.ubic === 'F-01'; }).every(function (r) { return r.conta1 != null; }); }});
  passo(67, {titolo: 'LI11N: alla catasta F-03 mancano 12 kg', data: '29/01/2027',
    campi: [['F-03 · Quantità effettivamente contata', '§CONTA§'], ['§UBIC_KIT§ · Quantità effettivamente contata', '0'], ['Contato da', 'il tuo nome']],
    attesa: 'F-03: a sistema §DOPO_TERZISTA§ kg, contati §CONTA§: 12 kg × 0,95 € = 11,40 € oltre la tolleranza di 10 € → serve la riconta.',
    fatto: function (h) { var d = inv(h); return !!d && d.righe.every(function (r) { return r.conta1 != null; }) && d.righe.some(function (r) { return r.ubic === 'F-03' && Number(r.conta1) === PR.conta; }); }});
  passo(68, {titolo: 'LI14: riconta F-03', data: '29/01/2027', campi: [['F-03 FERRO · Quantità ricontata', '§CONTA§'], ['Contato da', 'nome del secondo contatore']],
    fatto: function (h) { var d = inv(h); return !!d && (d.stato === 'contato' || d.stato === 'chiuso'); }});
  passo(69, {data: '29/01/2027', fatto: function (h) { var d = inv(h); return !!d && d.stato === 'chiuso'; }});
  passo(70, {data: '29/01/2027', fatto: function (h) { return regs(h, 'DIFFERENZA_INVENTARIO').length > 0; }});

  // ── 10 · deposito esterno: i kit rimasti raggiungono gli altri a D200 ──
  passo(71, {titolo: 'Trasferimento: §KIT_DEP§ kit SL-TAGLIO al deposito esterno D200', data: '30/01/2027',
    campi: [['Da dove parte', 'dal magazzino W100 al deposito esterno D200'], ['Materiale', 'SL-TAGLIO'], ['Quantità da trasferire', '§KIT_DEP§'], ['Data', '30/01/2027'], ['Arrivo previsto', '31/01/2027']],
    attesa: 'A D200 ci sono già i §KIT_D200§ kit portati a fine Dicembre: il 26/01 i §KIT_TOT_CICLICO§ kit saranno tutti lì.',
    fatto: function (h) { return !!ub(h); }});
  passo(72, {titolo: 'RF: preleva il pallet per il deposito', data: '30/01/2027', campi: [['Data di lavoro', '30/01/2027'], ['Compiti', 'il «Prelievo per il deposito esterno» da §UBIC_KIT§ verso GI-ZONE']],
    fatto: function (h) { var t = ub(h); return !!t && tutti(h, 'DEPOSITO', function (c) { return c.trasf === t.numero || c.rif === t.numero; }); }});
  passo(73, {data: '30/01/2027', campi: [['Trasferimento', 'quello di Gennaio · W100 → D200 · §KIT_DEP§ SL-TAGLIO'], ['Data di partenza', '30/01/2027'], ['Pulsante', 'Registra l’uscita 351 (merce in viaggio)']],
    fatto: function (h) { var t = ub(h); return !!(t && t.partito); }});
  passo(74, {titolo: 'Dove si trova? I kit SL-TAGLIO sul camion', data: '30/01/2027',
    campi: [['Dove si trova', 'SL-TAGLIO: 10 nel deposito D200, 9 ⛔ «SUL CAMION tra due depositi», 0 in W100']],
    attesa: '§KIT_TOT_CICLICO§ SL-TAGLIO in contabilità, 0 prelevabili da W100: i §KIT_DEP§ sul camion non sono né qua né là finché non arrivano.', fatto: null});
  passo(75, {data: '31/01/2027', campi: [['Trasferimento', 'quello di Gennaio, in viaggio'], ['Quantità contata all’arrivo', 'vuoto = tutti i §KIT_DEP§'], ['Data di arrivo', '31/01/2027']],
    fatto: function (h) { var t = ub(h); return !!(t && t.arrivato); }});

  // ── valori e controlli di fine mese ──
  passo(76, {titolo: 'Valorizza la rimanenza di ferro: FIFO, LIFO, costo medio, standard', data: '31/01/2027',
    campi: [['Materiale', 'FERRO, §CONTA§ kg, tutti della colata COL-0107 (fatturata a 1,02 €/kg)'], ['Costo standard (in bilancio)', '§CONTA§ × 0,95 = §VALORE§ €'], ['Domanda', 'perché con FIFO il valore è più alto dello standard?']], fatto: null});
  passo(78, {titolo: 'Scorta minima: il ferro è sotto il minimo', data: '31/01/2027',
    campi: [['Riga FERRO', 'libera §CONTA§ + in arrivo 0 = §CONTA§ kg, minima 500, massima 3.000'], ['Stato', '🔴 SOTTO SCORTA: riordina'], ['Proposta', '3.000 − §CONTA§ = §PROPOSTA§ kg']], fatto: null});
  passo(79, {titolo: 'Controlla il valore delle scorte e le differenze inventariali', data: '31/01/2027',
    campi: [['Ferro residuo', '§CONTA§ kg × 0,95 €/kg = §VALORE§ € a costo standard'], ['Prodotti finiti', 'zero: tutto spedito'], ['Semilavorati', '§KIT_TOT_CICLICO§ SL-TAGLIO nel deposito D200'], ['Differenze inventariali', '14,60 € di un kit mancante (21/01) e 11,40 € di ferro mancante (27/01)']], fatto: null});


  // ── Fase 0 (studio indipendente del 20/12/2026): testi, risultati attesi e date allineati al mese reale ──
  // Ogni numero qui sotto è quello che il gestionale produce partendo dalla fixture di fine Dicembre
  // (collaudo tests/esercizio-gennaio-v2.js, che confronta i testi con lo stato del motore).
  function testo(i, d) { var p = E.passi[i]; Object.keys(d).forEach(function (k) { p[k] = d[k]; }); }
  var RF = "Per OGNI compito aperto: imposta la data di lavoro; copia nel campo 1 l’origine mostrata, nel 2 l’UdC mostrata (oppure il codice materiale), lascia la quantità intera, copia nel 4 la destinazione proposta e premi «Conferma il compito». Ripeti fino a coda vuota. Destinazioni e UdC si leggono dalla schermata, non si inventano.";
  testo(14, {attesa: 'F-01 con due fasci da 1.000 kg e F-03 con 900 kg della colata COL-0107; F-02 con le colate di Dicembre. Nessuna scrittura: il ferro era già in contabilità con la MIGO.'});
  testo(16, {nota: 'Premi Apri nel tutor, scegli l’ordine dei 3.000 kg di Gennaio, scrivi FR-2027-014 nel numero fattura, 2900 nella quantità (i 100 kg resi non si pagano) e 1,02 nel prezzo. Spunta «Accetto la differenza di prezzo», data 08/01/2027. Risultato: 2.900 + 58 di differenza prezzo + IVA 650,76 = 3.608,76 € di debito verso Acciaierie Umbre.'});
  testo(17, {nota: 'Due articoli, due ordini: ognuno ha la sua distinta (8 kg per TR-STD, 10 kg per TR-ALTA) e il suo ciclo.'});
  testo(18, {nota: 'Lo staging sposta il ferro dalle cataste alla zona bordo linea PSA-L1: è il magazzino che serve la produzione.'});
  testo(19, {attesa: '3.240 kg in PSA-L1: prima le colate di Dicembre da §UBIC§ (§LOTTI§), poi la colata COL-0107 da F-01 e F-03. In F-03 restano §DOPO_PROD§ kg. Nessun consumo e nessuna scrittura: il ferro ha solo cambiato posto.', nota: RF});
  testo(20, {attesa: 'Due prelievi 261: 2.240 kg × 0,95 = 2.128 € e 1.000 kg × 0,95 = 950 € passano dal magazzino al consumo dell’ordine (conto 70).'});
  testo(21, {data: '11/01/2027', campi: [['Ordine', 'quello delle 280 TR-STD'], ['Fase', 'Taglio'], ['Attrezzaggio', '0'], ['Ore', '70'], ['Quantità fase', '280'], ['Data', '11/01/2027']],
    attesa: 'Conferma del Taglio: 70 ore × 28 €/h = 1.960 € di lavorazione sull’ordine.'});
  testo(22, {data: '12/01/2027', campi: [['Ordine', 'quello delle 280 TR-STD'], ['Fase', 'Piegatura'], ['Attrezzaggio', '0'], ['Ore', '56'], ['Quantità fase', '280'], ['Data', '12/01/2027']],
    attesa: 'Conferma della Piegatura: 56 ore × 28 €/h = 1.568 €. Le fasi si confermano nell’ordine del ciclo.'});
  testo(23, {campi: [['TR-STD', 'fase Saldatura · 0 di attrezzaggio · 112 ore · 280 pezzi'], ['TR-ALTA', 'nessuna fase da scegliere: una conferma unica con 3 ore di attrezzaggio e 95 ore di lavorazione (taglio 25 + piegatura 20 + saldatura 50)'], ['Data', '12/01/2027']],
    attesa: 'Saldatura TR-STD 112 h = 3.136 €; TR-ALTA 98 h = 2.744 €. Le TR-STD si confermano fase per fase, le TR-ALTA (prolunghe con numero di serie) con un’unica conferma: lo decide il ciclo di ciascun articolo.'});
  testo(24, {attesa: 'Entrata da produzione a costo standard: 280 × 31,40 = 8.792 € e 100 × 36,94 = 3.694 €. Nascono 8 compiti PUTAWAY.'});
  testo(25, {nota: RF});
  testo(27, {attesa: 'Movimento 344: 50 TR-ALTA da liberi a bloccati, non vendibili. Compito BLOCCO verso Q-ZONE. Nessuna scrittura: la merce resta nostra e a bilancio.'});
  testo(30, {attesa: 'Q-ZONE vuota; 100 TR-ALTA di nuovo disponibili per Delta.'});
  testo(32, {attesa: 'Il pallet da 30 TR-STD è in 03-04-1, in fondo al magazzino.'});
  testo(33, {attesa: '3 compiti TRASF di classe A: il pallet da 30 TR-STD torna da 03-04-1 a 01-03-2, vicino alla spedizione; le due TR-ALTA passano da 01-04-1 e 01-04-2 a 02-01-1 e 02-01-2. Nessuna scrittura: cambia solo il posto.'});
  testo(34, {attesa: 'Guarda la mappa: il pallet da 30 TR-STD è di nuovo in 01-03-2, le TR-ALTA in 02-01-1 e 02-01-2.'});
  testo(37, {attesa: 'Consegna di Beta creata e in attesa dell’ondata. Nessuna uscita merci e nessuna scrittura.'});
  testo(38, {attesa: 'Consegna di Delta creata, anche lei in attesa dell’ondata.'});
  testo(39, {attesa: 'L’ondata raggruppa le 2 consegne: 6 compiti PICK (4 pallet TR-STD e 2 TR-ALTA) in un solo giro.'});
  testo(40, {data: '14/01/2027'});
  testo(41, {attesa: '300 pezzi in GI-ZONE (200 TR-STD e 100 TR-ALTA). Giacenza contabile invariata: nessun costo del venduto finché la merce non parte.'});
  testo(43, {attesa: '4 colli da 50 TR-STD, ognuno con il suo SSCC di 18 cifre: 50 × 12 kg + 25 = 625 kg a collo.'});
  testo(44, {attesa: '2 colli da 50 TR-ALTA: 50 × 15 kg + 25 = 775 kg a collo.'});
  testo(45, {attesa: 'Un trasporto, due clienti, 6 colli da caricare.'});
  testo(46, {attesa: 'Motrice: 6 colli su 6 in 4 posti a terra (2 pile da due colli di TR-STD). Furgone: 1 collo su 6. Le TR-ALTA non si impilano: 775 kg pesano più dei 700 che il pallet regge sopra. Nessuna scrittura.'});
  testo(47, {attesa: '4 colli di Beta caricati. Un collo letto due volte viene rifiutato.'});
  testo(48, {attesa: '2 tag letti in un solo passaggio: 6 colli su 6 caricati. La pagina mostra il codice EPC derivato da ogni SSCC.'});
  testo(49, {attesa: 'Uscita merci 601: 200 TR-STD × 31,40 = 6.280 € e 100 TR-ALTA × 36,94 = 3.694 € diventano costo del venduto (conto 41). Il DDT è pronto.'});
  testo(50, {data: '15/01/2027'});
  testo(51, {attesa: 'Fattura di Beta: 200 × 60,00 = 12.000 € + trasporto, IVA 22%; il credito verso Beta nasce adesso.'});
  testo(52, {attesa: 'Ordine di reso di Beta: la merce deve ancora tornare. Nessuna scrittura.'});
  testo(53, {attesa: 'Entrata 651 di 10 TR-STD: tornano a magazzino a 31,40 € = 314 €.'});
  testo(57, {attesa: 'Rottamazione 555: 10 × 31,40 = 314 € di perdita (conto 69). TR-STD disponibili: 80, proprio quelle di Gamma.'});
  testo(58, {attesa: 'Senza ondate la consegna crea subito i suoi compiti: 2 PICK di TR-STD (50 e 30) verso GI-ZONE.'});
  testo(60, {attesa: '2 colli: uno da 50 (625 kg) e uno da 30 (385 kg).'});
  testo(61, {campi: [['1 · Trasporto', 'Se quello di Gamma esiste già, NON ricrearlo. Altrimenti: consegna di Gamma, vettore V20, targa CD456EF, autista Luca Esempio, porto assegnato, 21/01/2027'],
      ['2 · Fonte dei codici SSCC', 'li trovi nella tabella Colli della consegna di Gamma, colonna SSCC: 18 cifre per ogni pallet'],
      ['3 · Carico (da scrivania)', 'scrivi l’SSCC completo di un collo, data 21/01/2027, premi Carica il collo; ripeti per il secondo']],
    attesa: 'Trasporto con 2 colli caricati senza pistola: stesso risultato, più lento e con più rischio di errore di battitura.',
    nota: 'Il numero di consegna identifica il documento con 80 transenne; i due SSCC identificano i due pallet fisici (50 e 30). Non sono intercambiabili. Non ripetere l’imballo né la creazione del trasporto.'});
  testo(62, {attesa: 'Uscita merci 601: 80 × 31,40 = 2.512 € di costo del venduto. TR-STD a zero: tutti gli ordini del mese sono partiti.'});
  testo(63, {data: '21/01/2027', campi: [['Criterio', 'valore dei consumi e delle vendite del mese a costo standard'], ['Leggi', 'classe di TR-STD, TR-ALTA, FERRO e SL-TAGLIO e quante conte all’anno prevede l’inventario a rotazione']]});
  testo(64, {data: '27/01/2027', campi: [['Tipo', 'ubicazioni scelte'], ['Ubicazioni', 'F-01, F-03, §UBIC_KIT§'], ['Tolleranza', '10 (euro)'], ['Data', '27/01/2027']],
    attesa: 'Documento con 3 posizioni: F-01 vuota, F-03 §DOPO_TERZISTA§ kg di FERRO, §UBIC_KIT§ vuota (i kit sono già nel deposito D200). Nessuna scrittura.'});
  testo(65, {data: '27/01/2027', campi: [['Data di riferimento', '27/01/2027'], ['Lista', 'conta cieca: le quantità a sistema non si vedono']]});
  testo(66, {data: '27/01/2027'});
  testo(67, {data: '27/01/2027', campi: [['F-03 · Quantità effettivamente contata', '§CONTA§'], ['§UBIC_KIT§ · Quantità effettivamente contata', '0'], ['Contato da', 'il tuo nome']],
    nota: 'Conta solo quello che vedi: in F-03 §CONTA§ kg, in §UBIC_KIT§ nulla. Se trovi materiale che il documento non prevede, non inserirlo: chiedi al docente di verificare la mappa e i trasferimenti.'});
  testo(68, {data: '27/01/2027', nota: 'Riconta F-03: §CONTA§ kg. La sola differenza prevista è il ferro. Inserisci il nome del secondo contatore, diverso dal tuo.'});
  testo(69, {data: '27/01/2027', campi: [['Data', '27/01/2027']], attesa: 'F-03 ora riporta §CONTA§ kg; i 12 kg mancanti vanno nella zona differenze 999. Ubicazioni sbloccate. Ancora nessuna scrittura.'});
  testo(70, {data: '27/01/2027', campi: [['Data', '27/01/2027']], attesa: 'Movimento 711: 12 kg × 0,95 = 11,40 € di differenza inventariale (conto 65).'});
  testo(71, {data: '25/01/2027', campi: [['Da dove parte', 'dal magazzino W100 al deposito esterno D200'], ['Materiale', 'SL-TAGLIO'], ['Quantità da trasferire', '§KIT_DEP§'], ['Data', '25/01/2027'], ['Arrivo previsto', '26/01/2027']],
    nota: 'Il deposito D200 tiene i semilavorati di scorta: liberare §UBIC_KIT§ fa spazio in corsia 03. Negli ERP enterprise è un ordine di trasferimento (tipo UB) tra due depositi della stessa azienda.'});
  testo(72, {data: '25/01/2027', campi: [['Data di lavoro', '25/01/2027'], ['Compiti', 'il «Prelievo per il deposito esterno» da §UBIC_KIT§ verso GI-ZONE']],
    attesa: '§KIT_DEP§ SL-TAGLIO in banchina GI-ZONE: stato del trasferimento «prelevato, pronto da spedire».', nota: RF});
  testo(73, {data: '25/01/2027', campi: [['Trasferimento', 'quello di Gennaio · W100 → D200 · §KIT_DEP§ SL-TAGLIO'], ['Data di partenza', '25/01/2027'], ['Pulsante', 'Registra l’uscita 351 (merce in viaggio)']],
    attesa: 'Stato 🚚 «IN VIAGGIO: non è né qua né là». Tabella per luogo, SL-TAGLIO: W100 0 + in viaggio §KIT_DEP§ + D200 §KIT_D200§ = §KIT_TOT_CICLICO§ contabili. Nessuna scrittura.'});
  testo(74, {data: '25/01/2027', percorso: 'WMS → Mappa delle ubicazioni → «🔎 Dove si trova?» SL-TAGLIO; poi WMS → Arretrato e scadenze'});
  testo(75, {data: '26/01/2027', campi: [['Trasferimento', 'quello di Gennaio, in viaggio'], ['Quantità contata all’arrivo', 'vuoto = tutti i §KIT_DEP§'], ['Data di arrivo', '26/01/2027']],
    attesa: 'Stato «arrivato il 26/01/2027». SL-TAGLIO: W100 0 + in viaggio 0 + D200 §KIT_TOT_CICLICO§ = §KIT_TOT_CICLICO§. Nessuna scrittura.'});
  testo(76, {data: '28/01/2027', nota: 'Lettura e ragionamento: spunta a mano. In questo sistema il magazzino è a costo standard; le differenze verso il prezzo pagato sono nel conto 63 (150 alla MIGO − 5 al reso + 58 alla MIRO − 271,70 al rientro da Tosi: 180,50 di lavorazione + 144,40 di ferro = 324,90 contro 596,60 di standard per 19 TR-STD, cioè transenne costate meno dello standard).'});
  testo(77, {data: '28/01/2027', attesa: 'Tutte le righe «quadra»: TR-STD 0, TR-ALTA 0, SL-TAGLIO §KIT_TOT_CICLICO§ (tutti nel deposito D200), FERRO §CONTA§ in F-03.'});
  testo(78, {data: '28/01/2027', attesa: 'Avviso rosso in alto: «1 materiale sotto la scorta minima: FERRO → riordina §PROPOSTA§ kg». Le transenne non hanno un minimo impostato: riga grigia.'});
  testo(79, {data: '28/01/2027'});
  testo(80, {data: '28/01/2027'});
  testo(81, {data: '28/01/2027'});

  // Dati concreti dei passi nuovi di qualità e reso 122 che stanno dentro questo flusso d'acquisto
  // (collaudati sui motori veri): il compositore li applica ai 44 passi aggiuntivi con lo stesso ID.
  // Fase 2 (20/12/2026): i 44 passi nuovi nella trama di Gennaio, giorno per giorno. Ogni numero qui è quello che il
  // gestionale produce davvero (collaudo tests/esercizio-gennaio-v2-scenario.js, controllo «dice»).
  root.MSA_W5V2_DATI = {
    // ── 04/01 · sicurezza del turno ──
    'w5v2-safe01': {data: '04/01/2027', campi: [['Tipo', 'DPI'], ['Turno', '1'], ['Zona', 'corsie 01-03'], ['Operatore', 'il tuo nome'], ['Controlli osservati', 'scarpe S3, guanti, gilet ad alta visibilità'], ['Esito', 'idoneo'], ['Data', '04/01/2027']],
      attesa: 'Checklist DPI del 04/01 registrata come idonea: è la prima cosa del turno, prima di salire su un carrello.'},
    'w5v2-safe02': {data: '04/01/2027', campi: [['Tipo', 'Carrello'], ['Carrello', 'C01'], ['Controlli osservati', 'forche, catene, freni, clacson, luci, batteria all’80%'], ['Esito', 'idoneo'], ['Data', '04/01/2027']],
      attesa: 'Preuso del carrello C01 registrato idoneo. Se un controllo fallisce l’esito è «non idoneo» e il carrello resta fermo.'},
    'w5v2-safe03': {data: '04/01/2027', campi: [['Tipo', 'Portata'], ['Ubicazione', '§UBIC_KIT§ (la cella dei kit)'], ['Portata della cella', '1000 kg (dal cartello)'], ['Carico più pesante previsto', '775 kg (un pallet di TR-ALTA)'], ['Controlli osservati', 'cartello leggibile, montanti integri'], ['Esito', 'idoneo'], ['Data', '04/01/2027']],
      attesa: 'Verifica di portata idonea: 775 kg stanno sotto i 1.000 kg della cella. Con un carico maggiore della portata il programma non accetta «idoneo».'},
    'w5v2-safe05': {data: '04/01/2027', campi: [['Tipo', 'Pedoni'], ['Zona', 'corsia pedonale parete est'], ['Controlli osservati', 'strisce gialle integre, specchio all’incrocio'], ['Esito', 'idoneo'], ['Data', '04/01/2027']],
      attesa: 'Ispezione dei percorsi pedonali registrata: pedoni e carrelli restano separati.'},
    // ── 05/01–08/01 · qualità e reso al fornitore ──
    'w5v2-qm01': {data: '05/01/2027', campi: [['Materiale con piano', 'FERRO · origine 01'], ['Controllo automatico', 'Attiva'], ['Campionamento', 'numero fisso: 5 prelievi, Ac 0'], ['Giorni per il controllo', '2'], ['Data', '05/01/2027 (prima che arrivi il camion)']],
      attesa: 'Da ora ogni entrata 101 di ferro finisce in Q-ZONE con un lotto di controllo: nessun chilo va a scaffale senza decisione.'},
    'w5v2-qm02': {data: '07/01/2027', campi: [['Ordine', 'quello dei 3.000 kg di Gennaio'], ['Quantità contata', 'vuoto = 3.000 come sul DDT'], ['Numero DDT', 'DDT-AU-0107'], ['Lotto (colata dal certificato)', 'COL-0107'], ['Visibilmente danneggiati', '100 · tubi piegati nel trasporto'], ['Data', '07/01/2027']],
      attesa: 'Entrata 101 registrata e lotto QM aperto: i 3.000 kg sono in magazzino ma bloccati in Q-ZONE fino alla decisione.'},
    'w5v2-qm03': {data: '07/01/2027', campi: [['Lotto', 'quello appena creato dalla MIGO'], ['Diametro (5 misure)', '20;20,1;19,9;20;20'], ['Spessore (5 misure)', '2;2;2,1;2;2'], ['Certificato 3.1', 'si;si;si;si;si'], ['Nessuna piega', 'si;si;si;no;si'], ['Addetto', 'il tuo nome'], ['Data', '07/01/2027']],
      attesa: '1 osservazione difettosa su 5 con Ac 0: il lotto non si può accettare così com’è.'},
    'w5v2-qm04': {data: '07/01/2027', campi: [['Codice', 'RP · rifiuto parziale'], ['Quantità rifiutata', '100'], ['Motivo', 'tubi piegati nel trasporto'], ['Verbale della cernita', 'cernita integrale dei fasci: 100 kg piegati, resto conforme'], ['Data', '07/01/2027']],
      attesa: '2.900 kg accettati con 3 missioni RF verso F-01 e F-03; 100 kg restano isolati in Q-ZONE e nasce l’avviso Q2 al fornitore.'},
    'w5v2-qm05': {data: '07/01/2027', campi: [['Pistola RF', 'conferma i 3 PUTAWAY del ferro accettato (verso F-01, F-01, F-03)'], ['Merce bloccata', 'controlla che i 100 kg rifiutati siano ancora in Q-ZONE']],
      attesa: 'Ferro libero §FERRO§ + 2.900 kg; i 100 kg rifiutati non sono prelevabili.'},
    'w5v2-ret01': {data: '08/01/2027', campi: [['Lotto QM rifiutato', 'quello del ferro di Gennaio'], ['Quantità da rendere', '100'], ['Movimento', '122 · reso sul ricevimento'], ['Accordo', 'rimborso · RMA AU-0107'], ['Scadenza', '15/01/2027'], ['Data', '08/01/2027']],
      attesa: 'Pratica di reso aperta collegata alla MIGO originale e un compito RF da Q-ZONE a GI-ZONE.'},
    'w5v2-ret02': {data: '08/01/2027', campi: [['Data di lavoro', '08/01/2027'], ['Pistola RF', 'conferma il compito RESO da Q-ZONE a GI-ZONE: 100 kg, colata COL-0107']],
      attesa: 'I 100 kg sono in zona spedizione, pronti per il DDT di reso.'},
    'w5v2-ret03': {data: '08/01/2027', campi: [['Pratica', 'quella di Gennaio'], ['Numero DDT di reso', 'DR-2027-001'], ['Data', '08/01/2027']],
      attesa: 'Il DDT documenta la merce che esce, ma il magazzino non scende ancora: lo scarico lo fa il 122.'},
    'w5v2-ret04': {data: '08/01/2027', campi: [['Pratica', 'quella di Gennaio'], ['Pulsante', 'Registra l’uscita 122'], ['Data', '08/01/2027']],
      attesa: 'Ferro: §DOPO_ENTRATA§ → §DOPO_RESO§ kg. La MIRO successiva fatturerà solo 2.900 kg.'},
    // ── 11/01 · Bau Alpen e l'Officina Tosi ──
    'w5v2-sub01': {data: '11/01/2027', campi: [['Prima: Vendite → Ordini (VA01)', 'cliente C510 Bau Alpen GmbH (Innsbruck), TR-STD, 19, riferimento BAU-ALPEN-GEN, data 11/01/2027, consegna 22/01/2027'],
        ['Poi: MM → Conto lavoro · 1', 'terzista F498 Officina Meccanica Tosi, cosa deve produrre TR-STD, quantità 19, prezzo della sola lavorazione 9,50, data 11/01/2027, consegna prevista 21/01/2027']],
      attesa: 'Ordine di conto lavoro a Tosi: 19 × 9,50 € = 180,50 € di sola lavorazione. Il sistema calcola i componenti da mandargli: 152 kg di FERRO (8 kg per transenna).',
      nota: 'Perché un terzista: la linea è occupata fino al 13/01 con le 280 TR-STD e le 100 TR-ALTA, e Bau Alpen vuole la merce il 22/01.'},
    'w5v2-sub02': {data: '11/01/2027', campi: [['Ordine', 'quello di Tosi'], ['Quantità da mandare', 'vuota = quanto serve (152 kg)'], ['Data', '11/01/2027']],
      attesa: 'MIGO 541: 152 kg escono dalla catasta F-03 verso Tosi. Nessuna scrittura contabile: il ferro resta nostro, cambia solo il luogo.'},
    'w5v2-sub03': {data: '11/01/2027', campi: [['Leggi', 'Officina Tosi · FERRO · 152 kg · valore a costo standard'], ['Confronta', 'la giacenza di ferro dell’azienda: §DOPO_PROD§ kg, di cui 152 fuori dallo stabilimento']],
      attesa: 'In azienda risultano ancora §DOPO_PROD§ kg di ferro, ma prelevabili dalle cataste sono §DOPO_TERZISTA§ kg: 152 kg sono da Tosi.'},
    // ── 13/01 · il carrello urta un pallet; il posto di picking ──
    'w5v2-safe04': {data: '13/01/2027', campi: [['Tipo', 'Carrello'], ['Carrello', 'C01'], ['Controlli osservati', 'controllo dopo l’urto contro il pallet di TR-ALTA'], ['Difetto', 'punta della forca sinistra piegata'], ['Esito', 'non idoneo'], ['Data', '13/01/2027']],
      attesa: 'C01 non idoneo e bloccante: da ora si lavora con C02 finché la manutenzione non lo ripara.'},
    'w5v2-safe06': {data: '13/01/2027', campi: [['Autore', 'il tuo nome'], ['Ricevente', 'il responsabile del turno 2 (nome diverso dal tuo)'], ['Note', 'carrello C01 fermo (forca piegata), usare C02; pallet di TR-ALTA in quarantena in attesa del controllo'], ['Data', '13/01/2027']],
      attesa: 'Passaggio di consegne scritto: chi arriva sa del carrello fermo e del pallet bloccato senza doverlo scoprire.'},
    'w5v2-rep01': {data: '13/01/2027', campi: [['Ubicazione', '01-04-1'], ['Perché questa', 'è la più vicina alla baia di spedizione'], ['Materiale riservato', 'TR-STD'], ['Minimo', '0'], ['Massimo', '50']],
      attesa: 'Regola salvata: 01-04-1 è riservata alle TR-STD. Oggi è vuota, quindi è già al minimo e il sistema propone un pallet intero da 50.'},
    'w5v2-rep02': {data: '13/01/2027', campi: [['Ubicazione da reintegrare', '01-04-1'], ['Data operativa', '13/01/2027'], ['Pulsante', 'Crea compiti di reintegro']],
      attesa: 'Un compito di trasferimento: il pallet da 50 TR-STD più vecchio dalla riserva a 01-04-1.'},
    'w5v2-rep03': {data: '13/01/2027', campi: [['Data di lavoro', '13/01/2027'], ['Pistola RF', 'conferma il compito di reintegro verso 01-04-1']],
      attesa: 'TR-STD sempre 280: cambia solo l’ubicazione di un pallet. Domani le ondate preleveranno anche dal posto di picking.'},
    // ── 15/01 · il viaggio di Beta e Delta ──
    'w5v2-pod01': {data: '15/01/2027', campi: [['Trasporto', 'quello di Beta e Delta (V10, motrice AB123CD)'], ['Data partenza prevista', '15/01/2027'], ['Ora partenza', '14:30'], ['Sequenza delle fermate', 'C100, C200'], ['Ordine del giro', 'prima Beta (C100), poi Delta (C200)'], ['Km delle tratte', '38; 52; 61 (magazzino → Beta → Delta → rientro)'], ['Pulsanti', 'Calcola il giro, poi Salva']],
      attesa: 'Giro salvato prima del carico: fermate in ordine di consegna, orari previsti e preventivo del vettore. Dopo il primo collo caricato il giro non si cambia più.'},
    'w5v2-pod02': {data: '15/01/2027', campi: [['Evento', 'Arrivo'], ['Fermata', 'C100 Beta'], ['Data', '15/01/2027'], ['Ora', '16:30']],
      attesa: 'Arrivo effettivo registrato: la puntualità si misura su questo orario, non su quello promesso.'},
    'w5v2-pod03': {data: '15/01/2027', campi: [['POD di Beta', 'consegnata, 200, ricevente «Paolo, capocantiere Beta», riferimento «DDT firmato», nota «firmato con riserva: 10 transenne con saldatura da verificare», ore 16:50'],
        ['Poi', 'ripartenza da Beta 17:00, arrivo da Delta 18:10, POD di Delta consegnata 100 ore 18:30, ripartenza 18:40'], ['Rientro', 'ore 19:50, 151 km']],
      attesa: 'Due prove di consegna collegate ai DDT. La riserva scritta da Beta è la prova che servirà al reclamo.'},
    'w5v2-epal01': {data: '15/01/2027', campi: [['Prima riga', 'uscita, V10, il trasporto di Beta e Delta, DDT di Beta, 4 EPAL, riferimento EPAL-BETA-0115'], ['Seconda riga', 'uscita, V10, stesso trasporto, DDT di Delta, 2 EPAL, riferimento EPAL-DELTA-0115'], ['Data', '15/01/2027']],
      attesa: '6 EPAL in uscita con V10, uno per collo: da ora il vettore ce li deve restituire.'},
    // ── 18/01 · il reclamo di Beta ──
    'w5v2-pod04': {data: '18/01/2027', campi: [['Leggi', 'la fermata di Beta del 15/01: ricevente, DDT firmato e la riserva sulle 10 transenne'], ['Confronta', 'il reso di Beta appena aperto: stessa fattura, stessa consegna, 10 TR-STD']],
      attesa: 'Il reso di Beta è collegato a una consegna con prova firmata e riserva scritta: il reclamo è documentato.'},
    'w5v2-pod05': {data: '18/01/2027', campi: [['Trasporto', 'quello del 15/01'], ['Vettore', '380'], ['Carburante', '0'], ['Pedaggi', '24,60'], ['Accessori', '0'], ['Data', '18/01/2027'], ['Ora', '09:00']],
      attesa: 'Consuntivo di 404,60 €: il monitor confronta il costo con il preventivo e la puntualità con gli orari previsti. Viaggio chiuso.'},
    // ── 21/01 · inventario a rotazione, Tosi, cross-docking ──
    'w5v2-cyc01': {data: '21/01/2027', campi: [['Classe', 'C'], ['Addetto alla pianificazione', 'Responsabile magazzino'], ['Tolleranza', '10'], ['Data', '21/01/2027']],
      attesa: 'Documento di classe C con una riga: §KIT_W100§ kit SL-TAGLIO in §UBIC_KIT§ (le transenne di classe C sono già tutte spedite).'},
    'w5v2-cyc02': {data: '21/01/2027', campi: [['Attiva', 'operatore Responsabile magazzino, 21/01/2027'], ['Prima conta', 'il tuo nome: §KIT_DEP§ kit'], ['Riconta', 'un collega (nome diverso dal tuo): §KIT_DEP§ kit']],
      attesa: 'Libro §KIT_W100§, contati §KIT_DEP§: la differenza fa scattare la riconta e un secondo operatore la conferma.'},
    'w5v2-cyc03': {data: '21/01/2027', campi: [['Approvazione', 'approvatore Capo reparto (né chi ha pianificato né chi ha contato), motivo «kit usato a Dicembre per riparare una transenna senza registrare il prelievo»'], ['Chiusura LI20', 'operatore Responsabile magazzino'], ['Registrazione LI21', 'stessa data 21/01/2027']],
      attesa: 'Movimento 711 di 1 kit × 14,60 € = 14,60 € di differenza inventariale: SL-TAGLIO da §KIT_TOT§ a §KIT_TOT_CICLICO§. Al deposito D200 ne andranno §KIT_DEP§.'},
    'w5v2-sub04': {data: '21/01/2027', campi: [['Ordine', 'quello di Tosi'], ['Pezzi arrivati', 'vuoto = tutti i 19'], ['Data', '21/01/2027']],
      attesa: '19 TR-STD entrano a costo standard nella zona ricevimento; nello stesso documento il 543 consuma i 152 kg presso Tosi.'},
    'w5v2-sub05': {data: '21/01/2027', campi: [['Leggi', 'mandato 152 kg · consumato 152 kg · ricevuti 19'], ['Stock presso i terzisti', 'nessun materiale']],
      attesa: 'Ferro dell’azienda: §DOPO_PROD§ → §DOPO_TERZISTA§ kg. In contabilità il ferro presso Tosi è diventato valore delle transenne.'},
    'w5v2-cross01': {data: '21/01/2027', campi: [['Innovazione → Prelievo a ondate e cross-docking', 'prelievo a ondate no, cross-docking sì, Salva'], ['Poi Vendite → Consegne (VL01N)', 'ordine BAU-ALPEN-GEN, data 21/01/2027']],
      attesa: 'Un solo compito PICK da GR-ZONE a GI-ZONE per le 19 transenne di Tosi: nessuna messa a scaffale.'},
    'w5v2-cross02': {data: '21/01/2027', campi: [['Data di lavoro', '21/01/2027'], ['Pistola RF', 'conferma il PICK cross-dock: GR-ZONE → GI-ZONE, 19 TR-STD'], ['Poi', 'Innovazione → Prelievo a ondate e cross-docking: cross-docking no, Salva']],
      attesa: 'Le 19 transenne sono in zona spedizione: hanno attraversato il magazzino senza toccare uno scaffale.'},
    // ── 22/01 · il camion per l'Austria, il richiamo, gli EPAL ──
    'w5v2-cross03': {data: '22/01/2027', campi: [['Imballo', 'consegna di Bau Alpen, pallet EUR, 50 per collo → 1 collo (21/01)'], ['Trasporto', 'V20, targa EF789GH, autista Karl Beispiel, porto franco, 22/01/2027'], ['Carico', 'il collo di Bau Alpen da scrivania, 22/01'], ['Partenza', '22/01/2027']],
      attesa: 'Uscita merci 601 e DDT della consegna di Bau Alpen: TR-STD di nuovo a zero.'},
    'w5v2-int01': {data: '22/01/2027', campi: [['Numero CMR', 'CMR-2027-001'], ['Trasporto e DDT', 'quelli di Bau Alpen'], ['Mittente', 'Ferro & Transenne Srl'], ['Destinatario', 'Bau Alpen GmbH, Innsbruck'], ['Vettore', 'V20'], ['Paesi', 'IT → AT'], ['Colli e massa', '1 collo, 253 kg (19 × 12 kg + 25 kg di pallet)'], ['Merce', '19 transenne standard in acciaio su 1 pallet EUR'], ['Data', '22/01/2027']],
      attesa: 'CMR in bozza collegata al DDT: la firmano mittente, vettore e destinatario. Il programma la rifiuta se il DDT non è di quel trasporto o se i paesi coincidono.'},
    'w5v2-int02': {data: '22/01/2027', campi: [['Trasporto', 'quello di Bau Alpen'], ['Responsabile', 'il tuo nome'], ['Esito', 'non applicabile'], ['Classificazione', 'merce ordinaria'], ['Motivo', 'solo transenne in acciaio verniciato: nessuna merce pericolosa nel carico'], ['Data', '22/01/2027']],
      attesa: 'Verifica ADR scritta. Se nel carico ci fosse merce pericolosa l’esito sarebbe «richiede specialista»: non la autorizza il magazzino.'},
    'w5v2-fefo01': {data: '22/01/2027', campi: [['Materiale e lotto', 'FERRO · §COLATA§'], ['Prima', 'Analizza tracciabilità: la colata è nelle TR-STD di Beta e del Comune di Gamma'], ['Data', '22/01/2027'], ['Motivo', 'avviso del fornitore F100: certificato 3.1 della colata con carbonio fuori tolleranza'], ['Poi', 'Apri richiamo e blocca lotti']],
      attesa: 'Richiamo aperto sulla colata §COLATA§ e su tutti i lotti a valle: nessuna giacenza da bloccare in magazzino, due clienti da avvisare.'},
    'w5v2-fefo02': {data: '22/01/2027', campi: [['Pratica', 'il richiamo appena aperto'], ['Consegna', 'quella di Beta (200 TR-STD)'], ['Esito', 'contattato'], ['Nota', 'telefonato a Paolo (Beta): transenne in uso in un cantiere stradale, le segnano'], ['Data', '22/01/2027']],
      attesa: 'Riscontro di Beta registrato nella pratica.'},
    'w5v2-fefo03': {data: '22/01/2027', campi: [['Consegna', 'quella del Comune di Gamma (80 TR-STD)'], ['Esito', 'contattato'], ['Nota', 'mail all’ufficio tecnico del Comune di Gamma'], ['Data', '22/01/2027']],
      attesa: 'Tutti i clienti della tracciabilità hanno un riscontro.'},
    'w5v2-epal02': {data: '22/01/2027', campi: [['Movimento', 'rientro'], ['Vettore', 'V10'], ['Numero EPAL', '4'], ['Riferimento', 'BUONO-V10-0122'], ['Data', '22/01/2027']],
      attesa: 'Rientro registrato: V10 ha restituito 4 pallet su 6.'},
    'w5v2-epal03': {data: '22/01/2027', campi: [['Vettore', 'V10'], ['Calcolo', '6 usciti − 4 rientrati = 2 da rientrare'], ['Verificato da', 'il tuo nome'], ['Data', '22/01/2027']],
      attesa: 'Saldo del vettore confermato: 2 EPAL ancora da recuperare.'},
    // ── 25/01 · le conferme del richiamo ──
    'w5v2-fefo04': {data: '25/01/2027', campi: [['Beta', 'esito confermato, nota «Beta conferma per scritto: 190 transenne isolate in cantiere in attesa del ritiro»'], ['Comune di Gamma', 'esito confermato, nota «il Comune conferma: 80 transenne in deposito comunale, non usate»'], ['Data', '25/01/2027']],
      attesa: 'Conferme scritte registrate. Il richiamo resta aperto: si chiude solo quando le transenne rientrano con un reso autorizzato.'},
    // ── 28/01 · i pallet mancanti ──
    'w5v2-epal04': {data: '28/01/2027', campi: [['Vettore', 'V10'], ['EPAL contestati', '2'], ['Numero pratica', 'EPAL-DIFF-V10-01'], ['Motivo', 'EPAL usciti il 15/01 e non rientrati dopo il saldo del 22/01'], ['Data', '28/01/2027']],
      attesa: 'Contestazione aperta: i 2 pallet si recuperano o si addebitano al vettore.'}
  };
  ['titolo', 'campi', 'attesa', 'nota', 'percorso'].forEach(function (k) {
    E.passi.forEach(function (p) { if (p[k] != null) p[k] = riempi(p[k]); });
    Object.keys(root.MSA_W5V2_DATI).forEach(function (id) { var d = root.MSA_W5V2_DATI[id]; if (d[k] != null) d[k] = riempi(d[k]); });
  });
  // Rifinitura (Claude, 20/12/2026): le indicazioni della guida luminosa (nuvoletta e valore da scrivere) arrivano dal
  // vecchio Gennaio e parlavano di 3.000 kg, 2.850 kg, 438 kg, 29/01, ordini 10000001… mentre i testi di Gennaio V2 dicono
  // altro, e in alcuni passi indicavano caselle di un'operazione diversa.
  var NUM = /\d[\d.,:\/]*\d|\d/g;
  function nn(x) { x = String(x).replace(/[.,:\/]$/, ''); var d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(x); if (d) return d[3] + '-' + d[2] + '-' + d[1];
    if (/^\d{4}-\d{2}-\d{2}$/.test(x)) return x; if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(x) || /^\d+,\d+$/.test(x)) x = x.replace(/\./g, '').replace(',', '.');
    return isNaN(+x) ? x : String(+x); }
  function numeriDi(t) { return (String(t).match(NUM) || []).map(nn); }
  function testoV2(p) { return [p.titolo, p.attesa, p.nota, p.percorso].concat((p.campi || []).map(function (r) { return r.join(' '); })).join(' '); }
  // Un passo storico tiene le sue indicazioni scritte a mano SOLO se sono tutte vere anche in V2: ogni numero, data,
  // codice (TR-ALTA, F-02, 01-05-1, COL-…, numeri di documento) e ogni coppia «casella → valore» deve comparire nel
  // testo V2 del passo. Altrimenti le indicazioni del passo si tolgono e luce-automatica.js le rigenera dai campi V2
  // (stesse caselle illuminate per etichetta, valori di Gennaio V2 dell'allieva).
  var COD = /\b(?:[A-Z]{1,5}-[A-Z0-9]+(?:-[A-Z0-9]+)*|\d{2}-\d{2}-\d|\d{6,})\b/g;
  function norm(t) { return String(t == null ? '' : t).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function codiciDi(t) { return String(t || '').match(COD) || []; }
  function vero(p, d) {
    var tv = testoV2(p), ammessi = {}, tl = norm(tv);
    numeriDi(tv).forEach(function (n) { ammessi[n] = 1; });
    var v = d.valore === undefined ? '' : String(d.valore).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');
    var testo = [d.nome, d.serve, v, d.mostra, d.testo].join(' ');
    if (numeriDi(testo).some(function (n) { return !ammessi[n]; })) return false;
    if (codiciDi(testo).some(function (c) { return tl.indexOf(c.toLowerCase()) < 0; })) return false;
    var gen = /^(\d+) · (.*)$/.exec(d.nome || '');   // indicazione generata dai campi del vecchio Gennaio
    if (gen && d.t === 'leggi' && /VALORE \/ OPERAZIONE: /.test(d.serve || '')) {
      var val = /VALORE \/ OPERAZIONE: (.*?)\. COME:/.exec(d.serve || ''), r = (p.campi || [])[+gen[1] - 1];
      if (!r || norm(r[0]) !== norm(gen[2]) || (val && norm(r[1]) !== norm(val[1]))) return false;
    }
    if (d.nome === 'Attenzione / perché lo fai' && norm(d.serve) !== norm(p.nota)) return false;
    if (d.nome === 'Verifica il risultato' && d.serve && norm(d.serve).indexOf(norm(p.attesa)) < 0) return false;
    return true;
  }
  var rigenerati = [];
  E.passi.forEach(function (p, i) {
    if (!Array.isArray(p.punti) || /^w5v2-/.test(p.id || '')) return;
    if (!p.punti.every(function (d) { return vero(p, d); })) { delete p.punti; rigenerati.push(i); }
  });
  E.gennaioV2Luce = {rigenerati: rigenerati};
  E.gennaioV2 = {partenza: 'saldi reali di fine Dicembre', ordini: ['BETA-GEN', 'DELTA-GEN', 'GAMMA-GEN'], ferro: 3000, reso122: 100, fineFerro: PR.conta, profilo: PR};
})(typeof window === 'undefined' ? globalThis : window);
