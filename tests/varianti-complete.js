/* Regressione estesa: le operazioni guidate sono svolte esclusivamente via DOM
   con i valori del suggeritore. Le prove sono compilate da chiavi documentali,
   e le verifiche economiche indipendenti coprono gli importi del mandato. */
const assert=require('node:assert/strict'),fs=require('fs'),{JSDOM}=require('jsdom');
const w=new JSDOM('<!doctype html><body><main id="lab"></main></body>',{url:'https://test.local/vuoto/varianti/',runScripts:'outside-only'}).window;
const B='app/blueprints/varianti/static/',G='app/blueprints/guida/static/',key='ferro-transenne-fi-2026-lab-var-civilistico';
const load=p=>w.eval(fs.readFileSync(p,'utf8'));
load('app/static/js/lab-motore.js');load('app/static/js/erp/norme-fiscali.js');
['parametri','conti','professionisti','catalogo','iva','banca','personale','estero','cespiti','bilancio','perfezionamenti','prove','didattica','documenti','motore'].forEach(f=>load(B+'var-'+f+'.js'));
const X=w.VAR;X.avvia(key);
const before={erp:'{"registrazioni":[{"id":7}]}',srv:'{"registrazioni":[{"id":8}]}'};
for(const [slot,value] of Object.entries(before))w.localStorage.setItem('test-'+slot,value);
assert.equal(X.CASI.length,66);assert.equal(new Set(X.CASI.map(c=>c.n)).size,66);
const soluzioni=Object.fromEntries(JSON.parse(fs.readFileSync('app/blueprints/varianti/attesi.json','utf8')).filter(c=>c.prova).flatMap(c=>c.operazioni.map(o=>[o.id,o])));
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
assert.equal(Object.keys(stato().var.verificati).length,60);
function vals(op){return Object.fromEntries(op.campi.map(f=>[f[0],f[2]]));}
(async()=>{
// ── PROVE: il browser non conosce le soluzioni; risponde un finto server con le stesse chiavi di quello vero (tests/test_varianti_server.py) ──
const pubblico=fs.readFileSync(B+'var-prove.js','utf8');
for(const c of X.perGruppo('prova'))for(const o of c.operazioni){assert.ok(o.campi.every(f=>f[2]===null&&f[3]===''),o.id);assert.equal(o.righe,undefined);}
assert.ok(!/"righe"|"valori"/.test(pubblico));
w.VAR_PROVA_SERVER=corpo=>{const o=soluzioni[corpo.operazione],n=x=>Number(String(x).replace(',','.'));
 const ok=Object.entries(o.valori).every(([k,v])=>typeof v==='number'?Math.abs(n(corpo.valori[k])-v)<.005:corpo.valori[k]===v)&&(o.evento||JSON.stringify(corpo.righe.map(r=>[r.conto,r.lato,n(r.importo)]))===JSON.stringify(o.righe));
 return ok?{ok:true,valori:o.valori,righe:o.righe,data:o.data,stato:o.stato,iva:o.iva,cespite:o.cespite}:{ok:false,messaggio:'Non è ancora giusto.'};};
const pausa=()=>new Promise(r=>setImmediate(r));
for(const c of X.perGruppo('prova')){
 cur='';goto('prova');w.document.querySelector('[data-caso="'+c.n+'"]').click();
 assert.ok(!w.document.querySelector('#var-verifica').textContent.includes('Atteso'));
 await assert.rejects(X.registraProva(c.operazioni[0].id,{},[]),/Non è ancora giusto/);
 assert.throws(()=>X.esegui(c.operazioni[0].id,{}),/prova/);
 assert.equal(!!X.X().fatte[c.operazioni[0].id],false);
 for(const [k,o] of c.operazioni.entries()){
  const pref='c'+c.n+'o'+k,s=soluzioni[o.id];
  for(const [name,value] of Object.entries(s.valori))w.document.getElementById(pref+'-'+name).value=typeof value==='number'?String(value).replace('.',','):value;
  const tr=[...w.document.querySelectorAll('[data-prova-righe="'+k+'"] tbody tr')];assert.ok(s.evento||tr.length>=s.righe.length,o.id+' poche righe');
  s.righe.forEach((r,i)=>{const q=n=>tr[i].querySelector('[data-pn="'+n+'"]');q('conto').value=r[0];q('lato').value=r[1];q('importo').value=String(r[2]).replace('.',',');assert.equal(q('conto').value,r[0],'conto disponibile '+r[0]);});
  w.document.querySelector('[data-prefisso="'+pref+'"] [data-azione="'+o.id+'"]').click();await pausa();await pausa();
  assert.ok(X.X().fatte[o.id],o.id+' '+(w.document.querySelector('.lab-esito.ko')||{}).textContent);
 }
 w.document.querySelector('[data-prefisso="vf'+c.n+'"] [data-azione="vf"]').click();
 assert.ok(X.X().verificati[c.n]);
 assert.equal(X.X().tentativi[c.n],1);
}
const S=stato();assert.equal(Object.keys(S.var.verificati).length,66);
assert.ok(S.registrazioni.every(x=>x.righe.length&&x.righe.every(r=>r.importo>0)&&Math.abs(x.righe.reduce((a,r)=>a+(r.dareAvere==='DARE'?r.importo:-r.importo),0))<.005));
for(const c of X.CASI)assert.ok(X.controlli(c.n).every(x=>x.ok),c.titolo);
// Golden values obtained from the ledger, not the scenario reference arrays.
const saldo=(n,k)=>X.saldoCaso(n,k);
assert.equal(saldo(28,'01.20'),22640);assert.equal(saldo(28,'14'),1830.4);assert.equal(saldo(28,'54.30'),566);assert.equal(saldo(28,'54.20'),339.6);
assert.equal(saldo(30,'58'),6.10);assert.equal(saldo(30,'10'),50603.90);
assert.equal(saldo(44,'12'),11000);assert.equal(saldo(44,'14'),2420);
assert.equal(saldo(29,'25.10'),0);assert.equal(saldo(32,'25.20'),1500);
assert.equal(saldo(53,'29.30'),0);assert.equal(saldo(53,'10'),40000);assert.equal(saldo(56,'25'),440);assert.equal(saldo(66,'25.20'),140);assert.equal(saldo(66,'29'),0);
assert.equal(saldo(31,'60'),98.63);assert.equal(saldo(31,'39.80'),0);assert.equal(saldo(20,'87'),2);assert.equal(saldo(27,'14'),224.4);assert.equal(saldo(65,'81.10'),172.5);
assert.equal(X.X().eventi['v28-fisco'].valori.ded,1134.16);assert.equal(X.X().eventi['v28-fisco'].valori.variazione,5449.44);assert.equal(X.X().eventi['v65-cong'],undefined);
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
X.avvia(key);assert.equal(Object.keys(X.X().verificati).length,66);
// ogni errore tipico è riconosciuto davvero: caso esistente, casella esistente, valore diverso da quello giusto
for(const [re,campo,valore,testo] of w.VAR_DIDATTICA.ERRORI){
 const ops=X.CASI.filter(c=>!c.prova).flatMap(c=>c.operazioni).filter(o=>re.test(o.id));assert.ok(ops.length,String(re));
 for(const o of ops){const f=o.campi.find(f=>f[0]===campo);assert.ok(f,o.id+' '+campo);if(Math.abs(f[2]-valore)>=.005)assert.ok(w.VAR_DIDATTICA.diagnosi(o,f,valore).includes(testo),o.id+' '+campo);}
 assert.ok(ops.some(o=>Math.abs(o.campi.find(f=>f[0]===campo)[2]-valore)>=.005),String(re));
}
// spiegazioni leggibili: nessuna casella guidata resta con una nota di una parola
for(const c of X.CASI.filter(c=>!c.prova))for(const o of c.operazioni)for(const f of o.campi)assert.ok(f[3].length>=15,o.id+' '+f[0]+': '+f[3]);
for(const c of X.CASI.filter(c=>!c.prova)){const s=w.VAR_DIDATTICA.storia(c);assert.ok(s[0].length>30&&s[1].length>30,'storia del caso '+c.n);}
// un'altra scheda registra: questa si riallinea e non sovrascrive
w.localStorage.removeItem(key);X.avvia(key);const uno=X.CASI[0].operazioni[0];X.esegui(uno.id,vals(uno));
const conUno=w.localStorage.getItem(key);w.localStorage.setItem(key,'');w.localStorage.removeItem(key);X.avvia(key);   // scheda vecchia, vuota
w.localStorage.setItem(key,conUno);const due=X.CASI[1].operazioni[0];
assert.throws(()=>X.esegui(due.id,vals(due)),/altra scheda/);assert.ok(X.X().fatte[uno.id]);X.esegui(due.id,vals(due));assert.ok(X.X().fatte[uno.id]&&X.X().fatte[due.id]);
// errori e tempo restano nello stato, per il docente
const tre=X.CASI[3].operazioni[0];assert.throws(()=>X.esegui(tre.id,{...vals(tre),iva:'440'}),/va scritto/);assert.equal(X.X().errori[tre.id].n,1);X.aggiungiTempo(4,15);X.salva();assert.equal(stato().var.tempi[4],15);
if(process.env.VAR_FIXTURE)fs.writeFileSync(process.env.VAR_FIXTURE,JSON.stringify(S));
console.log('OK: 66 casi (60 guidati + 6 prove), '+guidati+' passi verificati, '+S.registrazioni.length+' scritture quadrate, '+Object.keys(S.var.eventi).length+' controlli documentali, registri e saldi verificati.');
w.close();   // ferma il contatore del tempo della pagina
})().catch(e=>{console.error(e);process.exit(1);});
