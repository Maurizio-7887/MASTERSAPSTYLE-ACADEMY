/* SISTEMA INTEGRATO — Gruppo di tre società e consolidato.
   1000 Ferro & Transenne S.r.l. (capogruppo, produce: è il sistema integrato di sempre, EUR)
   2000 F&T Distribuzione S.r.l. (commerciale Italia, EUR) · 3000 F&T USA Inc. (filiale commerciale negli Stati Uniti, USD).
   Le controllate non hanno magazzino: vendono ai loro clienti merce che parte dallo stabilimento 1000.
   Costituzione: la 1000 versa il capitale e registra la partecipazione (09.50); la controllata registra banca e capitale.
   Vendita intercompany come in S/4HANA:
     1. VA01 nell'organizzazione commerciale della controllata: ordine del cliente esterno;
     2. nella 1000 nasce l'ordine verso il cliente intercompany (IC2000 / IC3000) a prezzo di trasferimento (costo standard + ricarico, in EUR);
     3. consegna e uscita merci dallo stabilimento 1000 (VL01N · 601: costo del venduto nella 1000);
     4. fattura intercompany della 1000 (VF01): alla 2000 con IVA, alla 3000 non imponibile art. 8 (esportazione);
     5. la controllata registra la fattura ricevuta (MIRO / EDI) — la 3000 in USD al cambio del giorno, con il debito espresso in EUR;
     6. la controllata fattura il cliente esterno e incassa; paga la 1000 (che incassa con F-28). La 3000 ha differenze cambio.
   Fine periodo della 3000: valutazione del debito in EUR al cambio di chiusura (FAGL_FCV).
   Consolidato: conversione del bilancio della 3000 (stato patrimoniale al cambio di chiusura, conto economico al cambio medio,
   capitale al cambio storico, differenza nella riserva di conversione), eliminazione partecipazioni/capitale, ricavi/costi e
   crediti/debiti infragruppo, riconciliazione delle partite. */
window.GR4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var r6 = function (x) { return Math.round(x * 1e6) / 1e6; };
  var CONTI2 = {'10': ['Banca c/c', 'ATTIVO'], '11': ['Crediti verso clienti', 'ATTIVO'], '14': ['IVA a credito', 'ATTIVO'], '20': ['Debiti verso fornitori', 'PASSIVO'],
    '21': ['IVA a debito', 'PASSIVO'], '30': ['Capitale e riserve', 'PASSIVO'], '40': ['Ricavi di vendita', 'RICAVO'], '41.10': ['Merci c/acquisti (dalla capogruppo)', 'COSTO'],
    '68': ['Differenze cambio (realizzate e da valutazione)', 'COSTO']};
  var SOCIETA = {
    '2000': {nome: 'F&T Distribuzione S.r.l.', valuta: 'EUR', ic: 'IC2000', paese: 'Italia', iva: 22, numero: 5000000000,
      clienti: {'K2100': {nome: 'Comune di Arezzo', regione: 'Toscana'}, 'K2200': {nome: 'Edilnord Srl', regione: 'Lombardia'}, 'K2300': {nome: 'Cantieri Adriatici Spa', regione: 'Marche'}}},
    '3000': {nome: 'F&T USA Inc.', valuta: 'USD', ic: 'IC3000', paese: 'Stati Uniti', iva: 0, numero: 7000000000,
      clienti: {'U3100': {nome: 'City of Boston Public Works', regione: 'Massachusetts'}, 'U3200': {nome: 'Midwest Construction LLC', regione: 'Illinois'}, 'U3300': {nome: 'Texas Road Safety Inc.', regione: 'Texas'}}}};
  var IC = 'IC2000', CLIENTI2 = SOCIETA['2000'].clienti;
  function G() {
    var s = S(); if (!s.gruppo) s.gruppo = {attivo: '', ricarico: 15, soc2000: {registrazioni: [], numero: 0}, ordini: [], prossimo: 0};
    var g = s.gruppo; if (!g.soc3000) g.soc3000 = {registrazioni: [], numero: 0, attivo: '', storico: 0}; if (!g.cambi) g.cambi = [];
    return g;
  }
  var libro = function (soc) { return G()['soc' + soc]; };
  var attivo = function (soc) { var g = S().gruppo; if (!g) return false; return soc === '3000' ? !!(g.soc3000 && g.soc3000.attivo) : !!g.attivo; };
  var richiesto = function (soc) { if (!attivo(soc || '2000')) throw Error(soc === '3000' ? 'La filiale USA non è ancora costituita: Gruppo e consolidato → Società del gruppo → «Costituisci la società 3000».' : 'Il gruppo non è ancora attivo: Gruppo e consolidato → Società del gruppo → «Costituisci la società 2000».'); };
  var socDi = function (cliente) { return Object.keys(SOCIETA).find(function (k) { return SOCIETA[k].clienti[cliente] || SOCIETA[k].ic === cliente; }); };
  var isIC = function (cliente) { var k = socDi(cliente); return !!k && SOCIETA[k].ic === cliente; };
  var nome = function (c) { if (c === 'IC1000') return 'Ferro & Transenne (1000)'; var k = socDi(c); return !k ? c : SOCIETA[k].ic === c ? SOCIETA[k].nome + ' (società ' + k + ')' : SOCIETA[k].clienti[c].nome; };
  var valuta = function (soc) { return SOCIETA[soc].valuta; };
  var fmt = function (soc, x) { return L.eur(x) + (valuta(soc) === 'USD' ? ' $' : ' €'); };
  // ── cambi EUR/USD (OB08): quanti dollari per 1 euro ──
  function impostaCambio(i) {
    var d = L.dataOk(i.data), t = L.num(i.tasso, 'Cambio EUR/USD (dollari per 1 euro)', 0.1);
    if (t > 3) throw Error('Un cambio EUR/USD di ' + t + ' non è credibile: si scrive quanti dollari vale 1 euro (es. 1,08).');
    var g = G(), x = g.cambi.find(function (c) { return c.data === d; }); if (x) x.tasso = t; else g.cambi.push({data: d, tasso: t});
    g.cambi.sort(function (a, b) { return a.data < b.data ? -1 : 1; }); N().salva();
    return '<p class="lab-nota">Cambio del ' + L.fd(d) + ': 1 € = <b>' + t + ' $</b> (tipo M, cambio medio del giorno). Vale per le registrazioni in dollari da questa data.</p>';
  }
  function cambio(d) {
    var c = G().cambi.filter(function (x) { return x.data <= d; }); if (!c.length) throw Error('Manca il cambio EUR/USD al ' + L.fd(d) + ': inseriscilo nella tabella dei cambi (Società del gruppo → Cambi OB08).');
    return c[c.length - 1].tasso;
  }
  // cambio medio: media dei cambi inseriti nel periodo (se non ce ne sono, il cambio del giorno)
  function cambioMedio(dal, al) {
    var c = G().cambi.filter(function (x) { return x.data >= dal && x.data <= al; }).map(function (x) { return x.tasso; });
    return c.length ? r6(c.reduce(function (t, x) { return t + x; }, 0) / c.length) : cambio(al);
  }
  var inizioPeriodo3000 = function (al) { var i = al.slice(0, 4) + '-01-01', a = G().soc3000.attivo; return a > i ? a : i; };
  // ── libri giornale delle controllate ──
  function post(soc, reg) {
    var d = 0, a = 0, righe = reg.righe.filter(function (x) { return Math.abs(x.importo) >= 0.005; }).map(function (x) {
      if (!CONTI2[x.conto]) throw Error('Conto ' + x.conto + ' inesistente nella società ' + soc + '.');
      var imp = r2(x.importo), segno = x.dareAvere; if (imp < 0) { imp = -imp; segno = segno === 'DARE' ? 'AVERE' : 'DARE'; }
      var y = {conto: x.conto, dareAvere: segno, importo: imp, partner: x.partner || ''}; if (x.eur != null) y.eur = r2(x.eur); if (x.fattura) y.fattura = x.fattura;
      if (segno === 'DARE') d += imp; else a += imp; return y; });
    if (Math.abs(d - a) > 0.004) throw Error('Registrazione della ' + soc + ' non quadrata: Dare ' + L.eur(d) + ' / Avere ' + L.eur(a) + '.');
    var lb = libro(soc), r = {numero: String(SOCIETA[soc].numero + (++lb.numero)), societa: soc, valuta: valuta(soc), data: reg.data, tipo: reg.tipo, rif: reg.rif || '', descrizione: reg.descrizione, righe: righe};
    if (reg.cambio) r.cambio = reg.cambio;
    lb.registrazioni.push(r); return r;
  }
  var reg = function (soc) { return libro(soc).registrazioni; };
  var reg2 = function () { return reg('2000'); };
  var righeFino = function (soc, al, f) { var out = []; reg(soc).forEach(function (r) { if (al && r.data > al) return; r.righe.forEach(function (x) { if (f(x, r)) out.push(x); }); }); return out; };
  var somma = function (righe, k) { return r2(righe.reduce(function (t, x) { var v = k ? x[k] : x.importo; return t + (x.dareAvere === 'DARE' ? v : -v); }, 0)); };
  function saldo(soc, conto, partner, al) { return somma(righeFino(soc, al, function (x) { return x.conto === conto && (!partner || x.partner === partner); })); }
  var saldo2 = function (conto, partner, al) { return saldo('2000', conto, partner, al); };
  // saldo in EUR del debito della 3000 verso la capogruppo (righe con l'importo in euro)
  function saldoEur(soc, conto, partner, al) { return somma(righeFino(soc, al, function (x) { return x.conto === conto && x.partner === partner && x.eur != null; }), 'eur'); }
  // saldo in USD del debito della 3000 per una fattura: MIRO, valutazioni e pagamento
  function saldoFattura3000(num, al) { return somma(righeFino('3000', al, function (x, r) { return x.conto === '20' && x.partner === 'IC1000' && (r.rif === num || x.fattura === num); })); }
  var esito = function (soc, r, testo) { return '<p class="lab-nota">Società ' + soc + ' · registrazione <b>' + r.numero + '</b> del ' + L.fd(r.data) + (r.cambio ? ' · cambio 1 € = ' + r.cambio + ' $' : '') + ': ' + testo + '</p>' +
    L.tabella(['Conto', 'Descrizione', 'Dare›', 'Avere›', 'Partner'], r.righe.map(function (x) { return [x.conto, CONTI2[x.conto][0], x.dareAvere === 'DARE' ? fmt(soc, x.importo) : '', x.dareAvere === 'AVERE' ? fmt(soc, x.importo) : '', L.esc(nome(x.partner)) + (x.eur != null ? ' · ' + L.eur(x.eur) + ' €' : '')]; })); };
  // ── costituzione: la capogruppo versa il capitale e registra la partecipazione ──
  function contoPartecipazioni() { var pc = S().pianoDeiConti; if (!pc.some(function (c) { return c.codice === '09.50'; })) pc.push({codice: '09.50', nome: 'Partecipazioni in imprese controllate', tipo: 'ATTIVO'}); }
  function costituisci(soc, i) {
    if (attivo(soc)) throw Error('La società ' + soc + ' esiste già.');
    var g = G(), data = N().data(i.data), so = SOCIETA[soc], usd = so.valuta === 'USD';
    var cap = L.num(i.capitale || (usd ? 54000 : 50000), 'Capitale versato', 1000);
    if (usd && i.tasso) impostaCambio({data: data, tasso: i.tasso});
    var t = usd ? cambio(data) : 1, eur = r2(cap / t);
    contoPartecipazioni();
    N().post({data: data, tipo: 'PARTECIPAZIONE', rif: 'società ' + soc, descrizione: 'Costituzione della ' + so.nome + ' (società ' + soc + ', 100%): versamento del capitale' + (usd ? ' ' + L.eur(cap) + ' $ al cambio ' + t : ''),
      righe: [{conto: '09.50', dareAvere: 'DARE', importo: eur, partner: 'S' + soc}, {conto: '10', dareAvere: 'AVERE', importo: eur}]});
    S().clienti[so.ic] = {nome: so.nome + ' (società ' + soc + ' del gruppo)', regione: usd ? 'Estero' : 'Gruppo', canale: 'IC Intercompany', gruppo: 'Società del gruppo', pagamento: '30 gg', fido: 1e9, rischio: 'A', intercompany: soc};
    if (usd) { S().clienti[so.ic].regimeIva = 'art8'; S().clienti[so.ic].paese = 'US'; }
    if (soc === '2000') g.attivo = data; else { g.soc3000.attivo = data; g.soc3000.storico = t; g.soc3000.capitaleEur = eur; }
    var r = post(soc, {data: data, tipo: 'COSTITUZIONE', cambio: usd ? t : null, descrizione: 'Costituzione e versamento del capitale della ' + so.nome, righe: [{conto: '10', dareAvere: 'DARE', importo: cap}, {conto: '30', dareAvere: 'AVERE', importo: cap}]});
    N().salva();
    return esito(soc, r, 'costituita la <b>' + L.esc(so.nome) + '</b> (società ' + soc + ', ' + so.paese + ', valuta ' + so.valuta + '), controllata al 100% dalla 1000. Nella 1000: D 09.50 Partecipazioni / A 10 Banca per ' + L.eur(eur) + ' €' + (usd ? ' (' + L.eur(cap) + ' $ ÷ ' + t + ')' : '') +
      '. Nella 1000 è nato il cliente intercompany <b>' + so.ic + '</b>' + (usd ? ', con IVA non imponibile art. 8 (esportazione)' : '') + '.');
  }
  function attiva(i) { return costituisci('2000', i); }
  function attiva3000(i) { richiesto('2000'); return costituisci('3000', i); }
  function impostaRicarico(i) { richiesto(); var p = L.num(i.ricarico, 'Ricarico sul costo standard (%)', 0); if (p > 100) throw Error('Un ricarico oltre il 100% non è un prezzo di libera concorrenza credibile.'); G().ricarico = p; N().salva(); return '<p class="lab-nota">Prezzo di trasferimento: costo standard + <b>' + L.n0(p) + '%</b>. Vale per i nuovi ordini intercompany.</p>'; }
  var prezzoIC = function (mat) { return r2(N().materiale(mat).std * (1 + G().ricarico / 100)); };
  var ord2 = function (n) { var o = G().ordini.find(function (x) { return x.numero === String(n); }); if (!o) throw Error('Ordine della controllata ' + n + ' inesistente.'); return o; };
  var socOrd = function (o) { return o.societa || '2000'; };
  var ord1 = function (o) { return S().ordini.find(function (x) { return x.numero === o.ordine1000; }); };
  var consegna1 = function (o) { return (S().consegne || []).find(function (c) { return c.ordine === o.ordine1000 && c.tipo === 'LF'; }); };
  var fattura1 = function (o) { return (S().fatture || []).find(function (f) { return f.ordine === o.ordine1000 && f.cliente === SOCIETA[socOrd(o)].ic; }); };
  // ── 1 · VA01 nell'organizzazione commerciale della controllata ──
  function ordine(i) {
    var cli = String(i.cliente || ''), soc = socDi(cli);
    if (!soc || isIC(cli)) throw Error('Scegli un cliente della società 2000 o della 3000.');
    richiesto(soc);
    var so = SOCIETA[soc], data = N().data(i.data), mat = i.materiale, m = N().materiale(mat), q = L.num(i.qta, 'Quantità', 1), pr = L.num(i.prezzo, 'Prezzo di vendita al cliente (' + so.valuta + '/pz)', 0.01);
    if (m.tipo !== 'FERT') throw Error('Le controllate vendono i prodotti finiti della 1000.');
    var ic = prezzoIC(mat), t = so.valuta === 'USD' ? cambio(data) : 1;
    if (pr / t < ic - 0.004) throw Error('Il prezzo al cliente (' + fmt(soc, pr) + (t !== 1 ? ' = ' + L.eur(pr / t) + ' €' : '') + ') è sotto il prezzo di trasferimento (' + L.eur(ic) + ' €): la controllata venderebbe in perdita.');
    var g = G(), o = {numero: (soc === '3000' ? 'V3-' : 'V2-') + String(++g.prossimo).padStart(5, '0'), societa: soc, valuta: so.valuta, data: data, cliente: cli, materiale: mat, qta: q, prezzo: pr, netto: r2(pr * q), prezzoIC: ic, consegna: i.consegna ? L.dataOk(i.consegna) : data};
    if (o.consegna < data) throw Error('La consegna richiesta non può precedere l\'ordine.');
    var html = window.SD4.ordine({cliente: so.ic, materiale: mat, qta: q, data: data, consegna: o.consegna, rif: 'Ordine ' + o.numero + ' della ' + soc + ' per ' + so.clienti[cli].nome,
      _fissi: {prezzo: ic, scontoQPerc: 0, scontoCPerc: 0, trasportoUnit: 0, da: 'prezzo di trasferimento intercompany'}});
    var o1 = S().ordini[S().ordini.length - 1];
    o1.prezzi.provvPerc = 0; o1.prezzi.provvigione = 0; o1.intercompany = o.numero; o.ordine1000 = o1.numero;
    g.ordini.push(o); N().salva();
    return '<p class="lab-nota">Ordine <b>' + o.numero + '</b> nell\'organizzazione commerciale ' + soc + ': ' + L.n0(q) + ' ' + mat + ' a ' + L.esc(so.clienti[cli].nome) + ' a ' + fmt(soc, pr) + '/pz (netto ' + fmt(soc, o.netto) + '). ' +
      'La merce parte dallo stabilimento 1000: nella società 1000 è nato l\'ordine intercompany <b>' + o1.numero + '</b> verso il cliente ' + so.ic + ' a ' + L.eur(ic) + ' €/pz (costo standard ' + L.eur(m.std) + ' + ' + L.n0(G().ricarico) + '%). Nessuna scrittura.</p>' + html;
  }
  var fattIC = function (num) { var f = (S().fatture || []).find(function (x) { return x.numero === String(num) && isIC(x.cliente); }); if (!f) throw Error('Scegli una fattura della 1000 a una società del gruppo (IC2000 o IC3000).'); return f; };
  var ricevuta = function (f) { return f.ricevuta || f.ricevuta2000 || ''; };
  // ── 5 · la controllata registra la fattura intercompany ricevuta ──
  function riceviFattura(i) {
    var f = fattIC(i.fattura), soc = socDi(f.cliente); richiesto(soc);
    if (ricevuta(f)) throw Error('La fattura ' + f.numero + ' è già registrata nella ' + soc + ' (' + ricevuta(f) + ').');
    var data = N().data(i.data || f.data); if (data < f.data) throw Error('La controllata non può registrare la fattura prima che la 1000 l\'abbia emessa.');
    var netto = r2(f.totale - f.iva), r, t = 1;
    if (soc === '2000') {
      r = post(soc, {data: data, tipo: 'FATTURA_IC_RICEVUTA', rif: f.numero, descrizione: 'Fattura intercompany ' + f.numero + ' della Ferro & Transenne (1000)',
        righe: [{conto: '41.10', dareAvere: 'DARE', importo: netto, partner: 'IC1000'}, {conto: '14', dareAvere: 'DARE', importo: f.iva}, {conto: '20', dareAvere: 'AVERE', importo: f.totale, partner: 'IC1000', eur: f.totale}]});
      f.ricevuta2000 = r.numero;
    } else {
      t = cambio(data); var usd = r2(f.totale * t);
      r = post(soc, {data: data, tipo: 'FATTURA_IC_RICEVUTA', rif: f.numero, cambio: t, descrizione: 'Fattura intercompany ' + f.numero + ' della Ferro & Transenne (1000): ' + L.eur(f.totale) + ' € al cambio ' + t,
        righe: [{conto: '41.10', dareAvere: 'DARE', importo: usd, partner: 'IC1000', eur: netto}, {conto: '20', dareAvere: 'AVERE', importo: usd, partner: 'IC1000', eur: f.totale}]});
    }
    f.ricevuta = r.numero; f.ricevutaSoc = soc; f.ricevutaData = data; N().salva();
    return esito(soc, r, 'fattura ' + f.numero + ' della capogruppo registrata (MIRO / EDI).' + (soc === '3000' ? ' Il debito resta di ' + L.eur(f.totale) + ' €: oggi in dollari vale ' + fmt(soc, r2(f.totale * t)) + ', ma cambierà con il cambio.' : ' Il costo della 2000 è uguale al ricavo della 1000: è il pezzo che il consolidato elimina.'));
  }
  // ── 6 · fattura al cliente esterno ──
  function fatturaCliente(i) {
    var o = ord2(i.ordine), soc = socOrd(o), so = SOCIETA[soc]; richiesto(soc);
    if (o.fattura) throw Error('L\'ordine ' + o.numero + ' è già fatturato (' + o.fattura + ').');
    var c = consegna1(o); if (!c || c.pgi === false) throw Error('La merce non è ancora partita dallo stabilimento 1000: prima consegna e uscita merci nella 1000 (Vendite → Consegne, ordine ' + o.ordine1000 + ').');
    var data = N().data(i.data); if (data < c.data) throw Error('La fattura non può precedere l\'uscita merci (' + L.fd(c.data) + ').');
    var iva = r2(o.netto * so.iva / 100), tot = r2(o.netto + iva);
    var r = post(soc, {data: data, tipo: 'FATTURA', rif: o.numero, cambio: so.valuta === 'USD' ? cambio(data) : null, descrizione: 'Fattura al cliente ' + so.clienti[o.cliente].nome + ' — ' + L.n0(o.qta) + ' ' + o.materiale,
      righe: [{conto: '11', dareAvere: 'DARE', importo: tot, partner: o.cliente}, {conto: '40', dareAvere: 'AVERE', importo: o.netto}, {conto: '21', dareAvere: 'AVERE', importo: iva}]});
    o.fattura = r.numero; o.totale = tot; N().salva();
    return esito(soc, r, 'fattura al cliente esterno' + (so.iva ? '' : ' (vendita negli Stati Uniti: niente IVA italiana)') + '.');
  }
  function incassoCliente(i) {
    var o = ord2(i.ordine), soc = socOrd(o); richiesto(soc); if (!o.fattura) throw Error('Prima fattura il cliente.'); if (o.incassato) throw Error('Già incassato il ' + L.fd(o.incassato) + '.');
    var data = N().data(i.data), r = post(soc, {data: data, tipo: 'INCASSO', rif: o.numero, descrizione: 'Incasso da ' + SOCIETA[soc].clienti[o.cliente].nome, righe: [{conto: '10', dareAvere: 'DARE', importo: o.totale}, {conto: '11', dareAvere: 'AVERE', importo: o.totale, partner: o.cliente}]});
    o.incassato = data; N().salva(); return esito(soc, r, 'incasso del cliente esterno.');
  }
  // la controllata paga la fattura intercompany: una registrazione per società (la 3000 compra euro: differenza cambio realizzata)
  function pagaIC(i) {
    var f = fattIC(i.fattura), soc = socDi(f.cliente); richiesto(soc);
    if (!ricevuta(f)) throw Error('Prima la ' + soc + ' deve registrare la fattura ' + f.numero + ' (MIRO).');
    if (f.pagata || f.pagata2000) throw Error('Fattura ' + f.numero + ' già pagata il ' + L.fd(f.pagata || f.pagata2000) + '.');
    var data = N().data(i.data), r, diff = 0, aLibro = 0;
    if (soc === '2000') {
      if (saldo('2000', '10', '', data) < f.totale - 0.004) throw Error('La banca della 2000 ha ' + L.eur(saldo('2000', '10', '', data)) + ' €: non basta per pagare ' + L.eur(f.totale) + ' €. Prima incassa dai clienti.');
      r = post(soc, {data: data, tipo: 'PAGAMENTO_IC', rif: f.numero, descrizione: 'Pagamento della fattura intercompany ' + f.numero, righe: [{conto: '20', dareAvere: 'DARE', importo: f.totale, partner: 'IC1000', eur: f.totale}, {conto: '10', dareAvere: 'AVERE', importo: f.totale}]});
    } else {
      var t = cambio(data), usd = r2(f.totale * t); aLibro = -saldoFattura3000(f.numero, data);
      if (saldo('3000', '10', '', data) < usd - 0.004) throw Error('La banca della 3000 ha ' + fmt('3000', saldo('3000', '10', '', data)) + ': non basta per comprare ' + L.eur(f.totale) + ' € (' + fmt('3000', usd) + '). Prima incassa dai clienti.');
      diff = r2(usd - aLibro);
      r = post(soc, {data: data, tipo: 'PAGAMENTO_IC', rif: f.numero, cambio: t, descrizione: 'Pagamento della fattura intercompany ' + f.numero + ': ' + L.eur(f.totale) + ' € comprati al cambio ' + t,
        righe: [{conto: '20', dareAvere: 'DARE', importo: aLibro, partner: 'IC1000', eur: f.totale}, {conto: '68', dareAvere: 'DARE', importo: diff, partner: f.numero}, {conto: '10', dareAvere: 'AVERE', importo: usd}]});
    }
    window.SD4.incasso({cliente: f.cliente, importo: f.totale, data: data, rif: 'pagamento intercompany fattura ' + f.numero});
    f.pagata = data; if (soc === '2000') f.pagata2000 = data; N().salva();
    return esito(soc, r, 'pagamento alla capogruppo. Nella 1000 è registrato l\'incasso (F-28) dal cliente ' + f.cliente + ' per ' + L.eur(f.totale) + ' €.' +
      (soc === '3000' ? (Math.abs(diff) < 0.005 ? ' Nessuna differenza cambio.' : ' Differenza cambio realizzata: ' + (diff > 0 ? 'perdita' : 'utile') + ' di ' + fmt('3000', Math.abs(diff)) + ' (il debito era a libro per ' + fmt('3000', aLibro) + ').') : ''));
  }
  // ── FAGL_FCV nella 3000: il debito in euro si porta al cambio di chiusura ──
  function valuta3000(i) {
    richiesto('3000');
    var al = N().data(i.al), t = cambio(al), righe = [], tot = 0;
    (S().fatture || []).filter(function (f) { return f.ricevutaSoc === '3000' && f.ricevutaData <= al && !(f.pagata && f.pagata <= al); }).forEach(function (f) {
      var aLibro = -saldoFattura3000(f.numero, al), dovuto = r2(f.totale * t), d = r2(dovuto - aLibro);
      if (Math.abs(d) < 0.005) return;
      righe.push({conto: '68', dareAvere: 'DARE', importo: d, partner: f.numero}, {conto: '20', dareAvere: 'AVERE', importo: d, partner: 'IC1000', fattura: f.numero}); tot = r2(tot + d);
    });
    if (!righe.length) return '<p class="lab-nota">Valutazione al ' + L.fd(al) + ' (cambio ' + t + '): nessun debito in euro da adeguare.</p>';
    var r = post('3000', {data: al, tipo: 'VALUTAZIONE', rif: 'FAGL_FCV ' + al, cambio: t, descrizione: 'Valutazione dei debiti in euro al cambio di chiusura ' + t, righe: righe});
    N().salva();
    return esito('3000', r, 'i debiti verso la capogruppo, espressi in euro, al cambio di oggi valgono ' + (tot > 0 ? 'più' : 'meno') + ' dollari: ' + (tot > 0 ? 'perdita' : 'utile') + ' su cambi da valutazione di ' + fmt('3000', Math.abs(tot)) + '.');
  }
  // ── bilanci e consolidato ──
  function bilancio1000(al) { var b = {}; S().registrazioni.forEach(function (r) { if (al && r.data > al) return; r.righe.forEach(function (x) { b[x.conto] = r2((b[x.conto] || 0) + (x.dareAvere === 'DARE' ? x.importo : -x.importo)); }); }); return b; }
  function bilancioSoc(soc, al) { var b = {}; reg(soc).forEach(function (r) { if (al && r.data > al) return; r.righe.forEach(function (x) { b[x.conto] = r2((b[x.conto] || 0) + (x.dareAvere === 'DARE' ? x.importo : -x.importo)); }); }); return b; }
  var bilancio2000 = function (al) { return bilancioSoc('2000', al); };
  var saldoP1 = function (conto, partner, al) { return r2(S().registrazioni.filter(function (r) { return !al || r.data <= al; }).reduce(function (t, r) { return t + r.righe.filter(function (x) { return x.conto === conto && x.partner === partner; }).reduce(function (u, x) { return u + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }, 0); }, 0)); };
  var economico = function (k) { return /^[4-8]/.test(k); };
  // conversione del bilancio della 3000 in euro (metodo del cambio corrente)
  function converti3000(al) {
    var b = bilancioSoc('3000', al), g = G(), chiusura = cambio(al), medio = cambioMedio(inizioPeriodo3000(al), al), storico = g.soc3000.storico, out = {}, righe = [];
    Object.keys(b).forEach(function (k) {
      var t = k === '30' ? storico : economico(k) ? medio : chiusura, e = r2(b[k] / t);
      out[k] = e; righe.push({conto: k, usd: b[k], tasso: t, eur: e, base: k === '30' ? 'storico' : economico(k) ? 'medio' : 'chiusura'});
    });
    var dc = r2(-Object.keys(out).reduce(function (t, k) { return t + out[k]; }, 0));
    if (Math.abs(dc) >= 0.005) out['30.90'] = dc;
    return {bilancio: out, righe: righe, differenza: dc, chiusura: chiusura, medio: medio, storico: storico};
  }
  function riconciliazione(al) {
    var fatt = (S().fatture || []).filter(function (f) { return isIC(f.cliente) && (!al || f.data <= al); });
    var registrata = function (f) { return !!ricevuta(f) && (!al || (f.ricevutaData || f.data) <= al); };
    var righe = fatt.map(function (f) {
      var soc = socDi(f.cliente), ok = registrata(f);
      return {societa: soc, fattura: f.numero, data: f.data, netto: r2(f.totale - f.iva), totale: f.totale, ricevuta: ok ? ricevuta(f) : '', stato: !ok ? 'non ancora registrata dalla ' + soc + ': differenza' : (f.pagata || f.pagata2000) && (f.pagata || f.pagata2000) <= (al || '9999') ? 'pagata' : 'aperta in entrambe'};
    });
    var per = {};
    Object.keys(SOCIETA).forEach(function (soc) {
      if (!attivo(soc)) return;
      var ic = SOCIETA[soc].ic, mie = fatt.filter(function (f) { return f.cliente === ic; });
      var credito = saldoP1('11', ic, al), debito = soc === '2000' ? -saldo('2000', '20', 'IC1000', al) : -saldoEur(soc, '20', 'IC1000', al);
      var ricavi = r2(mie.reduce(function (t, f) { return t + f.totale - f.iva; }, 0)), ricaviReg = r2(mie.filter(registrata).reduce(function (t, f) { return t + f.totale - f.iva; }, 0));
      var creditoReg = r2(credito - mie.filter(function (f) { return !registrata(f); }).reduce(function (t, f) { return t + f.totale; }, 0));
      per[soc] = {credito: credito, creditoReg: creditoReg, debito: r2(debito), ricavi: ricavi, ricaviReg: ricaviReg, costi: ricaviReg, diffPartite: r2(credito - debito), diffEconomica: r2(ricavi - ricaviReg)};
    });
    var x2 = per['2000'] || {credito: 0, debito: 0, ricavi: 0, costi: 0, diffPartite: 0, diffEconomica: 0};
    var quadra = Object.keys(per).every(function (k) { return Math.abs(per[k].diffPartite) < 0.01; }) && righe.every(function (r) { return r.ricevuta; });
    return {righe: righe, per: per, credito: x2.credito, debito: x2.debito, ricavi: x2.ricavi, costi: x2.costi, diffPartite: x2.diffPartite, diffEconomica: x2.diffEconomica, quadra: quadra};
  }
  function consolida(i) {
    richiesto();
    var al = L.dataOk(i.al), b1 = bilancio1000(al), b2 = bilancioSoc('2000', al), c3 = attivo('3000') && G().soc3000.attivo <= al ? converti3000(al) : null, b3 = c3 ? c3.bilancio : {}, b3usd = c3 ? bilancioSoc('3000', al) : {};
    var rc = riconciliazione(al), conti = {}, elim = {}, e = function (k, v) { if (Math.abs(v) >= 0.005) elim[k] = r2((elim[k] || 0) + v); };
    [b1, b2, b3].forEach(function (b) { Object.keys(b).forEach(function (k) { conti[k] = 1; }); });
    var tot = {economica: 0, patrimoniale: 0, partecipazioni: 0, cambi: 0};
    Object.keys(rc.per).forEach(function (soc) {
      if (soc === '3000' && !c3) return;
      var p = rc.per[soc];
      // ricavi della 1000 e costi della controllata per le fatture registrate da entrambe; per la 3000 il costo è convertito al cambio medio
      var costoEur = soc === '3000' ? r2(righeFino('3000', al, function (x) { return x.conto === '41.10' && x.partner === 'IC1000'; }).reduce(function (t, x) { return t + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }, 0) / c3.medio) : p.ricaviReg;
      e('40', p.ricaviReg); e('41.10', -costoEur); e('68', r2(costoEur - p.ricaviReg));
      tot.economica = r2(tot.economica + p.ricaviReg); tot.cambi = r2(tot.cambi + costoEur - p.ricaviReg);
      // crediti della 1000 e debiti della controllata: il debito della 3000 convertito al cambio di chiusura
      var debitoEur = soc === '3000' ? r2(-saldo('3000', '20', 'IC1000', al) / c3.chiusura) : p.debito;
      e('20', debitoEur); e('11', -p.creditoReg); e('68', r2(p.creditoReg - debitoEur));
      tot.patrimoniale = r2(tot.patrimoniale + p.creditoReg); tot.cambi = r2(tot.cambi + p.creditoReg - debitoEur);
    });
    // partecipazioni contro capitale delle controllate (al valore storico)
    var part = r2(-(b2['30'] || 0) - (b3['30'] || 0)); if (part > 0.004) { e('30', part); e('09.50', -part); } tot.partecipazioni = part;
    Object.keys(elim).forEach(function (k) { conti[k] = 1; });
    var nomeConto = function (k) { return k === '30.90' ? 'Riserva di conversione (differenze cambio da traduzione)' : ((S().pianoDeiConti || []).find(function (c) { return c.codice === k; }) || {}).nome || (CONTI2[k] ? CONTI2[k][0] : k); };
    var righe = Object.keys(conti).sort().map(function (k) {
      var x = r2(b1[k] || 0), y = r2(b2[k] || 0), z = r2(b3[k] || 0), el = r2(elim[k] || 0);
      return {conto: k, nome: nomeConto(k), s1000: x, s2000: y, s3000usd: r2(b3usd[k] || 0), s3000: z, somma: r2(x + y + z), elim: el, cons: r2(x + y + z + el)};
    }).filter(function (r) { return Math.abs(r.s1000) > 0.004 || Math.abs(r.s2000) > 0.004 || Math.abs(r.s3000) > 0.004 || Math.abs(r.elim) > 0.004; });
    var risultato = function (b) { return r2(-Object.keys(b).filter(economico).reduce(function (t, k) { return t + b[k]; }, 0)); };
    var cons = {}; righe.forEach(function (r) { cons[r.conto] = r.cons; });
    var out = {al: al, righe: righe, riconciliazione: rc, eliminazioni: tot, conversione: c3, utile1000: risultato(b1), utile2000: risultato(b2), utile3000: risultato(b3), utile3000usd: risultato(b3usd), utileGruppo: risultato(cons),
      quadra: Math.abs(righe.reduce(function (t, r) { return t + r.cons; }, 0)) < 0.02};
    G().ultimoConsolidato = {al: al, utileGruppo: out.utileGruppo, eliminazioni: out.eliminazioni};
    N().salva();
    return out;
  }
  return {G: G, attivo: function (soc) { return attivo(soc || '2000'); }, attiva: attiva, attiva3000: attiva3000, impostaCambio: impostaCambio, cambio: cambio, cambioMedio: cambioMedio, impostaRicarico: impostaRicarico, prezzoIC: prezzoIC,
    ordine: ordine, riceviFattura: riceviFattura, fatturaCliente: fatturaCliente, incassoCliente: incassoCliente, pagaIC: pagaIC, valuta3000: valuta3000, consolida: consolida, converti3000: converti3000,
    riconciliazione: riconciliazione, saldo: saldo, saldo2: saldo2, saldoEur: saldoEur, saldoFattura3000: saldoFattura3000, bilancio2000: bilancio2000, bilancioSoc: bilancioSoc, bilancio1000: bilancio1000,
    ord1: ord1, consegna1: consegna1, fattura1: fattura1, ricevuta: ricevuta, isIC: isIC, CONTI2: CONTI2, CLIENTI2: CLIENTI2, SOCIETA: SOCIETA, IC: IC, nome: nome, reg2: reg2, reg: reg, socDi: socDi, fmt: fmt};
})();
