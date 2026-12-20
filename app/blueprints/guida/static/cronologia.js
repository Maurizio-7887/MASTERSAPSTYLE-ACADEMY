/* MASTERSAPSTYLE Academy — «Cronologia passaggi» (richiesta degli allievi di Amministrazione, Firenze).
   Aggiunge al pannello «Esercizio passo passo» un pulsante che apre l'elenco di TUTTI i passaggi:
     numero, titolo, stato (Completato / In corso / Da fare) e un micro-riepilogo (conti e importi registrati in quel passaggio);
     filtro «Mostra solo i passaggi completati»;
     un passaggio completato si apre in SOLA LETTURA (che cosa si è fatto, dati, scritture) con «Torna al passaggio corrente».
   Non cambia la logica di Virgilio né il passo corrente e non azzera nulla: legge MSA_ESERCIZIO, MSA_GUIDA_API (pannello.js)
   e lo stato del simulatore. Le scritture nuove (evento «msa:nuove-scritture» di cosa-successo.js) vengono collegate al passo
   su cui l'allievo stava lavorando al momento del clic; la mappa è salvata nello stato (S.msaCronologia[codice esercizio]). */
(function () {
  'use strict';
  var E = window.MSA_ESERCIZIO, API = window.MSA_GUIDA_API;
  if (!E || !API || !E.passi || window.MSA_CRONOLOGIA) return;
  window.MSA_CRONOLOGIA = true;
  var PASSI = E.passi, SOLO = 'msa-cr-solo-completati';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var testo = function (h) { var d = document.createElement('div'); d.innerHTML = String(h == null ? '' : h); return d.textContent || ''; };   // i testi dei passi possono contenere HTML: qui si mostrano come testo
  var eur = function (x) { return (Number(x) || 0).toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  function stato() {
    try { if (typeof window.MSA_STATO_CORRENTE === 'function') { var s = window.MSA_STATO_CORRENTE(); if (s) return s; } } catch (e) { /* non pronto */ }
    try { if (typeof STATO !== 'undefined' && STATO) return STATO; } catch (e) { /* nessun simulatore */ }
    return null;
  }
  function mappa(S, crea) {
    if (!S) return {};
    if (!S.msaCronologia && crea) S.msaCronologia = {};
    var m = S.msaCronologia || {};
    if (!m[E.codice] && crea) m[E.codice] = {};
    return m[E.codice] || {};
  }
  var stati = function () { try { return API.stati() || []; } catch (e) { return []; } };
  var corrente = function () { try { return API.passo(); } catch (e) { return 0; } };

  // ── collegamento scritture → passo: conta il passo che era mostrato quando l'allievo ha premuto il pulsante ──
  // Se l'allievo lavora più avanti (o più indietro) della guida, vale il passo che la scrittura ha appena completato:
  // si confrontano le spunte al momento del clic con quelle subito dopo il salvataggio.
  var passoAlClic = null, oraClic = 0, spunteAlClic = [];
  document.addEventListener('click', function (ev) {
    if (ev.target && ev.target.closest && ev.target.closest('#msa-guida, .msa-cr-modale')) return;
    passoAlClic = corrente(); oraClic = Date.now(); spunteAlClic = stati().slice();
  }, true);
  function collega(scritture, idx) {
    var S = stato(); if (!S) return;
    var m = mappa(S, true);
    scritture.forEach(function (r) { if (r && r.id != null && m[r.id] == null) m[r.id] = idx; });
    try { if (typeof window.MSA_SALVA_STATO_CORRENTE === 'function') window.MSA_SALVA_STATO_CORRENTE(); } catch (e) { /* il salvataggio lo rifà il simulatore */ }
  }
  window.addEventListener('msa:nuove-scritture', function (ev) {
    var scritture = ((ev.detail || {}).scritture || []).slice(), recente = passoAlClic != null && Date.now() - oraClic < 8000;
    var prima = recente ? spunteAlClic : [], ripiego = recente ? passoAlClic : corrente();
    var scegli = function () {
      var ora = stati(), nuovi = [];
      for (var i = 0; i < ora.length; i++) if (ora[i] && !prima[i]) nuovi.push(i);
      collega(scritture, nuovi.length ? nuovi[0] : ripiego);
    };
    if (recente) setTimeout(scegli, 0); else scegli();
  });
  function scrittureDel(i) {
    var S = stato(); if (!S) return [];
    var m = mappa(S, false);
    return (S.registrazioni || []).filter(function (r) { return m[r.id] === i; });
  }
  function nomeConto(cod) { var S = stato(), c = S && (S.pianoDeiConti || []).filter(function (x) { return x.codice === cod; })[0]; return c ? c.nome : ''; }
  function riepilogo(i, p) {
    var regs = scrittureDel(i);
    if (regs.length) {
      var righe = [];
      regs.forEach(function (r) { (r.righe || []).forEach(function (x) { righe.push((x.dareAvere === 'DARE' ? 'D ' : 'A ') + x.conto + ' ' + eur(x.importo)); }); });
      return (regs.length > 1 ? regs.length + ' scritture · ' : 'Scrittura n. ' + regs[0].id + ' · ') + righe.slice(0, 4).join(' · ') + (righe.length > 4 ? ' …' : '');
    }
    if (p.campi && p.campi.length) return p.campi.slice(0, 2).map(function (c) { return testo(c[0]) + ': ' + testo(c[1]); }).join(' · ');
    return testo(p.attesa || p.percorso || '').slice(0, 140);
  }
  // ── fasi (gruppi) e mini-mappa del ciclo: Dicembre si raggruppa per numero di fase, gli altri esercizi per titolo di fase ──
  var MACRO_DIC = [[3, 'Costituzione e preparazione'], [9, 'Ciclo operativo: ordini, acquisti, produzione, consegna'], [13, 'Fatture, finanza e personale'],
    [15, 'Assestamenti, controlli e chiusura'], [99, 'Riapertura e gennaio']];
  function fase(p) {
    var g = testo(p.g || ''), n = g.match(/^\s*(\d+)/);
    if (n && /^dicembre-wms|^completo-formas/.test(E.codice || '')) { var k = Number(n[1]); for (var j = 0; j < MACRO_DIC.length; j++) if (k <= MACRO_DIC[j][0]) return MACRO_DIC[j][1]; }
    return g || 'Senza fase';
  }
  function fasi() { var out = []; PASSI.forEach(function (p) { var f = fase(p); if (out.indexOf(f) < 0) out.push(f); }); return out; }
  var filtri = {fase: '', conto: '', tipo: ''};
  function contiETipi() {
    var S = stato(), m = mappa(S, false), conti = {}, tipi = {};
    ((S && S.registrazioni) || []).forEach(function (r) { if (m[r.id] == null) return; if (r.tipo) tipi[r.tipo] = 1; (r.righe || []).forEach(function (x) { conti[x.conto] = 1; }); });
    return {conti: Object.keys(conti).sort(function (a, b) { return a.localeCompare(b, 'it', {numeric: true}); }), tipi: Object.keys(tipi).sort()};
  }
  function passaFiltri(i) {
    if (filtri.fase && fase(PASSI[i]) !== filtri.fase) return false;
    if (!filtri.conto && !filtri.tipo) return true;
    return scrittureDel(i).some(function (r) { return (!filtri.tipo || r.tipo === filtri.tipo) && (!filtri.conto || (r.righe || []).some(function (x) { return String(x.conto) === filtri.conto; })); });
  }
  function miniMappa(st, pos) {
    return '<ol class="msa-cr-mappa" aria-label="Dove sei nella storia dell\'azienda">' + fasi().map(function (f) {
      var idx = []; PASSI.forEach(function (p, i) { if (fase(p) === f) idx.push(i); });
      var tutte = idx.every(function (i) { return st[i]; }), qui = idx.indexOf(pos) >= 0;
      return '<li class="' + (qui ? 'qui' : tutte ? 'fatta' : '') + '">' + (tutte ? '✅ ' : qui ? '📍 ' : '') + esc(f) + '</li>';
    }).join('') + '</ol>';
  }
  var etichetta = function (i, st, pos) { return st[i] ? ['fatto', '✅ Completato'] : i === pos ? ['corso', '▶ In corso'] : ['dafare', '○ Da fare']; };

  // ── interfaccia ──
  var CSS = '.msa-cr-apri{display:block;width:calc(100% - 16px);margin:4px 8px;padding:8px 10px;border:1px solid #6d5a96;border-radius:6px;background:#f4f0fb;color:#3b2a63;font-weight:700;cursor:pointer;text-align:left}' +
    '.msa-cr-modale{position:fixed;inset:0;z-index:10001;background:#0006;display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.msa-cr-finestra{background:#fff;color:#1e2b3a;border-radius:12px;width:min(820px,100%);max-height:88vh;display:flex;flex-direction:column;box-shadow:0 10px 40px #0005}' +
    '.msa-cr-testa{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #ddd;flex-wrap:wrap}.msa-cr-testa h2{margin:0;font-size:1.15rem;flex:1}' +
    '.msa-cr-corpo{overflow:auto;padding:8px 16px 16px}.msa-cr-lista{list-style:none;margin:0;padding:0}' +
    '.msa-cr-lista li{display:grid;grid-template-columns:44px 1fr auto;gap:4px 10px;align-items:start;padding:8px;border-bottom:1px solid #eee}' +
    '.msa-cr-lista li.cliccabile{cursor:pointer}.msa-cr-lista li.cliccabile:hover,.msa-cr-lista li.cliccabile:focus{background:#f3f8fc;outline:2px solid #2d6a9f}' +
    '.msa-cr-n{font-weight:700;color:#555}.msa-cr-t b{display:block}.msa-cr-t small{display:block;color:#4d5d6d}' +
    '.msa-cr-st{font-size:.82rem;font-weight:700;padding:2px 8px;border-radius:10px;white-space:nowrap}.msa-cr-st.fatto{background:#e3f4e8;color:#17643a}.msa-cr-st.corso{background:#fff3c8;color:#6b4a00}.msa-cr-st.dafare{background:#eef0f3;color:#56616c}' +
    '.msa-cr-sola{background:#fff8e1;border:1px solid #e0c46c;border-radius:8px;padding:8px 10px;margin:8px 0}' +
    '.msa-cr-tab{border-collapse:collapse;width:100%;margin:6px 0}.msa-cr-tab th,.msa-cr-tab td{border:1px solid #d6dde4;padding:5px 7px;text-align:left}.msa-cr-tab .n{text-align:right;white-space:nowrap}.msa-cr-tab th{background:#eef3f8}' +
    '.msa-cr-mappa{display:flex;flex-wrap:wrap;gap:4px;list-style:none;margin:6px 0 8px;padding:0;font-size:.82rem}.msa-cr-mappa li{padding:3px 8px;border-radius:12px;background:#eef0f3;color:#56616c}.msa-cr-mappa li.fatta{background:#e3f4e8;color:#17643a}.msa-cr-mappa li.qui{background:#fff3c8;color:#6b4a00;font-weight:700}' +
    '.msa-cr-filtri{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 6px;font-size:.9rem}.msa-cr-filtri select{max-width:260px}.msa-cr-fase{margin:12px 0 2px;font-size:1rem;color:#3b2a63;border-bottom:2px solid #d9d0ec}' +
    '.msa-cr-btn{padding:8px 12px;border-radius:6px;border:1px solid #2d6a9f;background:#2d6a9f;color:#fff;font-weight:700;cursor:pointer}.msa-cr-btn.sec{background:#fff;color:#2d6a9f}';
  function stile() { if (document.getElementById('msa-cr-stile')) return; var s = document.createElement('style'); s.id = 'msa-cr-stile'; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }

  var modale = null;
  function chiudi() { if (modale) { modale.remove(); modale = null; } }
  function apriModale() {
    stile(); chiudi();
    modale = document.createElement('div'); modale.className = 'msa-cr-modale'; modale.setAttribute('role', 'dialog'); modale.setAttribute('aria-modal', 'true'); modale.setAttribute('aria-label', 'Cronologia passaggi');
    modale.innerHTML = '<div class="msa-cr-finestra"><div class="msa-cr-testa"></div><div class="msa-cr-corpo"></div></div>';
    modale.addEventListener('click', function (ev) { if (ev.target === modale) chiudi(); });
    document.addEventListener('keydown', function esc_(ev) { if (ev.key === 'Escape') { chiudi(); document.removeEventListener('keydown', esc_); } });
    document.body.appendChild(modale);
    elenco();
  }
  function elenco() {
    var st = stati(), pos = corrente(), solo = ls(SOLO) === 'si', fatti = st.filter(Boolean).length;
    modale.querySelector('.msa-cr-testa').innerHTML = '<h2>🕘 Cronologia passaggi <small>(' + fatti + ' completati su ' + PASSI.length + ')</small></h2>' +
      '<label><input type="checkbox" class="msa-cr-solo"' + (solo ? ' checked' : '') + '> Mostra solo i passaggi completati</label>' +
      '<button type="button" class="msa-cr-btn sec msa-cr-x">✕ Chiudi</button>';
    var ct = contiETipi(), opz = function (val, lista, nome) { return lista.map(function (x) { var v = typeof x === 'string' ? x : x[0], t = typeof x === 'string' ? x : x[1]; return '<option value="' + esc(v) + '"' + (val === v ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); };
    var S0 = stato(), nomeC = function (c) { var x = S0 && (S0.pianoDeiConti || []).filter(function (y) { return y.codice === c; })[0]; return [c, c + (x ? ' ' + x.nome : '')]; };
    var testaFiltri = miniMappa(st, pos) + '<div class="msa-cr-filtri"><label>Fase <select class="msa-cr-f-fase"><option value="">tutte</option>' + opz(filtri.fase, fasi()) + '</select></label>' +
      '<label>Conto toccato <select class="msa-cr-f-conto"><option value="">tutti</option>' + opz(filtri.conto, ct.conti.map(nomeC)) + '</select></label>' +
      '<label>Tipo di documento <select class="msa-cr-f-tipo"><option value="">tutti</option>' + opz(filtri.tipo, ct.tipi) + '</select></label></div>';
    var ultimaFase = null;
    var voci = PASSI.map(function (p, i) {
      if (solo && !st[i]) return '';
      if (!passaFiltri(i)) return '';
      var f = fase(p), testaF = '';
      if (f !== ultimaFase) { testaF = (ultimaFase === null ? '' : '</ul>') + '<h3 class="msa-cr-fase">' + esc(f) + '</h3><ul class="msa-cr-lista">'; ultimaFase = f; }
      var et = etichetta(i, st, pos), clic = st[i] || i === pos;
      return testaF + '<li data-i="' + i + '"' + (clic ? ' class="cliccabile" tabindex="0" role="button" aria-label="Apri il passaggio ' + (i + 1) + '"' : '') + '>' +
        '<span class="msa-cr-n">' + (i + 1) + '.</span><span class="msa-cr-t"><b>' + esc(testo(p.titolo)) + '</b><small>' + esc(testo(p.g || '')) + (p.data ? ' · ' + esc(p.data) : '') + '</small>' +
        '<small>' + esc(riepilogo(i, p)) + '</small></span><span class="msa-cr-st ' + et[0] + '">' + et[1] + '</span></li>';
    }).join('');
    modale.querySelector('.msa-cr-corpo').innerHTML = '<p>Clicca un passaggio <b>completato</b> per rivederlo in sola lettura: i dati non si modificano e il passo corrente resta quello di prima.</p>' + testaFiltri +
      (voci ? voci + '</ul>' : '<ul class="msa-cr-lista"><li><span></span><span>' + (filtri.fase || filtri.conto || filtri.tipo ? 'Nessun passaggio con questi filtri.' : 'Nessun passaggio completato finora.') + '</span><span></span></li></ul>');
    [['fase', '.msa-cr-f-fase'], ['conto', '.msa-cr-f-conto'], ['tipo', '.msa-cr-f-tipo']].forEach(function (x) {
      modale.querySelector(x[1]).addEventListener('change', function (ev) { filtri[x[0]] = ev.target.value; elenco(); });
    });
    modale.querySelector('.msa-cr-x').addEventListener('click', chiudi);
    modale.querySelector('.msa-cr-solo').addEventListener('change', function (ev) { ls(SOLO, ev.target.checked ? 'si' : 'no'); elenco(); });
    modale.querySelectorAll('li.cliccabile').forEach(function (li) {
      var vai = function () { var i = Number(li.getAttribute('data-i')); if (i === corrente() && !stati()[i]) chiudi(); else dettaglio(i); };
      li.addEventListener('click', vai);
      li.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); vai(); } });
    });
  }
  function dettaglio(i) {
    var p = PASSI[i], regs = scrittureDel(i), et = etichetta(i, stati(), corrente());
    modale.querySelector('.msa-cr-testa').innerHTML = '<h2>Passaggio ' + (i + 1) + ' · ' + esc(testo(p.titolo)) + '</h2><span class="msa-cr-st ' + et[0] + '">' + et[1] + '</span>';
    var h = '<div class="msa-cr-sola">🔒 <b>Sola lettura.</b> Stai rivedendo un passaggio già svolto: da qui non si modifica nulla e il tuo lavoro resta com\'è.</div>' +
      '<p><b>' + esc(testo(p.g || '')) + '</b>' + (p.data ? ' · ' + esc(p.data) : '') + (p.percorso ? ' · 📍 ' + esc(testo(p.percorso)) : '') + '</p>';
    if (p.grande) h += '<p><b>Che cosa hai fatto:</b> ' + esc(testo(p.grande)) + '</p>';
    if (p.campi && p.campi.length) h += '<table class="msa-cr-tab"><tr><th>Dato</th><th>Valore</th></tr>' + p.campi.map(function (c) { return '<tr><td>' + esc(testo(c[0])) + '</td><td>' + esc(testo(c[1])) + '</td></tr>'; }).join('') + '</table>';
    var schedaPercorso = '';
    try { if (window.MSA_PERCORSO_API && (regs.length || stati()[i])) schedaPercorso = window.MSA_PERCORSO_API.scheda(i); } catch (e) { schedaPercorso = ''; }
    if (schedaPercorso) h += schedaPercorso;
    else if (regs.length) h += regs.map(function (r) {
      return '<p><b>Scrittura n. ' + esc(r.id) + '</b> del ' + esc(String(r.data || '').split('-').reverse().join('/')) + ' — ' + esc(r.descrizione || '') + '</p><table class="msa-cr-tab"><tr><th>Conto</th><th class="n">Dare</th><th class="n">Avere</th></tr>' +
        (r.righe || []).map(function (x) { return '<tr><td>' + esc(x.conto) + ' ' + esc(nomeConto(x.conto)) + '</td><td class="n">' + (x.dareAvere === 'DARE' ? eur(x.importo) : '') + '</td><td class="n">' + (x.dareAvere === 'AVERE' ? eur(x.importo) : '') + '</td></tr>'; }).join('') + '</table>';
    }).join('');
    else h += '<p><small>Nessuna scrittura collegata a questo passaggio (lettura, controllo, oppure passaggio svolto prima che esistesse la cronologia).</small></p>';
    if (p.attesa) h += '<p><b>Risultato atteso:</b> ' + esc(testo(p.attesa)) + '</p>';
    h += '<p style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button type="button" class="msa-cr-btn msa-cr-torna">⬅ Torna al passaggio corrente</button> <button type="button" class="msa-cr-btn sec msa-cr-elenco">☰ Torna all\'elenco</button></p>';
    modale.querySelector('.msa-cr-corpo').innerHTML = h;
    modale.querySelector('.msa-cr-torna').addEventListener('click', chiudi);   // il passo corrente non è mai cambiato: basta chiudere
    modale.querySelector('.msa-cr-elenco').addEventListener('click', elenco);
    var t = modale.querySelector('.msa-cr-torna'); if (t) t.focus();
  }
  function aggancia() {
    var guida = document.getElementById('msa-guida'); if (!guida || guida.querySelector('.msa-cr-apri')) return;
    stile();
    var b = document.createElement('button'); b.type = 'button'; b.className = 'msa-cr-apri'; b.textContent = '🕘 Cronologia passaggi — rivedi quelli già fatti';
    b.addEventListener('click', apriModale);
    var el = guida.querySelector('.msa-g-elenco');
    if (el && el.parentNode) el.parentNode.insertBefore(b, el.nextSibling); else (guida.querySelector('.msa-g-pannello') || guida).appendChild(b);
  }
  window.MSA_CRONOLOGIA_API = {apri: apriModale, chiudi: chiudi, dettaglio: function (i) { if (!modale) apriModale(); dettaglio(i); }, scrittureDel: scrittureDel, riepilogo: function (i) { return riepilogo(i, PASSI[i]); }};
  aggancia();
  setTimeout(aggancia, 500);
})();
