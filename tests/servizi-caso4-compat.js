// Laboratorio «Aziende di servizi»: chi aveva già iniziato i tre casi prima del caso 4 (stato salvato senza i conti nuovi)
// riapre il laboratorio senza errori, ritrova il proprio lavoro e i propri passi, e può fare il caso 4.
// node tests/servizi-caso4-compat.js
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let errori = 0;
const ok = (c, m) => { if (!c) { errori++; console.log('✗ ' + m); } };
const CH = 'ferro-transenne-fi-2026-lab-srv-civilistico';
const nuova = () => { const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/servizi/', runScripts: 'outside-only'}).window;
  w.eval(R('app/static/js/lab-motore.js')); w.eval(R('app/blueprints/servizi/static/srv-logica.js')); return w; };
const val = f => typeof f[2] === 'string' ? f[2] : String(f[2]).replace('.', ',');

// 1) un'allieva ha fatto il caso 1 con il programma di prima: nel suo stato non ci sono i conti del caso 4
let w = nuova(), X = w.SRV;
X.avvia(CH);
X.caso(1).operazioni.forEach(op => { const v = {}; op.campi.forEach(f => v[f[0]] = val(f)); X.esegui(op.id, v); });
X.verifica(1);
const NUOVI = ['01.50', '02.50', '34', '44.20', '44.30', '46', '50', '57.20', '57.30'];
const vecchio = JSON.parse(w.localStorage.getItem(CH));
vecchio.pianoDeiConti = vecchio.pianoDeiConti.filter(c => NUOVI.indexOf(c.codice) < 0);
const regPrima = JSON.stringify(vecchio.registrazioni), srvPrima = JSON.stringify(vecchio.srv), contiPrima = vecchio.pianoDeiConti.length;

// 2) riapre il laboratorio aggiornato
w = nuova(); w.localStorage.setItem(CH, JSON.stringify(vecchio)); X = w.SRV;
let errore = null;
try { X.avvia(CH); } catch (e) { errore = e.message; }
ok(!errore, 'lo stato vecchio si apre senza errori (' + errore + ')');
const S = X.M().S;
ok(JSON.stringify(S.registrazioni) === regPrima, 'le scritture già fatte restano identiche');
ok(JSON.stringify(S.srv) === srvPrima, 'operazioni fatte e casi superati restano identici');
ok(S.pianoDeiConti.length === contiPrima + NUOVI.length && NUOVI.every(c => S.pianoDeiConti.some(x => x.codice === c)), 'si aggiungono solo i 9 conti del caso 4');
ok(S.pianoDeiConti.slice(0, contiPrima).every((c, i) => c.codice === vecchio.pianoDeiConti[i].codice && c.nome === vecchio.pianoDeiConti[i].nome), 'i conti esistenti non cambiano');

// 3) e può fare il caso 4 dall'inizio alla fine
X.caso(4).operazioni.forEach(op => { const v = {}; op.campi.forEach(f => v[f[0]] = val(f)); X.esegui(op.id, v); });
let msg = ''; try { msg = X.verifica(4); } catch (e) { msg = e.message; }
ok(/Caso 4 superato/.test(msg), 'caso 4 superato sullo stato vecchio (' + msg.replace(/<[^>]+>/g, '').slice(0, 120) + ')');
ok(S.srv.verificati[1] && S.srv.verificati[4], 'casi 1 e 4 superati, 2 e 3 ancora da fare');

// 4) la guida: i passi dei casi 1–3 restano agli stessi indici, il caso 4 si aggiunge in coda
w.eval('window.MSA_GUIDA = null;'); w.eval(R('app/blueprints/guida/static/esercizi/servizi-amministrazione.js'));
const P = w.MSA_ESERCIZIO.passi, n123 = X.CASI.filter(c => c.n < 4).reduce((t, c) => t + c.operazioni.length + 1, 0);
ok(P[0].id === 'Che cosa farai nei tre casi di Studio Delta', 'il primo passo conserva la sua chiave: le spunte salvate restano valide');
ok(P.slice(1, 1 + n123).every(p => /^Caso [123] ·/.test(p.g)) && P.slice(1 + n123).every(p => /^Caso 4 ·/.test(p.g)), 'casi 1–3 agli stessi indici di prima, caso 4 in coda');

// 5) le scelte fiscali da validare sono dichiarate all'allievo
const c4 = X.caso(4), testi = c4.briefing + ' ' + c4.operazioni.map(o => o.cosa).join(' ');
ok(/validate da un professionista/.test(c4.briefing) && /17-ter/.test(testi) && /fuori campo IVA/.test(testi), 'split payment, penale fuori campo IVA e ammortamento dichiarati «da validare»');

console.log(errori ? '❌ ' + errori + ' errori' : '✅ Aziende di servizi: stato salvato prima del caso 4 riaperto senza perdite, conti aggiunti, caso 4 completabile, passi 1–3 invariati');
process.exit(errori ? 1 : 0);
