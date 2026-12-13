/* SISTEMA INTEGRATO — Manutenzione (PM): impianti, piani preventivi, guasti, ordini, conferme e indicatori. */
(function () {
  'use strict';
  var L = window.LabMotore, U = window.S4UI, SD = window.SD4, PM = window.PM4, C = window.LAB_PAGINA || {};
  var N = SD.avvia(C.chiave), radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, fd = L.fd, n0 = L.n0, eur = L.eur, S = function () { return N.S; };
  var ultimaData = function () {
    var d = S().avviato || '';
    (S().registrazioni || []).forEach(function (r) { if (r.data > d && !r.chiusura) d = r.data; });
    return d;
  };
  var impianti = function () { return PM.attivi().map(function (c) { return [c.codice, c.codice + ' — ' + c.descrizione]; }); };
  var vuoto = '<p class="lab-vuoto">Nessun impianto: registra prima i macchinari nei Cespiti (F-90, classe impianti e macchinari).</p>';
  var fornitori = function () { return Object.keys(S().fornitori).map(function (k) { return [k, k + ' — ' + S().fornitori[k].nome]; }); };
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
    impianti: function () {
      var p = PM.P(), oggi = ultimaData();
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🏭', 'Impianti e contatori', 'IE03 · IK11', PM.attivi().length ? L.tabella(['Impianto', 'Descrizione', 'Centro di lavoro', 'Criticità', 'Ore macchina al ' + fd(oggi) + '›', 'In funzione dal'], PM.attivi().map(function (c) {
          var x = p.impianti[c.codice] || {}; return [c.codice, e(c.descrizione), x.centro || '<i>non collegato</i>', x.critico || '', n0(PM.contatore(c.codice, oggi)), fd(c.inFunzione || c.acquisto)]; })) +
          '<p class="lab-nota">Il contatore non si scrive a mano: sono le ore macchina (lavoro + attrezzaggio) confermate in produzione sul centro di lavoro della macchina.</p>' : vuoto) +
        L.scheda('🔗', 'Collega l’impianto al centro di lavoro', 'IE02', PM.attivi().length ? L.modulo('im', [['cespite', 'Impianto', 'select', '', impianti()], ['centro', 'Centro di lavoro', 'select', '', [['', '— nessuno —']].concat(PM.CENTRI.map(function (c) { return [c, c]; }))],
          ['critico', 'Criticità', 'select', 'B', [['A', 'A · se si ferma, si ferma la produzione'], ['B', 'B · importante'], ['C', 'C · secondaria']]]], [['im', 'Salva']]) : vuoto) + '</div>';
      L.collega(radice, 'im', conEsito('im', {im: PM.impianto}), rendi);
    },
    piani: function () {
      var oggi = ultimaData(), sc = PM.scadenze(oggi);
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🗓️', 'Nuovo piano di manutenzione preventiva', 'IP41', PM.attivi().length ? L.modulo('mp', [['cespite', 'Impianto', 'select', '', impianti()], ['descrizione', 'Che cosa si fa', 'text', ''],
          ['ciclo', 'Ciclo', 'select', 'ore', [['ore', 'a ore macchina'], ['giorni', 'a calendario (giorni)']]], ['ogni', 'Ogni', 'num', ''], ['data', 'Ultima esecuzione (vuoto = messa in funzione)', 'date', ''], ['ricambi', 'Costo esterno stimato €', 'num', '']], [['mp', 'Crea il piano']]) : vuoto) +
        L.scheda('⏱️', 'Schedulazione', 'IP10', L.modulo('sc', [['data', 'Data di oggi', 'date', oggi]], [['sc', 'Crea gli ordini dei piani scaduti']]) +
          '<p class="lab-nota">Un piano a ore scade quando la macchina ha lavorato le ore del ciclo dall’ultima esecuzione; un piano a giorni alla data. Se c’è già un ordine aperto non se ne crea un secondo.</p>') + '</div>' +
        L.scheda('📋', 'Piani e scadenze al ' + fd(oggi), 'IP24', L.tabella(['Piano', 'Impianto', 'Intervento', 'Ciclo', 'Ultima', 'Prossima', 'Manca', 'Stato'], sc.map(function (s) {
          var x = s.piano; return [x.numero, x.cespite, e(x.descrizione), 'ogni ' + n0(x.ogni) + ' ' + x.ciclo, fd(x.ultima.data) + (x.ciclo === 'ore' ? ' a ' + n0(x.ultima.ore) + ' h' : ''), s.prossima, s.mancano, s.aperto ? '🔧 ordine aperto' : s.scaduto ? '🔴 scaduto' : '🟢 in regola']; }), 'Nessun piano.'));
      L.collega(radice, 'mp', conEsito('mp', {mp: PM.piano}), rendi); L.collega(radice, 'sc', conEsito('sc', {sc: PM.schedula}), rendi);
    },
    ordini: function () {
      var p = PM.P(), aperti = p.ordini.filter(function (o) { return o.stato !== 'chiuso'; });
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🚨', 'Avviso di guasto', 'IW21 · M2', PM.attivi().length ? L.modulo('gu', [['cespite', 'Impianto', 'select', '', impianti()], ['descrizione', 'Sintomo del guasto', 'text', ''], ['fermo', 'Macchina ferma?', 'select', 'si', [['si', 'sì, la produzione è ferma'], ['no', 'no, lavora ancora']]], ['data', 'Data', 'date', ultimaData()]], [['gu', 'Apri avviso e ordine']]) : vuoto) +
        L.scheda('✅', 'Conferma del lavoro', 'IW41', aperti.length ? L.modulo('cf', [['ordine', 'Ordine', 'select', '', U.lista(aperti, function (o) { return o.numero + ' · ' + o.tipo + ' · ' + o.cespite + ' · ' + o.testo.slice(0, 40); })], ['data', 'Data', 'date', ultimaData()],
          ['ore', 'Ore del tecnico interno', 'num', ''], ['fermo', 'Ore di fermo macchina', 'num', ''], ['natura', 'Natura dell’intervento', 'select', 'ordinaria', [['ordinaria', 'ordinaria · ripristina, costo dell’esercizio'], ['straordinaria', 'straordinaria · migliora, si capitalizza']]],
          ['fornitore', 'Manutentore esterno (se c’è fattura)', 'select', 'F498', fornitori()], ['rif', 'Numero fattura esterna', 'text', ''], ['imponibile', 'Imponibile della fattura €', 'num', ''], ['iva', 'IVA %', 'num', 22], ['nota', 'Nota', 'text', '']],
          [['cf', 'Conferma'], ['te', 'Chiusura tecnica (TECO)', 'sec']]) : '<p class="lab-vuoto">Nessun ordine aperto.</p>') + '</div>' +
        L.scheda('📋', 'Ordini di manutenzione', 'IW39', L.tabella(['Ordine', 'Tipo', 'Impianto', 'Aperto', 'Intervento', 'Ore tecnico›', 'Fermo h›', 'Costo esterno›', 'Scrittura', 'Stato'], p.ordini.slice().reverse().map(function (o) {
          var sum = function (k) { return o.conferme.reduce(function (t, x) { return t + (x[k] || 0); }, 0); };
          return [o.numero, o.tipo === 'PM01' ? 'PM01 correttiva' : 'PM02 preventiva', o.cespite, fd(o.data), e(o.testo), n0(sum('ore')), n0(sum('fermo')), eur(sum('imponibile')), o.conferme.map(function (x) { return x.contabile || (x.imponibile ? 'da capitalizzare' : ''); }).filter(Boolean).join(', '), o.stato + (o.chiuso ? ' (' + fd(o.chiuso) + ')' : '')]; }), 'Nessun ordine.') +
          '<p class="lab-nota"><b>Ordinaria o straordinaria?</b> Se l’intervento riporta la macchina com’era (lama, cinghie, guarnizioni) è ordinaria: costo sul 54.20 con la fattura del manutentore. Se ne aumenta capacità, produttività, sicurezza o vita utile (OIC 16) è straordinaria: si aggiunge al valore del cespite e si ammortizza.</p>');
      L.collega(radice, 'gu', conEsito('gu', {gu: PM.guasto}), rendi); L.collega(radice, 'cf', conEsito('cf', {cf: PM.conferma, te: PM.chiudi}), rendi);
    },
    indicatori: function () {
      var oggi = ultimaData(), r = PM.report(oggi), pct = function (v) { return v == null ? '—' : String(v).replace('.', ',') + ' %'; };
      radice.innerHTML = U.avviso(S()) + L.scheda('📊', 'Indicatori di manutenzione al ' + fd(oggi), 'MCI5 · MTBF · MTTR', L.tabella(['Impianto', 'Centro', 'Ore lavorate›', 'Guasti›', 'Fermo h›', 'MTBF h›', 'MTTR h›', 'Disponibilità›', 'Quota preventiva›', 'Costo esterno›', 'Tecnici (figurativo)›'], r.map(function (x) {
        return [x.cespite + ' ' + e(x.descrizione), x.centro, n0(x.ore), x.guasti, n0(x.fermo), x.mtbf == null ? '—' : n0(x.mtbf), x.mttr == null ? '—' : String(x.mttr).replace('.', ','), pct(x.disponibilita), x.quotaPreventiva == null ? '—' : x.quotaPreventiva + ' %', eur(x.esterni), eur(x.figurativo)]; }), 'Nessun impianto.') +
        '<p class="lab-nota"><b>MTBF</b> = ore lavorate ÷ guasti (quanto dura in media tra un guasto e l’altro). <b>MTTR</b> = ore di fermo ÷ guasti (quanto si impiega a ripararla). <b>Disponibilità</b> = ore lavorate ÷ (ore lavorate + fermo). Una quota preventiva alta riduce i guasti. Il costo dei tecnici interni è figurativo (' + PM.TARIFFA_TECNICO + ' €/h): è già nel costo del personale.</p>');
    }
  };
  function rendi() { (PAGINE[C.pagina] || PAGINE.ordini)(); mostraUltimo(); }
  rendi();
})();
