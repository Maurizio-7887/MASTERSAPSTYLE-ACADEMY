/* Studio privato SAP: ripasso a memoria con ripetizione dilazionata, schede di riepilogo, cronologia. */
(function () {
  'use strict';
  var radice = document.getElementById('studio'); if (!radice) return;
  var D = window.STUDIO_DOMANDE || [], MOD = window.STUDIO_MODULI || {}, TIPI = window.STUDIO_TIPI || {};
  var API = radice.dataset.api, CSRF = radice.dataset.csrf, SIM = radice.dataset.sim || '/vuoto/s4/', LS = 'msa-studio-sap';
  var INTERVALLI = [0, 1, 3, 7, 14, 30];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var oggi = function () { return new Date().toISOString().slice(0, 10); };
  var piu = function (d, g) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + g); return x.toISOString().slice(0, 10); };
  // chiave stabile della domanda: modulo + tipo + testo
  var chiave = function (q) { var h = 0, s = q.m + '|' + q.t + '|' + q.d; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return q.m + '-' + (h >>> 0).toString(36); };
  D.forEach(function (q) { q.id = chiave(q); });
  var st = {voci: {}, sessioni: [], filtro: {moduli: Object.keys(MOD), tipi: Object.keys(TIPI), modo: 'memoria', quante: 15}};
  try { var loc = JSON.parse(localStorage.getItem(LS) || 'null'); if (loc && loc.voci) st = Object.assign(st, loc); } catch (e) { /* niente */ }
  var timer = null;
  function salva() {
    try { localStorage.setItem(LS, JSON.stringify(st)); } catch (e) { /* pieno */ }
    if (!API) return;   // versione standalone: solo nel browser
    clearTimeout(timer);
    timer = setTimeout(function () {
      fetch(API, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF': CSRF}, body: JSON.stringify({dati: st}), credentials: 'same-origin'}).catch(function () { /* resta nel browser, riprova al prossimo salvataggio */ });
    }, 400);
  }
  var voce = function (q) { return st.voci[q.id] || (st.voci[q.id] = {box: 0, due: '', streak: 0, viste: 0, giuste: 0}); };
  var imparata = function (q) { var v = st.voci[q.id]; return !!(v && v.streak >= 3); };
  var dovuta = function (q) { var v = st.voci[q.id]; return !!(v && v.viste && v.due <= oggi()); };
  var norm = function (s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9/_]/g, ''); };
  function giusta(q, risposta) { var n = norm(risposta); return !!n && q.r.some(function (r) { return norm(r) === n; }); }
  // ── statistiche ──
  function perModulo() {
    return Object.keys(MOD).map(function (m) { var tutte = D.filter(function (q) { return q.m === m; }), imp = tutte.filter(imparata).length, viste = tutte.filter(function (q) { return (st.voci[q.id] || {}).viste; }).length;
      return {m: m, nome: MOD[m], tot: tutte.length, imp: imp, viste: viste, dovute: tutte.filter(dovuta).length, perc: tutte.length ? Math.round(imp / tutte.length * 100) : 0}; });
  }
  // ── scelta delle domande: prima le dovute (più vecchie), poi le nuove, poi le altre non imparate ──
  function scegli() {
    var f = st.filtro, pool = D.filter(function (q) { return f.moduli.indexOf(q.m) >= 0 && f.tipi.indexOf(q.t) >= 0; });
    var dov = pool.filter(dovuta).sort(function (a, b) { return voce(a).due < voce(b).due ? -1 : 1; });
    var nuove = pool.filter(function (q) { return !(st.voci[q.id] || {}).viste; });
    var altre = pool.filter(function (q) { return dov.indexOf(q) < 0 && nuove.indexOf(q) < 0 && !imparata(q); });
    var mescola = function (a) { return a.map(function (x) { return [Math.random(), x]; }).sort(function (x, y) { return x[0] - y[0]; }).map(function (x) { return x[1]; }); };
    return dov.concat(mescola(nuove), mescola(altre)).slice(0, f.quante);
  }
  function opzioni(q) {
    var altri = D.filter(function (x) { return x !== q && x.t === q.t && x.r[0] !== q.r[0]; }).map(function (x) { return x.r[0]; });
    var uniche = []; altri.forEach(function (a) { if (uniche.indexOf(a) < 0) uniche.push(a); });
    uniche = uniche.map(function (x) { return [Math.random(), x]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 3).map(function (x) { return x[1]; });
    return uniche.concat([q.r[0]]).map(function (x) { return [Math.random(), x]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
  }
  // ── sessione ──
  var ses = null;
  function avvia() {
    var coda = scegli();
    if (!coda.length) { home('Niente da ripassare con questi filtri: hai imparato tutto. Allarga i moduli o i tipi.'); return; }
    ses = {coda: coda, i: 0, giuste: 0, risposte: 0, inizio: Date.now(), moduli: st.filtro.moduli.slice(), sbagliate: {}};
    domanda();
  }
  function domanda() {
    var q = ses.coda[ses.i], conOpz = st.filtro.modo === 'opzioni' || q.t === 'M';
    radice.innerHTML = '<div class="msa-card"><p class="msa-nota">Domanda ' + (ses.i + 1) + ' di ' + ses.coda.length + ' · ' + esc(MOD[q.m]) + ' · ' + esc(TIPI[q.t]) + (dovuta(q) ? ' · <b>da ripassare</b>' : (st.voci[q.id] || {}).viste ? '' : ' · nuova') + '</p>' +
      '<h2 style="margin:6px 0 14px">' + esc(q.d) + '</h2>' +
      (conOpz ? '<div id="st-opz">' + opzioni(q).map(function (o) { return '<button type="button" class="msa-btn sec" data-o="' + esc(o) + '" style="display:block;width:100%;text-align:left;margin:6px 0">' + esc(o) + '</button>'; }).join('') + '</div>'
        : '<form id="st-form" class="msa-form"><input id="st-ris" autocomplete="off" placeholder="Scrivi la risposta (es. VA01, EKKO EKPO, /SCWM/MON)" style="font-size:1.2em;width:100%"><button class="msa-btn" type="submit">Verifica</button> <button class="msa-btn sec" type="button" id="st-nonso">Non lo so</button></form>') +
      '<div id="st-esito"></div></div>';
    if (conOpz) radice.querySelectorAll('[data-o]').forEach(function (b) { b.addEventListener('click', function () { rispondi(b.dataset.o === q.r[0], b.dataset.o); }); });
    else {
      var inp = radice.querySelector('#st-ris'); inp.focus();
      radice.querySelector('#st-form').addEventListener('submit', function (ev) { ev.preventDefault(); rispondi(giusta(q, inp.value), inp.value); });
      radice.querySelector('#st-nonso').addEventListener('click', function () { rispondi(false, ''); });
    }
  }
  function registra(q, ok) {
    var v = voce(q), d = oggi(); v.viste++; v.ultima = d;
    if (ok) { v.giuste++; v.streak++; v.box = Math.min(v.box + 1, INTERVALLI.length - 1); v.due = piu(d, INTERVALLI[v.box]); }
    else { v.streak = 0; v.box = 0; v.due = d; }
  }
  function rispondi(ok, data) {
    var q = ses.coda[ses.i]; if (ses.risposto === ses.i) return; ses.risposto = ses.i;
    registra(q, ok); ses.risposte++; if (ok) ses.giuste++;
    // la sbagliata torna in questa stessa sessione, qualche domanda più avanti (una volta sola)
    if (!ok && !ses.sbagliate[q.id]) { ses.sbagliate[q.id] = 1; ses.coda.splice(Math.min(ses.i + 4, ses.coda.length), 0, q); }
    salva();
    var es = radice.querySelector('#st-esito'), v = st.voci[q.id];
    es.innerHTML = '<div class="msa-card" style="margin-top:12px;border-left:5px solid ' + (ok ? '#2e7d32' : '#c62828') + '">' +
      '<p><b>' + (ok ? '✓ Giusto.' : '✗ ' + (data ? 'Non è «' + esc(data) + '».' : 'Ecco la risposta.')) + '</b> Risposta: <b>' + esc(q.r[0]) + '</b>' + (q.r.length > 1 && q.t !== 'M' ? ' <small>(accettate anche: ' + esc(q.r.slice(1).join(', ')) + ')</small>' : '') + '</p>' +
      '<p>' + esc(q.s) + '</p>' + (q.p ? '<p><a href="' + SIM + q.p + '" target="_blank" rel="noopener">▶ Provalo nel simulatore</a></p>' : '') +
      '<p class="msa-nota">Serie di risposte giuste: ' + v.streak + ' / 3 · prossimo ripasso: ' + (ok ? v.due : 'in questa sessione') + '</p>' +
      (!ok && data ? '<button type="button" class="msa-btn sec" id="st-ragione">Avevo ragione (era una forma equivalente)</button> ' : '') +
      '<button type="button" class="msa-btn" id="st-avanti">' + (ses.i + 1 < ses.coda.length ? 'Avanti ▶' : 'Fine del ripasso') + '</button></div>';
    var avanti = function () { ses.i++; if (ses.i < ses.coda.length) domanda(); else fine(); };
    es.querySelector('#st-avanti').addEventListener('click', avanti); es.querySelector('#st-avanti').focus();
    var rg = es.querySelector('#st-ragione');
    if (rg) rg.addEventListener('click', function () {
      var w = voce(q); w.viste--; registra(q, true); w.viste; ses.giuste++; delete ses.sbagliate[q.id];
      var k = ses.coda.lastIndexOf(q); if (k > ses.i) ses.coda.splice(k, 1);
      salva(); avanti();
    });
  }
  function fine() {
    var min = Math.max(1, Math.round((Date.now() - ses.inizio) / 60000));
    st.sessioni.push({data: oggi(), minuti: min, giuste: ses.giuste, risposte: ses.risposte, moduli: ses.moduli}); salva();
    home('Ripasso finito: ' + ses.giuste + ' giuste su ' + ses.risposte + ' in ' + min + ' min.'); ses = null;
  }
  // ── home: filtri, avanzamento per modulo, schede, cronologia ──
  function home(msg) {
    var pm = perModulo(), f = st.filtro, dovTot = D.filter(dovuta).length;
    radice.innerHTML = (msg ? '<div class="msa-card" style="border-left:5px solid #1875b8"><b>' + esc(msg) + '</b></div>' : '') +
      '<div class="msa-card"><h2>Ripasso</h2><p>Da ripassare oggi: <b>' + dovTot + '</b> · imparate: <b>' + D.filter(imparata).length + '</b> su ' + D.length + '</p>' +
      '<div style="display:flex;gap:28px;flex-wrap:wrap"><div><b>Moduli</b>' + Object.keys(MOD).map(function (m) { return '<label style="display:block"><input type="checkbox" data-mod="' + m + '"' + (f.moduli.indexOf(m) >= 0 ? ' checked' : '') + '> ' + esc(MOD[m]) + '</label>'; }).join('') + '</div>' +
      '<div><b>Tipi di domanda</b>' + Object.keys(TIPI).map(function (t) { return '<label style="display:block"><input type="checkbox" data-tipo="' + t + '"' + (f.tipi.indexOf(t) >= 0 ? ' checked' : '') + '> ' + esc(TIPI[t]) + '</label>'; }).join('') + '</div>' +
      '<div><b>Modo</b><label style="display:block"><input type="radio" name="st-modo" value="memoria"' + (f.modo === 'memoria' ? ' checked' : '') + '> a memoria (scrivi la risposta)</label><label style="display:block"><input type="radio" name="st-modo" value="opzioni"' + (f.modo === 'opzioni' ? ' checked' : '') + '> con 4 opzioni</label>' +
      '<label style="display:block;margin-top:8px">Domande per sessione <select id="st-quante">' + [10, 15, 20, 30, 50].map(function (n) { return '<option' + (n === f.quante ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label></div></div>' +
      '<p><button type="button" class="msa-btn" id="st-via">▶ Inizia il ripasso</button></p><p class="msa-nota">Le domande «movimento → scrittura» si fanno sempre con le opzioni.</p></div>' +
      '<div class="msa-card"><h2>Quanto ricordi, modulo per modulo</h2><table class="msa-tab"><tr><th>Modulo</th><th>Domande</th><th>Viste</th><th>Imparate</th><th>Da ripassare oggi</th><th>Ricordato</th></tr>' +
      pm.map(function (x) { return '<tr><td>' + esc(x.nome) + '</td><td>' + x.tot + '</td><td>' + x.viste + '</td><td>' + x.imp + '</td><td>' + x.dovute + '</td><td><div style="background:#e3e8ef;border-radius:4px;width:140px"><div style="background:#2e7d32;color:#fff;border-radius:4px;padding:0 6px;width:' + Math.max(x.perc, 8) + '%">' + x.perc + '%</div></div></td></tr>'; }).join('') + '</table></div>' +
      '<div class="msa-card"><h2>Schede di riepilogo</h2><p class="msa-nota">Tutte le domande del modulo con risposta e spiegazione: da leggere prima del ripasso.</p>' + Object.keys(MOD).map(function (m) {
        return '<details><summary><b>' + esc(MOD[m]) + '</b></summary><table class="msa-tab"><tr><th>Tipo</th><th>Domanda</th><th>Risposta</th><th>Perché</th><th>Stato</th></tr>' + D.filter(function (q) { return q.m === m; }).map(function (q) {
          var v = st.voci[q.id]; return '<tr><td>' + esc(TIPI[q.t]) + '</td><td>' + esc(q.d) + '</td><td><b>' + esc(q.r[0]) + '</b></td><td>' + esc(q.s) + (q.p ? ' <a href="' + SIM + q.p + '" target="_blank" rel="noopener">▶</a>' : '') + '</td><td>' + (imparata(q) ? '✓ imparata' : v && v.viste ? (dovuta(q) ? 'da ripassare' : 'serie ' + v.streak + '/3') : 'nuova') + '</td></tr>'; }).join('') + '</table></details>'; }).join('') + '</div>' +
      '<div class="msa-card"><h2>Cronologia</h2>' + (st.sessioni.length ? '<table class="msa-tab"><tr><th>Data</th><th>Minuti</th><th>Giuste</th><th>Moduli</th></tr>' + st.sessioni.slice(-30).reverse().map(function (s) { return '<tr><td>' + esc(s.data) + '</td><td>' + s.minuti + '</td><td>' + s.giuste + ' / ' + s.risposte + '</td><td>' + esc(s.moduli.join(', ')) + '</td></tr>'; }).join('') + '</table>' : '<p>Nessun ripasso ancora.</p>') + '</div>';
    var leggiFiltri = function () {
      f.moduli = [].slice.call(radice.querySelectorAll('[data-mod]:checked')).map(function (x) { return x.dataset.mod; });
      f.tipi = [].slice.call(radice.querySelectorAll('[data-tipo]:checked')).map(function (x) { return x.dataset.tipo; });
      var r = radice.querySelector('[name="st-modo"]:checked'); f.modo = r ? r.value : 'memoria'; f.quante = +radice.querySelector('#st-quante').value || 15; salva();
    };
    radice.querySelectorAll('input,select').forEach(function (x) { x.addEventListener('change', leggiFiltri); });
    radice.querySelector('#st-via').addEventListener('click', function () { leggiFiltri(); avvia(); });
  }
  // stato dal server (vale su ogni dispositivo); il browser fa solo da copia
  if (!API) { home(); } else fetch(API, {credentials: 'same-origin'}).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (j && j.dati && j.dati.voci) st = Object.assign(st, j.dati);
    home();
  }).catch(function () { home('Sei offline: il ripasso si salva nel browser e si sincronizza al prossimo collegamento.'); });
  window.STUDIO = {stato: function () { return st; }, giusta: giusta, scegli: scegli, registra: registra, INTERVALLI: INTERVALLI};
})();
