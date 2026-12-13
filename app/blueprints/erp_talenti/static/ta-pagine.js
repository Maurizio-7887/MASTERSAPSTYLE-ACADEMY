/* SISTEMA INTEGRATO — Gestione dei talenti: competenze e formazione, obiettivi e valutazione con premio alle Paghe. */
(function () {
  'use strict';
  var L = window.LabMotore, U = window.S4UI, SD = window.SD4, TA = window.TA4, C = window.LAB_PAGINA || {};
  var N = SD.avvia(C.chiave), radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, fd = L.fd, n0 = L.n0, eur = L.eur, S = function () { return N.S; };
  var oggi = function () { var d = S().avviato || ''; (S().registrazioni || []).forEach(function (r) { if (r.data > d && !r.chiusura) d = r.data; }); return d; };
  var ultimo = null;
  var conEsito = function (pref, azioni) { var out = {}; Object.keys(azioni).forEach(function (k) { out[k] = function (v) { var r = azioni[k](v); ultimo = {pref: pref, r: r}; return r; }; }); return out; };
  function mostraUltimo() {
    if (!ultimo) return; var u = ultimo; ultimo = null;
    if (radice.querySelector('[data-prefisso="' + u.pref + '"]')) return;
    var d = document.createElement('div'); d.className = 'lab-esito ok lab-esito-globale';
    d.innerHTML = '✓ Registrato.' + (typeof u.r === 'string' ? u.r : '<p class="lab-nota">Scrittura ' + L.esc((u.r || {}).numero || '') + ' registrata nel libro giornale.</p>');
    radice.insertBefore(d, radice.firstChild);
  }
  var dipendenti = function () { return window.PY4.H().dipendenti; };
  var sceltaDip = function (m) { return ['matricola', 'Dipendente', 'select', m, dipendenti().map(function (d) { return [d.matricola, d.matricola + ' ' + d.nome + ' · ' + d.mansione]; })]; };
  var selDip = function () { var m = radice.dataset.dip && dipendenti().some(function (d) { return d.matricola === radice.dataset.dip; }) ? radice.dataset.dip : dipendenti()[0].matricola; return window.PY4.dip(m); };
  var annoCorrente = function () { return (oggi() || '2027').slice(0, 4); };
  var collegaDip = function () { radice.querySelectorAll('select[id$="-matricola"]').forEach(function (s) { s.onchange = function () { radice.dataset.dip = this.value; rendi(); }; }); };
  var PAGINE = {
    competenze: function () {
      var d = selDip(), g = TA.gap(), corsiAperti = TA.T().corsi.filter(function (k) { return k.stato === 'pianificato'; });
      var fornitori = Object.keys(S().fornitori).map(function (k) { return [k, k + ' — ' + S().fornitori[k].nome]; });
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🎯', 'Valuta le competenze di ' + e(d.nome), 'profilo della mansione', L.modulo('vc', [sceltaDip(d.matricola), ['data', 'Data', 'date', oggi()]].concat(TA.profilo(d).map(function (c) {
          return ['l_' + c[0], e(c[1]) + ' (richiesto ' + c[2] + ')', 'select', String(TA.livello(d.matricola, c[0])), TA.LIVELLI.map(function (x, k) { return [String(k), x]; })]; })), [['vc', 'Salva i livelli']])) +
        L.scheda('📚', 'Piano di formazione', 'corsi per chiudere i gap', L.modulo('fo', [sceltaDip(d.matricola), ['competenza', 'Competenza', 'select', '', TA.profilo(d).map(function (c) { return [c[0], c[1]]; })], ['titolo', 'Titolo del corso', 'text', ''],
          ['ore', 'Ore', 'num', ''], ['costo', 'Costo esterno € (vuoto = interno)', 'num', ''], ['fornitore', 'Ente di formazione', 'select', '', [['', '—']].concat(fornitori)], ['validita', 'Validità in anni (abilitazioni)', 'num', ''], ['data', 'Data', 'date', oggi()]], [['fo', 'Pianifica il corso']]) +
          (corsiAperti.length ? L.modulo('fc', [['corso', 'Corso', 'select', '', corsiAperti.map(function (k) { return [k.numero, k.numero + ' · ' + window.PY4.dip(k.matricola).nome + ' · ' + k.titolo]; })], ['livello', 'Livello raggiunto', 'select', '', TA.LIVELLI.map(function (x, k) { return [String(k), x]; })],
            ['rif', 'Numero fattura (se costo esterno)', 'text', ''], ['iva', 'IVA %', 'num', 22], ['data', 'Data di fine corso', 'date', oggi()]], [['fc', 'Corso completato', 'sec']]) : '')) + '</div>' +
        L.scheda('🧩', 'Matrice delle competenze e gap', 'tutti i dipendenti', L.tabella(['Dipendente', 'Competenza', 'Richiesto›', 'Attuale›', 'Gap›', 'Formazione'], g.map(function (x) {
          return [e(x.nome), e(x.competenza), x.richiesto, x.attuale, x.gap ? '🔴 ' + x.gap : '🟢 0', x.corso ? x.corso.numero + ' ' + (x.corso.stato === 'completato' ? '✅' + (x.corso.scadenza ? ' scade ' + fd(x.corso.scadenza) : '') : '🗓️ pianificato') : (x.gap ? '<i>da pianificare</i>' : '')]; }))) +
        '<p class="lab-nota">Le Paghe amministrano il rapporto di lavoro; qui si gestisce il <b>valore</b> delle persone: che cosa sanno fare, che cosa devono imparare, che risultati portano. La formazione si pianifica dove c’è un gap; un costo esterno passa dalla fattura dell’ente (conto 54).</p>';
      collegaDip();
      L.collega(radice, 'vc', conEsito('vc', {vc: TA.valuta}), rendi); L.collega(radice, 'fo', conEsito('fo', {fo: TA.corso}), rendi); L.collega(radice, 'fc', conEsito('fc', {fc: TA.completa}), rendi);
    },
    obiettivi: function () {
      var d = selDip(), anno = radice.dataset.anno || annoCorrente(), sc = TA.scheda(d.matricola, anno), v = TA.T().valutazioni.find(function (x) { return x.matricola === d.matricola && x.anno === anno; });
      var aperti = sc.obiettivi.filter(function (o) { return !v; });
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🎯', 'Nuovo obiettivo', 'MBO · obiettivi pesati', L.modulo('ob', [sceltaDip(d.matricola), ['anno', 'Anno', 'text', anno], ['descrizione', 'Obiettivo (misurabile)', 'text', ''], ['fonte', 'Da dove si legge', 'select', 'manuale', Object.keys(TA.FONTI).map(function (k) { return [k, TA.FONTI[k]]; })],
          ['verso', 'Meglio se', 'select', 'piu', [['piu', 'più alto'], ['meno', 'più basso']]], ['target', 'Valore obiettivo', 'num', ''], ['um', 'Unità', 'text', ''], ['peso', 'Peso %', 'num', '']], [['ob', 'Assegna l’obiettivo']])) +
        L.scheda('📏', 'Consuntivo e valutazione', 'fine periodo', (aperti.length ? L.modulo('cs', [['obiettivo', 'Obiettivo', 'select', '', aperti.map(function (o) { return [o.numero, o.numero + ' · ' + o.descrizione.slice(0, 50)]; })], ['valore', 'Valore raggiunto (solo manuale)', 'num', '']], [['cs', 'Registra il consuntivo']]) : '') +
          (v ? '' : L.modulo('va', [sceltaDip(d.matricola), ['anno', 'Anno', 'text', anno], ['data', 'Data del colloquio', 'date', oggi()], ['commento', 'Colloquio: punti di forza e cosa migliorare', 'text', '']], [['va', 'Chiudi la valutazione']])) +
          (v && v.premio && !v.periodoPaghe ? L.modulo('pp', [sceltaDip(d.matricola), ['anno', 'Anno', 'text', anno], ['periodo', 'Cedolino del mese (AAAA-MM)', 'text', '']], [['pp', 'Manda il premio alle Paghe']]) : '')) + '</div>' +
        L.scheda('📋', 'Scheda obiettivi ' + anno + ' · ' + e(d.nome), 'pesi ' + n0(sc.pesi) + '% · punteggio ' + String(sc.punteggio).replace('.', ','), L.tabella(['Obiettivo', 'Fonte', 'Target›', 'Consuntivo›', 'Raggiungimento›', 'Peso›', 'Punti›'], sc.obiettivi.map(function (o) {
          var g = TA.raggiungimento(o, o.consuntivo); return [o.numero + ' ' + e(o.descrizione), TA.FONTI[o.fonte], (o.verso === 'piu' ? '≥ ' : '≤ ') + String(o.target).replace('.', ',') + ' ' + e(o.um), o.consuntivo == null ? '—' : String(o.consuntivo).replace('.', ','), g == null ? '—' : n0(g) + ' %', n0(o.peso) + ' %', g == null ? '—' : String(r2(g * o.peso / 100)).replace('.', ',')]; }), 'Nessun obiettivo.') +
          (v ? '<div class="lab-esito ok">Valutato il ' + fd(v.data) + ': punteggio ' + String(v.punteggio).replace('.', ',') + ' · RAL ' + eur(v.ral) + ' · premio ' + eur(v.premio) + (v.periodoPaghe ? ' nel cedolino di ' + v.periodoPaghe : '') + '<br><i>' + e(v.commento) + '</i></div>' : '')) +
        '<p class="lab-nota">Raggiungimento: consuntivo ÷ obiettivo (o il contrario se «meglio più basso»), da 0 a ' + TA.REGOLE.tetto + '%. Punteggio = somma dei raggiungimenti per il peso. Premio = ' + TA.REGOLE.premioPct + '% della RAL × punteggio, solo da ' + TA.REGOLE.soglia + ' punti in su (regola didattica). In busta paga è tassato come la tredicesima.</p>';
      collegaDip();
      L.collega(radice, 'ob', conEsito('ob', {ob: TA.obiettivo}), rendi); L.collega(radice, 'cs', conEsito('cs', {cs: TA.consuntivo}), rendi); L.collega(radice, 'va', conEsito('va', {va: TA.valutazione}), rendi); L.collega(radice, 'pp', conEsito('pp', {pp: TA.inviaPaghe}), rendi);
    }
  };
  var r2 = L.r2;
  function rendi() { (PAGINE[C.pagina] || PAGINE.competenze)(); mostraUltimo(); }
  rendi();
})();
