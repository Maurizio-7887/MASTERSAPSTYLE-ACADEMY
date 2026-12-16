/* SISTEMA INTEGRATO — Tesoreria: posizione di cassa e previsione, partite aperte, pagamenti F110, estratto conto elettronico. */
(function () {
  'use strict';
  var L = window.LabMotore, U = window.S4UI, SD = window.SD4, TS = window.TS4, C = window.LAB_PAGINA || {};
  var N = SD.avvia(C.chiave), radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, eur = L.eur, n0 = L.n0, fd = L.fd, S = function () { return N.S; };
  var ultima = function () { return S().registrazioni.reduce(function (d, r) { return r.data > d ? r.data : d; }, S().avviato || '2027-01-01'); };
  var dataSel = function (k, def) { return radice.dataset[k] || def || ultima(); };
  var filtroData = function (k, etichetta) { return '<div class="lab-filtro"><label>' + etichetta + ' <input type="date" id="fd" value="' + dataSel(k) + '"></label></div>'; };
  var legaData = function (k) { var x = radice.querySelector('#fd'); if (x) x.onchange = function () { radice.dataset[k] = this.value; rendi(); }; };
  var banche = function () { return N.contiBancari().map(function (c) { return [c.codice, c.codice + ' · ' + c.nome]; }); };
  var ESEMPIO = ['2027-06-08;-10980;SEPA SCT ADDEBITO DISTINTA F110-001 ACCIAIERIE UMBRE', '2027-06-09;18651,36;BONIFICO DA BETA COSTRUZIONI SRL RIF FT 90000002',
    '2027-06-10;12383;BONIFICO COMUNE DI GAMMA MANDATO 145 FT 90000004', '2027-06-11;10043,04;BONIFICO DELTA NOLEGGI SRL', '2027-06-12;4800;BONIFICO EDIL SIGMA SRL',
    '2027-06-15;-18,50;COMMISSIONI E SPESE TENUTA CONTO', '2027-06-15;3,11;INTERESSI CREDITORI NETTI'].join('\n');
  var PAGINE = {
    posizione: function () {
      var dal = dataSel('dal', '2027-06-01'), p = TS.previsione(dal, 6);
      var minSaldo = Math.min.apply(null, [p.banca].concat(p.colonne.map(function(c){return c.saldoFinale;}))), deficit = p.colonne.find(function(c){return c.saldoFinale < 0;});
      radice.innerHTML = U.avviso(S()) + '<div class="lab-filtro"><label>Previsione dal <input type="date" id="fd" value="' + dal + '"></label></div>' +
        '<div class="kpi4"><div><b>' + eur(p.banca) + '</b><span>banca + banca in transito al ' + fd(dal) + '</span></div><div><b>' + eur(p.scaduti.incassi) + '</b><span>crediti già scaduti (da sollecitare)</span></div>' +
        '<div><b>' + eur(p.scaduti.pagamenti) + '</b><span>debiti già scaduti</span></div><div><b>' + eur(p.colonne.slice(-1)[0].saldoFinale) + '</b><span>saldo previsto fra 6 settimane (se tutti pagano)</span></div></div>' +
        '<p class="lab-nota" role="status"><b>Saldo minimo osservato: ' + eur(minSaldo) + '</b> · ' + (deficit ? 'Prima settimana con saldo finale negativo: ' + fd(deficit.dal) : 'Nessun saldo finale settimanale negativo previsto') + '. Indicatore sui saldi settimanali, non infragiornalieri.</p>' +
        L.scheda('📈', 'Previsione di liquidità per settimana', 'FF7B · Cash Flow Analyzer', L.tabella(['Settimana', 'Saldo iniziale›', 'Incassi attesi›', 'Pagamenti attesi›', 'Saldo finale›'], p.colonne.map(function (c) {
          return [fd(c.dal) + ' – ' + fd(c.al), eur(c.saldoIniziale), eur(c.incassi), eur(c.pagamenti), '<b>' + eur(c.saldoFinale) + '</b>']; })) +
          '<p class="lab-nota">Fonti: partite aperte dei clienti (conto 11) e dei fornitori (conto 20) alla loro scadenza, stipendi a fine mese e F24 al 16 del mese dopo. Il primo saldo iniziale comprende già i crediti e i debiti scaduti, come se si incassassero subito: è il caso migliore.</p>') +
        L.scheda('🏦', 'Posizione di cassa', 'FF7A', L.tabella(['Conto', 'Descrizione', 'Saldo›'], TS.posizione(dal).map(function (c) { return [c.conto, e(c.nome), eur(c.saldo)]; }).concat([['18', 'Banca c/transito (bonifici F110 non ancora addebitati)', eur(TS.saldoBanca('18', dal))], ['Totale', 'Conti bancari + transito alla data selezionata', eur(p.banca)]])) +
          '<p class="lab-nota">Conti distinti, senza saldi precompilati. Il conto 10 resta il predefinito degli altri flussi (F110, incassi, paghe, Ri.Ba., factoring). Saldi negativi = scoperti simulati, non liquidità disponibile.</p>') +
        L.scheda('🔁', 'Giroconto tra banche simulate', 'Solo trasferimento interno', L.modulo('gc', [['da', 'Dal conto', 'select', '10', banche()], ['a', 'Al conto', 'select', '10.02', banche()], ['importo', 'Importo €', 'num'], ['data', 'Data', 'date', dal]], [['gc', 'Registra il giroconto']]));
      legaData('dal');
      L.collega(radice, 'gc', {gc: TS.giroconto}, rendi);
    },
    partite: function () {
      var alla = dataSel('alla'), lato = radice.dataset.lato || 'cliente', p = TS.partite(lato, null, alla), a = TS.anzianita(lato, alla), q = TS.quadraturaPartite(lato, alla);
      radice.innerHTML = U.avviso(S()) + '<div class="lab-filtro"><label>Partite <select id="lato"><option value="cliente"' + (lato === 'cliente' ? ' selected' : '') + '>clienti (FBL5N)</option><option value="fornitore"' + (lato === 'fornitore' ? ' selected' : '') + '>fornitori (FBL1N)</option></select></label> <label>alla data <input type="date" id="fd" value="' + alla + '"></label></div>' +
        L.scheda('📒', 'Partite aperte', lato === 'cliente' ? 'FBL5N' : 'FBL1N', L.tabella(['Partner', 'Documento', 'Data', 'Scadenza', 'Giorni di ritardo›', 'Importo›', 'Aperto›', 'Valuta'], p.map(function (x) {
          var rit = x.scadenza ? Math.round((Date.parse(alla) - Date.parse(x.scadenza)) / 864e5) : 0;
          return [e(x.nome), x.doc, fd(x.data), fd(x.scadenza), rit > 0 ? '<b>' + rit + '</b>' : '', eur(x.importo), eur(x.aperto), x.valuta + (x.apertoValuta != null ? ' ' + eur(x.apertoValuta) : '')]; }), 'Nessuna partita aperta.') +
          '<p class="lab-nota">Pareggio come nei grandi ERP: un incasso con il riferimento chiude quella fattura; senza riferimento chiude le partite più vecchie. Le note di credito riducono le fatture.</p>') +
        L.scheda('⏳', 'Anzianità dei ' + (lato === 'cliente' ? 'crediti' : 'debiti'), 'S_ALR_87012178', L.tabella(['Partner'].concat(a.fasce.map(function (f) { return f + '›'; })), Object.keys(a.righe).map(function (k) { var r = a.righe[k]; return [e(r.nome)].concat(a.fasce.map(function (f) { return r[f] ? eur(r[f]) : ''; })); }), 'Nessuna partita.'));
      radice.innerHTML += L.scheda('⚖', 'Quadratura partite e contabilità generale', 'Conto ' + q.conto + ' — ' + fd(alla),
        '<p class="lab-nota"><b>' + (q.ok ? 'Quadratura verificata' : 'Differenze da verificare') + '</b> — Saldo GL: ' + eur(q.saldo) + ' · Partite: ' + eur(q.residuo) + ' · Differenza: ' + eur(q.differenza) + '</p>' +
        L.tabella(['Partner', 'Saldo GL›', 'Partite aperte›', 'Differenza›', 'Esito'], q.righe.map(function (v) {
          return [e(v.partner), eur(v.saldo), eur(v.residuo), eur(v.differenza), Math.abs(v.differenza) < 0.005 ? 'OK' : 'Da verificare'];
        }), 'Nessun partner.') + '<p class="lab-nota">Controllo diagnostico alla data selezionata: non modifica le scritture. Verificare anche eventuali movimenti senza partner.</p>');
      radice.querySelector('#lato').onchange = function () { radice.dataset.lato = this.value; rendi(); };
      legaData('alla');
    },
    pagamenti: function () {
      var data = dataSel('dp', '2027-06-07'), prop = TS.propostaPagamenti({data: data}), runs = TS.T().pagamenti, ult = runs.slice(-1)[0];
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('💸', 'Programma di pagamento automatico', 'F110', '<div class="lab-filtro"><label>Data di esecuzione <input type="date" id="fd" value="' + data + '"></label></div>' +
          L.tabella(['Fornitore', 'Documento', 'Scadenza', 'Importo›'], prop.map(function (x) { return [e(x.nome), x.doc, fd(x.scadenza), eur(x.aperto)]; }), 'Nessuna partita scaduta da pagare a questa data.') +
          L.modulo('pg', [['data', 'Data di esecuzione', 'date', data]], [['pg', 'Esegui il pagamento (bonifici SEPA)']]) +
          '<p class="lab-nota">Proposta → controllo → esecuzione: D 20 Fornitore / A 18 Banca c/transito. Il conto 18 si chiude quando la banca addebita la distinta (estratto conto).</p>') +
        L.scheda('🧾', 'File di bonifico SEPA', 'pain.001.001.03', ult ? '<pre style="font-size:11px;white-space:pre-wrap;max-height:280px;overflow:auto">' + e(TS.sepa(ult)) + '</pre>' : '<p class="lab-vuoto">Nessuna distinta ancora.</p>') + '</div>' +
        L.scheda('📚', 'Distinte di pagamento', 'F110 · registro', L.tabella(['Distinta', 'Data', 'Beneficiari', 'Totale›', 'Contabile', 'Addebitata in banca'], runs.map(function (r) { return [r.numero, fd(r.data), e(r.partite.map(function (x) { return x.nome; }).join(', ')), eur(r.totale), r.contabile, r.addebitato ? fd(r.addebitato) : '<b>non ancora</b>']; }), 'Nessuna.'));
      legaData('dp');
      L.collega(radice, 'pg', {pg: TS.eseguiPagamenti}, rendi);
    },
    estratti: function () {
      var es = TS.T().estratti, sel = es.find(function (x) { return String(x.numero) === radice.dataset.es; }) || es.slice(-1)[0];
      var aperti = sel ? sel.righe.filter(function (x) { return x.stato === 'da abbinare'; }) : [];
      var ric = sel ? TS.riconciliazione(sel.numero) : null;
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('📥', 'Carica l\'estratto conto elettronico', 'FF_5 · CBI / camt.053', L.modulo('ec', [['banca', 'Conto bancario', 'select', '10', banche()], ['data', 'Data dell\'estratto', 'date', '2027-06-15'], ['righe', 'Movimenti (data;importo;descrizione)', 'text', '']], [['ec', 'Carica estratto']]) +
          '<p class="lab-nota">Una riga per movimento. <button type="button" class="lab-btn sec" id="esempio">Usa l\'estratto di esempio di giugno</button></p>') +
        (sel ? L.scheda('🔗', 'Abbinamento automatico', 'regole di ricerca', L.modulo('ab', [], [['ab', 'Abbina e registra l\'estratto n. ' + sel.numero]]) +
          '<ul class="lab-elenco"><li>pagamento F-53 già registrato sullo stesso conto: riferimento contabile oppure data e importo univoci → riconcilia senza doppio addebito</li><li>addebito uguale a una distinta F110 (solo conto 10) → chiude il conto 18</li><li>riferimento di una fattura nella descrizione → chiude quella fattura</li><li>importo uguale a una sola partita aperta → la chiude</li><li>«commissioni / spese» → conto 58 · «interessi» → conto 59</li></ul>') : '') + '</div>' +
        (sel ? L.scheda('🏦', 'Estratto n. ' + sel.numero + ' del ' + fd(sel.data), 'FEBAN · righe', '<div class="lab-filtro"><label>Estratto da consultare <select id="tes-estratto">' + es.map(function(x){return '<option value="' + e(String(x.numero)) + '"' + (x.numero === sel.numero ? ' selected' : '') + '>' + e(String(x.numero)) + ' · ' + fd(x.data) + '</option>';}).join('') + '</select></label></div><p class="lab-nota" role="status">Righe totali: ' + sel.righe.length + ' · Da abbinare: ' + aperti.length + '</p>' + L.tabella(['Riga', 'Data', 'Descrizione', 'Importo›', 'Stato', 'Regola', 'Contabile'], sel.righe.map(function (x) {
            return [x.id, fd(x.data), e(x.descrizione), eur(x.importo), x.stato === 'da abbinare' ? '<b>da abbinare</b>' : x.stato, e(x.regola || ''), x.contabile || '']; })) +
          (aperti.length ? '<h3 class="lab-h3">Abbinamento manuale (FEBAN)</h3>' + L.modulo('mn', [['riga', 'Riga', 'select', '', aperti.map(function (x) { return [x.id, x.id + ' · ' + x.descrizione + ' · ' + eur(x.importo)]; })],
            ['giaRegistrato', 'Contabile F-53 già registrato (non crea scritture)', 'text'], ['cliente', 'oppure cliente (incasso)', 'select', '', [['', '—']].concat(U.clienti(S()))], ['doc', 'Fattura da chiudere (vuoto = in conto, le più vecchie)', 'text'], ['fornitore', 'oppure fornitore', 'select', '', [['', '—']].concat(U.fornitori(S()))], ['conto', 'oppure conto', 'text']], [['mn', 'Registra la riga']]) : '') +
          '<p class="lab-nota">Riconciliazione: saldo dell\'estratto ' + eur(ric.saldoBanca) + ' · saldo del conto ' + e(sel.contoBanca || '10') + ' al ' + fd(sel.data) + ' ' + eur(ric.saldoConto) + ' → ' + (ric.ok ? '<b>✓ quadrano</b>' : '<b>⚠ ' + ric.daRegistrare.length + ' righe da registrare / differenza ' + eur(ric.saldoBanca - ric.saldoConto) + ' €</b>') + '</p>') : '');
      var scelta = radice.querySelector('#tes-estratto'); if (scelta) scelta.onchange = function(){var x = es.find(function(v){return String(v.numero) === scelta.value;}); if(x){radice.dataset.es = x.numero; rendi();}};
      var inp = radice.querySelector('#ec-righe'); if (inp) { var ta = document.createElement('textarea'); ta.id = 'ec-righe'; ta.rows = 7; ta.style.cssText = 'width:100%;font-family:ui-monospace,monospace;font-size:12px'; inp.replaceWith(ta); }
      var b = radice.querySelector('#esempio'); if (b) b.onclick = function () { radice.querySelector('#ec-righe').value = ESEMPIO; };
      L.collega(radice, 'ec', {ec: function (v) { var r = TS.caricaEstratto(v); radice.dataset.es = TS.T().estratti.slice(-1)[0].numero; return r; }}, rendi);
      if (sel) { L.collega(radice, 'ab', {ab: function () { return TS.abbina({estratto: sel.numero}); }}, rendi); L.collega(radice, 'mn', {mn: function (v) { v.estratto = sel.numero; return TS.manuale(v); }}, rendi); }
    },
  };
  var etPart = function (p) { return p.doc + ' · ' + p.nome + ' · ' + eur(p.aperto) + ' · scade ' + fd(p.scadenza); };
  PAGINE.riba = function () {
    var RB = window.RB4, lib = RB.partiteLibere(), rb = RB.T().riba;
    radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
      L.scheda('🧾', 'Presenta le Ri.Ba. in banca', 'F110 Ri.Ba. · distinta SBF', L.modulo('rp', [['fattura', 'Fattura del cliente', 'select', '', lib.length ? lib.map(function (p) { return [p.doc, etPart(p)]; }) : [['', '— nessuna partita aperta —']]],
        ['scadenza', 'Scadenza della Ri.Ba. (vuoto = quella della fattura)', 'date'], ['anticipo', 'Anticipo salvo buon fine %', 'num', 80], ['commissione', 'Commissione di presentazione €', 'num', 4], ['data', 'Data di presentazione', 'date']], [['rp', 'Presenta la distinta']]) +
        '<p class="lab-nota">Con l\'anticipo <b>salvo buon fine</b> la banca accredita subito una parte (D 10 / A 36), ma il credito resta sul cliente: se il cliente non paga, l\'anticipo si restituisce.</p>') +
      L.scheda('📬', 'Esito alla scadenza', 'buon fine · insoluto', L.modulo('re', [['riba', 'Ri.Ba. presentata', 'select', '', U.lista(rb.filter(function (x) { return x.stato === 'presentata'; }), function (x) { return x.numero + ' · ' + x.nome + ' · ' + eur(x.importo) + ' · scade ' + fd(x.scadenza); }, '— nessuna Ri.Ba. in attesa —')],
        ['risultato', 'Esito', 'select', 'pagata', [['pagata', 'pagata (buon fine)'], ['insoluta', 'insoluta']]], ['spese', 'Spese di insoluto €', 'num'], ['data', 'Data dell\'esito', 'date']], [['re', 'Registra l\'esito']]) +
        '<p class="lab-nota">Buon fine: D 36 anticipo + D 10 differenza / A 11 cliente (la fattura si chiude). Insoluto: D 36 / A 10 restituzione dell\'anticipo, D 58 spese; il credito resta aperto e si sollecita il cliente.</p>') + '</div>' +
      L.scheda('📋', 'Portafoglio Ri.Ba.', 'distinte', L.tabella(['Ri.Ba.', 'Fattura', 'Cliente', 'Importo›', 'Scadenza', 'Presentata', 'Anticipo›', 'Stato'], rb.map(function (x) {
        return [x.numero, x.fattura, e(x.nome), eur(x.importo), fd(x.scadenza), fd(x.presentata), eur(x.anticipo), x.stato + (x.esito ? ' il ' + fd(x.esito) : '')]; }), 'Nessuna Ri.Ba.') +
        '<p class="lab-nota">Banca c/anticipi SBF (36): ' + eur(-N.saldo('36')) + ' €.</p>');
    L.collega(radice, 'rp', {rp: RB.presentaRiba}, rendi); L.collega(radice, 're', {re: RB.esitoRiba}, rendi);
  };
  PAGINE.factoring = function () {
    var RB = window.RB4, lib = RB.partiteLibere(), fc = RB.T().factoring;
    radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
      L.scheda('🤝', 'Cedi una fattura al factor', 'factoring · cessione del credito', L.modulo('fc', [['fattura', 'Fattura del cliente', 'select', '', lib.length ? lib.map(function (p) { return [p.doc, etPart(p)]; }) : [['', '— nessuna partita aperta —']]],
        ['modo', 'Tipo di cessione', 'select', 'soluto', [['soluto', 'pro soluto (il rischio passa al factor)'], ['solvendo', 'pro solvendo (il rischio resta a noi)']]], ['factor', 'Società di factoring', 'text', 'Factor Italia SpA'],
        ['anticipo', 'Anticipo %', 'num', 90], ['commissione', 'Commissione %', 'num', 2], ['data', 'Data della cessione', 'date']], [['fc', 'Cedi il credito']]) +
        '<p class="lab-nota">Pro soluto: il credito esce dal cliente (D 15 Crediti verso factor / A 11), la commissione è un onere (55), l\'anticipo arriva in banca. Pro solvendo: il credito resta sul cliente e l\'anticipo è un debito verso il factor (37).</p>') +
      L.scheda('🏁', 'Il cliente paga il factor', 'chiusura del contratto', L.modulo('fx', [['factoring', 'Contratto', 'select', '', U.lista(fc.filter(function (x) { return x.stato === 'ceduta'; }), function (x) { return x.numero + ' · pro ' + x.modo + ' · ' + x.nome + ' · ' + eur(x.importo); }, '— nessun contratto aperto —')],
        ['data', 'Data', 'date']], [['fx', 'Registra il saldo dal factor']]) + '<p class="lab-nota">Il factor incassa dal cliente e ci accredita la differenza: importo − anticipo − commissione.</p>') + '</div>' +
      L.scheda('📋', 'Contratti di factoring', '', L.tabella(['Contratto', 'Fattura', 'Cliente', 'Tipo', 'Importo›', 'Anticipo›', 'Commissione›', 'Stato'], fc.map(function (x) {
        return [x.numero, x.fattura, e(x.nome), 'pro ' + x.modo, eur(x.importo), eur(x.anticipo), eur(x.commissione), x.stato + (x.chiusa ? ' il ' + fd(x.chiusa) : '')]; }), 'Nessun contratto.') +
        '<p class="lab-nota">Crediti verso factor (15): ' + eur(N.saldo('15')) + ' € · Debiti verso factor (37): ' + eur(-N.saldo('37')) + ' €.</p>');
    L.collega(radice, 'fc', {fc: RB.cedi}, rendi); L.collega(radice, 'fx', {fx: RB.chiudiFactoring}, rendi);
  };
  PAGINE.anticipi = function () {
    var RB = window.RB4, lib = RB.partiteLibere(), an = RB.T().anticipi;
    radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
      L.scheda('⏩', 'Chiedi l\'anticipo di una fattura', 'anticipo su fatture · conto 38', L.modulo('an', [['fattura', 'Fattura del cliente', 'select', '', lib.length ? lib.map(function (p) { return [p.doc, etPart(p)]; }) : [['', '— nessuna partita aperta —']]],
        ['percentuale', 'Percentuale anticipata dalla banca %', 'num', 80], ['commissione', 'Commissione €', 'num', 30], ['data', 'Data dell\'accredito', 'date']], [['an', 'Registra l\'anticipo']]) +
        '<p class="lab-nota">La banca presta subito una parte della fattura emessa: D 10 Banca (al netto della commissione) + D 58 Commissione / A 38 Banca c/anticipi su fatture. Il credito <b>resta sul cliente</b> (11): la fattura è solo una garanzia. È un debito verso la banca a breve termine.</p>') +
      L.scheda('🏁', 'Il cliente paga: estingui l\'anticipo', 'rientro', L.modulo('ae', [['anticipo', 'Anticipo', 'select', '', U.lista(an.filter(function (x) { return !x.estinto; }), function (x) { return x.numero + ' · ' + x.nome + ' · fattura ' + x.fattura + ' · ' + eur(x.importo); }, '— nessun anticipo aperto —')],
        ['interessi', 'Interessi addebitati €', 'num'], ['data', 'Data', 'date']], [['ae', 'Registra l\'estinzione']]) +
        '<p class="lab-nota">Prima si registra l\'incasso del cliente (Vendite → Incassi, D 10 / A 11); poi la banca trattiene l\'anticipo con gli interessi: D 38 + D 60 Interessi passivi / A 10.</p>') + '</div>' +
      L.scheda('📋', 'Anticipi su fatture', '', L.tabella(['Anticipo', 'Fattura', 'Cliente', 'Fattura €›', '%', 'Anticipo €›', 'Commissione›', 'Data', 'Estinto'], an.map(function (x) {
        return [x.numero, x.fattura, e(x.nome), eur(x.fatturaImporto), L.n0(x.perc), eur(x.importo), eur(x.commissione), fd(x.data), x.estinto ? fd(x.estinto) : 'no']; }), 'Nessun anticipo.') +
        '<p class="lab-nota">Banca c/anticipi su fatture (38): ' + eur(-N.saldo('38')) + ' €.</p>');
    L.collega(radice, 'an', {an: RB.anticipoFattura}, rendi); L.collega(radice, 'ae', {ae: RB.estinguiAnticipo}, rendi);
  };
  function rendi() { (PAGINE[C.pagina] || PAGINE.posizione)(); }
  rendi();
})();
