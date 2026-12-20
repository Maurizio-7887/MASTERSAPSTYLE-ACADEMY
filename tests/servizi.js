// Laboratorio «Aziende di servizi» (Amministrazione Firenze): i tre casi, la correzione formativa, la guida che compila davvero
// le pagine, il riquadro «Cosa è successo nel sistema?» e la «Cronologia passaggi» in sola lettura.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let errori = 0;
const ok = (c, m) => { if (!c) { errori++; console.log('✗ ' + m); } };
const B = 'app/blueprints/servizi/static/', G = 'app/blueprints/guida/static/';
const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/servizi/', runScripts: 'outside-only', pretendToBeVisual: true}).window;
// jsdom non calcola il layout: offsetParent è sempre null. Per il test gli elementi collegati al documento sono «visibili».
Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', {get() { return this.isConnected ? this.ownerDocument.body : null; }});
w.eval(R('app/static/js/lab-motore.js')); w.eval(R(B + 'srv-logica.js'));
const X = w.SRV, CH = 'ferro-transenne-fi-2026-lab-srv-civilistico';
const pagina = nome => { w.LAB_PAGINA = {chiave: CH, pagina: nome}; w.eval(R(B + 'srv-pagine.js')); };
const q = s => w.document.querySelector(s);
const stato = () => JSON.parse(w.localStorage.getItem(CH));

// ── 1) correzione formativa e ordine dei documenti ──
X.avvia(CH);
let m = null;
try { X.esegui('sal-incasso-acconto', {importo: '4392'}); m = 'passato'; } catch (e) { m = e.message; }
ok(/Prima devi registrare/.test(m), 'ordine: non si incassa una fattura non emessa');
try { X.esegui('sal-acconto', {imponibile: '3600', iva: '720', totale: '4320'}); m = 'passato'; } catch (e) { m = e.message; }
ok(/va scritto 792,00/.test(m) && /Perché:/.test(m) && /va scritto 4\.?392,00/.test(m), 'correzione: dice che cosa scrivere e perché (' + m.slice(0, 120) + ')');
ok(!(X.M().S.registrazioni || []).length, 'un calcolo sbagliato non registra nulla');
try { X.esegui('sal-acconto', {imponibile: '', iva: '792', totale: '4392'}); m = 'passato'; } catch (e) { m = e.message; }
ok(/casella vuota/.test(m), 'casella vuota segnalata');
try { X.verifica(1); m = 'passato'; } catch (e) { m = e.message; }
ok(/a caso completato/.test(m), 'controllo finale solo a caso completato');

// ── 2) la guida: tre blocchi su ogni passo e i suoi dati compilano davvero la pagina ──
w.localStorage.clear();
w.eval('window.MSA_GUIDA = null;');
w.eval(R(G + 'esercizi/servizi-amministrazione.js'));
const E = w.MSA_ESERCIZIO;
const nOp = X.CASI.reduce((t, c) => t + c.operazioni.length, 0);
ok(E && E.codice === 'servizi-amministrazione' && E.versione === 'lab-srv', 'esercizio registrato');
ok(E.passi.length === 1 + nOp + X.CASI.length, 'passi: ' + E.passi.length + ' (intro + ' + nOp + ' operazioni + ' + X.CASI.length + ' controlli finali)');
E.passi.forEach((p, i) => {
  const n = 'passo ' + (i + 1) + ' «' + p.titolo + '»';
  ok(p.grande && p.grande.length > 60, n + ': 1 · sei qui e farai questo');
  ok(p.reale && p.reale.length > 20, n + ': esempio concreto');
  ok(p.percorso && p.dove && p.dove.ep === 'servizi.casi', n + ': dice dove andare');
  ok(p.attesa && p.attesa.length > 20, n + ': 3 · il risultato atteso');
  (p.punti || []).forEach(d => ok(d.sel && d.nome && d.serve && (d.t === 'pulsante' || d.valore !== undefined), n + ': punto «' + d.nome + '» completo'));
});
// il riquadro «Cosa è successo nel sistema?» osserva il libro giornale
w.eval(R(G + 'cosa-successo.js'));
let riquadri = 0;
w.addEventListener('msa:nuove-scritture', () => riquadri++);
pagina('casi');
w.MSA_COSA_SUCCESSO_CONTROLLA();   // base: stato vuoto
E.passi.forEach((p, i) => {
  if (!p.punti) return;
  pagina('casi'); w.MSA_COSA_SUCCESSO_CONTROLLA();
  for (const d of p.punti) {
    const el = q(d.sel);
    if (!el) { ok(false, 'passo ' + (i + 1) + ': nella pagina non esiste ' + d.sel); return; }
    if (d.t === 'pulsante') { el.click(); continue; }
    el.value = String(d.valore);
    el.dispatchEvent(new w.Event('change', {bubbles: true}));
  }
  const esitoKo = q('.lab-esito.ko');
  ok(!esitoKo, 'passo ' + (i + 1) + ': nessun rifiuto seguendo la guida' + (esitoKo ? ' — ' + esitoKo.textContent.slice(0, 200) : ''));
  const S = stato();
  ok(p.fatto({S: S}), 'passo ' + (i + 1) + ' «' + p.titolo + '»: dopo la guida il passo risulta fatto');
  if (/^Controllo finale/.test(p.titolo)) return;
  w.MSA_COSA_SUCCESSO_CONTROLLA();
  const box = q('.msa-cs-box');
  ok(box, 'passo ' + (i + 1) + ': compare «Cosa è successo nel sistema?»');
  if (!box) return;
  const t = box.textContent;
  ok(/Prima/.test(t) && /Dopo/.test(t) && /partita doppia/.test(t) && /Virgilio spiega/.test(t), 'passo ' + (i + 1) + ': riquadro con saldi prima → dopo, scrittura e spiegazione');
  ok(/Stato del documento/.test(t), 'passo ' + (i + 1) + ': riquadro con lo stato del documento');
  ok(box.closest('[data-msa-cs-qui]') && box.closest('.lab-card') && box.closest('.lab-card').querySelector('.lab-esito.ok'), 'passo ' + (i + 1) + ': riquadro nella scheda appena registrata, sotto l\'esito verde (non copre il tutor)');
  ok(q('.msa-cs-nascondi') && q('.msa-cs-chiudi'), 'passo ' + (i + 1) + ': «Nascondi dettagli» e chiusura');
});
ok(riquadri === nOp, 'un riquadro per ogni salvataggio (' + riquadri + '/' + nOp + ')');
const S = stato();
ok([1, 2, 3, 4].every(n => S.srv.verificati[n]), 'quattro casi superati seguendo solo la guida');
// i numeri dei casi
const sc = (n, c) => X.saldoCaso(n, c);
ok(sc(1, '44') === -12000 && sc(1, '19') === 0 && sc(1, '11') === 0 && sc(1, '21') === -2640 && sc(1, '10') === 14640, 'caso 1: ricavi 12.000, acconti 0, crediti 0, IVA 2.640, banca 14.640');
ok(sc(2, '54.70') === 600 && sc(2, '06') === 1800 && sc(2, '05') === 1000 && sc(2, '44') === -1000 && sc(2, '20') === 0, 'caso 2: costo 600, risconto 1.800, rateo 1.000');
ok(sc(3, '54') === 2080 && sc(3, '14') === 457.6 && sc(3, '20') === 0 && sc(3, '29.10') === 0 && sc(3, '10') === -2537.6, 'caso 3: costo 2.080, IVA 457,60, ritenute versate, banca −2.537,60');
ok(sc(4, '44.20') === -1800 && sc(4, '44.30') === -150 && sc(4, '01.50') === 5880 && sc(4, '02.50') === -735 && sc(4, '34') === -900 && sc(4, '19') === 0 && sc(4, '11') === 1464 && sc(4, '21') === -484 && sc(4, '10') === 1870,
   'caso 4: ricavi 1.800, penale 150, cespite 5.880, fondo 735, risconto passivo 900, crediti 1.464, IVA 484 (split payment escluso), banca 1.870');
ok(!S.movimenti || !S.movimenti.length, 'caso 4: le fatture di noleggio non muovono nessun magazzino');
ok(-(sc(4, '44.20') + sc(4, '44.30') + sc(4, '57.20') + sc(4, '57.30') + sc(4, '46') + sc(4, '50')) === 545, 'caso 4: risultato del ramo eventi 2027 = 1.950 di ricavi − 1.405 di costi = 545');
// stati del documento: emessa → incasso parziale → saldata
const reg = S.registrazioni.filter(r => r.operazione === 'sal-incasso-parziale')[0];
ok(reg && /Incasso parziale/.test(reg.statoDoc.dopo), 'stato documento: incasso parziale');
ok(X.statoDocumenti(1).every(d => d.stato === 'Saldata'), 'caso 1: tutte le fatture saldate');
// partita doppia sempre quadrata
ok(S.registrazioni.every(r => Math.abs(r.righe.reduce((t, x) => t + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0)) < 0.005), 'tutte le scritture quadrano');
pagina('giornale');
ok(/Bilancio di verifica/.test(q('#lab').textContent), 'pagina giornale');

// ── 3) cronologia passaggi: elenco, filtro, sola lettura, ritorno al passo corrente ──
(async () => {
const attesa = () => new Promise(r => setTimeout(r, 20));
let pos = 5, vaiAChiamato = false, spunte = E.passi.map((p, i) => i < 5 ? 'auto' : '');
w.MSA_GUIDA_API = {stati: () => spunte, passo: () => pos, vaiA: () => { vaiAChiamato = true; }, apri: () => {}};
w.document.body.insertAdjacentHTML('beforeend', '<div id="msa-guida"><aside class="msa-g-pannello"><label class="msa-g-elenco"><select></select></label></aside></div>');
w.MSA_STATO_CORRENTE = () => X.M().S;
w.eval(R(G + 'cronologia.js'));
const SS = X.M().S, mappa = () => SS.msaCronologia['servizi-amministrazione'];
// a) nessuna spunta nuova: vale il passo mostrato al momento del clic (indice 1)
pos = 1; spunte = E.passi.map((p, i) => i < 5 ? 'auto' : '');
w.document.querySelector('#lab').dispatchEvent(new w.MouseEvent('click', {bubbles: true}));
w.dispatchEvent(new w.CustomEvent('msa:nuove-scritture', {detail: {scritture: [SS.registrazioni[0]]}}));
await attesa();
ok(SS.msaCronologia && mappa()[SS.registrazioni[0].id] === 1, 'scrittura collegata al passo mostrato al clic');
// b) l'allievo lavora più avanti della guida: vale il passo che la scrittura ha appena spuntato (indice 3)
pos = 0; spunte = E.passi.map((p, i) => i < 3 ? 'auto' : '');
w.document.querySelector('#lab').dispatchEvent(new w.MouseEvent('click', {bubbles: true}));
spunte = E.passi.map((p, i) => i < 4 ? 'auto' : '');
w.dispatchEvent(new w.CustomEvent('msa:nuove-scritture', {detail: {scritture: [SS.registrazioni[2]]}}));
await attesa();
ok(mappa()[SS.registrazioni[2].id] === 3, 'scrittura collegata al passo che ha appena completato (' + mappa()[SS.registrazioni[2].id] + ')');
pos = 5; spunte = E.passi.map((p, i) => i < 5 ? 'auto' : '');
const btn = q('.msa-cr-apri');
ok(btn, 'pulsante «Cronologia passaggi» nel pannello');
btn.click();
const li = [...w.document.querySelectorAll('.msa-cr-lista li')];
ok(li.length === E.passi.length, 'elenco di tutti i passaggi');
ok(/Completato/.test(li[0].textContent) && /In corso/.test(li[5].textContent) && /Da fare/.test(li[6].textContent), 'stati Completato / In corso / Da fare');
ok(/D 11 4\.?392,00/.test(li[1].textContent), 'micro-riepilogo con conti e importi (' + li[1].textContent.slice(0, 160) + ')');
q('.msa-cr-solo').checked = true; q('.msa-cr-solo').dispatchEvent(new w.Event('change'));
ok(w.document.querySelectorAll('.msa-cr-lista li').length === 5, 'filtro «solo completati»');
w.document.querySelectorAll('.msa-cr-lista li')[1].click();
ok(/Sola lettura/.test(q('.msa-cr-corpo').textContent) && /Scrittura n\. 1/.test(q('.msa-cr-corpo').textContent), 'passaggio completato aperto in sola lettura con la sua scrittura');
ok(!q('.msa-cr-corpo input:not([type=checkbox]), .msa-cr-corpo select, .msa-cr-corpo textarea'), 'nessuna casella modificabile nella vista di sola lettura');
const nReg = SS.registrazioni.length;
q('.msa-cr-torna').click();
ok(!q('.msa-cr-modale') && !vaiAChiamato && pos === 5 && SS.registrazioni.length === nReg, '«Torna al passaggio corrente»: chiude, passo e dati invariati');
w.localStorage.setItem('msa-cr-solo-completati', 'no');

const fin = stato(); delete fin.msaCronologia;
fs.writeFileSync(path.join(__dirname, 'lab-srv-finale.json'), JSON.stringify(fin));
console.log(errori ? '❌ ' + errori + ' errori' : '✅ Aziende di servizi: 4 casi superati seguendo la guida (' + E.passi.length + ' passi), correzione formativa, «Cosa è successo nel sistema?» dopo ogni salvataggio, cronologia in sola lettura');
process.exit(errori ? 1 : 0);
})();
