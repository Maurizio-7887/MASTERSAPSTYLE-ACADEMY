/* MASTERSAPSTYLE Academy — riquadro «Cosa è successo nel sistema?» (richiesta degli allievi di Amministrazione, Firenze).
   Dopo OGNI salvataggio che crea scritture nel libro giornale mostra, in un riquadro apribile/chiudibile:
     1. i saldi dei conti toccati PRIMA → DOPO (banca, crediti/debiti, IVA, costi/ricavi…), con la natura del conto;
     2. lo stato del documento (es. Emessa → Incasso parziale → Saldata), dichiarato dal laboratorio o ricavato dai conti 11/20;
     3. la scrittura in partita doppia, riga per riga;
     4. la spiegazione di Virgilio: la frase del laboratorio (se c'è) e la regola Dare/Avere di ogni riga.
   Non modifica nulla: legge lo stato (MSA_STATO_CORRENTE o STATO) e confronta le scritture con quelle che c'erano prima.
   Si posiziona subito sotto l'esito verde del modulo appena salvato; se la pagina non ne ha uno, in basso a sinistra,
   lontano dal tutor (a destra) e dai suoi messaggi. Emette l'evento «msa:nuove-scritture» (lo usa cronologia.js). */
(function () {
  'use strict';
  if (window.MSA_COSA_SUCCESSO) return;   // caricato sia dal laboratorio sia dal pannello guida: una sola istanza
  window.MSA_COSA_SUCCESSO = true;
  var APERTO = 'msa-cs-aperto';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var eur = function (x) { return (Number(x) || 0).toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
  var r2 = function (x) { return Math.round((Number(x) || 0) * 100) / 100; };
  var fd = function (d) { return String(d || '').split('-').reverse().join('/'); };
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

  function stato() {
    try { if (typeof window.MSA_STATO_CORRENTE === 'function') { var s = window.MSA_STATO_CORRENTE(); if (s) return s; } } catch (e) { /* non pronto */ }
    try { if (typeof STATO !== 'undefined' && STATO) return STATO; } catch (e) { /* nessun simulatore */ }
    return null;
  }
  var chiaveReg = function (r) { return String(r && r.id); };
  function saldo(regs, conto) {
    return r2(regs.reduce(function (t, r) { return t + (r.righe || []).filter(function (x) { return x.conto === conto; }).reduce(function (u, x) { return u + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }, 0); }, 0));
  }
  var conSegno = function (v) { return Math.abs(v) < 0.005 ? '0,00' : eur(Math.abs(v)) + (v > 0 ? ' D' : ' A'); };
  var NATURA = {ATTIVO: 'attività', PASSIVO: 'passività', COSTO: 'costo', RICAVO: 'ricavo', CHIUSURA: 'conto di chiusura'};
  function infoConto(S, cod) { var c = (S.pianoDeiConti || []).filter(function (x) { return x.codice === cod; })[0]; return c || {codice: cod, nome: cod, tipo: ''}; }
  // la regola della partita doppia, detta in italiano per ogni riga
  function regola(c, lato, prima, dopo) {
    var nome = c.codice + ' ' + c.nome, chiuso = Math.abs(dopo) < 0.005 && Math.abs(prima) >= 0.005 ? ' Il saldo torna a zero: la partita è chiusa.' : '';
    var t = {
      ATTIVO: {DARE: nome + ' è un\'attività: in Dare AUMENTA (l\'azienda ha di più: soldi, crediti, IVA da recuperare, costi rinviati).', AVERE: nome + ' è un\'attività: in Avere DIMINUISCE (il credito si incassa, i soldi escono).'},
      PASSIVO: {AVERE: nome + ' è una passività: in Avere AUMENTA (l\'azienda deve qualcosa a qualcuno: fornitore, cliente che ha anticipato, Erario).', DARE: nome + ' è una passività: in Dare DIMINUISCE (il debito si paga o si chiude).'},
      COSTO: {DARE: nome + ' è un costo: in Dare nasce il costo dell\'esercizio.', AVERE: nome + ' è un costo: in Avere il costo si riduce (rettifica o rinvio a un altro esercizio).'},
      RICAVO: {AVERE: nome + ' è un ricavo: in Avere nasce il ricavo dell\'esercizio.', DARE: nome + ' è un ricavo: in Dare il ricavo si riduce (rettifica, storno o chiusura).'}
    }[c.tipo];
    return (t ? t[lato] : nome + ': movimento in ' + (lato === 'DARE' ? 'Dare' : 'Avere') + '.') + chiuso;
  }
  // stato del documento: quello dichiarato dal laboratorio, altrimenti dai conti 11 (clienti) e 20 (fornitori) con lo stesso riferimento
  function statiDocumento(S, nuove, vecchie) {
    var out = [];
    nuove.forEach(function (r) {
      if (r.statoDoc) { out.push({doc: r.documento || r.rif || 'Documento', prima: r.statoDoc.prima, dopo: r.statoDoc.dopo}); return; }
      (r.righe || []).forEach(function (x) {
        if (x.conto !== '11' && x.conto !== '20') return;
        var rif = x.pareggio || r.rif; if (!rif) return;
        var stessa = function (y) { return y.rif === rif || (y.righe || []).some(function (z) { return z.pareggio === rif; }); };
        var prima = Math.abs(saldo(vecchie.filter(stessa), x.conto)), dopo = Math.abs(saldo(vecchie.concat(nuove).filter(stessa), x.conto));
        var cliente = x.conto === '11', aperta = function (v) { return (cliente ? 'Emessa · da incassare ' : 'Registrata · da pagare ') + eur(v); };
        var s0 = prima < 0.005 ? '—' : aperta(prima);
        var s1 = dopo < 0.005 ? (cliente ? 'Saldata (incassata)' : 'Pagata') : dopo < prima - 0.004 ? (cliente ? 'Incasso parziale · residuo ' : 'Pagamento parziale · residuo ') + eur(dopo) : aperta(dopo);
        if (s0 !== s1 && !out.some(function (o) { return o.doc === rif; })) out.push({doc: (cliente ? 'Fattura cliente ' : 'Fattura fornitore ') + rif, prima: s0, dopo: s1});
      });
    });
    return out;
  }
  function html(S, nuove, vecchie) {
    var conti = [];
    nuove.forEach(function (r) { (r.righe || []).forEach(function (x) { if (conti.indexOf(x.conto) < 0) conti.push(x.conto); }); });
    var tutte = vecchie.concat(nuove);
    var righeSaldi = conti.map(function (cod) {
      var c = infoConto(S, cod), p = saldo(vecchie, cod), d = saldo(tutte, cod), v = r2(d - p);
      return '<tr><td><b>' + esc(cod) + '</b> ' + esc(c.nome) + '</td><td>' + esc(NATURA[c.tipo] || '') + '</td><td class="n">' + conSegno(p) + '</td><td class="n"><b>' + conSegno(d) + '</b></td><td class="n">' + (v > 0 ? '+' : v < 0 ? '−' : '') + eur(Math.abs(v)) + (v > 0 ? ' D' : v < 0 ? ' A' : '') + '</td></tr>';
    }).join('');
    var docs = statiDocumento(S, nuove, vecchie);
    var scritture = nuove.map(function (r) {
      return '<p class="msa-cs-reg"><b>Scrittura n. ' + esc(r.id) + '</b> del ' + esc(fd(r.data)) + ' — ' + esc(r.descrizione || '') + '</p><table class="msa-cs-tab"><tr><th>Conto</th><th class="n">Dare</th><th class="n">Avere</th></tr>' +
        (r.righe || []).map(function (x) { var c = infoConto(S, x.conto); return '<tr><td>' + esc(x.conto) + ' ' + esc(c.nome) + (x.testo ? ' <small>· ' + esc(x.testo) + '</small>' : '') + '</td><td class="n">' + (x.dareAvere === 'DARE' ? eur(x.importo) : '') + '</td><td class="n">' + (x.dareAvere === 'AVERE' ? eur(x.importo) : '') + '</td></tr>'; }).join('') + '</table>';
    }).join('');
    var spiega = [];
    nuove.forEach(function (r) { if (r.spiega) spiega.push('<li class="msa-cs-virgilio">' + esc(r.spiega) + '</li>'); });
    var visti = {};
    nuove.forEach(function (r) { (r.righe || []).forEach(function (x) {
      var k = x.conto + x.dareAvere; if (visti[k]) return; visti[k] = 1;
      spiega.push('<li>' + esc(regola(infoConto(S, x.conto), x.dareAvere, saldo(vecchie, x.conto), saldo(tutte, x.conto))) + '</li>');
    }); });
    var aperto = ls(APERTO) !== 'no';
    return '<details class="msa-cs"' + (aperto ? ' open' : '') + '><summary>🔎 <b>Cosa è successo nel sistema?</b> <small>' + nuove.length + (nuove.length === 1 ? ' scrittura registrata' : ' scritture registrate') + ' · clicca per ' + (aperto ? 'chiudere' : 'aprire') + '</small></summary>' +
      '<div class="msa-cs-corpo">' +
      '<h4>1 · Saldi dei conti toccati: prima → dopo</h4><table class="msa-cs-tab"><tr><th>Conto</th><th>Natura</th><th class="n">Prima</th><th class="n">Dopo</th><th class="n">Variazione</th></tr>' + righeSaldi + '</table>' +
      (docs.length ? '<h4>2 · Stato del documento</h4><ul class="msa-cs-doc">' + docs.map(function (d) { return '<li><b>' + esc(d.doc) + ':</b> ' + esc(d.prima) + ' <span aria-hidden="true">→</span><span class="vis"> diventa </span> <b>' + esc(d.dopo) + '</b></li>'; }).join('') + '</ul>' : '') +
      '<h4>' + (docs.length ? '3' : '2') + ' · La scrittura in partita doppia</h4>' + scritture +
      '<h4>' + (docs.length ? '4' : '3') + ' · Virgilio spiega</h4><ul class="msa-cs-spiega">' + spiega.join('') + '</ul>' +
      '<div class="msa-cs-azioni"><button type="button" class="lab-btn sec msa-cs-nascondi">Nascondi dettagli</button> <button type="button" class="lab-btn sec msa-cs-chiudi">✕ Chiudi il riquadro</button></div>' +
      '</div></details>';
  }
  var CSS = '.msa-cs{margin:10px 0;border:2px solid #2d6a9f;border-radius:10px;background:#f3f8fc;color:#17324d;font-size:.95rem;line-height:1.45}' +
    '.msa-cs>summary{cursor:pointer;padding:10px 12px;list-style:revert}.msa-cs>summary small{color:#4c6a85;font-weight:400}' +
    '.msa-cs-corpo{padding:0 12px 12px}.msa-cs h4{margin:12px 0 6px;font-size:.98rem;color:#1d4d78}' +
    '.msa-cs-tab{border-collapse:collapse;width:100%;background:#fff;margin:4px 0}.msa-cs-tab th,.msa-cs-tab td{border:1px solid #c8d9e8;padding:5px 7px;text-align:left;vertical-align:top}' +
    '.msa-cs-tab th{background:#e2eef8}.msa-cs-tab .n{text-align:right;white-space:nowrap}.msa-cs-reg{margin:6px 0 2px}' +
    '.msa-cs-doc li,.msa-cs-spiega li{margin:3px 0}.msa-cs-virgilio{list-style:"🧭 ";font-weight:600}.msa-cs-azioni{margin-top:10px}' +
    '.msa-cs .vis{position:absolute;left:-9999px}' +
    '#msa-cs-flottante{position:fixed;left:20px;bottom:70px;z-index:9990;width:min(460px,calc(100vw - 40px));max-height:55vh;overflow:auto;box-shadow:0 6px 24px #0003;border-radius:10px}' +
    '#msa-cs-flottante .msa-cs{margin:0}@media print{.msa-cs{display:none}}';
  function stile() { if (document.getElementById('msa-cs-stile')) return; var s = document.createElement('style'); s.id = 'msa-cs-stile'; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }
  function mostra(S, nuove, vecchie) {
    stile();
    document.querySelectorAll('.msa-cs-box').forEach(function (b) { b.remove(); });
    var fl = document.getElementById('msa-cs-flottante'); if (fl) fl.remove();
    var box = document.createElement('div'); box.className = 'msa-cs-box'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Cosa è successo nel sistema');
    box.innerHTML = html(S, nuove, vecchie);
    // sotto l'esito verde del modulo appena salvato (resta nel flusso della pagina, non copre niente); altrimenti flottante a sinistra
    // una pagina può indicare il punto preciso con [data-msa-cs-qui] (laboratorio servizi: sotto la scrittura appena registrata)
    var qui = document.querySelectorAll('[data-msa-cs-qui]'), posto = qui[qui.length - 1];
    var esiti = Array.prototype.filter.call(document.querySelectorAll('.lab-esito.ok, #fi-free-msg'), function (el) { return el.offsetParent !== null && !el.closest('#msa-guida') && el.textContent.trim(); });
    var dopo = esiti[esiti.length - 1];
    if (posto) posto.appendChild(box);
    else if (dopo && dopo.parentNode) dopo.parentNode.insertBefore(box, dopo.nextSibling);
    else { box.id = 'msa-cs-flottante'; document.body.appendChild(box); }
    var det = box.querySelector('details');
    det.addEventListener('toggle', function () { ls(APERTO, det.open ? 'si' : 'no'); var sm = det.querySelector('summary small'); if (sm) sm.textContent = sm.textContent.replace(/clicca per \w+/, 'clicca per ' + (det.open ? 'chiudere' : 'aprire')); });
    box.querySelector('.msa-cs-nascondi').addEventListener('click', function () { det.open = false; });
    box.querySelector('.msa-cs-chiudi').addEventListener('click', function () { box.remove(); });
    try { window.dispatchEvent(new CustomEvent('msa:nuove-scritture', {detail: {scritture: nuove}})); } catch (e) { /* browser vecchio */ }
  }

  // Laboratorio di ragioneria (ragioneria.js): finché l'allievo deve RICOSTRUIRE la scrittura appena fatta, il riquadro
  // non compare (svelerebbe la soluzione). Le scritture restano in attesa e il riquadro si apre a quiz risolto.
  function quizInCorso(S) {
    var E = window.MSA_ESERCIZIO, Q = window.MSA_RAGIONERIA;
    try { return !!(Q && typeof Q.pendente === 'function' && (!E || E.verificaRagioneria !== false) && Q.pendente(S)); } catch (e) { return false; }
  }
  var inAttesa = null;   // {nuove, vecchie} trattenute durante il quiz
  var noto = null, statoNoto = null;
  function base(S) { noto = {}; (S.registrazioni || []).forEach(function (r) { noto[chiaveReg(r)] = 1; }); statoNoto = S; }
  function controlla() {
    var S = stato(); if (!S || !Array.isArray(S.registrazioni)) return;
    if (noto === null || S !== statoNoto) { base(S); return; }   // primo giro o stato sostituito (sincronia, ricarica): nessun riquadro
    var regs = S.registrazioni, nuove = regs.filter(function (r) { return !noto[chiaveReg(r)]; });
    if (inAttesa && !nuove.length && !quizInCorso(S)) { var t = inAttesa; inAttesa = null; try { mostra(S, t.nuove, t.vecchie); } catch (e) { /* mai bloccare */ } return; }
    if (!nuove.length) { if (regs.length < Object.keys(noto).length) base(S); return; }
    if (nuove.length > 6) { base(S); return; }   // lavoro caricato in blocco, non un salvataggio
    var vecchie = regs.filter(function (r) { return noto[chiaveReg(r)]; });
    nuove.forEach(function (r) { noto[chiaveReg(r)] = 1; });
    // con il laboratorio di ragioneria attivo si aspetta un giro: la domanda si accoda al salvataggio del simulatore
    if (quizInCorso(S) || (window.MSA_RAGIONERIA && S.msaRagioneria)) { inAttesa = inAttesa ? {nuove: inAttesa.nuove.concat(nuove), vecchie: inAttesa.vecchie} : {nuove: nuove, vecchie: vecchie}; return; }
    if (inAttesa) { nuove = inAttesa.nuove.concat(nuove); vecchie = inAttesa.vecchie; inAttesa = null; }
    try { mostra(S, nuove, vecchie); } catch (e) { /* il riquadro non deve mai bloccare il simulatore */ }
  }
  window.MSA_COSA_SUCCESSO_CONTROLLA = controlla;   // per i test
  setInterval(controlla, 400);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', controlla); else controlla();
})();
