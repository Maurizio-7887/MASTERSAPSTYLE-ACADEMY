/* Esercizio guidato «Ragioneria avanzata» (corso Amministrazione, Firenze): sei laboratori sullo slot lab-var.
   I passi nascono da window.VAR.CASI, la stessa fonte del programma: se un dato della guida fosse sbagliato, il programma
   rifiuterebbe la registrazione (tests/varianti-complete.js). Le parole vengono da window.VAR_DIDATTICA.
   Per ogni passo il suggeritore dice: che cosa è successo e che cosa fai · che cosa scrivere, dove si legge e come si calcola ·
   quale risultato vedrai e che cosa cambia nei conti. Le prove in autonomia non hanno guida. */
(function () {
  'use strict';
  var X = window.VAR, D = window.VAR_DIDATTICA;
  if (!X) return;
  var stato = function (h) { return (h.S && h.S.var) || {fatte: {}, verificati: {}}; };
  var it = function (n) { return (Number(n) || 0).toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
  var giorno = function (d) { return d.split('-').reverse().join('/'); };
  var vedi = function (v) { return typeof v === 'number' ? it(v) : /^\d{4}-\d{2}-\d{2}$/.test(v) ? giorno(v) : v; };
  var senzaCaso = function (t) { return t.replace(/^Caso \d+ · /, ''); };
  var tipoConto = function (k) { return (X.CONTI.filter(function (c) { return c[0] === k; })[0] || [])[2]; };
  var passi = [];

  passi.push({g: 'Prima di cominciare', data: '', titolo: 'Ragioneria avanzata: riconosci chi hai davanti', dove: {ep: 'varianti.casi'}, percorso: 'Ragioneria avanzata → Professionisti e collaboratori',
    virgilio: 'Qui non c’è una storia lunga da seguire: ogni caso è un fatto a sé, con i suoi documenti e i suoi saldi. Puoi farne uno oggi e un altro domani, in qualunque ordine. Il giro è sempre lo stesso: leggi il documento, capisci che cosa è successo, fai i conti, registra, paga e controlla che non resti niente aperto.',
    grande: 'Lavori nell’ufficio amministrativo di Ferro & Transenne. Ogni caso ti mette davanti un documento vero nella forma e inventato nei nomi. Prima si legge, poi si calcola, poi si registra.',
    reale: 'Un grafico con partita IVA e un avvocato ti mandano entrambi 2.000 € + 4%. Sembrano uguali, ma la ritenuta è diversa: 416 e 400.',
    attesa: 'Il lavoro di Dicembre e quello delle aziende di servizi non cambiano: questo laboratorio ha un libro giornale suo.', nota: 'Quando hai letto, spunta il passo.'});

  X.CASI.filter(function (c) { return !c.prova; }).forEach(function (c) {
    var gruppo = X.gruppo(c), EP = 'varianti.' + gruppo, percorso = 'Ragioneria avanzata → ' + (X.GRUPPI[gruppo] || 'Professionisti e collaboratori') + ' → Caso ' + c.n;
    var storia = D ? D.storia(c) : [c.briefing, ''], nomi = c.operazioni.map(function (o) { return senzaCaso(o.titolo).toLowerCase(); });
    // Virgilio apre ogni caso: che cosa è successo, in che ordine si lavora, come si capisce che è finito
    var virgilio = storia[0] + ' ' + (nomi.length > 1 ? 'L’ordine è questo: ' + nomi.map(function (x, i) { return (i + 1) + ') ' + x; }).join('; ') + '. ' : '') + 'Alla fine il controllo automatico confronta i tuoi saldi: se un debito o un credito è rimasto aperto te lo dice.';
    c.operazioni.forEach(function (op, k) {
      var fatto = function (h) { return !!stato(h).fatte[op.id]; };
      var pref = '#c' + c.n + 'o' + k + '-', prima = k ? 'Hai già fatto: ' + nomi[k - 1] + '. ' : storia[0] + ' ';
      var punti = [{t: 'pulsante', sel: '[data-caso="' + c.n + '"]', nome: 'Apri il caso ' + c.n, serve: 'Premi la scheda del caso ' + c.n + ': sotto compaiono i documenti e le operazioni, in ordine.',
                    fatto: function (h) { return stato(h).corrente === c.n || fatto(h); }}]
        .concat(op.campi.map(function (f) {
          var dove = f[0] === 'data' ? 'È in alto sul documento ' + op.doc + '.' : '';
          return {t: 'campo', sel: pref + f[0], nome: f[1], valore: typeof f[2] === 'string' ? f[2] : it(f[2]), serve: (dove + ' ' + f[3]).trim(), perche: (dove + ' ' + f[3]).trim(),
                  attenzione: typeof f[2] === 'number' ? 'Usa la virgola per i decimali. Se sbagli non si registra nulla: il messaggio ti dice che cosa correggere e perché.' : '', fatto: fatto};
        }))
        .concat([{t: 'pulsante', sel: '[data-prefisso="c' + c.n + 'o' + k + '"] [data-azione="' + op.id + '"]', nome: op.evento ? 'Verifica documento' : 'Calcola e registra',
                  serve: op.evento ? 'Il programma controlla le tue risposte. Qui non nasce una scrittura: è un controllo.' : 'Il programma controlla i tuoi conti. Se tornano scrive nel libro giornale; se non tornano ti spiega l’errore e non registra nulla.', fatto: fatto, finale: true}]);
      var scr = op.righe(op.campi.reduce(function (v, f) { v[f[0]] = f[2]; return v; }, {}));
      passi.push({g: 'Caso ' + c.n + ' · ' + c.titolo, data: giorno(op.data), titolo: op.titolo, virgilio: k ? '' : virgilio,
        dove: {ep: EP}, percorso: percorso,
        grande: prima + 'Adesso: ' + senzaCaso(op.titolo).toLowerCase() + '. ' + op.cosa,
        reale: storia[1] || c.briefing,
        campi: [['Documento da leggere', op.doc]].concat(op.campi.map(function (f) { return [f[1], vedi(f[2])]; })),
        punti: punti,
        attesa: (op.evento ? 'Nessuna scrittura: è un controllo sui documenti.' : 'Scrittura: ' + scr.map(function (r) { return (r[1] === 'DARE' ? 'Dare ' : 'Avere ') + r[0] + ' ' + X.nomeConto(r[0]) + ' ' + it(r[2]); }).join(' · ') + '.') + ' Il documento passa da «' + op.stato[0] + '» a «' + op.stato[1] + '».',
        vedi: op.evento ? ['Il messaggio verde «Controllo documentale completato»'] : ['Il messaggio verde «Registrato» sotto il pulsante', 'Il riquadro «Cosa è successo nel sistema?» con i saldi prima e dopo'],
        nota: op.evento || !D ? '' : 'Che cosa cambia nei conti: ' + D.effetti(scr, tipoConto, X.nomeConto),
        fatto: fatto});
    });
    var verificato = function (h) { var v = stato(h).verificati || {}; return !!(v[c.n] || v[String(c.n)]); };
    passi.push({g: 'Caso ' + c.n + ' · ' + c.titolo, data: '', titolo: 'Controllo finale automatico del caso ' + c.n, dove: {ep: EP}, percorso: percorso + ' → Controllo finale',
      grande: 'Hai registrato tutto il caso ' + c.n + '. Adesso il programma confronta i saldi del tuo libro giornale con quelli corretti.',
      reale: 'In ufficio è il controllo che si fa prima di chiudere il mese: un conto rimasto aperto vuol dire che manca un pagamento o che una cosa è stata registrata due volte.',
      campi: c.verifiche.map(function (v) { return [v[0] + ' ' + X.nomeConto(v[0]), it(v[2]) + (v[1] ? (v[1] === 'DARE' ? ' Dare' : ' Avere') : '') + ' · ' + v[4]]; }),
      punti: [{t: 'pulsante', sel: '[data-caso="' + c.n + '"]', nome: 'Apri il caso ' + c.n, serve: 'Il controllo è in fondo alla scheda del caso.', fatto: function (h) { return stato(h).corrente === c.n || verificato(h); }},
              {t: 'pulsante', sel: '[data-prefisso="vf' + c.n + '"] [data-azione="vf"]', nome: 'Esegui il controllo finale', serve: 'Confronta ogni saldo con quello atteso e spiega le differenze.', fatto: verificato, finale: true}],
      attesa: 'Messaggio «✅ Caso ' + c.n + ' superato» e la colonna Esito tutta verde.', vedi: ['La tabella del controllo finale'], fatto: verificato});
  });

  window.MSA_ESERCIZIO = {codice: 'varianti-amministrazione', titolo: 'Ragioneria avanzata — sei laboratori', versione: 'lab-var', passi: passi};
})();
