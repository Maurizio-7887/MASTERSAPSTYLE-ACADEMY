// ⚡ Check rapido del docente: il verdetto «perché è ferma» nelle situazioni tipiche, con i veri controlli del tutor.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let n = 0; const ok = (c, m) => { n++; if (!c) { console.log('✗ ' + m); process.exitCode = 1; } };
const CATENA = {'dicembre-magazzino': ['dicembre-wms.js', 'dicembre-wms-semplice.js', 'dicembre-magazzino.js', 'scena-magazzino.js'],
  'dicembre-wms': ['dicembre-wms-legacy.js', 'cpm-formas.js', 'dicembre-wms.js', 'dicembre-wms-semplice.js']};
function check(es, stato, pos, diario, passiServer) {
  const w = new JSDOM('<!doctype html><body><div id="ck-corpo"></div></body>', {url: 'https://sim.local/docente/allievo/1/check', runScripts: 'outside-only'}).window;
  w.CK = {esercizio: es, pos, massimo: pos, passiServer: passiServer || {}, diario: diario || [], stato: JSON.stringify(stato)};
  CATENA[es].forEach(f => w.eval(R('app/blueprints/guida/static/esercizi/' + f)));
  w.eval(R('app/static/js/check-allievo.js'));
  const out = {esito: w.CK_ESITO, html: w.document.getElementById('ck-corpo').innerHTML, passi: w.MSA_ESERCIZIO.passi};
  w.close(); return out;
}
const finale = JSON.parse(R('tests/fixtures/dicembre-magazzino-finale.json'));
const idx = (passi, t) => passi.findIndex(p => p.titolo.indexOf(t) >= 0);
// A · operazione non registrata (magazzino W100 non attivo) con un errore del programma nel diario
{ const s = JSON.parse(JSON.stringify(finale)); delete s.wm;
  let r = check('dicembre-magazzino', s, 0); const k = idx(r.passi, 'Attiva il magazzino W100');
  r = check('dicembre-magazzino', s, k, [{quando: '12/11 10:01:02', tipo: 'errore', testo: 'Data non valida: prima della costituzione', passo: (k + 1) + '. ' + r.passi[k].titolo},
    {quando: '12/11 10:01:00', tipo: 'clic', testo: 'Attiva il magazzino W100', passo: (k + 1) + '. ' + r.passi[k].titolo}]);
  ok(/non è ancora registrato/.test(r.esito.motivi.join()), 'A: verdetto «non registrato» ' + r.esito.motivi);
  ok(/Data non valida/.test(r.html), 'A: mostra l’errore del programma');
  ok(/Che cosa doveva fare/.test(r.html) && /01\/12\/2026/.test(r.html), 'A: mostra i valori della guida'); }
// B · lettura non spuntata
{ let r = check('dicembre-magazzino', finale, 0); const k = idx(r.passi, 'Leggi la distinta base');
  r = check('dicembre-magazzino', finale, k);
  ok(/è una lettura: deve premere «✓ Fatto»/.test(r.esito.motivi.join()), 'B: lettura da spuntare ' + r.esito.motivi);
  r = check('dicembre-magazzino', finale, k, [], {[k]: {titolo: r.passi[k].titolo, stato: 'mano'}});
  ok(!/è una lettura/.test(r.esito.motivi.join()), 'B: spuntata a mano → nessun blocco'); }
// C · domanda di ragioneria aperta (Dicembre con ragioneria)
{ const s = JSON.parse(JSON.stringify(finale)); s.quizContabile = true; delete s.corsoMagazzino;
  s.msaRagioneria = {visti: [], coda: [{chiave: 'x', documento: s.registrazioni[1], risposte: [], tentativi: 0}]};
  const r = check('dicembre-wms', s, 30);
  ok(/domanda di ragioneria aperta/.test(r.esito.motivi[0]), 'C: domanda di ragioneria aperta per prima ' + r.esito.motivi[0]); }
// D · passo già fatto nei dati: deve premere Avanti
{ let r = check('dicembre-magazzino', finale, 0); const k = idx(r.passi, 'ME21N: ordina 3.000 kg');
  r = check('dicembre-magazzino', finale, k);
  ok(/già fatto nei suoi dati: deve solo premere «Avanti/.test(r.esito.motivi.join()), 'D: già fatto ' + r.esito.motivi);
  ok(/I passi fino al/.test(r.html) && /Ultime registrazioni/.test(r.html), 'D: tabella dei passi e registrazioni'); }

// E · caso Eriselda (Pistoia, passo 19): compiti di approvvigionamento creati sull'ordine da 100 pz invece che su quello da 300
{ const s = JSON.parse(JSON.stringify(finale)); let r = check('dicembre-magazzino', s, 0); const k = idx(r.passi, 'WMS: porta il ferro delle transenne alla linea');
  const giusto = s.produzione.find(o => o.materiale === 'TR-STD' && Number(o.qta) === 300);
  s.produzione.push({numero: '1000009', materiale: 'TR-STD', qta: 100, data: '2026-12-07', fine: '2026-12-12', eventi: [], componente: {mat: 'FERRO', q: 8}});
  s.wm.compiti.filter(t => t.tipo === 'STAGING' && t.ordine === giusto.numero).forEach(t => { t.ordine = '1000009'; t.stato = 'aperto'; delete t.qtaEff; });
  const pass = (k + 1) + '. ' + r.passi[k].titolo;
  r = check('dicembre-magazzino', s, k, [{quando: '03/12 20:59:25', tipo: 'esito', testo: '✓ Registrato.Creati 1 compiti di approvvigionamento', passo: pass},
    {quando: '03/12 20:59:25', tipo: 'clic', testo: 'Crea compiti (FIFO)', passo: pass},
    {quando: '03/12 20:59:25', tipo: 'scritto', testo: 'Ordine di produzione = «1000009 · 100 pz TR-STD · dal 07/12/2026 · ferro 800 kg» · Quantità del componente (vuoto = da distinta) = «» · Data = «2026-12-07»', passo: pass}]);
  ok(/DI CHI È L’ERRORE: ALLIEVA/.test(r.html), 'E: verdetto ALLIEVA');
  ok(/ordine 1000009 che è da 100 pz, non da 300/.test(r.html) && /Annulla un compito creato per errore/.test(r.html), 'E: spiega l’ordine sbagliato e il rimedio');
  ok(/Ultima cosa che ha scritto/.test(r.html) && /100 pz TR-STD/.test(r.html), 'E: mostra che cosa ha scritto');
  ok(new RegExp('Ordine ' + giusto.numero + ': 300 pz').test(r.html), 'E: elenca gli ordini con pezzi e compiti'); }
// F · dati giusti ma la guida vuole più compiti: verdetto PROGRAMMA
{ const s = JSON.parse(JSON.stringify(finale)); let r = check('dicembre-magazzino', s, 0); const k = idx(r.passi, 'WMS: porta il ferro delle transenne alla linea');
  const giusto = s.produzione.find(o => o.materiale === 'TR-STD' && Number(o.qta) === 300);
  const ts = s.wm.compiti.filter(t => t.tipo === 'STAGING' && t.ordine === giusto.numero); const tot = ts.reduce((a, t) => a + t.qta, 0);
  ts.forEach((t, i) => { if (i === 0) { t.qta = tot; t.stato = 'aperto'; delete t.qtaEff; } else t.ordine = 'X'; });
  r = check('dicembre-magazzino', s, k, [{quando: '1', tipo: 'clic', testo: 'Crea compiti (FIFO)', passo: (k + 1) + '. ' + r.passi[k].titolo}]);
  ok(/DI CHI È L’ERRORE: PROGRAMMA/.test(r.html), 'F: verdetto PROGRAMMA ' + (r.html.match(/DI CHI[^<]*/) || [''])[0]); }

// G · l'ordine da 300 dell'allieva non è il 1000001: la guida (e il check) scrivono il SUO numero, non quello dell'esercizio modello
{ const s = JSON.parse(JSON.stringify(finale)); let r = check('dicembre-magazzino', s, 0); const k = idx(r.passi, '261: consuma 2.400 kg');
  const giusto = s.produzione.find(o => o.materiale === 'TR-STD' && Number(o.qta) === 300);
  const nuovo = JSON.parse(JSON.stringify(giusto)); nuovo.numero = '1000004'; s.produzione.push(nuovo);
  giusto.qta = 100; giusto.eventi = [];
  s.wm.compiti.filter(t => t.ordine === giusto.numero).forEach(t => { t.ordine = '1000004'; });
  r = check('dicembre-magazzino', s, k, [{quando: '1', tipo: 'clic', testo: 'Registra prelievo', passo: (k + 1) + '. ' + r.passi[k].titolo}]);
  const fare = (r.html.split('Che cosa doveva fare')[1] || '').split('</details>')[0];
  ok(/1000004/.test(fare) && !/(^|[^0-9L])1000001(?![0-9])/.test(fare), 'G: la guida scrive l’ordine vero 1000004 ' + fare.replace(/<[^>]+>/g, ' ').slice(0, 300)); }
console.log((process.exitCode ? '✗' : '✓') + ' check rapido del docente: ' + n + ' controlli');
