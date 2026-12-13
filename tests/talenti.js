// Gestione dei talenti dalle PAGINE vere sull'azienda finale di Dicembre (tests/dicembre-wms-finale.json): competenze e gap,
// corso con fattura dell'ente, obiettivi pesati con un indicatore letto dalla Qualità, valutazione, premio nel cedolino di
// gennaio 2027 (INPS e IRPEF marginale) e invarianza dei cedolini senza premio. node tests/talenti.js
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom'), {execFileSync} = require('child_process');
const root = path.resolve(__dirname, '..');
let controlli = 0, errori = 0;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const vicino = (a, b, m) => ok(Math.abs(a - b) < 0.011, m + ': atteso ' + b + ', ottenuto ' + a);
const finale = path.join(__dirname, 'dicembre-wms-finale.json');
if (!fs.existsSync(finale)) { console.log('✗ manca tests/dicembre-wms-finale.json: esegui prima npm run test:dicembre-wms'); process.exit(1); }
const elenco = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c',
  'import json,sys; sys.path.insert(0,"."); from app.pagine import LABORATORI as L; print(json.dumps({k: L[k]["js"] for k in ["erp_talenti","erp_qualita","erp_paghe"]}))'], {cwd: root}).toString());
const file = f => path.join(root, f[0] === 'static' ? 'app/static' : 'app/blueprints/' + f[0].replace('.static', '') + '/static', f[1]);
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
let memoria = fs.readFileSync(finale, 'utf8'), w = null;
function apri(bp, pagina) {
  if (w) { memoria = w.localStorage.getItem(CHIAVE); w.close(); }
  w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/x/' + pagina, runScripts: 'outside-only'}).window;
  w.localStorage.setItem(CHIAVE, memoria); w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina, slot: 'erp-ft'};
  w.eval(fs.readFileSync(path.join(root, 'app/static/js/lab-motore.js'), 'utf8'));
  elenco[bp].forEach(f => w.eval(fs.readFileSync(file(f), 'utf8')));
}
const lab = () => w.document.getElementById('lab'), S = () => w.SD4.N.S;
function fai(pref, valori, azione) {
  Object.entries(valori).forEach(([k, v]) => { const el = lab().querySelector('#' + pref + '-' + k); if (!el) throw Error('campo assente #' + pref + '-' + k); el.value = String(v); el.dispatchEvent(new w.Event('change')); });
  const b = lab().querySelector('[data-prefisso="' + pref + '"] [data-azione="' + (azione || pref) + '"]'); if (!b) throw Error('pulsante assente ' + pref);
  b.click(); return (lab().querySelector('#' + pref + '-esito') || lab().querySelector('.lab-esito-globale') || {}).textContent || '';
}
const bene = (t, m) => ok(/✓ Registrato/.test(t), m + ' → ' + t.slice(0, 220));
const male = (t, re, m) => ok(/⛔/.test(t) && re.test(t), m + ' → ' + t.slice(0, 220));
const sara = () => { const s = lab().querySelector('select[id$="-matricola"]'); s.value = '00002'; s.onchange.call(s); };
const saldo = c => Math.round(S().registrazioni.reduce((t, r) => t + r.righe.filter(x => x.conto === c).reduce((u, x) => u + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0), 0) * 100) / 100;
const marchi = () => !/(?<![\w/])(SAP|S\/4|Fiori|Dynamics|Business Central|Microsoft|SuccessFactors)(?![\w])/.test(lab().textContent);

// cedolino di gennaio 2027 di Sara SENZA premio (riferimento)
apri('erp_paghe', 'cedolino');
w.PY4.calcola({periodo: '2027-01'}); const rif = JSON.parse(JSON.stringify(w.PY4.H().cedolini.filter(c => c.periodo === '2027-01')));
ok(rif.length === 3 && rif.every(c => !c.premio), 'tre cedolini di gennaio senza premio');
// ── competenze ──
apri('erp_talenti', 'competenze'); ok(marchi() && /Matrice delle competenze/.test(lab().textContent), 'pagina competenze senza marchi');
apri('erp_talenti', 'competenze');
const pr = sel => { const s = lab().querySelector('#vc-matricola'); s.value = '00002'; s.onchange.call(s); };
pr(); bene(fai('vc', {matricola: '00002', data: '2027-01-10', l_MIG: '2', l_DIS: '2', l_QUAL: '1', l_SIC: '2'}), 'livelli di Sara');
const g = w.TA4.gap().filter(x => x.matricola === '00002');
ok(g.find(x => x.cod === 'MIG').gap === 1 && g.find(x => x.cod === 'QUAL').gap === 1 && g.find(x => x.cod === 'DIS').gap === 0, 'gap di Sara: MIG 1, QUAL 1, DIS 0');
pr(); male(fai('fo', {matricola: '00002', competenza: 'DIS', titolo: 'Disegno tecnico', ore: '8', data: '2027-01-12'}), /già il livello/, 'niente corso senza gap');
pr(); bene(fai('fo', {matricola: '00002', competenza: 'MIG', titolo: 'Saldatura MIG su tubolari sottili', ore: '16', costo: '480', fornitore: 'F300', validita: '', data: '2027-01-12'}), 'corso esterno pianificato');
const corso = w.TA4.T().corsi[0].numero, prima54 = saldo('54');
apri('erp_talenti', 'competenze');
male(fai('fc', {corso: corso, livello: '3', rif: '', data: '2027-01-30'}), /fattura/, 'serve la fattura dell’ente');
apri('erp_talenti', 'competenze');
bene(fai('fc', {corso: corso, livello: '3', rif: 'FOR-27', iva: '22', data: '2027-01-30'}), 'corso completato con fattura');
vicino(saldo('54') - prima54, 480, 'costo della formazione sul 54');
ok(w.TA4.livello('00002', 'MIG') === 3, 'livello MIG salito a 3');
// ── qualità: la resa al primo passaggio che diventerà un indicatore ──
apri('erp_qualita', 'lotti'); fai('gl', {});
const lt = d => S().qm.lotti.find(l => l.mat === 'TR-STD' && l.data === d);
[['2026-12-12', {c_SALD: 'no', difettosi: 8}, {codice: 'RP', rifiutata: '50', motivo: 'saldature porose da ripassare', data: '2026-12-13'}], ['2027-02-05', {c_SALD: 'si', difettosi: 0}, {codice: 'A', data: '2027-02-05'}]].forEach(([d, r, u]) => {
  w.QM4.risultati(Object.assign({lotto: lt(d).numero, data: d, esaminati: lt(d).campione, c_ALT: '1100', c_LARG: '2000', c_ZINC: '85'}, r)); w.QM4.decisione(Object.assign({lotto: lt(d).numero}, u)); });
ok(w.QM4.report().primaPassata === 87.5, 'resa al primo passaggio 87,5%');
// ── obiettivi ──
apri('erp_talenti', 'obiettivi'); sara();
const ob = v => { lab().dataset.dip = '00002'; const s = lab().querySelector('#ob-matricola'); s.value = '00002'; s.onchange.call(s); return fai('ob', Object.assign({matricola: '00002', anno: '2027'}, v)); };
bene(ob({descrizione: 'Resa al primo passaggio delle transenne', fonte: 'qm-resa', verso: 'piu', target: '95', um: '%', peso: '50'}), 'obiettivo resa (dalla Qualità)');
bene(ob({descrizione: 'Corsi di aggiornamento completati', fonte: 'manuale', verso: 'piu', target: '1', um: 'corsi', peso: '30'}), 'obiettivo formazione');
male(ob({descrizione: 'Filo di saldatura sprecato', fonte: 'manuale', verso: 'meno', target: '20', um: 'kg', peso: '30'}), /superano il 100%/, 'pesi oltre 100');
bene(ob({descrizione: 'Filo di saldatura sprecato', fonte: 'manuale', verso: 'meno', target: '20', um: 'kg', peso: '20'}), 'obiettivo scarti di filo');
const obs = w.TA4.T().obiettivi;
apri('erp_talenti', 'obiettivi'); sara();
bene(fai('cs', {obiettivo: obs[0].numero}), 'consuntivo letto dalla Qualità');
vicino(w.TA4.T().obiettivi[0].consuntivo, 87.5, 'consuntivo resa');
apri('erp_talenti', 'obiettivi'); sara(); bene(fai('cs', {obiettivo: obs[1].numero, valore: '1'}), 'consuntivo corsi');
apri('erp_talenti', 'obiettivi'); sara();
male(fai('va', {matricola: '00002', anno: '2027', data: '2027-02-20', commento: 'ottimo lavoro in saldatura quest’anno'}), /consuntivo/, 'non si valuta con consuntivi mancanti');
apri('erp_talenti', 'obiettivi'); sara(); bene(fai('cs', {obiettivo: obs[2].numero, valore: '25'}), 'consuntivo filo');
const sch = w.TA4.scheda('00002', '2027');
vicino(sch.punteggio, 92.05, 'punteggio 87,5/95×50 + 100×30 + 20/25×20');
apri('erp_talenti', 'obiettivi'); sara();
bene(fai('va', {matricola: '00002', anno: '2027', data: '2027-02-20', commento: 'saldature migliorate dopo il corso; ridurre lo spreco di filo'}), 'valutazione');
const v = w.TA4.T().valutazioni[0];
vicino(v.ral, 29250, 'RAL 2.250 × 13'); vicino(v.premio, Math.round(1170 * 92.05) / 100, 'premio 4% RAL × punteggio');
apri('erp_talenti', 'obiettivi'); sara();
bene(fai('pp', {matricola: '00002', anno: '2027', periodo: '2027-01'}), 'premio alle Paghe (cedolino già calcolato: va ricalcolato)');
// ── cedolino con premio ──
apri('erp_paghe', 'cedolino'); w.PY4.calcola({periodo: '2027-01'});
const con = w.PY4.H().cedolini.filter(c => c.periodo === '2027-01'), cs = con.find(c => c.matricola === '00002'), saraRif = rif.find(c => c.matricola === '00002');
vicino(cs.premio, v.premio, 'premio nel cedolino'); vicino(cs.lordo - saraRif.lordo, v.premio, 'lordo + premio');
vicino(cs.inpsDip - saraRif.inpsDip, Math.round(v.premio * 9.19) / 100, 'INPS 9,19% sul premio');
ok(cs.irpef > saraRif.irpef && cs.netto > saraRif.netto, 'più IRPEF e più netto');
vicino(cs.irpef - saraRif.irpef, Math.round((v.premio - (cs.inpsDip - saraRif.inpsDip)) * 23) / 100, 'IRPEF del premio al 23%: imponibile annuo di Sara (2.250 − INPS) × 13 ≈ 26.560, sotto i 28.000');
['00001', '00003'].forEach(m => ok(JSON.stringify(Object.assign({}, con.find(c => c.matricola === m), {numero: 0})) === JSON.stringify(Object.assign({}, rif.find(c => c.matricola === m), {numero: 0})), 'cedolino di ' + m + ' invariato'));
w.close();
console.log((errori ? '✗ ' + errori + ' errori su ' : '✓ gestione dei talenti: ') + controlli + ' controlli');
process.exit(errori ? 1 : 0);
