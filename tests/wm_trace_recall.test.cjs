'use strict';
// Traceability / FEFO / Recall: integrated transactions and legacy compatibility.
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
function expiry(f,mat,l,scadenza){return f.QM.trSetExpiry({materiale:mat,lotto:l,scadenza,data:DATE,motivo:'Certificato lotto'});}
function fefo(f,mat='TR-STD'){f.QM.trConfig({materiale:mat,data:DATE,attivo:'si'});}
function search(f,mat,lotto){return f.QM.trPreview({materiale:mat,lotto});}
function recall(f,mat,lotto,seriale=''){f.QM.trOpen({materiale:mat,lotto,seriale,data:D3,motivo:'Difetto documentato'});return f.QM.trMonitor().richiami.at(-1);}
function ship(f,c,data=DATE){f.pick(c);f.SD.uscitaMerci({consegna:c.numero,data});return c;}
test('FEFO sceglie scadenza anticipata, esclude scaduti e ignoti; FIFO storico non alterato',()=>{
 const f=fixture();f.stock('01-01-1',10,'EARLY','2027-01-03');f.stock('01-02-1',10,'LATE','2027-01-04');f.stock('01-03-1',10,'EXPIRED','2027-01-03');f.stock('01-04-1',10,'UNKNOWN','2027-01-03');
 expiry(f,'TR-STD','EARLY','2027-02-01');expiry(f,'TR-STD','LATE',DATE);expiry(f,'TR-STD','EXPIRED','2027-01-04');fefo(f);
 const c=f.consegna(10);assert.equal(f.WM.quanti(q=>q.id===f.WM.aperti().find(x=>x.consegna===c.numero).quant)[0].lotto,'LATE');
 ship(f,c);assert.equal(c.lotti[0].lotto,'LATE');assert.equal(f.QM.trBlocked('TR-STD','EXPIRED',DATE),'Lotto scaduto');assert.equal(f.QM.trBlocked('TR-STD','UNKNOWN',DATE),'Scadenza non documentata');quadra(f);
});
test('Scadenza dopo riserva: RF e uscita 601 bloccate senza modifiche',()=>{
 const f=fixture();f.stock('01-01-1',10,'X');expiry(f,'TR-STD','X',DATE);fefo(f);
 const c=f.consegna(5),t=f.WM.aperti().find(t=>t.consegna===c.numero);
 unchanged(f,()=>f.conferma(t,{data:D2}),/scaduto/);f.conferma(t);unchanged(f,()=>f.SD.uscitaMerci({consegna:c.numero,data:D2}),/scaduto/);
 unchanged(f,()=>f.N.movimento('TR-STD',-1,D2,'601','DIRECT',{lotti:[{lotto:'X',qta:1}]}),/Tracciabilità/);quadra(f);
});
test('Genealogia dai lotti fisici PSA al prodotto, 601 e richiamo transitivo; isolamento non contabile',()=>{
 const f=fixture();f.stock('PSA-L1',10,'FERRO-A','2027-01-03','FERRO');f.stock('PSA-L1',10,'FERRO-B','2027-01-04','FERRO');expiry(f,'FERRO','FERRO-A','2027-02-01');expiry(f,'FERRO','FERRO-B','2027-01-25');fefo(f,'FERRO');
 const o={numero:String(f.N.numero('produzione')),materiale:'TR-STD',qta:5,data:DATE,eventi:[]};f.S.produzione.push(o);
 f.PP.prelievo({ordine:o.numero,data:DATE,kg:10});assert.equal(o.eventi[0].lotti[0].lotto,'FERRO-B');f.PP.entrata({ordine:o.numero,data:DATE,qta:5});
 const l=o.eventi.at(-1).lotto,task=f.WM.aperti().find(t=>t.tipo==='PUTAWAY'&&t.mat==='TR-STD');f.conferma(task);
 const c=f.consegna(3);ship(f,c);assert.equal(c.lotti[0].lotto,l);
 const preview=JSON.stringify(f.S),r=search(f,'FERRO','FERRO-B');assert.equal(JSON.stringify(f.S),preview);assert.ok(r.lotti.some(x=>x.mat==='TR-STD'&&x.lotto===l));assert.equal(r.clienti[0].qta,3);assert.equal(r.clienti[0].consegna,c.numero);assert.ok(!search(f,'FERRO','FERRO-A').clienti.length);
 const g=JSON.stringify(f.S.giacenze),mv=f.S.movimenti.length,fi=f.S.registrazioni.length,k=recall(f,'FERRO','FERRO-B');assert.equal(JSON.stringify(f.S.giacenze),g);assert.equal(f.S.movimenti.length,mv);assert.equal(f.S.registrazioni.length,fi);
 assert.equal(f.QM.trBlocked('TR-STD',l,D3),'Product Recall');assert.equal(f.QM.trBlocked('FERRO','FERRO-A',D3),'');assert.equal(f.SD.atp('TR-STD').giacenza,0);
 unchanged(f,()=>f.N.movimento('TR-STD',-1,D3,'601','DIRECT'),/Tracciabilità/);
 const ct=f.WM.controlTower({data:D3,giorni:3});assert.ok(ct.allarmi.some(a=>a.rif===k.id));quadra(f);
 unchanged(f,()=>f.QM.trClose({pratica:k.id,data:D3,nota:'chiusura'}),/Completa/);
 f.QM.trContact({pratica:k.id,consegna:c.numero,data:D3,esito:'confermato',nota:'Risposta simulata'});assert.equal(f.QM.trMonitor().richiami[0].risposte[c.numero].esito,'confermato');
});
test('Seriale: traccia la vendita e identifica il lotto senza confondere materiali',()=>{
 const f=fixture();f.stock('01-01-1',3,'SAME','2027-01-03','TR-ALTA');f.stock('01-02-1',2,'SAME');
 const c=f.consegna(1,true,'TR-ALTA');ship(f,c);const sn=c.seriali[0],r=f.QM.trPreview({materiale:'TR-ALTA',seriale:sn});
 assert.ok(r.seriali.some(x=>x.sn===sn&&x.stato==='cliente'));assert.equal(r.clienti[0].consegna,c.numero);recall(f,'TR-ALTA','',sn);assert.equal(f.QM.trBlocked('TR-STD','SAME',D3),'');assert.equal(f.QM.trBlocked('TR-ALTA','SAME',D3),'Product Recall');
});
test('Richiamo interno chiudibile ma non libera la merce, nessuna duplicazione del blocco QM',()=>{
 const f=fixture();f.stock('01-01-1',10,'X');const k=recall(f,'TR-STD','X');
 f.QM.trClose({pratica:k.id,data:D3,nota:'Isolamento verificato'});assert.match(f.QM.trMonitor().richiami[0].stato,/chiuso/);assert.equal(f.QM.trBlocked('TR-STD','X',D3),'Product Recall');unchanged(f,()=>f.QM.trOpen({materiale:'TR-STD',lotto:'X',data:D3,motivo:'doppio'}),/già/);quadra(f);
});
test('Cross-docking non aggira richiamo, e FEFO non legge dati futuri o ignoti',()=>{
 const f=fixture();f.stock('GR-ZONE',10,'X');f.S.wm.crossDock=true;recall(f,'TR-STD','X');const c=f.consegna(3,false);
 unchanged(f,()=>f.WM.creaPrelievo(c,D3),/mancano/);
});
test('UI report registra controlli e rende fascicolo e avvertenze; anteprima pura',()=>{
 const f=fixture();f.stock('01-01-1',5,'UI');recall(f,'TR-STD','UI');f.window.LAB_PAGINA.pagina='report';vm.runInContext(read('app/blueprints/erp_qualita/static/qm-pagine.js'),f.context);
 for(const x of ['Product Recall','Analizza tracciabilità','Registra scadenza','REC-0001','Virgilio','anche dopo la chiusura'])assert.ok(f.lab.innerHTML.includes(x),x);
});
test('Reso 651 RMA: nuovo lotto in genealogia, recupero documentato e chiusura senza liberazione',()=>{
 const f=fixture();f.stock('01-01-1',4,'PARTITA');const c=f.consegna(4);ship(f,c);f.SD.fattura({consegna:c.numero,data:DATE});
 const k=recall(f,'TR-STD','PARTITA');f.QM.trContact({pratica:k.id,consegna:c.numero,data:D3,esito:'confermato',nota:'Ricevuta conferma'});
 f.WM.reverseApri({consegna:c.numero,qta:4,origine:'CLIENTE',tipo:'NON_CONFORME',riferimento:'RECALL',motivo:'Difetto documentato',data:D3});
 const r=f.WM.reverseCasi().at(-1);f.WM.reverseAutorizza({rma:r.id,data:D3,atteso:D4,vettore:'V10',trasporto:40,movimentazione:10,qualita:15,smaltimento:5,perdita:80});
 f.WM.reverseRicevi({rma:r.id,data:D4,qta:4,ddt:'DDT-RECALL'});
 let report=f.QM.trMonitor().richiami[0].report;assert.equal(report.clienti[0].recuperati,4);
 const q=f.WM.quanti(q=>q.reverse===r.id&&q.reverseInEsame)[0];assert.ok(report.lotti.some(l=>l.lotto===q.lotto));assert.equal(f.QM.trBlocked(q.mat,q.lotto,D4),'Product Recall');assert.equal(f.QM.trExtra(q.mat,D4),0);
 f.QM.trClose({pratica:k.id,data:D4,nota:'Tutte le unità in quarantena'});assert.match(f.QM.trMonitor().richiami[0].stato,/chiuso/);quadra(f);
});
test('Anteprima su lotto non identificato segnala consegne incomplete e non autorizza chiusura',()=>{
 const f=fixture();f.stock('01-01-1',5,'X');const c=f.consegna(1,false);c.pgi=DATE;delete c.lotti;
 assert.ok(search(f,'TR-STD','X').incerte.includes(c.numero));const k=recall(f,'TR-STD','X');unchanged(f,()=>f.QM.trClose({pratica:k.id,data:D3,nota:'verifica'}),/Completa/);
});
