// Gruppo di due società dalle PAGINE: costituzione della 2000, prezzo di trasferimento, vendita intercompany
// (VA01 nella 2000 → ordine IC nella 1000 → consegna e uscita merci → fattura IC → MIRO nella 2000 → fattura al cliente → incassi),
// riconciliazione delle partite e consolidato con eliminazioni.  node tests/gruppo.js
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom'), {execFileSync} = require('child_process');
const root = path.resolve(__dirname, '..');
let controlli = 0, errori = 0;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const vicino = (a, b, m) => ok(Math.abs(a - b) < 0.011, m + ': atteso ' + b + ', ottenuto ' + a);
const elenco = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c',
  'import json,sys; sys.path.insert(0,"."); from app.pagine import LABORATORI as L; print(json.dumps({k: L[k]["js"] for k in ["erp_gruppo","erp_vendite","erp_dati"]}))'], {cwd: root}).toString());
const file = f => path.join(root, f[0] === 'static' ? 'app/static' : 'app/blueprints/' + f[0].replace('.static', '') + '/static', f[1]);
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
let memoria = null, w = null; const errp = [];
function apri(bp, pagina) {
  if (w) { memoria = w.localStorage.getItem(CHIAVE); w.close(); }
  w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/x/' + pagina, runScripts: 'outside-only'}).window;
  w.addEventListener('error', ev => errp.push(ev.message));
  if (memoria) w.localStorage.setItem(CHIAVE, memoria); w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina, slot: 'erp-ft'}; w.confirm = () => true;
  w.eval(fs.readFileSync(path.join(root, 'app/static/js/lab-motore.js'), 'utf8'));
  elenco[bp].forEach(f => { if (/jsbarcode|qrcode/.test(f[1])) return; w.eval(fs.readFileSync(file(f), 'utf8')); });
}
const lab = () => w.document.getElementById('lab'), S = () => w.SD4.N.S, G = () => w.GR4;
function fai(pref, valori, azione) {
  Object.entries(valori).forEach(([k, v]) => { const el = lab().querySelector('#' + pref + '-' + k); if (!el) throw Error('campo assente #' + pref + '-' + k); el.value = String(v); });
  const b = lab().querySelector('[data-prefisso="' + pref + '"] [data-azione="' + (azione || pref) + '"]'); if (!b) throw Error('pulsante assente ' + pref);
  b.click(); memoria = w.localStorage.getItem(CHIAVE); return (lab().querySelector('#' + pref + '-esito') || {}).textContent || '';
}
const bene = (t, m) => ok(!/⛔/.test(t) && t.length > 0, m + ' → ' + t.slice(0, 220));
const male = (t, re, m) => ok(/⛔/.test(t) && re.test(t), m + ' → ' + t.slice(0, 220));
const saldo1 = (c, p) => Math.round(S().registrazioni.reduce((t, r) => t + r.righe.filter(x => x.conto === c && (!p || x.partner === p)).reduce((u, x) => u + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0), 0) * 100) / 100;

apri('erp_dati', 'avvio'); fai('av', {data: '2027-01-02'}); ok(S().avviato === '2027-01-02', 'avvio del sistema');
// pagine prima della costituzione
apri('erp_gruppo', 'intercompany'); ok(/non è ancora attivo/.test(lab().textContent), 'vendita intercompany: prima serve la società 2000');
apri('erp_gruppo', 'societa'); ok(/da costituire/.test(lab().textContent), 'la 2000 è da costituire');
male(fai('ga', {data: '2027-01-03', capitale: '100'}), /Capitale/, 'capitale troppo piccolo rifiutato');
fai('ga', {data: '2027-01-03', capitale: '50000'});
ok(G().attivo() && S().clienti.IC2000 && S().clienti.IC2000.intercompany === '2000', 'cliente intercompany IC2000 nella 1000');
ok(G().saldo2('10') === 50000 && G().saldo2('30') === -50000, 'libro giornale della 2000: banca 50.000 / capitale');
ok(saldo1('09.50') === 50000 && S().registrazioni.some(r => r.tipo === 'PARTECIPAZIONE' && r.righe.some(x => x.conto === '10' && x.dareAvere === 'AVERE' && x.importo === 50000)), 'nella 1000: D 09.50 Partecipazioni / A 10 Banca 50.000');
apri('erp_gruppo', 'societa'); male(fai('gp', {ricarico: '150'}), /100%/, 'ricarico oltre il 100% rifiutato'); bene(fai('gp', {ricarico: '15'}), 'ricarico 15%');
const std = S().materiali['TR-STD'].std, ic = Math.round(std * 1.15 * 100) / 100;
ok(G().prezzoIC('TR-STD') === ic, 'prezzo di trasferimento TR-STD = ' + std + ' × 1,15 = ' + ic);
// 1 · ordine nella 2000
apri('erp_gruppo', 'intercompany');
male(fai('io', {cliente: 'K2100', materiale: 'TR-STD', qta: '100', prezzo: '20', data: '2027-01-05', consegna: '2027-01-06'}), /sotto il prezzo di trasferimento/, 'prezzo sotto il trasferimento rifiutato');
bene(fai('io', {cliente: 'K2100', materiale: 'TR-STD', qta: '100', prezzo: '48', data: '2027-01-05', consegna: '2027-01-06'}), 'VA01 nella 2000: Comune di Arezzo 100 TR-STD a 48 €');
const o2 = G().G().ordini[0], o1 = S().ordini.find(o => o.numero === o2.ordine1000);
ok(o1 && o1.cliente === 'IC2000' && o1.prezzi.prezzo === ic && o1.prezzi.provvigione === 0 && o1.intercompany === o2.numero, 'nella 1000 l\'ordine IC a prezzo di trasferimento, senza provvigione');
ok(o1.prezzi.netto === Math.round(ic * 100 * 100) / 100, 'netto IC = ' + o1.prezzi.netto);
ok(/da consegnare dalla 1000/.test(lab().textContent), 'stato: da consegnare dalla 1000');
// 6 · prima della merce non si fattura il cliente
apri('erp_gruppo', 'intercompany'); ok(!lab().querySelector('#if-ordine option[value="' + o2.numero + '"]'), 'nel menù fattura cliente non c\'è l\'ordine non ancora consegnato');
const no = (f, re, m) => { try { f(); ok(false, m); } catch (e) { ok(re.test(e.message), m + ' → ' + e.message); } };
no(() => G().fatturaCliente({ordine: o2.numero, data: '2027-01-05'}), /non è ancora partita/, 'fattura al cliente prima dell\'uscita merci rifiutata');
// 3 · consegna e uscita merci dalla 1000
const cogs0 = saldo1('41');
apri('erp_vendite', 'consegne'); bene(fai('vl', {ordine: o1.numero, data: '2027-01-06'}), 'VL01N + 601 nella 1000');
const c1 = S().consegne.find(c => c.ordine === o1.numero);
ok(c1 && c1.pgi !== false, 'merce partita dallo stabilimento 1000');
vicino(saldo1('41') - cogs0, std * 100, 'costo del venduto nella 1000');
// 4 · fattura intercompany
apri('erp_vendite', 'fatture'); bene(fai('vf', {consegna: c1.numero, data: '2027-01-07'}), 'VF01: fattura IC alla 2000');
const f1 = S().fatture.find(f => f.consegna === c1.numero);
ok(f1.cliente === 'IC2000', 'fattura al cliente IC2000');
vicino(saldo1('11', 'IC2000'), f1.totale, 'credito della 1000 verso la 2000');
// riconciliazione prima della MIRO: non quadra
apri('erp_gruppo', 'consolidato'); let x = G().consolida({al: '2027-01-07'});
ok(!x.riconciliazione.quadra && x.riconciliazione.diffPartite === f1.totale && x.eliminazioni.economica === 0, 'prima della MIRO: partite non riconciliate, nessuna eliminazione economica');
ok(x.quadra, 'il consolidato quadra comunque in Dare/Avere');
// 5 · MIRO nella 2000
apri('erp_gruppo', 'intercompany'); bene(fai('ir', {fattura: f1.numero, data: '2027-01-08'}), 'MIRO: la 2000 registra la fattura IC');
vicino(-G().saldo2('20', 'IC1000'), f1.totale, 'debito della 2000 verso la 1000'); vicino(G().saldo2('41.10'), f1.totale - f1.iva, 'costo della 2000 = ricavo IC della 1000');
male(fai('ir', {fattura: f1.numero, data: '2027-01-08'}), /./, 'la stessa fattura non si registra due volte (non è più nel menù)');
// 6 · fattura al cliente esterno
apri('erp_gruppo', 'intercompany'); bene(fai('if', {ordine: o2.numero, data: '2027-01-08'}), 'fattura al Comune di Arezzo');
vicino(G().saldo2('40'), -4800, 'ricavo della 2000 verso il cliente'); vicino(G().saldo2('11', 'K2100'), 4800 * 1.22, 'credito verso il cliente con IVA');
// consolidato riconciliato
apri('erp_gruppo', 'consolidato'); bene(fai('gc', {al: '2027-01-08'}), 'calcolo del consolidato');
x = G().consolida({al: '2027-01-08'});
const netIC = f1.totale - f1.iva;
ok(x.riconciliazione.quadra && Math.abs(x.eliminazioni.economica - netIC) < 0.01 && Math.abs(x.eliminazioni.patrimoniale - f1.totale) < 0.01, 'riconciliato: eliminati ricavi/costi ' + x.eliminazioni.economica + ' e crediti/debiti ' + x.eliminazioni.patrimoniale);
vicino(x.utileGruppo, x.utile1000 + x.utile2000, 'le eliminazioni non cambiano l\'utile del gruppo');
const riga = k => x.righe.find(r => r.conto === k) || {};
vicino(riga('41.10').cons, 0, 'nel consolidato non c\'è più l\'acquisto infragruppo'); vicino(riga('11').cons, saldo1('11') + G().saldo2('11') - f1.totale, 'crediti consolidati senza il credito verso la 2000');
vicino(riga('40').cons, saldo1('40') + G().saldo2('40') + netIC, 'ricavi consolidati senza la vendita alla 2000');
vicino(x.utile2000, 4800 - netIC, 'utile della 2000 = margine verso il cliente');
ok(x.quadra, 'il consolidato quadra');
vicino(riga('09.50').cons, 0, 'partecipazione eliminata'); vicino(riga('30').cons, saldo1('30'), 'nel consolidato resta solo il capitale della capogruppo');
ok(/utile del gruppo/.test(lab().textContent) && /Eliminazioni/.test(lab().textContent), 'la pagina mostra consolidato ed eliminazioni');
// 7 · incassi e pagamenti
apri('erp_gruppo', 'intercompany');
bene(fai('ii', {ordine: o2.numero, data: '2027-01-20'}), 'incasso dal Comune di Arezzo');
apri('erp_gruppo', 'intercompany'); bene(fai('ip', {fattura: f1.numero, data: '2027-01-25'}), 'la 2000 paga la capogruppo');
vicino(saldo1('11', 'IC2000'), 0, 'nella 1000 il credito verso la 2000 è chiuso (F-28)'); vicino(G().saldo2('20', 'IC1000'), 0, 'nella 2000 il debito è chiuso');
vicino(G().saldo2('10'), 50000 + 4800 * 1.22 - f1.totale, 'banca della 2000');
x = G().consolida({al: '2027-01-31'}); ok(x.riconciliazione.quadra && x.eliminazioni.patrimoniale === 0 && x.quadra, 'a fine mese niente partite aperte da eliminare');
apri('erp_gruppo', 'intercompany'); ok(/fatturato al cliente, incassato/.test(lab().textContent), 'flusso documenti completo nella tabella');
apri('erp_gruppo', 'societa'); ok(/Libro giornale della società 2000/.test(lab().textContent) && lab().textContent.includes('5000000001'), 'libro giornale della 2000 nella pagina');

// ── filiale USA (3000) in dollari ──
apri('erp_gruppo', 'societa');
male(fai('gx', {data: '2027-01-26', tasso: '108'}), /non è credibile/, 'cambio assurdo rifiutato');
fai('gu', {data: '2027-01-26', capitale: '54000', tasso: '1.08'});
ok(G().attivo('3000') && G().G().soc3000.storico === 1.08, 'costituita la 3000 al cambio 1,08');
vicino(saldo1('09.50'), 100000, 'partecipazioni della 1000: 50.000 + 54.000 $ / 1,08');
vicino(G().saldo('3000', '10'), 54000, 'banca della 3000 in dollari');
ok(S().clienti.IC3000 && S().clienti.IC3000.regimeIva === 'art8', 'cliente IC3000 non imponibile art. 8');
apri('erp_gruppo', 'intercompany');
male(fai('io', {cliente: 'U3100', materiale: 'TR-STD', qta: '200', prezzo: '30', data: '2027-01-27', consegna: '2027-01-28'}), /sotto il prezzo di trasferimento/, 'prezzo in dollari sotto il trasferimento rifiutato');
bene(fai('io', {cliente: 'U3100', materiale: 'TR-STD', qta: '200', prezzo: '60', data: '2027-01-27', consegna: '2027-01-28'}), 'VA01 nella 3000: Boston 200 TR-STD a 60 $');
const o3 = G().G().ordini.find(o => o.societa === '3000'), o13 = S().ordini.find(o => o.numero === o3.ordine1000);
ok(o13.cliente === 'IC3000' && o13.prezzi.prezzo === ic && o13.prezzi.iva === 0, 'ordine IC nella 1000 a prezzo di trasferimento, IVA 0');
apri('erp_vendite', 'consegne'); bene(fai('vl', {ordine: o13.numero, data: '2027-01-28'}), 'consegna e uscita merci per la 3000');
const c3 = S().consegne.find(c => c.ordine === o13.numero);
apri('erp_vendite', 'fatture'); bene(fai('vf', {consegna: c3.numero, data: '2027-01-28'}), 'fattura IC alla 3000');
const f3 = S().fatture.find(f => f.consegna === c3.numero);
ok(f3.cliente === 'IC3000' && f3.iva === 0 && f3.totale === Math.round(ic * 200 * 100) / 100, 'fattura IC senza IVA: ' + f3.totale);
apri('erp_gruppo', 'societa'); bene(fai('gx', {data: '2027-01-29', tasso: '1.10'}), 'cambio 1,10');
apri('erp_gruppo', 'intercompany'); bene(fai('ir', {fattura: f3.numero, data: '2027-01-29'}), 'la 3000 registra la fattura in dollari');
vicino(G().saldo('3000', '20', 'IC1000'), -Math.round(f3.totale * 1.10 * 100) / 100, 'debito in dollari al cambio 1,10'); vicino(G().saldoEur('3000', '20', 'IC1000'), -f3.totale, 'debito in euro invariato');
x = G().consolida({al: '2027-01-29'});
ok(x.riconciliazione.per['3000'] && Math.abs(x.riconciliazione.per['3000'].diffPartite) < 0.01, 'partite con la 3000 riconciliate');
apri('erp_gruppo', 'intercompany'); bene(fai('if', {ordine: o3.numero, data: '2027-01-30'}), 'fattura a Boston in dollari');
vicino(G().saldo('3000', '40'), -12000, 'ricavi della 3000: 12.000 $'); vicino(G().saldo('3000', '21'), 0, 'niente IVA italiana negli USA');
apri('erp_gruppo', 'societa'); bene(fai('gx', {data: '2027-01-31', tasso: '1.05'}), 'cambio 1,05 a fine mese');
apri('erp_gruppo', 'intercompany'); bene(fai('iv', {al: '2027-01-31'}), 'FAGL_FCV nella 3000');
vicino(G().saldo('3000', '20', 'IC1000'), -Math.round(f3.totale * 1.05 * 100) / 100, 'debito portato al cambio di chiusura 1,05');
vicino(G().saldo('3000', '68'), -Math.round(f3.totale * 0.05 * 100) / 100, 'utile su cambi da valutazione (il dollaro si è rafforzato)');
apri('erp_gruppo', 'consolidato'); bene(fai('gc', {al: '2027-01-31'}), 'consolidato con la filiale USA');
x = G().consolida({al: '2027-01-31'});
const cv = x.conversione;
ok(cv && cv.chiusura === 1.05 && Math.abs(cv.medio - (1.08 + 1.10 + 1.05) / 3) < 1e-6 && cv.storico === 1.08, 'conversione: chiusura 1,05, medio ' + cv.medio + ', storico 1,08');
vicino(cv.bilancio['30'], -50000, 'capitale della 3000 al cambio storico = partecipazione');
vicino(cv.bilancio['10'], 54000 / 1.05, 'banca della 3000 al cambio di chiusura');
ok(Math.abs(cv.differenza) > 0.01, 'riserva di conversione ' + cv.differenza);
ok(x.quadra, 'il consolidato a tre società quadra');
const rg = k => x.righe.find(r => r.conto === k) || {};
vicino(rg('09.50').cons, 0, 'partecipazioni eliminate (2000 e 3000)'); vicino(rg('41.10').cons, 0, 'acquisti infragruppo eliminati'); vicino(rg('20').cons, -saldo1('20'), 'nessun debito infragruppo nel consolidato');
vicino(x.utileGruppo, x.utile1000 + x.utile2000 + x.utile3000, 'eliminazioni neutre sull\'utile (debito valutato al cambio di chiusura)');
ok(/Riserva di conversione/.test(lab().textContent) && /3000 \$/.test(lab().textContent), 'la pagina mostra la conversione e le colonne della 3000');
apri('erp_gruppo', 'intercompany'); bene(fai('ii', {ordine: o3.numero, data: '2027-02-05'}), 'incasso da Boston');
apri('erp_gruppo', 'societa'); bene(fai('gx', {data: '2027-02-10', tasso: '1.12'}), 'cambio 1,12');
apri('erp_gruppo', 'intercompany'); const rp = fai('ip', {fattura: f3.numero, data: '2027-02-10'}); bene(rp, 'la 3000 paga la capogruppo');
ok(/perdita/.test(rp), 'differenza cambio realizzata: perdita (servono più dollari)');
vicino(G().saldo('3000', '20', 'IC1000'), 0, 'debito della 3000 chiuso'); vicino(saldo1('11', 'IC3000'), 0, 'credito della 1000 verso la 3000 chiuso');
vicino(G().saldo('3000', '68'), Math.round(f3.totale * (1.12 - 1.10) * 100) / 100, 'differenze cambio totali = euro comprati a 1,12 contro registrati a 1,10');
apri('erp_gruppo', 'societa'); ok(/Libro giornale della società 3000/.test(lab().textContent) && lab().textContent.includes('7000000001'), 'libro giornale della 3000');
ok(!errp.length, 'nessun errore nelle pagine ' + errp.join(' · '));
console.log((errori ? '❌ ' : '✅ ') + 'gruppo e consolidato: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
