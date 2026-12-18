'use strict';
// Inventory Optimization: actual demand, ABC/XYZ, dynamic reorder, scenarios and document safeguards.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const files=['app/static/js/lab-motore.js','app/static/js/erp/nucleo.js','app/static/js/erp/ui.js','app/blueprints/erp_vendite/static/sd-logica.js','app/blueprints/erp_magazzino/static/wm-logica.js','app/blueprints/erp_spedizione/static/sp-logica.js','app/blueprints/erp_innovazione/static/in-logica.js','app/blueprints/erp_fi/static/storni-logica.js','app/blueprints/erp_acquisti/static/mm-logica.js','app/blueprints/erp_produzione/static/pp-logica.js','app/blueprints/erp_qualita/static/qm-logica.js'];
const code=files.map(read),DATE='2027-01-05';
function fixture(){
  const local={},lab={dataset:{},innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],insertAdjacentHTML(where,html){this.innerHTML=where==='beforeend'?this.innerHTML+html:html+this.innerHTML;}};
  const window={LAB_PAGINA:{chiave:'test-sp',pagina:'trasporti'},dispatchEvent(){}};
  const context=vm.createContext({window,location:{pathname:'/spedizione/trasporti',search:''},URLSearchParams,CustomEvent:class {},localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>{local[k]=v;},removeItem:k=>{delete local[k];}},document:{scripts:[],getElementById:()=>lab,createElement:()=>({innerHTML:'',querySelector:()=>null})}});
  code.forEach(c=>vm.runInContext(c,context));
  const N=window.SD4.avvia('test-sp'),S=N.S,WM=window.WM4,SP=window.SP4,IN=window.IN4,SD=window.SD4;
  S.avviato='2027-01-01';S.quizContabile=false;[['TR-STD',60],['TR-ALTA',72]].forEach(([materiale,valore])=>S.condizioni.push({tipo:'PR00',chiave:'materiale',materiale,valore}));WM.attiva({data:'2027-01-02'});SP.SP();
  function stock(b,qta,lotto='L1',dt='2027-01-03',mat='TR-STD'){
    N.movimento(mat,qta,dt,'101','ACQ-'+lotto,{lotto});
    if(b==='GR-ZONE')return WM.entrata(mat,qta,dt,'ACQ-'+lotto,'',lotto);
    const q=WM.nuovoQuant(b,mat,qta,String(N.numero('udc')),dt,'ACQ-'+lotto);q.lotto=lotto;q.docOrigine='ACQ-'+lotto;N.salva();return q;
  }
  function consegna(qta,plan=true,mat='TR-STD'){
    const o={numero:String(N.numero('ordine')),cliente:Object.keys(S.clienti)[0],materiale:mat,qta,consegnato:0,fatturato:0};
    o.prezzi=SD.prezzi(o.cliente,mat,qta);S.ordini.push(o);
    const c={numero:String(N.numero('consegna')),tipo:'LF',ordine:o.numero,cliente:o.cliente,materiale:o.materiale,qta,data:DATE,pgi:false,wm:true};
    S.consegne.push(c);if(plan)WM.creaPrelievo(c,DATE);N.salva();return c;
  }
  function conferma(t,extra={}){return WM.conferma({compito:t.numero,da:t.da,udc:t.udc,a:t.a,qta:t.qta,data:DATE,risorsa:'MAG01 Marco',...extra});}
  function pick(c){S.wm.compiti.filter(t=>t.tipo==='PICK'&&t.consegna===c.numero&&t.stato==='aperto').forEach(t=>conferma(t));return c;}
  function pack(c,extra={}){SP.imballa({consegna:c.numero,imballo:'EUR',perCollo:10,data:DATE,...extra});return SP.colliDi(c.numero);}
  function tras(cs,extra={}){SP.creaTrasporto({consegne:cs.map(c=>c.numero).join(','),data:DATE,...extra});return SP.SP().trasporti.at(-1);}
  function load(x,t,extra={}){return SP.carica({sscc:x.sscc,trasporto:t.numero,data:DATE,...extra});}
  return {QM:window.QM4,MM:window.MM4,PP:window.PP4,N,S,WM,SP,SD,IN,window,context,lab,stock,consegna,conferma,pick,pack,tras,load,local,get w(){return S.wm;}};
}
function unchanged(f,act,re){const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);assert.throws(act,re);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);}
function quadra(f){assert.ok(f.WM.quadratura().every(q=>q.ok));}
const D2='2027-01-06',D3='2027-01-07',D4='2027-01-08',D5='2027-01-09';
const TODAY='2027-03-01';
const addDate=(date,n)=>{let d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
function cfg(f,mat='FERRO',x={}){return f.WM.ioSave({materiale:mat,attivo:'si',storico:84,lead:7,servizio:95,costoOrdine:50,mantenimento:20,minimo:10,multiplo:5,obsoleto:90,...x});}
function report(f,mat,params={}){return f.WM.ioReport({giorni:30,scenario:100,...params}).rows.find(x=>x.mat===mat);}
function history(f,mat,byDay,stock=1000,{bin='01-01-1',start='2027-01-03'}={}){
 const q=f.stock(bin,stock,'HIST-'+mat,start,mat);
 for(let i=0;i<byDay.length;i++)if(byDay[i]>0){let d=addDate(start,i);f.N.movimento(mat,-byDay[i],d,mat==='FERRO'?'261':'601','H-'+i);q.qta-=byDay[i];}
 // Move system date forward with a real receipt; don't change the observed issues.
 f.stock(bin,1,'TIME-'+mat,TODAY,mat);f.N.salva();return q;
}
function need(f,mat,qta,d=TODAY,other={}){
 const o={numero:String(f.N.numero('ordine')),tipo:'OR',materiale:mat,cliente:Object.keys(f.S.clienti)[0],qta,consegnato:0,data:TODAY,consegnaRichiesta:d,...other};f.S.ordini.push(o);f.N.salva();return o;
}
function po(f,mat,qta,d,other={}){
 const o={numero:String(f.N.numero('acquisto')),materiale:mat,qta,entrato:0,data:TODAY,consegna:d,fornitore:Object.keys(f.S.fornitori)[0],prezzo:f.S.materiali[mat].std,entrate:[],...other};f.S.acquisti.push(o);f.N.salva();return o;
}
const row=(r,mat,j=0)=>r.months[j].rows.find(x=>x.mat===mat);
const sop=(f,p={})=>f.WM.sopReport(p);
test('S&OP demo: 36 mesi e 12 forecast, metodi ed errori riproducibili, anteprima pura',()=>{
  const f=fixture(),before=JSON.stringify(f.S),local=JSON.stringify(f.local),r=sop(f);
  assert.equal(r.months.length,12);assert.equal(r.models['TR-STD'].history.length,36);
  const a=r.models['TR-STD'];assert.equal(a.scores.length,3);
  for(const s of a.scores){assert.equal(s.n,6);const dif=s.pairs.map(x=>x.forecast-x.actual);const round=n=>Math.round(n*100)/100;
    assert.equal(s.mae,round(dif.reduce((t,v)=>t+Math.abs(v),0)/6));assert.equal(s.bias,round(dif.reduce((t,v)=>t+v,0)/6));}
  const seasonal=sop(f,{method:'stagionale'});assert.equal(row(seasonal,'TR-STD').forecast,a.history[24].qta);
  const ma=sop(f,{method:'media'});assert.equal(row(ma,'TR-STD').forecast,Math.round(a.history.slice(-3).reduce((t,v)=>t+v.qta,0)/3*100)/100);
  assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);
});
test('Scenario con crescita, promozione, ritardo e capacità zero',()=>{
  const f=fixture(),b=sop(f),r=sop(f,{growth:150,promo:25,promoMonth:3,hours:0,delay:30});
  assert.ok(row(r,'TR-STD',2).commercial>row(b,'TR-STD',2).commercial);assert.equal(r.totals.overMonths,12);
  assert.equal(r.months[0].centri.Saldatura.capacita,0);assert.equal(r.months[0].centri.Saldatura.util,null);
  assert.equal(row(b,'FERRO').arr,3000);assert.equal(row(r,'FERRO').arr,0);assert.equal(row(r,'FERRO',1).arr,3000);
  assert.ok(r.totals.buyValue>b.totals.buyValue);assert.ok(r.totals.late>0);
});
test('Domanda e acquisti reali senza doppio conto; stock bloccato escluso, PP esistente e distinta',()=>{
  const f=fixture();f.stock('01-01-1',20,'L',TODAY);f.stock('F-01',10,'F',TODAY,'FERRO');
  const o=need(f,'TR-STD',100,TODAY);f.S.consegne.push({numero:'LF1',tipo:'LF',ordine:o.numero,materiale:'TR-STD',qta:30,data:TODAY,pgi:false});
  f.S.produzione.push({numero:'PP1',materiale:'TR-STD',qta:10,data:TODAY,fine:addDate(TODAY,10),componente:{mat:'FERRO',q:8},eventi:[]});
  po(f,'FERRO',50,addDate(TODAY,2));po(f,'FERRO',40,addDate(TODAY,5),{rilascio:{stato:'bloccato'}});
  const before=JSON.stringify(f.S),r=sop(f,{source:'erp'}),a=row(r,'TR-STD'),raw=row(r,'FERRO');
  assert.equal(a.firm,100);assert.equal(a.forecast,0);assert.equal(a.opening,20);assert.equal(a.arr,10);assert.equal(a.produce,70);
  assert.equal(raw.internal,80);assert.equal(raw.dependent,560);assert.equal(raw.buy,580);assert.equal(r.uncertain.length,1);assert.ok(r.months[0].centri.Saldatura.impegnate>0);assert.equal(JSON.stringify(f.S),before);
});
test('Distinta multilivello: si netta lo stock semilavorato prima di esplodere ferro',()=>{
  const f=fixture();f.S.materiali['SL-A']={nome:'Semilavorato',tipo:'HALB',um:'pz',std:10,comp:{mat:'FERRO',q:8},ore:{Taglio:.25}};
  f.S.giacenze['SL-A']=0;f.S.materiali['TR-STD'].comp={mat:'SL-A',q:1};f.S.materiali['TR-STD'].ore={Saldatura:.4};
  f.stock('01-01-1',3,'SL',TODAY,'SL-A');need(f,'TR-STD',10,TODAY);
  const r=sop(f,{source:'erp'});assert.equal(row(r,'TR-STD').produce,10);assert.equal(row(r,'SL-A').dependent,10);assert.equal(row(r,'SL-A').produce,7);assert.equal(row(r,'FERRO').dependent,56);
});
test('ERP: mesi completi, storico 601 netto, forecast corrente ridotto delle spedizioni postate',()=>{
  const f=fixture();f.S.avviato='2026-01-02';f.S.wm.attivo='2026-01-03';
  const q=f.stock('01-01-1',2000,'ST','2026-02-01');
  for(let m=2;m<=12;m++){const d='2026-'+String(m).padStart(2,'0')+'-15';f.N.movimento('TR-STD',-30,d,'601','SD'+m);q.qta-=30;}
  f.N.movimento('TR-STD',10,'2026-06-18','602','SD6');q.qta+=10;
  f.N.movimento('TR-STD',-10,'2027-01-05','601','CORR');q.qta-=10;f.N.salva();
  const r=sop(f,{source:'erp',method:'media'}),a=r.models['TR-STD'];
  assert.equal(a.history[0].mese,'2026-02');assert.equal(a.history.length,11);assert.equal(a.history.find(x=>x.mese==='2026-06').qta,20);
  assert.equal(row(r,'TR-STD').forecast,30);assert.equal(row(r,'TR-STD').shipped,10);assert.equal(row(r,'TR-STD').commercial,20);
});
test('Missione: input invalidi, feedback, salvataggio e reset solo della missione',()=>{
  const f=fixture(),p={source:'demo'},r=sop(f,p),qty=r.months.reduce((a,b)=>a+b.rows.find(x=>x.mat==='TR-STD').commercial,0),raw=JSON.stringify(f.S);
  unchanged(f,()=>sop(f,{growth:-1}),/Domanda/);unchanged(f,()=>sop(f,{hours:17}),/Ore/);
  unchanged(f,()=>f.WM.sopCheck({qty,over:12,decision:'rivedi',note:'x'},p,'TR-STD'),/motiva/);
  const res=f.WM.sopCheck({qty,over:r.totals.overMonths,decision:'rivedi',note:'Spostare i picchi e verificare la capacità dei centri.'},p,'TR-STD');
  assert.equal(res.score,100);assert.equal(f.S.wm.sopMission.attempts,1);assert.ok(Object.values(f.local).some(x=>x.includes('sopMission')));
  f.WM.sopReset();assert.equal(f.S.wm.sopMission,undefined);assert.equal(JSON.stringify(f.S),raw);
});
test('Monitor WMS rende la vista S&OP e i controlli reali',()=>{
  const f=fixture();f.window.LAB_PAGINA.pagina='monitor';f.context.location.pathname='/vuoto/s4/magazzino/monitor';f.context.location.search='?vista=sop';
  vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
  for(const x of ['Demand Planning e S&OP','Capacity Planning','Supply Planning','sop-run','sop-reset','sop-print','Missione finale di Virgilio','WAPE'])assert.ok(f.lab.innerHTML.includes(x),x);
});
