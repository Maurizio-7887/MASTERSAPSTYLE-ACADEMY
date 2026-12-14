/* SISTEMA INTEGRATO — Versioni di produzione e capacità, come in S/4HANA:
   C223 versione di produzione (distinta alternativa + ciclo, validità, intervallo di lotto, blocco): in S/4HANA è
   obbligatoria per l'MRP Live e per gli ordini; qui, se un materiale ha versioni, CO01 e MD01N scelgono quella valida
   per data e quantità (prima per numero) e rifiutano l'ordine se non ce n'è nessuna.
   CR02 capacità del centro di lavoro (turni, ore per turno, giorni a settimana, grado di utilizzo).
   CM01 carico per settimana: ore che restano da fare sugli ordini di produzione aperti + ore degli ordini pianificati MRP.
   Livellamento a mano: spostare un ordine pianificato lo rende fissato (firmed), e l'MRP non lo cancella più.
   Nessuna scrittura contabile: versioni e capacità organizzano la produzione, non la registrano. */
window.CAP4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var piu = function (d, g) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + g); return x.toISOString().slice(0, 10); };
  var DEF = {turni: 1, ore: 8, giorni: 5, utilizzo: 85};
  function C() { var s = S(); if (!s.capacita) s.capacita = {centri: {}, versioni: {}}; if (!s.capacita.versioni) s.capacita.versioni = {}; if (!s.capacita.centri) s.capacita.centri = {}; return s.capacita; }
  // i centri di lavoro sono quelli dei cicli dei materiali (Taglio, Piegatura, Saldatura)
  function centri() {
    var out = [];
    Object.keys(S().materiali).forEach(function (k) { Object.keys(S().materiali[k].ore || {}).forEach(function (c) { if (out.indexOf(c) < 0) out.push(c); }); });
    var ordine = ['Taglio', 'Piegatura', 'Saldatura'];
    return out.sort(function (a, b) { var x = ordine.indexOf(a), y = ordine.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || (a < b ? -1 : 1); });
  }
  function centro(nome) { return Object.assign({}, DEF, C().centri[nome] || {}); }
  function settimanale(nome) { var c = centro(nome); return r2(c.turni * c.ore * c.giorni * c.utilizzo / 100); }
  // ── CR02: capacità disponibile del centro ──
  function impostaCentro(i) {
    var nome = String(i.centro || '');
    if (centri().indexOf(nome) < 0) throw Error('Scegli un centro di lavoro: ' + centri().join(', ') + '.');
    var c = {turni: L.num(i.turni, 'Turni al giorno', 1), ore: L.num(i.ore, 'Ore per turno', 1), giorni: L.num(i.giorni, 'Giorni lavorativi a settimana', 1), utilizzo: L.num(i.utilizzo, 'Grado di utilizzo (%)', 1)};
    if (c.turni > 3) throw Error('Al massimo 3 turni al giorno.');
    if (c.ore > 12) throw Error('Un turno non supera le 12 ore.');
    if (c.giorni > 7) throw Error('Una settimana ha al massimo 7 giorni.');
    if (c.utilizzo > 100) throw Error('Il grado di utilizzo non supera il 100%: è la parte del tempo in cui la macchina lavora davvero (il resto sono guasti, pause, manutenzione).');
    C().centri[nome] = c; N().salva();
    return '<p class="lab-nota">Capacità del centro <b>' + nome + '</b> (CR02): ' + c.turni + ' turni × ' + L.n0(c.ore) + ' h × ' + c.giorni + ' giorni × ' + L.n0(c.utilizzo) + '% = <b>' + L.n0(settimanale(nome)) + ' ore a settimana</b>. La CM01 confronta il carico con questo valore.</p>';
  }
  // ── C223: versioni di produzione ──
  var producibile = function (mat) { var m = N().materiale(mat); if (m.tipo !== 'FERT' && m.tipo !== 'HALB') throw Error('Le versioni di produzione si creano sui materiali che si producono: ' + mat + ' si acquista.'); return m; };
  function versioni(mat) { return (C().versioni[mat] || []).slice().sort(function (a, b) { return a.versione < b.versione ? -1 : 1; }); }
  function versione(i) {
    var mat = i.materiale; producibile(mat);
    var v = String(i.versione || '').trim().toUpperCase();
    if (!/^[0-9A-Z]{4}$/.test(v)) throw Error('Il codice della versione ha 4 caratteri, per esempio 0001.');
    var da = L.dataOk(i.da), a = L.dataOk(i.a || '9999-12-31');
    if (a < da) throw Error('La fine validità non può precedere l\'inizio.');
    var min = L.num(i.min || 1, 'Lotto da', 1), max = L.num(i.max || 999999, 'Lotto a', 1);
    if (max < min) throw Error('L\'intervallo di lotto è al contrario: «lotto a» deve essere almeno «lotto da».');
    var lista = C().versioni[mat] = C().versioni[mat] || [], x = lista.find(function (y) { return y.versione === v; }), nuova = !x;
    if (!x) { x = {versione: v, bloccata: false}; lista.push(x); }
    Object.assign(x, {testo: String(i.testo || 'Versione ' + v).slice(0, 40), da: da, a: a, min: min, max: max, distinta: '1', ciclo: 'N · ' + mat + ' · 1'});
    N().salva();
    return '<p class="lab-nota">Versione di produzione <b>' + v + '</b> di <b>' + mat + '</b> ' + (nuova ? 'creata' : 'modificata') + ' (C223): valida dal ' + L.fd(da) + (a === '9999-12-31' ? '' : ' al ' + L.fd(a)) + ', lotti da ' + L.n0(min) + ' a ' + L.n0(max) + ' pz, distinta alternativa 1 e ciclo ' + x.ciclo +
      '. Da ora ogni ordine di ' + mat + ' (CO01, CO40) e ogni ordine pianificato dell\'MRP deve trovare una versione valida.</p>';
  }
  function blocca(i) {
    var x = versioni(i.materiale).find(function (y) { return y.versione === String(i.versione); });
    if (!x) throw Error('Scegli una versione esistente.');
    x = C().versioni[i.materiale].find(function (y) { return y.versione === String(i.versione); });
    x.bloccata = !x.bloccata; N().salva();
    return '<p class="lab-nota">Versione ' + x.versione + ' di ' + i.materiale + ' <b>' + (x.bloccata ? 'bloccata' : 'sbloccata') + '</b>' + (x.bloccata ? ': resta in anagrafica ma non si usa per nuovi ordini (es. linea ferma o ciclo in revisione).' : ': di nuovo utilizzabile.') + '</p>';
  }
  var valida = function (v, q, data) { return !v.bloccata && v.da <= data && data <= v.a && q >= v.min - 1e-9 && q <= v.max + 1e-9; };
  // scelta come il metodo di selezione «2» (per versione di produzione): la prima valida per data e lotto, oppure quella indicata
  function scegli(mat, q, data, voluta) {
    var lista = versioni(mat); if (!lista.length) return null;
    if (voluta) {
      var v = lista.find(function (y) { return y.versione === String(voluta); });
      if (!v) throw Error('La versione ' + voluta + ' non esiste per ' + mat + '.');
      if (v.bloccata) throw Error('La versione ' + v.versione + ' di ' + mat + ' è bloccata (C223).');
      if (!valida(v, q, data)) throw Error('La versione ' + v.versione + ' di ' + mat + ' non vale per ' + L.n0(q) + ' pz il ' + L.fd(data) + ': vale dal ' + L.fd(v.da) + ' per lotti da ' + L.n0(v.min) + ' a ' + L.n0(v.max) + '.');
      return v;
    }
    var buona = lista.find(function (y) { return valida(y, q, data); });
    if (!buona) throw Error('Nessuna versione di produzione valida per ' + L.n0(q) + ' pz di ' + mat + ' il ' + L.fd(data) + ' (C223): controlla validità, intervallo di lotto e blocco delle versioni ' + lista.map(function (y) { return y.versione; }).join(', ') + '.');
    return buona;
  }
  // ── CM01: carico per settimana e per centro ──
  function lunedi(d) { var x = new Date(d + 'T00:00:00Z'), g = (x.getUTCDay() + 6) % 7; x.setUTCDate(x.getUTCDate() - g); return x.toISOString().slice(0, 10); }
  var somma = function (o, tipo, k, fase) { return o.eventi.filter(function (e) { return e.tipo === tipo && !e.stornato && (!fase || e.fase === fase); }).reduce(function (t, e) { return t + (e[k] || 0); }, 0); };
  function oreOrdine(o) {
    var m = S().materiali[o.materiale] || {}, snap = o.piano && o.piano.par && o.piano.par.snapshot, ciclo = snap && snap.ore ? snap : m, ore = ciclo.ore || {}, out = {};
    var cc = Object.keys(ore), confermateSet = somma(o, 'CO11N', 'attrezzaggio');
    cc.forEach(function (c, k) {
      var fatti = o.fasi ? somma(o, 'CO11N', 'qta', c) : somma(o, '101', 'qta'), resta = Math.max(0, o.qta - fatti);
      var h = resta * ore[c] + (k === 0 && !confermateSet && resta > 0 ? (ciclo.attrezzaggio || 0) : 0);
      if (h > 1e-9) out[c] = r2(h);
    });
    return out;
  }
  function orePianificato(x) {
    var m = S().materiali[x.materiale] || {}, ore = m.ore || {}, out = {};
    Object.keys(ore).forEach(function (c, k) { out[c] = r2(x.qta * ore[c] + (k === 0 ? (m.attrezzaggio || 0) : 0)); });
    return out;
  }
  function carico() {
    var sett = {}, righe = [];
    var aggiungi = function (data, ore, tipo, rif, mat) {
      var w = lunedi(data); sett[w] = sett[w] || {};
      Object.keys(ore).forEach(function (c) { var s = sett[w][c] = sett[w][c] || {ordini: 0, pianificati: 0, el: []}; s[tipo] = r2(s[tipo] + ore[c]); s.el.push({rif: rif, mat: mat, ore: ore[c], tipo: tipo}); });
    };
    S().produzione.forEach(function (o) { if (o.teco || o.liquidazione) return; var h = oreOrdine(o); if (Object.keys(h).length) aggiungi(o.data, h, 'ordini', o.numero, o.materiale); });
    ((S().mrp || {}).proposte || []).forEach(function (x) { aggiungi(x.inizio, orePianificato(x), 'pianificati', x.numero, x.materiale); });
    Object.keys(sett).sort().forEach(function (w) {
      centri().forEach(function (c) {
        var s = sett[w][c]; if (!s) return;
        var cap = settimanale(c), tot = r2(s.ordini + s.pianificati);
        righe.push({settimana: w, centro: c, capacita: cap, ordini: s.ordini, pianificati: s.pianificati, totale: tot, perc: cap ? r2(tot / cap * 100) : 0, sovraccarico: tot > cap + 1e-9, elementi: s.el});
      });
    });
    return righe;
  }
  // ── livellamento: sposta un ordine pianificato e lo fissa ──
  function sposta(i) {
    var M = window.MRP4.M(), x = M.proposte.find(function (y) { return y.numero === String(i.pianificato); });
    if (!x) throw Error('Scegli un ordine pianificato da spostare.');
    var d = N().data(i.inizio);
    var gg = window.MRP4.param(x.materiale).gg;
    if (versioni(x.materiale).length) x.versione = scegli(x.materiale, x.qta, d).versione;
    var prima = x.inizio; x.inizio = d; x.fine = piu(d, gg); x.fissato = d;
    if (x.fine > x.fabbisogno) x.eccezione = '07 fine dopo la data del fabbisogno: arriva il ' + L.fd(x.fine) + ', serviva il ' + L.fd(x.fabbisogno);
    else x.eccezione = '';
    N().salva();
    return '<p class="lab-nota">Ordine pianificato <b>' + x.numero + '</b> spostato dal ' + L.fd(prima) + ' al ' + L.fd(d) + ' (fine ' + L.fd(x.fine) + ') e <b>fissato</b>: la prossima pianificazione MRP lo tiene così com\'è e ci pianifica intorno.' +
      (x.eccezione ? ' ⚠ Eccezione ' + x.eccezione + '.' : ' Arriva comunque in tempo per il fabbisogno del ' + L.fd(x.fabbisogno) + '.') + '</p>';
  }
  return {C: C, centri: centri, centro: centro, settimanale: settimanale, impostaCentro: impostaCentro, versione: versione, versioni: versioni, blocca: blocca, scegli: scegli, valida: valida,
    carico: carico, oreOrdine: oreOrdine, orePianificato: orePianificato, sposta: sposta, lunedi: lunedi};
})();
