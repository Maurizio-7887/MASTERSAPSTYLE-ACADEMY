// Esercizio guidato «Pianificazione dei fabbisogni (MRP)»: ogni casella che la guida illumina esiste nella pagina indicata,
// ogni passo si spunta quando l'allievo fa l'operazione (e non prima), l'esercizio si carica nel pannello senza errori.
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

const ES = R('app/blueprints/guida/static/esercizi/mrp-pianificazione.js');
const wE = new JSDOM('<!doctype html><body></body>', {runScripts: 'outside-only'}).window; wE.eval(ES);
const PASSI = wE.MSA_ESERCIZIO.passi;
ok(wE.MSA_ESERCIZIO.codice === 'mrp-pianificazione' && PASSI.length >= 10, 'esercizio con ' + PASSI.length + ' passi');
const PAG = {'erp_produzione.mrp': ['erp_produzione', 'mrp'], 'erp_acquisti.richieste': ['erp_acquisti', 'richieste'], 'erp_acquisti.ordini': ['erp_acquisti', 'ordini']};
const fatto = id => { const x = PASSI.find(q => q.id === id); return !!(x.fatto && x.fatto({S: p.S()})); };
const caselle = () => PASSI.forEach(q => { const d = PAG[q.dove.ep]; ok(!!d, q.id + ': pagina nota ' + q.dove.ep); if (!d) return; const pg = apri(d[0], d[1]);
  (q.punti || []).filter(x => x.sel).forEach(x => ok(!!pg.lab.querySelector(x.sel), q.id + ': la casella ' + x.sel + ' esiste in ' + q.dove.ep)); });

let p = apri('erp_dati', 'avvio');
p.fai('av', {data: '2027-01-02'});
caselle();
ok(!['mrp-md61', 'mrp-par-trstd', 'mrp-par-ferro', 'mrp-run1', 'mrp-co40', 'mrp-me54n', 'mrp-me21n', 'mrp-run2'].some(fatto), 'all\'inizio nessun passo è già spuntato');
p = apri('erp_costi', 'scheda'); p.fai('sk', {sovrMat: '5', sovrProd: '10', tariffa: '28', lotto: '300'});
p = apri('erp_costi', 'calcolo'); p.fai('ck', {materiale: 'TR-STD', data: '2027-02-01'}); p.fai('cr', {data: '2027-02-01'}, 'marca'); p.fai('cr', {data: '2027-02-01'});
p = apri('erp_produzione', 'mrp');
bene(p.fai('pir', {materiale: 'TR-STD', data: '2027-03-01', qta: '600'}), 'MD61'); ok(fatto('mrp-md61'), 'spunta MD61');
ok(!fatto('mrp-par-trstd'), 'MM02 TR-STD non ancora');
bene(p.fai('par', {materiale: 'TR-STD', lotto: 'EX', sicurezza: '50', gg: '5'}), 'MM02 TR-STD'); ok(fatto('mrp-par-trstd'), 'spunta MM02 TR-STD');
bene(p.fai('par', {materiale: 'FERRO', lotto: 'FX', fisso: '1000', sicurezza: '500', gg: '10'}), 'MM02 FERRO'); ok(fatto('mrp-par-ferro'), 'spunta MM02 FERRO');
ok(!fatto('mrp-run1'), 'MD01N non ancora');
bene(p.fai('run', {data: '2027-02-02'}), 'MD01N'); ok(fatto('mrp-run1'), 'spunta MD01N');
ok(p.S().mrp.proposte.some(x => x.materiale === 'TR-STD') && p.S().rda.some(r => r.mrp), 'proposte per TR-STD e richieste del ferro');
ok(!fatto('mrp-co40'), 'CO40 non ancora');
p = apri('erp_produzione', 'mrp'); bene(p.fai('cv', {pianificato: p.S().mrp.proposte.find(x => x.materiale === 'TR-STD').numero}), 'CO40'); ok(fatto('mrp-co40'), 'spunta CO40');
ok(!fatto('mrp-me54n'), 'ME54N non ancora');
p = apri('erp_acquisti', 'richieste'); const rr = p.S().rda.find(r => r.mrp && r.stato === 'da approvare');
bene(p.fai('ap', {rda: rr.numero, decisione: 'approva', data: '2027-02-03'}), 'ME54N'); ok(fatto('mrp-me54n'), 'spunta ME54N');
ok(!fatto('mrp-me21n'), 'ME21N non ancora');
p = apri('erp_acquisti', 'ordini'); bene(p.fai('me', {rda: rr.numero, fornitore: 'F100', prezzo: '0.95', data: '2027-02-03'}), 'ME21N dalla richiesta'); ok(fatto('mrp-me21n'), 'spunta ME21N');
ok(!fatto('mrp-run2'), 'secondo MD01N non ancora');
p = apri('erp_produzione', 'mrp'); bene(p.fai('run', {data: '2027-02-04'}), 'MD01N di nuovo'); ok(fatto('mrp-run2'), 'spunta secondo MD01N');
ok(p.S().rda.some(r => r.numero === rr.numero && r.stato === 'ordinata') && p.S().produzione.some(o => o.pianificato), 'ordine di produzione e richiesta ordinata restano dopo il ricalcolo');
ok(PASSI.every(q => !q.fatto || q.fatto({S: p.S()})), 'alla fine tutti i passi con controllo sono spuntati');
// il pannello carica l'esercizio senza errori
const wp = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/produzione/mrp', runScripts: 'outside-only'}).window, errp = [];
wp.addEventListener('error', ev => errp.push(ev.message));
wp.LAB_PAGINA = {chiave: CHIAVE, pagina: 'mrp', slot: 'erp-ft'}; if (memoria) wp.localStorage.setItem(CHIAVE, memoria);
try { LOGICA.concat(['app/blueprints/erp_produzione/static/pp-pagine.js']).forEach(f => wp.eval(R(f)));
  wp.MSA_GUIDA = {esercizio: 'mrp-pianificazione', chiave: CHIAVE, versione: 'vuoto', url: {'erp_produzione.mrp': '/vuoto/s4/produzione/mrp'}};
  wp.eval(ES); wp.eval(R('app/blueprints/guida/static/ragioneria.js')); wp.eval(R('app/blueprints/guida/static/pannello.js'));
} catch (x) { errp.push(x.message); }
ok(!errp.length, 'pannello della guida con l\'esercizio MRP senza errori ' + errp.join(' · '));

console.log((errori ? '❌ ' : '✅ ') + 'esercizio guidato MRP: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
