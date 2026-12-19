// «Virgilio ti porta nella fase successiva»: un racconto scritto a mano per ogni macro-blocco degli esercizi di Amministrazione,
// la finestra compare una volta all'inizio del blocco, aspetta il quiz di ragioneria, si rilegge dal pannello.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let errori = 0; const ok = (c, m) => { if (!c) { errori++; console.log('✗ ' + m); } };
const G = 'app/blueprints/guida/static/';
function finestra(files) {
  const w = new JSDOM('<!doctype html><body><div id="msa-guida"><aside class="msa-g-pannello"><label class="msa-g-elenco"><select></select></label></aside></div></body>', {url: 'https://sim.local/', runScripts: 'outside-only'}).window;
  w.MSA_GUIDA = {};
  if (files[0] === 'servizi-amministrazione') { w.eval(R('app/static/js/lab-motore.js')); w.eval(R('app/blueprints/servizi/static/srv-logica.js')); }
  files.forEach(f => w.eval(R(G + 'esercizi/' + f + '.js')));
  return w;
}
for (const [es, files] of [['dicembre-wms', ['dicembre-wms', 'dicembre-wms-semplice']], ['ragioneria-wms', ['ragioneria-wms']], ['servizi-amministrazione', ['servizi-amministrazione']],
  ['magazziniere-5', ['magazziniere-5']], ['firenze-30', ['magazziniere-5', 'firenze-30']], ['dicembre-magazzino', ['dicembre-wms', 'dicembre-wms-semplice', 'dicembre-magazzino']],
  ['dicembre-magazzino-30', ['dicembre-wms', 'dicembre-wms-semplice', 'dicembre-magazzino', 'dicembre-magazzino-30']]]) {
  const w = finestra(files);
  ok(w.MSA_ESERCIZIO.codice === es, 'esercizio caricato: ' + w.MSA_ESERCIZIO.codice + ' atteso ' + es);
  let pos = 0, st = [];
  w.MSA_GUIDA_API = {stati: () => st, passo: () => pos};
  w.eval(R(G + 'fasi-virgilio.js'));
  const A = w.MSA_FASI_VIRGILIO_API, T = A.testi[es];
  ok(A.blocchi.length >= 4, es + ': blocchi ' + A.blocchi.length);
  const norm = x => x.replace(/[’‘]/g, "'");
  const tit = g => norm(g).replace(/^\d+[a-z]?\s*·\s*/, '');
  A.blocchi.forEach((b, k) => ok(T[norm(b.chiave)] || T[norm(b.g)] || T[tit(b.g)], es + ': manca il racconto scritto a mano per «' + b.chiave + '»'));
  A.blocchi.forEach((b, k) => ok(A.racconto(k).length > 80, es + ': racconto troppo corto per «' + b.chiave + '»'));
  // all'inizio di un blocco compare una volta; a lettura fatta non ricompare
  const b = A.blocchi[Math.min(2, A.blocchi.length - 1)]; pos = b.inizio;
  A.controlla();
  const m = w.document.querySelector('.msa-fv-modale');
  ok(m && /Fase precedente/.test(m.textContent) && /in quest'ordine/.test(m.textContent), es + ': Virgilio interviene all\'inizio della fase');
  ok(m && m.querySelector('.linea .qui'), es + ': mostra dove siamo nel percorso');
  m.querySelector('.msa-fv-ok').click();
  A.controlla();
  ok(!w.document.querySelector('.msa-fv-modale'), es + ': letta una volta, non ricompare');
  // a metà blocco non interrompe
  pos = b.inizio + (b.fine > b.inizio ? 1 : 0); w.localStorage.clear(); A.controlla();
  ok(b.fine === b.inizio || !w.document.querySelector('.msa-fv-modale'), es + ': a metà fase non interrompe');
  // durante il quiz di ragioneria aspetta
  A.chiudi(); pos = A.blocchi[1].inizio; w.localStorage.clear();
  w.MSA_STATO_CORRENTE = () => ({registrazioni: []}); w.MSA_RAGIONERIA = {pendente: () => true};
  A.controlla(); ok(w.MSA_ESERCIZIO.verificaRagioneria === false || !w.document.querySelector('.msa-fv-modale'), es + ': aspetta la fine del quiz di ragioneria');
  A.chiudi();
  w.MSA_RAGIONERIA = {pendente: () => false}; A.controlla();
  ok(w.document.querySelector('.msa-fv-modale'), es + ': a quiz risolto interviene');
  w.document.querySelector('.msa-fv-ok').click();
  // pulsante del pannello per rileggere
  w.document.querySelector('.msa-fv-apri').click();
  ok(/Chiudi/.test(w.document.querySelector('.msa-fv-ok').textContent), es + ': il racconto si rilegge dal pannello');
}
const w = finestra(['dicembre-wms', 'dicembre-wms-semplice']); w.MSA_GUIDA_API = {stati: () => [], passo: () => 0}; w.eval(R(G + 'fasi-virgilio.js'));
const A = w.MSA_FASI_VIRGILIO_API, k = A.blocchi.findIndex(b => /Ordine transenne/.test(b.g));
ok(k > 0 && /ferro del fornitore è entrato a magazzino/.test(A.racconto(k)), 'dicembre: il ponte magazzino → commessa di produzione');
console.log(errori ? '❌ ' + errori + ' errori' : '✅ Virgilio tra le fasi: racconti scritti a mano per tutti i blocchi di Dicembre, Ragioneria con WMS e Aziende di servizi');
process.exit(errori ? 1 : 0);
