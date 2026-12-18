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
test('ABC su valore e XYZ su settimane complete con zeri; storico insufficiente esplicito, analisi pura',()=>{
 const f=fixture();
 history(f,'TR-STD',Array(56).fill(10),1000,{bin:'01-01-1'});
 history(f,'TR-ALTA',Array.from({length:56},(_,i)=>i===14?30:0),100,{bin:'01-02-1'});
 history(f,'FERRO',Array(56).fill(1),1000,{bin:'F-01'});
 const before=JSON.stringify(f.S),local=JSON.stringify(f.local),r=f.WM.ioReport({giorni:14});assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);
 const a=r.rows.find(x=>x.mat==='TR-STD'),z=r.rows.find(x=>x.mat==='TR-ALTA'),n=r.rows.find(x=>x.mat==='TR-REV')||r.rows.find(x=>x.obs.qta===0);
 assert.equal(a.abc,'A');assert.equal(a.obs.xyz,'X');assert.equal(z.obs.xyz,'Z');assert.ok(a.valoreAnn>z.valoreAnn);assert.equal(n.abc,'N');assert.equal(n.obs.xyz,'—');assert.equal(z.ss,null);
 assert.ok(a.ss!==null);assert.ok(a.lot>=1);quadra(f);
});
test('Storni 602/262 riducono la domanda originaria, 651 non la cancella',()=>{
 const f=fixture(),q=history(f,'TR-STD',[10,5,0,10],100);
 f.N.movimento('TR-STD',5,'2027-01-08','602','H-0');q.qta+=5;
 f.N.movimento('TR-STD',2,'2027-01-09','651','RMA');q.qta+=2;
 const r=report(f,'TR-STD');assert.equal(r.obs.qta,20);assert.equal(r.obs.ultimo,'2027-01-06');assert.equal(r.obs.attivi,3);quadra(f);
});
test('Lead time misurato e variabile su tre completamenti, scorta e riordino riproducibili',()=>{
 const f=fixture();history(f,'FERRO',Array.from({length:56},(_,i)=>i%2?10:20),1500,{bin:'F-01'});cfg(f);
 for(const [j,l] of [3,5,7].entries()){let d=addDate('2027-02-01',j*5);po(f,'FERRO',20,addDate(d,l),{data:d,entrato:20,entrate:[{qta:20,data:addDate(d,l)}]});}
 const r=report(f,'FERRO'),p=r.policy,d=r.obs.media,expected=Math.ceil(1.645*Math.sqrt(r.lead.media*r.obs.sigma**2+d*d*r.lead.sigma**2));
 assert.equal(r.lead.media,5);assert.equal(r.lead.campioni.length,3);assert.equal(r.ss,expected);assert.equal(r.rop,Math.ceil(d*5+expected));assert.equal(r.lot%5,0);
 const high=report(f,'FERRO',{scenario:150});assert.ok(high.rop>r.rop);assert.ok(high.lot>=r.lot);
});
test('Dati insufficienti: zero previsione statistica, fabbisogno reale e consegna aperta senza doppio conto',()=>{
 const f=fixture(),q=f.stock('01-01-1',10,'L',TODAY);const o=need(f,'TR-STD',20,TODAY);f.S.consegne.push({numero:'LF1',tipo:'LF',ordine:o.numero,materiale:'TR-STD',qta:5,data:TODAY,pgi:false});
 const r=report(f,'TR-STD');assert.equal(r.obs.affidabile,false);assert.equal(r.ss,null);assert.equal(r.base.domanda,20);assert.equal(r.base.arretratoFinale,10);assert.equal(r.base.primaCarenza,TODAY);assert.equal(r.ott.primaProposta.qta,10);assert.equal(r.ott.arretratoFinale,0);assert.equal(r.ott.ritardo,10);
 assert.equal(r.domanda.length,2);assert.equal(r.domanda.reduce((a,x)=>a+x.qta,0),20);
});
test('Arrivi solo documentati e utilizzabili: ritardi, release e QM esclusi; niente doppio conto con RDA',()=>{
 const f=fixture();f.stock('F-01',10,'FERRO',TODAY,'FERRO');const dt=addDate(TODAY,3);
 po(f,'FERRO',10,dt);po(f,'FERRO',20,addDate(TODAY,-1));po(f,'FERRO',30,dt,{rilascio:{stato:'bloccato'}});po(f,'FERRO',40,undefined);f.S.rda=[{numero:'RDA1',materiale:'FERRO',qta:100,stato:'approvata'}];
 const r=report(f,'FERRO');assert.equal(r.arrivi.length,1);assert.equal(r.arrivi[0].qta,10);assert.equal(r.incerti.length,3);assert.equal(r.rda.length,1);
 f.QM.configura({materiale:'FERRO',attivo:'si',modo:'fisso',n:3,ac:0,giorni:1,data:TODAY});const r2=report(f,'FERRO');assert.equal(r2.arrivi.length,0);assert.ok(r2.incerti.some(x=>x.motivo.includes('QM')));
});
test('Scorte indisponibili, FEFO e Product Recall rispettati e scadenza durante la previsione',()=>{
 const f=fixture();f.stock('01-01-1',10,'A',TODAY);f.stock('01-02-1',20,'B',TODAY);f.stock('01-03-1',30,'C',TODAY);
 for(const [lotto,scadenza] of [['A',TODAY],['B',addDate(TODAY,5)],['C',addDate(TODAY,15)]])f.QM.trSetExpiry({materiale:'TR-STD',lotto,scadenza,data:TODAY,motivo:'etichetta'});
 f.QM.trConfig({materiale:'TR-STD',attivo:'si',data:TODAY});f.QM.trOpen({materiale:'TR-STD',lotto:'C',data:TODAY,motivo:'Difetto'});
 let r=report(f,'TR-STD');assert.equal(r.stock.utilizzabile,30);assert.equal(r.stock.giacenza,60);assert.equal(r.stock.esclusi[0].motivo,'Product Recall');assert.equal(r.base.scaduti,30);
});
test('Stock anziano e capitale immobilizzato: nessuna svalutazione o movimento automatico',()=>{
 const f=fixture();f.S.avviato='2026-10-01';f.S.wm.attivo='2026-10-02';f.stock('F-01',100,'VECCHIO','2026-11-01','FERRO');f.stock('F-02',5,'NUOVO',TODAY,'FERRO');cfg(f,'FERRO',{obsoleto:90});
 const before=JSON.stringify(f.S),r=report(f,'FERRO');assert.equal(r.stock.anziana,100);assert.equal(r.stock.obsolescenza,true);assert.equal(r.stock.valoreObsolescenza,100*r.std);assert.equal(r.stock.capitale,105*r.std);assert.equal(JSON.stringify(f.S),before);
});
test('Riordino dinamico, costo e capitale confrontati; nessun ordine automatico',()=>{
 const f=fixture();history(f,'FERRO',Array(56).fill(10),700,{bin:'F-01'});f.WM.impostaScorta({materiale:'FERRO',minimo:500,massimo:600});cfg(f,'FERRO',{lead:5,costoOrdine:5,mantenimento:30});
 const before=JSON.stringify(f.S),r=report(f,'FERRO',{giorni:60});assert.equal(JSON.stringify(f.S),before);assert.equal(r.base.kind,'fissa');assert.ok(r.base.ordini.length);assert.ok(r.ott.ordini.length);assert.ok(r.ott.capitaleMedio<r.base.capitaleMedio);assert.ok(r.ott.costoTotale>=0);assert.ok(r.ott.righe.every(x=>x.giacenza>=0&&x.arretrato>=0));assert.equal(f.S.scorte.FERRO.min,500);
});
test('RDA solo esplicita, proposta attuale, scenario normale e niente duplicati',()=>{
 const f=fixture();f.stock('F-01',5,'L',TODAY,'FERRO');
 // PP fabbisogno 50 kg oggi: 5 pezzi x 10 kg per pezzo.
 f.S.produzione.push({numero:'PP1',materiale:'TR-STD',qta:5,data:TODAY,fine:addDate(TODAY,10),componente:{mat:'FERRO',q:10},eventi:[]});
 cfg(f,'FERRO',{lead:3});const r=report(f,'FERRO'),o=r.proposta;assert.equal(o.data,TODAY);assert.equal(o.qta,45);
 const i={materiale:'FERRO',giorni:30,scenario:100,qta:o.qta,arrivo:o.arrivo,conferma:'si'};
 unchanged(f,()=>f.WM.ioCreateRda({...i,conferma:'no'}),/Conferma/);
 unchanged(f,()=>f.WM.ioCreateRda({...i,qta:o.qta+5}),/ricalcola/);
 unchanged(f,()=>f.WM.ioCreateRda({...i,scenario:120}),/scenario/);
 const n=f.S.movimenti.length,fi=f.S.registrazioni.length;f.WM.ioCreateRda(i);assert.equal(f.S.rda.at(-1).stato,'da approvare');assert.equal(f.S.rda.at(-1).qta,45);assert.equal(f.S.movimenti.length,n);assert.equal(f.S.registrazioni.length,fi);
 unchanged(f,()=>f.WM.ioCreateRda(i),/già aperta/);
});
test('Parametri validati senza mutate; Control Tower opt-in, navigazione Inventory e pannello reali',()=>{
 const f=fixture();f.stock('F-01',5,'L',TODAY,'FERRO');f.S.produzione.push({numero:'PP1',materiale:'TR-STD',qta:5,data:TODAY,fine:addDate(TODAY,10),componente:{mat:'FERRO',q:10},eventi:[]});
 assert.ok(!f.WM.controlTower({data:TODAY,giorni:10}).allarmi.some(x=>x.vista==='inventory'));
 unchanged(f,()=>cfg(f,'FERRO',{servizio:96}),/Livello/);
 cfg(f);let before=JSON.stringify(f.S),ct=f.WM.controlTower({data:TODAY,giorni:10});assert.equal(JSON.stringify(f.S),before);assert.ok(ct.allarmi.some(x=>x.vista==='inventory'&&x.rif==='FERRO'));
 f.window.LAB_PAGINA.pagina='monitor';f.context.location.pathname='/vuoto/s4/magazzino/monitor';f.context.location.search='?vista=inventory';vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 for(const x of ['Inventory Optimization','Classificazione ABC / XYZ','Scorta di sicurezza','Virgilio','Piano di riordino','Aging stock','Confronto delle politiche'])assert.ok(f.lab.innerHTML.includes(x),x);
});
test('FEFO anticipa il riordino per scadenze prima del lead time e non rimpiazza scorte senza domanda',()=>{
 const f=fixture();f.stock('01-01-1',10,'SOON',TODAY);f.QM.trSetExpiry({materiale:'TR-STD',lotto:'SOON',data:TODAY,scadenza:addDate(TODAY,1),motivo:'etichetta'});f.QM.trConfig({materiale:'TR-STD',data:TODAY,attivo:'si'});cfg(f,'TR-STD',{lead:7,minimo:1,multiplo:1});
 assert.equal(report(f,'TR-STD').ott.ordini.length,0);
 need(f,'TR-STD',10,addDate(TODAY,7));const r=report(f,'TR-STD');
 assert.equal(r.proposta.data,TODAY);assert.equal(r.proposta.qta,10);assert.equal(r.base.primaCarenza,addDate(TODAY,7));assert.equal(r.ott.primaCarenza,null);assert.equal(r.ott.scaduti,10);assert.equal(r.ott.ordini.length,1);
});
