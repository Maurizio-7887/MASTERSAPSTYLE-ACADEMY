// Sistema integrato S/4 — VF04 lista di fatturazione con elaborazione collettiva e F150 programma di sollecito, dalle PAGINE.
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

const piu = (d, g) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + g); return x.toISOString().slice(0, 10); };
let p = apri('erp_dati', 'avvio');
p.fai('av', {data: '2027-01-02'}); ok(p.S().avviato === '2027-01-02', 'avvio del sistema');
p = apri('erp_vendite', 'ordini');
bene(p.fai('va', {cliente: 'C100', materiale: 'TR-STD', qta: '100', data: '2027-01-05'}), 'VA01 Beta 100 TR-STD');
bene(p.fai('va', {cliente: 'C200', materiale: 'TR-ALTA', qta: '50', data: '2027-01-05'}), 'VA01 Delta 50 TR-ALTA');
const ordini = p.S().ordini.slice(-2).map(o => o.numero);
p = apri('erp_vendite', 'consegne');
ordini.forEach(n => bene(p.fai('vl', {ordine: n, data: '2027-01-08'}), 'VL01N consegna ' + n));
// VF04
p = apri('erp_vendite', 'fatture');
ok(/VF04/.test(p.testo()) && p.lab.querySelectorAll('.vf4-sel').length === 2, 'lista di fatturazione con 2 consegne selezionate');
ok(p.w.SD4.daFatturare('2027-01-07').length === 0, 'il filtro per data esclude le consegne successive');
const nf = p.S().fatture.length;
p.lab.querySelector('#vf4-data').value = '2027-01-01'; p.lab.querySelector('#vf4-vai').click();
ok(/ko/.test(p.lab.querySelector('#vf4-esito').className) && p.S().fatture.length === nf, 'data fattura anteriore alle consegne: nessuna fattura, errori nel registro');
p.lab.querySelector('#vf4-data').value = '2027-01-10'; p.lab.querySelector('#vf4-vai').click(); memoria = p.w.localStorage.getItem(CHIAVE);
ok(p.S().fatture.length === nf + 2, 'VF04: 2 fatture in un colpo (' + (p.S().fatture.length - nf) + ')');
ok(/2 fatture/.test(p.lab.querySelector('#vf4-esito').textContent), 'registro dell\'elaborazione collettiva');
let errore = ''; try { p.w.SD4.fatturaCollettiva({consegne: [p.S().consegne[p.S().consegne.length - 1].numero], data: '2027-01-11'}); } catch (e) { errore = e.message; }
ok(/già fatturata/.test(errore), 'consegna già fatturata scartata con il motivo');
// F150
const TS = p.w.TS4, part = c => TS.partite('cliente', c, '2027-03-31').find(x => x.doc === p.S().fatture.find(f => f.cliente === c && f.tipo === 'F2').numero);
const scB = part('C100').scadenza, scD = part('C200').scadenza;
ok(scB > '2027-01-10', 'scadenza della fattura dalle condizioni di pagamento (' + scB + ')');
const nreg = p.S().registrazioni.length;
p = apri('erp_vendite', 'solleciti');
male(p.fai('se', {data: piu(scB, -1)}), 'prima della scadenza: niente da sollecitare');
const d1 = piu(scB, 20);
bene(p.fai('se', {data: d1}), 'F150 a 20 giorni dalla scadenza');
let sol = p.S().solleciti, idB = part('C100').id;
ok(sol.livelli[idB].livello === 1, '20 giorni di ritardo ma primo giro: livello 1, non 2 (' + sol.livelli[idB].livello + ')');
const prop = p.w.SD4.propostaSolleciti(piu(d1, 5)).find(x => x.id === idB);
ok(prop && /14 giorni/.test(prop.escluso), 'dopo 5 giorni il cliente è escluso: intervallo minimo 14 giorni');
// blocco della partita di Delta (contestazione)
const idD = part('C200').id;
bene(p.fai('sb', {partita: idD, motivo: 'contestazione merce'}), 'blocco del sollecito sulla fattura di Delta');
const d2 = piu(d1, 15);
bene(p.fai('se', {data: d2}), 'F150 secondo giro');
sol = p.S().solleciti;
ok(sol.livelli[idB].livello === 2, 'Beta sale al livello 2 (' + sol.livelli[idB].livello + ')');
ok(sol.livelli[idD].livello === 1, 'Delta resta al livello 1: partita bloccata');
ok(/bloccata/.test(p.w.SD4.propostaSolleciti(d2).find(x => x.id === idD).escluso), 'proposta: la partita bloccata compare con il motivo');
ok(p.S().registrazioni.length === nreg, 'il sollecito non registra in contabilità');
// Beta paga tutto: esce dal sollecito
p = apri('erp_vendite', 'incassi');
const totB = part('C100').aperto;
bene(p.fai('in', {cliente: 'C100', importo: String(totB), data: piu(d2, 1)}), 'F-28 Beta paga ' + totB);
ok(!p.w.SD4.propostaSolleciti(piu(d2, 30)).some(x => x.partner === 'C100'), 'partita pagata: Beta non viene più sollecitata');
p = apri('erp_vendite', 'solleciti');
bene(p.fai('ss', {partita: idD}), 'blocco tolto');
ok(p.w.SD4.propostaSolleciti(piu(d2, 30)).some(x => x.id === idD && !x.escluso), 'Delta torna nel sollecito');
ok(/Solleciti eseguiti/.test(p.testo()) && /primo sollecito/.test(p.testo()), 'registro dei solleciti con le lettere');

console.log((errori ? '❌ ' : '✅ ') + 'VF04 e F150: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
