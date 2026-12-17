'use strict';
// Motori ERP reali, browser/storage isolati; nessun dispositivo fisico.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const files=['app/static/js/lab-motore.js','app/static/js/erp/nucleo.js','app/static/js/erp/ui.js','app/blueprints/erp_vendite/static/sd-logica.js','app/blueprints/erp_magazzino/static/wm-logica.js','app/blueprints/erp_spedizione/static/sp-logica.js','app/blueprints/erp_innovazione/static/in-logica.js','app/blueprints/erp_acquisti/static/mm-logica.js'];
const code=files.map(read),DATE='2027-01-05';
function fixture(){
  const local={},lab={dataset:{},innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],insertAdjacentHTML(where,html){this.innerHTML=where==='beforeend'?this.innerHTML+html:html+this.innerHTML;}};
  const window={LAB_PAGINA:{chiave:'test-sp',pagina:'trasporti'},dispatchEvent(){}};
  const context=vm.createContext({window,location:{pathname:'/spedizione/trasporti',search:''},URLSearchParams,CustomEvent:class {},localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>{local[k]=v;},removeItem:k=>{delete local[k];}},document:{scripts:[],getElementById:()=>lab,createElement:()=>({innerHTML:'',querySelector:()=>null})}});
  code.forEach(c=>vm.runInContext(c,context));
  const N=window.SD4.avvia('test-sp'),S=N.S,WM=window.WM4,SP=window.SP4,IN=window.IN4,SD=window.SD4;
  S.avviato='2027-01-01';S.quizContabile=false;WM.attiva({data:'2027-01-02'});SP.SP();window.MM4.P();
  function stock(b,qta,lotto='L1',dt='2027-01-03'){
    N.movimento('TR-STD',qta,dt,'101','ACQ-'+lotto,{lotto});
    if(b==='GR-ZONE')return WM.entrata('TR-STD',qta,dt,'ACQ-'+lotto,'',lotto);
    const q=WM.nuovoQuant(b,'TR-STD',qta,String(N.numero('udc')),dt,'ACQ-'+lotto);q.lotto=lotto;q.docOrigine='ACQ-'+lotto;N.salva();return q;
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
  return {N,S,WM,SP,SD,IN,MM:window.MM4,window,context,lab,stock,consegna,conferma,pick,pack,tras,load,local,get w(){return S.wm;}};
}
function unchanged(f,act,re){const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);assert.throws(act,re);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);}
function quadra(f){assert.ok(f.WM.quadratura().every(q=>q.ok));}

function trasferimento(f,b,a,qta=10){
 const q=f.stock(b,qta,'L'+b);f.WM.trasferisci({udc:q.udc,a,data:DATE});return f.w.compiti.at(-1);
}
function esegui(f,t,inizio='08:00',fine='08:20',chiusura='08:12',car='C02'){
 f.WM.pianificaCompito({compito:t.numero,risorsa:'MAG01 Marco',carrello:car,data:DATE,inizio,fine});
 f.WM.avviaCompito({compito:t.numero,risorsa:'MAG01 Marco',carrello:car,data:DATE,ora:inizio});
 f.conferma(t,{carrello:car,ora:chiusura});
}
test('geometria: nessun attraversamento scaffali, corridoio più vicino e verticale separato',()=>{
 const {WM}=fixture();
 assert.equal(WM.tragitto('01-01-1','01-05-2').metri,12);
 assert.equal(WM.tragitto('01-01-1','01-05-2').sollevamento,2);
 assert.equal(WM.tragitto('01-05-1','02-05-1').metri,14);
 assert.equal(WM.tragitto('01-02-1','02-02-1').metri,20);
 assert.equal(WM.tragitto('GR-ZONE','GI-ZONE').metri,8);
 assert.equal(WM.tragitto('TERZI-001','GI-ZONE'),null);
});
test('ottimizzazione pura con missioni complete successive: non peggiora, cambia ordine e salva solo priorità',()=>{
 const f=fixture(),t1=trasferimento(f,'03-05-1','01-05-1'),t2=trasferimento(f,'01-01-1','03-01-1');
 const before=JSON.stringify(f.S),local=JSON.stringify(f.local),p=f.WM.simulaTragitti({data:DATE,carrello:'C02'});
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);assert.equal(p.prima.righe[0].compito,t1.numero);
 assert.equal(p.dopo.righe[0].compito,t2.numero);assert.ok(p.risparmioMetri>0);assert.ok(p.dopo.costo<=p.prima.costo);
 assert.equal(p.dopo.righe[1].base,t2.a);f.WM.applicaSequenzaTragitti({data:DATE,carrello:'C02'});
 assert.equal(t2.seqLogistica,1);assert.equal(t1.seqLogistica,2);assert.equal(t1.stato,'aperto');assert.equal(f.WM.pianiRisorse().length,0);quadra(f);
});
test('ottimizzazione rispetta profili, blocco ubicazioni e compiti già assegnati',()=>{
 const f=fixture(),a=trasferimento(f,'01-01-2','02-01-1'),b=trasferimento(f,'01-02-1','02-02-1'),c=trasferimento(f,'01-03-1','02-03-1');
 f.w.ubicazioni[b.da].blocco='INV';f.WM.pianificaCompito({compito:c.numero,risorsa:'MAG01 Marco',carrello:'C01',data:DATE,inizio:'08:00',fine:'08:20'});
 const p=f.WM.simulaTragitti({data:DATE,carrello:'C01'});assert.equal(p.dopo.righe.length,0);
 assert.ok(p.esclusi.some(x=>x.compito===a.numero&&/compatibile/.test(x.motivo)));
 assert.ok(p.esclusi.some(x=>x.compito===b.numero&&/bloccata/.test(x.motivo)));
 assert.ok(p.esclusi.some(x=>x.compito===c.numero&&/assegnato/.test(x.motivo)));
});
test('conferma pianificata: tempi registrati, posizione persistita e costo esatto; doppia conferma rifiutata',()=>{
 const f=fixture(),t=trasferimento(f,'01-01-1','02-01-1'),reg=f.S.registrazioni.length;
 esegui(f,t);const x=t.percorrenza;
 assert.equal(x.base,'PARCO');assert.equal(x.vuoto,9);assert.equal(x.carico,14);assert.equal(x.fonte,'registrato');assert.equal(x.minuti,12);
 assert.equal(x.costi.operatore,4.8);assert.equal(x.costi.carrello,2.4);assert.equal(x.costi.energia,0.02);assert.equal(x.costi.totale,7.22);
 assert.equal(f.w.posCarrelli.C02,t.a);assert.equal(f.S.registrazioni.length,reg);quadra(f);
 unchanged(f,()=>f.conferma(t),/non aperto/);
 const n=trasferimento(f,'02-02-1','03-02-1');esegui(f,n,'08:20','08:40','08:35');
 assert.equal(n.percorrenza.base,t.a);const c=f.WM.costiLogistica(DATE,DATE);
 assert.equal(c.totali.compiti,2);assert.equal(c.totali.registrati,27);assert.equal(c.totali.totale, Math.round((x.costi.totale+n.percorrenza.costi.totale)*100)/100);assert.equal(c.perCarrello.length,1);
});
test('tariffe con decorrenza, storico non riscritto e lettura periodo chiuso',()=>{
 const f=fixture(),t=trasferimento(f,'01-01-1','01-02-1');f.conferma(t);
 const old=t.percorrenza.costi.totale,tar=f.WM.tariffeLogistica(DATE);
 f.WM.salvaTariffeLogistica({...tar,data:DATE,operatore:48});
 assert.equal(f.WM.tariffeLogistica('2027-01-04').operatore,24);assert.equal(f.WM.tariffeLogistica(DATE).operatore,48);
 assert.equal(t.percorrenza.costi.totale,old);
 const n=trasferimento(f,'02-01-1','02-02-1');f.conferma(n);assert.equal(n.percorrenza.tariffe.operatore,48);
 assert.equal(n.percorrenza.fonte,'stimato');assert.ok(n.percorrenza.costi.operatore>0);
 unchanged(f,()=>f.WM.salvaTariffeLogistica({...tar,data:DATE}),/già presente/);
 f.S.monthlyClosings={'2027-01':true};assert.equal(f.WM.costiLogistica(DATE,DATE).totali.compiti,2);
});
test('prelievo zero: nessuna distanza a carico, differenza e nessuna duplicazione dei costi',()=>{
 const f=fixture();f.stock('01-01-1',20);const c=f.consegna(10),t=f.w.compiti.find(x=>x.consegna===c.numero);f.conferma(t,{qta:0});
 assert.equal(t.percorrenza.carico,0);assert.equal(t.percorrenza.fine,t.da);assert.equal(t.percorrenza.fonte,'stimato');assert.equal(f.WM.costiLogistica(DATE,DATE).totali.compiti,1);quadra(f);
});
test('annullamento dopo avvio: costi del tempo, posizione ignota, nessun movimento',()=>{
 const f=fixture(),t=trasferimento(f,'01-01-1','02-01-1'),before=JSON.stringify(f.S.giacenze);
 f.WM.pianificaCompito({compito:t.numero,risorsa:'MAG01 Marco',carrello:'C02',data:DATE,inizio:'08:00',fine:'08:20'});
 f.WM.avviaCompito({compito:t.numero,risorsa:'MAG01 Marco',carrello:'C02',data:DATE,ora:'08:00'});
 f.WM.annullaPiano({compito:t.numero,data:DATE,ora:'08:05',motivo:'guasto'});
 const c=f.WM.costiLogistica(DATE,DATE);assert.equal(c.righe[0].tipo,'ANNULLATO');assert.equal(c.righe[0].metri,null);assert.equal(c.totali.totale,3);
 assert.equal(f.w.posCarrelli.C02,null);assert.equal(t.stato,'aperto');assert.equal(JSON.stringify(f.S.giacenze),before);
});
test('ABC senza prelievi: C per tutti, nessuna proposta economica, regola classica per distanza; slotting verificato',()=>{
 const f=fixture();f.stock('03-05-2',20);
 assert.ok(f.IN.abcPrelievi().every(x=>x.classe==='C'));assert.equal(f.IN.propostaEconomica().length,0);assert.ok(f.IN.propostaSlotting().every(x=>x.regola==='distanza'&&x.dopo<x.prima));
 f.IN.applicaSlotting({data:DATE});assert.equal(f.w.slottingVerificato,DATE);quadra(f);
});
function frequenza(f){
 for(let i=0;i<20;i++)f.w.compiti.push({numero:'H'+i,tipo:'PICK',mat:'TR-STD',stato:'confermato',qtaEff:1,confermato:DATE,da:'03-05-2',a:'GI-ZONE'});
}
test('slotting a beneficio netto positivo, destinazioni originali libere e uniche, esclusione riserve e blocchi',()=>{
 const f=fixture(),q1=f.stock('03-05-2',20),q2=f.stock('03-04-2',20),q3=f.stock('03-03-2',20),q4=f.stock('03-02-2',20);
 f.w.ubicazioni[q3.ubic].blocco='INV';f.WM.trasferisci({udc:q4.udc,a:'02-05-2',data:DATE});frequenza(f);
 const cfg={data:DATE,osservazione:1,orizzonte:30},p=f.IN.propostaSlotting(cfg);
 assert.equal(p.length,2);assert.ok(p.every(x=>x.netto>0&&f.WM.occupazione(x.a)===0));assert.equal(new Set(p.map(x=>x.a)).size,2);
 assert.ok(p.some(x=>x.udc===q1.udc));assert.ok(p.some(x=>x.udc===q2.udc));
 const giac=JSON.stringify(f.S.giacenze);f.IN.applicaSlotting(cfg);
 assert.equal(JSON.stringify(f.S.giacenze),giac);assert.equal(f.WM.aperti().filter(t=>t.motivo&&t.motivo.includes('slotting')).length,2);quadra(f);
});
test('slotting transazionale: secondo trasferimento fallisce, primo e storage ripristinati',()=>{
 const f=fixture();f.stock('03-05-2',20);f.stock('03-04-2',20);frequenza(f);
 const cfg={data:DATE,osservazione:1,orizzonte:30};assert.equal(f.IN.propostaSlotting(cfg).length,2);
 let n=0,fn=f.WM.trasferisci;f.WM.trasferisci=(...args)=>{if(++n===2)throw Error('guasto');return fn(...args);};
 unchanged(f,()=>f.IN.applicaSlotting(cfg),/guasto/);
});
test('monitor tragitti e pagina slotting: dati e comandi renderizzati',()=>{
 const f=fixture();trasferimento(f,'03-05-1','01-05-1');f.window.LAB_PAGINA.pagina='monitor';f.lab.dataset.monitorVista='tragitti';
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 assert.match(f.lab.innerHTML,/Simulazione tragitti carrelli/);assert.match(f.lab.innerHTML,/<polyline/);assert.match(f.lab.innerHTML,/Costi della logistica interna/);assert.match(f.lab.innerHTML,/data-prefisso="trtar"/);
 f.window.LAB_PAGINA.pagina='slotting';vm.runInContext(read('app/blueprints/erp_innovazione/static/in-pagine.js'),f.context);
 assert.match(f.lab.innerHTML,/Slotting intelligente/);assert.match(f.lab.innerHTML,/Beneficio netto/);assert.match(f.lab.innerHTML,/data-prefisso="sl"/);
});
