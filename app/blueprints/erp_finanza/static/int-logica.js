/* SISTEMA INTEGRATO — Dichiarazioni d'intento dei clienti esportatori abituali (vendite non imponibili, natura N3.5).
   Prima della fattura si controllano protocollo, anno, revoca e capienza; oltre la capienza la fattura è bloccata.
   La fattura nasce da FS4 (FB70): entra quindi in SdI, scadenzario, Ri.Ba. e bollo virtuale come ogni altra.
   Lo stato S.intento si crea solo alla prima dichiarazione: chi non usa la pagina non ha niente di nuovo nel proprio lavoro. */
window.INT4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var elenco = function () { return S().intento || []; };
  var trova = function (p) { var d = elenco().find(function (x) { return x.protocollo === String(p || '').trim(); }); if (!d) throw Error('Dichiarazione d\'intento non trovata: prima registra la ricevuta telematica del cliente.'); return d; };
  // le fatture stornate liberano di nuovo la capienza
  var fatture = function (d) { return (S().fattureServizi || []).filter(function (f) { return f.intento === d.protocollo && !f.stornata; }); };
  var usato = function (d) { return r2(d.usatoPrima + fatture(d).reduce(function (t, f) { return t + f.imponibile; }, 0)); };
  var residuo = function (d) { return r2(d.importo - usato(d)); };
  function registra(i) {
    var n = N(), ricevuta = L.dataOk(i.ricevuta), prot = String(i.protocollo || '').trim(), c = n.cliente(i.cliente);
    if (!/^\d{17}-\d{6}$/.test(prot)) throw Error('Il protocollo di ricezione ha 17 cifre, un trattino e 6 cifre (esempio didattico: 27010112345678901-000001). Copialo dalla ricevuta telematica.');
    if (elenco().some(function (x) { return x.protocollo === prot; })) throw Error('Dichiarazione ' + prot + ' già registrata.');
    if (c.regime || c.ue || c.valuta && c.valuta !== 'EUR') throw Error('La dichiarazione d\'intento serve per i clienti italiani: con un cliente estero la vendita è già non imponibile per un altro motivo.');
    var anno = String(i.anno || '').trim(); if (!/^\d{4}$/.test(anno)) throw Error('Scrivi l\'anno di validità (AAAA).');
    if (ricevuta.slice(0, 4) > anno) throw Error('La ricevuta è successiva all\'anno di validità.');
    var importo = L.num(i.importo, 'Importo dichiarato', 0.01), prima = i.usatoPrima == null || i.usatoPrima === '' ? 0 : L.num(i.usatoPrima, 'Già utilizzato', 0);
    if (prima > importo) throw Error('L\'importo già utilizzato supera quello dichiarato.');
    var s = S(); s.intento = s.intento || [];
    s.intento.push({protocollo: prot, cliente: i.cliente, ricevuta: ricevuta, anno: anno, importo: importo, usatoPrima: prima, revocata: ''});
    n.salva(); return '<p class="lab-nota">Dichiarazione ' + L.esc(prot) + ' di ' + L.esc(c.nome) + ' registrata: disponibili ' + L.eur(r2(importo - prima)) + ' € per il ' + anno + '. Nessuna scrittura: è un controllo prima della fattura.</p>';
  }
  function verifica(protocollo, data, imponibile) {
    var d = trova(protocollo);
    if (data < d.ricevuta) throw Error('La fattura è anteriore alla ricevuta della dichiarazione (' + L.fd(d.ricevuta) + '): prima di quella data l\'IVA va applicata.');
    if (data.slice(0, 4) !== d.anno) throw Error('La dichiarazione vale per il ' + d.anno + ', non per il ' + data.slice(0, 4) + ': fattura con IVA oppure chiedi al cliente una nuova dichiarazione.');
    if (d.revocata && data >= d.revocata) throw Error('Il cliente ha revocato la dichiarazione dal ' + L.fd(d.revocata) + ': fattura con IVA.');
    var res = residuo(d);
    if (imponibile > res + 0.005) throw Error('Fattura bloccata: la capienza è ' + L.eur(res) + ' € e la fattura è di ' + L.eur(imponibile) + ' €. Mancano ' + L.eur(r2(imponibile - res)) + ' €. Chiedi una nuova dichiarazione, oppure fattura con IVA la parte che supera.');
    return d;
  }
  function fattura(i) {
    var n = N(), data = n.data(i.data), imp = L.num(i.imponibile, 'Imponibile', 0.01), d = verifica(i.protocollo, data, imp);
    var r = window.FS4.fattura({cliente: d.cliente, imponibile: imp, iva: 0, data: data, scadenza: i.scadenza, testo: (String(i.testo || '').trim() || 'vendita') + ' — non imponibile N3.5, dichiarazione d\'intento ' + d.protocollo});
    var f = window.FS4.elenco().find(function (x) { return x.contabile === r.numero; });
    f.natura = 'N3.5'; f.intento = d.protocollo; f.intentoRicevuta = d.ricevuta;
    n.salva(); return r;
  }
  function revoca(i) {
    var n = N(), d = trova(i.protocollo), data = L.dataOk(i.data);
    if (d.revocata) throw Error('Dichiarazione già revocata dal ' + L.fd(d.revocata) + '.');
    if (data < d.ricevuta) throw Error('La revoca non può precedere la ricevuta.');
    if (fatture(d).some(function (f) { return f.data >= data; })) throw Error('Ci sono già fatture N3.5 con data uguale o successiva alla revoca: controllale prima.');
    d.revocata = data; n.salva();
    return '<p class="lab-nota">Dal ' + L.fd(data) + ' le vendite a questo cliente tornano con IVA.</p>';
  }
  return {elenco: elenco, registra: registra, verifica: verifica, fattura: fattura, revoca: revoca, residuo: residuo, usato: usato, fatture: fatture};
})();
