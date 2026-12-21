/* Laboratorio «Ragioneria avanzata» — una funzione per ogni pagina HTML del blueprint (casi, giornale).
   Ogni pagina si ridisegna dopo una registrazione: il pannello «Cosa è successo nel sistema?» (guida/static/cosa-successo.js)
   compare sotto l'esito verde e spiega saldi prima → dopo, stato del documento e scrittura in partita doppia. */
(function () {
  'use strict';
  var L = window.LabMotore, X = window.VAR, C = window.LAB_PAGINA || {};
  var M = X.avvia(C.chiave);
  var radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, eur = L.eur, fd = L.fd;
  var S = function () { return M.S.var; };

  function schedeCasi() {
    return '<div class="var-casi" role="tablist" aria-label="Scegli il caso pratico">' + X.CASI.map(function (c) {
      var fatte = c.operazioni.filter(function (o) { return S().fatte[o.id]; }).length, ok = S().verificati[c.n];
      return '<button type="button" role="tab" class="lab-btn' + (S().corrente === c.n ? '' : ' sec') + '" data-caso="' + c.n + '" aria-selected="' + (S().corrente === c.n) + '">' +
        c.icona + ' Caso ' + c.n + ' · ' + e(c.titolo) + ' <small>(' + (ok ? '✅ superato' : fatte + '/' + c.operazioni.length) + ')</small></button>';
    }).join(' ') + '</div>';
  }
  function tabellaScrittura(reg) {
    return L.tabella(['Conto', 'Descrizione', 'Dare›', 'Avere›', 'Perché'], reg.righe.map(function (r) {
      return [e(r.conto), e(X.nomeConto(r.conto)), r.dareAvere === 'DARE' ? eur(r.importo) : '', r.dareAvere === 'AVERE' ? eur(r.importo) : '', e(r.testo || '')];
    }));
  }
  function schedaOperazione(c, op, k) {
    var fatta = S().fatte[op.id], reg = fatta && M.S.registrazioni.filter(function (r) { return r.id === fatta; })[0];
    var bloccata = c.operazioni.slice(0, k).some(function (o) { return !S().fatte[o.id]; });
    var testa = (fatta ? '✅ ' : bloccata ? '🔒 ' : '👉 ') + (k + 1) + '. ' + e(op.titolo);
    var corpo = '<p><b>Data:</b> ' + fd(op.data) + ' · <b>Documento:</b> ' + e(op.doc) + '</p>' +
      '<p class="lab-nota"><b>Che cosa succede in azienda:</b> ' + e(op.cosa) + '</p>' +
      (op.dati ? L.tabella(['Dato del documento', 'Valore'], op.dati.map(function (d) { return [e(d[0]), e(d[1])]; })) : '');
    if (fatta && reg) {
      var ultima = M.S.registrazioni.length && M.S.registrazioni[M.S.registrazioni.length - 1].id === reg.id;
      corpo += (ultima ? '<p class="lab-esito ok">✓ Registrato adesso: scrittura <b>n. ' + reg.id + '</b>.</p>' : '<p>✓ Registrata con la scrittura <b>n. ' + reg.id + '</b>.</p>') +
        '<p>Stato del documento: <b>' + e(reg.statoDoc.prima) + ' → ' + e(reg.statoDoc.dopo) + '</b></p>' + tabellaScrittura(reg) +
        (ultima ? '<div data-msa-cs-qui></div>' : '');   // qui compare «Cosa è successo nel sistema?» dopo il salvataggio
    }
    else if (bloccata) corpo += '<p class="lab-vuoto">Si sblocca dopo l\'operazione precedente: i documenti del caso seguono il loro ordine.</p>';
    else corpo += L.modulo('c' + c.n + 'o' + k, op.campi.map(function (f) { return [f[0], f[1], typeof f[2] === 'string' ? 'text' : 'num', '']; }), [[op.id, 'Calcola e registra']]);
    return L.scheda(fatta ? '✅' : bloccata ? '🔒' : '✍️', testa, op.tcode, corpo, 'var-' + op.id);
  }
  function schedaVerifica(c) {
    var k = X.controlli(c.n), tutte = c.operazioni.every(function (o) { return S().fatte[o.id]; });
    var righe = k.map(function (y) { return [e(y.conto) + ' ' + e(y.nome), e(y.etichetta), eur(y.atteso) + (y.lato ? ' ' + (y.lato === 'DARE' ? 'D' : 'A') : ''), eur(Math.abs(y.saldo)) + (Math.abs(y.saldo) > 0.004 ? (y.saldo > 0 ? ' D' : ' A') : ''), tutte ? (y.ok ? '✅' : '❌') : '…', e(y.perche)]; });
    return L.scheda('🧾', 'Controllo finale automatico del caso ' + c.n, S().verificati[c.n] ? '✅ superato il ' + fd(S().verificati[c.n]) : 'da fare',
      L.tabella(['Conto', 'Che cosa controllo', 'Atteso›', 'Nel tuo giornale›', 'Esito', 'Perché'], righe) +
      L.modulo('vf' + c.n, [], [['vf', 'Esegui il controllo finale']]), 'var-verifica');
  }
  var PAGINE = {
    casi: function () {
      var c = X.caso(S().corrente || 1);
      radice.innerHTML =
        L.scheda('🏢', e(X.AZIENDA), 'Professionisti e collaboratori', '<p>Casi indipendenti di Ferro &amp; Transenne. Per ogni operazione <b>calcoli tu</b> gli importi: il programma controlla, ti spiega che cosa scrivere e perché, e solo se è giusto registra la scrittura nel libro giornale.</p>' + schedeCasi()) +
        L.scheda(c.icona, 'Caso ' + c.n + ' · ' + e(c.titolo), e(c.livello + ' · ' + c.cliente),
          '<p><b>Briefing.</b> ' + e(c.briefing) + '</p>' +
          '<h3>Chi ho davanti?</h3><p>Leggi: partita IVA, forma, regime, cassa/gestione separata, rivalsa e mandato. Scrivi il codice del profilo nella prima operazione.</p>' + L.tabella(['Codice','Profilo'], window.VAR_PROFESSIONISTI.PROFILI.map(function(p){return [e(p[0]),e(p[1])];})) + '<p>Saldo iniziale autonomo: banca e capitale '+eur(c.apertura)+' €; la prima scrittura corretta apre i conti.</p><h3>Dati del documento</h3>' + L.tabella(['Dato', 'Valore'], c.partenza.map(function (d) { return [e(d[0]), e(d[1])]; })) +
          '<h3>Stato dei documenti</h3>' + L.tabella(['Documento', 'Stato'], X.statoDocumenti(c.n).map(function (d) { return [e(d.doc), '<b>' + e(d.stato) + '</b>']; }))) +
        c.operazioni.map(function (op, k) { return schedaOperazione(c, op, k); }).join('') +
        schedaVerifica(c) +
        L.scheda('📝','Promemoria Certificazione Unica e casi limite','Riepilogo didattico',
          '<p>' + (c.risultato.forf ? 'Per i compensi ai forfettari, esonero dalla CU a partire dai compensi 2024 (D.Lgs. 1/2024, art. 3); verifica il raccordo 2027.' : c.risultato.profilo === 'SRL' ? 'La normale fattura di consulenza della S.r.l. del caso non comporta CU da lavoro autonomo.' : 'Per questo percettore, controlla il riepilogo annuale dei compensi e delle ritenute ai fini della CU, anche per la prestazione occasionale o il compenso assimilato.') + '</p>' +
          '<p>La simulazione non produce né trasmette una CU. Per il professionista estero che lavora in Italia verifica territorialità, ritenuta e convenzione. L’amministratore la cui attività rientra nella propria professione può fatturare invece di ricevere un cedolino. Studi associati e società tra professionisti richiedono verifica della forma e della natura del reddito.</p>' +
          '<p>Forfettario con rivalsa INPS e con cassa integrativa: il netto può essere uguale per il cliente; la rivalsa concorre ai compensi del professionista, mentre il contributo integrativo della cassa segue la propria disciplina. Non è un contributo INPS a carico del committente.</p>') +
        L.scheda('📊','Confronto dei casi svolti','FB03 · verifica',L.tabella(['Caso','Totale›','Ritenuta›','Netto›','Costo azienda›','Debiti aperti›'],X.CASI.filter(function(z){return S().verificati[z.n];}).map(function(z){var v=z.risultato;return [e(z.titolo),eur(v.totale),eur(v.ritenuta),eur(v.netto),eur(v.costoAzienda),eur(X.controlli(z.n).filter(function(y){return /^Debito/.test(y.etichetta);}).reduce(function(t,y){return t+Math.abs(y.saldo);},0))];}),'Completa il primo caso per confrontare i risultati.'));
      radice.querySelectorAll('[data-caso]').forEach(function (b) { b.addEventListener('click', function () { X.scegli(b.getAttribute('data-caso')); rendi(); }); });
      c.operazioni.forEach(function (op, k) {
        var az = {}; az[op.id] = function (v) { return X.esegui(op.id, v); };
        L.collega(radice, 'c' + c.n + 'o' + k, az, rendi);
      });
      L.collega(radice, 'vf' + c.n, {vf: function () { return X.verifica(c.n); }}, rendi);
    },
    giornale: function () {
      radice.innerHTML =
        L.scheda('📚', 'Libro giornale degli scenari autonomi', 'FB03 · ultime in alto', L.giornale(M.S)) +
        L.scheda('⚖️', 'Bilancio di verifica', 'saldi di tutti i casi', L.bilancio(M.S)) +
        X.CASI.map(function (c) {
          return L.scheda(c.icona, 'Caso ' + c.n + ' · saldi del caso', S().verificati[c.n] ? '✅ superato' : 'in corso',
            L.tabella(['Conto', 'Che cosa controllo', 'Saldo›', 'Esito'], X.controlli(c.n).map(function (y) {
              return [e(y.conto) + ' ' + e(y.nome), e(y.etichetta), eur(Math.abs(y.saldo)) + (Math.abs(y.saldo) > 0.004 ? (y.saldo > 0 ? ' D' : ' A') : ''), y.ok ? '✅' : '…'];
            })));
        }).join('');
    }
  };
  function rendi() { (PAGINE[C.pagina] || PAGINE.casi)(); }
  rendi();
})();
