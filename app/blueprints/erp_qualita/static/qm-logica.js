/* SISTEMA INTEGRATO — Gestione della qualità (QM) della Ferro & Transenne.
   Piani di controllo per materiale (QP01), lotti di controllo creati dai movimenti reali (origine 01 = entrata merci 101 da ordine
   d'acquisto, origine 04 = versamento 101 da ordine di produzione), registrazione dei risultati (QE51N), decisione d'impiego (QA11),
   avvisi qualità con metodo 8D (QM01: Q1 reclamo cliente, Q2 reclamo a fornitore, Q3 non conformità interna) e valutazione
   dei fornitori (PPM e indice qualità).
   Il modulo NON sposta merce e NON registra in contabilità: la merce scartata si blocca e si decide nel WMS (344 → Q-ZONE,
   poi 343 se recuperata o 555 se rottamata, con il suo costo sul conto 69). Il lotto si chiude solo quando quel movimento
   esiste davvero nei dati: così giacenze, quarantena e libro giornale restano un'unica verità.
   Campionamento: ISO 2859-1, livello generale II, per i materiali a pezzi; per i materiali a peso 3 prelievi per lotto. */
window.QM4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  // piani di base (si possono ampliare): Q = misura con limiti, S = controllo sì/no
  var PIANI_BASE = {
    'FERRO': {origine: '01', descrizione: 'Barre e tubi di acciaio al ricevimento', caratteristiche: [
      {cod: 'DIAM', nome: 'Diametro esterno del tubo', tipo: 'Q', um: 'mm', nominale: 20, min: 19.6, max: 20.4},
      {cod: 'SPES', nome: 'Spessore della parete', tipo: 'Q', um: 'mm', nominale: 2, min: 1.9, max: 2.3},
      {cod: 'CERT', nome: 'Certificato di collaudo 3.1 (EN 10204) con la colata giusta', tipo: 'S'},
      {cod: 'VIS', nome: 'Nessuna schiacciatura, piega o ruggine passante', tipo: 'S'}]},
    'TR-STD': {origine: '04', descrizione: 'Transenna standard al versamento dalla produzione', caratteristiche: [
      {cod: 'ALT', nome: 'Altezza', tipo: 'Q', um: 'mm', nominale: 1100, min: 1095, max: 1105},
      {cod: 'LARG', nome: 'Larghezza', tipo: 'Q', um: 'mm', nominale: 2000, min: 1995, max: 2005},
      {cod: 'ZINC', nome: 'Spessore medio della zincatura', tipo: 'Q', um: 'µm', nominale: 85, min: 70, max: null},
      {cod: 'SALD', nome: 'Saldature continue, senza porosità né cricche', tipo: 'S'}]}
  };
  var DECISIONI = {A: 'A · accettato', AD: 'AD · accettato in deroga', RP: 'RP · rifiuto parziale', R: 'R · rifiutato'};
  var TIPI_AVVISO = {Q1: 'Q1 · reclamo del cliente', Q2: 'Q2 · reclamo al fornitore', Q3: 'Q3 · non conformità interna'};
  var FASI = [['d2', 'D2 · Descrizione del problema (cosa, dove, quanti)'], ['d3', 'D3 · Contenimento immediato'], ['d4', 'D4 · Causa radice (5 perché)'],
    ['d5', 'D5 · Azione correttiva'], ['d7', 'D7 · Azione preventiva (perché non si ripeta)']];
  function Q() {
    var s = S();
    if (!s.qm) s.qm = {piani: {}, lotti: [], avvisi: [], prog: {lotto: 0, avviso: 0}};
    var q = s.qm;
    Object.keys(PIANI_BASE).forEach(function (m) { if (!q.piani[m] && (s.materiali || {})[m]) q.piani[m] = JSON.parse(JSON.stringify(PIANI_BASE[m])); });
    return q;
  }
  // ── piano di controllo (QP01) ──
  function caratteristica(i) {
    var q = Q(), m = String(i.materiale || '').trim(); N().materiale(m);
    var p = q.piani[m] || (q.piani[m] = {origine: i.origine === '04' ? '04' : '01', descrizione: 'Piano creato dall’allievo', caratteristiche: []});
    var nome = String(i.nome || '').trim(); if (!nome) throw Error('Scrivi che cosa si controlla (es. «planarità della base»).');
    var cod = String(i.codice || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); if (!cod) throw Error('Dai un codice breve alla caratteristica (es. PLAN).');
    if (p.caratteristiche.some(function (c) { return c.cod === cod; })) throw Error('Nel piano di ' + m + ' esiste già la caratteristica ' + cod + '.');
    var c = {cod: cod, nome: nome, tipo: i.tipo === 'S' ? 'S' : 'Q'};
    if (c.tipo === 'Q') {
      c.um = String(i.um || '').trim() || 'mm';
      c.min = i.min == null || i.min === '' ? null : L.num(i.min, 'Limite inferiore', -1e9);
      c.max = i.max == null || i.max === '' ? null : L.num(i.max, 'Limite superiore', -1e9);
      if (c.min == null && c.max == null) throw Error('Una misura ha bisogno di almeno un limite (inferiore o superiore).');
      if (c.min != null && c.max != null && c.min >= c.max) throw Error('Il limite inferiore deve essere minore del superiore.');
      c.nominale = i.nominale == null || i.nominale === '' ? null : L.num(i.nominale, 'Valore nominale', -1e9);
    }
    p.caratteristiche.push(c); N().salva();
    return '<p class="lab-nota">Caratteristica <b>' + L.esc(cod) + '</b> aggiunta al piano di ' + L.esc(m) + '. Vale per i lotti di controllo creati da adesso: quelli già aperti mantengono il piano con cui sono nati.</p>';
  }
  // ── campionamento: ISO 2859-1, livello generale II (lettere A–L) ──
  var TAB = [[8, 2], [15, 3], [25, 5], [50, 8], [90, 13], [150, 20], [280, 32], [500, 50], [1200, 80], [3200, 125], [10000, 200], [35000, 315]];
  function campione(mat, qta) {
    var m = N().materiale(mat);
    if (m.um !== 'pz') return {n: 3, regola: '3 prelievi per lotto (materiale a peso: si misura su 3 barre di fasci diversi)'};
    var n = qta <= 1 ? 1 : (TAB.find(function (t) { return qta <= t[0]; }) || [0, 500])[1];
    n = Math.min(n, Math.round(qta));
    return {n: n, regola: 'ISO 2859-1 livello II: lotto di ' + L.n0(qta) + ' pz → campione di ' + n + ' pz'};
  }
  // ── lotti di controllo dai movimenti 101 reali ──
  var chiaveMov = function (x) { return [x.data, x.mat, x.tipo, x.rif, x.qta].join('|'); };
  function origineDi(x) {
    var s = S();
    if ((s.acquisti || []).some(function (o) { return o.numero === String(x.rif); })) return '01';
    if ((s.produzione || []).some(function (o) { return o.numero === String(x.rif); })) return '04';
    return '';
  }
  function genera(i) {
    var q = Q(), n = N(), data = i && i.data ? n.data(i.data) : null, nuovi = [];
    (S().movimenti || []).forEach(function (x) {
      if (x.tipo !== '101' || !(x.qta > 0) || !q.piani[x.mat]) return;
      if (data && x.data > data) return;
      var o = origineDi(x); if (!o || o !== q.piani[x.mat].origine) return;
      var k = chiaveMov(x); if (q.lotti.some(function (l) { return l.chiave === k; })) return;
      var c = campione(x.mat, x.qta), num = o + String(++q.prog.lotto).padStart(10, '0');
      var ord = o === '01' ? (S().acquisti || []).find(function (a) { return a.numero === String(x.rif); }) : null;
      nuovi.push(num);
      q.lotti.push({numero: num, chiave: k, origine: o, mat: x.mat, qta: x.qta, data: x.data, rif: String(x.rif), fornitore: ord ? ord.fornitore : '',
        lotto: (x.lotti && x.lotti[0] && x.lotti[0].lotto) || '', campione: c.n, regola: c.regola, piano: JSON.parse(JSON.stringify(q.piani[x.mat].caratteristiche)),
        risultati: null, decisione: null, stato: 'aperto'});
    });
    n.salva();
    return '<p class="lab-nota">' + (nuovi.length ? 'Creati ' + nuovi.length + ' lotti di controllo: <b>' + nuovi.join(', ') + '</b>. Fino alla decisione d’impiego la merce è «in controllo qualità».'
      : 'Nessun movimento nuovo da controllare: ogni entrata o versamento dei materiali con piano ha già il suo lotto.') + '</p>';
  }
  var lotto = function (num) { var l = Q().lotti.find(function (x) { return x.numero === String(num || '').trim(); }); if (!l) throw Error('Lotto di controllo ' + (num || '') + ' inesistente: prima creali da «Genera lotti».'); return l; };
  var dentro = function (c, v) { return (c.min == null || v >= c.min - 1e-9) && (c.max == null || v <= c.max + 1e-9); };
  // ── registrazione risultati (QE51N): un valore per misura (media del campione), sì/no per i controlli visivi ──
  function risultati(i) {
    var l = lotto(i.lotto), n = N(), data = n.data(i.data);
    if (l.decisione) throw Error('Il lotto ' + l.numero + ' ha già la decisione d’impiego: i risultati non si cambiano più.');
    if (data < l.data) throw Error('Il controllo non può precedere l’arrivo della merce (' + L.fd(l.data) + ').');
    var esame = i.esaminati == null || i.esaminati === '' ? l.campione : Math.round(L.num(i.esaminati, 'Pezzi o prelievi esaminati', 1));
    if (esame < l.campione) throw Error('Il piano chiede ' + l.campione + ' ' + (l.campione === 1 ? 'pezzo' : 'pezzi/prelievi') + ' (' + l.regola + '): ne hai esaminati ' + esame + '.');
    var ris = l.piano.map(function (c) {
      var v = i['c_' + c.cod];
      if (v == null || String(v).trim() === '') throw Error('Manca il risultato di «' + c.nome + '».');
      if (c.tipo === 'S') { var okv = v === true || v === 'si' || v === 'ok'; if (!okv && v !== 'no' && v !== false) throw Error('Per «' + c.nome + '» scegli conforme o non conforme.'); return {cod: c.cod, valore: okv ? 'conforme' : 'non conforme', ok: okv}; }
      var x = L.num(v, c.nome, -1e9); return {cod: c.cod, valore: x, ok: dentro(c, x)};
    });
    l.risultati = {data: data, esaminati: esame, valori: ris, difettosi: i.difettosi == null || i.difettosi === '' ? 0 : Math.round(L.num(i.difettosi, 'Pezzi difettosi trovati', 0))};
    if (l.risultati.difettosi > esame) throw Error('I difettosi non possono essere più degli esaminati.');
    l.stato = 'risultati'; n.salva();
    var ko = ris.filter(function (r) { return !r.ok; });
    return '<p class="lab-nota">Risultati del lotto ' + l.numero + ' registrati: ' + (ko.length ? '<b>' + ko.length + ' caratteristiche fuori specifica</b> (' + ko.map(function (r) { return r.cod; }).join(', ') + '). Ora decidi: rifiuto (totale o parziale) o accettazione in deroga motivata.' : 'tutto conforme. Ora la decisione d’impiego.') + '</p>';
  }
  // ── decisione d'impiego (QA11) ──
  function decisione(i) {
    var l = lotto(i.lotto), n = N(), data = n.data(i.data), cod = String(i.codice || '');
    if (!DECISIONI[cod]) throw Error('Scegli il codice della decisione.');
    if (!l.risultati) throw Error('Prima registra i risultati del lotto ' + l.numero + ' (Risultati).');
    if (l.decisione) throw Error('Il lotto ' + l.numero + ' ha già la decisione ' + l.decisione.codice + '.');
    if (data < l.risultati.data) throw Error('La decisione non può precedere il controllo (' + L.fd(l.risultati.data) + ').');
    var ko = l.risultati.valori.filter(function (r) { return !r.ok; }).length || l.risultati.difettosi > 0;
    var motivo = String(i.motivo || '').trim(), rif = 0;
    if (cod === 'A' && ko) throw Error('Ci sono caratteristiche fuori specifica o pezzi difettosi: non si accetta «pulito». Scegli rifiuto parziale/totale oppure accettazione in deroga con motivo e autorizzazione.');
    if (cod === 'AD') {
      if (!ko) throw Error('La deroga serve solo se qualcosa è fuori specifica: qui è tutto conforme, usa A.');
      if (!motivo) throw Error('La deroga va motivata (es. «spessore 2,35: il cliente accetta, nessun effetto sulla resistenza»).');
      if (!String(i.autorizzato || '').trim()) throw Error('Scrivi chi autorizza la deroga (responsabile qualità).');
    }
    if (cod === 'R') rif = l.qta;
    if (cod === 'RP') {
      rif = L.num(i.rifiutata, 'Quantità rifiutata', 0.001);
      if (rif >= l.qta - 1e-9) throw Error('Rifiutare tutto il lotto è la decisione R.');
    }
    if ((cod === 'R' || cod === 'RP') && !motivo) throw Error('Scrivi il motivo del rifiuto: finisce nell’avviso qualità.');
    var punti = cod === 'A' ? 100 : cod === 'AD' ? 80 : Math.max(0, Math.round(100 * (1 - rif / l.qta)));
    l.decisione = {codice: cod, data: data, rifiutata: r2(rif), accettata: r2(l.qta - rif), motivo: motivo, autorizzato: String(i.autorizzato || '').trim(), punti: punti};
    var msg = '';
    if (rif > 0) {
      var tipo = l.origine === '01' ? 'Q2' : 'Q3';
      var av = nuovoAvviso({tipo: tipo, mat: l.mat, qta: rif, data: data, partner: l.fornitore, lotto: l.numero, d2: motivo + ' — lotto di controllo ' + l.numero + (l.lotto ? ', lotto ' + l.lotto : '') + '.'});
      l.decisione.avviso = av.numero; l.stato = 'attesa movimento';
      msg = ' Creato l’avviso <b>' + av.numero + '</b> (' + TIPI_AVVISO[tipo] + '). <b>Adesso nel WMS → Stock bloccato</b> blocca ' + L.n0(rif) + ' ' + N().materiale(l.mat).um + ' di ' + l.mat + ' (344, verso Q-ZONE): il lotto si chiude da solo quando il blocco risulta nei dati.';
    } else l.stato = 'chiuso';
    aggiornaMovimenti(); n.salva();
    return '<p class="lab-nota">Decisione <b>' + DECISIONI[cod] + '</b> sul lotto ' + l.numero + ': accettati ' + L.n0(l.decisione.accettata) + ', rifiutati ' + L.n0(rif) + '. Indice qualità del lotto ' + punti + '/100.' + msg + ' Nessuna scrittura contabile: il costo di uno scarto nasce solo con la rottamazione 555.</p>';
  }
  // abbina i rifiuti ai blocchi reali del WMS (101 in bloccato o 344), ognuno usato una volta sola
  function aggiornaMovimenti() {
    var q = Q(), blocchi = ((S().wm || {}).blocchi || []), usati = {};
    q.lotti.forEach(function (l) { (l.movimenti || []).forEach(function (k) { usati[k] = true; }); });
    q.lotti.filter(function (l) { return l.stato === 'attesa movimento'; }).forEach(function (l) {
      var serve = l.decisione.rifiutata - (l.movimenti || []).reduce(function (t, k) { return t + Number(k.split('|')[3] || 0); }, 0);
      blocchi.forEach(function (b, idx) {
        if (serve <= 1e-9) return;
        var k = [idx, b.data, b.tipo, b.qta].join('|');
        if (usati[k] || b.mat !== l.mat || b.data < l.data || !/^(101 in bloccato|344 da libero)/.test(b.tipo)) return;
        usati[k] = true; (l.movimenti = l.movimenti || []).push(k); serve -= b.qta;
      });
      if (serve <= 1e-9) { l.stato = 'chiuso'; l.chiusoIl = (l.movimenti || []).map(function (k) { return k.split('|')[1]; }).sort().slice(-1)[0]; }
    });
  }
  // ── avvisi qualità (QM01 / QM02) con 8D ──
  function nuovoAvviso(x) {
    var q = Q(), num = '2' + String(++q.prog.avviso).padStart(8, '0');
    var a = {numero: num, tipo: x.tipo, mat: x.mat, qta: r2(x.qta), data: x.data, partner: x.partner || '', lotto: x.lotto || '', d2: x.d2 || '', d3: '', d4: '', d5: '', d7: '', stato: 'aperto', storia: [{data: x.data, testo: 'aperto'}]};
    q.avvisi.push(a); return a;
  }
  function avviso(i) {
    var n = N(), data = n.data(i.data), tipo = String(i.tipo || ''); if (!TIPI_AVVISO[tipo]) throw Error('Scegli il tipo di avviso.');
    var mat = String(i.materiale || '').trim(); n.materiale(mat);
    var partner = String(i.partner || '').trim();
    if (tipo === 'Q1') n.cliente(partner); else if (tipo === 'Q2') n.fornitore(partner);
    var qta = L.num(i.qta, 'Quantità non conforme', 0.001), d2 = String(i.descrizione || '').trim();
    if (d2.length < 15) throw Error('Descrivi il problema in modo che un collega lo capisca senza chiederti nulla (almeno 15 caratteri: cosa, dove, quanti).');
    var a = nuovoAvviso({tipo: tipo, mat: mat, qta: qta, data: data, partner: partner, d2: d2});
    n.salva(); return '<p class="lab-nota">Avviso <b>' + a.numero + '</b> aperto (' + TIPI_AVVISO[tipo] + '). Compila il contenimento entro 24 ore, poi causa radice e azioni.</p>';
  }
  var avvisoDi = function (num) { var a = Q().avvisi.find(function (x) { return x.numero === String(num || '').trim(); }); if (!a) throw Error('Avviso ' + (num || '') + ' inesistente.'); return a; };
  function aggiornaAvviso(i) {
    var a = avvisoDi(i.avviso), n = N(), data = n.data(i.data);
    if (a.stato === 'chiuso') throw Error('L’avviso ' + a.numero + ' è chiuso.');
    var cambiati = FASI.filter(function (f) { var v = String(i[f[0]] || '').trim(); if (v && v !== a[f[0]]) { a[f[0]] = v; return true; } return false; });
    if (!cambiati.length) throw Error('Scrivi almeno una fase nuova o modificata.');
    a.stato = a.d5 ? 'in verifica' : a.d3 ? 'contenuto' : 'aperto';
    a.storia.push({data: data, testo: cambiati.map(function (f) { return f[0].toUpperCase(); }).join(', ') + ' aggiornate'});
    n.salva(); return '<p class="lab-nota">Avviso ' + a.numero + ': ' + cambiati.map(function (f) { return f[1].split(' · ')[0]; }).join(', ') + ' salvate. Stato: ' + a.stato + '.</p>';
  }
  function chiudiAvviso(i) {
    var a = avvisoDi(i.avviso), n = N(), data = n.data(i.data);
    if (a.stato === 'chiuso') throw Error('Già chiuso.');
    var manca = FASI.filter(function (f) { return f[0] !== 'd7' && !a[f[0]]; });
    if (manca.length) throw Error('Per chiudere servono: ' + manca.map(function (f) { return f[1]; }).join('; ') + '.');
    if (/^(errore umano|distrazione|disattenzione)\.?$/i.test(a.d4.trim())) throw Error('«Errore umano» non è una causa radice: chiediti ancora «perché?» (formazione, istruzione, attrezzo, controllo mancante).');
    var eff = String(i.efficacia || '').trim(); if (!eff) throw Error('D8: scrivi come hai verificato che l’azione correttiva funziona (es. «3 lotti successivi senza difetti»).');
    a.efficacia = eff; a.stato = 'chiuso'; a.chiuso = data; a.storia.push({data: data, testo: 'chiuso · efficacia: ' + eff});
    n.salva(); return '<p class="lab-nota">Avviso ' + a.numero + ' chiuso il ' + L.fd(data) + ' (' + Math.round((new Date(data) - new Date(a.data)) / 864e5) + ' giorni).</p>';
  }
  // ── valutazione fornitori e cruscotto ──
  function report() {
    aggiornaMovimenti();
    var q = Q(), forn = {};
    q.lotti.filter(function (l) { return l.origine === '01'; }).forEach(function (l) {
      var f = forn[l.fornitore] || (forn[l.fornitore] = {fornitore: l.fornitore, lotti: 0, decisi: 0, ricevuto: 0, rifiutato: 0, punti: 0});
      f.lotti++; f.ricevuto += l.qta;
      if (l.decisione) { f.decisi++; f.rifiutato += l.decisione.rifiutata; f.punti += l.decisione.punti; }
    });
    var fornitori = Object.keys(forn).map(function (k) {
      var f = forn[k]; f.ppm = f.ricevuto ? Math.round(f.rifiutato / f.ricevuto * 1e6) : 0; f.indice = f.decisi ? Math.round(f.punti / f.decisi) : null;
      f.classe = f.indice == null ? '—' : f.indice >= 95 ? 'A · affidabile' : f.indice >= 80 ? 'B · da sorvegliare' : 'C · piano di miglioramento';
      return f;
    });
    var interni = q.lotti.filter(function (l) { return l.origine === '04' && l.decisione; });
    var prodotti = interni.reduce(function (t, l) { return t + l.qta; }, 0), scarti = interni.reduce(function (t, l) { return t + l.decisione.rifiutata; }, 0);
    return {fornitori: fornitori, aperti: q.lotti.filter(function (l) { return l.stato !== 'chiuso'; }).length, lotti: q.lotti.length,
      avvisiAperti: q.avvisi.filter(function (a) { return a.stato !== 'chiuso'; }).length, avvisi: q.avvisi.length,
      primaPassata: prodotti ? r2((prodotti - scarti) / prodotti * 100) : null};
  }
  return {Q: Q, PIANI_BASE: PIANI_BASE, DECISIONI: DECISIONI, TIPI_AVVISO: TIPI_AVVISO, FASI: FASI, caratteristica: caratteristica, campione: campione, genera: genera,
    lotto: lotto, risultati: risultati, decisione: decisione, aggiornaMovimenti: aggiornaMovimenti, avviso: avviso, aggiornaAvviso: aggiornaAvviso, chiudiAvviso: chiudiAvviso, report: report, dentro: dentro};
})();
