// Il suggeritore spiega PERCHÉ si fa ogni passo e a cosa serve ogni casella/pulsante (non solo cosa premere).
const fs = require('fs'), path = require('path'), assert = require('assert'), {JSDOM} = require('jsdom');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const G = 'app/blueprints/guida/static/';
let checks = 0; const ok = (v, t) => { checks++; assert.ok(v, t); };
for (const cod of ['dicembre-magazzino', 'dicembre-magazzino-30']) {
  const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/erp/magazzino/bloccato/', runScripts: 'outside-only', pretendToBeVisual: true}).window;
  const tick = []; w.setInterval = f => { tick.push(f); return tick.length; }; w.setTimeout = f => { f(); return 1; };
  ['dicembre-wms.js', 'dicembre-wms-semplice.js', 'dicembre-magazzino.js'].concat(cod.endsWith('30') ? ['dicembre-magazzino-30.js'] : []).forEach(f => w.eval(read(G + 'esercizi/' + f)));
  const E = w.MSA_ESERCIZIO;
  w.eval(read(G + 'esercizi/spiegazioni/dicembre-magazzino-perche.js')); w.eval(read(G + 'esercizi/spiegazioni/applica-perche.js'));
  ok(E.perchePassi === E.passi.length, cod + ': ogni passo ha il suo «perché» (' + E.perchePassi + '/' + E.passi.length + ')');
  const brutti = E.passi.filter(p => p.reale.length < 70 || /€|scrittur|\bDare\b|\bAvere\b/.test(p.reale)).filter(p => !p.ragioneria && !/^Ragioneria|libro giornale/i.test(p.titolo));
  ok(!brutti.length, cod + ': frasi troppo corte o con conti: ' + brutti.map(p => p.titolo).join(' | '));
  // i pulsanti che registrano e i campi data hanno una spiegazione vera, non «Scrivi nel campo…»
  const punti = [].concat(...E.passi.map(p => p.punti || []));
  const gen = /^Scrivi nel campo|^Scegli nel campo|^Premi il pulsante una volta|^📍/, spiega = d => d.perche || (d.serve && !gen.test(d.serve));
  const pul = punti.filter(d => d.t === 'pulsante'), campi = punti.filter(d => d.t === 'campo');
  ok(pul.every(spiega), cod + ': ogni pulsante spiega cosa fa: ' + pul.filter(d => !spiega(d)).map(d => d.nome).join(' | '));
  ok(campi.every(spiega), cod + ': ogni casella spiega a cosa serve: ' + campi.filter(d => !spiega(d)).map(d => d.etichetta || d.nome).join(' | '));
  if (cod === 'dicembre-magazzino') {
    const q = E.passi.find(p => /^Quarantena: decidi/.test(p.titolo));
    ok(/perdita/.test(q.reale) && /buoni|sblocca/i.test(q.reale), 'passo 13: spiega sblocco o rottamazione');
    ok(q.punti.some(d => d.t === 'pulsante' && /disfa con un clic/.test(d.perche)), 'passo 13: il pulsante Rottama avverte che non si disfa con un clic');
    // il pannello mostra il «perché» accanto a «cosa stiamo facendo»
    w.MSA_GUIDA = {esercizio: cod, versione: 'vuoto', chiave: 'k-perche', url: {'erp_magazzino.bloccato': '/vuoto/erp/magazzino/bloccato/'}};
    E.passi = [q]; E.pannelloAutomatico = true;
    w.eval(read(G + 'pannello.js'));
    const t = w.document.body.textContent;
    ok(w.document.querySelector('.msa-sc-dove') && w.document.querySelector('.msa-sc-fai') && w.document.querySelector('.msa-sc-ris') && w.document.querySelector('.msa-sc-att'), 'la guida a destra ha la scheda: DOVE, COSA FARE, ATTENZIONE, RISULTATO ATTESO');
    const tx = w.document.querySelector('.msa-scheda').textContent;
    ok(/SEI QUI E FARAI QUESTO/.test(tx) && /COMPILA QUESTI PUNTI CON QUESTI DATI/.test(tx) && /IL TUO RISULTATO SARÀ IL SEGUENTE/.test(tx), 'la scheda ha i tre blocchi: sei qui / compila questi punti / il tuo risultato sarà');
    ok(/05\/12\/2026/.test(w.document.querySelector('.msa-sc-fai').textContent) && /Movimento 555/.test(w.document.querySelector('.msa-sc-ris').textContent), 'la scheda riporta i valori da usare e il risultato atteso');
    ok(/Perché:/.test(tx) && t.includes(q.reale.slice(0, 40)), 'il blocco 1 mostra il «Perché» con la frase del passo');
  }
}
// Magazziniere 5.0 (Pistoia) e Firenze 30 ore: nessun passo con il testo generico «COSA IMPARI…» o «Verifica nel modulo operativo…»
for (const cod of ['magazziniere-5', 'firenze-30']) {
  const w = new JSDOM('<!doctype html><body></body>', {url: 'https://sim.local/', runScripts: 'outside-only'}).window;
  if (cod === 'firenze-30') w.eval(read(G + 'esercizi/magazziniere-5.js'));
  w.eval(read(G + 'esercizi/' + cod + '.js'));
  ['dicembre-magazzino-perche.js', 'magazziniere-perche.js', 'applica-perche.js'].forEach(f => w.eval(read(G + 'esercizi/spiegazioni/' + f)));
  const E = w.MSA_ESERCIZIO, gen = /^COSA IMPARI:|^INNOVAZIONE DIGITALE:|^ESEGUI:/, attGen = /^Verifica nel modulo operativo/;
  ok(E.passi.every(p => p.reale && p.grande && !gen.test(p.grande)), cod + ': ogni passo spiega cosa facciamo e perché: ' + E.passi.filter(p => !p.reale || gen.test(p.grande || 'COSA IMPARI:')).map(p => p.titolo).join(' | '));
  ok(E.passi.every(p => (p.attesa && !attGen.test(p.attesa)) || (p.vedi && p.vedi.length)), cod + ': ogni passo dice il risultato atteso: ' + E.passi.filter(p => !(p.attesa && !attGen.test(p.attesa)) && !(p.vedi && p.vedi.length)).map(p => p.titolo).join(' | '));
  if (cod === 'firenze-30') ok(!E.passi.some(p => /scrittur|\bDare\b|\bAvere\b/.test([p.grande, p.reale].join(' '))), 'firenze-30: nessuna ragioneria nei testi «cosa facciamo» e «perché»');
}
console.log('✓ suggeritore magazzino: spiega il perché di passi, caselle e pulsanti — ' + checks + ' controlli');
