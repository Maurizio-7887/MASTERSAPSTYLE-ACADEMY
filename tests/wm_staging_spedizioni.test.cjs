'use strict';
// Motori ERP reali, browser/storage isolati; nessun dispositivo fisico.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const files=['app/static/js/lab-motore.js','app/static/js/erp/nucleo.js','app/static/js/erp/ui.js','app/blueprints/erp_vendite/static/sd-logica.js','app/blueprints/erp_magazzino/static/wm-logica.js','app/blueprints/erp_spedizione/static/sp-logica.js','app/blueprints/erp_innovazione/static/in-logica.js'];
const code=files.map(read),DATE='2027-01-05';
function fixture(){
  const local={},lab={dataset:{},innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],insertAdjacentHTML(where,html){this.innerHTML=where==='beforeend'?this.innerHTML+html:html+this.innerHTML;}};
  const window={LAB_PAGINA:{chiave:'test-sp',pagina:'trasporti'},dispatchEvent(){}};
  const context=vm.createContext({window,location:{pathname:'/spedizione/trasporti',search:''},URLSearchParams,CustomEvent:class {},localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>{local[k]=v;},removeItem:k=>{delete local[k];}},document:{scripts:[],getElementById:()=>lab,createElement:()=>({innerHTML:'',querySelector:()=>null})}});
  code.forEach(c=>vm.runInContext(c,context));
  const N=window.SD4.avvia('test-sp'),S=N.S,WM=window.WM4,SP=window.SP4,IN=window.IN4,SD=window.SD4;
  S.avviato='2027-01-01';S.quizContabile=false;WM.attiva({data:'2027-01-02'});SP.SP();
  function stock(b,qta,lotto='L1',dt='2027-01-03',mat='TR-STD'){
    N.movimento(mat,qta,dt,'101','ACQ-'+lotto,{lotto});
    if(b==='GR-ZONE')return WM.entrata('TR-STD',qta,dt,'ACQ-'+lotto,'',lotto);
    const q=WM.nuovoQuant(b,mat,qta,String(N.numero('udc')),dt,'ACQ-'+lotto);q.lotto=lotto;q.docOrigine='ACQ-'+lotto;N.salva();return q;
  }
  function consegna(qta,plan=true){
    const o={numero:String(N.numero('ordine')),cliente:Object.keys(S.clienti)[0],materiale:'TR-STD',qta,consegnato:0};
    S.ordini.push(o);
    const c={numero:String(N.numero('consegna')),tipo:'LF',ordine:o.numero,cliente:o.cliente,materiale:o.materiale,qta,data:DATE,pgi:false,wm:true};
    S.consegne.push(c);if(plan)WM.creaPrelievo(c,DATE);N.salva();return c;
  }
  function conferma(t,extra={}){return WM.conferma({compito:t.numero,da:t.da,udc:t.udc,a:t.a,qta:t.qta,data:DATE,risorsa:'MAG01 Marco',...extra});}
  function pick(c){S.wm.compiti.filter(t=>t.tipo==='PICK'&&t.consegna===c.numero&&t.stato==='aperto').forEach(t=>conferma(t));return c;}
  function pack(c,extra={}){SP.imballa({consegna:c.numero,imballo:'EUR',perCollo:10,data:DATE,...extra});return SP.colliDi(c.numero);}
  function tras(cs,extra={}){SP.creaTrasporto({consegne:cs.map(c=>c.numero).join(','),data:DATE,...extra});return SP.SP().trasporti.at(-1);}
  function load(x,t,extra={}){return SP.carica({sscc:x.sscc,trasporto:t.numero,data:DATE,...extra});}
  return {N,S,WM,SP,SD,IN,window,context,lab,stock,consegna,conferma,pick,pack,tras,load,local,get w(){return S.wm;}};
}
function unchanged(f,act,re){const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);assert.throws(act,re);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);}
function quadra(f){assert.ok(f.WM.quadratura().every(q=>q.ok));}
const cfg={data:DATE,inizio:'08:00',fine:'18:00',addettiPick:2,addettiPack:1,minPack:5,maxConsegne:4,buffer:15,sogliaBaie:85,imballo:'EUR'};
const plan=(f,extra={})=>f.WM.pianoOndate({...cfg,...extra});
function waiting(f,q){f.w.ondate=true;return f.consegna(q);}
function due(f,c,d){f.S.ordini.find(o=>o.numero===c.ordine).consegnaRichiesta=d;f.N.salva();}
function booking(f,c,inizio,fine,baia='B01',tag='AA123BB'){
 const t=f.tras([c],{targa:tag,veicolo:'MOTRICE'});f.SP.prenotaBaia({trasporto:t.numero,data:DATE,baia,inizio,fine});return t;
}
function release(f,m){return f.WM.rilasciaOndataPianificata({...m.parametri,firma:m.firma});}
const setup=(f,extra={})=>f.WM.salvaConfigStaging({attiva:'si',S01:4,S02:4,S03:4,soglia:85,addettiPack:1,minPack:5,orePack:8,...extra});
const state=f=>f.WM.monitorStaging(),row=(f,c)=>state(f).consegne.find(r=>r.numero===c.numero),zone=(f,k)=>state(f).aree.find(a=>a.codice===k);
const assign=(f,c,area)=>f.WM.assegnaStaging({consegna:c.numero,area});
test('staging disattivato di default: fotografia e piano non modificano documenti o storage',()=>{
 const f=fixture();f.stock('01-01-1',20);waiting(f,20);delete f.S.sped;const before=JSON.stringify(f.S),local=JSON.stringify(f.local);
 assert.equal(state(f).config.attiva,false);assert.equal(plan(f).staging,null);assert.equal(f.WM.controlTower({data:DATE}).stagingSped,null);
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);assert.equal(f.w.stagingSped,undefined);
});
test('configurazione validata totalmente prima di scrivere; capacità zero per chiudere una zona',()=>{
 const f=fixture();for(const bad of [{S01:-1},{S02:1.5},{S03:1000},{soglia:30},{addettiPack:0},{minPack:0},{orePack:17},{attiva:'x'},{S01:0,S02:0,S03:0}])unchanged(f,()=>setup(f,bad),/intero|zona|Scegli/);
 setup(f,{S01:1,S02:0,S03:0});assert.equal(state(f).capacita,1);
});
test('PICK aperto impegna posto, RF occupa, packing sostituisce e non duplica, carico e scarico in tempo reale, 601 chiude',()=>{
 const f=fixture();f.stock('01-01-1',30);const c=f.consegna(20);setup(f);assign(f,c,'S01');
 assert.equal(row(f,c).occupati,0);assert.equal(row(f,c).impegnati,1);assert.equal(state(f).packing.colliPrevisti,1);
 f.pick(c);assert.equal(row(f,c).udc,1);assert.equal(row(f,c).occupati,1);assert.equal(state(f).packing.colliPronti,1);
 const xs=f.pack(c);assert.equal(xs.length,2);assert.equal(row(f,c).udc,0);assert.equal(row(f,c).occupati,2);assert.equal(row(f,c).sscc,2);assert.equal(state(f).packing.colliPronti,0);
 const t=f.tras([c]);f.load(xs[0],t);assert.equal(row(f,c).occupati,1);assert.equal(row(f,c).caricati,1);
 unchanged(f,()=>assign(f,c,'S02'),/Carico già iniziato/);
 f.SP.scaricaCollo({sscc:xs[0].sscc,motivo:'riprogrammazione',data:DATE});assert.equal(row(f,c).occupati,2);
 xs.forEach(x=>f.load(x,t));assert.equal(row(f,c).impegnati,0);assert.equal(row(f,c).stato,'Caricato');quadra(f);
 f.SP.parti({trasporto:t.numero,data:DATE});assert.equal(row(f,c),undefined);assert.equal(zone(f,'S01').impegnati,0);quadra(f);
});
test('assegnazione manuale e trasferimento gestionale rispettano limiti senza movimenti o doppie riserve',()=>{
 const f=fixture();f.stock('01-01-1',40);const a=f.consegna(10),b=f.consegna(10);
 setup(f,{S01:1,S02:1,S03:0});const mov=JSON.stringify(f.S.movimenti);assign(f,a,'S01');assign(f,a,'S01');
 unchanged(f,()=>assign(f,b,'S01'),/insufficiente/);unchanged(f,()=>assign(f,b,'S03'),/disponibile/);
 assign(f,a,'S02');assert.equal(zone(f,'S01').impegnati,0);assign(f,b,'S01');assert.equal(zone(f,'S02').impegnati,1);
 unchanged(f,()=>f.WM.rimuoviStaging({consegna:b.numero}),/missioni aperte/);assert.equal(JSON.stringify(f.S.movimenti),mov);quadra(f);
});
test('assegnazione vuota prenotata e rimossa prima di rilasciare la wave',()=>{
 const f=fixture();f.stock('01-01-1',30);const c=waiting(f,20);setup(f);assign(f,c,'S01');
 assert.equal(row(f,c).impegnati,1);assert.equal(row(f,c).occupati,0);f.WM.rimuoviStaging({consegna:c.numero});assert.equal(row(f,c).area,'');assert.equal(row(f,c).impegnati,0);
});
test('packing reale più granulare del previsto produce criticità, non cambia i saldi',()=>{
 const f=fixture();f.stock('01-01-1',20);const c=f.consegna(20);setup(f,{S01:1,S02:0,S03:0});assign(f,c,'S01');f.pick(c);f.pack(c);
 const m=state(f);assert.equal(m.aree[0].occupati,2);assert.equal(m.aree[0].perc,200);assert.ok(m.allarmi.some(a=>a.livello==='critica'&&a.rif==='S01'));quadra(f);
 const ct=f.WM.controlTower({data:DATE});assert.equal(ct.stagingSped.aree[0].impegnati,2);assert.ok(ct.allarmi.some(a=>a.vista==='staging'&&a.rif==='S01'));
});
test('packing imminente e in arrivo sono distinti; configurazione congestionata condivisa con Tower',()=>{
 const f=fixture();f.stock('01-01-1',40);const a=f.consegna(20),b=f.consegna(20);setup(f,{orePack:1,minPack:60});assign(f,a,'S01');assign(f,b,'S02');
 f.pick(a);const m=state(f);assert.equal(m.packing.pronti,1);assert.equal(m.packing.previsti,1);assert.equal(m.packing.minuti,120);assert.equal(m.packing.perc,200);
 assert.ok(f.WM.controlTower({data:DATE}).allarmi.some(a=>a.rif==='Packing'&&a.vista==='staging'&&a.livello==='critica'));
});
test('wave considera capacità condivisa tra proposte e libera posti soltanto dopo carico effettivo',()=>{
 const f=fixture();f.stock('01-01-1',20);f.stock('01-02-1',20,'B');const a=waiting(f,20),b=waiting(f,20);setup(f,{S01:1,S02:0,S03:0});
 let m=plan(f,{maxConsegne:1});assert.equal(m.ondate.length,1);assert.equal(m.ondate[0].consegne[0].areaStaging,'S01');assert.equal(m.staging[0].dopoPiano,1);assert.match(m.rinvii[0].motivo,/Staging insufficiente/);
 release(f,m);assert.equal(row(f,a).area,'S01');assert.equal(row(f,a).impegnati,1);assert.equal(row(f,b).area,'');assert.equal(plan(f).ondate.length,0);
 f.pick(a);const xs=f.pack(a,{perCollo:20}),t=f.tras([a]);assert.equal(plan(f).ondate.length,0);
 f.load(xs[0],t);m=plan(f);assert.equal(m.ondate.length,1);assert.equal(m.ondate[0].consegne[0].numero,b.numero);quadra(f);
});
test('consegne già in flusso senza zona segnalate e impediscono nuove release finché non assegnate',()=>{
 const f=fixture();f.stock('01-01-1',40);const a=f.consegna(20),b=waiting(f,20);setup(f);
 assert.equal(state(f).senzaArea,1);assert.equal(plan(f).ondate.length,0);assert.match(plan(f).rinvii[0].motivo,/senza area/);
 assign(f,a,'S01');assert.equal(state(f).senzaArea,0);assert.equal(plan(f).ondate[0].consegne[0].numero,b.numero);
});
test('firma wave invalidata dopo cambio capacità e rollback della zona se il salvataggio fallisce',()=>{
 const f=fixture();f.stock('01-01-1',20);const a=waiting(f,20);setup(f);let m=plan(f);
 setup(f,{S01:3});unchanged(f,()=>release(f,m),/Proposta cambiata/);
 m=plan(f);const salva=f.N.salva;f.N.salva=()=>{throw Error('guasto simulato');};
 unchanged(f,()=>release(f,m),/guasto simulato/);f.N.salva=salva;assert.equal(row(f,a).area,'');assert.equal(f.w.compiti.length,0);
});
test('configurazione ridotta sotto stock presente: avviso severo e nessuna merce spostata',()=>{
 const f=fixture();f.stock('01-01-1',20);const a=f.consegna(20);setup(f);assign(f,a,'S01');f.pick(a);f.pack(a);
 setup(f,{S01:0});assert.equal(zone(f,'S01').perc,null);assert.ok(state(f).allarmi.some(a=>a.rif==='S01'&&a.livello==='critica'));assign(f,a,'S02');assert.equal(zone(f,'S01').occupati,0);quadra(f);
});
test('monitor e Tower renderizzabili con navigazione staging e foto corrente senza scritture',()=>{
 const f=fixture();f.stock('01-01-1',20);const a=f.consegna(20);setup(f);assign(f,a,'S01');
 f.window.LAB_PAGINA.pagina='monitor';f.context.location.search='?vista=staging';const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 for(const x of ['Staging spedizioni e congestione packing','Saturazione per zona','Packing · coda e capacità turno','Consegna','Pianifica nuove ondate'])assert.ok(f.lab.innerHTML.includes(x),x);
 f.lab.dataset.monitorVista='tower';vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 assert.ok(f.lab.innerHTML.includes('Staging e packing · situazione corrente'));assert.ok(f.lab.innerHTML.includes('Apri monitor staging e packing'));
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);
});
test('ore packing configurate impongono limite complessivo anche se turno pick più ampio',()=>{
 const f=fixture();f.stock('01-01-1',20);f.stock('01-02-1',20,'B');waiting(f,20);waiting(f,20);setup(f,{orePack:1,minPack:60});const m=plan(f,{minPack:60});
 assert.equal(m.ondate.flatMap(o=>o.consegne).length,1);assert.equal(m.stagingPacking.minuti,60);assert.equal(m.stagingPacking.capacita,60);assert.match(m.rinvii[0].motivo,/Congestione packing/);
});
