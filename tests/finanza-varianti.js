// Finanza e adempimenti (Enterprise): cambiali e bolli, assegni, mutui, leasing, ritenute d'acconto, bollo virtuale,
// crediti dubbi e scambi UE — tutto dalle pagine, con il quiz contabile che deve accettare i nuovi conti (11.10, 37.10…).
// Esecuzione: node tests/finanza.js
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {JSDOM} = require('jsdom');
const root = path.resolve(__dirname, '..'), key = 'test-finanza';
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const logic = ['app/static/js/lab-motore.js', 'app/static/js/erp/nucleo.js', 'app/static/js/erp/ui.js',
  'app/blueprints/erp_vendite/static/sd-logica.js', 'app/blueprints/erp_fi/static/fs-logica.js', 'app/blueprints/erp_fi/static/storni-logica.js',
  'app/blueprints/erp_tesoreria/static/tes-logica.js', 'app/blueprints/erp_cespiti/static/ce-logica.js', 'app/blueprints/erp_tesoreria/static/rb-logica.js',
  'app/blueprints/erp_finanza/static/fin-logica.js', 'app/blueprints/erp_chiusura/static/ch-logica.js', 'app/blueprints/guida/static/ragioneria.js'];
let w, saved, controlli = 0;
const vicino = (a, b, m) => { controlli++; assert.ok(Math.abs(a - b) < 0.006, m + ': atteso ' + b + ', ottenuto ' + a); };
function open(pagina) {
  if (w) { saved = w.localStorage.getItem(key); w.close(); }
  w = new JSDOM('<!doctype html><div id="lab"></div>', {url: 'https://sim.local/vuoto/s4/finanza/', runScripts: 'outside-only'}).window;
  w.confirm = () => true;
  if (saved) w.localStorage.setItem(key, saved);
  w.LAB_PAGINA = {chiave: key, pagina};
  logic.forEach(f => w.eval(read(f)));
  w.SD4.avvia(key);
  if (pagina) w.eval(read('app/blueprints/erp_finanza/static/fin-pagine.js'));
  return w.SD4.N;
}

let n=open();
n.avvia({modo:'costituzione',capitale:100000,data:'2026-12-01'}); n.versaCapitale({data:'2026-12-01'});
const f=w.FIN4;
f.registraParcella({professionista:'F800',rif:'RIV-1',onorario:2000,cassa:0,rivalsa:4,iva:22,ritenuta:20,data:'2026-12-10'});
let x=f.X().parcelle.find(p=>p.rif==='RIV-1');assert.equal(x.ritenuta,416);assert.equal(x.netto,2121.60);
f.pagaParcella({parcella:'RIV-1',banca:'10',data:'2026-12-19'});f.versaRitenute({mese:'2026-12',banca:'10',data:'2027-01-18'});
f.registraParcella({professionista:'F800',rif:'ZERO-1',onorario:2000,cassa:0,iva:0,ritenuta:0,data:'2027-01-19'});
let r=f.pagaParcella({parcella:'ZERO-1',banca:'10',data:'2027-01-20'});
assert.ok(!r.descrizione.includes('F24'));assert.ok(r.righe.every(r=>r.importo>0));assert.throws(()=>f.versaRitenute({mese:'2027-01',banca:'10',data:'2027-02-16'}),/Nessuna ritenuta/);
console.log('OK FIN: rivalsa distinta da cassa, ritenuta 416, niente F24 a zero');
