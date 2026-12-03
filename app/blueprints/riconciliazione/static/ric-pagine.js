/* Laboratorio «Riconciliazione mastrini» — una funzione per ogni pagina HTML del blueprint. */
(function () {
  'use strict';
  var L = window.LabMotore, X = window.RIC, D = window.RIC_DATI, C = window.LAB_PAGINA || {};
  var M = X.avvia(C.chiave);
  var radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, eur = L.eur;
  var S = function () { return M.S.ric; };
  var opzMastri = D.MASTRI.map(function (m) { return [m.cod, m.cod + ' · ' + m.nome]; });
  var corrente = function () { return S().corrente || '01'; };
  var num = function (n) { return n === 0 ? '' : eur(n); };

  function tabellaMastro(m) {
    var t = X.tot(m);
    var righe = [{cls: 'tot', celle: ['SALDO_INIZIALE', '', '', 'Saldo iniziale', '', '', eur(m.saldoIniziale)]}].concat(m.righe.filter(function (r) { return !r.soloRiscontro; }).map(function (r) {
      return ['MOVIMENTO', e(r.data), e(r.doc), e(r.desc), num(r.dare), num(r.avere), '']; }));
    righe.push({cls: 'tot', celle: ['SALDO_FINALE', '', '', 'Saldo finale del programma', '', '', eur(m.saldoErp)]});
    return L.tabella(['Tipo riga', 'Data', 'Documento', 'Descrizione', 'Dare›', 'Avere›', 'Saldo›'], righe);
  }
  function tabellaRiscontro(m) {
    return L.tabella(['Chiave / controparte', 'Documento di riscontro', 'Importo›', 'Che cosa dice la fonte esterna'], m.riscontro.map(function (r) { return [e(r[0]), e(r[1]), e(r[2]), e(r[3])]; }));
  }
  var PAGINE = {
    normalizza: function () {
      var campi = D.NORMALIZZA.documenti.map(function (d, k) { return ['d' + k, 'Scrivi il numero normalizzato di «' + d[0] + '»', 'text', '']; })
        .concat(D.NORMALIZZA.importi.map(function (d, k) { return ['n' + k, 'Scrivi come numero l\'importo «' + d[0] + '»', 'text', '']; }));
      radice.innerHTML =
        L.scheda('🔧', 'Programma 1 · il normalizzatore', 'Adapter / parser', '<p>Il CSV che esce da Zucchetti, SAP o altro ERP <b>non è mai pronto</b>: lo stesso documento si scrive «FT. 0010/2026» nel gestionale e «10/2026» nel portale del fornitore. Se non li rendi uguali, il programma non li abbina. Qui fai a mano ciò che il Programma 1 fa in automatico.</p>' +
          '<ol class="lab-elenco"><li><b>Numeri documento:</b> togli il prefisso del tipo (FT, FATT, FAT, NC, PZ, BON, DIST, RIBA, EC, LIQ) con il suo punto, trattino o spazio, e togli gli zeri iniziali dai numeri. Es.: «FT. 0010/2026» → «10/2026».</li>' +
          '<li><b>Importi:</b> il gestionale scrive «2.440,00» (punto = migliaia, virgola = decimali). Come numero è 2440. Il «€» e gli spazi si tolgono.</li></ol>') +
        L.scheda('✍️', 'Prova tu', '', L.modulo('no', campi, [['no', 'Verifica la normalizzazione']])) +
        L.scheda('📋', 'Stato', '', S().normalizzato ? '<p class="lab-nota">✓ Normalizzatore superato.</p>' : '<p class="lab-vuoto">Non ancora superato.</p>');
      L.collega(radice, 'no', {no: X.normalizza}, rendi);
    },
    mastrini: function () {
      var cur = corrente(), m = X.mastro(cur), sc = S().scaricati[cur], t = X.tot(m);
      radice.innerHTML =
        L.scheda('⬇️', 'Scarica il mastro e il suo riscontro', 'Mastro ' + m.cod, '<p>Il <b>mastro</b> è la verità contabile del programma (saldo iniziale, movimenti dell\'anno, saldo finale). Il <b>riscontro</b> è la prova che arriva da fuori: <i>' + e(m.fonte) + '</i></p>' +
          '<p class="lab-nota">Esempio concreto: ' + e(m.esempio) + '</p>' +
          L.modulo('sc', [['mastro', 'Mastro', 'select', cur, opzMastri]], [['sc', 'Scarica mastro e riscontro']])) +
        (sc ? L.scheda('📖', 'Mastro ' + m.cod + ' · ' + m.nome, m.file, tabellaMastro(m)) +
          L.scheda('🔎', 'Riscontro · ' + m.nome, m.fileRisc, tabellaRiscontro(m)) : '<p class="lab-vuoto">Premi «Scarica mastro e riscontro» per vedere le due tabelle.</p>') +
        L.scheda('🧮', 'Quadratura del saldo', 'Saldo iniziale + Dare − Avere = saldo finale',
          '<p>Prima di abbinare riga per riga, controlli che i numeri tornino: <b>saldo iniziale + totale Dare − totale Avere</b> deve dare il <b>saldo finale del programma</b>. Il totale Dare e il totale Avere li ottieni sommando le righe MOVIMENTO del mastro.</p>' +
          L.modulo('qu', [['iniz', 'Saldo iniziale', 'text', ''], ['dare', 'Totale Dare', 'text', ''], ['avere', 'Totale Avere', 'text', ''], ['calc', 'Saldo finale calcolato', 'text', ''],
                          ['erp', 'Saldo finale del programma', 'text', ''], ['scost', 'Scostamento (calcolato − programma)', 'text', '']], [['qu', 'Verifica la quadratura']]) +
          (S().quadrati[cur] ? '<p class="lab-nota">✓ Quadratura già verificata per questo mastro.</p>' : ''));
      var q = radice.querySelector('#qu-esito'); if (q) q.dataset.mastro = cur;
      L.collega(radice, 'sc', {sc: X.scarica}, rendi);
      radice.querySelectorAll('[data-prefisso="qu"] [data-azione]').forEach(function (b) {   // la quadratura vale per il mastro scelto sopra
        b.onclick = function () {
          var out = radice.querySelector('#qu-esito'), v = L.valori(radice, 'qu'); v.mastro = corrente();
          try { var h = X.quadra(v); rendi(); out = radice.querySelector('#qu-esito'); L.esito(out, true, '✓ ' + h); } catch (er) { L.esito(out, false, '⛔ ' + e(er.message)); }
        };
      });
      var sel = radice.querySelector('#sc-mastro'); if (sel) sel.addEventListener('change', function () { S().corrente = sel.value; M.salva(); rendi(); });
    },
    abbinamento: function () {
      var cur = corrente(), m = X.mastro(cur), ris = S().risposte[cur] || {}, fatto = S().abbinati[cur];
      var righe = m.righe.map(function (r) {
        var v = ris[r.id] || {e: '', l: ''};
        var sel = function (suff, lista, val) { return '<select id="ab-' + r.id + '-' + suff + '">' + lista.map(function (o) { return '<option value="' + e(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + e(o[1]) + '</option>'; }).join('') + '</select>'; };
        return [e(r.chiave), e(r.data), '<b>' + e(r.doc) + '</b><br><small>' + e(X.normDoc(r.doc)) + '</small>', e(r.desc), num(r.dare), num(r.avere), sel('e', D.ESITI, v.e), sel('l', D.LIVELLI, v.l)];
      });
      radice.innerHTML =
        L.scheda('🧩', 'Programma 2 · il motore di riconciliazione a livelli', 'Matching a cascata',
          '<ol class="lab-elenco"><li><b>L1 · match esatto:</b> stesso documento (normalizzato), stessa controparte, importo speculare.</li><li><b>L2 · tolleranza:</b> differenza piccola ammessa (abbuono di 1,00, arrotondamenti).</li>' +
          '<li><b>L3 · aggregazione 1:N:</b> un documento chiuso da più movimenti (fattura + nota di credito + pagamento) o un pagamento che chiude più fatture.</li><li><b>L4 · solo riscontro / pattern:</b> voci presenti da una parte sola (fattura non registrata, ammanco di cassa, incasso da abbinare).</li></ol>' +
          '<p class="lab-nota"><b>Esiti:</b> RICONCILIATO (chiuso) · CON TOLLERANZA · CON NOTA DI CREDITO · PARZIALE (agganciato ma non chiude) · PARTITA APERTA (resta un residuo, non è un errore) · ANOMALIA (da verificare).</p>') +
        L.scheda('📂', 'Scegli il mastro', '', L.modulo('am', [['mastro', 'Mastro', 'select', cur, opzMastri]], [['am', 'Apri questo mastro']])) +
        L.scheda('✅', 'Abbina ogni riga del mastro ' + m.cod + ' · ' + m.nome, m.file,
          '<p>Confronta ogni riga con il <b>riscontro</b> qui sotto e scegli <b>esito</b> e <b>livello</b>. Sotto al numero documento vedi in piccolo il numero normalizzato.</p>' +
          '<div data-prefisso="ab">' + L.tabella(['Chiave', 'Data', 'Documento / normalizzato', 'Descrizione', 'Dare›', 'Avere›', 'Esito', 'Livello'], righe) +
          '<div class="lab-azioni"><button type="button" class="lab-btn" data-azione="ab">Verifica gli abbinamenti</button></div><div class="lab-esito" id="ab-esito"></div></div>' +
          (fatto ? '<p class="lab-nota">✓ Abbinamenti corretti per questo mastro. Perché:</p><ul class="lab-elenco">' + m.righe.map(function (r) { return '<li><b>' + e(r.doc) + '</b>: ' + e(r.nota) + '</li>'; }).join('') + '</ul>' : '')) +
        L.scheda('🔎', 'Riscontro · ' + m.nome, m.fileRisc, tabellaRiscontro(m));
      L.collega(radice, 'am', {am: function (v) { S().corrente = v.mastro; M.salva(); return '<!--info--><p class="lab-nota">Mastro aperto.</p>'; }}, rendi);
      var am = radice.querySelector('#am-mastro'); if (am) am.addEventListener('change', function () { S().corrente = am.value; M.salva(); rendi(); });
      var b = radice.querySelector('[data-prefisso="ab"] [data-azione]');
      b.onclick = function () {
        var out = radice.querySelector('#ab-esito'), v = L.valori(radice, 'ab'); v.mastro = cur;
        try { var h = X.abbina(v); rendi(); out = radice.querySelector('#ab-esito'); L.esito(out, true, '✓ ' + h); } catch (er) { L.esito(out, false, '⛔ ' + e(er.message)); }
      };
    },
    pratica: function () {
      var r = X.riepilogo(), ok = S().pratica;
      var righe = r.map(function (x) {
        return [x.cod, e(x.nome), eur(x.t.iniz), eur(x.t.dare), eur(x.t.avere), eur(x.t.calc), eur(x.t.erp), eur(x.t.scost), x.c.ric, x.c.aperte, x.c.anom,
                x.fatto ? '<b>' + x.esito + '</b>' : '<i>da lavorare</i>'];
      });
      radice.innerHTML =
        L.scheda('📑', 'Prospetto di riconciliazione mastrini · allegato al faldone', 'Escluso Mastro Banca',
          '<p>Il prospetto si riempie da solo con il lavoro che hai fatto sui sei mastri. L\'esito per mastro segue una regola fissa: <b>QUADRATO OK</b> se lo scostamento è zero e non ci sono né partite aperte né anomalie; <b>VERIFICA APERTE/ANOMALIE</b> se il saldo torna ma c\'è ancora qualcosa da seguire; <b>SCOSTAMENTO SALDO</b> se i movimenti non portano al saldo del programma.</p>' +
          L.tabella(['Cod.', 'Mastro', 'Saldo iniziale›', 'Dare›', 'Avere›', 'Saldo calcolato›', 'Saldo programma›', 'Scostamento›', 'Riconciliate›', 'Aperte / parziali›', 'Anomalie›', 'Esito'], righe)) +
        L.scheda('🛠️', 'Che cosa fai con le anomalie', '', '<p>Per ogni anomalia o scostamento scegli l\'azione corretta. Il faldone non si chiude «aggiustando» i numeri.</p>' +
          L.modulo('az', D.AZIONI.map(function (a) { return [a.id, 'Mastro ' + a.mastro + ' · ' + a.titolo, 'select', S().azioni ? String(a.giusta) : '', [['', '— scegli l\'azione —']].concat(a.opzioni.map(function (o, k) { return [String(k), o]; }))]; }), [['az', 'Verifica le azioni']]) +
          (S().azioni ? '<ul class="lab-elenco">' + D.AZIONI.map(function (a) { return '<li><b>Mastro ' + a.mastro + ':</b> ' + e(a.perche) + '</li>'; }).join('') + '</ul>' : '')) +
        L.scheda('✍️', 'Firma e chiudi la pratica', '', '<p>Prima di chiudere, rispondi leggendo il prospetto qui sopra.</p>' +
          L.modulo('pr', [['ok', 'Quanti mastri hanno esito «QUADRATO OK»?', 'text', ok ? String(ok.ok) : ''], ['scost', 'Quale mastro ha esito «SCOSTAMENTO SALDO»?', 'select', ok ? ok.scostamento : '', [['', '— scegli —']].concat(opzMastri)]], [['pr', 'Chiudi la pratica']]) +
          (ok ? '<p class="lab-nota">✓ Pratica chiusa.</p>' : '')) +
        L.scheda('♻️', 'Ricomincia il laboratorio', '', '<button type="button" class="lab-btn rosso" id="azzera">Azzera il laboratorio</button>');
      L.collega(radice, 'az', {az: X.azioni}, rendi);
      L.collega(radice, 'pr', {pr: X.chiudi}, rendi);
      radice.querySelector('#azzera').onclick = function () { if (confirm('Azzerare il laboratorio Riconciliazione mastrini?')) { M.azzera(); rendi(); } };
    }
  };
  function rendi() { PAGINE[C.pagina](); }
  rendi();
})();
