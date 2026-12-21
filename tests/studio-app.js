// Studio privato SAP: banca domande coerente, ripasso a memoria e con opzioni, ripetizione dilazionata, salvataggio sul server.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let errori = 0, controlli = 0; const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const w = new JSDOM('<!doctype html><body><div id="studio" data-csrf="T" data-api="/api/studio/stato" data-sim="/vuoto/s4/"></div></body>', {url: 'https://sim.local/studio/', runScripts: 'outside-only'}).window;
const inviati = []; let server = null;
w.fetch = (url, o) => { if (o && o.method === 'POST') { inviati.push(JSON.parse(o.body)); server = JSON.parse(o.body).dati; return Promise.resolve({ok: true, json: () => Promise.resolve({ok: true})}); }
  return Promise.resolve({ok: true, json: () => Promise.resolve({dati: server, rev: 0})}); };
w.eval(R('app/blueprints/studio/static/studio-domande.js'));
const D = w.STUDIO_DOMANDE, MOD = w.STUDIO_MODULI, TIPI = w.STUDIO_TIPI;
ok(D.length >= 120, 'banca con ' + D.length + ' domande');
ok(D.every(q => MOD[q.m] && TIPI[q.t] && q.d && q.r && q.r.length && q.s), 'ogni domanda ha modulo, tipo, testo, risposta e spiegazione');
const testi = D.map(q => q.m + q.t + q.d); ok(new Set(testi).size === testi.length, 'nessuna domanda doppia');
Object.keys(MOD).forEach(m => ok(D.some(q => q.m === m), 'modulo ' + m + ' con domande'));
ok(!D.some(q => q.r.some(r => /ADGI/.test(r)) && /consegna/i.test(q.d) && !/non pianificata/i.test(q.d)), '/SCWM/ADGI solo per l\'uscita non pianificata');
w.eval(R('app/blueprints/studio/static/studio-app.js'));
const attendi = (ms) => new Promise(r => setTimeout(r, ms || 30));
(async () => {
  await attendi();
  const rad = w.document.getElementById('studio'), S = w.STUDIO;
  ok(/Quanto ricordi/.test(rad.textContent) && /Schede di riepilogo/.test(rad.textContent), 'home con avanzamento e schede');
  const q = D.find(x => x.r[0] === 'VA01');
  ok(S.giusta(q, 'va01') && S.giusta(q, ' VA 01 ') && !S.giusta(q, 'VA02') && !S.giusta(q, ''), 'confronto della risposta senza maiuscole e spazi');
  const t = D.find(x => x.r[0] === 'EKKO EKPO'); ok(S.giusta(t, 'ekko/ekpo') && S.giusta(t, 'EKKO, EKPO'), 'forme equivalenti delle tabelle');
  // sessione su SD, a memoria, 10 domande
  rad.querySelectorAll('[data-mod]').forEach(x => { x.checked = x.dataset.mod === 'SD'; });
  rad.querySelectorAll('[data-tipo]').forEach(x => { x.checked = x.dataset.tipo === 'P'; });
  rad.querySelector('#st-quante').value = '10'; rad.querySelector('#st-quante').dispatchEvent(new w.Event('change'));
  rad.querySelector('#st-via').click();
  const corrente = () => D.find(x => x.d === rad.querySelector('h2').textContent);
  let a = corrente(); ok(a && a.m === 'SD' && a.t === 'P', 'domanda del modulo e tipo scelti');
  rad.querySelector('#st-ris').value = a.r[0]; rad.querySelector('#st-form').dispatchEvent(new w.Event('submit', {cancelable: true}));
  ok(/✓ Giusto/.test(rad.textContent), 'risposta giusta riconosciuta');
  let v = S.stato().voci[a.id]; ok(v.streak === 1 && v.box === 1 && v.due > new Date().toISOString().slice(0, 10), 'giusta: torna fra ' + S.INTERVALLI[1] + ' giorno');
  rad.querySelector('#st-avanti').click();
  const b = corrente(); rad.querySelector('#st-ris').value = 'ZZ99'; rad.querySelector('#st-form').dispatchEvent(new w.Event('submit', {cancelable: true}));
  ok(/Non è «ZZ99»/.test(rad.textContent) && rad.textContent.includes(b.r[0]), 'sbagliata: mostra la risposta e il perché');
  ok(S.stato().voci[b.id].streak === 0 && S.stato().voci[b.id].due === new Date().toISOString().slice(0, 10), 'sbagliata: da ripassare oggi');
  rad.querySelector('#st-ragione').click();
  ok(S.stato().voci[b.id].streak === 1, '«Avevo ragione» la conta giusta');
  // tre volte giusta = imparata
  const c = D.find(x => x.m === 'SD' && x.id !== a.id && x.id !== b.id);   /* mai una già risposta sopra: l'estrazione è casuale */ ['', '', ''].forEach(() => S.registra(c, true)); ok(S.stato().voci[c.id].streak === 3, 'tre giuste di fila: imparata');
  // le dovute vengono prima
  const d = D.find(x => x.r[0] === 'VL01N'); S.registra(d, false);
  S.stato().filtro.moduli = ['SD']; S.stato().filtro.tipi = ['P']; ok(S.scegli()[0] === d || S.scegli()[0].id === d.id || S.scegli().slice(0, 3).some(x => x.id === d.id), 'la domanda sbagliata è fra le prime della prossima sessione');
  ok(!S.scegli().some(x => x.id === c.id), 'quelle imparate e non dovute non tornano');
  // con opzioni e i movimenti
  S.stato().filtro.moduli = ['MM']; S.stato().filtro.tipi = ['M']; S.stato().filtro.modo = 'memoria';
  await attendi(600);
  ok(inviati.length > 0 && inviati[inviati.length - 1].dati.voci, 'stato inviato al server');
  ok(!!server && Object.keys(server.voci).length >= 2 && !!server.voci[a.id], 'sul server ' + Object.keys(server.voci || {}).length + ' voci');
  console.log((errori ? '❌ ' : '✅ ') + 'studio privato SAP: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
  process.exit(errori ? 1 : 0);
})();
