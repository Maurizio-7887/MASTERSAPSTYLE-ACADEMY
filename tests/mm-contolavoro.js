// Sistema integrato S/4 — MM conto lavoro: ordine tipo L, invio 541, entrata 101 con consumo 543, scrittura come OBYC,
// quadratura magazzino ↔ contabilità ↔ WMS, blocco dei prelievi della merce presso il terzista, MRP che ne tiene conto, MIRO della lavorazione.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
// stessi file di logica e di pagina del test s4.js (una sola fonte), più la logica MRP
const s4 = R('tests/s4.js');
const PAGINE = eval('(' + s4.match(/const PAGINE = (\{[^;]+\});/)[1] + ')');
const LOGICA = eval(s4.match(/const LOGICA = (\[[\s\S]+?\]);/)[1]);
const k = LOGICA.indexOf('app/blueprints/erp_produzione/static/pp-logica.js');
LOGICA.splice(k + 1, 0, 'app/blueprints/erp_produzione/static/pp-mrp.js');
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
let errori = 0, controlli = 0, memoria = null;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
function apri(bp, pagina) {
  const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/', runScripts: 'outside-only'}).window;
  if (memoria) w.localStorage.setItem(CHIAVE, memoria);
  w.confirm = () => true;
  w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina, slot: 'erp-ft'};
  LOGICA.concat(['app/blueprints/' + bp + '/static/' + PAGINE[bp]]).forEach(f => w.eval(R(f)));
  const lab = w.document.getElementById('lab');
  return {w, lab, S: () => w.MSA_STATO_CORRENTE(), testo: () => lab.textContent,
    fai(pref, valori, azione) {
      Object.entries(valori).forEach(([c, v]) => {
        const el = lab.querySelector('#' + pref + '-' + c); if (!el) throw Error('campo ' + pref + '-' + c + ' assente in ' + pagina);
        if (el.tagName === 'SELECT' && typeof v === 'function') v = [...el.options].map(o => o.value).find(v);
        el.value = v;
      });
      const b = lab.querySelector('[data-prefisso="' + pref + '"] [data-azione="' + (azione || pref) + '"]'); if (!b) throw Error('pulsante ' + pref + ' assente');
      b.click();
      const es = lab.querySelector('#' + pref + '-esito');
      memoria = w.localStorage.getItem(CHIAVE);
      return es ? es.className + ' ' + es.textContent : '';
    }};
}
const bene = (r, m) => ok(/lab-esito ok/.test(r), m + ' → ' + r.slice(0, 220));
const male = (r, m) => ok(/lab-esito ko/.test(r), m + ' → ' + r.slice(0, 220));

const giro = (conWMS) => {
  const tag = conWMS ? '[WMS] ' : '[senza WMS] ';
  memoria = null;
  let p = apri('erp_dati', 'avvio');
  p.fai('av', {data: '2027-01-02'}); ok(p.S().avviato === '2027-01-02', tag + 'avvio del sistema');
  if (conWMS) { p = apri('erp_magazzino', 'struttura'); p.fai('at', {data: '2027-01-02'}); ok(p.w.WM4.attivo('2027-01-02'), tag + 'attivazione W100'); }
  p = apri('erp_acquisti', 'ordini'); bene(p.fai('me', {fornitore: 'F100', materiale: 'FERRO', qta: '2000', prezzo: '0.95', data: '2027-01-03'}), tag + 'acquisto di 2.000 kg di ferro');
  const oa = p.S().acquisti[p.S().acquisti.length - 1].numero;
  p = apri('erp_acquisti', 'entrate'); bene(p.fai('mi', {ordine: oa, data: '2027-01-04'}), tag + 'MIGO 101 del ferro');
  if (conWMS) { const ap = p.S().wm.compiti.filter(t => t.stato === 'aperto'); ap.forEach(t => p.w.WM4.conferma({compito: t.numero, data: '2027-01-04'})); p.w.SD4.N.salva(); memoria = p.w.localStorage.getItem(CHIAVE);
    ok(ap.length > 0 && p.S().wm.compiti.every(t => t.stato !== 'aperto'), tag + 'messa a posto del ferro confermata (' + ap.length + ' compiti)'); }
  const S0 = p.S(), ferro0 = S0.giacenze.FERRO, comp = p.w.MRP4.componente('TR-STD'), std = S0.materiali['TR-STD'].std, stdF = S0.materiali.FERRO.std;
  const saldo = c => p.S().registrazioni.reduce((t, r) => t + r.righe.filter(x => x.conto === c).reduce((u, x) => u + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0), 0);
  const quadra = (msg) => { ok(Math.abs(saldo('12') - p.S().giacenze.FERRO * stdF) < 0.02, tag + msg + ': conto 12 = giacenza ferro × standard (' + saldo('12').toFixed(2) + ' / ' + (p.S().giacenze.FERRO * stdF).toFixed(2) + ')');
    if (conWMS) ok(p.w.WM4.quadratura().every(x => x.ok), tag + msg + ': quadratura IM–WMS'); };
  quadra('partenza');
  p = apri('erp_acquisti', 'contolavoro');
  ok(/tipo posizione L/.test(p.testo()) && /541/.test(p.testo()) && /543/.test(p.testo()), tag + 'pagina conto lavoro');
  let e1 = ''; try { p.w.MM4.ordine({categoria: 'L', fornitore: 'F700', materiale: 'FERRO', qta: '10', prezzo: '1', data: '2027-01-05'}); } catch (x) { e1 = x.message; } ok(/ordine normale/.test(e1), tag + 'conto lavoro sul ferro rifiutato con spiegazione');
  bene(p.fai('cl', {fornitore: 'F700', materiale: 'TR-STD', qta: '100', prezzo: '9', data: '2027-01-05'}), tag + 'ME21N tipo L 100 TR-STD a 9 €');
  let o = p.S().acquisti[p.S().acquisti.length - 1];
  ok(o.categoria === 'L' && o.componente.mat === comp.mat && o.componente.q === comp.q, tag + 'componente dalla distinta (' + comp.q + ' ' + comp.mat + '/pz)');
  const reg0 = p.S().registrazioni.length;
  bene(p.fai('ci', {ordine: o.numero, qta: '500', data: '2027-01-06'}), tag + '541 primo invio 500 kg');
  bene(p.fai('ci', {ordine: o.numero, data: '2027-01-07'}), tag + '541 il resto (quanto serve)');
  o = p.S().acquisti.find(x => x.numero === o.numero);
  ok(o.inviato === comp.q * 100, tag + 'mandati in tutto ' + comp.q * 100 + ' kg (' + o.inviato + ')');
  ok(p.S().registrazioni.length === reg0, tag + 'il 541 non registra in contabilità');
  ok(p.S().giacenze.FERRO === ferro0 && p.w.SD4.N.pressoTerzi('FERRO') === comp.q * 100, tag + 'giacenza invariata, ' + comp.q * 100 + ' kg presso il terzista');
  quadra('dopo il 541');
  // il ferro presso il terzista non si preleva per la produzione
  const libero = ferro0 - comp.q * 100;
  let e2 = ''; try { p.w.SD4.N.movimento('FERRO', -(libero + 1), '2027-01-08', '261', 'X'); } catch (x) { e2 = x.message; } ok(/presso il terzista/.test(e2), tag + 'prelievo oltre il ferro dello stabilimento rifiutato: ' + e2.slice(0, 80));
  ok(Math.abs(p.w.MRP4.lista('FERRO').righe[0].saldo - libero) < 1e-6, tag + 'MRP: giacenza libera senza lo stock presso il terzista');
  // entrata parziale e totale
  p = apri('erp_acquisti', 'contolavoro');
  bene(p.fai('cr', {ordine: o.numero, qta: '40', data: '2027-01-15'}), tag + 'MIGO 101 40 pz con 543');
  let r = p.S().registrazioni[p.S().registrazioni.length - 1];
  const tot = (c, da) => r.righe.filter(x => x.conto === c && x.dareAvere === da).reduce((t, x) => t + x.importo, 0);
  const vComp = Math.round(comp.q * 40 * stdF * 100) / 100, fee = 360, stdT = Math.round(40 * std * 100) / 100;
  ok(Math.abs(tot('13', 'DARE') - stdT) < 0.006 && Math.abs(tot('22', 'AVERE') - fee) < 0.006 && Math.abs(tot('12', 'AVERE') - vComp) < 0.006, tag + 'scrittura: D 13 ' + stdT + ' · A 22 ' + fee + ' · A 12 ' + vComp);
  const pd = Math.round((fee + vComp - stdT) * 100) / 100;
  ok(Math.abs((tot('63', 'DARE') - tot('63', 'AVERE')) - pd) < 0.006, tag + 'differenza su 63 = ' + pd);
  ok(Math.abs(tot('70', 'DARE') - tot('70', 'AVERE')) < 0.006, tag + 'GBB-VBO si annulla sul 70');
  const sim = p.w.MM4.simula({movimento: '101L', materiale: 'TR-STD', qta: '40', prezzo: '9'}), net = c => sim.righe.filter(x => x.conto === c).reduce((t, x) => t + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0);
  ok(['13', '22', '12', '63', '70'].every(c => Math.abs(net(c) - (tot(c, 'DARE') - tot(c, 'AVERE'))) < 0.006), tag + 'simulazione OBYC 101L = scrittura reale');
  quadra('dopo l\'entrata parziale');
  ok(p.w.SD4.N.pressoTerzi('FERRO') === comp.q * 60, tag + 'presso il terzista restano ' + comp.q * 60 + ' kg');
  bene(p.fai('cr', {ordine: o.numero, data: '2027-01-20'}), tag + 'MIGO 101 i restanti 60 pz');
  ok(p.w.SD4.N.pressoTerzi('FERRO') === 0 && p.S().giacenze.FERRO === ferro0 - comp.q * 100, tag + 'stock presso il terzista azzerato, ferro consumato ' + comp.q * 100 + ' kg');
  quadra('a fine ordine');
  let e3 = ''; try { p.w.MM4.entrata({ordine: o.numero, qta: '1', data: '2027-01-21'}); } catch (x) { e3 = x.message; } ok(/Restano da ricevere 0/.test(e3), tag + 'niente oltre l\'ordine');
  // MIRO della lavorazione
  p = apri('erp_acquisti', 'fatture');
  bene(p.fai('mr', {ordine: o.numero, data: '2027-01-25'}), tag + 'MIRO della lavorazione');
  ok(Math.abs(saldo('22')) < 0.02 || p.S().fattureFornitore.some(f => f.ordine === o.numero && Math.abs(f.imponibile - 900) < 0.006), tag + 'fattura 100 × 9 = 900 € che chiude il WE/RE');
  // un secondo ordine: entrata senza componenti presso il terzista
  p = apri('erp_acquisti', 'contolavoro');
  bene(p.fai('cl', {fornitore: 'F700', materiale: 'TR-STD', qta: '10', prezzo: '9', data: '2027-01-26'}), tag + 'secondo ordine L');
  const o2 = p.S().acquisti[p.S().acquisti.length - 1];
  let e4 = ''; try { p.w.MM4.entrata({ordine: o2.numero, qta: '5', data: '2027-01-27'}); } catch (x) { e4 = x.message; } ok(/prima mandagli i componenti/.test(e4), tag + 'entrata senza componenti presso il terzista rifiutata');
  ok(p.w.MRP4.elementi('FERRO', [], true).some(x => /terzista/.test(x.testo) && Math.abs(x.qta + comp.q * 10) < 1e-6), tag + 'MRP: i componenti da mandare sono un fabbisogno');
};
giro(false);
giro(true);
console.log((errori ? '❌ ' : '✅ ') + 'MM conto lavoro: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
