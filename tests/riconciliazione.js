// Laboratorio «Riconciliazione mastrini»: i numeri del faldone, la normalizzazione, e la GUIDA che compila davvero ogni pagina.
// La prova decisiva: per ogni passo della guida si scrivono nelle caselle reali i valori che il suggeritore indica e si premono i pulsanti indicati:
// se la guida sbaglia un dato, la pagina rifiuta e il test fallisce.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let errori = 0;
const ok = (c, m) => { if (!c) { errori++; console.log('✗ ' + m); } };
const B = 'app/blueprints/riconciliazione/static/';
const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/riconciliazione/', runScripts: 'outside-only'}).window;
w.eval(R('app/static/js/lab-motore.js')); w.eval(R(B + 'ric-dati.js')); w.eval(R(B + 'ric-logica.js'));
const D = w.RIC_DATI, X = w.RIC;
const CH = 'ferro-transenne-fi-2026-lab-ric-civilistico';
const pagina = nome => { w.LAB_PAGINA = {chiave: CH, pagina: nome}; w.eval(R(B + 'ric-pagine.js')); };
const q = s => w.document.querySelector(s);

// ── 1) i numeri del faldone ──
const ATT = {'01': [-1250, 6389, 9890, -4751, -4751, 0], '02': [2000, 8100, 5800, 4300, 4300, 0], '03': [500, 320, 525, 295, 295, 0],
             '04': [-1850, 7950, 6300, -200, -200, 0], '05': [-450, 770, 1210, -890, -890, 0], '06': [1000, 0, 4900, -3900, -2900, -1000]};
D.MASTRI.forEach(m => { const t = X.tot(m); const a = ATT[m.cod];
  ok(t.iniz === a[0] && t.dare === a[1] && t.avere === a[2] && t.calc === a[3] && t.erp === a[4] && t.scost === a[5], 'faldone: totali del mastro ' + m.cod + ' ' + JSON.stringify(t)); });
ok(D.MASTRI.length === 6, 'sei mastri (senza Banca)');
const es = {'01': 'VERIFICA APERTE/ANOMALIE', '02': 'VERIFICA APERTE/ANOMALIE', '03': 'VERIFICA APERTE/ANOMALIE', '04': 'VERIFICA APERTE/ANOMALIE', '05': 'VERIFICA APERTE/ANOMALIE', '06': 'SCOSTAMENTO SALDO'};
D.MASTRI.forEach(m => ok(X.esitoPratica(m) === es[m.cod], 'esito pratica ' + m.cod + ': ' + X.esitoPratica(m)));

// ── 2) il normalizzatore: i casi che il vecchio script sbagliava ──
const casi = {'FT. 0010/2026': '10/2026', 'Fatt 88/2026': '88/2026', '000045': '45', 'NC-0012': '12', 'FT-210': '210', 'FT_99': '99', 'PZ-01': '1', 'FT-TP-03': 'TP-3', 'FT-CARB-03': 'CARB-3', 'BON-2026-01': '2026-1', 'EC-03-01': '3-1', 'FAT-0001': '1', 'INC-NON-ABB': 'INC-NON-ABB'};
Object.keys(casi).forEach(k => ok(X.normDoc(k) === casi[k], 'normDoc(' + k + ') = ' + X.normDoc(k) + ', atteso ' + casi[k]));
ok(X.numIt('2.440,00') === 2440 && X.numIt('-1.250') === -1250 && X.numIt('1.220,50') === 1220.5 && X.numIt('') === null && X.numIt('abc') === null, 'numeri all\'italiana');

// ── 3) rifiuti: dati sbagliati non passano e dicono perché ──
X.avvia(CH);
let m = null; try { X.normalizza({d0: '0010/2026'}); } catch (e) { m = e.message; }
ok(m && /FT\. 0010\/2026/.test(m), 'normalizzatore: rifiuta e cita il documento sbagliato');
try { X.quadra({mastro: '01', iniz: '0', dare: '0', avere: '0', calc: '0', erp: '0', scost: '0'}); m = 'passato'; } catch (e) { m = e.message; }
ok(/Prima scarica/.test(m), 'quadratura: prima si scarica il mastro');
X.scarica({mastro: '01'});
try { X.quadra({mastro: '01', iniz: '-1250', dare: '6389', avere: '9890', calc: '-4751', erp: '-4751', scost: '1'}); m = 'passato'; } catch (e) { m = e.message; }
ok(/Scostamento non torna/.test(m), 'quadratura: scostamento sbagliato rifiutato');
try { X.abbina({mastro: '01', 'f1-e': 'ANOM', 'f1-l': 'L1'}); m = 'passato'; } catch (e) { m = e.message; }
ok(/Riga FT\. 0010\/2026: l'esito non è quello giusto/.test(m) && /Il documento, una volta normalizzato/.test(m), 'abbinamento: esito sbagliato → indizio, non soluzione');
ok(!m.includes('Match') && !/\bRICONCILIATO\b/.test(m.split('Riga FT. 0010')[1].split('Riga')[0]), 'l\'indizio non rivela la risposta');
ok(!X.M.S.ric.abbinati['01'], 'abbinamento sbagliato non conta');
try { X.chiudi({ok: '0', scost: '06'}); m = 'passato'; } catch (e) { m = e.message; }
ok(/Mancano le quadrature/.test(m), 'non si firma la pratica a metà');

// ── 4) la guida compila davvero le pagine ──
w.localStorage.clear();
w.window.eval('window.MSA_GUIDA = null;');
w.eval(R('app/blueprints/guida/static/esercizi/riconciliazione-mastrini.js'));
const E = w.MSA_ESERCIZIO;
ok(E && E.codice === 'riconciliazione-mastrini' && E.versione === 'lab-ric', 'esercizio registrato');
ok(E.passi.length === 2 + 6 * 3 + 3, 'passi: ' + E.passi.length + ' (intro, normalizzatore, 6×3 mastri, azioni, firma, consegna)');
const GEN = /^COSA IMPARI:|^ESEGUI:|^INNOVAZIONE DIGITALE:/;
E.passi.forEach((p, i) => {
  const n = 'passo ' + (i + 1) + ' «' + p.titolo + '»';
  ok(p.grande && p.grande.length > 60 && !GEN.test(p.grande), n + ': spiega cosa stiamo facendo');
  ok(p.reale && p.reale.length > 20, n + ': spiega perché');
  ok(p.percorso && p.dove && p.dove.ep, n + ': dice dove andare');
  ok(p.attesa && p.attesa.length > 20, n + ': dice quale sarà il risultato');
  (p.punti || []).forEach(d => ok(d.sel && d.nome && d.serve && (d.t === 'pulsante' || d.valore !== undefined), n + ': punto «' + d.nome + '» con selettore, dato e a cosa serve'));
});
const stato = () => JSON.parse(w.localStorage.getItem(CH));
const SOL = {};
E.passi.forEach((p, i) => {
  if (!p.punti) return;
  pagina(p.dove.ep.replace('riconciliazione.', ''));
  for (const d of p.punti) {
    const el = q(d.sel);
    if (!el) { ok(false, 'passo ' + (i + 1) + ': nella pagina non esiste ' + d.sel); return; }
    if (d.t === 'pulsante') { el.click(); continue; }
    el.value = String(d.valore);
    if (el.tagName === 'SELECT' && el.value !== String(d.valore)) { ok(false, 'passo ' + (i + 1) + ': l\'opzione «' + d.valore + '» non esiste in ' + d.sel); return; }
    el.dispatchEvent(new w.Event('change', {bubbles: true}));
  }
  const S = stato();
  ok(p.fatto(Object.assign({S: S}, {})), 'passo ' + (i + 1) + ' «' + p.titolo + '»: dopo aver seguito la guida il passo risulta fatto');
  (p.punti || []).forEach(d => { if (d.fatto) ok(d.fatto({S: S}), 'passo ' + (i + 1) + ': punto «' + d.nome + '» risulta fatto'); });
});
const S = stato();
ok(S.ric.normalizzato && Object.keys(S.ric.scaricati).length === 6 && Object.keys(S.ric.quadrati).length === 6 && Object.keys(S.ric.abbinati).length === 6 && S.ric.azioni && S.ric.pratica, 'laboratorio completo seguendo solo la guida');
ok(S.ric.quadrati['06'].scost === -1000, 'scostamento −1.000 sul mastro 06');
ok(S.ric.pratica && S.ric.pratica.ok === 0 && S.ric.pratica.scostamento === '06', 'pratica firmata: 0 mastri OK, scostamento sul 06');
// pagina pratica: prospetto compilato
pagina('pratica'); const html = q('#lab').innerHTML;
ok(/SCOSTAMENTO SALDO/.test(html) && /VERIFICA APERTE\/ANOMALIE/.test(html), 'prospetto: esiti per mastro');
fs.writeFileSync(path.join(__dirname, 'lab-ric-finale.json'), JSON.stringify(S));
console.log(errori ? '❌ ' + errori + ' errori' : '✅ laboratorio Riconciliazione mastrini: 6 mastri quadrati e abbinati, guida di ' + E.passi.length + ' passi che compila le pagine, pratica firmata');
process.exit(errori ? 1 : 0);
