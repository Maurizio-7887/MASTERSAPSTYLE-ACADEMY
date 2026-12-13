// Sistema integrato S/4 — Pianificazione fabbisogni (MRP) eseguita dalle PAGINE:
// MD61 piano di vendita consumato dagli ordini cliente, MM02 vista MRP, MD01N, CO40, MD04, ricalcolo senza doppioni.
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

let p = apri('erp_dati', 'avvio');
p.fai('av', {data: '2027-01-02'}); ok(p.S().avviato === '2027-01-02', 'avvio del sistema');
p = apri('erp_costi', 'scheda'); bene(p.fai('sk', {sovrMat: '5', sovrProd: '10', tariffa: '28', lotto: '300'}), 'KZZ2 scheda di calcolo');
p = apri('erp_costi', 'calcolo'); bene(p.fai('ck', {materiale: 'TR-STD', data: '2027-02-01'}), 'CK11N TR-STD');
bene(p.fai('cr', {data: '2027-02-01'}, 'marca'), 'CK24 marca'); bene(p.fai('cr', {data: '2027-02-01'}), 'CK24 rilascia');
p = apri('erp_vendite', 'ordini');
bene(p.fai('va', {cliente: 'C100', materiale: 'TR-STD', qta: '120', data: '2027-01-10', consegna: '2027-03-15'}), 'VA01 Beta 120 pz per il 15/03');

// la pagina MRP
p = apri('erp_produzione', 'mrp');
ok(/MD61/.test(p.testo()) && /MD01N/.test(p.testo()) && /MD04/.test(p.testo()) && /CO40/.test(p.testo()), 'pagina MRP con le cinque schede');
male(p.fai('pir', {materiale: 'TR-STD', data: '2027-03-01', qta: 'tanti'}), 'MD61 quantità non numerica rifiutata');
bene(p.fai('pir', {materiale: 'TR-STD', data: '2027-03-01', qta: '900'}), 'MD61 900 TR-STD a marzo');
const pir = p.S().mrp.pir[0];
ok(p.w.MRP4.pirResiduo(pir) === 780, 'strategia 40: 900 pianificati − 120 venduti = 780 (' + p.w.MRP4.pirResiduo(pir) + ')');
male(p.fai('par', {materiale: 'FERRO', lotto: 'FX', fisso: '', sicurezza: '500', gg: '10'}), 'FX senza lotto fisso rifiutato');
bene(p.fai('par', {materiale: 'FERRO', lotto: 'FX', fisso: '1000', sicurezza: '500', gg: '10'}), 'MM02 ferro: lotto fisso 1000, sicurezza 500');
const liv = p.w.MRP4.livelli();
ok(liv['TR-STD'] === 0 && liv.FERRO > liv['TR-STD'], 'codici di basso livello: finito sopra, ferro sotto');

const giac = m => p.S().giacenze[m] || 0, comp = p.w.MRP4.componente('TR-STD');
male(p.fai('run', {data: '2026-12-01'}), 'MD01N con data anteriore all\'avvio rifiutato');
bene(p.fai('run', {data: '2027-01-12'}), 'MD01N primo lancio');
let S = p.S(), pa = S.mrp.proposte.filter(x => x.materiale === 'TR-STD');
const daCoprire = Math.max(0, 900 - giac('TR-STD'));
ok(pa.reduce((t, x) => t + x.qta, 0) === daCoprire, 'TR-STD: ordini pianificati per ' + daCoprire + ' pz (' + pa.map(x => x.qta + ' fine ' + x.fine).join(', ') + ')');
ok(pa.every(x => x.inizio <= x.fine && x.inizio >= '2027-01-12'), 'date di inizio anticipate dei giorni di produzione e mai nel passato');
const rdaMrp = () => p.S().rda.filter(r => r.mrp);
ok(rdaMrp().length > 0 && rdaMrp().every(r => r.qta % 1000 === 0 && r.stato === 'da approvare' && r.richiedente === 'MRP'), 'ferro: richieste d\'acquisto MRP a multipli di 1000 kg, da approvare');
let md = p.w.MRP4.lista('FERRO'), fine = md.righe[md.righe.length - 1].saldo;
ok(fine >= 500, 'MD04 ferro: alla fine la disponibilità resta sopra la scorta di sicurezza (' + fine + ')');
ok(md.righe.some(r => r.el === 'FbDip'), 'MD04 ferro: fabbisogni dipendenti dagli ordini pianificati');
if (comp && comp.mat === 'FERRO') ok(md.righe.filter(r => r.el === 'FbDip').reduce((t, r) => t - r.qta, 0) === comp.q * daCoprire, 'fabbisogno dipendente = ' + comp.q + ' kg × ' + daCoprire + ' pz');
ok(p.S().registrazioni.length === 0 || p.S().registrazioni.every(r => !/MRP/.test(r.descrizione)), 'la pianificazione non scrive in contabilità');

// secondo lancio: nessun doppione
const nPa = p.S().mrp.proposte.length, nRda = rdaMrp().length;
p = apri('erp_produzione', 'mrp'); bene(p.fai('run', {data: '2027-01-12'}), 'MD01N secondo lancio');
ok(p.S().mrp.proposte.length === nPa && rdaMrp().length === nRda, 'ricalcolo: proposte cancellate e rifatte, nessun doppione');

// CO40: il primo ordine pianificato diventa ordine di produzione
const primo = p.S().mrp.proposte.find(x => x.materiale === 'TR-STD');
bene(p.fai('cv', {pianificato: primo.numero}), 'CO40 conversione ' + primo.numero);
S = p.S();
const op = S.produzione[S.produzione.length - 1];
ok(op && op.materiale === 'TR-STD' && op.qta === primo.qta && op.fine === primo.fine, 'ordine di produzione con quantità e date dell\'ordine pianificato');
ok(!S.mrp.proposte.some(x => x.numero === primo.numero), 'l\'ordine pianificato convertito non esiste più');
p = apri('erp_produzione', 'mrp'); bene(p.fai('run', {data: '2027-01-12'}), 'MD01N dopo la conversione');
ok(p.S().mrp.proposte.filter(x => x.materiale === 'TR-STD').reduce((t, x) => t + x.qta, 0) === daCoprire - primo.qta, 'l\'ordine vero copre la sua parte: l\'MRP non lo ripropone');
md = p.w.MRP4.lista('TR-STD');
ok(md.righe.some(r => r.el === 'OrdPr') && md.righe.some(r => r.el === 'OrdV') && md.righe.some(r => r.el === 'FabPr'), 'MD04 TR-STD: ordine di produzione, ordine cliente e piano di vendita');
ok(/OrdPr/.test(p.fai('md', {materiale: 'TR-STD'}, 'md')), 'MD04 dalla pagina');

// una richiesta approvata è ferma: il ricalcolo non la tocca
p = apri('erp_acquisti', 'richieste');
const rda1 = p.S().rda.find(r => r.mrp && r.stato === 'da approvare');
bene(p.fai('ap', {rda: rda1.numero, decisione: 'approva', data: '2027-01-13'}), 'ME54N approvazione della richiesta MRP ' + rda1.numero);
p = apri('erp_produzione', 'mrp'); bene(p.fai('run', {data: '2027-01-13'}), 'MD01N dopo l\'approvazione');
ok(p.S().rda.some(r => r.numero === rda1.numero && r.stato === 'approvata'), 'la richiesta approvata resta');
fine = p.w.MRP4.lista('FERRO').righe.slice(-1)[0].saldo;
ok(fine >= 500 && fine < 500 + 1000 + 1e-6, 'ferro: copertura giusta, senza eccessi oltre un lotto (' + fine + ')');

console.log((errori ? '❌ ' : '✅ ') + 'MRP: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
