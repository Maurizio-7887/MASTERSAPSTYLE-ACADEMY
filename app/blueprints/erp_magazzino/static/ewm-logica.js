/* SISTEMA INTEGRATO — EWM in S/4HANA sopra il magazzino W100 (lo stesso motore WM4: quanti, ubicazioni, compiti).
   Aggiunge gli oggetti e i codici che EWM ha e il WM classico no:
   · richieste di magazzino: consegne in entrata (/SCWM/PRDI) dalle entrate merci, consegne in uscita (/SCWM/PRDO) dalle consegne di vendita;
   · ordini di magazzino (warehouse order): i compiti si raggruppano per regola di creazione (stesso processo, stesso documento,
     stessa area di attività, al massimo 5 compiti), ciascuno in una coda (INBOUND, OUTBOUND, PRODUZIONE, INTERNO);
   · assegnazione dell'ordine a una risorsa (/SCWM/MON → Risorse) e conferma dell'ordine intero (/SCWM/TO_CONF);
   · monitor /SCWM/MON ad albero con avvisi (compiti vecchi, differenze, quadratura).
   Nessuna nuova logica di stock: ogni conferma passa da WM4.conferma, quindi IM e WMS restano quadrati. */
window.EWM4 = (function () {
  'use strict';
  var L = window.LabMotore;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; }, WM = function () { return window.WM4; }, W = function () { return S().wm; };
  var MAX = 5;   // compiti per ordine di magazzino (limite della regola di creazione)
  var CODE = {PUTAWAY: 'INBOUND', PICK: 'OUTBOUND', DEPOSITO: 'OUTBOUND', STAGING: 'PRODUZIONE', TRASF: 'INTERNO', BLOCCO: 'INTERNO'};
  var PROCESSI = {PUTAWAY: '1010 messa a posto', PICK: '2010 prelievo per consegna', DEPOSITO: '2010 prelievo per trasferimento', STAGING: '2020 approvvigionamento produzione', TRASF: '9999 movimento interno', BLOCCO: '9999 movimento interno'};
  var AREE = {'902': 'ricevimento', '001': 'scaffali 001', '002': 'catasta 002', '100': 'PSA', '916': 'spedizione', '980': 'quarantena', '999': 'differenze'};
  function area(t) {
    var u = W().ubicazioni, b = t.tipo === 'PUTAWAY' || t.tipo === 'BLOCCO' ? t.a : t.da, x = u[b];
    return x ? (AREE[x.tipo] || 'tipo ' + x.tipo) + (x.corsia ? ' · corsia ' + x.corsia : '') : b;
  }
  function E() { var w = W(); if (!w.ewm) w.ewm = {ordini: [], prossimo: 0}; return w.ewm; }
  // regola di creazione: ogni compito senza ordine va nell'ordine aperto con lo stesso processo, documento e area (finché ha posto)
  function assegna() {
    if (!WM().attivo()) return E();
    var e = E(), cambiato = false;
    W().compiti.slice().sort(function (a, b) { return (+a.numero) - (+b.numero); }).forEach(function (t) {
      if (t.wo) return;
      var chiave = t.tipo + '|' + (t.rif || '') + '|' + area(t) + '|' + t.creato;
      var wo = e.ordini.find(function (o) { return o.chiave === chiave && o.compiti.length < MAX && !chiuso(o); });
      if (!wo) { wo = {numero: String(2000000000 + (++e.prossimo)), chiave: chiave, tipo: t.tipo, coda: CODE[t.tipo] || 'INTERNO', processo: PROCESSI[t.tipo] || '', area: area(t), rif: t.rif || '', creato: t.creato, risorsa: '', compiti: []}; e.ordini.push(wo); }
      wo.compiti.push(t.numero); t.wo = wo.numero; cambiato = true;
    });
    if (cambiato) N().salva();
    return e;
  }
  var compiti = function (o) { return o.compiti.map(function (n) { return W().compiti.find(function (t) { return t.numero === n; }); }).filter(Boolean); };
  function chiuso(o) { return compiti(o).every(function (t) { return t.stato !== 'aperto'; }); }
  function stato(o) { var c = compiti(o), ap = c.filter(function (t) { return t.stato === 'aperto'; }).length; return ap === 0 ? 'C confermato' : ap < c.length ? 'B in corso' : o.risorsa ? 'A assegnato' : 'A aperto'; }
  function ordini(filtro) { return assegna().ordini.filter(function (o) { return !filtro || filtro(o); }); }
  var ordine = function (n) { var o = assegna().ordini.find(function (x) { return x.numero === String(n); }); if (!o) throw Error('Ordine di magazzino ' + n + ' inesistente.'); return o; };
  // /SCWM/MON → Risorse: assegna l'ordine a un magazziniere (la pistola RF glielo propone per primo)
  function assegnaRisorsa(i) {
    WM().attivo() || WM().richiesto();
    var o = ordine(i.ordine), r = String(i.risorsa || '').trim();
    if (!r) throw Error('Scegli la risorsa (il magazziniere) a cui dare l\'ordine.');
    if (chiuso(o)) throw Error('L\'ordine di magazzino ' + o.numero + ' è già tutto confermato.');
    if(compiti(o).some(function(t){var p=WM().pianoCompito&&WM().pianoCompito(t.numero);return p&&p.risorsa!==r;}))throw Error('Esistono compiti già assegnati a risorse diverse: ripianifica prima i singoli compiti.');
    o.risorsa = r; N().salva();
    return '<p class="lab-nota">Ordine di magazzino <b>' + o.numero + '</b> (coda ' + o.coda + ', ' + o.compiti.length + ' compiti) assegnato a <b>' + L.esc(r) + '</b>. Nessuna scrittura: è organizzazione del lavoro.</p>';
  }
  // /SCWM/TO_CONF: conferma tutti i compiti aperti dell'ordine, uno dopo l'altro (ognuno passa dai controlli del motore)
  function confermaOrdine(i) {
    var o = ordine(i.ordine), ap = compiti(o).filter(function (t) { return t.stato === 'aperto'; });
    if (!ap.length) throw Error('L\'ordine di magazzino ' + o.numero + ' non ha compiti da confermare.');
    if(ap.some(function(t){return WM().pianoCompito&&WM().pianoCompito(t.numero);}))throw Error('L’ordine contiene compiti con risorsa/carrello pianificati: avvia e conferma singolarmente in RF.');
    var data = N().data(i.data || o.creato), risorsa = String(i.risorsa || o.risorsa || '');
    ap.forEach(function (t) { WM().conferma({compito: t.numero, data: data, risorsa: risorsa}); });
    N().salva();
    return '<p class="lab-nota">/SCWM/TO_CONF: confermati <b>' + ap.length + '</b> compiti dell\'ordine di magazzino ' + o.numero + (risorsa ? ' (risorsa ' + L.esc(risorsa) + ')' : '') + ': ' +
      ap.map(function (t) { return t.numero + ' ' + L.n0(t.qtaEff == null ? t.qta : t.qtaEff) + ' ' + t.mat + ' ' + t.da + '→' + t.a; }).join(' · ') + '. Le giacenze contabili non cambiano: cambiano solo le ubicazioni.</p>';
  }
  // ── richieste di magazzino ──
  function inEntrata() {
    var per = {};
    W().compiti.filter(function (t) { return t.tipo === 'PUTAWAY'; }).forEach(function (t) {
      var k = t.rif || '—', d = per[k] = per[k] || {documento: k, data: t.creato, materiali: {}, compiti: 0, aperti: 0, qta: 0};
      d.materiali[t.mat] = 1; d.compiti++; d.qta += t.qta; if (t.stato === 'aperto') d.aperti++;
    });
    return Object.keys(per).map(function (k) { var d = per[k]; d.materiali = Object.keys(d.materiali).join(', '); d.stato = d.aperti ? (d.aperti < d.compiti ? 'messa a posto in corso' : 'in ricevimento, da mettere a posto') : 'messa a posto completata'; return d; })
      .sort(function (a, b) { return a.data < b.data ? 1 : -1; });
  }
  function inUscita() {
    return (S().consegne || []).filter(function (c) { return c.wm; }).map(function (c) {
      var p = WM().statoPrelievo(c);
      return {documento: c.numero, data: c.data, cliente: c.cliente, materiale: c.materiale, qta: c.qta, prelievo: p.stato, aperti: p.aperti, prelevato: p.prelevato,
        stato: c.pgi ? 'uscita merci registrata' : c.ondata === 'in attesa' && !p.compiti.length ? 'in attesa dell\'ondata (/SCWM/WAVE)' : p.stato === 'C' ? 'prelevata: pronta per l\'uscita merci' : p.stato === 'B' ? 'prelievo in corso' : 'da prelevare'};
    }).sort(function (a, b) { return a.data < b.data ? 1 : -1; });
  }
  // ── avvisi del monitor ──
  function avvisi(oggi) {
    var out = [], g = function (d) { return Math.round((new Date(oggi + 'T00:00:00Z') - new Date(d + 'T00:00:00Z')) / 864e5); };
    WM().aperti().forEach(function (t) { if (g(t.creato) > 2) out.push({gravita: 'alta', testo: 'Compito ' + t.numero + ' (' + WM().TIPI_COMPITO[t.tipo] + ') aperto da ' + g(t.creato) + ' giorni: ' + t.mat + ' ' + t.da + '→' + t.a}); });
    WM().inUbic('DIFF').forEach(function (q) { out.push({gravita: 'media', testo: 'Differenza nella 999: ' + L.n0(q.qta) + ' ' + q.mat + ' da registrare con l\'inventario (/SCWM/PI_PROCESS · LI21)'}); });
    WM().quadratura().filter(function (q) { return !q.ok; }).forEach(function (q) { out.push({gravita: 'alta', testo: 'IM e EWM non quadrano su ' + q.mat + ': ' + L.n0(q.im) + ' contro ' + L.n0(q.wm)}); });
    inUscita().filter(function (d) { return /pronta/.test(d.stato); }).forEach(function (d) { out.push({gravita: 'bassa', testo: 'Consegna ' + d.documento + ' prelevata ma senza uscita merci: registrala sulla consegna in uscita (/SCWM/PRDO · VL02N)'}); });
    return out;
  }
  // il monitor ad albero: ogni nodo è una tabella
  var NODI = [['prdi', 'Documenti › Consegne in entrata', '/SCWM/PRDI'], ['prdo', 'Documenti › Consegne in uscita', '/SCWM/PRDO'], ['wo', 'Esecuzione › Ordini di magazzino', '/SCWM/MON'],
    ['wt', 'Esecuzione › Compiti di magazzino aperti', '/SCWM/TO_CONF'], ['stock', 'Stock e ubicazioni › Stock fisico', '/SCWM/BIN · /SCWM/LS03'], ['risorse', 'Risorse › Code e magazzinieri', '/SCWM/RSRC'], ['avvisi', 'Avvisi', '/SCWM/MON › Alert']];
  return {assegna: assegna, ordini: ordini, ordine: ordine, compiti: compiti, stato: stato, chiuso: chiuso, assegnaRisorsa: assegnaRisorsa, confermaOrdine: confermaOrdine,
    inEntrata: inEntrata, inUscita: inUscita, avvisi: avvisi, area: area, NODI: NODI, CODE: CODE, MAX: MAX};
})();
