// Solo dati sintetici. node tests/cespiti-cessione-atomica.js
// Motore vero (nucleo + cespiti): una cessione rifiutata dalla contabilità (IVA di dicembre già liquidata) non deve lasciare
// il carrello «ceduto a metà»: resta in uso, senza quota registrata e senza numeri consumati; una volta rimosso il blocco si vende.
const fs = require('fs'), path = require('path'), assert = require('assert'), {JSDOM} = require('jsdom');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const w = new JSDOM('<!doctype html><div id="lab"></div>', {url: 'https://sim.local/vuoto/s4/cespiti/', runScripts: 'outside-only'}).window;
w.confirm = () => true;
['app/static/js/lab-motore.js', 'app/static/js/erp/nucleo.js', 'app/blueprints/erp_vendite/static/sd-logica.js', 'app/blueprints/erp_cespiti/static/ce-logica.js'].forEach(f => w.eval(read(f)));
w.SD4.avvia('cess-atomica-test');
const n = w.SD4.N; n.avvia({modo: 'costituzione', data: '2026-12-01'});
const CE = w.CE4, S = n.S, cliente = Object.keys(S.clienti)[0], fornitore = Object.keys(S.fornitori)[0];
CE.acquista({data: '2026-12-01', inFunzione: '2026-12-01', descrizione: 'Carrello elevatore elettrico', classe: 'MEZ', fornitore, importo: 12000});
const c = S.cespiti[0], reg0 = S.registrazioni.length, num0 = JSON.stringify(S.numeri), id0 = S.prossimoIdRegistrazione;
S.chiusura = {iva: [{dal: '2026-12-01', al: '2026-12-31'}]};          // liquidazione di dicembre già registrata
assert.throws(() => CE.cedi({cespite: c.codice, data: '2026-12-22', prezzo: 10500, cliente}), /IVA bloccata/);
assert.equal(c.cessione, null, 'il carrello non risulta ceduto');
assert.equal(c.ammortamenti.length, 0, 'nessuna quota rimasta');
assert.equal(S.registrazioni.length, reg0, 'nessuna scrittura rimasta');
assert.equal(JSON.stringify(S.numeri), num0, 'numeri non consumati'); assert.equal(S.prossimoIdRegistrazione, id0);
assert.equal(CE.elenco().filter(x => !x.cessione).length, 1, 'è ancora selezionabile nell\'elenco dei beni in uso');
delete S.chiusura;                                                   // blocco rimosso (storno della liquidazione)
CE.cedi({cespite: c.codice, data: '2026-12-22', prezzo: 10500, cliente});
assert.ok(c.cessione.contabile && c.cessione.differenza < 0, 'ceduta con minusvalenza');
console.log('OK cessione atomica sul motore vero: minusvalenza', c.cessione.differenza);
