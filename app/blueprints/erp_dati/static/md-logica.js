/* SISTEMA INTEGRATO — Creazione dei dati di base, come in S/4HANA:
   BP Business Partner con ruolo cliente (FLCU01) o fornitore (FLVN01) — al posto di XD01/XK01 —, MM01 materiale (viste base,
   acquisti, MRP, contabilità; i prodotti finiti si creano con riferimento a un prodotto esistente per copiarne distinta e ciclo),
   FS00 conto Co.Ge. (in S/4HANA anche classe di costo). I dati creati entrano subito in tutti i moduli: ordini, MRP, magazzino,
   contabilità. Nessuna scrittura contabile: le anagrafiche non muovono valori. */
window.MD4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var PAGAMENTI = ['0 gg (vista fattura)', '30 gg', '60 gg', '90 gg', '120 gg'];
  var RISCHI = {A: 'A · basso', B: 'B · medio', C: 'C · alto'};
  var REGIMI = {'': 'Italia (IVA 22%)', art41: 'Paese UE (cessione intracomunitaria, art. 41)', art8: 'Fuori UE (esportazione, art. 8)'};
  var TIPI_MAT = {FERT: 'FERT · prodotto finito (si produce)', ROH: 'ROH · materia prima (si compra e si consuma)', HAWA: 'HAWA · merce (si compra e si rivende così com\'è)'};
  var TIPI_CONTO = ['ATTIVO', 'PASSIVO', 'COSTO', 'RICAVO'];
  var testo = function (v, nome, max) { var t = String(v == null ? '' : v).trim(); if (!t) throw Error('Scrivi ' + nome + '.'); if (t.length > (max || 60)) throw Error(nome + ': al massimo ' + (max || 60) + ' caratteri.'); return t; };
  // partita IVA italiana: 11 cifre con cifra di controllo (stesso algoritmo dell'Agenzia delle Entrate)
  function pivaValida(p) {
    if (!/^\d{11}$/.test(p)) return false;
    var s = 0; for (var i = 0; i < 10; i++) { var c = +p[i]; if (i % 2) { c *= 2; if (c > 9) c -= 9; } s += c; }
    return (10 - s % 10) % 10 === +p[10];
  }
  function prossimo(insieme, lettera) {
    var n = Object.keys(insieme).filter(function (k) { return new RegExp('^' + lettera + '\\d+$').test(k); }).map(function (k) { return +k.slice(1); });
    var max = n.length ? Math.max.apply(null, n) : 0;
    return lettera + (Math.floor(max / 100) + 1) * 100;
  }
  function pivaDoppia(piva) {
    var tutti = [];
    Object.keys(S().clienti || {}).forEach(function (k) { tutti.push([k, S().clienti[k]]); }); Object.keys(S().fornitori || {}).forEach(function (k) { tutti.push([k, S().fornitori[k]]); });
    return tutti.filter(function (x) { return x[1].piva === piva; });
  }
  // ── BP: business partner cliente o fornitore ──
  function bp(i) {
    var ruolo = i.ruolo === 'fornitore' ? 'fornitore' : 'cliente', s = S();
    var nome = testo(i.nome, 'la ragione sociale'), regione = testo(i.regione, 'la regione o il paese', 30), regime = i.regimeIva || '';
    if (REGIMI[regime] == null) throw Error('Regime IVA non previsto.');
    var piva = String(i.piva || '').replace(/\s+/g, '').toUpperCase();
    if (!regime) { if (!pivaValida(piva)) throw Error('Partita IVA non valida: 11 cifre e l\'ultima è la cifra di controllo. Ricontrollala sulla visura o sulla fattura.'); }
    else if (!/^[A-Z]{2}[A-Z0-9]{2,13}$/.test(piva) && regime === 'art41') throw Error('Per un cliente o fornitore UE serve il numero VIES: sigla del paese e numero (es. DE123456789).');
    var doppi = piva ? pivaDoppia(piva).filter(function (x) { return ruolo === 'cliente' ? s.clienti[x[0]] : s.fornitori && s.fornitori[x[0]]; }) : [];
    if (doppi.length) throw Error('Esiste già un ' + ruolo + ' con questa partita IVA: ' + doppi[0][0] + ' ' + doppi[0][1].nome + '. In SAP si aggiunge il ruolo al business partner esistente, non se ne crea un secondo.');
    var pag = PAGAMENTI.indexOf(i.pagamento) >= 0 ? i.pagamento : '30 gg';
    var codice;
    if (ruolo === 'cliente') {
      var fido = L.num(i.fido == null || i.fido === '' ? 20000 : i.fido, 'Fido', 0), rischio = RISCHI[i.rischio] ? i.rischio : 'B';
      codice = prossimo(s.clienti, 'C');
      s.clienti[codice] = {nome: nome, regione: regione, canale: String(i.canale || '10 Imprese edili'), gruppo: String(i.gruppo || 'Imprese'), pagamento: pag, fido: fido, rischio: rischio, piva: piva, creato: N().data(i.data || s.avviato)};
      if (regime) s.clienti[codice].regimeIva = regime;
    } else {
      if (!s.fornitori) s.fornitori = {};
      var iban = String(i.iban || '').replace(/\s+/g, '').toUpperCase();
      if (iban && !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) throw Error('IBAN non valido: sigla del paese, due cifre di controllo e il conto (es. IT60X0542811101000000123456).');
      if (!regime && iban && iban.slice(0, 2) === 'IT' && iban.length !== 27) throw Error('Un IBAN italiano ha 27 caratteri: ne hai scritti ' + iban.length + '.');
      codice = prossimo(s.fornitori, 'F');
      s.fornitori[codice] = {nome: nome, regione: regione, pagamento: pag, iban: iban, piva: piva, ferro: i.ferro === true || i.ferro === 'si', creato: N().data(i.data || s.avviato)};
      if (regime) s.fornitori[codice].regimeIva = regime;
    }
    N().salva();
    return '<p class="lab-nota">Business partner <b>' + codice + '</b> ' + L.esc(nome) + ' creato con il ruolo <b>' + (ruolo === 'cliente' ? 'cliente (FLCU01)' : 'fornitore (FLVN01)') + '</b>: ' + L.esc(regione) + ', pagamento ' + pag +
      (ruolo === 'cliente' ? ', fido ' + L.eur(s.clienti[codice].fido) + ' €, rischio ' + s.clienti[codice].rischio : '') + (regime ? ', ' + REGIMI[regime] : '') +
      '. Da ora si può usare negli ' + (ruolo === 'cliente' ? 'ordini cliente (VA01), nelle fatture e negli incassi' : 'ordini d\'acquisto (ME21N), nelle fatture (MIRO) e nei pagamenti') + '. Nessuna scrittura contabile.</p>';
  }
  // ── MM01: materiale ──
  function materiale(i) {
    var s = S(), cod = String(i.codice || '').trim().toUpperCase(), tipo = i.tipo;
    if (!/^[A-Z0-9][A-Z0-9-]{1,17}$/.test(cod)) throw Error('Il codice materiale ha da 2 a 18 caratteri: lettere maiuscole, cifre e trattino (es. TR-MINI).');
    if (s.materiali[cod]) throw Error('Il materiale ' + cod + ' esiste già.');
    if (!TIPI_MAT[tipo]) throw Error('Scegli il tipo materiale.');
    var nome = testo(i.nome, 'la descrizione'), um = tipo === 'ROH' ? (i.um === 'pz' ? 'pz' : 'kg') : 'pz';
    var m = {nome: nome, tipo: tipo, um: um, peso: L.num(i.peso || 1, 'Peso (kg)', 0), creato: N().data(i.data || s.avviato)};
    if (tipo === 'FERT') {
      var rif = s.materiali[i.riferimento];
      if (!rif || rif.tipo !== 'FERT') throw Error('Un prodotto finito si crea con riferimento a un prodotto esistente (MM01 «Copia da»): ne copia distinta base e ciclo, che poi si modificano.');
      ['ferro', 'attrezzaggio'].forEach(function (k) { if (rif[k] != null) m[k] = rif[k]; });
      if (rif.ore) m.ore = JSON.parse(JSON.stringify(rif.ore)); if (rif.comp) m.comp = JSON.parse(JSON.stringify(rif.comp)); if (rif.fasi) m.fasi = rif.fasi.slice();
      if (i.ferro !== undefined && i.ferro !== '') { var kg = L.num(i.ferro, 'Ferro per pezzo (kg)', 0.1); if (m.comp && m.comp.mat === 'FERRO') m.comp.q = kg; else m.ferro = kg; }
      m.std = i.std === undefined || i.std === '' ? rif.std : L.num(i.std, 'Costo standard', 0.01);
      m.riferimento = i.riferimento;
    } else {
      m.std = L.num(i.std, tipo === 'HAWA' ? 'Prezzo d\'acquisto standard' : 'Costo standard', 0.01);
    }
    var listino = '', pr = null;
    if ((tipo === 'FERT' || tipo === 'HAWA') && i.prezzo !== undefined && i.prezzo !== '') {
      pr = L.num(i.prezzo, 'Prezzo di listino', 0.01);
      if (pr < m.std) throw Error('Il prezzo di listino (' + L.eur(pr) + ') è sotto il costo standard (' + L.eur(m.std) + '): ogni vendita sarebbe in perdita.');
    }
    s.materiali[cod] = m; s.giacenze[cod] = s.giacenze[cod] || 0;
    if (pr != null) {
      try { window.SD4.creaCondizione({tipo: 'PR00', materiale: cod, valore: pr}); listino = ' Listino PR00: ' + L.eur(pr) + ' €.'; } catch (e) { delete s.materiali[cod]; delete s.giacenze[cod]; throw e; }
    }
    N().salva();
    var conto = N().contoMag(cod);
    return '<p class="lab-nota">Materiale <b>' + cod + '</b> ' + L.esc(nome) + ' creato (MM01, ' + TIPI_MAT[tipo] + '). Viste: <b>base</b> (unità ' + um + ', peso ' + L.n0(m.peso) + ' kg), <b>contabilità</b> (controllo prezzo S, standard ' + L.eur(m.std) + ' €, conto di magazzino ' + conto + '), <b>MRP</b> (' + (tipo === 'FERT' ? 'produzione interna E' : 'acquisto esterno F') + ', da completare in Produzione → Pianificazione fabbisogni)' +
      (tipo === 'FERT' ? ', <b>lavorazione</b> copiata da ' + i.riferimento + '. Prima del primo ordine di produzione serve il costo standard rilasciato: CK11N e CK24 in Costi del prodotto.' : '.') + listino + ' Giacenza zero: entra con un acquisto o una produzione. Nessuna scrittura contabile.</p>';
  }
  // ── FS00: conto Co.Ge. ──
  function conto(i) {
    var s = S(), cod = String(i.codice || '').trim(), tipo = i.tipo;
    if (!/^\d{2}(\.\d{2})?$/.test(cod)) throw Error('Il codice del conto è di due cifre, oppure due cifre, un punto e due cifre per un sottoconto (es. 54.70).');
    if (/^9[0-2]/.test(cod)) throw Error('I conti 90, 91 e 92 sono riservati alla chiusura e alla riapertura.');
    if (s.pianoDeiConti.some(function (c) { return c.codice === cod; })) throw Error('Il conto ' + cod + ' esiste già: ' + s.pianoDeiConti.find(function (c) { return c.codice === cod; }).nome + '.');
    if (TIPI_CONTO.indexOf(tipo) < 0) throw Error('Scegli se è un conto patrimoniale (attivo o passivo) o economico (costo o ricavo).');
    var nome = testo(i.nome, 'la descrizione del conto');
    if (cod.indexOf('.') > 0) { var padre = s.pianoDeiConti.find(function (c) { return c.codice === cod.slice(0, 2); }); if (padre && padre.tipo !== tipo) throw Error('Il sottoconto ' + cod + ' deve avere la stessa natura del conto ' + padre.codice + ' (' + padre.tipo + ').'); }
    s.pianoDeiConti.push({codice: cod, nome: nome, tipo: tipo, creato: N().data(i.data || s.avviato)});
    N().salva();
    var economico = tipo === 'COSTO' || tipo === 'RICAVO';
    return '<p class="lab-nota">Conto <b>' + cod + '</b> ' + L.esc(nome) + ' creato (FS00), natura ' + tipo + '. ' + (economico ? 'È un conto di conto economico: in S/4HANA è anche <b>classe di costo primaria</b> (tipo 1 costi, 11 ricavi) e le registrazioni chiedono l\'oggetto CO (centro di costo o ordine). A fine anno si chiude nel conto economico.' : 'È un conto di stato patrimoniale: a fine anno il saldo si riporta all\'esercizio successivo.') + ' Si usa subito nelle registrazioni (FB50, prima nota). Nessuna scrittura contabile.</p>';
  }
  return {bp: bp, materiale: materiale, conto: conto, pivaValida: pivaValida, PAGAMENTI: PAGAMENTI, RISCHI: RISCHI, REGIMI: REGIMI, TIPI_MAT: TIPI_MAT, TIPI_CONTO: TIPI_CONTO};
})();
