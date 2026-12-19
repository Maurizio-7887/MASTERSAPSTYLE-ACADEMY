// Magazzino 5.0 · tre casi pratici: correzione formativa, la guida che compila davvero le pagine,
// «Cosa è successo nel sistema?» con giacenza fisica / bloccata / impegnata / disponibile, ubicazioni, movimenti e documenti.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let errori = 0; const ok = (c, m) => { if (!c) { errori++; console.log('✗ ' + m); } };
const B = 'app/blueprints/casi_magazzino/static/', G = 'app/blueprints/guida/static/';
const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/casi-magazzino/', runScripts: 'outside-only', pretendToBeVisual: true}).window;
Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', {get() { return this.isConnected ? this.ownerDocument.body : null; }});
w.eval(R('app/static/js/lab-motore.js')); w.eval(R(B + 'mag-logica.js'));
const X = w.MAGCASI, CH = 'ferro-transenne-fi-2026-lab-mag-civilistico';
const pagina = n => { w.LAB_PAGINA = {chiave: CH, pagina: n}; w.eval(R(B + 'mag-pagine.js')); };
const q = s => w.document.querySelector(s), stato = () => JSON.parse(w.localStorage.getItem(CH));
X.avvia(CH);
let m; try { X.esegui('dif-carico', {libera: '1800', bloccata: '100', valore: '1805'}); m = 'passato'; } catch (e) { m = e.message; }
ok(/Prima devi completare/.test(m), 'ordine: non si carica prima del controllo del DDT');
try { X.esegui('dif-controllo', {mancanti: '0', danneggiati: '100', buoni: '1900'}); m = 'passato'; } catch (e) { m = e.message; }
ok(/va scritto 100/.test(m) && /Perché:/.test(m) && /va scritto 1800/.test(m), 'correzione formativa: che cosa scrivere e perché (' + m.slice(0, 100) + ')');
w.localStorage.clear(); w.eval('window.MSA_GUIDA = null;');
w.eval(R(G + 'esercizi/casi-magazzino.js'));
const E = w.MSA_ESERCIZIO, nOp = X.CASI.reduce((t, c) => t + c.operazioni.length, 0);
ok(E.codice === 'casi-magazzino' && E.passi.length === 1 + nOp + 3, 'esercizio: ' + E.passi.length + ' passi');
w.eval(R(G + 'cosa-successo.js'));
pagina('casi'); w.MSA_COSA_SUCCESSO_CONTROLLA();
const riquadri = [];
E.passi.forEach((p, i) => {
  if (!p.punti) return;
  pagina('casi'); w.MSA_COSA_SUCCESSO_CONTROLLA();
  for (const d of p.punti) {
    const el = q(d.sel); if (!el) { ok(false, 'passo ' + (i + 1) + ': manca ' + d.sel); return; }
    if (d.t === 'pulsante') { el.click(); continue; }
    el.value = String(d.valore); el.dispatchEvent(new w.Event('change', {bubbles: true}));
  }
  const ko = q('.lab-esito.ko'); ok(!ko, 'passo ' + (i + 1) + ': nessun rifiuto' + (ko ? ' — ' + ko.textContent.slice(0, 200) : ''));
  ok(p.fatto({S: stato()}), 'passo ' + (i + 1) + ' «' + p.titolo + '» fatto');
  if (/^Controllo finale/.test(p.titolo)) return;
  w.MSA_COSA_SUCCESSO_CONTROLLA();
  const box = q('.msa-cs-box'); ok(box && box.closest('[data-msa-cs-qui]'), 'passo ' + (i + 1) + ': riquadro nella scheda appena registrata');
  riquadri.push(box ? box.textContent : '');
});
const t = riquadri.join('\n');
ok(/Giacenze: prima → dopo/.test(t) && /Disponibile/.test(t) && /Impegnata/.test(t), 'riquadro: fisica, impegnata e disponibile');
ok(/Dove si trova la merce/.test(t) && /Q-ZONE/.test(t) && /PSA-L1/.test(t), 'riquadro: ubicazioni');
ok(/Movimento 101/.test(t) && /Movimento 601/.test(t) && /Movimento 261/.test(t) && /Movimento 311/.test(t), 'riquadro: movimenti 101, 601, 261, 311');
ok(/Stato dei documenti/.test(t) && /Prelevato/.test(t) && /Spedito/.test(t) && /Non conformità NC-0302/.test(t), 'riquadro: stato dei documenti (bozza → prelevato → spedito, non conformità)');
ok(/Impatto sull'amministrazione/.test(t) && /Nessuna scrittura contabile/.test(t), 'riquadro: effetto contabile quando c\'è, movimento solo fisico quando non c\'è');
const S = stato();
ok([1, 2, 3].every(n => S.mag.verificati[n]), 'tre casi superati seguendo la guida');
ok(S.giacenze['TUBO-30'] === 1800 && S.bloccato['TUBO-30'] === 100 && S.giacenze['TR-STD'] === 30 && S.giacenze.FERRO === 450, 'giacenze finali');
pagina('giacenze'); ok(/Ubicazioni e lotti/.test(q('#lab').textContent) && /COL-B/.test(q('#lab').textContent), 'pagina giacenze');
fs.writeFileSync(path.join(__dirname, 'lab-mag-finale.json'), JSON.stringify(S));
console.log(errori ? '❌ ' + errori + ' errori' : '✅ Magazzino 5.0: 3 casi superati seguendo la guida (' + E.passi.length + ' passi), correzione formativa, riquadro con giacenze e documenti');
process.exit(errori ? 1 : 0);
