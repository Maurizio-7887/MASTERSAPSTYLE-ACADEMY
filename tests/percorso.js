// «Il mio percorso» (percorso.js) sul corso Amministrazione Firenze, esercizio dicembre-wms:
// dai primi passi giocati sulle pagine vere (account vuoto) → collegamento passo → scrittura, scheda «Che cosa hai registrato»
// con frasi, saldi prima → dopo ed equilibrio, ripasso dei tentativi, «Hai appena fatto», cronologia con filtri in sola lettura,
// libro giornale con il passo, relazione con la scrittura effettiva; retrocompatibilità con uno stato salvato prima dell'aggiornamento.
// node tests/percorso.js
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let errori = 0, controlli = 0;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const attesa = (ms) => new Promise(r => setTimeout(r, ms || 40));
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
const PAGINE = {erp_dati: 'dati-pagine.js', erp_fi: 'fi-pagine.js', erp_magazzino: 'wm-pagine.js', erp_cespiti: 'ce-pagine.js'};
const LOGICA = ['app/static/js/lab-motore.js', 'app/static/js/erp/nucleo.js', 'app/static/js/erp/ui.js', 'app/blueprints/erp_vendite/static/sd-logica.js', 'app/blueprints/erp_copa/static/copa-logica.js',
  'app/blueprints/erp_acquisti/static/mm-logica.js', 'app/blueprints/erp_produzione/static/pp-logica.js', 'app/blueprints/erp_costi/static/copc-logica.js', 'app/blueprints/erp_bpc/static/bpc-logica.js'];
// file di pagina e di logica degli altri moduli, presi dallo stesso elenco del test di Dicembre (così il test segue il programma vero)
const dic = R('tests/esercizio-dicembre-wms.js');
const lista = (nome) => { const m = dic.match(new RegExp('const ' + nome + ' = (\\[[\\s\\S]*?\\]|\\{[\\s\\S]*?\\});')); return m ? eval('(' + m[1] + ')') : null; };
Object.assign(PAGINE, lista('PAGINE') || {});
const LOG = lista('LOGICA') || LOGICA;
const GUIDA = ['app/blueprints/guida/static/esercizi/dicembre-wms-legacy.js', 'app/blueprints/guida/static/esercizi/dicembre-wms.js', 'app/blueprints/guida/static/ragioneria.js',
  'app/blueprints/guida/static/pannello.js', 'app/blueprints/guida/static/cosa-successo.js', 'app/blueprints/guida/static/cronologia.js', 'app/blueprints/guida/static/percorso.js'];
let memoria = null, ultima = null, altre = {};   // come nel browser: il localStorage passa da una pagina all'altra
function apri(bp, pagina, coda) {
  if (ultima) {
    memoria = ultima.localStorage.getItem(CHIAVE) || memoria;
    for (let k = 0; k < ultima.localStorage.length; k++) { const n = ultima.localStorage.key(k); if (n !== CHIAVE) altre[n] = ultima.localStorage.getItem(n); }
    ultima.close();
  }
  const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/contabilita-s4/' + pagina + (coda || ''), runScripts: 'outside-only', pretendToBeVisual: true}).window;
  Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', {get() { return this.isConnected ? this.ownerDocument.body : null; }});
  ultima = w;
  if (memoria) w.localStorage.setItem(CHIAVE, memoria);
  Object.keys(altre).forEach(k => w.localStorage.setItem(k, altre[k]));
  w.confirm = () => true; w.alert = () => {};
  w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina, slot: 'erp-ft'};
  LOG.concat(['app/blueprints/' + bp + '/static/' + PAGINE[bp]]).forEach(f => w.eval(R(f)));
  w.MSA_GUIDA = {esercizio: 'dicembre-wms', chiave: CHIAVE, versione: 'vuoto', url: {}};
  GUIDA.forEach(f => w.eval(R(f)));
  return w;
}
const S = () => ultima.MSA_STATO_CORRENTE();
const q = (s) => ultima.document.querySelector(s);
function quiz() {
  const w = ultima, St = S();
  while (St.msaRagioneria && St.msaRagioneria.coda.length) {
    const qq = St.msaRagioneria.coda[0];
    const rs = qq.documento.righe.map((r, i) => ({r, i})).sort((a, b) => String(a.r.conto).localeCompare(String(b.r.conto), 'it', {numeric: true}) || a.i - b.i).map(x => x.r);
    const righe = [...w.document.querySelectorAll('.msa-q-riga')];
    // primo tentativo volutamente sbagliato sulla prima riga (Dare/Avere invertiti) per il ripasso; poi la scrittura giusta
    if (!qq.tentativi) {
      righe.forEach((el, i) => { const r = rs[i]; el.querySelector('.msa-q-conto').value = r.conto; el.querySelector('.msa-q-sezione').value = i === 0 ? (r.dareAvere === 'DARE' ? 'AVERE' : 'DARE') : r.dareAvere; el.querySelector('input').value = r.importo.toLocaleString('it-IT', {minimumFractionDigits: 2}); });
      w.document.querySelector('.msa-q-verifica').click();
    }
    [...w.document.querySelectorAll('.msa-q-riga')].forEach((el, i) => { const r = rs[i]; el.querySelector('.msa-q-conto').value = r.conto; el.querySelector('.msa-q-sezione').value = r.dareAvere; el.querySelector('input').value = r.importo.toLocaleString('it-IT', {minimumFractionDigits: 2}); });
    w.document.querySelector('.msa-q-verifica').click();
    w.document.querySelector('.msa-q-continua').click();
  }
}
// compila un modulo come l'allievo (clic sul pulsante = il clic che cronologia.js usa per sapere su quale passo si lavora)
async function fai(pref, valori) {
  const lab = ultima.document.getElementById('lab');
  Object.entries(valori).forEach(([k, v]) => { const el = lab.querySelector('#' + pref + '-' + k); if (!el) throw Error('campo ' + pref + '-' + k + ' assente'); el.value = v; });
  lab.querySelector('[data-prefisso="' + pref + '"] [data-azione="' + pref + '"]').click();
  quiz();
  ultima.MSA_COSA_SUCCESSO_CONTROLLA(); ultima.MSA_COSA_SUCCESSO_CONTROLLA();
  await attesa();
  memoria = ultima.localStorage.getItem(CHIAVE);
}
const titoloDi = (i) => ultima.MSA_ESERCIZIO.passi[i].titolo;
const passoCon = (pezzo) => ultima.MSA_ESERCIZIO.passi.findIndex(p => p.titolo.indexOf(pezzo) >= 0);

(async () => {
  // ── 1) primi passi da un account vuoto, sulle pagine vere ──
  apri('erp_dati', 'avvio'); await attesa();
  await fai('cs', {data: '2026-12-01', capitale: '80000'});
  apri('erp_dati', 'avvio'); await attesa();
  await fai('vs', {data: '2026-12-01'});
  apri('erp_magazzino', 'struttura'); await attesa();
  await fai('at', {data: '2026-12-01'});
  const macchine = [['Taglierina a nastro', 'IMP', '15000', 'MA-101'], ['Piegatubi idraulica', 'IMP', '8000', 'MA-102'], ['Saldatrice a filo', 'IMP', '6000', 'MA-103'], ['Carrello elevatore elettrico', 'MEZ', '12000', 'MA-104'], ['Sega circolare', 'IMP', '2000', 'MA-105']];
  for (const x of macchine) {
    apri('erp_cespiti', 'acquisto'); await attesa();
    await fai('ac', {descrizione: x[0], classe: x[1], fornitore: 'F300', importo: x[2], iva: '22', rif: x[3], inFunzione: '2026-12-01', data: '2026-12-01'});
  }
  apri('erp_dati', 'avvio'); await attesa();
  const St = S(), m = (St.msaCronologia || {})['dicembre-wms'] || {}, regs = St.registrazioni;
  ok(regs.length === 7, 'scritture registrate: ' + regs.length + ' (costituzione, versamento, 5 macchinari)');
  ok(regs.every(r => m[r.id] != null), 'ogni scrittura è collegata a un passo (' + Object.keys(m).length + '/' + regs.length + ')');
  ok(/Costituisci/i.test(titoloDi(m[regs[0].id])), 'costituzione → passo «' + titoloDi(m[regs[0].id]) + '»');
  ok(/versa/i.test(titoloDi(m[regs[1].id])), 'versamento → passo «' + titoloDi(m[regs[1].id]) + '»');
  const stati = ultima.MSA_GUIDA_API.stati().slice();
  ok(regs.every(r => stati[m[r.id]]), 'i passi collegati risultano completati');

  // ── 2) scheda «Che cosa hai registrato» sui passi completati ──
  const API = ultima.MSA_GUIDA_API;
  const iCost = m[regs[0].id];
  API.vaiA(iCost); await attesa();
  let card = q('#msa-guida .msa-pc');
  ok(card && /Che cosa hai registrato/.test(card.textContent), 'scheda sotto il passo completato');
  const t = card ? card.textContent : '';
  ok(/100000001/.test(t), 'documento con il suo numero');
  ok(/30 Capitale e riserve \(Patrimonio netto\) aumenta di 80\.000,00 €/.test(t), 'frase per il patrimonio netto: ' + (t.match(/30 Capitale[^.]*\./) || [''])[0]);
  ok(/08 Crediti verso soci[^(]*\(Attività\) aumenta di 80\.000,00 €: i soci si sono impegnati/.test(t), 'frase per l\'attività');
  ok(/Dare = Avere/.test(t), 'controllo Dare = Avere');
  ok(/Attivo = Passivo \+ Patrimonio netto \+ Risultato: 80\.000,00 = 80\.000,00/.test(t), 'equilibrio dopo la costituzione 80.000 = 80.000');
  ok(/Prima/.test(t) && /Dopo/.test(t), 'saldi prima → dopo');
  ok(/Ripasso della partita doppia/.test(t) && /Tentativo 1/.test(t) && /Tentativo 2/.test(t) && /da correggere/.test(t), 'ripasso: tentativo sbagliato e tentativo giusto affiancati alla scrittura corretta');
  const lk = card && card.querySelector('.msa-pc-giornale');
  ok(lk && /\/vuoto\/s4\/contabilita-s4\/#fi-doc-100000001$/.test(lk.getAttribute('href')), 'link al libro giornale sulla registrazione (' + (lk && lk.getAttribute('href')) + ')');
  // passo del primo macchinario: debito verso fornitore, IVA a credito, cespite
  const iMac = m[regs[2].id];
  API.vaiA(iMac); await attesa();
  card = q('#msa-guida .msa-pc');
  const t2 = card ? card.textContent : '';
  ok(/\(Passività\) aumenta di 18\.300,00 €: dobbiamo pagare il fornitore/.test(t2), 'frase per la passività (fornitore 15.000 + IVA 3.300)');
  ok(/IVA a credito \(Attività\) aumenta di 3\.?300,00 €/.test(t2), 'frase per l\'IVA a credito');
  ok(/Attivo = Passivo \+ Patrimonio netto \+ Risultato/.test(t2) && !/non torna/.test(t2), 'equilibrio dopo il primo macchinario');
  // un passo di sola lettura (attivazione WMS) non mostra scritture inventate
  const iWms = passoCon('Attiva il magazzino');
  if (iWms >= 0 && stati[iWms]) { API.vaiA(iWms); await attesa(); const c3 = q('#msa-guida .msa-pc'); ok(!c3 || !/Scrittura|Dare =/.test(c3.textContent), 'passo senza scritture: nessuna scrittura attribuita'); }
  // passo non completato: nessuna scheda
  const iNo = stati.findIndex(s => !s);
  API.vaiA(Math.min(iNo, ultima.MSA_ESERCIZIO.passi.length - 1)); await attesa();
  ok(!q('#msa-guida .msa-pc'), 'nessuna scheda su un passo non ancora fatto');

  // ── 3) «Hai appena fatto»: l'ultima scrittura resta visibile anche al passo successivo ──
  const ultimaBox = q('#msa-guida .msa-pc-ultima');
  ok(ultimaBox && /Hai appena fatto/.test(ultimaBox.textContent) && new RegExp(regs[6].numero).test(ultimaBox.textContent), '«Hai appena fatto» con l\'ultima scrittura (' + (ultimaBox && ultimaBox.textContent.slice(0, 120)) + ')');

  // ── 4) cronologia: filtri per conto, fase e tipo; sola lettura; passo corrente invariato ──
  const posPrima = API.passo(), statiPrima = JSON.stringify(API.stati()), nReg = S().registrazioni.length;
  q('.msa-cr-apri').click();
  ok(q('.msa-cr-mappa') && /📍/.test(q('.msa-cr-mappa').textContent), 'mini-mappa del ciclo con la posizione attuale');
  ok(q('.msa-cr-fase'), 'passaggi raggruppati per fase');
  const n0 = ultima.document.querySelectorAll('.msa-cr-lista li').length;
  ok(n0 === ultima.MSA_ESERCIZIO.passi.length, 'senza filtri: tutti i passaggi (' + n0 + ')');
  const fc = q('.msa-cr-f-conto'); fc.value = '10'; fc.dispatchEvent(new ultima.Event('change'));
  const soloBanca = [...ultima.document.querySelectorAll('.msa-cr-lista li')].map(li => Number(li.getAttribute('data-i')));
  ok(soloBanca.length === 1 && soloBanca[0] === m[regs[1].id], 'filtro «ha toccato la Banca»: solo il versamento dei soci (' + soloBanca + ')');
  q('.msa-cr-f-conto').value = ''; q('.msa-cr-f-conto').dispatchEvent(new ultima.Event('change'));
  const ft = q('.msa-cr-f-tipo'), tipoMac = regs[2].tipo; ft.value = tipoMac; ft.dispatchEvent(new ultima.Event('change'));
  ok(ultima.document.querySelectorAll('.msa-cr-lista li').length === 5, 'filtro per tipo di documento «' + tipoMac + '»: i 5 macchinari');
  q('.msa-cr-f-tipo').value = ''; q('.msa-cr-f-tipo').dispatchEvent(new ultima.Event('change'));
  const ff = q('.msa-cr-f-fase'); ff.value = ff.options[1].value; ff.dispatchEvent(new ultima.Event('change'));
  ok(ultima.document.querySelectorAll('.msa-cr-lista li').length < n0, 'filtro per fase');
  q('.msa-cr-f-fase').value = ''; q('.msa-cr-f-fase').dispatchEvent(new ultima.Event('change'));
  ultima.MSA_CRONOLOGIA_API.dettaglio(iCost);
  const det = q('.msa-cr-corpo').textContent;
  ok(/Sola lettura/.test(det) && /Che cosa è successo/.test(det) && /Attivo = Passivo/.test(det), 'cronologia: dettaglio con frasi ed equilibrio');
  ok(!q('.msa-cr-corpo input:not([type=checkbox]), .msa-cr-corpo select, .msa-cr-corpo textarea'), 'dettaglio senza caselle modificabili');
  q('.msa-cr-torna').click();
  ok(API.passo() === posPrima && JSON.stringify(API.stati()) === statiPrima && S().registrazioni.length === nReg, 'aprire un passo dalla cronologia non sposta il passo corrente e non sblocca passi futuri');

  // ── 5) relazione professionale con la scrittura effettiva ──
  const rel = ultima.MSA_PERCORSO_API.relazione(iCost);
  ok(/Scrittura effettivamente registrata/.test(rel) && /Patrimonio netto/.test(rel) && /100000001/.test(rel), 'relazione: scrittura effettiva e frasi del passo');
  ok(/MSA_PERCORSO_API\.relazione\(i\)/.test(R('app/blueprints/guida/static/pannello.js')), 'pannello.js: la relazione usa i dati effettivi');
  let html = '';
  ultima.open = () => ({document: {open() {}, write(h) { html += h; }, close() {}}});
  const btnRel = () => q('.msa-g-relazione');
  API.vaiA(ultima.MSA_ESERCIZIO.passi.length - 1);   // si ferma al primo passo mancante: la relazione si prova dalla funzione
  if (btnRel()) { btnRel().click(); ok(/Scrittura effettivamente registrata/.test(html), 'relazione stampabile con le scritture'); }

  // ── 6) libro giornale: il passo di ogni documento e il filtro sul documento aperto dalla scheda ──
  apri('erp_fi', 'giornale', '#fi-doc-100000001'); await attesa(80);
  const art = ultima.document.getElementById('fi-doc-100000001');
  ok(art && art.querySelector('.msa-pc-passo') && /Passo dell'esercizio/.test(art.querySelector('.msa-pc-passo').textContent), 'giornale: il documento mostra il passo che l\'ha prodotto');
  const vis = [...ultima.document.querySelectorAll('.fi-j-item')].filter(a => !a.hidden);
  ok(vis.length === 1 && vis[0].id === 'fi-doc-100000001', 'giornale filtrato sulla registrazione della scheda (' + vis.length + ' visibili)');

  // ── 7) retrocompatibilità: stato salvato PRIMA dell'aggiornamento (senza collegamenti passo → scrittura) ──
  memoria = ultima.localStorage.getItem(CHIAVE); ultima.close(); ultima = null;
  const vecchio = JSON.parse(memoria); delete vecchio.msaCronologia;
  memoria = JSON.stringify(vecchio);
  apri('erp_dati', 'avvio'); await attesa();
  const statiVecchi = ultima.MSA_GUIDA_API.stati().slice();
  ok(JSON.stringify(statiVecchi) === statiPrima, 'stato vecchio: i progressi restano invariati');
  ultima.MSA_GUIDA_API.vaiA(iCost); await attesa();
  const cv = q('#msa-guida .msa-pc');
  ok(cv && cv.textContent.indexOf(ultima.MSA_PERCORSO_API.MSG_NON_COLLEGATO) >= 0, 'stato vecchio: messaggio prudente, nessun collegamento inventato');
  ok(!ultima.localStorage.getItem(CHIAVE) || !JSON.parse(ultima.localStorage.getItem(CHIAVE)).msaPercorso, 'percorso.js non scrive campi nello stato');

  // ── 8) frasi generate per ogni natura di conto (piano dei conti sintetico) ──
  const P = ultima.MSA_PERCORSO_API, piano = {pianoDeiConti: [{codice: '11', nome: 'Crediti verso clienti', tipo: 'ATTIVO'}, {codice: '20', nome: 'Debiti verso fornitori', tipo: 'PASSIVO'},
    {codice: '40', nome: 'Ricavi di vendita', tipo: 'RICAVO'}, {codice: '70', nome: 'Consumi di materie prime', tipo: 'COSTO'}, {codice: '33', nome: 'Riserva legale', tipo: 'PASSIVO'}, {codice: '02', nome: 'Fondo ammortamento impianti', tipo: 'ATTIVO'}]};
  ok(/\(Attività\) aumenta di 1\.?220,00 €: il cliente ci deve dei soldi/.test(P.frase(piano, {conto: '11', dareAvere: 'DARE', importo: 1220})), 'frase attività');
  ok(/\(Passività\) aumenta di 500,00 €/.test(P.frase(piano, {conto: '20', dareAvere: 'AVERE', importo: 500})), 'frase passività');
  ok(/\(Ricavo · conto economico\) aumenta di 1\.?000,00 €: nasce un ricavo/.test(P.frase(piano, {conto: '40', dareAvere: 'AVERE', importo: 1000})), 'frase ricavo');
  ok(/\(Costo · conto economico\) aumenta di 300,00 €: nasce un costo/.test(P.frase(piano, {conto: '70', dareAvere: 'DARE', importo: 300})), 'frase costo');
  ok(/\(Patrimonio netto\) aumenta di 100,00 €/.test(P.frase(piano, {conto: '33', dareAvere: 'AVERE', importo: 100})), 'frase patrimonio netto');
  ok(/aumenta di 50,00 €: il bene perde valore/.test(P.frase(piano, {conto: '02', dareAvere: 'AVERE', importo: 50})), 'frase fondo ammortamento');
  const eq = P.equilibrio(piano, [{righe: [{conto: '11', dareAvere: 'DARE', importo: 1000}, {conto: '40', dareAvere: 'AVERE', importo: 1000}]}]);
  ok(eq.attivo === 1000 && eq.risultato === 1000 && eq.quadra, 'equilibrio: attivo 1.000 = risultato 1.000');

  console.log(errori ? '❌ percorso: ' + errori + ' errori su ' + controlli + ' controlli' : '✅ percorso: ' + controlli + ' controlli — scheda «Che cosa hai registrato», equilibrio, ripasso, «Hai appena fatto», cronologia con filtri, giornale, relazione, retrocompatibilità');
  process.exit(errori ? 1 : 0);
})().catch(e => { console.log('✗ errore: ' + e.stack); process.exit(1); });
