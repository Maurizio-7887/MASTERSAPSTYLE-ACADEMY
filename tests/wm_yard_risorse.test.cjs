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
function ordine(f,qta=100){f.MM.ordine({materiale:'FERRO',fornitore:'F100',qta,prezzo:1,data:'2027-01-03'});return f.S.acquisti.at(-1);}
function inbound(f,o,extra={}){f.WM.prenotaInbound({ordine:o.numero,qta:o.qta,ddt:'DDT-'+o.numero,targa:'AA123BB',baia:'R01',data:DATE,inizio:'08:00',fine:'09:00',...extra});return f.WM.visiteYard().at(-1);}
function gate(f,v,ora='07:45',extra={}){return f.WM.ingressoYard({visita:v.id,targa:v.targa,data:DATE,ora,...extra});}
function dock(f,v,ora='08:00'){return f.WM.attraccaInbound({visita:v.id,data:DATE,ora});}
function migo(f,v,q,ora='08:15',extra={}){return f.MM.entrata({ordine:v.doc,visita:v.id,ddt:v.ddt,qta:q,data:DATE,ora,...extra});}
function out(f,v,ora='09:10',extra={}){return f.WM.uscitaYard({visita:v.id,data:DATE,ora,...extra});}
function truck(f,targa='ZZ123ZZ'){f.stock('01-01-1',20);const c=f.pick(f.consegna(10)),xs=f.pack(c),t=f.tras([c],{targa,veicolo:'MOTRICE'});f.SP.prenotaBaia({trasporto:t.numero,data:DATE,baia:'B01',inizio:'08:00',fine:'09:00'});return {c,xs,t};}
function assegna(f,t,extra={}){return f.WM.pianificaCompito({compito:t.numero,risorsa:'MAG01 Marco',carrello:'C01',data:DATE,inizio:'08:00',fine:'08:20',...extra});}
function avvia(f,t,extra={}){return f.WM.avviaCompito({compito:t.numero,risorsa:'MAG01 Marco',carrello:'C01',data:DATE,ora:'08:00',...extra});}
function task(f,bin='01-01-1',q=10){f.stock(bin,q,'L'+bin);const c=f.consegna(q);return f.w.compiti.find(x=>x.consegna===c.numero);}
test('inbound: gate e attesa non modificano stock/FI, MIGO unico in baia con DDT e quarantena',()=>{
 const f=fixture(),o=ordine(f),v=inbound(f,o);assert.equal(f.S.giacenze.FERRO,0);
 unchanged(f,()=>migo(f,v,100),/non in baia/);
 unchanged(f,()=>f.MM.entrata({ordine:o.numero,qta:100,ddt:v.ddt,data:DATE}),/pianificato/);
 unchanged(f,()=>gate(f,v,'07:45',{targa:'ERRATA'}),/targa/);
 gate(f,v);assert.equal(v.posto,'Y01');unchanged(f,()=>dock(f,v,'07:55'),/orario/);dock(f,v);assert.equal(v.posto,'');assert.equal(f.S.registrazioni.length,0);
 unchanged(f,()=>migo(f,v,100,'08:15',{ddt:'ERRATO'}),/DDT/);
 migo(f,v,100,'08:15',{danneggiati:10,danno:'fasci danneggiati'});assert.equal(f.S.giacenze.FERRO,100);assert.equal(v.ricevuto,100);assert.equal(v.entrate.length,1);assert.equal(f.WM.inUbic('Q-ZONE')[0].qta,10);assert.equal(f.w.compiti.filter(t=>t.tipo==='PUTAWAY').length,1);quadra(f);
 unchanged(f,()=>migo(f,v,1),/Restano|residuo|Quantità/);
 f.WM.liberaInbound({visita:v.id,data:DATE,ora:'08:30'});out(f,v,'08:40');assert.equal(v.stato,'uscito');assert.equal(f.WM.monitorYard(DATE).baie[0].effettivi,30);
});
test('inbound parziale: rilascio motivato, quantità prenotate, sovrapposizioni e targa',()=>{
 const f=fixture(),o=ordine(f,100),v=inbound(f,o,{qta:60});
 unchanged(f,()=>inbound(f,o,{qta:50,baia:'R02',targa:'ZZ999ZZ',ddt:'X'}),/residuo/);
 const o2=ordine(f,100);unchanged(f,()=>inbound(f,o2,{targa:'ZZ999ZZ'}),/già prenotata/);
 unchanged(f,()=>inbound(f,o2,{baia:'R02'}),/Targa già/);
 gate(f,v);dock(f,v);migo(f,v,40);unchanged(f,()=>f.WM.liberaInbound({visita:v.id,data:DATE,ora:'08:30'}),/motivo/);
 f.WM.liberaInbound({visita:v.id,data:DATE,ora:'08:30',motivo:'mancano 20 kg'});out(f,v);assert.equal(o.entrato,40);
 const n=inbound(f,o,{qta:60,inizio:'10:00',fine:'11:00',ddt:'SECONDO'});assert.equal(n.qta,60);
});
test('piazzale esaurito: sei posti reali, il settimo resta prenotato finché si libera un posto',()=>{
 const f=fixture(),vs=[];
 for(let i=0;i<7;i++){const o=ordine(f,10),da=String(8+i).padStart(2,'0')+':00',a=String(9+i).padStart(2,'0')+':00';vs.push(inbound(f,o,{targa:'AA'+i+'BB',inizio:da,fine:a}));}
 vs.slice(0,6).forEach(v=>gate(f,v));assert.equal(f.WM.monitorYard(DATE).attesa,6);unchanged(f,()=>gate(f,vs[6]),/pieno/);
 dock(f,vs[0]);gate(f,vs[6],'08:01');assert.equal(vs[6].posto,'Y01');
});
test('sforamento inbound blocca il camion successivo e rileva tempi effettivi',()=>{
 const f=fixture(),a=inbound(f,ordine(f)),b=inbound(f,ordine(f),{targa:'BB123BB',inizio:'09:00',fine:'10:00'});
 gate(f,a);gate(f,b);dock(f,a);unchanged(f,()=>dock(f,b,'09:05'),/occupata/);
 migo(f,a,100,'09:10');f.WM.liberaInbound({visita:a.id,data:DATE,ora:'09:20'});dock(f,b,'09:21');
 assert.equal(f.WM.monitorYard(DATE,'09:30').baie[0].effettivi,89);assert.equal(b.stato,'in_baia');
});
test('guasto MIGO durante creazione PUTAWAY: stock/registrazioni/doc/visita ripristinati',()=>{
 const f=fixture(),v=inbound(f,ordine(f));gate(f,v);dock(f,v);
 const fn=f.WM.entrata;f.WM.entrata=()=>{throw Error('guasto deposito');};
 unchanged(f,()=>migo(f,v,100),/guasto deposito/);f.WM.entrata=fn;migo(f,v,100);assert.equal(f.WM.visiteYard()[0].ricevuto,100);
});
test('compatibilità: MIGO ordinario senza visita continua a registrarsi',()=>{
 const f=fixture(),o=ordine(f);f.MM.entrata({ordine:o.numero,qta:100,data:DATE,ddt:'OLD'});assert.equal(f.S.giacenze.FERRO,100);quadra(f);
});
test('outbound: gate-in obbligatorio per visita, partenza 601 libera baia, gate-out senza altra scrittura',()=>{
 const f=fixture(),a=truck(f);f.WM.registraOutbound({trasporto:a.t.numero});const v=f.WM.visiteYard()[0];
 unchanged(f,()=>f.SP.arrivoBaia({trasporto:a.t.numero,data:DATE,ora:'08:00'}),/gate-in/);
 gate(f,v);f.SP.arrivoBaia({trasporto:a.t.numero,data:DATE,ora:'08:00'});assert.equal(v.stato,'in_baia');unchanged(f,()=>out(f,v),/Libera/);
 f.load(a.xs[0],a.t,{ora:'08:20'});f.SP.parti({trasporto:a.t.numero,data:DATE,ora:'08:30'});assert.equal(v.stato,'pronto_uscita');const n=f.S.movimenti.length;
 out(f,v,'08:40');assert.equal(v.stato,'uscito');assert.equal(f.S.movimenti.length,n);quadra(f);
});
test('visita outbound impedisce cancellazione o riprogrammazione incoerente; uscita senza servizio annulla baia',()=>{
 const f=fixture(),a=truck(f);f.WM.registraOutbound({trasporto:a.t.numero});const v=f.WM.visiteYard()[0];
 unchanged(f,()=>f.SP.annullaBaia({trasporto:a.t.numero,motivo:'spostamento'}),/visita Yard/);
 gate(f,v);out(f,v,'08:00',{motivo:'guasto'});assert.equal(a.t.baia.annullata,true);assert.equal(v.stato,'uscito');
});
test('targa inbound occupata non può prenotare outbound contemporaneo',()=>{
 const f=fixture(),a=truck(f,'ZZ123ZZ'),o=ordine(f);unchanged(f,()=>inbound(f,o,{targa:'ZZ123ZZ'}),/Targa già/);
});
test('carrello e operatore compatibili: doppia prenotazione bloccata',()=>{
 const f=fixture(),a=task(f),b=task(f,'01-02-1');assegna(f,a);
 unchanged(f,()=>assegna(f,b,{risorsa:'MAG02 Sara'}),/impegnati/);
 unchanged(f,()=>assegna(f,b,{carrello:'C02'}),/impegnati/);
 assegna(f,b,{risorsa:'MAG02 Sara',carrello:'C02'});assert.equal(f.WM.pianiRisorse().length,2);
});
test('scaffale alto richiede profilo alto, ferro carrello idoneo e peso verificato',()=>{
 const f=fixture(),t=task(f,'01-01-2');unchanged(f,()=>assegna(f,t,{carrello:'C01'}),/compatibile/);
 unchanged(f,()=>assegna(f,t,{risorsa:'MAG04 Giulia',carrello:'C02'}),/compatibile/);assegna(f,t,{risorsa:'MAG02 Sara',carrello:'C02'});
});
test('piano assegnato: avvio corretto e ora/risorsa/carrello obbligatori, completamento libera risorse',()=>{
 const f=fixture(),t=task(f);assegna(f,t);unchanged(f,()=>f.conferma(t),/Avvia/);unchanged(f,()=>avvia(f,t,{risorsa:'MAG02 Sara'}),/assegnati/);
 avvia(f,t);unchanged(f,()=>f.conferma(t,{carrello:'C01',ora:'07:59'}),/anteriore/);f.conferma(t,{carrello:'C01',ora:'08:12'});
 assert.equal(f.WM.pianiRisorse()[0].stato,'completato');assert.equal(f.WM.monitorRisorse(DATE).carrelli[0].effettivi,12);quadra(f);
});
test('sforamento risorsa impedisce avvio successivo, annullamento sblocca senza movimento',()=>{
 const f=fixture(),a=task(f),b=task(f,'01-02-1');assegna(f,a);assegna(f,b,{inizio:'08:20',fine:'08:40'});avvia(f,a);
 unchanged(f,()=>avvia(f,b,{ora:'08:25'}),/occupato/);f.WM.annullaPiano({compito:a.numero,data:DATE,ora:'08:30',motivo:'guasto'});assert.equal(a.stato,'aperto');
 avvia(f,b,{ora:'08:31'});assert.equal(f.WM.pianoCompito(b.numero).stato,'in_corso');quadra(f);
});
test('auto-proposta pura e auto-piano privo di conflitti fra risorse e mezzi',()=>{
 const f=fixture();task(f);task(f,'01-01-2');task(f,'01-02-1');const prima=JSON.stringify(f.S),r=f.WM.propostaRisorse({data:DATE,inizio:'08:00'});
 assert.equal(r.piani.length,3);assert.equal(JSON.stringify(f.S),prima);
 f.WM.pianificaAutomatico({data:DATE,inizio:'08:00'});const p=f.WM.pianiRisorse();assert.equal(p.length,3);
 p.forEach((a,i)=>p.slice(i+1).forEach(b=>{if(a.risorsa===b.risorsa||a.carrello===b.carrello)assert.ok(a.fine<=b.inizio||b.fine<=a.inizio);}));
});
test('auto-piano evita compiti bloccati, cross-docking prima della messa a posto residua',()=>{
 const f=fixture();f.w.crossDock=true;const [pa]=f.stock('GR-ZONE',30);f.consegna(10);const q=f.WM.propostaRisorse({data:DATE,inizio:'08:00'});
 assert.ok(q.nonAssegnati.some(x=>x.compito===pa.numero&&/cross-docking/.test(x.motivo)));assert.equal(q.piani[0].compito,f.w.compiti.find(x=>x.crossDock).numero);
});
test('pagine monitor renderizzano i nuovi pannelli piazzale e risorse',()=>{
 const f=fixture(),v=inbound(f,ordine(f));f.window.LAB_PAGINA.pagina='monitor';f.lab.dataset.monitorVista='yard';vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 assert.match(f.lab.innerHTML,/Piazzale camion W100/);assert.match(f.lab.innerHTML,/data-prefisso="ygi"/);
 f.lab.dataset.monitorVista='risorse';vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);assert.match(f.lab.innerHTML,/Disponibilità carrelli/);assert.match(f.lab.innerHTML,/data-prefisso="rau"/);
});
test('manutenzione carrello e assenza operatore impediscono pianificazione e guidano auto-assegnazione',()=>{
 const f=fixture(),t=task(f);
 f.WM.programmaIndisponibilita({risorsaCarrello:'C|C01',motivo:'manutenzione',data:DATE,inizio:'08:00',fine:'10:00'});
 f.WM.programmaIndisponibilita({risorsaCarrello:'R|MAG01 Marco',motivo:'assenza',data:DATE,inizio:'08:00',fine:'10:00'});
 unchanged(f,()=>assegna(f,t),/manutenzione/);
 const p=f.WM.propostaRisorse({data:DATE,inizio:'08:00'}).piani[0];assert.notEqual(p.carrello,'C01');assert.notEqual(p.risorsa,'MAG01 Marco');
 f.WM.revocaIndisponibilita({numero:'IND-1',motivo:'manutenzione conclusa'});assegna(f,t,{risorsa:'MAG02 Sara'});assert.equal(f.WM.pianiRisorse()[0].carrello,'C01');
});
test('non si programma manutenzione sovrapposta a compito già assegnato',()=>{
 const f=fixture(),t=task(f);assegna(f,t);
 unchanged(f,()=>f.WM.programmaIndisponibilita({risorsaCarrello:'C|C01',data:DATE,inizio:'08:10',fine:'09:00',motivo:'manutenzione'}),/ripianifica/);
});
test('piano EWM assegnato a operatore specifico: singoli compiti coerenti e bulk protetto',()=>{
 const f=fixture(),t=task(f);vm.runInContext(read('app/blueprints/erp_magazzino/static/ewm-logica.js'),f.context);
 const X=f.window.EWM4,wo=X.ordini()[0];X.assegnaRisorsa({ordine:wo.numero,risorsa:'MAG02 Sara'});
 unchanged(f,()=>assegna(f,t),/EWM/);assegna(f,t,{risorsa:'MAG02 Sara'});
 unchanged(f,()=>X.assegnaRisorsa({ordine:wo.numero,risorsa:'MAG01 Marco'}),/ripianifica/);
 unchanged(f,()=>X.confermaOrdine({ordine:wo.numero,data:DATE}),/pianificati/);
});
