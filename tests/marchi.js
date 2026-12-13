// Nessun marchio commerciale nei testi del corso Master ERP Enterprise (simulatore proprietario: contenuti, procedure e codici
// transazione sì, marchi no). Esclusi i corsi di ragioneria che confrontano apertamente i software reali. node tests/marchi.js
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '..');
const ESCLUSI = ['app/blueprints/ragioneria_quiz/', 'app/blueprints/ragioneria_internazionale/'];
const MARCHI = /(?<![\w/])(SAP|S\/4HANA|S\/4|Fiori|Dynamics|Business Central|Microsoft)(?![\w])/;
const EST = new Set(['.html', '.js', '.py', '.json', '.md', '.css', '.txt']);
const trovati = [];
(function giro(dir) {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n), rel = path.relative(root, p).split(path.sep).join('/');
    if (n === '__pycache__' || ESCLUSI.some(e => (rel + '/').startsWith(e))) continue;
    if (fs.statSync(p).isDirectory()) { giro(p); continue; }
    if (!EST.has(path.extname(n))) continue;
    fs.readFileSync(p, 'utf8').split('\n').forEach((r, i) => { const m = r.match(MARCHI); if (m) trovati.push(rel + ':' + (i + 1) + ' «' + m[1] + '»'); });
  }
})(path.join(root, 'app'));
['simulatore-vuoto.html', 'simulatore-completo.html'].forEach(f => fs.readFileSync(path.join(root, 'sorgenti', f), 'utf8').split('\n').forEach((r, i) => { const m = r.match(MARCHI); if (m) trovati.push('sorgenti/' + f + ':' + (i + 1)); }));
trovati.slice(0, 20).forEach(t => console.log('✗ marchio in ' + t));
console.log(trovati.length ? '✗ ' + trovati.length + ' marchi commerciali nei testi' : '✓ nessun marchio commerciale nei testi del corso');
process.exit(trovati.length ? 1 : 0);
