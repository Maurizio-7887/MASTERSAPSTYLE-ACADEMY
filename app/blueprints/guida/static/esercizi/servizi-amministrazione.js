/* Esercizio guidato «Aziende di servizi» (corso Amministrazione, Firenze): quattro casi pratici sul laboratorio servizi (slot lab-srv).
   Ogni passo ha i tre blocchi del suggeritore: 1 sei qui e farai questo (grande + reale + percorso) · 2 compila questi punti con
   questi dati (punti) · 3 il tuo risultato sarà (attesa + vedi). I numeri vengono da window.SRV.CASI (srv-logica.js), la stessa
   fonte del programma: se un dato della guida fosse sbagliato, il programma rifiuterebbe la registrazione (tests/servizi.js). */
(function () {
  'use strict';
  var X = window.SRV;
  if (!X) return;
  var EP = 'servizi.casi';
  var srv = function (h) { return (h.S && h.S.srv) || {fatte: {}, verificati: {}}; };
  var it = function (n) { return (Number(n) || 0).toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
  var passi = [];

  // id = vecchio titolo: le spunte già salvate di questo passo restano valide
  passi.push({g: 'Prima di cominciare', data: '', id: 'Che cosa farai nei tre casi di Studio Delta', titolo: 'Che cosa farai nei quattro casi di Studio Delta',
    dove: {ep: EP}, percorso: 'Aziende di servizi → Casi pratici',
    grande: 'Sei nell\'amministrazione di Studio Delta Servizi S.r.l., una società di consulenza di Firenze. Registrerai quattro situazioni che in un\'azienda di servizi capitano ogni mese: un lavoro pagato con acconto e saldo, un canone che va diviso tra due anni, la parcella di un professionista con la ritenuta d\'acconto e il noleggio di transenne per eventi, con un Comune in split payment.',
    reale: 'Esempio concreto: un cliente ti paga il 30% alla firma. Quei soldi non sono ancora un ricavo (il lavoro non è fatto): sono un debito verso il cliente finché non consegni. È la differenza tra «incassare» e «guadagnare».',
    campi: [['Caso 1', 'consulenza 12.000 € con acconto 30% e saldo in due rate'], ['Caso 2', 'canone annuo pagato in anticipo (risconto) e canone posticipato (rateo)'], ['Caso 3', 'parcella con cassa 4%, IVA, ritenuta 20%, netto e F24 1040'], ['Caso 4', 'noleggio e posa di transenne: cespite, costi di commessa, penale e sollecito, split payment, risconto passivo, ammortamento'],
            ['Come si lavora', 'calcoli tu gli importi; se sbagli il programma ti dice che cosa scrivere e perché, e non registra nulla']],
    attesa: 'Dopo ogni registrazione compare il riquadro «Cosa è successo nel sistema?»: saldi prima → dopo, stato del documento, scrittura e spiegazione.',
    nota: 'Questo passo lo spunti tu quando hai letto.'});

  X.CASI.forEach(function (c) {
    c.operazioni.forEach(function (op, k) {
      var fatto = function (h) { return !!srv(h).fatte[op.id]; };
      var pref = '#c' + c.n + 'o' + k + '-';
      var punti = [{t: 'pulsante', sel: '[data-caso="' + c.n + '"]', nome: 'Apri il caso ' + c.n, serve: 'Scegli la scheda del caso ' + c.n + ': le operazioni del caso compaiono sotto il briefing.',
                    fatto: function (h) { return srv(h).corrente === c.n || fatto(h); }}]
        .concat(op.campi.map(function (f) {
          var val = typeof f[2] === 'string' ? f[2] : it(f[2]);
          return {t: 'campo', sel: pref + f[0], nome: f[1], valore: val, serve: f[3], perche: f[3], fatto: fatto};
        }))
        .concat([{t: 'pulsante', sel: '[data-prefisso="c' + c.n + 'o' + k + '"] [data-azione="' + op.id + '"]', nome: 'Calcola e registra',
                  serve: 'Il programma controlla i tuoi calcoli. Se sono giusti registra la scrittura e ti mostra «Cosa è successo nel sistema?».', fatto: fatto, finale: true}]);
      var scr = op.righe(op.campi.reduce(function (v, f) { v[f[0]] = f[2]; return v; }, {}));
      passi.push({g: 'Caso ' + c.n + ' · ' + c.titolo, data: op.data.split('-').reverse().join('/'), titolo: op.titolo,
        dove: {ep: EP}, percorso: 'Aziende di servizi → Casi pratici → Caso ' + c.n,
        grande: 'SEI QUI: ' + op.doc + '. FARAI QUESTO: ' + op.cosa,
        reale: c.briefing,
        campi: (op.dati || []).concat(op.campi.map(function (f) { return [f[1], typeof f[2] === 'string' ? f[2] : it(f[2])]; })),
        punti: punti,
        attesa: 'Scrittura: ' + scr.map(function (r) { return (r[1] === 'DARE' ? 'Dare ' : 'Avere ') + r[0] + ' ' + X.nomeConto(r[0]) + ' ' + it(r[2]); }).join(' · ') +
          '. Stato del documento: ' + op.stato[0] + ' → ' + op.stato[1] + '.',
        vedi: ['L\'esito verde «✓ Registrato» sotto il pulsante', 'Il riquadro «Cosa è successo nel sistema?» con i saldi prima → dopo'],
        fatto: fatto});
    });
    var verificato = function (h) { var v = srv(h).verificati || {}; return !!(v[c.n] || v[String(c.n)]); };
    passi.push({g: 'Caso ' + c.n + ' · ' + c.titolo, data: '', titolo: 'Controllo finale automatico del caso ' + c.n,
      dove: {ep: EP}, percorso: 'Aziende di servizi → Casi pratici → Caso ' + c.n + ' → Controllo finale',
      grande: 'SEI QUI: il caso ' + c.n + ' è registrato. FARAI QUESTO: chiedi al programma di confrontare i saldi del tuo libro giornale con quelli corretti. È la prova che il lavoro torna.',
      reale: 'In uno studio vero è il controllo che si fa prima di chiudere il mese: i conti «di passaggio» (acconti, debiti, ritenute) devono essere a zero quando l\'operazione è conclusa.',
      campi: c.verifiche.map(function (v) { return [v[0] + ' ' + X.nomeConto(v[0]), it(v[2]) + (v[1] ? (v[1] === 'DARE' ? ' Dare' : ' Avere') : '') + ' — ' + v[4]]; }),
      punti: [{t: 'pulsante', sel: '[data-caso="' + c.n + '"]', nome: 'Apri il caso ' + c.n, serve: 'Il controllo è in fondo alla scheda del caso.', fatto: function (h) { return srv(h).corrente === c.n || verificato(h); }},
              {t: 'pulsante', sel: '[data-prefisso="vf' + c.n + '"] [data-azione="vf"]', nome: 'Esegui il controllo finale', serve: 'Confronta ogni saldo con quello atteso e spiega le differenze.', fatto: verificato, finale: true}],
      attesa: 'Messaggio «✅ Caso ' + c.n + ' superato» e la colonna Esito tutta con ✅.', vedi: ['La tabella del controllo finale'],
      fatto: verificato});
  });

  window.MSA_ESERCIZIO = {codice: 'servizi-amministrazione', titolo: 'Aziende di servizi — quattro casi pratici (SAL, risconti e ratei, parcella con ritenuta, noleggio di transenne)', versione: 'lab-srv', passi: passi};
})();
