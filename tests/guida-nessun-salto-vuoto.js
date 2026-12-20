// Un'allieva appena iscritta (lavoro vuoto) deve partire dal primo passo: nessun passo con verifica automatica
// può risultare «fatto» su un'azienda che non esiste ancora. Il 20/12/2026 tre passi del blocco 2027
// (TFR e F24) risultavano fatti «perché non c'era niente da versare»: la guida considerava letti tutti i passi
// precedenti e portava le allieve nuove al passo 261.
const {JSDOM} = require('jsdom'); const fs = require('fs'); const path = require('path');
const d = path.join(__dirname, '../app/blueprints/guida/static/esercizi/');
let errori = 0;
for (const [cod, pre] of [['dicembre-wms', ['dicembre-wms-legacy', 'cpm-formas']]]) {
  const w = new JSDOM('<body></body>', {runScripts: 'outside-only', url: 'https://x.local/'}).window;
  w.MSA_GUIDA = {esercizio: cod, url: {}};
  pre.concat([cod]).forEach(f => w.eval(fs.readFileSync(d + f + '.js', 'utf8')));
  const vuoto = {registrazioni: [], pianoDeiConti: [], movimenti: []};
  w.MSA_ESERCIZIO.passi.forEach((p, i) => {
    if (i === 0 || typeof p.fatto !== 'function') return;
    let v = false;
    try { v = !!p.fatto({S: vuoto, k: () => false, t: () => false, d: () => false, ev: () => false}); } catch (e) { v = false; }
    if (v) { errori++; console.log('✗ ' + cod + ' passo ' + (i + 1) + ' «' + p.titolo + '» risulta fatto su un lavoro vuoto'); }
  });
}
console.log(errori ? '✗ ' + errori + ' passi fatti su lavoro vuoto' : '✓ nessun passo fatto su un lavoro vuoto');
process.exit(errori ? 1 : 0);
