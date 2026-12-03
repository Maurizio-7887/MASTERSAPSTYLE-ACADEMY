/* Laboratorio «Riconciliazione mastrini» — logica senza interfaccia (provata da tests/riconciliazione.js).
   Stato: S.ric = {normalizzato, scaricati{}, quadrati{}, abbinati{}, azioni{}, pratica}. Nessuna scrittura contabile: è un controllo. */
window.RIC = (function () {
  'use strict';
  var L = window.LabMotore, D = window.RIC_DATI, M = null;
  function nuovo(S) { S.ric = {normalizzato: false, scaricati: {}, quadrati: {}, abbinati: {}, azioni: false, pratica: null, risposte: {}}; }
  function avvia(chiave) { M = L.crea({chiave: chiave, tipo: 'ric', nuovo: nuovo}); if (!M.S.ric) nuovo(M.S); return M; }
  var S = function () { return M.S.ric; };
  var mastro = function (cod) { var m = D.MASTRI.filter(function (x) { return x.cod === cod; })[0]; if (!m) throw Error('Scegli un mastro dall\'elenco.'); return m; };
  var r2 = function (x) { return Math.round(x * 100) / 100; };
  var eur = function (x) { return L.eur(x); };

  // numero all'italiana: «2.440,00», «-1.250», «1220,5»
  function numIt(v) {
    var t = String(v == null ? '' : v).trim().replace(/\s|€/g, '');
    if (!t) return null;
    if (/^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(',', '.');
    var n = Number(t); return isFinite(n) ? n : null;
  }
  // Programma 1: «FT. 0010/2026» → «10/2026». Togli il prefisso del tipo documento (FT, FATT, FAT, NC, PZ, BON, DIST, RIBA, EC, LIQ) con il suo separatore e gli zeri iniziali dei numeri.
  function normDoc(v) {
    var s = String(v == null ? '' : v).toUpperCase().trim();
    if (!s) return '';
    s = s.replace(/^(FT|FATT|FAT|NC|PZ|BON|DIST|RIBA|EC|LIQ)[\s.\-_]*/, '');
    return s.split(/([\/\-])/).map(function (t) { return /^\d+$/.test(t) ? String(parseInt(t, 10)) : t.trim(); }).join('');
  }
  var tot = function (m) {
    var d = 0, a = 0; m.righe.forEach(function (r) { d += r.dare; a += r.avere; });
    var calc = r2(m.saldoIniziale + d - a);
    return {iniz: m.saldoIniziale, dare: r2(d), avere: r2(a), calc: calc, erp: m.saldoErp, scost: r2(calc - m.saldoErp)};
  };
  var conteggi = function (m) {
    var c = {ric: 0, aperte: 0, anom: 0};
    m.righe.forEach(function (r) { if (r.esito === 'ANOM') c.anom++; else if (r.esito === 'APERTA' || r.esito === 'PARZ') c.aperte++; else c.ric++; });
    return c;
  };
  function esitoPratica(m) { var t = tot(m), c = conteggi(m); return Math.abs(t.scost) >= 0.01 ? 'SCOSTAMENTO SALDO' : (c.anom === 0 && c.aperte === 0 ? 'QUADRATO OK' : 'VERIFICA APERTE/ANOMALIE'); }

  function normalizza(i) {
    var errori = [];
    D.NORMALIZZA.documenti.forEach(function (d, k) {
      var dato = String(i['d' + k] || '').trim().toUpperCase();
      if (dato !== d[1].toUpperCase()) errori.push('«' + d[0] + '»' + (dato ? ' non diventa «' + (i['d' + k] || '').trim() + '»' : ': casella vuota') + '. Togli il prefisso del tipo documento e gli zeri iniziali.');
    });
    D.NORMALIZZA.importi.forEach(function (d, k) {
      var n = numIt(i['n' + k]);
      if (n === null || Math.abs(n - d[1]) > 1e-9) errori.push('Importo «' + d[0] + '»: scrivilo come numero (punto delle migliaia via, virgola decimale) = ' + (n === null ? 'casella vuota o non numerica' : 'hai scritto ' + n) + '.');
    });
    if (errori.length) throw Error(errori.join(' '));
    S().normalizzato = true; M.salva();
    return '<p class="lab-nota">Normalizzazione corretta: ora «FT. 0010/2026» (gestionale) e «10/2026» (fornitore) sono lo stesso documento e il programma può agganciarli. Senza questo passo non si abbinerebbe quasi nulla.</p>';
  }
  function scarica(i) {
    var m = mastro(i.mastro);
    S().scaricati[m.cod] = true; S().corrente = m.cod; M.salva();
    return '<p class="lab-nota">Scaricati <b>' + m.file + '</b> (mastro) e <b>' + m.fileRisc + '</b> (riscontro). Qui sotto li vedi in tabella.</p>';
  }
  function quadra(i) {
    var m = mastro(i.mastro);
    if (!S().scaricati[m.cod]) throw Error('Prima scarica il mastro ' + m.cod + ' ' + m.nome + ' con «Scarica mastro e riscontro».');
    var t = tot(m), campi = [['iniz', 'Saldo iniziale'], ['dare', 'Totale Dare'], ['avere', 'Totale Avere'], ['calc', 'Saldo finale calcolato'], ['erp', 'Saldo finale del programma'], ['scost', 'Scostamento']], err = [];
    campi.forEach(function (c) {
      var n = numIt(i[c[0]]);
      if (n === null) err.push(c[1] + ': casella vuota o non numerica.');
      else if (Math.abs(n - t[c[0]]) > 0.004) err.push(c[1] + ' non torna' + (c[0] === 'calc' ? ' (saldo iniziale + Dare − Avere)' : c[0] === 'scost' ? ' (calcolato − programma)' : c[0] === 'dare' || c[0] === 'avere' ? ' (somma le righe del mastro, una per una)' : ' (leggilo nella riga SALDO_INIZIALE/SALDO_FINALE del mastro)') + '.');
    });
    if (err.length) throw Error(err.join(' '));
    S().quadrati[m.cod] = {scost: t.scost}; M.salva();
    var ok = Math.abs(t.scost) < 0.01;
    return '<p class="lab-nota"><b>' + m.nome + ': ' + (ok ? 'il saldo calcolato (' + eur(t.calc) + ') coincide con quello del programma → scostamento 0,00.' : 'SCOSTAMENTO di ' + eur(t.scost) + ' tra i movimenti (' + eur(t.calc) + ') e il saldo del programma (' + eur(t.erp) + '): non è un errore tuo, è un dato da spiegare nella pratica.') + '</b>' +
      (m.cod === '03' ? ' Attenzione: il saldo quadra, ma la conta fisica è 280,00: la quadratura del saldo non sostituisce il controllo del contante.' : '') + '</p>';
  }
  function abbina(i) {
    var m = mastro(i.mastro);
    if (!S().scaricati[m.cod]) throw Error('Prima scarica il mastro ' + m.cod + ' ' + m.nome + '.');
    var err = [], ris = {};
    m.righe.forEach(function (r) {
      var e = i[r.id + '-e'] || '', l = i[r.id + '-l'] || '';
      ris[r.id] = {e: e, l: l};
      if (!e || !l) err.push('Riga ' + r.doc + ': scegli esito e livello.');
      else if (e !== r.esito || l !== r.livello) err.push('Riga ' + r.doc + (e !== r.esito ? ': l\'esito non è quello giusto' : ': l\'esito va bene ma il livello no') + '. ' + r.indizio);
    });
    S().risposte[m.cod] = ris;
    if (err.length) { M.salva(); throw Error(err.join(' ')); }
    S().abbinati[m.cod] = true; M.salva();
    var c = conteggi(m);
    return '<p class="lab-nota"><b>' + m.nome + ' abbinato.</b> Riconciliate ' + c.ric + ' · aperte/parziali ' + c.aperte + ' · anomalie ' + c.anom + '. Esito della pratica per questo mastro: <b>' + esitoPratica(m) + '</b>.</p>';
  }
  function tuttiFatti(tipo) { return D.MASTRI.every(function (m) { return S()[tipo][m.cod]; }); }
  function azioni(i) {
    var err = [];
    D.AZIONI.forEach(function (a) { if (String(i[a.id]) !== String(a.giusta)) err.push(a.titolo.split(' ').slice(0, 6).join(' ') + '…: ' + (i[a.id] === '' || i[a.id] == null ? 'scegli un\'azione.' : 'non è l\'azione corretta. ' + a.perche.split('.')[0] + '.')); });
    if (err.length) throw Error(err.join(' '));
    S().azioni = true; M.salva();
    return '<p class="lab-nota">Azioni corrette: ogni anomalia ha una causa da cercare e un\'azione contabile precisa, mai un «aggiustamento».</p>';
  }
  function chiudi(i) {
    if (!tuttiFatti('quadrati')) throw Error('Mancano le quadrature: servono tutti e 6 i mastri.');
    if (!tuttiFatti('abbinati')) throw Error('Mancano gli abbinamenti: servono tutti e 6 i mastri.');
    if (!S().azioni) throw Error('Prima indica l\'azione per ogni anomalia.');
    var ok = D.MASTRI.filter(function (m) { return esitoPratica(m) === 'QUADRATO OK'; }).length, sc = D.MASTRI.filter(function (m) { return esitoPratica(m) === 'SCOSTAMENTO SALDO'; })[0];
    if (numIt(i.ok) === null || numIt(i.ok) !== ok) throw Error('Conta i mastri con esito «QUADRATO OK» nel prospetto qui sopra: serve un numero esatto.');
    if (!sc || i.scost !== sc.cod) throw Error('Quale mastro ha esito «SCOSTAMENTO SALDO»? Guardalo nel prospetto.');
    S().pratica = {ok: ok, scostamento: sc.cod}; M.salva();
    return '<p class="lab-nota">Pratica di chiusura <b>firmata</b>: 0 mastri su 6 sono «QUADRATO OK», 5 hanno partite aperte o anomalie da seguire e 1 (Transitori) ha uno scostamento di saldo da spiegare. È il quadro onesto: il faldone non nasconde nulla.</p>';
  }
  function riepilogo() {
    return D.MASTRI.map(function (m) {
      var t = tot(m), c = conteggi(m), fatto = S().quadrati[m.cod] && S().abbinati[m.cod];
      return {cod: m.cod, nome: m.nome, fatto: !!fatto, t: t, c: c, esito: esitoPratica(m)};
    });
  }
  return {avvia: avvia, get M() { return M; }, numIt: numIt, normDoc: normDoc, tot: tot, conteggi: conteggi, esitoPratica: esitoPratica, mastro: mastro, riepilogo: riepilogo,
          normalizza: normalizza, scarica: scarica, quadra: quadra, abbina: abbina, azioni: azioni, chiudi: chiudi, D: D, tuttiFatti: tuttiFatti};
})();
