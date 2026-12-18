/* SISTEMA INTEGRATO — SD: condizioni di prezzo, ordini, acconti, consegne, fatture, resi, note di credito, incassi.
   Procedura di calcolo ZFT001 (come RVAA01):
     PR00 Prezzo        sequenza di accesso: 1) cliente/materiale  2) materiale
     ZSCA Sconto quantità a scaglioni (% sul lordo, per materiale)
     K007 Sconto cliente (% sul lordo)
     KF00 Trasporto (€/pz per regione del cliente)
     = Netto
     MWST IVA 22%
     ERB1 Provvigione agente 3% del netto (accantonamento)    VPRS Costo standard (statistico) → margine
   Contabilizzazione della fattura: D 11 cliente · A 40 lordo · D 47 sconti · A 48 trasporti · A 21 IVA (+ D 19 acconto dedotto)
   e D 57 / A 26 provvigioni. Uscita merci 601: D 41 / A 13. Ogni fattura e nota di credito scrive una riga CO-PA. */
window.SD4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2, N = null;
  var IVA = 22, PROVV = 3;
  // regime IVA del cliente: le cessioni di beni all'estero sono NON IMPONIBILI (IVA 0)
  //   art41 = cessione intracomunitaria (art. 41 DL 331/93, natura N3.2) · art8 = esportazione (art. 8 c. 1 lett. a DPR 633/72, natura N3.1)
  var REGIMI = {art41: {iva: 0, natura: 'N3.2', nota: 'non imponibile art. 41 DL 331/93 (cessione intracomunitaria)'},
                art8: {iva: 0, natura: 'N3.1', nota: 'non imponibile art. 8 c. 1 lett. a DPR 633/72 (esportazione)'}};
  function regime(cliente) { var c = S().clienti[cliente] || {}; return REGIMI[c.regimeIva] || null; }
  function ivaCli(cliente) { var r = regime(cliente); return r ? r.iva : IVA; }
  var TIPI = {PR00: 'Prezzo', K007: 'Sconto cliente %', ZSCA: 'Sconto quantità a scaglioni %', KF00: 'Trasporto €/pz per regione', ERB1: 'Provvigione agente %'};
  var S = function () { return N.S; };

  // condizioni predefinite create all'avvio (listino, scaglioni, trasporto Lazio, provvigione)
  window.S4.dopoAvvio.push(function (n) {
    var c = n.S.condizioni;
    if (n.S.negozio) {   // negozio: solo il prezzo di listino delle merci, niente scaglioni, trasporti o provvigioni
      Object.keys(n.S.materiali).forEach(function (m) { if (n.S.materiali[m].prezzo) c.push({tipo: 'PR00', chiave: 'materiale', materiale: m, valore: n.S.materiali[m].prezzo, origine: 'listino'}); });
      return;
    }
    [['TR-STD', 60], ['TR-ALTA', 72], ['TR-PED', 55]].forEach(function (x) { c.push({tipo: 'PR00', chiave: 'materiale', materiale: x[0], valore: x[1], origine: 'listino'}); });
    ['TR-STD', 'TR-ALTA', 'TR-PED'].forEach(function (m) { c.push({tipo: 'ZSCA', chiave: 'materiale', materiale: m, scaglioni: [[100, 2], [300, 4]], origine: 'listino'}); });
    c.push({tipo: 'KF00', chiave: 'regione', regione: 'Lazio', valore: 1.50, origine: 'listino'});
    c.push({tipo: 'ERB1', chiave: 'generale', valore: PROVV, origine: 'listino'});
  });

  function avvia(chiave) { N = window.S4.crea(chiave); return N; }

  // VK11: nuova condizione
  function creaCondizione(i) {
    var tipo = i.tipo;
    if (!TIPI[tipo]) throw Error('Tipo condizione sconosciuto.');
    var v = L.num(i.valore, 'Valore', 0);
    var c = {tipo: tipo, valore: v, origine: 'VK11'};
    if (tipo === 'PR00') {
      N.materiale(i.materiale); c.materiale = i.materiale;
      if (i.cliente) { N.cliente(i.cliente); c.chiave = 'cliente/materiale'; c.cliente = i.cliente; } else c.chiave = 'materiale';
    } else if (tipo === 'K007') { N.cliente(i.cliente); c.chiave = 'cliente'; c.cliente = i.cliente; if (v > 30) throw Error('Sconto oltre il 30%: controlla il valore.'); }
    else if (tipo === 'KF00') { if (!i.regione) throw Error('Scrivi la regione.'); c.chiave = 'regione'; c.regione = i.regione; }
    else throw Error('Per ' + tipo + ' usa le condizioni di listino.');
    // una sola condizione per chiave: la nuova sostituisce la vecchia (come un nuovo record con validità da oggi)
    S().condizioni = S().condizioni.filter(function (x) { return !(x.tipo === c.tipo && x.chiave === c.chiave && x.cliente === c.cliente && x.materiale === c.materiale && x.regione === c.regione); });
    S().condizioni.push(c); N.salva();
    return '<p class="lab-nota">Condizione <b>' + tipo + '</b> (' + TIPI[tipo] + ') salvata — chiave ' + c.chiave + ': ' +
      [c.cliente, c.materiale, c.regione].filter(Boolean).join(' / ') + ' = ' + (tipo === 'PR00' || tipo === 'KF00' ? L.eur(v) + ' €' : L.n0(v) + ' %') + '. Nessuna scrittura: è un dato di anagrafica (tabella condizioni).</p>';
  }
  function trova(tipo, f) { return S().condizioni.filter(function (c) { return c.tipo === tipo && f(c); })[0] || null; }

  // determinazione prezzi (come la videata «Condizioni» della posizione)
  function prezzi(cliente, mat, qta, fissi) {
    var cli = N.cliente(cliente); N.materiale(mat);
    var traccia = [];
    if (fissi) return prezziCopiati(cliente, mat, qta, fissi);
    var pr = trova('PR00', function (c) { return c.chiave === 'cliente/materiale' && c.cliente === cliente && c.materiale === mat; });
    traccia.push({tipo: 'PR00', accesso: '1 cliente/materiale', esito: pr ? 'trovato ' + L.eur(pr.valore) : 'non trovato'});
    if (!pr) { pr = trova('PR00', function (c) { return c.chiave === 'materiale' && c.materiale === mat; }); traccia.push({tipo: 'PR00', accesso: '2 materiale', esito: pr ? 'trovato ' + L.eur(pr.valore) : 'non trovato'}); }
    if (!pr) throw Error('Nessun prezzo PR00 per ' + mat + ': la posizione resta incompleta.');
    var lordo = r2(pr.valore * qta);
    var sc = trova('ZSCA', function (c) { return c.materiale === mat; }), pq = 0;
    if (sc) sc.scaglioni.forEach(function (s) { if (qta >= s[0]) pq = s[1]; });
    var k7 = trova('K007', function (c) { return c.cliente === cliente; });
    var kf = trova('KF00', function (c) { return c.regione === cli.regione; });
    var erb = trova('ERB1', function () { return true; });
    var scQ = r2(lordo * pq / 100), scC = r2(lordo * (k7 ? k7.valore : 0) / 100), tr = r2((kf ? kf.valore : 0) * qta);
    var aliq = ivaCli(cliente), netto = r2(lordo - scQ - scC + tr), iva = r2(netto * aliq / 100), costo = r2(qta * N.materiale(mat).std), provv = r2(netto * (erb ? erb.valore : 0) / 100);
    return {qta: qta, prezzo: pr.valore, prezzoDa: pr.chiave, lordo: lordo, scontoQPerc: pq, scontoQ: scQ, scontoCPerc: k7 ? k7.valore : 0, scontoC: scC,
            trasportoUnit: kf ? kf.valore : 0, trasporto: tr, netto: netto, ivaPerc: aliq, iva: iva, totale: r2(netto + iva), costo: costo, margine: r2(netto - costo),
            provvPerc: erb ? erb.valore : 0, provvigione: provv, traccia: traccia};
  }

  // prezzi copiati dall'offerta o dal contratto (controllo copia, tipo prezzo «copia invariata»): prezzo, sconti e trasporto
  // restano quelli concordati; IVA, costo standard (VPRS) e provvigione si ricalcolano oggi
  function prezziCopiati(cliente, mat, qta, f) {
    var lordo = r2(f.prezzo * qta), scQ = r2(lordo * f.scontoQPerc / 100), scC = r2(lordo * f.scontoCPerc / 100), tr = r2(f.trasportoUnit * qta);
    var erb = trova('ERB1', function () { return true; }), aliq = ivaCli(cliente), netto = r2(lordo - scQ - scC + tr), iva = r2(netto * aliq / 100), costo = r2(qta * N.materiale(mat).std);
    return {qta: qta, prezzo: f.prezzo, prezzoDa: 'copiato da ' + f.da, lordo: lordo, scontoQPerc: f.scontoQPerc, scontoQ: scQ, scontoCPerc: f.scontoCPerc, scontoC: scC,
            trasportoUnit: f.trasportoUnit, trasporto: tr, netto: netto, ivaPerc: aliq, iva: iva, totale: r2(netto + iva), costo: costo, margine: r2(netto - costo),
            provvPerc: erb ? erb.valore : 0, provvigione: r2(netto * (erb ? erb.valore : 0) / 100), traccia: [{tipo: 'PR00', accesso: 'riferimento', esito: 'copiato da ' + f.da + ' ' + L.eur(f.prezzo)}]};
  }
  var fissiDi = function (p, da) { return {prezzo: p.prezzo, scontoQPerc: p.scontoQPerc, scontoCPerc: p.scontoCPerc, trasportoUnit: p.trasportoUnit, da: da}; };
  var piuGiorniData = function (d, g) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + g); return x.toISOString().slice(0, 10); };
  function presales() { var s = S(); if (!s.offerte) s.offerte = []; if (!s.contratti) s.contratti = []; if (s.numeri.offerta == null) s.numeri.offerta = 20000000; if (s.numeri.contratto == null) s.numeri.contratto = 40000000; return s; }
  // VA21 offerta (tipo AG): impegna il prezzo fino alla data di validità, nessun effetto su magazzino e contabilità
  function offerta(i) {
    var s = presales(), data = N.data(i.data), cliente = i.cliente, mat = i.materiale, qta = L.num(i.qta, 'Quantità', 1);
    var fino = i.validaFino ? L.dataOk(i.validaFino) : piuGiorniData(data, 30); if (fino < data) throw Error('La validità dell’offerta non può finire prima della sua data.');
    var m = N.materiale(mat); if (m.tipo !== 'FERT' && m.tipo !== 'HAWA') throw Error('Si offre solo ciò che si vende: ' + mat + ' non è un prodotto di vendita.');
    var p = prezzi(cliente, mat, qta), o = {numero: N.numero('offerta'), tipo: 'AG', data: data, validaFino: fino, cliente: cliente, materiale: mat, qta: qta, ordinato: 0, prezzi: p, stato: 'aperta'};
    s.offerte.push(o); N.salva();
    return '<p class="lab-nota">Offerta <b>' + o.numero + '</b> (tipo AG) per ' + L.n0(qta) + ' pz ' + mat + ' a ' + N.cliente(cliente).nome + ': netto ' + L.eur(p.netto) + ' €, valida fino al ' + L.fd(fino) +
      '. Nessuna scrittura e nessuna merce riservata: è una proposta. Se il cliente accetta, l’ordine si crea <b>con riferimento</b> all’offerta e ne copia i prezzi.</p>';
  }
  function rifiutaOfferta(i) {
    var o = (presales().offerte).find(function (x) { return x.numero === String(i.offerta); }); if (!o) throw Error('Scegli un’offerta.');
    if (o.stato !== 'aperta') throw Error('L’offerta ' + o.numero + ' è già ' + o.stato + '.');
    var motivo = String(i.motivo || '').trim(); if (!motivo) throw Error('Scrivi il motivo di rifiuto: serve all’analisi delle offerte perse.');
    o.stato = 'rifiutata'; o.motivo = motivo; N.salva();
    return '<p class="lab-nota">Offerta ' + o.numero + ' <b>rifiutata</b> (motivo: ' + L.esc(motivo) + '). Resta in archivio e conta nel tasso di conversione.</p>';
  }
  // VA41 contratto quadro di quantità (tipo MK): quantità obiettivo e periodo; gli ordini di richiamo la consumano
  function contratto(i) {
    var s = presales(), inizio = N.data(i.inizio), fine = L.dataOk(i.fine), cliente = i.cliente, mat = i.materiale, qta = L.num(i.qta, 'Quantità obiettivo', 1);
    if (fine <= inizio) throw Error('La fine del contratto deve venire dopo l’inizio.');
    var m = N.materiale(mat); if (m.tipo !== 'FERT' && m.tipo !== 'HAWA') throw Error('Il contratto riguarda un prodotto di vendita.');
    var p = prezzi(cliente, mat, qta), k = {numero: N.numero('contratto'), tipo: 'MK', inizio: inizio, fine: fine, cliente: cliente, materiale: mat, qta: qta, richiamato: 0, prezzi: p};
    s.contratti.push(k); N.salva();
    return '<p class="lab-nota">Contratto quadro <b>' + k.numero + '</b> (tipo MK): ' + L.n0(qta) + ' pz ' + mat + ' dal ' + L.fd(inizio) + ' al ' + L.fd(fine) + ', prezzo concordato ' + L.eur(p.prezzo) + ' €/pz con lo sconto quantità calcolato sull’intera quantità obiettivo (' + L.n0(p.scontoQPerc) + ' %).' +
      ' Nessuna scrittura: il cliente richiamerà la merce con ordini di richiamo, ognuno con il prezzo del contratto.</p>';
  }
  // VA01 con riferimento: l’ordine copia cliente, materiale e prezzi dall’offerta o dal contratto
  function ordineDaRiferimento(i) {
    var s = presales(), num = String(i.documento || ''), data = N.data(i.data), qta = L.num(i.qta, 'Quantità', 1);
    var off = s.offerte.find(function (x) { return x.numero === num; }), k = s.contratti.find(function (x) { return x.numero === num; });
    if (!off && !k) throw Error('Scegli l’offerta o il contratto di riferimento.');
    var doc = off || k, resta = off ? r2(off.qta - off.ordinato) : r2(k.qta - k.richiamato);
    if (off) {
      if (off.stato === 'rifiutata') throw Error('L’offerta ' + off.numero + ' è stata rifiutata: non si può più ordinare.');
      if (data < off.data) throw Error('L’ordine non può precedere l’offerta.');
      if (data > off.validaFino) throw Error('Offerta scaduta il ' + L.fd(off.validaFino) + ': i prezzi non sono più garantiti. Fai una nuova offerta o un ordine normale a listino.');
    } else {
      if (data < k.inizio || data > k.fine) throw Error('Fuori dal periodo del contratto (' + L.fd(k.inizio) + ' – ' + L.fd(k.fine) + '): l’ordine di richiamo non è ammesso.');
    }
    if (qta > resta + 1e-9) throw Error('Restano ' + L.n0(resta) + ' pz da ' + (off ? 'ordinare sull’offerta' : 'richiamare sul contratto') + ' ' + doc.numero + ': ' + L.n0(qta) + ' è troppo.');
    var html = ordine({cliente: doc.cliente, materiale: doc.materiale, qta: qta, data: data, consegna: i.consegna, rif: String(i.rif || '').trim() || (off ? 'Offerta ' : 'Contratto ') + doc.numero,
      _fissi: fissiDi(doc.prezzi, (off ? 'offerta ' : 'contratto ') + doc.numero), _riferimento: {tipo: off ? 'AG' : 'MK', numero: doc.numero}});
    if (off) { off.ordinato = r2(off.ordinato + qta); if (off.ordinato >= off.qta - 1e-9) off.stato = 'completata'; else off.stato = 'aperta'; }
    else k.richiamato = r2(k.richiamato + qta);
    N.salva();
    return html + '<p class="lab-nota">🔗 Creato <b>con riferimento</b> a ' + (off ? 'offerta ' : 'contratto ') + doc.numero + ': prezzo e sconti copiati, IVA e costo standard ricalcolati. ' +
      (off ? 'Restano da ordinare ' + L.n0(r2(off.qta - off.ordinato)) + ' pz.' : 'Restano da richiamare ' + L.n0(r2(k.qta - k.richiamato)) + ' pz fino al ' + L.fd(k.fine) + '.') + '</p>';
  }
  function statoOfferta(o, oggi) { return o.stato === 'aperta' && oggi && oggi > o.validaFino ? 'scaduta' : o.stato; }
  function conversione() {
    var off = presales().offerte, q = off.reduce(function (t, o) { return t + o.qta; }, 0), ord = off.reduce(function (t, o) { return t + o.ordinato; }, 0);
    return {offerte: off.length, qtaOfferta: q, qtaOrdinata: ord, perc: q ? r2(ord / q * 100) : 0};
  }

  // ── controllo di disponibilità (ATP) e controllo crediti (fido) ──
  var inPrelievo = function (o) { return S().consegne.filter(function (c) { return c.ordine === o.numero && c.tipo === 'LF' && c.pgi === false; }).reduce(function (t, c) { return t + c.qta; }, 0); };
  var apertoOrd = function (o) { return Math.max(0, o.qta - o.consegnato - inPrelievo(o)); };
  var vivo = function (o) { return o.tipo === 'OR' && !o.rifiutato; };
  // merce nostra ma non spedibile dal magazzino W100: in viaggio verso un deposito o già nel deposito esterno
  var fuoriSede = function (mat) { var wm = window.WM4 && window.WM4.fuoriSede ? window.WM4.fuoriSede(mat) : 0;   // con il W100 attivo lo stabilimento 1100 e il transito sono già ubicazioni
    return wm + (window.STB4 && !(window.WM4 && window.WM4.attivo()) ? window.STB4.altrove(mat) : 0); };
  // ATP = giacenza − merce già in consegna (non ancora uscita) − quantità confermate agli altri ordini aperti (precedenti)
  function atp(mat, escludi) {
    var g = (S().giacenze[mat] || 0) - ((S().bloccato || {})[mat] || 0) - fuoriSede(mat) - (window.QM4?.trExtra?.(mat)||0), ris = 0, cons = 0;   // la merce bloccata, sul camion o nel deposito esterno non è disponibile
    S().ordini.forEach(function (o) { if (!vivo(o) || o.materiale !== mat) return; cons += inPrelievo(o);
      if (o === escludi) return; if (escludi && (o.data > escludi.data || (o.data === escludi.data && +o.numero > +escludi.numero))) return;
      ris += Math.min(apertoOrd(o), Math.max(0, (o.confermata == null ? o.qta : o.confermata) - o.consegnato - inPrelievo(o))); });
    return {giacenza: r2(g), inConsegna: r2(cons), riservato: r2(ris), disponibile: r2(Math.max(0, g - cons - ris))};
  }
  // ── Controllo di disponibilità con entrate pianificate (ATP cumulativo, come VA01 / CO09) ──
  // Elementi: giacenza libera (meno merce bloccata e già in consegna) + entrate pianificate (ordini di produzione aperti alla
  // data di fine pianificata; ordini d'acquisto aperti alla data di consegna) − fabbisogni degli ordini cliente aperti, serviti
  // in ordine di data (chi ha ordinato prima è servito prima). Ogni ordine riceve le sue righe di schedulazione.
  var piuGiorni = function (d, g) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + g); return x.toISOString().slice(0, 10); };
  function entrate(mat) {
    var out = [];
    var qm=((S().qm||{}).operativi||{})[mat];
    S().produzione.forEach(function (p) {
      if (qm&&qm.origine==='04')return;
      if (p.materiale !== mat || p.teco || p.liquidazione) return;
      var entrati = p.eventi.filter(function (e) { return e.tipo === '101' && !e.stornato; }).reduce(function (t, e) { return t + e.qta; }, 0), resta = r2(p.qta - entrati);
      if (resta > 1e-9) out.push({data: p.fine || piuGiorni(p.data, 5), qta: resta, fonte: 'ordine di produzione ' + p.numero});
    });
    (S().acquisti || []).forEach(function (a) {
      if(qm&&qm.origine==='01')return;
      if (a.materiale !== mat || (a.rilascio && a.rilascio.stato !== 'rilasciato')) return;
      var resta = r2((a.qta || 0) - (a.entrato || 0) - (window.QM4?.sqRiservato?window.QM4.sqRiservato(String(a.numero)):0));
      if (resta > 1e-9) out.push({data: a.consegna || a.data, qta: resta, fonte: 'ordine d\'acquisto ' + a.numero});
    });
    if (window.WM4 && window.WM4.inArrivoW100) window.WM4.inArrivoW100(mat).forEach(function (x) { out.push(x); });   // rientri dal deposito esterno ancora in viaggio
    return out.sort(function (x, y) { return x.data < y.data ? -1 : x.data > y.data ? 1 : 0; });
  }
  function pianoATP(mat) {
    var g = (S().giacenze[mat] || 0) - ((S().bloccato || {})[mat] || 0) - fuoriSede(mat) - (window.QM4?.trExtra?.(mat)||0), cons = 0, res = {};
    S().ordini.forEach(function (o) { if (vivo(o) && o.materiale === mat) cons += inPrelievo(o); });
    var libero = r2(Math.max(0, g - cons)), coda = entrate(mat).map(function (x) { return Object.assign({}, x); });
    S().ordini.filter(function (o) { return vivo(o) && o.materiale === mat && apertoOrd(o) > 1e-9; })
      .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : (+a.numero) - (+b.numero); }).forEach(function (o) {
        var serve = apertoOrd(o), daStock = Math.min(serve, libero), righe = [];
        libero = r2(libero - daStock); serve = r2(serve - daStock);
        if (daStock > 1e-9) righe.push({data: o.data, qta: r2(daStock), fonte: 'giacenza'});
        while (serve > 1e-9 && coda.length) {
          var x = coda[0], q = Math.min(serve, x.qta);
          righe.push({data: x.data, qta: r2(q), fonte: x.fonte}); serve = r2(serve - q); x.qta = r2(x.qta - q);
          if (x.qta <= 1e-9) coda.shift();
        }
        res[o.numero] = {righe: righe, scoperto: r2(serve), daStock: r2(daStock)};
      });
    return res;
  }
  // semaforo: verde = tutto confermato alla data richiesta · giallo = confermabile più tardi o solo in parte · rosso = niente
  function confermabilita(o) {
    if (!vivo(o) || apertoOrd(o) <= 1e-9) return {stato: 'consegnato', semaforo: 'grigio', testo: 'evaso', righe: [], scoperto: 0};
    var p = pianoATP(o.materiale)[o.numero] || {righe: [], scoperto: apertoOrd(o)}, richiesta = o.consegnaRichiesta || o.data;
    var coperto = r2(p.righe.reduce(function (t, r) { return t + r.qta; }, 0)), ultima = p.righe.length ? p.righe[p.righe.length - 1].data : null;
    var stato = !coperto ? 'rosso' : p.scoperto > 1e-9 || ultima > richiesta ? 'giallo' : 'verde';
    var testo = stato === 'verde' ? 'confermabile alla data richiesta' : stato === 'rosso' ? 'non confermabile: niente a magazzino né in arrivo'
      : (p.scoperto > 1e-9 ? 'confermabile ' + L.n0(coperto) + ' su ' + L.n0(apertoOrd(o)) : 'confermabile per intero') + (ultima > richiesta ? ' dal ' + L.fd(ultima) : '');
    return {stato: stato, semaforo: stato === 'verde' ? 'verde' : stato === 'giallo' ? 'giallo' : 'arancio', testo: testo, righe: p.righe, scoperto: p.scoperto,
      coperto: coperto, dataConfermata: ultima, richiesta: richiesta};
  }
  // Controllo di disponibilità PRIMA di confermare (VA01 «Disponibilità», CO09): quanta merce c'è, cosa si conferma subito,
  // cosa arriva da ordini di produzione già aperti e quanto bisogna ancora produrre
  function disponibilita(mat, qta) {
    var a = atp(mat), q = qta == null || qta === '' ? 0 : L.num(qta, 'Quantità', 1), bloccata = r2((S().bloccato || {})[mat] || 0);
    var piano = pianoATP(mat), usatoInArrivo = 0;
    Object.keys(piano).forEach(function (k) { piano[k].righe.forEach(function (r) { if (r.fonte !== 'giacenza') usatoInArrivo += r.qta; }); });
    var arrivi = entrate(mat), totArrivi = r2(arrivi.reduce(function (t, x) { return t + x.qta; }, 0)), liberoInArrivo = r2(Math.max(0, totArrivi - usatoInArrivo));
    var subito = r2(Math.min(q, a.disponibile)), dopo = r2(Math.min(q - subito, liberoInArrivo)), produrre = r2(Math.max(0, q - subito - dopo));
    var esito = !q ? '' : produrre > 1e-9 ? 'produrre' : dopo > 1e-9 ? 'in arrivo' : 'confermabile';
    return {materiale: mat, richiesta: q, giacenza: r2((S().giacenze[mat] || 0)), bloccata: bloccata, inConsegna: a.inConsegna, riservato: a.riservato, disponibile: a.disponibile,
      inArrivo: totArrivi, liberoInArrivo: liberoInArrivo, arrivi: arrivi, subito: subito, dopo: dopo, produrre: produrre, esito: esito};
  }
  // V_V2: riprogramma gli ordini aperti in ordine di data (chi ha ordinato prima è servito prima)
  function riconferma(mat,opzioni) {
    opzioni=opzioni||{};
    var liberi = {}, out = [];
    S().ordini.filter(function (o) { return vivo(o) && (!mat || o.materiale === mat); }).sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : (+a.numero) - (+b.numero); }).forEach(function (o) {
      var m = o.materiale; if (liberi[m] == null) { var a = atp(m); liberi[m] = r2(a.giacenza - a.inConsegna); }
      var serve = apertoOrd(o), c = Math.min(serve, Math.max(0, liberi[m])), prima = o.confermata;
      o.confermata = r2(o.consegnato + inPrelievo(o) + c); liberi[m] = r2(liberi[m] - c);
      if (prima !== o.confermata) out.push(o.numero + ' ' + m + ': confermati ' + o.confermata + ' su ' + o.qta);
    });
    if(!opzioni.differisciSalvataggio)N.salva(); return out;
  }
  function esposizione(cliente) {
    var aperto = S().ordini.filter(function (o) { return vivo(o) && o.cliente === cliente && o.prezzi && o.fatturato < o.qta; })
      .reduce(function (t, o) { return t + o.prezzi.totale * (o.qta - o.fatturato) / o.qta; }, 0);
    var crediti = N.saldo('11', cliente);
    return {crediti: r2(crediti), ordini: r2(aperto), totale: r2(crediti + aperto)};
  }
  function controlloCredito(o) {
    var c = N.cliente(o.cliente), es = esposizione(o.cliente), fido = c.fido == null ? Infinity : c.fido;
    if (c.bloccato) return {stato: 'B', motivo: 'cliente bloccato dal responsabile crediti' + (c.bloccoMotivo ? ': ' + c.bloccoMotivo : ''), esposizione: es.totale, fido: c.fido};
    if (es.totale > fido + 0.004) return {stato: 'B', motivo: 'fido superato di ' + L.eur(es.totale - fido) + ' €', esposizione: es.totale, fido: c.fido};
    return {stato: 'A', esposizione: es.totale, fido: c.fido};
  }

  function ordine(i) {
    var data = N.data(i.data), cliente = i.cliente, mat = i.materiale, qta = L.num(i.qta, 'Quantità', 1);
    var p = prezzi(cliente, mat, qta, i._fissi);
    var rq = i.consegna ? L.dataOk(i.consegna) : null;
    if (rq && rq < data) throw Error('La data di consegna richiesta non può precedere la data dell’ordine.');
    var o = {numero: N.numero('ordine'), tipo: 'OR', data: data, cliente: cliente, materiale: mat, qta: qta, rif: String(i.rif || '').trim(), prezzi: p, consegnato: 0, fatturato: 0};
    if (i._riferimento) o.riferimento = i._riferimento;
    if (rq) o.consegnaRichiesta = rq;
    var a = atp(mat, o); o.confermata = Math.min(qta, a.disponibile); o.atp = a;
    S().ordini.push(o);
    o.credito = controlloCredito(o);
    N.salva();
    var cli = N.cliente(cliente);
    return '<p class="lab-nota">Ordine cliente <b>' + o.numero + '</b> (tipo OR) creato. Netto ' + L.eur(p.netto) + ' € + IVA ' + L.eur(p.iva) + ' = ' + L.eur(p.totale) + ' €. Margine a costo standard ' + L.eur(p.margine) + ' €. Nessuna scrittura contabile.</p>' +
      '<p class="lab-nota">📦 <b>Disponibilità (ATP)</b>: giacenza ' + L.n0(a.giacenza) + ' − già in consegna ' + L.n0(a.inConsegna) + ' − confermato ad altri ordini ' + L.n0(a.riservato) + ' = <b>' + L.n0(a.disponibile) + '</b> pz. ' +
        (o.confermata >= qta ? 'Ordine <b>confermato per intero</b>.' : '<b>Confermati ' + L.n0(o.confermata) + ' pz su ' + L.n0(qta) + '</b>: il resto aspetta la produzione (si conferma da solo all\'entrata dei pezzi, o con V_V2).') + '</p>' +
      (function () { var c = confermabilita(o); return '<p class="lab-nota"><span class="lab-bd ' + c.semaforo + '">● ' + c.stato.toUpperCase() + '</span> <b>Confermabilità</b>: ' + c.testo + '. ' +
        (c.righe.length ? 'Righe di schedulazione: ' + c.righe.map(function (r) { return L.n0(r.qta) + ' pz il ' + L.fd(r.data) + ' (' + r.fonte + ')'; }).join(' · ') + '.' : '') + (c.scoperto > 1e-9 ? ' Scoperti ' + L.n0(c.scoperto) + ' pz: serve un nuovo ordine di produzione.' : '') + '</p>'; })() +
      (o.credito.stato === 'B' ? '<p class="lab-nota">⛔ <b>Blocco crediti</b> (stato B): ' + o.credito.motivo + ' — esposizione ' + L.eur(o.credito.esposizione) + ' € su un fido di ' + L.eur(cli.fido) + ' €. L\'ordine è salvato ma <b>non si consegna</b> finché il responsabile crediti non lo rilascia (VKM1, Vendite → Gestione crediti).</p>'
        : '<p class="lab-nota">💳 <b>Controllo crediti superato</b>: esposizione ' + L.eur(o.credito.esposizione) + ' € su un fido di ' + L.eur(cli.fido) + ' €.</p>');
  }
  // VKM1: decisione del responsabile crediti sull'ordine bloccato
  function decisioneCredito(i) {
    var o = ord(i.ordine), c = N.cliente(o.cliente), data = N.data(i.data || o.data), d = i.decisione;
    if (data < o.data) throw Error('La decisione sul credito non può precedere l’ordine.');
    if (!o.credito || o.credito.stato !== 'B') throw Error('L\'ordine ' + o.numero + ' non è bloccato per crediti.');
    var log = function (testo) { (S().creditiLog = S().creditiLog || []).push({data: data, ordine: o.numero, cliente: o.cliente, decisione: testo, nota: String(i.nota || '')}); };
    if (d === 'rilascia') { o.credito.stato = 'D'; o.credito.rilascio = data; log('Sforamento autorizzato (solo questo ordine)'); }
    else if (d === 'fido') { var f = L.num(i.fido, 'Nuovo fido', 0); var vecchio = c.fido; c.fido = f; var x = controlloCredito(o); log('Fido aumentato da ' + L.eur(vecchio) + ' a ' + L.eur(f) + ' €');
      if (x.stato === 'B') { o.credito = x; N.salva(); return '<p class="lab-nota">Fido portato a ' + L.eur(f) + ' €, ma l\'ordine resta bloccato: ' + x.motivo + '.</p>'; }
      o.credito = x; o.credito.rilascio = data; }
    else if (d === 'rifiuta') { log('Non autorizzato per ora: l\'ordine resta bloccato'); N.salva(); return '<p class="lab-nota">Decisione registrata: l\'ordine ' + o.numero + ' resta bloccato.</p>'; }
    else if (d === 'definitivo') { o.rifiutato = 'Z1 rifiutato per rischio di credito'; o.credito.stato = 'R'; log('Blocco definitivo: ordine rifiutato'); }
    else throw Error('Decisione sconosciuta.');
    if (d !== 'definitivo') riconferma(o.materiale);
    N.salva();
    return '<p class="lab-nota">VKM1 — ordine ' + o.numero + ': ' + (d === 'definitivo' ? 'rifiutato (motivo di rifiuto Z1): non si consegna più.' : 'rilasciato, ora si può consegnare.') + '</p>';
  }
  // FD32: fido, classe di rischio, blocco del cliente
  function anagraficaCredito(i) {
    var c = N.cliente(i.cliente), prima = {fido: c.fido, bloccato: c.bloccato};
    var data = N.data(i.data || S().avviato);
    if (i.fido !== undefined && i.fido !== '') c.fido = L.num(i.fido, 'Fido', 0);
    if (i.rischio) c.rischio = i.rischio;
    if (i.bloccato !== undefined) { c.bloccato = i.bloccato === true || i.bloccato === 'si'; c.bloccoMotivo = c.bloccato ? String(i.motivo || '') : ''; }
    (S().creditiLog = S().creditiLog || []).push({data: data, ordine: '', cliente: i.cliente, decisione: 'FD32: fido ' + L.eur(c.fido) + ' · rischio ' + (c.rischio || '') + (c.bloccato ? ' · CLIENTE BLOCCATO' : prima.bloccato ? ' · cliente sbloccato' : ''), nota: String(i.motivo || '')});
    N.salva();
    return '<p class="lab-nota">FD32 — ' + c.nome + ': fido ' + L.eur(c.fido) + ' €, classe di rischio ' + (c.rischio || '—') + (c.bloccato ? ', <b>cliente bloccato</b>: nessun nuovo ordine si consegna' : '') + '.</p>';
  }
  var ord = function (n) { var o = S().ordini.find(function (x) { return x.numero === String(n); }); if (!o) throw Error('Ordine ' + n + ' inesistente.'); return o; };

  // F-37 richiesta di acconto (partita statistica) · F-29 incasso dell'acconto con fattura d'acconto (IVA all'incasso)
  function richiestaAcconto(i) {
    var o = ord(i.ordine), data = N.data(i.data), imp = L.num(i.importo, 'Importo acconto (imponibile)', 1);
    if (o.tipo !== 'OR' || o.rifiutato) throw Error('Acconto ammesso solo su ordine cliente valido.');
    if (data < o.data) throw Error('La richiesta di acconto non può precedere l’ordine.');
    var richiesto = S().acconti.filter(function (a) { return a.ordine === o.numero; }).reduce(function (t, a) { return t + a.imponibile; }, 0);
    if (r2(richiesto + imp) > o.prezzi.netto + 1e-9) throw Error('L\'acconto supera il netto dell\'ordine (' + L.eur(o.prezzi.netto) + ').');
    var a = {numero: N.numero('richiesta'), ordine: o.numero, cliente: o.cliente, data: data, imponibile: r2(imp), iva: r2(imp * ivaCli(o.cliente) / 100), pagato: null, dedotto: 0};
    S().acconti.push(a); N.salva();
    return '<p class="lab-nota">Richiesta di acconto <b>' + a.numero + '</b>: ' + L.eur(a.imponibile) + ' + IVA ' + L.eur(a.iva) + '. È una partita statistica (F-37): nessun effetto sul bilancio finché il cliente non paga.</p>';
  }
  function incassoAcconto(i) {
    var a = S().acconti.find(function (x) { return x.numero === String(i.richiesta); }); if (!a) throw Error('Richiesta di acconto inesistente.');
    if (a.pagato) throw Error('Acconto già incassato il ' + L.fd(a.pagato) + '.');
    var data = N.data(i.data);
    if (N.S.chiusure && N.S.chiusure[data.slice(0, 4)]) throw Error('Incasso acconto bloccato: l\'esercizio ' + data.slice(0, 4) + ' è chiuso. La richiesta resta non pagata.');
    if (data < a.data) throw Error('L’incasso non può precedere la richiesta di acconto.');
    var r = N.post({data: data, tipo: 'ACCONTO', rif: a.numero, descrizione: 'Incasso acconto ' + a.numero + ' — ' + N.cliente(a.cliente).nome + ' (F-29, fattura d\'acconto)',
      righe: [{conto: '10', dareAvere: 'DARE', importo: a.imponibile + a.iva}, {conto: '19', dareAvere: 'AVERE', importo: a.imponibile, partner: a.cliente}, {conto: '21', dareAvere: 'AVERE', importo: a.iva}]});
    if (!r) throw Error('L’incasso non genera movimenti contabili.');
    a.pagato = data;
    N.salva(); return r;
  }

  // VL01N con uscita merci (601). Con il WMS attivo la consegna nasce senza uscita merci: prima il prelievo (compiti di magazzino),
  // poi l'uscita merci (VL02N) dalla zona di spedizione, per la quantità prelevata.
  function consegna(i) {
    var o = ord(i.ordine), data = N.data(i.data);
    if (data < o.data) throw Error('Consegna anteriore all\'ordine.');
    var aperte = S().consegne.filter(function (c) { return c.ordine === o.numero && c.tipo === 'LF' && c.pgi === false; }).reduce(function (t, c) { return t + c.qta; }, 0);
    var q = o.qta - o.consegnato - aperte; if (q <= 0) throw Error('Ordine già consegnato (o con una consegna in prelievo).');
    if (o.rifiutato) throw Error('Ordine rifiutato (' + o.rifiutato + '): non si consegna.');
    if (o.credito && o.credito.stato === 'B') throw Error('Ordine bloccato dal controllo crediti (' + o.credito.motivo + '): serve il rilascio del responsabile crediti (VKM1).');
    var disp = atp(o.materiale, o); if (disp.disponibile < q - 1e-9) throw Error('Controllo di disponibilità: per ' + o.materiale + ' sono disponibili ' + L.n0(disp.disponibile) + ' pz (giacenza ' + L.n0(disp.giacenza) + ' − in consegna ' + L.n0(disp.inConsegna) + ' − confermati a ordini precedenti ' + L.n0(disp.riservato) + '), ne servono ' + L.n0(q) + '.');
    var WM = window.WM4;
    if (WM && WM.attivo(data)) {
      if ((S().giacenze[o.materiale] || 0) < q) throw Error('Giacenza insufficiente di ' + o.materiale + ': disponibili ' + L.n0(S().giacenze[o.materiale]) + ' pz.');
      var numeroPrima=S().numeri.consegna;
      var c = {numero: N.numero('consegna'), tipo: 'LF', ordine: o.numero, cliente: o.cliente, materiale: o.materiale, qta: q, data: data, fatturata: false, pgi: false, wm: true};
      S().consegne.push(c);
      var t; try { t = WM.creaPrelievo(c, data); } catch (err) { S().consegne.pop(); S().numeri.consegna=numeroPrima; throw err; }
      N.salva();
      if (c.ondata === 'in attesa') return '<p class="lab-nota">Consegna <b>' + c.numero + '</b> creata per ' + q + ' pz ' + o.materiale + ': il magazzino lavora <b>a ondate</b>, quindi i compiti di prelievo nascono quando rilasci l\'ondata (Innovazione → Prelievo a ondate).</p>';
      return '<p class="lab-nota">Consegna <b>' + c.numero + '</b> creata per ' + q + ' pz ' + o.materiale + ': il magazzino è gestito a ubicazioni (WMS), quindi nessuna uscita merci per ora. Creati ' + t.length + ' compiti di prelievo (' + (t.some(function (x) { return x.crossDock; }) ? 'anche in cross-docking dalla zona di ricevimento' : 'FIFO') + ') verso la zona di spedizione: confermali dalla pistola RF, poi registra l\'uscita merci.</p>';
    }
    var std = N.materiale(o.materiale).std, val = r2(q * std);
    N.validaPost({data: data, tipo: 'USCITA_MERCI', righe: [{conto: '41', dareAvere: 'DARE', importo: val}, {conto: '13', dareAvere: 'AVERE', importo: val}]});
    var mv = N.movimento(o.materiale, -q, data, '601', o.numero);
    var c2 = {numero: N.numero('consegna'), tipo: 'LF', ordine: o.numero, cliente: o.cliente, materiale: o.materiale, qta: q, data: data, fatturata: false, valore: val, lotti: mv.lotti, seriali: mv.seriali || null};
    S().consegne.push(c2); o.consegnato += q;
    var r = N.post({data: data, tipo: 'USCITA_MERCI', rif: c2.numero, descrizione: 'Consegna ' + c2.numero + ' — uscita merci 601 ' + q + ' pz ' + o.materiale + ' (ordine ' + o.numero + ')',
      righe: [{conto: '41', dareAvere: 'DARE', importo: val}, {conto: '13', dareAvere: 'AVERE', importo: val}]});
    N.salva(); return r;
  }
  // VL02N uscita merci di una consegna prelevata a magazzino (stato prelievo C)
  function uscitaMerci(i, opzioni) {
    opzioni=opzioni||{};
    var stato=S(),c=stato.consegne.find(function(x){return x.numero===String(i.consegna);});
    if(!c)throw Error('Consegna inesistente.');
    if(c.pgi!==false)throw Error('Uscita merci già registrata.');
    var data=N.data(i.data);if(data<c.data)throw Error('Uscita merci anteriore alla consegna.');
    var sped=stato.sped||{},trasp=(sped.trasporti||[]).find(function(t){return t.consegne.indexOf(c.numero)>=0;});
    var colli=(sped.colli||[]).filter(function(x){return x.consegna===c.numero;});
    // Evita la scorciatoia VL02N quando è stato avviato il flusso logistico con SSCC/trasporto.
    if(trasp||colli.length){
      if(!trasp||opzioni.trasporto!==trasp.numero||trasp.partenza||!window.SP4)
        throw Error('Consegna già inserita nel flusso di spedizione: usa Spedizione → Trasporti → Registra partenza (601), oppure annulla prima l’imballo.');
      var sp=window.SP4.stato(c);
      if(sp.prelievo!=='C'||sp.imballo!=='C'||sp.carico!=='C'||colli.some(function(x){return x.trasporto!==trasp.numero||x.caricato>data;}))
        throw Error('Il trasporto non ha completato imballo e carico alla data della partenza.');
    }
    var WM=window.WM4,prel=c.wm?WM.statoPrelievo(c):{stato:'C',prelevato:c.qta,aperti:0};
    if(prel.stato!=='C')throw Error('Prelievo non completato (stato '+prel.stato+'): '+prel.aperti+' compiti ancora aperti.'+
      (prel.mancante>0?' Mancano '+prel.mancante+' '+c.materiale+' non ancora assegnati: usa Magazzino → Compiti → Recupero prelievi incompleti. Nessuna uscita merci registrata.':''));
    var o=ord(c.ordine),q=prel.prelevato;
    if(q<=0||Math.abs(q-c.qta)>1e-9)throw Error('Quantità prelevata non coerente con la consegna.');
    if(o.consegnato+q>o.qta+1e-9)throw Error('Quantità superiore al residuo dell’ordine.');
    var std=N.materiale(c.materiale).std,val=r2(q*std);
    if(!(val>0))throw Error('Costo standard non valido per la consegna.');
    var righe=[{conto:'41',dareAvere:'DARE',importo:val},{conto:'13',dareAvere:'AVERE',importo:val}];
    N.validaPost({data:data,tipo:'USCITA_MERCI',righe:righe});
    var p=c.wm?WM.pianoUscitaSpedizione(c,q,data):{lotti:[]};
    var disp=(stato.giacenze[c.materiale]||0)-(N.pressoTerzi?N.pressoTerzi(c.materiale):0);
    if(disp+1e-9<q)throw Error('Giacenza IM insufficiente per l’uscita merci. Nessun movimento.');
    if(stato.lotti)p.lotti.forEach(function(x){
      var l=((stato.lotti||{})[c.materiale]||{})[x.lotto];
      if(!l||l.qta+1e-9<x.qta)throw Error('Il lotto '+x.lotto+' prelevato in WMS non è disponibile in IM: verifica la tracciabilità prima del 601.');
    });
    var prima=opzioni.differisciSalvataggio?null:JSON.parse(JSON.stringify(stato));
    try{
      if(c.wm)WM.uscitaSpedizione(c,q,data);
      var mv=N.movimento(c.materiale,-q,data,'601',o.numero,{lotti:p.lotti});
      c.valore=val;c.pgi=data;o.consegnato+=q;c.lotti=mv.lotti;c.seriali=mv.seriali||null;
      var r=N.post({data:data,tipo:'USCITA_MERCI',rif:c.numero,descrizione:'Consegna '+c.numero+' — uscita merci 601 '+q+' pz '+c.materiale+' dalla zona di spedizione (ordine '+o.numero+')',righe:righe});
      if(!opzioni.differisciSalvataggio)N.salva();
      return r;
    }catch(err){
      if(prima){Object.keys(stato).forEach(function(k){delete stato[k];});Object.assign(stato,prima);}
      throw err;
    }
  }

  function rigaCopa(doc, data, tipo, cliente, mat, qta, p, segno, extra) {
    var cli = N.cliente(cliente), x = extra || {};
    S().copa.push({doc: doc, data: data, tipo: tipo, cliente: cliente, materiale: mat, regione: cli.regione, canale: cli.canale, gruppo: cli.gruppo,
      qta: segno * qta, ricaviLordi: r2(segno * (p ? p.lordo : 0)), scontiQuantita: r2(segno * (p ? p.scontoQ : 0)), scontiCliente: r2(segno * (p ? p.scontoC : 0)),
      trasporti: r2(segno * (p ? p.trasporto : 0)), abbuoni: r2(x.abbuono || 0), costoVenduto: r2(segno * (p ? p.costo : 0)), provvigioni: r2(segno * (p ? p.provvigione : 0))});
  }

  // VF01 fattura (tipo F2) dalla consegna, con detrazione dell'acconto incassato
  function fattura(i) {
    var c = S().consegne.find(function (x) { return x.numero === String(i.consegna); }); if (!c) throw Error('Consegna inesistente.');
    if (c.fatturata) throw Error('Consegna già fatturata.');
    if (c.pgi === false) throw Error('Consegna senza uscita merci: prima il prelievo e l\'uscita merci (VL02N).');
    var data = N.data(i.data); if (data < c.data) throw Error('Fattura anteriore alla consegna.');
    if (typeof c.pgi === 'string' && data < c.pgi) throw Error('Fattura anteriore all’uscita merci effettiva.');
    var o = ord(c.ordine), p = c.qta === o.qta ? o.prezzi : prezzi(o.cliente, o.materiale, c.qta);
    if (c.valore != null && Math.abs(c.valore - p.costo) > 0.004) { p = JSON.parse(JSON.stringify(p)); p.costo = c.valore; p.margine = r2(p.netto - c.valore); }   // VPRS ripreso dall'uscita merci
    var acc = S().acconti.filter(function (a) { return a.ordine === o.numero && a.pagato && a.pagato <= data && a.imponibile - a.dedotto > 0.004; });
    var dedotto = 0, deduzioni = []; acc.forEach(function (a) { var d = Math.max(0, Math.min(a.imponibile - a.dedotto, p.netto - dedotto)); deduzioni.push({acconto:a, importo:d}); dedotto = r2(dedotto + d); });
    var ivaDovuta = r2((p.netto - dedotto) * ivaCli(o.cliente) / 100), daIncassare = r2(p.netto - dedotto + ivaDovuta);
    var f = {numero: String(S().numeri.fattura + 1), tipo: 'F2', consegna: c.numero, ordine: o.numero, cliente: o.cliente, materiale: o.materiale, qta: c.qta, data: data, prezzi: p,
             accontoDedotto: dedotto, iva: ivaDovuta, natura: regime(o.cliente) ? regime(o.cliente).natura : '', totale: daIncassare, aperto: daIncassare, resi: 0};
    var righe = [{conto: '11', dareAvere: 'DARE', importo: daIncassare, partner: o.cliente}, {conto: '40', dareAvere: 'AVERE', importo: p.lordo},
      {conto: '47', dareAvere: 'DARE', importo: p.scontoQ + p.scontoC}, {conto: '48', dareAvere: 'AVERE', importo: p.trasporto}, {conto: '21', dareAvere: 'AVERE', importo: ivaDovuta}];
    if (dedotto) righe.push({conto: '19', dareAvere: 'DARE', importo: dedotto, partner: o.cliente, testo: 'AZWB acconto dedotto'});
    if (p.provvigione) righe.push({conto: '57', dareAvere: 'DARE', importo: p.provvigione}, {conto: '26', dareAvere: 'AVERE', importo: p.provvigione});
    var r = N.post({data: data, tipo: 'FATTURA', rif: f.numero, descrizione: 'Fattura ' + f.numero + ' (F2) — ' + N.cliente(o.cliente).nome + ' — ' + c.qta + ' pz ' + o.materiale + (dedotto ? ' — acconto dedotto ' + L.eur(dedotto) : '') + (regime(o.cliente) ? ' — ' + regime(o.cliente).nota : ''), righe: righe});
    if (!r) throw Error('La fattura non genera movimenti contabili.');
    N.numero('fattura');
    deduzioni.forEach(function (x) { x.acconto.dedotto = r2(x.acconto.dedotto + x.importo); });
    f.contabile = r.numero; c.fatturata = true; o.fatturato += c.qta;
    S().fatture.push(f); rigaCopa(f.numero, data, 'F2', o.cliente, o.materiale, c.qta, p, 1);
    N.salva(); return r;
  }
  // VF04 lista di fatturazione: consegne con uscita merci non ancora fatturate fino a una data; elaborazione collettiva con registro
  // (ogni consegna diventa una fattura; un errore su una consegna non blocca le altre, come il registro di VF04)
  function daFatturare(alla) {
    return S().consegne.filter(function (c) { return c.tipo === 'LF' && !c.fatturata && c.pgi !== false && (!alla || (typeof c.pgi === 'string' ? c.pgi : c.data) <= alla); })
      .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : a.numero < b.numero ? -1 : 1; });
  }
  function fatturaCollettiva(i) {
    var lista = (Array.isArray(i.consegne) ? i.consegne : String(i.consegne || '').split(',')).map(String).filter(Boolean);
    if (!lista.length) throw Error('Seleziona almeno una consegna nella lista di fatturazione.');
    N.data(i.data);
    var log = lista.map(function (num) {
      try { var r = fattura({consegna: num, data: i.data}), f = S().fatture[S().fatture.length - 1]; return {consegna: num, ok: true, testo: 'fattura ' + f.numero + ' · ' + L.eur(f.totale) + ' € · contabile ' + r.numero}; }
      catch (e) { return {consegna: num, ok: false, testo: e.message}; }
    });
    var buone = log.filter(function (x) { return x.ok; }).length;
    if (!buone) throw Error('Nessuna fattura creata: ' + log.map(function (x) { return x.consegna + ' → ' + x.testo; }).join(' · '));
    return '<p class="lab-nota">VF04 · elaborazione collettiva del ' + L.fd(i.data) + ': <b>' + buone + ' fatture</b> create' + (buone < log.length ? ', ' + (log.length - buone) + ' consegne scartate (vedi registro)' : '') + '.</p>' +
      L.tabella(['Consegna', 'Esito', 'Dettaglio'], log.map(function (x) { return [x.consegna, x.ok ? '✓ fatturata' : '✗ scartata', L.esc(x.testo)]; }));
  }
  // F150 programma di sollecito, procedura FT01: 4 livelli per giorni di ritardo, al massimo un livello in più per esecuzione,
  // intervallo minimo di 14 giorni fra due solleciti allo stesso cliente, partite bloccabili. Non registra in contabilità.
  var LIVELLI = [{n: 1, gg: 1, testo: 'promemoria cortese', spese: 0}, {n: 2, gg: 15, testo: 'primo sollecito', spese: 10}, {n: 3, gg: 30, testo: 'secondo sollecito con interessi di mora', spese: 20},
    {n: 4, gg: 45, testo: 'diffida prima dell’azione legale (proposto il blocco consegne)', spese: 40}];
  var INTERVALLO = 14;
  function SOL() { var s = S(); if (!s.solleciti) s.solleciti = {esecuzioni: [], livelli: {}, blocchi: {}, ultimo: {}}; return s.solleciti; }
  var ggTra = function (a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); };
  function propostaSolleciti(data) {
    var sol = SOL(), out = [];
    window.TS4.partite('cliente', null, data).forEach(function (p) {
      if (p.doc === 'acconto' || !p.scadenza || p.aperto <= 0.004) return;
      var rit = ggTra(p.scadenza, data); if (rit < LIVELLI[0].gg) return;
      var prima = (sol.livelli[p.id] || {}).livello || 0, perGiorni = LIVELLI.filter(function (l) { return rit >= l.gg; }).length;
      var nuovo = Math.min(perGiorni, prima + 1), ult = sol.ultimo[p.partner], blocco = sol.blocchi[p.id];
      var motivo = blocco ? 'bloccata: ' + blocco : ult && ggTra(ult, data) < INTERVALLO ? 'ultimo sollecito il ' + L.fd(ult) + ': servono ' + INTERVALLO + ' giorni' : nuovo <= prima ? 'già al livello massimo per i giorni di ritardo' : '';
      out.push({id: p.id, partner: p.partner, nome: p.nome, doc: p.doc, scadenza: p.scadenza, ritardo: rit, aperto: p.aperto, prima: prima, nuovo: motivo ? prima : nuovo, escluso: motivo});
    });
    return out;
  }
  function bloccaSollecito(i) {
    var id = String(i.partita || ''), motivo = String(i.motivo || '').trim();
    if (!id) throw Error('Scegli la partita da bloccare.'); if (!motivo) throw Error('Scrivi il motivo del blocco (es. contestazione in corso).');
    SOL().blocchi[id] = motivo; N.salva();
    return '<p class="lab-nota">Partita ' + L.esc(id) + ' <b>bloccata per il sollecito</b> (' + L.esc(motivo) + '): il programma la mostra ma non la sollecita finché non togli il blocco.</p>';
  }
  function sbloccaSollecito(i) { var id = String(i.partita || ''); if (!SOL().blocchi[id]) throw Error('La partita non è bloccata.'); delete SOL().blocchi[id]; N.salva(); return '<p class="lab-nota">Blocco tolto: la partita torna nel sollecito.</p>'; }
  function eseguiSolleciti(i) {
    var data = N.data(i.data), sol = SOL(), prop = propostaSolleciti(data).filter(function (x) { return !x.escluso; });
    if (!prop.length) throw Error('Nessuna partita da sollecitare al ' + L.fd(data) + ': o non ci sono scaduti, o sono bloccati, o l’ultimo sollecito è troppo recente.');
    var clienti = {};
    prop.forEach(function (x) { sol.livelli[x.id] = {livello: x.nuovo, data: data}; (clienti[x.partner] = clienti[x.partner] || {nome: x.nome, partite: [], livello: 0}).partite.push(x); clienti[x.partner].livello = Math.max(clienti[x.partner].livello, x.nuovo); });
    var lettere = Object.keys(clienti).map(function (k) { var c = clienti[k], l = LIVELLI[c.livello - 1]; sol.ultimo[k] = data;
      return {cliente: k, nome: c.nome, livello: c.livello, testo: l.testo, spese: l.spese, totale: r2(c.partite.reduce(function (t, x) { return t + x.aperto; }, 0)), partite: c.partite.map(function (x) { return x.doc; })}; });
    sol.esecuzioni.push({data: data, lettere: lettere}); N.salva();
    return '<p class="lab-nota">F150 · sollecito del ' + L.fd(data) + ': <b>' + lettere.length + ' lettere</b>, ' + prop.length + ' partite. Il livello della lettera è il più alto fra le partite del cliente. Nessuna scrittura: il sollecito aggiorna solo il livello delle partite e la data dell’ultimo sollecito nell’anagrafica.</p>' +
      L.tabella(['Cliente', 'Livello', 'Lettera', 'Partite', 'Scaduto›', 'Spese di sollecito›'], lettere.map(function (x) { return [L.esc(x.nome), x.livello, x.testo, x.partite.join(', '), L.eur(x.totale), L.eur(x.spese)]; }));
  }
  var fat = function (n) { var f = S().fatture.find(function (x) { return x.numero === String(n); }); if (!f) throw Error('Fattura ' + n + ' inesistente.'); return f; };

  // Reso: ordine RE con riferimento alla fattura (prezzi copiati dalla fattura, in proporzione) → entrata 651 → nota di credito RE
  // Riserva anche gli accrediti richiesti ma non ancora emessi.
  function residuoAccredito(f, escluso) {
    var impegnato = S().ordini.filter(function (o) {
      return o.fattura === f.numero && o.numero !== escluso && (o.tipo === 'RE' || o.tipo === 'G2');
    }).reduce(function (t, o) { return t + (o.tipo === 'RE' ? o.prezzi.netto : o.importo); }, 0);
    return r2(f.prezzi.netto - impegnato);
  }
  function reso(i, opzioni) {
    opzioni=opzioni||{};
    var f = fat(i.fattura), data = N.data(i.data), q = L.num(i.qta, 'Quantità resa', 1), motivo = String(i.motivo || '').trim();
    if (data < f.data) throw Error('Il reso non può precedere la fattura.');
    if (!motivo) throw Error('Il motivo del reso è obbligatorio (es. 101 merce danneggiata).');
    if(window.WM4&&window.WM4.reverseVerificaRiserva)window.WM4.reverseVerificaRiserva(f,q,opzioni.reverse);
    if (q > f.qta - f.resi + 1e-9) throw Error('Si possono rendere al massimo ' + (f.qta - f.resi) + ' pz di questa fattura.');
    var k = q / f.qta, p = f.prezzi, pr = {};
    ['lordo', 'scontoQ', 'scontoC', 'trasporto', 'netto', 'iva', 'costo', 'provvigione'].forEach(function (x) { pr[x] = r2(p[x] * k); });
    pr.netto = r2(pr.lordo - pr.scontoQ - pr.scontoC + pr.trasporto); pr.iva = r2(pr.netto * ivaCli(f.cliente) / 100); pr.totale = r2(pr.netto + pr.iva);
    if (pr.netto > residuoAccredito(f) + 1e-9) throw Error('Il reso supera il residuo accreditabile della fattura: verifica gli abbuoni già richiesti.');
    var o = {numero: N.numero('reso'), tipo: 'RE', data: data, fattura: f.numero, cliente: f.cliente, materiale: f.materiale, qta: q, motivo: motivo, prezzi: pr, rientrato: false, accreditato: false};
    if(opzioni.reverse)o.reverse=opzioni.reverse;
    S().ordini.push(o); f.resi += q; if(!opzioni.differisciSalvataggio)N.salva();
    return '<p class="lab-nota">Ordine di reso <b>' + o.numero + '</b> (tipo RE) con riferimento alla fattura ' + f.numero + ': ' + q + ' pz, prezzi copiati dalla fattura. Accredito previsto ' + L.eur(pr.totale) + ' €. Ora serve la consegna di reso (entrata merci 651), poi la nota di credito.</p>';
  }
  function entrataReso(i,opzioni) {
    opzioni=opzioni||{};
    var o = ord(i.reso); if (o.tipo !== 'RE') throw Error('Non è un ordine di reso.');
    if (o.rientrato) throw Error('Merce già rientrata.');
    if(o.reverse&&opzioni.reverse!==o.reverse)throw Error('Reso RMA: usa Magazzino → Monitor → Reverse Logistics per il ricevimento in quarantena.');
    var data = N.data(i.data), val = r2(o.qta * N.materiale(o.materiale).std);
    if (data < o.data) throw Error('Il rientro merce non può precedere il reso.');
    N.validaPost({data: data, tipo: 'ENTRATA_RESO', righe: [{conto: '13', dareAvere: 'DARE', importo: val}, {conto: '41', dareAvere: 'AVERE', importo: val}]});
    if(o.reverse){if(!window.WM4||!window.WM4.attivo(data))throw Error('Attiva W100 prima del reso RMA.');window.WM4.reverseEntrata(o,data,opzioni.seriali||[]);}
    else {var mv=N.movimento(o.materiale, o.qta, data, '651', o.numero);if (window.WM4 && window.WM4.attivo(data)) window.WM4.entrata(o.materiale, o.qta, data, o.numero, '651',mv.lotti[0].lotto);}
    o.rientrato = data;
    var c = {numero: N.numero('consegna'), tipo: 'LR', ordine: o.numero, cliente: o.cliente, materiale: o.materiale, qta: o.qta, data: data};
    S().consegne.push(c);
    var r = N.post({data: data, tipo: 'ENTRATA_RESO', rif: c.numero, descrizione: 'Consegna di reso ' + c.numero + ' — entrata merci 651 ' + o.qta + ' pz ' + o.materiale + ' (reso ' + o.numero + ')',
      righe: [{conto: '13', dareAvere: 'DARE', importo: val}, {conto: '41', dareAvere: 'AVERE', importo: val}]});
    if(!opzioni.differisciSalvataggio)N.salva(); return r;
  }
  function notaCreditoReso(i,opzioni) {
    opzioni=opzioni||{};
    var o = ord(i.reso); if (o.tipo !== 'RE') throw Error('Non è un ordine di reso.');
    if (!o.rientrato) throw Error('Prima la consegna di reso: si accredita la merce rientrata.');
    if (o.accreditato) throw Error('Nota di credito già emessa.');
    var data = N.data(i.data), p = o.prezzi, f = fat(o.fattura);
    if (data < o.rientrato) throw Error('La nota di credito non può precedere il rientro merce.');
    if(o.reverse){if(opzioni.reverse!==o.reverse)throw Error('Reso RMA: usa Reverse Logistics per la nota di credito dopo il controllo qualità.');window.WM4.reverseVerificaCredito(o,data);}
    var nc = {numero: String(S().numeri.fattura + 1), tipo: 'RE', riferimento: o.numero, fattura: f.numero, cliente: o.cliente, materiale: o.materiale, qta: o.qta, data: data, prezzi: p, totale: p.totale};
    var righe = [{conto: '49', dareAvere: 'DARE', importo: p.netto, testo: 'resi su vendite'}, {conto: '21', dareAvere: 'DARE', importo: p.iva},
      {conto: '11', dareAvere: 'AVERE', importo: p.totale, partner: o.cliente}];
    if (p.provvigione) righe.push({conto: '26', dareAvere: 'DARE', importo: p.provvigione}, {conto: '57', dareAvere: 'AVERE', importo: p.provvigione});
    var r = N.post({data: data, tipo: 'NOTA_CREDITO', rif: nc.numero, descrizione: 'Nota di credito ' + nc.numero + ' (RE) per reso ' + o.numero + ' — ' + N.cliente(o.cliente).nome, righe: righe});
    if (!r) throw Error('La nota di credito non genera movimenti contabili.');
    N.numero('fattura');
    nc.contabile = r.numero; o.accreditato = data; S().fatture.push(nc);
    rigaCopa(nc.numero, data, 'RE', o.cliente, o.materiale, o.qta, p, -1);
    if(!opzioni.differisciSalvataggio)N.salva(); return r;
  }
  // Abbuono: richiesta di nota di credito G2 (con blocco fatturazione) → approvazione → nota di credito G2
  function richiestaAbbuono(i) {
    var f = fat(i.fattura), data = N.data(i.data), imp = L.num(i.importo, 'Importo abbuono (imponibile)', 0.01), motivo = String(i.motivo || '').trim();
    if (data < f.data) throw Error('La richiesta di abbuono non può precedere la fattura.');
    if (!motivo) throw Error('Il motivo dell\'abbuono è obbligatorio.');
    if (r2(imp) > residuoAccredito(f) + 1e-9) throw Error('Abbuono superiore al residuo accreditabile della fattura.');
    var o = {numero: N.numero('reso'), tipo: 'G2', data: data, fattura: f.numero, cliente: f.cliente, materiale: f.materiale, qta: 0, motivo: motivo, importo: r2(imp), blocco: true, accreditato: false};
    S().ordini.push(o); N.salva();
    return '<p class="lab-nota">Richiesta di nota di credito <b>' + o.numero + '</b> (G2) per ' + L.eur(imp) + ' € + IVA. Nasce con il <b>blocco fatturazione 08</b>: va approvata prima di emettere la nota di credito.</p>';
  }
  function approvaAbbuono(i) { var o = ord(i.richiesta); if (o.tipo !== 'G2') throw Error('Non è una richiesta G2.'); o.blocco = false; N.salva(); return '<p class="lab-nota">Blocco fatturazione tolto: la richiesta ' + o.numero + ' si può fatturare.</p>'; }
  function notaCreditoAbbuono(i) {
    var o = ord(i.richiesta); if (o.tipo !== 'G2') throw Error('Non è una richiesta G2.');
    if (o.blocco) throw Error('Richiesta bloccata per la fatturazione (blocco 08): approvala prima.');
    if (o.accreditato) throw Error('Nota di credito già emessa.');
    var data = N.data(i.data), iva = r2(o.importo * ivaCli(o.cliente) / 100);
    if (data < o.data) throw Error('La nota di credito non può precedere la richiesta.');
    var nc = {numero: String(S().numeri.fattura + 1), tipo: 'G2', riferimento: o.numero, fattura: o.fattura, cliente: o.cliente, materiale: o.materiale, qta: 0, data: data, totale: r2(o.importo + iva)};
    var r = N.post({data: data, tipo: 'NOTA_CREDITO', rif: nc.numero, descrizione: 'Nota di credito ' + nc.numero + ' (G2) — abbuono: ' + o.motivo + ' — ' + N.cliente(o.cliente).nome,
      righe: [{conto: '49', dareAvere: 'DARE', importo: o.importo, testo: 'abbuoni su vendite'}, {conto: '21', dareAvere: 'DARE', importo: iva}, {conto: '11', dareAvere: 'AVERE', importo: o.importo + iva, partner: o.cliente}]});
    if (!r) throw Error('La nota di credito non genera movimenti contabili.');
    N.numero('fattura');
    nc.contabile = r.numero; o.accreditato = data; S().fatture.push(nc);
    rigaCopa(nc.numero, data, 'G2', o.cliente, o.materiale, 0, null, -1, {abbuono: -o.importo});
    N.salva(); return r;
  }
  // F-28 incasso: chiude le partite del cliente
  function incasso(i) {
    var data = N.data(i.data), cliente = i.cliente; N.cliente(cliente);
    var imp = L.num(i.importo, 'Importo', 0.01), aperto = Math.min(N.saldo('11', cliente), N.saldo('11', cliente, data));
    if (imp > aperto + 0.005) throw Error('Il cliente ha partite aperte per ' + L.eur(aperto) + ' €: non si incassa di più.');
    var r = N.post({data: data, tipo: 'INCASSO', rif: String(i.rif || ''), descrizione: 'Incasso (F-28) ' + N.cliente(cliente).nome + (i.rif ? ' — ' + i.rif : ''),
      righe: [{conto: '10', dareAvere: 'DARE', importo: imp}, {conto: '11', dareAvere: 'AVERE', importo: imp, partner: cliente}]});
    N.salva(); return r;
  }
  // VA03 flusso documenti dell'ordine
  function flusso(numero) {
    var s = S(), o = ord(numero), pre = [];
    if (o.riferimento) { var d = (o.riferimento.tipo === 'AG' ? s.offerte : s.contratti || []).find(function (x) { return x.numero === o.riferimento.numero; });
      if (d) pre.push({livello: 0, tipo: o.riferimento.tipo === 'AG' ? 'Offerta (AG)' : 'Contratto quadro (MK)', numero: d.numero, data: d.data || d.inizio, stato: o.riferimento.tipo === 'AG' ? d.stato : 'richiamati ' + L.n0(d.richiamato) + ' di ' + L.n0(d.qta)}); }
    var out = pre.concat([{livello: pre.length, tipo: o.tipo === 'OR' ? 'Ordine cliente' : o.tipo === 'RE' ? 'Ordine di reso' : 'Richiesta nota di credito', numero: o.numero, data: o.data, stato: ''}]);
    s.acconti.filter(function (a) { return a.ordine === o.numero; }).forEach(function (a) { out.push({livello: 1, tipo: 'Richiesta di acconto (F-37)', numero: a.numero, data: a.data, stato: a.pagato ? 'incassata ' + L.fd(a.pagato) : 'aperta'}); });
    s.consegne.filter(function (c) { return c.ordine === o.numero; }).forEach(function (c) {
      out.push({livello: 1, tipo: c.tipo === 'LR' ? 'Consegna di reso (651)' : 'Consegna (601)', numero: c.numero, data: c.data, stato: c.tipo === 'LF' ? (c.pgi === false ? 'in prelievo (WMS)' : c.fatturata ? 'fatturata' : 'da fatturare') : ''});
      if (window.WM4) window.WM4.compitiDi(c.numero).forEach(function (t) { out.push({livello: 2, tipo: 'Compito di magazzino ' + t.tipo, numero: t.numero, data: t.confermato || t.creato, stato: t.stato + (t.da ? ' · ' + t.da + ' → ' + t.a : '')}); });
      s.fatture.filter(function (f) { return f.consegna === c.numero; }).forEach(function (f) {
        out.push({livello: 2, tipo: 'Fattura (F2)', numero: f.numero, data: f.data, stato: 'contabile ' + f.contabile});
        s.ordini.filter(function (r) { return r.fattura === f.numero; }).forEach(function (r) { out.push({livello: 3, tipo: r.tipo === 'RE' ? 'Ordine di reso' : 'Richiesta nota di credito', numero: r.numero, data: r.data, stato: r.accreditato ? 'accreditato' : 'aperto'}); });
      });
    });
    s.fatture.filter(function (f) { return f.riferimento === o.numero; }).forEach(function (f) { out.push({livello: 1, tipo: 'Nota di credito (' + f.tipo + ')', numero: f.numero, data: f.data, stato: 'contabile ' + f.contabile}); });
    return out;
  }
  function partite(cliente) {
    return S().registrazioni.filter(function (r) { return r.righe.some(function (x) { return x.conto === '11' && x.partner === cliente; }); }).map(function (r) {
      var v = r.righe.filter(function (x) { return x.conto === '11' && x.partner === cliente; }).reduce(function (t, x) { return t + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }, 0);
      return {data: r.data, numero: r.numero, descrizione: r.descrizione, importo: r2(v)};
    });
  }
  return {daFatturare: daFatturare, fatturaCollettiva: fatturaCollettiva, propostaSolleciti: propostaSolleciti, eseguiSolleciti: eseguiSolleciti, bloccaSollecito: bloccaSollecito, sbloccaSollecito: sbloccaSollecito, LIVELLI: LIVELLI, SOL: SOL, INTERVALLO: INTERVALLO,
    offerta: offerta, rifiutaOfferta: rifiutaOfferta, contratto: contratto, ordineDaRiferimento: ordineDaRiferimento, statoOfferta: statoOfferta, conversione: conversione, presales: presales,
    avvia: avvia, get N() { return N; }, get M() { return N; }, TIPI: TIPI, IVA: IVA, regime: regime, ivaCli: ivaCli, creaCondizione: creaCondizione, prezzi: prezzi, ordine: ordine, atp: atp, disponibilita: disponibilita, entrate: entrate, pianoATP: pianoATP, confermabilita: confermabilita, riconferma: riconferma, esposizione: esposizione, controlloCredito: controlloCredito, decisioneCredito: decisioneCredito, anagraficaCredito: anagraficaCredito, richiestaAcconto: richiestaAcconto,
    incassoAcconto: incassoAcconto, consegna: consegna, uscitaMerci: uscitaMerci, fattura: fattura, reso: reso, entrataReso: entrataReso, notaCreditoReso: notaCreditoReso,
    richiestaAbbuono: richiestaAbbuono, approvaAbbuono: approvaAbbuono, notaCreditoAbbuono: notaCreditoAbbuono, incasso: incasso, flusso: flusso, partite: partite,
    avviaSistema: function (i) { return N.avvia(i); }};
})();

