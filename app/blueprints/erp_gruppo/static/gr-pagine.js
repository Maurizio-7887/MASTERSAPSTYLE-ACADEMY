/* SISTEMA INTEGRATO — Gruppo e consolidato: società del gruppo, vendita intercompany, consolidato. */
(function () {
  'use strict';
  var L = window.LabMotore, U = window.S4UI, SD = window.SD4, G = window.GR4, C = window.LAB_PAGINA || {};
  var N = SD.avvia(C.chiave), radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, eur = L.eur, n0 = L.n0, fd = L.fd, S = function () { return N.S; };
  var base = window.location.pathname.split('/s4/')[0] + '/s4/';
  var nonAttivo = function () { return G.attivo() ? '' : '<div class="lab-esito ko">⚠ Il gruppo non è ancora attivo: costituisci prima la società 2000 nella pagina <a href="' + base + 'gruppo/">Società del gruppo</a>.</div>'; };
  var fattIC = function () { return (S().fatture || []).filter(function (f) { return f.cliente === G.IC; }); };
  var tabReg2 = function (lista) { return L.tabella(['Registrazione', 'Data', 'Descrizione', 'Righe'], lista.slice().reverse().map(function (r) { return [r.numero, fd(r.data), e(r.descrizione), r.righe.map(function (x) { return (x.dareAvere === 'DARE' ? 'D ' : 'A ') + x.conto + ' ' + eur(x.importo); }).join(' · ')]; }), 'Nessuna registrazione nella società 2000.'); };
  var PAGINE = {
    societa: function () {
      var g = G.G(), b2 = G.attivo() ? G.bilancio2000() : {};
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🏢', 'Le società del gruppo', 'OX02 · OX15 · struttura organizzativa', L.tabella(['Società', 'Nome', 'Ruolo', 'Organizzazione commerciale', 'Stabilimento'], [
          ['1000', 'Ferro & Transenne S.r.l.', 'capogruppo: produce e vende', '1000', '1000 (Ferro & Transenne)'],
          ['2000', 'F&T Distribuzione S.r.l.', G.attivo() ? 'controllata al 100%: commerciale, dal ' + fd(g.attivo) : '<b>da costituire</b>', '2000', '— (la merce parte dalla 1000)']]) +
          (G.attivo() ? '<p class="lab-nota">Società costituita. Nella 1000 c\'è il cliente intercompany <b>IC2000</b> (gruppo clienti «Società del gruppo»); nella 2000 il fornitore IC1000.</p>' :
            L.modulo('ga', [['data', 'Data di costituzione', 'date'], ['capitale', 'Capitale versato dalla capogruppo (€)', 'num', '50000']], [['ga', 'Costituisci la società 2000']])) +
          '<p class="lab-nota">Esempio concreto: la Ferro & Transenne apre una società commerciale per vendere alle grandi imprese e ai comuni fuori regione. La 2000 non ha magazzino: prende l\'ordine, la merce parte dalla fabbrica della 1000 direttamente al cliente, la 1000 fattura alla 2000 a prezzo di trasferimento e la 2000 fattura al cliente.</p>') +
        L.scheda('💶', 'Prezzo di trasferimento', 'PR00 intercompany', (G.attivo() ? L.modulo('gp', [['ricarico', 'Ricarico sul costo standard (%)', 'num', String(g.ricarico)]], [['gp', 'Salva il ricarico']]) +
          L.tabella(['Materiale', 'Costo standard›', 'Prezzo di trasferimento›'], ['TR-STD', 'TR-ALTA', 'TR-PED'].filter(function (k) { return S().materiali[k]; }).map(function (k) { return [k, eur(S().materiali[k].std), '<b>' + eur(G.prezzoIC(k)) + '</b>']; }))
          : '<p class="lab-nota">Si imposta dopo la costituzione.</p>') +
          '<p class="lab-nota">Il prezzo di trasferimento è il prezzo a cui la 1000 vende alla sua controllata: costo pieno + un ricarico, come farebbe con un cliente qualsiasi (principio di libera concorrenza). La 1000 guadagna il ricarico, la 2000 la differenza fino al prezzo del cliente; nel consolidato conta solo il margine verso il cliente finale.</p>') +
        '</div>' +
        L.scheda('📒', 'Libro giornale della società 2000', 'FB03 · società 2000', tabReg2(G.attivo() ? G.reg2() : []) +
          L.tabella(['Conto', 'Descrizione', 'Saldo›'], Object.keys(G.CONTI2).filter(function (k) { return b2[k]; }).map(function (k) { return [k, G.CONTI2[k][0], eur(b2[k])]; }), 'Nessun saldo.'));
      L.collega(radice, 'ga', {ga: G.attiva}, rendi);
      L.collega(radice, 'gp', {gp: G.impostaRicarico}, rendi);
    },
    intercompany: function () {
      if (!G.attivo()) { radice.innerHTML = nonAttivo(); return; }
      var g = G.G(), cli = Object.keys(G.CLIENTI2).map(function (k) { return [k, k + ' — ' + G.CLIENTI2[k].nome]; });
      var fatt = U.vendibili ? U.vendibili(S()).filter(function (x) { return S().materiali[x[0]].tipo === 'FERT'; }) : [['TR-STD', 'TR-STD']];
      var daRicevere = fattIC().filter(function (f) { return !f.ricevuta2000; }), daPagare = fattIC().filter(function (f) { return f.ricevuta2000 && !f.pagata2000; });
      var daFatt = g.ordini.filter(function (o) { var c = G.consegna1(o); return !o.fattura && c && c.pgi !== false; }), daInc = g.ordini.filter(function (o) { return o.fattura && !o.incassato; });
      var stato = function (o) { var o1 = G.ord1(o), c = G.consegna1(o), f = G.fattura1(o);
        return [!c ? 'da consegnare dalla 1000' : c.pgi === false ? 'in prelievo nella 1000' : 'merce partita il ' + fd(typeof c.pgi === 'string' ? c.pgi : c.data), f ? 'fattura IC ' + f.numero + (f.ricevuta2000 ? ' registrata dalla 2000' : ' <b>da registrare nella 2000</b>') : 'fattura IC da emettere (1000)', o.fattura ? 'fatturato al cliente' + (o.incassato ? ', incassato' : '') : 'cliente da fatturare'].join(' · '); };
      radice.innerHTML = U.avviso(S()) +
        L.scheda('🔁', 'Il flusso della vendita intercompany', '2000 → 1000 → cliente', '<ol class="lab-nota" style="margin:0 0 0 18px"><li><b>2000 · VA01</b>: ordine del cliente esterno (qui sotto).</li><li><b>1000</b>: nasce da solo l\'ordine verso il cliente IC2000 a prezzo di trasferimento.</li>' +
          '<li><b>1000 · VL01N e uscita merci</b> in <a href="' + base + 'vendite/consegne">Vendite → Consegne</a>: costo del venduto nella 1000.</li><li><b>1000 · VF01</b> in <a href="' + base + 'vendite/fatture">Vendite → Fatture</a>: è la fattura intercompany alla 2000.</li>' +
          '<li><b>2000 · MIRO</b>: registra la fattura ricevuta (qui sotto).</li><li><b>2000 · fattura al cliente</b>, incasso e pagamento alla capogruppo (qui sotto).</li></ol>') +
        '<div class="lab-griglia">' +
        L.scheda('🆕', '1 · Ordine del cliente nella 2000', 'VA01 · org. commerciale 2000', L.modulo('io', [['cliente', 'Cliente della 2000', 'select', 'K2100', cli], ['materiale', 'Materiale', 'select', 'TR-STD', fatt], ['qta', 'Quantità (pz)', 'num'], ['prezzo', 'Prezzo al cliente (€/pz)', 'num'], ['data', 'Data ordine', 'date'], ['consegna', 'Consegna richiesta', 'date']], [['io', 'Salva l\'ordine']]) +
          '<p class="lab-nota">Il prezzo al cliente deve stare sopra il prezzo di trasferimento (TR-STD: ' + eur(G.prezzoIC('TR-STD')) + ' €).</p>') +
        L.scheda('📥', '5 · La 2000 registra la fattura intercompany', 'MIRO · EDI', L.modulo('ir', [['fattura', 'Fattura della 1000 a IC2000', 'select', '', U.lista(daRicevere, function (f) { return f.numero + ' · ' + n0(f.qta) + ' ' + f.materiale + ' · ' + eur(f.totale) + ' €'; }, '— nessuna fattura intercompany da registrare —')], ['data', 'Data di registrazione', 'date']], [['ir', 'Registra nella 2000']])) +
        L.scheda('🧾', '6 · Fattura al cliente esterno', 'VF01 · società 2000', L.modulo('if', [['ordine', 'Ordine della 2000', 'select', '', U.lista(daFatt, function (o) { return o.numero + ' · ' + G.CLIENTI2[o.cliente].nome + ' · ' + n0(o.qta) + ' ' + o.materiale; }, '— nessun ordine con merce già partita —')], ['data', 'Data fattura', 'date']], [['if', 'Fattura il cliente']])) +
        L.scheda('💰', '7 · Incassi e pagamenti', 'F-28 · F-53', L.modulo('ii', [['ordine', 'Incasso dal cliente della 2000', 'select', '', U.lista(daInc, function (o) { return o.numero + ' · ' + G.CLIENTI2[o.cliente].nome + ' · ' + eur(o.totale) + ' €'; }, '— niente da incassare —')], ['data', 'Data', 'date']], [['ii', 'Registra l\'incasso']]) +
          L.modulo('ip', [['fattura', 'Fattura intercompany da pagare alla 1000', 'select', '', U.lista(daPagare, function (f) { return f.numero + ' · ' + eur(f.totale) + ' €'; }, '— niente da pagare —')], ['data', 'Data', 'date']], [['ip', 'Paga la capogruppo']]) +
          '<p class="lab-nota">Il pagamento intercompany fa due registrazioni: nella 2000 D debiti verso la capogruppo / A banca; nella 1000 l\'incasso F-28 dal cliente IC2000.</p>') +
        '</div>' +
        L.scheda('📋', 'Ordini della società 2000', 'VA05 · flusso documenti', L.tabella(['Ordine 2000', 'Data', 'Cliente', 'Materiale', 'Q.tà›', 'Prezzo›', 'Prezzo IC›', 'Ordine IC nella 1000', 'Stato'], g.ordini.slice().reverse().map(function (o) {
          return [o.numero, fd(o.data), e(G.CLIENTI2[o.cliente].nome), o.materiale, n0(o.qta), eur(o.prezzo), eur(o.prezzoIC), o.ordine1000, stato(o)]; }), 'Nessun ordine della 2000.'));
      L.collega(radice, 'io', {io: G.ordine}, rendi); L.collega(radice, 'ir', {ir: G.riceviFattura}, rendi); L.collega(radice, 'if', {if: G.fatturaCliente}, rendi);
      L.collega(radice, 'ii', {ii: G.incassoCliente}, rendi); L.collega(radice, 'ip', {ip: G.pagaIC}, rendi);
    },
    consolidato: function () {
      if (!G.attivo()) { radice.innerHTML = nonAttivo(); return; }
      var u = G.G().ultimoConsolidato;
      radice.innerHTML = U.avviso(S()) + L.scheda('🧮', 'Consolidato del gruppo', 'CX · Group Reporting · ICR', L.modulo('gc', [['al', 'Situazione alla data', 'date', u ? u.al : '']], [['gc', 'Calcola il consolidato']]) +
        '<p class="lab-nota">Il consolidato mostra il gruppo come se fosse una sola impresa: si sommano i bilanci della 1000 e della 2000 e si tolgono le operazioni fra loro. La 1000 ha venduto alla 2000 (ricavo nella 1000, costo nella 2000): per il gruppo è uno spostamento interno, non una vendita. Lo stesso vale per il credito della 1000 e il debito della 2000. Prima si <b>riconciliano</b> le partite fra le due società: se la 2000 non ha ancora registrato una fattura, i due lati non coincidono e la differenza va chiarita.</p>');
      L.collega(radice, 'gc', {gc: function (v) {
        var x = G.consolida(v), rc = x.riconciliazione;
        return '<!--info--><p class="lab-nota">Consolidato al <b>' + fd(x.al) + '</b> · utile 1000 ' + eur(x.utile1000) + ' € + utile 2000 ' + eur(x.utile2000) + ' € = <b>utile del gruppo ' + eur(x.utileGruppo) + ' €</b>. Eliminati ricavi/costi infragruppo per ' + eur(x.eliminazioni.economica) + ' € e crediti/debiti per ' + eur(x.eliminazioni.patrimoniale) + ' €. ' + (x.quadra ? 'Il consolidato quadra.' : '<b>Il consolidato non quadra.</b>') + '</p>' +
          L.tabella(['Riconciliazione infragruppo', '1000›', '2000›', 'Differenza›'], [['Credito della 1000 verso la 2000 / debito della 2000', eur(rc.credito), eur(rc.debito), Math.abs(rc.diffPartite) > 0.004 ? '<b style="color:#b00">' + eur(rc.diffPartite) + '</b>' : '0,00'],
            ['Ricavo della 1000 / costo della 2000', eur(rc.ricavi), eur(rc.costi), Math.abs(rc.diffEconomica) > 0.004 ? '<b style="color:#b00">' + eur(rc.diffEconomica) + '</b>' : '0,00']]) +
          L.tabella(['Fattura IC', 'Data', 'Netto›', 'Totale›', 'Registrata dalla 2000', 'Stato'], rc.righe.map(function (r) { return [r.fattura, fd(r.data), eur(r.netto), eur(r.totale), r.ricevuta || '—', r.stato]; }), 'Nessuna fattura intercompany.') +
          (rc.quadra ? '' : '<p class="lab-nota">⚠ Le partite non coincidono: c\'è una fattura della 1000 che la 2000 non ha ancora registrato. Il consolidato elimina solo la parte presente su entrambi i lati; registra la fattura nella 2000 (Vendita intercompany → 5) e ricalcola.</p>') +
          L.tabella(['Conto', 'Descrizione', 'Società 1000›', 'Società 2000›', 'Somma›', 'Eliminazioni›', 'Consolidato›'], x.righe.map(function (r) { return [r.conto, e(r.nome), eur(r.s1000), eur(r.s2000), eur(r.somma), r.elim ? '<b>' + eur(r.elim) + '</b>' : '', '<b>' + eur(r.cons) + '</b>']; })) +
          '<p class="lab-nota">Segno: positivo = saldo in Dare, negativo = saldo in Avere. Le eliminazioni non cambiano l\'utile del gruppo quando i due lati coincidono: tolgono lo stesso importo dai ricavi e dai costi. Il margine che resta è quello verso i clienti esterni. La merce venduta dalla 2000 è già uscita verso il cliente: non c\'è utile infragruppo nelle rimanenze da eliminare.</p>'; }}, null);
    }
  };
  function rendi() { (PAGINE[C.pagina] || PAGINE.societa)(); }
  rendi();
})();
