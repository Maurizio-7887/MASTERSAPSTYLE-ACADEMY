/* SISTEMA INTEGRATO — Gruppo e consolidato: società del gruppo e cambi, vendita intercompany, consolidato con conversione. */
(function () {
  'use strict';
  var L = window.LabMotore, U = window.S4UI, SD = window.SD4, G = window.GR4, C = window.LAB_PAGINA || {};
  var N = SD.avvia(C.chiave), radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, eur = L.eur, n0 = L.n0, fd = L.fd, S = function () { return N.S; };
  var base = window.location.pathname.split('/s4/')[0] + '/s4/';
  var nonAttivo = function () { return G.attivo() ? '' : '<div class="lab-esito ko">⚠ Il gruppo non è ancora attivo: costituisci prima la società 2000 nella pagina <a href="' + base + 'gruppo/">Società del gruppo</a>.</div>'; };
  var fattIC = function () { return (S().fatture || []).filter(function (f) { return G.isIC(f.cliente); }); };
  var tabReg = function (soc, lista) { return L.tabella(['Registrazione', 'Data', 'Descrizione', 'Righe'], lista.slice().reverse().map(function (r) { return [r.numero, fd(r.data), e(r.descrizione), r.righe.map(function (x) { return (x.dareAvere === 'DARE' ? 'D ' : 'A ') + x.conto + ' ' + G.fmt(soc, x.importo); }).join(' · ')]; }), 'Nessuna registrazione nella società ' + soc + '.'); };
  var saldiSoc = function (soc) { var b = G.bilancioSoc(soc); return L.tabella(['Conto', 'Descrizione', 'Saldo›'], Object.keys(G.CONTI2).filter(function (k) { return b[k]; }).map(function (k) { return [k, G.CONTI2[k][0], G.fmt(soc, b[k])]; }), 'Nessun saldo.'); };
  var tasso = function (t) { return String(t).replace('.', ','); };
  var PAGINE = {
    societa: function () {
      var g = G.G(), a2 = G.attivo('2000'), a3 = G.attivo('3000');
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🏢', 'Le società del gruppo', 'struttura organizzativa', L.tabella(['Società', 'Nome', 'Paese · valuta', 'Ruolo', 'Organizzazione commerciale'], [
          ['1000', 'Ferro & Transenne S.r.l.', 'Italia · EUR', 'capogruppo: produce e vende', '1000'],
          ['2000', 'F&T Distribuzione S.r.l.', 'Italia · EUR', a2 ? 'controllata al 100%, commerciale, dal ' + fd(g.attivo) : '<b>da costituire</b>', '2000'],
          ['3000', 'F&T USA Inc.', 'Stati Uniti · USD', a3 ? 'controllata al 100%, filiale commerciale, dal ' + fd(g.soc3000.attivo) + ' (cambio storico ' + tasso(g.soc3000.storico) + ')' : '<b>da costituire</b>', '3000']]) +
          (!a2 ? L.modulo('ga', [['data', 'Data di costituzione della 2000', 'date'], ['capitale', 'Capitale versato dalla capogruppo (€)', 'num', '50000']], [['ga', 'Costituisci la società 2000']])
            : !a3 ? L.modulo('gu', [['data', 'Data di costituzione della 3000', 'date'], ['capitale', 'Capitale versato ($)', 'num', '54000'], ['tasso', 'Cambio del giorno: dollari per 1 euro', 'num', '1,08']], [['gu', 'Costituisci la società 3000 (USA)']]) : '') +
          '<p class="lab-nota">Esempio concreto: la Ferro & Transenne apre una commerciale per le grandi imprese italiane (2000) e una filiale negli Stati Uniti (3000). Le controllate non hanno magazzino: la merce parte dalla fabbrica della 1000 direttamente al cliente, la 1000 fattura alla controllata a prezzo di trasferimento e la controllata fattura al cliente. Alla costituzione la 1000 paga il capitale e registra la <b>partecipazione</b> (D 09.50 / A 10 Banca).</p>') +
        L.scheda('💶', 'Prezzo di trasferimento', 'PR00 intercompany', (a2 ? L.modulo('gp', [['ricarico', 'Ricarico sul costo standard (%)', 'num', String(g.ricarico)]], [['gp', 'Salva il ricarico']]) +
          L.tabella(['Materiale', 'Costo standard›', 'Prezzo di trasferimento›'], ['TR-STD', 'TR-ALTA', 'TR-PED'].filter(function (k) { return S().materiali[k]; }).map(function (k) { return [k, eur(S().materiali[k].std), '<b>' + eur(G.prezzoIC(k)) + '</b>']; }))
          : '<p class="lab-nota">Si imposta dopo la costituzione.</p>') +
          '<p class="lab-nota">È il prezzo a cui la 1000 vende alle controllate: costo pieno + un ricarico, come con un cliente qualsiasi (principio di libera concorrenza). Resta in euro anche verso la filiale USA: il rischio di cambio lo porta la 3000.</p>') +
        L.scheda('💱', 'Cambi EUR/USD', 'OB08 · tipo M', L.modulo('gx', [['data', 'Data', 'date'], ['tasso', 'Dollari per 1 euro', 'num']], [['gx', 'Salva il cambio']]) +
          L.tabella(['Data', '1 € = $›'], g.cambi.slice().reverse().slice(0, 12).map(function (c) { return [fd(c.data), tasso(c.tasso)]; }), 'Nessun cambio: inseriscine uno (es. 1,08).') +
          '<p class="lab-nota">Servono per la 3000: ogni registrazione in dollari usa il cambio del giorno; il consolidato usa il cambio di chiusura, il cambio medio del periodo e il cambio storico del capitale.</p>') +
        '</div>' +
        L.scheda('📒', 'Libro giornale della società 2000 (EUR)', 'FB03 · società 2000', tabReg('2000', a2 ? G.reg('2000') : []) + saldiSoc('2000')) +
        (a3 ? L.scheda('📒', 'Libro giornale della società 3000 (USD)', 'FB03 · società 3000', tabReg('3000', G.reg('3000')) + saldiSoc('3000')) : '');
      L.collega(radice, 'ga', {ga: G.attiva}, rendi); L.collega(radice, 'gu', {gu: G.attiva3000}, rendi);
      L.collega(radice, 'gp', {gp: G.impostaRicarico}, rendi); L.collega(radice, 'gx', {gx: G.impostaCambio}, rendi);
    },
    intercompany: function () {
      if (!G.attivo()) { radice.innerHTML = nonAttivo(); return; }
      var g = G.G(), cli = [];
      Object.keys(G.SOCIETA).forEach(function (soc) { if (!G.attivo(soc)) return; Object.keys(G.SOCIETA[soc].clienti).forEach(function (k) { cli.push([k, soc + ' · ' + k + ' — ' + G.SOCIETA[soc].clienti[k].nome]); }); });
      var fatt = U.vendibili ? U.vendibili(S()).filter(function (x) { return S().materiali[x[0]].tipo === 'FERT'; }) : [['TR-STD', 'TR-STD']];
      var daRicevere = fattIC().filter(function (f) { return !G.ricevuta(f); }), daPagare = fattIC().filter(function (f) { return G.ricevuta(f) && !f.pagata && !f.pagata2000; });
      var soc = function (o) { return o.societa || '2000'; };
      var daFatt = g.ordini.filter(function (o) { var c = G.consegna1(o); return !o.fattura && c && c.pgi !== false; }), daInc = g.ordini.filter(function (o) { return o.fattura && !o.incassato; });
      var stato = function (o) { var c = G.consegna1(o), f = G.fattura1(o);
        return [!c ? 'da consegnare dalla 1000' : c.pgi === false ? 'in prelievo nella 1000' : 'merce partita il ' + fd(typeof c.pgi === 'string' ? c.pgi : c.data), f ? 'fattura IC ' + f.numero + (G.ricevuta(f) ? ' registrata dalla ' + soc(o) : ' <b>da registrare nella ' + soc(o) + '</b>') : 'fattura IC da emettere (1000)', o.fattura ? 'fatturato al cliente' + (o.incassato ? ', incassato' : '') : 'cliente da fatturare'].join(' · '); };
      radice.innerHTML = U.avviso(S()) +
        L.scheda('🔁', 'Il flusso della vendita intercompany', 'controllata → 1000 → cliente', '<ol class="lab-nota" style="margin:0 0 0 18px"><li><b>Controllata · VA01</b>: ordine del cliente esterno (qui sotto).</li><li><b>1000</b>: nasce da solo l\'ordine verso il cliente intercompany a prezzo di trasferimento.</li>' +
          '<li><b>1000 · VL01N e uscita merci</b> in <a href="' + base + 'vendite/consegne">Vendite → Consegne</a>: costo del venduto nella 1000.</li><li><b>1000 · VF01</b> in <a href="' + base + 'vendite/fatture">Vendite → Fatture</a>: è la fattura intercompany (alla 3000 non imponibile art. 8).</li>' +
          '<li><b>Controllata · MIRO</b>: registra la fattura ricevuta (qui sotto). La 3000 la registra in dollari al cambio del giorno.</li><li><b>Controllata</b>: fattura al cliente, incasso, pagamento alla capogruppo; la 3000 valuta a fine mese il debito in euro.</li></ol>') +
        '<div class="lab-griglia">' +
        L.scheda('🆕', '1 · Ordine del cliente nella controllata', 'VA01 · org. commerciale 2000 / 3000', L.modulo('io', [['cliente', 'Cliente (società · codice)', 'select', 'K2100', cli], ['materiale', 'Materiale', 'select', 'TR-STD', fatt], ['qta', 'Quantità (pz)', 'num'], ['prezzo', 'Prezzo al cliente (€ per la 2000, $ per la 3000)', 'num'], ['data', 'Data ordine', 'date'], ['consegna', 'Consegna richiesta', 'date']], [['io', 'Salva l\'ordine']]) +
          '<p class="lab-nota">Il prezzo al cliente deve stare sopra il prezzo di trasferimento (TR-STD: ' + eur(G.prezzoIC('TR-STD')) + ' €; per la 3000 convertito al cambio del giorno).</p>') +
        L.scheda('📥', '5 · La controllata registra la fattura intercompany', 'MIRO · EDI', L.modulo('ir', [['fattura', 'Fattura della 1000 a una controllata', 'select', '', U.lista(daRicevere, function (f) { return f.numero + ' · ' + f.cliente + ' · ' + n0(f.qta) + ' ' + f.materiale + ' · ' + eur(f.totale) + ' €'; }, '— nessuna fattura intercompany da registrare —')], ['data', 'Data di registrazione', 'date']], [['ir', 'Registra nella controllata']])) +
        L.scheda('🧾', '6 · Fattura al cliente esterno', 'VF01 · società 2000 / 3000', L.modulo('if', [['ordine', 'Ordine della controllata', 'select', '', U.lista(daFatt, function (o) { return o.numero + ' · ' + G.nome(o.cliente) + ' · ' + n0(o.qta) + ' ' + o.materiale; }, '— nessun ordine con merce già partita —')], ['data', 'Data fattura', 'date']], [['if', 'Fattura il cliente']])) +
        L.scheda('💰', '7 · Incassi e pagamenti', 'F-28 · F-53', L.modulo('ii', [['ordine', 'Incasso dal cliente della controllata', 'select', '', U.lista(daInc, function (o) { return o.numero + ' · ' + G.nome(o.cliente) + ' · ' + G.fmt(soc(o), o.totale); }, '— niente da incassare —')], ['data', 'Data', 'date']], [['ii', 'Registra l\'incasso']]) +
          L.modulo('ip', [['fattura', 'Fattura intercompany da pagare alla 1000', 'select', '', U.lista(daPagare, function (f) { return f.numero + ' · ' + f.cliente + ' · ' + eur(f.totale) + ' €'; }, '— niente da pagare —')], ['data', 'Data', 'date']], [['ip', 'Paga la capogruppo']]) +
          '<p class="lab-nota">Il pagamento fa due registrazioni: nella controllata D debito verso la capogruppo / A banca (la 3000 compra euro: se il cambio è cambiato nasce una differenza cambio); nella 1000 l\'incasso F-28 dal cliente intercompany.</p>') +
        (G.attivo('3000') ? L.scheda('💱', '8 · Fine mese della 3000: valutazione del debito in euro', 'FAGL_FCV · società 3000', L.modulo('iv', [['al', 'Data di valutazione', 'date']], [['iv', 'Valuta al cambio di chiusura']]) +
          '<p class="lab-nota">Il debito della 3000 verso la capogruppo è in euro. A fine mese si porta al cambio di chiusura: se il dollaro si è indebolito servono più dollari per lo stesso debito (perdita su cambi), se si è rafforzato ne servono meno (utile).</p>') : '') +
        '</div>' +
        L.scheda('📋', 'Ordini delle controllate', 'VA05 · flusso documenti', L.tabella(['Ordine', 'Società', 'Data', 'Cliente', 'Materiale', 'Q.tà›', 'Prezzo›', 'Prezzo IC (€)›', 'Ordine IC nella 1000', 'Stato'], g.ordini.slice().reverse().map(function (o) {
          return [o.numero, soc(o), fd(o.data), e(G.nome(o.cliente)), o.materiale, n0(o.qta), G.fmt(soc(o), o.prezzo), eur(o.prezzoIC), o.ordine1000, stato(o)]; }), 'Nessun ordine delle controllate.'));
      L.collega(radice, 'io', {io: G.ordine}, rendi); L.collega(radice, 'ir', {ir: G.riceviFattura}, rendi); L.collega(radice, 'if', {if: G.fatturaCliente}, rendi);
      L.collega(radice, 'ii', {ii: G.incassoCliente}, rendi); L.collega(radice, 'ip', {ip: G.pagaIC}, rendi); L.collega(radice, 'iv', {iv: G.valuta3000}, rendi);
    },
    consolidato: function () {
      if (!G.attivo()) { radice.innerHTML = nonAttivo(); return; }
      var u = G.G().ultimoConsolidato;
      radice.innerHTML = U.avviso(S()) + L.scheda('🧮', 'Consolidato del gruppo', 'riconciliazione IC · conversione · eliminazioni', L.modulo('gc', [['al', 'Situazione alla data', 'date', u ? u.al : '']], [['gc', 'Calcola il consolidato']]) +
        '<p class="lab-nota">Il consolidato mostra il gruppo come se fosse una sola impresa. Quattro passi: <b>1)</b> riconciliare le partite fra le società (se una controllata non ha registrato una fattura, i due lati non coincidono); <b>2)</b> convertire in euro il bilancio della filiale USA; <b>3)</b> sommare i bilanci; <b>4)</b> eliminare le operazioni interne: la partecipazione contro il capitale delle controllate, le vendite della 1000 alle controllate contro i loro acquisti, i crediti contro i debiti.</p>');
      L.collega(radice, 'gc', {gc: function (v) {
        var x = G.consolida(v), rc = x.riconciliazione, c3 = x.conversione, nomeSoc = function (k) { return k + ' ' + G.SOCIETA[k].nome; };
        return '<!--info--><p class="lab-nota">Consolidato al <b>' + fd(x.al) + '</b> · utile 1000 ' + eur(x.utile1000) + ' € + utile 2000 ' + eur(x.utile2000) + ' €' + (c3 ? ' + utile 3000 ' + eur(x.utile3000) + ' € (' + eur(x.utile3000usd) + ' $)' : '') + ' → <b>utile del gruppo ' + eur(x.utileGruppo) + ' €</b>. ' +
          'Eliminati: partecipazioni ' + eur(x.eliminazioni.partecipazioni) + ' €, ricavi/costi infragruppo ' + eur(x.eliminazioni.economica) + ' €, crediti/debiti ' + eur(x.eliminazioni.patrimoniale) + ' €' + (Math.abs(x.eliminazioni.cambi) > 0.004 ? ', differenza cambio da eliminazione ' + eur(x.eliminazioni.cambi) + ' €' : '') + '. ' + (x.quadra ? 'Il consolidato quadra.' : '<b>Il consolidato non quadra.</b>') + '</p>' +
          '<h4>1 · Riconciliazione infragruppo</h4>' +
          L.tabella(['Società', 'Credito della 1000 (€)›', 'Debito della controllata (€)›', 'Differenza›', 'Ricavo della 1000›', 'Di cui registrato dalla controllata›'], Object.keys(rc.per).map(function (k) { var p = rc.per[k];
            return [nomeSoc(k), eur(p.credito), eur(p.debito), Math.abs(p.diffPartite) > 0.004 ? '<b style="color:#b00">' + eur(p.diffPartite) + '</b>' : '0,00', eur(p.ricavi), Math.abs(p.diffEconomica) > 0.004 ? '<b style="color:#b00">' + eur(p.ricaviReg) + '</b>' : eur(p.ricaviReg)]; })) +
          L.tabella(['Fattura IC', 'Società', 'Data', 'Netto›', 'Totale›', 'Registrata dalla controllata', 'Stato'], rc.righe.map(function (r) { return [r.fattura, r.societa, fd(r.data), eur(r.netto), eur(r.totale), r.ricevuta || '—', r.stato]; }), 'Nessuna fattura intercompany.') +
          (rc.quadra ? '' : '<p class="lab-nota">⚠ Le partite non coincidono: c\'è una fattura della 1000 che la controllata non ha ancora registrato. Il consolidato elimina solo la parte registrata da entrambe; registra la fattura (Vendita intercompany → 5) e ricalcola.</p>') +
          (c3 ? '<h4>2 · Conversione del bilancio della 3000 (USD → EUR)</h4>' + L.tabella(['Conto', 'Saldo in $›', 'Cambio usato', '1 € = $›', 'Saldo in €›'], c3.righe.map(function (r) { return [r.conto + ' ' + (G.CONTI2[r.conto] || ['', ''])[0], eur(r.usd), r.base === 'storico' ? 'storico (capitale)' : r.base === 'medio' ? 'medio del periodo (conto economico)' : 'di chiusura (stato patrimoniale)', tasso(r.tasso), eur(r.eur)]; }).concat([['30.90 Riserva di conversione', '', 'differenza', '', '<b>' + eur(c3.differenza) + '</b>']])) +
            '<p class="lab-nota">Metodo del cambio corrente: attività e passività al cambio di chiusura (' + tasso(c3.chiusura) + '), costi e ricavi al cambio medio (' + tasso(c3.medio) + '), capitale al cambio storico (' + tasso(c3.storico) + '). Usando tre cambi diversi il bilancio convertito non quadra più da solo: la differenza va nella <b>riserva di conversione</b>, nel patrimonio netto, e non passa dal conto economico.</p>' : '') +
          '<h4>3 · Somma ed eliminazioni</h4>' +
          L.tabella(['Conto', 'Descrizione', '1000 €›', '2000 €›'].concat(c3 ? ['3000 $›', '3000 €›'] : []).concat(['Somma›', 'Eliminazioni›', 'Consolidato›']), x.righe.map(function (r) {
            return [r.conto, e(r.nome), eur(r.s1000), eur(r.s2000)].concat(c3 ? [eur(r.s3000usd), eur(r.s3000)] : []).concat([eur(r.somma), r.elim ? '<b>' + eur(r.elim) + '</b>' : '', '<b>' + eur(r.cons) + '</b>']); })) +
          '<p class="lab-nota">Segno: positivo = saldo in Dare, negativo = saldo in Avere. Le eliminazioni non cambiano l\'utile del gruppo quando i due lati coincidono: tolgono lo stesso importo dai ricavi e dai costi. Con la filiale USA il costo infragruppo convertito al cambio medio e il debito convertito al cambio di chiusura possono differire di qualche euro dall\'importo della 1000: la differenza è un effetto cambio. La merce venduta dalle controllate è già uscita verso i clienti: non c\'è utile infragruppo nelle rimanenze da eliminare.</p>'; }}, null);
    }
  };
  function rendi() { (PAGINE[C.pagina] || PAGINE.societa)(); }
  rendi();
})();
