/* SISTEMA INTEGRATO — Gestione progetti (PS) della Ferro & Transenne.
   Progetto (CJ20N) con elementi WBS, budget per WBS (CJ30) con supplementi motivati, rilascio (stato REL) prima di imputare costi,
   controllo di disponibilità: nessun costo oltre il budget della WBS. Costi esterni con la fattura del fornitore imputata alla WBS,
   ore interne dei reparti alla tariffa oraria di piano, avanzamento dichiarato e analisi del valore guadagnato (EV, CPI, EAC).
   Contabilità (OIC 16 e art. 2425 c.c. voce A4):
   · progetto d'INVESTIMENTO: fattura D 01.90 Immobilizzazioni in corso + D 14 IVA / A 20 Fornitori; ore interne capitalizzate
     con la liquidazione periodica (CJ88) D 01.90 / A 43 Incrementi di immobilizzazioni per lavori interni (il costo del personale
     resta nei suoi conti, il valore dell'opera entra fra i ricavi della produzione); chiusura: D 01 Impianti / A 01.90 e nasce il cespite.
   · progetto di SPESA (es. una fiera, un audit): fattura D 54 Consulenze e servizi; le ore interne restano solo controllo di gestione. */
window.PS4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var RISORSE = {Taglio: 28, Piegatura: 28, Saldatura: 28, Tecnico: 32};   // €/h di piano (reparti: tariffa CPM 28 €/h)
  function P() { var s = S(); if (!s.ps) s.ps = {progetti: [], prog: {progetto: 0}}; return s.ps; }
  var progetto = function (cod) { var p = P().progetti.find(function (x) { return x.codice === String(cod || '').trim(); }); if (!p) throw Error('Progetto ' + (cod || '') + ' inesistente.'); return p; };
  var wbsDi = function (p, cod) { var w = p.wbs.find(function (x) { return x.codice === String(cod || '').trim(); }); if (!w) throw Error('Elemento WBS ' + (cod || '') + ' inesistente nel progetto ' + p.codice + '.'); return w; };
  var consuntivo = function (w) { return r2(w.costi.reduce(function (t, c) { return t + c.importo; }, 0)); };
  function crea(i) {
    var n = N(), data = n.data(i.data), desc = String(i.descrizione || '').trim(); if (desc.length < 5) throw Error('Scrivi il nome del progetto.');
    var tipo = i.tipo === 'spesa' ? 'spesa' : 'investimento', fine = L.dataOk(i.fine); if (fine <= data) throw Error('La fine prevista deve venire dopo l’inizio.');
    var p = {codice: 'P-' + String(++P().prog.progetto).padStart(4, '0'), descrizione: desc, tipo: tipo, inizio: data, fine: fine, stato: 'CRTD', wbs: [], liquidazioni: [], storia: [{data: data, testo: 'creato'}]};
    P().progetti.push(p); n.salva();
    return '<p class="lab-nota">Progetto <b>' + p.codice + '</b> creato (' + (tipo === 'investimento' ? 'investimento: i costi diventano un cespite' : 'spesa: i costi restano costi dell’esercizio') + '). Ora le WBS con il loro budget, poi il rilascio.</p>';
  }
  function wbs(i) {
    var p = progetto(i.progetto), desc = String(i.descrizione || '').trim(); if (!desc) throw Error('Descrivi l’elemento WBS (es. «fornitura della vasca»).');
    if (p.stato === 'TECO' || p.stato === 'CLSD') throw Error('Il progetto è chiuso.');
    var b = L.num(i.budget, 'Budget della WBS €', 0.01), cod = p.codice + '.' + (p.wbs.length + 1);
    p.wbs.push({codice: cod, descrizione: desc, budget: b, budgetIniziale: b, supplementi: [], costi: [], avanzamento: 0, capitalizzato: 0});
    N().salva(); return '<p class="lab-nota">WBS <b>' + cod + '</b> «' + L.esc(desc) + '» con budget ' + L.eur(b) + ' €.' + (p.stato === 'REL' ? ' Il progetto è già rilasciato: la nuova WBS è subito utilizzabile.' : '') + '</p>';
  }
  function rilascia(i) {
    var p = progetto(i.progetto), data = N().data(i.data);
    if (p.stato !== 'CRTD') throw Error('Il progetto ' + p.codice + ' è già ' + p.stato + '.');
    if (!p.wbs.length) throw Error('Prima crea almeno un elemento WBS con il suo budget.');
    p.stato = 'REL'; p.rilascio = data; p.storia.push({data: data, testo: 'rilasciato, budget ' + L.eur(budget(p))});
    N().salva(); return '<p class="lab-nota">Progetto ' + p.codice + ' rilasciato (REL) con budget totale ' + L.eur(budget(p)) + ' €: da ora si possono imputare costi, mai oltre il budget di ogni WBS.</p>';
  }
  var budget = function (p) { return r2(p.wbs.reduce(function (t, w) { return t + w.budget; }, 0)); };
  function supplemento(i) {
    var p = progetto(i.progetto), w = wbsDi(p, i.wbs), data = N().data(i.data), imp = L.num(i.importo, 'Supplemento €', 0.01), mot = String(i.motivo || '').trim();
    if (mot.length < 10) throw Error('Un supplemento di budget va motivato (es. «prezzo dell’acciaio +12% rispetto al preventivo»).');
    w.budget = r2(w.budget + imp); w.supplementi.push({data: data, importo: imp, motivo: mot});
    N().salva(); return '<p class="lab-nota">Budget di ' + w.codice + ' portato a ' + L.eur(w.budget) + ' € (+' + L.eur(imp) + ' €, iniziale ' + L.eur(w.budgetIniziale) + ').</p>';
  }
  function controlla(p, w, imp) {
    if (p.stato !== 'REL') throw Error('Il progetto ' + p.codice + ' non è rilasciato (stato ' + p.stato + '): non si imputano costi.');
    var resto = r2(w.budget - consuntivo(w));
    if (imp > resto + 0.005) throw Error('Controllo di disponibilità: sulla WBS ' + w.codice + ' restano ' + L.eur(resto) + ' € e il costo è ' + L.eur(imp) + ' €. Chiedi un supplemento di budget motivato prima di registrare.');
  }
  function fattura(i) {
    var p = progetto(i.progetto), w = wbsDi(p, i.wbs), n = N(), data = n.data(i.data), f = n.fornitore(i.fornitore);
    var imp = L.num(i.imponibile, 'Imponibile', 0.01), ivaP = i.iva == null || i.iva === '' ? 22 : L.num(i.iva, 'IVA %', 0), iva = r2(imp * ivaP / 100), rif = String(i.rif || '').trim();
    if (!rif) throw Error('Scrivi il numero della fattura del fornitore.');
    if (data < p.rilascio) throw Error('La fattura è anteriore al rilascio del progetto.');
    controlla(p, w, imp);
    var fp = S().fatturePassive = S().fatturePassive || [];
    if (fp.some(function (x) { return x.fornitore === i.fornitore && x.rif === rif && !x.stornata; })) throw Error('Fattura ' + rif + ' di ' + f.nome + ' già registrata.');
    var conto = p.tipo === 'investimento' ? '01.90' : '54', testo = String(i.testo || '').trim() || w.descrizione;
    var r = n.post({data: data, tipo: 'FATTURA_PROGETTO', rif: rif, descrizione: 'Fattura ' + rif + ' di ' + f.nome + ' imputata alla WBS ' + w.codice + ' «' + w.descrizione + '»' + (p.tipo === 'investimento' ? ' — immobilizzazione in corso' : ''),
      righe: [{conto: conto, dareAvere: 'DARE', importo: imp, testo: w.codice + ' ' + testo}, {conto: '14', dareAvere: 'DARE', importo: iva, testo: 'IVA ' + ivaP + '%'},
              {conto: '20', dareAvere: 'AVERE', importo: r2(imp + iva), partner: i.fornitore, testo: 'fattura ' + rif}]});
    fp.push({rif: rif, fornitore: i.fornitore, data: data, conto: conto, imponibile: imp, iva: iva, ivaIndetraibile: 0, detraibile: 100, totale: r2(imp + iva), testo: w.codice + ' ' + testo, contabile: r.numero, wbs: w.codice});
    w.costi.push({data: data, tipo: 'fattura', importo: imp, rif: rif, contabile: r.numero});
    n.salva(); return r;
  }
  function ore(i) {
    var p = progetto(i.progetto), w = wbsDi(p, i.wbs), n = N(), data = n.data(i.data), ris = String(i.risorsa || '');
    if (!RISORSE[ris]) throw Error('Scegli la risorsa (reparto o tecnico).');
    var h = L.num(i.ore, 'Ore', 0.25), imp = r2(h * RISORSE[ris]);
    if (data < p.rilascio) throw Error('Le ore sono anteriori al rilascio del progetto.');
    controlla(p, w, imp);
    w.costi.push({data: data, tipo: 'ore', risorsa: ris, ore: h, tariffa: RISORSE[ris], importo: imp, interno: true});
    n.salva();
    return '<p class="lab-nota">' + L.n0(h) + ' h di ' + ris + ' × ' + RISORSE[ris] + ' €/h = ' + L.eur(imp) + ' € sulla WBS ' + w.codice + '. Nessuna scrittura adesso: il costo del personale è già nelle paghe. ' + (p.tipo === 'investimento' ? 'A fine periodo la liquidazione le capitalizza (D 01.90 / A 43).' : 'Progetto di spesa: restano un costo di controllo di gestione.') + '</p>';
  }
  function avanzamento(i) {
    var p = progetto(i.progetto), w = wbsDi(p, i.wbs), v = L.num(i.percentuale, 'Avanzamento %', 0);
    if (v > 100) throw Error('L’avanzamento non supera il 100%.');
    if (v < w.avanzamento) throw Error('L’avanzamento fisico non torna indietro: era ' + w.avanzamento + '%.');
    w.avanzamento = v; N().salva(); return '<p class="lab-nota">WBS ' + w.codice + ' completata al ' + v + '%.</p>';
  }
  // liquidazione periodica (CJ88): capitalizza le ore interne non ancora capitalizzate
  function liquida(i) {
    var p = progetto(i.progetto), n = N(), data = n.data(i.data);
    if (p.tipo !== 'investimento') throw Error('Solo i progetti d’investimento si liquidano a immobilizzazione; un progetto di spesa resta a costo.');
    var righe = [], tot = 0;
    p.wbs.forEach(function (w) {
      var da = r2(w.costi.filter(function (c) { return c.interno && c.data <= data; }).reduce(function (t, c) { return t + c.importo; }, 0) - w.capitalizzato);
      if (da > 0.004) { righe.push({w: w, imp: da}); tot = r2(tot + da); }
    });
    if (!tot) throw Error('Nessuna ora interna da capitalizzare fino al ' + L.fd(data) + '.');
    var r = n.post({data: data, tipo: 'LIQUIDAZIONE_PROGETTO', rif: p.codice, descrizione: 'Liquidazione ' + p.codice + ': lavori interni capitalizzati (' + righe.map(function (x) { return x.w.codice + ' ' + L.eur(x.imp); }).join(', ') + ')',
      righe: [{conto: '01.90', dareAvere: 'DARE', importo: tot, testo: p.codice + ' lavori interni'}, {conto: '43', dareAvere: 'AVERE', importo: tot, testo: 'incrementi di immobilizzazioni per lavori interni'}]});
    righe.forEach(function (x) { x.w.capitalizzato = r2(x.w.capitalizzato + x.imp); });
    p.liquidazioni.push({data: data, importo: tot, contabile: r.numero});
    n.salva(); return r;
  }
  // chiusura: tutte le WBS al 100%, ore capitalizzate, nasce il cespite
  function chiudi(i) {
    var p = progetto(i.progetto), n = N(), data = n.data(i.data);
    if (p.stato !== 'REL') throw Error('Si chiude un progetto rilasciato (ora ' + p.stato + ').');
    var aperte = p.wbs.filter(function (w) { return w.avanzamento < 100; });
    if (aperte.length) throw Error('Non tutte le WBS sono finite: ' + aperte.map(function (w) { return w.codice + ' al ' + w.avanzamento + '%'; }).join(', ') + '.');
    var r = null;
    if (p.tipo === 'investimento') {
      var daCap = p.wbs.some(function (w) { return r2(w.costi.filter(function (c) { return c.interno; }).reduce(function (t, c) { return t + c.importo; }, 0) - w.capitalizzato) > 0.004; });
      if (daCap) throw Error('Ci sono ore interne non ancora capitalizzate: prima la liquidazione (CJ88).');
      var valore = r2(p.wbs.reduce(function (t, w) { return t + consuntivo(w); }, 0)), cl = (window.CE4 && window.CE4.CLASSI || {})[i.classe || 'IMP'];
      if (!cl) throw Error('Classe del cespite sconosciuta.');
      if (Math.abs(r2(n.saldo('01.90')) - 0) < 0.005 && valore > 0) throw Error('Sul conto 01.90 non c’è nulla da girare.');
      var cod; do { cod = 'CE-' + String(n.numero('cespite')).padStart(4, '0'); } while ((S().cespiti || []).some(function (c) { return c.codice === cod; }));
      r = n.post({data: data, tipo: 'CAPITALIZZAZIONE_PROGETTO', rif: p.codice, descrizione: 'Chiusura ' + p.codice + ' «' + p.descrizione + '»: immobilizzazione in corso → cespite ' + cod,
        righe: [{conto: cl.conto, dareAvere: 'DARE', importo: valore, testo: cod + ' ' + p.descrizione}, {conto: '01.90', dareAvere: 'AVERE', importo: valore, testo: p.codice}]});
      (S().cespiti = S().cespiti || []).push({codice: cod, descrizione: p.descrizione, classe: i.classe || 'IMP', costo: valore, aliquota: cl.aliquota, coeffFiscale: cl.aliquota, acquisto: data, inFunzione: data, fornitore: '', fattura: p.codice, contabile: r.numero, ammortamenti: [], cessione: null, manutenzioni: [], progetto: p.codice});
      p.cespite = cod;
    }
    p.stato = 'TECO'; p.chiuso = data; p.storia.push({data: data, testo: 'chiuso tecnicamente' + (p.cespite ? ', cespite ' + p.cespite : '')});
    n.salva();
    return r || '<p class="lab-nota">Progetto di spesa ' + p.codice + ' chiuso: i costi sono già nel conto economico.</p>';
  }
  function analisi(p) {
    return p.wbs.map(function (w) {
      var ac = consuntivo(w), ev = r2(w.budget * w.avanzamento / 100);
      return {codice: w.codice, descrizione: w.descrizione, budget: w.budget, iniziale: w.budgetIniziale, consuntivo: ac, residuo: r2(w.budget - ac), avanzamento: w.avanzamento,
        ev: ev, cpi: ac > 0 ? r2(ev / ac) : null, eac: w.avanzamento > 0 ? r2(ac / (w.avanzamento / 100)) : null, capitalizzato: w.capitalizzato,
        esterni: r2(w.costi.filter(function (c) { return !c.interno; }).reduce(function (t, c) { return t + c.importo; }, 0)), interni: r2(w.costi.filter(function (c) { return c.interno; }).reduce(function (t, c) { return t + c.importo; }, 0))};
    });
  }
  return {P: P, RISORSE: RISORSE, progetto: progetto, crea: crea, wbs: wbs, rilascia: rilascia, supplemento: supplemento, fattura: fattura, ore: ore, avanzamento: avanzamento, liquida: liquida, chiudi: chiudi, analisi: analisi, budget: budget, consuntivo: consuntivo};
})();
