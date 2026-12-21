/* SISTEMA INTEGRATO — Fatture da emettere e da ricevere per servizi (competenza, OIC 12, 15 e 19).
   31/12: il servizio è reso o ricevuto ma la fattura non c'è → si rileva il ricavo o il costo, senza IVA.
   Anno dopo: la fattura si COLLEGA allo stanziamento e lo chiude; il ricavo o il costo non si registra una seconda volta.
   Se l'importo vero è diverso, solo la differenza va nel conto economico del nuovo anno.
   I conti 11.50 e 22.10 si aggiungono al piano solo al primo uso. Il conto 22 resta quello delle entrate merci (MIGO/MIRO). */
window.FDE4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var TIPI = {emettere: {nome: 'Fattura da emettere', conto: '11.50', nomeConto: 'Fatture da emettere', tipo: 'ATTIVO', natura: 'RICAVO', partita: '11'},
              ricevere: {nome: 'Fattura da ricevere', conto: '22.10', nomeConto: 'Fatture da ricevere per servizi', tipo: 'PASSIVO', natura: 'COSTO', partita: '20'}};
  var elenco = function () { return S().daFatturare || []; };
  var reg = function (numero) { return S().registrazioni.find(function (r) { return r.numero === numero; }); };
  var viva = function (numero) { var r = numero && reg(numero); return !!r && !r.stornato; };
  // uno storno riapre lo stanziamento (o lo annulla, se è stato stornato lo stanziamento stesso)
  var stato = function (x) { return !viva(x.contabile) ? 'annullato' : viva(x.fatturaContabile) ? 'collegato' : 'aperto'; };
  var nomePartner = function (x) { return x.tipo === 'emettere' ? N().cliente(x.partner).nome : N().fornitore(x.partner).nome; };
  function conto(t) { var p = S().pianoDeiConti; if (!p.some(function (c) { return c.codice === t.conto; })) p.push({codice: t.conto, nome: t.nomeConto, tipo: t.tipo}); }
  function rileva(i) {
    var n = N(), t = TIPI[i.tipo]; if (!t) throw Error('Scegli se la fattura è da emettere o da ricevere.');
    var data = n.data(i.data), partner = String((i.tipo === 'emettere' ? i.cliente : i.fornitore) || '').trim();
    if (!/-12-31$/.test(data)) throw Error('È un assestamento di fine esercizio: usa la data del 31 dicembre.');
    i.tipo === 'emettere' ? n.cliente(partner) : n.fornitore(partner);
    var c = S().pianoDeiConti.find(function (x) { return x.codice === String(i.conto || '').trim(); });
    if (!c || c.tipo !== t.natura) throw Error('Scegli un conto di ' + t.natura.toLowerCase() + ': stai registrando ' + (i.tipo === 'emettere' ? 'un servizio reso' : 'un servizio ricevuto') + '.');
    var imp = L.num(i.importo, 'Importo senza IVA', 0.01), testo = String(i.testo || '').trim(); if (!testo) throw Error('Scrivi quale servizio: servirà per riconoscere la fattura quando arriva.');
    if (elenco().some(function (x) { return x.tipo === i.tipo && x.partner === partner && x.data === data && x.testo.toUpperCase() === testo.toUpperCase() && stato(x) !== 'annullato'; })) throw Error('Questo servizio è già stato rilevato: registrarlo ancora raddoppierebbe ' + (i.tipo === 'emettere' ? 'il ricavo' : 'il costo') + '.');
    conto(t);
    var sp = {conto: t.conto, dareAvere: i.tipo === 'emettere' ? 'DARE' : 'AVERE', importo: imp, partner: partner, testo: testo}, ce = {conto: c.codice, dareAvere: i.tipo === 'emettere' ? 'AVERE' : 'DARE', importo: imp, testo: testo};
    var r = n.post({data: data, tipo: 'STANZIAMENTO_FATTURA', rif: t.nome.toUpperCase() + ' ' + partner, descrizione: t.nome + ' al ' + L.fd(data) + ' — ' + testo + ': ' + L.eur(imp) + ' € senza IVA (l\'IVA nasce con la fattura)', righe: i.tipo === 'emettere' ? [sp, ce] : [ce, sp]});
    S().daFatturare = elenco().concat([{tipo: i.tipo, partner: partner, conto: c.codice, importo: imp, data: data, testo: testo, contabile: r.numero, fatturaContabile: ''}]);
    n.salva(); return r;
  }
  function collega(i) {
    var n = N(), data = n.data(i.data), x = elenco().find(function (y) { return y.contabile === String(i.stanziamento); });
    if (!x) throw Error('Scegli lo stanziamento da chiudere.');
    if (stato(x) !== 'aperto') throw Error(stato(x) === 'collegato' ? 'Lo stanziamento è già collegato a una fattura: non si usa due volte.' : 'Lo stanziamento è stato stornato.');
    if (data <= x.data) throw Error('La fattura deve avere una data successiva al ' + L.fd(x.data) + '.');
    var prec = x.data.slice(0, 4), ch = (S().chiusure || {})[prec];
    if (ch && !ch.riapertura) throw Error('Prima riapri i conti al 1° gennaio: lo stanziamento del ' + prec + ' deve tornare nei saldi.');
    var t = TIPI[x.tipo], att = x.tipo === 'emettere', imp = L.num(i.imponibile, 'Imponibile della fattura', 0.01), ivaP = i.iva == null || i.iva === '' ? 22 : L.num(i.iva, 'IVA %', 0), iva = r2(imp * ivaP / 100), tot = r2(imp + iva), diff = r2(imp - x.importo);
    var scad = i.scadenza ? L.dataOk(i.scadenza) : ''; if (scad && scad < data) throw Error('La scadenza non può precedere la data della fattura.');
    var rif = att ? '' : String(i.rif || '').trim(); if (!att && !rif) throw Error('Scrivi il numero della fattura del fornitore.');
    if (!att && window.FS4.passive().some(function (y) { return y.fornitore === x.partner && y.rif === rif && !y.stornata; })) throw Error('Fattura ' + rif + ' già registrata.');
    if (att) rif = n.numero('fattura');
    var lato = function (positivo) { return positivo ? 'DARE' : 'AVERE'; };
    var partita = {conto: t.partita, dareAvere: lato(att), importo: tot, partner: x.partner, testo: 'fattura ' + rif}; if (scad) partita.scadenza = scad;
    var righe = [partita, {conto: t.conto, dareAvere: lato(!att), importo: x.importo, partner: x.partner, testo: 'chiude lo stanziamento del ' + L.fd(x.data)}, {conto: att ? '21' : '14', dareAvere: lato(!att), importo: iva, testo: 'IVA ' + ivaP + '%'}];
    if (Math.abs(diff) >= 0.005) righe.push({conto: x.conto, dareAvere: lato(att ? diff < 0 : diff > 0), importo: Math.abs(diff), testo: 'differenza tra fattura e stima del ' + prec});
    var r = n.post({data: data, tipo: att ? 'FATTURA_SERVIZI' : 'FATTURA_PASSIVA', rif: rif, descrizione: (att ? 'FB70 fattura ' : 'FB60 fattura ') + rif + (att ? ' a ' : ' di ') + nomePartner(x) + ': ' + x.testo + ' — chiude lo stanziamento del ' + L.fd(x.data) + (Math.abs(diff) >= 0.005 ? ', differenza ' + L.eur(diff) + ' nel ' + data.slice(0, 4) : ', nessun nuovo ' + t.natura.toLowerCase()), righe: righe});
    if (att) window.FS4.elenco().push({numero: rif, cliente: x.partner, data: data, imponibile: imp, iva: iva, totale: tot, testo: x.testo, scadenza: scad, contabile: r.numero, stanziamento: x.contabile});
    else window.FS4.passive().push({rif: rif, fornitore: x.partner, data: data, conto: x.conto, imponibile: imp, iva: iva, ivaIndetraibile: 0, detraibile: 100, totale: tot, testo: x.testo, scadenza: scad, dal: '', al: '', contabile: r.numero, stanziamento: x.contabile});
    x.fatturaContabile = r.numero; x.fattura = rif; x.differenza = diff;
    n.salva(); return r;
  }
  return {TIPI: TIPI, elenco: elenco, stato: stato, rileva: rileva, collega: collega, nomePartner: nomePartner};
})();
