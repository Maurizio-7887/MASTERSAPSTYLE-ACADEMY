/* SISTEMA INTEGRATO — Acquisti: ME41/ME47/ME49 richieste di offerta e confronto, ME21N ordine d'acquisto, MIGO 101 entrata merci, MIRO fattura fornitore. */
(function () {
  'use strict';
  var L = window.LabMotore, U = window.S4UI, SD = window.SD4, MM = window.MM4, C = window.LAB_PAGINA || {};
  var N = SD.avvia(C.chiave), radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, eur = L.eur, n0 = L.n0, fd = L.fd, S = function () { return N.S; };
  var roh = function () { return Object.keys(S().materiali).filter(function (k) { return S().materiali[k].tipo === 'ROH' || S().materiali[k].tipo === 'HAWA'; }).map(function (k) { return [k, k + ' — ' + S().materiali[k].nome + ' (standard ' + eur(S().materiali[k].std) + ' €/' + S().materiali[k].um + ')']; }); };
  var etich = function (o) { return o.numero + ' · ' + e(S().fornitori[o.fornitore].nome) + ' · ' + n0(o.qta) + ' ' + o.materiale + ' a ' + eur(o.prezzo) + (window.MM4 && !window.MM4.confermato(o) ? ' · ⏳ senza conferma del fornitore' : ''); };
  var elenco = function () {
    return L.scheda('📋', 'Ordini d\'acquisto', 'ME2N', L.tabella(['Ordine', 'Data', 'Richiesta / RFQ', 'Fornitore', 'Materiale', 'Q.tà›', 'Prezzo›', 'Valore›', 'Rilascio', 'Conferma fornitore', 'Entrato›', 'Fatturato›'], S().acquisti.map(function (o) {
      return [o.numero, fd(o.data), [o.rda, o.rfq ? 'RFQ ' + o.rfq : '', o.contratto ? 'contratto ' + o.contratto : ''].filter(Boolean).join(' · '), e(S().fornitori[o.fornitore].nome), o.materiale, n0(o.qta), eur(o.prezzo), eur(o.qta * o.prezzo), !o.rilascio ? 'non serve' : o.rilascio.stato === 'rilasciato' ? '<span class="lab-bd verde">rilasciato</span>' : '<span class="lab-bd arancio">' + o.rilascio.stato + '</span>', (MM.confermato(o) ? '<span class="lab-bd ' + (o.conferma.scostamenti.length ? 'arancio' : 'verde') + '">' + (o.conferma.scostamenti.length ? '⚠ con scostamenti' : '✓ tornata') + ' ' + fd(o.conferma.data) + '</span>' : (o.rilascio && o.rilascio.stato !== 'rilasciato' ? '—' : '<span class="lab-bd rosso">⏳ in attesa</span>')), n0(o.entrato), n0(o.fatturato)]; }), 'Nessun ordine d\'acquisto.'));
  };
  var bd = function (cls, t) { return '<span class="lab-bd ' + cls + '">' + t + '</span>'; };
  var statoRfq = function (r) { return r.stato === 'assegnata' ? bd('blu', 'assegnata') : r.fornitori.every(function (x) { return x.prezzo > 0; }) ? bd('verde', 'offerte complete') : bd('giallo', 'in attesa di offerte'); };
  var PAGINE = {
    stabilimenti: function () {
      var ST = window.STB4, t = ST.T(), mats = Object.keys(S().materiali).filter(function (k) { return ['FERT', 'HAWA', 'ROH'].indexOf(S().materiali[k].tipo) >= 0; }).map(function (k) { return [k, k + ' — ' + S().materiali[k].nome]; });
      var daSped = t.ordini.filter(function (o) { return !o.spedito; }), inViaggio = t.ordini.filter(function (o) { return o.spedito && !o.arrivato; });
      var etUB = function (o) { return o.numero + ' · ' + n0(o.qta) + ' ' + o.materiale + ' · 1000 → 1100 · ' + fd(o.consegna); };
      var ordCli = (S().ordini || []).filter(function (o) { return o.tipo === 'OR' && !o.rifiutato && o.qta - o.consegnato > 1e-9 && !(S().consegne || []).some(function (c) { return c.ordine === o.numero && c.pgi === false; }); });
      radice.innerHTML = U.avviso(S()) +
        L.scheda('🏭', 'Giacenze per stabilimento', 'MMBE · MB5T', L.tabella(['Materiale', 'Totale della società›', 'Stabilimento 1000 (fabbrica)›', 'In transito›', 'Stabilimento 1100 (Firenze)›', 'Presso terzisti›'], ST.panoramica().map(function (x) {
          return [x.mat, n0(x.totale) + ' ' + x.um, '<b>' + n0(x.s1000) + '</b>', x.transito ? '<b style="color:#b26a00">' + n0(x.transito) + '</b>' : '0', '<b>' + n0(x.s1100) + '</b>', n0(x.terzi)]; }), 'Nessuna giacenza.') +
          '<p class="lab-nota">La giacenza contabile è della <b>società</b>: stessa società e stesso prezzo standard, quindi spostare merce fra la fabbrica e Firenze non fa scritture. Ma la merce si vende, si preleva e si pianifica <b>dallo stabilimento dove si trova</b>: la disponibilità degli ordini cliente e l\'MRP guardano solo lo stabilimento 1000; quella in transito non è disponibile da nessuna parte (MB5T).</p>') +
        '<div class="lab-griglia">' +
        L.scheda('🧾', '1 · Ordine di trasferimento', 'ME21N tipo UB', L.modulo('ub', [['materiale', 'Materiale', 'select', 'TR-STD', mats], ['qta', 'Quantità', 'num'], ['data', 'Data ordine', 'date'], ['consegna', 'Consegna a Firenze', 'date']], [['ub', 'Salva l\'ordine UB']]) +
          '<p class="lab-nota">Esempio concreto: il deposito di Firenze serve i cantieri della Toscana e chiede 100 transenne standard alla fabbrica. È un ordine d\'acquisto senza fornitore esterno: lo stabilimento fornitore è il 1000.</p>') +
        L.scheda('🚚', '2 · Consegna e uscita merci', 'VL10B · consegna NL · 641', L.modulo('nl', [['ordine', 'Ordine di trasferimento', 'select', '', U.lista(daSped, etUB, '— nessun ordine UB da spedire —')], ['data', 'Data di uscita', 'date']], [['nl', 'Crea la consegna e registra la 641']]) +
          '<p class="lab-nota">La 641 toglie la merce dal 1000 e la mette <b>in transito</b>: è sul camion.</p>') +
        L.scheda('📥', '3 · Entrata a Firenze', 'MIGO 101 · stabilimento 1100', L.modulo('rb', [['ordine', 'Ordine in transito', 'select', '', U.lista(inViaggio, etUB, '— niente in transito —')], ['qta', 'Quantità arrivata (vuota = tutta)', 'num'], ['data', 'Data di arrivo', 'date']], [['rb', 'Registra l\'entrata 101']]) +
          '<p class="lab-nota">Se arriva meno di quanto è partito, la differenza è un ammanco: D 65 Differenze inventariali / A magazzino.</p>') +
        L.scheda('⚡', 'Trasferimento in un passo', 'MIGO 301', L.modulo('up', [['da', 'Da stabilimento', 'select', '1000', [['1000', '1000 → 1100 (verso Firenze)'], ['1100', '1100 → 1000 (rientro in fabbrica)']]], ['materiale', 'Materiale', 'select', 'TR-STD', mats], ['qta', 'Quantità', 'num'], ['data', 'Data', 'date']], [['up', 'Registra la 301']]) +
          '<p class="lab-nota">Partenza e arrivo nello stesso istante: si usa quando gli stabilimenti sono vicini. Niente consegna, niente transito.</p>') +
        L.scheda('🛒', 'Vendita dal deposito di Firenze', 'VL01N · stabilimento di consegna 1100 · 601', L.modulo('cf', [['ordine', 'Ordine cliente', 'select', '', U.lista(ordCli, function (o) { return o.numero + ' · ' + e(U.nome(S(), o.cliente)) + ' · ' + n0(o.qta - o.consegnato) + ' ' + o.materiale; }, '— nessun ordine da consegnare —')], ['data', 'Data uscita merci', 'date']], [['cf', 'Consegna da Firenze (601)']]) +
          '<p class="lab-nota">La consegna parte dal 1100: scarica il deposito di Firenze, non la fabbrica. Il costo del venduto è lo stesso (D 41 / A magazzino). La fattura si fa come sempre in Vendite → Fatturazione.</p>') +
        '</div>' +
        L.scheda('📋', 'Ordini di trasferimento e movimenti', 'ME2N · MB51', L.tabella(['Ordine UB', 'Data', 'Materiale', 'Q.tà›', 'Consegna NL', 'Partito', 'Arrivato', 'Ricevuti›', 'Ammanco›'], t.ordini.slice().reverse().map(function (o) {
          return [o.numero, fd(o.data), o.materiale, n0(o.qta), o.consegnaNL || '—', o.partito ? fd(o.partito) : '—', o.arrivato ? fd(o.arrivato) : (o.partito ? '<b>in transito</b>' : '—'), n0(o.ricevuto), o.diff ? '<b>' + n0(o.diff) + '</b>' : '']; }), 'Nessun ordine di trasferimento.') +
          L.tabella(['Data', 'Movimento', 'Da → a', 'Materiale', 'Q.tà›', 'Riferimento'], t.log.slice().reverse().map(function (x) { return [fd(x.data), x.tipo, x.stab, x.mat, n0(x.qta), x.rif]; }), 'Nessun movimento.'));
      L.collega(radice, 'ub', {ub: ST.ordine}, rendi); L.collega(radice, 'nl', {nl: ST.spedisci}, rendi); L.collega(radice, 'rb', {rb: ST.ricevi}, rendi);
      L.collega(radice, 'up', {up: ST.unPasso}, rendi); L.collega(radice, 'cf', {cf: ST.consegnaDa1100}, rendi);
    },
    contolavoro: function () {
      var CL = MM.CL(), Lp = S().acquisti.filter(function (o) { return o.categoria === 'L'; });
      var prodotti = Object.keys(S().materiali).filter(function (k) { var t = S().materiali[k].tipo; return (t === 'FERT' || t === 'HALB') && MM.compDi(k); }).map(function (k) { var c = MM.compDi(k); return [k, k + ' — ' + S().materiali[k].nome + ' (usa ' + n0(c.q) + ' ' + (S().materiali[c.mat].um || '') + ' ' + c.mat + ' per pezzo)']; });
      var daMandare = Lp.filter(function (o) { return (!o.rilascio || o.rilascio.stato === 'rilasciato') && o.entrato < o.qta; }), daRicevere = daMandare.filter(function (o) { return o.inviato - o.consumato > 1e-9; });
      var et = function (o) { return o.numero + ' · ' + S().fornitori[o.fornitore].nome + ' · ' + n0(o.qta - o.entrato) + ' pz ' + o.materiale + ' · presso di lui ' + n0(r2(o.inviato - o.consumato)) + ' ' + (S().materiali[o.componente.mat].um || '') + ' ' + o.componente.mat; };
      var r2 = L.r2, stock = []; Object.keys(CL.stock).forEach(function (f) { Object.keys(CL.stock[f]).forEach(function (m) { if (CL.stock[f][m] > 1e-9) stock.push([e(S().fornitori[f].nome), m, n0(CL.stock[f][m]) + ' ' + (S().materiali[m].um || ''), eur(CL.stock[f][m] * S().materiali[m].std)]); }); });
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🛠️', '1 · Ordine di conto lavoro', 'ME21N · tipo posizione L', L.modulo('cl', [['fornitore', 'Terzista', 'select', 'F700', U.fornitori(S())], ['materiale', 'Cosa deve produrre per noi', 'select', 'TR-STD', prodotti], ['qta', 'Quantità (pz)', 'num'], ['prezzo', 'Prezzo della sola lavorazione €/pz', 'num'], ['data', 'Data', 'date'], ['consegna', 'Consegna prevista (facoltativa)', 'date']], [['cl', 'Crea l’ordine di conto lavoro']]) +
          '<p class="lab-nota">Esempio concreto: la linea è piena e Acciai del Tevere può assemblarci 200 transenne. Noi gli diamo il ferro (8 kg per transenna), lui ci fattura solo la lavorazione, per esempio 9 €/pz. L’ordine è di tipo <b>L</b>: il prezzo non è il prezzo del prodotto, è il prezzo del lavoro.</p>') +
        L.scheda('🚛', '2 · Invia i componenti', 'MIGO 541 · stock presso fornitore', L.modulo('ci', [['ordine', 'Ordine di conto lavoro', 'select', '', U.lista(daMandare, et, '— nessun ordine L da servire —')], ['qta', 'Quantità da mandare (vuota = quanto serve)', 'num'], ['data', 'Data', 'date']], [['ci', 'Registra il 541']]) +
          '<p class="lab-nota">Il 541 <b>non registra in contabilità</b>: il ferro resta nostro e valorizzato nel conto 12, cambia solo il luogo. Da quel momento non si può prelevare per la nostra produzione né rivendere: è «presso il fornitore».</p>') +
        L.scheda('📥', '3 · Ricevi il prodotto', 'MIGO 101 · consumo 543', L.modulo('cr', [['ordine', 'Ordine di conto lavoro', 'select', '', U.lista(daRicevere, et, '— nessun terzista ha componenti nostri —')], ['qta', 'Pezzi arrivati (vuota = tutto l’ordine)', 'num'], ['data', 'Data', 'date']], [['cr', 'Registra l’entrata']]) +
          '<p class="lab-nota">All’arrivo il sistema fa due cose insieme: carica il prodotto a standard e consuma (543) i componenti presso il terzista. La scrittura: <b>D</b> magazzino del prodotto a standard (BSX) · <b>A</b> WE/RE per la lavorazione (WRX) · consumo dei componenti attraverso GBB-VBO · <b>A</b> magazzino ferro (BSX); se lavorazione + ferro ≠ standard, la differenza va al 63 (PRD). La fattura del terzista si registra poi in MIRO come sempre.</p>') +
        '</div>' +
        L.scheda('📍', 'Stock presso i terzisti', 'ME2O · MBLB', L.tabella(['Terzista', 'Materiale', 'Quantità›', 'Valore a standard›'], stock, 'Nessun materiale nostro presso terzisti.') +
          '<p class="lab-nota">Questo stock è nella giacenza dell’azienda (MMBE lo conta) e nel conto ' + N.contoMag('FERRO') + ', ma è fuori dallo stabilimento: a fine anno va dichiarato come «merce presso terzi» e il terzista dovrebbe confermarlo per iscritto.</p>') +
        L.scheda('📋', 'Ordini di conto lavoro', 'ME2L', L.tabella(['Ordine', 'Terzista', 'Prodotto', 'Q.tà›', 'Lavorazione €/pz›', 'Componente', 'Mandato›', 'Consumato›', 'Ricevuti›'], Lp.map(function (o) {
          var um = S().materiali[o.componente.mat].um || '';
          return [o.numero, e(S().fornitori[o.fornitore].nome), o.materiale, n0(o.qta), eur(o.prezzo), n0(o.componente.q) + ' ' + um + ' ' + o.componente.mat + '/pz', n0(o.inviato) + ' ' + um, n0(o.consumato) + ' ' + um, n0(o.entrato)]; }), 'Nessun ordine di conto lavoro.'));
      L.collega(radice, 'cl', {cl: function (v) { return MM.ordine(Object.assign({}, v, {categoria: 'L'})); }}, rendi);
      L.collega(radice, 'ci', {ci: MM.invioTerzista}, rendi);
      L.collega(radice, 'cr', {cr: MM.entrata}, rendi);
    },
    contratti: function () {
      var K = MM.KA().contrattiAcq;
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('📜', 'Contratto quadro con il fornitore', 'ME31K · MK quantità · WK valore', L.modulo('ck', [['tipo', 'Tipo di contratto', 'select', 'MK', [['MK', 'MK · contratto di quantità'], ['WK', 'WK · contratto di valore']]], ['fornitore', 'Fornitore', 'select', 'F500', U.fornitori(S())], ['materiale', 'Materiale', 'select', 'FERRO', roh()],
          ['obiettivo', 'Quantità obiettivo (MK) o valore obiettivo € (WK)', 'num'], ['prezzo', 'Prezzo concordato €/unità', 'num'], ['inizio', 'Inizio', 'date'], ['fine', 'Fine', 'date']], [['ck', 'Crea il contratto']]) +
          '<p class="lab-nota">Esempio concreto: con Siderurgica Toscana l’ufficio acquisti fissa 20.000 kg di ferro per l’anno a 0,95 €/kg. Il contratto non porta merce e non scrive in contabilità: è l’accordo. Ogni volta che serve ferro si fa un <b>ordine di richiamo</b> (ME21N con riferimento al contratto) che prende fornitore, materiale e prezzo dal contratto e consuma la quantità.</p>') +
        L.scheda('🧭', 'Come si usa', 'ME21N con riferimento', '<p>Vai in <b>Acquisti → Ordini d’acquisto</b> e scegli il contratto nel campo «Con riferimento al contratto quadro»: fornitore, materiale e prezzo li mette il contratto, tu scrivi solo quantità e data. Il sistema rifiuta il richiamo fuori dal periodo del contratto o oltre il residuo.</p>' +
          '<p class="lab-nota"><b>MK</b> controlla la quantità (es. 20.000 kg); <b>WK</b> controlla il valore speso (es. 50.000 € di materiale, anche a prezzi diversi). Dopo il richiamo l’ordine segue la strada normale: rilascio se sopra soglia, conferma del fornitore, entrata merci, fattura.</p>') +
        '</div>' +
        L.scheda('📑', 'Contratti quadro', 'ME33K · ME3L', L.tabella(['Contratto', 'Tipo', 'Fornitore', 'Materiale', 'Periodo', 'Prezzo›', 'Obiettivo›', 'Richiamato›', 'Residuo›', 'Ordini di richiamo'], K.map(function (k) {
          var um = S().materiali[k.materiale].um;
          return [k.numero, k.tipo, e(S().fornitori[k.fornitore].nome), k.materiale, fd(k.inizio) + ' – ' + fd(k.fine), eur(k.prezzo), k.tipo === 'MK' ? n0(k.qta) + ' ' + um : eur(k.valore) + ' €', k.tipo === 'MK' ? n0(k.richiamato) + ' ' + um : eur(k.valoreRichiamato) + ' €', '<b>' + (k.tipo === 'MK' ? n0(MM.residuo(k)) + ' ' + um : eur(MM.residuo(k)) + ' €') + '</b>', k.ordini.join(', ') || '—']; }), 'Nessun contratto.'));
      L.collega(radice, 'ck', {ck: MM.contratto}, rendi);
    },
    conti: function () {
      var O = MM.obyc(), tipi = Object.keys(MM.CLASSI);
      var mats = Object.keys(S().materiali).filter(function (k) { return MM.CLASSI[S().materiali[k].tipo]; }).map(function (k) { return [k, k + ' — ' + S().materiali[k].nome + ' (' + S().materiali[k].tipo + ', classe ' + MM.CLASSI[S().materiali[k].tipo].classe + ')']; });
      var nomeConto = function (c) { return c ? c + ' · ' + e(((S().pianoDeiConti || []).find(function (x) { return x.codice === c; }) || {}).nome || '') : '—'; };
      var mov = (S().registrazioni || []).filter(function (r) { return /ENTRATA|USCITA|CONSUMO|VERSAMENTO|PRELIEVO|FATTURA_FORNITORE|INVENTARIO|ROTTAM|PRODUZIONE/.test(r.tipo || ''); }).slice(-8).reverse();
      radice.innerHTML = U.avviso(S()) +
        L.scheda('🔑', 'Determinazione automatica dei conti', 'OBYC · chiave di transazione × classe di valorizzazione',
          '<p>Nessuno, in magazzino, sceglie il conto: il movimento merci porta una <b>chiave di transazione</b> (BSX, WRX, PRD, GBB…), il materiale porta una <b>classe di valorizzazione</b> (3000 materie prime, 7900 semilavorati, 7920 finiti), e la tabella OBYC dice quale conto usare. Questa è la tabella del nostro sistema, la stessa che usano davvero i movimenti.</p>' +
          L.tabella(['Chiave', 'Modif.', 'Significato'].concat(tipi.map(function (t) { return MM.CLASSI[t].classe + ' ' + MM.CLASSI[t].nome; })).concat(['Quando scatta']), O.map(function (r) {
            return ['<b>' + r.chiave + '</b>', r.modif || '—', r.descr].concat(r.conti.map(function (c) { return nomeConto(c.conto); })).concat([r.uso]); })) +
          '<p class="lab-nota">Il <b>modificatore</b> di GBB (VBR, AUF, VAX, INV, VNG) distingue il motivo del movimento: lo stesso scarico di magazzino va a «consumi» se è un prelievo per la produzione (261), a «costo del venduto» se è una vendita (601), a «differenze inventariali» se nasce dall’inventario (702). L’IVA a credito della MIRO non viene da OBYC ma dalla determinazione imposte (OB40, chiave VST).</p>') +
        '<div class="lab-griglia">' +
        L.scheda('🧪', 'Simula un movimento', 'scrittura che genererebbe', L.modulo('sm', [['movimento', 'Movimento', 'select', '101A', [['101A', '101 · entrata merci da ordine d’acquisto'], ['MIRO', 'MIRO · fattura fornitore'], ['261', '261 · prelievo per l’ordine di produzione'], ['101P', '101 · entrata da ordine di produzione'], ['101L', '101 · entrata da conto lavoro (con 543)'], ['601', '601 · uscita merci per consegna'], ['551', '551 · rottamazione'], ['701', '701 · eccedenza inventariale'], ['702', '702 · ammanco inventariale']]],
          ['materiale', 'Materiale', 'select', 'FERRO', mats], ['qta', 'Quantità', 'num', 1000], ['prezzo', 'Prezzo d’ordine €/unità (101 e MIRO)', 'num'], ['prezzoFattura', 'Prezzo in fattura (MIRO, vuoto = come l’ordine)', 'num']], [['sm', 'Mostra la scrittura', 'sec']]) +
          '<p class="lab-nota">Prova: 1.000 kg di FERRO, che ha standard 0,95 €/kg, comprati a 1,00 €/kg. BSX carica il magazzino a 950 € (standard), WRX mette 1.000 € nel WE/RE (prezzo d’ordine), PRD prende i 50 € di differenza. Nessuna registrazione: è solo la simulazione.</p>') +
        L.scheda('🔍', 'Le tue registrazioni lette con OBYC', 'FB03 · ultime registrazioni di magazzino', mov.length ? mov.map(function (r) {
          return '<p><b>' + e(r.numero) + '</b> · ' + fd(r.data) + ' · ' + e(r.descrizione) + '</p>' + L.tabella(['Chiave', 'Conto', 'Dare›', 'Avere›'], r.righe.filter(function (x) { return x.importo; }).map(function (x) { return [((/^(BSX|WRX|PRD|GBB-[A-Z]{3})\b/.exec(x.testo || '') || [])[1]) || MM.chiaveDelConto(x.conto) || '—', nomeConto(x.conto), x.dareAvere === 'DARE' ? eur(x.importo) : '', x.dareAvere === 'AVERE' ? eur(x.importo) : '']; })); }).join('') : '<p class="lab-nota">Ancora nessun movimento di magazzino registrato: fai un’entrata merci, un prelievo o una consegna e torna qui.</p>') +
        '</div>';
      L.collega(radice, 'sm', {sm: function (v) { var x = MM.simula(v);
        return '<!--info--><p class="lab-nota">' + e(x.materiale) + ' · tipo ' + x.tipo + ' · classe di valorizzazione <b>' + x.classe + '</b></p>' + L.tabella(['Chiave', 'Conto', 'Dare›', 'Avere›', 'Perché'], x.righe.map(function (r) { return ['<b>' + r.chiave + '</b>', e(r.conto + ' · ' + r.nome), r.dareAvere === 'DARE' ? eur(r.importo) : '', r.dareAvere === 'AVERE' ? eur(r.importo) : '', e(r.testo)]; })); }}, null);
    },
    offerte: function () {
      var R = MM.R(), P = MM.P(), app = P.rda.filter(function (r) { return r.stato === 'approvata' && !R.rfq.some(function (q) { return q.rda === r.numero && q.stato === 'aperta'; }); });
      var aperte = R.rfq.filter(function (r) { return r.stato === 'aperta'; });
      var voci = []; aperte.forEach(function (r) { r.fornitori.forEach(function (x) { voci.push([r.numero + '|' + x.fid, r.numero + ' · ' + S().fornitori[x.fid].nome + (x.prezzo ? ' · già offerto ' + eur(x.prezzo) : ' · offerta da registrare')]); }); });
      var forn = Object.keys(S().fornitori).map(function (k) { return ['f_' + k, k + ' — ' + e(S().fornitori[k].nome) + ' (' + e(S().fornitori[k].regione || '') + ', pagamento ' + e(S().fornitori[k].pagamento || '') + ')', 'check', !!S().fornitori[k].ferro]; });
      var confronti = R.rfq.slice().reverse().map(function (r) {
        var c = MM.confronto(r), um = S().materiali[r.materiale].um;
        var tab = L.tabella(['Fornitore', 'Prezzo €/' + um + '›', 'vs standard›', 'Consegna', 'In tempo?', 'Pagamento gg›', 'Totale offerta›', 'Esito'], r.fornitori.map(function (x) {
          var y = c.righe.find(function (z) { return z.fid === x.fid; });
          if (!y) return [e(S().fornitori[x.fid].nome), '—', '', '', '', '', '', bd('grigio', 'offerta non ancora arrivata')];
          return [e(y.nome), eur(y.prezzo), '<span style="color:' + (y.vsStd > 0 ? '#BB0000' : '#107E3E') + '">' + (y.vsStd > 0 ? '+' : '') + y.vsStd.toFixed(1).replace('.', ',') + '%</span>', fd(y.arrivo) + ' (' + y.gg + ' gg)',
            y.inTempo ? bd('verde', 'sì') : bd('arancio', 'oltre il ' + fd(r.consegna)), String(y.pag), '<b>' + eur(y.totale) + '</b>',
            r.vincitore === y.fid ? bd('blu', '🏆 assegnata → ordine ' + r.ordine) : r.stato === 'assegnata' ? bd('grigio', 'non assegnata') : y.fid === c.consigliato ? bd('verde', '★ consigliata') : ''];
        }));
        var x = c.righe.find(function (z) { return z.fid === c.consigliato; });
        var consiglio = !c.righe.length ? '<p class="lab-nota">Registra le offerte per vedere il confronto.</p>'
          : '<p class="lab-nota">' + (r.stato === 'assegnata' ? '📌 Assegnata a <b>' + e(S().fornitori[r.vincitore].nome) + '</b> (' + e(r.motivo || '') + ').'
            : '👉 <b>Compra da ' + e(x.nome) + '</b>: ' + eur(x.prezzo) + ' €/' + um + ', totale ' + eur(x.totale) + ' €, consegna il ' + fd(x.arrivo) + (c.secondo ? ', ' + eur(c.risparmio) + ' € in meno della seconda offerta (' + e(c.secondo.nome) + ')' : '') + '.' +
              (c.inTempo ? '' : ' ⚠️ Nessun fornitore consegna entro il ' + fd(r.consegna) + ': è la più conveniente, ma va concordata una nuova data.') +
              (x.vsStd > 0 ? ' Il prezzo è sopra lo standard di ' + eur(c.std) + ': all\'entrata merci ' + eur(x.diffStd) + ' € andranno sul conto 63 (differenza prezzo).' : '') +
              (c.completo ? '' : ' Mancano ancora offerte: puoi aspettarle o assegnare ora.')) + '</p>';
        return L.scheda('⚖️', 'Confronto offerte · RFQ ' + r.numero + ' · ' + n0(r.qta) + ' ' + um + ' ' + r.materiale + ' per il ' + fd(r.consegna), 'ME49', tab + consiglio);
      }).join('');
      // assegnazione: per ogni RFQ aperta con almeno 2 offerte, le offerte in ordine con la consigliata per prima
      var scelte = [];
      aperte.forEach(function (r) { var c = MM.confronto(r); if (c.righe.length < 2) return;
        c.righe.slice().sort(function (a, b) { return (b.fid === c.consigliato) - (a.fid === c.consigliato) || a.totale - b.totale; }).forEach(function (y) {
          scelte.push([r.numero + '|' + y.fid, 'RFQ ' + r.numero + ' → ' + y.nome + (y.fid === c.consigliato ? ' (consigliata)' : '') + ' · ' + eur(y.totale) + ' €']); }); });
      var assegna = L.scheda('🏆', 'Assegna e crea l\'ordine d\'acquisto', 'ME49 → ME21N', L.modulo('as', [['voce', 'Offerta da accettare', 'select', '', scelte.length ? scelte : [['', '— nessuna richiesta con almeno 2 offerte —']]],
        ['motivo', 'Motivo se scegli un\'offerta diversa dalla consigliata', 'text'], ['data', 'Data dell\'ordine', 'date']], [['as', 'Assegna e crea l\'ordine']]) +
        '<p class="lab-nota">L\'ordine nasce al prezzo e con i tempi dell\'offerta accettata. Se scegli un\'offerta diversa dalla consigliata scrivi il motivo: resta nel documento.</p>');
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('✉️', 'Richiesta di offerta', 'ME41 · da 2 a 4 fornitori', L.modulo('rf', [['rda', 'Da richiesta d\'acquisto approvata', 'select', '', [['', '— senza richiesta —']].concat(app.map(function (r) { return [r.numero, r.numero + ' · ' + n0(r.qta) + ' ' + r.materiale + ' · per il ' + fd(r.consegna)]; }))],
          ['materiale', 'Materiale', 'select', 'FERRO', roh()], ['qta', 'Quantità (vuoto = quella della richiesta)', 'num'], ['consegna', 'Consegna richiesta entro', 'date'], ['data', 'Data', 'date']].concat(forn), [['rf', 'Crea e invia la richiesta di offerta']]) +
          '<p class="lab-nota">Si chiede l\'offerta a più fornitori (spuntati quelli di tubolare) per comprare alle condizioni migliori. Nessuna scrittura: è una richiesta, non un impegno.</p>') +
        L.scheda('📨', 'Registra le offerte ricevute', 'ME47', L.modulo('of', [['voce', 'Richiesta e fornitore', 'select', '', voci.length ? voci : [['', '— nessuna richiesta di offerta aperta —']]],
          ['prezzo', 'Prezzo offerto €/unità', 'num'], ['gg', 'Consegna in giorni', 'num'], ['pag', 'Pagamento a giorni (vuoto = condizioni del fornitore)', 'num'], ['data', 'Data dell\'offerta', 'date']], [['of', 'Salva l\'offerta']]) +
          '<p class="lab-nota">Per ogni fornitore interpellato registra prezzo, tempi di consegna e di pagamento. Il confronto si aggiorna subito.</p>') + '</div>' +
        (confronti || L.scheda('⚖️', 'Confronto offerte', 'ME49', '<p class="lab-vuoto">Nessuna richiesta di offerta.</p>')) + assegna +
        L.scheda('📋', 'Richieste di offerta', 'ME4L', L.tabella(['RFQ', 'Data', 'Materiale', 'Q.tà›', 'Consegna entro', 'Fornitori', 'Offerte', 'Stato', 'Ordine'], R.rfq.map(function (r) {
          return [r.numero, fd(r.data), r.materiale, n0(r.qta), fd(r.consegna), r.fornitori.map(function (x) { return e(S().fornitori[x.fid].nome); }).join(', '), r.fornitori.filter(function (x) { return x.prezzo > 0; }).length + '/' + r.fornitori.length, statoRfq(r), r.ordine || '']; }), 'Nessuna richiesta di offerta.'));
      L.collega(radice, 'rf', {rf: MM.rfq}, rendi); L.collega(radice, 'of', {of: MM.offerta}, rendi);
      L.collega(radice, 'as', {as: MM.assegna}, rendi);
    },
    richieste: function () {
      var P = MM.P(), daApp = P.rda.filter(function (r) { return r.stato === 'da approvare'; });
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🙋', 'Richiesta d\'acquisto', 'ME51N · tipo NB', L.modulo('rq', [['materiale', 'Materiale', 'select', 'FERRO', roh()], ['qta', 'Quantità', 'num'], ['consegna', 'Serve per il', 'date'], ['prezzo', 'Prezzo stimato (vuoto = standard)', 'num'],
          ['richiedente', 'Richiedente', 'select', 'Produzione', ['Produzione', 'Magazzino', 'Manutenzione', 'Ufficio tecnico']], ['motivo', 'Motivo', 'text'], ['data', 'Data', 'date']], [['rq', 'Crea la richiesta']]) +
          '<p class="lab-nota">Chi ha bisogno del materiale (produzione, magazzino) <b>chiede</b>; non compra. La richiesta non è un impegno verso il fornitore.</p>') +
        L.scheda('✅', 'Approvazione', 'ME54N · ME55', L.modulo('ap', [['rda', 'Richiesta da approvare', 'select', '', U.lista(daApp, function (r) { return r.numero + ' · ' + n0(r.qta) + ' ' + r.materiale + ' · ' + eur(r.valore) + ' · ' + e(r.richiedente); }, '— nessuna richiesta da approvare —')],
          ['decisione', 'Decisione', 'select', 'approva', [['approva', 'Approva (rilascio 01)'], ['rifiuta', 'Rifiuta']]], ['nota', 'Nota', 'text'], ['data', 'Data', 'date']], [['ap', 'Registra la decisione']]) +
          '<p class="lab-nota">Approva il responsabile del reparto (o il controller): solo una richiesta approvata diventa un ordine.</p>') + '</div>' +
        L.scheda('📋', 'Richieste d\'acquisto', 'ME5A', L.tabella(['Richiesta', 'Data', 'Materiale', 'Q.tà›', 'Serve per', 'Valore stimato›', 'Richiedente', 'Stato', 'Ordine'], P.rda.map(function (r) {
          return [r.numero, fd(r.data), r.materiale, n0(r.qta), fd(r.consegna), eur(r.valore), e(r.richiedente), r.stato === 'approvata' ? '<span class="lab-bd verde">approvata</span>' : r.stato === 'ordinata' ? '<span class="lab-bd blu">ordinata</span>' : r.stato === 'rifiutata' ? '<span class="lab-bd arancio">rifiutata</span>' : '<span class="lab-bd giallo">da approvare</span>', r.ordine || '']; }), 'Nessuna richiesta.'));
      L.collega(radice, 'rq', {rq: MM.richiesta}, rendi); L.collega(radice, 'ap', {ap: MM.approva}, rendi);
    },
    ordini: function () {
      var P = MM.P(), app = P.rda.filter(function (r) { return r.stato === 'approvata'; }), bloc = S().acquisti.filter(function (o) { return o.rilascio && o.rilascio.stato === 'bloccato'; });
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' + L.scheda('🛒', 'Crea ordine d\'acquisto', 'ME21N · tipo NB', L.modulo('me', [['rda', 'Con riferimento alla richiesta', 'select', '', [['', '— senza richiesta —']].concat(app.map(function (r) { return [r.numero, r.numero + ' · ' + n0(r.qta) + ' ' + r.materiale + ' · per il ' + fd(r.consegna)]; }))],
        ['contratto', 'Con riferimento al contratto quadro (facoltativo)', 'select', '', [['', '— senza contratto —']].concat(MM.KA().contrattiAcq.filter(function (k) { return MM.residuo(k) > 0.004; }).map(function (k) { return [k.numero, k.numero + ' · ' + S().fornitori[k.fornitore].nome + ' · ' + k.materiale + ' a ' + eur(k.prezzo) + ' · residuo ' + (k.tipo === 'MK' ? n0(MM.residuo(k)) : eur(MM.residuo(k)) + ' €')]; }))],
        ['fornitore', 'Fornitore', 'select', 'F100', U.fornitori(S())], ['materiale', 'Materiale', 'select', 'FERRO', roh()],
        ['qta', 'Quantità (vuoto = quella della richiesta)', 'num'], ['prezzo', 'Prezzo netto €/unità', 'num'], ['data', 'Data', 'date'], ['consegna', 'Data di consegna prevista (facoltativa)', 'date']], [['me', 'Salva ordine']]) +
        '<p class="lab-nota">Il ferro ha <b>controllo prezzo S</b> (standard): qualunque sia il prezzo d\'acquisto, il magazzino si carica a standard. La differenza va al conto 63 e nel Material Ledger.</p>') +
        L.scheda('📨', 'Conferma d\'ordine del fornitore', 'ME2N · conferme (AB)', L.modulo('cf', [['ordine', 'Ordine inviato', 'select', '', U.lista(S().acquisti.filter(function (o) { return !MM.confermato(o) && (!o.rilascio || o.rilascio.stato === 'rilasciato'); }), etich, '— nessun ordine in attesa di conferma —')], ['rif', 'Riferimento della conferma del fornitore', 'text'], ['data', 'Data in cui è tornata', 'date'], ['prezzo', 'Prezzo confermato (vuoto = come ordinato)', 'num'], ['qta', 'Quantità confermata (vuoto = come ordinata)', 'num'], ['consegna', 'Consegna confermata (vuoto = come richiesta)', 'date']], [['cf', 'Registra la conferma tornata']]) +
          '<p class="lab-nota">Un ordine è solo una <b>nostra proposta</b>: il fornitore deve rispedire la conferma d\'ordine per dire che l\'ha visto e lo accetta a quelle condizioni. Finché non torna, l\'ordine resta «⏳ in attesa». Se prezzo, quantità o consegna confermati sono diversi, il programma segnala lo scostamento da chiarire <b>prima</b> che arrivi la merce.</p>' +
          L.modulo('rc', [['ordine', 'Revoca la conferma dell\'ordine', 'select', '', U.lista(S().acquisti.filter(MM.confermato), etich, '— nessuna conferma registrata —')]], [['rc', 'Revoca', 'sec']])) +
        L.scheda('🔒', 'Rilascio degli ordini sopra soglia', 'ME29N · strategia di rilascio', L.modulo('rl', [['ordine', 'Ordine bloccato', 'select', '', U.lista(bloc, etich, '— nessun ordine da rilasciare —')], ['decisione', 'Decisione', 'select', 'rilascia', [['rilascia', 'Rilascia'], ['rifiuta', 'Non rilasciare']]], ['data', 'Data', 'date']], [['rl', 'Registra']]) +
          L.modulo('so', [['soglia', 'Soglia di rilascio €', 'num', P.acqParam.soglia], ['confermaObbligatoria', 'Controllo conferme: la merce si riceve solo con la conferma del fornitore', 'select', P.acqParam.confermaObbligatoria ? 'si' : 'no', [['no', 'No (solo segnalazione)'], ['si', 'Sì (blocca l\'entrata merci)']]]], [['so', 'Salva la soglia', 'sec']]) + '<p class="lab-nota">Sopra la soglia l\'ordine nasce bloccato: non si invia e non riceve merce finché il responsabile acquisti non lo rilascia.</p>') + '</div>' + elenco();
      L.collega(radice, 'me', {me: MM.ordine}, rendi); L.collega(radice, 'rl', {rl: MM.rilascia}, rendi); L.collega(radice, 'so', {so: MM.parametri}, rendi); L.collega(radice, 'cf', {cf: MM.confermaFornitore}, rendi); L.collega(radice, 'rc', {rc: MM.revocaConferma}, rendi);
    },
    entrate: function () {
      var aperti = S().acquisti.filter(function (o) { return o.entrato < o.qta && (!o.rilascio || o.rilascio.stato === 'rilasciato'); });
      var ev262 = [['', '— scegli il documento materiale da stornare —']];
      S().produzione.filter(function (o) { return !o.liquidazione; }).forEach(function (o) { o.eventi.forEach(function (x, k) { if (x.tipo === '261' && !x.stornato) ev262.push([o.numero + '|' + k, x.doc + ' · ordine ' + o.numero + ' · ' + (x.mat || 'FERRO') + ' · ' + n0(x.kg) + ' · ' + fd(x.data)]); }); });
      radice.innerHTML = U.avviso(S()) + L.scheda('📥', 'Entrata merci da ordine d\'acquisto', 'MIGO · 101', L.modulo('mi', [['ordine', 'Ordine d\'acquisto', 'select', '', U.lista(aperti, etich, '— nessun ordine da ricevere —')],
        ['qta', 'Quantità contata (vuoto = tutto il residuo)', 'num'], ['ddt', 'Numero DDT del fornitore', 'text'], ['lotto', 'Lotto: colata dal certificato del fornitore (vuoto = automatico)', 'text'],
        ['danneggiati', 'Di cui danneggiati (vanno in stock bloccato)', 'num'], ['danno', 'Descrizione del danno', 'text'], ['data', 'Data di registrazione', 'date']], [['mi', 'Registra entrata']]) +
        '<p class="lab-nota">Al ricevimento il magazziniere <b>conta</b> e confronta con il DDT: si registra solo quello che è arrivato davvero. La merce danneggiata entra lo stesso (è del fornitore fino al reclamo) ma in <b>stock bloccato</b>, nell\'area di quarantena.</p>' +
        '<p class="lab-nota">D 12 Magazzino a standard · D/A 63 Differenza prezzo / A 22 WE/RE al prezzo d\'ordine. Il WE/RE si chiude con la fattura (MIRO).</p>') +
        L.scheda('📦', 'Giacenza materie prime', 'MMBE', L.tabella(['Materiale', 'Giacenza›', 'Standard›', 'Valore a standard›'], roh().map(function (x) { var m = S().materiali[x[0]]; return [x[0], n0(S().giacenze[x[0]]) + ' ' + m.um, eur(m.std), eur(S().giacenze[x[0]] * m.std)]; }))) + L.scheda('↩️', 'Annullamento prelievo di produzione', 'MIGO · 262', L.modulo('st262', [['evento', 'Documento materiale 261 da stornare', 'select', '', ev262], ['data', 'Data dello storno', 'date']], [['st262', 'Storna prelievo 262', 'rosso']]) + '<p class="lab-nota">Seleziona il documento esatto (numero, ordine, materiale e quantità). Lo storno ripristina la giacenza e inverte la scrittura; poi torna in PP → Prelievo e registra sull’ordine corretto. Non azzerare l’esercizio.</p>') + elenco();
      radice.insertAdjacentHTML('beforeend', L.scheda('↩️', 'Reso al fornitore: verifica preliminare', 'MIGO 122 · anteprima non dispositiva', L.modulo('ar122', [['ordine', 'Ordine di acquisto', 'select', '', U.lista(S().acquisti.filter(function(o){return o.categoria !== 'L' && (o.entrate || []).length;}), etich, '— nessun ricevimento —')], ['doc', 'Numero documento materiale 101 originale', 'text'], ['qta', 'Quantità da rendere', 'num'], ['motivo', 'Motivo del reso', 'text'], ['data', 'Data prevista', 'date']], [['ar122', 'Verifica reso (solo anteprima)', 'sec'], ['pr122', 'Prepara picking reso 122'], ['or161','Crea ordine di reso 161']]) + '<p class="lab-nota">Questa verifica non autorizza il prelievo e non registra alcun movimento. Occorre verificare disponibilità fisica del lotto, eventuali riserve e fatture prima della spedizione.</p>'));
      L.collega(radice, 'ar122', {ar122: function(v) {
        var a = MM.anteprimaReso(v);
        return '<p class="lab-nota"><b>Anteprima non dispositiva:</b> ordine ' + e(a.ordine) + ' · documento ' + e(a.documento) + ' · lotto ' + e(a.lotto || '—') + ' · quantità ' + n0(a.qta) + ' · valore standard € ' + eur(a.valoreStd) + ' · valore ordine € ' + eur(a.valoreOrdine) + ' · differenza € ' + eur(a.differenza) + '. ' + (a.verificaFattura ? 'Verificare fatture e nota di credito.' : 'Verificare saldo WE/RE.') + ' Nessuna registrazione eseguita.</p>';
      }, pr122: MM.preparaReso, or161: MM.ordineReso}, rendi);
      var ordiniReso=S().ordiniResoFornitore||[];
      radice.insertAdjacentHTML('beforeend',L.scheda('📋','Ordini di reso fornitore','161',L.modulo('pr161',[['ordineReso','Ordine di reso aperto','select','',[['','— seleziona —']].concat(ordiniReso.filter(function(x){return x.stato==='aperto';}).map(function(x){return [x.numero,x.numero+' · '+x.materiale+' · '+n0(x.qta)];}))],['data','Data picking','date']],[['pr161','Prepara picking ordine di reso']])+L.tabella(['Ordine reso','Ordine originale','Documento 101','Lotto','Quantità','Stato'],ordiniReso.map(function(x){return [e(x.numero),e(x.ordine),e(x.documento),e(x.lotto||''),n0(x.qta),e(x.stato)];}),'Nessun ordine di reso.')));
      L.collega(radice,'pr161',{pr161:MM.preparaReso},rendi);
      var resi=S().resiFornitore||[];
      radice.insertAdjacentHTML('beforeend', L.scheda('📄','DDT di reso al fornitore','Preparazione spedizione',L.modulo('dr122',[['reso','Reso','select','',[['','— seleziona —']].concat(resi.filter(function(x){return x.stato==='prelievo';}).map(function(x){return [x.riferimento,x.riferimento+' · '+x.materiale+' · '+n0(x.qta)];}))],['ddt','Numero DDT di reso','text'],['data','Data DDT','date']],[['dr122','Registra DDT di reso']])+'<p class="lab-nota">Prima conferma tutti i compiti RF. Il DDT non scarica ancora la giacenza.</p>')+L.scheda('📋','Registro resi fornitori','MM / WMS',L.tabella(['Reso','Ordine','Doc. 101','Lotto','Quantità','Compiti RF','DDT','Stato'],resi.map(function(x){return [e(x.riferimento),e(x.ordine),e(x.documento),e(x.lotto||''),n0(x.qta),e((x.compiti||[]).join(', ')),e(x.ddt||'—'),e(x.stato)];}),'Nessun reso.')));
      radice.insertAdjacentHTML('beforeend',L.scheda('🚚','Uscita merci reso fornitore','MIGO 122 / 161 · reso fornitore',L.modulo('ur122',[['reso','Reso con DDT','select','',[['','— seleziona —']].concat(resi.filter(function(x){return x.stato==='ddt';}).map(function(x){return [x.riferimento,x.riferimento+' · '+(x.movimento||'122')+' · DDT '+x.ddt];}))],['data','Data uscita','date']],[['ur122','Registra uscita 122 / 161','rosso']])+'<p class="lab-nota">Scarica solo dopo la partenza effettiva. Sono ammessi ordini non fatturati oppure integralmente fatturati con una sola fattura; in quest’ultimo caso registra poi la nota di credito in MIRO. Il movimento riduce IM e WMS e inverte la quota WE/RE del ricevimento.</p>'));
      radice.insertAdjacentHTML('beforeend',L.scheda('↩️','Storno uscita reso fornitore','MIGO 123 / 162',L.modulo('sr122',[['reso','Reso spedito da annullare','select','',[['','— seleziona —']].concat(resi.filter(function(x){return x.stato==='spedito'&&!x.notaCredito;}).map(function(x){return [x.riferimento,x.riferimento+' · documento '+x.docUscita];}))],['motivo','Motivo dello storno','text'],['data','Data storno','date']],[['sr122','Registra storno 123 / 162','rosso']])+'<p class="lab-nota">Annulla solo una spedizione errata con merce fisicamente rientrata. Conferma poi il nuovo putaway RF. Se esiste una nota di credito, lo storno è bloccato.</p>'));
      L.collega(radice,'sr122',{sr122:MM.stornoReso},rendi);
      L.collega(radice,'ur122',{ur122:MM.uscitaReso},rendi);
      radice.insertAdjacentHTML('beforeend',L.scheda('🖨️','Stampa DDT di reso','Documento didattico',L.modulo('stddt',[['reso','DDT registrato','select','',[['','— seleziona —']].concat(resi.filter(function(x){return !!x.ddt;}).map(function(x){return [x.riferimento,x.ddt+' · '+x.riferimento];}))]],[['stddt','Stampa DDT','sec']])));
      L.collega(radice,'stddt',{stddt:function(v){
        var x=resi.find(function(y){return y.riferimento===v.reso && y.ddt;});
        if(!x) throw Error('Seleziona un DDT registrato.');
        var w=window.open('','_blank');if(!w)throw Error('Consenti le finestre popup per stampare.');
        w.document.open();w.document.write('<!doctype html><html lang="it"><meta charset="utf-8"><title>DDT di reso</title><style>body{font:15px Arial;color:#111;background:white;margin:35px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:10px;text-align:left}h1{font-size:24px}@media print{button{display:none}}</style><h1>Documento di trasporto – Reso fornitore</h1><p>Ferro &amp; Transenne · simulazione didattica, non valido fiscalmente</p><p>DDT '+e(x.ddt)+' · Data '+e(x.dataDdt)+'</p><p>Destinatario (codice fornitore): '+e(x.fornitore)+'</p><p>Ordine '+e(x.ordine)+' · Ricevimento '+e(x.documento)+' · Reso '+e(x.riferimento)+'</p><table><thead><tr><th>Materiale</th><th>Lotto</th><th>Quantità</th></tr></thead><tbody><tr><td>'+e(x.materiale)+'</td><td>'+e(x.lotto)+'</td><td>'+n0(x.qta)+'</td></tr></tbody></table><p>Causale: '+e(x.motivo)+'</p><p>Stato: '+e(x.stato)+'</p><p>Firma consegnante ____________________ &nbsp; Firma destinatario ____________________</p></html>');w.document.close();w.focus();w.print();return '<p>DDT aperto per la stampa.</p>';
      }},rendi);
      L.collega(radice,'dr122',{dr122:MM.ddtReso},rendi);
      L.collega(radice, 'mi', {mi: MM.entrata}, rendi);
      L.collega(radice, 'st262', {st262: function (v) { var p = String(v.evento || '').split('|'); if (p.length !== 2 || !p[0] || !/^\d+$/.test(p[1])) throw Error('Seleziona il documento materiale 261.'); var o = window.PP4.ord(p[0]), x = o.eventi[+p[1]]; if (!x || x.tipo !== '261' || x.stornato) throw Error('Prelievo 261 non disponibile.'); return window.ST4.produzione({ordine: p[0], evento: p[1], data: v.data}); }}, rendi);
    },
    fatture: function () {
      var daF = S().acquisti.filter(function (o) { return o.entrato > o.fatturato; });
      radice.innerHTML = U.avviso(S()) + L.scheda('🧾', 'Fattura fornitore', 'MIRO', L.modulo('mr', [['ordine', 'Con riferimento all\'ordine', 'select', '', U.lista(daF, etich, '— nessuna entrata da fatturare —')],
        ['rif', 'Numero fattura del fornitore', 'text'], ['qta', 'Quantità (vuoto = tutto l\'entrato)', 'num'], ['prezzo', 'Prezzo fatturato (vuoto = prezzo d\'ordine)', 'num'], ['accetta', 'Accetto la differenza di prezzo (solo se il fornitore ha davvero fatturato un prezzo diverso)', 'check'], ['data', 'Data', 'date']], [['mr', 'Registra fattura']]) +
        '<p class="lab-nota">D 22 WE/RE · D 14 IVA a credito / A 20 Fornitore. Se il prezzo fatturato è diverso da quello d\'ordine, la differenza va al conto 63 (e al Material Ledger).</p>') +
        L.scheda('📚', 'Fatture fornitore registrate', '', L.tabella(['Documento', 'Fattura', 'Data', 'Ordine', 'Fornitore', 'Imponibile›', 'IVA›', 'Totale›'], S().fattureFornitore.map(function (f) {
          return [f.numero, e(f.rif), fd(f.data), f.ordine, e(S().fornitori[f.fornitore].nome), eur(f.imponibile), eur(f.iva), eur(f.totale)]; }), 'Nessuna fattura.'));
      var resiNC=(S().resiFornitore||[]).filter(function(x){return x.stato==='spedito' && x.fatturaReso && !x.notaCredito;});
      radice.insertAdjacentHTML('beforeend',L.scheda('🧾','Nota di credito fornitore per reso','MIRO · accredito',L.modulo('nc122',[['reso','Reso spedito da accreditare','select','',[['','— seleziona —']].concat(resiNC.map(function(x){return [x.riferimento,x.riferimento+' · fattura '+x.fatturaReso+' · '+n0(x.qta)+' '+x.materiale];}))],['rif','Numero nota di credito del fornitore','text'],['data','Data registrazione','date']],[['nc122','Registra nota di credito']])+'<p class="lab-nota">Registra solo dopo aver ricevuto la nota di credito. Non genera un secondo scarico di magazzino. Flusso limitato agli ordini integralmente fatturati con una sola fattura.</p>')+L.scheda('📚','Note di credito per resi','Registro',L.tabella(['Reso','Fattura','Nota credito','Data','Imponibile›','IVA›','Totale›'],(S().resiFornitore||[]).filter(function(x){return x.notaCredito;}).map(function(x){var c=x.notaCredito;return [e(x.riferimento),e(x.fatturaReso),e(c.rif),fd(c.data),eur(c.imponibile),eur(c.iva),eur(L.r2(c.imponibile+c.iva))];}),'Nessuna nota di credito.')));
      L.collega(radice,'nc122',{nc122:MM.notaCreditoReso},rendi);
      L.collega(radice, 'mr', {mr: MM.fattura}, rendi);
    },
  };
  function rendi() { (PAGINE[C.pagina] || PAGINE.ordini)(); }
  rendi();
})();
