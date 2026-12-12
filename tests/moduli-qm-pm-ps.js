// Moduli Qualità (QM), Manutenzione (PM) e Progetti (PS) eseguiti dalle PAGINE vere (moduli e pulsanti) sullo stato salvato
// dell'esercizio di Dicembre (fixture versionata): lotti dai movimenti reali, blocco WMS, contatori dalle ore di produzione,
// scritture e quadratura del libro giornale. Nessun database, nessun servizio esterno. node tests/moduli-qm-pm-ps.js
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom'), {execFileSync} = require('child_process');
const root = path.resolve(__dirname, '..');
let controlli = 0, errori = 0;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const vicino = (a, b, m) => ok(Math.abs(a - b) < 0.006, m + ': atteso ' + b + ', ottenuto ' + a);
// stessi file JS e stesso ordine che il server mette nella pagina
const elenco = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c',
  'import json,sys; sys.path.insert(0,"."); from app.pagine import LABORATORI as L; print(json.dumps({k: L[k]["js"] for k in ["erp_qualita","erp_manutenzione","erp_progetti"]}))'], {cwd: root}).toString());
const file = f => path.join(root, f[0] === 'static' ? 'app/static' : 'app/blueprints/' + f[0].replace('.static', '') + '/static', f[1]);
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
let memoria = JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/dicembre-magazzino-finale.json'), 'utf8')));
let w = null;
function apri(bp, pagina) {
  if (w) { memoria = w.localStorage.getItem(CHIAVE); w.close(); }
  w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/x/' + pagina, runScripts: 'outside-only'}).window;
  w.localStorage.setItem(CHIAVE, memoria);
  w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina, slot: 'erp-ft'};
  w.eval(fs.readFileSync(path.join(root, 'app/static/js/lab-motore.js'), 'utf8'));   // caricato dal modello base della pagina
  elenco[bp].forEach(f => w.eval(fs.readFileSync(file(f), 'utf8')));
  return w;
}
const lab = () => w.document.getElementById('lab');
const S = () => w.SD4.N.S;
function fai(pref, valori, azione) {
  Object.entries(valori).forEach(([k, v]) => {
    const el = lab().querySelector('#' + pref + '-' + k);
    if (!el) throw Error('campo assente #' + pref + '-' + k);
    el.value = String(v); el.dispatchEvent(new w.Event('change'));
  });
  const b = lab().querySelector('[data-prefisso="' + pref + '"] [data-azione="' + (azione || pref) + '"]');
  if (!b) throw Error('pulsante assente ' + pref + '/' + (azione || pref));
  b.click();
  return (lab().querySelector('#' + pref + '-esito') || lab().querySelector('.lab-esito-globale') || {}).textContent || '';
}
const bene = (t, m) => ok(/✓ Registrato/.test(t), m + ' → ' + t.slice(0, 220));
const male = (t, re, m) => ok(/⛔/.test(t) && re.test(t), m + ' → ' + t.slice(0, 220));
const quadra = () => { let d = 0, a = 0; S().registrazioni.forEach(r => r.righe.forEach(x => { if (x.dareAvere === 'DARE') d += x.importo; else a += x.importo; })); return Math.abs(d - a) < 0.01; };
const saldo = c => Math.round(S().registrazioni.reduce((t, r) => t + r.righe.filter(x => x.conto === c).reduce((u, x) => u + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0), 0) * 100) / 100;
const marchi = () => !/\bSAP\b|S\/4|Microsoft|Dynamics/.test(lab().textContent);

// ═══ QM ═══
const regIniziali = JSON.parse(memoria).registrazioni.length;
apri('erp_qualita', 'piani');
ok(/FERRO/.test(lab().textContent) && /TR-STD/.test(lab().textContent) && /ISO 2859-1/.test(lab().textContent), 'piani di base FERRO e TR-STD');
ok(marchi(), 'QM piani: nessun marchio commerciale nel testo');
bene(fai('pc', {materiale: 'TR-STD', codice: 'PLAN', nome: 'Planarità della base', tipo: 'Q', um: 'mm', min: '', max: '2'}), 'nuova caratteristica PLAN');
male(fai('pc', {materiale: 'TR-STD', codice: 'PLAN', nome: 'doppia', tipo: 'S'}), /esiste già/, 'caratteristica duplicata rifiutata');
apri('erp_qualita', 'lotti');
bene(fai('gl', {data: ''}), 'genera lotti');
const lotti = S().qm.lotti;
ok(lotti.length === 3 && lotti.filter(l => l.origine === '01').length === 2 && lotti.filter(l => l.origine === '04').length === 1, 'tre lotti: due entrate di FERRO (01) e il versamento delle 300 TR-STD (04), non SL-TAGLIO senza piano: ' + lotti.map(l => l.origine + l.mat).join());
const lf = lotti.find(l => l.mat === 'FERRO' && l.qta === 3000), lt = lotti.find(l => l.mat === 'TR-STD');
ok(lf.fornitore === 'F100' && lf.campione === 3, 'lotto ferro: fornitore F100 e 3 prelievi');
ok(lt.campione === 50 && lt.piano.some(c => c.cod === 'PLAN'), 'lotto 300 TR-STD: campione 50 (ISO 2859-1 livello II, lettera H) e caratteristica nuova');
apri('erp_qualita', 'lotti'); fai('gl', {}); ok(S().qm.lotti.length === 3, 'rigenerare non duplica i lotti');
// risultati ferro: spessore fuori
w.document.getElementById('lab').dataset.lotto = lf.numero;
apri('erp_qualita', 'lotti'); lab().dataset.lotto = lf.numero; lab().querySelector('#rs-lotto').dispatchEvent(new w.Event('change'));
lab().querySelector('#rs-lotto').value = lf.numero; lab().querySelector('#rs-lotto').dispatchEvent(new w.Event('change'));
male(fai('rs', {lotto: lf.numero, data: '2026-12-04', esaminati: 2, c_DIAM: '20,1', c_SPES: '2', c_CERT: 'si', c_VIS: 'no'}), /chiede 3/, 'campione troppo piccolo rifiutato');
bene(fai('rs', {lotto: lf.numero, data: '2026-12-04', esaminati: 3, c_DIAM: '20,1', c_SPES: '2,05', c_CERT: 'si', c_VIS: 'no', difettosi: 1}), 'risultati ferro con schiacciature');
apri('erp_qualita', 'decisione'); lab().dataset.lotto = lf.numero; apri('erp_qualita', 'decisione');
male(fai('ud', {lotto: lf.numero, data: '2026-12-04', codice: 'A'}), /non si accetta/, 'A vietato con difetti');
male(fai('ud', {lotto: lf.numero, data: '2026-12-04', codice: 'RP', rifiutata: '200', motivo: ''}), /motivo/, 'rifiuto senza motivo');
bene(fai('ud', {lotto: lf.numero, data: '2026-12-04', codice: 'RP', rifiutata: '200', motivo: '2 fasci schiacciati allo scarico'}), 'rifiuto parziale 200 kg');
const lf2 = S().qm.lotti.find(l => l.numero === lf.numero);
ok(lf2.stato === 'chiuso' && lf2.decisione.punti === 93 && lf2.decisione.avviso, 'il blocco 101 in Q-ZONE del 04/12 esiste già: lotto chiuso, indice 93, avviso Q2 aperto (' + lf2.stato + ')');
ok(S().qm.avvisi[0].tipo === 'Q2' && S().qm.avvisi[0].partner === 'F100', 'avviso Q2 al fornitore F100');
ok(marchi(), 'QM decisione: nessun marchio');
// TR-STD: tutto conforme, accettato
apri('erp_qualita', 'lotti'); lab().dataset.lotto = lt.numero; apri('erp_qualita', 'lotti');
const ltSel = () => { lab().dataset.lotto = lt.numero; const s = lab().querySelector('#rs-lotto'); s.value = lt.numero; s.onchange && s.onchange.call(s); };
ltSel();
bene(fai('rs', {lotto: lt.numero, data: '2026-12-12', esaminati: 50, c_ALT: '1101', c_LARG: '1999', c_ZINC: '88', c_SALD: 'si', c_PLAN: '1,2', difettosi: 0}), 'risultati TR-STD conformi');
apri('erp_qualita', 'decisione'); { const s = lab().querySelector('#ud-lotto'); s.value = lt.numero; s.onchange.call(s); }
male(fai('ud', {lotto: lt.numero, data: '2026-12-12', codice: 'AD', motivo: 'x'}), /La deroga serve solo/, 'deroga inutile rifiutata');
bene(fai('ud', {lotto: lt.numero, data: '2026-12-12', codice: 'A'}), 'TR-STD accettate');
// avviso cliente e 8D
apri('erp_qualita', 'avvisi');
male(fai('av', {tipo: 'Q1', partner: 'C100', materiale: 'TR-STD', qta: '3', descrizione: 'rotte', data: '2026-12-20'}), /15 caratteri/, 'descrizione troppo corta');
const cliente = Object.keys(S().clienti)[0];
bene(fai('av', {tipo: 'Q1', partner: cliente, materiale: 'TR-STD', qta: '3', descrizione: '3 transenne con la saldatura del piede staccata alla consegna', data: '2026-12-20'}), 'avviso Q1 del cliente');
const q1 = S().qm.avvisi.find(a => a.tipo === 'Q1');
{ const s = lab().querySelector('#ad-avviso'); s.value = q1.numero; s.onchange.call(s); }
bene(fai('ad', {avviso: q1.numero, data: '2026-12-21', d3: 'bloccate le 50 transenne del lotto in magazzino', d4: 'errore umano'}), 'D3 e D4');
male(fai('ad', {avviso: q1.numero, data: '2026-12-22', efficacia: 'ok'}, 'ch'), /D5/, 'non si chiude senza D5');
{ const s = lab().querySelector('#ad-avviso'); s.value = q1.numero; s.onchange.call(s); }
bene(fai('ad', {avviso: q1.numero, data: '2026-12-22', d5: 'dima di posizionamento del piede e controllo a campione in saldatura'}), 'D5');
{ const s = lab().querySelector('#ad-avviso'); s.value = q1.numero; s.onchange.call(s); }
male(fai('ad', {avviso: q1.numero, data: '2026-12-23', efficacia: '3 lotti senza difetti'}, 'ch'), /causa radice/, '«errore umano» non è una causa radice');
{ const s = lab().querySelector('#ad-avviso'); s.value = q1.numero; s.onchange.call(s); }
bene(fai('ad', {avviso: q1.numero, data: '2026-12-23', d4: 'manca la dima: il piede si posiziona a occhio e il saldatore nuovo non è stato formato'}), 'D4 riscritta');
{ const s = lab().querySelector('#ad-avviso'); s.value = q1.numero; s.onchange.call(s); }
bene(fai('ad', {avviso: q1.numero, data: '2026-12-28', efficacia: 'nei 3 lotti successivi nessun piede staccato'}, 'ch'), 'avviso chiuso con D8');
apri('erp_qualita', 'report');
const rep = w.QM4.report(), f100 = rep.fornitori.find(f => f.fornitore === 'F100');
ok(f100 && f100.ppm === 57143 && f100.ricevuto === 3500, 'PPM di F100 = 200 / 3.500 × 10⁶ = 57.143 (' + (f100 && f100.ppm) + ')');
ok(rep.primaPassata === 100, 'resa al primo passaggio 100%');
ok(/57\.143/.test(lab().textContent) && marchi(), 'cruscotto mostra il PPM, senza marchi');
ok(S().registrazioni.length === regIniziali, 'il controllo qualità non crea scritture contabili');

// ═══ PM ═══
apri('erp_manutenzione', 'impianti');
ok(/Nessun impianto/.test(lab().textContent), 'senza cespiti la pagina lo dice');
['Taglierina a nastro|15000', 'Piegatubi idraulica|8000', 'Saldatrice a filo|6000'].forEach(x => { const [d, c] = x.split('|'); w.CE4.acquista({classe: 'IMP', descrizione: d, fornitore: 'F300', importo: c, data: '2026-12-01', rif: 'MA-' + c}); });
apri('erp_manutenzione', 'impianti');
const pm = w.PM4.P(), taglio = S().cespiti.find(c => /Taglierina/.test(c.descrizione)).codice;
ok(pm.impianti[taglio].centro === 'Taglio', 'taglierina collegata al centro Taglio');
vicino(w.PM4.contatore(taglio, '2026-12-31'), 80, 'contatore taglierina = ore di Taglio confermate (75 + 5)');
apri('erp_manutenzione', 'piani');
bene(fai('mp', {cespite: taglio, descrizione: 'cambio lama e tensione del nastro', ciclo: 'ore', ogni: '60', data: '', ricambi: '120'}), 'piano a ore');
bene(fai('sc', {data: '2026-12-31'}), 'schedulazione');
ok(w.PM4.P().ordini.length === 1 && w.PM4.P().ordini[0].tipo === 'PM02', '80 h > 60 h: un ordine preventivo');
apri('erp_manutenzione', 'piani'); fai('sc', {data: '2026-12-31'}); ok(w.PM4.P().ordini.length === 1, 'niente secondo ordine se uno è aperto');
apri('erp_manutenzione', 'ordini');
bene(fai('gu', {cespite: taglio, descrizione: 'la lama si ferma a metà taglio, odore di bruciato', fermo: 'si', data: '2026-12-15'}), 'guasto');
const corr = w.PM4.P().ordini.find(o => o.tipo === 'PM01'), prev = w.PM4.P().ordini.find(o => o.tipo === 'PM02');
apri('erp_manutenzione', 'ordini');
male(fai('cf', {ordine: prev.numero, data: '2026-12-31', ore: '2', natura: 'straordinaria'}), /ordinaria/, 'preventiva non può essere straordinaria');
const prima54 = saldo('54.20');
bene(fai('cf', {ordine: corr.numero, data: '2026-12-16', ore: '3', fermo: '6', natura: 'ordinaria', fornitore: 'F300', rif: 'AS-77', imponibile: '250', iva: '22'}), 'conferma con fattura esterna');
vicino(saldo('54.20') - prima54, 250, 'manutenzione ordinaria sul 54.20');
ok(quadra(), 'giornale quadrato dopo la fattura di manutenzione');
apri('erp_manutenzione', 'ordini');
bene(fai('cf', {ordine: corr.numero, data: '2026-12-16'}, 'te'), 'TECO correttiva');
apri('erp_manutenzione', 'ordini');
bene(fai('cf', {ordine: prev.numero, data: '2026-12-31', ore: '1,5', fermo: '0', natura: 'ordinaria', imponibile: ''}), 'conferma preventiva interna');
apri('erp_manutenzione', 'ordini'); bene(fai('cf', {ordine: prev.numero, data: '2026-12-31'}, 'te'), 'TECO preventiva');
ok(w.PM4.P().piani[0].ultima.ore === 80, 'il piano riparte da 80 h');
apri('erp_manutenzione', 'indicatori');
const r = w.PM4.report('2026-12-31').find(x => x.cespite === taglio);
ok(r.guasti === 1 && r.mtbf === 80 && r.mttr === 6 && r.disponibilita === 93.02, 'MTBF 80, MTTR 6, disponibilità 80/86 = 93,02% (' + JSON.stringify(r) + ')');
ok(marchi(), 'PM: nessun marchio');

// ═══ PS ═══
apri('erp_progetti', 'struttura');
bene(fai('np', {descrizione: 'Impianto di zincatura interno', tipo: 'investimento', data: '2026-12-01', fine: '2027-03-31'}), 'nuovo progetto');
const P1 = () => w.PS4.P().progetti[0];
apri('erp_progetti', 'struttura');
bene(fai('wb', {progetto: P1().codice, descrizione: 'vasca e impianto fumi', budget: '20000'}), 'WBS 1');
apri('erp_progetti', 'struttura');
bene(fai('wb', {progetto: P1().codice, descrizione: 'montaggio interno', budget: '1000'}), 'WBS 2');
apri('erp_progetti', 'costi');
male(fai('ft', {progetto: P1().codice, wbs: P1().codice + '.1', fornitore: 'F300', rif: 'Z-1', imponibile: '18000', data: '2026-12-10'}), /non è rilasciato/, 'costo prima del rilascio rifiutato');
apri('erp_progetti', 'struttura'); bene(fai('rl', {progetto: P1().codice, data: '2026-12-05'}), 'rilascio');
apri('erp_progetti', 'costi');
bene(fai('ft', {progetto: P1().codice, wbs: P1().codice + '.1', fornitore: 'F300', rif: 'Z-1', imponibile: '18000', iva: '22', data: '2026-12-10'}), 'fattura sulla WBS 1');
vicino(saldo('01.90'), 18000, 'immobilizzazione in corso 18.000');
apri('erp_progetti', 'costi');
male(fai('ft', {progetto: P1().codice, wbs: P1().codice + '.1', fornitore: 'F300', rif: 'Z-2', imponibile: '2500', data: '2026-12-12'}), /restano 2\.?000,00/, 'controllo di disponibilità');
apri('erp_progetti', 'costi');
bene(fai('sp', {progetto: P1().codice, wbs: P1().codice + '.1', importo: '500', motivo: 'acciaio inox al posto del zincato per la vasca', data: '2026-12-12'}), 'supplemento motivato');
apri('erp_progetti', 'costi');
bene(fai('ft', {progetto: P1().codice, wbs: P1().codice + '.1', fornitore: 'F300', rif: 'Z-2', imponibile: '2500', iva: '22', data: '2026-12-12'}), 'seconda fattura dopo il supplemento');
apri('erp_progetti', 'costi');
bene(fai('or', {progetto: P1().codice, wbs: P1().codice + '.2', risorsa: 'Saldatura', ore: '20', data: '2026-12-14'}), 'ore interne 20 h × 28');
ok(saldo('43') === 0, 'le ore non registrano finché non si liquida');
apri('erp_progetti', 'avanzamento');
male(fai('lq', {progetto: P1().codice, data: '2026-12-31'}, 'ch'), /non tutte le WBS|Non tutte/i, 'non si chiude con WBS aperte');
[1, 2].forEach(k => { apri('erp_progetti', 'avanzamento'); bene(fai('av', {progetto: P1().codice, wbs: P1().codice + '.' + k, percentuale: '100'}), 'avanzamento WBS ' + k); });
apri('erp_progetti', 'avanzamento');
male(fai('lq', {progetto: P1().codice, data: '2026-12-31'}, 'ch'), /liquidazione/, 'chiusura bloccata se le ore non sono capitalizzate');
apri('erp_progetti', 'avanzamento'); bene(fai('lq', {progetto: P1().codice, data: '2026-12-31'}), 'liquidazione CJ88');
vicino(-saldo('43'), 560, 'lavori interni capitalizzati 560 (voce A4)');
vicino(saldo('01.90'), 21060, 'immobilizzazione in corso 18.000 + 2.500 + 560');
const ceDopo = S().cespiti.length;
apri('erp_progetti', 'avanzamento'); bene(fai('lq', {progetto: P1().codice, data: '2026-12-31', classe: 'IMP'}, 'ch'), 'chiusura del progetto');
vicino(saldo('01.90'), 0, '01.90 azzerato');
const nuovo = S().cespiti[S().cespiti.length - 1];
ok(S().cespiti.length === ceDopo + 1 && nuovo.costo === 21060 && nuovo.progetto === P1().codice && P1().stato === 'TECO', 'nato il cespite ' + nuovo.codice + ' da 21.060');
const a = w.PS4.analisi(P1());
ok(a[0].cpi === 1 && a[0].eac === 20500, 'valore guadagnato WBS 1: CPI 1, EAC 20.500');
ok(quadra(), 'giornale quadrato a fine collaudo');
ok(marchi(), 'PS: nessun marchio');
w.close();
console.log((errori ? '✗ ' + errori + ' errori su ' : '✓ moduli Qualità, Manutenzione e Progetti: ') + controlli + ' controlli');
process.exit(errori ? 1 : 0);
