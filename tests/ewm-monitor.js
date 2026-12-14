// EWM in S/4HANA sopra il magazzino W100: consegne in entrata/uscita, ordini di magazzino (regola di creazione, code, aree),
// assegnazione alle risorse, conferma dell'ordine intero (/SCWM/TO_CONF), avvisi, pagina /SCWM/MON. Parte dallo stato finale dell'esercizio magazziniere.
const fs = require('fs'), path = require('path'), os = require('os'), {execFileSync} = require('child_process'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let errori = 0, controlli = 0;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const no = (f, re, m) => { try { f(); ok(false, m + ': doveva essere rifiutato'); } catch (e) { ok(re.test(e.message), m + ' → ' + e.message); } };
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
const file = path.join(os.tmpdir(), 'msa-ewm-finale-' + process.pid + '.json');
execFileSync('node', [path.join(__dirname, 'esercizio-magazziniere.js'), 'senza-quiz'], {env: Object.assign({}, process.env, {MSA_STATO_FINALE: file}), stdio: 'ignore'});
let memoria = fs.readFileSync(file, 'utf8'); fs.unlinkSync(file);
try { execFileSync('git', ['checkout', '--', 'tests/magazziniere-finale.json'], {cwd: path.join(__dirname, '..'), stdio: 'ignore'}); } catch (e) { /* fuori da git */ }
const LOGICA = ['app/static/js/lab-motore.js', 'app/static/js/erp/nucleo.js', 'app/static/js/erp/ui.js', 'app/blueprints/erp_vendite/static/sd-logica.js', 'app/blueprints/erp_copa/static/copa-logica.js',
  'app/blueprints/erp_acquisti/static/mm-logica.js', 'app/blueprints/erp_produzione/static/pp-logica.js', 'app/blueprints/erp_costi/static/copc-logica.js', 'app/blueprints/erp_bpc/static/bpc-logica.js',
  'app/blueprints/erp_magazzino/static/wm-logica.js', 'app/blueprints/erp_magazzino/static/ewm-logica.js', 'app/blueprints/erp_magazzino/static/lotti-logica.js', 'app/blueprints/erp_inventario/static/inv-logica.js', 'app/blueprints/erp_spedizione/static/sp-logica.js'];
function apri(pagina) {
  const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/magazzino/scwm', runScripts: 'outside-only'}).window;
  w.localStorage.setItem(CHIAVE, memoria); w.confirm = () => true;
  w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina || 'scwm', slot: 'erp-ft'};
  LOGICA.forEach(f => { try { w.eval(R(f)); } catch (e) { if (!/bpc|copc/.test(f)) throw e; } });
  if (pagina) w.eval(R('app/blueprints/erp_magazzino/static/wm-pagine.js'));
  const N = w.SD4.avvia(CHIAVE);
  return {w, N, S: () => N.S, lab: w.document.getElementById('lab'), salva: () => { N.salva(); memoria = w.localStorage.getItem(CHIAVE); }};
}
let p = apri(), X = p.w.EWM4, WM = p.w.WM4, S = p.S;
ok(WM.attivo() && WM.quadratura().every(q => q.ok), 'partenza: WMS attivo, IM = EWM');
const e0 = X.assegna();
ok(S().wm.compiti.every(t => t.wo), 'ogni compito ha il suo ordine di magazzino (' + S().wm.compiti.length + ' compiti, ' + e0.ordini.length + ' ordini)');
ok(e0.ordini.every(o => o.compiti.length <= X.MAX && X.compiti(o).every(t => t.tipo === o.tipo && (t.rif || '') === o.rif)), 'regola di creazione: al massimo 5 compiti, stesso processo e documento');
ok(e0.ordini.every(o => X.CODE[o.tipo] === o.coda), 'ogni ordine nella coda del suo processo');
const n0 = e0.ordini.length; X.assegna(); ok(X.ordini().length === n0, 'riassegnare non crea doppioni');
ok(X.inEntrata().length > 0 && X.inEntrata().every(d => d.compiti > 0), 'consegne in entrata dalle entrate merci (' + X.inEntrata().length + ')');
ok(X.inUscita().length > 0 && X.inUscita().every(d => d.stato), 'consegne in uscita dalle consegne di vendita (' + X.inUscita().map(d => d.stato).join(' | ') + ')');
// una nuova entrata di ferro: 3 fasci da 1000 kg → 3 compiti di messa a posto in un solo ordine di magazzino
const date = [].concat(S().wm.compiti.map(t => t.confermato || t.creato), (S().registrazioni || []).map(r => r.data)).filter(Boolean).sort();
const oggi = (() => { const d = new Date(date[date.length - 1] + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); })();
p.w.MM4.ordine({fornitore: 'F100', materiale: 'FERRO', qta: '3000', prezzo: '0.95', data: oggi});
const oa = S().acquisti[S().acquisti.length - 1]; if (oa.rilascio && oa.rilascio.stato === 'bloccato') p.w.MM4.rilascia({ordine: oa.numero, data: oggi});
p.w.MM4.entrata({ordine: oa.numero, data: oggi}); p.salva();
p = apri(); X = p.w.EWM4; WM = p.w.WM4; S = p.S;
const nuovi = WM.aperti().filter(t => t.tipo === 'PUTAWAY' && t.creato === oggi && t.mat === 'FERRO');
ok(nuovi.length === 3, 'MIGO 101 di 3.000 kg: 3 compiti di messa a posto');
const wo = X.ordini(o => o.tipo === 'PUTAWAY' && !X.chiuso(o) && o.creato === oggi);
ok(wo.length >= 1 && wo.every(o => o.coda === 'INBOUND') && wo.reduce((t, o) => t + o.compiti.length, 0) === 3, 'ordini di magazzino INBOUND con i 3 compiti (' + wo.map(o => o.numero + ':' + o.area + ':' + o.compiti.length).join(', ') + ')');
const prdi = X.inEntrata()[0];
ok(prdi.aperti === 3 && /da mettere a posto/.test(prdi.stato), 'la consegna in entrata è da mettere a posto');
no(() => X.assegnaRisorsa({ordine: wo[0].numero, risorsa: ''}), /risorsa/, 'assegnazione senza risorsa rifiutata');
no(() => X.assegnaRisorsa({ordine: '1', risorsa: 'MAG02 Sara'}), /inesistente/, 'ordine inesistente rifiutato');
X.assegnaRisorsa({ordine: wo[0].numero, risorsa: 'MAG02 Sara'});
ok(X.ordine(wo[0].numero).risorsa === 'MAG02 Sara' && /assegnato/.test(X.stato(X.ordine(wo[0].numero))), 'ordine assegnato a Sara');
const regs = S().registrazioni.length, im = S().giacenze.FERRO;
wo.forEach(o => X.confermaOrdine({ordine: o.numero, data: oggi}));
ok(nuovi.every(t => S().wm.compiti.find(x => x.numero === t.numero).stato === 'confermato'), '/SCWM/TO_CONF: tutti i compiti confermati');
ok(S().wm.compiti.find(x => x.numero === wo[0].compiti[0]).risorsa === 'MAG02 Sara', 'i compiti portano la risorsa dell\'ordine');
ok(S().registrazioni.length === regs && S().giacenze.FERRO === im && WM.quadratura().every(q => q.ok), 'nessuna scrittura, IM invariato, IM = EWM');
ok(wo.every(o => /^C/.test(X.stato(o))) && /completata/.test(X.inEntrata()[0].stato), 'ordini confermati e messa a posto completata');
no(() => X.confermaOrdine({ordine: wo[0].numero, data: oggi}), /non ha compiti/, 'un ordine già confermato non si riconferma');
no(() => X.assegnaRisorsa({ordine: wo[0].numero, risorsa: 'MAG01 Marco'}), /già tutto confermato/, 'non si assegna un ordine finito');
ok(Array.isArray(X.avvisi(oggi)) && !X.avvisi(oggi).some(a => /non quadrano/.test(a.testo)), 'avvisi: nessun problema di quadratura');
p.salva();
// la pagina /SCWM/MON
p = apri('scwm');
const txt = () => p.lab.textContent;
ok(/\/SCWM\/MON/.test(txt()) && /Consegne in entrata/.test(txt()) && /Ordini di magazzino/.test(txt()) && /\/SCWM\/TO_CONF/.test(txt()), 'pagina con albero, assegnazione e conferma');
['prdi', 'prdo', 'wo', 'wt', 'stock', 'risorse', 'avvisi'].forEach(k => {
  const b = p.lab.querySelector('[data-nodo="' + k + '"]'); ok(!!b, 'nodo ' + k); if (!b) return; b.click();
  ok(p.lab.querySelector('[data-nodo="' + k + '"]').textContent.startsWith('▾'), 'nodo ' + k + ' aperto');
});
p.lab.querySelector('[data-nodo="risorse"]').click(); ok(/MAG02 Sara/.test(txt()) && /INBOUND/.test(txt()), 'nodo risorse con code e magazzinieri');
p.lab.querySelector('[data-nodo="prdi"]').click(); ok(/messa a posto completata/.test(txt()), 'nodo consegne in entrata');
ok(!!p.lab.querySelector('#wr-ordine') && !!p.lab.querySelector('#wc-data'), 'moduli di assegnazione e conferma');
const err = []; p.w.addEventListener('error', ev => err.push(ev.message)); ok(!err.length, 'nessun errore nella pagina');
console.log((errori ? '❌ ' : '✅ ') + 'EWM monitor e ordini di magazzino: ' + controlli + ' controlli' + (errori ? ', ' + errori + ' errori' : ''));
process.exit(errori ? 1 : 0);
