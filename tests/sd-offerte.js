// Sistema integrato S/4 — Prevendita SD dalle PAGINE: offerta VA21, contratto quadro VA41, ordine con riferimento (prezzi copiati),
// validità, quantità residue, offerta persa, flusso documenti, consegna e fattura dell'ordine nato dall'offerta.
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
p = apri('erp_vendite', 'offerte');
ok(/VA21/.test(p.testo()) && /VA41/.test(p.testo()) && /con riferimento/.test(p.testo()), 'pagina offerte e contratti');
male(p.fai('of', {cliente: 'C300', materiale: 'TR-STD', qta: '400', data: '2027-01-05', validaFino: '2027-01-01'}), 'validità prima della data rifiutata');
bene(p.fai('of', {cliente: 'C300', materiale: 'TR-STD', qta: '400', data: '2027-01-05', validaFino: '2027-01-31'}), 'VA21 Gamma 400 pz');
const off = p.S().offerte[0];
ok(off.numero === '20000001' && off.prezzi.prezzo === 60 && off.prezzi.scontoQPerc === 4 && Math.abs(off.prezzi.netto - 23040) < 0.006, 'offerta: 400 × 60 − 4 % = 23.040 (' + off.prezzi.netto + ')');
ok(p.S().registrazioni.length === 1 || p.S().registrazioni.every(r => !/offerta/i.test(r.descrizione)), 'l\'offerta non scrive in contabilità');
// il listino cambia dopo l'offerta
p = apri('erp_dati', 'condizioni'); bene(p.fai('vk', {tipo: 'PR00', cliente: '', materiale: 'TR-STD', valore: '65'}), 'VK11 nuovo listino TR-STD 65');
p = apri('erp_vendite', 'offerte');
male(p.fai('rf', {documento: off.numero, qta: '500', data: '2027-01-10'}), 'più della quantità offerta rifiutato');
bene(p.fai('rf', {documento: off.numero, qta: '250', data: '2027-01-10'}), 'VA01 con riferimento all\'offerta, 250 pz');
let o = p.S().ordini[p.S().ordini.length - 1];
ok(o.prezzi.prezzo === 60 && o.prezzi.scontoQPerc === 4 && Math.abs(o.prezzi.netto - 14400) < 0.006, 'prezzo e sconto copiati dall\'offerta, non dal nuovo listino: 250 × 60 − 4 % = 14.400 (' + o.prezzi.netto + ')');
ok(o.riferimento && o.riferimento.tipo === 'AG' && o.riferimento.numero === off.numero, 'ordine legato all\'offerta');
ok(p.S().offerte[0].ordinato === 250 && p.S().offerte[0].stato === 'aperta', 'offerta ordinata in parte, resta aperta');
male(p.fai('rf', {documento: off.numero, qta: '100', data: '2027-02-05'}), 'offerta scaduta: ordine rifiutato');
p = apri('erp_vendite', 'ordini'); bene(p.fai('va', {cliente: 'C300', materiale: 'TR-STD', qta: '250', data: '2027-01-10'}), 'VA01 normale per confronto');
const norm = p.S().ordini[p.S().ordini.length - 1];
ok(norm.prezzi.prezzo === 65 && norm.prezzi.scontoQPerc === 2, 'l\'ordine normale usa il listino nuovo e lo scaglione di 250 pz (65 €, 2 %)');
// offerta persa
p = apri('erp_vendite', 'offerte'); bene(p.fai('of', {cliente: 'C200', materiale: 'TR-ALTA', qta: '100', data: '2027-01-06'}), 'VA21 Delta 100 pz');
const off2 = p.S().offerte[1]; ok(off2.validaFino === '2027-02-05', 'validità predefinita 30 giorni');
male(p.fai('rx', {offerta: off2.numero, motivo: ''}), 'rifiuto senza motivo rifiutato');
bene(p.fai('rx', {offerta: off2.numero, motivo: 'prezzo troppo alto'}), 'VA22 offerta persa');
male(p.fai('rf', {documento: off2.numero, qta: '10', data: '2027-01-12'}), 'offerta rifiutata non si ordina');
ok(Math.abs(p.w.SD4.conversione().perc - 50) < 0.01, 'tasso di conversione 250 / 500 = 50 %');
// contratto quadro
male(p.fai('mk', {cliente: 'C100', materiale: 'TR-STD', qta: '1200', inizio: '2027-12-31', fine: '2027-01-02'}), 'fine prima dell\'inizio rifiutata');
bene(p.fai('mk', {cliente: 'C100', materiale: 'TR-STD', qta: '1200', inizio: '2027-01-02', fine: '2027-12-31'}), 'VA41 Beta 1.200 pz');
const kk = p.S().contratti[0]; ok(kk.numero === '40000001' && kk.prezzi.scontoQPerc === 4 && kk.prezzi.prezzo === 65, 'contratto: sconto dello scaglione 1.200 pz (4 %) al listino di oggi');
bene(p.fai('rf', {documento: kk.numero, qta: '100', data: '2027-03-01'}), 'ordine di richiamo 100 pz');
o = p.S().ordini[p.S().ordini.length - 1];
ok(o.prezzi.scontoQPerc === 4 && o.riferimento.tipo === 'MK' && p.S().contratti[0].richiamato === 100, '100 pz con lo sconto del contratto (4 % invece del 2 %)');
male(p.fai('rf', {documento: kk.numero, qta: '1101', data: '2027-03-02'}), 'oltre il residuo del contratto rifiutato');
male(p.fai('rf', {documento: kk.numero, qta: '10', data: '2028-01-05'}), 'richiamo fuori dal periodo rifiutato');
// flusso documenti, consegna e fattura dell'ordine nato dall'offerta
const fl = p.w.SD4.flusso(p.S().ordini.find(x => x.riferimento && x.riferimento.tipo === 'AG').numero);
ok(fl[0].tipo === 'Offerta (AG)' && fl[1].tipo === 'Ordine cliente', 'flusso documenti: offerta → ordine');
p = apri('erp_vendite', 'consegne'); bene(p.fai('vl', {ordine: x => x === p.S().ordini.find(y => y.riferimento && y.riferimento.tipo === 'AG').numero, data: '2027-01-15'}), 'VL01N consegna dell\'ordine da offerta');
p = apri('erp_vendite', 'fatture'); bene(p.fai('vf', {consegna: x => x, data: '2027-01-20'}), 'VF01 fattura');
const f = p.S().fatture[p.S().fatture.length - 1];
ok(Math.abs(f.netto - 14400) < 0.006 || Math.abs((f.prezzi || {}).netto - 14400) < 0.006, 'la fattura riporta il netto concordato nell\'offerta (' + (f.netto || (f.prezzi || {}).netto) + ')');

console.log((errori ? '❌ ' : '✅ ') + 'SD prevendita: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
