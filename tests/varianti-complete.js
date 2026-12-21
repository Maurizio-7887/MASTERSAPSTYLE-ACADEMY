/* Regressione estesa: le operazioni guidate sono svolte esclusivamente via DOM
   con i valori del suggeritore. Le prove sono compilate da chiavi documentali,
   e le verifiche economiche indipendenti coprono gli importi del mandato. */
const assert=require('node:assert/strict'),fs=require('fs'),{JSDOM}=require('jsdom');
const w=new JSDOM('<!doctype html><body><main id="lab"></main></body>',{url:'https://test.local/vuoto/varianti/',runScripts:'outside-only'}).window;
const B='app/blueprints/varianti/static/',G='app/blueprints/guida/static/',key='ferro-transenne-fi-2026-lab-var-civilistico';
const load=p=>w.eval(fs.readFileSync(p,'utf8'));
load('app/static/js/lab-motore.js');load('app/static/js/erp/norme-fiscali.js');
['parametri','conti','professionisti','catalogo','iva','banca','personale','estero','cespiti','bilancio','perfezionamenti','motore'].forEach(f=>load(B+'var-'+f+'.js'));
const X=w.VAR;X.avvia(key);
const before={erp:'{"registrazioni":[{"id":7}]}',srv:'{"registrazioni":[{"id":8}]}'};
for(const [slot,value] of Object.entries(before))w.localStorage.setItem('test-'+slot,value);
assert.equal(X.CASI.length,64);assert.equal(new Set(X.CASI.map(c=>c.n)).size,64);
assert.equal(Object.keys(X.GRUPPI).length,6);assert.equal(X.perGruppo('prova').length,6);
assert.equal(new Set(X.CONTI.map(c=>c[0])).size,X.CONTI.length);
load(G+'esercizi/varianti-amministrazione.js');const E=w.MSA_ESERCIZIO;
const stato=()=>JSON.parse(w.localStorage.getItem(key));
const page=nome=>{w.LAB_PAGINA={chiave:key,pagina:nome,slot:'lab-var'};load(B+'var-pagine.js')};
let cur='';function goto(name){if(name!==cur){cur=name;page(name);}}
let guidati=0;
for(const step of E.passi){
 if(!step.punti)continue;
 goto(step.dove.ep.split('.')[1]);
 assert.equal(!!step.fatto({S:X.M().S}),false,step.titolo);
 for(const d of step.punti){let el=w.document.querySelector(d.sel);assert.ok(el,step.titolo+' '+d.sel);if(d.t==='pulsante')el.click();else{el.value=String(d.valore);el.dispatchEvent(new w.Event('change',{bubbles:true}));}}
 assert.ok(!w.document.querySelector('.lab-esito.ko'),step.titolo+' '+(w.document.querySelector('.lab-esito.ko')||{}).textContent);
 assert.ok(step.fatto({S:stato()}),step.titolo);guidati++;
}
assert.equal(Object.keys(stato().var.verificati).length,58);
function vals(op){return Object.fromEntries(op.campi.map(f=>[f[0],f[2]]));}
for(const c of X.perGruppo('prova')){
 goto('prova');w.document.querySelector('[data-caso="'+c.n+'"]').click();
 assert.ok(!w.document.querySelector('#var-verifica').textContent.includes('Atteso'));
 const op=c.operazioni[0],v=vals(op),field=op.campi[1][0];v[field]=999999;
 assert.throws(()=>X.esegui(op.id,v),/Dati non coerenti/);
 assert.equal(!!X.X().fatte[op.id],false);
 for(const [k,o] of c.operazioni.entries()){
  const pref='c'+c.n+'o'+k;
  for(const [name,value] of Object.entries(vals(o)))w.document.getElementById(pref+'-'+name).value=typeof value==='number'?String(value).replace('.',','):value;
  w.document.querySelector('[data-prefisso="'+pref+'"] [data-azione="'+o.id+'"]').click();
  assert.ok(!w.document.querySelector('.lab-esito.ko'),o.id+' '+(w.document.querySelector('.lab-esito.ko')||{}).textContent);
 }
 w.document.querySelector('[data-prefisso="vf'+c.n+'"] [data-azione="vf"]').click();
 assert.ok(X.X().verificati[c.n]);
 assert.equal(X.X().tentativi[c.n],1);
}
const S=stato();assert.equal(Object.keys(S.var.verificati).length,64);
assert.ok(S.registrazioni.every(x=>x.righe.length&&x.righe.every(r=>r.importo>0)&&Math.abs(x.righe.reduce((a,r)=>a+(r.dareAvere==='DARE'?r.importo:-r.importo),0))<.005));
for(const c of X.CASI)assert.ok(X.controlli(c.n).every(x=>x.ok),c.titolo);
// Golden values obtained from the ledger, not the scenario reference arrays.
const saldo=(n,k)=>X.saldoCaso(n,k);
assert.equal(saldo(28,'01.20'),22640);assert.equal(saldo(28,'14'),1760);
assert.equal(saldo(30,'58'),6.10);assert.equal(saldo(30,'10'),50603.90);
assert.equal(saldo(44,'12'),11000);assert.equal(saldo(44,'14'),2420);
assert.equal(saldo(29,'25.10'),0);assert.equal(saldo(32,'25.20'),1500);
assert.equal(saldo(53,'29.30'),0);assert.equal(saldo(53,'10'),40000);assert.equal(saldo(56,'25.20'),440);
assert.equal(saldo(45,'01'),0);assert.equal(saldo(48,'01'),24000);assert.equal(saldo(49,'02.90'),-3000);
assert.equal(saldo(50,'44'),-3000);assert.equal(saldo(51,'54'),2400);
const pos=S.registrazioni.find(x=>x.operazione==='v30-accredito');assert.equal(pos.righe.find(x=>x.conto==='10').importo,603.90);
const acc=S.registrazioni.find(x=>x.operazione==='v29-acconto');assert.equal(acc.righe.find(x=>x.conto==='25.10').importo,3520);
const div=S.registrazioni.find(x=>x.operazione==='v53-paga');assert.equal(div.righe.find(x=>x.conto==='10').importo,7400);assert.equal(div.righe.find(x=>x.conto==='29.30').importo,2600);
assert.ok(S.var.eventi['v20-blocco']);assert.ok(S.var.eventi['v32-blocco']);assert.ok(S.var.eventi['v63-com']);
assert.throws(()=>X.esegui('v29-acconto',vals(X.operazione('v29-acconto').op)),/già registrata/);
assert.throws(()=>X.esegui('v32-f24',vals(X.operazione('v32-f24').op)),/già registrata/);
assert.equal(X.registroIVA(22).filter(y=>y.td==='TD16').length,1);assert.equal(X.registroIVA(43).filter(y=>y.td==='TD17').length,1);
assert.equal(X.registroIVA(44).filter(y=>y.td==='BOLLETTA').length,1);
assert.equal(X.registroIVA(44).reduce((t,y)=>t+y.detraibile,0),2420);
assert.equal(X.riepilogoIVA(56).reduce((t,y)=>t+y.saldo,0),440);
assert.equal(X.registroCespiti(48).at(-1).residuo,13500);
assert.equal(X.registroCespiti(45).at(-1).stato,'Radiato');
for(const [slot,value] of Object.entries(before))assert.equal(w.localStorage.getItem('test-'+slot),value);
X.avvia(key);assert.equal(Object.keys(X.X().verificati).length,64);
if(process.env.VAR_FIXTURE)fs.writeFileSync(process.env.VAR_FIXTURE,JSON.stringify(S));
console.log('OK: 64 casi (58 guidati + 6 prove), '+guidati+' passi verificati, '+S.registrazioni.length+' scritture quadrate, '+Object.keys(S.var.eventi).length+' controlli documentali, registri e saldi verificati.');
