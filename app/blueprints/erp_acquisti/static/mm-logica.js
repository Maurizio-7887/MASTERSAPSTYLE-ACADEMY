/* SISTEMA INTEGRATO — MM acquisti: richiesta di offerta e confronto (ME41 · ME47 · ME49), ordine d'acquisto (ME21N), entrata merci (MIGO 101), fattura fornitore (MIRO).
   Il ferro è a prezzo standard (controllo prezzo S): l'entrata merci carica il magazzino a standard,
   il conto WE/RE (22) al prezzo dell'ordine e la differenza va sul conto differenze prezzo (63) — e nel Material Ledger.
   La fattura chiude il WE/RE; se il prezzo fatturato è diverso da quello dell'ordine, nasce un'altra differenza prezzo. */
window.MM4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2, IVA = 22;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var oda = function (n) { var o = S().acquisti.find(function (x) { return x.numero === String(n); }); if (!o) throw Error('Ordine d\'acquisto ' + n + ' inesistente.'); return o; };

  var P = function () { var s = S(); if (!s.rda) s.rda = []; if (!s.acqParam) s.acqParam = {soglia: 10000}; return s; };
  var rdaDi = function (n) { var r = P().rda.find(function (x) { return x.numero === String(n); }); if (!r) throw Error('Richiesta d\'acquisto ' + n + ' inesistente.'); return r; };
  // ME51N richiesta d'acquisto: chi ha bisogno del materiale lo chiede, non lo compra
  function richiesta(i) {
    var n = N(), data = n.data(i.data), mat = i.materiale || 'FERRO', m = n.materiale(mat); if (m.tipo !== 'ROH' && m.tipo !== 'HAWA') throw Error('Si richiedono solo materie prime (ROH) o merci (HAWA).');
    var q = L.num(i.qta, 'Quantità', 1), pz = i.prezzo == null || i.prezzo === '' ? m.std : L.num(i.prezzo, 'Prezzo stimato', 0.0001);
    var consegna = i.consegna ? n.data(i.consegna) : data;
    if (consegna < data) throw Error('La consegna prevista non può precedere la richiesta di acquisto.');
    var r = {numero: String(n.numero('rda')), data: data, materiale: mat, qta: q, prezzo: pz, valore: r2(q * pz), consegna: consegna, richiedente: String(i.richiedente || 'Produzione').trim(), motivo: String(i.motivo || '').trim(), stato: 'da approvare'};
    P().rda.push(r); n.salva();
    return '<p class="lab-nota">Richiesta d\'acquisto <b>' + r.numero + '</b> (ME51N): ' + L.n0(q) + ' ' + m.um + ' ' + mat + ' per il ' + L.fd(r.consegna) + ', valore stimato ' + L.eur(r.valore) + ' €. Ora serve l\'<b>approvazione</b> (ME54N): solo dopo il buyer può fare l\'ordine. Nessuna scrittura.</p>';
  }
  // ME54N approvazione (o rifiuto) della richiesta
  function approva(i) {
    var n = N(), r = rdaDi(i.rda), data = n.data(i.data || r.data); if (r.stato !== 'da approvare') throw Error('La richiesta ' + r.numero + ' è già ' + r.stato + '.');
    if (data < r.data) throw Error('L\'approvazione non può precedere la richiesta.');
    if (i.decisione === 'rifiuta') { r.stato = 'rifiutata'; r.decisione = {data: data, nota: String(i.nota || '')}; n.salva(); return '<p class="lab-nota">Richiesta ' + r.numero + ' <b>rifiutata</b>: non si può ordinare.</p>'; }
    r.stato = 'approvata'; r.decisione = {data: data, nota: String(i.nota || '')}; n.salva();
    return '<p class="lab-nota">Richiesta ' + r.numero + ' <b>approvata</b> (codice di rilascio 01): il buyer può creare l\'ordine d\'acquisto con riferimento alla richiesta.</p>';
  }
  // ME31K contratto quadro con il fornitore: di quantità (MK) o di valore (WK), prezzo e periodo; gli ordini di richiamo lo consumano
  var KA = function () { var s = P(); if (!s.contrattiAcq) s.contrattiAcq = []; if (s.numeri.contrattoAcq == null) s.numeri.contrattoAcq = 4600000000; return s; };
  var kDi = function (n) { var k = KA().contrattiAcq.find(function (x) { return x.numero === String(n); }); if (!k) throw Error('Contratto ' + n + ' inesistente.'); return k; };
  function contratto(i) {
    var n = N(), s = KA(), inizio = n.data(i.inizio), fine = L.dataOk(i.fine), f = i.fornitore || 'F100'; n.fornitore(f);
    if (fine <= inizio) throw Error('La fine del contratto deve venire dopo l’inizio.');
    var mat = i.materiale || 'FERRO', m = n.materiale(mat); if (m.tipo !== 'ROH' && m.tipo !== 'HAWA') throw Error('Il contratto d’acquisto riguarda materie prime o merci: ' + mat + ' si produce.');
    var tipo = i.tipo === 'WK' ? 'WK' : 'MK', prezzo = L.num(i.prezzo, 'Prezzo concordato', 0.0001);
    var obiettivo = L.num(i.obiettivo, tipo === 'MK' ? 'Quantità obiettivo' : 'Valore obiettivo €', 1);
    var k = {numero: String(n.numero('contrattoAcq')), tipo: tipo, fornitore: f, materiale: mat, prezzo: prezzo, inizio: inizio, fine: fine, richiamato: 0, valoreRichiamato: 0, ordini: []};
    if (tipo === 'MK') k.qta = obiettivo; else k.valore = obiettivo;
    s.contrattiAcq.push(k); n.salva();
    return '<p class="lab-nota">Contratto quadro <b>' + k.numero + '</b> (' + (tipo === 'MK' ? 'MK · di quantità: ' + L.n0(k.qta) + ' ' + m.um : 'WK · di valore: ' + L.eur(k.valore) + ' €') + ') con ' + n.fornitore(f).nome +
      ' per ' + mat + ' a ' + L.eur(prezzo) + ' €/' + m.um + ', dal ' + L.fd(inizio) + ' al ' + L.fd(fine) + '. Nessuna scrittura e nessuna merce: è l’accordo. La merce arriva con gli <b>ordini di richiamo</b> (ME21N con riferimento al contratto).</p>';
  }
  function residuo(k) { return k.tipo === 'MK' ? r2(k.qta - k.richiamato) : r2(k.valore - k.valoreRichiamato); }
  // ── CONTO LAVORO (subappalto, tipo posizione L): il terzista lavora per noi con i nostri componenti ──
  //   ME21N tipo L: materiale da produrre, prezzo = solo la lavorazione · 541 invio dei componenti (resta stock nostro, presso il fornitore)
  //   MIGO 101: entrata del prodotto a standard (BSX) contro WE/RE della lavorazione (WRX) e il consumo 543 dei componenti (GBB-VBO), differenza su PRD
  var CL = function () { var s = S(); if (!s.contoLavoro) s.contoLavoro = {stock: {}, invii: []}; return s.contoLavoro; };
  var compDi = function (mat) { var M = window.MRP4; if (M && M.componente) return M.componente(mat); var m = S().materiali[mat] || {}; return m.comp || (m.ferro ? {mat: 'FERRO', q: m.ferro} : null); };
  function ordineLavoro(i) {
    var n = N(), data = n.data(i.data), f = i.fornitore || 'F700'; n.fornitore(f);
    var mat = i.materiale, m = n.materiale(mat); if (m.tipo !== 'FERT' && m.tipo !== 'HALB') throw Error('In conto lavoro si fa fare al terzista ciò che di solito produciamo noi (finito o semilavorato): ' + mat + ' è un ' + m.tipo + ' e si compra con un ordine normale.');
    var c = compDi(mat); if (!c) throw Error(mat + ' non ha un componente in distinta: non c’è niente da mandare al terzista.');
    var q = L.num(i.qta, 'Quantità da produrre', 1), p = L.num(i.prezzo, 'Prezzo della lavorazione €/pz', 0.0001);
    var cons = i.consegna ? n.data(i.consegna) : null;
    if (cons && cons < data) throw Error('La data di consegna prevista non può precedere la data dell’ordine.');
    var o = {numero: n.numero('acquisto'), categoria: 'L', fornitore: f, materiale: mat, qta: q, prezzo: p, data: data, entrato: 0, fatturato: 0, valoreEntrato: 0, componente: {mat: c.mat, q: c.q}, inviato: 0, consumato: 0};
    if (cons) o.consegna = cons;
    var soglia = P().acqParam.soglia, val = r2(q * p); if (soglia && val > soglia) o.rilascio = {stato: 'bloccato', soglia: soglia};
    S().acquisti.push(o); n.salva();
    return '<p class="lab-nota">Ordine di conto lavoro <b>' + o.numero + '</b> (tipo posizione <b>L</b>) a ' + n.fornitore(f).nome + ': ' + L.n0(q) + ' pz ' + mat + ' a ' + L.eur(p) + ' €/pz di sola lavorazione. ' +
      'Componenti da mandargli: ' + L.n0(r2(c.q * q)) + ' ' + n.materiale(c.mat).um + ' di ' + c.mat + ' (' + L.n0(c.q) + ' per pezzo, dalla distinta). Nessuna scrittura: si registra all’entrata del prodotto.</p>' +
      (o.rilascio ? '<p class="lab-nota">🔒 Valore oltre la soglia di ' + L.eur(soglia) + ' €: l’ordine va rilasciato (ME29N) prima di mandare i componenti.</p>' : '');
  }
  function invioTerzista(i) {
    var n = N(), o = oda(i.ordine), data = n.data(i.data); if (o.categoria !== 'L') throw Error('L’ordine ' + o.numero + ' non è di conto lavoro: con il 541 si mandano i componenti solo per un ordine di tipo L.');
    if (o.rilascio && o.rilascio.stato !== 'rilasciato') throw Error('Ordine ' + o.numero + ' ancora bloccato dalla strategia di rilascio: prima ME29N.');
    if (data < o.data) throw Error('L’invio non può precedere l’ordine.');
    var c = o.componente, um = n.materiale(c.mat).um, serve = r2(c.q * (o.qta - o.entrato) - (o.inviato - o.consumato)), kg = i.qta == null || i.qta === '' ? Math.max(0, serve) : L.num(i.qta, 'Quantità da inviare', 0.001);
    if (kg <= 1e-9) throw Error('Il terzista ha già tutti i componenti che servono per questo ordine.');
    var libera = r2((S().giacenze[c.mat] || 0) - n.pressoTerzi(c.mat) - ((S().bloccato || {})[c.mat] || 0));
    if (kg > libera + 1e-9) throw Error('Nello stabilimento ci sono solo ' + L.n0(libera) + ' ' + um + ' di ' + c.mat + ' liberi da mandare (' + L.n0(n.pressoTerzi(c.mat)) + ' sono già presso terzisti).');
    if ((S().monthlyClosings || {})[String(data).slice(0, 7)]) throw Error('Movimento MM bloccato: il mese è chiuso. Riaprilo nel cockpit mensile.');
    if (window.WM4 && window.WM4.attivo(data)) window.WM4.inviaTerzista(c.mat, kg, o.fornitore, o.numero, data);
    var cl = CL(); (cl.stock[o.fornitore] = cl.stock[o.fornitore] || {})[c.mat] = r2(((cl.stock[o.fornitore] || {})[c.mat] || 0) + kg);
    var doc = n.numero('materiale'); cl.invii.push({doc: doc, data: data, ordine: o.numero, fornitore: o.fornitore, mat: c.mat, qta: kg});
    o.inviato = r2(o.inviato + kg);
    S().movimenti.push({data: data, mat: c.mat, qta: 0, tipo: '541', rif: o.numero, lotti: [], terzista: o.fornitore, qtaTerzi: kg});
    n.salva();
    return '<p class="lab-nota">MIGO <b>541</b> doc. ' + doc + ': ' + L.n0(kg) + ' ' + um + ' di ' + c.mat + ' mandati a ' + n.fornitore(o.fornitore).nome + ' per l’ordine ' + o.numero + '. ' +
      '<b>Nessuna scrittura</b>: il materiale resta nostro e valorizzato nel conto ' + n.contoMag(c.mat) + ', cambia solo il luogo (stock presso fornitore). Non si può più prelevare o vendere dallo stabilimento.' +
      (window.WM4 && window.WM4.attivo(data) ? ' Nel WMS è uscito dalle ubicazioni ed è nell’ubicazione TERZI-' + o.fornitore + '.' : '') + '</p>';
  }
  function entrataLavoro(i, o) {
    var n = N(), data = n.data(i.data), q = L.num(i.qta == null || i.qta === '' ? o.qta - o.entrato : i.qta, 'Quantità', 1), c = o.componente;
    if (data < o.data) throw Error('Entrata anteriore all\'ordine.');
    if (o.rilascio && o.rilascio.stato !== 'rilasciato') throw Error('Ordine ' + o.numero + ' bloccato dalla strategia di rilascio: prima ME29N.');
    if (q > o.qta - o.entrato + 1e-9) throw Error('Restano da ricevere ' + L.n0(o.qta - o.entrato) + ' pz.');
    var kg = r2(c.q * q), presso = n.pressoTerzi(c.mat, o.fornitore), um = n.materiale(c.mat).um;
    if (kg > presso + 1e-9) throw Error('Per ' + L.n0(q) + ' pz il terzista consuma ' + L.n0(kg) + ' ' + um + ' di ' + c.mat + ', ma presso di lui ce ne sono ' + L.n0(presso) + ': prima mandagli i componenti con il 541.');
    var m = n.materiale(o.materiale), std = r2(q * m.std), fee = r2(q * o.prezzo), vComp = r2(kg * n.materiale(c.mat).std), pd = r2(fee + vComp - std);
    var righe = [{conto: n.contoMag(o.materiale), dareAvere: 'DARE', importo: std, testo: 'BSX ' + o.materiale + ' a standard ' + L.eur(m.std)},
      {conto: '22', dareAvere: 'AVERE', importo: fee, partner: o.fornitore, testo: 'WRX lavorazione del terzista'},
      {conto: '70', dareAvere: 'AVERE', importo: vComp, testo: 'GBB-VBO valore dei componenti nel prodotto'},
      {conto: '70', dareAvere: 'DARE', importo: vComp, testo: 'GBB-VBO consumo 543 dallo stock presso fornitore'},
      {conto: n.contoMag(c.mat), dareAvere: 'AVERE', importo: vComp, testo: 'BSX 543 ' + L.n0(kg) + ' ' + um + ' ' + c.mat}];
    if (Math.abs(pd) > 0.004) righe.push({conto: '63', dareAvere: pd > 0 ? 'DARE' : 'AVERE', importo: Math.abs(pd), testo: 'PRD lavorazione + componenti rispetto allo standard'});
    n.validaPost({data: data, tipo: 'ENTRATA_ACQUISTO', righe: righe});
    var qm=window.QM4&&window.QM4.pianoEntrata?window.QM4.pianoEntrata(o.materiale,'01',data,q):null,prima=JSON.parse(JSON.stringify(S()));
    try{
    var doc = n.numero('materiale');
    var lotti=window.WM4&&window.WM4.attivo(data)?window.WM4.consumaTerzista(c.mat,kg,o.fornitore,data):[];
    var mc = n.movimento(c.mat, -kg, data, '543', o.numero,{lotti});
    var cl = CL(); cl.stock[o.fornitore][c.mat] = r2(cl.stock[o.fornitore][c.mat] - kg); o.consumato = r2(o.consumato + kg);
    var mv = n.movimento(o.materiale, q, data, '101', o.numero, {fornitore: o.fornitore});
    var qmId=qm?window.QM4.riceviOperativo(qm,mv,doc,o.fornitore,0):null;
    if (!qm&&window.WM4 && window.WM4.attivo(data)) window.WM4.entrata(o.materiale, q, data, doc, '101 conto lavoro',mv.lotti[0].lotto);
    o.entrato = r2(o.entrato + q); o.valoreEntrato = r2(o.valoreEntrato + fee);
    (o.entrate = o.entrate || []).push({doc: doc, qta: q, data: data, valoreStd: std, valoreOrdine: fee, pd: pd, lotto: mv.lotti[0].lotto, componenti: kg, valoreComponenti: vComp,...(qmId?{qm:qmId}:{})});
    var r = n.post({data: data, tipo: 'ENTRATA_ACQUISTO', rif: doc, descrizione: 'MIGO 101 doc. ' + doc + ' — conto lavoro: ' + L.n0(q) + ' pz ' + o.materiale + ' da ' + n.fornitore(o.fornitore).nome + ' (ordine ' + o.numero + '), consumo 543 di ' + L.n0(kg) + ' ' + um + ' ' + c.mat, righe: righe});
    if (Math.abs(pd) > 0.004) S().mlPD.push({data: data, mat: o.materiale, pd: pd, tipo: 'acquisto', rif: doc, qta: q});
    n.salva(); return r;
    }catch(err){var st=S();Object.keys(st).forEach(k=>delete st[k]);Object.assign(st,prima);throw err;}
  }
  function ordine(i) {
    if (i.categoria === 'L') return ordineLavoro(i);
    var n = N(), data = n.data(i.data), r = i.rda ? rdaDi(i.rda) : null, k = i.contratto ? kDi(i.contratto) : null;
    if (k) {
      if (data < k.inizio || data > k.fine) throw Error('L’ordine di richiamo del ' + L.fd(data) + ' è fuori dal periodo del contratto ' + k.numero + ' (' + L.fd(k.inizio) + ' – ' + L.fd(k.fine) + ').');
      if (r && r.materiale !== k.materiale) throw Error('La richiesta ' + r.numero + ' è per ' + r.materiale + ', il contratto ' + k.numero + ' per ' + k.materiale + '.');
      i = Object.assign({}, i, {fornitore: k.fornitore, materiale: k.materiale, prezzo: k.prezzo});
      var qk = L.num(i.qta == null || i.qta === '' ? (r ? r.qta : i.qta) : i.qta, 'Quantità', 1), vk = r2(qk * k.prezzo), res = residuo(k);
      if ((k.tipo === 'MK' ? qk : vk) > res + 1e-9) throw Error('Sul contratto ' + k.numero + ' restano ' + (k.tipo === 'MK' ? L.n0(res) + ' ' + n.materiale(k.materiale).um : L.eur(res) + ' €') + ': il richiamo di ' + (k.tipo === 'MK' ? L.n0(qk) : L.eur(vk) + ' €') + ' lo supera. Fai un nuovo contratto o un ordine normale.');
    }
    if (r) { if (r.stato !== 'approvata') throw Error('La richiesta ' + r.numero + ' è «' + r.stato + '»: si ordina solo una richiesta approvata (ME54N).'); if (data < r.decisione.data) throw Error('L\'ordine non può precedere l\'approvazione.'); }
    var f = i.fornitore || 'F100'; n.fornitore(f);
    var mat = r ? r.materiale : (i.materiale || 'FERRO'), m = n.materiale(mat); if (m.tipo !== 'ROH' && m.tipo !== 'HAWA') throw Error('Si acquistano solo materie prime (ROH) o merci da rivendere (HAWA): ' + mat + ' si produce.');
    var q = L.num(i.qta == null || i.qta === '' ? (r ? r.qta : i.qta) : i.qta, 'Quantità', 1), p = L.num(i.prezzo, 'Prezzo netto', 0.0001);
    var cons = i.consegna ? n.data(i.consegna) : null;
    if (cons && cons < data) throw Error('La data di consegna prevista non può precedere la data dell’ordine.');
    var o = {numero: n.numero('acquisto'), fornitore: f, materiale: mat, qta: q, prezzo: p, data: data, entrato: 0, fatturato: 0, valoreEntrato: 0};
    if (r) { o.rda = r.numero; r.stato = 'ordinata'; r.ordine = o.numero; }
    if (k) { o.contratto = k.numero; k.richiamato = r2(k.richiamato + q); k.valoreRichiamato = r2(k.valoreRichiamato + r2(q * p)); k.ordini.push(o.numero); }
    if (cons) o.consegna = cons;   // serve all’arretrato e al controllo di disponibilità
    var soglia = P().acqParam.soglia, val = r2(q * p);
    if (soglia && val > soglia) o.rilascio = {stato: 'bloccato', soglia: soglia};
    S().acquisti.push(o); n.salva();
    return '<p class="lab-nota">Ordine d\'acquisto <b>' + o.numero + '</b>' + (r ? ' (da richiesta ' + r.numero + ')' : '') + ': ' + L.n0(q) + ' ' + m.um + ' ' + mat + ' a ' + L.eur(p) + ' €/' + m.um + ' (valore ' + L.eur(val) + ' €). Il costo standard del ' + mat + ' è ' + L.eur(m.std) + ': all\'entrata merci la differenza andrà sul conto 63. Nessuna scrittura: è un impegno.</p>' +
      (o.consegna ? '<p class="lab-nota">Consegna prevista il ' + L.fd(o.consegna) + ': se la merce non arriva entro quella data l’ordine diventa rosso in Magazzino → Arretrato e scadenze.</p>' : '') +
      (o.rilascio ? '<p class="lab-nota">🔒 Valore oltre la soglia di ' + L.eur(soglia) + ' €: l\'ordine è <b>bloccato</b> dalla strategia di rilascio. Non si invia al fornitore e non riceve merce finché il responsabile acquisti non lo rilascia (ME29N).</p>' : '');
  }
  // ── OBYC: determinazione automatica dei conti. Chiave di transazione × classe di valorizzazione → conto, come la usano i movimenti del simulatore ──
  var CLASSI = {ROH: {classe: '3000', nome: 'materie prime'}, HALB: {classe: '7900', nome: 'semilavorati'}, FERT: {classe: '7920', nome: 'prodotti finiti'}, HAWA: {classe: '3100', nome: 'merci'}};
  var CHIAVI = [
    ['BSX', '', 'Variazione del magazzino (inventory posting)', {ROH: '12', HALB: '07', FERT: '13', HAWA: '13'}, 'ogni movimento che carica o scarica il magazzino valorizzato'],
    ['WRX', '', 'Entrate merci / fatture da ricevere (WE/RE)', {'*': '22'}, 'MIGO 101 da ordine: avere al prezzo d’ordine; MIRO lo chiude in dare'],
    ['PRD', '', 'Differenze prezzo', {'*': '63'}, 'materiale a prezzo standard: differenza fra prezzo d’ordine (o di fattura) e standard'],
    ['GBB', 'VBR', 'Contropartita: consumo per ordine di produzione', {ROH: '70', HALB: '71'}, '261 prelievo per l’ordine di produzione'],
    ['GBB', 'VBO', 'Contropartita: consumo dallo stock presso fornitore (conto lavoro)', {ROH: '70', HALB: '71'}, '543 consumo dei componenti all’entrata del prodotto dal terzista'],
    ['GBB', 'AUF', 'Contropartita: entrata da ordine di produzione', {HALB: '73', FERT: '73'}, '101 versamento dell’ordine a magazzino'],
    ['GBB', 'VAX', 'Contropartita: uscita merci per vendita (costo del venduto)', {FERT: '41', HAWA: '41'}, '601 uscita merci della consegna'],
    ['GBB', 'INV', 'Contropartita: differenze inventariali', {'*': '65'}, '701/702 differenze da inventario fisico'],
    ['GBB', 'VNG', 'Contropartita: rottamazione', {'*': '69'}, '551 rottamazione o merce danneggiata']];
  var contoDi = function (ch, tipo) { return ch[3][tipo] || ch[3]['*'] || ''; };
  function obyc() {
    return CHIAVI.map(function (ch) { return {chiave: ch[0], modif: ch[1], descr: ch[2], uso: ch[4], conti: Object.keys(CLASSI).map(function (t) { return {tipo: t, classe: CLASSI[t].classe, conto: contoDi(ch, t)}; })}; });
  }
  // conto → chiave, per leggere con OBYC le registrazioni già fatte
  function chiaveDelConto(conto) {
    var c = String(conto);
    if (['12', '07', '13'].indexOf(c) >= 0) return 'BSX';
    var m = {'22': 'WRX', '63': 'PRD', '70': 'GBB-VBR', '71': 'GBB-VBR', '73': 'GBB-AUF', '41': 'GBB-VAX', '65': 'GBB-INV', '69': 'GBB-VNG', '20': 'fornitore (partita)', '14': 'VST · IVA (OB40, non OBYC)', '72': 'CO · attività', '75': 'CO · attività'};
    return m[c] || '';
  }
  // simulazione della scrittura di un movimento, con i conti e i valori che userebbe il simulatore (nessuna registrazione)
  function simula(i) {
    var n = N(), mat = i.materiale, m = n.materiale(mat), t = m.tipo, q = L.num(i.qta, 'Quantità', 0.001), std = r2(q * m.std), bsx = contoDi(CHIAVI[0], t), mv = i.movimento, righe = [];
    var riga = function (k, conto, da, imp, testo) { righe.push({chiave: k, conto: conto, nome: ((S().pianoDeiConti || []).find(function (c) { return c.codice === conto; }) || {}).nome || conto, dareAvere: da, importo: r2(imp), testo: testo}); };
    if (mv === '101A') {
      if (t !== 'ROH' && t !== 'HAWA') throw Error('Il 101 da ordine d’acquisto riguarda materiali acquistati: ' + mat + ' si produce (prova il 101 da produzione).');
      var p = L.num(i.prezzo, 'Prezzo d’ordine', 0.0001), ord = r2(q * p);
      riga('BSX', bsx, 'DARE', std, 'magazzino a standard ' + L.eur(m.std)); if (Math.abs(ord - std) > 0.004) riga('PRD', '63', ord > std ? 'DARE' : 'AVERE', Math.abs(ord - std), 'differenza prezzo'); riga('WRX', '22', 'AVERE', ord, 'WE/RE al prezzo d’ordine');
    } else if (mv === 'MIRO') {
      var po = L.num(i.prezzo, 'Prezzo d’ordine', 0.0001), pf = i.prezzoFattura === '' || i.prezzoFattura == null ? po : L.num(i.prezzoFattura, 'Prezzo in fattura', 0.0001), wer = r2(q * po), imp = r2(q * pf), iva = r2(imp * IVA / 100);
      riga('WRX', '22', 'DARE', wer, 'chiude il WE/RE'); if (Math.abs(imp - wer) > 0.004) riga('PRD', '63', imp > wer ? 'DARE' : 'AVERE', Math.abs(imp - wer), 'differenza prezzo in fattura'); riga('VST', '14', 'DARE', iva, 'IVA a credito (da OB40, non da OBYC)'); riga('fornitore', '20', 'AVERE', r2(imp + iva), 'debito verso il fornitore');
    } else if (mv === '261') {
      var vbr = contoDi(CHIAVI[3], t); if (!vbr) throw Error('Il 261 preleva componenti (materie prime o semilavorati): ' + mat + ' è un ' + t + '.');
      riga('GBB-VBR', vbr, 'DARE', std, 'consumo per l’ordine'); riga('BSX', bsx, 'AVERE', std, 'scarico del magazzino');
    } else if (mv === '101P') {
      if (t !== 'FERT' && t !== 'HALB') throw Error('Il 101 da produzione carica ciò che si produce: ' + mat + ' si acquista.');
      riga('BSX', bsx, 'DARE', std, 'carico a standard'); riga('GBB-AUF', '73', 'AVERE', std, 'accredito dell’ordine di produzione');
    } else if (mv === '101L') {
      if (t !== 'FERT' && t !== 'HALB') throw Error('Il conto lavoro riguarda ciò che il terzista produce per noi: ' + mat + ' si acquista.');
      var c = compDi(mat); if (!c) throw Error(mat + ' non ha componenti in distinta.');
      var fee = r2(q * L.num(i.prezzo, 'Prezzo della lavorazione €/pz', 0.0001)), kgc = r2(c.q * q), vc = r2(kgc * n.materiale(c.mat).std), diff = r2(fee + vc - std), bc = n.contoMag(c.mat);
      riga('BSX', bsx, 'DARE', std, 'prodotto a standard'); riga('WRX', '22', 'AVERE', fee, 'lavorazione del terzista'); riga('GBB-VBO', '70', 'AVERE', vc, 'valore dei componenti nel prodotto');
      riga('GBB-VBO', '70', 'DARE', vc, '543 consumo dallo stock presso fornitore'); riga('BSX', bc, 'AVERE', vc, '543 ' + L.n0(kgc) + ' ' + c.mat);
      if (Math.abs(diff) > 0.004) riga('PRD', '63', diff > 0 ? 'DARE' : 'AVERE', Math.abs(diff), 'lavorazione + componenti rispetto allo standard');
    } else if (mv === '601') {
      if (t !== 'FERT' && t !== 'HAWA') throw Error('Il 601 scarica ciò che si vende: ' + mat + ' non si vende.');
      riga('GBB-VAX', '41', 'DARE', std, 'costo del venduto a standard'); riga('BSX', bsx, 'AVERE', std, 'scarico del magazzino');
    } else if (mv === '551') { riga('GBB-VNG', '69', 'DARE', std, 'rottamazione'); riga('BSX', bsx, 'AVERE', std, 'scarico del magazzino'); }
    else if (mv === '701') { riga('BSX', bsx, 'DARE', std, 'eccedenza inventariale'); riga('GBB-INV', '65', 'AVERE', std, 'differenza inventariale'); }
    else if (mv === '702') { riga('GBB-INV', '65', 'DARE', std, 'ammanco inventariale'); riga('BSX', bsx, 'AVERE', std, 'scarico del magazzino'); }
    else throw Error('Scegli il movimento da simulare.');
    return {materiale: mat, tipo: t, classe: (CLASSI[t] || {}).classe, righe: righe};
  }

  // ME29N rilascio dell'ordine d'acquisto sopra soglia
  function rilascia(i) {
    var n = N(), o = oda(i.ordine); if (!o.rilascio || o.rilascio.stato !== 'bloccato') throw Error('L\'ordine ' + o.numero + ' non è in attesa di rilascio.');
    var data = n.data(i.data || o.data); if (data < o.data) throw Error('Il rilascio non può precedere l\'ordine.');
    if (i.decisione === 'rifiuta') { o.rilascio.stato = 'rifiutato'; o.rilascio.data = data; n.salva(); return '<p class="lab-nota">Ordine ' + o.numero + ' <b>non rilasciato</b>: resta bloccato e non si invia.</p>'; }
    o.rilascio.stato = 'rilasciato'; o.rilascio.data = data; n.salva();
    return '<p class="lab-nota">Ordine ' + o.numero + ' <b>rilasciato</b> (ME29N, codice AC): ora si invia al fornitore e può ricevere la merce.</p>';
  }
  // Conferma d'ordine del fornitore (negli ERP enterprise: conferma AB, controllo conferme): l'ordine è un'offerta nostra finché il fornitore non risponde.
  // Si registra la conferma tornata (riferimento, data, consegna e prezzo confermati) e si segnalano gli scostamenti da ciò che abbiamo ordinato.
  function confermaFornitore(i) {
    var n = N(), o = oda(i.ordine), data = n.data(i.data), rif = String(i.rif || '').trim();
    if (o.rilascio && o.rilascio.stato !== 'rilasciato') throw Error('Ordine ' + o.numero + ' bloccato dalla strategia di rilascio: non è stato inviato al fornitore, quindi non può essere confermato.');
    if (data < o.data) throw Error('La conferma del fornitore non può precedere l\'ordine (' + L.fd(o.data) + ').');
    if (!rif) throw Error('Scrivi il riferimento della conferma d\'ordine che il fornitore ci ha rispedito (numero o data del suo documento).');
    if (o.conferma && o.conferma.stato !== 'revocata') throw Error('La conferma dell\'ordine ' + o.numero + ' è già registrata (' + o.conferma.rif + '). Se il fornitore ne manda una nuova, prima revoca quella vecchia.');
    var prezzo = i.prezzo == null || i.prezzo === '' ? o.prezzo : L.num(i.prezzo, 'Prezzo confermato', 0.0001), qta = i.qta == null || i.qta === '' ? o.qta : L.num(i.qta, 'Quantità confermata', 0.001);
    var cons = i.consegna ? n.data(i.consegna) : (o.consegna || ''), scost = [];
    if (cons && cons < o.data) throw Error('La consegna confermata non può precedere l\'ordine.');
    if (Math.abs(prezzo - o.prezzo) > 0.00005) scost.push('prezzo confermato ' + L.eur(prezzo) + ' invece di ' + L.eur(o.prezzo));
    if (Math.abs(qta - o.qta) > 0.0005) scost.push('quantità confermata ' + L.n0(qta) + ' invece di ' + L.n0(o.qta));
    if (o.consegna && cons && cons > o.consegna) scost.push('consegna confermata il ' + L.fd(cons) + ', dopo quella richiesta del ' + L.fd(o.consegna));
    o.conferma = {stato: scost.length ? 'con scostamenti' : 'conforme', rif: rif, data: data, prezzo: prezzo, qta: qta, consegna: cons, scostamenti: scost};
    n.salva();
    return '<p class="lab-nota">Conferma del fornitore registrata sull\'ordine <b>' + o.numero + '</b> (rif. ' + rif + ', ' + L.fd(data) + '): ' + (scost.length ? '<b>⚠ con scostamenti</b> — ' + scost.join('; ') + '. Non è un accordo finché non lo accetti: o ottieni dal fornitore la conferma alle condizioni ordinate, o correggi l\'ordine con il suo consenso.' : '<b>✓ conforme</b> a quanto ordinato: prezzo, quantità e consegna coincidono. Ora l\'ordine è un impegno reciproco.') + '</p>';
  }
  function revocaConferma(i) {
    var n = N(), o = oda(i.ordine); if (!o.conferma || o.conferma.stato === 'revocata') throw Error('L\'ordine ' + o.numero + ' non ha una conferma da revocare.');
    o.conferma.stato = 'revocata'; n.salva(); return '<p class="lab-nota">Conferma dell\'ordine ' + o.numero + ' revocata: torna «in attesa di conferma».</p>';
  }
  var confermato = function (o) { return !!(o.conferma && o.conferma.stato !== 'revocata'); };
  function parametri(i) { var x = L.num(i.soglia, 'Soglia di rilascio', 0); P().acqParam.soglia = x; if (i.confermaObbligatoria === 'si' || i.confermaObbligatoria === 'no') P().acqParam.confermaObbligatoria = i.confermaObbligatoria === 'si'; N().salva(); return '<p class="lab-nota">Strategia di rilascio: gli ordini oltre ' + L.eur(x) + ' € vanno rilasciati dal responsabile acquisti.</p>'; }
  function entrata(i) {
    if (oda(i.ordine).categoria === 'L') {if(i.visita)throw Error('Visita Yard non prevista per il conto lavoro.');return entrataLavoro(i, oda(i.ordine));}
    var n = N(), o = oda(i.ordine), data = n.data(i.data), q = L.num(i.qta == null || i.qta === '' ? o.qta - o.entrato : i.qta, 'Quantità', 0.001);
    if (data < o.data) throw Error('Entrata anteriore all\'ordine.');
    if (o.rilascio && o.rilascio.stato !== 'rilasciato') throw Error('Ordine ' + o.numero + ' bloccato dalla strategia di rilascio (' + o.rilascio.stato + '): prima il rilascio ME29N.');
    if (P().acqParam.confermaObbligatoria && !confermato(o)) throw Error('Ordine ' + o.numero + ': il fornitore non ci ha ancora rispedito la conferma d\'ordine. Con il controllo conferme attivo non si riceve merce non confermata: registra prima la conferma del fornitore (ME2N → Conferma d\'ordine del fornitore).');
    if (q > o.qta - o.entrato + 1e-9) throw Error('Restano da ricevere ' + L.n0(o.qta - o.entrato) + ' ' + n.materiale(o.materiale).um + '.');
    var sqInfo=i.sqSostituzione?window.QM4.sqVerificaEntrata(i.sqSostituzione,o,data,q,i):null,sqRiserva=window.QM4?.sqRiservato?window.QM4.sqRiservato(o.numero):0;
    if(!sqInfo&&q>o.qta-o.entrato-sqRiserva+1e-9)throw Error('Quantità riservata alla sostituzione Supplier Quality: usa la pratica dedicata.');
    var m = n.materiale(o.materiale), std = r2(q * m.std), ord = r2(q * o.prezzo), pd = r2(ord - std);
    var dann = i.danneggiati == null || i.danneggiati === '' ? 0 : L.num(i.danneggiati, 'Quantità danneggiata', 0);
    if (dann > q + 1e-9) throw Error('La quantità danneggiata non può superare quella ricevuta.');
    var ddt = String(i.ddt || '').trim();
    if (dann > 0 && !(window.WM4 && window.WM4.attivo(data))) throw Error('L\'entrata in stock bloccato si usa con il magazzino W100 attivo.');
    var righe = [{conto: n.contoMag(o.materiale), dareAvere: 'DARE', importo: std, testo: 'a standard ' + L.eur(m.std)}, {conto: '63', dareAvere: 'DARE', importo: pd, testo: 'differenza prezzo ' + o.materiale},
              {conto: '22', dareAvere: 'AVERE', importo: ord, partner: o.fornitore, testo: 'WE/RE al prezzo d\'ordine'}];
    n.validaPost({data: data, tipo: 'ENTRATA_ACQUISTO', righe: righe});
    var yard=window.WM4&&window.WM4.verificaMigoYard?window.WM4.verificaMigoYard(i,o,q,data):null;
    if(i.visita&&!yard)throw Error('Visita Yard non disponibile.');
    var qm=sqInfo?sqInfo.piano:(window.QM4&&window.QM4.pianoEntrata?window.QM4.pianoEntrata(o.materiale,'01',data,q):null);
    var snapshot=JSON.parse(JSON.stringify(S()));
    try {
    var doc = n.numero('materiale');
    var mv = n.movimento(o.materiale, q, data, '101', o.numero, {lotto: i.lotto ? String(i.lotto).trim().toUpperCase() : '', fornitore: o.fornitore, colata: String(i.lotto || '').trim()});
    var qmId=qm?window.QM4.riceviOperativo(qm,mv,doc,o.fornitore,dann):null;
    if (!qm && window.WM4 && window.WM4.attivo(data)) { if (q - dann > 1e-9) window.WM4.entrata(o.materiale, r2(q - dann), data, doc, '101 acquisto', mv.lotti[0].lotto); if (dann > 0) window.WM4.entrataBloccata(o.materiale, dann, data, doc, String(i.danno || 'merce danneggiata al ricevimento'), mv.lotti[0].lotto); }
    o.entrato = r2(o.entrato + q); o.valoreEntrato = r2(o.valoreEntrato + ord);
    (o.entrate = o.entrate || []).push({doc: doc, qta: q, data: data, valoreStd: std, valoreOrdine: ord, pd: pd, lotto: mv.lotti[0].lotto, ddt: ddt, danneggiati: dann,...(qmId?{qm:qmId}:{}),...(sqInfo?{sqSostituzione:sqInfo.c.id,attesoSQ:sqInfo.c.atteso}:o.consegna?{attesoSQ:o.consegna}:{})});
    var r = n.post({data: data, tipo: 'ENTRATA_ACQUISTO', rif: doc, descrizione: 'MIGO 101 doc. ' + doc + ' — entrata ' + L.n0(q) + ' ' + m.um + ' ' + o.materiale + ' lotto ' + mv.lotti[0].lotto + ' da ordine ' + o.numero,
      righe: righe});
    if (Math.abs(pd) > 0.004) S().mlPD.push({data: data, mat: o.materiale, pd: pd, tipo: 'acquisto', rif: doc, qta: q});
    if(sqInfo)window.QM4.sqRegistraEntrata(sqInfo,qmId,doc,data);
    if(yard)window.WM4.registraMigoYard(yard,doc,q,dann);
    n.salva(); return r;
    } catch(err){var st=S();Object.keys(st).forEach(function(k){delete st[k];});Object.assign(st,snapshot);throw err;}
  }
  // Anteprima non dispositiva del reso 122: nessuna modifica a IM, WMS o FI.
  function anteprimaReso(i, opzioni) {
    var n = N(), o = oda(i.ordine), data = n.data(i.data);
    if (o.categoria === 'L') throw Error('Il conto lavoro richiede un flusso di reso dedicato.');
    var e = (o.entrate || []).find(function (x) { return String(x.doc) === String(i.doc || '').trim(); });
    if (!e) throw Error('Indica il documento originale di entrata 101 appartenente all’ordine.');
    if(e.qm&&!opzioni?.sq)throw Error('Ricevimento QM: apri un reso Supplier Quality dal lotto rifiutato, non un reso ordinario.');
    if (data < e.data) throw Error('Il reso non può precedere il ricevimento.');
    var motivo = String(i.motivo || '').trim();
    if (!motivo) throw Error('Indica il motivo del reso.');
    var q = L.num(i.qta, 'Quantità da rendere', 0.001), m = n.materiale(o.materiale);
    if (String(m.um).toLowerCase() === 'pz' && !Number.isInteger(q)) throw Error('Per i pezzi occorre una quantità intera.');
    if (q > e.qta || q > o.entrato || q > (S().giacenze[o.materiale] || 0)) throw Error('Quantità superiore al ricevimento o alla giacenza contabile.');
    var std = r2(q * m.std), ord = r2(q * o.prezzo);
    return {ordine:o.numero, documento:e.doc, lotto:e.lotto, materiale:o.materiale, fornitore:o.fornitore, data:data, qta:q, motivo:motivo, valoreStd:std, valoreOrdine:ord, differenza:r2(ord-std), verificaFattura:o.fatturato > 0, soloAnteprima:true};
  }
  function sqPrepara(c,l){
    var a=anteprimaReso({ordine:c.ordine,doc:c.documento,qta:c.qta,motivo:c.motivo,data:c.data},{sq:true}),reg=S().resiFornitore||[],o=oda(c.ordine);
    if(c.lotto!==l.numero||c.documento!==l.doc||a.materiale!==l.mat||a.fornitore!==c.fornitore||a.lotto!==l.lotto)throw Error('Pratica e ricevimento non coerenti.');
    var e=o.entrate.find(x=>String(x.doc)===String(a.documento)),impegnato=reg.filter(x=>x.ordine===a.ordine&&String(x.documento)===String(a.documento)&&!['stornato','annullato'].includes(x.stato)).reduce((z,x)=>z+x.qta,0);
    if(r2(impegnato+a.qta)>e.qta)throw Error('Quantità già impegnata in un altro reso del documento.');
    a.sq=c.id;a.qm=l.numero;a.movimento=c.movimento;a.riferimento='RF-'+String(reg.length+1);a.stato='prelievo';a.soloAnteprima=false;
    if(c.movimento==='161'){
      var ordini=S().ordiniResoFornitore||[];
      var or=Object.assign({},a,{numero:'OR-'+String(ordini.length+1),tipo:'161',reso:a.riferimento});
      a.ordineReso=or.numero;S().ordiniResoFornitore=ordini;ordini.push(or);
    }
    a.compiti=window.WM4.creaPrelievoSQ(a,l).map(t=>t.numero);S().resiFornitore=reg;reg.push(a);return a.riferimento;
  }
  function preparaReso(i) {
    var or=null;
    if(i.ordineReso){
      or=(S().ordiniResoFornitore||[]).find(function(x){return x.numero===String(i.ordineReso);});
      if(!or || or.stato!=='aperto') throw Error('Ordine di reso non disponibile.');
      i={ordine:or.ordine,doc:or.documento,qta:or.qta,motivo:or.motivo,data:i.data};
    }
    var a = anteprimaReso(i), n=N(), o=oda(a.ordine);
    if(or && a.data<or.data) throw Error('Picking anteriore all’ordine di reso.');
    a.movimento=or?'161':'122'; if(or) a.ordineReso=or.numero;
    if (!window.WM4 || !window.WM4.attivo(a.data)) throw Error('Attiva W100 prima di preparare il reso.');
    var registro=S().resiFornitore || [];
    var impegnato=registro.filter(function(x){return x.ordine===a.ordine && String(x.documento)===String(a.documento) && x.stato!=='annullato' && x.stato!=='stornato';}).reduce(function(t,x){return t+x.qta;},0);
    var e=(o.entrate||[]).find(function(x){return String(x.doc)===String(a.documento);});
    if(r2(impegnato+a.qta)>e.qta) throw Error('Quantità già impegnata in altri resi del documento.');
    a.riferimento='RF-'+String(registro.length+1); a.stato='prelievo'; a.soloAnteprima=false;
    var compiti=window.WM4.creaPrelievoReso(a);
    a.compiti=compiti.map(function(t){return t.numero;});
    S().resiFornitore=registro; registro.push(a); if(or){or.stato='prelievo';or.reso=a.riferimento;} n.salva();
    return '<p class="lab-nota">Reso '+L.esc(a.riferimento)+' preparato. Conferma in RF i compiti '+a.compiti.join(', ')+'. Nessuna uscita contabile ancora registrata.</p>';
  }
  function ddtReso(i) {
    var n=N(), a=(S().resiFornitore||[]).find(function(x){return x.riferimento===String(i.reso);});
    if(!a || a.stato!=='prelievo') throw Error('Seleziona un reso in preparazione.');
    var data=n.data(i.data), ddt=String(i.ddt||'').trim(),sq=a.sq?window.QM4.sqCaso(a.sq):null;
    if(sq&&data<sq.ultimo)throw Error('Data anteriore alla pratica Supplier Quality.');
    if(!ddt || data<a.data) throw Error('Indica numero DDT e data valida.');
    if(S().resiFornitore.some(function(x){return x.ddt && x.ddt.toUpperCase()===ddt.toUpperCase();})) throw Error('DDT di reso già utilizzato.');
    var t=window.WM4.compitiDi(a.riferimento);
    if(!t.length || t.some(function(x){return x.stato!=='confermato' || x.confermato>data;}) || Math.abs(t.reduce(function(z,x){return z+x.qtaEff;},0)-a.qta)>1e-6) throw Error('Conferma integralmente tutti i compiti RF prima del DDT.');
    var q=S().wm.quant.filter(function(x){return x.ubic==='GI-ZONE' && x.rif===a.riferimento && x.mat===a.materiale && x.lotto===a.lotto && x.qta>0&&(!a.sq||x.sq===a.sq&&x.qmInEsame);});
    if(Math.abs(q.reduce(function(z,x){return z+x.qta;},0)-a.qta)>1e-6) throw Error('Merce non quadrata in zona spedizione.');
    a.ddt=ddt; a.dataDdt=data; a.stato='ddt';if(sq)sq.ultimo=data; n.salva();
    return '<p class="lab-nota">DDT '+L.esc(ddt)+' predisposto per '+L.esc(a.riferimento)+'. Nessuna uscita merci registrata.</p>';
  }
  // Prima versione dispositiva: solo ordini integralmente non fatturati.
  function uscitaReso(i) {
    var n=N(), a=(S().resiFornitore||[]).find(function(x){return x.riferimento===String(i.reso);});
    if(!a || a.stato!=='ddt') throw Error('Seleziona un reso con DDT registrato e non ancora spedito.');
    var o=oda(a.ordine), data=n.data(i.data),sq=a.sq?window.QM4.sqCaso(a.sq):null;
    if(sq&&data<sq.ultimo)throw Error('Data anteriore alla pratica Supplier Quality.');
    if(data<a.dataDdt) throw Error('Uscita anteriore al DDT.');
    var fatture=S().fattureFornitore.filter(function(f){return f.ordine===o.numero&&(!sq||!f.stornata&&f.qta>(S().resiFornitore||[]).filter(x=>x.fatturaReso===f.numero&&x.notaCredito).reduce((s,x)=>s+x.qta,0)+1e-9);});
    var fattura=null;
    if(o.fatturato>0){
      if(fatture.length!==1 || Math.abs(o.fatturato-o.entrato)>1e-6) throw Error('Per ora il reso fatturato richiede un ordine interamente fatturato con una sola fattura.');
      fattura=fatture[0];
      if(data<fattura.data || !Number.isFinite(fattura.wer) || !Number.isFinite(fattura.prezzo)) throw Error('Fattura non compatibile con il reso.');
      if((S().resiFornitore||[]).some(function(x){return x.ordine===o.numero && x.fatturaReso && !x.notaCredito;})) throw Error('Completa prima la nota di credito del reso precedente.');
    }
    if(!window.WM4.attivo(data)) throw Error('WMS non attivo.');
    var w=S().wm, q=w.quant.filter(function(x){return x.ubic==='GI-ZONE' && x.rif===a.riferimento && x.mat===a.materiale && x.lotto===a.lotto && x.qta>0&&(!a.sq||x.sq===a.sq&&x.qmInEsame);});
    if(w.ubicazioni['GI-ZONE'].blocco || Math.abs(q.reduce(function(z,x){return z+x.qta;},0)-a.qta)>1e-6 || o.entrato<a.qta || (S().giacenze[a.materiale]||0)<a.qta) throw Error('Giacenza o zona spedizione non coerente.');
    var e=(o.entrate||[]).find(function(x){return String(x.doc)===String(a.documento);});
    if(!e) throw Error('Ricevimento originale non trovato.');
    var precedenti=(S().resiFornitore||[]).filter(function(x){return x!==a && x.ordine===a.ordine && String(x.documento)===String(a.documento) && x.stato==='spedito';});
    var residuo=r2(e.qta-precedenti.reduce(function(z,x){return z+x.qta;},0));
    if(a.qta>residuo) throw Error('Quantità superiore al residuo del ricevimento.');
    var std=r2(a.qta===residuo?e.valoreStd-precedenti.reduce(function(z,x){return z+x.stdRegistrato;},0):e.valoreStd*a.qta/e.qta);
    var ord=r2(a.qta===residuo?e.valoreOrdine-precedenti.reduce(function(z,x){return z+x.ordRegistrato;},0):e.valoreOrdine*a.qta/e.qta), pd=r2(ord-std);
    var righe=[{conto:'22',dareAvere:'DARE',importo:ord,partner:o.fornitore},{conto:n.contoMag(a.materiale),dareAvere:'AVERE',importo:std},{conto:'63',dareAvere:'AVERE',importo:pd}];
    n.validaPost({data:data,tipo:'RESO_FORNITORE',righe:righe});
    var prima=JSON.parse(JSON.stringify(S()));
    try{
    n.movimento(a.materiale,-a.qta,data,a.movimento==='161'?'161':'122',a.riferimento,{lotti:[{lotto:a.lotto,qta:a.qta}],...(sq?{sq:sq.id}:{})});
    if(sq)window.WM4.uscitaSQ(a,data);else q.forEach(function(x){x.qta=0;});
    o.entrato=r2(o.entrato-a.qta); o.valoreEntrato=r2(o.valoreEntrato-ord);
    var doc=n.numero('materiale');
    var r=n.post({data:data,tipo:'RESO_FORNITORE',rif:doc,descrizione:'MIGO '+(a.movimento==='161'?'161':'122')+' · '+a.riferimento+' · DDT '+a.ddt,righe:righe});
    if(Math.abs(pd)>0.004) S().mlPD.push({data:data,mat:a.materiale,pd:-pd,tipo:'reso acquisto',rif:doc,qta:-a.qta});
    if(sq){sq.ultimo=data;if(sq.esito==='rimborso'){var primaQta=o.qta;o.qta=r2(o.qta-a.qta);if(o.contratto){var k=kDi(o.contratto);if(k){k.richiamato=r2(k.richiamato-a.qta);k.valoreRichiamato=r2(k.valoreRichiamato-ord);}}(o.sqRiduzioni=o.sqRiduzioni||[]).push({pratica:sq.id,data,prima:primaQta,dopo:o.qta,qta:a.qta,accordo:sq.autorizzazione});}var l=window.QM4.lotto(sq.lotto);l.ultimo=data;}
    a.stato='spedito';if(fattura) a.fatturaReso=fattura.numero;a.dataUscita=data;a.docUscita=doc;a.stdRegistrato=std;a.ordRegistrato=ord;
    if(a.ordineReso){var or=(S().ordiniResoFornitore||[]).find(function(x){return x.numero===a.ordineReso;});if(or){or.stato='spedito';or.docUscita=doc;}}
    n.salva();return r;
    }catch(err){var st=S();Object.keys(st).forEach(k=>delete st[k]);Object.assign(st,prima);throw err;}
  }
  // Ordine di reso dedicato: riferimento al ricevimento, senza creare un nuovo acquisto positivo.
  function ordineReso(i){
    var a=anteprimaReso(i), n=N(), reg=S().ordiniResoFornitore||[];
    if(reg.some(function(x){return x.ordine===a.ordine && String(x.documento)===String(a.documento) && x.stato==='aperto';})) throw Error('Esiste già un ordine di reso aperto per questo ricevimento.');
    a.numero='OR-'+String(reg.length+1);a.stato='aperto';a.tipo='161';
    S().ordiniResoFornitore=reg;reg.push(a);n.salva();
    return '<p class="lab-nota">Ordine di reso '+L.esc(a.numero)+' creato. Nessun movimento di magazzino o FI.</p>';
  }
  function stornoReso(i){
    var n=N(), a=(S().resiFornitore||[]).find(function(x){return x.riferimento===String(i.reso);});
    if(!a || a.stato!=='spedito' || a.docStorno) throw Error('Seleziona un reso spedito non ancora stornato.');
    if(a.sq)throw Error('Reso Supplier Quality: lo storno isolato non è disponibile.');
    if(a.notaCredito) throw Error('Prima occorre annullare la nota di credito: storno non disponibile per questo caso.');
    var data=n.data(i.data), motivo=String(i.motivo||'').trim(), o=oda(a.ordine);
    if(!motivo || data<a.dataUscita) throw Error('Indica motivo e data non anteriore alla spedizione.');
    if(!window.WM4 || !window.WM4.attivo(data)) throw Error('WMS non attivo.');
    if(o.entrato+a.qta>o.qta) throw Error('Il ripristino supererebbe la quantità ordinata.');
    var std=a.stdRegistrato, ord=a.ordRegistrato, pd=r2(ord-std), tipo=a.movimento==='161'?'162':'123';
    if(!Number.isFinite(std)||!Number.isFinite(ord)||!a.lotto) throw Error('Valori o lotto originali non disponibili.');
    var righe=[{conto:'22',dareAvere:'AVERE',importo:ord,partner:o.fornitore},{conto:n.contoMag(a.materiale),dareAvere:'DARE',importo:std},{conto:'63',dareAvere:'DARE',importo:pd}];
    n.validaPost({data:data,tipo:'STORNO_RESO_FORNITORE',righe:righe});
    var doc=n.numero('materiale');
    n.movimento(a.materiale,a.qta,data,tipo,a.docUscita,{lotto:a.lotto,fornitore:a.fornitore});
    window.WM4.entrata(a.materiale,a.qta,data,a.documento,'Storno '+tipo+' '+doc,a.lotto);
    o.entrato=r2(o.entrato+a.qta);o.valoreEntrato=r2(o.valoreEntrato+ord);
    var r=n.post({data:data,tipo:'STORNO_RESO_FORNITORE',rif:doc,descrizione:'MIGO '+tipo+' · storno '+a.docUscita+' · '+motivo,righe:righe});
    if(Math.abs(pd)>0.004) S().mlPD.push({data:data,mat:a.materiale,pd:pd,tipo:'storno reso acquisto',rif:doc,qta:a.qta});
    a.stato='stornato';a.docStorno=doc;a.dataStorno=data;a.motivoStorno=motivo;
    if(a.ordineReso){var or=(S().ordiniResoFornitore||[]).find(function(x){return x.numero===a.ordineReso;});if(or)or.stato='stornato';}
    n.salva();return r;
  }
  function notaCreditoReso(i){
    var n=N(), a=(S().resiFornitore||[]).find(function(x){return x.riferimento===String(i.reso);});
    if(!a || a.stato!=='spedito' || !a.fatturaReso || a.notaCredito) throw Error('Seleziona un reso fatturato spedito senza nota di credito.');
    var sq=a.sq?window.QM4.sqCaso(a.sq):null;
    var o=oda(a.ordine), f=S().fattureFornitore.find(function(x){return x.numero===a.fatturaReso;}), data=n.data(i.data), rif=String(i.rif||'').trim();
    if(!f || !rif || data<a.dataUscita || data<f.data || sq&&data<sq.ultimo) throw Error('Indica riferimento e data validi della nota di credito.');
    var reg=S().resiFornitore||[];
    if(reg.some(function(x){return x.fornitore===a.fornitore && x.notaCredito && x.notaCredito.rif.toUpperCase()===rif.toUpperCase() && x.notaCredito.data.slice(0,4)===data.slice(0,4);})) throw Error('Nota di credito già registrata.');
    var prec=reg.filter(function(x){return x.fatturaReso===f.numero && x.notaCredito;});
    var residuo=r2(f.qta-prec.reduce(function(t,x){return t+x.qta;},0));
    if(a.qta>residuo || a.qta>o.fatturato) throw Error('Quantità superiore alla fattura residua.');
    var imponibile=r2(a.qta===residuo?f.imponibile-prec.reduce(function(t,x){return t+x.notaCredito.imponibile;},0):a.qta*f.prezzo);
    var iva=r2(a.qta===residuo?f.iva-prec.reduce(function(t,x){return t+x.notaCredito.iva;},0):imponibile*IVA/100);
    var wer=a.ordRegistrato, diff=r2(imponibile-wer);
    var righe=[{conto:'20',dareAvere:'DARE',importo:r2(imponibile+iva),partner:o.fornitore},{conto:'22',dareAvere:'AVERE',importo:wer,partner:o.fornitore},{conto:'14',dareAvere:'AVERE',importo:iva},{conto:'63',dareAvere:'AVERE',importo:diff}];
    n.validaPost({data:data,tipo:'NOTA_CREDITO_FORNITORE',righe:righe});
    var r=n.post({data:data,tipo:'NOTA_CREDITO_FORNITORE',rif:rif,descrizione:'MIRO nota credito '+rif+' · '+a.riferimento,righe:righe});
    o.fatturato=r2(o.fatturato-a.qta);
    a.notaCredito={rif:rif,data:data,imponibile:imponibile,iva:iva,wer:wer,contabile:r.numero};if(sq)sq.ultimo=data;
    if(Math.abs(diff)>0.004) S().mlPD.push({data:data,mat:a.materiale,pd:-diff,tipo:'nota credito acquisto',rif:rif,qta:0});
    n.salva();return r;
  }
  function stornoNotaCreditoReso(i){
    var n=N(), a=(S().resiFornitore||[]).find(function(x){return x.riferimento===String(i.reso);});
    if(!a || a.stato!=='spedito' || !a.notaCredito) throw Error('Seleziona un reso con nota di credito attiva.');
    if(a.sq)throw Error('Nota di credito Supplier Quality: storno isolato non disponibile.');
    var c=a.notaCredito, o=oda(a.ordine), data=n.data(i.data), motivo=String(i.motivo||'').trim();
    if(!motivo || data<c.data) throw Error('Indica motivo e data non anteriore alla nota di credito.');
    var diff=r2(c.imponibile-c.wer);
    var righe=[{conto:'20',dareAvere:'AVERE',importo:r2(c.imponibile+c.iva),partner:o.fornitore},{conto:'22',dareAvere:'DARE',importo:c.wer,partner:o.fornitore},{conto:'14',dareAvere:'DARE',importo:c.iva},{conto:'63',dareAvere:'DARE',importo:diff}];
    n.validaPost({data:data,tipo:'STORNO_NOTA_CREDITO_FORNITORE',righe:righe});
    var r=n.post({data:data,tipo:'STORNO_NOTA_CREDITO_FORNITORE',rif:c.rif,descrizione:'Storno nota credito '+c.rif+' · '+motivo,righe:righe});
    o.fatturato=r2(o.fatturato+a.qta);
    (a.noteCreditoStornate=a.noteCreditoStornate||[]).push(Object.assign({},c,{dataStorno:data,motivoStorno:motivo,contabileStorno:r.numero}));
    delete a.notaCredito;
    if(Math.abs(diff)>0.004) S().mlPD.push({data:data,mat:a.materiale,pd:diff,tipo:'storno nota credito acquisto',rif:c.rif,qta:0});
    n.salva();return r;
  }
  function fattura(i) {
    if((S().resiFornitore||[]).some(a=>a.sq&&a.ordine===String(i.ordine)&&a.stato==='spedito'&&a.fatturaReso&&!a.notaCredito))throw Error('Completa prima la nota di credito del reso Supplier Quality.');
    var n = N(), o = oda(i.ordine), data = n.data(i.data);
    var q = L.num(i.qta == null || i.qta === '' ? o.entrato - o.fatturato : i.qta, 'Quantità fatturata', 0.001), p = L.num(i.prezzo == null || i.prezzo === '' ? o.prezzo : i.prezzo, 'Prezzo fatturato', 0.0001);
    if (q > o.entrato - o.fatturato + 1e-9) throw Error('Si fattura solo la merce già entrata: restano ' + L.n0(o.entrato - o.fatturato) + '.');
    if (data < o.data) throw Error('La fattura non può precedere l’ordine di acquisto.');
    if (Array.isArray(o.entrate) && o.entrate.length) {
      var ricevutoAllaData = r2(o.entrate.filter(function (e) { return e.data <= data; }).reduce(function (t, e) { return t + e.qta; }, 0) - (S().resiFornitore||[]).filter(function(x){return x.ordine===o.numero && x.stato==='spedito' && x.dataUscita<=data;}).reduce(function(t,x){return t+x.qta;},0));
      if (q > ricevutoAllaData - o.fatturato + 1e-9) throw Error('Alla data della fattura non risulta ricevuta una quantità sufficiente non ancora fatturata. Verifica le date delle entrate merci.');
    }
    var imponibile = r2(q * p), wer = r2(q * o.prezzo);
    // Alla fatturazione completa delle entrate, chiudere WRX sul valore
    // realmente contabilizzato, compresi gli arrotondamenti delle singole MIGO.
    var precedenti = S().fattureFornitore.filter(function (f) { return f.ordine === o.numero; });
    if (Math.abs(q - (o.entrato - o.fatturato)) < 1e-9 &&
        Number.isFinite(o.valoreEntrato) &&
        precedenti.every(function (f) { return Number.isFinite(f.wer); }) &&
        Math.abs(precedenti.reduce(function (t, f) { return t + f.qta; }, 0) - o.fatturato) < 1e-9) {
      wer = r2(o.valoreEntrato - precedenti.reduce(function (t, f) { return t + f.wer; }, 0));
    }
    var diff = r2(imponibile - wer), iva = r2(imponibile * IVA / 100);
    // una differenza di prezzo in fattura è un caso speciale: la scrittura passa da 3 a 4 righe (D 63). Si registra solo se confermata espressamente.
    if (Math.abs(r2(q * p) - r2(q * o.prezzo)) > 0.004 && !(i.accetta === true || i.accetta === 'true' || i.accetta === 'on' || i.accetta === 'si'))
      throw Error('Il prezzo in fattura (' + L.eur(p) + ' €/pz) è diverso da quello d\'ordine (' + L.eur(o.prezzo) + ' €/pz): la differenza di ' + L.eur(diff) + ' € andrebbe al conto 63. ' +
        'Se stai seguendo l\'esercizio lascia VUOTO il campo «Prezzo fatturato»: la fattura è al prezzo dell\'ordine. Se il fornitore ha davvero fatturato un prezzo diverso, spunta «Accetto la differenza di prezzo» e registra di nuovo.');
    var rif = String(i.rif || '').trim();
    // Il riferimento esterno identifica la fattura del fornitore nell'anno solare.
    // I documenti senza riferimento restano ammessi per compatibilità didattica.
    if (rif && S().fattureFornitore.some(function (f) {
      return f.fornitore === o.fornitore &&
        String(f.data || '').slice(0, 4) === String(data).slice(0, 4) &&
        String(f.rif || '').trim().toUpperCase() === rif.toUpperCase();
    })) throw Error('Fattura fornitore già registrata con questo riferimento nell’anno. Controlla il documento esistente prima di procedere.');
    // Prenota il riferimento senza consumare il progressivo prima dei controlli FI.
    var numero = String(S().numeri.fatturaFornitore + 1);
    var r = n.post({data: data, tipo: 'FATTURA_FORNITORE', rif: numero, descrizione: 'MIRO ' + numero + ' — fattura ' + (rif || 's.n.') + ' di ' + n.fornitore(o.fornitore).nome + ' su ordine ' + o.numero,
      righe: [{conto: '22', dareAvere: 'DARE', importo: wer, partner: o.fornitore}, {conto: '63', dareAvere: 'DARE', importo: diff, testo: 'differenza prezzo fattura'},
              {conto: '14', dareAvere: 'DARE', importo: iva}, {conto: '20', dareAvere: 'AVERE', importo: r2(imponibile + iva), partner: o.fornitore}]});
    if (!r) throw Error('La fattura non genera movimenti contabili: verifica quantità e importi.');
    n.numero('fatturaFornitore');
    if (Math.abs(diff) > 0.004) S().mlPD.push({data: data, mat: o.materiale, pd: diff, tipo: 'fattura', rif: numero, qta: 0});
    o.fatturato = r2(o.fatturato + q);
    S().fattureFornitore.push({numero: numero, rif: rif, ordine: o.numero, fornitore: o.fornitore, data: data, qta: q, prezzo: p, wer: wer, imponibile: imponibile, iva: iva, totale: r2(imponibile + iva), contabile: r.numero});
    n.salva(); return r;
  }
  // ── RICHIESTE DI OFFERTA: ME41 crea e invia a 2-4 fornitori, ME47 registra le offerte, ME49 confronta, l'assegnazione crea l'ordine ──
  var R = function () { var s = P(); if (!s.rfq) s.rfq = []; return s; };
  var rfqDi = function (n) { var r = R().rfq.find(function (x) { return x.numero === String(n); }); if (!r) throw Error('Richiesta di offerta ' + n + ' inesistente.'); return r; };
  var piuGiorni = function (d, g) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + g); return x.toISOString().slice(0, 10); };
  var vero = function (v) { return v === true || v === 'true' || v === 'on' || v === 'si'; };
  function rfq(i) {
    var n = N(), data = n.data(i.data), r0 = i.rda ? rdaDi(i.rda) : null;
    if (r0 && r0.stato !== 'approvata') throw Error('La richiesta d\'acquisto ' + r0.numero + ' è «' + r0.stato + '»: si chiede l\'offerta solo per una richiesta approvata.');
    var mat = r0 ? r0.materiale : (i.materiale || 'FERRO'), m = n.materiale(mat); if (m.tipo !== 'ROH' && m.tipo !== 'HAWA') throw Error('Le offerte si chiedono per le materie prime (ROH) o le merci (HAWA).');
    var q = r0 && (i.qta == null || i.qta === '') ? r0.qta : L.num(i.qta, 'Quantità', 1);
    var cons = i.consegna ? n.data(i.consegna) : (r0 ? r0.consegna : piuGiorni(data, 15)); if (cons < data) throw Error('La consegna richiesta non può precedere la richiesta di offerta.');
    var scelti = Object.keys(S().fornitori).filter(function (f) { return vero(i['f_' + f]); });
    if (scelti.length < 2) throw Error('Scegli almeno 2 fornitori: la richiesta di offerta serve a confrontare.');
    if (scelti.length > 4) throw Error('Al massimo 4 fornitori per richiesta di offerta.');
    var r = {numero: n.numero('rfq'), data: data, materiale: mat, qta: q, consegna: cons, rda: r0 ? r0.numero : '', stato: 'aperta',
      fornitori: scelti.map(function (f) { return {fid: f, prezzo: null, gg: null, pag: null}; })};
    R().rfq.push(r); n.salva();
    return '<p class="lab-nota">Richiesta di offerta <b>' + r.numero + '</b> (ME41) inviata a ' + scelti.length + ' fornitori: ' + scelti.map(function (f) { return S().fornitori[f].nome; }).join(', ') +
      '. ' + L.n0(q) + ' ' + m.um + ' ' + mat + ' per il ' + L.fd(cons) + '. Ora registra le offerte che arrivano (ME47). Nessuna scrittura.</p>';
  }
  function offerta(i) {
    var n = N(), parti = String(i.voce || '').split('|'), r = rfqDi(i.rfq || parti[0]), fid = i.fornitore || parti[1];
    if (r.stato !== 'aperta') throw Error('La richiesta di offerta ' + r.numero + ' è già ' + r.stato + '.');
    var f = r.fornitori.find(function (x) { return x.fid === fid; }); if (!f) throw Error('Il fornitore ' + fid + ' non è tra quelli interpellati.');
    var prezzo = L.num(i.prezzo, 'Prezzo offerto', 0.0001);
    var gg = i.gg == null || i.gg === '' ? 0 : L.num(i.gg, 'Giorni di consegna', 0);
    var pag = i.pag == null || i.pag === '' ? parseInt(S().fornitori[fid].pagamento, 10) || 0 : L.num(i.pag, 'Giorni di pagamento', 0);
    var data = n.data(i.data || r.data);
    if (data < r.data) throw Error('L’offerta non può precedere la richiesta di offerta.');
    f.prezzo = prezzo; f.gg = gg; f.pag = pag; f.data = data; n.salva();
    var mancano = r.fornitori.filter(function (x) { return !x.prezzo; }).length;
    return '<p class="lab-nota">Offerta di <b>' + S().fornitori[fid].nome + '</b> registrata (ME47): ' + L.eur(f.prezzo) + ' €/' + n.materiale(r.materiale).um + ', consegna in ' + f.gg + ' giorni, pagamento a ' + f.pag + ' giorni. ' +
      (mancano ? 'Mancano ancora ' + mancano + ' offerte.' : 'Tutte le offerte sono arrivate: guarda il <b>confronto</b> (ME49) e assegna.') + '</p>';
  }
  // ME49: totale, data di consegna e scelta consigliata (prezzo più basso tra chi consegna in tempo; a parità, chi consegna prima e chi paga più tardi)
  function confronto(n0, dataAssegnazione) {
    var r = typeof n0 === 'object' ? n0 : rfqDi(n0), std = N().materiale(r.materiale).std;
    var righe = r.fornitori.filter(function (x) { return x.prezzo > 0; }).map(function (x) {
      var base = x.data || r.data;
      if (dataAssegnazione && dataAssegnazione > base) base = dataAssegnazione;
      var arrivo = piuGiorni(base, x.gg || 0);
      return {fid: x.fid, nome: S().fornitori[x.fid].nome, prezzo: x.prezzo, gg: x.gg, pag: x.pag, arrivo: arrivo, inTempo: arrivo <= r.consegna,
        totale: r2(r.qta * x.prezzo), vsStd: std ? r2((x.prezzo - std) / std * 100) : 0, diffStd: r2(r.qta * (x.prezzo - std))};
    });
    var ord = function (a, b) { return a.totale - b.totale || a.gg - b.gg || b.pag - a.pag; };
    var validi = righe.filter(function (x) { return x.inTempo; }).sort(ord), tutti = righe.slice().sort(ord);
    var best = validi[0] || tutti[0] || null, secondo = best ? (validi.length ? validi : tutti).filter(function (x) { return x.fid !== best.fid; })[0] : null;
    return {righe: righe, consigliato: best ? best.fid : '', inTempo: !!validi.length, risparmio: best && secondo ? r2(secondo.totale - best.totale) : 0, secondo: secondo, completo: r.fornitori.every(function (x) { return x.prezzo > 0; }), std: std};
  }
  function assegna(i) {
    var parti = String(i.voce || '').split('|'), n = N(), r = rfqDi(i.rfq || parti[0]), c = confronto(r); if (r.stato !== 'aperta') throw Error('La richiesta di offerta ' + r.numero + ' è già ' + r.stato + '.');
    if (c.righe.length < 2) throw Error('Servono almeno 2 offerte registrate per confrontare e assegnare.');
    var fid = i.fornitore || parti[1] || confronto(r, n.data(i.data || r.data)).consigliato, x = c.righe.find(function (y) { return y.fid === fid; }); if (!x) throw Error('Il fornitore scelto non ha presentato un\'offerta.');
    var data = n.data(i.data || r.data);
    if (data < r.data || r.fornitori.some(function (f) { return f.prezzo > 0 && (f.data || r.data) > data; }))
      throw Error('L’assegnazione non può precedere la richiesta o le offerte registrate. Verifica la data di assegnazione.');
    // Ricalcola la convenienza alla data effettiva dell’ordine.
    c = confronto(r, data);
    var consegna = piuGiorni(data, x.gg || 0);
    var msg = ordine({rda: r.rda, fornitore: fid, materiale: r.materiale, qta: r.qta, prezzo: x.prezzo, data: data, consegna: consegna});
    var o = S().acquisti[S().acquisti.length - 1]; o.rfq = r.numero;
    r.stato = 'assegnata'; r.vincitore = fid; r.ordine = o.numero; r.motivo = fid === c.consigliato ? 'offerta consigliata' : String(i.motivo || 'scelta diversa dalla consigliata'); n.salva();
    return '<p class="lab-nota">Richiesta di offerta ' + r.numero + ' <b>assegnata a ' + x.nome + '</b>' + (fid === c.consigliato ? ' (offerta consigliata)' : ' — attenzione: non è l\'offerta consigliata, il motivo resta nel documento') + '.</p>' + msg;
  }
  return {sqPrepara,ordineLavoro: ordineLavoro, invioTerzista: invioTerzista, CL: CL, compDi: compDi,
    contratto: contratto, residuo: residuo, KA: KA, obyc: obyc, chiaveDelConto: chiaveDelConto, simula: simula, CLASSI: CLASSI,
    richiesta: richiesta, approva: approva, ordine: ordine, rilascia: rilascia, parametri: parametri, entrata: entrata, fattura: fattura, anteprimaReso: anteprimaReso, preparaReso: preparaReso, ddtReso: ddtReso, uscitaReso: uscitaReso, notaCreditoReso: notaCreditoReso, ordineReso: ordineReso, stornoReso: stornoReso, stornoNotaCreditoReso: stornoNotaCreditoReso,
    confermaFornitore: confermaFornitore, revocaConferma: revocaConferma, confermato: confermato,
    rfq: rfq, offerta: offerta, confronto: confronto, assegna: assegna, R: R, IVA: IVA, P: P};
})();
