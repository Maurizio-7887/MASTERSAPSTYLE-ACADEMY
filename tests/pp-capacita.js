// Sistema integrato S/4 — Versioni di produzione (C223) e capacità (CR02, CM01, livellamento) eseguite dalle PAGINE.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
// stessi file di logica e di pagina del test s4.js (una sola fonte), più la logica MRP
const s4 = R('tests/s4.js');
const PAGINE = eval('(' + s4.match(/const PAGINE = (\{[^;]+\});/)[1] + ')');
const LOGICA = eval(s4.match(/const LOGICA = (\[[\s\S]+?\]);/)[1]);
const k = LOGICA.indexOf('app/blueprints/erp_produzione/static/pp-logica.js');
LOGICA.splice(k + 1, 0, 'app/blueprints/erp_produzione/static/pp-mrp.js', 'app/blueprints/erp_produzione/static/pp-capacita.js');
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
p = apri('erp_costi', 'scheda'); bene(p.fai('sk', {sovrMat: '5', sovrProd: '10', tariffa: '28', lotto: '300'}), 'KZZ2');
p = apri('erp_costi', 'calcolo'); bene(p.fai('ck', {materiale: 'TR-STD', data: '2027-02-01'}), 'CK11N'); bene(p.fai('cr', {data: '2027-02-01'}, 'marca'), 'CK24 marca'); bene(p.fai('cr', {data: '2027-02-01'}), 'CK24 rilascia');

// senza versioni tutto come prima
p = apri('erp_produzione', 'ordini');
bene(p.fai('co', {materiale: 'TR-STD', qta: '50', data: '2027-02-08'}), 'CO01 senza versioni: come prima');
ok(!p.S().produzione[0].versione, 'nessuna versione registrata sull\'ordine');

// C223
p = apri('erp_produzione', 'versioni');
ok(/C223/.test(p.testo()) && /Nessuna versione/.test(p.testo()), 'pagina C223 vuota');
male(p.fai('pv', {materiale: 'FERRO', versione: '0001', da: '2027-01-01'}), 'versione sul ferro rifiutata');
male(p.fai('pv', {materiale: 'TR-STD', versione: '1', da: '2027-01-01'}), 'codice di 1 carattere rifiutato');
male(p.fai('pv', {materiale: 'TR-STD', versione: '0001', da: '2027-01-01', min: '500', max: '100'}), 'intervallo di lotto al contrario rifiutato');
male(p.fai('pv', {materiale: 'TR-STD', versione: '0001', da: '2027-03-01', a: '2027-01-01'}), 'validità al contrario rifiutata');
bene(p.fai('pv', {materiale: 'TR-STD', versione: '0001', testo: 'Ciclo normale', da: '2027-01-01', a: '', min: '1', max: '499'}), 'C223 0001 lotti 1-499');
bene(p.fai('pv', {materiale: 'TR-STD', versione: '0002', testo: 'Lotti grandi, saldatura robot', da: '2027-02-15', a: '', min: '500', max: ''}), 'C223 0002 dal 15/2 lotti da 500');
ok(p.w.CAP4.versioni('TR-STD').length === 2 && /0002/.test(p.testo()) && /Lotti grandi/.test(p.testo()), 'tabella con due versioni');

p = apri('erp_produzione', 'ordini');
ok(!!p.lab.querySelector('#co-versione'), 'CO01 ha il campo versione');
male(p.fai('co', {materiale: 'TR-STD', qta: '600', data: '2027-02-01', versione: ''}), 'CO01 600 pz a febbraio: nessuna versione valida');
ok(/Nessuna versione di produzione valida/.test(p.lab.querySelector('#co-esito').textContent), 'il messaggio spiega che manca la versione');
const r200 = p.fai('co', {materiale: 'TR-STD', qta: '200', data: '2027-02-01', versione: ''}); bene(r200, 'CO01 200 pz a febbraio');
const o200 = p.S().produzione[p.S().produzione.length - 1];
ok(o200.versione === '0001' && /versione di produzione 0001/.test(r200 + p.testo() + JSON.stringify(o200)), 'scelta automatica della 0001');
male(p.fai('co', {materiale: 'TR-STD', qta: '600', data: '2027-03-02', versione: '0001'}), 'versione 0001 indicata a mano per 600 pz rifiutata');
p = apri('erp_produzione', 'versioni'); bene(p.fai('pb', {materiale: 'TR-STD', versione: '0002'}), 'blocca 0002');
p = apri('erp_produzione', 'ordini'); male(p.fai('co', {materiale: 'TR-STD', qta: '600', data: '2027-03-02', versione: ''}), 'con 0002 bloccata niente ordine da 600');
p = apri('erp_produzione', 'versioni'); bene(p.fai('pb', {materiale: 'TR-STD', versione: '0002'}), 'sblocca 0002'); ok(!p.w.CAP4.versioni('TR-STD')[1].bloccata, '0002 di nuovo utilizzabile');

// CR02 e CM01
p = apri('erp_produzione', 'capacita');
const K = p.w.CAP4;
ok(K.centri().join() === 'Taglio,Piegatura,Saldatura', 'tre centri di lavoro dai cicli');
ok(K.settimanale('Saldatura') === 34, 'capacità standard 1×8×5×85% = 34 h (' + K.settimanale('Saldatura') + ')');
const sett = K.lunedi('2027-02-03');
ok(sett === '2027-02-01', 'il carico va sulla settimana che inizia lunedì 1/2');
let riga = c => K.carico().find(r => r.settimana === '2027-02-01' && r.centro === c);
ok(riga('Saldatura') && riga('Saldatura').ordini === 80 && riga('Saldatura').sovraccarico, 'saldatura: 200 × 0,4 = 80 h, sovraccarico');
ok(riga('Taglio').ordini === 53, 'taglio: 200 × 0,25 + 3 h di attrezzaggio = 53 h (' + riga('Taglio').ordini + ')');
ok(/sovraccarico/.test(p.testo()) && /CM01/.test(p.testo()), 'la pagina CM01 mostra il sovraccarico');
male(p.fai('cr', {centro: 'Saldatura', turni: '4', ore: '8', giorni: '5', utilizzo: '85'}), '4 turni rifiutati');
male(p.fai('cr', {centro: 'Saldatura', turni: '1', ore: '8', giorni: '5', utilizzo: '120'}), 'utilizzo oltre 100% rifiutato');
bene(p.fai('cr', {centro: 'Saldatura', turni: '3', ore: '8', giorni: '5', utilizzo: '85'}), 'CR02 saldatura su 3 turni');
ok(p.w.CAP4.settimanale('Saldatura') === 102 && !p.w.CAP4.carico().find(r => r.settimana === '2027-02-01' && r.centro === 'Saldatura').sovraccarico, '3 turni: 102 h, niente sovraccarico');
bene(p.fai('cr', {centro: 'Saldatura', turni: '1', ore: '8', giorni: '5', utilizzo: '85'}), 'CR02 saldatura di nuovo su un turno');

// le ore confermate escono dal carico
p = apri('erp_acquisti', 'ordini');
bene(p.fai('me', {fornitore: 'F100', materiale: 'FERRO', qta: '3000', prezzo: '0.95', data: '2027-01-20'}), 'ME21N ferro');
const oa = p.S().acquisti[p.S().acquisti.length - 1].numero;
p = apri('erp_acquisti', 'entrate'); bene(p.fai('mi', {ordine: oa, data: '2027-01-25'}), 'MIGO 101 ferro');
p = apri('erp_produzione', 'avanzamento');
bene(p.fai('pr', {ordine: o200.numero, kg: '1600', data: '2027-02-01'}), '261 ferro all\'ordine da 200');
const conVal = o200.fasi ? {ordine: o200.numero, fase: 'Taglio', qta: '200', attrezzaggio: '3', ore: '50', data: '2027-02-02'} : {ordine: o200.numero, attrezzaggio: '3', ore: '50', data: '2027-02-02'};
bene(p.fai('cf', conVal), 'CO11N attrezzaggio + taglio');
const dopo = p.w.CAP4.oreOrdine(p.S().produzione.find(x => x.numero === o200.numero));
ok(o200.fasi ? !dopo.Taglio && dopo.Saldatura === 80 : !dopo.Taglio || dopo.Taglio === 50, 'dopo la conferma il carico residuo scende ' + JSON.stringify(dopo));

// MRP con versioni e livellamento
p = apri('erp_produzione', 'mrp');
bene(p.fai('pir', {materiale: 'TR-STD', data: '2027-03-01', qta: '1500'}), 'MD61 1500 a marzo');
p = apri('erp_produzione', 'versioni'); bene(p.fai('pb', {materiale: 'TR-STD', versione: '0002'}), 'blocca 0002 prima dell\'MRP');
p = apri('erp_produzione', 'mrp');
bene(p.fai('run', {data: '2027-02-03'}), 'MD01N con 0002 bloccata');
let pa = p.S().mrp.proposte.find(x => x.materiale === 'TR-STD');
ok(pa && pa.qta >= 500 && !pa.versione && /versione di produzione/.test(pa.eccezione), 'proposta da ' + (pa && pa.qta) + ' pz senza versione valida: eccezione «' + (pa && pa.eccezione) + '»');
ok(/Versione/.test(p.testo()), 'la tabella delle proposte ha la colonna Versione');
male(p.fai('cv', {pianificato: pa.numero}), 'CO40 senza versione valida rifiutata');
p = apri('erp_produzione', 'versioni'); bene(p.fai('pb', {materiale: 'TR-STD', versione: '0002'}), 'sblocca 0002');
p = apri('erp_produzione', 'mrp'); bene(p.fai('run', {data: '2027-02-03'}), 'MD01N di nuovo');
pa = p.S().mrp.proposte.find(x => x.materiale === 'TR-STD');
ok(pa.versione === '0002' && !pa.eccezione, 'ora la proposta ha la versione 0002 (inizio ' + pa.inizio + ')');
p = apri('erp_produzione', 'capacita');
const sp = p.w.CAP4.carico().find(r => r.settimana === p.w.CAP4.lunedi(pa.inizio) && r.centro === 'Saldatura');
ok(sp && sp.pianificati === Math.round(pa.qta * 0.4 * 100) / 100 && sp.sovraccarico, 'CM01: l\'ordine pianificato carica la saldatura di ' + (sp && sp.pianificati) + ' h, sovraccarico');
male(p.fai('sp', {pianificato: '', inizio: '2027-02-15'}), 'spostamento senza ordine rifiutato');
male(p.fai('sp', {pianificato: pa.numero, inizio: '2027-02-08'}), 'spostamento in una data senza versione valida rifiutato');
bene(p.fai('sp', {pianificato: pa.numero, inizio: '2027-02-15'}), 'sposta al 15/2 e fissa');
pa = p.S().mrp.proposte.find(x => x.numero === pa.numero);
ok(pa.fissato === '2027-02-15' && pa.versione === '0002' && !pa.eccezione && pa.fine === '2027-02-20', 'fissato, versione 0002, fine 20/2, in tempo');
ok(p.w.CAP4.carico().some(r => r.settimana === '2027-02-15' && r.pianificati > 0), 'il carico è passato alla settimana del 15/2');
p = apri('erp_produzione', 'mrp');
const qPrima = p.S().mrp.proposte.filter(x => x.materiale === 'TR-STD').reduce((t, x) => t + x.qta, 0);
const r2run = p.fai('run', {data: '2027-02-04'}); bene(r2run, 'MD01N dopo il livellamento');
const dopoTR = p.S().mrp.proposte.filter(x => x.materiale === 'TR-STD');
ok(dopoTR.some(x => x.numero === pa.numero && x.fissato && x.inizio === '2027-02-15') && dopoTR.reduce((t, x) => t + x.qta, 0) === qPrima, 'l\'ordine fissato resta dov\'è e l\'MRP non lo raddoppia (' + dopoTR.map(x => x.numero + ':' + x.qta).join(',') + ')');
ok(/fissati a mano/.test(r2run) && /fissato/.test(p.testo()), 'il messaggio e la tabella dicono che è fissato');
p = apri('erp_produzione', 'capacita');
bene(p.fai('sp', {pianificato: pa.numero, inizio: '2027-02-26'}), 'sposta troppo tardi');
ok(/^07/.test(p.S().mrp.proposte.find(x => x.numero === pa.numero).eccezione), 'eccezione 07: finisce dopo la data in cui serve');
bene(p.fai('sp', {pianificato: pa.numero, inizio: '2027-02-15'}), 'riportato al 15/2');
p = apri('erp_produzione', 'mrp');
bene(p.fai('cv', {pianificato: pa.numero}), 'CO40 dell\'ordine fissato');
const oc = p.S().produzione[p.S().produzione.length - 1];
ok(oc.versione === '0002' && oc.pianificato === pa.numero, 'ordine di produzione con versione 0002');

console.log((errori ? '❌ ' : '✅ ') + 'versioni di produzione e capacità: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
