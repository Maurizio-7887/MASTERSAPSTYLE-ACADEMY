/* «Dicembre in magazzino» (Pistoia 80 ore e Firenze 30 ore): per OGNI passo
   1) p.scena / p.scenaBreve: «SEI IN … — ORA STAI FACENDO …», con da dove arrivi e che cosa viene dopo.
      Il pannello la mostra in testa al passo, la nuvoletta accanto alla casella ne mostra la versione breve.
   2) i passi della pistola RF che svuotano una coda di compiti hanno punti legati al compito mostrato:
      data, origine, UdC e destinazione si leggono dalla pistola (cambiano da un compito all'altro),
      «Conferma il compito» si ripete finché la coda è vuota. Niente «✓ Fatto» da premere nel pannello:
      prima l'allieva confermava nella pistola e poi doveva confermare ANCHE nella guida («doppia conferma»).
   Si carica dopo l'esercizio e prima di luce-automatica.js. Solo testi e luce: nessuna modifica dei dati. */
(function () {
  'use strict';
  var E = window.MSA_ESERCIZIO;
  if (!E || !E.passi || ['dicembre-magazzino', 'dicembre-magazzino-30'].indexOf(E.codice) < 0) return;

  var LUOGO = [
    [/^erp_magazzino\.rf$/, 'SEI IN MAGAZZINO, tra gli scaffali, con la pistola RF in mano'],
    [/^erp_magazzino\.giornale$/, 'SEI IN AMMINISTRAZIONE, davanti al libro giornale'],
    [/^erp_magazzino\./, 'SEI NELL’UFFICIO DEL MAGAZZINO, al computer del capo magazzino'],
    [/^erp_vendite\./, 'SEI ALL’UFFICIO VENDITE, al computer'],
    [/^erp_acquisti\.entrate$/, 'SEI ALLA BAIA DI RICEVIMENTO: il camion del fornitore è appena arrivato'],
    [/^erp_acquisti\./, 'SEI ALL’UFFICIO ACQUISTI, al computer'],
    [/^erp_produzione\.avanzamento$/, 'SEI IN REPARTO PRODUZIONE, alla linea'],
    [/^erp_produzione\./, 'SEI ALL’UFFICIO PROGRAMMAZIONE DELLA PRODUZIONE'],
    [/^erp_spedizione\./, 'SEI ALLA BAIA DI SPEDIZIONE, dove si preparano i camion'],
    [/^erp_inventario\./, 'SEI IN MAGAZZINO PER L’INVENTARIO DI FINE ANNO'],
    [/^erp_innovazione\.rfid$/, 'SEI ALLA BAIA DI SPEDIZIONE, davanti al varco RFID'],
    [/^erp_innovazione\./, 'SEI NELL’UFFICIO DEL MAGAZZINO, sugli strumenti per organizzarlo meglio'],
    [/^erp_dati\./, 'SEI IN UFFICIO, al computer dell’azienda'],
    [/^allievo\./, 'HAI FINITO IL MESE DI LAVORO']
  ];
  var luogo = function (p) {
    var ep = (p.dove || {}).ep || '';
    if (/^RF Carico/.test(p.titolo)) return 'SEI ALLA BAIA DI SPEDIZIONE, accanto al camion, con la pistola RF in mano';
    if (/^RF Inventario/.test(p.titolo)) return 'SEI IN MAGAZZINO PER L’INVENTARIO, davanti allo scaffale, con la pistola RF in mano';
    for (var i = 0; i < LUOGO.length; i++) if (LUOGO[i][0].test(ep)) return LUOGO[i][1];
    return 'SEI IN AZIENDA';
  };
  var prima = function (t) { t = String(t || '').trim(); var m = /^[^.!?]*[.!?]/.exec(t); return (m ? m[0] : t).trim(); };
  var corto = function (t) { return String(t || '').replace(/^(RF|WMS|ME21N|MIGO 101|CO01|CO09|CO11N|VA01|VA05|VL01N|VL06O|LT10|LI\d+N?|261|101):\s*/, ''); };

  // i passi della pistola che svuotano una coda di compiti (non Interroga, Carico, Inventario)
  var RF_CODA = function (p) { return (p.dove || {}).ep === 'erp_magazzino.rf' && /^RF: /.test(p.titolo); };
  var fine = function () { var c = document.querySelector('.rf-corpo'); return !!c && !document.querySelector('#rf-ok') && /Nessun compito aperto/.test(c.textContent); };
  var maiusc = function (v) { return String(v || '').trim().toUpperCase(); };
  function puntiRF() {
    return [
      {t: 'campo', sel: '#rf-data', nome: 'Data di lavoro (in alto)', valoreDa: ['#rf-data', 'data-creato'],
       serve: 'Il giorno in cui fai il lavoro: è quello del compito. La pistola lo propone da sola; se è diverso sceglilo dal calendario.',
       fatto: function (h, el) { return fine() || (!!el && !!el.value && el.value >= (el.getAttribute('data-creato') || '')); }},
      {t: 'campo', sel: '#rf-da', nome: '1 · Ubicazione di ORIGINE', valoreDa: ['#rf-da', 'data-atteso'],
       serve: 'Sei davanti allo scaffale da cui prendi la merce: «spari» la sua etichetta. Se sbagli scaffale la pistola te lo dice.',
       fatto: function (h, el) { return fine() || (!!el && maiusc(el.value) === maiusc(el.getAttribute('data-atteso'))); }},
      {t: 'campo', sel: '#rf-udc', nome: '2 · Unità di carico (il fascio / pallet)', valoreDa: ['#rf-udc', 'data-atteso'],
       serve: 'Spari l’etichetta del fascio o del pallet che prendi. È il codice dell’UdC, NON il numero dell’ordine anche se gli somiglia.',
       fatto: function (h, el) { var v = el && maiusc(el.value); return fine() || (!!v && (v === maiusc(el.getAttribute('data-atteso')) || v === maiusc(el.getAttribute('data-alt')))); }},
      {t: 'campo', sel: '#rf-a', nome: '4 · Ubicazione di DESTINAZIONE', valoreDa: ['#rf-a', 'data-atteso'],
       serve: 'Sei arrivato dove lasci la merce: spari l’etichetta del posto di arrivo. La quantità (casella 3) non si tocca.',
       fatto: function (h, el) { return fine() || (!!el && maiusc(el.value) === maiusc(el.getAttribute('data-atteso'))); }},
      {t: 'pulsante', sel: '#rf-ok', nome: '✔ Conferma il compito', solo: 'stato',
       serve: 'UNA conferma per ogni compito. Se in coda ce n’è un altro, la pistola lo mostra subito e la luce torna alla casella 1: ripeti finché la pistola dice «Nessun compito aperto».',
       fatto: function () { return fine(); }}
    ].map(function (d) { d.ripeti = true; return d; });
  }

  // ── controllo del docente (check rapido): che cosa c'è DAVVERO nei suoi dati sui passi della produzione ──
  // Ogni riga è [giusto?, testo]. Le righe sbagliate dicono di chi è l'errore: «ALLIEVA:» o «PROGRAMMA:».
  var kg = function (x) { return (Math.round(x * 100) / 100).toLocaleString('it-IT'); };
  var gg = function (d) { d = String(d || ''); return d.length === 10 ? d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : d || '—'; };
  function diagnosiStaging(mat, pezzi, nCompiti, rf) {
    return function (h) {
      var S = h.S || {}, out = [], cp = mat === 'TR-STD' ? 8 : 8;
      var ordini = (S.produzione || []).filter(function (o) { return o.materiale === mat; });
      var ts = ((S.wm || {}).compiti || []).filter(function (t) { return t.tipo === 'STAGING'; });
      var di = function (o, st) { return ts.filter(function (t) { return t.ordine === o.numero && (!st || st.indexOf(t.stato) >= 0); }); };
      var somma = function (a) { return a.reduce(function (s, t) { return s + (t.qta || 0); }, 0); };
      if (!ordini.length) return [[false, 'ALLIEVA: non c’è nessun ordine di produzione ' + mat + ' (passo CO01 non fatto).']];
      ordini.forEach(function (o) {
        var vivi = di(o, ['aperto', 'confermato']), conf = di(o, ['confermato']), ann = di(o, ['annullato']);
        out.push([Number(o.qta) === pezzi || !vivi.length, 'Ordine ' + o.numero + ': ' + o.qta + ' pz ' + mat + ' dal ' + gg(o.data) + ' al ' + gg(o.fine) +
          ' → compiti di approvvigionamento: ' + vivi.length + ' (' + kg(somma(vivi)) + ' kg; confermati ' + conf.length + ')' + (ann.length ? ', annullati ' + ann.length : '') + '.']);
      });
      var giusti = ordini.filter(function (o) { return Number(o.qta) === pezzi; });
      var sbagliati = ordini.filter(function (o) { return Number(o.qta) !== pezzi && di(o, ['aperto', 'confermato']).length; });
      if (!giusti.length) out.push([false, 'ALLIEVA: nessun ordine da ' + pezzi + ' pz. Il CO01 va rifatto con ' + pezzi + ' pezzi.']);
      sbagliati.forEach(function (o) {
        out.push([false, 'ALLIEVA: ha creato i compiti sull’ordine ' + o.numero + ' che è da ' + o.qta + ' pz, non da ' + pezzi + '. Rimedio: WMS → Compiti → «Annulla un compito creato per errore» su ' +
          di(o, ['aperto']).map(function (t) { return t.numero; }).join(', ') + ' e poi «Crea compiti (FIFO)» scegliendo l’ordine da ' + pezzi + ' pz.' +
          (di(o, ['confermato']).length ? ' Attenzione: ' + di(o, ['confermato']).length + ' sono già confermati con la pistola (ferro già alla linea): scrivimi, quelli non si annullano.' : '')]);
      });
      var usati = giusti.filter(function (o) { return di(o, ['aperto', 'confermato']).length; });
      if (giusti.length && !usati.length) out.push([false, 'ALLIEVA: nessun compito sull’ordine da ' + pezzi + ' pz (' + giusti.map(function (o) { return o.numero; }).join(', ') + '). Deve premere «Crea compiti (FIFO)» scegliendo uno di questi, quantità vuota.']);
      if (usati.length > 1) out.push([false, 'ALLIEVA: compiti divisi su più ordini da ' + pezzi + ' pz (' + usati.map(function (o) { return o.numero; }).join(', ') + '): ne deve usare uno solo, gli altri si annullano.']);
      if (usati.length === 1) {
        var o = usati[0], vivi = di(o, ['aperto', 'confermato']), serve = cp * pezzi, tot = somma(vivi);
        if (Math.abs(tot - serve) > 0.01) out.push([false, 'ALLIEVA: sull’ordine ' + o.numero + ' ha preparato ' + kg(tot) + ' kg, ne servono ' + kg(serve) + (tot < serve ? ': manca ' + kg(serve - tot) + ' kg (crea un altro compito con quella quantità).' : ': ne ha in più (annulla quello di troppo).')]);
        else out.push([true, 'Sull’ordine ' + o.numero + ' ci sono ' + kg(tot) + ' kg in ' + vivi.length + ' compiti: quantità giusta.']);
        if (vivi.length < nCompiti && Math.abs(tot - serve) <= 0.01) out.push([false, 'PROGRAMMA: la quantità è giusta ma la guida vuole almeno ' + nCompiti + ' compiti e ne trova ' + vivi.length + ' (il FIFO li ha divisi diversamente). Va corretta la guida: scrivi a Claude.']);
        if (rf) {
          var aperti = di(o, ['aperto']), storti = di(o, ['confermato']).filter(function (t) { return Math.abs((t.qtaEff || 0) - t.qta) > 1e-6; });
          if (aperti.length) out.push([false, 'ALLIEVA: ' + aperti.length + ' compiti ancora da confermare con la pistola RF: ' + aperti.map(function (t) { return t.numero + ' (' + t.da + ', UdC ' + (t.udc || '—') + ', ' + kg(t.qta) + ' kg → ' + t.a + ')'; }).join('; ') + '.']);
          storti.forEach(function (t) { out.push([false, 'ALLIEVA: il compito ' + t.numero + ' è confermato con ' + kg(t.qtaEff) + ' kg invece di ' + kg(t.qta) + ': la quantità nella pistola non andava cambiata.']); });
        }
      }
      return out;
    };
  }
  var DIAG = {
    'WMS: porta il ferro delle transenne alla linea': diagnosiStaging('TR-STD', 300, 3, false),
    'RF: conferma l’approvvigionamento del ferro delle transenne': diagnosiStaging('TR-STD', 300, 3, true)
  };

  E.passi.forEach(function (p, i) {
    if (DIAG[p.titolo] && !p.diagnosi) p.diagnosi = DIAG[p.titolo];
    var dove = luogo(p), cosa = p.grande || p.titolo, prec = E.passi[i - 1], succ = E.passi[i + 1];
    p.scenaBreve = dove + ' — ORA: ' + prima(cosa);
    var s = dove + '. ORA STAI FACENDO: ' + cosa;
    if (RF_CODA(p)) s += ' Il computer (il capo magazzino) ha già scritto i compiti; tu li esegui fisicamente e li certifichi con la pistola: scaffale di partenza, fascio/pallet, posto di arrivo, «Conferma». Un compito = una conferma.';
    if (prec) s += ' Arrivi da: «' + corto(prec.titolo) + '».';
    if (succ) s += ' Dopo: «' + corto(succ.titolo) + '».';
    p.scena = s;
    if (RF_CODA(p)) { p.punti = puntiRF(); p.puntiRF = true; }
  });
  E.scenaMagazzino = true;
})();
