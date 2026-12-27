/* MASTERSAPSTYLE Academy — finestra «Esercizio passo passo».
   Mostra un passo alla volta dell'esercizio guidato, sopra il simulatore: dove andare, cosa scrivere,
   quale scrittura aspettarsi. I passi si spuntano da soli leggendo i dati del simulatore (STATO),
   quindi la finestra riparte dal punto giusto anche su un altro computer o con il lavoro passato a un allievo.
   I passi senza controllo automatico si spuntano a mano: la spunta resta nello stato (STATO.msaGuida). */
(function () {
  'use strict';
  var E = window.MSA_ESERCIZIO, C = window.MSA_GUIDA;
  if (!E || !C) return;
  var PASSI = E.passi, N = PASSI.length;
  var guidata = E.pannelloAutomatico === true;
  var chiave = C.chiave;
  var quiz = window.MSA_RAGIONERIA;
  // il pannello non crea mai lo stato del simulatore dal nulla: se nel browser non c'è ancora, scriverlo qui lo sostituirebbe con un oggetto incompleto
  function scriviSeEsiste(S) {
    try {
      if (localStorage.getItem(chiave) == null) return;
      var testo = JSON.stringify(S);
      localStorage.setItem(chiave, testo);
      if (copiaLocale && copiaLocale.S === S) copiaLocale.testo = testo;
    } catch (e) { /* memoria piena */ }
  }
  // Pagine senza simulatore (Launchpad, moduli): lo stato si legge dal browser. Va restituito SEMPRE lo stesso
  // oggetto finché il browser non cambia, altrimenti le risposte del laboratorio di ragioneria finivano su una
  // copia diversa da quella salvata: «Verifica la mia scrittura» non registrava nulla e ridisegnava le caselle vuote.
  var copiaLocale = null;
  function inQuiz() { return E.verificaRagioneria !== false && quiz && quiz.pendente(stato()); }
  function salvaQuiz() {
    if (typeof window.MSA_SALVA_STATO_CORRENTE === 'function') window.MSA_SALVA_STATO_CORRENTE();
    else scriviSeEsiste(stato());
  }
  var POS = 'msa-guida-pos-' + E.codice, APERTA = 'msa-guida-aperta';
  var ss = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } };
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

  // ── stato del simulatore ──
  function stato() {
    if (typeof window.MSA_STATO_CORRENTE === 'function') { try { var x = window.MSA_STATO_CORRENTE(); if (x) return x; } catch (e) { /* stato non pronto */ } }   // laboratori
    try { if (typeof STATO !== 'undefined' && STATO) return STATO; } catch (e) { /* pagina senza simulatore */ }
    try {
      var testo = localStorage.getItem(chiave);
      if (!copiaLocale || copiaLocale.testo !== testo) copiaLocale = {testo: testo, S: JSON.parse(testo || 'null') || {}};
      return copiaLocale.S;
    } catch (e) { return {}; }
  }
  function aiutanti(S) {
    var regs = S.registrazioni || [];
    var low = function (x) { return String(x || '').toLowerCase(); };
    var eventi = ((S.fiQuattro || {}).events || []);
    return {
      S: S,
      k: function (p) { p = low(p); return regs.some(function (r) { return low(r.fi && r.fi.key).indexOf(p) === 0; }); },
      t: function (tipo, n) { return regs.filter(function (r) { return r.tipo === tipo; }).length >= (n || 1); },
      d: function (txt, tipo, n) { return regs.filter(function (r) { return (!tipo || r.tipo === tipo) && String(r.descrizione || '').indexOf(txt) >= 0; }).length >= (n || 1); },
      ev: function (ref) { ref = low(ref); return eventi.some(function (e) { return low((e.input || {}).ref) === ref; }) ||
        regs.some(function (r) { return low(r.fi && r.fi.key) === 'quattro:' + ref; }); },
    };
  }
  function manuali(S) { return ((S.msaGuida || {})[E.codice] || {}); }
  function esiti() {
    var S = stato(), h = aiutanti(S), m = manuali(S), salvati = C.progress_steps || {};
    var res = PASSI.map(function (p, i) {
      // In Gennaio V2 i 44 passi non ammettono né spunta del browser né
      // conferme basate soltanto su note: conta esclusivamente l'API server.
      if (E.codice === 'magazziniere-5-v2' &&
          (p.versioneVerifica === 'w5-january-v2' || p.versioneVerifica === 'w5-january-v2-bridge')) {
        return window.MSA_V2_SERVER && window.MSA_V2_SERVER.completed(p.id) ? 'auto' : '';
      }
      // Il docente può confermare un'operazione già verificata sui documenti,
      // se il validatore automatico non riconosce un vecchio dato legittimo.
      // Questo NON modifica il libro giornale e non permette all'allievo
      // di autoattribuirsi una spunta "docente".
      var nota = ((C.progress_notes || {})[String(i)] || {});
      if (p.cpmVerificato) {
        try { if (p.fatto && p.fatto(h)) return 'auto'; } catch (e) { /* dato storico */ }
        return nota.giudizio === 'ok' ? 'docente' : '';
      }
      if (m[p.titolo] && !(guidata && p.fatto)) return 'mano';
      if (p.fatto) {
        try { if (p.fatto(h)) return 'auto'; } catch (e) { /* dato storico */ }
        return nota.giudizio === 'ok' ? 'docente' : '';
      }
      return nota.giudizio === 'ok' ? 'docente' : '';
    });
    // Letture e controlli (passi senza verifica automatica) già superati non bloccano chi riprende:
    // valgono come confermati se la spunta è salvata sul server o se un'operazione verificata
    // successiva è già stata registrata. Le operazioni ERP restano verificate sui dati reali.
    var ultimoVerificato = -1;
    res.forEach(function (s, i) { if (s === 'auto' || s === 'docente') ultimoVerificato = i; });
    return res.map(function (s, i) {
      var p = PASSI[i];
      if (s || p.fatto || p.cpmVerificato) return s;
      // Firenze e gli altri nuovi percorsi a spunta obbligatoria: vietato
      // inferire una lettura confermata dalla presenza di documenti futuri.
      // La convalida richiede un clic dell'allievo o del docente.
      if (E.codice === 'firenze-30') return s;
      return (i < ultimoVerificato || salvati[p.titolo] === 'mano') ? 'mano' : s;
    });
  }
  function segnaAMano(p, valore) {
    var S = stato();
    S.msaGuida = S.msaGuida || {};
    var m = S.msaGuida[E.codice] = S.msaGuida[E.codice] || {};
    if (valore) m[p.titolo] = 1; else delete m[p.titolo];
    if (typeof window.MSA_SALVA_STATO_CORRENTE === 'function') { try { window.MSA_SALVA_STATO_CORRENTE(); } catch (e) { scriviSeEsiste(S); } }
    else scriviSeEsiste(S);
    stati = esiti();
    programmaProgresso();
  }

  // ── interfaccia ──
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); };
  var radice = document.createElement('div');
  radice.id = 'msa-guida';
  radice.innerHTML =
    '<button type="button" class="msa-g-apri" aria-expanded="false" title="Esercizio passo passo"><span class="ico">📘</span><span class="txt">Esercizio</span><span class="prog"></span></button>' +
    '<aside class="msa-g-pannello" role="complementary" aria-label="Esercizio passo passo" hidden>' +
      '<header><div><b>📘 Esercizio passo passo</b><small>' + esc(E.titolo) + '</small></div>' +
      '<button type="button" class="msa-g-chiudi" title="Riduci">—</button></header>' +
      '<div class="msa-g-barra"><span></span></div>' +
      '<label class="msa-g-elenco"><span class="vis">Scegli il PASSO dell’esercizio (non il corso)</span><select aria-label="Scegli il passo della tua esercitazione, non il corso"></select></label>' +
      // /riprendi/ azzera l'ERP di Dicembre: da Ragioneria avanzata e da Aziende di servizi, che hanno un archivio loro, sarebbe un danno. Lì ogni caso è già indipendente.
      (E.codice === 'varianti-amministrazione' || E.codice === 'servizi-amministrazione' ? '' : '<div style="padding:8px;flex-shrink:0"><a href="/riprendi/" style="display:block;text-align:center;background:#b91c1c;color:white;font-weight:bold;padding:12px;border-radius:6px">↻ RICOMINCIA ESERCITAZIONE DA ZERO</a><small>La schermata successiva richiede conferma. Il lavoro corrente verrà archiviato.</small></div>') +
      '<div class="msa-g-corpo" aria-live="polite"></div>' +
      '<footer><button type="button" class="msa-g-ind">◀</button><span class="msa-g-num"></span><button type="button" class="msa-g-av">Avanti ▶</button></footer>' +
      '<div class="msa-g-salva-bar" style="padding:8px 12px;border-top:1px solid #ddd;display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
      '<button type="button" class="msa-g-salva-ora" style="background:#176c4d;color:white;padding:8px 12px;border:0;border-radius:6px;cursor:pointer">💾 Salva il lavoro fino a qui</button>' +
      '<button type="button" class="msa-g-riprendi-suggeritore" style="background:#fff3c8;color:#554000;padding:8px 12px;border:1px solid #b7a157;border-radius:6px;cursor:pointer">💡 Riattiva suggeritore</button>' +
      '<small class="msa-g-salva-esito" role="status"></small></div>' +
      '<div style="padding:8px 12px;border-top:1px solid #ddd"><details><summary style="cursor:pointer;font-weight:bold">↩️ Correggi un’operazione registrata</summary><p>Nel vero ERP ERP enterprise andresti in MM (MIGO) per annullare un prelievo 261 con movimento 262; per altri documenti useresti la funzione di storno del modulo competente. Qui trovi un accesso rapido, senza azzerare l’esercizio.</p><button type="button" class="lab-btn sec msa-g-correggi-mm">MM · Storno 262</button> <button type="button" class="lab-btn sec msa-g-correggi-fi">FI · Storni</button> <button type="button" class="lab-btn sec msa-g-correggi-torna">Torna al passo corrente</button></details></div>' +
    '</aside>';
  (document.body || document.documentElement).appendChild(radice);
  var bottone = radice.querySelector('.msa-g-apri'), pannello = radice.querySelector('.msa-g-pannello');
  // anche nella barra blu in alto, ben visibile
  var dx = document.querySelector('.msa-shell .msa-dx');
  if (dx && E.codice !== 'firenze-30' && E.codice !== 'magazziniere-5' && E.codice !== 'dicembre-magazzino' && E.codice !== 'dicembre-magazzino-30' && E.codice !== 'coo-operativo') {
    var b2 = document.createElement('button');
    b2.type = 'button'; b2.className = 'msa-g-shell'; b2.textContent = '📘 Esercizio passo passo';
    b2.addEventListener('click', function () { apri(pannello.hidden); });
    dx.insertBefore(b2, dx.firstChild);
  }
  var corpo = radice.querySelector('.msa-g-corpo'), sel = radice.querySelector('select');
  var barra = radice.querySelector('.msa-g-barra span'), num = radice.querySelector('.msa-g-num'), progB = radice.querySelector('.prog');

  var stati = esiti();
  // il primo passo da fare DOPO l'ultimo già fatto (i passi introduttivi a mano non bloccano chi riprende a metà)
  var primoDaFare = function () {
    if (guidata) {
      // Recupero progressi storici: alcuni primi passaggi non hanno spunte
      // verificabili, ma i successivi risultano realmente completati.
      // Ripartire dal primo non spuntato avrebbe riportato l'allievo al punto 5.
      var ultimo = -1;
      for (var f = 0; f < N; f++) if (stati[f]) ultimo = f;
      if (ultimo >= 0) return Math.min(N - 1, ultimo + 1);
      for (f = 0; f < N; f++) if (!stati[f]) return f;
      return N - 1;
    }
    var ult = -1; for (var j = 0; j < N; j++) if (stati[j]) ult = j;
    for (var i = ult + 1; i < N; i++) if (!stati[i]) return i;
    for (i = 0; i < N; i++) if (!stati[i]) return i;
    return N - 1;
  };
  // Il server vince sulle vecchie sessioni: un progresso salvato su PostgreSQL
  // non deve tornare al punto 5 quando la scheda viene chiusa.
  var serverPos = C.progress && Number(C.progress.posizione);
  // Il titolo resta stabile anche se nuovi passaggi vengono inseriti prima della riapertura.
  // La vecchia posizione numerica non è affidabile se è cambiato il numero totale.
  var titoloSalvato = C.progress && C.progress.titolo;
  var matchSalvato = titoloSalvato ? PASSI.findIndex(function(p) {
    return p.titolo === titoloSalvato && (!C.progress.gruppo || p.g === C.progress.gruppo);
  }) : -1;
  var pos = matchSalvato >= 0 ? matchSalvato :
    (C.progress && Number(C.progress.totale) === N && Number.isInteger(serverPos) && serverPos >= 0 && serverPos < N
      ? serverPos : parseInt(ss(POS), 10));
  if (!(pos >= 0 && pos < N)) pos = primoDaFare();
  // Ripresa dopo un salvataggio seguito subito da un cambio di pagina.
  if (guidata && stati[pos]) {
    // Riprendi un passo completato solo se TUTTI i precedenti sono validati.
    // Non perdere comunque il checkpoint di un allievo con dati storici.
    var precedenteMancante = -1;
    for (var z = 0; z < pos; z++) if (!stati[z]) { precedenteMancante = z; break; }
    if (precedenteMancante < 0) while (pos < N - 1 && stati[pos]) pos++;
    ss(POS, String(pos));
  }
  // Checkpoint didattico separato dalle registrazioni del simulatore.
  // Non inseriamo il cursore nel JSON contabile: cambiare pagina non cancella mai il lavoro.
  var progressTimer = null, lastSignature = '', sendingProgress = false, pendingProgress = false;
  function progressBody() {
    return JSON.stringify({
      csrf: C.progress_csrf, versione: C.progress_version || C.versione,
      posizione: pos, totale: N,
      passi: PASSI.map(function (p, i) {
        return {id: p.id || '', titolo: p.titolo || '', gruppo: p.g || '', stato: stati[i] || ''};
      })
    });
  }
  window.MSA_PASSO_CORRENTE = function () { return (pos + 1) + '. ' + (PASSI[pos] ? PASSI[pos].titolo : ''); };
  var progressInFlight = null, progressRetry = null;
  function trasmettiProgresso(keep) {
    if (!C.progress_url || !C.progress_csrf || !window.fetch) return Promise.resolve(false);
    if (progressInFlight) { pendingProgress = true; return progressInFlight; }
    var body = progressBody();
    if (body === lastSignature) return Promise.resolve(true);
    sendingProgress = true;
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeout = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;
    progressInFlight = fetch(C.progress_url, {method: 'POST', credentials: 'same-origin',
      headers: {'Content-Type': 'application/json', 'X-CSRF': C.progress_csrf},
      body: body, keepalive: !!keep, signal: controller ? controller.signal : undefined}).then(function (r) {
      if (!r.ok) throw Error('Checkpoint HTTP ' + r.status);
      lastSignature = body;
      return true;
    }).catch(function () {
      clearTimeout(progressRetry);
      progressRetry = setTimeout(function () { trasmettiProgresso(false); }, 5000);
      return false;
    }).then(function (ok) {
      clearTimeout(timeout);
      sendingProgress = false;
      progressInFlight = null;
      if (pendingProgress) { pendingProgress = false; if (ok) programmaProgresso(); }
      return ok;
    });
    return progressInFlight;
  }
  function verificaProgresso() {
    clearTimeout(progressTimer);
    return trasmettiProgresso(false).then(function (ok) {
      if (!ok) throw Error('Il server non ha confermato il passo della guida. Riprova.');
      if (lastSignature !== progressBody()) return trasmettiProgresso(false).then(function (ok2) {
        if (!ok2 || lastSignature !== progressBody()) throw Error('Il passo della guida è ancora in sincronizzazione. Riprova.');
      });
    });
  }
  window.addEventListener('online', function () { trasmettiProgresso(false); });
  function programmaProgresso() {
    clearTimeout(progressTimer);
    progressTimer = setTimeout(function () { trasmettiProgresso(false); }, 250);
  }
  window.addEventListener('pagehide', function () {
    clearTimeout(progressTimer);
    trasmettiProgresso(true);
  });
  ss(POS, String(pos));
  // arrivo da una lezione «Che situazione hai?»: ?passo=<inizio del titolo> apre la finestra su quel passo
  var richiesto = null;
  try { richiesto = new URLSearchParams(location.search).get('passo'); } catch (e) { richiesto = null; }
  if (richiesto) {
    for (var q = 0; q < N; q++) if (PASSI[q].titolo.indexOf(richiesto) === 0) {
      // I deep-link didattici non scavalcano un passo mai completato.
      var primoNonSpuntato = -1;
      for (var z = 0; z < q; z++) if (!stati[z]) { primoNonSpuntato = z; break; }
      // Eccezione: nei laboratori (versione lab-…) la lezione arriva dopo che il copione ha preparato
      // i dati della situazione, quindi il salto è voluto. Firenze e i percorsi a scheda restano bloccati.
      var daCopione = /^lab-/.test(E.versione || '');
      if (q <= pos || primoNonSpuntato < 0 || daCopione) { pos = q; ss(POS, String(q)); }
      ls(APERTA + '-' + E.codice, '1');
      break;
    }
  }

  // Passo composto Gamma: la destinazione dipende dallo stato ERP, non dalla spunta manuale.
  // Mantiene titolo, indice e validatore originali per tutti i progressi salvati.
  function faseGamma(p) {
    if (!p || p.titolo !== 'Spegni le ondate: consegna per Gamma') return '';
    var S = stato(), wm = S.wm || {};
    return wm.ondate === false ? 'sd' : 'wms';
  }
  function preparaGamma(p) {
    var fase = faseGamma(p);
    if (!fase) return;
    var sd = fase === 'sd';
    p.dove = {ep: sd ? 'erp_vendite.consegne' : 'erp_innovazione.ondate'};
    p.percorso = sd ? '59B · SD → Consegne (VL01N)' : '59A · WMS → Impostazioni ondate';
    p.campi = sd ? [['Ordine', '10000003 · Comune di Gamma · 150 TR-STD'], ['Data', '20/01/2027']] :
      [['Prelievo a ondate', 'no'], ['Cross-docking', 'no'], ['Pulsante', 'Salva']];
    p.nota = sd ? '✓ Ondate disattivate. Premi «Apri consegna SD» nel tutor: non devi cambiare corso. Se sei già nella pagina SD, seleziona Gamma e crea la consegna una sola volta. Se manca l’ordine, avvisa il docente: non creare duplicati e non azzerare.' :
      'Seleziona no e premi Salva. NON premere Rilascia l’ondata. Dopo il salvataggio il tutor propone direttamente la consegna SD.';
    p.punti = [{t:'leggi', nome: sd ? 'Crea la consegna Gamma' : 'Disattiva le ondate', serve:p.nota}];
  }
  var ultimaFaseGamma = '';
  // Passi che calcolano dati e punti dallo stato vero dell'allieva (es. imposte 2026 da versare, fondo svalutazione
  // disponibile): il passo li ricalcola prima di essere mostrato. Legge soltanto: non scrive nulla nello stato.
  function preparaDaStato(p) {
    if (!p || typeof p.prepara !== 'function') return;
    try { var S = stato(); if (S) p.prepara(aiutanti(S)); } catch (e) { /* stato non pronto: restano i dati del caso base */ }
  }
  function urlPasso(p) {
    preparaGamma(p);
    preparaDaStato(p);
    var base = (C.url || {})[p.dove && p.dove.ep];
    if (!base) return null;
    var url = new URL(base, location.href);
    if (p.dove.esercizio) url.searchParams.set('esercizio', p.dove.esercizio);
    if (p.dove.sd) url.searchParams.set('sd', p.dove.sd);
    if (p.dove.pp) url.searchParams.set('pp', p.dove.pp);
    if (E.codice === 'magazziniere-5-v2' && p.dove.query) Object.keys(p.dove.query).forEach(function(k){url.searchParams.set(k,p.dove.query[k]);});
    // La selezione esplicita appartiene alla scheda del corso, non alla
    // sessione condivisa con altre schede del docente.
    if (E.codice === 'magazziniere-5' || E.codice === 'firenze-30' || E.codice === 'dicembre-magazzino' || E.codice === 'dicembre-magazzino-30' || E.codice === 'coo-operativo')
      url.searchParams.set('esercizio_guida', E.codice);
    return url.href;
  }
  // Corsi di magazzino: il corso appartiene alla SCHEDA, non alla sessione condivisa fra le schede.
  // Ogni link interno (Launchpad, menu, moduli) si porta dietro ?esercizio_guida=<corso di questa scheda>:
  // Firenze e Pistoia aperti insieme non si scambiano la guida. I link esterni e le API non cambiano.
  var CORSI_SCHEDA = ['magazziniere-5', 'firenze-30', 'dicembre-magazzino', 'dicembre-magazzino-30', 'coo-operativo'];
  if (CORSI_SCHEDA.indexOf(E.codice) >= 0) {
    document.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a || a.target === '_blank' && /lezioni-magazzino|uf9/.test(a.getAttribute('href') || '')) return;
      var u;
      try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { return; }
      if (u.origin !== location.origin || !/^\/(vuoto|completo)\//.test(u.pathname) || u.searchParams.has('esercizio_guida')) return;
      u.searchParams.set('esercizio_guida', E.codice);
      a.setAttribute('href', u.pathname + u.search + u.hash);
    }, true);
  }
  // Arrivando dal pulsante del corso, riprendi direttamente sulla schermata
  // del passo salvato. Nessuna seconda scelta, nessuna modifica al database
  // e nessuna navigazione forzata durante il normale uso del simulatore.
  if ((E.codice === 'magazziniere-5' || E.codice === 'firenze-30' || E.codice === 'dicembre-magazzino' || E.codice === 'dicembre-magazzino-30' || E.codice === 'coo-operativo') &&
      new URLSearchParams(location.search).get('riprendi') === '1') {
    ls(APERTA + '-' + E.codice, '1');
    var destinazioneRipresa = urlPasso(PASSI[pos]);
    if (destinazioneRipresa) {
      var paginaRipresa = new URL(destinazioneRipresa, location.href);
      if (paginaRipresa.pathname !== location.pathname) {
        paginaRipresa.searchParams.set('esercizio_guida', E.codice);
        location.replace(paginaRipresa.href);
      }
    }
  }
  function apriCorrezione(ep) {
    var base = (C.url || {})[ep];
    if (!base) { alert('Funzione non disponibile in questo percorso.'); return; }
    ss(POS, String(pos));
    ls(APERTA + '-' + E.codice, '1');
    var u = new URL(base, location.href);
    if (CORSI_SCHEDA.indexOf(E.codice) >= 0) u.searchParams.set('esercizio_guida', E.codice);
    location.assign(u.href);
  }
  radice.querySelector('.msa-g-correggi-mm').addEventListener('click', function () { apriCorrezione('erp_acquisti.entrate'); });
  radice.querySelector('.msa-g-correggi-fi').addEventListener('click', function () { apriCorrezione('erp_fi.storni'); });
  radice.querySelector('.msa-g-correggi-torna').addEventListener('click', function () { vai(PASSI[pos]); });
  function suQuestaPagina(p) {
    var u = urlPasso(p);
    if (!u) return true;
    var a = document.createElement('a'); a.href = u;
    return a.pathname === location.pathname && (E.codice !== 'magazziniere-5-v2' || ['vista','w5_lab'].every(function(k){return new URL(a.href).searchParams.get(k) === new URL(location.href).searchParams.get(k);}));
  }
  function vai(p) {
    var u = urlPasso(p);
    if (!u) return;
    ss(POS, String(pos));
    if (suQuestaPagina(p)) {        // stessa pagina: schermata interna senza ricaricare
      try { if (p.dove.sd && window.SDMM) { window.SDMM.vai(p.dove.sd); return; } if (p.dove.pp && window.PP) { window.PP.vai(p.dove.pp); return; } } catch (e) { /* ricarica */ }
      if (!p.dove.sd && !p.dove.pp) { window.scrollTo({top: 0, behavior: 'smooth'}); return; }
    }
    // Porta anche il titolo del passo: il checkpoint server può essere ancora in transito.
    var destinazione = new URL(u, location.href);
    if (CORSI_SCHEDA.indexOf(E.codice) >= 0) destinazione.searchParams.set('passo', p.titolo);
    location.assign(destinazione.href);
  }

  // BLOCCO UNICO DI AVANZAMENTO: nessun passo successivo senza la spunta.
  // Le operazioni ERP si spuntano dai dati effettivi; le sole letture richiedono
  // conferma esplicita; la ricostruzione in partita doppia resta obbligatoria.
  function statoAggiornato() {
    stati = esiti();
    return stati;
  }
  function primoBlocco(fino, lista) {
    lista = lista || statoAggiornato();
    for (var i = 0; i < fino; i++) if (!lista[i]) return i;
    return -1;
  }
  function puoAvanzareDa(i) {
    return !!(statoAggiornato()[i] && !inQuiz());
  }
  function avvisoBlocco(indice) {
    var p = PASSI[indice], esercizio = inQuiz();
    var msg = esercizio ?
      'Prima completa e verifica la scrittura in partita doppia. Non ripetere l’acquisto già registrato.' :
      p.fatto ? 'Il sistema non ha ancora riconosciuto questa attività come completata. Controlla nel modulo il documento e il salvataggio effettivo; se è già presente, avvisa il docente senza rifare l’operazione.' :
      'Questo passo è di lettura o controllo: completa la verifica e premi «✓ Fatto» prima di proseguire.';
    var es = corpo.querySelector('.msa-g-blocco');
    if (!es) {
      es = document.createElement('div');
      es.className = 'msa-g-esito msa-g-blocco';
      es.setAttribute('role','alert');
      corpo.insertBefore(es, corpo.firstChild);
    }
    es.textContent = '⛔ Non puoi passare al livello successivo: ' + msg;
    if (p.nuovo) es.textContent += ' 😈 Eh eh… ti abbiamo ricacciato indietro! È uno dei passi nuovi appena aggiunti (estero, amministratore e scontrini): lo facciamo per la tua preparazione, non per un tuo errore.';
    if (window.MSA_DIARIO) window.MSA_DIARIO('errore', 'Tutor blocca: passo ' + (indice + 1) + ' «' + (PASSI[indice] || {}).titolo + '» senza spunta');
    if (indice < pos) es.appendChild(bottoneMancante(indice));
  }
  // ── Sistemare un passo rimasto indietro e poi tornare dove si era ──
  // «Vai al passo X» porta al passo senza spunta e ricorda il punto di partenza;
  // quando tutti i passi prima di quel punto hanno la ✓ si torna lì da soli (o con «Torna al passo»).
  var RIT = 'msa-guida-ritorno-' + E.codice;
  function ritornoAttivo() {
    var r = parseInt(ls(RIT), 10);
    return (r >= 0 && r < N && r > pos) ? r : -1;
  }
  function bottoneMancante(i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'msa-g-vai-mancante'; b.setAttribute('data-i', String(i));
    b.textContent = '➜ Vai al passo ' + (i + 1) + ' e sistemalo (poi torni qui)';
    b.style.cssText = 'display:block;margin-top:8px;background:#1f3a5f;color:#fff;border:0;border-radius:6px;padding:8px 12px;cursor:pointer;font-weight:600';
    return b;
  }
  function vaiAlMancante(i) {
    i = Math.max(0, Math.min(N - 1, Number(i) || 0));
    if (i >= pos) return;
    ls(RIT, String(Math.max(pos, ritornoAttivo())));
    pos = i;
    ss(POS, String(pos)); programmaProgresso(); disegna(); corpo.scrollTop = 0;
  }
  function tornaAlRitorno() {
    var r = ritornoAttivo();
    if (r < 0) return false;
    var m = primoBlocco(r);
    if (m >= 0 && m !== pos) { pos = m; ss(POS, String(pos)); programmaProgresso(); disegna(); corpo.scrollTop = 0; return true; }
    if (m >= 0) return false;
    ls(RIT, '-1');
    pos = r; ss(POS, String(pos)); programmaProgresso(); disegna(); corpo.scrollTop = 0;
    return true;
  }
  function disegnaElenco() {
    var html = '', gruppo = null, primaMancante = -1;
    var attuali = statoAggiornato(), quizAperto = !!inQuiz();
    PASSI.forEach(function (p, i) {
      if (p.g !== gruppo) { if (gruppo !== null) html += '</optgroup>'; gruppo = p.g; html += '<optgroup label="' + esc(p.g) + '">'; }
      // I passi completati in passato restano consultabili; quelli futuri
      // sono disponibili solo quando tutti i precedenti hanno la spunta.
      var accessibile = i <= pos || (primaMancante < 0 && !quizAperto);
      html += '<option value="' + i + '"' + (!accessibile ? ' disabled' : '') + '>' +
        (stati[i] ? '✓ ' : '○ ') + (i + 1) + '. ' + esc(p.titolo) +
        (!accessibile ? ' · BLOCCATO' : '') + '</option>';
      if (!attuali[i] && primaMancante < 0) primaMancante = i;
    });
    sel.innerHTML = html + '</optgroup>';
    sel.value = String(pos);
  }
  // Vista semplice (predefinita nelle pagine del sistema integrato, vedi js/erp/vista-semplice.js): stessa guida, meno testo
  // in vista: titolo, dove, che cosa scrivere, che cosa devi vedere; spiegazioni lunghe, mappa e note a scomparsa.
  function semplice() { return typeof window.MSA_VISTA_SEMPLICE === 'function' && window.MSA_VISTA_SEMPLICE(); }
  var GENERICO = /^ESEGUI: .*Apri la schermata indicata e completa UNA azione alla volta/;

  function stampaRelazione() {
    var w = window.open('', '_blank');
    if (!w) { alert('Consenti le finestre popup per stampare la relazione.'); return; }
    var S = stato() || {};
    var html = '<!doctype html><html lang="it"><meta charset="utf-8"><title>Relazione professionale</title><style>body{font:15px Arial;max-width:900px;margin:32px auto;color:#18324b}section{border-bottom:1px solid #ccc;padding:12px 0;break-inside:avoid}h2{font-size:18px}p{margin:6px 0}table{border-collapse:collapse;width:100%;margin:4px 0}th,td{border:1px solid #bbb;padding:3px 6px;text-align:left;vertical-align:top}.n{text-align:right;white-space:nowrap}h5{margin:8px 0 3px;font-size:15px}details>summary{display:none}@page{size:A4;margin:16mm}@media print{button{display:none}a{color:inherit;text-decoration:none}}</style><h1>MASTER Academy — Relazione professionale</h1><p>Ferro &amp; Transenne · '+esc(E.codice)+' · '+stati.filter(Boolean).length+'/'+N+' passi con spunta</p><p>Fotografia del lavoro nel simulatore. I dati della consegna didattica sono distinti dai riscontri automatici e dalle conferme manuali.</p><button onclick="window.print()">Stampa / Salva PDF</button>';
    PASSI.forEach(function(p,i){
      var s=stati[i], verificato=false;
      try { verificato=typeof p.fatto==='function' && !!p.fatto(S); } catch(e){}
      html+='<section><h2>'+ (i+1)+'. '+esc(p.titolo)+'</h2><p><b>Fase aziendale:</b> '+esc(p.g||'')+'</p><p><b>Esito:</b> '+esc(s==='docente'?'Verificato dal docente':verificato?'Riscontro automatico presente nello stato attuale':s==='mano'?'Conferma manuale':s==='auto'?'Spunta storica; riscontro attuale non confermato':'Non completato')+'</p>';
      if(p.grande||p.nota) html+='<p><b>Finalità e significato aziendale:</b> '+esc(p.grande||p.nota)+'</p>';
      if(p.campi && p.campi.length) html+='<p><b>Dati previsti dalla consegna (non valori consuntivi):</b></p><ul>'+p.campi.map(function(c){return '<li>'+esc(Array.isArray(c)?c.join(': '):String(c))+'</li>';}).join('')+'</ul>';
      if(p.vedi && p.vedi.length) html+='<p><b>Risultato atteso:</b> '+esc(p.vedi.join(' · '))+'</p>';
      // percorso.js: la scrittura EFFETTIVAMENTE registrata in questo passo, con le frasi «che cosa è successo» (solo lettura)
      if(window.MSA_PERCORSO_API && s){ try { html+=window.MSA_PERCORSO_API.relazione(i); } catch(e){} }
      html+='</section>';
    });
    html+='<h2>Giacenze effettive nello stato corrente</h2><ul>'+Object.keys(S.giacenze||{}).map(function(k){return '<li>'+esc(k)+': '+esc(String(S.giacenze[k]))+'</li>';}).join('')+'</ul></html>';
    w.document.open();w.document.write(html);w.document.close();
  }

  function disegna() {
    var p = PASSI[pos], st = stati[pos], fatti = stati.filter(Boolean).length;
    preparaGamma(p);
    ultimaFaseGamma = faseGamma(p);
    barra.style.width = Math.round(fatti / N * 100) + '%';
    progB.textContent = fatti + '/' + N;
    num.textContent = (pos + 1) + ' / ' + N;
    var pendente = inQuiz();
    sel.disabled = !!pendente;
    radice.querySelector('.msa-g-ind').disabled = !!pendente || pos === 0;
    radice.querySelector('.msa-g-av').disabled = !!pendente || !st || pos === N - 1 || primoBlocco(pos, stati) >= 0;
    if (pendente) {
      var isMagazzino = E.codice === 'magazziniere-5';
      var introContabile = isMagazzino
        ? '<section class="msa-g-quiz-intro" style="background:#e9f5ed;border-left:4px solid #23794d;border-radius:7px;padding:12px;margin:0 0 12px;color:#153b2b">' +
          '<strong>✅ AVVIO MAGAZZINO COMPLETATO</strong>' +
          '<p>La tua azienda simulata è stata avviata. <b>Non crearne un’altra e non tornare al Launchpad.</b></p>' +
          '<strong>🎯 ADESSO: VERIFICA LA PRIMA SCRITTURA</strong>' +
          '<p>Il programma ha già registrato il documento contabile. Tu devi soltanto ricostruirlo: per ogni riga scegli <b>Dare o Avere</b>, indica <b>l’importo</b> e cerca il <b>conto</b>. Poi premi «Verifica la mia scrittura».</p>' +
          '<p>Se non ricordi un conto, consulta il piano dei conti nei suggerimenti. Il riquadro «Saldi e appunti» è facoltativo e resta chiuso.</p>' +
          '</section>'
        : '';
      // La vista dei saldi, se lasciata aperta nella sessione precedente,
      // copriva totalmente il quiz e sembrava il primo esercizio da svolgere.
      corpo.innerHTML = introContabile + quiz.html(stato(), esc) +
        '<details class="msa-g-tools"><summary>📒 Saldi dei conti e appunti (facoltativi)</summary><div class="msa-g-tcorpo"></div></details>';
      corpo.scrollTop = 0;
      ripristinaFuoco();
      num.textContent = isMagazzino ? 'Avvio ✓ · Verifica contabile' : 'Laboratorio di ragioneria';
      disegnaElenco();
      return;
    }
    var qui = suQuestaPagina(p);
    var avvisoCompleto = (C.versione === 'completo' && pos === 0) ? '<div class="msa-g-esito">⚠️ Sei nella versione <b>completa</b>: il preset «Azienda nuova» cancella i dati di esempio. Per l\'esercizio è più comodo la <a href="' + location.pathname.replace('/completo/', '/vuoto/') + '">versione vuota</a>.</div>' : '';
    // intestazione FISSA: il passo e il pulsante «Apri ➜» restano in vista anche quando si scorre il pannello
    var h = '<div class="msa-g-testa"><div class="msa-g-gruppo">' + esc(p.g) + '</div>' +
      '<h3>' + (p.data ? '<span class="msa-g-data">' + esc(p.data) + '</span>' : '') + esc(p.titolo) + '</h3>' +
      '<div class="msa-g-dove"><span>📍 ' + esc(p.percorso || '') + '</span>' +
        (urlPasso(p) ? '<button type="button" data-passo="' + pos + '" class="msa-g-vai' + (qui && !p.dove.sd && !p.dove.pp ? ' qui' : '') + '">' + (qui && !p.dove.sd && !p.dove.pp ? 'Sei qui ✓' : (faseGamma(p) === 'sd' ? 'Apri consegna SD ➜' : 'Apri ➜')) + '</button>' : '') + '</div></div>';
    h += avvisoCompleto;
    if (E.codice === 'dicembre-magazzino' && /^CO11N: dichiara .* (Taglio|Piegatura|Saldatura)$/.test(p.titolo)) {
      var faseAttesa = p.titolo.match(/(Taglio|Piegatura|Saldatura)$/)[1];
      var ordineFasi = (stato().produzione || []).find(function(o){return String(o.numero)==='1000001';});
      var fasi = ['Taglio','Piegatura','Saldatura'];
      var completate = fasi.map(function(f){return (ordineFasi && ordineFasi.eventi || []).filter(function(ev){return ev.tipo==='CO11N' && ev.fase===f && !ev.stornato;}).reduce(function(t,ev){return t+Number(ev.qta||0);},0);});
      var idx = fasi.indexOf(faseAttesa), ore = [75,60,120], date = ['07/12/2026','09/12/2026','11/12/2026'];
      h += '<div class="msa-g-esito"><b>CO11N — ordine 1000001</b><p>'+fasi.map(function(f,k){return f+': '+completate[k]+'/300 pezzi';}).join(' · ')+'</p>' +
        (completate[idx]>=300 ? '<p>Fase già registrata: non ripeterla. Verifica la spunta del tutor.</p>' : !ordineFasi ? '<p>Ordine non trovato: non crearne un duplicato.</p>' : idx>0 && completate[idx-1]<300 ? '<p>La fase precedente non risulta completa. Controlla le conferme e gli storni prima di procedere.</p>' : completate[idx]>0 ? '<p>Fase parzialmente registrata: restano '+(300-completate[idx])+' pezzi. Verifica le ore già registrate prima di confermare il residuo.</p>' : '<p>Nel riquadro Conferma delle ore (CO11N): Ordine 1000001; Fase '+faseAttesa+'; Pezzi della fase 300; Ore di attrezzaggio 0; Ore di lavorazione '+ore[idx]+'; Data '+date[idx]+'. Premi Conferma una sola volta.</p>')+'</div>';
    }
    if (E.codice === 'dicembre-magazzino' && p.titolo === 'RF: porta il pallet in quarantena') {
      var rfUrl = urlPasso(p);
      if (rfUrl) {
        var compitiUrl = new URL(rfUrl);
        compitiUrl.pathname = compitiUrl.pathname.replace(/\/rf\/?$/, '/compiti');
        compitiUrl.searchParams.set('passo', p.titolo);
        h += '<style>@keyframes msaRfPulse{0%,100%{box-shadow:0 0 0 0 #ff9800}50%{box-shadow:0 0 0 5px #ffcf80;background:#ffbd55}}@media(prefers-reduced-motion:reduce){[style*="msaRfPulse"]{animation:none!important}}</style><div class="msa-g-esito"><b>Passo 42 · accesso diretto</b><p>Non cercare WMS nel Launchpad.</p>' +
          '<button type="button" class="lab-btn" style="display:block;width:100%;box-sizing:border-box;background:#ff9800!important;color:#171717!important;border:2px solid #a34a00!important;border-radius:8px;padding:12px;margin:8px 0;font-weight:800;font-size:16px;text-align:center;animation:msaRfPulse 1.4s ease-in-out 4" data-rf42="rf">Apri direttamente la pistola RF</button> ' +
          '<a class="lab-btn sec" style="display:block;width:100%;box-sizing:border-box;background:#ff9800!important;color:#171717!important;border:2px solid #a34a00!important;border-radius:8px;padding:12px;margin:8px 0;font-weight:800;font-size:16px;text-align:center;animation:msaRfPulse 1.4s ease-in-out 4" href="' + esc(compitiUrl.href) + '">Visualizza tutti i compiti di magazzino</a> ' +
          '<button type="button" class="lab-btn sec" style="display:block;width:100%;box-sizing:border-box;background:#ff9800!important;color:#171717!important;border:2px solid #a34a00!important;border-radius:8px;padding:12px;margin:8px 0;font-weight:800;font-size:16px;text-align:center;animation:msaRfPulse 1.4s ease-in-out 4" data-rf42="check">Verifica perché manca il compito</button><div class="msa-rf42-esito" role="status"></div></div>';
      }
    }
    // annuncio dell'esercizio (es. «under construction» quando si aggiungono argomenti nuovi)
    // sui passi nuovissimi basta il loro cartello «UNDER CONSTRUCTION»: due cartelli spingevano «ORA TOCCA A TE» fuori dallo schermo
    if (E.annuncio && !p.cantiere) h += '<div class="msa-g-annuncio" role="note">' + E.annuncio + '</div>';
    if (p.cantiere) h += '<div class="msa-g-cantiere" role="note">🚧 <b>UNDER CONSTRUCTION 😈</b> Passo nuovissimo, aggiunto dopo la consegna: lo stiamo ancora rifinendo. Se qualcosa non torna non è colpa tua: avvisa il docente e vai avanti.</div>';
    if (p.nuovo) h += '<div class="msa-g-nuovo">🆕 Passo nuovo: aggiunto per la tua preparazione. Se il tutor ti ha riportato qui da più avanti non hai sbagliato niente: fai questi passi e poi torni dov’eri.</div>';
    // Per Firenze e Pistoia i collegamenti a teoria e UF9 sono nella
    // barra didattica della pagina ERP. Qui il tutor mostra solo il passo.
    if (p.principiante && E.codice !== 'magazziniere-5' && E.codice !== 'firenze-30' && E.codice !== 'dicembre-magazzino' && E.codice !== 'dicembre-magazzino-30' && E.codice !== 'coo-operativo') {
      // Il promemoria generico non viene ripetuto nei corsi magazzinieri:
      // le istruzioni puntuali sono già nel suggeritore «ORA TOCCA A TE».
      // Lezione parlata per chi non ha mai utilizzato un gestionale.
      // La guida spiega, ma le spunte reali restano governate dai dati ERP.
      var corsoMagazzino = E.codice === 'magazziniere-5' || E.codice === 'firenze-30';
      var introPrincipiante = pos === 0 ?
        (corsoMagazzino
          ? '<p><b>Sei già nell’esercitazione del corso selezionato.</b> Non tornare al Launchpad. Se vedi «Sei qui ✓», segui i campi indicati nel riquadro «ORA TOCCA A TE». Se non vedi i campi, premi «Apri ➜» nella guida. Se questo account contiene un’altra azienda, non azzerarla: usa un account dedicato.</p>'
          : '<p><b>Prima di cominciare:</b> entra nel tuo esercizio e segui i comandi indicati. Non azzerare i dati esistenti.</p>') : '';
      h += '<div class="msa-g-principiante" role="region" aria-label="Guida per chi inizia da zero">' +
        '<strong>👣 PRIMA VOLTA? UNA COSA ALLA VOLTA</strong>' + introPrincipiante +
        '<ol>' +
        '<li><b>DOVE LAVORO?</b> ' + (corsoMagazzino ? 'Sei nel corso giusto. <b>Resta nell’esercitazione</b>; premi «Apri ➜» solo per raggiungere la schermata del comando, mai per tornare al Launchpad.' : 'Segui la schermata del passo: <em>' + esc(p.percorso || p.titolo) + '</em>. Premi «Apri ➜» se necessario.') + '</li>' +
        '<li><b>CHE COSA DEVO FARE?</b> Nel riquadro giallo <b>«ORA TOCCA A TE»</b> trovi il primo campo da compilare, il valore e il pulsante. Completa un punto prima di passare al successivo.</li>' +
        '<li><b>PERCHÉ LO FACCIO?</b> ' + esc(p.grande || ('Stai completando la fase «' + p.titolo + '».')) + '</li>' +
        '<li><b>COME VERIFICO?</b> Dopo il comando controlla il messaggio del programma e il risultato atteso. Una registrazione reale riceve la <b>spunta ✓ automatica</b>; soltanto per una lettura puoi premere <b>✓ Fatto</b>.</li>' +
        '<li><b>SE MI BLOCCO?</b> Rileggi il campo richiesto, apri la pagina giusta e correggi l’errore. <b>Non ripetere un movimento già salvato e non azzerare i dati</b>; se il documento esiste, chiedi al docente di verificare.</li>' +
        '</ol></div>';
    }
    // Passi del budget: una cosa alla volta. In cima c'è solo l'azione da fare adesso; tutto il resto è a scomparsa.
    var focus = !st && !pendente && p.regole && p.regole.length && p.punti && p.punti.length && ls('msa-g-suggeritore') !== 'no';
    var inizioResto = h.length;
    if (p.regole && p.regole.length) {
      var reg = '<div class="msa-g-regole-t">⚠️ PASSO DEL BUDGET · SEGUI ESATTAMENTE QUESTE REGOLE</div><ol class="msa-g-regole">' + p.regole.map(function (r) {
        return '<li><span class="ic">' + esc(r[0]) + '</span><div><b>' + esc(r[1]) + '</b><small>PERCHÉ: ' + esc(r[2]) + '</small></div></li>'; }).join('') + '</ol>';
      h += st ? '<details class="msa-g-regole-box"><summary>⚠️ Regole di questo passo (già fatto)</summary>' + reg + '</details>' : '<div class="msa-g-regole-box">' + reg + '</div>';
    }
    var aMano = !st && !p.fatto && !p.cpmVerificato && !pendente;
    if (aMano) h += '<div class="msa-g-spunta-qui">✋ <b>Questo passo lo spunti tu.</b> Quando hai letto o controllato, premi il pulsante verde: <button type="button" class="msa-g-mano msa-g-mano-grande">✓ Fatto</button><small>oppure «✓ Fatto, avanti ▶» in fondo al riquadro</small></div>';
    var diagHtml = '';
    if (!st && typeof p.diagnosi === 'function') {
      var diag = [];
      try { diag = p.diagnosi(aiutanti(stato())) || []; if (!Array.isArray(diag)) throw Error('Diagnosi non valida'); } catch (e) { diag = []; h += '<div class="msa-g-diagnosi" role="status"><b>Controllo temporaneamente non disponibile.</b><p>Non ripetere operazioni già registrate. Verifica il documento nei dati salvati e riprova il controllo; se il problema persiste, contatta il docente indicando il numero del passo.</p></div>'; }
      if (diag.length) h += diagHtml = '<div class="msa-g-diagnosi"><b>🔎 Che cosa manca per la spunta (controllo sui tuoi dati)</b><ul>' + diag.map(function (d) {
        return '<li class="' + (d[0] ? 'ok' : 'no') + '">' + (d[0] ? '✅ ' : '❌ ') + esc(d[1]) + '</li>'; }).join('') + '</ul><small>Si aggiorna da solo appena salvi.</small></div>';
    }
    if (p.punti && p.punti.length) h += '<div class="msa-g-ora-c"></div>';
    var tabellaCampi = (p.campi && p.campi.length) ? '<table class="msa-g-campi">' + p.campi.map(function (c) {
        return '<tr><th>' + esc(c[0]) + '</th><td><button type="button" class="msa-g-val" title="Clic per copiare">' + esc(c[1]) + '</button></td></tr>';
      }).join('') + '</table>' : '';
    // Passi contabili: soluzione e spiegazioni sulla scrittura restano nascoste finché l'allievo non registra e ricostruisce la partita doppia
    var nascosto = E.verificaRagioneria && p.contabile && !st;
    var scheda = schedaPasso(p, st, nascosto);
    if (!scheda && p.scena) h += '<div class="msa-g-grande"><span>🏭 DOVE SEI E CHE COSA STAI FACENDO</span>' + esc(p.scena) + '</div>';
    else if (!scheda && p.grande && !(semplice() && GENERICO.test(p.grande))) h += '<div class="msa-g-grande"><span>A CHE COSA SERVE QUESTO PASSO</span>' + esc(p.grande) + '</div>';
    h += scheda;
    if (p.mappa) h += semplice() ? mappaHtml(p.mappa).replace(/^<div class="msa-g-mappa"><b>([\s\S]*?)<\/b>/, '<details class="msa-g-mappa"><summary>$1</summary>').replace(/<\/div>$/, '</details>') : mappaHtml(p.mappa);
    if (p.fai && !(p.punti && p.punti.length)) {
      // versione semplice: in una frase, cosa fai (clic per clic), cosa devi vedere; il resto a scomparsa
      if (p.idea && !p.grande) h += '<p class="msa-g-idea">' + esc(p.idea) + '</p>';
      var spunte = spunteDi(p), nFatte = 0;
      var righeFai = p.fai.map(function (f, k) {
        if (f && f.fai) {           // riga punto per punto: dove guardare, che cosa fare, valore da copiare; si spunta
          var si = !!spunte[k]; if (si) nFatte++;
          return '<li class="msa-g-punto' + (si ? ' fatto' : '') + '"><label><input type="checkbox" class="msa-g-spunta" data-k="' + k + '"' + (si ? ' checked' : '') + '>' +
            '<span><small>📍 ' + esc(f.dove) + '</small><b>' + esc(f.fai) + '</b></span></label>' +
            (f.valore ? '<button type="button" class="msa-g-val msa-g-grosso" title="Clic per copiare">' + esc(f.valore) + '</button>' : '') + '</li>';
        }
        return Array.isArray(f) ? '<li>' + esc(f[0]) + ' <button type="button" class="msa-g-val" title="Clic per copiare">' + esc(f[1]) + '</button></li>' : '<li>' + esc(f) + '</li>';
      }).join('');
      var punti = p.fai.some(function (f) { return f && f.fai; });
      h += '<div class="msa-g-fai"><b>👉 Cosa fai, una cosa alla volta</b>' + (punti ? '<small class="msa-g-conta">Spunta ogni riga quando l’hai fatta: ' + nFatte + ' di ' + p.fai.length + '</small>' : '') + '<ol>' + righeFai + '</ol></div>';
      if (p.vedi && p.vedi.length) h += '<div class="msa-g-vedi"><b>✅ Cosa devi vedere</b><ul>' + p.vedi.map(function (v) { return '<li>' + esc(v) + '</li>'; }).join('') + '</ul></div>';
      var spiega = (p.perche ? '<p>' + esc(p.perche) + '</p>' : '') + (p.attesa && !nascosto ? '<p>' + esc(p.attesa) + '</p>' : '') + (p.nota ? '<p>💡 ' + esc(p.nota) + '</p>' : '');
      if (spiega) h += '<details class="msa-g-piu"><summary>📖 Perché? Da dove vengono i numeri</summary>' + spiega + '</details>';
      if (tabellaCampi) h += '<details class="msa-g-piu"><summary>🔎 Tutti i dati del passo (valori da copiare)</summary>' + tabellaCampi + '</details>';
    } else {
      // vista semplice: se c'è «ORA TOCCA A TE» i valori sono già lì, la tabella completa si apre a richiesta
      h += (semplice() && p.punti && p.punti.length && tabellaCampi) ? '<details class="msa-g-piu"><summary>🔎 Tutti i dati del passo (valori da copiare)</summary>' + tabellaCampi + '</details>' : tabellaCampi;
      if (p.attesa && !nascosto) h += semplice()
        ? '<details class="msa-g-piu msa-g-attesa"><summary>✅ Che cosa deve succedere</summary>' + esc(p.attesa) + '</details>'
        : '<div class="msa-g-attesa"><b>Scrittura / controllo atteso</b>' + esc(p.attesa) + '</div>';
    }
    if (p.dopo && !nascosto) h += '<p class="msa-g-nota">📒 ' + esc(p.dopo) + '</p>';
    if (nascosto) h += '<div class="msa-g-esito">✍️ Registra l’operazione nel programma: poi qui a destra ricostruirai tu la scrittura in partita doppia (conto, Dare/Avere, importo). La soluzione compare solo dopo il tuo tentativo.</div>';
    if (p.nota && !p.fai) h += semplice() ? '<details class="msa-g-piu msa-g-nota"><summary>📖 Più informazioni</summary>' + esc(p.nota) + '</details>' : '<p class="msa-g-nota">💡 ' + esc(p.nota) + '</p>';
    if (st === 'auto') h += '<div class="msa-g-esito ok">✓ Fatto: il programma lo ha già registrato.</div>';
    else if (st === 'docente') h += '<div class="msa-g-esito ok">✓ Verificato dal docente sui documenti dell’allievo. Nessuna seconda registrazione necessaria.</div>';
    else if (st === 'mano') h += '<div class="msa-g-esito ok">✓ Segnato come fatto. <button type="button" class="msa-g-togli">togli la spunta</button></div>';
    else if (p.fatto) h += '<div class="msa-g-esito">○ Non ancora registrato: quando confermi, il passo si spunta da solo.' + (guidata ? ' Il pannello mostrerà automaticamente il passaggio successivo.' : ' <button type="button" class="msa-g-mano">segna fatto a mano</button>') + '</div>';
    else h += '<div class="msa-g-esito">○ Questo passo si spunta a mano. <button type="button" class="msa-g-mano">✓ Fatto</button></div>';
    var notaDocente = (C.progress_notes || {})[String(pos)] || {};
    if (notaDocente.nota || notaDocente.giudizio) {
      var didascalia = notaDocente.giudizio === 'da_correggere' ? '⚠️ Correzione del docente' :
        notaDocente.giudizio === 'ok' ? '✅ Verificato dal docente' : '📝 Nota del docente';
      h += '<div class="msa-g-esito' + (notaDocente.giudizio === 'ok' ? ' ok' : '') +
        '" role="status"><b>' + didascalia + '</b><p>' +
        esc(notaDocente.nota || 'Controlla questo passaggio.') + '</p></div>';
    }
    if (focus) {
      var testa = h.slice(0, inizioResto), resto = h.slice(inizioResto).replace('<div class="msa-g-ora-c"></div>', '').replace(diagHtml, '');
      h = testa + '<div class="msa-g-ora-c"></div>' + diagHtml +
        '<details class="msa-g-tutto"><summary>📘 Tutte le istruzioni e le regole di questo passo</summary>' + resto + '</details>';
    }
    corpo.classList.toggle('msa-g-focus', !!focus);
    if (fatti === N || pos === N - 1) h += '<div class="msa-g-esito"><button type="button" class="msa-g-relazione">Relazione professionale del lavoro svolto</button></div>';
    if (E.codice==='dicembre-magazzino' && pos===23 && !st) {
      h = '<section style="background:#fff1d6;color:#241500;border:3px solid #ff9800;padding:12px;border-radius:8px"><b>PASSO 24 — SALDATURA (CO11N)</b><p>Se la conferma è stata annullata integralmente, nel riquadro Conferma delle ore inserisci:</p><ol><li>Ordine 1000001</li><li>Fase Saldatura</li><li>Pezzi della fase 300</li><li>Ore di attrezzaggio 0</li><li>Ore di lavorazione 120</li><li>Data 11/12/2026</li><li>Premi Conferma</li></ol><p>Se risultano pezzi già confermati, verifica il residuo prima di registrare. Non ripetere Taglio o Piegatura già validi.</p><button type="button" class="lab-btn" style="background:#ff9800;color:#171717;font-weight:bold" data-reset-co11n>Riattiva suggerimenti del passo 24</button></section>'+h;
    }
    if (E.codice==='dicembre-magazzino' && pos===44 && !st) {
      var storico45=((stato().wm||{}).compiti||[]).filter(function(t){return t.tipo==='PUTAWAY' && t.mat==='TR-STD' && t.da==='Q-ZONE' && Number(t.qta)===50 && t.stato==='confermato';});
      var t45=storico45.length===1?storico45[0]:null;
      h='<section style="background:#fff1d6;color:#241500;border:3px solid #ff9800;padding:12px;border-radius:8px"><b>PASSO 45 — TRASFERIMENTO TRA UBICAZIONI</b>'+ (t45?'<p>Nel menu Unità di carico scegli <b>'+esc(String(t45.udc))+'</b> · 50 TR-STD · rientrata da Q-ZONE in '+esc(String(t45.a))+'</p>':'<p>Non riesco a identificare univocamente il pallet rientrato dalla quarantena. Controlla i compiti PUTAWAY confermati da Q-ZONE; non scegliere un pallet a caso.</p>')+'<p>Destinazione: <b>03-04-1</b><br>Motivo: lavori al pavimento davanti alla corsia 01<br>Data: 13/12/2026</p><p>Premi <b>Crea compito</b>.</p></section>'+h;
    }
    if (E.codice === 'magazziniere-5-v2' && window.MSA_V2_PHASES) h += window.MSA_V2_PHASES.render(p, esc);
    if (E.codice === 'magazziniere-5-v2' && window.MSA_V2_CONSULENTI) h += window.MSA_V2_CONSULENTI.render(p, esc);
    if (E.codice === 'magazziniere-5-v2' && window.MSA_V2_SERVER) h += window.MSA_V2_SERVER.render(p, esc);
    corpo.innerHTML = h + strumenti(false);
    var resetCo11n=corpo.querySelector('[data-reset-co11n]');
    if(resetCo11n) resetCo11n.onclick=function(){['ok','clic','letto','salta'].forEach(function(nome){var m=memP(nome),pref=E.codice+'|'+(p.id||p.titolo)+'|';Object.keys(m).forEach(function(k){if(k.indexOf(pref)===0)delete m[k];});ss('msa-g-'+nome,JSON.stringify(m));});disegna();tickPunti(true);};
    var relazione = corpo.querySelector('.msa-g-relazione');
    if (relazione) relazione.addEventListener('click', stampaRelazione);
    radice.querySelector('.msa-g-ind').disabled = pos === 0;
    radice.querySelector('.msa-g-av').textContent = pos === N - 1 ? 'Fine' : (st ? 'Prossimo ▶' : 'Avanti ▶');
    var mancaPrima = primoBlocco(pos, stati);
    radice.querySelector('.msa-g-av').disabled = !st || pos === N - 1 || mancaPrima >= 0;
    var avBtn = radice.querySelector('.msa-g-av');
    avBtn.removeAttribute('data-mano');
    if (!st && !p.fatto && !p.cpmVerificato && pos < N - 1 && mancaPrima < 0) {
      avBtn.textContent = '✓ Fatto, avanti ▶'; avBtn.disabled = false; avBtn.setAttribute('data-mano', '1');
    }
    if(mancaPrima >= 0) {
      var warning = document.createElement('div');
      warning.className = 'msa-g-esito';
      warning.setAttribute('role', 'status');
      warning.textContent = '⛔ Manca la spunta al passo ' + (mancaPrima + 1) + ' («' +
        PASSI[mancaPrima].titolo + '»). Devi completarlo o farlo verificare al docente prima di proseguire.';
      if (mancaPrima < pos) warning.appendChild(bottoneMancante(mancaPrima));
      corpo.insertBefore(warning, corpo.firstChild);
    }
    var rit = ritornoAttivo();
    if (rit >= 0) {
      var box = document.createElement('div');
      box.className = 'msa-g-esito msa-g-ritorno';
      box.setAttribute('role', 'status');
      box.style.cssText = 'background:#fff6e0;border:1px solid #e0c27a';
      box.innerHTML = '🔧 <b>Stai sistemando un passo rimasto senza spunta.</b> Rifai o completa questo passo: appena ha la ✓ ti riporto al passo ' +
        (rit + 1) + ', dove eri arrivata/o.<br><button type="button" class="msa-g-torna" style="margin-top:8px;background:#b8892b;color:#fff;border:0;border-radius:6px;padding:8px 12px;cursor:pointer;font-weight:600">↩ Torna al passo ' +
        (rit + 1) + '</button>';
      corpo.insertBefore(box, corpo.firstChild);
    }
    if(!st && p.fatto) {
      var esito = corpo.querySelector('.msa-g-esito');
      // vista semplice: niente secondo avviso uguale, resta solo «Non ancora registrato…»
      if(esito && semplice()) { if (!esito.classList.contains('msa-g-ritorno') && corpo.querySelectorAll('.msa-g-esito').length > 1) esito.remove(); else esito.textContent = '○ Fai l’operazione nel programma: quando è registrata il passo si spunta da solo.'; }
      else if(esito) esito.textContent = '🔍 Il tutor verifica l’operazione realmente registrata. «Avanti» si sblocca soltanto quando il passo ha la spunta ✓. Se la registrazione esiste già, non ripeterla: chiedi al docente di controllare i dati.';
    }
    radice.querySelector('.msa-g-av').classList.toggle('pronto', !!st);
    var rs = radice.querySelector('.msa-g-riprendi-suggeritore');
    if (rs) rs.classList.toggle('nascosto', semplice() && ls('msa-g-suggeritore') !== 'no');
    disegnaElenco();
    firmaPunti = ''; tickPunti(true);
  }
  // spunte delle righe «Cosa fai» (per scheda del browser): aiutano a non perdere il segno, non cambiano lo stato
  window.addEventListener('msa:vista', function () { try { disegna(); } catch (e) { /* la guida resta com’era */ } });
  function spunteDi(p) { try { return JSON.parse(ss('msa-g-punti-' + E.codice + '-' + (p.id || p.titolo)) || '{}'); } catch (e) { return {}; } }
  function spunta(p, k, si) { var x = spunteDi(p); if (si) x[k] = 1; else delete x[k]; ss('msa-g-punti-' + E.codice + '-' + (p.id || p.titolo), JSON.stringify(x)); }

  // ── mappa delle tappe (es. ciclo CPM e budget): dove sei, a che cosa serve, che cosa porta alla tappa dopo ──
  function mappaHtml(m) {
    var t = m.tappe, i = m.attuale, cur = t[i];
    var elenco = '<ol class="msa-g-tappe">' + t.map(function (x, k) {
      return '<li class="' + (k < i ? 'fatta' : k === i ? 'qui' : '') + '"><b>' + esc(x.nome) + '</b>' + (k === i ? ' ← sei qui' : '') + '<br><small>' + esc(x.serve) + '</small></li>';
    }).join('') + '</ol>';
    if (i < 0) return '<div class="msa-g-mappa"><b>🗺️ La mappa: ' + t.length + ' tappe</b>' + elenco + '</div>';
    return '<div class="msa-g-mappa"><b>🗺️ Tappa ' + (i + 1) + ' di ' + t.length + ' · ' + esc(cur.nome) + '</b>' +
      '<p><b>A cosa serve:</b> ' + esc(cur.serve) + '</p><p><b>Che cosa ottieni:</b> ' + esc(cur.porta) + (t[i + 1] ? ' Poi: ' + esc(t[i + 1].nome) + '.' : '') + '</p>' +
      '<details><summary>Vedi tutta la mappa</summary>' + elenco + '</details></div>';
  }

  // ── saldi dei conti e appunti: per il bilancio e la chiusura non serve ricordare i valori a memoria ──
  var T = {aperto: ss('msa-g-tools') === '1', cerca: ss('msa-g-tools-cerca') || '', data: ss('msa-g-tools-data') || '', senzaChiusura: ss('msa-g-tools-sc') === '1'};
  var ultimoCampo = null;                       // ultima casella del laboratorio toccata: {riga, tipo}
  var GRUPPI = [['ATTIVO', 'Attività', 1], ['PASSIVO', 'Passività e patrimonio netto', -1], ['COSTO', 'Costi', 1], ['RICAVO', 'Ricavi', -1], ['RETTIFICA', 'Rettifiche di ricavi (sconti, resi, abbuoni): si sottraggono ai ricavi', -1], ['CHIUSURA', 'Conti di chiusura', 1], ['ALTRO', 'Altri conti', 1]];
  var euroIt = function (n) { return Number(n).toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
  function registrazioniVisibili(S) {
    var regs = quiz && quiz.visibili ? quiz.visibili(S) : (S.registrazioni || []);
    return regs;
  }
  function dataPredefinita(S, inQuizOra) {
    var q = inQuizOra && quiz.pendente(S);
    if (q && q.documento && q.documento.data) return String(q.documento.data).slice(0, 10);
    return registrazioniVisibili(S).reduce(function (m, r) { return r.data && r.data > m ? r.data : m; }, '').slice(0, 10);
  }
  function saldi(S, fino) {
    var piano = {}, out = {};
    (S.pianoDeiConti || []).forEach(function (c) { piano[String(c.codice)] = c; });
    registrazioniVisibili(S).forEach(function (r) {
      if (fino && r.data && r.data.slice(0, 10) > fino) return;
      if (T.senzaChiusura && r.chiusura) return;
      (r.righe || []).forEach(function (x) {
        var k = String(x.conto), v = Math.round(Number(x.importo || 0) * 100) * (x.dareAvere === 'DARE' ? 1 : -1);
        out[k] = (out[k] || 0) + v;
      });
    });
    return Object.keys(out).filter(function (k) { return out[k] !== 0; }).map(function (k) {
      var c = piano[k] || {};
      var rett = (c.tipo === 'RICAVO') && (k === '47' || k === '49');   // sconti, resi e abbuoni su vendite non sono ricavi: li riducono
      return {codice: k, nome: c.nome || c.descrizione || 'Conto ' + k, tipo: rett ? 'RETTIFICA' : (c.tipo || 'ALTRO'), saldo: out[k] / 100};
    }).sort(function (a, b) { return a.codice.localeCompare(b.codice, 'it', {numeric: true}); });
  }
  function tabellaSaldi(inQuizOra) {
    var S = stato(), fino = T.data || dataPredefinita(S, inQuizOra), elenco = saldi(S, fino);
    var f = T.cerca.toLocaleLowerCase('it').trim();
    var mostra = elenco.filter(function (c) { return !f || (c.codice + ' ' + c.nome).toLocaleLowerCase('it').indexOf(f) >= 0; });
    var tot = {}, h = '';
    elenco.forEach(function (c) { tot[c.tipo] = (tot[c.tipo] || 0) + c.saldo; });
    GRUPPI.forEach(function (g) {
      var righe = mostra.filter(function (c) { return (GRUPPI.some(function (x) { return x[0] === c.tipo; }) ? c.tipo : 'ALTRO') === g[0]; });
      if (!righe.length) return;
      h += '<tr class="msa-g-tgr"><th colspan="2">' + g[1] + '</th><th>' + euroIt(g[2] * (tot[g[0]] || 0)) + '</th></tr>';
      righe.forEach(function (c) {
        var lato = c.saldo > 0 ? 'D' : 'A';
        h += '<tr><td><button type="button" class="msa-g-ins-conto" data-v="' + esc(c.codice + ' · ' + c.nome) + '" title="Inserisci il conto nella casella del laboratorio (o copia)">' + esc(c.codice) + '</button></td>' +
          '<td>' + esc(c.nome) + '</td><td class="n"><button type="button" class="msa-g-ins-imp" data-v="' + euroIt(Math.abs(c.saldo)) + '" title="Inserisci l’importo nella casella del laboratorio (o copia)">' + euroIt(Math.abs(c.saldo)) + '</button> <small>' + lato + '</small></td></tr>';
      });
    });
    var costi = tot.COSTO || 0, ricavi = -((tot.RICAVO || 0) + (tot.RETTIFICA || 0));
    var dare = elenco.reduce(function (s, c) { return s + (c.saldo > 0 ? c.saldo : 0); }, 0), avere = elenco.reduce(function (s, c) { return s + (c.saldo < 0 ? -c.saldo : 0); }, 0);
    var riepilogo = '<div class="msa-g-riep">Costi <b>' + euroIt(costi) + '</b> · Ricavi <b>' + euroIt(ricavi) + '</b> · ' + (ricavi - costi >= 0 ? 'Utile' : 'Perdita') + ' <b>' + euroIt(Math.abs(ricavi - costi)) + '</b><br>' +
      'Totale saldi Dare <b>' + euroIt(dare) + '</b> · Avere <b>' + euroIt(avere) + '</b>' + (Math.abs(dare - avere) < 0.005 ? ' ✓ quadra' : ' ⚠️ non quadra') + '</div>';
    return riepilogo + (h ? '<table class="msa-g-saldi">' + h + '</table>' : '<p class="msa-g-nota">Nessun conto con saldo' + (f ? ' per «' + esc(T.cerca) + '»' : '') + ' fino al ' + esc(fino) + '.</p>');
  }
  function appunti() { var S = stato(); return ((S.msaAppunti || {})[E.codice]) || ''; }
  var timerAppunti = null;
  function salvaAppunti(testo) {
    var S = stato();
    S.msaAppunti = S.msaAppunti || {};
    S.msaAppunti[E.codice] = testo;
    clearTimeout(timerAppunti);
    timerAppunti = setTimeout(function () {
      if (typeof window.MSA_SALVA_STATO_CORRENTE === 'function') { try { window.MSA_SALVA_STATO_CORRENTE(); return; } catch (e) { /* ripiego */ } }
      scriviSeEsiste(S);
    }, 700);
  }
  function strumenti(inQuizOra) {
    // il contenuto si disegna solo quando la sezione è aperta: le caselle del laboratorio restano le uniche visibili
    return '<details class="msa-g-tools"' + (T.aperto ? ' open' : '') + '><summary>📒 Saldi dei conti e appunti</summary><div class="msa-g-tcorpo">' +
      (T.aperto ? contenutoStrumenti(inQuizOra) : '') + '</div></details>';
  }
  function contenutoStrumenti(inQuizOra) {
    var S = stato(), fino = T.data || dataPredefinita(S, inQuizOra);
    return '<p class="msa-g-nota">I saldi di tutti i conti alla data scelta, letti dal tuo libro giornale' + (inQuizOra ? ' (senza la scrittura che stai ricostruendo)' : '') + '. ' +
      (inQuizOra ? 'Clic su un codice o su un importo: va nell’ultima casella del laboratorio che hai toccato.' : 'Clic su un valore per copiarlo.') + '</p>' +
      '<div class="msa-g-tfiltri"><label>Fino al <input type="date" class="msa-g-tdata" value="' + esc(fino) + '"></label>' +
      '<label><input type="checkbox" class="msa-g-tsc"' + (T.senzaChiusura ? ' checked' : '') + '> senza chiusura</label></div>' +
      '<input type="search" class="msa-g-tcerca" placeholder="Cerca conto: codice o nome (es. 80, banca, ricavi)…" value="' + esc(T.cerca) + '">' +
      '<div class="msa-g-tsaldi">' + tabellaSaldi(inQuizOra) + '</div>' +
      '<label class="msa-g-tapp"><b>📝 I miei appunti</b> <small>(restano salvati con il tuo lavoro)</small><textarea class="msa-g-appunti" rows="6" placeholder="Es. totale costi 2026 = …; IRES …; da ricontrollare …">' + esc(appunti()) + '</textarea></label>';
  }
  function apriStrumenti(d) {
    var c = d.querySelector('.msa-g-tcorpo');
    if (d.open && c && !c.firstChild) c.innerHTML = contenutoStrumenti(!!inQuiz());
  }
  function aggiornaSaldi() { var d = corpo.querySelector('.msa-g-tsaldi'); if (d) d.innerHTML = tabellaSaldi(!!inQuiz()); }
  function ripristinaFuoco() { /* la casella scelta resta memorizzata come riga e tipo: niente da fare qui */ }
  function inserisci(valore, tipo) {
    var cella = ultimoCampo && ultimoCampo.tipo === tipo && corpo.querySelector('.msa-q-riga[data-riga="' + ultimoCampo.riga + '"] .msa-q-' + tipo);
    if (cella && !cella.disabled) {
      cella.value = valore;
      cella.dispatchEvent(new Event('change', {bubbles: true}));
      cella.classList.add('msa-g-riempito'); setTimeout(function () { cella.classList.remove('msa-g-riempito'); }, 900);
      return true;
    }
    try { navigator.clipboard.writeText(valore); } catch (er) { /* niente appunti */ }
    return false;
  }
  corpo.addEventListener('focusin', function (e) {
    var t = e.target, r = t.closest && t.closest('.msa-q-riga');
    if (r && (t.classList.contains('msa-q-conto') || t.classList.contains('msa-q-importo'))) ultimoCampo = {riga: r.getAttribute('data-riga'), tipo: t.classList.contains('msa-q-conto') ? 'conto' : 'importo'};
  });
  corpo.addEventListener('toggle', function (e) {
    if (e.target.classList && e.target.classList.contains('msa-g-tools')) { T.aperto = e.target.open; ss('msa-g-tools', T.aperto ? '1' : '0'); apriStrumenti(e.target); }
  }, true);
  corpo.addEventListener('input', function (e) {
    var t = e.target;
    if (t.classList.contains('msa-g-tcerca')) { T.cerca = t.value; ss('msa-g-tools-cerca', T.cerca); aggiornaSaldi(); }
    else if (t.classList.contains('msa-g-appunti')) salvaAppunti(t.value);
  });

  function vaiA(i, manuale) {
    i = Math.max(0, Math.min(N - 1, Number(i) || 0));
    if (i > pos) {
      // La verifica viene rifatta ORA, non ci fidiamo della spunta mostrata
      // in una sessione precedente né di un tasto "Avanti" disabilitato via DOM.
      var mancante = primoBlocco(i);
      if (mancante >= 0 || inQuiz()) {
        // Ridisegna PRIMA di inserire l'avviso: non farlo sparire.
        disegna();
        avvisoBlocco(mancante >= 0 ? mancante : pos);
        return false;
      }
    }
    if (avanzando) { clearTimeout(avanzando); avanzando = null; }
    pos = i;
    ss(POS, String(pos)); programmaProgresso(); disegna(); corpo.scrollTop = 0;
    return true;
  }

  function apri(si) {
    pannello.hidden = !si;
    bottone.hidden = si;
    bottone.setAttribute('aria-expanded', si ? 'true' : 'false');
    document.documentElement.classList.toggle('msa-guida-aperta', si);
    ls(guidata ? APERTA + '-' + E.codice : APERTA, si ? '1' : '0');
    if (si) disegna();
  }

  radice.querySelector('.msa-g-riprendi-suggeritore').addEventListener('click', function () {
    ls('msa-g-suggeritore', 'si');
    firmaPunti = '';
    ultimoPunto = '';
    soppressa = '';
    disegna();
    tickPunti(true);
    var label = radice.querySelector('.msa-g-salva-esito');
    label.textContent = 'Suggeritore riattivato. Apri il passo del budget per i campi evidenziati.';
  });
  radice.querySelector('.msa-g-salva-ora').addEventListener('click', function () {
    var button = this, label = radice.querySelector('.msa-g-salva-esito');
    button.disabled = true;
    label.textContent = 'Salvataggio in corso…';
    ss(POS, String(pos));
    var p = window.MSA_SALVA ? window.MSA_SALVA() : Promise.resolve();
    Promise.resolve(p).then(function () {
      return verificaProgresso();
    }).then(function () {
      // Il salvataggio contabile è normalmente automatico sul server: verifichiamo lo stato GET.
      if (!window.fetch || !C.progress_version) throw Error('Controlla la connessione e riprova.');
      return fetch('/api/stato/' + encodeURIComponent(((window.MSA_SYNC || {}).versione || C.progress_version)), {credentials:'same-origin',cache:'no-store'});
    }).then(function (r) {
      if (!r.ok) throw Error('Il server non ha confermato il salvataggio.');
      return r.json();
    }).then(function (data) {
      if (!data || !data.stato) throw Error('Lavoro non ancora presente sul server.');
      var remoto = JSON.parse(data.stato), locale = stato();
      var nRemoto = (remoto.registrazioni || []).length, nLocale = (locale.registrazioni || []).length;
      if (nRemoto < nLocale) throw Error('Salvataggio in attesa: ' + nRemoto + '/' + nLocale + ' scritture sul server.');
      if (JSON.stringify(remoto) !== JSON.stringify(locale)) {
        throw Error('Il server contiene una versione differente del lavoro. Riprova il salvataggio prima di uscire.');
      }
      label.textContent = '✓ Lavoro e passo guida verificati sul server (' + nRemoto + ' scritture). Puoi uscire.';
    }).catch(function (e) {
      label.textContent = '⚠ ' + e.message + ' Non chiudere senza verificare.';
    }).then(function () { button.disabled = false; });
  });
  bottone.addEventListener('click', function () { apri(true); });
  radice.querySelector('.msa-g-chiudi').addEventListener('click', function () { apri(false); });
  // Solo nei percorsi non obbligatori: riduce l'assistenza, non modifica verifiche o progressi.
  if (!guidata) {
    var autonomia = document.createElement('button');
    autonomia.type = 'button';
    autonomia.className = 'msa-g-autonomia';
    autonomia.textContent = 'Lavora senza pannello';
    autonomia.title = 'Riduci il tutor; puoi riaprirlo in qualsiasi momento';
    autonomia.style.cssText = 'padding:8px 12px;border:1px solid #aebfcd;border-radius:4px;background:white;color:#194b70;cursor:pointer';
    radice.querySelector('.msa-g-salva-bar').appendChild(autonomia);
    autonomia.addEventListener('click', function () {
      if (inQuiz()) return;
      apri(false);
      if (bolla) spegniPunti();
      bottone.focus();
    });
  }
  radice.querySelector('.msa-g-ind').addEventListener('click', function () { vaiA(pos - 1, true); });
  radice.querySelector('.msa-g-av').addEventListener('click', function () {
    if (this.getAttribute('data-mano') === '1' && !inQuiz()) { segnaAMano(PASSI[pos], true); stati = esiti(); }
    vaiA(pos + 1, true);
  });
  sel.addEventListener('change', function () {
    var precedente = pos, scelto = parseInt(sel.value, 10);
    if (!vaiA(scelto, true)) sel.value = String(precedente);
  });
  corpo.addEventListener('click', function (e) {
    var current = PASSI[pos], action = e.target.closest && e.target.closest('[data-w5v2-check]');
    if (E.codice === 'magazziniere-5-v2' && action && window.MSA_V2_SERVER) {
      e.preventDefault();
      window.MSA_V2_SERVER.verify(current, action.getAttribute('data-w5v2-check') === 'help').then(function () {
        stati = esiti();
        disegna();
      });
      return;
    }
    var t = e.target;
    if (t.dataset.rf42 && E.codice === 'dicembre-magazzino' && PASSI[pos].titolo === 'RF: porta il pallet in quarantena') {
      if (t.dataset.rf42 === 'rf') { var u = new URL(urlPasso(PASSI[pos])); u.searchParams.set('passo', PASSI[pos].titolo); ss(POS, String(pos)); location.assign(u.href); return; }
      var out = corpo.querySelector('.msa-rf42-esito');
      var S = stato(), wm = window.WM;
      var mov = (S.movimenti || []).filter(function(m){return String(m.tipo)==='344' && m.mat==='TR-STD' && Number(m.stock)===50 && m.data==='2026-12-13';});
      var ap = wm && typeof wm.aperti === 'function' ? wm.aperti().filter(function(x){return x.tipo==='BLOCCO' && x.mat==='TR-STD' && Number(x.qta)===50 && x.a==='Q-ZONE';}) : null;
      out.textContent = 'Movimenti 344 corrispondenti: ' + mov.length + '. ' + (ap === null ? 'Apri la pistola RF per controllare i compiti aperti.' : ap.length ? 'Compiti aperti verso Q-ZONE: ' + ap.map(function(x){return x.numero;}).join(', ') + '. Apri RF e seleziona il compito corretto.' : 'Nessun compito corrispondente aperto. Visualizza tutti i compiti per verificare se è confermato o annullato. Non ripetere il 344 e non azzerare.') + ' Nessun dato modificato.';
      return;
    }
    if (t.classList.contains('msa-g-vai-mancante')) { vaiAlMancante(t.getAttribute('data-i')); return; }
    if (t.classList.contains('msa-g-torna')) {
      if (!tornaAlRitorno()) avvisoBlocco(pos);
      return;
    }
    if (t.classList.contains('msa-g-vai-saldi')) {
      var d = corpo.querySelector('details.msa-g-tools');
      if (d) { d.open = true; T.aperto = true; ss('msa-g-tools', '1'); apriStrumenti(d); if (d.scrollIntoView) d.scrollIntoView({behavior: 'smooth', block: 'start'}); }
      return;
    }
    if (t.classList.contains('msa-g-ins-conto') || t.classList.contains('msa-g-ins-imp')) {
      var ok = inserisci(t.getAttribute('data-v'), t.classList.contains('msa-g-ins-conto') ? 'conto' : 'importo');
      t.classList.add('copiato'); t.setAttribute('data-esito', ok ? 'inserito' : 'copiato');
      setTimeout(function () { t.classList.remove('copiato'); }, 900);
      return;
    }
    if (inQuiz()) {
      if (quiz.click(t, corpo, stato(), salvaQuiz)) { disegna(); if (!inQuiz()) riprendi(); }
      return;
    }
    if (t.classList.contains('msa-g-vai')) {
      e.preventDefault(); e.stopPropagation();
      var indiceApri = Number(t.getAttribute('data-passo'));
      if (!Number.isInteger(indiceApri) || indiceApri !== pos) { disegna(); return; }
      vai(PASSI[indiceApri]);
    }
    else if (t.classList.contains('msa-g-mano')) {
      segnaAMano(PASSI[pos], true);
      stati = esiti();
      if ((guidata || E.codice === 'firenze-30' || E.codice === 'magazziniere-5') && pos < N - 1 && stati[pos] && !inQuiz()) {
        vaiA(pos + 1, true);
      } else disegna();
    }
    else if (t.classList.contains('msa-g-togli')) { segnaAMano(PASSI[pos], false); stati = esiti(); disegna(); }
    else if (t.classList.contains('msa-g-val')) {
      var testo = t.textContent;
      var ok = function () { t.classList.add('copiato'); setTimeout(function () { t.classList.remove('copiato'); }, 900); };
      try { navigator.clipboard.writeText(testo).then(ok, function () {}); } catch (er) { /* niente appunti */ }
    }
  });

  corpo.addEventListener('change', function (e) {
    var t = e.target;
    if (t.classList.contains('msa-g-spunta')) { spunta(PASSI[pos], t.getAttribute('data-k'), t.checked); var y = corpo.scrollTop; disegna(); corpo.scrollTop = y; return; }
    if (t.classList.contains('msa-g-tdata')) { T.data = t.value; ss('msa-g-tools-data', T.data); aggiornaSaldi(); return; }
    if (t.classList.contains('msa-g-tsc')) { T.senzaChiusura = t.checked; ss('msa-g-tools-sc', t.checked ? '1' : '0'); aggiornaSaldi(); return; }
    if (t.classList.contains('msa-g-appunti') || t.classList.contains('msa-g-tcerca')) return;
    if (inQuiz()) quiz.bozza(corpo, stato(), salvaQuiz);
  });
  function riprendi() {
    stati = esiti();
    if (guidata && stati[pos] && primoBlocco(pos, stati) < 0) {
      while (pos < N - 1 && stati[pos]) pos++;
      ss(POS, String(pos));
    }
    programmaProgresso();
    disegna();
  }
  window.addEventListener('msa:registrazioni-salvate', function () {
    if (!inQuiz()) return;
    apri(true);
    disegna();
    corpo.scrollTop = 0;
  });
  // Conferme, spunte di lettura e ripresa pagina usano la stessa verifica.
  // Non cambia pagina da solo: mostra il passo seguente e il relativo pulsante Apri.
  var avanzando = null;
  function aggiorna() {
    if (document.visibilityState === 'hidden') return;
    if (inQuiz()) { if (pannello.hidden) apri(true); return; }
    var prima = stati[pos], nuovi = esiti();
    var cambiato = nuovi.some(function (x, i) { return x !== stati[i]; });
    var revocati = PASSI.filter(function(p,i){return stati[i] && !nuovi[i] && E.codice==='dicembre-magazzino' && /^CO11N: dichiara .* (Taglio|Piegatura|Saldatura)$/.test(p.titolo);});
    revocati.forEach(function(p){['ok','clic','letto','salta'].forEach(function(nome){var m=memP(nome), pref=E.codice+'|'+(p.id||p.titolo)+'|';Object.keys(m).forEach(function(k){if(k.indexOf(pref)===0)delete m[k];});ss('msa-g-'+nome,JSON.stringify(m));});});
    stati = nuovi;
    if (!cambiato) {
      if (!pannello.hidden && faseGamma(PASSI[pos]) !== ultimaFaseGamma) disegna();
      return;
    }
    programmaProgresso();
    if (pannello.hidden) return;
    disegna();
    if (!prima && stati[pos] && ritornoAttivo() >= 0) { tornaAlRitorno(); return; }
    if (guidata && !prima && stati[pos] && pos < N - 1) {
      var prossimo = pos + 1;
      while (prossimo < N - 1 && stati[prossimo]) prossimo++;
      vaiA(prossimo, true);
      return;
    }
    if (!prima && stati[pos] && pos < N - 1 && !avanzando) {
      avanzando = setTimeout(function () { avanzando = null; var i = pos + 1; while (i < N - 1 && stati[i]) i++; vaiA(i, true); }, 1400);
    }
  }
  if (E.codice === 'magazziniere-5-v2')
    window.addEventListener('w5v2-state-loaded', function () { stati = esiti(); disegna(); });
  if (E.codice === 'magazziniere-5-v2')
    window.addEventListener('w5v2-phases-loaded', function () { disegna(); });
  setInterval(aggiorna, guidata ? 700 : 1500);
  if (guidata) {
    document.addEventListener('click', function (e) {
      if (!radice.contains(e.target)) setTimeout(aggiorna, 0);
    });
    document.addEventListener('submit', function () { setTimeout(aggiorna, 0); });
    window.addEventListener('storage', aggiorna);
  }

  apri(inQuiz() ? true : guidata ? ls(APERTA + '-' + E.codice) !== '0' : ls(APERTA) === '1');
  progB.textContent = stati.filter(Boolean).length + '/' + N;
  // Salva anche la posizione ritrovata dalla vecchia sessionStorage al primo accesso.
  programmaProgresso();

  // ══ GUIDA PUNTO PER PUNTO ══
  // Un passo può avere p.punti: elenco ordinato dei punti in cui l'allievo deve scrivere, scegliere o premere.
  // Ogni punto: {t:'campo'|'scelta'|'pulsante'|'leggi', sel:'selettore CSS nella pagina', valore:'cosa scrivere/scegliere',
  //   nome:'come si chiama il campo', serve:'a cosa serve', fatto:function(h,el){…} (facoltativo, legge lo stato), ctx:function(){…} (il campo vale solo se…)}.
  // Il PRIMO punto non ancora fatto fa «brillare» il bordo del campo reale, con un fumetto («Scrivi 36000 — serve a…») e il riquadro «Ora tocca a te» nel pannello.
  var firmaPunti = '', ultimoPunto = '', bolla = document.createElement('div');
  // Suggeritore giallo: acceso di default; chi non ne ha bisogno lo spegne (resta spento finché non lo riaccende).
  var SUGG = 'msa-g-suggeritore', suggSpento = function () { return ls(SUGG) === 'no'; };
  // La nuvoletta RESTA accanto alla casella che brilla anche mentre l'allievo scrive (non la copre: si sposta sopra,
  // sotto o di lato). Quella del punto successivo arriva dopo un attimo, il tempo che la pagina scorra sul nuovo punto.
  var rivedereScorrimento = null, ultimoScorrimentoUtente = 0;
  ['wheel', 'touchmove', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function (e) { if (!(e.target && radice.contains(e.target))) ultimoScorrimentoUtente = Date.now(); }, {passive: true, capture: true});
  });
  var mostraDopo = 0, chiaveCorrente = '', soppressa = '';   // soppressa: non più usata per nascondere, resta per compatibilità
  function nascondiBolla() { if (tickPunti.el) posizionaBolla(tickPunti.el); }   // compatibilità: ora la si riposiziona soltanto
  // Contenuto della nuvoletta = COPIA del suggeritore «Ora tocca a te» del pannello, con in testa che cosa stiamo facendo.
  function cortoB(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; t = t.slice(0, n - 1); return t.replace(/\s+\S*$/, '') + '…'; }

  // ── SCHEDA DEL PASSO, sempre nello stesso ordine: 1) SEI QUI E FARAI QUESTO · 2) COMPILA QUESTI PUNTI CON QUESTI DATI · 3) IL TUO RISULTATO SARÀ ──
  function schedaPasso(p, fatto, nascosto) {
    var fai = p.fai || [], righe = '', att = [];
    fai.forEach(function (f) {
      if (f && f.fai) {
        if (/^ATTENZIONE$/i.test(String(f.dove || '').trim())) { att.push(f.fai); return; }
        righe += '<li><small>' + esc(f.dove || '') + '</small><b>' + esc(f.fai) + '</b>' + (f.valore ? '<code>' + esc(f.valore) + '</code>' : '') + '</li>';
      } else if (Array.isArray(f)) righe += '<li><small>' + esc(f[0] || '') + '</small><b>' + esc(f.slice(1).join(': ')) + '</b></li>';
      else if (f) righe += '<li><b>' + esc(f) + '</b></li>';
    });
    var interattiva = fai.length && !(p.punti && p.punti.length);   // qui sotto c'è già la lista con le spunte
    if (interattiva) righe = '';
    else if (!righe && p.campi && p.campi.length) righe = p.campi.map(function (c) { return '<li><small>' + esc(c[0]) + '</small><code>' + esc(c[1]) + '</code></li>'; }).join('');
    (p.punti || []).forEach(function (d) { if (d.dove === 'ATTENZIONE' && d.nome && att.indexOf(d.nome) < 0) att.push(d.nome); });
    var grande = p.grande && !(semplice() && GENERICO.test(p.grande)) ? p.grande : '';
    if (!righe && !interattiva && !p.percorso && !p.attesa && !att.length && !grande && !p.reale && !p.scena) return '';
    var h = '<div class="msa-scheda">';
    // 1 · dove sei e che cosa farai
    h += '<div class="msa-sc msa-sc-dove"><h4><i>1</i> SEI QUI E FARAI QUESTO</h4>' +
      '<p class="msa-sc-pos">Passo ' + (pos + 1) + ' di ' + N + (p.g ? ' · ' + esc(String(p.g).replace(/^\d+\s*·\s*/, '')) : '') + '</p>' +
      '<p class="msa-sc-tit">' + esc(p.titolo || '') + '</p>' +
      // «Dicembre in magazzino»: SEI IN … ORA STAI FACENDO … (contiene già il «grande», con da dove arrivi e che cosa viene dopo)
      (p.scena ? '<p class="msa-sc-scena" style="background:#e8f4ff;border-left:4px solid #1f6fb2;padding:6px 8px;border-radius:4px">🏭 ' + esc(p.scena) + '</p>' : grande ? '<p>' + esc(grande) + '</p>' : '') +
      (p.reale ? '<p class="msa-sc-perche"><b>Perché:</b> ' + esc(p.reale) + '</p>' : '') +
      (p.percorso ? '<p class="msa-sc-via">📍 <b>Dove:</b> ' + esc(p.percorso) + '</p>' : '') + '</div>';
    // 2 · compila questi punti con questi dati
    if (righe) h += '<div class="msa-sc msa-sc-fai"><h4><i>2</i> COMPILA QUESTI PUNTI CON QUESTI DATI</h4><ol>' + righe + '</ol>' +
      (att.length ? '<div class="msa-sc-att"><b>⚠️ ATTENZIONE</b><ul>' + att.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>' : '') + '</div>';
    else if (interattiva) h += '<div class="msa-sc msa-sc-fai"><h4><i>2</i> COMPILA QUESTI PUNTI CON QUESTI DATI</h4><p>Li trovi qui sotto, uno per uno, con le caselle da spuntare.</p>' +
      (att.length ? '<div class="msa-sc-att"><b>⚠️ ATTENZIONE</b><ul>' + att.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>' : '') + '</div>';
    else if (att.length) h += '<div class="msa-sc msa-sc-fai"><h4><i>2</i> ATTENZIONE</h4><ul>' + att.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>';
    // 3 · il tuo risultato sarà
    var vedi = (p.vedi && p.vedi.length ? p.vedi : []).filter(function (v) { return v && v !== p.attesa; });
    if (!nascosto && (p.attesa || vedi.length)) h += '<div class="msa-sc msa-sc-ris"><h4><i>3</i> IL TUO RISULTATO SARÀ IL SEGUENTE</h4>' + (p.attesa ? '<p>' + esc(p.attesa) + '</p>' : '') +
      (vedi.length ? '<p class="msa-sc-controlla"><b>Controlla di vedere:</b></p><ul>' + vedi.map(function (v) { return '<li>✔ ' + esc(v) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
    h += '</div>';
    return fatto ? '<details class="msa-scheda-box"><summary>📋 Scheda del passo (già fatto)</summary>' + h + '</details>' : h;
  }
  function bollaApri(p) {
    return '<div class="msa-gb-dove">📌 COSA STIAMO FACENDO · Passo ' + (pos + 1) + ' di ' + N + ' · ' + esc(cortoB(p.titolo || '', 60)) + '</div>' +
      '<div class="msa-gb-fai">🎯 Premi <b>«Apri ➜»</b>: questo passo si fa in un’altra schermata</div>' +
      '<div class="msa-gb-serve">🔘 Ti porta in: ' + esc(cortoB(p.percorso || '', 90)) + '</div>';
  }
  function bollaApriLunga(p) {
    var stiamo = p.grande && !GENERICO.test(p.grande) ? p.grande : (p.perche || p.attesa || '');
    return '<div class="msa-gb-stiamo"><span>📌 COSA STIAMO FACENDO · PASSO ' + (pos + 1) + ' DI ' + N + '</span><b>' + esc(p.titolo || '') + '</b>' +
      (stiamo ? '<em>' + esc(cortoB(stiamo, 220)) + '</em>' : '') + '</div>' +
      (p.reale ? '<div class="msa-gb-reale"><span>💡 PERCHÉ LO FACCIAMO</span>' + esc(p.reale) + '</div>' : '') +
      '<div class="msa-gb-ora"><div class="msa-g-ora-t">🔘 A CHE COSA SERVE «APRI ➜»</div><div class="msa-g-ora-serve">Ti porta nella schermata dove si fa questo passo: <b>' + esc(p.percorso || '') + '</b></div>' +
      '<div class="msa-g-ora-t" style="margin-top:6px">🎯 ORA TOCCA A TE</div><div class="msa-g-ora-serve">Il passo ' + (pos + 1) + ' non si fa in questa pagina ma in un’altra schermata (quello che vedi qui è già a posto): premi <b>«Apri ➜»</b>, poi la casella da usare comincerà a brillare.</div></div>';
  }
  // Nuvoletta CORTA accanto alla casella: dove siamo, che cosa fare (con il valore), a che cosa serve. Tre righe:
  // le spiegazioni lunghe restano nel pannello, così la nuvoletta non copre la pagina.
  function bollaCorta(p, d, el) {
    var et = d.etichetta || d.nome || '', sel = el && el.tagName === 'SELECT', az;
    if (d.t === 'pulsante') az = '🖱️ Premi <b>«' + esc((el && (el.textContent || el.value) || d.nome || '').trim().slice(0, 50)) + '»</b>';
    else if (d.t === 'leggi') az = '👀 ' + esc(cortoB(d.nome || et, 90));
    else {
      var v = d.testo !== undefined && d.testo !== '' ? d.testo : (d.valore !== undefined ? vis(d) : '');
      az = (sel || d.testo ? '👆 Scegli' : '✍️ Scrivi') + (v !== '' ? ' <code class="msa-gb-val">' + esc(cortoB(v, 60)) + '</code>' : '') + (et ? ' in «' + esc(cortoB(et, 40)) + '»' : '');
    }
    var serve = String(d.serve || '').replace(/^📍.*$/, '').trim();
    if (!serve || serve === et || /^Scrivi nel campo|^Scegli nel campo/.test(serve)) serve = '';
    return '<div class="msa-gb-dove">📌 COSA STIAMO FACENDO · Passo ' + (pos + 1) + ' di ' + N + ' · ' + esc(cortoB(p.titolo || '', 60)) + '</div>' +
      (p.scenaBreve ? '<div class="msa-gb-scena" style="font-size:12px;color:#0d4a7a;margin:2px 0 4px">🏭 ' + esc(cortoB(p.scenaBreve, 150)) + '</div>' : '') +
      '<div class="msa-gb-fai">🎯 ORA TOCCA A TE · ' + az + '</div>' +
      (serve ? '<div class="msa-gb-serve">🔘 ' + esc(cortoB(serve, 120)) + '</div>' : '');
  }
  function contenutoBolla(p, box) {
    var stiamo = p.grande && !GENERICO.test(p.grande) ? p.grande : (p.perche || p.attesa || '');
    var h = '<div class="msa-gb-stiamo"><span>📌 COSA STIAMO FACENDO · PASSO ' + (pos + 1) + ' DI ' + N + '</span><b>' + esc(p.titolo || '') + '</b>' +
      (stiamo ? '<em>' + esc(cortoB(stiamo, 260)) + '</em>' : '') + '</div>' +
      (p.reale ? '<div class="msa-gb-reale"><span>💡 PERCHÉ LO FACCIAMO</span>' + esc(p.reale) + '</div>' : '');
    if (box) {
      var cl = box.cloneNode(true);
      [].forEach.call(cl.querySelectorAll('.msa-g-sugg-off,details,.msa-g-letto,.msa-g-salta'), function (x) { x.parentNode.removeChild(x); });
      [].forEach.call(cl.querySelectorAll('button'), function (b) {   // nella nuvoletta i pulsanti non servono: il valore diventa testo evidenziato
        var s = document.createElement('code'); s.className = 'msa-gb-val'; s.textContent = b.textContent; b.parentNode.replaceChild(s, b);
      });
      [].forEach.call(cl.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
      h += '<div class="msa-gb-ora">' + cl.innerHTML + '</div>';
    }
    return h;
  }
  bolla.id = 'msa-g-bolla'; bolla.hidden = true; (document.body || document.documentElement).appendChild(bolla);
  var salta = {}, clic = {};
  function chiaveP(p, k) { return E.codice + '|' + (p.id || p.titolo) + '|' + k; }
  function memP(nome) { try { return JSON.parse(ss('msa-g-' + nome) || '{}'); } catch (e) { return {}; } }
  function segnaP(nome, key) { var m = memP(nome); m[key] = 1; ss('msa-g-' + nome, JSON.stringify(m)); }
  function numeroP(v) {
    var t = String(v == null ? '' : v).trim().replace(/\s/g, ''); if (!t) return null;
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(',', '.');
    var n = Number(t); return isFinite(n) ? n : null;
  }
  function ugualeP(a, b) { var x = numeroP(a), y = numeroP(b); if (x !== null && y !== null) return Math.abs(x - y) < 1e-9; return String(a).trim().replace(/\s+/g, ' ').toLowerCase() === String(b).trim().replace(/\s+/g, ' ').toLowerCase(); }
  function trovaP(sel) {
    var els; try { els = document.querySelectorAll(sel); } catch (e) { return null; }
    for (var i = 0; i < els.length; i++) if (visibileP(els[i]) && els[i].getBoundingClientRect) return els[i];
    return null;
  }
  // ── punti «auto» (scritti come testo: casella «X», Premi «Y»): la casella e il pulsante si trovano per NOME nella pagina ──
  function normT(s) { return String(s == null ? '' : s).toLowerCase().replace(/[«»"“”…:.()·,;'’‘]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function visibileP(el) { return !!el && !radice.contains(el) && !!(el.offsetWidth || el.offsetHeight || (el.getClientRects && el.getClientRects().length)); }
  // il campo sta nel riquadro indicato? Titolo uguale, contenuto, oppure metà delle parole con la stessa radice
  // («Paga il canone» ≈ «Canoni, risconto e riscatto»)
  function titoloSimile(h, n) {
    if (!h || !n) return 0;
    if (h.indexOf(n) >= 0 || (n.indexOf(h) >= 0 && h.length > 5)) return 2;
    var w = n.split(' ').filter(function (x) { return x.length > 3; }), hw = h.split(' ');
    var colpi = w.filter(function (x) { return hw.some(function (y) { return y.slice(0, 5) === x.slice(0, 5); }); }).length;
    return w.length && colpi * 2 >= w.length ? 1 : 0;
  }
  function titoloRiquadro(el) {
    var c = el.closest && el.closest('.lab-card,section,fieldset'), t = c && c.querySelector('h2,h3,legend,header');
    return t ? normT(t.textContent) : '';
  }
  function nelRiquadro(el, r) { return r && el.closest && titoloSimile(titoloRiquadro(el), normT(r)) ? 1 : 0; }
  function primarioDi(contenitore) {
    var bs = [].filter.call(contenitore.querySelectorAll('button[data-azione]'), function(b) { return visibileP(b) && !b.disabled && b.getAttribute('aria-disabled') !== 'true'; });
    return bs.filter(function (b) { return !/\b(sec|rosso)\b/.test(b.className); })[0] || bs[0] || null;
  }
  // 3 = uguale · 2 = inizia uguale · 1 = contiene, oppure contiene tutte le parole («Ritenuta %» → «Ritenuta d'acconto %»)
  function somiglia(t, n, min) {
    if (t === n) return 3;
    if (t.indexOf(n) === 0 || (n.indexOf(t) === 0 && t.length >= min)) return 2;
    if (t.indexOf(n) >= 0) return 1;
    var parole = n.split(' ').filter(function (w) { return w.length > 1 || /\W/.test(w); });
    return parole.length > 1 && parole.every(function (w) { return (' ' + t + ' ').indexOf(' ' + w + ' ') >= 0; }) ? 1 : 0;
  }
  function trovaTesto(d, k, passo) {
    var best = null, score = 0, ip = passo ? PASSI.indexOf(passo) : pos; if (ip < 0) ip = pos;
    if (d.modulo && d.fine) {
      // 1) un pulsante che si chiama come l'ultima voce del percorso («Paga la rata», «Versa con F24 (1040)»)
      var nf = normT(d.fine);
      [].forEach.call(document.querySelectorAll('button[data-azione]'), function (b) {
        if (!visibileP(b)) return;
        var t = normT(b.textContent), s = t === nf ? 3 : (t.indexOf(nf) === 0 || (nf.indexOf(t) === 0 && t.length >= 6)) ? 2 : 0;
        if (s > score) { score = s; best = b; }
      });
      if (best) d.nome = String(best.textContent || '').replace(/\s+/g, ' ').trim();
    }
    if (d.modulo && !best && d.fine) {
      // 2) il pulsante principale del riquadro che ha per titolo l'ultima voce del percorso («Sconto in banca»)
      var nt = normT(d.fine), migliore = 0;
      [].forEach.call(document.querySelectorAll('.lab-card'), function (c) {
        var b = primarioDi(c); if (!b) return;
        var sc = titoloSimile(titoloRiquadro(b), nt);
        if (sc > migliore) { migliore = sc; best = b; }
      });
      if (best) d.nome = String(best.textContent || '').replace(/\s+/g, ' ').trim();
    }
    if (d.modulo && !best) {
      // 3) il pulsante di registrazione del riquadro in cui stanno le caselle del passo (il primo non secondario)
      var pp = passo || PASSI[pos], mod = null;
      for (var j = pp.punti.length - 1; j >= 0 && !mod; j--) {
        var q = pp.punti[j]; if (q === d || !q.etichetta) continue;
        var e = (q.sel && trovaP(q.sel)) || trovaTesto(q, j, pp);
        mod = e && e.closest ? e.closest('.lab-mod') : null;
      }
      if (mod) {
        best = primarioDi(mod);
        if (best) d.nome = String(best.textContent || '').replace(/\s+/g, ' ').trim();
      }
    } else if (!d.modulo && d.t === 'pulsante') {
      var nb = normT(d.bottone); if (!nb) return null;
      var corto = nb.slice(0, 24);
      [].forEach.call(document.querySelectorAll('button,input[type=button],input[type=submit],a.lab-btn,a.lab-bd'), function (b) {
        if (!visibileP(b)) return;
        var t = normT(b.textContent || b.value); if (!t) return;
        var s = t === nb ? 3 : (t.indexOf(corto) === 0 || (nb.indexOf(t) === 0 && t.length >= 6)) ? 2 : t.indexOf(nb) >= 0 ? 1 : 0;
        if (s) { s += nelRiquadro(b, d.riquadro); if (s > score) { score = s; best = b; } }
      });
    } else if (!d.modulo) {
      var ne = normT(d.etichetta); if (!ne) return null;
      [].forEach.call(document.querySelectorAll('label'), function (l) {
        var c = l.querySelector('input,select,textarea'); if (!visibileP(c)) return;
        // una casella già assegnata a un ALTRO punto dello stesso passo non si riusa: «Ore» non deve finire
        // in «Ore di attrezzaggio» se «Attrezzaggio» l'ha già presa (deve andare in «Ore di lavorazione»)
        var gia = c.getAttribute('data-msa-g'), mio = E.codice + '-' + ip + '-';
        if (gia && gia.indexOf(mio) === 0 && gia !== mio + k) return;
        var sp = l.querySelector('span'), t = normT(sp ? sp.textContent : l.textContent); if (!t) return;
        var s = somiglia(t, ne, 4);
        if (s) { s += nelRiquadro(c, d.riquadro); if (s > score) { score = s; best = c; } }
      });
      if (!best && /Riga\s+\d+/i.test(d.dove || '')) {
        // caselle in tabella (es. le posizioni della prima nota FB50): colonna dal titolo, riga da «Riga n» del passo
        var rn = /Riga\s+(\d+)/i.exec(d.dove || '');
        [].forEach.call(document.querySelectorAll('table'), function (tb) {
          if (!visibileP(tb)) return;
          var col = -1, sc = 0;
          [].forEach.call(tb.querySelectorAll('thead th'), function (th, i) { var x = somiglia(normT(th.textContent), ne, 4); if (x > sc) { sc = x; col = i; } });
          if (col < 0) return;
          var righe = [].filter.call(tb.querySelectorAll('tbody tr'), function (r) { return r.cells.length > col; });
          var riga = righe[rn ? +rn[1] - 1 : 0]; if (!riga) return;
          var c = riga.cells[col].querySelector('input,select,textarea'); if (!visibileP(c)) return;
          var s2 = sc + nelRiquadro(c, d.riquadro); if (s2 > score) { score = s2; best = c; }
        });
      }
    }
    if (best) { var id = E.codice + '-' + ip + '-' + k; best.setAttribute('data-msa-g', id); d.sel = '[data-msa-g="' + id + '"]'; }
    return best;
  }
  function elementoP(d, k) {
    if (d.sel) { var e = trovaP(d.sel); if (e && (!d.auto || visibileP(e))) return e; if (!d.auto) return null; }
    return d.auto && (d.etichetta || d.bottone || d.modulo) ? trovaTesto(d, k) : null;
  }
  function valoreOkP(el, d) {
    var cerca = [d.testo, d.valore].filter(function (x) { return x !== undefined && x !== ''; });
    if (el.tagName === 'SELECT') {
      var o = el.options[el.selectedIndex], txt = normT(o ? o.text : ''), val = normT(el.value);
      return cerca.some(function (c) {
        var n = normT(vis({valore: c})), primo = n.split(' ')[0];
        return val === n || txt === n || txt.indexOf(n) === 0 || (n.indexOf(txt) === 0 && txt.length > 2) || val === primo || txt.split(' ')[0] === primo;
      });
    }
    if (d.libero) return String(el.value || '').trim() !== '';
    if (el.type === 'checkbox' || d.valore === undefined) return false;
    if (d.descrittivo && /^vuoto/i.test(d.valore) && el.value === '') return true;
    return ugualeP(el.value, d.valore) || ugualeP(el.value, vis(d));
  }
  function fattoP(p, d, k, el, h) {
    var key = chiaveP(p, k);
    // Punti che dipendono dal documento salvato o da un identificativo esatto.
    // I vecchi clic/spunte di una precedente guida non possono completarli.
    if (d.statoObbligatorio) {
      try { return typeof d.fatto === 'function' && !!d.fatto(h, el); }
      catch (e) { return false; }
    }
    // Una conferma CO11N stornata non può conservare i vecchi clic del tutor.
    if (E.codice === 'dicembre-magazzino' && /^CO11N: dichiara .* (Taglio|Piegatura|Saldatura)$/.test(p.titolo) && !stati[pos]) {
      if (d.t === 'pulsante') return false;
      if (d.t === 'campo' || d.t === 'scelta') return !!el && valoreOkP(el,d);
    }
    if (d.auto) {
      if (stati[pos] || memP('letto')[key]) return true;
      if (d.soloSeManca) { var tb = document.querySelector('select.fi-conto'); tb = tb && tb.closest('tbody'); if (tb && tb.querySelectorAll('tr').length >= d.soloSeManca) return true; }
      if (d.t === 'leggi' || !el) return false;
      if (d.t === 'pulsante') return !!memP('clic')[key];
      return valoreOkP(el, d);
    }
    if (!p.cpmVerificato && memP('salta')[key]) return true;
    if (d.finale && stati[pos]) return true;
    if (d.fatto) { try { if (d.fatto(h, el)) return true; } catch (e) { /* stato non pronto */ } }
    // Per il CPM un pulsante NON equivale a un salvataggio. Il suo esito
    // deve essere verificato sul modello di calcolo persistito.
    if (p.cpmVerificato && d.t === 'pulsante') return false;
    if (d.solo === 'stato' || (p.cpmVerificato && d.richiedeSalvataggio)) return false;
    if (d.verificaValore) return !!el && ugualeP(el.value, d.valore) && !!memP('letto')[key];
    if (d.t === 'leggi' || d.controlla) return !!memP('letto')[key];   // controlla: la casella può contenere già il valore giusto, lo conferma l'allievo
    if (!el) return false;
    if (d.ctx) { try { if (!d.ctx()) return false; } catch (e) { return false; } }
    if (d.t === 'campo' || d.t === 'scelta') return d.valore !== undefined && ugualeP(el.value, d.valore);
    return !!memP('clic')[key];
  }
  function vis(d) { if (d.mostra !== undefined) return d.mostra; var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d.valore)); return m ? m[3] + '/' + m[2] + '/' + m[1] : d.valore; }
  function tipoLabel(d) { if (d.auto && d.t === 'campo') return d.testo || d.tipoEl === 'SELECT' ? '👆 Scegli' : '✍️ Scrivi'; if (d.auto && d.t === 'leggi') return '👉'; return d.t === 'campo' ? '✍️ Scrivi' : d.t === 'scelta' ? '👆 Scegli' : d.t === 'pulsante' ? '🖱️ Premi' : '👀 Leggi'; }
  // ── Laboratorio di ragioneria («Ricostruisci la scrittura»): brilla la prossima casella da compilare, con la
  // nuvoletta che spiega a che cosa serve. Non suggerisce MAI conti, sezioni o importi: è la prova dell'allievo.
  function tickQuiz() {
    var sec = corpo.querySelector('.msa-ragioneria'), S = stato(), q = quiz && quiz.pendente(S);
    if (!sec || !q || pannello.hidden || suggSpento()) { spegniPunti(); return; }
    var gruppi = {}; ((q.documento || {}).righe || []).forEach(function (r) { gruppi[r.conto + '|' + r.dareAvere] = 1; });
    var minimo = Math.max(1, Object.keys(gruppi).length), el = null, nome = '', serve = '', ora = '';
    var cont = sec.querySelector('.msa-q-continua'), ver = sec.querySelector('.msa-q-verifica'), aiuto = sec.querySelector('.msa-q-aiuto');
    if (cont) {
      el = cont; nome = cont.textContent.trim(); serve = 'Chiude questa prova (il risultato resta nel registro del docente) e ti riporta all’esercizio.';
      ora = 'Confronta la tua scrittura con quella del giornale, poi premi «' + nome + '».';
    } else {
      var righe = sec.querySelectorAll('.msa-q-riga');
      for (var i = 0; i < righe.length && !el; i++) {
        var r = righe[i], co = r.querySelector('.msa-q-conto'), se = r.querySelector('.msa-q-sezione'), im = r.querySelector('.msa-q-importo');
        if (!co || !se || !im || co.disabled) continue;
        if (!co.value.trim() && !se.value && !im.value.trim() && i >= minimo) continue;   // le righe in più si lasciano vuote
        var n = 'Riga ' + (i + 1);
        if (!co.value.trim()) { el = co; nome = n + ' · Conto'; serve = 'Qui scegli il conto movimentato: scrivi il codice o una parola della descrizione e scegli dall’elenco del piano dei conti.'; ora = 'Pensa all’operazione appena fatta: quale conto si muove? Cercalo e sceglilo.'; }
        else if (!se.value) { el = se; nome = n + ' · Sezione'; serve = 'Dice se il conto si scrive in DARE (a sinistra) o in AVERE (a destra) del mastro.'; ora = 'Scegli Dare o Avere per questo conto.'; }
        else if (!im.value.trim()) { el = im; nome = n + ' · Importo €'; serve = 'L’importo in euro che entra nel conto in quella sezione (con la virgola per i centesimi).'; ora = 'Scrivi l’importo di questa riga.'; }
      }
      if (!el && ver) {
        el = ver; nome = 'Verifica la mia scrittura'; serve = 'Controlla conti, sezioni e importi rispetto alla scrittura vera del giornale e ti segna le righe sbagliate.';
        ora = sec.querySelector('.msa-q-errore') ? 'Correggi le righe segnate in rosso, poi premi di nuovo «Verifica la mia scrittura».' + (aiuto ? ' Se proprio non ci riesci, c’è «Mostra soluzione (con aiuto)».' : '') : 'Hai compilato le righe: premi «Verifica la mia scrittura».';
      }
    }
    var vecchi = document.querySelectorAll('.msa-g-brilla');
    for (var j = 0; j < vecchi.length; j++) if (vecchi[j] !== el) vecchi[j].classList.remove('msa-g-brilla');
    if (!el) { bolla.hidden = true; return; }
    el.classList.add('msa-g-brilla');
    var d = q.documento || {};
    var htmlQ = '<div class="msa-gb-dove">📌 Ricostruisci la scrittura · doc. ' + esc(d.numero || d.id || '') + '</div>' +
      '<div class="msa-gb-fai">🎯 ' + esc(ora) + '</div>' +
      '<div class="msa-gb-serve">🔘 «' + esc(nome) + '»: ' + esc(serve) + '</div>';
    if (htmlQ !== bolla.getAttribute('data-firma')) { bolla.innerHTML = htmlQ; bolla.setAttribute('data-firma', htmlQ); }
    bolla.hidden = false; posizionaBolla(el);
    tickPunti.el = null;
  }
  function spegniPunti() {
    var a = document.querySelectorAll('.msa-g-brilla'); for (var i = 0; i < a.length; i++) a[i].classList.remove('msa-g-brilla');
    bolla.hidden = true; ultimoPunto = '';
  }
  // Posizione della nuvoletta: sotto la casella, altrimenti sopra, altrimenti a destra o a sinistra: MAI sopra la casella che brilla
  // e mai sotto il pannello della guida. Se proprio non c'è spazio va in basso nello schermo.
  // Ragioneria/Firenze: la nuvoletta è una copia del suggerimento laterale.
  // Se non c'è spazio senza coprire un testo o un esito, resta il bordo luminoso
  // e il suggerimento nel pannello. Non cambia la guida dei corsi di magazzino.
  function evitaTestoBolla(el) {
    if (!/^(dicembre-wms|ragioneria-wms|ragioneria-wms-chiusura|guidato-dic-2026|s4-integrato|completo-formas|riconciliazione-mastrini|servizi-amministrazione|varianti-amministrazione)$/.test(E.codice)) return;
    var b = bolla.getBoundingClientRect(), r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    if (!b.width || !b.height) return;
    // Ostacoli DURI (mai coperti): la casella che brilla, i messaggi del tutor/esiti, il pannello della guida.
    // Ostacoli MORBIDI (da coprire il meno possibile): testi, etichette e tabelle della pagina.
    // Prima la nuvoletta spariva se non trovava un posto del tutto vuoto: sulle schermate fitte del gestionale
    // (ragioneria, Firenze, S4) non c'era quasi mai, e l'allieva restava senza «che cosa faccio adesso».
    var duri = [r], morbidi = [];
    if (!pannello.hidden) duri.push(pannello.getBoundingClientRect());
    var vis = function (q) { return q.width && q.height && q.right > 0 && q.bottom > 0 && q.left < W && q.top < H; };
    [].forEach.call(document.querySelectorAll('.lab-esito, .msa-cs-box, .msa-g-esito'), function (x) {
      if (!x.textContent.trim() || radice.contains(x)) return;
      var q = x.getBoundingClientRect(); if (vis(q)) duri.push(q);
    });
    // Il testo della scheda su cui l'allieva sta lavorando (data, documento, «che cosa succede», etichette) va letto:
    // non si copre mai. Il resto della pagina (schede già fatte o ancora chiuse) si copre il meno possibile.
    var scheda = el.closest ? el.closest('.lab-card') : null;
    [].forEach.call(document.querySelectorAll('#lab p, #lab h1, #lab h2, #lab h3, #lab label, #lab table, #lab .var-doc'), function (x) {
      if (!x.textContent.trim() || !visibileP(x)) return;
      var q = x.getBoundingClientRect(); if (!vis(q)) return;
      if (scheda && scheda.contains(x)) duri.push(q);
      else morbidi.push({q: q, peso: x.tagName === 'TABLE' ? 1 : 6});
    });
    var inter = function (x, y, q) {   // 4 px di respiro attorno a ogni ostacolo
      var w = Math.min(x + b.width, q.right + 4) - Math.max(x, q.left - 4), h = Math.min(y + b.height, q.bottom + 4) - Math.max(y, q.top - 4);
      return w > 0 && h > 0 ? w * h : 0;
    };
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var pr = pannello.hidden ? null : pannello.getBoundingClientRect();
    // Sul telefono il pannello è un foglio in basso largo quanto lo schermo: la nuvoletta usa tutta la larghezza sopra di lui.
    var limiteX = (pr && pr.left > 60 ? Math.min(W, pr.left) : W) - b.width - 8;
    function costo(x, y) {
      if (x < 8 || y < 8 || x > limiteX || y + b.height > H - 8) return Infinity;
      for (var n = 0; n < duri.length; n++) if (inter(x, y, duri[n])) return Infinity;
      var c = 0; for (var m = 0; m < morbidi.length; m++) c += morbidi[m].peso * inter(x, y, morbidi[m].q);
      var dx = Math.max(0, x - cx, cx - (x + b.width)), dy = Math.max(0, y - cy, cy - (y + b.height));
      return c + 40 * Math.sqrt(dx * dx + dy * dy);   // a parità di copertura, vicino alla casella
    }
    if (costo(b.left, b.top) === 0) return;
    var best = null, bc = Infinity, passo = 16;
    var x = Math.max(8, Math.min(r.left, limiteX)), y = Math.max(8, Math.min(r.top, H - b.height - 8));
    var cand = [[x, r.top - b.height - 12, 'sopra'], [x, r.bottom + 12, 'sotto'], [r.right + 12, y, 'destra'], [r.left - b.width - 12, y, 'sinistra']];
    for (var gy = 8; gy + b.height <= H - 8; gy += passo) for (var gx = 8; gx <= limiteX; gx += passo) cand.push([gx, gy, '']);
    cand.forEach(function (a) { var c = costo(a[0], a[1]); if (c < bc) { bc = c; best = a; } });
    if (!best) { bolla.hidden = true; return; }
    var verso = best[2];
    if (!verso) verso = best[1] >= r.bottom ? 'sotto' : best[1] + b.height <= r.top ? 'sopra' : best[0] >= r.right ? 'destra' : 'sinistra';
    bolla.style.left = best[0] + 'px'; bolla.style.top = best[1] + 'px';
    ['sopra','sotto','destra','sinistra'].forEach(function (v) { bolla.classList.toggle(v, v === verso); });
    bolla.style.setProperty('--freccia', Math.max(14, Math.min(b.width - 24, r.left + r.width / 2 - best[0])) + 'px');
    bolla.style.setProperty('--frecciaY', Math.max(12, Math.min(b.height - 24, r.top + r.height / 2 - best[1] - 8)) + 'px');
  }
  function posizionaBolla(el) {
    if (!el || !document.body.contains(el) || bolla.hidden) return;
    var W = window.innerWidth, H = window.innerHeight, limite = W - (pannello.hidden ? 8 : 400);
    var bw = Math.max(240, Math.min(300, limite - 8, W - 16));
    bolla.style.width = bw + 'px';
    var r = el.getBoundingClientRect(), bh = bolla.offsetHeight || 140, gap = 12, top, left, verso;
    var dentroV = function (t) { return Math.max(8, Math.min(t, H - bh - 8)); };
    if (radice.contains(el) && r.left - gap - bw >= 8) {   // pulsante del pannello (es. «Apri ➜»): nuvoletta a sinistra, non sopra il pannello
      verso = 'sinistra'; left = r.left - gap - bw; top = dentroV(r.top + r.height / 2 - bh / 2);
      bolla.style.top = top + 'px'; bolla.style.left = left + 'px';
      ['sopra', 'sotto', 'destra', 'sinistra'].forEach(function (v) { bolla.classList.toggle(v, v === verso); });
      bolla.style.setProperty('--frecciaY', Math.max(12, Math.min(bh - 24, r.top + r.height / 2 - top - 8)) + 'px');
      evitaTestoBolla(el);
      return;
    }
    if (r.bottom + gap + bh <= H - 8) { verso = 'sotto'; top = r.bottom + gap; left = Math.max(8, Math.min(r.left, limite - bw)); }
    else if (r.top - gap - bh >= 8) { verso = 'sopra'; top = r.top - gap - bh; left = Math.max(8, Math.min(r.left, limite - bw)); }
    else if (r.right + gap + bw <= limite) { verso = 'destra'; left = r.right + gap; top = dentroV(r.top + r.height / 2 - bh / 2); }
    else if (r.left - gap - bw >= 8) { verso = 'sinistra'; left = r.left - gap - bw; top = dentroV(r.top + r.height / 2 - bh / 2); }
    else { verso = ''; left = Math.max(8, Math.min(r.left, limite - bw)); top = dentroV(H - bh - 8); }
    // Sul cellulare la casella può essere fuori dallo schermo (sotto il pannello): la nuvoletta resta comunque tutta visibile.
    top = dentroV(top); left = Math.max(8, Math.min(left, W - bw - 8));
    bolla.style.top = top + 'px'; bolla.style.left = left + 'px';
    ['sopra', 'sotto', 'destra', 'sinistra'].forEach(function (v) { bolla.classList.toggle(v, v === verso); });   // non toccare «velata»
    bolla.style.setProperty('--freccia', Math.max(14, Math.min(bw - 24, r.left + r.width / 2 - left)) + 'px');
    bolla.style.setProperty('--frecciaY', Math.max(12, Math.min(bh - 24, r.top + r.height / 2 - top - 8)) + 'px');
    evitaTestoBolla(el);
  }
  function segnaGruppiSalvati(elenco) {
    var salvatoDopo = false;
    for (var z = elenco.length - 1; z >= 0; z--) {
      var x = elenco[z];
      if (x.d.t === 'pulsante') salvatoDopo = !!x.fatto;
      else if (salvatoDopo) x.fatto = true;
    }
    return elenco;
  }
  // Che cosa NON fare in questa azione e perché (passi del budget): scritto chiaro, una riga
  function attenzioneDi(d) {
    if (d.attenzione) return d.attenzione;
    var v = d.valore === undefined ? '' : String(vis(d));
    if (d.t === 'campo') {
      if (d.controlla) return 'Se nella casella c’è già ' + v + ' non toccarla. Se c’è un altro numero, scrivi ' + v + ': un numero diverso cambia il costo della transenna e poi il passo 24 ti blocca.';
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(v) || /^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Usa esattamente questa data: con un’altra data il programma rifiuta l’operazione o la mette nel mese sbagliato.';
      if (/^[A-ZÀ-Ú]{3,}$/.test(v)) return 'Scrivi esattamente «' + v + '», tutto maiuscolo: è la parola di conferma, con un’altra parola il pulsante non fa niente.';
      if (/^-?[\d.,]+$/.test(v)) return 'Scrivi esattamente ' + v + ' e nient’altro: un numero diverso cambia il costo della transenna e poi il passo 24 ti blocca.';
      return 'Scrivi esattamente quello che vedi qui sopra.';
    }
    if (d.t === 'scelta') return 'Scegli esattamente «' + v + '»: con un’altra voce scrivi nel posto sbagliato e il passo non si spunta.';
    if (d.t === 'pulsante') return 'Premilo una volta sola, dopo aver controllato i valori: è lui che salva. Se cambi pagina, centro o versione prima di premerlo, quello che hai scritto si perde.';
    return '';
  }
  function tickPunti(forza) {
    if (!bolla) return;   // il motore parte dopo il primo disegno: il primo giro lo fa il timer
    var p = PASSI[pos], c = corpo.querySelector('.msa-g-ora-c');
    if (inQuiz()) { tickQuiz(); return; }
    if (!p || !p.punti || !c || pannello.hidden) { if (!p || !p.punti || pannello.hidden) spegniPunti(); return; }
    if (suggSpento()) {
      spegniPunti(); firmaPunti = 'spento';
      if (!c.querySelector('.msa-g-sugg-on')) c.innerHTML = '<div class="msa-g-ora spento"><button type="button" class="msa-g-sugg-on lab-btn sec">💡 Riaccendi il suggeritore giallo</button><small>Il suggeritore è spento: restano il testo del passo e «Cosa devi vedere».</small></div>';
      tickPunti.el = null; tickPunti.k = -1; return;
    }
    var h = aiutanti(stato()), elenco = p.punti.map(function (d, k) {
      // valore che cambia con la pagina (es. pistola RF: origine, UdC e destinazione del compito mostrato)
      if (d.valoreDa) { var src = document.querySelector(d.valoreDa[0]), vv = src && src.getAttribute(d.valoreDa[1]); if (vv) d.valore = vv; else delete d.valore; }
      if (typeof d.valoreDaStato === 'function') {
        var valoreStato;
        try { valoreStato = d.valoreDaStato(h); } catch (e) { valoreStato = undefined; }
        if (valoreStato === undefined || valoreStato === null || valoreStato === '') delete d.valore;
        else d.valore = String(valoreStato);
      }
      var el = elementoP(d, k), ok = fattoP(p, d, k, el, h), key = chiaveP(p, k);
      if (el && d.auto) d.tipoEl = el.tagName;
      if (ok && !memP('ok')[key] && !p.cpmVerificato) segnaP('ok', key);
      // I controlli CPM con esito di stato non si possono scavalcare con
      // un vecchio flag di sessione: se il dato cambia tornano da correggere.
      // d.ripeti: punto che si rifà a ogni giro (pistola RF: un compito dopo l'altro), quindi non resta spuntato
      // Rete di sicurezza per i punti generati in automatico (luce-automatica): se sulla schermata GIUSTA la casella
      // non si trova per più di 2,5 secondi (indicazione descrittiva, riga creata solo dopo una lettura RF…), il
      // suggeritore non resta bloccato su «Non vedo questa schermata»: l'indicazione resta scritta nel pannello e la
      // luce passa al punto seguente. Il passo si spunta comunque solo quando l'operazione è davvero registrata.
      var manca = tickPunti.manca || (tickPunti.manca = {}), saltato = false;
      if (d.auto && !el && d.t !== 'leggi' && !d.soloSeManca && suQuestaPagina(p)) {
        if (!manca[key]) manca[key] = Date.now();
        saltato = Date.now() - manca[key] > 2500;
      } else if (manca[key]) delete manca[key];
      return {d:d,k:k,el:el,saltato:saltato,fatto: saltato || ((p.cpmVerificato || d.verificaValore || d.ripeti || (E.codice==='dicembre-magazzino' && /^CO11N: dichiara .* (Taglio|Piegatura|Saldatura)$/.test(p.titolo) && !stati[pos])) ? ok : (ok || !!memP('ok')[key]))};
    });
    // Nei passi CPM la scelta del centro e le caselle valgono finché il loro salvataggio è verificato:
    // senza questo, dopo aver salvato 4210 e scelto 4220 il tutor richiedeva di nuovo 4210 (e così via, all'infinito).
    if (p.cpmVerificato || (p.punti[0] && p.punti[0].auto)) segnaGruppiSalvati(elenco);
    var primo = -1; for (var i = 0; i < elenco.length; i++) if (!elenco[i].fatto) { primo = i; break; }
    var ora = primo < 0 ? null : elenco[primo];
    var esitoErrore = '';
    if (p.cpmVerificato && ora && ora.d.t==='pulsante' && ora.el) {
      var mod=ora.el.closest && ora.el.closest('[data-prefisso]');
      var esito=mod && document.getElementById(mod.getAttribute('data-prefisso')+'-esito');
      if(esito && /\\bko\\b/.test(esito.className)) esitoErrore=(esito.textContent||'').trim();
    }
    var firma = pos + '|' + (ora ? ora.k + (ora.el ? 'e' : 'x') : 'fine') + '|' + elenco.map(function (x) { return x.fatto ? 1 : 0; }).join('') + '|' + esitoErrore + '|' + elenco.filter(function(x){return typeof x.d.valoreDaStato === 'function';}).map(function(x){return String(x.d.valore || '');}).join('|');
    if (firma !== firmaPunti || forza) {
      firmaPunti = firma;
      var fatti = elenco.filter(function (x) { return x.fatto; }).length;
      var h2 = '<div class="msa-g-ora"><div class="msa-g-ora-t">🎯 ' + (ora ? 'ORA TOCCA A TE' : 'TUTTI I PUNTI FATTI') + '<small>' + (ora && p.punti[0] && p.punti[0].auto ? 'riga ' + (ora.k + 1) + ' di ' + elenco.length + ' · fatte ' + fatti : 'punto ' + Math.min(fatti + 1, elenco.length) + ' di ' + elenco.length) + '</small></div>' +
        '<div class="msa-g-ora-barra"><span style="width:' + Math.round(fatti / elenco.length * 100) + '%"></span></div>';
      var saltati = elenco.filter(function (x) { return x.saltato; });
      if (saltati.length) h2 += '<div class="msa-g-ora-dove">📝 <b>Nella pagina fai anche:</b> ' + saltati.map(function (x) {
        var v = x.d.testo || x.d.valore; return '«' + esc(x.d.etichetta || x.d.nome || '') + '»' + (v !== undefined && v !== '' ? ': <b>' + esc(v) + '</b>' : '');
      }).join(' · ') + ' <small>(qui non c’è una sola casella da far brillare: segui l’indicazione)</small></div>';
      if (ora) {
        var d = ora.d;
        h2 += '<button type="button" class="msa-g-sugg-off" title="Per chi non ne ha bisogno: lo puoi riaccendere quando vuoi">🙈 Spegni il suggeritore</button>';
        if (p.regole && p.regole.length) h2 += '<div class="msa-g-ora-num">AZIONE ' + Math.min(fatti + 1, elenco.length) + ' DI ' + elenco.length + '</div>';
        if (d.auto) {
          // istruzione in una riga: che cosa, dove, con quale valore; la casella giusta brilla nella pagina
          var sel2 = d.testo || ora.el && ora.el.tagName === 'SELECT';
          var cosa = d.t === 'pulsante' ? '🖱️ Premi <b>«' + esc(d.nome) + '»</b>' :
            d.t === 'campo' ? (sel2 ? '👆 Nel menu <b>«' + esc(d.etichetta) + '»</b> scegli' : '✍️ Nella casella <b>«' + esc(d.etichetta) + '»</b> scrivi') :
            '👉 <b>' + esc(d.nome) + '</b>';
          h2 += '<div class="msa-g-ora-azione">' + cosa + '</div>';
          var mostraV = d.t === 'campo' ? (d.testo !== undefined ? d.testo : d.valore !== undefined ? vis(d) : d.istruzione || '') : '';
          if (mostraV !== '' && !d.descrittivo) h2 += '<div class="msa-g-ora-val"><button type="button" class="msa-g-val msa-g-grosso" title="Clic per copiare">' + esc(mostraV) + '</button><small>' + (ora.el ? (sel2 ? 'la voce va scelta nel menu che brilla' : ora.el.type === 'date' ? 'scrivi questa data nella casella che brilla' : 'clic per copiarlo, poi incollalo nella casella che brilla') : '') + '</small></div>';
          else if (mostraV !== '') h2 += '<div class="msa-g-ora-serve">' + esc(mostraV) + '</div>';
          if (d.dove && d.t !== 'leggi' && !ora.el && !/^(Sotto|Stessa pagina)$/i.test(d.dove)) h2 += '<div class="msa-g-ora-dove2">📍 ' + esc(d.dove) + '</div>';
          if (d.t === 'leggi' && d.dove) h2 += '<div class="msa-g-ora-dove2">📍 ' + esc(d.dove) + '</div>';
          if (d.t === 'pulsante' && d.serve) h2 += '<div class="msa-g-ora-serve">' + esc(d.serve) + '</div>';
          if (d.perche) h2 += '<div class="msa-g-ora-serve"><b>💡 A cosa serve – perché lo fai:</b> ' + esc(d.perche) + '</div>';
          if (!ora.el && d.t !== 'leggi') {
            h2 += suQuestaPagina(p)
              ? '<div class="msa-g-ora-dove">🔎 Non trovo «' + esc(d.etichetta || d.nome) + '» in questa schermata' + (d.riquadro ? ': guarda nel riquadro «' + esc(d.riquadro) + '»' : '') + '. Quando l’hai fatto premi «✓ Fatto» qui sotto.</div>'
              : '<div class="msa-g-ora-dove">📍 Sei in un’altra pagina: premi il pulsante blu <b>«Apri ➜»</b> in alto nel pannello.</div>';
          }
          // il pulsante che registra non si può «saltare»: si spunta solo premendolo davvero nella pagina
          // sulla pagina sbagliata niente «✓ Fatto»: prima si apre la schermata giusta
          if (!(d.t === 'pulsante' && ora.el) && (d.t === 'leggi' || ora.el || suQuestaPagina(p))) h2 += '<button type="button" class="msa-g-letto lab-btn' + (d.t === 'leggi' || !ora.el ? '' : ' sec msa-g-letto-piccolo') + '" data-k="' + ora.k + '">' +
            (d.t === 'leggi' || !ora.el ? '✓ Fatto, vai avanti' : '✓ Fatto (se non si spunta da solo)') + '</button>';
        } else {
        h2 += '<div class="msa-g-ora-azione">' + tipoLabel(d) + (d.nome ? ' · <b>' + esc(d.nome) + '</b>' : '') + '</div>';
        if (d.valore !== undefined && d.t !== 'pulsante') h2 += '<div class="msa-g-ora-val"><button type="button" class="msa-g-val msa-g-grosso" title="Clic per copiare">' + esc(vis(d)) + '</button><small>' + (d.t === 'campo' ? (d.controlla ? 'controlla la casella che brilla: se non c’è già, scrivilo tu' : 'scrivilo tu nella casella che brilla (clic per copiarlo)') : 'scegli questa voce nell’elenco che brilla') + '</small></div>';
        if (d.t === 'pulsante') h2 += '<div class="msa-g-ora-val"><small>Premi il pulsante che brilla' + (d.nome ? ': «' + esc(d.nome) + '»' : '') + '.</small></div>';
        h2 += '<div class="msa-g-ora-serve"><b>💡 A cosa serve – perché lo fai:</b> ' + esc(d.perche || d.serve || '') + '</div>';
        if (p.regole && p.regole.length) { var att = attenzioneDi(d); if (att) h2 += '<div class="msa-g-ora-attenzione">⚠️ ' + esc(att) + '</div>'; }
        if (!ora.el && d.t !== 'leggi') h2 += '<div class="msa-g-ora-dove">📍 Non vedo ancora questa schermata: premi <b>«Apri ➜»</b> qui sopra, poi la casella comincerà a brillare.</div>';
        if (d.t === 'leggi' || d.controlla) h2 += '<button type="button" class="msa-g-letto lab-btn" data-k="' + ora.k + '">' + (d.controlla ? '✓ Ho verificato la casella' : '✓ Ho letto, vai avanti') + '</button>';
        }
        // Nessun pulsante "salta" nel percorso obbligatorio: i dettagli
        // di lettura si confermano, le operazioni si verificano nel gestionale.
        if (p.cpmVerificato && d.t === 'pulsante') h2 += '<div class="msa-g-ora-dove">🔍 Dopo il clic controllo il modello salvato. Se non coincide, correggi i campi indicati e ripeti il salvataggio; la spunta non può sostituire questo controllo.</div>';
        if (esitoErrore) h2 += '<div class="msa-g-ora-correzione"><b>⛔ Il salvataggio è stato rifiutato.</b> '+esc(esitoErrore)+'<div>Correggi i dati del riquadro evidenziato e premi di nuovo il pulsante. Non si passa al comando successivo finché il modello non è salvato.</div></div>';
        if ((p.cpmVerificato || d.verificaValore) && (d.t === 'campo' || d.t === 'scelta') && ora.el && d.valore !== undefined && !ugualeP(ora.el.value,d.valore))
          h2 += '<div class="msa-g-ora-correzione">⚠️ Valore trovato: <b>'+esc(ora.el.value)+'</b>. Valore richiesto: <b>'+esc(vis(d))+'</b>. Correggi nel campo evidenziato e salva con il pulsante previsto.</div>';
      } else h2 += '<div class="msa-g-ora-serve">' + (p.fatto && !stati[pos]
        ? 'Hai fatto tutti i punti, ma il programma <b>non ha ancora registrato</b> l’operazione. Guarda il messaggio sotto il pulsante nella pagina: se è rosso correggi il dato indicato e premi di nuovo.'
        : 'Ora controlla qui sotto «Cosa devi vedere» e passa al passo successivo.') + '</div>';
      h2 += '<details class="msa-g-ora-elenco"' + (p.punti.some(function(d){return d.verificaValore;}) ? ' open' : '') + '><summary>Tutti i punti di questo passo</summary><ol>' + elenco.map(function (x) {
        return '<li class="' + (x.fatto ? 'fatto' : x === ora ? 'adesso' : '') + '">' + (x.fatto ? '✓ ' : '') + tipoLabel(x.d) + ' ' + esc(x.d.nome || '') + (x.d.valore !== undefined && x.d.t !== 'pulsante' ? ' → <code>' + esc(vis(x.d)) + '</code>' : '') + '</li>';
      }).join('') + '</ol></details></div>';
      c.innerHTML = h2;
    }
    // evidenziazione sulla pagina
    var chiave = pos + '|' + (ora ? ora.k : 'fine');
    if (chiave !== chiaveCorrente) { chiaveCorrente = chiave; mostraDopo = Date.now() + 350; }
    var vecchi = document.querySelectorAll('.msa-g-brilla');
    for (var j = 0; j < vecchi.length; j++) if (!ora || vecchi[j] !== ora.el) vecchi[j].classList.remove('msa-g-brilla');
    if (ora && ora.el) {
      ora.el.classList.add('msa-g-brilla');
      var d2 = ora.d;
      // la nuvoletta ripete il suggeritore «Ora tocca a te» (azione, valore, perché, attenzione, correzioni) + che cosa stiamo facendo
      var htmlB = bollaCorta(p, d2, ora.el);
      if (htmlB !== bolla.getAttribute('data-firma')) { bolla.innerHTML = htmlB; bolla.setAttribute('data-firma', htmlB); }
      bolla.hidden = Date.now() < mostraDopo;
      // La pagina scorre sulla casella SOLO quando cambia il punto (qui sotto). Se poi l'allieva scorre da sola
      // (per esempio sale a cambiare la data), la guida NON la riporta giù: prima lo faceva ogni mezzo secondo e
      // le caselle in alto diventavano irraggiungibili. Con la casella fuori schermo la nuvoletta si nasconde e basta.
      var rr = ora.el.getBoundingClientRect();
      // Un rettangolo senza dimensioni non fornisce informazioni di posizione (es. DOM senza layout).
      if (rr.width <= 0 || rr.height <= 0 || rr.bottom < 70 || rr.top > window.innerHeight - 50) bolla.hidden = true;
      if (chiave !== ultimoPunto || forza) {
        ultimoPunto = chiave;
        try { ora.el.scrollIntoView({block: 'center', behavior: 'smooth'}); } catch (e) { /* vecchio browser */ }
        rivedereScorrimento = {chiave: chiave, dopo: Date.now() + 1200, utente: ultimoScorrimentoUtente};
        // Telefono: il pannello è un foglio in basso e sopra resta poco spazio, spesso tutto testo da leggere.
        // Il «🎯 ORA TOCCA A TE» del pannello sale subito sotto il titolo del pannello: è la nuvoletta del cellulare.
        if (window.innerWidth <= 700 && !pannello.hidden) {
          var oraBox = c.querySelector('.msa-g-ora'), testaP = pannello.querySelector('header');
          if (oraBox) pannello.scrollTop += oraBox.getBoundingClientRect().top - pannello.getBoundingClientRect().top - (testaP ? testaP.offsetHeight : 0) - 4;
        }
        if ((d2.t === 'campo') && (!document.activeElement || document.activeElement === document.body)) { try { ora.el.focus({preventScroll: true}); } catch (e) { /* niente fuoco */ } }
      }
      else if (rivedereScorrimento && rivedereScorrimento.chiave === chiave && Date.now() > rivedereScorrimento.dopo) {
        // Il primo scorrimento può andare perso (finestra di Virgilio aperta, scheda appena ridisegnata): se la casella è
        // ancora fuori schermo e l'allieva NON ha scorso da sola nel frattempo, la si porta in vista una seconda volta.
        var rv = rivedereScorrimento; rivedereScorrimento = null;
        var r2 = ora.el.getBoundingClientRect();
        if (rv.utente === ultimoScorrimentoUtente && (r2.bottom < 70 || r2.top > window.innerHeight - 50)) {
          try { ora.el.scrollIntoView({block: 'center', behavior: 'smooth'}); } catch (e) { /* vecchio browser */ }
        }
      }
      if (!bolla.hidden) posizionaBolla(ora.el);
    } else {
      // Il passo si fa in un'ALTRA schermata: nella pagina non c'è niente da far brillare, quindi brilla «Apri ➜»
      // del pannello, con la nuvoletta che spiega dove si va e perché (prima la pagina sembrava «finita» e muta).
      var vaiEl = ora && !suQuestaPagina(p) && urlPasso(p) ? radice.querySelector('.msa-g-vai:not(.qui)') : null;
      var fattoEl = !vaiEl && ora ? c.querySelector('.msa-g-letto') : null;
      // tutti i punti fatti ma l'operazione non è registrata: torna a brillare il pulsante che registra
      var regEl = null;
      if (!ora && !vaiEl && p.fatto && !stati[pos]) {
        for (var z = elenco.length - 1; z >= 0 && !regEl; z--) if (elenco[z].d.t === 'pulsante' && elenco[z].el && visibileP(elenco[z].el)) regEl = elenco[z].el;
      }
      // passo da spuntare a mano (lettura) con tutti i punti fatti: brilla il «✓ Fatto» verde del pannello
      var manoEl = !ora && !vaiEl && !regEl && !stati[pos] ? radice.querySelector('.msa-g-mano') : null;
      if (manoEl) {
        manoEl.classList.add('msa-g-brilla');
        var htmlM = '<div class="msa-gb-dove">📌 Passo ' + (pos + 1) + ' di ' + N + ' · ' + esc(cortoB(p.titolo || '', 60)) + '</div>' +
          '<div class="msa-gb-fai">🎯 Leggi il pannello, poi premi <b>«✓ Fatto»</b></div>' +
          '<div class="msa-gb-serve">🔘 Questo passo si spunta a mano: «✓ Fatto» conferma e va al passo dopo.</div>';
        if (htmlM !== bolla.getAttribute('data-firma')) { bolla.innerHTML = htmlM; bolla.setAttribute('data-firma', htmlM); }
        bolla.hidden = Date.now() < mostraDopo;
        if (!bolla.hidden) posizionaBolla(manoEl);
      } else if (regEl) {
        regEl.classList.add('msa-g-brilla');
        var htmlR = '<div class="msa-gb-dove">📌 Passo ' + (pos + 1) + ' di ' + N + ' · ' + esc(cortoB(p.titolo || '', 60)) + '</div>' +
          '<div class="msa-gb-fai">🎯 Premi <b>«' + esc((regEl.textContent || regEl.value || '').trim().slice(0, 40)) + '»</b>: non è ancora registrato</div>' +
          '<div class="msa-gb-serve">🔘 Registra l’operazione. Se c’è un messaggio rosso nella pagina, correggi quella casella e ripremi.</div>';
        if (htmlR !== bolla.getAttribute('data-firma')) { bolla.innerHTML = htmlR; bolla.setAttribute('data-firma', htmlR); }
        bolla.hidden = Date.now() < mostraDopo;
        if (!bolla.hidden) posizionaBolla(regEl);
      } else
      if (fattoEl) {
        fattoEl.classList.add('msa-g-brilla');
        var htmlF = '<div class="msa-gb-dove">📌 Passo ' + (pos + 1) + ' di ' + N + ' · ' + esc(cortoB(p.titolo || '', 60)) + '</div>' +
          '<div class="msa-gb-fai">🎯 ' + (ora.d.t === 'leggi' ? 'Leggi nel pannello, poi premi <b>«✓ Fatto»</b>' : 'Fallo nella pagina, poi premi <b>«✓ Fatto»</b>') + '</div>' +
          '<div class="msa-gb-serve">🔘 ' + (ora.d.t === 'leggi' ? 'Qui non c’è niente da scrivere: «✓ Fatto» conferma che hai letto e va avanti.' : 'Non trovo la casella: «✓ Fatto» conferma che l’hai fatto tu.') + '</div>';
        if (htmlF !== bolla.getAttribute('data-firma')) { bolla.innerHTML = htmlF; bolla.setAttribute('data-firma', htmlF); }
        bolla.hidden = Date.now() < mostraDopo;
        if (!bolla.hidden) posizionaBolla(fattoEl);
      } else if (vaiEl) {
        vaiEl.classList.add('msa-g-brilla');
        var htmlV = bollaApri(p);
        if (htmlV !== bolla.getAttribute('data-firma')) { bolla.innerHTML = htmlV; bolla.setAttribute('data-firma', htmlV); }
        bolla.hidden = Date.now() < mostraDopo;
        if (!bolla.hidden) posizionaBolla(vaiEl);
      } else bolla.hidden = true;
      // Telefono: il pulsante che brilla nel pannello («✓ Fatto», «Apri ➜») può stare più in basso nel foglio della guida:
      // a ogni nuovo punto lo si porta in vista dentro il pannello (la pagina sotto non si muove).
      var nelPannello = manoEl || regEl || fattoEl || vaiEl;
      if (chiave !== ultimoPunto && window.innerWidth <= 700 && nelPannello && radice.contains(nelPannello)) {
        var rp = nelPannello.getBoundingClientRect(), rpa = pannello.getBoundingClientRect(), tp = pannello.querySelector('header');
        var alto = rpa.top + (tp ? tp.offsetHeight : 0) + 4, basso = Math.min(rpa.bottom, window.innerHeight) - 60;
        if (rp.top < alto || rp.bottom > basso) pannello.scrollTop += rp.top - alto - 40;
      }
      ultimoPunto = chiave;
    }
    tickPunti.el = ora && ora.el; tickPunti.k = ora ? ora.k : -1;
  }
  corpo.addEventListener('click', function (e) {
    var sg = e.target.closest ? e.target.closest('.msa-g-sugg-off,.msa-g-sugg-on') : null;
    if (sg) { ls(SUGG, sg.classList.contains('msa-g-sugg-off') ? 'no' : 'si'); firmaPunti = ''; ultimoPunto = ''; soppressa = ''; if (sg.classList.contains('msa-g-sugg-off')) spegniPunti(); disegna(); var cc = corpo.querySelector('.msa-g-ora-c'); if (cc) cc.innerHTML = ''; tickPunti(true); return; }
    var t = e.target.closest ? e.target.closest('.msa-g-letto,.msa-g-salta') : null; if (!t) return;
    var p = PASSI[pos], k = parseInt(t.getAttribute('data-k'), 10);
    if (t.classList.contains('msa-g-salta')) return;
    if ((p.cpmVerificato || (p.punti[k] && p.punti[k].verificaValore)) && t.classList.contains('msa-g-letto') && p.punti[k] && p.punti[k].controlla && p.punti[k].valore !== undefined) {
      var el=p.punti[k].sel ? trovaP(p.punti[k].sel) : null;
      if(!el || !ugualeP(el.value,p.punti[k].valore)) { firmaPunti='';tickPunti(true);return; }
    }
    segnaP(t.classList.contains('msa-g-letto') ? 'letto' : 'salta', chiaveP(p, k)); firmaPunti = ''; tickPunti(true);
  });
  // clic sui pulsanti della pagina: il punto si segna fatto solo se l'operazione non è stata rifiutata (messaggio rosso)
  document.addEventListener('click', function (e) {
    var p = PASSI[pos]; if (!p || !p.punti || radice.contains(e.target)) return;
    [tickPunti.k].forEach(function (k) {
      var d = p.punti[k]; if (!d || d.t !== 'pulsante' || !d.sel) return;   // conta solo il pulsante che stava brillando
      var el = trovaP(d.sel); if (!el || !el.contains(e.target)) return;
      setTimeout(function () {
        var m = el.closest ? el.closest('[data-prefisso]') : null, es = m ? document.getElementById(m.getAttribute('data-prefisso') + '-esito') : null;
        if (es && /\bko\b/.test(es.className)) { firmaPunti=''; tickPunti(true); return; }
        if (!p.cpmVerificato) segnaP('clic', chiaveP(p, k));
        firmaPunti=''; tickPunti(true); aggiorna();
      }, 250);
    });
  }, true);
  ['input', 'change'].forEach(function (ev) { document.addEventListener(ev, function (e) {
    if (tickPunti.el && e.target === tickPunti.el && !radice.contains(e.target)) nascondiBolla();   // ha iniziato a scrivere/scegliere: la nuvoletta toglie il disturbo
    setTimeout(function () { tickPunti(); }, 0);
  }, true); });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === 'Tab') && tickPunti.el && !radice.contains(e.target)) { nascondiBolla(); setTimeout(function () { tickPunti(); }, 0); }
  }, true);
  document.addEventListener('mousedown', function (e) {
    if (tickPunti.el && !radice.contains(e.target) && tickPunti.el.contains && tickPunti.el.contains(e.target)) nascondiBolla();   // clic sul punto che brilla (pulsante o campo)
  }, true);
  // la nuvoletta non deve mai nascondere niente: se il mouse ci passa sopra, o l'allievo entra in una casella che sta sotto,
  // diventa quasi trasparente (e i clic la attraversano sempre: pointer-events none)
  function sottoBolla(r) { if (bolla.hidden) return false; var b = bolla.getBoundingClientRect(); return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top; }
  function velaBolla(si) { bolla.classList.toggle('velata', !!si); }
  document.addEventListener('mousemove', function (e) { if (!bolla.hidden) velaBolla(sottoBolla({left: e.clientX, right: e.clientX + 1, top: e.clientY, bottom: e.clientY + 1})); }, true);
  document.addEventListener('focusin', function (e) { var t = e.target; if (t && t.getBoundingClientRect && !radice.contains(t) && t !== tickPunti.el) velaBolla(sottoBolla(t.getBoundingClientRect())); else velaBolla(false); }, true);
  window.addEventListener('scroll', function () { if (tickPunti.el) posizionaBolla(tickPunti.el); }, true);
  window.addEventListener('resize', function () { if (tickPunti.el) posizionaBolla(tickPunti.el); });
  setInterval(function () { tickPunti(); }, 450);

  window.MSA_GUIDA_API = {stati: function () { return esiti(); }, vaiA: vaiA, apri: apri, passo: function () { return pos; },
    trova: function (d, passo, k) { return trovaTesto(d, k || 0, passo); }};   // per i test: la casella che il suggeritore farebbe brillare
})();
