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
test('piano vuoto e assenza spedizione non inizializzano stato né numeratori',()=>{
 const f=fixture();delete f.S.sped;const before=JSON.stringify(f.S),local=JSON.stringify(f.local),m=plan(f);
 assert.equal(m.ondate.length,0);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);assert.equal(m.baie.length,3);
});
test('allocazione fisica non duplicata, priorità cliente, rilascio reale selettivo e conferma RF',()=>{
 const f=fixture(),q=f.stock('01-01-1',30);const a=waiting(f,20),b=waiting(f,20);due(f,a,'2027-01-06');due(f,b,DATE);
 const before=JSON.stringify(f.S),local=JSON.stringify(f.local),m=plan(f);
 assert.equal(m.ondate[0].consegne[0].numero,b.numero);assert.equal(m.rinvii[0].consegna,a.numero);assert.match(m.rinvii[0].motivo,/mancano/);
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);let im=JSON.stringify(f.S.giacenze),mov=JSON.stringify(f.S.movimenti);
 release(f,m);const t=f.w.compiti.at(-1),o=f.w.ondateRilasciate.at(-1);assert.equal(o.pianificata,true);assert.equal(t.consegna,b.numero);assert.equal(q.ubic,'01-01-1');assert.equal(a.ondata,'in attesa');assert.equal(b.ondata,o.nome);
 assert.equal(JSON.stringify(f.S.giacenze),im);assert.equal(JSON.stringify(f.S.movimenti),mov);f.conferma(t);quadra(f);assert.equal(f.WM.statoPrelievo(b).stato,'C');
});
test('packing è il collo di bottiglia: modifica ipotesi e finestra cambia la fattibilità',()=>{
 const f=fixture();f.stock('01-01-1',50);const c=waiting(f,50);
 let m=plan(f,{fine:'08:30',minPack:25});assert.equal(m.ondate.length,0);assert.equal(m.rinvii[0].consegna,c.numero);
 m=plan(f,{fine:'08:30',minPack:5});assert.equal(m.ondate[0].finePick,'08:15');assert.equal(m.ondate[0].finePack,'08:20');
});
test('slot baia e buffer bloccano camion troppo vicino; altro camion compatibile viene incluso',()=>{
 const f=fixture();f.stock('01-01-1',20);f.stock('01-02-1',20,'B');const a=waiting(f,20),b=waiting(f,20);
 const ta=booking(f,a,'08:30','09:00'),tb=booking(f,b,'10:00','10:30','B01','BB123BB');
 const m=plan(f);assert.equal(m.rinvii[0].consegna,a.numero);assert.match(m.rinvii[0].motivo,/prima della baia/);
 assert.equal(m.ondate[0].consegne[0].numero,b.numero);assert.ok(m.camion.find(t=>t.numero===ta.numero).mancanti.includes(a.numero));assert.equal(m.camion.find(t=>t.numero===tb.numero).stato,'COPERTO DAL PIANO');
});
test('finestra di carico troppo breve per tutti i colli del camion: rinvio prima dell’allocazione',()=>{
 const f=fixture();for(let i=1;i<=4;i++)f.stock('01-0'+i+'-1',50,'L'+i);
 const c=waiting(f,200);booking(f,c,'10:00','10:15');const m=plan(f);
 assert.equal(m.ondate.length,0);assert.match(m.rinvii[0].motivo,/Finestra baia insufficiente: 22 min/);
});
test('massimo consegne crea più ondate non sovrapposte, rilascio solo della prima e arretrato ricalcolato',()=>{
 const f=fixture();f.stock('01-01-1',20);f.stock('01-02-1',20,'B');const a=waiting(f,20),b=waiting(f,20);
 const m=plan(f,{maxConsegne:1});assert.equal(m.ondate.length,2);assert.ok(m.ondate[0].finePack<=m.ondate[1].inizio);release(f,m);
 assert.equal(f.w.ondateRilasciate.length,1);assert.equal(f.w.ondateRilasciate[0].consegne.length,1);assert.equal(b.ondata,'in attesa');
 const m2=plan(f,{maxConsegne:1});assert.equal(m2.backlog.compiti,1);assert.equal(m2.backlog.colli,1);assert.equal(m2.ondate[0].consegne[0].numero,b.numero);assert.ok(m2.ondate[0].inizio>=m2.backlog.fineStimata);
});
test('cross-docking idoneo condiviso senza duplicare la quota PUTAWAY, rilascio conserva saldo e precedenze',()=>{
 const f=fixture();f.w.crossDock=true;const [put]=f.stock('GR-ZONE',30,'GR');const a=waiting(f,20),b=waiting(f,10),c=waiting(f,1);
 const m=plan(f);assert.equal(m.ondate[0].consegne.length,2);assert.equal(m.rinvii[0].consegna,c.numero);
 assert.ok(m.ondate[0].consegne.every(x=>x.picks.every(t=>t.crossDock)));assert.equal(put.qta,30);
 release(f,m);assert.equal(put.stato,'annullato');assert.equal(f.w.compiti.filter(t=>t.crossDock).reduce((s,t)=>s+t.qta,0),30);quadra(f);
});
test('prenotazioni operatori e carrelli/manutenzione rispettate nella stima; nessuna assegnazione reale',()=>{
 const f=fixture();f.stock('01-01-1',10);f.stock('01-02-1',10,'B');const a=f.consegna(10);const t=f.w.compiti.at(-1);
 f.WM.pianificaCompito({compito:t.numero,data:DATE,inizio:'08:00',fine:'08:20',risorsa:'MAG01 Marco',carrello:'C02'});
 f.WM.programmaIndisponibilita({risorsaCarrello:'C|C01',data:DATE,inizio:'08:20',fine:'09:00',motivo:'manutenzione'});const c=waiting(f,10);
 const before=JSON.stringify(f.WM.pianiRisorse()),m=plan(f);assert.ok(m.ondate[0].inizio>='08:25');assert.ok(m.ondate[0].slot.every(x=>x.carrello!=='C01'||x.da>=540));assert.equal(JSON.stringify(f.WM.pianiRisorse()),before);
});
test('firma obsoleta dopo variazione di capacità o scorte: nessuna missione e nessun dato modificato',()=>{
 const f=fixture();f.stock('01-01-1',20);waiting(f,20);const m=plan(f);
 unchanged(f,()=>f.WM.rilasciaOndataPianificata({...m.parametri,minPack:10,firma:m.firma}),/Proposta cambiata/);
 f.w.ubicazioni['01-01-1'].blocco='inventario';unchanged(f,()=>release(f,m),/Nessuna ondata/);
});
test('errore di salvataggio durante rilascio: rollback delle prenotazioni delle missioni e numeratori',()=>{
 const f=fixture();f.stock('01-01-1',20);waiting(f,20);const m=plan(f);const salva=f.N.salva;f.N.salva=()=>{throw Error('guasto salvataggio');};
 unchanged(f,()=>release(f,m),/guasto salvataggio/);f.N.salva=salva;assert.equal(f.w.compiti.length,0);assert.equal(f.w.ondateRilasciate,undefined);
});
test('saturazione baie elevata segnala rischio, senza inventare appuntamenti né spostare prenotazioni',()=>{
 const f=fixture();f.stock('01-01-1',20);const c=waiting(f,20),t=booking(f,c,'10:00','10:30');const before=JSON.stringify(t.baia);
 const m=plan(f,{sogliaBaie:1});assert.ok(m.avvisi.some(a=>a.rif==='B01'&&a.testo.includes('Saturazione')));assert.equal(m.ondate.length,1);assert.equal(JSON.stringify(t.baia),before);
});
test('validazione input: turni, calendario, risorse, buffer, soglie; nessuna modifica',()=>{
 const f=fixture();for(const extra of [{data:'2027-02-30'},{data:'2027-01-01'},{inizio:'05:45'},{fine:'23:00'},{addettiPick:4},{addettiPack:0},{minPack:0},{buffer:121},{maxConsegne:0},{sogliaBaie:101},{imballo:'X'}])unchanged(f,()=>plan(f,extra),/Data|data|finestra|intero|imballo/);
});
test('monitor ondate con agenda, spedizioni, rinvii, conferma selettiva e dettagli UdC; sola lettura',()=>{
 const f=fixture();f.stock('01-01-1',20);waiting(f,20);f.window.LAB_PAGINA.pagina='monitor';f.context.location.search='?vista=ondate';
 const before=JSON.stringify(f.S),local=JSON.stringify(f.local);
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 for(const x of ['Wave Management','Pianifica il turno','Agenda picking e packing','Camion e saturazione delle baie','Rilascia SOLO la prima ondata','Rinvii e criticità','Ondate rilasciate dal pianificatore'])assert.ok(f.lab.innerHTML.includes(x),x);
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);
});
test('due consegne sulla stessa UdC non vengono programmate in contemporanea anche con due coppie disponibili',()=>{
 const f=fixture();f.stock('01-01-1',40);waiting(f,20);waiting(f,20);const m=plan(f),ss=m.ondate[0].slot;
 assert.equal(ss.length,2);assert.equal(ss[0].quant,ss[1].quant);assert.ok(ss[0].a<=ss[1].da||ss[1].a<=ss[0].da);
});
test('un camion con più consegne non è dichiarato coperto quando una consegna è senza scorta',()=>{
 const f=fixture();f.stock('01-01-1',20);const a=waiting(f,20),b=waiting(f,20),t=f.tras([a,b],{targa:'AA123BB',veicolo:'MOTRICE'});
 f.SP.prenotaBaia({trasporto:t.numero,data:DATE,baia:'B01',inizio:'10:00',fine:'10:30'});
 const m=plan(f);assert.equal(m.camion[0].stato,'DA VERIFICARE');assert.ok(m.camion[0].mancanti.includes(b.numero));assert.ok(m.ondate[0].consegne[0].numero===a.numero);
});
