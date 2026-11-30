// Solo dati sintetici. node tests/solo-online.js
// Le copie offline si bloccano da sole se aperte come file; il velo «Sei offline» compare senza rete e sparisce al ritorno.
const fs = require('fs'), path = require('path'), assert = require('assert'), {JSDOM} = require('jsdom');
const root = path.join(__dirname, '..');
for (const f of ['app/static/docs/ferro-transenne-vuoto-file-unico.html', 'app/static/docs/ferro-transenne-completo-file-unico.html', 'app/blueprints/portale/materiali_uf9/Laboratorio_2_Inventari_UF9_Firenze.html']) {
  const html = fs.readFileSync(path.join(root, f), 'utf8');
  assert.ok(html.indexOf('SOLO ONLINE') < html.indexOf('<script', html.indexOf('</script>') + 1) || html.indexOf('SOLO ONLINE') < 3000, 'guard in testa: ' + f);
  const guard = html.match(/<script>\/\* SOLO ONLINE[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g, '');
  const off = new JSDOM('<!doctype html><body>x</body>', {url: 'file:///Users/allieva/Desktop/e.html', runScripts: 'outside-only'});
  off.window.eval(guard);
  assert.ok(off.window.document.body.textContent.includes('solo online'), 'file:// bloccato: ' + f);
  const on = new JSDOM('<!doctype html><body><p>app</p></body>', {url: 'https://erp.example/x.html', runScripts: 'outside-only'});
  on.window.eval(guard);
  assert.ok(on.window.document.body.textContent.includes('app'), 'online non bloccato: ' + f);
}
const js = fs.readFileSync(path.join(root, 'app/blueprints/sincronia/static/sincronia.js'), 'utf8');
const w = new JSDOM('<!doctype html><body><p>x</p></body>', {url: 'https://erp.example/', runScripts: 'outside-only'}).window;
w.MSA_SYNC = {csrf: 't', battito: false, urlBattito: '/api/battito'};
let rete = true; Object.defineProperty(w.navigator, 'onLine', {get: () => rete});
w.eval(js);
assert.ok(!w.document.body.textContent.includes('Sei offline'));
rete = false; w.dispatchEvent(new w.Event('offline'));
assert.ok(w.document.body.textContent.includes('Sei offline'), 'velo offline');
rete = true; w.dispatchEvent(new w.Event('online'));
assert.ok(!w.document.body.textContent.includes('Sei offline'), 'velo tolto');
console.log('OK solo online: copie offline bloccate, velo senza rete');
