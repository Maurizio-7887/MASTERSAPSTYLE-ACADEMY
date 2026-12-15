// Sistema integrato S/4 — MM: contratti quadro fornitori ME31K (MK/WK) con ordini di richiamo, e determinazione automatica dei conti OBYC.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
// stessi file di logica e di pagina del test s4.js (una sola fonte), più la logica MRP
const s4 = R('tests/s4.js');
const PAGINE = eval('(' + s4.match(/const PAGINE = (\{[^;]+\});/)[1] + ')');
const LOGICA = eval(s4.match(/const LOGICA = (\[[\s\S]+?\]);/)[1]);
const k = LOGICA.indexOf('app/blueprints/erp_produzione/static/pp-logica.js');
LOGICA.splice(k + 1, 0, 'app/blueprints/erp_produzione/static/pp-mrp.js');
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

let p = apri('erp_dati', 'avvio');
p.fai('av', {data: '2027-01-02'}); ok(p.S().avviato === '2027-01-02', 'avvio del sistema');
p = apri('erp_acquisti', 'contratti');
ok(/ME31K/.test(p.testo()), 'pagina contratti');
ok(!p.lab.querySelector('#ck-materiale option[value="TR-STD"]'), 'nel contratto si scelgono solo materiali acquistabili');
let e0 = ''; try { p.w.MM4.contratto({tipo: 'MK', fornitore: 'F500', materiale: 'TR-STD', obiettivo: '100', prezzo: '50', inizio: '2027-01-02', fine: '2027-12-31'}); } catch (x) { e0 = x.message; } ok(/si produce/.test(e0), 'contratto su un prodotto finito rifiutato con spiegazione');
// I dati non validi non devono consumare progressivi documentali.
const primaContratto = JSON.stringify(p.S());
let errContratto = '';
try { p.w.MM4.contratto({tipo:'MK',fornitore:'F500',materiale:'FERRO',obiettivo:'0',prezzo:'0.95',inizio:'2027-01-02',fine:'2027-06-30'}); } catch(e) { errContratto=e.message; }
ok(/obiettivo/i.test(errContratto), 'ME31K rifiuta obiettivo nullo');
ok(JSON.stringify(p.S())===primaContratto, 'ME31K rifiutato non modifica lo stato');
const primaRda = JSON.stringify(p.S());
let errRda = '';
try { p.w.MM4.richiesta({materiale:'FERRO',qta:'100',data:'2027-01-10',consegna:'2027-01-09'}); } catch(e) { errRda=e.message; }
ok(/consegna prevista/i.test(errRda), 'ME51N rifiuta consegna precedente alla richiesta');
ok(JSON.stringify(p.S())===primaRda, 'ME51N rifiutata non modifica lo stato');
bene(p.fai('ck', {tipo: 'MK', fornitore: 'F500', materiale: 'FERRO', obiettivo: '20000', prezzo: '0.95', inizio: '2027-01-02', fine: '2027-06-30'}), 'ME31K MK 20.000 kg a 0,95');
bene(p.fai('ck', {tipo: 'WK', fornitore: 'F700', materiale: 'FERRO', obiettivo: '5000', prezzo: '0.98', inizio: '2027-01-02', fine: '2027-12-31'}), 'ME31K WK 5.000 € a 0,98');
const [mk, wk] = p.S().contrattiAcq;
ok(mk.numero === '4600000001' && wk.numero === '4600000002', 'numerazione dei contratti 46…');
p = apri('erp_acquisti', 'ordini');
ok(p.lab.querySelector('#me-contratto option[value="' + mk.numero + '"]'), 'il contratto si sceglie nell\'ordine d\'acquisto');
const primaDataErrata = JSON.stringify({contratti:p.S().contrattiAcq, acquisti:p.S().acquisti, numeri:p.S().numeri, registrazioni:p.S().registrazioni, giacenze:p.S().giacenze});
let dataErrata = '';
try { p.w.MM4.ordine({contratto:mk.numero, qta:'100', data:'2027-01-10', consegna:'2027-01-09'}); } catch (e) { dataErrata = e.message; }
ok(/consegna prevista/.test(dataErrata), 'ME21N rifiuta consegna precedente all ordine');
ok(JSON.stringify({contratti:p.S().contrattiAcq, acquisti:p.S().acquisti, numeri:p.S().numeri, registrazioni:p.S().registrazioni, giacenze:p.S().giacenze}) === primaDataErrata, 'ME21N rifiutato non consuma contratto o numerazione e non modifica FI/MM');
bene(p.fai('me', {contratto: mk.numero, fornitore: 'F100', materiale: 'FERRO', qta: '8000', prezzo: '2', data: '2027-01-10'}), 'ordine di richiamo 8.000 kg');
let o = p.S().acquisti[p.S().acquisti.length - 1];
ok(o.fornitore === 'F500' && o.prezzo === 0.95 && o.contratto === mk.numero, 'fornitore e prezzo dal contratto, non dai campi (' + o.fornitore + ' ' + o.prezzo + ')');
ok(p.S().contrattiAcq[0].richiamato === 8000 && p.w.MM4.residuo(p.S().contrattiAcq[0]) === 12000, 'residuo MK 12.000 kg');
male(p.fai('me', {contratto: mk.numero, qta: '12001', prezzo: '1', data: '2027-01-11'}), 'richiamo oltre il residuo rifiutato');
male(p.fai('me', {contratto: mk.numero, qta: '100', prezzo: '1', data: '2027-07-01'}), 'richiamo fuori dal periodo rifiutato');
bene(p.fai('me', {contratto: wk.numero, qta: '5000', prezzo: '1', data: '2027-01-12'}), 'richiamo WK 5.000 kg = 4.900 €');
ok(Math.abs(p.S().contrattiAcq[1].valoreRichiamato - 4900) < 0.006 && Math.abs(p.w.MM4.residuo(p.S().contrattiAcq[1]) - 100) < 0.006, 'WK: valore richiamato 4.900, residuo 100 €');
male(p.fai('me', {contratto: wk.numero, qta: '200', prezzo: '1', data: '2027-01-13'}), 'WK: 196 € oltre i 100 € di residuo rifiutato');
// l'ordine di richiamo segue la strada normale: rilascio sopra soglia? (8.000 × 0,95 = 7.600 < 10.000) → entrata merci
o = p.S().acquisti.find(x => x.contratto === mk.numero);
p = apri('erp_acquisti', 'entrate');
const primaMigo = JSON.stringify(p.S());
let erroreMigo = '';
try { p.w.MM4.entrata({ordine:o.numero,qta:'100',danneggiati:'101',data:'2027-01-15'}); } catch (e) { erroreMigo = e.message; }
ok(/danneggiat/i.test(erroreMigo), 'MIGO rifiuta quantità danneggiata superiore al ricevimento');
ok(JSON.stringify(p.S()) === primaMigo, 'MIGO rifiutata non modifica lo stato');
bene(p.fai('mi', {ordine: o.numero, qta: '8000', data: '2027-01-15'}), 'MIGO 101 sull\'ordine di richiamo');
const r = p.S().registrazioni[p.S().registrazioni.length - 1], m = p.S().materiali.FERRO;
const dare = c => r.righe.filter(x => x.conto === c && x.dareAvere === 'DARE').reduce((t, x) => t + x.importo, 0), avere = c => r.righe.filter(x => x.conto === c && x.dareAvere === 'AVERE').reduce((t, x) => t + x.importo, 0);
// OBYC: la simulazione coincide con la scrittura vera
p = apri('erp_acquisti', 'conti');
ok(/OBYC/.test(p.testo()) && /BSX/.test(p.testo()) && /GBB/.test(p.testo()) && /VBR/.test(p.testo()), 'tabella OBYC');
const sim = p.w.MM4.simula({movimento: '101A', materiale: 'FERRO', qta: '8000', prezzo: '0.95'});
const sv = k => sim.righe.filter(x => x.chiave === k).reduce((t, x) => t + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0);
ok(Math.abs(sv('BSX') - dare('12')) < 0.006 && Math.abs(-sv('WRX') - avere('22')) < 0.006 && Math.abs(sv('PRD') - (dare('63') - avere('63'))) < 0.006, 'simulazione OBYC = scrittura reale della MIGO (BSX ' + sv('BSX') + ', WRX ' + -sv('WRX') + ', PRD ' + sv('PRD') + ')');
ok(Math.abs(sv('BSX') - 8000 * m.std) < 0.006, 'BSX a standard');
ok(/12 · Magazzino ferro/.test(p.testo()) && /WRX/.test(p.testo()), 'le registrazioni reali lette con le chiavi');
let err = ''; try { p.w.MM4.simula({movimento: '601', materiale: 'FERRO', qta: '1'}); } catch (e) { err = e.message; } ok(/non si vende/.test(err), '601 sul ferro rifiutato con spiegazione');
const s261 = p.w.MM4.simula({movimento: '261', materiale: 'FERRO', qta: '10'});
ok(s261.righe[0].chiave === 'GBB-VBR' && s261.righe[0].conto === '70' && s261.righe[1].conto === '12', '261: GBB-VBR 70 / BSX 12');
const s601 = p.w.MM4.simula({movimento: '601', materiale: 'TR-STD', qta: '10'});
ok(s601.righe[0].conto === '41' && s601.righe[1].conto === '13' && s601.classe === '7920', '601: GBB-VAX 41 / BSX 13, classe 7920');
ok(/WRX[\s\S]*PRD[\s\S]*VST/.test(p.fai('sm', {movimento: 'MIRO', materiale: 'FERRO', qta: '100', prezzo: '1', prezzoFattura: '1.1'}, 'sm')), 'simulazione MIRO dalla pagina');

// MIRO: verifica cronologia, duplicati e assenza di mutazioni in caso di rifiuto.
const snapshotMM = () => JSON.stringify(p.S());
function rifiutoMIRO(input, motivo) {
  const prima = snapshotMM(); let messaggio = '';
  try { p.w.MM4.fattura(input); } catch (e) { messaggio = e.message; }
  ok(motivo.test(messaggio), 'MIRO rifiutata: ' + messaggio);
  ok(snapshotMM() === prima, 'MIRO rifiutata lascia invariato lo stato');
}
rifiutoMIRO({ordine:o.numero,qta:'100',data:'2027-01-09'}, /precedere/);
rifiutoMIRO({ordine:o.numero,qta:'100',data:'2027-01-14'}, /quantità sufficiente/);
p.w.MM4.fattura({ordine:o.numero,qta:'100',data:'2027-01-16',rif:'TEST-001'});
rifiutoMIRO({ordine:o.numero,qta:'100',data:'2027-01-17',rif:'test-001'}, /già registrata/);
ok(p.S().fattureFornitore.filter(f=>f.rif==='TEST-001').length===1, 'una sola fattura per riferimento');

// Due ricezioni frazionate: 1 × 0,955 arrotondato a 0,96 ciascuna.
p.w.MM4.ordine({fornitore:'F500',materiale:'FERRO',qta:'2',prezzo:'0.955',data:'2027-01-18',consegna:'2027-01-19'});
const oa = p.S().acquisti[p.S().acquisti.length-1];
p.w.MM4.entrata({ordine:oa.numero,qta:'1',data:'2027-01-19'});
p.w.MM4.entrata({ordine:oa.numero,qta:'1',data:'2027-01-20'});
p.w.MM4.fattura({ordine:oa.numero,qta:'2',data:'2027-01-21',rif:'TEST-ARROT'});
const fa = p.S().fattureFornitore.find(f=>f.rif==='TEST-ARROT');
ok(Math.abs(fa.wer-oa.valoreEntrato)<0.006, 'MIRO finale riconcilia WRX con le due entrate effettive');
ok(Math.abs(fa.imponibile-1.91)<0.006, 'MIRO mantiene imponibile al prezzo fatturato');

console.log((errori ? '❌ ' : '✅ ') + 'MM contratti e OBYC: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
