/* Laboratorio «Riconciliazione mastrini» (ragioneria): quadratura dei saldi e abbinamento dei mastri con i riscontri.
   Ogni passo ha i tre blocchi del suggeritore: 1 sei qui e farai questo (grande + reale + percorso) · 2 compila questi punti con questi dati (punti) · 3 il tuo risultato sarà (attesa + vedi).
   I dati e le ragioni di ogni riga vengono da window.RIC_DATI (blueprint riconciliazione), cioè dal faldone. */
(function () {
  'use strict';
  var R = 'riconciliazione.', D = window.RIC_DATI || {MASTRI: [], AZIONI: [], NORMALIZZA: {documenti: [], importi: []}, ESITO_NOME: {}, LIVELLO_NOME: {}};
  var ric = function (h) { return (h.S && h.S.ric) || {}; };
  var it = function (n) { return (Number(n) || 0).toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
  var tot = function (m) {
    var d = 0, a = 0; m.righe.forEach(function (r) { d += r.dare; a += r.avere; });
    var calc = Math.round((m.saldoIniziale + d - a) * 100) / 100;
    return {iniz: m.saldoIniziale, dare: d, avere: a, calc: calc, erp: m.saldoErp, scost: Math.round((calc - m.saldoErp) * 100) / 100};
  };
  var campo = function (sel, nome, valore, serve, perche, fatto) { return {t: 'campo', sel: sel, nome: nome, valore: valore, serve: serve, perche: perche || serve, fatto: fatto}; };
  var scelta = function (sel, nome, valore, testo, serve, perche, fatto) { return {t: 'scelta', sel: sel, nome: nome, valore: valore, testo: testo, serve: serve, perche: perche || serve, fatto: fatto}; };
  var pulsante = function (sel, nome, serve, fatto) { return {t: 'pulsante', sel: sel, nome: nome, serve: serve, perche: serve, fatto: fatto}; };

  var passi = [];
  passi.push({g: 'Prima di cominciare', data: '', titolo: 'Che cos\'è riconciliare un mastro e che cosa farai',
    dove: {ep: R + 'normalizza'}, percorso: 'Riconciliazione mastrini → Normalizzatore',
    grande: 'Riconciliare un mastro significa dimostrare che il saldo che il programma ti mostra è giusto, confrontandolo con una prova che viene da fuori (estratto del fornitore, conta della cassa, F24, estratto della carta).',
    reale: 'Esempio concreto: il programma dice che a Alfa Srl devi 0 euro. Alfa ti manda il suo estratto conto: se anche per lui sei a zero, il mastro è riconciliato; se per lui gli devi ancora 850, hai una fattura che non hai registrato.',
    campi: [['La verità contabile', 'il mastro: saldo iniziale, movimenti dell\'anno, saldo finale del programma'], ['La prova esterna', 'il riscontro: estratto conto, DDT, F24, conta fisica'],
            ['I sei conti da controllare', 'Fornitori · Clienti · Cassa · IVA/Ritenute/F24 · Carte/Telepass/Carburanti · Transitori e Anticipi (il Mastro Banca si fa a parte)'],
            ['Per ciascun conto', '1) scarichi mastro e riscontro · 2) quadri il saldo · 3) abbini riga per riga']],
    attesa: 'Alla fine avrai la pratica di chiusura: un prospetto con i 6 mastri, il saldo quadrato (o lo scostamento) e le voci aperte o anomale.',
    nota: 'Questo passo lo spunti tu quando hai letto.'});
  passi.push({g: 'Programma 1 · Normalizzatore', data: '', titolo: 'Rendi uguali i numeri documento e gli importi',
    dove: {ep: R + 'normalizza'}, percorso: 'Riconciliazione mastrini → Normalizzatore',
    grande: 'Il file scaricato dal gestionale non è mai pronto: lo stesso documento si chiama «FT. 0010/2026» da una parte e «10/2026» dall\'altra. Normalizzare vuol dire togliere il prefisso (FT, NC, PZ, BON…) e gli zeri iniziali, e trasformare «2.440,00» in un numero vero.',
    reale: 'Senza questo passo il programma non riconosce che la fattura del gestionale e quella del fornitore sono la stessa: avresti decine di falsi «non abbinato».',
    punti: D.NORMALIZZA.documenti.map(function (d, k) { return campo('#no-d' + k, 'Numero normalizzato di «' + d[0] + '»', d[1], 'Togli il prefisso del tipo documento e gli zeri iniziali: «' + d[0] + '» diventa «' + d[1] + '».'); })
      .concat(D.NORMALIZZA.importi.map(function (d, k) { return campo('#no-n' + k, 'Importo «' + d[0] + '» come numero', String(d[1]).replace('.', ','), 'Il punto delle migliaia si toglie, la virgola resta decimale: «' + d[0] + '» vale ' + String(d[1]).replace('.', ',') + '.'); }))
      .concat([pulsante('[data-prefisso="no"] [data-azione="no"]', 'Verifica la normalizzazione', 'Controlla tutte le caselle insieme e, se è tutto giusto, sblocca il passo.', function (h) { return !!ric(h).normalizzato; })]),
    attesa: 'Messaggio verde «Normalizzazione corretta» e, sotto, «✓ Normalizzatore superato».', vedi: ['Il riquadro verde dell\'esito sotto il pulsante'],
    fatto: function (h) { return !!ric(h).normalizzato; }});

  D.MASTRI.forEach(function (m) {
    var t = tot(m), cod = m.cod, ap = m.righe.length;
    passi.push({g: 'Mastro ' + cod + ' · ' + m.nome, data: '', titolo: 'Mastro ' + cod + ' ' + m.nome + ': scarica il mastro e il riscontro',
      dove: {ep: R + 'mastrini'}, percorso: 'Riconciliazione mastrini → Mastro, riscontro e quadratura',
      grande: 'Porti sullo schermo i due elenchi da confrontare: il mastro (' + m.file + ') con i movimenti del programma e il riscontro (' + m.fileRisc + ') con la prova esterna. Il riscontro arriva da: ' + m.fonte,
      reale: m.esempio,
      punti: [scelta('#sc-mastro', 'Mastro', cod, cod + ' · ' + m.nome, 'Scegli il mastro su cui lavori adesso: i passi dopo (quadratura e abbinamento) valgono per quello scelto.', undefined, function (h) { return ric(h).corrente === cod; }),
              pulsante('[data-prefisso="sc"] [data-azione="sc"]', 'Scarica mastro e riscontro', 'Mostra le due tabelle: senza averle scaricate non puoi quadrare né abbinare.', function (h) { return !!(ric(h).scaricati || {})[cod]; })],
      attesa: 'Sotto compaiono due tabelle: «Mastro ' + cod + '» con SALDO_INIZIALE (' + it(m.saldoIniziale) + '), ' + ap + ' righe e SALDO_FINALE (' + it(m.saldoErp) + '), e «Riscontro» con ' + m.riscontro.length + ' righe.',
      vedi: ['Il saldo iniziale ' + it(m.saldoIniziale) + ' in alto nel mastro', 'Il saldo finale del programma ' + it(m.saldoErp) + ' in fondo'],
      fatto: function (h) { return !!(ric(h).scaricati || {})[cod]; }});
    passi.push({g: 'Mastro ' + cod + ' · ' + m.nome, data: '', titolo: 'Mastro ' + cod + ' ' + m.nome + ': quadra il saldo',
      dove: {ep: R + 'mastrini'}, percorso: 'Riconciliazione mastrini → Mastro, riscontro e quadratura → Quadratura del saldo',
      grande: 'Prima di guardare le singole righe controlli che i numeri tornino: saldo iniziale + totale Dare − totale Avere deve dare esattamente il saldo finale che mostra il programma. Il totale Dare e il totale Avere li ottieni sommando le righe MOVIMENTO.',
      reale: cod === '03' ? 'Con la cassa il saldo può tornare e il contante no: qui il mastro dice ' + it(m.saldoErp) + ' ma nel cassetto ci sono 280,00. La quadratura dei numeri è solo il primo controllo.'
        : cod === '06' ? 'Qui i numeri NON tornano: i movimenti portano a ' + it(t.calc) + ' ma il programma dice ' + it(t.erp) + '. Uno scostamento non è una colpa tua: è un dato da spiegare nella pratica.'
        : 'Se il saldo calcolato coincide con quello del programma, sai che nessun movimento è stato perso o duplicato nell\'esportazione. Poi puoi fidarti di abbinare le righe.',
      punti: [scelta('#sc-mastro', 'Mastro (deve essere ' + cod + ')', cod, cod + ' · ' + m.nome, 'La quadratura vale per il mastro scelto in alto: controlla che sia quello giusto.', undefined, function (h) { return ric(h).corrente === cod; }),
              campo('#qu-iniz', 'Saldo iniziale', it(t.iniz), 'È la riga SALDO_INIZIALE del mastro: da qui parte il calcolo.'),
              campo('#qu-dare', 'Totale Dare', it(t.dare), 'Somma tutte le colonne «Dare» delle righe MOVIMENTO.'),
              campo('#qu-avere', 'Totale Avere', it(t.avere), 'Somma tutte le colonne «Avere» delle righe MOVIMENTO.'),
              campo('#qu-calc', 'Saldo finale calcolato', it(t.calc), 'Saldo iniziale ' + it(t.iniz) + ' + Dare ' + it(t.dare) + ' − Avere ' + it(t.avere) + '.'),
              campo('#qu-erp', 'Saldo finale del programma', it(t.erp), 'È la riga SALDO_FINALE del mastro: il numero che ti dà il programma.'),
              campo('#qu-scost', 'Scostamento', it(t.scost), 'Saldo calcolato meno saldo del programma: ' + (Math.abs(t.scost) < 0.01 ? 'zero = il saldo quadra.' : it(t.scost) + ' = i movimenti NON portano al saldo del programma.')),
              pulsante('[data-prefisso="qu"] [data-azione="qu"]', 'Verifica la quadratura', 'Controlla le sei caselle e registra la quadratura di questo mastro.', function (h) { return !!(ric(h).quadrati || {})[cod]; })],
      attesa: Math.abs(t.scost) < 0.01 ? 'Riquadro verde: saldo calcolato ' + it(t.calc) + ' uguale al saldo del programma, scostamento 0,00.' : 'Riquadro verde che segnala uno SCOSTAMENTO di ' + it(t.scost) + ': è il risultato giusto, non un errore tuo.',
      vedi: ['Sotto la scheda compare «✓ Quadratura già verificata per questo mastro»'],
      fatto: function (h) { return !!(ric(h).quadrati || {})[cod]; }});
    var pa = [scelta('#am-mastro', 'Mastro (deve essere ' + cod + ')', cod, cod + ' · ' + m.nome, 'Apri il mastro su cui lavori: la tabella sotto mostra le sue righe.', undefined, function (h) { return ric(h).corrente === cod; })];
    m.righe.forEach(function (r) {
      pa.push(scelta('#ab-' + r.id + '-e', 'Esito della riga «' + r.doc + '»', r.esito, D.ESITO_NOME[r.esito], r.nota, 'Riga ' + r.doc + ' (' + r.desc + '): ' + r.nota,
        function (h) { var x = ((ric(h).risposte || {})[cod] || {})[r.id]; return !!x && x.e === r.esito; }));
      pa.push(scelta('#ab-' + r.id + '-l', 'Livello della riga «' + r.doc + '»', r.livello, D.LIVELLO_NOME[r.livello], 'Livello di abbinamento: ' + D.LIVELLO_NOME[r.livello] + '.', 'Il livello dice quanto è difficile l\'aggancio: L1 diretto, L2 con tolleranza, L3 con più movimenti, L4 solo da una parte.',
        function (h) { var x = ((ric(h).risposte || {})[cod] || {})[r.id]; return !!x && x.l === r.livello; }));
    });
    pa.push(pulsante('[data-prefisso="ab"] [data-azione="ab"]', 'Verifica gli abbinamenti', 'Controlla tutte le righe del mastro insieme: se qualcuna è sbagliata ti dice quale e ti dà un indizio.', function (h) { return !!(ric(h).abbinati || {})[cod]; }));
    var c = {ric: 0, aperte: 0, anom: 0}; m.righe.forEach(function (r) { if (r.esito === 'ANOM') c.anom++; else if (r.esito === 'APERTA' || r.esito === 'PARZ') c.aperte++; else c.ric++; });
    passi.push({g: 'Mastro ' + cod + ' · ' + m.nome, data: '', titolo: 'Mastro ' + cod + ' ' + m.nome + ': abbina ogni riga al riscontro',
      dove: {ep: R + 'abbinamento'}, percorso: 'Riconciliazione mastrini → Abbinamento a livelli',
      grande: 'Riga per riga confronti il mastro con il riscontro qui sotto e dai a ogni voce un ESITO (riconciliata, con tolleranza, con nota di credito, parziale, partita aperta, anomalia) e un LIVELLO (L1 esatto, L2 tolleranza, L3 più movimenti per un documento, L4 solo da una parte).',
      reale: m.esempio,
      punti: pa,
      attesa: 'Riquadro verde: «' + m.nome + ' abbinato. Riconciliate ' + c.ric + ' · aperte/parziali ' + c.aperte + ' · anomalie ' + c.anom + '», con l\'esito della pratica per questo mastro (' + (Math.abs(t.scost) >= 0.01 ? 'SCOSTAMENTO SALDO' : (c.anom + c.aperte === 0 ? 'QUADRATO OK' : 'VERIFICA APERTE/ANOMALIE')) + ').',
      vedi: ['Sotto la tabella compare «✓ Abbinamenti corretti» con il perché di ogni riga'],
      fatto: function (h) { return !!(ric(h).abbinati || {})[cod]; }});
  });

  passi.push({g: 'Pratica di chiusura', data: '', titolo: 'Scegli l\'azione giusta per ogni anomalia e per lo scostamento',
    dove: {ep: R + 'pratica'}, percorso: 'Riconciliazione mastrini → Pratica di chiusura → Che cosa fai con le anomalie',
    grande: 'Hai trovato 4 anomalie (una fattura non registrata, un incasso senza fattura, un ammanco di cassa, un movimento carta non contabilizzato) e 1 scostamento di saldo. Per ognuna scegli l\'azione contabile corretta: si indaga e si registra, non si «aggiusta».',
    reale: 'Il faldone di chiusura che consegni al revisore o al commercialista non deve nascondere nulla: ogni differenza ha una causa e una scrittura che la sistema.',
    punti: D.AZIONI.map(function (a) { return scelta('#az-' + a.id, 'Mastro ' + a.mastro + ': ' + a.titolo, '0', a.opzioni[a.giusta], a.perche); })
      .concat([pulsante('[data-prefisso="az"] [data-azione="az"]', 'Verifica le azioni', 'Controlla le cinque scelte insieme.', function (h) { return !!ric(h).azioni; })]),
    attesa: 'Riquadro verde «Azioni corrette» e, sotto, il perché di ognuna.', vedi: ['L\'elenco dei motivi sotto il pulsante'],
    fatto: function (h) { return !!ric(h).azioni; }});
  passi.push({g: 'Pratica di chiusura', data: '', titolo: 'Leggi il prospetto e firma la pratica',
    dove: {ep: R + 'pratica'}, percorso: 'Riconciliazione mastrini → Pratica di chiusura → Firma e chiudi la pratica',
    grande: 'Il prospetto in alto riassume i 6 mastri: per ognuno saldo, scostamento, quante voci sono riconciliate, aperte o anomale, e l\'esito (QUADRATO OK, VERIFICA APERTE/ANOMALIE, SCOSTAMENTO SALDO). Prima di firmare lo leggi e rispondi a due domande.',
    reale: 'Firmare una pratica vuol dire assumersi la responsabilità di ciò che c\'è scritto: per questo si firma solo dopo aver letto il prospetto, non prima.',
    punti: [campo('#pr-ok', 'Quanti mastri hanno esito «QUADRATO OK»?', '0', 'Conta le righe del prospetto con esito QUADRATO OK: ogni mastro ha almeno una partita aperta o un\'anomalia, quindi nessuno è del tutto pulito.'),
            scelta('#pr-scost', 'Quale mastro ha esito «SCOSTAMENTO SALDO»?', '06', '06 · Transitori e Anticipi-Acconti', 'È l\'unico dove i movimenti (−3.900,00) non portano al saldo del programma (−2.900,00).'),
            pulsante('[data-prefisso="pr"] [data-azione="pr"]', 'Chiudi la pratica', 'Registra la chiusura: da questo momento il laboratorio è completo.', function (h) { return !!ric(h).pratica; })],
    attesa: 'Riquadro verde «Pratica di chiusura firmata» e, sotto la scheda, «✓ Pratica chiusa».', vedi: ['Il prospetto in alto con tutti e 6 i mastri compilati'],
    fatto: function (h) { return !!ric(h).pratica; }});
  passi.push({g: 'Fine', data: '', titolo: 'Consegna il laboratorio al docente',
    dove: {ep: 'allievo.consegna'}, percorso: '👤 La mia area → Consegna il lavoro',
    grande: 'Consegni il lavoro svolto: il docente vedrà quanti mastri hai quadrato e abbinato, lo scostamento trovato e se hai chiuso la pratica.',
    reale: 'Consegnare serve al docente per correggere e a te per avere traccia di ciò che hai fatto.',
    campi: [['Lavoro', 'Laboratorio Riconciliazione mastrini'], ['Esercizio', 'Riconciliazione mastrini: quadratura dei saldi e pratica di chiusura']],
    attesa: 'La consegna compare nell\'elenco del docente con l\'esito «7 su 7 esatti».'});

  window.MSA_ESERCIZIO = {codice: 'riconciliazione-mastrini', titolo: 'Riconciliazione mastrini: quadratura dei saldi e pratica di chiusura', versione: 'lab-ric', passi: passi};
})();
