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
const bin='01-01-1', rule={ubic:bin,mat:'TR-STD',minimo:10,massimo:40};
const save=(f,extra={})=>f.WM.salvaRegolaReintegro({...rule,...extra});
const prop=(f,b=bin)=>f.WM.proposteReintegro(DATE).find(x=>x.ubic===b);
const create=(f,b=bin)=>f.WM.creaReintegro({ubic:b,data:DATE});
test('nessuna regola: nessun effetto sullo stato e data di default compatibile con attivazione',()=>{
 const f=fixture(),before=JSON.stringify(f.S),local=JSON.stringify(f.local);
 assert.equal(JSON.stringify(f.WM.proposteReintegro()),'[]');
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);assert.equal(f.WM.libera('TR-PED'),bin);
});
test('FIFO compatibile, missione reale RF, nessuna duplicazione, invarianti giacenza/lotto/documento',()=>{
 const f=fixture(),q=f.stock('01-02-1',40,'OLD','2027-01-03'),r=f.stock('01-02-2',40,'NEW','2027-01-04');
 save(f);const before=JSON.stringify(f.S),local=JSON.stringify(f.local);let p=prop(f);
 assert.equal(p.stato,'DA REINTEGRARE');assert.equal(p.proposta[0].udc,q.udc);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);
 const im=JSON.stringify(f.S.giacenze),mov=JSON.stringify(f.S.movimenti),giornale=JSON.stringify(f.S.giornale);
 create(f);const t=f.w.compiti.at(-1);assert.equal(t.reintegro,true);assert.equal(t.tipo,'TRASF');assert.equal(q.ubic,'01-02-1');assert.equal(prop(f).stato,'IN ARRIVO');
 unchanged(f,()=>create(f),/già aperti/);unchanged(f,()=>save(f),/Prima conferma/);unchanged(f,()=>f.WM.rimuoviRegolaReintegro({ubic:bin}),/Prima conferma/);
 f.conferma(t);assert.equal(q.ubic,bin);assert.equal(q.lotto,'OLD');assert.equal(q.docOrigine,'ACQ-OLD');assert.equal(q.data,'2027-01-03');assert.equal(r.ubic,'01-02-2');
 assert.equal(JSON.stringify(f.S.giacenze),im);assert.equal(JSON.stringify(f.S.movimenti),mov);assert.equal(JSON.stringify(f.S.giornale),giornale);quadra(f);
});
test('uscita prevista non libera prima della conferma il posto fisico',()=>{
 const f=fixture(),q=f.stock(bin,10),r=f.stock('01-02-1',40,'R');save(f);
 f.WM.trasferisci({udc:q.udc,a:'01-03-1',data:DATE});
 let p=prop(f);assert.equal(p.uscite,10);assert.equal(p.prevista,0);assert.equal(p.posti,0);assert.equal(p.stato,'NON COPERTO');
 f.conferma(f.w.compiti.at(-1));p=prop(f);assert.equal(p.proposta[0].udc,r.udc);
});
test('due ubicazioni non condividono la stessa UdC e il picking non viene usato come riserva',()=>{
 const f=fixture(),r=f.stock('01-02-1',40),q=f.stock('01-03-1',40,'P');save(f);save(f,{ubic:'01-01-2'});save(f,{ubic:'01-03-1'});
 assert.equal(prop(f).proposta[0].udc,r.udc);assert.equal(prop(f,'01-01-2').quantita,0);assert.equal(prop(f,'01-03-1').stato,'OK');
 create(f);assert.equal(prop(f,'01-01-2').quantita,0);assert.equal(q.ubic,'01-03-1');
});
test('riserva bloccata, prenotata o sovradimensionata non proposta; annullamento ripristina disponibilità',()=>{
 const f=fixture(),r=f.stock('01-02-1',30),blocked=f.stock('01-02-2',40,'B'),big=f.stock('01-03-1',50,'G'),busy=f.stock('01-03-2',40,'C');
 f.w.ubicazioni[blocked.ubic].blocco='inventario';f.WM.trasferisci({udc:busy.udc,a:'01-04-1',data:DATE});save(f);
 const p=prop(f);assert.equal(p.stato,'PARZIALE');assert.equal(p.residuo,10);assert.equal(p.proposta[0].udc,r.udc);
 create(f);let t=f.w.compiti.at(-1);f.WM.annulla({compito:t.numero,motivo:'riprogrammazione',data:DATE});assert.equal(prop(f).proposta[0].udc,r.udc);assert.equal(big.ubic,'01-03-1');
});
test('precisione, capacità, ubicazione, materiale e data validati prima di scrivere',()=>{
 const f=fixture();
 for(const x of [{minimo:''},{minimo:-1},{minimo:'1.000'},{minimo:1.2},{massimo:51},{massimo:10},{ubic:'F-01'},{ubic:'GI-ZONE'}])unchanged(f,()=>save(f,x),/quantità|Quantità|Massimo|numero|ubicazione|Minimo/);
 f.stock(bin,10,'P','2027-01-03','TR-PED');unchanged(f,()=>save(f),/materiale diverso/);
 save(f,{ubic:'01-01-2'});f.w.ubicazioni['01-01-2'].blocco='inv';assert.equal(prop(f,'01-01-2').stato,'BLOCCATO');
 for(const d of ['2027-01-01','2027-02-30','2027-13-01'])unchanged(f,()=>f.WM.proposteReintegro(d),/Data|data/);
 f.WM.rimuoviRegolaReintegro({ubic:'01-01-2'});assert.equal(f.WM.regoleReintegro().length,0);
});
test('riserva articolo protetta sia nella messa a posto automatica sia nel trasferimento esplicito',()=>{
 const f=fixture();save(f);assert.notEqual(f.WM.libera('TR-PED'),bin);
 const q=f.stock('01-02-1',20,'P','2027-01-03','TR-PED');unchanged(f,()=>f.WM.trasferisci({udc:q.udc,a:bin,data:DATE}),/riservata/);
 f.WM.rimuoviRegolaReintegro({ubic:bin});assert.equal(f.WM.libera('TR-PED'),bin);
});
test('monitor accessibile dal tab: configurazione, analisi, missioni; sola apertura non modifica stato',()=>{
 const f=fixture();save(f);f.stock('01-02-1',40);f.window.LAB_PAGINA.pagina='monitor';f.context.location.search='?vista=reintegro';
 const before=JSON.stringify(f.S),local=JSON.stringify(f.local);
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 for(const x of ['Reintegro picking','Configura ubicazione di picking','Fabbisogni e disponibilità','DA REINTEGRARE','Crea compiti di reintegro','Missioni di reintegro','reintegro-aggiorna'])assert.ok(f.lab.innerHTML.includes(x),x);
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);
});
