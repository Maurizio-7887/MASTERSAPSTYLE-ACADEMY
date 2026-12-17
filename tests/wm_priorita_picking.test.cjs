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
const attiva=f=>f.WM.configuraPriorita({attiva:'si'});
const due=(f,c,d)=>f.S.ordini.find(o=>o.numero===c.ordine).consegnaRichiesta=d;
const task=(f,c)=>f.w.compiti.find(t=>t.consegna===c.numero);
const urgent=(f,c,m='Richiesta cliente')=>f.WM.impostaUrgenzaPicking({consegna:c.numero,priorita:'urgente',motivo:m});
const risk=f=>f.WM.monitorPrioritaPicking(DATE);
const plan=f=>f.WM.propostaRisorse({data:DATE,inizio:'08:00'});
test('opt-in: ordine RF, risorse e percorsi conservati quando disattivata; scadenza anticipa il PICK',()=>{
 const f=fixture();f.stock('01-01-1',20);f.stock('01-02-1',20,'B');
 const a=f.consegna(20),b=f.consegna(20);due(f,a,'2027-01-07');due(f,b,DATE);
 const x=task(f,a),y=task(f,b);
 assert.equal(f.WM.prioritaAttiva(),false);assert.equal(f.WM.codaCompiti(DATE)[0].numero,x.numero);
 assert.equal(plan(f).piani[0].compito,x.numero);
 attiva(f);assert.equal(f.WM.codaCompiti(DATE)[0].numero,y.numero);
 assert.equal(plan(f).piani[0].compito,y.numero);
 const route=f.WM.simulaTragitti({data:DATE,carrello:'C02'});
 assert.equal(route.prima.righe[0].compito,y.numero);assert.equal(route.dopo.righe[0].compito,y.numero);
 f.WM.configuraPriorita({attiva:'no'});assert.equal(plan(f).piani[0].compito,x.numero);
});
test('scadenza baia reale anticipa la data cliente; urgenza manuale motivata e reversibile',()=>{
 const f=fixture();f.stock('01-01-1',10);f.stock('01-02-1',10,'B');
 const a=f.consegna(10),b=f.consegna(10);due(f,a,'2027-01-10');due(f,b,'2027-01-11');
 f.SP.SP().trasporti.push({numero:'T1',consegne:[b.numero],baia:{codice:'B01',data:DATE,inizio:'08:15',fine:'09:15'}});
 attiva(f);let rows=risk(f).consegne;assert.equal(rows[0].numero,b.numero);assert.equal(rows[0].termine,DATE+'T08:15');assert.equal(rows[0].fonte,'Appuntamento baia B01');
 unchanged(f,()=>urgent(f,a,''),/motivo/);urgent(f,a);assert.equal(risk(f).consegne.find(x=>x.numero===a.numero).manuale,true);
 f.WM.impostaUrgenzaPicking({consegna:a.numero,priorita:'automatica'});assert.equal(risk(f).consegne.find(x=>x.numero===a.numero).urgente,false);
 f.S.sped.trasporti[0].baia.annullata=true;assert.equal(risk(f).consegne.find(x=>x.numero===b.numero).termine,'2027-01-11T23:59');
});
test('scorta fisica disponibile attribuita una sola volta, arrivi e merce bloccata non accreditati',()=>{
 const f=fixture();f.stock('01-01-1',30);f.stock('01-01-2',40,'B');f.w.ubicazioni['01-01-2'].blocco='inventario';f.stock('GR-ZONE',50,'GR');
 const a=f.consegna(20,false),b=f.consegna(20,false);due(f,a,DATE);due(f,b,'2027-01-06');
 const before=JSON.stringify(f.S),local=JSON.stringify(f.local),rows=risk(f).consegne;
 assert.equal(rows[0].numero,a.numero);assert.equal(rows[0].coperta,20);assert.equal(rows[0].scoperta,0);assert.equal(rows[1].coperta,10);assert.equal(rows[1].scoperta,10);
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);quadra(f);
});
test('PICK già assegnati non duplicati; compiti bloccati segnalati separatamente',()=>{
 const f=fixture();f.stock('01-01-1',20);f.stock('01-02-1',20,'B');
 const a=f.consegna(20),b=f.consegna(15,false);due(f,a,DATE);due(f,b,DATE);f.w.ubicazioni['01-01-1'].blocco='inventario';
 const rows=risk(f).consegne;assert.equal(rows[0].mancante,0);assert.equal(rows[0].bloccati[0],task(f,a).numero);assert.equal(rows[1].coperta,15);
 assert.ok(rows[0].azione.includes('Sblocca'));
});
test('reintegro esaurimento precede picking ordinario; urgenza dinamica non crea missioni senza consenso',()=>{
 const f=fixture();f.stock('01-02-1',40,'R');f.stock('01-03-1',20,'P');
 const c=f.consegna(20); // FIFO: il PICK riserva 20 della prima UdC
 // Riserva distinta intera per il reintegro
 f.stock('01-04-1',40,'R2');f.WM.salvaRegolaReintegro({ubic:'01-01-1',mat:'TR-STD',minimo:10,massimo:40});
 attiva(f);let before=f.w.compiti.length;const r=risk(f).reintegri[0];assert.equal(r.urgente,true);assert.equal(f.w.compiti.length,before);
 f.WM.creaReintegro({ubic:'01-01-1',data:DATE});const t=f.w.compiti.at(-1);assert.equal(t.reintegro,true);assert.equal(f.WM.codaCompiti(DATE)[0].numero,t.numero);
 urgent(f,c);assert.equal(f.WM.codaCompiti(DATE)[0].numero,task(f,c).numero);
 assert.equal(risk(f).reintegri[0].stato,'IN ARRIVO');quadra(f);
});
test('reintegro critico precede soglia ordinaria in competizione per un solo fascio',()=>{
 const f=fixture();f.stock('F-01',50,'F1','2027-01-03','FERRO');const q=f.stock('F-03',1000,'F3','2027-01-03','FERRO');
 for(const ubic of ['F-01','F-02'])f.WM.salvaRegolaReintegro({ubic,mat:'FERRO',minimo:100,massimo:2000});
 assert.equal(f.WM.proposteReintegro(DATE)[0].ubic,'F-01');attiva(f);
 const p=f.WM.proposteReintegro(DATE);assert.equal(p[0].ubic,'F-02');assert.equal(p[0].proposta[0].udc,q.udc);assert.equal(p[1].quantita,0);
});
test('ondata conserva sequenza interna e cross-docking mantiene precedenza',()=>{
 const f=fixture();f.stock('01-01-1',20);f.stock('01-02-1',20,'B');const a=f.consegna(20),b=f.consegna(20);
 const x=task(f,a),y=task(f,b);x.ondata=y.ondata='W1';x.seq=1;y.seq=2;
 f.w.crossDock=true;f.stock('GR-ZONE',10,'G');const z=f.consegna(10);
 assert.equal(task(f,z).crossDock,true);attiva(f);urgent(f,b);
 const picking=f.WM.codaCompiti(DATE).filter(t=>t.tipo==='PICK');assert.deepEqual(Array.from(picking,t=>t.numero),[task(f,z).numero,x.numero,y.numero]);
});
test('priorità non ripianifica risorse esistenti o disponibilità inventariali',()=>{
 const f=fixture();f.stock('01-01-1',10);f.stock('01-02-1',10,'B');const a=f.consegna(10),b=f.consegna(10);
 f.WM.pianificaAutomatico({data:DATE,inizio:'08:00'});const p=JSON.stringify(f.WM.pianiRisorse()),mov=JSON.stringify(f.S.movimenti);
 attiva(f);urgent(f,b);assert.equal(JSON.stringify(f.WM.pianiRisorse()),p);assert.equal(JSON.stringify(f.S.movimenti),mov);assert.equal(plan(f).piani.length,0);quadra(f);
});
test('nessuna scadenza inventata e nessun dato storico ricostruito',()=>{
 const f=fixture();f.stock('01-01-1',10);f.consegna(10);const row=risk(f).consegne[0];assert.equal(row.termine,'');assert.equal(row.urgente,false);
 for(const d of ['2027-01-01','2027-02-30','2027-13-01'])unchanged(f,()=>f.WM.monitorPrioritaPicking(d),/Data|data/);
 unchanged(f,()=>f.WM.configuraPriorita({attiva:'forse'}),/attivare/);
});
test('tab Priorità picking con scadenze, scorte scoperte e collegamenti operativi, lettura pura',()=>{
 const f=fixture();f.stock('01-01-1',10);const c=f.consegna(20,false);due(f,c,DATE);f.N.salva();f.window.LAB_PAGINA.pagina='monitor';f.context.location.search='?vista=priorita';
 const before=JSON.stringify(f.S),local=JSON.stringify(f.local);
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 for(const x of ['Priorità picking','Priorità dinamica','Consegne da prelevare','Reintegri critici','Coda operativa dei compiti','Scoperto','URGENTE','Pianifica operatori e carrelli','Apri reintegro picking'])assert.ok(f.lab.innerHTML.includes(x),x);
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);
});
