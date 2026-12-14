/* SISTEMA INTEGRATO — Secondo stabilimento e trasferimenti fra stabilimenti, come in S/4HANA.
   Stabilimento 1000 Ferro & Transenne (fabbrica e magazzino W100) e stabilimento 1100 Deposito di Firenze (solo deposito, stessa società 1000).
   Trasferimento in due passi con ordine di trasferimento (stock transport order):
     ME21N tipo UB (stabilimento fornitore 1000 → ricevente 1100) → VL10B consegna di rifornimento NL e uscita merci 641
     (la merce è «in transito»: non è più nel 1000, non è ancora nel 1100; MB5T) → MIGO 101 con riferimento all'ordine nel 1100.
   Trasferimento in un passo: MIGO 301 (da stabilimento a stabilimento, in tutte e due le direzioni).
   Vendita dal deposito: consegna di un ordine cliente con stabilimento di consegna 1100 (601 dal 1100).
   Valorizzazione: stessa società e stesso prezzo standard → il trasferimento non cambia la contabilità (Dare e Avere sullo stesso conto
   di magazzino: nessuna scrittura); la giacenza contabile è quella della società, la ripartizione per stabilimento la tiene questo modulo.
   Con il magazzino W100 attivo la merce esce davvero dalle ubicazioni: va sul camion (IN-VIAGGIO) e poi nell'ubicazione P1100. */
window.STB4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var STAB = {'1000': 'Ferro & Transenne — fabbrica e magazzino W100', '1100': 'Deposito di Firenze'};
  function T() { var s = S(); if (!s.stabilimenti) s.stabilimenti = {p1100: {}, ordini: [], log: [], prossimo: 0}; return s.stabilimenti; }
  var wm = function (data) { return window.WM4 && window.WM4.attivo(data); };
  var stock1100 = function (mat) { var t = S().stabilimenti; return r2(t && t.p1100 ? t.p1100[mat] || 0 : 0); };
  var transito = function (mat) { var t = S().stabilimenti; return r2(t ? (t.ordini || []).filter(function (o) { return o.materiale === mat; }).reduce(function (s0, o) { return s0 + (o.spedito || 0) - (o.ricevuto || 0) - (o.diff || 0); }, 0) : 0); };
  // giacenza contabile che NON è nello stabilimento 1000 (deposito di Firenze + in transito)
  var altrove = function (mat) { return r2(stock1100(mat) + transito(mat)); };
  var stock1000 = function (mat) { return r2((S().giacenze[mat] || 0) - altrove(mat) - (N().pressoTerzi ? N().pressoTerzi(mat) : 0)); };
  var ordUB = function (n) { var o = T().ordini.find(function (x) { return x.numero === String(n); }); if (!o) throw Error('Ordine di trasferimento ' + n + ' inesistente.'); return o; };
  var log = function (x) { T().log.push(x); };
  // ── magazzino W100: la merce si sposta fra le ubicazioni (camion e stabilimento 1100) ──
  function ubicazioni() { var u = S().wm.ubicazioni; if (!u['IN-VIAGGIO']) u['IN-VIAGGIO'] = {tipo: '930', cap: 0, blocco: ''}; if (!u.P1100) u.P1100 = {tipo: '960', cap: 0, blocco: ''}; }
  function togliDaW100(mat, q, rif, verso) {
    var W = window.WM4; ubicazioni();
    var f = W.fifo(mat, q, ['001', '002']);
    if (f.mancante > 1e-9) throw Error('Sugli scaffali del W100 ci sono solo ' + L.n0(q - f.mancante) + ' ' + mat + ' liberi da compiti (il resto è in ricevimento, già impegnato o bloccato): conferma prima le messe a posto.');
    f.righe.forEach(function (x) { x.q.qta = r2(x.q.qta - x.qta); W.nuovoQuant(verso, mat, x.qta, x.q.udc, x.q.data, rif); });
  }
  function sposta(daUbic, mat, q, rif, verso, filtroRif) {
    var W = window.WM4, resto = q; ubicazioni();
    W.quanti(function (x) { return x.ubic === daUbic && x.mat === mat && x.qta > 0 && (!filtroRif || x.rif === filtroRif); }).forEach(function (x) {
      if (resto <= 1e-9) return; var d = Math.min(x.qta, resto); x.qta = r2(x.qta - d); resto = r2(resto - d); if (verso) W.nuovoQuant(verso, mat, d, x.udc, x.data, rif); });
    return r2(q - resto);
  }
  // ── ME21N tipo UB ──
  function ordine(i) {
    var n = N(), data = n.data(i.data), mat = i.materiale, m = n.materiale(mat), q = L.num(i.qta, 'Quantità', 1);
    if (['FERT', 'HAWA', 'ROH', 'HALB'].indexOf(m.tipo) < 0) throw Error('Si trasferisce solo merce di magazzino.');
    var consegna = i.consegna ? L.dataOk(i.consegna) : data; if (consegna < data) throw Error('La consegna non può precedere l\'ordine.');
    var t = T(), o = {numero: String(4500900000 + (++t.prossimo)), tipo: 'UB', data: data, da: '1000', a: '1100', materiale: mat, qta: q, consegna: consegna, spedito: 0, ricevuto: 0, diff: 0};
    t.ordini.push(o); n.salva();
    return '<p class="lab-nota">Ordine di trasferimento <b>' + o.numero + '</b> (ME21N tipo UB): ' + L.n0(q) + ' ' + (m.um || 'pz') + ' ' + mat + ' dallo stabilimento fornitore 1000 allo stabilimento 1100 ' + STAB['1100'] + ', consegna il ' + L.fd(consegna) + '. Niente fornitore, niente prezzo, niente fattura: è merce nostra che cambia posto. Nessuna scrittura.</p>';
  }
  // ── VL10B consegna NL + uscita merci 641: la merce parte ed è in transito ──
  function spedisci(i) {
    var n = N(), o = ordUB(i.ordine), data = n.data(i.data);
    if (o.spedito) throw Error('L\'ordine ' + o.numero + ' è già partito il ' + L.fd(o.partito) + '.');
    if (data < o.data) throw Error('L\'uscita non può precedere l\'ordine.');
    var disp = stock1000(o.materiale);
    if (disp < o.qta - 1e-9) throw Error('Nello stabilimento 1000 ci sono ' + L.n0(disp) + ' ' + o.materiale + ': non bastano per spedirne ' + L.n0(o.qta) + '.');
    if (wm(data)) togliDaW100(o.materiale, o.qta, o.numero, 'IN-VIAGGIO');
    o.spedito = o.qta; o.partito = data; o.consegnaNL = String(84000000 + T().ordini.indexOf(o) + 1);
    log({data: data, tipo: '641', stab: '1000 → transito', mat: o.materiale, qta: o.qta, rif: o.numero});
    n.salva();
    return '<p class="lab-nota">Consegna di rifornimento <b>' + o.consegnaNL + '</b> (tipo NL, VL10B) e uscita merci <b>641</b> dal 1000: ' + L.n0(o.qta) + ' ' + o.materiale + ' sono <b>in transito</b> verso Firenze (MB5T). Non si vendono più dal 1000 e non ancora dal 1100.' +
      (wm(data) ? ' Nel W100 la merce è uscita dagli scaffali ed è sul camion (ubicazione IN-VIAGGIO).' : '') + ' Stessa società e stesso prezzo standard: nessuna scrittura contabile.</p>';
  }
  // ── MIGO 101 nel 1100 con riferimento all'ordine UB ──
  function ricevi(i) {
    var n = N(), o = ordUB(i.ordine), data = n.data(i.data);
    if (!o.spedito) throw Error('L\'ordine ' + o.numero + ' non è ancora partito: prima la consegna e l\'uscita 641.');
    if (o.arrivato) throw Error('L\'ordine ' + o.numero + ' è già arrivato il ' + L.fd(o.arrivato) + '.');
    if (data < o.partito) throw Error('L\'entrata non può precedere la partenza (' + L.fd(o.partito) + ').');
    var q = i.qta == null || String(i.qta).trim() === '' ? o.spedito : L.num(i.qta, 'Quantità arrivata', 0);
    if (q > o.spedito + 1e-9) throw Error('Non arriva più di quanto è partito (' + L.n0(o.spedito) + ').');
    var diff = r2(o.spedito - q), regs = null;
    T().p1100[o.materiale] = r2(stock1100(o.materiale) + q);
    if (wm(data)) { sposta('IN-VIAGGIO', o.materiale, q, o.numero, 'P1100', o.numero); if (diff > 1e-9) sposta('IN-VIAGGIO', o.materiale, diff, o.numero, null, o.numero); }
    o.ricevuto = q; o.arrivato = data; o.diff = diff;
    if (diff > 1e-9) {
      // merce persa nel viaggio: ammanco registrato come differenza (702 a costo standard)
      var val = r2(diff * n.materiale(o.materiale).std);
      n.movimento(o.materiale, -diff, data, '702', o.numero, {stabilimento: '1100'});
      regs = n.post({data: data, tipo: 'DIFFERENZA_INVENTARIO', rif: o.numero, descrizione: 'Ammanco nel trasferimento ' + o.numero + ': ' + L.n0(diff) + ' ' + o.materiale + ' persi nel viaggio',
        righe: [{conto: '65', dareAvere: 'DARE', importo: val}, {conto: n.contoMag(o.materiale), dareAvere: 'AVERE', importo: val}]});
    }
    log({data: data, tipo: '101', stab: 'transito → 1100', mat: o.materiale, qta: q, rif: o.numero});
    n.salva();
    return '<p class="lab-nota">Entrata merci <b>101</b> nello stabilimento 1100 con riferimento all\'ordine ' + o.numero + ': ' + L.n0(q) + ' ' + o.materiale + ' arrivati a Firenze. Il transito è chiuso.' +
      (diff > 1e-9 ? ' <b>Mancano ' + L.n0(diff) + '</b>: ammanco registrato (D 65 Differenze inventariali / A magazzino).' : ' Nessuna scrittura.') + '</p>' + (regs ? '' : '');
  }
  // ── MIGO 301: trasferimento in un passo, nelle due direzioni ──
  function unPasso(i) {
    var n = N(), data = n.data(i.data), mat = i.materiale, m = n.materiale(mat), q = L.num(i.qta, 'Quantità', 1), da = String(i.da || '1000');
    if (da !== '1000' && da !== '1100') throw Error('Scegli lo stabilimento di partenza.');
    if (da === '1000') {
      if (stock1000(mat) < q - 1e-9) throw Error('Nello stabilimento 1000 ci sono ' + L.n0(stock1000(mat)) + ' ' + mat + '.');
      if (wm(data)) togliDaW100(mat, q, '301', 'P1100');
      T().p1100[mat] = r2(stock1100(mat) + q);
    } else {
      if (stock1100(mat) < q - 1e-9) throw Error('Nel deposito di Firenze ci sono ' + L.n0(stock1100(mat)) + ' ' + mat + '.');
      T().p1100[mat] = r2(stock1100(mat) - q);
      if (wm(data)) { sposta('P1100', mat, q, '301', null); window.WM4.entrata(mat, q, data, '301 da 1100', 'rientro dallo stabilimento 1100'); }
    }
    log({data: data, tipo: '301', stab: da + ' → ' + (da === '1000' ? '1100' : '1000'), mat: mat, qta: q, rif: 'MIGO 301'});
    n.salva();
    return '<p class="lab-nota">MIGO <b>301</b> (trasferimento da stabilimento a stabilimento in un passo): ' + L.n0(q) + ' ' + (m.um || 'pz') + ' ' + mat + ' dal ' + da + ' al ' + (da === '1000' ? '1100' : '1000') + ', nello stesso momento: niente merce in transito. Nessuna scrittura.' +
      (wm(data) && da === '1100' ? ' Nel W100 la merce è in ricevimento: conferma le messe a posto con la pistola.' : '') + '</p>';
  }
  // ── consegna di un ordine cliente dallo stabilimento 1100 ──
  function consegnaDa1100(i) {
    var n = N(), o = (S().ordini || []).find(function (x) { return x.numero === String(i.ordine); }); if (!o) throw Error('Scegli un ordine cliente.');
    var data = n.data(i.data); if (data < o.data) throw Error('Consegna anteriore all\'ordine.');
    if (o.rifiutato) throw Error('Ordine rifiutato: non si consegna.');
    if (o.credito && o.credito.stato === 'B') throw Error('Ordine bloccato dal controllo crediti: serve il rilascio (VKM1).');
    var aperte = S().consegne.filter(function (c) { return c.ordine === o.numero && c.tipo === 'LF' && c.pgi === false; }).reduce(function (t, c) { return t + c.qta; }, 0);
    var q = r2(o.qta - o.consegnato - aperte); if (q <= 0) throw Error('Ordine già consegnato.');
    if (stock1100(o.materiale) < q - 1e-9) throw Error('Nel deposito di Firenze ci sono ' + L.n0(stock1100(o.materiale)) + ' ' + o.materiale + ': non bastano per ' + L.n0(q) + '. Trasferiscili prima dal 1000.');
    var val = r2(q * n.materiale(o.materiale).std);
    T().p1100[o.materiale] = r2(stock1100(o.materiale) - q);
    if (wm(data)) sposta('P1100', o.materiale, q, o.numero, null);
    var mv = n.movimento(o.materiale, -q, data, '601', o.numero, {stabilimento: '1100'});
    var c = {numero: n.numero('consegna'), tipo: 'LF', ordine: o.numero, cliente: o.cliente, materiale: o.materiale, qta: q, data: data, fatturata: false, valore: val, lotti: mv.lotti, seriali: mv.seriali || null, stabilimento: '1100'};
    S().consegne.push(c); o.consegnato += q; o.stabilimento = '1100';
    var r = n.post({data: data, tipo: 'USCITA_MERCI', rif: c.numero, descrizione: 'Consegna ' + c.numero + ' dallo stabilimento 1100 (Firenze) — uscita merci 601 ' + q + ' pz ' + o.materiale + ' (ordine ' + o.numero + ')',
      righe: [{conto: '41', dareAvere: 'DARE', importo: val}, {conto: n.contoMag(o.materiale), dareAvere: 'AVERE', importo: val}]});
    log({data: data, tipo: '601', stab: '1100 → cliente', mat: o.materiale, qta: q, rif: c.numero});
    n.salva(); return r;
  }
  // ── MMBE per stabilimento ──
  function panoramica() {
    return Object.keys(S().materiali).filter(function (m) { return ['FERT', 'HAWA', 'ROH', 'HALB'].indexOf(S().materiali[m].tipo) >= 0; }).map(function (m) {
      return {mat: m, um: S().materiali[m].um || 'pz', totale: r2(S().giacenze[m] || 0), s1000: stock1000(m), transito: transito(m), s1100: stock1100(m), terzi: N().pressoTerzi ? N().pressoTerzi(m) : 0};
    }).filter(function (x) { return x.totale || x.transito || x.s1100; });
  }
  return {STAB: STAB, T: T, ordine: ordine, spedisci: spedisci, ricevi: ricevi, unPasso: unPasso, consegnaDa1100: consegnaDa1100, panoramica: panoramica,
    stock1100: stock1100, stock1000: stock1000, transito: transito, altrove: altrove};
})();
