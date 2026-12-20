// sincronia.js in jsdom con un fetch finto: stato dal server, salvataggio, lavoro non salvato che vince, cambio allievo.
const {JSDOM} = require('jsdom');
const fs = require('fs');
const JS = fs.readFileSync(__dirname + '/../app/blueprints/sincronia/static/sincronia.js', 'utf8');
const K = 'ferro-transenne-fi-2026-vuoto-civilistico';
let errori = 0, store = {}, revServer = 3, stato409 = null;
const ok = (c, m) => { if (!c) { errori++; console.log('✗', m); } };
const attesa = ms => new Promise(r => setTimeout(r, ms));

function pagina(sync, rispostaStato = 200) {
  const inviati = [];
  const dom = new JSDOM('<!doctype html><body></body>', {url: 'https://sim.local/vuoto/', runScripts: 'outside-only', pretendToBeVisual: true});
  const w = dom.window;
  Object.entries(store).forEach(([k, v]) => w.localStorage.setItem(k, v));
  w.fetch = (url, o) => { inviati.push({url, corpo: JSON.parse(o.body), csrf: o.headers['X-CSRF']}); if (url.includes('/api/stato')) revServer++;
    return Promise.resolve({ok: rispostaStato === 200, status: rispostaStato, json: () => Promise.resolve(rispostaStato === 409 ? {rev: revServer, stato: stato409} : {rev: revServer})}); };
  w.MSA_SYNC = Object.assign({versione: 'vuoto', chiave: K, utente: 7, csrf: 'T', rev: 0, stato: null, urlStato: '/api/stato/vuoto', urlBattito: '/api/battito', battito: true}, sync);
  w.eval(JS);
  const salva = () => { store = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); store[k] = w.localStorage.getItem(k); } };
  return {w, inviati, salva, chiudi: () => { salva(); w.close(); }};
}

(async () => {
  // 1. il server ha il lavoro: finisce nel localStorage prima del simulatore
  let p = pagina({stato: '{"n":1}', rev: 3});
  ok(p.w.localStorage.getItem(K) === '{"n":1}', 'stato del server nel localStorage');
  ok(p.inviati.some(x => x.url === '/api/battito' && x.csrf === 'T'), 'battito all\'apertura');
  // 2. il simulatore salva → dopo 1,5 s arriva al server
  p.w.localStorage.setItem(K, '{"n":2}');
  ok(p.w.localStorage.getItem('msa-sporco-vuoto') === '1', 'segnale di lavoro non salvato');
  await attesa(1700);
  const s = p.inviati.filter(x => x.url === '/api/stato/vuoto');
  ok(s.length === 1 && s[0].corpo.stato === '{"n":2}' && s[0].corpo.csrf === 'T', 'salvataggio inviato al server');
  ok(p.w.localStorage.getItem('msa-sporco-vuoto') === null, 'conferma del server: segnale tolto');
  // 3. salvataggio interrotto dal cambio pagina: alla pagina dopo vince il lavoro locale e riparte l'invio
  p.w.localStorage.setItem(K, '{"n":3}');
  p.chiudi();
  p = pagina({stato: '{"n":2}', rev: revServer});
  ok(p.w.localStorage.getItem(K) === '{"n":3}', 'il lavoro locale non salvato non viene sovrascritto');
  await attesa(1700);
  ok(p.inviati.some(x => x.url === '/api/stato/vuoto' && x.corpo.stato === '{"n":3}'), 'il lavoro locale viene ricaricato sul server');
  p.chiudi();
  // 3b. il docente ha passato il suo lavoro all'allievo: il server è più nuovo del browser e vince anche sul lavoro in sospeso
  store[K] = '{"n":4}'; store['msa-sporco-vuoto'] = '1';
  p = pagina({stato: '{"docente":1}', rev: revServer + 5});
  ok(p.w.localStorage.getItem(K) === '{"docente":1}', 'lavoro passato dal docente: vince sul browser');
  ok(p.w.localStorage.getItem('msa-sporco-vuoto') === null, 'lavoro passato dal docente: niente da ricaricare');
  p.chiudi();
  // 4. un altro allievo sullo stesso browser non eredita il lavoro
  store[K] = '{"altro":1}'; store['msa-sporco-vuoto'] = '1';
  p = pagina({utente: 8, stato: null});
  ok(p.w.localStorage.getItem(K) === null, 'lavoro di un altro allievo tolto dal browser');
  await attesa(1700);
  ok(!p.inviati.some(x => x.url === '/api/stato/vuoto'), 'e non viene caricato a nome del nuovo allievo');
  p.chiudi();
  // 5. area allievo (senza simulatore): carica il lavoro rimasto in sospeso
  store = {[K]: '{"n":9}', 'msa-sporco-vuoto': '1', 'msa-utente': '7'};
  p = pagina({chiave: undefined, versione: undefined, stato: undefined});
  await attesa(50);
  ok(p.inviati.some(x => x.url === '/api/stato/vuoto' && x.corpo.stato === '{"n":9}'), 'area allievo: lavoro in sospeso caricato');
  ok(p.w.localStorage.getItem('msa-sporco-vuoto') === null, 'area allievo: segnale tolto dopo la conferma');
  p.chiudi();
  // 7. PROTEZIONE: un lavoro locale vuoto o incompleto (stesso browser, memoria svuotata, altra scheda) non sostituisce quello del server
  const pieno = JSON.stringify({lab: 'erp', registrazioni: [{n: 1}, {n: 2}, {n: 3}]});
  const vuotoErp = JSON.stringify({lab: 'erp', registrazioni: []});
  store = {[K]: vuotoErp, 'msa-sporco-vuoto': '1', 'msa-utente': '7', 'msa-rev-vuoto': String(revServer)};
  p = pagina({stato: pieno, rev: revServer});
  ok(p.w.localStorage.getItem(K) === pieno, 'protezione: il lavoro del server vince su uno stato locale più povero');
  ok(p.w.localStorage.getItem('msa-copia-vuoto') === vuotoErp, 'protezione: lo stato locale scartato resta in una copia');
  await attesa(1700);
  ok(!p.inviati.some(x => x.url === '/api/stato/vuoto'), 'protezione: lo stato povero non viene inviato al server');
  p.chiudi();
  // 8. «Azzera» esplicito: il lavoro vuoto vince e il server è avvisato
  store = {[K]: vuotoErp, 'msa-sporco-vuoto': '1', 'msa-azzera-vuoto': '1', 'msa-utente': '7', 'msa-rev-vuoto': String(revServer)};
  p = pagina({stato: pieno, rev: revServer});
  await attesa(1700);
  const az = p.inviati.filter(x => x.url === '/api/stato/vuoto');
  ok(az.length === 1 && az[0].corpo.azzera === true && az[0].corpo.stato === vuotoErp, 'azzeramento esplicito inviato con il segnale');
  ok(p.w.localStorage.getItem('msa-azzera-vuoto') === null, 'segnale di azzeramento tolto dopo la conferma');
  p.chiudi();
  // 9. stato locale incompleto (solo pannello): non sostituisce il server
  store = {[K]: '{"msaGuida":{"x":{"a":1}}}', 'msa-sporco-vuoto': '1', 'msa-utente': '7', 'msa-rev-vuoto': String(revServer)};
  p = pagina({stato: pieno, rev: revServer});
  ok(p.w.localStorage.getItem(K) === pieno, 'protezione: stato incompleto non sostituisce il server');
  p.chiudi();
  // 10. il server rifiuta (409) e rimanda il lavoro protetto: il browser si riallinea e tiene la copia
  stato409 = pieno;
  store = {[K]: '{"n":1}', 'msa-utente': '7', 'msa-rev-vuoto': String(revServer)};
  p = pagina({stato: '{"n":1}', rev: revServer}, 409);
  p.w.localStorage.setItem(K, vuotoErp);
  await attesa(1700);
  ok(p.w.localStorage.getItem(K) === pieno, '409: il browser riprende il lavoro protetto dal server');
  ok(p.w.localStorage.getItem('msa-copia-vuoto') === vuotoErp, '409: copia dello stato rifiutato');
  ok(p.w.localStorage.getItem('msa-sporco-vuoto') === null, '409: nessun nuovo tentativo di invio');
  ok(p.w.document.body.textContent.includes('ripristinato'), '409: avviso all\'allievo');
  p.chiudi();
  // 5b. SOLO ONLINE: il server non risponde → dopo l'attesa la pagina si ferma, la modifica resta in attesa (non persa),
  //     si riprova da sola; quando il server conferma il blocco sparisce e il segnale si toglie.
  store = {}; let giu = true;
  p = pagina({stato: '{"n":10}', rev: revServer, soloOnlineMs: 800});
  const fetchVero = p.w.fetch;
  p.w.fetch = (url, o) => giu && url.includes('/api/stato') ? Promise.reject(new Error('rete')) : fetchVero(url, o);
  p.w.localStorage.setItem(K, '{"n":11}');
  await attesa(500);
  ok(!p.w.document.getElementById('msa-solo-online'), 'solo online: nessun blocco prima dell\'attesa');
  await attesa(1800);
  ok(!!p.w.document.getElementById('msa-solo-online'), 'solo online: modifica non confermata → la pagina si ferma');
  ok(p.w.localStorage.getItem(K) === '{"n":11}' && p.w.localStorage.getItem('msa-sporco-vuoto') === '1', 'solo online: la modifica non si perde e resta da inviare');
  giu = false;
  await attesa(1500);
  ok(!p.w.document.getElementById('msa-solo-online'), 'solo online: il server conferma → il blocco sparisce');
  ok(p.w.localStorage.getItem('msa-sporco-vuoto') === null, 'solo online: confermato, segnale tolto');
  p.chiudi();
  // 5c. accesso scaduto (401): blocco con «Rientra», nessun tentativo a vuoto
  store = {};
  p = pagina({stato: '{"n":20}', rev: revServer, soloOnlineMs: 800}, 401);
  p.w.localStorage.setItem(K, '{"n":21}');
  await attesa(2600);
  const f = p.w.document.getElementById('msa-solo-online');
  ok(!!f && /Rientra/.test(f.textContent), 'solo online: accesso scaduto → blocco con «Rientra»');
  ok(p.w.localStorage.getItem(K) === '{"n":21}', 'solo online: con l\'accesso scaduto il lavoro resta in attesa');
  p.chiudi();
  // 6. senza fetch (vecchi browser, test jsdom del simulatore) non si rompe nulla
  const dom = new JSDOM('<!doctype html><body></body>', {runScripts: 'outside-only', url: 'https://sim.local/'});
  dom.window.MSA_SYNC = {versione: 'vuoto', chiave: K, utente: 1, csrf: 'T', stato: '{"z":1}'};
  dom.window.eval(JS);
  dom.window.localStorage.setItem(K, '{"z":2}');
  ok(dom.window.localStorage.getItem(K) === '{"z":2}', 'senza fetch il simulatore funziona lo stesso');
  dom.window.close();
  console.log(errori ? `❌ ${errori} errori` : '✅ sincronia: stato dal server, salvataggio, lavoro non salvato, cambio allievo');
  process.exit(errori ? 1 : 0);
})();
