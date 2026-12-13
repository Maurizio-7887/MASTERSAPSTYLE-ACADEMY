/* SISTEMA INTEGRATO — Progetti (PS): struttura WBS e budget, imputazione costi, avanzamento e chiusura. */
(function () {
  'use strict';
  var L = window.LabMotore, U = window.S4UI, SD = window.SD4, PS = window.PS4, C = window.LAB_PAGINA || {};
  var N = SD.avvia(C.chiave), radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, fd = L.fd, n0 = L.n0, eur = L.eur, S = function () { return N.S; };
  var oggi = function () { var d = S().avviato || ''; (S().registrazioni || []).forEach(function (r) { if (r.data > d && !r.chiusura) d = r.data; }); return d; };
  var STATI = {CRTD: 'CRTD · creato', REL: 'REL · rilasciato', TECO: 'TECO · chiuso'};
  var progetti = function (filtro) { return PS.P().progetti.filter(filtro || function () { return true; }); };
  var sel = function () { var tutti = progetti(); var c = radice.dataset.progetto && tutti.some(function (p) { return p.codice === radice.dataset.progetto; }) ? radice.dataset.progetto : (tutti.slice(-1)[0] || {}).codice; return c ? PS.progetto(c) : null; };
  var scelta = function (pref, p) { return ['progetto', 'Progetto', 'select', p ? p.codice : '', U.lista(progetti(), function (x) { return x.codice + ' · ' + x.descrizione + ' · ' + x.stato; }, '— nessun progetto —', function (x) { return x.codice; })]; };
  var sceltaWbs = function (p) { return ['wbs', 'Elemento WBS', 'select', '', p && p.wbs.length ? p.wbs.map(function (w) { return [w.codice, w.codice + ' · ' + w.descrizione + ' · residuo ' + eur(w.budget - PS.consuntivo(w))]; }) : [['', '— nessuna WBS —']]]; };
  var collegaScelta = function () { radice.querySelectorAll('select[id$="-progetto"]').forEach(function (s) { s.onchange = function () { radice.dataset.progetto = this.value; rendi(); }; }); };
  // se dopo l'azione il modulo sparisce (lotto deciso, ordine chiuso…), l'esito resta visibile in alto
  var ultimo = null;
  var conEsito = function (pref, azioni) { var out = {}; Object.keys(azioni).forEach(function (k) { out[k] = function (v) { var r = azioni[k](v); ultimo = {pref: pref, r: r}; return r; }; }); return out; };
  function mostraUltimo() {
    if (!ultimo) return; var u = ultimo; ultimo = null;
    if (radice.querySelector('[data-prefisso="' + u.pref + '"]')) return;
    var d = document.createElement('div'); d.className = 'lab-esito ok lab-esito-globale';
    d.innerHTML = '✓ Registrato.' + (typeof u.r === 'string' ? u.r : '<p class="lab-nota">Scrittura ' + L.esc((u.r || {}).numero || '') + ' registrata nel libro giornale.</p>');
    radice.insertBefore(d, radice.firstChild);
  }
  var PAGINE = {
    struttura: function () {
      var p = sel();
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🧭', 'Nuovo progetto', 'CJ20N', L.modulo('np', [['descrizione', 'Nome del progetto', 'text', ''], ['tipo', 'Tipo', 'select', 'investimento', [['investimento', 'investimento · diventa un cespite'], ['spesa', 'spesa · resta a costo (fiera, audit, formazione)']]],
          ['data', 'Inizio', 'date', oggi()], ['fine', 'Fine prevista', 'date', '']], [['np', 'Crea il progetto']])) +
        L.scheda('🌳', 'Elemento WBS e budget', 'CJ20N · CJ30', p ? L.modulo('wb', [scelta('wb', p), ['descrizione', 'Che cosa comprende', 'text', ''], ['budget', 'Budget €', 'num', '']], [['wb', 'Aggiungi la WBS']]) +
          L.modulo('rl', [scelta('rl', p), ['data', 'Data di rilascio', 'date', oggi()]], [['rl', 'Rilascia il progetto (REL)']]) : '<p class="lab-vuoto">Crea prima un progetto.</p>') + '</div>' +
        (p ? L.scheda('📋', p.codice + ' · ' + e(p.descrizione) + ' — ' + STATI[p.stato], p.tipo + ' · ' + fd(p.inizio) + ' → ' + fd(p.fine), L.tabella(['WBS', 'Descrizione', 'Budget iniziale›', 'Budget›', 'Supplementi'], p.wbs.map(function (w) {
          return [w.codice, e(w.descrizione), eur(w.budgetIniziale), eur(w.budget), w.supplementi.map(function (s) { return '+' + eur(s.importo) + ' ' + e(s.motivo); }).join('<br>')]; }).concat([{cls: 'tot', celle: ['', 'Totale', '', eur(PS.budget(p)), '']}]), 'Nessuna WBS.')) : '') +
        '<p class="lab-nota">Prima si pianifica (WBS e budget), poi si <b>rilascia</b>: solo un progetto rilasciato accetta costi. Il budget di ogni WBS è un tetto: oltre serve un supplemento motivato.</p>';
      collegaScelta();
      L.collega(radice, 'np', conEsito('np', {np: PS.crea}), rendi); L.collega(radice, 'wb', conEsito('wb', {wb: PS.wbs}), rendi); L.collega(radice, 'rl', conEsito('rl', {rl: PS.rilascia}), rendi);
    },
    costi: function () {
      var p = sel(), fornitori = Object.keys(S().fornitori).map(function (k) { return [k, k + ' — ' + S().fornitori[k].nome]; });
      radice.innerHTML = U.avviso(S()) + (p ? '<div class="lab-griglia">' +
        L.scheda('🧾', 'Fattura del fornitore sulla WBS', 'MIRO · FB60 con WBS', L.modulo('ft', [scelta('ft', p), sceltaWbs(p), ['fornitore', 'Fornitore', 'select', 'F300', fornitori], ['rif', 'Numero fattura', 'text', ''], ['imponibile', 'Imponibile €', 'num', ''], ['iva', 'IVA %', 'num', 22], ['testo', 'Descrizione', 'text', ''], ['data', 'Data', 'date', oggi()]], [['ft', 'Registra la fattura']]) +
          '<p class="lab-nota">' + (p.tipo === 'investimento' ? 'Investimento: <b>D 01.90 Immobilizzazioni in corso</b> + D 14 IVA / A 20 Fornitori. Non è un costo: è il valore dell’opera che sta nascendo.' : 'Spesa: D 54 Consulenze e servizi + D 14 / A 20.') + '</p>') +
        L.scheda('⏱️', 'Ore interne sulla WBS', 'CAT2 · CJI3', L.modulo('or', [scelta('or', p), sceltaWbs(p), ['risorsa', 'Risorsa', 'select', 'Saldatura', Object.keys(PS.RISORSE).map(function (k) { return [k, k + ' · ' + PS.RISORSE[k] + ' €/h']; })], ['ore', 'Ore', 'num', ''], ['data', 'Data', 'date', oggi()]], [['or', 'Imputa le ore']]) +
          L.modulo('sp', [scelta('sp', p), sceltaWbs(p), ['importo', 'Supplemento di budget €', 'num', ''], ['motivo', 'Motivo', 'text', ''], ['data', 'Data', 'date', oggi()]], [['sp', 'Aumenta il budget', 'sec']])) + '</div>' +
        L.scheda('📒', 'Partite imputate · ' + p.codice, 'CJI3', L.tabella(['WBS', 'Data', 'Tipo', 'Dettaglio', 'Importo›', 'Scrittura'], [].concat.apply([], p.wbs.map(function (w) { return w.costi.map(function (c) {
          return [w.codice, fd(c.data), c.tipo === 'ore' ? 'ore interne' : 'fattura', c.tipo === 'ore' ? n0(c.ore) + ' h ' + c.risorsa + ' × ' + c.tariffa + ' €/h' : e(c.rif), eur(c.importo), c.contabile || (p.tipo === 'investimento' ? 'alla liquidazione' : 'solo controllo')]; }); })), 'Nessun costo imputato.'))
        : '<p class="lab-vuoto">Crea prima un progetto nella pagina «Struttura e budget».</p>');
      collegaScelta();
      L.collega(radice, 'ft', conEsito('ft', {ft: PS.fattura}), rendi); L.collega(radice, 'or', conEsito('or', {or: PS.ore}), rendi); L.collega(radice, 'sp', conEsito('sp', {sp: PS.supplemento}), rendi);
    },
    avanzamento: function () {
      var p = sel(), a = p ? PS.analisi(p) : [], dec = function (v) { return v == null ? '—' : String(v).replace('.', ','); };
      radice.innerHTML = U.avviso(S()) + (p ? '<div class="lab-griglia">' +
        L.scheda('📈', 'Avanzamento fisico', 'CNE1', L.modulo('av', [scelta('av', p), sceltaWbs(p), ['percentuale', 'Completata al %', 'num', '']], [['av', 'Salva l’avanzamento']])) +
        L.scheda('🏁', 'Liquidazione e chiusura', 'CJ88 · TECO', L.modulo('lq', [scelta('lq', p), ['data', 'Data', 'date', oggi()], ['classe', 'Classe del cespite che nasce', 'select', 'IMP', [['IMP', 'Impianti e macchinari (10%)'], ['MEZ', 'Mezzi di movimentazione (20%)']]]],
          [['lq', 'Liquida le ore interne (CJ88)'], ['ch', 'Chiudi il progetto', 'sec']]) +
          '<p class="lab-nota">La liquidazione porta le ore interne sull’immobilizzazione: <b>D 01.90 / A 43 Incrementi di immobilizzazioni per lavori interni</b> (voce A4 del conto economico: il costo del personale resta, ma l’opera costruita in casa è un valore). Alla chiusura <b>D 01 / A 01.90</b> e il cespite comincia ad ammortizzarsi.</p>') + '</div>' +
        L.scheda('🎯', 'Valore guadagnato · ' + p.codice + ' — ' + STATI[p.stato] + (p.cespite ? ' · cespite ' + p.cespite : ''), 'CJ74 · EVA', L.tabella(['WBS', 'Budget›', 'Consuntivo›', 'Residuo›', 'Avanz.›', 'EV›', 'CPI›', 'Stima a finire (EAC)›', 'di cui interni›', 'Capitalizzato›'], a.map(function (x) {
          return [x.codice + ' ' + e(x.descrizione), eur(x.budget), eur(x.consuntivo), eur(x.residuo), x.avanzamento + ' %', eur(x.ev), dec(x.cpi), x.eac == null ? '—' : eur(x.eac), eur(x.interni), eur(x.capitalizzato)]; }), 'Nessuna WBS.') +
          '<p class="lab-nota"><b>EV</b> (valore guadagnato) = budget × avanzamento. <b>CPI</b> = EV ÷ consuntivo: sotto 1 si spende più di quanto si produce. <b>EAC</b> = consuntivo ÷ avanzamento: quanto costerà alla fine se si continua così.</p>')
        : '<p class="lab-vuoto">Crea prima un progetto.</p>');
      collegaScelta();
      L.collega(radice, 'av', conEsito('av', {av: PS.avanzamento}), rendi); L.collega(radice, 'lq', conEsito('lq', {lq: PS.liquida, ch: PS.chiudi}), rendi);
    }
  };
  function rendi() { (PAGINE[C.pagina] || PAGINE.struttura)(); mostraUltimo(); }
  rendi();
})();
