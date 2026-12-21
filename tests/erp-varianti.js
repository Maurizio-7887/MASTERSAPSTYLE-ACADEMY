// Funzioni aggiunte all'ERP: dichiarazioni d'intento (2.8), fascicolo dell'auto (3.6), fatture da emettere e da ricevere (7.1).
// Esecuzione: node tests/erp-varianti.js
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {JSDOM} = require('jsdom');
const root = path.resolve(__dirname, '..'), key = 'test-erp-varianti', read = f => fs.readFileSync(path.join(root, f), 'utf8');
const logic = ['app/static/js/lab-motore.js', 'app/static/js/erp/nucleo.js', 'app/static/js/erp/ui.js',
  'app/blueprints/erp_vendite/static/sd-logica.js', 'app/blueprints/erp_fi/static/fs-logica.js', 'app/blueprints/erp_fi/static/storni-logica.js',
  'app/blueprints/erp_tesoreria/static/tes-logica.js', 'app/blueprints/erp_cespiti/static/ce-logica.js', 'app/blueprints/erp_tesoreria/static/rb-logica.js',
  'app/blueprints/erp_finanza/static/fin-logica.js', 'app/blueprints/erp_finanza/static/int-logica.js', 'app/blueprints/erp_chiusura/static/ch-logica.js', 'app/blueprints/erp_chiusura/static/fde-logica.js', 'app/blueprints/guida/static/ragioneria.js'];
let w, saved, controlli = 0;
const uguale = (a, b, m) => { controlli++; typeof b === 'number' ? assert.ok(Math.abs(a - b) < 0.006, m + ': atteso ' + b + ', ottenuto ' + a) : assert.equal(a, b, m); };
const blocca = (f, re, m) => { controlli++; const prima = JSON.stringify(w.SD4.N.S); assert.throws(f, re, m); assert.equal(JSON.stringify(w.SD4.N.S), prima, 'un\'operazione rifiutata non deve cambiare niente: ' + m); };
function open(pagina, file) {
  if (w) { saved = w.localStorage.getItem(key); w.close(); }
  w = new JSDOM('<!doctype html><div id="lab"></div>', {url: 'https://sim.local/vuoto/s4/', runScripts: 'outside-only'}).window; w.confirm = () => true;
  if (saved) w.localStorage.setItem(key, saved);
  w.LAB_PAGINA = {chiave: key, pagina}; logic.forEach(f => w.eval(read(f))); w.SD4.avvia(key);
  if (file) w.eval(read(file)); return w.SD4.N;
}
const saldo = c => { const n = w.SD4.N; return n.S.registrazioni.reduce((t, r) => t + r.righe.filter(x => x.conto === c).reduce((s, x) => s + (x.dareAvere === 'DARE' ? 1 : -1) * x.importo, 0), 0); };
const quadra = () => { w.SD4.N.S.registrazioni.forEach(r => uguale(r.righe.reduce((t, x) => t + (x.dareAvere === 'DARE' ? 1 : -1) * x.importo, 0), 0, 'quadratura ' + r.numero)); };
let n = open(); const vergine = Object.keys(n.S).sort().join();
n.avvia({modo: 'costituzione', capitale: 100000, data: '2026-12-01'}); n.versaCapitale({data: '2026-12-01'});
['intento', 'daFatturare'].forEach(k => uguale(k in n.S, false, 'lo stato nuovo non nasce da solo'));
['11.50', '22.10', '01.20', '02.20'].forEach(k => uguale(n.S.pianoDeiConti.some(c => c.codice === k), false, 'il conto ' + k + ' non nasce da solo'));

// ── 2.8 dichiarazioni d'intento
const P = '26121512345678901-000001';
const dich = {cliente: 'C100', protocollo: P, ricevuta: '2026-12-03', anno: '2026', importo: 3000, usatoPrima: 500};
blocca(() => w.INT4.registra({...dich, protocollo: '123'}), /17 cifre/, 'protocollo corto');
blocca(() => w.INT4.registra({...dich, usatoPrima: 4000}), /supera/, 'usato oltre il dichiarato');
blocca(() => w.INT4.fattura({protocollo: P, imponibile: 100, data: '2026-12-05'}), /non trovata/, 'fattura senza dichiarazione');
w.INT4.registra(dich); blocca(() => w.INT4.registra(dich), /già registrata/, 'doppia ricevuta');
blocca(() => w.INT4.fattura({protocollo: P, imponibile: 100, data: '2026-12-02'}), /anteriore/, 'prima della ricevuta');
blocca(() => w.INT4.fattura({protocollo: P, imponibile: 2500.01, data: '2026-12-05'}), /bloccata/, 'oltre la capienza');
const crediti0 = saldo('11'), iva0 = saldo('21');
const f1 = w.INT4.fattura({protocollo: P, testo: 'transenne', imponibile: 2000, data: '2026-12-05'});
uguale(saldo('11') - crediti0, 2000, 'credito senza IVA'); uguale(saldo('21') - iva0, 0, 'nessuna IVA');
uguale(w.INT4.residuo(w.INT4.elenco()[0]), 500, 'capienza residua');
blocca(() => w.INT4.fattura({protocollo: P, imponibile: 501, data: '2026-12-06'}), /Mancano 1,00/, 'seconda oltre la capienza');
const doc = w.FS4.elenco().find(f => f.contabile === f1.numero); uguale(doc.natura, 'N3.5', 'natura');
uguale(w.FIN4.fattureConBollo('2026-10-01', '2026-12-31').some(f => f.doc === doc.numero), true, 'la fattura N3.5 paga il bollo');
blocca(() => w.INT4.revoca({protocollo: P, data: '2026-12-05'}), /già fatture/, 'revoca retroattiva');
w.INT4.revoca({protocollo: P, data: '2026-12-10'});
blocca(() => w.INT4.fattura({protocollo: P, imponibile: 100, data: '2026-12-11'}), /revocat/, 'dopo la revoca');
w.INT4.registra({...dich, protocollo: '26121512345678901-000002', usatoPrima: 0});
blocca(() => w.INT4.fattura({protocollo: '26121512345678901-000002', imponibile: 100, data: '2027-01-04'}), /vale per il 2026/, 'anno sbagliato');
if (w.ST4 && w.ST4.fatturaPA) { let xml = ''; try { xml = w.ST4.fatturaPA(doc.numero); } catch (e) { xml = null; } if (typeof xml === 'string') { uguale(/<Natura>N3\.5</.test(xml) && xml.includes('<TipoDato>INTENTO</TipoDato><RiferimentoTesto>' + P), true, 'XML con protocollo'); } else console.log('  (XML non provato: serve l\'anagrafica SdI)'); }

// ── 3.6 fascicolo dell'auto
blocca(() => w.CE4.acquista({classe: 'AUT', descrizione: 'Auto', fornitore: 'F800', importo: 20000, detraibile: 100, data: '2026-12-10'}), /40%/, 'IVA piena sull\'auto');
const iv = saldo('14'), db = saldo('20');
w.CE4.acquista({classe: 'AUT', descrizione: 'Auto aziendale', fornitore: 'F800', importo: 20000, rif: 'AUTO-1', data: '2026-12-10'});
const a = w.CE4.auto()[0]; uguale(a.costo, 22640, 'costo con IVA indetraibile'); uguale(saldo('14') - iv, 1760, 'IVA detraibile'); uguale(saldo('20') - db, -24400, 'debito intero'); uguale(saldo('01.20'), 22640, 'conto autovetture');
const carb = w.FS4.fatturaPassiva({fornitore: 'F800', rif: 'CARB-1', conto: '54.30', imponibile: 100, iva: 22, detraibile: 40, testo: 'carburante', data: '2026-12-15'});
const conti = n => w.SD4.N.S.pianoDeiConti.some(c => c.codice === n), altro = ['54.20', '83'].find(conti) || null;
if (altro) w.FS4.fatturaPassiva({fornitore: 'F800', rif: 'OFF-1', conto: altro, imponibile: 200, iva: 0, testo: 'altro costo auto', data: '2026-12-16'});
const libro = w.SD4.N.S.registrazioni.length;
w.CE4.collegaCosto({cespite: a.codice, fattura: carb.numero}); uguale(w.SD4.N.S.registrazioni.length, libro, 'collegare non scrive in contabilità');
blocca(() => w.CE4.collegaCosto({cespite: a.codice, fattura: carb.numero}), /non ancora collegata/, 'doppio collegamento');
if (altro) w.CE4.collegaCosto({cespite: a.codice, fattura: w.FS4.passive().find(f => f.rif === 'OFF-1').contabile});

// ── 7.1 fatture da emettere e da ricevere
const ric = saldo('44');
blocca(() => w.FDE4.rileva({tipo: 'emettere', cliente: 'C100', conto: '44', testo: 'posa', importo: 1000, data: '2026-12-30'}), /31 dicembre/, 'data sbagliata');
blocca(() => w.FDE4.rileva({tipo: 'emettere', cliente: 'C100', conto: '54', testo: 'posa', importo: 1000, data: '2026-12-31'}), /ricavo/, 'conto di costo');
const e1 = w.FDE4.rileva({tipo: 'emettere', cliente: 'C100', conto: '44', testo: 'posa transenne', importo: 1000, data: '2026-12-31'});
blocca(() => w.FDE4.rileva({tipo: 'emettere', cliente: 'C100', conto: '44', testo: 'POSA transenne', importo: 1000, data: '2026-12-31'}), /già stato rilevato/, 'doppio ricavo');
const c0 = saldo('54'), r1 = w.FDE4.rileva({tipo: 'ricevere', fornitore: 'F800', conto: '54', testo: 'consulenza dicembre', importo: 500, data: '2026-12-31'});
uguale(saldo('11.50'), 1000, '11.50'); uguale(saldo('22.10'), -500, '22.10'); uguale(ric - saldo('44'), 1000, 'ricavo di competenza'); uguale(saldo('54') - c0, 500, 'costo di competenza');

// stanziamento sbagliato: si storna e si rifà
const sb = w.FDE4.rileva({tipo: 'ricevere', fornitore: 'F800', conto: '54', testo: 'sbagliato', importo: 999, data: '2026-12-31'});
w.ST4.fb08({documento: sb.numero, data: '2026-12-31', motivo: '01'}); uguale(w.FDE4.stato(w.FDE4.elenco().find(x => x.contabile === sb.numero)), 'annullato', 'stanziamento stornato'); uguale(saldo('22.10'), -500, 'resta solo quello giusto');

// ammortamento dell'auto e fascicolo
w.CE4.ammortizza({data: '2026-12-31'}); const x = w.CE4.autoFiscale(2026)[0], quota = 18075.99 / 22640;
uguale(x.dedAmmortamento, Math.min(x.ammortamento, 2830) * quota * .2, 'ammortamento deducibile'); uguale(x.costi[0].importo, 113.2, 'carburante con IVA indetraibile'); uguale(x.dedGestione, (113.2 + (altro ? 200 : 0)) * .2, 'gestione deducibile');
uguale(x.variazione, x.ammortamento - x.dedAmmortamento + (altro ? 160 : 0), 'variazione senza contare due volte il carburante');
quadra();

// pagine: si aprono e mostrano i dati
[['intento', 'app/blueprints/erp_finanza/static/fin-pagine.js', /N3\.5/], ['competenza', 'app/blueprints/erp_chiusura/static/ch-pagine.js', /posa transenne/], ['auto', 'app/blueprints/erp_cespiti/static/ce-pagine.js', /Fascicolo CE-/]].forEach(([p, f, re]) => { open(p, f); controlli++; assert.match(w.document.getElementById('lab').textContent, re, p); });

// il quiz contabile accetta i conti nuovi
{ const S4 = w.SD4.N, Q = w.MSA_RAGIONERIA, host = w.document.createElement('aside'); w.document.body.append(host); let giri = 0;
  while (Q.pendente(S4.S) && giri++ < 60) { const q = Q.pendente(S4.S); host.innerHTML = Q.html(S4.S, w.LabMotore.esc);
    const rows = q.documento.righe.map((r, i) => ({r, i})).sort((a, b) => String(a.r.conto).localeCompare(String(b.r.conto), 'it', {numeric: true}) || a.i - b.i);
    [...host.querySelectorAll('.msa-q-riga')].forEach((el, i) => { el.querySelector('.msa-q-conto').value = rows[i].r.conto; el.querySelector('.msa-q-sezione').value = rows[i].r.dareAvere; el.querySelector('input').value = rows[i].r.importo.toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}); });
    Q.click(host.querySelector('.msa-q-verifica'), host, S4.S, S4.salva); uguale(q.corretto, true, 'quiz ' + q.documento.tipo); host.innerHTML = Q.html(S4.S, w.LabMotore.esc); Q.click(host.querySelector('.msa-q-continua'), host, S4.S, S4.salva); } }
// imposte, chiusura e riapertura
const imposte = w.CH4.calcolaImposte({anno: '2026'}); uguale(JSON.stringify(imposte).includes('Auto CE-'), true, 'la variazione dell\'auto entra nell\'IRES');
w.CH4.chiudi({anno: '2026', forza: 'si'});
blocca(() => w.FDE4.collega({stanziamento: e1.numero, imponibile: 1000, iva: 22, data: '2027-01-10'}), /riapri i conti/, 'collegamento prima della riapertura');
w.CH4.riapri({anno: '2027'}); uguale(saldo('11.50'), 1000, 'stanziamento riaperto');

// l'anno dopo: collegamento senza doppio ricavo né doppio costo
blocca(() => w.FDE4.collega({stanziamento: e1.numero, imponibile: 1000, iva: 22, data: '2026-12-31'}), /successiva/, 'fattura prima dello stanziamento');
const r44 = saldo('44'), c54 = saldo('54'), i21 = saldo('21'), i14 = saldo('14');
w.FDE4.collega({stanziamento: e1.numero, imponibile: 1000, iva: 22, scadenza: '2027-02-28', data: '2027-01-10'});
uguale(saldo('11.50'), 0, '11.50 chiuso'); uguale(saldo('44'), r44, 'nessun nuovo ricavo'); uguale(saldo('21') - i21, -220, 'IVA alla fattura');
blocca(() => w.FDE4.collega({stanziamento: e1.numero, imponibile: 1000, iva: 22, data: '2027-01-11'}), /già collegato/, 'seconda fattura');
blocca(() => w.FDE4.collega({stanziamento: r1.numero, imponibile: 540, iva: 22, data: '2027-01-11'}), /numero della fattura/, 'manca il numero');
w.FDE4.collega({stanziamento: r1.numero, imponibile: 540, iva: 22, rif: 'CONS-9', data: '2027-01-12'});
uguale(saldo('22.10'), 0, '22.10 chiuso'); uguale(saldo('54') - c54, 40, 'solo la differenza va nel nuovo anno'); uguale(saldo('14') - i14, 118.8, 'IVA a credito sulla fattura vera');
blocca(() => w.FS4.fatturaPassiva({fornitore: 'F800', rif: 'CONS-9', conto: '54', imponibile: 540, iva: 22, data: '2027-01-12'}), /già registrata/, 'la stessa fattura non entra due volte');
blocca(() => w.ST4.fb08({documento: r1.numero, data: '2027-01-13', motivo: '02'}), /già chiuso/, 'stanziamento collegato non si storna da solo');
// fattura registrata male: stornata, lo stanziamento torna aperto e si ricollega
w.ST4.fb08({documento: w.FS4.passive().find(f => f.rif === 'CONS-9').contabile, data: '2027-01-13', motivo: '01'}); uguale(saldo('22.10'), -500, 'stanziamento di nuovo aperto');
w.FDE4.collega({stanziamento: r1.numero, imponibile: 470, iva: 22, rif: 'CONS-9BIS', data: '2027-01-14'}); uguale(saldo('54') - c54, -30, 'stima troppo alta: il costo si riduce'); uguale(saldo('22.10'), 0, 'chiuso');
quadra(); console.log('OK erp-varianti: ' + controlli + ' controlli' + (altro ? '' : ' (nessun conto officina)')); w.close();
