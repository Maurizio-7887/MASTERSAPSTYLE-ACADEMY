// Solo dati sintetici. node tests/pulizia-cespiti-stato.js crea|verifica <file.json>
// crea: stato come quello di un'allieva che, non riuscendo a vendere il carrello della guida, ne ricompra tre copie e vende quelle.
// verifica: dopo la pulizia docente il motore vero riparte: il carrello originale è in uso e si vende con la minusvalenza attesa.
const fs = require('fs'), path = require('path'), assert = require('assert'), {JSDOM} = require('jsdom');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const [modo, file] = process.argv.slice(2);
const w = new JSDOM('<!doctype html><div id="lab"></div>', {url: 'https://sim.local/vuoto/s4/cespiti/', runScripts: 'outside-only'}).window;
w.confirm = () => true;
if (modo === 'verifica') w.localStorage.setItem('pulizia-test', fs.readFileSync(file, 'utf8'));
['app/static/js/lab-motore.js', 'app/static/js/erp/nucleo.js', 'app/blueprints/erp_vendite/static/sd-logica.js', 'app/blueprints/erp_cespiti/static/ce-logica.js'].forEach(f => w.eval(read(f)));
w.SD4.avvia('pulizia-test');
const n = w.SD4.N, CE = w.CE4;
const saldo = c => n.S.registrazioni.reduce((t, r) => t + r.righe.filter(x => x.conto === c).reduce((u, x) => u + (x.dareAvere === 'DARE' ? x.importo : -x.importo), 0), 0);
if (modo === 'crea') {
  n.avvia({modo: 'costituzione', data: '2026-12-01'});
  const S = n.S, cliente = Object.keys(S.clienti)[0], fornitore = Object.keys(S.fornitori)[0];
  CE.acquista({data: '2026-12-01', inFunzione: '2026-12-01', descrizione: 'Carrello elevatore elettrico', classe: 'MEZ', fornitore, importo: 12000, rif: 'MA-104'});
  CE.acquista({data: '2026-12-01', inFunzione: '2026-12-01', descrizione: 'Sega circolare', classe: 'IMP', fornitore, importo: 2000, rif: 'MA-105'});
  [100, 101, 102].forEach(k => {
    const r = CE.acquista({data: '2026-12-01', inFunzione: '2026-12-01', descrizione: 'carrello elevatore elettrico', classe: 'MEZ', fornitore, importo: 12000, rif: 'MA-2026-' + k});
    CE.cedi({cespite: S.cespiti[S.cespiti.length - 1].codice, data: '2026-12-22', prezzo: 10500, cliente});
  });
  fs.writeFileSync(file, JSON.stringify(S));
  console.log('stato creato:', S.cespiti.map(c => c.codice).join(' '), '· scritture', S.registrazioni.length);
} else {
  const S = n.S;
  assert.deepEqual(S.cespiti.map(c => c.descrizione), ['Carrello elevatore elettrico', 'Sega circolare'], 'restano solo i due beni della guida');
  assert.equal(Math.round(saldo('03')), 12000, 'conto 03: solo il carrello originale');
  assert.equal(Math.round(saldo('04')), 0, 'fondo carrelli vuoto'); assert.equal(Math.round(saldo('46')), 0, 'nessuna minusvalenza rimasta');
  assert.equal(Math.round(saldo('11')), 0, 'nessun credito verso l\'acquirente'); assert.equal((S.fattureServizi || []).length, 0);
  const c = S.cespiti[0], cliente = Object.keys(S.clienti)[0];
  CE.cedi({cespite: c.codice, data: '2026-12-22', prezzo: 10500, cliente});
  assert.equal(c.cessione.differenza, -1300, 'minusvalenza 1.300 come nella guida');
  console.log('OK dopo la pulizia il carrello', c.codice, 'si vende: minusvalenza', c.cessione.differenza);
}
