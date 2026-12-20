// Gennaio V2 giocato per intero partendo dallo stato REALE di fine Dicembre (fixture versionata):
// stessi file JS che il server mette nelle pagine, moduli e pulsanti veri, spunte della guida V2.
// node tests/esercizio-gennaio-v2.js
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom'), {execFileSync} = require('child_process');
const root = path.resolve(__dirname, '..');
let controlli = 0, errori = 0;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const BP = ['erp_dati', 'erp_vendite', 'erp_acquisti', 'erp_produzione', 'erp_magazzino', 'erp_inventario', 'erp_spedizione', 'erp_innovazione', 'erp_qualita'];
const elenco = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c',
  'import json,sys; sys.path.insert(0,"."); from app.pagine import LABORATORI as L; print(json.dumps({k: L[k]["js"] for k in ' + JSON.stringify(BP) + '}))'], {cwd: root}).toString());
const file = f => path.join(root, f[0] === 'static' ? 'app/static' : 'app/blueprints/' + f[0].replace('.static', '') + '/static', f[1]);
const R = p => fs.readFileSync(path.join(root, p), 'utf8');
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
const EXTRA = ['app/blueprints/erp_magazzino/static/w5-safety-logica.js', 'app/blueprints/erp_spedizione/static/epal-logica.js',
  'app/blueprints/erp_spedizione/static/w5-international-logica.js', 'app/blueprints/erp_inventario/static/w5-cycle-governance.js'].filter(f => fs.existsSync(path.join(root, f)));
const GUIDA = ['magazziniere-5.js', 'magazziniere-5-v2-gennaio.js', 'magazziniere-5-v2-operazioni.js', 'magazziniere-5-v2.js']
  .map(f => 'app/blueprints/guida/static/esercizi/' + f).filter(f => fs.existsSync(path.join(root, f)));
// Fase 1: lo stesso mese si gioca su finali di Dicembre diversi (MSA_DICEMBRE_VARIANTE)
const VARIANTI = {
  fixture: S => S,
  ferro600: S => { S.wm.quant.find(q => q.lotto === 'COL-1206' && q.mat === 'FERRO').qta = 360; S.giacenze.FERRO = 600; if (S.lotti && S.lotti.FERRO && S.lotti.FERRO['COL-1206']) S.lotti.FERRO['COL-1206'].qta = 360; return S; },
  kit18: S => { S.wm.quant.find(q => q.mat === 'SL-TAGLIO' && q.ubic !== 'D200').qta = 8; S.giacenze['SL-TAGLIO'] = 18; return S; },
};
const VARIANTE = process.env.MSA_DICEMBRE_VARIANTE || 'fixture';
if (!VARIANTI[VARIANTE]) throw Error('variante sconosciuta ' + VARIANTE);
let memoria = JSON.stringify(VARIANTI[VARIANTE](JSON.parse(R('tests/fixtures/dicembre-magazzino-finale.json'))));
// il profilo personale lo calcola il SERVER (Python), come in produzione: il collaudo usa lo stesso codice
const PROFILO = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c',
  'import json,sys; sys.path.insert(0,"."); from app.blueprints.warehouse5.continuity_audit import profilo_gennaio, requisiti_gennaio; '
  + 'S=json.loads(sys.stdin.read()); print(json.dumps({"p": profilo_gennaio(S), "r": requisiti_gennaio(S)}))'], {cwd: root, input: memoria}).toString());
let w = null;
function apri(bp, pagina, query) {
  if (w) { memoria = w.localStorage.getItem(CHIAVE) || memoria; w.close(); }
  w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/x/' + pagina + (query ? '?' + query : ''), runScripts: 'outside-only'}).window;
  w.localStorage.setItem(CHIAVE, memoria);
  w.confirm = () => true; w.alert = () => {};
  w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina, slot: 'erp-ft'};
  w.eval(R('app/static/js/lab-motore.js'));
  elenco[bp].forEach(f => w.eval(fs.readFileSync(file(f), 'utf8')));
  EXTRA.forEach(f => { try { w.eval(R(f)); } catch (e) { /* ui opzionale */ } });
  w.MSA_W5V2_PROFILO = PROFILO.p;
  GUIDA.forEach(f => w.eval(R(f)));
  return w;
}
const lab = () => w.document.getElementById('lab');
const S = () => w.MSA_STATO_CORRENTE ? w.MSA_STATO_CORRENTE() : w.SD4.N.S;
const salva = () => { memoria = w.localStorage.getItem(CHIAVE) || memoria; };
const SCRITTI = [];   // valori davvero inseriti nei moduli: servono a controllare le indicazioni della guida luminosa
function fai(pref, valori, azione) {
  Object.entries(valori).forEach(([k, v]) => { SCRITTI.push({sel: '#' + pref + '-' + k, valore: String(v), pagina: w.LAB_PAGINA.pagina});
    const el = lab().querySelector('#' + pref + '-' + k);
    if (!el) throw Error('campo assente #' + pref + '-' + k + ' in ' + w.LAB_PAGINA.pagina);
    if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v);
    el.dispatchEvent(new w.Event('change'));
  });
  const b = lab().querySelector('[data-prefisso="' + pref + '"] [data-azione="' + (azione || pref) + '"]');
  if (!b) throw Error('pulsante assente ' + pref + '/' + (azione || pref) + ' in ' + w.LAB_PAGINA.pagina);
  b.click(); salva();
  const es = lab().querySelector('#' + pref + '-esito');
  if (es && es.textContent.trim()) return es.className + ' ' + es.textContent;
  const g = [...lab().querySelectorAll('.lab-esito')].filter(x => x.textContent.trim()).pop();
  return g ? g.className + ' ' + g.textContent : '';
}
const bene = (r, m) => ok(/lab-esito ok/.test(r) || /✓/.test(r), m + ' → ' + String(r).slice(0, 240));
const male = (r, m) => ok(/lab-esito ko/.test(r), m + ' → ' + String(r).slice(0, 240));
// engine diretto (stessa transazione della pagina): restituisce il messaggio o l'errore
function motore(fn, m) { try { const r = fn(); salva(); ok(true, m); return r; } catch (e) { ok(false, m + ' → ' + e.message); return null; } }
function rfTutti(data, tipo, n) {
  apri('erp_magazzino', 'rf');
  let fatti = 0;
  while (w.WM4.aperti().length) {
    const t = w.WM4.aperti()[0];
    if (tipo && t.tipo !== tipo) { ok(false, 'tipo compito atteso ' + tipo + ', trovato ' + t.tipo + ' ' + t.numero); break; }
    lab().querySelector('#rf-data').value = data;
    for (const [id, v] of [['rf-da', t.da], ['rf-udc', t.udc || t.mat], ['rf-qta', String(t.qta)], ['rf-a', t.a]]) lab().querySelector('#' + id).value = v;
    lab().querySelector('#rf-ok').click(); salva();
    const c = S().wm.compiti.find(x => x.numero === t.numero);
    if (!c || c.stato !== 'confermato') { ok(false, 'RF non confermato ' + t.numero + ' ' + lab().textContent.slice(0, 200)); break; }
    fatti++;
  }
  if (n != null) ok(fatti === n, 'RF ' + tipo + ': attesi ' + n + ', confermati ' + fatti);
  return fatti;
}
// guida: passi spuntati fino a quello indicato
function passi() { return w.MSA_ESERCIZIO.passi; }
function fino(pezzo) {
  const P = passi(), k = P.findIndex(x => x.titolo.indexOf(pezzo) >= 0);
  ok(k >= 0, 'passo della guida «' + pezzo + '»'); if (k < 0) return;
  const p = P[k];
  if (p.fatto && !p.versioneVerifica) ok(p.fatto({S: S()}), 'guida spuntata: ' + p.titolo);
}
module.exports = {SCRITTI,PROFILO, VARIANTE, apri, fai, bene, male, motore, rfTutti, fino, ok, S, lab, passi, salva, w: () => w, fine: () => ({controlli, errori})};
if (require.main === module) require('./esercizio-gennaio-v2-scenario.js');
