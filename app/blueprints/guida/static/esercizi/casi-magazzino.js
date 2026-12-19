/* Esercizio guidato «Magazzino 5.0 · tre casi pratici» (slot lab-mag). Tre blocchi per ogni passo:
   1 sei qui e farai questo (grande + reale) · 2 compila questi punti con questi dati (punti) · 3 il tuo risultato sarà (attesa).
   I dati vengono da window.MAGCASI.CASI (mag-logica.js): se la guida sbagliasse un dato il programma rifiuterebbe (tests/casi-magazzino.js). */
(function () {
  'use strict';
  var X = window.MAGCASI;
  if (!X) return;
  var EP = 'casi_magazzino.casi';
  var mag = function (h) { return (h.S && h.S.mag) || {fatte: {}, verificati: {}}; };
  var it = function (n) { return (Number(n) || 0).toLocaleString('it-IT', {maximumFractionDigits: 2}); };
  var passi = [{g: 'Prima di cominciare', data: '', titolo: 'Che cosa farai nei tre casi di magazzino', dove: {ep: EP}, percorso: 'Magazzino 5.0 → Casi pratici',
    grande: 'Sei nel magazzino W100 della Ferro & Transenne. Seguirai la merce in tre situazioni reali: un camion che arriva con meno merce del DDT, una spedizione al cliente che fa scendere la scorta sotto il minimo, il ferro che va dallo scaffale alla linea di produzione.',
    reale: 'Esempio concreto: se firmi il DDT «tutto a posto» quando mancano 100 kg, il fornitore te li fattura lo stesso. Il magazziniere è il primo controllore dei soldi dell\'azienda.',
    campi: [['Caso 1', 'ricevimento con difformità: carico parziale, quarantena, non conformità'], ['Caso 2', 'picking FIFO, uscita 601 e DDT, allarme di sotto-scorta'], ['Caso 3', 'trasferimento alla linea, prelievo 261 per lotti, tracciabilità'],
            ['Come si lavora', 'calcoli tu quantità e valori; se sbagli il programma ti dice che cosa scrivere e perché, e non muove niente']],
    attesa: 'Dopo ogni operazione compare «Cosa è successo nel sistema?»: giacenza fisica, bloccata, impegnata e disponibile prima → dopo, ubicazioni, movimenti, documenti e contabilità.',
    nota: 'Questo passo lo spunti tu quando hai letto.'}];
  X.CASI.forEach(function (c) {
    c.operazioni.forEach(function (op, k) {
      var fatto = function (h) { return !!mag(h).fatte[op.id]; }, pref = '#m' + c.n + 'o' + k + '-';
      passi.push({g: 'Caso ' + c.n + ' · ' + c.titolo, data: op.data.split('-').reverse().join('/'), titolo: op.titolo, dove: {ep: EP}, percorso: 'Magazzino 5.0 → Casi pratici → Caso ' + c.n,
        grande: 'SEI QUI: ' + op.doc + '. FARAI QUESTO: ' + op.cosa, reale: c.briefing,
        campi: op.campi.map(function (f) { return [f[1], typeof f[2] === 'string' ? f[2] : it(f[2])]; }),
        punti: [{t: 'pulsante', sel: '[data-caso="' + c.n + '"]', nome: 'Apri il caso ' + c.n, serve: 'Scegli la scheda del caso: le operazioni compaiono sotto il briefing.', fatto: function (h) { return mag(h).corrente === c.n || fatto(h); }}]
          .concat(op.campi.map(function (f) { return {t: 'campo', sel: pref + f[0], nome: f[1], valore: typeof f[2] === 'string' ? f[2] : it(f[2]), serve: f[3], perche: f[3], fatto: fatto}; }))
          .concat([{t: 'pulsante', sel: '[data-prefisso="m' + c.n + 'o' + k + '"] [data-azione="' + op.id + '"]', nome: 'Calcola e registra', serve: 'Il programma controlla i tuoi calcoli e, se sono giusti, muove la merce e ti mostra «Cosa è successo nel sistema?».', fatto: fatto, finale: true}]),
        attesa: 'Stato del documento «' + op.doc + '»: ' + op.stato[0] + ' → ' + op.stato[1] + '.', vedi: ['L\'esito verde «Registrato adesso»', 'Il riquadro «Cosa è successo nel sistema?» con le giacenze prima → dopo'], fatto: fatto});
    });
    var verificato = function (h) { var v = mag(h).verificati || {}; return !!(v[c.n] || v[String(c.n)]); };
    passi.push({g: 'Caso ' + c.n + ' · ' + c.titolo, data: '', titolo: 'Controllo finale automatico del caso ' + c.n, dove: {ep: EP}, percorso: 'Magazzino 5.0 → Casi pratici → Caso ' + c.n + ' → Controllo finale',
      grande: 'SEI QUI: il caso ' + c.n + ' è registrato. FARAI QUESTO: chiedi al programma di confrontare giacenze, ubicazioni e valori con quelli corretti.',
      reale: 'In un magazzino vero è il controllo di fine turno: quello che dice il sistema deve coincidere con quello che c\'è sugli scaffali.',
      campi: c.verifiche.map(function (v) { return [v[0], it(v[2]) + ' — ' + v[3]]; }),
      punti: [{t: 'pulsante', sel: '[data-caso="' + c.n + '"]', nome: 'Apri il caso ' + c.n, serve: 'Il controllo è in fondo alla scheda del caso.', fatto: function (h) { return mag(h).corrente === c.n || verificato(h); }},
              {t: 'pulsante', sel: '[data-prefisso="vf' + c.n + '"] [data-azione="vf"]', nome: 'Esegui il controllo finale', serve: 'Confronta ogni valore con quello atteso e spiega le differenze.', fatto: verificato, finale: true}],
      attesa: 'Messaggio «✅ Caso ' + c.n + ' superato».', vedi: ['La tabella del controllo finale'], fatto: verificato});
  });
  window.MSA_ESERCIZIO = {codice: 'casi-magazzino', titolo: 'Magazzino 5.0 — tre casi pratici (difformità, picking e sotto-scorta, trasferimento alla linea)', versione: 'lab-mag', passi: passi};
})();
