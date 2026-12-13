// «Maggio 2027: qualità, manutenzione e un investimento» eseguito dalle PAGINE vere sull'azienda finale di Dicembre
// (tests/dicembre-wms-finale.json, prodotta da test:dicembre-wms), con i valori scritti nella guida. Alla fine ogni passo con
// controllo automatico deve risultare fatto e i numeri della guida devono coincidere con quelli del programma.
const fs = require('fs'), path = require('path'), vm = require('vm'), {JSDOM} = require('jsdom'), {execFileSync} = require('child_process');
const root = path.resolve(__dirname, '..');
let controlli = 0, errori = 0;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const vicino = (a, b, m) => ok(Math.abs(a - b) < 0.006, m + ': atteso ' + b + ', ottenuto ' + a);
const finale = path.join(__dirname, 'dicembre-wms-finale.json');
if (!fs.existsSync(finale)) { console.log('✗ manca tests/dicembre-wms-finale.json: esegui prima npm run test:dicembre-wms'); process.exit(1); }
const elenco = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c',
  'import json,sys; sys.path.insert(0,"."); from app.pagine import LABORATORI as L; print(json.dumps({k: L[k]["js"] for k in ["erp_qualita","erp_manutenzione","erp_progetti"]}))'], {cwd: root}).toString());
const file = f => path.join(root, f[0] === 'static' ? 'app/static' : 'app/blueprints/' + f[0].replace('.static', '') + '/static', f[1]);
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
const iniziale = JSON.parse(fs.readFileSync(finale, 'utf8'));
let memoria = JSON.stringify(iniziale), w = null;
function apri(bp, pagina) {
  if (w) { memoria = w.localStorage.getItem(CHIAVE); w.close(); }
  w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/x/' + pagina, runScripts: 'outside-only'}).window;
  w.localStorage.setItem(CHIAVE, memoria);
  w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina, slot: 'erp-ft'};
  w.eval(fs.readFileSync(path.join(root, 'app/static/js/lab-motore.js'), 'utf8'));
  elenco[bp].forEach(f => w.eval(fs.readFileSync(file(f), 'utf8')));
}
const lab = () => w.document.getElementById('lab'), S = () => w.SD4.N.S;
function scegliSelect(id, valore) { const s = lab().querySelector('#' + id); s.value = valore; if (s.onchange) s.onchange.call(s); }
function fai(pref, valori, azione) {
  Object.entries(valori).forEach(([k, v]) => { const el = lab().querySelector('#' + pref + '-' + k); if (!el) throw Error('campo assente #' + pref + '-' + k); el.value = String(v); el.dispatchEvent(new w.Event('change')); });
  const b = lab().querySelector('[data-prefisso="' + pref + '"] [data-azione="' + (azione || pref) + '"]'); if (!b) throw Error('pulsante assente ' + pref + '/' + (azione || pref));
  b.click();
  return (lab().querySelector('#' + pref + '-esito') || lab().querySelector('.lab-esito-globale') || {}).textContent || '';
}
const bene = (t, m) => ok(/✓ Registrato/.test(t), m + ' → ' + t.slice(0, 200));
const saldo = c => Math.round(S().registrazioni.reduce((t, r) => t + r.righe.filter(x => x.conto === c).reduce((u, x) => u + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0), 0) * 100) / 100;
const quadra = () => { let d = 0, a = 0; S().registrazioni.forEach(r => r.righe.forEach(x => { if (x.dareAvere === 'DARE') d += x.importo; else a += x.importo; })); return Math.abs(d - a) < 0.01; };
const lottoDi = (mat, data) => S().qm.lotti.find(l => l.mat === mat && l.data === data);
const regIniziali = iniziale.registrazioni.length;

// ── 1 · Qualità ──
apri('erp_qualita', 'piani');
bene(fai('pc', {materiale: 'TR-STD', codice: 'PLAN', nome: 'Planarità della base', tipo: 'Q', um: 'mm', max: '2'}), 'planarità');
apri('erp_qualita', 'lotti'); bene(fai('gl', {}), 'genera lotti');
ok(S().qm.lotti.length === 5, 'cinque lotti: ' + S().qm.lotti.map(l => l.origine + ' ' + l.mat + ' ' + l.qta + ' ' + l.data).join(' | '));
ok(lottoDi('TR-STD', '2026-12-12').campione === 50 && lottoDi('TR-STD', '2027-02-05').campione === 20, 'campioni 50 e 20 come nella guida');
const risultati = (mat, data, v) => { apri('erp_qualita', 'lotti'); lab().dataset.lotto = lottoDi(mat, data).numero; apri('erp_qualita', 'lotti'); scegliSelect('rs-lotto', lottoDi(mat, data).numero); bene(fai('rs', v), 'risultati ' + mat + ' ' + data); };
const decidi = (mat, data, v) => { apri('erp_qualita', 'decisione'); scegliSelect('ud-lotto', lottoDi(mat, data).numero); bene(fai('ud', Object.assign({lotto: lottoDi(mat, data).numero}, v)), 'decisione ' + mat + ' ' + data); };
const sel = (n) => ({lotto: n});
risultati('FERRO', '2026-12-04', Object.assign(sel(lottoDi('FERRO', '2026-12-04').numero), {data: '2026-12-04', esaminati: 3, c_DIAM: '20,1', c_SPES: '2,05', c_CERT: 'si', c_VIS: 'no', difettosi: 1}));
decidi('FERRO', '2026-12-04', {data: '2026-12-04', codice: 'RP', rifiutata: '200', motivo: 'due fasci schiacciati allo scarico, non utilizzabili'});
ok(lottoDi('FERRO', '2026-12-04').stato === 'chiuso' && lottoDi('FERRO', '2026-12-04').decisione.punti === 93, 'ferro: chiuso subito (101 in bloccato del 04/12), indice 93');
risultati('FERRO', '2026-12-06', Object.assign(sel(lottoDi('FERRO', '2026-12-06').numero), {data: '2026-12-06', esaminati: 3, c_DIAM: '20', c_SPES: '2', c_CERT: 'si', c_VIS: 'si', difettosi: 0}));
decidi('FERRO', '2026-12-06', {data: '2026-12-06', codice: 'A'});
risultati('TR-STD', '2026-12-12', Object.assign(sel(lottoDi('TR-STD', '2026-12-12').numero), {data: '2026-12-12', esaminati: 50, c_ALT: '1101', c_LARG: '1999', c_ZINC: '86', c_SALD: 'no', c_PLAN: '1,2', difettosi: 8}));
decidi('TR-STD', '2026-12-12', {data: '2026-12-13', codice: 'RP', rifiutata: '50', motivo: 'saldature porose: 50 transenne da ripassare'});
ok(lottoDi('TR-STD', '2026-12-12').stato === 'chiuso', 'transenne: chiuso dal 344 del 13/12');
const q3 = () => S().qm.avvisi.find(a => a.tipo === 'Q3');
ok(q3() && S().qm.avvisi.some(a => a.tipo === 'Q2' && a.partner === 'F100'), 'avvisi Q2 (F100) e Q3 aperti in automatico');
apri('erp_qualita', 'avvisi'); scegliSelect('ad-avviso', q3().numero);
bene(fai('ad', {avviso: q3().numero, data: '2026-12-20', d3: '50 transenne bloccate in Q-ZONE e ripassate in saldatura', d4: 'filo di saldatura umido: la bobina restava aperta fuori dall’armadio durante la notte',
  d5: 'bobine nell’armadio chiuso e controllo dell’umidità a inizio turno', d7: 'istruzione scritta per lo stoccaggio dei consumabili di saldatura'}), '8D');
risultati('FERRO', '2027-02-02', Object.assign(sel(lottoDi('FERRO', '2027-02-02').numero), {data: '2027-02-02', esaminati: 3, c_DIAM: '20', c_SPES: '2', c_CERT: 'si', c_VIS: 'si', difettosi: 0}));
decidi('FERRO', '2027-02-02', {data: '2027-02-02', codice: 'A'});
risultati('TR-STD', '2027-02-05', Object.assign(sel(lottoDi('TR-STD', '2027-02-05').numero), {data: '2027-02-05', esaminati: 20, c_ALT: '1100', c_LARG: '2000', c_ZINC: '90', c_SALD: 'si', c_PLAN: '0,8', difettosi: 0}));
decidi('TR-STD', '2027-02-05', {data: '2027-02-05', codice: 'A'});
apri('erp_qualita', 'avvisi'); scegliSelect('ad-avviso', q3().numero);
bene(fai('ad', {avviso: q3().numero, data: '2027-02-10', efficacia: 'lotto di febbraio, 100 transenne: nessuna porosità nel campione di 20'}, 'ch'), 'chiusura Q3');
apri('erp_qualita', 'report');
const rq = w.QM4.report(), f100 = rq.fornitori.find(f => f.fornitore === 'F100');
ok(f100.ricevuto === 4500 && f100.ppm === 44444 && f100.indice === 98 && /^A/.test(f100.classe), 'F100: 4.500 kg, 44.444 PPM, indice 98, classe A (' + JSON.stringify(f100) + ')');
ok(rq.primaPassata === 87.5 && rq.aperti === 0 && rq.avvisiAperti === 1, 'resa 87,5%, nessun lotto aperto, resta il Q2');
ok(S().registrazioni.length === regIniziali, 'la qualità non ha scritto nel giornale');

// ── 2 · Manutenzione ──
apri('erp_manutenzione', 'impianti');
const c = d => S().cespiti.find(x => x.descrizione === d).codice;
ok(c('Taglierina a nastro') === 'CE-0001' && c('Piegatubi idraulica') === 'CE-0002' && c('Saldatrice a filo') === 'CE-0003', 'codici dei cespiti come nella guida');
vicino(w.PM4.contatore('CE-0001', '2027-05-31'), 105, 'contatore taglierina'); vicino(w.PM4.contatore('CE-0002', '2027-05-31'), 80, 'contatore piegatubi'); vicino(w.PM4.contatore('CE-0003', '2027-05-31'), 160, 'contatore saldatrice');
bene(fai('im', {cespite: 'CE-0001', centro: 'Taglio', critico: 'A'}), 'criticità A');
apri('erp_manutenzione', 'piani'); bene(fai('mp', {cespite: 'CE-0001', descrizione: 'cambio della lama a nastro e controllo della tensione', ciclo: 'ore', ogni: '100'}), 'piano a ore');
apri('erp_manutenzione', 'piani'); bene(fai('mp', {cespite: 'CE-0003', descrizione: 'pulizia della torcia, dei rulli trainafilo e del cavo di massa', ciclo: 'giorni', ogni: '90'}), 'piano a giorni');
apri('erp_manutenzione', 'piani'); bene(fai('sc', {data: '2027-05-03'}), 'schedulazione');
ok(w.PM4.P().ordini.filter(o => o.tipo === 'PM02').length === 2, 'due ordini preventivi');
apri('erp_manutenzione', 'ordini'); bene(fai('gu', {cespite: 'CE-0002', descrizione: 'perdita d’olio dal cilindro: la pressione cala e il tubo non piega', fermo: 'si', data: '2027-05-10'}), 'guasto piegatubi');
const ord = (ces, tipo) => w.PM4.P().ordini.find(o => o.cespite === ces && o.tipo === tipo).numero;
const prima = saldo('54.20');
apri('erp_manutenzione', 'ordini'); scegliSelect('cf-ordine', ord('CE-0002', 'PM01'));
bene(fai('cf', {ordine: ord('CE-0002', 'PM01'), data: '2027-05-11', ore: '4', fermo: '8', natura: 'ordinaria', fornitore: 'F498', rif: 'OT-112', imponibile: '380', iva: '22'}), 'conferma con fattura');
vicino(saldo('54.20') - prima, 380, '54.20 +380'); const ft = S().registrazioni[S().registrazioni.length - 1];
vicino(ft.righe.find(x => x.conto === '14').importo, 83.6, 'IVA 83,60'); vicino(ft.righe.find(x => x.conto === '20').importo, 463.6, 'fornitore 463,60');
[['CE-0002', 'PM01', '2027-05-11', null], ['CE-0001', 'PM02', '2027-05-12', '2'], ['CE-0003', 'PM02', '2027-05-12', '1,5']].forEach(([ces, tipo, data, ore]) => {
  if (ore) { apri('erp_manutenzione', 'ordini'); scegliSelect('cf-ordine', ord(ces, tipo)); bene(fai('cf', {ordine: ord(ces, tipo), data: data, ore: ore, fermo: '0', natura: 'ordinaria', imponibile: ''}), 'conferma ' + ces); }
  apri('erp_manutenzione', 'ordini'); scegliSelect('cf-ordine', ord(ces, tipo)); bene(fai('cf', {ordine: ord(ces, tipo), data: data}, 'te'), 'TECO ' + ces);
});
ok(w.PM4.P().ordini.every(o => o.stato === 'chiuso') && w.PM4.P().piani[0].ultima.ore === 105, 'tutti chiusi, piano a ore ripartito da 105 h');
apri('erp_manutenzione', 'indicatori');
const rp = w.PM4.report('2027-05-31').find(x => x.cespite === 'CE-0002');
ok(rp.mtbf === 80 && rp.mttr === 8 && rp.disponibilita === 90.91, 'piegatubi MTBF 80, MTTR 8, disponibilità 90,91% (' + JSON.stringify(rp) + ')');

// ── 3 · L'investimento ──
apri('erp_progetti', 'struttura'); bene(fai('np', {descrizione: 'Cabina di verniciatura a polveri', tipo: 'investimento', data: '2027-05-03', fine: '2027-09-30'}), 'progetto');
const P = () => w.PS4.P().progetti[0];
ok(P().codice === 'P-0001', 'codice P-0001 come nella guida');
[['Cabina e forno di polimerizzazione', 24000], ['Impianto elettrico e aspirazione', 6000], ['Montaggio interno', 1500]].forEach(([d, b]) => { apri('erp_progetti', 'struttura'); bene(fai('wb', {progetto: 'P-0001', descrizione: d, budget: b}), 'WBS ' + d); });
apri('erp_progetti', 'struttura'); bene(fai('rl', {progetto: 'P-0001', data: '2027-05-05'}), 'rilascio');
apri('erp_progetti', 'costi'); bene(fai('ft', {progetto: 'P-0001', wbs: 'P-0001.1', fornitore: 'F300', rif: 'CV-501', imponibile: '22000', iva: '22', data: '2027-05-10'}), 'fattura cabina');
vicino(saldo('01.90'), 22000, '01.90 dopo la cabina');
apri('erp_progetti', 'costi'); ok(/restano 6\.?000,00/.test(fai('ft', {progetto: 'P-0001', wbs: 'P-0001.2', fornitore: 'F300', rif: 'CV-502', imponibile: '6400', iva: '22', data: '2027-05-14'})), 'la fattura da 6.400 è bloccata');
apri('erp_progetti', 'costi'); bene(fai('sp', {progetto: 'P-0001', wbs: 'P-0001.2', importo: '400', motivo: 'aspirazione potenziata richiesta dal consulente per la sicurezza delle polveri', data: '2027-05-14'}), 'supplemento');
apri('erp_progetti', 'costi'); bene(fai('ft', {progetto: 'P-0001', wbs: 'P-0001.2', fornitore: 'F300', rif: 'CV-502', imponibile: '6400', iva: '22', data: '2027-05-14'}), 'fattura impianto elettrico');
apri('erp_progetti', 'costi'); bene(fai('or', {progetto: 'P-0001', wbs: 'P-0001.3', risorsa: 'Saldatura', ore: '30', data: '2027-05-20'}), 'ore saldatura');
apri('erp_progetti', 'costi'); bene(fai('or', {progetto: 'P-0001', wbs: 'P-0001.3', risorsa: 'Tecnico', ore: '12', data: '2027-05-21'}), 'ore tecnico');
[1, 2, 3].forEach(k => { apri('erp_progetti', 'avanzamento'); bene(fai('av', {progetto: 'P-0001', wbs: 'P-0001.' + k, percentuale: '100'}), 'avanzamento ' + k); });
const a1 = w.PS4.analisi(P())[0]; ok(a1.cpi === 1.09, 'CPI WBS 1 = 1,09 (' + a1.cpi + ')');
apri('erp_progetti', 'avanzamento'); bene(fai('lq', {progetto: 'P-0001', data: '2027-05-31'}), 'liquidazione');
vicino(-saldo('43'), 1224, 'lavori interni 1.224');
apri('erp_progetti', 'avanzamento'); bene(fai('lq', {progetto: 'P-0001', data: '2027-05-31', classe: 'IMP'}, 'ch'), 'chiusura');
const cab = S().cespiti.find(x => x.progetto === 'P-0001');
ok(cab && cab.costo === 29624 && cab.descrizione === 'Cabina di verniciatura a polveri' && cab.inFunzione === '2027-05-31', 'cespite da 29.624');
vicino(saldo('01.90'), 0, '01.90 a zero');
ok(quadra(), 'giornale quadrato');

// ── ogni passo con controllo automatico risulta fatto ──
const ctx = {window: {}, console};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'app/blueprints/guida/static/esercizi/qualita-manutenzione-progetti.js'), 'utf8'), ctx);
const E = ctx.window.MSA_ESERCIZIO, stato = JSON.parse(w.localStorage.getItem(CHIAVE) || memoria);
const daFare = E.passi.filter(p => p.fatto && !p.fatto({S: stato}));
ok(!daFare.length, 'tutti i passi verificabili risultano fatti; mancano: ' + daFare.map(p => p.id).join(', '));
ok(E.passi.filter(p => p.fatto).length >= 25 && new Set(E.passi.map(p => p.titolo)).size === E.passi.length, 'almeno 25 passi verificati, titoli unici');
// i passi a monte non risultano fatti sull'azienda di partenza (la guida non si spunta da sola)
const giaFatti = E.passi.filter(p => p.fatto && p.id !== 'qmp-pronto' && p.fatto({S: iniziale}));
ok(!giaFatti.length, 'sull’azienda di Dicembre nessun passo è già spuntato: ' + giaFatti.map(p => p.id).join(', '));
ok(E.passi.find(p => p.id === 'qmp-pronto').fatto({S: iniziale}), 'l’azienda di Dicembre soddisfa i prerequisiti');
const testo = JSON.stringify(E.passi.map(p => [p.titolo, p.attesa, p.campi, p.nota]));
ok(!/(?<![\w/])(SAP|S\/4|Fiori|Dynamics|Business Central|Microsoft)(?![\w])/.test(testo), 'nessun marchio nella guida');
w.close();
console.log((errori ? '✗ ' + errori + ' errori su ' : '✓ guida «Maggio 2027: qualità, manutenzione e un investimento»: ') + controlli + ' controlli, ' + E.passi.length + ' passi');
process.exit(errori ? 1 : 0);
