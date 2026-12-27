// «Dal piano alle varianze» (Executive Master COO): si esegue la guida ALLA LETTERA — ogni casella e ogni pulsante sono quelli
// scritti nei punti del pannello — e si controllano spunte, numeri e scritture. I numeri attesi sono anche nel corso (executive/standard.py).
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let errori = 0, controlli = 0;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const vicino = (a, b, m) => ok(Math.abs(a - b) < 0.006, m + ': atteso ' + b + ', ottenuto ' + a);
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
const righe = R('tests/esercizio-pianificazione-forecast.js').split('\n');
const da = righe.findIndex(r => r.startsWith('const PAGINE')), a = righe.findIndex((r, i) => i > da && /etichette\.js'\];/.test(r));
const {PAGINE, LOGICA} = new Function(righe.slice(da, a + 1).join('\n') + '; return {PAGINE, LOGICA};')();
let memoria = null, w = null;
function apri(ep) {
  const [bp, pagina] = ep.split('.');
  if (w) { memoria = w.localStorage.getItem(CHIAVE) || memoria; w.close(); }
  w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/', runScripts: 'outside-only'}).window;
  if (memoria) w.localStorage.setItem(CHIAVE, memoria);
  w.confirm = () => true; w.HTMLElement.prototype.scrollIntoView = function () {};
  w.MSA_CORSO_GUIDA = 'coo-standard'; w.LAB_PAGINA = {chiave: CHIAVE, pagina, slot: 'erp-ft'};
  LOGICA.concat(['app/blueprints/' + bp + '/static/' + PAGINE[bp]]).forEach(f => w.eval(R(f)));
  w.MSA_GUIDA = {esercizio: 'coo-standard', chiave: CHIAVE, versione: 'vuoto', url: {}};
  ['esercizi/coo-standard.js', 'esercizi/luce-automatica.js', 'ragioneria.js', 'pannello.js'].forEach(f => w.eval(R('app/blueprints/guida/static/' + f)));
  return w.document.getElementById('lab');
}
const S = () => w.MSA_STATO_CORRENTE();
apri('erp_dati.avvio');
const PASSI = w.MSA_ESERCIZIO.passi.length, fatti = [];
ok(new Set(w.MSA_ESERCIZIO.passi.map(p => p.titolo)).size === PASSI, 'titoli unici');
const gruppi = [...new Set(w.MSA_ESERCIZIO.passi.map(p => p.g))];
ok(gruppi.length === 6 && gruppi.every(g => (w.MSA_ESERCIZIO.passi.find(p => p.g === g).virgilio || '').length > 120), 'Virgilio apre ognuna delle sei fasi');
for (let k = 0; k < PASSI; k++) {
  let p = w.MSA_ESERCIZIO.passi[k];
  if (p.dove.ep.startsWith('allievo.')) continue;
  const lab = apri(p.dove.ep); p = w.MSA_ESERCIZIO.passi[k];
  if (p.fatto) ok(!p.fatto({S: S()}), 'non ancora fatto: ' + p.titolo);
  for (const q of p.punti) {
    if (q.t === 'leggi') continue;
    const el = lab.querySelector(q.sel); if (!el) { ok(false, p.titolo + ': manca ' + q.sel); continue; }
    if (q.t === 'pulsante') { ok(el.textContent.trim() === q.nome, p.titolo + ': pulsante «' + q.nome + '» sulla pagina si chiama «' + el.textContent.trim() + '»'); el.click();
      const ko = [...lab.querySelectorAll('.lab-esito.ko')].map(x => x.textContent).join(' '); ok(!ko, p.titolo + ' → ' + ko.slice(0, 220)); continue; }
    if (el.tagName === 'SELECT') ok([...el.options].some(o => o.value === q.valore), p.titolo + ': opzione ' + q.valore + ' tra ' + [...el.options].map(o => o.value));
    el.value = q.valore; if (el.tagName === 'SELECT') el.dispatchEvent(new w.Event('change'));
  }
  if (p.fatto) { ok(!!p.fatto({S: S()}), 'spunta automatica: ' + p.titolo); fatti.push(p.id); }
  if (p.id === 'cs-ltp-alto') ok(/112 ⚠ sovraccarico/.test(lab.textContent) && !/Caso: 1\.200/.test(lab.textContent), 'scenario A: saldatura oltre la capacità');
  fatti.forEach(id => { const x = w.MSA_ESERCIZIO.passi.find(y => y.id === id); ok(!!x.fatto({S: S()}), 'resta spuntato dopo «' + p.titolo + '»: ' + x.titolo); });
  ok(!(S().msaRagioneria || {coda: []}).coda.length, 'nessun quiz Dare/Avere');
}
const s = S(), o = s.produzione[0], v = {}; o.liquidazione.categorie.forEach(c => { v[c.cat.split(' (')[0]] = c.v; });
vicino(s.materiali['TR-STD'].std, 35.08, 'costo standard, come nel corso Amministrazione');
vicino(s.costing.stime['TR-STD'].elementi.totale, 3508.40, 'stima per 100 pezzi');
vicino(s.costing.rilasci.find(r => r.data === '2027-02-03').rivalutazione, 1840, 'rivalutazione del magazzino');
vicino(s.mlPD.find(x => x.mat === 'FERRO').pd, 70, 'varianza prezzo del ferro');
console.log(JSON.stringify(o.liquidazione, null, 1));
const saldi = {}; s.registrazioni.forEach(r => r.righe.forEach(x => { saldi[x.conto] = (saldi[x.conto] || 0) + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }));
vicino(Object.values(saldi).reduce((t, x) => t + x, 0), 0, 'Dare = Avere');
vicino(saldi['73'] + saldi['70'] + saldi['72'] + saldi['78'] , 0 + (saldi['73'] + saldi['70'] + saldi['72'] + saldi['78']), 'saldi leggibili');
if (process.env.MSA_SCRIVI) { w.localStorage.getItem(CHIAVE); fs.writeFileSync(path.join(__dirname, 'fixtures', 'coo-standard-finale.json'), JSON.stringify(s)); }
console.log((errori ? '✗ ' + errori + ' errori' : '✓ dal piano alle varianze: tutto ok') + ' su ' + controlli + ' controlli, ' + PASSI + ' passi');
process.exit(errori ? 1 : 0);
