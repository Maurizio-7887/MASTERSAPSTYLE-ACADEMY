// Esercizio guidato «EWM in S/4HANA: dall'entrata del ferro alla spedizione»: ogni casella illuminata esiste nella pagina,
// ogni passo si spunta quando l'allievo fa l'operazione (e non prima), l'esercizio si carica nel pannello senza errori.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
// stessi file di logica e di pagina del test s4.js (una sola fonte), più la logica MRP
const s4 = R('tests/s4.js');
const PAGINE = eval('(' + s4.match(/const PAGINE = (\{[^;]+\});/)[1] + ')');
const LOGICA = eval(s4.match(/const LOGICA = (\[[\s\S]+?\]);/)[1]);
const k = LOGICA.indexOf('app/blueprints/erp_magazzino/static/wm-logica.js');
LOGICA.splice(k + 1, 0, 'app/blueprints/erp_magazzino/static/ewm-logica.js');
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

const ES = R('app/blueprints/guida/static/esercizi/ewm-flusso.js');
const wE = new JSDOM('<!doctype html><body></body>', {runScripts: 'outside-only'}).window; wE.eval(ES);
const PASSI = wE.MSA_ESERCIZIO.passi;
ok(wE.MSA_ESERCIZIO.codice === 'ewm-flusso' && PASSI.length === 12, 'esercizio con ' + PASSI.length + ' passi');
const PAG = {'erp_magazzino.scwm': ['erp_magazzino', 'scwm'], 'erp_magazzino.struttura': ['erp_magazzino', 'struttura'], 'erp_acquisti.ordini': ['erp_acquisti', 'ordini'], 'erp_acquisti.entrate': ['erp_acquisti', 'entrate'], 'erp_vendite.ordini': ['erp_vendite', 'ordini'], 'erp_vendite.consegne': ['erp_vendite', 'consegne']};
const passo = id => PASSI.find(q => q.id === id);
const fatto = id => { const x = passo(id); return !!(x.fatto && x.fatto({S: p.S()})); };
const caselle = id => { const q = passo(id), d = PAG[q.dove.ep]; ok(!!d, id + ': pagina nota ' + q.dove.ep); if (!d) return; const pg = apri(d[0], d[1]);
  (q.punti || []).filter(x => x.sel).forEach(x => ok(!!pg.lab.querySelector(x.sel), id + ': la casella ' + x.sel + ' esiste in ' + q.dove.ep)); };
const opz = (pg, sel, re) => { const o = [...pg.lab.querySelector(sel).options].find(o => re.test(o.textContent)); return o ? o.value : ''; };
const CONTROLLATI = PASSI.filter(q => q.fatto).map(q => q.id);
const nessunoDopo = id => CONTROLLATI.slice(CONTROLLATI.indexOf(id)).every(x => !fatto(x));

let p = apri('erp_dati', 'avvio');
p.fai('av', {data: '2027-01-02'});
ok(nessunoDopo('ewm-attiva'), 'all\'inizio nessun passo è spuntato');
caselle('ewm-attiva');
p = apri('erp_magazzino', 'struttura'); p.fai('at', {data: '2027-01-04'}); ok(p.S().wm && p.S().wm.attivo === '2027-01-04' && p.S().wm.quant.length > 0, 'attiva W100 con le giacenze nelle ubicazioni'); ok(fatto('ewm-attiva') && nessunoDopo('ewm-me21n'), 'spunta attivazione, non oltre');
caselle('ewm-me21n');
p = apri('erp_acquisti', 'ordini'); bene(p.fai('me', {fornitore: 'F100', materiale: 'FERRO', qta: '2000', prezzo: '0.95', data: '2027-01-05'}), 'ME21N 2000 kg');
ok(fatto('ewm-me21n') && nessunoDopo('ewm-migo'), 'spunta ME21N');
const oa = p.S().acquisti[p.S().acquisti.length - 1];
if (oa.rilascio && oa.rilascio.stato === 'bloccato') { p.w.MM4.rilascia({ordine: oa.numero, data: '2027-01-05'}); p.w.SD4.N.salva(); memoria = p.w.localStorage.getItem(CHIAVE); }
caselle('ewm-migo');
p = apri('erp_acquisti', 'entrate'); bene(p.fai('mi', {ordine: oa.numero, data: '2027-01-06'}), 'MIGO 101');
ok(fatto('ewm-migo') && nessunoDopo('ewm-ris-in'), 'spunta MIGO, nascono le messe a posto');
caselle('ewm-ris-in'); caselle('ewm-conf-in');
p = apri('erp_magazzino', 'scwm');
ok(/in ricevimento, da mettere a posto/.test((p.lab.querySelector('[data-nodo="prdi"]').click(), p.testo())), 'monitor: consegna in entrata da mettere a posto');
const woIn = opz(p, '#wr-ordine', /INBOUND · catasta 002/);
ok(!!woIn, 'nel menù c\'è l\'ordine INBOUND della catasta');
bene(p.fai('wr', {ordine: woIn, risorsa: 'MAG02 Sara'}), 'assegna a Sara'); ok(fatto('ewm-ris-in') && nessunoDopo('ewm-conf-in'), 'spunta assegnazione');
p = apri('erp_magazzino', 'scwm'); bene(p.fai('wc', {ordine: woIn, data: '2027-01-06'}), '/SCWM/TO_CONF INBOUND'); ok(fatto('ewm-conf-in') && nessunoDopo('ewm-va01'), 'spunta conferma INBOUND');
caselle('ewm-va01');
p = apri('erp_vendite', 'ordini'); bene(p.fai('va', {cliente: 'C100', materiale: 'TR-STD', qta: '100', data: '2027-01-07', consegna: '2027-01-08'}), 'VA01 Beta 100');
ok(fatto('ewm-va01') && nessunoDopo('ewm-vl01n'), 'spunta VA01');
caselle('ewm-vl01n');
p = apri('erp_vendite', 'consegne'); const ov = p.S().ordini[p.S().ordini.length - 1].numero;
bene(p.fai('vl', {ordine: ov, data: '2027-01-08'}), 'VL01N'); ok(fatto('ewm-vl01n') && nessunoDopo('ewm-conf-out'), 'spunta consegna con prelievi');
caselle('ewm-conf-out');
p = apri('erp_magazzino', 'scwm'); const woOut = opz(p, '#wr-ordine', /OUTBOUND/);
ok(!!woOut, 'nel menù c\'è l\'ordine OUTBOUND');
bene(p.fai('wr', {ordine: woOut, risorsa: 'MAG01 Marco'}), 'assegna a Marco');
ok(!fatto('ewm-conf-out'), 'assegnato ma non confermato: non ancora spuntato');
p = apri('erp_magazzino', 'scwm'); bene(p.fai('wc', {ordine: woOut, data: '2027-01-08'}), '/SCWM/TO_CONF OUTBOUND'); ok(fatto('ewm-conf-out') && nessunoDopo('ewm-adgi'), 'spunta prelievo');
caselle('ewm-adgi');
p = apri('erp_vendite', 'consegne'); const cons = p.S().consegne[p.S().consegne.length - 1].numero;
bene(p.fai('pg', {consegna: cons, data: '2027-01-08'}), 'VL02N uscita merci'); ok(fatto('ewm-adgi'), 'spunta uscita merci');
ok(PASSI.every(q => !q.fatto || q.fatto({S: p.S()})), 'alla fine tutti i passi con controllo sono spuntati');
p = apri('erp_magazzino', 'scwm'); p.lab.querySelector('[data-nodo="avvisi"]').click();
ok(/Nessun avviso/.test(p.testo()) && p.w.WM4.quadratura().every(q => q.ok), 'fine giornata: nessun avviso, IM = EWM');
// il pannello carica l'esercizio senza errori
const wp = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/magazzino/scwm', runScripts: 'outside-only'}).window, errp = [];
wp.addEventListener('error', ev => errp.push(ev.message));
wp.LAB_PAGINA = {chiave: CHIAVE, pagina: 'scwm', slot: 'erp-ft'}; if (memoria) wp.localStorage.setItem(CHIAVE, memoria);
try { LOGICA.concat(['app/blueprints/erp_magazzino/static/' + PAGINE.erp_magazzino]).forEach(f => wp.eval(R(f)));
  wp.MSA_GUIDA = {esercizio: 'ewm-flusso', chiave: CHIAVE, versione: 'vuoto', url: {'erp_magazzino.scwm': '/vuoto/s4/magazzino/scwm'}};
  wp.eval(ES); wp.eval(R('app/blueprints/guida/static/ragioneria.js')); wp.eval(R('app/blueprints/guida/static/pannello.js'));
} catch (x) { errp.push(x.message); }
ok(!errp.length, 'pannello della guida con l\'esercizio EWM senza errori ' + errp.join(' · '));

console.log((errori ? '❌ ' : '✅ ') + 'esercizio guidato EWM: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
