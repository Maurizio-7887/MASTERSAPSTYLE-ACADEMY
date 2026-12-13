/* SISTEMA INTEGRATO — Gestione dei talenti della Ferro & Transenne (separata dall'amministrazione del personale).
   L'amministrazione del personale (Paghe: anagrafica, presenze, cedolino, contabilizzazione, F24) vive nell'ERP; la gestione dei
   talenti di solito è un'applicazione a parte collegata agli stessi dipendenti: profili di competenza per mansione e valutazione
   dei livelli (gap), piano di formazione con scadenze e costo, obiettivi annuali pesati (MBO) con indicatori anche letti dai dati
   (resa al primo passaggio della Qualità), valutazione di fine periodo e premio di risultato che passa alle Paghe come voce del
   cedolino. Parametri didattici: premio obiettivo = 4% della RAL (13 mensilità), erogato in proporzione al punteggio se
   il punteggio è almeno 60, con tetto al 120%. Un costo di formazione esterna passa dalla fattura del fornitore (conto 54). */
window.TA4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  var PY = function () { if (!window.PY4) throw Error('Modulo Paghe non disponibile.'); return window.PY4; };
  var REGOLE = {premioPct: 4, soglia: 60, tetto: 120};
  var LIVELLI = ['0 · nessuna', '1 · base (affiancato)', '2 · autonomo', '3 · esperto', '4 · insegna agli altri'];
  var PROFILI = {   // per centro di costo del dipendente: competenza → livello richiesto
    '4100': [['MULETTO', 'Conduzione del carrello elevatore (abilitazione)', 3], ['WMS', 'Uso del terminale RF e del WMS', 3], ['INV', 'Inventario e conteggio ciclico', 2], ['SIC', 'Sicurezza: rischi del magazzino', 2]],
    '4200': [['MIG', 'Saldatura a filo MIG/MAG', 3], ['DIS', 'Lettura del disegno tecnico', 2], ['QUAL', 'Autocontrollo qualità (piano di controllo)', 2], ['SIC', 'Sicurezza: rischi di saldatura e fumi', 2]],
    '4300': [['CG', 'Contabilità generale e IVA', 3], ['ERP', 'Uso del gestionale (moduli FI e CO)', 3], ['XLS', 'Fogli di calcolo e tabelle pivot', 2], ['SIC', 'Sicurezza: videoterminali', 1]]
  };
  var FONTI = {manuale: 'consuntivo inserito a mano', 'qm-resa': 'Qualità: resa al primo passaggio della produzione (%)', 'qm-lotti': 'Qualità: lotti di controllo chiusi'};
  function T() {
    var s = S(); if (!s.talenti) s.talenti = {livelli: {}, corsi: [], obiettivi: [], valutazioni: [], prog: {corso: 0, obiettivo: 0}};
    return s.talenti;
  }
  var dip = function (m) { return PY().dip(m); };
  var profilo = function (d) { return PROFILI[d.cdc] || PROFILI['4300']; };
  // ── competenze: livello attuale e gap ──
  function valuta(i) {
    var d = dip(i.matricola), t = T(), data = N().data(i.data), cambi = [];
    profilo(d).forEach(function (c) {
      var v = i['l_' + c[0]]; if (v == null || v === '') return;
      var n = Math.round(L.num(v, c[1], 0)); if (n > 4) throw Error('Il livello va da 0 a 4 (' + c[1] + ').');
      t.livelli[d.matricola + '|' + c[0]] = {livello: n, data: data, fonte: 'valutazione'}; cambi.push(c[0]);
    });
    if (!cambi.length) throw Error('Indica almeno un livello.');
    N().salva(); return '<p class="lab-nota">Livelli di ' + L.esc(d.nome) + ' aggiornati al ' + L.fd(data) + ' (' + cambi.join(', ') + ').</p>';
  }
  var livello = function (m, cod) { var x = T().livelli[m + '|' + cod]; return x ? x.livello : 0; };
  function gap() {
    var out = [];
    PY().H().dipendenti.forEach(function (d) { profilo(d).forEach(function (c) {
      var att = livello(d.matricola, c[0]); out.push({matricola: d.matricola, nome: d.nome, cod: c[0], competenza: c[1], richiesto: c[2], attuale: att, gap: Math.max(0, c[2] - att),
        corso: T().corsi.find(function (k) { return k.matricola === d.matricola && k.cod === c[0] && k.stato !== 'annullato'; })});
    }); });
    return out;
  }
  // ── piano di formazione ──
  function corso(i) {
    var d = dip(i.matricola), t = T(), n = N(), data = n.data(i.data), c = profilo(d).find(function (x) { return x[0] === i.competenza; });
    if (!c) throw Error('Competenza non prevista per la mansione di ' + d.nome + '.');
    if (livello(d.matricola, c[0]) >= c[2]) throw Error(d.nome + ' ha già il livello richiesto in «' + c[1] + '»: la formazione va dove c’è un gap.');
    var titolo = String(i.titolo || '').trim(); if (titolo.length < 5) throw Error('Scrivi il titolo del corso.');
    var ore = L.num(i.ore, 'Ore del corso', 1), costo = i.costo == null || i.costo === '' ? 0 : L.num(i.costo, 'Costo esterno €', 0);
    var k = {numero: 'FO' + String(++t.prog.corso).padStart(4, '0'), matricola: d.matricola, cod: c[0], titolo: titolo, ore: ore, costo: costo, fornitore: costo ? String(i.fornitore || '') : '', data: data,
      validita: i.validita ? Math.round(L.num(i.validita, 'Validità in anni', 1)) : null, stato: 'pianificato'};
    if (costo && !k.fornitore) throw Error('Un corso con costo esterno ha un fornitore.');
    t.corsi.push(k); n.salva();
    return '<p class="lab-nota">Corso <b>' + k.numero + '</b> pianificato per ' + L.esc(d.nome) + ': «' + L.esc(titolo) + '», ' + L.n0(ore) + ' h' + (costo ? ', costo ' + L.eur(costo) + ' €' : ', formazione interna') + '.</p>';
  }
  function completa(i) {
    var t = T(), n = N(), k = t.corsi.find(function (x) { return x.numero === String(i.corso || '').trim(); });
    if (!k) throw Error('Corso inesistente.'); if (k.stato === 'completato') throw Error('Corso già completato.');
    var data = n.data(i.data); if (data < k.data) throw Error('Il corso non finisce prima di essere pianificato (' + L.fd(k.data) + ').');
    var nuovo = Math.round(L.num(i.livello, 'Livello raggiunto', 0)); if (nuovo > 4) throw Error('Il livello va da 0 a 4.');
    if (nuovo <= livello(k.matricola, k.cod)) throw Error('Dopo il corso il livello deve salire (ora è ' + livello(k.matricola, k.cod) + ').');
    var r = null;
    if (k.costo) {
      if (!window.FS4) throw Error('Modulo fatture passive non disponibile.');
      var rif = String(i.rif || '').trim(); if (!rif) throw Error('Scrivi il numero della fattura dell’ente di formazione.');
      r = window.FS4.fatturaPassiva({fornitore: k.fornitore, conto: '54', rif: rif, imponibile: k.costo, iva: i.iva == null || i.iva === '' ? 22 : i.iva, data: data, testo: 'formazione ' + k.numero + ' ' + k.titolo});
      k.contabile = r.numero; k.rif = rif;
    }
    k.stato = 'completato'; k.completato = data;
    if (k.validita) { var s = new Date(data + 'T00:00:00Z'); s.setUTCFullYear(s.getUTCFullYear() + k.validita); k.scadenza = s.toISOString().slice(0, 10); }
    t.livelli[k.matricola + '|' + k.cod] = {livello: nuovo, data: data, fonte: k.numero};
    n.salva();
    return r || '<p class="lab-nota">Corso ' + k.numero + ' completato: livello ' + nuovo + (k.scadenza ? ', da rinnovare entro il ' + L.fd(k.scadenza) : '') + '.</p>';
  }
  // ── obiettivi (MBO) ──
  function obiettivo(i) {
    var d = dip(i.matricola), t = T(), anno = String(i.anno || '').trim(); if (!/^\d{4}$/.test(anno)) throw Error('Anno AAAA.');
    var desc = String(i.descrizione || '').trim(); if (desc.length < 8) throw Error('Descrivi l’obiettivo in modo misurabile.');
    var peso = L.num(i.peso, 'Peso %', 1), target = L.num(i.target, 'Valore obiettivo', -1e9), verso = i.verso === 'meno' ? 'meno' : 'piu', fonte = FONTI[i.fonte] ? i.fonte : 'manuale';
    var gia = t.obiettivi.filter(function (o) { return o.matricola === d.matricola && o.anno === anno; }).reduce(function (s, o) { return s + o.peso; }, 0);
    if (gia + peso > 100 + 1e-9) throw Error('I pesi degli obiettivi di ' + d.nome + ' per il ' + anno + ' superano il 100% (già assegnati ' + L.n0(gia) + '%).');
    if (t.valutazioni.some(function (v) { return v.matricola === d.matricola && v.anno === anno; })) throw Error('Il ' + anno + ' di ' + d.nome + ' è già valutato.');
    var o = {numero: 'OB' + String(++t.prog.obiettivo).padStart(4, '0'), matricola: d.matricola, anno: anno, descrizione: desc, peso: peso, target: target, verso: verso, fonte: fonte, um: String(i.um || '').trim(), consuntivo: null};
    t.obiettivi.push(o); N().salva();
    return '<p class="lab-nota">Obiettivo ' + o.numero + ' a ' + L.esc(d.nome) + ': ' + L.esc(desc) + ' (' + (verso === 'piu' ? 'almeno ' : 'al massimo ') + String(target).replace('.', ',') + ' ' + L.esc(o.um) + ', peso ' + L.n0(peso) + '%). Totale pesi ' + L.n0(gia + peso) + '%.</p>';
  }
  function letturaAutomatica(o) {
    if (o.fonte === 'qm-resa') { var r = window.QM4 ? window.QM4.report() : null; return r && r.primaPassata != null ? r.primaPassata : null; }
    if (o.fonte === 'qm-lotti') { return window.QM4 ? window.QM4.Q().lotti.filter(function (l) { return l.stato === 'chiuso'; }).length : null; }
    return null;
  }
  // raggiungimento del singolo obiettivo: «più è meglio» = consuntivo/target, «meno è meglio» = target/consuntivo; 0–120%
  var raggiungimento = function (o, v) { if (v == null) return null; var x = o.verso === 'piu' ? (o.target ? v / o.target : 0) : (v ? o.target / v : 1.2); return Math.max(0, Math.min(REGOLE.tetto / 100, x)) * 100; };
  function consuntivo(i) {
    var t = T(), o = t.obiettivi.find(function (x) { return x.numero === String(i.obiettivo || '').trim(); }); if (!o) throw Error('Obiettivo inesistente.');
    if (t.valutazioni.some(function (v) { return v.matricola === o.matricola && v.anno === o.anno; })) throw Error('Periodo già valutato: il consuntivo non si cambia.');
    var v = o.fonte === 'manuale' ? L.num(i.valore, 'Valore raggiunto', -1e9) : letturaAutomatica(o);
    if (v == null) throw Error('Il dato automatico non c’è ancora (' + FONTI[o.fonte] + '): fai prima le operazioni nel modulo di origine.');
    o.consuntivo = r2(v); o.letto = o.fonte !== 'manuale'; N().salva();
    return '<p class="lab-nota">' + o.numero + ': consuntivo ' + String(o.consuntivo).replace('.', ',') + ' ' + L.esc(o.um) + (o.letto ? ' (letto dai dati)' : '') + ' → raggiungimento ' + L.n0(raggiungimento(o, o.consuntivo)) + '%.</p>';
  }
  function scheda(m, anno) {
    var ob = T().obiettivi.filter(function (o) { return o.matricola === m && o.anno === anno; });
    var pesi = ob.reduce(function (s, o) { return s + o.peso; }, 0), punti = r2(ob.reduce(function (s, o) { var g = raggiungimento(o, o.consuntivo); return s + (g == null ? 0 : g * o.peso / 100); }, 0));
    return {obiettivi: ob, pesi: r2(pesi), punteggio: punti, completo: ob.length > 0 && Math.abs(pesi - 100) < 1e-9 && ob.every(function (o) { return o.consuntivo != null; })};
  }
  function valutazione(i) {
    var d = dip(i.matricola), t = T(), anno = String(i.anno || ''), n = N(), data = n.data(i.data), sc = scheda(d.matricola, anno);
    if (!sc.obiettivi.length) throw Error('Nessun obiettivo per ' + d.nome + ' nel ' + anno + '.');
    if (Math.abs(sc.pesi - 100) > 1e-9) throw Error('I pesi sommano ' + L.n0(sc.pesi) + '%: devono fare 100%.');
    if (!sc.completo) throw Error('Manca il consuntivo di qualche obiettivo.');
    if (t.valutazioni.some(function (v) { return v.matricola === d.matricola && v.anno === anno; })) throw Error('Già valutato.');
    var commento = String(i.commento || '').trim(); if (commento.length < 15) throw Error('Scrivi il colloquio di valutazione (punti di forza e cosa migliorare).');
    var ral = r2(d.lordo * 13), obiettivo = r2(ral * REGOLE.premioPct / 100), premio = sc.punteggio >= REGOLE.soglia ? r2(obiettivo * Math.min(sc.punteggio, REGOLE.tetto) / 100) : 0;
    var v = {matricola: d.matricola, anno: anno, data: data, punteggio: sc.punteggio, ral: ral, premioObiettivo: obiettivo, premio: premio, commento: commento, periodoPaghe: null};
    t.valutazioni.push(v); n.salva();
    return '<p class="lab-nota">Valutazione ' + anno + ' di ' + L.esc(d.nome) + ': punteggio <b>' + String(sc.punteggio).replace('.', ',') + '</b>. RAL ' + L.eur(ral) + ' € × ' + REGOLE.premioPct + '% = premio obiettivo ' + L.eur(obiettivo) + ' € → ' +
      (premio ? 'premio <b>' + L.eur(premio) + ' €</b>. Ora mandalo alle Paghe.' : 'sotto la soglia di ' + REGOLE.soglia + ': nessun premio.') + '</p>';
  }
  function inviaPaghe(i) {
    var t = T(), v = t.valutazioni.find(function (x) { return x.matricola === String(i.matricola) && x.anno === String(i.anno); });
    if (!v) throw Error('Prima la valutazione.'); if (!v.premio) throw Error('Nessun premio da pagare.'); if (v.periodoPaghe) throw Error('Premio già inviato alle Paghe per ' + v.periodoPaghe + '.');
    var per = String(i.periodo || ''); if (!/^\d{4}-\d{2}$/.test(per)) throw Error('Periodo AAAA-MM.');
    var h = PY().H();
    if ((h.registrati || []).some(function (x) { return x.periodo === per; })) throw Error('La paga di ' + per + ' è già registrata in contabilità: scegli un mese successivo.');
    var giaCalcolato = (h.cedolini || []).some(function (c) { return c.periodo === per && c.matricola === v.matricola; });
    h.premi = h.premi || {}; h.premi[per + '/' + v.matricola] = {importo: v.premio, anno: v.anno};
    v.periodoPaghe = per; N().salva();
    return '<p class="lab-nota">Premio di ' + L.eur(v.premio) + ' € nel cedolino di ' + per + ': contributi INPS e IRPEF all’aliquota marginale come la tredicesima, poi nella registrazione degli stipendi.' + (giaCalcolato ? ' <b>Il cedolino di ' + per + ' era già calcolato: ricalcolalo nelle Paghe.</b>' : '') + '</p>';
  }
  return {T: T, REGOLE: REGOLE, LIVELLI: LIVELLI, PROFILI: PROFILI, FONTI: FONTI, profilo: profilo, livello: livello, valuta: valuta, gap: gap, corso: corso, completa: completa,
    obiettivo: obiettivo, consuntivo: consuntivo, scheda: scheda, raggiungimento: raggiungimento, valutazione: valutazione, inviaPaghe: inviaPaghe};
})();
