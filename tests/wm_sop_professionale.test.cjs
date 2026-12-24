'use strict';
// Demand Planning and S&OP: actual shipment history, forecast validation, material and capacity plans.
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
const month=(y,m)=>new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
function monthly(f,qty,n=36){
 f.S.avviato='2024-01-01';f.w.attivo='2024-01-01';
 const q=f.stock('01-01-1',10000,'DATA','2024-01-01');
 for(let i=0;i<n;i++){let d=month(2024,i)+'-05',v=qty(i);if(v){f.N.movimento('TR-STD',-v,d,'601','M'+i);q.qta-=v;}}
 f.stock('01-02-1',1,'CLOCK',month(2024,n)+'-15');f.N.salva();return q;
}
test('forecast stagionale su due cicli, confronto rolling origin senza leakage e analisi pura',()=>{
 const f=fixture();monthly(f,i=>20+(i%2)*30);
 const before=JSON.stringify(f.S),local=JSON.stringify(f.local),r=f.WM.sopProReport({mesi:3,metodo:'auto'}),m=r.modelli['TR-STD'];
 assert.equal(m.storico.length,36);assert.equal(m.modello.scelto,'stagionale');assert.equal(m.modello.tests.stagionale.wape,0);
 assert.equal(m.righe[0].forecast,20);assert.equal(m.righe[1].forecast,50);assert.equal(m.fattoriStagionali.length,12);
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);quadra(f);
});
test('mese corrente non addestra il modello, storni netti e consumo forecast senza doppio conto',()=>{
 const f=fixture(),q=monthly(f,()=>20);
 f.N.movimento('TR-STD',-7,'2027-01-15','601','CORR');q.qta-=7;
 f.N.movimento('TR-STD',3,'2027-01-15','602','CORR');q.qta+=3;
 f.N.movimento('TR-STD',2,'2027-01-15','651','RMA');q.qta+=2;
 const o=need(f,'TR-STD',18,'2027-01-25',{data:'2027-01-15'});f.S.consegne.push({numero:'LF1',tipo:'LF',ordine:o.numero,materiale:'TR-STD',qta:5,data:'2027-01-15',pgi:false});
 // need() advances document date to March only if not overridden; overridden above.
 const r=f.WM.sopProReport({mesi:2,metodo:'media3'}),x=r.modelli['TR-STD'].righe[0];assert.equal(x.forecast,20);assert.equal(x.consuntivoCorrente,4);assert.equal(x.residuo,16);assert.equal(x.firm,18);assert.equal(x.domanda,18);
 const high=f.WM.sopProReport({mesi:2,metodo:'media3',scenario:150});assert.equal(high.modelli['TR-STD'].righe[0].domanda,26);quadra(f);
});
test('storia mancante non inventa domanda; piano con vincolo materiali e ore',()=>{
 const f=fixture();f.stock('F-01',10000,'FERRO',TODAY,'FERRO');need(f,'TR-STD',1000,'2027-03-20');
 const r=f.WM.sopProReport({mesi:2,ore:1,eff:100,acquisti:'no'}),b=r.periodi[0],x=b.righe['TR-STD'];
 assert.equal(r.modelli['TR-STD'].modello.scelto,null);assert.equal(x.firm,1000);assert.ok(x.produzioneNuova>0);assert.ok(x.arretrato>0);assert.ok(r.kpi.bottleneck>0);
 for(const p of r.periodi){for(const c of Object.values(p.centri))assert.ok(c.allocate<=c.capacita+0.001);for(const q of Object.values(p.righe))assert.ok(q.stockFinale>=0);}
 const high=f.WM.sopProReport({mesi:2,ore:24,eff:100,acquisti:'no'});assert.ok(high.periodi[0].righe['TR-STD'].produzioneNuova>x.produzioneNuova);
});
test('acquisti ipotetici rispondono a lead time e non diventano ordini effettivi',()=>{
 const f=fixture();f.stock('F-01',1,'FERRO','2027-03-29','FERRO');need(f,'TR-STD',100,'2027-03-30',{data:'2027-03-29'});cfg(f,'FERRO',{lead:14});
 const before=JSON.stringify(f.S),r=f.WM.sopProReport({mesi:2,ore:24,eff:100});
 assert.ok(r.periodi[0].acquisti.some(a=>a.arrivo>'2027-03-31'));assert.ok(r.periodi[0].righe['TR-STD'].arretrato>0);
 assert.equal(JSON.stringify(f.S),before);assert.ok(r.periodi[1].righe.FERRO.arriviSimulati>0);
 const no=f.WM.sopProReport({mesi:2,ore:24,eff:100,acquisti:'no'});assert.ok(no.periodi.every(b=>b.righe.FERRO.arriviSimulati===0));
});
test('versioni congelate, rifiuto revisione alterata nella stessa giornata, approvazione e verifica ex post',()=>{
 const f=fixture();monthly(f,()=>20);let args={mesi:2,metodo:'media3',nome:'Piano',nota:'Scenario di riferimento'};
 f.WM.sopProSave(args);const v=f.WM.sopProVersions()[0];assert.equal(v.stato,'bozza');assert.equal(v.forecast[0].forecast,20);
 const app={versione:v.id,nota:'Decisione motivata',conferma:'si',accetta:'si'};
 f.stock('01-03-1',1,'NEW','2027-01-15');unchanged(f,()=>f.WM.sopProApprove(app),/variati/);
 f.WM.sopProSave({...args,nome:'Nuovo'});const v2=f.WM.sopProVersions()[1];f.WM.sopProApprove({...app,versione:v2.id});assert.equal(v2.stato,'approvata');assert.equal(f.WM.sopProAccuracy(v2.id).righe.length,0);
 let q=f.stock('01-04-1',100,'FEB','2027-02-01');f.N.movimento('TR-STD',-25,'2027-02-15','601','FEB1');q.qta-=25;f.stock('01-05-1',1,'MAR','2027-03-01');f.N.salva();
 const a=f.WM.sopProAccuracy(v2.id);assert.equal(a.righe[0].actual,25);assert.equal(a.materiali[0].wape,20);assert.equal(a.materiali[0].bias,-5);
});
test('ordini PP esistenti: componenti non consumati due volte, output non duplicato',()=>{
 const f=fixture();f.stock('F-01',80,'RAW',TODAY,'FERRO');need(f,'TR-STD',10,'2027-03-20');
 f.S.produzione.push({numero:'PP1',materiale:'TR-STD',qta:10,data:TODAY,fine:'2027-03-20',componente:{mat:'FERRO',q:8},eventi:[]});
 const r=f.WM.sopProReport({mesi:1,ore:8,eff:100,acquisti:'no'}),b=r.periodi[0];
 assert.equal(b.righe['TR-STD'].produzioneEsistente,10);assert.equal(b.righe['TR-STD'].produzioneNuova,0);assert.equal(b.righe.FERRO.consumoDipendente,80);assert.equal(b.righe.FERRO.stockFinale,0);assert.equal(b.righe['TR-STD'].arretrato,0);
});
test('promozione mirata, parametri invalidi e QA/FEFO esclusi dal pool',()=>{
 const f=fixture();monthly(f,()=>20);let p={mesi:2,metodo:'media3',prodotto:'TR-STD',promoMese:'2027-02',promo:200};
 let r=f.WM.sopProReport(p);assert.equal(r.modelli['TR-STD'].righe[1].forecast,40);assert.equal(r.modelli['TR-STD'].righe[2].forecast,20);
 unchanged(f,()=>f.WM.sopProReport({...p,promoMese:'2028-01'}),/fuori orizzonte/);
 f.stock('01-04-1',4,'HOLD','2027-01-15');f.QM.trOpen({materiale:'TR-STD',lotto:'HOLD',data:'2027-01-15',motivo:'Difetto'});
 r=f.WM.sopProReport(p);assert.ok(r.stock['TR-STD'].esclusi.some(q=>q.lotto==='HOLD'));
});
test('Control Tower e vista S&OP: approvazione con criticità e link funzionante al pannello',()=>{
 const f=fixture();f.stock('F-01',1,'RAW',TODAY,'FERRO');need(f,'TR-STD',1000,TODAY);
 assert.ok(!f.WM.controlTower({data:TODAY,giorni:15}).allarmi.some(a=>a.vista==='sop'));
 f.WM.sopProSave({mesi:1,acquisti:'no',ore:1,nome:'Critico',nota:'Capacità insufficiente'});const v=f.WM.sopProVersions()[0];
 unchanged(f,()=>f.WM.sopProApprove({versione:v.id,nota:'Rischio',conferma:'si',accetta:'no'}),/criticità/);
 f.WM.sopProApprove({versione:v.id,nota:'Rischio accettato',conferma:'si',accetta:'si'});
 const before=JSON.stringify(f.S),ct=f.WM.controlTower({data:TODAY,giorni:15});
 assert.ok(ct.allarmi.some(a=>a.vista==='sop'&&a.livello==='critica'));assert.equal(JSON.stringify(f.S),before);
 f.window.LAB_PAGINA.pagina='monitor';f.context.location.pathname='/vuoto/s4/magazzino/monitor';f.context.location.search='?vista=sop&modalita=professionale';vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 for(const x of ['Demand Planning','Confronto scenari commerciali','Backtest rolling-origin','Piano integrato acquisti e produzione','Rough-cut capacity planning','Virgilio','S&OP review'])assert.ok(f.lab.innerHTML.includes(x),x);
});
