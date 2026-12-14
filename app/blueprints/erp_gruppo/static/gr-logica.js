/* SISTEMA INTEGRATO — Gruppo di due società e consolidato.
   Società 1000 Ferro & Transenne S.r.l. (produce: è il sistema integrato di sempre) e società 2000 F&T Distribuzione S.r.l.
   (commerciale, nessun magazzino proprio: vende ai suoi clienti merce che parte dallo stabilimento della 1000).
   Vendita intercompany come in S/4HANA:
     1. VA01 nell'organizzazione commerciale 2000: ordine del cliente esterno;
     2. nella 1000 nasce l'ordine verso il cliente intercompany IC2000 a prezzo di trasferimento (costo standard + ricarico);
     3. consegna e uscita merci dallo stabilimento 1000 (VL01N · 601: costo del venduto nella 1000), con o senza magazzino a ubicazioni;
     4. fattura intercompany della 1000 alla 2000 (VF01 sul cliente IC2000);
     5. la 2000 registra la fattura ricevuta (MIRO / EDI): merci c/acquisti, IVA a credito, debito verso la capogruppo;
     6. la 2000 fattura il cliente esterno (F2) e incassa; paga la 1000 (che incassa con F-28).
   Consolidato: somma dei bilanci, eliminazione di ricavi/costi e crediti/debiti infragruppo, riconciliazione delle partite.
   La 2000 ha un suo libro giornale (gruppo.soc2000.registrazioni): la 1000 resta il libro giornale di sempre. */
window.GR4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var IC = 'IC2000', SOC = '2000';
  var CONTI2 = {'10': ['Banca c/c', 'ATTIVO'], '11': ['Crediti verso clienti', 'ATTIVO'], '14': ['IVA a credito', 'ATTIVO'], '20': ['Debiti verso fornitori', 'PASSIVO'],
    '21': ['IVA a debito', 'PASSIVO'], '30': ['Capitale e riserve', 'PASSIVO'], '40': ['Ricavi di vendita', 'RICAVO'], '41.10': ['Merci c/acquisti (dalla capogruppo)', 'COSTO']};
  var CLIENTI2 = {'K2100': {nome: 'Comune di Arezzo', regione: 'Toscana'}, 'K2200': {nome: 'Edilnord Srl', regione: 'Lombardia'}, 'K2300': {nome: 'Cantieri Adriatici Spa', regione: 'Marche'}};
  function G() { var s = S(); if (!s.gruppo) s.gruppo = {attivo: '', ricarico: 15, soc2000: {registrazioni: [], numero: 0}, ordini: [], prossimo: 0}; return s.gruppo; }
  var attivo = function () { return !!(S().gruppo && S().gruppo.attivo); };
  var richiesto = function () { if (!attivo()) throw Error('Il gruppo non è ancora attivo: Gruppo e consolidato → Società del gruppo → «Costituisci la società 2000».'); };
  var nome = function (c) { return c === IC ? 'F&T Distribuzione S.r.l. (società 2000)' : (CLIENTI2[c] || {}).nome || c; };
  // libro giornale della 2000
  function post2(reg) {
    var d = 0, a = 0, righe = reg.righe.filter(function (x) { return Math.abs(x.importo) >= 0.005; }).map(function (x) {
      if (!CONTI2[x.conto]) throw Error('Conto ' + x.conto + ' inesistente nella società 2000.');
      var y = {conto: x.conto, dareAvere: x.dareAvere, importo: r2(x.importo), partner: x.partner || ''}; if (y.dareAvere === 'DARE') d += y.importo; else a += y.importo; return y; });
    if (Math.abs(d - a) > 0.004) throw Error('Registrazione della 2000 non quadrata: Dare ' + L.eur(d) + ' / Avere ' + L.eur(a) + '.');
    var g = G(), r = {numero: String(5000000000 + (++g.soc2000.numero)), societa: SOC, data: reg.data, tipo: reg.tipo, rif: reg.rif || '', descrizione: reg.descrizione, righe: righe};
    g.soc2000.registrazioni.push(r); return r;
  }
  var reg2 = function () { return G().soc2000.registrazioni; };
  function saldo2(conto, partner, al) { return r2(reg2().filter(function (r) { return !al || r.data <= al; }).reduce(function (t, r) { return t + r.righe.filter(function (x) { return x.conto === conto && (!partner || x.partner === partner); }).reduce(function (u, x) { return u + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }, 0); }, 0)); }
  var esito2 = function (r, testo) { return '<p class="lab-nota">Società 2000 · registrazione <b>' + r.numero + '</b> del ' + L.fd(r.data) + ': ' + testo + '</p>' + L.tabella(['Conto', 'Descrizione', 'Dare›', 'Avere›', 'Partner'], r.righe.map(function (x) { return [x.conto, CONTI2[x.conto][0], x.dareAvere === 'DARE' ? L.eur(x.importo) : '', x.dareAvere === 'AVERE' ? L.eur(x.importo) : '', nome(x.partner) || (x.partner === 'IC1000' ? 'Ferro & Transenne (1000)' : '')]; })); };
  // ── costituzione della 2000 e anagrafiche intercompany ──
  function attiva(i) {
    if (attivo()) throw Error('La società 2000 esiste già (costituita il ' + L.fd(G().attivo) + ').');
    var data = N().data(i.data), cap = L.num(i.capitale || 50000, 'Capitale versato', 1000), g = G();
    g.attivo = data;
    S().clienti[IC] = {nome: 'F&T Distribuzione S.r.l. (società 2000 del gruppo)', regione: 'Gruppo', canale: 'IC Intercompany', gruppo: 'Società del gruppo', pagamento: '30 gg', fido: 1e9, rischio: 'A', intercompany: SOC};
    var r = post2({data: data, tipo: 'COSTITUZIONE', descrizione: 'Costituzione e versamento del capitale della F&T Distribuzione S.r.l.', righe: [{conto: '10', dareAvere: 'DARE', importo: cap}, {conto: '30', dareAvere: 'AVERE', importo: cap}]});
    N().salva();
    return esito2(r, 'costituita la <b>F&T Distribuzione S.r.l.</b> (società 2000, organizzazione commerciale 2000), controllata al 100% dalla 1000. Nella 1000 è nato il cliente intercompany <b>IC2000</b>; nella 2000 il fornitore IC1000.');
  }
  function impostaRicarico(i) { richiesto(); var p = L.num(i.ricarico, 'Ricarico sul costo standard (%)', 0); if (p > 100) throw Error('Un ricarico oltre il 100% non è un prezzo di libera concorrenza credibile.'); G().ricarico = p; N().salva(); return '<p class="lab-nota">Prezzo di trasferimento: costo standard + <b>' + L.n0(p) + '%</b>. Vale per i nuovi ordini intercompany.</p>'; }
  var prezzoIC = function (mat) { return r2(N().materiale(mat).std * (1 + G().ricarico / 100)); };
  var ord2 = function (n) { var o = G().ordini.find(function (x) { return x.numero === String(n); }); if (!o) throw Error('Ordine della 2000 ' + n + ' inesistente.'); return o; };
  var ord1 = function (o) { return S().ordini.find(function (x) { return x.numero === o.ordine1000; }); };
  var consegna1 = function (o) { return (S().consegne || []).find(function (c) { return c.ordine === o.ordine1000 && c.tipo === 'LF'; }); };
  var fattura1 = function (o) { return (S().fatture || []).find(function (f) { return f.ordine === o.ordine1000 && f.cliente === IC; }); };
  // ── 1 · VA01 nell'organizzazione commerciale 2000 ──
  function ordine(i) {
    richiesto();
    var data = N().data(i.data), cli = String(i.cliente || ''), mat = i.materiale, m = N().materiale(mat), q = L.num(i.qta, 'Quantità', 1), pr = L.num(i.prezzo, 'Prezzo di vendita al cliente (€/pz)', 0.01);
    if (!CLIENTI2[cli]) throw Error('Scegli un cliente della società 2000.');
    if (m.tipo !== 'FERT') throw Error('La 2000 vende i prodotti finiti della 1000.');
    var ic = prezzoIC(mat);
    if (pr < ic) throw Error('Il prezzo al cliente (' + L.eur(pr) + ') è sotto il prezzo di trasferimento (' + L.eur(ic) + '): la 2000 venderebbe in perdita.');
    var g = G(), o = {numero: 'V2-' + String(++g.prossimo).padStart(5, '0'), data: data, cliente: cli, materiale: mat, qta: q, prezzo: pr, netto: r2(pr * q), prezzoIC: ic, consegna: i.consegna ? L.dataOk(i.consegna) : data};
    if (o.consegna < data) throw Error('La consegna richiesta non può precedere l\'ordine.');
    var html = window.SD4.ordine({cliente: IC, materiale: mat, qta: q, data: data, consegna: o.consegna, rif: 'Ordine ' + o.numero + ' della 2000 per ' + CLIENTI2[cli].nome,
      _fissi: {prezzo: ic, scontoQPerc: 0, scontoCPerc: 0, trasportoUnit: 0, da: 'prezzo di trasferimento intercompany'}});
    var o1 = S().ordini[S().ordini.length - 1];
    o1.prezzi.provvPerc = 0; o1.prezzi.provvigione = 0; o1.intercompany = o.numero; o.ordine1000 = o1.numero;
    g.ordini.push(o); N().salva();
    return '<p class="lab-nota">Ordine <b>' + o.numero + '</b> nell\'organizzazione commerciale 2000: ' + L.n0(q) + ' ' + mat + ' a ' + CLIENTI2[cli].nome + ' a ' + L.eur(pr) + ' €/pz (netto ' + L.eur(o.netto) + ' €). ' +
      'La merce parte dallo stabilimento 1000: nella società 1000 è nato l\'ordine intercompany <b>' + o1.numero + '</b> verso il cliente IC2000 a ' + L.eur(ic) + ' €/pz (costo standard ' + L.eur(m.std) + ' + ' + L.n0(G().ricarico) + '%). Nessuna scrittura.</p>' + html;
  }
  // ── 5 · la 2000 registra la fattura intercompany ricevuta ──
  function riceviFattura(i) {
    richiesto();
    var f = (S().fatture || []).find(function (x) { return x.numero === String(i.fattura) && x.cliente === IC; });
    if (!f) throw Error('Scegli una fattura della 1000 al cliente IC2000.');
    if (f.ricevuta2000) throw Error('La fattura ' + f.numero + ' è già registrata nella 2000 (' + f.ricevuta2000 + ').');
    var data = N().data(i.data || f.data); if (data < f.data) throw Error('La 2000 non può registrare la fattura prima che la 1000 l\'abbia emessa.');
    var netto = r2(f.totale - f.iva);
    var r = post2({data: data, tipo: 'FATTURA_IC_RICEVUTA', rif: f.numero, descrizione: 'Fattura intercompany ' + f.numero + ' della Ferro & Transenne (1000)',
      righe: [{conto: '41.10', dareAvere: 'DARE', importo: netto, partner: 'IC1000'}, {conto: '14', dareAvere: 'DARE', importo: f.iva}, {conto: '20', dareAvere: 'AVERE', importo: f.totale, partner: 'IC1000'}]});
    f.ricevuta2000 = r.numero; N().salva();
    return esito2(r, 'fattura ' + f.numero + ' della capogruppo registrata (MIRO / EDI). Il costo della 2000 è uguale al ricavo della 1000: è il pezzo che il consolidato elimina.');
  }
  // ── 6 · fattura al cliente esterno della 2000 ──
  function fatturaCliente(i) {
    richiesto();
    var o = ord2(i.ordine); if (o.fattura) throw Error('L\'ordine ' + o.numero + ' è già fatturato (' + o.fattura + ').');
    var c = consegna1(o); if (!c || c.pgi === false) throw Error('La merce non è ancora partita dallo stabilimento 1000: prima consegna e uscita merci nella 1000 (Vendite → Consegne, ordine ' + o.ordine1000 + ').');
    var data = N().data(i.data); if (data < c.data) throw Error('La fattura non può precedere l\'uscita merci (' + L.fd(c.data) + ').');
    var iva = r2(o.netto * 0.22), tot = r2(o.netto + iva);
    var r = post2({data: data, tipo: 'FATTURA', rif: o.numero, descrizione: 'Fattura al cliente ' + CLIENTI2[o.cliente].nome + ' — ' + L.n0(o.qta) + ' ' + o.materiale,
      righe: [{conto: '11', dareAvere: 'DARE', importo: tot, partner: o.cliente}, {conto: '40', dareAvere: 'AVERE', importo: o.netto}, {conto: '21', dareAvere: 'AVERE', importo: iva}]});
    o.fattura = r.numero; o.totale = tot; N().salva();
    return esito2(r, 'fattura al cliente esterno. Margine della 2000 su questo ordine: ' + L.eur(o.netto - o.prezzoIC * o.qta) + ' €.');
  }
  function incassoCliente(i) {
    richiesto(); var o = ord2(i.ordine); if (!o.fattura) throw Error('Prima fattura il cliente.'); if (o.incassato) throw Error('Già incassato il ' + L.fd(o.incassato) + '.');
    var data = N().data(i.data), r = post2({data: data, tipo: 'INCASSO', rif: o.numero, descrizione: 'Incasso da ' + CLIENTI2[o.cliente].nome, righe: [{conto: '10', dareAvere: 'DARE', importo: o.totale}, {conto: '11', dareAvere: 'AVERE', importo: o.totale, partner: o.cliente}]});
    o.incassato = data; N().salva(); return esito2(r, 'incasso del cliente esterno.');
  }
  // la 2000 paga la fattura intercompany: due registrazioni, una per società
  function pagaIC(i) {
    richiesto();
    var f = (S().fatture || []).find(function (x) { return x.numero === String(i.fattura) && x.cliente === IC; });
    if (!f || !f.ricevuta2000) throw Error('Scegli una fattura intercompany già registrata nella 2000.');
    if (f.pagata2000) throw Error('Fattura ' + f.numero + ' già pagata il ' + L.fd(f.pagata2000) + '.');
    var data = N().data(i.data);
    if (saldo2('10', '', data) < f.totale - 0.004) throw Error('La banca della 2000 ha ' + L.eur(saldo2('10', '', data)) + ' €: non basta per pagare ' + L.eur(f.totale) + ' €. Prima incassa dai clienti.');
    var r = post2({data: data, tipo: 'PAGAMENTO_IC', rif: f.numero, descrizione: 'Pagamento della fattura intercompany ' + f.numero, righe: [{conto: '20', dareAvere: 'DARE', importo: f.totale, partner: 'IC1000'}, {conto: '10', dareAvere: 'AVERE', importo: f.totale}]});
    window.SD4.incasso({cliente: IC, importo: f.totale, data: data, rif: 'pagamento intercompany fattura ' + f.numero});
    f.pagata2000 = data; N().salva();
    return esito2(r, 'pagamento alla capogruppo. Nella 1000 è registrato l\'incasso (F-28) dal cliente IC2000 per lo stesso importo.');
  }
  // ── bilanci e consolidato ──
  function bilancio1000(al) {
    var b = {}; S().registrazioni.forEach(function (r) { if (al && r.data > al) return; r.righe.forEach(function (x) { b[x.conto] = r2((b[x.conto] || 0) + (x.dareAvere === 'DARE' ? x.importo : -x.importo)); }); }); return b;
  }
  function bilancio2000(al) { var b = {}; reg2().forEach(function (r) { if (al && r.data > al) return; r.righe.forEach(function (x) { b[x.conto] = r2((b[x.conto] || 0) + (x.dareAvere === 'DARE' ? x.importo : -x.importo)); }); }); return b; }
  var saldoP1 = function (conto, partner, al) { return r2(S().registrazioni.filter(function (r) { return !al || r.data <= al; }).reduce(function (t, r) { return t + r.righe.filter(function (x) { return x.conto === conto && x.partner === partner; }).reduce(function (u, x) { return u + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }, 0); }, 0)); };
  // ricavi intercompany della 1000: netto delle fatture al cliente IC2000 fino alla data
  function ricaviIC(al) { return r2((S().fatture || []).filter(function (f) { return f.cliente === IC && (!al || f.data <= al); }).reduce(function (t, f) { return t + f.totale - f.iva; }, 0)); }
  function riconciliazione(al) {
    var righe = (S().fatture || []).filter(function (f) { return f.cliente === IC && (!al || f.data <= al); }).map(function (f) {
      var r2000 = f.ricevuta2000 ? reg2().find(function (r) { return r.numero === f.ricevuta2000; }) : null, ok2000 = r2000 && (!al || r2000.data <= al);
      return {fattura: f.numero, data: f.data, netto: r2(f.totale - f.iva), totale: f.totale, ricevuta: ok2000 ? r2000.numero : '', stato: !ok2000 ? 'non ancora registrata dalla 2000: differenza' : f.pagata2000 && f.pagata2000 <= (al || '9999') ? 'pagata' : 'aperta in entrambe'};
    });
    var credito = saldoP1('11', IC, al), debito = -saldo2('20', 'IC1000', al), ricavi = ricaviIC(al), costi = saldo2('41.10', 'IC1000', al);
    return {righe: righe, credito: credito, debito: debito, ricavi: ricavi, costi: costi, diffPartite: r2(credito - debito), diffEconomica: r2(ricavi - costi), quadra: Math.abs(credito - debito) < 0.01 && Math.abs(ricavi - costi) < 0.01};
  }
  function consolida(i) {
    richiesto();
    var al = L.dataOk(i.al), b1 = bilancio1000(al), b2 = bilancio2000(al), rc = riconciliazione(al), conti = {};
    Object.keys(b1).concat(Object.keys(b2)).forEach(function (k) { conti[k] = 1; });
    var elim = {};
    var e = function (k, v) { elim[k] = r2((elim[k] || 0) + v); };
    // E1 ricavi e costi infragruppo: si elimina il minore dei due (la differenza è una fattura non ancora registrata dalla 2000)
    var eco = Math.min(rc.ricavi, rc.costi); if (eco > 0.004) { e('40', eco); e('41.10', -eco); }
    // E2 crediti e debiti infragruppo
    var pat = Math.min(rc.credito, rc.debito); if (pat > 0.004) { e('20', pat); e('11', -pat); }
    var righe = Object.keys(conti).sort().map(function (k) {
      var x = r2(b1[k] || 0), y = r2(b2[k] || 0), z = r2(elim[k] || 0);
      return {conto: k, nome: ((S().pianoDeiConti || []).find(function (c) { return c.codice === k; }) || {}).nome || (CONTI2[k] ? CONTI2[k][0] : k), s1000: x, s2000: y, somma: r2(x + y), elim: z, cons: r2(x + y + z)};
    }).filter(function (r) { return Math.abs(r.s1000) > 0.004 || Math.abs(r.s2000) > 0.004; });
    var risultato = function (b) { return r2(-Object.keys(b).filter(function (k) { return /^[4-8]/.test(k); }).reduce(function (t, k) { return t + b[k]; }, 0)); };
    var cons = {}; righe.forEach(function (r) { cons[r.conto] = r.cons; });
    var out = {al: al, righe: righe, riconciliazione: rc, eliminazioni: {economica: r2(eco), patrimoniale: r2(pat)}, utile1000: risultato(b1), utile2000: risultato(b2), utileGruppo: risultato(cons),
      quadra: Math.abs(righe.reduce(function (t, r) { return t + r.cons; }, 0)) < 0.02};
    G().ultimoConsolidato = {al: al, utileGruppo: out.utileGruppo, eliminazioni: out.eliminazioni};
    N().salva();
    return out;
  }
  return {G: G, attivo: attivo, attiva: attiva, impostaRicarico: impostaRicarico, prezzoIC: prezzoIC, ordine: ordine, riceviFattura: riceviFattura, fatturaCliente: fatturaCliente,
    incassoCliente: incassoCliente, pagaIC: pagaIC, consolida: consolida, riconciliazione: riconciliazione, saldo2: saldo2, bilancio2000: bilancio2000, bilancio1000: bilancio1000,
    ord1: ord1, consegna1: consegna1, fattura1: fattura1, CONTI2: CONTI2, CLIENTI2: CLIENTI2, IC: IC, nome: nome, reg2: reg2};
})();
