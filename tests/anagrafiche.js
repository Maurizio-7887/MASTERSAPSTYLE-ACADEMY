// Creazione dei dati di base dalle PAGINE: BP cliente e fornitore (partita IVA, IBAN, doppioni), MM01 (prodotto con riferimento,
// merce, materia prima, listino), FS00 (conti e sottoconti) e uso immediato negli altri moduli.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
// stessi file di logica e di pagina del test s4.js (una sola fonte), più la logica MRP
const s4 = R('tests/s4.js');
const PAGINE = eval('(' + s4.match(/const PAGINE = (\{[^;]+\});/)[1] + ')');
const LOGICA = eval(s4.match(/const LOGICA = (\[[\s\S]+?\]);/)[1]);
const k = LOGICA.indexOf('app/blueprints/erp_produzione/static/pp-logica.js');
LOGICA.splice(k + 1, 0, 'app/blueprints/erp_produzione/static/pp-mrp.js');
if (LOGICA.indexOf('app/blueprints/erp_dati/static/md-logica.js') < 0) LOGICA.splice(LOGICA.indexOf('app/blueprints/erp_vendite/static/sd-logica.js') + 1, 0, 'app/blueprints/erp_dati/static/md-logica.js');
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
let errori = 0, controlli = 0, memoria = null;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
function apri(bp, pagina) {
  const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/', runScripts: 'outside-only'}).window;
  if (memoria) w.localStorage.setItem(CHIAVE, memoria);
  w.confirm = () => true;
  w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina, slot: 'erp-ft'};
  LOGICA.concat(['app/blueprints/' + bp + '/static/' + PAGINE[bp]]).forEach(f => w.eval(R(f)));
  const lab = w.document.getElementById('lab');
  return {w, lab, S: () => w.MSA_STATO_CORRENTE(), testo: () => lab.textContent,
    fai(pref, valori, azione) {
      Object.entries(valori).forEach(([c, v]) => {
        const el = lab.querySelector('#' + pref + '-' + c); if (!el) throw Error('campo ' + pref + '-' + c + ' assente in ' + pagina);
        if (el.tagName === 'SELECT' && typeof v === 'function') v = [...el.options].map(o => o.value).find(v);
        el.value = v;
      });
      const b = lab.querySelector('[data-prefisso="' + pref + '"] [data-azione="' + (azione || pref) + '"]'); if (!b) throw Error('pulsante ' + pref + ' assente');
      b.click();
      const es = lab.querySelector('#' + pref + '-esito');
      memoria = w.localStorage.getItem(CHIAVE);
      return es ? es.className + ' ' + es.textContent : '';
    }};
}
const bene = (r, m) => ok(/lab-esito ok/.test(r), m + ' → ' + r.slice(0, 220));
const male = (r, m) => ok(/lab-esito ko/.test(r), m + ' → ' + r.slice(0, 220));

const piva = dieci => { let s = 0; for (let i = 0; i < 10; i++) { let c = +dieci[i]; if (i % 2) { c *= 2; if (c > 9) c -= 9; } s += c; } return dieci + ((10 - s % 10) % 10); };
let p = apri('erp_dati', 'avvio'); p.fai('av', {data: '2027-01-02'});
p = apri('erp_dati', 'anagrafiche');
['#bc-piva', '#bf-iban', '#mm-riferimento', '#fs-codice'].forEach(s => ok(!!p.lab.querySelector(s), 'campo ' + s));
ok(p.w.MD4.pivaValida('00743110157') && !p.w.MD4.pivaValida('00743110158'), 'controllo della cifra della partita IVA');
male(p.fai('bc', {nome: 'Strade Sicure Srl', piva: '12345678901', regione: 'Lazio'}), 'partita IVA sbagliata rifiutata');
const pv = piva('0123456789');
bene(p.fai('bc', {nome: 'Strade Sicure Srl', piva: pv, regione: 'Lazio', pagamento: '60 gg', fido: '50000', rischio: 'A'}), 'BP cliente creato');
const cli = Object.keys(p.S().clienti).find(k => p.S().clienti[k].piva === pv);
ok(cli && /^C\d+00$/.test(cli) && p.S().clienti[cli].fido === 50000 && p.S().clienti[cli].pagamento === '60 gg', 'nuovo cliente ' + cli);
male(p.fai('bc', {nome: 'Strade Sicure 2', piva: pv, regione: 'Lazio'}), 'stessa partita IVA: doppione rifiutato');
bene(p.fai('bc', {nome: 'Bau Gmbh', piva: 'DE123456789', regione: 'Germania', regimeIva: 'art41'}), 'cliente UE con numero VIES');
ok(Object.values(p.S().clienti).some(c => c.regimeIva === 'art41'), 'regime IVA art. 41 sul cliente tedesco');
male(p.fai('bf', {nome: 'Bulloneria Umbra', piva: piva('0987654321'), regione: 'Umbria', iban: 'IT123'}), 'IBAN sbagliato rifiutato');
bene(p.fai('bf', {nome: 'Bulloneria Umbra', piva: piva('0987654321'), regione: 'Umbria', pagamento: '30 gg', iban: 'IT60X0542811101000000123456'}), 'BP fornitore creato');
const forn = Object.keys(p.S().fornitori).find(k => p.S().fornitori[k].nome === 'Bulloneria Umbra');
ok(forn && p.S().fornitori[forn].iban.length === 27, 'nuovo fornitore ' + forn);
// materiali
male(p.fai('mm', {codice: 'x', nome: 'Errato', tipo: 'HAWA', std: '1'}), 'codice materiale troppo corto rifiutato');
male(p.fai('mm', {codice: 'TR-STD', nome: 'Doppione', tipo: 'HAWA', std: '1'}), 'codice esistente rifiutato');
bene(p.fai('mm', {codice: 'TR-MINI', nome: 'Transenna mini', tipo: 'FERT', riferimento: 'TR-STD', ferro: '6', peso: '9', std: '26', prezzo: '40'}), 'MM01 prodotto finito con riferimento');
const mini = p.S().materiali['TR-MINI'];
ok(mini && mini.tipo === 'FERT' && mini.std === 26 && JSON.stringify(mini.ore) === JSON.stringify(p.S().materiali['TR-STD'].ore), 'TR-MINI con il ciclo copiato dalla TR-STD');
ok((mini.comp ? mini.comp.q : mini.ferro) === 6, 'ferro per pezzo cambiato a 6 kg');
ok(p.S().condizioni.some(c => c.tipo === 'PR00' && c.materiale === 'TR-MINI' && c.valore === 40), 'listino PR00 40 €');
male(p.fai('mm', {codice: 'BULLONI', nome: 'Bulloni M12', tipo: 'HAWA', std: '0.5', prezzo: '0.2'}), 'listino sotto il costo rifiutato');
ok(!p.S().materiali.BULLONI, 'nessun materiale a metà dopo l\'errore');
bene(p.fai('mm', {codice: 'BULLONI', nome: 'Bulloni M12', tipo: 'HAWA', std: '0.2', prezzo: '0.5', peso: '0.1'}), 'merce HAWA');
bene(p.fai('mm', {codice: 'VERNICE', nome: 'Vernice antiruggine', tipo: 'ROH', um: 'kg', std: '3.20'}), 'materia prima ROH');
ok(p.w.SD4.N.contoMag('VERNICE') === '12' && p.w.SD4.N.contoMag('BULLONI') === '13', 'conti di magazzino per tipo');
ok(p.w.MRP4.pianificabili().indexOf('TR-MINI') >= 0, 'il nuovo prodotto entra nell\'MRP');
// conti
male(p.fai('fs', {codice: '9', nome: 'x', tipo: 'COSTO'}), 'codice conto sbagliato rifiutato');
male(p.fai('fs', {codice: '91', nome: 'x', tipo: 'ATTIVO'}), 'conti di chiusura riservati');
male(p.fai('fs', {codice: '13.50', nome: 'Magazzino strano', tipo: 'COSTO'}), 'sottoconto con natura diversa dal padre rifiutato');
bene(p.fai('fs', {codice: '54.70', nome: 'Smaltimento rifiuti', tipo: 'COSTO'}), 'FS00 conto di costo');
male(p.fai('fs', {codice: '54.70', nome: 'Doppio', tipo: 'COSTO'}), 'conto esistente rifiutato');
ok(/54\.70/.test(apri('erp_dati', 'anagrafiche').testo()), 'il conto nel piano dei conti');
// uso immediato negli altri moduli
p = apri('erp_vendite', 'ordini'); bene(p.fai('va', {cliente: cli, materiale: 'TR-STD', qta: '20', data: '2027-01-05', consegna: '2027-01-06'}), 'VA01 per il nuovo cliente');
p = apri('erp_vendite', 'ordini'); bene(p.fai('va', {cliente: cli, materiale: 'TR-MINI', qta: '10', data: '2027-01-05', consegna: '2027-02-06'}), 'VA01 del nuovo prodotto');
ok(p.S().ordini[p.S().ordini.length - 1].prezzi.prezzo === 40, 'prezzo dal listino del nuovo prodotto');
p = apri('erp_acquisti', 'ordini'); bene(p.fai('me', {fornitore: forn, materiale: 'VERNICE', qta: '50', prezzo: '3.20', data: '2027-01-05'}), 'ME21N dal nuovo fornitore per la nuova materia prima');
p = apri('erp_produzione', 'ordini'); male(p.fai('co', {materiale: 'TR-MINI', qta: '10', data: '2027-02-01'}), 'CO01 senza costo standard rilasciato rifiutato');
p = apri('erp_costi', 'scheda'); p.fai('sk', {sovrMat: '5', sovrProd: '10', tariffa: '28', lotto: '300'});
p = apri('erp_costi', 'calcolo'); bene(p.fai('ck', {materiale: 'TR-MINI', data: '2027-02-01'}), 'CK11N TR-MINI'); bene(p.fai('cr', {data: '2027-02-01'}, 'marca'), 'CK24 marca'); bene(p.fai('cr', {data: '2027-02-01'}), 'CK24 rilascia');
p = apri('erp_produzione', 'ordini'); bene(p.fai('co', {materiale: 'TR-MINI', qta: '10', data: '2027-02-01'}), 'CO01 del nuovo prodotto');
const r = p.w.SD4.N.post({data: '2027-02-02', tipo: 'GIROCONTO', descrizione: 'prova conto nuovo', righe: [{conto: '54.70', dareAvere: 'DARE', importo: 100}, {conto: '10', dareAvere: 'AVERE', importo: 100}]});
ok(r && r.righe.some(x => x.conto === '54.70'), 'registrazione sul conto nuovo');
console.log((errori ? '❌ ' : '✅ ') + 'anagrafiche: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
