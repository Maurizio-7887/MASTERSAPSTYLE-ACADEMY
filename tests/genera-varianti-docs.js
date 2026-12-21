/* Rigenera docs/VARIANTI_CASI_19_66.md (scritture attese) e la tabella dei parametri in docs/VARIANTI_PARAMETRI.md. Uso: node tests/genera-varianti-docs.js */
const fs=require('fs'),{JSDOM}=require('jsdom'),w=new JSDOM('',{runScripts:'outside-only'}).window;
const eur=n=>Number(n).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:'always'}),data=d=>d.split('-').reverse().join('/');
const casi=JSON.parse(fs.readFileSync('app/blueprints/varianti/attesi.json','utf8'));
fs.writeFileSync('docs/VARIANTI_CASI_19_66.md','# Ragioneria avanzata: scritture attese dei casi 19–66\n\nGenerato da `tests/genera-varianti-docs.js` a partire dai casi in uso. Importi in euro. I casi 57–62 sono le prove finali: questo file contiene le soluzioni, non va dato alle allieve.\n'+
 casi.map(c=>`\n## ${c.n} — ${c.titolo}\nLaboratorio: ${c.gruppo}${c.matrix?'; casistica: '+c.matrix:''}${c.prova?'; prova finale':''}.\n\n| Data | Documento | Operazione | Scrittura attesa |\n|---|---|---|---|\n`+
 c.operazioni.map(o=>`| ${data(o.data)} | ${o.doc} | ${o.titolo.replace(/^Caso \d+ · /,'')} | ${o.evento?'Controllo sui documenti, nessuna scrittura':o.righe.map(r=>`${r[1]==='DARE'?'D':'A'} ${r[0]} ${eur(r[2])}`).join('; ')} |`).join('\n')+'\n').join(''));
w.eval(fs.readFileSync('app/blueprints/varianti/static/var-parametri.js','utf8'));
const g={regola:'Regole in vigore, non legate all’anno',annuale:'Valori 2026 da aggiornare per il 2027 (ipotesi)',contratto:'Dati inventati per l’esercizio (non sono norme)'};
const d=w.VAR_PARAMETRI.dati;let conta={};
const corpo=Object.keys(g).map(s=>{const k=Object.keys(d).filter(x=>d[x].stato===s);conta[s]=k.length;return `\n## ${g[s]} (${k.length})\n\n| Parametro | Valore | Che cos’è | Fonte |\n|---|---:|---|---|\n`+k.map(x=>`| ${x} | ${String(d[x].valore).replace('.',',')} | ${d[x].nota} | [apri](${d[x].fonte}) |`).join('\n')+'\n';}).join('');
fs.writeFileSync('docs/VARIANTI_PARAMETRI.md','# Ragioneria avanzata: parametri usati nei calcoli\n\nGenerato da `tests/genera-varianti-docs.js`. Per cambiare un valore si modifica solo `app/blueprints/varianti/static/var-parametri.js`; poi `node tests/genera-varianti-attesi.js` riallinea gli importi attesi del pannello docente e delle prove. I collegamenti a una home page indicano l’ente, non l’articolo esatto.\n'+corpo);
console.log('OK',casi.length,'casi;',JSON.stringify(conta));
