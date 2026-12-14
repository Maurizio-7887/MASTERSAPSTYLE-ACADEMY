/* SISTEMA INTEGRATO — Pianificazione dei fabbisogni (MRP), come in S/4HANA:
   MD61 fabbisogni primari pianificati (strategia 40: gli ordini cliente consumano il piano dello stesso mese),
   MM02 vista MRP (procedura, lotto, scorta di sicurezza, tempi), MD01N pianificazione (MRP Live),
   MD04 lista fabbisogni/scorte, CO40 conversione dell'ordine pianificato in ordine di produzione.
   Legge lo stato vero del sistema integrato: giacenze, ordini cliente, ordini di produzione, ordini e richieste d'acquisto.
   Nessuna scrittura contabile: la pianificazione propone, non registra. */
window.MRP4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var piu = function (d, g) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + g); return x.toISOString().slice(0, 10); };
  var EPS = 1e-9;
  // valori proposti per tipo materiale: produzione interna (E) per finiti e semilavorati, acquisto (F) per materie prime e merci
  var DEF = {FERT: {proc: 'E', lotto: 'EX', fisso: 0, minimo: 0, sicurezza: 0, gg: 5},
    HALB: {proc: 'E', lotto: 'EX', fisso: 0, minimo: 0, sicurezza: 0, gg: 2},
    ROH: {proc: 'F', lotto: 'EX', fisso: 0, minimo: 0, sicurezza: 0, gg: 10},
    HAWA: {proc: 'F', lotto: 'EX', fisso: 0, minimo: 0, sicurezza: 0, gg: 7}};
  var LOTTI = {EX: 'EX · lotto per lotto (esattamente il mancante)', FX: 'FX · lotto fisso (multipli del lotto)'};
  function M() { var s = S(); if (!s.mrp) s.mrp = {pir: [], param: {}, proposte: [], esecuzioni: [], prossimo: 0}; return s.mrp; }
  function param(mat) { var m = N().materiale(mat); return Object.assign({}, DEF[m.tipo] || DEF.ROH, M().param[mat] || {}); }
  // componente di un finito o di un semilavorato: lo stesso che usa l'ordine di produzione (snapshot CPM se attivo)
  function componente(mat) {
    var m = S().materiali[mat]; if (!m || (m.tipo !== 'FERT' && m.tipo !== 'HALB')) return null;
    var C = window.PC4, st = C && C.cpm && C.cpm.attivo && C.cpm.attivo() ? (C.cpm.modello().standard || {})[mat] : null;
    return st && st.componente ? st.componente : m.comp || (m.ferro ? {mat: 'FERRO', q: m.ferro} : null);
  }
  // codice di basso livello: 0 per chi non è componente di nessuno; un componente sta sempre sotto tutti i suoi «padri»
  function livelli() {
    var mats = Object.keys(S().materiali), liv = {};
    mats.forEach(function (k) { liv[k] = 0; });
    for (var giro = 0; giro < mats.length + 1; giro++) {
      var cambiato = false;
      mats.forEach(function (k) { var c = componente(k); if (c && S().materiali[c.mat] && liv[c.mat] < liv[k] + 1) { liv[c.mat] = liv[k] + 1; cambiato = true; } });
      if (!cambiato) break;
    }
    return liv;
  }
  var pianificabili = function () { return Object.keys(S().materiali).filter(function (k) { return ['FERT', 'HALB', 'ROH', 'HAWA'].indexOf(S().materiali[k].tipo) >= 0; }); };
  // ── MD61: fabbisogni primari pianificati ──
  var meseDi = function (d) { return String(d).slice(0, 7); };
  function vendutoNelMese(mat, mese) {
    return r2(S().ordini.filter(function (o) { return o.tipo === 'OR' && !o.rifiutato && o.materiale === mat && meseDi(o.consegnaRichiesta || o.data) === mese; })
      .reduce(function (t, o) { return t + o.qta; }, 0));
  }
  function pirResiduo(p) { return r2(Math.max(0, p.qta - vendutoNelMese(p.materiale, p.mese))); }
  function fabbisognoPrimario(i) {
    var n = N(), mat = i.materiale, m = n.materiale(mat), d = L.dataOk(i.data);
    if (m.tipo !== 'FERT' && m.tipo !== 'HAWA') throw Error('Il piano di vendita (MD61) si fa sui prodotti che si vendono: ' + mat + ' è un ' + m.tipo + ', il suo fabbisogno nasce dai prodotti che lo usano.');
    var q = L.num(i.qta, 'Quantità del mese', 0), mese = meseDi(d), x = M().pir.find(function (p) { return p.materiale === mat && p.mese === mese; });
    if (x) { x.qta = q; } else { x = {materiale: mat, mese: mese, qta: q, versione: '00'}; M().pir.push(x); }
    M().pir.sort(function (a, b) { return a.mese < b.mese ? -1 : a.mese > b.mese ? 1 : a.materiale < b.materiale ? -1 : 1; });
    n.salva();
    return '<p class="lab-nota">Fabbisogno primario pianificato (MD61, versione 00 attiva) per <b>' + mat + '</b>, mese <b>' + mese + '</b>: ' + L.n0(q) + ' ' + m.um +
      '. Strategia 40: gli ordini cliente del mese lo <b>consumano</b> (già venduti ' + L.n0(vendutoNelMese(mat, mese)) + ', resta da pianificare ' + L.n0(pirResiduo(x)) + '). Nessuna scrittura.</p>';
  }
  // ── MM02 vista MRP ──
  function impostaParametri(i) {
    var n = N(), mat = i.materiale, m = n.materiale(mat), lotto = i.lotto || 'EX';
    if (!LOTTI[lotto]) throw Error('Dimensione lotto non prevista: scegli EX o FX.');
    var p = {lotto: lotto, fisso: L.num(i.fisso || 0, 'Lotto fisso', 0), minimo: L.num(i.minimo || 0, 'Lotto minimo', 0),
      sicurezza: L.num(i.sicurezza || 0, 'Scorta di sicurezza', 0), gg: L.num(i.gg == null || i.gg === '' ? param(mat).gg : i.gg, 'Giorni di produzione o di consegna', 0)};
    if (lotto === 'FX' && p.fisso <= 0) throw Error('Con il lotto fisso (FX) scrivi la quantità del lotto: è il multiplo con cui l\'MRP propone.');
    M().param[mat] = p; n.salva();
    return '<p class="lab-nota">Vista MRP di <b>' + mat + '</b> salvata: procedura ' + (param(mat).proc === 'E' ? 'E (produzione interna)' : 'F (acquisto)') + ', lotto ' + LOTTI[lotto] +
      (p.minimo ? ', minimo ' + L.n0(p.minimo) : '') + ', scorta di sicurezza ' + L.n0(p.sicurezza) + ' ' + m.um + ', ' + L.n0(p.gg) + ' giorni ' + (param(mat).proc === 'E' ? 'di produzione' : 'di consegna') + '. Vale dalla prossima pianificazione.</p>';
  }
  // ── elementi di fabbisogno e di copertura di un materiale (le righe della MD04) ──
  function ordineAttivo(o) { return !o.teco && !o.liquidazione; }
  var somma = function (o, tipo, k) { return o.eventi.filter(function (e) { return e.tipo === tipo && !e.stornato; }).reduce(function (t, e) { return t + (e[k] || 0); }, 0); };
  function elementi(mat, proposte, escludiRdaMrp) {
    var out = [], s = S();
    s.ordini.forEach(function (o) {
      if (o.tipo !== 'OR' || o.rifiutato || o.materiale !== mat) return;
      var resta = r2(o.qta - (o.consegnato || 0)); if (resta > EPS) out.push({data: o.consegnaRichiesta || o.data, qta: -resta, el: 'OrdV', testo: 'Ordine cliente ' + o.numero + ' · ' + o.cliente});
    });
    M().pir.forEach(function (p) {
      if (p.materiale !== mat) return; var resta = pirResiduo(p);
      if (resta > EPS) out.push({data: p.mese + '-01', qta: -resta, el: 'FabPr', testo: 'Fabbisogno primario ' + p.mese + ' (' + L.n0(p.qta) + ' pianificati − ' + L.n0(vendutoNelMese(mat, p.mese)) + ' venduti)'});
    });
    s.produzione.forEach(function (o) {
      if (!ordineAttivo(o)) return;
      var c = o.componente || componente(o.materiale);
      if (c && c.mat === mat) { var serve = r2(c.q * o.qta - somma(o, '261', 'kg')); if (serve > EPS) out.push({data: o.data, qta: -serve, el: 'FbDip', testo: 'Fabbisogno dipendente dell\'ordine ' + o.numero + ' (' + o.materiale + ')'}); }
      if (o.materiale === mat) { var arriva = r2(o.qta - somma(o, '101', 'qta')); if (arriva > EPS) out.push({data: o.fine || piu(o.data, 5), qta: arriva, el: 'OrdPr', testo: 'Ordine di produzione ' + o.numero}); }
    });
    (proposte || []).forEach(function (pa) {
      var c = componente(pa.materiale);
      if (c && c.mat === mat) out.push({data: pa.inizio, qta: -r2(c.q * pa.qta), el: 'FbDip', testo: 'Fabbisogno dipendente dell\'ordine pianificato ' + pa.numero + ' (' + pa.materiale + ')'});
      if (pa.materiale === mat) out.push({data: pa.fine, qta: pa.qta, el: 'OrdPi', testo: 'Ordine pianificato ' + pa.numero + (pa.eccezione ? ' · ⚠ ' + pa.eccezione : '')});
    });
    (s.acquisti || []).forEach(function (a) {
      // conto lavoro: i componenti ancora da mandare al terzista sono un fabbisogno (quelli già mandati sono presso di lui)
      if (a.categoria === 'L' && a.componente && a.componente.mat === mat && !(a.rilascio && a.rilascio.stato === 'rifiutato')) {
        var daMandare = r2(a.componente.q * (a.qta - (a.entrato || 0)) - ((a.inviato || 0) - (a.consumato || 0)));
        if (daMandare > EPS) out.push({data: a.data, qta: -daMandare, el: 'FbDip', testo: 'Componenti da mandare al terzista per l\'ordine di conto lavoro ' + a.numero});
      }
      if (a.materiale !== mat || (a.rilascio && a.rilascio.stato === 'rifiutato')) return;
      var resta = r2((a.qta || 0) - (a.entrato || 0)); if (resta > EPS) out.push({data: a.consegna || a.data, qta: resta, el: 'OrdAc', testo: 'Ordine d\'acquisto ' + a.numero + (a.rilascio && a.rilascio.stato === 'bloccato' ? ' (in attesa di rilascio)' : '')});
    });
    (s.rda || []).forEach(function (r) {
      if (r.materiale !== mat || (r.stato !== 'da approvare' && r.stato !== 'approvata')) return;
      if (escludiRdaMrp && r.mrp && r.stato === 'da approvare') return;
      out.push({data: r.consegna, qta: r.qta, el: 'RdA', testo: 'Richiesta d\'acquisto ' + r.numero + ' (' + r.stato + (r.mrp ? ', creata dall\'MRP' : '') + ')'});
    });
    // a parità di data prima le coperture, poi i fabbisogni (come la MD04)
    return out.sort(function (x, y) { return x.data < y.data ? -1 : x.data > y.data ? 1 : y.qta - x.qta; });
  }
  // giacenza libera dello stabilimento: senza la merce bloccata e senza quella presso i terzisti (conto lavoro)
  var libera = function (mat) { return r2((S().giacenze[mat] || 0) - ((S().bloccato || {})[mat] || 0) - (N().pressoTerzi ? N().pressoTerzi(mat) : 0) - (window.STB4 ? window.STB4.altrove(mat) : 0)); };   // MRP dello stabilimento 1000
  function lotto(mat, mancante) {
    var p = param(mat), q = mancante;
    if (p.lotto === 'FX') q = Math.ceil(r2(mancante / p.fisso) - EPS) * p.fisso;
    q = Math.max(q, p.minimo || 0);
    return S().materiali[mat].um === 'pz' ? Math.ceil(q - EPS) : r2(q);
  }
  // ── MD01N: pianificazione di tutti i materiali, dal livello più alto al più basso ──
  // Le proposte non fissate della pianificazione precedente si cancellano e si ricalcolano (come in SAP):
  // ordini pianificati e richieste d'acquisto MRP ancora «da approvare». Restano gli ordini veri e le richieste già approvate.
  function pianifica(i) {
    var n = N(), oggi = n.data(i.data), liv = livelli(), mrp = M();
    var mats = pianificabili().sort(function (a, b) { return liv[a] - liv[b] || (a < b ? -1 : 1); });
    // gli ordini pianificati fissati (spostati a mano nel livellamento della capacità) restano: sono coperture e fabbisogni dei componenti
    var fissati = mrp.proposte.filter(function (x) { return x.fissato; });
    var proposte = fissati.slice(), acquisti = [], numero = mrp.prossimo, righe = [];
    mats.forEach(function (mat) {
      var p = param(mat), saldo = libera(mat), creati = 0;
      var nuova = function (data, mancante, perche) {
        var q = lotto(mat, mancante), fine = data, inizio = piu(data, -p.gg), ecc = '';
        if (inizio < oggi) { inizio = oggi; fine = piu(oggi, p.gg); ecc = '06 inizio nel passato: data spostata a oggi, copertura il ' + L.fd(fine) + ' invece del ' + L.fd(data); }
        if (p.proc === 'E') {
          var ver = '';
          if (window.CAP4) { try { var v = window.CAP4.scegli(mat, q, inizio); ver = v ? v.versione : ''; } catch (x) { ecc = (ecc ? ecc + ' · ' : '') + 'nessuna versione di produzione valida (C223): l\'ordine pianificato non si potrà convertire'; } }
          proposte.push({numero: 'PA' + String(++numero).padStart(6, '0'), materiale: mat, qta: q, inizio: inizio, fine: fine, fabbisogno: data, perche: perche, eccezione: ecc, versione: ver});
        }
        else acquisti.push({materiale: mat, qta: q, consegna: fine, fabbisogno: data, perche: perche, eccezione: ecc});
        saldo = r2(saldo + q); creati++;
      };
      if (saldo < p.sicurezza - EPS) nuova(oggi, p.sicurezza - saldo, 'scorta di sicurezza');
      // la lista si legge prima di creare le proposte del materiale: contiene i fabbisogni dipendenti delle proposte dei padri
      elementi(mat, proposte, true).forEach(function (e) {
        saldo = r2(saldo + e.qta);
        if (e.qta < 0 && saldo < p.sicurezza - EPS) nuova(e.data, p.sicurezza - saldo, e.testo);
      });
      righe.push({materiale: mat, livello: liv[mat], creati: creati});
    });
    // applica: cancella le proposte vecchie non fissate, poi crea le nuove
    var vecchie = mrp.proposte.length - fissati.length, rdaVecchie = (S().rda || []).filter(function (r) { return r.mrp && r.stato === 'da approvare'; }).length;
    mrp.proposte = proposte; mrp.prossimo = numero;
    if (S().rda) S().rda = S().rda.filter(function (r) { return !(r.mrp && r.stato === 'da approvare'); });
    var nuoveRda = acquisti.map(function (a) {
      window.MM4.richiesta({data: oggi, materiale: a.materiale, qta: a.qta, consegna: a.consegna, richiedente: 'MRP', motivo: 'Pianificazione del ' + L.fd(oggi) + ': ' + a.perche});
      var r = S().rda[S().rda.length - 1]; r.mrp = oggi; if (a.eccezione) r.eccezione = a.eccezione; return r;
    });
    mrp.esecuzioni.push({data: oggi, pianificati: proposte.length - fissati.length, fissati: fissati.length, richieste: nuoveRda.length, cancellati: vecchie + rdaVecchie});
    n.salva();
    var tab = L.tabella(['Livello', 'Materiale', 'Procedura', 'Proposte nuove›'], righe.map(function (r) { return [r.livello, r.materiale, param(r.materiale).proc === 'E' ? 'E · produzione' : 'F · acquisto', L.n0(r.creati)]; }));
    return '<p class="lab-nota">Pianificazione MRP (MD01N) del <b>' + L.fd(oggi) + '</b>: ' + (proposte.length - fissati.length) + ' ordini pianificati' + (fissati.length ? ' (più ' + fissati.length + ' fissati a mano, lasciati com\'erano)' : '') + ' e ' + nuoveRda.length + ' richieste d\'acquisto da approvare' +
      (vecchie + rdaVecchie ? ' (cancellate e ricalcolate ' + (vecchie + rdaVecchie) + ' proposte della pianificazione precedente)' : '') +
      '. I materiali si pianificano dall\'alto in basso: prima i finiti, poi i semilavorati, poi il ferro, perché il fabbisogno dei componenti nasce dagli ordini dei padri. Nessuna scrittura contabile.</p>' + tab;
  }
  // ── CO40: l'ordine pianificato diventa ordine di produzione (con lo stesso controllo del costo standard di CO01) ──
  function converti(i) {
    var mrp = M(), k = mrp.proposte.findIndex(function (x) { return x.numero === String(i.pianificato); });
    if (k < 0) throw Error('Scegli un ordine pianificato: se l\'elenco è vuoto, lancia prima la pianificazione (MD01N).');
    var pa = mrp.proposte[k], html = window.PP4.ordine({materiale: pa.materiale, qta: pa.qta, data: i.data || pa.inizio, fine: pa.fine, versione: pa.versione || undefined});
    var op = S().produzione[S().produzione.length - 1]; if (op) op.pianificato = pa.numero;   // l'ordine ricorda da quale ordine pianificato è nato
    mrp.proposte.splice(k, 1); mrp.convertiti = (mrp.convertiti || 0) + 1; N().salva();
    return html + '<p class="lab-nota">CO40: l\'ordine pianificato <b>' + pa.numero + '</b> è diventato un ordine di produzione. Ora è un impegno fermo: la prossima pianificazione non lo cancella più, e il fabbisogno del componente resta finché non lo prelevi (261).</p>';
  }
  // ── MD04: lista fabbisogni/scorte con disponibilità progressiva ──
  function lista(mat) {
    var p = param(mat), saldo = libera(mat), righe = [{data: '', el: 'Giac.', testo: 'Giacenza libera', qta: saldo, saldo: saldo}];
    elementi(mat, M().proposte, false).forEach(function (e) { saldo = r2(saldo + e.qta); righe.push({data: e.data, el: e.el, testo: e.testo, qta: e.qta, saldo: saldo, sotto: saldo < p.sicurezza - EPS}); });
    return {param: p, righe: righe};
  }
  return {param: param, livelli: livelli, componente: componente, fabbisognoPrimario: fabbisognoPrimario, impostaParametri: impostaParametri, pianifica: pianifica,
    converti: converti, lista: lista, elementi: elementi, pirResiduo: pirResiduo, vendutoNelMese: vendutoNelMese, M: M, LOTTI: LOTTI, pianificabili: pianificabili};
})();
