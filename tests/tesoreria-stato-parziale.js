// Tesoreria con uno stato in cui le Ri.Ba. hanno creato «tes» senza estratti e pagamenti (come capita a chi usa prima anticipi e Ri.Ba.):
// le pagine Pagamenti ed Estratti conto non devono rompersi.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';

const LOGICA = ['app/static/js/lab-motore.js', 'app/static/js/erp/nucleo.js', 'app/static/js/erp/ui.js', 'app/blueprints/erp_vendite/static/sd-logica.js', 'app/blueprints/erp_copa/static/copa-logica.js',
  'app/blueprints/erp_acquisti/static/mm-logica.js', 'app/blueprints/erp_produzione/static/pp-logica.js', 'app/blueprints/erp_costi/static/copc-logica.js', 'app/blueprints/erp_bpc/static/bpc-logica.js', 'app/blueprints/erp_controllo/static/co-percorso.js', 'app/blueprints/erp_magazzino/static/wm-logica.js', 'app/blueprints/erp_magazzino/static/lotti-logica.js', 'app/blueprints/erp_inventario/static/inv-logica.js', 'app/blueprints/erp_spedizione/static/sp-logica.js', 'app/blueprints/erp_tesoreria/static/tes-logica.js', 'app/blueprints/erp_valute/static/val-logica.js', 'app/blueprints/erp_paghe/static/py-logica.js', 'app/blueprints/erp_innovazione/static/in-logica.js', 'app/blueprints/erp_fi/static/storni-logica.js', 'app/blueprints/erp_fi/static/fs-logica.js', 'app/blueprints/erp_fi/static/partitari-logica.js', 'app/blueprints/erp_cespiti/static/ce-logica.js', 'app/blueprints/erp_tesoreria/static/rb-logica.js', 'app/blueprints/erp_finanza/static/fin-logica.js', 'app/blueprints/erp_chiusura/static/ch-logica.js', 'app/static/js/erp/ruoli.js',
  'app/static/js/lab-copioni.js', 'app/static/js/erp/lettore.js', 'app/static/vendor/jsbarcode-3.11.6.min.js', 'app/static/vendor/qrcode-generator-1.4.4.js', 'app/static/js/erp/etichette.js', 'app/blueprints/erp_tesoreria/static/tes-pagine.js'];
let errori = 0;
for (const pagina of ['pagamenti', 'estratti']) {
  const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/tesoreria/' + pagina, runScripts: 'outside-only'}).window;
  const iniziale = new JSDOM('<!doctype html><body></body>', {url: 'https://sim.local/', runScripts: 'outside-only'}).window;
  LOGICA.slice(0,-1).forEach(f => iniziale.eval(R(f)));
  iniziale.SD4.avvia(CHIAVE);
  iniziale.SD4.N.avvia({modo:'costituzione',data:'2026-12-01'});
  const stato = JSON.parse(iniziale.localStorage.getItem(CHIAVE));
  iniziale.close();
  stato.tes = {riba: [], factoring: [], anticipi: []};
  w.localStorage.setItem(CHIAVE, JSON.stringify(stato));
  w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina, slot: 'erp-ft'};
  try { LOGICA.forEach(f => w.eval(R(f))); } catch (e) { errori++; console.log('✗ ' + pagina + ': ' + e.message); continue; }
  if (!w.document.getElementById('lab').textContent.trim()) { errori++; console.log('✗ ' + pagina + ': pagina vuota'); }
}
if (errori) process.exit(1);
console.log('✓ tesoreria: pagamenti ed estratti si aprono anche se le Ri.Ba. hanno creato lo stato di tesoreria per prime');
