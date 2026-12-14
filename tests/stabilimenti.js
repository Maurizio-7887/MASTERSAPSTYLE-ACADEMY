// Secondo stabilimento (1100 Deposito di Firenze) e trasferimenti dalle PAGINE: UB in due passi con transito, 301 in un passo,
// vendita dal deposito, ATP e MRP dello stabilimento 1000, con e senza il magazzino a ubicazioni W100 (quadratura IM = WMS).
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
// stessi file di logica e di pagina del test s4.js (una sola fonte), più la logica MRP
const s4 = R('tests/s4.js');
const PAGINE = eval('(' + s4.match(/const PAGINE = (\{[^;]+\});/)[1] + ')');
const LOGICA = eval(s4.match(/const LOGICA = (\[[\s\S]+?\]);/)[1]);
const k = LOGICA.indexOf('app/blueprints/erp_produzione/static/pp-logica.js');
LOGICA.splice(k + 1, 0, 'app/blueprints/erp_produzione/static/pp-mrp.js');
LOGICA.splice(LOGICA.indexOf('app/blueprints/erp_acquisti/static/mm-logica.js') + 1, 0, 'app/blueprints/erp_acquisti/static/st-logica.js');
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

const no = (f, re, m) => { try { f(); ok(false, m + ': doveva essere rifiutato'); } catch (e) { ok(re.test(e.message), m + ' → ' + e.message); } };
function scenario(conWMS) {
  const tag = conWMS ? '[W100] ' : '[senza WMS] ';
  memoria = null;
  let p = apri('erp_dati', 'avvio'); p.fai('av', {data: '2027-01-02'});
  if (conWMS) { p = apri('erp_magazzino', 'struttura'); p.fai('at', {data: '2027-01-03'}); ok(p.S().wm && p.S().wm.attivo, tag + 'W100 attivo'); }
  const G0 = p.S().giacenze['TR-STD'];
  ok(G0 >= 200, tag + 'giacenza iniziale TR-STD ' + G0);
  const quadra = () => !conWMS || p.w.WM4.quadratura().every(q => q.ok);
  p = apri('erp_acquisti', 'stabilimenti');
  ok(/Giacenze per stabilimento/.test(p.testo()) && /Stabilimento 1100/.test(p.testo()), tag + 'pagina stabilimenti');
  male(p.fai('ub', {materiale: 'TR-STD', qta: '100', data: '2027-01-05', consegna: '2027-01-04'}), tag + 'consegna prima dell\'ordine rifiutata');
  bene(p.fai('ub', {materiale: 'TR-STD', qta: '100', data: '2027-01-05', consegna: '2027-01-07'}), tag + 'ME21N tipo UB 100 TR-STD');
  const ub = p.S().stabilimenti.ordini[0];
  const regs0 = p.S().registrazioni.length;
  p = apri('erp_acquisti', 'stabilimenti'); bene(p.fai('nl', {ordine: ub.numero, data: '2027-01-06'}), tag + 'VL10B + 641');
  const ST = p.w.STB4;
  ok(ST.transito('TR-STD') === 100 && ST.stock1000('TR-STD') === G0 - 100 && p.S().giacenze['TR-STD'] === G0, tag + 'in transito 100, totale della società invariato');
  ok(p.S().registrazioni.length === regs0, tag + '641 senza scritture');
  ok(quadra(), tag + 'IM = WMS dopo la 641');
  if (conWMS) ok(p.w.WM4.quanti(q => q.ubic === 'IN-VIAGGIO' && q.rif === ub.numero).reduce((t, q) => t + q.qta, 0) === 100, tag + 'nel W100 la merce è sul camion');
  ok(p.w.SD4.atp('TR-STD').giacenza === G0 - 100, tag + 'ATP del 1000 senza la merce in transito (' + p.w.SD4.atp('TR-STD').giacenza + ')');
  if (!conWMS) no(() => p.w.SD4.N.movimento('TR-STD', -(G0 - 50), '2027-01-06', '601', 'X'), /1100|transito/, tag + 'il 1000 non preleva la merce in transito');
  p = apri('erp_acquisti', 'stabilimenti');
  male(p.fai('rb', {ordine: ub.numero, qta: '120', data: '2027-01-07'}), tag + 'non arriva più di quanto è partito');
  const rr = p.fai('rb', {ordine: ub.numero, qta: '98', data: '2027-01-07'}); bene(rr, tag + 'MIGO 101 a Firenze: 98 arrivati');
  ok(ST.stock1100 && p.w.STB4.stock1100('TR-STD') === 98 && p.w.STB4.transito('TR-STD') === 0 && p.S().giacenze['TR-STD'] === G0 - 2, tag + '98 a Firenze, 2 persi, transito chiuso');
  ok(p.S().registrazioni.length === regs0 + 1 && p.S().registrazioni[p.S().registrazioni.length - 1].righe.some(x => x.conto === '65'), tag + 'ammanco registrato sul conto 65');
  ok(quadra(), tag + 'IM = WMS dopo l\'entrata a Firenze');
  p = apri('erp_acquisti', 'stabilimenti');
  bene(p.fai('up', {da: '1000', materiale: 'TR-STD', qta: '20', data: '2027-01-08'}), tag + '301 dal 1000 a Firenze');
  p = apri('erp_acquisti', 'stabilimenti');
  bene(p.fai('up', {da: '1100', materiale: 'TR-STD', qta: '10', data: '2027-01-08'}), tag + '301 da Firenze al 1000');
  male(p.fai('up', {da: '1100', materiale: 'TR-STD', qta: '999', data: '2027-01-08'}), tag + '301 oltre la giacenza di Firenze rifiutata');
  ok(p.w.STB4.stock1100('TR-STD') === 108 && quadra(), tag + 'Firenze 108, IM = WMS');
  if (conWMS) { const pa = p.w.WM4.aperti().filter(t => t.tipo === 'PUTAWAY' && /301/.test(t.rif || '')); ok(pa.length >= 1, tag + 'il rientro dal 1100 va messo a posto nel W100');
    pa.forEach(t => p.w.WM4.conferma({compito: t.numero, data: '2027-01-08'})); p.w.SD4.N.salva(); memoria = p.w.localStorage.getItem(CHIAVE); }
  p = apri('erp_vendite', 'ordini'); bene(p.fai('va', {cliente: 'C100', materiale: 'TR-STD', qta: '50', data: '2027-01-09', consegna: '2027-01-10'}), tag + 'VA01 50 TR-STD');
  const ov = p.S().ordini[p.S().ordini.length - 1];
  p = apri('erp_acquisti', 'stabilimenti');
  const cogs0 = p.S().registrazioni.reduce((t, r) => t + r.righe.filter(x => x.conto === '41').reduce((u, x) => u + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0), 0);
  bene(p.fai('cf', {ordine: ov.numero, data: '2027-01-10'}), tag + 'consegna dal deposito di Firenze');
  const c = p.S().consegne[p.S().consegne.length - 1];
  ok(c.stabilimento === '1100' && p.w.STB4.stock1100('TR-STD') === 58 && quadra(), tag + 'Firenze scende a 58, IM = WMS');
  const cogs1 = p.S().registrazioni.reduce((t, r) => t + r.righe.filter(x => x.conto === '41').reduce((u, x) => u + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0), 0);
  ok(Math.abs(cogs1 - cogs0 - 50 * p.S().materiali['TR-STD'].std) < 0.01, tag + 'costo del venduto a standard');
  p = apri('erp_vendite', 'fatture'); bene(p.fai('vf', {consegna: c.numero, data: '2027-01-10'}), tag + 'fattura della consegna da Firenze');
  p = apri('erp_vendite', 'ordini'); bene(p.fai('va', {cliente: 'C100', materiale: 'TR-STD', qta: '80', data: '2027-01-11', consegna: '2027-01-12'}), tag + 'VA01 80 TR-STD');
  const ov2 = p.S().ordini[p.S().ordini.length - 1];
  p = apri('erp_acquisti', 'stabilimenti'); male(p.fai('cf', {ordine: ov2.numero, data: '2027-01-12'}), tag + 'Firenze ha solo 58: consegna da 80 rifiutata');
  // MRP dello stabilimento 1000
  const x = p.w.MRP4.lista('TR-STD'); ok(Math.abs(x.righe[0].saldo - (p.S().giacenze['TR-STD'] - p.w.STB4.altrove('TR-STD') - ((p.S().bloccato || {})['TR-STD'] || 0))) < 1e-6, tag + 'MD04: giacenza del solo stabilimento 1000');
  ok(/In transito/.test(apri('erp_acquisti', 'stabilimenti').testo()), tag + 'pagina con MMBE e MB5T');
  return p;
}
scenario(false);
scenario(true);
// il W100 attivato dopo un trasferimento: la merce di Firenze non finisce sugli scaffali
memoria = null;
let p = apri('erp_dati', 'avvio'); p.fai('av', {data: '2027-01-02'});
p.w.STB4.unPasso({da: '1000', materiale: 'TR-STD', qta: '30', data: '2027-01-03'}); p.w.STB4.ordine({materiale: 'TR-STD', qta: '20', data: '2027-01-03'});
p.w.STB4.spedisci({ordine: p.S().stabilimenti.ordini[0].numero, data: '2027-01-03'}); p.w.SD4.N.salva(); memoria = p.w.localStorage.getItem(CHIAVE);
p = apri('erp_magazzino', 'struttura'); p.fai('at', {data: '2027-01-04'});
ok(p.w.WM4.quadratura().every(q => q.ok) && p.w.WM4.quanti(q => q.ubic === 'P1100').reduce((t, q) => t + q.qta, 0) === 30 && p.w.WM4.quanti(q => q.ubic === 'IN-VIAGGIO').reduce((t, q) => t + q.qta, 0) === 20, 'attivazione del W100 dopo i trasferimenti: Firenze 30 e camion 20 nelle loro ubicazioni');
console.log((errori ? '❌ ' : '✅ ') + 'stabilimenti e trasferimenti: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
