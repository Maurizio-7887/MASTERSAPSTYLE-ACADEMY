// AUDIT DELLA GUIDA LUMINOSA — percorsi di ragioneria (S4 integrato e collegati).
// Per OGNI passo della guida apre la schermata vera indicata dal passo (dove.ep) con il lavoro di fine
// percorso (tests/lab-erp-finale.json, scritto da tests/s4.js) e controlla che ogni punto del suggeritore
// (casella, menu o pulsante) trovi davvero il suo elemento nella pagina: se non lo trova, all'allieva non
// brilla niente. Controlla anche che i valori da scrivere suggeriti dalla luce coincidano con quelli
// scritti nel testo del passo («campi»). Non modifica nulla: legge soltanto.
// Uso: node tests/audit-luce-ragioneria.js [codice-esercizio ...]   (predefinito: s4-integrato)
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
// Ogni percorso si controlla con le librerie e le pagine del SUO collaudo operativo (e con le sue fotografie).
const CONFIG = {
  's4-integrato': {fonte: 'tests/s4.js', pre: []},
  'dicembre-wms': {fonte: 'tests/esercizio-dicembre-wms.js', pre: ['dicembre-wms-legacy.js', 'cpm-formas.js']},   // come nella pagina vera: 233 passi,
  'ragioneria-wms': {fonte: 'tests/esercizio-ragioneria-wms.js', pre: []},
};
function leggiFonte(f) {
  const t = R(f);
  return {CHIAVE: /const CHIAVE = '([^']+)'/.exec(t)[1], PAGINE: eval('(' + /const PAGINE = (\{[^;]+\});/.exec(t)[1] + ')'),
          LOGICA: eval(/const LOGICA = (\[[\s\S]*?\]);/.exec(t)[1])};
}
let {CHIAVE, PAGINE, LOGICA} = leggiFonte('tests/s4.js'), PRE = [];
const FINALE = path.join(__dirname, 'lab-erp-finale.json');
if (!fs.existsSync(FINALE)) { console.log('Prima esegui node tests/s4.js (scrive tests/lab-erp-finale.json)'); process.exit(2); }
// Fotografie del lavoro a ogni schermata aperta dal collaudo S4 (MSA_S4_FOTO=file node tests/s4.js):
// un punto è a posto se la sua casella esiste nella schermata in almeno uno dei momenti in cui il collaudo la usa.
const foto = new Map();   // ep -> [stati]
let ultimaFoto = null;   // lavoro all'ultima schermata del collaudo: per le pagine che il collaudo non apre (sola lettura)
function caricaFoto(file) {
  foto.clear(); ultimaFoto = null;
  if (!file || !fs.existsSync(file)) return;
  for (const riga of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!riga) continue; const x = JSON.parse(riga);
    if (!foto.has(x.ep)) foto.set(x.ep, []);
    const l = foto.get(x.ep); if (!l.includes(x.stato)) l.push(x.stato);
    ultimaFoto = x.stato;
  }
}
caricaFoto(process.env.MSA_S4_FOTO);
const finale = fs.readFileSync(FINALE, 'utf8');
// argomenti: codice[=fotografie.jsonl] …  (predefinito: s4-integrato con MSA_S4_FOTO)
const ESERCIZI = process.argv.slice(2).length ? process.argv.slice(2) : ['s4-integrato'];

function finestra(ep, codice, stato) {
  const [bp, pagina] = ep.split('.');
  if (!PAGINE[bp]) return null;
  const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/', runScripts: 'outside-only'}).window;
  if (stato) w.localStorage.setItem(CHIAVE, stato);
  w.confirm = () => true; w.alert = () => {};
  w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = function () {};
  Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', {get() { return this.isConnected && !this.closest('[hidden]') ? 1 : 0; }});
  Object.defineProperty(w.HTMLElement.prototype, 'offsetHeight', {get() { return this.isConnected && !this.closest('[hidden]') ? 1 : 0; }});
  w.LAB_PAGINA = {chiave: CHIAVE, pagina, slot: 'erp-ft'};
  LOGICA.concat(['app/blueprints/guida/static/ragioneria.js', 'app/blueprints/' + bp + '/static/' + PAGINE[bp]]).forEach(f => w.eval(R(f)));
  if (w.AU4 && w.AU4.barraMancante) w.AU4.barraMancante();   // nel browser parte da sola dopo il disegno della pagina
  const dir = 'app/blueprints/guida/static/esercizi/';
  PRE.forEach(f => w.eval(R(dir + f)));
  w.eval(R(dir + codice + '.js'));
  for (const f of ['spiegazioni/' + codice + '.js', 'spiegazioni/applica.js', 'luce-automatica.js', 'spiegazioni/applica-perche.js'])
    if (fs.existsSync(path.join(__dirname, '..', dir, f))) w.eval(R(dir + f));
  w.MSA_GUIDA = {esercizio: codice, chiave: CHIAVE, url: {}};
  w.eval(R('app/blueprints/guida/static/pannello.js'));
  return w;
}

let errori = 0, controlli = 0;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const norm = v => String(v == null ? '' : v).trim().replace(/\s+/g, ' ');
for (const arg of ESERCIZI) {
  const [codice, fileFoto] = arg.split('=');
  ({CHIAVE, PAGINE, LOGICA} = leggiFonte(CONFIG[codice].fonte)); PRE = CONFIG[codice].pre;
  if (fileFoto) caricaFoto(fileFoto);
  const cache = new Map();
  let passi = null, senzaPagina = 0; const dinamici = [];
  const primo = finestra('erp_dati.avvio', codice);
  passi = primo.MSA_ESERCIZIO.passi;
  const finestre = ep => {
    if (!cache.has(ep)) {
      let stati = (foto.get(ep) || []).concat(codice === 's4-integrato' ? [finale] : []);
      if (!stati.length) stati = [ultimaFoto];
      cache.set(ep, stati.map(st => { try { return finestra(ep, codice, st); } catch (e) { return e; } }));
    }
    return cache.get(ep);
  };
  passi.forEach((p, i) => {
    const ep = p.dove && p.dove.ep;
    if (!ep || !PAGINE[ep.split('.')[0]]) { senzaPagina++; return; }
    const ws = finestre(ep).filter(w => !(w instanceof Error));
    if (!ws.length) { ok(false, `[${codice}] ${i + 1}. ${p.titolo}: la pagina ${ep} non si apre`); return; }
    const P0 = ws[0].MSA_ESERCIZIO.passi[i];
    (P0.punti || []).forEach((d0, k) => {
      if (d0.t === 'leggi' || d0.soloSeManca) return;
      let incompatibile = '', motivo = '';
      const trovato = ws.some(w => {
        const P = w.MSA_ESERCIZIO.passi[i], d = P.punti[k];
        let el = null;
        try { el = d.sel ? w.document.querySelector(d.sel) : w.MSA_GUIDA_API.trova(d, P, k); } catch (e) { return false; }
        if (!el) return false;
        // casella SBAGLIATA: il valore suggerito non si può scrivere in quel tipo di casella
        if (d.t === 'campo') {
          const v = norm(d.valore !== undefined ? d.valore : d.testo), data = /^\d{4}-\d{2}-\d{2}$/.test(v);
          const tipo = el.tagName === 'SELECT' ? 'select' : (el.getAttribute('type') || 'text');
          if (tipo === 'date' && v && !data) incompatibile = `«${v}» suggerito in una casella data (${el.id})`;
          else if (data && tipo !== 'date' && tipo !== 'text') incompatibile = `data ${v} in una casella ${tipo} (${el.id})`;
          else if (tipo === 'number' && v && !/^-?[\d.,]+$/.test(v)) incompatibile = `«${v}» in una casella numerica (${el.id})`;
          else if (tipo === 'select' && v && ![...el.options].some(o => o.value === v || norm(o.textContent) === v || norm(o.textContent).startsWith(v) || v.startsWith(o.value + ' ') || norm(o.textContent).includes(v)) && el.options.length > 1)
            incompatibile = `«${v}» non è tra le scelte del menu ${el.id}`;
          if (incompatibile) { motivo = incompatibile; incompatibile = ''; return false; }
        }
        return true;
      });
      if (!trovato && motivo) { ok(false, `[${codice}] ${i + 1}. ${P0.titolo} — punto ${k + 1}: casella sbagliata: ${motivo}`); return; }
      // indicazioni condizionali scritte nel testo («F-01 se compare…», «se richiesta»): la riga compare solo in quel caso
      if (!trovato && d0.auto && /\sse\s/.test(d0.nome || '')) return;
      // partitario: l'etichetta diventa «Cliente» solo dopo aver scelto «Clienti» nel menu Partitario (la pagina si ricarica)
      if (!trovato && d0.auto && ep === 'erp_fi.partitari' && /^Cliente$/.test(d0.etichetta || '')) return;
      // Pistola RF: le caselle e il pulsante di conferma compaiono solo dopo la lettura dell'ubicazione o dell'UdC
      // (le fotografie sono prese all'apertura della pagina). Lì la rete di sicurezza del pannello passa oltre
      // dopo 2,5 secondi e la scritta resta nel pannello: li contiamo a parte, non come errori.
      // righe della prima nota oltre la seconda: esistono solo dopo «+ Aggiungi posizione», che la guida fa brillare prima
      if (!trovato && d0.auto && /^Riga [3-9]/.test(d0.nome || '') && P0.punti.some(x => x.soloSeManca)) return;
      if (!trovato && d0.auto && ep === 'erp_magazzino.rf') { dinamici.push(`${i + 1}. ${P0.titolo} — ${d0.nome || d0.etichetta}`); return; }
      ok(trovato, `[${codice}] ${i + 1}. ${P0.titolo} — punto ${k + 1} (${d0.t} «${d0.nome || d0.etichetta || d0.sel}») non trovato in ${ep} (${ws.length} momenti)`);
      if (d0.t === 'campo' && typeof d0.valoreDaStato !== 'function' && d0.valore !== undefined && Array.isArray(P0.campi)) {
        const scritto = [P0.titolo].concat(P0.campi.map(c => norm(c[0]) + ' ' + norm(c[1]))).join(' | ');
        const v = norm(d0.valore), it = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
        // CONF-001: punto scritto a mano che aggiunge la conferma d'ordine del fornitore (spiegata nel pannello)
        ok(scritto.includes(v) || d0.sel === '#cf-rif' || scritto.replace(/\./g, '').includes(v) || (it && scritto.includes(it[3] + '/' + it[2])) || /^USD$/.test(v) && /dollar/i.test(scritto) || !scritto,
           `[${codice}] ${i + 1}. ${P0.titolo} — la luce suggerisce «${v}» ma il testo dice: ${scritto.slice(0, 160)}`);
      }
    });
  });
  if (dinamici.length) console.log(`  (${dinamici.length} punti della pistola RF che compaiono solo dopo una lettura: ${dinamici.join(' · ')})`);
  console.log(`${codice}: ${passi.length} passi, ${senzaPagina} senza schermata del gestionale (letture/altre pagine), ${cache.size} schermate aperte`);
}
console.log(JSON.stringify({test: 'audit-luce-ragioneria', controlli, errori}));
process.exit(errori ? 1 : 0);
