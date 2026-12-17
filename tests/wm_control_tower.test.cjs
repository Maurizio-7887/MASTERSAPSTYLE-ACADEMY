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


const D1='2027-01-05',D2='2027-01-06',D3='2027-01-07',D4='2027-01-08',D5='2027-01-09';
const cfg={data:D1,giorni:5};
function d(p,data){return p.giorni.find(x=>x.data===data);}
function zone(p,data,tipo){return d(p,data).zone.find(z=>z.tipo===tipo);}
function po(f,qta,consegna){
 f.MM.ordine({materiale:'FERRO',fornitore:'F100',qta,prezzo:1,data:'2027-01-03',consegna});return f.S.acquisti.at(-1);
}
function visit(f,o,qta,data=D1,extra={}){
 f.WM.prenotaInbound({ordine:o.numero,qta,ddt:'DDT-'+o.numero,targa:'AA123BB',baia:'R01',data,inizio:'08:00',fine:'09:00',...extra});return f.WM.visiteYard().at(-1);
}
function ferro(f,b,q,dt='2027-01-03'){
 f.N.movimento('FERRO',q,dt,'101','ACQ-'+b);
 const x=f.WM.nuovoQuant(b,'FERRO',q,String(f.N.numero('udc')),dt,'ACQ-'+b);f.N.salva();return x;
}
// Schema persistito da PP4.ordine; eventi come in PP4.prelievo/conferma/entrata.
function pp(f,qta,fine=D2,extra={}){
 const x={numero:String(f.N.numero('produzione')),materiale:'TR-STD',qta,data:D1,fine,eventi:[],componente:{mat:'FERRO',q:8},...extra};f.S.produzione.push(x);f.N.salva();return x;
}
function ordineCliente(f,qta,richiesta=D2,extra={}){
 const x={numero:String(f.N.numero('ordine')),tipo:'OR',cliente:Object.keys(f.S.clienti)[0],materiale:'TR-STD',qta,data:D1,consegnato:0,consegnaRichiesta:richiesta,...extra};f.S.ordini.push(x);f.N.salva();return x;
}
function deadline(f,c,data){const o=f.S.ordini.find(o=>o.numero===c.ordine);o.tipo='OR';o.data=D1;o.consegnaRichiesta=data;f.N.salva();return o;}
test('control tower vuota e sola lettura: deterministica, non inizializza spedizione e non altera storage',()=>{
 const f=fixture();delete f.S.sped;const before=JSON.stringify(f.S),local=JSON.stringify(f.local),p=f.WM.controlTower(cfg),p2=f.WM.controlTower(cfg);
 assert.equal(JSON.stringify(p),JSON.stringify(p2));assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);assert.equal(p.giorni.length,5);assert.equal(p.aperti,0);assert.equal(p.agenda.length,0);assert.equal(p.allarmi.length,0);
 assert.equal(d(p,D1).wmsDisponibili,1440);assert.equal(zone(p,D1,'001').capacita,30);assert.equal(zone(p,D1,'002').capacita,12);
});
test('inbound parziale: MIGO già registrata, residuo prenotato e residuo ordine non prenotato non duplicati',()=>{
 const f=fixture(),o=po(f,2500,D3),v=visit(f,o,1000);
 f.WM.ingressoYard({visita:v.id,targa:v.targa,data:D1,ora:'07:45'});f.WM.attraccaInbound({visita:v.id,data:D1,ora:'08:00'});
 f.MM.entrata({ordine:o.numero,visita:v.id,ddt:v.ddt,qta:400,data:D1,ora:'08:15'});
 const p=f.WM.controlTower(cfg);
 assert.equal(o.entrato,400);assert.equal(d(p,D1).baieIn,60);assert.equal(d(p,D1).arriviUdC,1);assert.equal(d(p,D1).putaway,2);
 assert.equal(d(p,D3).arriviUdC,2);assert.equal(d(p,D3).putaway,2);assert.equal(d(p,D3).baieIn,0);assert.ok(d(p,D3).inStima>0);
 const incoming=p.agenda.filter(a=>a.fase==='Ricevimento'&&a.mat==='FERRO');assert.equal(incoming.reduce((s,x)=>s+x.qta,0),2100);assert.equal(zone(p,D3,'002').picco,4);quadra(f);
});
test('ordini inbound non rilasciati o senza data non diventano entrate previste',()=>{
 const f=fixture(),a=po(f,1000,undefined),b=po(f,2000,D2);b.rilascio={stato:'bloccato'};
 const p=f.WM.controlTower(cfg);assert.equal(p.giorni.reduce((s,x)=>s+x.arriviUdC,0),0);
 assert.ok(p.senzaData.some(x=>x.rif===String(a.numero)));assert.ok(p.allarmi.some(x=>x.rif===String(b.numero)&&/non rilasciato/.test(x.testo)));
});
test('ordine acquisto con due visite: capienza totale residua ripartita esattamente',()=>{
 const f=fixture(),o=po(f,2200,D4);
 visit(f,o,1000,D2);visit(f,o,700,D3,{ddt:'DDT-2',targa:'BB123BB',baia:'R02'});
 const p=f.WM.controlTower(cfg),a=p.agenda.filter(x=>x.fase==='Ricevimento');
 assert.equal(a.reduce((s,x)=>s+x.qta,0),2200);assert.equal(d(p,D2).arriviUdC,1);assert.equal(d(p,D3).arriviUdC,1);assert.equal(d(p,D4).arriviUdC,1);assert.equal(d(p,D4).inStima,15);
});
test('catena PP -> messa a posto -> cliente: versamento a capacità finita, lead e preallarme consegna',()=>{
 const f=fixture();ferro(f,'F-01',160);const o=pp(f,20,D2),so=ordineCliente(f,20,D2);
 const p=f.WM.controlTower(cfg),j=p.produzione.find(x=>x.rif===o.numero),c=p.spedizioni.find(x=>x.rif===so.numero);
 assert.equal(j.fabbisogno,160);assert.equal(j.mancante,0);assert.equal(j.finePrevista,D2);assert.equal(d(p,D2).prodCompletati,1);assert.equal(d(p,D2).prodOrdini,1);assert.equal(d(p,D2).produzioneUdC,1);
 assert.equal(c.pronta,D3);assert.equal(d(p,D2).consegneARischio,1);assert.equal(d(p,D3).picking,1);assert.equal(d(p,D3).colliPronti,1);
 assert.ok(p.allarmi.some(a=>a.rif===so.numero&&a.livello==='critica'));assert.equal(f.S.giacenze['TR-STD'],0);assert.equal(f.S.produzione[0].eventi.length,0);
});
test('ricevimento tardivo propaga rischio materiale PP e ritardo cliente;',()=>{
 const f=fixture(),o=po(f,160,D3),pord=pp(f,20,D2),so=ordineCliente(f,20,D3);
 visit(f,o,160,D3);
 const p=f.WM.controlTower(cfg),pr=p.produzione.find(x=>x.rif===pord.numero),c=p.spedizioni.find(x=>x.rif===so.numero);
 assert.equal(pr.mancanteAllaScadenza,160);assert.equal(pr.finePrevista,D4);assert.equal(c.pronta,D5);
 assert.ok(p.allarmi.some(a=>a.rif===pord.numero&&/non coperto alla scadenza/.test(a.testo)));assert.equal(d(p,D3).consegneARischio,1);assert.equal(d(p,D4).produzioneUdC,1);
});
test('capacità PP limitata: ore allocate non superano capacità, ritardo previsto e non inventato il versamento',()=>{
 const f=fixture();ferro(f,'F-01',160);const o=pp(f,20,D1),p=f.WM.controlTower({...cfg,oreCentro:1,giorni:30}),j=p.produzione.find(x=>x.rif===o.numero);
 assert.ok(j.finePrevista>D1);assert.ok(p.allarmi.some(x=>x.rif===o.numero&&/Versamento previsto/.test(x.testo)));
 for(const x of p.giorni)for(const z of Object.values(x.centri))assert.ok(z.allocate<=z.capacita);
 assert.equal(p.giorni.reduce((s,x)=>s+x.prodCompletati,0),1);
});
test('PP senza data, TECO e ordine già versato: niente produzione fantasma',()=>{
 const f=fixture();ferro(f,'F-01',1000);let a=pp(f,20,null),b=pp(f,20,D2,{teco:D1}),c=pp(f,20,D2,{eventi:[{tipo:'101',qta:20,data:D1}]});
 const p=f.WM.controlTower(cfg);assert.equal(p.produzione.length,1);assert.equal(p.produzione[0].rif,a.numero);assert.ok(p.senzaData.some(x=>x.rif===a.numero));assert.equal(p.giorni.reduce((s,x)=>s+x.produzioneUdC,0),0);
});
test('scorta componente unica: due ordini PP non possono usare gli stessi 160 kg',()=>{
 const f=fixture();ferro(f,'F-01',160);const a=pp(f,20,D2),b=pp(f,20,D2);
 const p=f.WM.controlTower(cfg);assert.equal(p.produzione.filter(x=>x.finePrevista).length,1);assert.equal(p.produzione.find(x=>x.rif===b.numero).mancante,160);assert.equal(p.giorni.reduce((s,x)=>s+x.produzioneUdC,0),1);
});
test('saturazione catasta anticipata: 11 fasci presenti + 2 arrivi = 13 richiesti su 12, senza mutazioni',()=>{
 const f=fixture();for(let i=1;i<=5;i++){ferro(f,'F-0'+i,1000);ferro(f,'F-0'+i,1000);}ferro(f,'F-06',1000);po(f,2000,D2);
 const p=f.WM.controlTower(cfg),z=zone(p,D2,'002');assert.equal(z.picco,13);assert.equal(z.capacita,12);assert.ok(z.perc>100);
 assert.ok(p.allarmi.some(x=>x.data===D2&&x.area==='Stoccaggio'&&x.rif==='002'&&x.livello==='critica'));assert.equal(f.S.giacenze.FERRO,11000);quadra(f);
});
test('rilascio posti solo UdC intera: prelievo parziale non libera posizione, due prelievi completi sì',()=>{
 const f=fixture();f.stock('01-01-1',20);const c=f.consegna(5);deadline(f,c,D1);
 let p=f.WM.controlTower(cfg);assert.equal(zone(p,D1,'001').rilasci,0);assert.equal(zone(p,D1,'001').netto,1);
 const c2=f.consegna(15);deadline(f,c2,D1);p=f.WM.controlTower(cfg);
 assert.equal(zone(p,D1,'001').rilasci,1);assert.equal(zone(p,D1,'001').netto,0);assert.equal(d(p,D1).picking,2);assert.equal(p.spedizioni.length,2);
});
test('packing a capacità finita, consegna con appuntamento outbound e visita yard senza doppio conteggio',()=>{
 const f=fixture();f.stock('01-01-1',50);f.stock('01-02-1',50);const c=f.consegna(100);deadline(f,c,D1);
 const t=f.tras([c],{targa:'ZZ123ZZ',veicolo:'MOTRICE'});f.SP.prenotaBaia({trasporto:t.numero,data:D1,baia:'B01',inizio:'10:00',fine:'11:00'});f.WM.registraOutbound({trasporto:t.numero});
 const p=f.WM.controlTower({...cfg,oreWms:1,minPack:60,addettiPack:1});
 assert.equal(d(p,D1).baieOut,60);assert.equal(d(p,D1).slot.B01,60);assert.equal(d(p,D1).packDomanda,120);assert.equal(d(p,D1).packMin,60);assert.equal(d(p,D2).packMin,60);
 assert.equal(p.spedizioni[0].pronta,D2);assert.equal(d(p,D1).trasportiARischio,1);assert.equal(d(p,D1).consegneARischio,1);assert.equal(d(p,D1).picking,2);
});
test('proiezione WMS per profilo: carrello alto indisponibile genera criticità anche con altri mezzi liberi',()=>{
 const f=fixture();const t=trasferimento(f,'01-01-2','02-01-1');
 f.WM.programmaIndisponibilita({risorsaCarrello:'C|C02',motivo:'manutenzione',data:D1,inizio:'06:00',fine:'14:00'});
 const p=f.WM.controlTower(cfg),x=d(p,D1);assert.ok(x.wmsDisponibili>0);assert.equal(x.profiloDisponibili.alto,0);assert.ok(x.wmsProfilo.alto>0);assert.ok(p.allarmi.some(a=>a.rif==='alto'&&a.livello==='critica'));assert.equal(t.stato,'aperto');
});
test('piano assegnato contato come domanda una volta, non anche come indisponibilità; inventario bloccato riduce capacità utile',()=>{
 const f=fixture(),t=trasferimento(f,'01-01-1','02-01-1');
 f.WM.pianificaCompito({compito:t.numero,data:D1,inizio:'08:00',fine:'08:20',risorsa:'MAG01 Marco',carrello:'C01'});
 f.w.ubicazioni['03-05-2'].blocco='INV';
 const p=f.WM.controlTower(cfg),x=d(p,D1);assert.equal(x.wmsMin,20);assert.equal(x.wmsDisponibili,1440);assert.equal(zone(p,D1,'001').capacita,29);assert.equal(f.WM.pianiRisorse().length,1);
});
test('consegna parziale già creata + residuo ordine: domanda totale senza duplicazione',()=>{
 const f=fixture();f.stock('01-01-1',20);const c=f.consegna(10),o=deadline(f,c,D2);o.qta=20;
 const p=f.WM.controlTower(cfg);
 assert.equal(p.spedizioni.length,2);assert.equal(p.spedizioni.reduce((s,x)=>s+x.qta,0),20);assert.equal(p.spedizioni.filter(x=>x.consegna).length,1);assert.ok(p.spedizioni.every(x=>x.pronta));
});
test('forecast rispetta credito bloccato e non condivide disponibilità fra ordini clienti',()=>{
 const f=fixture();f.stock('01-01-1',20);const a=ordineCliente(f,20,D2),b=ordineCliente(f,20,D3),c=ordineCliente(f,5,D1,{credito:{stato:'B'}});
 const p=f.WM.controlTower(cfg);assert.ok(p.spedizioni.find(x=>x.rif===a.numero).pronta);assert.equal(p.spedizioni.find(x=>x.rif===b.numero).mancante,20);assert.ok(p.spedizioni.find(x=>x.rif===c.numero).bloccata);
});
test('parametri non validi: impedisce ricostruzione storica e scenari fuori range senza modifiche',()=>{
 const f=fixture();f.stock('01-01-1',20);f.consegna(5);
 for(const x of [{data:'2027-01-04'},{data:'2027-02-30'},{giorni:31},{oreWms:0},{oreCentro:17},{addettiPack:0},{leadPutaway:4},{soglia:101}])unchanged(f,()=>f.WM.controlTower({...cfg,...x}),/previsione|Data|scegli/);
});
test('Control Tower render: matrice saturazioni, agenda, avanzamento PP, spedizioni, controlli reali',()=>{
 const f=fixture();ferro(f,'F-01',160);pp(f,20,D2);ordineCliente(f,20,D2);f.window.LAB_PAGINA.pagina='monitor';f.lab.dataset.monitorVista='tower';
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 for(const x of ['Logistics Control Tower','Previsione saturazioni giornaliere','Priorità operative e preallarmi','Agenda integrata','Ordini di produzione','prontezza stimata','ct-calcola','ct-day','ct-alert'])assert.ok(f.lab.innerHTML.includes(x),x);
});
test('merce GR già arrivata non disponibile prima del PUTAWAY pianificato; orfani e blocchi non accreditati',()=>{
 const f=fixture(),[put]=f.stock('GR-ZONE',20);const o=ordineCliente(f,20,D1);
 f.WM.pianificaCompito({compito:put.numero,data:D3,inizio:'08:00',fine:'08:20',risorsa:'MAG01 Marco',carrello:'C02'});
 let p=f.WM.controlTower(cfg),j=p.spedizioni.find(x=>x.rif===o.numero);
 assert.equal(j.pronta,D3);assert.equal(d(p,D1).consegneARischio,1);
 f.w.ubicazioni[put.a].blocco='INV';p=f.WM.controlTower(cfg);j=p.spedizioni.find(x=>x.rif===o.numero);
 assert.equal(j.pronta,null);assert.equal(j.mancante,20);assert.ok(p.allarmi.some(x=>x.rif===put.numero&&/bloccato/.test(x.testo)));
});
test('pulsanti della Control Tower: ricalcolo, giorno, gravità e ritorno al monitor operativo',()=>{
 const f=fixture();ferro(f,'F-01',160);pp(f,20,D2);ordineCliente(f,20,D2);
 f.window.LAB_PAGINA.pagina='monitor';f.lab.dataset.monitorVista='tower';
 const elements=Object.fromEntries(['calcola','data','giorni','oreWms','oreCentro','addettiPack','minPack','leadPutaway','soglia','errore','day','alert','alert-day','area'].map(k=>['#ct-'+k,{value:'',innerHTML:'',textContent:''}]));
 Object.entries({data:D1,giorni:'3',oreWms:'8',oreCentro:'8',addettiPack:'1',minPack:'5',leadPutaway:'1',soglia:'85'}).forEach(([k,v])=>elements['#ct-'+k].value=v);
 const dayBtn={dataset:{ctDay:D2}},vistaBtn={dataset:{ctVista:'operativo',ctRifData:D2}};
 f.lab.querySelector=k=>elements[k]||null;f.lab.querySelectorAll=k=>k==='[data-ct-day]'?[dayBtn]:k==='[data-ct-vista]'?[vistaBtn]:[];
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 elements['#ct-calcola'].onclick();assert.equal(f.lab.dataset.ctGiorni,'3');assert.equal(f.lab.dataset.ctDay,D1);
 dayBtn.onclick();assert.equal(f.lab.dataset.ctDay,D2);assert.match(f.lab.innerHTML,/Carico di lavoro · 06\/01\/2027/);
 elements['#ct-alert'].value='critica';elements['#ct-alert'].onchange();assert.equal(f.lab.dataset.ctAlert,'critica');
 vistaBtn.onclick();assert.equal(f.lab.dataset.monitorVista,'operativo');assert.equal(f.lab.dataset.monitorData,D2);
});

test('what-if: scenari omogenei, packing risolve il ritardo con meno ore ulteriori, nessuna mutazione',()=>{
 const f=fixture();f.stock('01-01-1',50);f.stock('01-02-1',50);const c=f.consegna(100);deadline(f,c,D1);
 const t=f.tras([c],{targa:'ZZ123ZZ',veicolo:'MOTRICE'});f.SP.prenotaBaia({trasporto:t.numero,data:D1,baia:'B01',inizio:'10:00',fine:'11:00'});
 const params={...cfg,oreWms:1,minPack:60,addettiPack:1};
 const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);
 const m=f.WM.confrontaTower(params),other=f.WM.confrontaTower(params);
 assert.equal(JSON.stringify(m),JSON.stringify(other));assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);
 assert.equal(m.base.metriche.consegneRischio,1);assert.equal(m.base.metriche.trasportiRischio,1);
 assert.equal(m.base.metriche.causa['Capacità packing / coda'],1);
 const pack=m.scenari.find(x=>x.id==='packing'),wms=m.scenari.find(x=>x.id==='wms');
 assert.equal(pack.metriche.consegneRischio,0);assert.equal(pack.metriche.trasportiRischio,0);
 assert.equal(pack.delta.orePacking,5);assert.ok(pack.extraOre<wms.extraOre);
 assert.equal(m.raccomandato,'packing');
 for(const x of m.scenari){assert.equal(x.config.data,D1);assert.equal(x.config.giorni,5);assert.equal(x.metriche.consegneDovute,1);}
 assert.equal(f.WM.controlTower(params).spedizioni[0].allaScadenza.packMin,60);
});
test('diagnosi congelata al target: recupero dopo il ricevimento non cancella la causa originaria',()=>{
 const f=fixture(),o=po(f,160,D3),pord=pp(f,20,D2),so=ordineCliente(f,20,D3);
 visit(f,o,160,D3);
 const p=f.WM.controlTower(cfg),x=p.spedizioni.find(x=>x.rif===so.numero);
 assert.equal(x.pronta,D5);assert.equal(x.mancante,0);assert.equal(x.allaScadenza.mancante,20);
 assert.equal(x.allaScadenza.causa,'Materiale non disponibile');
 const m=f.WM.confrontaTower(cfg);assert.equal(m.base.metriche.causa['Materiale non disponibile'],1);
 assert.equal(m.base.metriche.giorniRitardoSD,2);
});
test('what-if: carenza strutturale e credito bloccato non diventano promesse con più turni',()=>{
 const f=fixture();ordineCliente(f,20,D1);ordineCliente(f,10,D2,{credito:{stato:'B'}});
 const c=f.WM.confrontaTower(cfg);
 assert.equal(c.raccomandato,null);
 assert.equal(c.base.metriche.causa['Materiale non disponibile'],1);assert.equal(c.base.metriche.causa['Credito bloccato'],1);
 for(const x of c.scenari){assert.equal(x.metriche.consegneRischio,2);assert.equal(x.ammissibile,false);}
});
test('what-if: parametri già al limite, niente duplicati o superamento dei limiti',()=>{
 const f=fixture(),x=f.WM.confrontaTower({...cfg,oreWms:16,oreCentro:16,addettiPack:8,leadPutaway:0});
 assert.equal(x.scenari.length,1);assert.equal(x.scenari[0].id,'base');assert.equal(x.raccomandato,null);
});
test('what-if UI: confronto e uso ipotesi regolano soltanto i parametri della vista',()=>{
 const f=fixture();f.stock('01-01-1',50);f.stock('01-02-1',50);const c=f.consegna(100);deadline(f,c,D1);
 f.window.LAB_PAGINA.pagina='monitor';Object.assign(f.lab.dataset,{monitorVista:'tower',ctData:D1,ctGiorni:'5',ctOreWms:'1',ctMinPack:'60'});
 const b={dataset:{ctScenario:'packing'}},toggle={};f.lab.querySelector=k=>k==='#ct-confronta'?toggle:null;
 f.lab.querySelectorAll=k=>k==='[data-ct-scenario]'?[b]:[];
 const old=JSON.stringify(f.S),local=JSON.stringify(f.local);
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 assert.match(f.lab.innerHTML,/Confronta scenari what-if/);
 toggle.onclick();assert.equal(f.lab.dataset.ctConfronto,'1');
 for(const x of ['Confronto scenari e raccomandazioni','Scenario da approfondire','Cause alla scadenza','Usa ipotesi','data-ct-scenario="packing"'])assert.ok(f.lab.innerHTML.includes(x),x);
 b.onclick();assert.equal(Number(f.lab.dataset.ctAddettiPack),2);assert.equal(Number(f.lab.dataset.ctOreWms),1);
 assert.equal(JSON.stringify(f.S),old);assert.equal(JSON.stringify(f.local),local);
 toggle.onclick();assert.equal(f.lab.dataset.ctConfronto,'0');assert.doesNotMatch(f.lab.innerHTML,/Confronto scenari e raccomandazioni/);
});

test('business case: costo incrementale, giorni-documento evitati, pareggio e budget reali nella simulazione',()=>{
 const f=fixture();f.stock('01-01-1',50);f.stock('01-02-1',50);const c=f.consegna(100);deadline(f,c,D1);
 const t=f.tras([c],{targa:'ZZ123ZZ',veicolo:'MOTRICE'});f.SP.prenotaBaia({trasporto:t.numero,data:D1,baia:'B01',inizio:'10:00',fine:'11:00'});
 const params={...cfg,oreWms:1,minPack:60,addettiPack:1},ass={wms:100,pp:65,packing:10,putaway:120,ritardo:200,budget:100};
 const prev=JSON.stringify(f.S),persist=JSON.stringify(f.local),res=f.WM.economiaTower(params,ass),pack=res.righe.find(x=>x.id==='packing'),wms=res.righe.find(x=>x.id==='wms');
 assert.equal(res.righe[0].costo,0);assert.equal(res.esposizioneBase,200);
 assert.equal(pack.costi.packing,50);assert.equal(pack.costo,50);assert.equal(pack.giorniEvitati,1);assert.equal(pack.beneficio,200);assert.equal(pack.netto,150);assert.equal(pack.pareggioEuroGiorno,50);assert.equal(pack.entroBudget,true);assert.equal(wms.entroBudget,false);assert.equal(res.raccomandato,'packing');
 assert.equal(f.WM.economiaTower(params,{...ass,budget:49}).raccomandato,null);
 assert.equal(f.WM.economiaTower(params,{...ass,ritardo:0}).raccomandato,null);
 assert.equal(JSON.stringify(f.S),prev);assert.equal(JSON.stringify(f.local),persist);
 assert.equal(JSON.stringify(res),JSON.stringify(f.WM.economiaTower(params,ass)));
});
test('business case: valida tariffe, rispetta credito bloccato e non consiglia capacità inutile',()=>{
 const f=fixture();ordineCliente(f,20,D1);ordineCliente(f,10,D2,{credito:{stato:'B'}});
 const b=f.WM.economiaTower(cfg);assert.equal(b.raccomandato,null);assert.equal(b.ipotesi.wms,f.WM.tariffeLogistica(D1).operatore+f.WM.tariffeLogistica(D1).carrello);
 for(const a of [{wms:-1},{pp:''},{packing:Infinity},{ritardo:'1e2'},{budget:100000001},{putaway:null}])unchanged(f,()=>f.WM.economiaTower(cfg,a),/economica/);
 assert.equal(f.WM.economiaTower(cfg,{wms:'36,50'}).ipotesi.wms,36.5);
 assert.equal(f.WM.economiaTower(cfg,{wms:0,pp:0,packing:0,ritardo:0,putaway:0,budget:0}).raccomandato,null);
});
test('business case UI: budget e importi ricalcolabili, errore visibile, scenario non salvato',()=>{
 const f=fixture();f.stock('01-01-1',50);f.stock('01-02-1',50);const c=f.consegna(100);deadline(f,c,D1);
 f.window.LAB_PAGINA.pagina='monitor';Object.assign(f.lab.dataset,{monitorVista:'tower',ctData:D1,ctGiorni:'5',ctOreWms:'1',ctMinPack:'60',ctConfronto:'1'});
 const els=Object.fromEntries(['wms','pp','packing','putaway','ritardo','budget','calcola','errore'].map(k=>['#ct-e-'+k,{value:'',textContent:''}]));
 Object.entries({wms:'100',pp:'65',packing:'10',putaway:'120',ritardo:'200',budget:'100'}).forEach(([k,v])=>els['#ct-e-'+k].value=v);
 f.lab.querySelector=k=>els[k]||null;
 const old=JSON.stringify(f.S),local=JSON.stringify(f.local);vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 for(const x of ['Business case degli interventi','Budget massimo','Pareggio','ct-e-calcola','Costo aggiuntivo'])assert.ok(f.lab.innerHTML.includes(x),x);
 els['#ct-e-calcola'].onclick();assert.equal(f.lab.dataset.ctEcobudget,'100');assert.match(f.lab.innerHTML,/Suggerito economicamente/);
 els['#ct-e-budget'].value='-1';els['#ct-e-calcola'].onclick();assert.match(els['#ct-e-errore'].textContent,/economica/);assert.equal(f.lab.dataset.ctEcobudget,'100');
 assert.equal(JSON.stringify(f.S),old);assert.equal(JSON.stringify(f.local),local);
});

test('link dal corso: apre direttamente Control Tower, non blocca il cambio vista e non muta le giacenze',()=>{
 const f=fixture();f.window.LAB_PAGINA.pagina='monitor';f.context.location.search='?vista=tower';
 const nav={dataset:{monitorVista:'operativo'}};
 f.lab.querySelectorAll=k=>k==='[data-monitor-vista]'?[nav]:[];
 const prima=JSON.stringify(f.S);
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 assert.equal(f.lab.dataset.monitorVista,'tower');assert.match(f.lab.innerHTML,/Previsione saturazioni giornaliere/);
 assert.equal(JSON.stringify(f.S),prima);
 nav.onclick();assert.equal(f.lab.dataset.monitorVista,'operativo');
 assert.doesNotMatch(f.lab.innerHTML,/Previsione saturazioni giornaliere/);
});
