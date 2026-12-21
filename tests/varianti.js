const assert=require('node:assert/strict'), fs=require('node:fs'), {JSDOM}=require('jsdom');
const w=new JSDOM('<!doctype html><body><main id="lab"></main></body>',{url:'https://test.local/vuoto/varianti/',runScripts:'outside-only'}).window;
const B='app/blueprints/varianti/static/', G='app/blueprints/guida/static/';
const load=p=>w.eval(fs.readFileSync(p,'utf8'));
load('app/static/js/lab-motore.js');
['var-parametri.js','var-conti.js','var-professionisti.js','var-didattica.js','var-documenti.js','var-motore.js'].forEach(f=>load(B+f));
const X=w.VAR,key='ferro-transenne-fi-2026-lab-var-civilistico';
const expected=[
[80,457.6,2537.6,400,0,2137.6],[40,448.8,2488.8,400,0,2088.8],[100,462,2562,400,0,2162],
[80,457.6,2537.6,416,0,2121.6],[0,440,2440,400,0,2040],[0,0,2002,0,0,2002],
[80,0,2082,0,0,2082],[80,0,2082,0,0,2082],[0,0,2000,400,0,1600],
[0,0,2000,400,168.6,1431.4],[0,440,2440,230,170,2040],[0,440,2440,92,170,2178],
[0,0,2002,0,170,1832],[0,440,2440,0,0,2440],[80,457.6,2635.6,400,0,2235.6],[92,526.24,2918.24,460,0,2458.24]
];
X.CASI.slice(0,16).forEach((c,i)=>{let v=c.risultato;assert.deepEqual([v.cassa+v.rivalsa,v.iva,v.totale,v.ritenuta,v.quotaINPS+v.quotaENA,v.netto],expected[i],c.titolo)});
assert.equal(X.CASI[16].risultato.netto,1360.18);assert.equal(X.CASI[17].risultato.bollo,0);
const erp='ferro-transenne-fi-2026-erp-ft-civilistico',srv='ferro-transenne-fi-2026-lab-srv-civilistico';
w.localStorage.setItem(erp,'{"lab":"erp","registrazioni":[{"id":123}]}');w.localStorage.setItem(srv,'{"lab":"srv","registrazioni":[{"id":77}]}');
const prima=[w.localStorage.getItem(erp),w.localStorage.getItem(srv)];
X.avvia(key);
let c=X.CASI[3], op=c.operazioni[0], vals=o=>Object.fromEntries(o.campi.map(f=>[f[0],f[2]]));
assert.throws(()=>X.esegui(c.operazioni[1].id,vals(c.operazioni[1])),/Prima devi/);
assert.throws(()=>X.esegui(op.id,{...vals(op),profilo:'CASSA'}),/va scritto/);
assert.throws(()=>X.esegui(op.id,{...vals(op),data:'2027-01-16'}),/va scritto/);
assert.throws(()=>X.esegui(op.id,{...vals(op),totale:''}),/casella vuota/);
assert.equal(X.M().S.registrazioni.length,0);
const original=X.M().salva;X.M().salva=()=>{throw Error('interruzione simulata')};
assert.throws(()=>X.esegui(op.id,vals(op)),/interruzione/);assert.equal(X.M().S.registrazioni.length,0);assert.equal(Object.keys(X.X().fatte).length,0);X.M().salva=original;
load(G+'esercizi/varianti-amministrazione.js');const E=w.MSA_ESERCIZIO;
assert.equal(E.codice,'varianti-amministrazione');
const stato=()=>JSON.parse(w.localStorage.getItem(key));
const pagina=nome=>{w.LAB_PAGINA={chiave:key,pagina:nome,slot:'lab-var'};load(B+'var-pagine.js')};
pagina('casi');for(const p of E.passi){if(!p.punti)continue;assert.equal(!!p.fatto({S:X.M().S}),false,p.titolo);for(const d of p.punti){const el=w.document.querySelector(d.sel);assert.ok(el,p.titolo+' '+d.sel);if(d.t==='pulsante')el.click();else {el.value=String(d.valore);el.dispatchEvent(new w.Event('change',{bubbles:true}));}}assert.ok(!w.document.querySelector('.lab-esito.ko'),p.titolo+' '+(w.document.querySelector('.lab-esito.ko')||{}).textContent);assert.ok(p.fatto({S:stato()}),p.titolo);}
const S=stato();assert.equal(Object.keys(S.var.verificati).length,18);
assert.ok(S.registrazioni.every(x=>x.righe.every(r=>r.importo>0)&&Math.abs(x.righe.reduce((a,r)=>a+(r.dareAvere==='DARE'?r.importo:-r.importo),0))<.005));
for(const c of X.CASI){assert.ok(X.controlli(c.n).every(x=>x.ok),c.titolo);assert.ok(c.risultato.ritenuta||!c.operazioni.some(x=>x.id.endsWith('-f24')&&!c.risultato.inps));}
assert.deepEqual([w.localStorage.getItem(erp),w.localStorage.getItem(srv)],prima);
assert.throws(()=>X.esegui(op.id,vals(op)),/già registrata/);
X.avvia(key);assert.equal(Object.keys(X.X().verificati).length,18);
pagina('giornale');assert.match(w.document.querySelector('#lab').textContent,/Bilancio di verifica/);
if (process.env.VAR_FIXTURE) fs.writeFileSync(process.env.VAR_FIXTURE, JSON.stringify(S));
console.log('OK varianti: 16 confronti al centesimo, 18 casi indipendenti seguendo la guida, '+S.registrazioni.length+' scritture quadrate, rollback e ripresa, archivi storici identici.');
w.close();   // ferma il contatore del tempo della pagina
