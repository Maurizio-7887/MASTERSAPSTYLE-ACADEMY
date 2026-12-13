/* SISTEMA INTEGRATO — Manutenzione degli impianti (PM) della Ferro & Transenne.
   Impianti = i cespiti già registrati (IE03) collegati al loro centro di lavoro; il contatore ore di ogni macchina sono le ore
   macchina realmente confermate in produzione su quel centro (CO11N), non un numero inventato.
   Piani di manutenzione preventiva a ore o a giorni (IP41) e schedulazione (IP10), avvisi di guasto (IW21 · M2), ordini di
   manutenzione (IW31 · PM01 correttiva, PM02 preventiva), conferma (IW41) con ore del tecnico, fermo macchina e costo esterno,
   chiusura tecnica (TECO) e indicatori MTBF, MTTR e disponibilità.
   Contabilità: la manutenzione ORDINARIA con costo esterno passa dalla fattura passiva del fornitore sul conto 54.20 (OIC 16:
   costo dell'esercizio). La manutenzione STRAORDINARIA che aumenta capacità, produttività o vita utile si capitalizza: il
   modulo non la spesa a costo e rimanda ai Cespiti. Le ore dei tecnici interni sono già nel costo del personale: qui sono
   solo un costo figurativo per il controllo, mai una seconda registrazione. */
window.PM4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var TARIFFA_TECNICO = 32;   // €/h figurativi del manutentore interno (solo controllo, nessuna scrittura)
  var CENTRI = ['Taglio', 'Piegatura', 'Saldatura'];
  var INDOVINA = [[/taglier|sega|tagli/i, 'Taglio'], [/piega/i, 'Piegatura'], [/saldat/i, 'Saldatura']];
  function P() {
    var s = S(); if (!s.pm) s.pm = {impianti: {}, piani: [], avvisi: [], ordini: [], prog: {piano: 0, avviso: 0, ordine: 0}};
    var p = s.pm;
    (s.cespiti || []).forEach(function (c) {
      if (c.classe !== 'IMP' || p.impianti[c.codice]) return;
      var g = INDOVINA.find(function (x) { return x[0].test(c.descrizione || ''); });
      p.impianti[c.codice] = {centro: c.centro || (g ? g[1] : ''), critico: 'B'};
    });
    return p;
  }
  var cespite = function (cod) { var c = (S().cespiti || []).find(function (x) { return x.codice === String(cod || '').trim(); }); if (!c) throw Error('Impianto ' + (cod || '') + ' inesistente: registralo prima nei Cespiti (F-90).'); return c; };
  var attivi = function () { P(); return (S().cespiti || []).filter(function (c) { return c.classe === 'IMP' && !c.cessione; }); };
  function impianto(i) {
    var c = cespite(i.cespite), p = P(), centro = String(i.centro || '');
    if (centro && CENTRI.indexOf(centro) < 0) throw Error('Centro di lavoro sconosciuto.');
    p.impianti[c.codice] = {centro: centro, critico: ['A', 'B', 'C'].indexOf(i.critico) >= 0 ? i.critico : 'B'};
    N().salva(); return '<p class="lab-nota">' + c.codice + ' ' + L.esc(c.descrizione) + ': centro di lavoro ' + (centro || 'nessuno') + ', criticità ' + p.impianti[c.codice].critico + '.</p>';
  }
  // ore macchina realmente lavorate dal centro fino a quella data (conferme CO11N non stornate)
  function contatore(cod, fino) {
    var imp = P().impianti[cod]; if (!imp || !imp.centro) return 0;
    var t = 0;
    (S().produzione || []).forEach(function (o) { (o.eventi || []).forEach(function (e) {
      if (e.tipo === 'CO11N' && !e.stornato && e.centro === imp.centro && (!fino || e.data <= fino)) t += (Number(e.ore) || 0) + (Number(e.attrezzaggio) || 0);
    }); });
    return r2(t);
  }
  // ── piani preventivi (IP41) ──
  function piano(i) {
    var c = cespite(i.cespite), p = P(), tipo = i.ciclo === 'giorni' ? 'giorni' : 'ore', ogni = L.num(i.ogni, tipo === 'ore' ? 'Ogni quante ore macchina' : 'Ogni quanti giorni', 1);
    var desc = String(i.descrizione || '').trim(); if (desc.length < 5) throw Error('Scrivi che cosa si fa (es. «cambio lama e controllo tensione»).');
    if (tipo === 'ore' && !p.impianti[c.codice].centro) throw Error('Un piano a ore ha bisogno del centro di lavoro dell’impianto (Impianti).');
    var avvio = i.data ? N().data(i.data) : (c.inFunzione || c.acquisto);
    var x = {numero: 'MP' + String(++p.prog.piano).padStart(4, '0'), cespite: c.codice, descrizione: desc, ciclo: tipo, ogni: ogni, ultima: {data: avvio, ore: tipo === 'ore' ? contatore(c.codice, avvio) : 0}, ricambi: i.ricambi ? L.num(i.ricambi, 'Costo esterno stimato', 0) : 0};
    p.piani.push(x); N().salva();
    return '<p class="lab-nota">Piano <b>' + x.numero + '</b> su ' + c.codice + ': ' + L.esc(desc) + ' ogni ' + L.n0(ogni) + ' ' + tipo + ', a partire dal ' + L.fd(avvio) + '.</p>';
  }
  var piuGiorni = function (d, g) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + g); return x.toISOString().slice(0, 10); };
  function scadenze(data) {
    return P().piani.map(function (x) {
      var aperto = P().ordini.some(function (o) { return o.piano === x.numero && o.stato !== 'chiuso'; });
      if (x.ciclo === 'giorni') { var prox = piuGiorni(x.ultima.data, x.ogni); return {piano: x, prossima: L.fd(prox), scaduto: !!data && data >= prox, aperto: aperto, mancano: data ? Math.round((new Date(prox) - new Date(data)) / 864e5) + ' giorni' : ''}; }
      var ore = contatore(x.cespite, data), fatte = r2(ore - x.ultima.ore);
      return {piano: x, prossima: L.n0(x.ultima.ore + x.ogni) + ' h (ora ' + L.n0(ore) + ' h)', scaduto: fatte >= x.ogni - 1e-9, aperto: aperto, mancano: L.n0(Math.max(0, x.ogni - fatte)) + ' ore'};
    });
  }
  function schedula(i) {
    var n = N(), data = n.data(i.data), nuovi = [];
    scadenze(data).forEach(function (s) { if (s.scaduto && !s.aperto) nuovi.push(nuovoOrdine({tipo: 'PM02', cespite: s.piano.cespite, data: data, testo: s.piano.descrizione, piano: s.piano.numero}).numero); });
    n.salva();
    return '<p class="lab-nota">' + (nuovi.length ? 'Creati gli ordini preventivi <b>' + nuovi.join(', ') + '</b>.' : 'Nessun piano scaduto al ' + L.fd(data) + ': nessun ordine da creare.') + '</p>';
  }
  // ── avvisi di guasto (IW21) e ordini (IW31) ──
  function guasto(i) {
    var c = cespite(i.cespite), n = N(), data = n.data(i.data), desc = String(i.descrizione || '').trim(), p = P();
    if (desc.length < 10) throw Error('Descrivi il guasto: sintomo e dove (es. «la lama si ferma a metà taglio, rumore dal motore»).');
    var a = {numero: '1' + String(++p.prog.avviso).padStart(7, '0'), cespite: c.codice, data: data, descrizione: desc, fermo: i.fermo === 'si' || i.fermo === true, stato: 'aperto'};
    p.avvisi.push(a);
    var o = nuovoOrdine({tipo: 'PM01', cespite: c.codice, data: data, testo: desc, avviso: a.numero}); a.ordine = o.numero; a.stato = 'in lavorazione';
    n.salva(); return '<p class="lab-nota">Avviso di guasto <b>' + a.numero + '</b> (M2' + (a.fermo ? ', macchina ferma' : '') + ') e ordine correttivo <b>' + o.numero + '</b> creati. Ora conferma il lavoro quando il tecnico ha finito.</p>';
  }
  function nuovoOrdine(x) {
    var p = P(), o = {numero: '4' + String(++p.prog.ordine).padStart(7, '0'), tipo: x.tipo, cespite: x.cespite, data: x.data, testo: x.testo, piano: x.piano || '', avviso: x.avviso || '', stato: 'aperto', conferme: []};
    p.ordini.push(o); return o;
  }
  var ordine = function (num) { var o = P().ordini.find(function (x) { return x.numero === String(num || '').trim(); }); if (!o) throw Error('Ordine di manutenzione ' + (num || '') + ' inesistente.'); return o; };
  // ── conferma (IW41): ore, fermo, costo esterno e classificazione ordinaria / straordinaria ──
  function conferma(i) {
    var o = ordine(i.ordine), n = N(), data = n.data(i.data);
    if (o.stato === 'chiuso') throw Error('L’ordine ' + o.numero + ' è chiuso tecnicamente.');
    if (data < o.data) throw Error('Non si conferma prima dell’apertura dell’ordine (' + L.fd(o.data) + ').');
    var ore = L.num(i.ore, 'Ore del tecnico', 0), fermo = i.fermo == null || i.fermo === '' ? 0 : L.num(i.fermo, 'Ore di fermo macchina', 0);
    var natura = i.natura === 'straordinaria' ? 'straordinaria' : 'ordinaria', imp = i.imponibile == null || i.imponibile === '' ? 0 : L.num(i.imponibile, 'Costo esterno (imponibile)', 0);
    if (!ore && !imp) throw Error('Conferma almeno le ore del tecnico o il costo esterno.');
    if (o.tipo === 'PM02' && natura === 'straordinaria') throw Error('Un intervento del piano preventivo è manutenzione ordinaria: mantiene la macchina com’era, non la migliora.');
    var x = {data: data, ore: ore, fermo: fermo, natura: natura, imponibile: imp, nota: String(i.nota || '').trim()}, r = null, msg = '';
    if (imp > 0 && natura === 'ordinaria') {
      if (!window.FS4) throw Error('Modulo fatture passive non disponibile.');
      var rif = String(i.rif || '').trim(); if (!rif) throw Error('Scrivi il numero della fattura del manutentore esterno.');
      r = window.FS4.fatturaPassiva({fornitore: i.fornitore, conto: '54.20', rif: rif, imponibile: imp, iva: i.iva == null || i.iva === '' ? 22 : i.iva, data: data, testo: 'manutenzione ' + o.numero + ' ' + o.cespite});
      x.contabile = r.numero; x.fornitore = i.fornitore; x.rif = rif;
    } else if (imp > 0) msg = ' <b>Straordinaria</b>: ' + L.eur(imp) + ' € aumentano il valore dell’impianto (OIC 16). Non vanno a costo: registra la fattura come incremento del cespite ' + o.cespite + ' nei Cespiti.';
    o.conferme.push(x); o.stato = 'confermato';
    if (window.CE4 && window.CE4.trova) { try { var c = cespite(o.cespite); (c.manutenzioni = c.manutenzioni || []).push({data: data, tipo: natura, nota: o.numero + ' · ' + o.testo}); } catch (e) { /* solo anagrafica tecnica */ } }
    n.salva();
    return r || ('<p class="lab-nota">Ordine ' + o.numero + ' confermato: ' + L.n0(ore) + ' h tecnico (costo figurativo ' + L.eur(ore * TARIFFA_TECNICO) + ' €, già nelle paghe), ' + L.n0(fermo) + ' h di fermo.' + msg + '</p>');
  }
  function chiudi(i) {
    var o = ordine(i.ordine), n = N(), data = n.data(i.data);
    if (o.stato === 'chiuso') throw Error('Già chiuso.');
    if (!o.conferme.length) throw Error('Prima conferma il lavoro (IW41): un ordine senza conferme non si chiude.');
    o.stato = 'chiuso'; o.chiuso = data;
    if (o.piano) { var x = P().piani.find(function (p) { return p.numero === o.piano; }); if (x) x.ultima = {data: data, ore: x.ciclo === 'ore' ? contatore(x.cespite, data) : 0}; }
    if (o.avviso) { var a = P().avvisi.find(function (v) { return v.numero === o.avviso; }); if (a) a.stato = 'chiuso'; }
    n.salva(); return '<p class="lab-nota">Ordine ' + o.numero + ' chiuso tecnicamente (TECO) il ' + L.fd(data) + '.' + (o.piano ? ' Il piano ' + o.piano + ' riparte da qui.' : '') + '</p>';
  }
  // ── indicatori per impianto ──
  function report(data) {
    return attivi().map(function (c) {
      var ord = P().ordini.filter(function (o) { return o.cespite === c.codice; }), conf = [].concat.apply([], ord.map(function (o) { return o.conferme.map(function (x) { return Object.assign({tipo: o.tipo}, x); }); }));
      var guasti = P().avvisi.filter(function (a) { return a.cespite === c.codice; }).length, lavorate = contatore(c.codice, data);
      var fermo = r2(conf.filter(function (x) { return x.tipo === 'PM01'; }).reduce(function (t, x) { return t + x.fermo; }, 0));
      var esterni = r2(conf.filter(function (x) { return x.natura === 'ordinaria'; }).reduce(function (t, x) { return t + x.imponibile; }, 0));
      var orePrev = conf.filter(function (x) { return x.tipo === 'PM02'; }).reduce(function (t, x) { return t + x.ore; }, 0), oreCorr = conf.filter(function (x) { return x.tipo === 'PM01'; }).reduce(function (t, x) { return t + x.ore; }, 0);
      return {cespite: c.codice, descrizione: c.descrizione, centro: (P().impianti[c.codice] || {}).centro || '', ore: lavorate, guasti: guasti, fermo: fermo,
        mtbf: guasti ? r2(lavorate / guasti) : null, mttr: guasti ? r2(fermo / guasti) : null, disponibilita: lavorate + fermo > 0 ? r2(lavorate / (lavorate + fermo) * 100) : null,
        esterni: esterni, figurativo: r2((orePrev + oreCorr) * TARIFFA_TECNICO), quotaPreventiva: orePrev + oreCorr > 0 ? Math.round(orePrev / (orePrev + oreCorr) * 100) : null};
    });
  }
  return {P: P, CENTRI: CENTRI, TARIFFA_TECNICO: TARIFFA_TECNICO, attivi: attivi, impianto: impianto, contatore: contatore, piano: piano, scadenze: scadenze, schedula: schedula,
    guasto: guasto, ordine: ordine, conferma: conferma, chiudi: chiudi, report: report};
})();
