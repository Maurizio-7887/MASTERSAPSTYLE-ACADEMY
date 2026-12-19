/* Laboratorio «Magazzino 5.0 · tre casi pratici» — una funzione per ogni pagina HTML del blueprint (casi, giacenze).
   Dopo ogni operazione la pagina si ridisegna e «Cosa è successo nel sistema?» (guida/static/cosa-successo.js) compare
   nella scheda dell'operazione appena fatta ([data-msa-cs-qui]): giacenze, ubicazioni, movimenti, documenti, contabilità. */
(function () {
  'use strict';
  var L = window.LabMotore, X = window.MAGCASI, C = window.LAB_PAGINA || {};
  var M = X.avvia(C.chiave);
  var radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, fd = L.fd, n0 = L.n0;
  var S = function () { return M.S.mag; };
  function schede() {
    return '<div class="srv-casi" role="tablist" aria-label="Scegli il caso pratico">' + X.CASI.map(function (c) {
      var fatte = c.operazioni.filter(function (o) { return S().fatte[o.id]; }).length;
      return '<span><button type="button" class="lab-btn' + (S().corrente === c.n ? '' : ' sec') + '" data-caso="' + c.n + '">' + c.icona + ' Caso ' + c.n + ' · ' + e(c.titolo) + '</button> <small>(' + (S().verificati[c.n] ? '✅ superato' : fatte + '/' + c.operazioni.length) + ')</small></span>';
    }).join(' ') + '</div>';
  }
  function giacenze() {
    var G = M.S;
    var righe = Object.keys(G.giacenze).map(function (m) {
      var lib = G.giacenze[m], bl = G.bloccato[m] || 0, im = X.X.impegnata(G, m), um = (G.materiali[m] || {}).um || '';
      return [e(m) + ' <small>' + e((G.materiali[m] || {}).nome || '') + '</small>', n0(lib + bl) + ' ' + um, n0(bl), n0(im), '<b>' + n0(lib - im) + '</b>'];
    });
    return L.tabella(['Materiale', 'Fisica›', 'Bloccata›', 'Impegnata›', 'Disponibile›'], righe);
  }
  function ubicazioni() {
    return L.tabella(['Ubicazione', 'Materiale', 'Lotto', 'Quantità›'], M.S.wm.quant.filter(function (q) { return q.qta > 0; }).map(function (q) { return [e(q.ubic), e(q.mat), e(q.lotto || ''), n0(q.qta)]; }), 'Nessuna merce a scaffale.');
  }
  function scheda(c, op, k) {
    var fatta = S().fatte[op.id], bloccata = c.operazioni.slice(0, k).some(function (o) { return !S().fatte[o.id]; });
    var corpo = '<p><b>Data:</b> ' + fd(op.data) + ' · <b>Documento:</b> ' + e(op.doc) + '</p><p class="lab-nota"><b>Che cosa succede in magazzino:</b> ' + e(op.cosa) + '</p>';
    if (fatta) {
      corpo += (S().ultimo === op.id ? '<p class="lab-esito ok">✓ Registrato adesso. ' : '<p>✓ Registrato. ') + 'Stato del documento: <b>' + e(op.stato[0]) + ' → ' + e(op.stato[1]) + '</b></p>' +
        (S().ultimo === op.id ? '<div data-msa-cs-qui></div>' : '');
    } else if (bloccata) corpo += '<p class="lab-vuoto">Si sblocca dopo l\'operazione precedente: la merce segue il suo percorso.</p>';
    else corpo += L.modulo('m' + c.n + 'o' + k, op.campi.map(function (f) { return [f[0], f[1], typeof f[2] === 'string' ? 'text' : 'num', '']; }), [[op.id, 'Calcola e registra']]);
    return L.scheda(fatta ? '✅' : bloccata ? '🔒' : '✍️', (fatta ? '✅ ' : bloccata ? '🔒 ' : '👉 ') + (k + 1) + '. ' + e(op.titolo), op.tcode, corpo, 'mag-' + op.id);
  }
  function verifica(c) {
    var tutte = c.operazioni.every(function (o) { return S().fatte[o.id]; });
    return L.scheda('🧾', 'Controllo finale automatico del caso ' + c.n, S().verificati[c.n] ? '✅ superato il ' + fd(S().verificati[c.n]) : 'da fare',
      L.tabella(['Che cosa controllo', 'Nel tuo magazzino›', 'Atteso›', 'Esito', 'Perché'], X.controlli(c.n).map(function (k) { return [e(k.etichetta), n0(k.valore), n0(k.atteso), tutte ? (k.ok ? '✅' : '❌') : '…', e(k.perche)]; })) +
      L.modulo('vf' + c.n, [], [['vf', 'Esegui il controllo finale']]), 'mag-verifica');
  }
  var PAGINE = {
    casi: function () {
      var c = X.caso(S().corrente || 1);
      radice.innerHTML =
        L.scheda('🏭', 'Ferro & Transenne · magazzino W100 · marzo 2027', 'Tre casi pratici', '<p>Tre situazioni che capitano ogni settimana in magazzino. Per ogni operazione <b>calcoli tu</b> quantità e valori: il programma controlla, ti dice che cosa scrivere e perché, e solo se è giusto muove la merce.</p>' + schede()) +
        L.scheda(c.icona, 'Caso ' + c.n + ' · ' + e(c.titolo), 'briefing', '<p><b>Briefing.</b> ' + e(c.briefing) + '</p><h3>Dati di partenza</h3>' +
          L.tabella(['Dato', 'Valore'], c.partenza.map(function (d) { return [e(d[0]), e(d[1])]; })) + '<h3>Giacenze adesso</h3>' + giacenze()) +
        c.operazioni.map(function (op, k) { return scheda(c, op, k); }).join('') + verifica(c);
      radice.querySelectorAll('[data-caso]').forEach(function (b) { b.addEventListener('click', function () { X.scegli(b.getAttribute('data-caso')); rendi(); }); });
      c.operazioni.forEach(function (op, k) { var az = {}; az[op.id] = function (v) { return X.esegui(op.id, v); }; L.collega(radice, 'm' + c.n + 'o' + k, az, rendi); });
      L.collega(radice, 'vf' + c.n, {vf: function () { return X.verifica(c.n); }}, rendi);
    },
    giacenze: function () {
      radice.innerHTML = L.scheda('📦', 'Giacenze: fisica, bloccata, impegnata, disponibile', 'MMBE', giacenze() + '<p class="lab-nota"><b>Disponibile</b> = fisica libera − impegnata per i clienti: è quanto puoi ancora promettere.</p>') +
        L.scheda('🗺️', 'Ubicazioni e lotti', 'LX02', ubicazioni()) +
        L.scheda('⚙️', 'Movimenti di magazzino', 'MB51', L.tabella(['Data', 'Tipo', 'Materiale', 'Quantità›', 'Rif.', 'Lotti'], M.S.movimenti.slice().reverse().map(function (m) { return [fd(m.data), e(m.tipo), e(m.mat), n0(m.qta), e(m.rif), e((m.lotti || []).map(function (l) { return l.lotto + ' ' + l.qta; }).join(', '))]; }), 'Ancora nessun movimento.')) +
        L.scheda('📚', 'Il magazzino in amministrazione', 'FB03', L.giornale(M.S));
    }
  };
  function rendi() { (PAGINE[C.pagina] || PAGINE.casi)(); }
  rendi();
})();
