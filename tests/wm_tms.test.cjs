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
function cliente(f,c,k){c.cliente=k;f.S.ordini.find(o=>o.numero===c.ordine).cliente=k;f.N.salva();return c;}
function pronta(f,bin,q,cli='C100',per=10){f.stock(bin,q,'L'+bin);const c=cliente(f,f.consegna(q),cli);f.pick(c);f.pack(c,{perCollo:per});return c;}
const preview=(f,t,x={})=>f.SP.tmsAnteprima({...f.SP.tmsDefault(t.numero),targa:t.targa||'AA123BB',data:DATE,ora:'08:00',...x});
const save=(f,m,x={})=>f.SP.tmsSalvaPiano({...m.parametri,firma:m.firma,...x});
function loadAll(f,t,ora='07:50'){t.consegne.flatMap(k=>f.SP.colliDi(k)).forEach(x=>f.load(x,t,{ora}));}
function parti(f,t,ora='08:00'){return f.SP.parti({trasporto:t.numero,data:DATE,ora});}
function evento(f,t,tipo,ora,extra={}){return f.SP.tmsRegistraEvento({trasporto:t.numero,tipo,data:DATE,ora,...extra});}
function pod(f,t,c,ora,extra={}){return f.SP.tmsRegistraPOD({trasporto:t.numero,consegna:c.numero,data:DATE,ora,esito:'consegnata',qta:c.qta,ricevente:'Mario Rossi',riferimento:'POD-'+c.numero,...extra});}
function costi(f,t,ora,extra={}){return f.SP.tmsConsuntivo({trasporto:t.numero,data:DATE,ora,vettore:100,carburante:40,pedaggi:10,accessori:15,...extra});}
function viaggio(f,opts={}){const c=pronta(f,'01-01-1',10);const t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'});const m=preview(f,t,{kmTratte:'40;40',velocita:60,sosta:20,...opts});save(f,m);loadAll(f,t);parti(f,t);return {c,t,m};}
test('monitor TMS senza sottosistema e compatibilità trasporto storico: nessuna inizializzazione o ora obbligatoria nuova',()=>{
 const f=fixture();delete f.S.sped;let before=JSON.stringify(f.S),local=JSON.stringify(f.local);assert.equal(f.SP.monitorTMS({}).kpi.consegne,0);f.WM.controlTower({data:DATE});assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);
 const c=pronta(f,'01-01-1',10),t=f.tras([c]);loadAll(f,t);f.SP.parti({trasporto:t.numero,data:DATE});assert.equal(c.pgi,DATE);assert.equal(t.tms,undefined);quadra(f);
});
test('giro con due destinatari, stesso cliente raggruppato, ETA e costo verificabili; simulazione pura',()=>{
 const f=fixture(),a=pronta(f,'01-01-1',10),b=pronta(f,'01-02-1',10,'C300'),c=pronta(f,'01-03-1',10);
 const t=f.tras([a,b,c],{veicolo:'MOTRICE',targa:'AA123BB'}),before=JSON.stringify(f.S),saved=JSON.stringify(f.local);
 const m=preview(f,t,{sequenza:'C300,C100',kmTratte:'40;30;20',velocita:'60',sosta:'20',extra:'0'});
 assert.equal(m.fermate.length,2);assert.equal(m.fermate[0].cliente,'C300');assert.equal(m.fermate[1].consegne.length,2);assert.equal(m.fermate[0].arrivoPrev,DATE+'T08:40');assert.equal(m.rientroPrev,DATE+'T10:10');assert.equal(m.kmPrev,90);assert.equal(m.preventivo,233.5);
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);
 save(f,m);assert.equal(t.consegne[0],b.numero);assert.equal(t.tms.stato,'pianificato');assert.equal(f.SP.statoPiano(t).codice,'ok');assert.equal(t.piano.criterio,'fermate');assert.equal(t.tms.eventi.length,0);assert.equal(c.pgi,false);quadra(f);
});
test('tariffe per vettore/mezzo con decimali italiani, confronto e baseline immutabile',()=>{
 const f=fixture(),c=pronta(f,'01-01-1',10),t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'});
 f.SP.tmsSalvaTariffa({vettore:'V20',veicolo:'MOTRICE',fisso:'10',km:'0,50',fermata:'5'});const m=preview(f,t,{vettore:'V20',kmTratte:'40;40',extra:10});
 assert.equal(m.preventivo,65);assert.equal(m.confronto[0].vettore,'V20');save(f,m);assert.equal(t.vettore,'V20');
 f.SP.tmsSalvaTariffa({vettore:'V20',veicolo:'MOTRICE',fisso:200,km:1,fermata:15});assert.equal(t.tms.preventivo,65);assert.equal(preview(f,t).preventivo,305);
 unchanged(f,()=>f.SP.tmsSalvaTariffa({vettore:'V20',veicolo:'MOTRICE',fisso:-1,km:1,fermata:15}),/Quota fissa/);
});
test('validazione input giro, date calendario, sequenza, distanze, targa e firma obsoleta senza scritture',()=>{
 const f=fixture(),c=pronta(f,'01-01-1',10),t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'});
 for(const opt of [{sequenza:'C100,C100'},{sequenza:'C200'},{kmTratte:'40'},{kmTratte:'0;0'},{kmTratte:'10;-1'},{data:'2027-02-30'},{data:'2027-01-01'},{ora:'25:00'},{velocita:0},{sosta:0},{extra:-1},{targa:'?#'},{vettore:'xxx'}])unchanged(f,()=>preview(f,t,opt),/cliente|distanze|distanza|Km|Data|Partenza|orario|Velocità|Minuti|Costi|Targa|vettore/);
 const m=preview(f,t,{kmTratte:'12,5;12,5'});assert.equal(m.kmPrev,25);unchanged(f,()=>save(f,m,{velocita:45}),/proposta è cambiata/);
 const no=preview(f,t,{targa:''});unchanged(f,()=>save(f,no),/targa effettiva/);
});
test('veicolo incompatibile o targa diversa da prenotazione, pianificazione prima della baia',()=>{
 const f=fixture(),c=pronta(f,'01-01-1',10),t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'});
 f.SP.prenotaBaia({trasporto:t.numero,data:DATE,baia:'B01',inizio:'07:00',fine:'08:00'});
 unchanged(f,()=>preview(f,t,{veicolo:'BILICO'}),/incompatibile/);unchanged(f,()=>preview(f,t,{targa:'BB123BB'}),/Targa già/);unchanged(f,()=>preview(f,t,{ora:'07:30'}),/fine della finestra/);
 const m=preview(f,t);save(f,m);f.SP.arrivoBaia({trasporto:t.numero,data:DATE,ora:'07:10'});unchanged(f,()=>preview(f,t),/prima dell’arrivo/);
 loadAll(f,t,'07:30');parti(f,t,'08:05');assert.equal(t.tms.partenzaEff,DATE+'T08:05');assert.equal(t.tms.ritardoPrev,5);
});
test('giro prima del packing: uscita solo dopo colli completi; poi partenza TMS anche senza baia',()=>{
 const f=fixture();f.stock('01-01-1',20);const c=f.consegna(20),t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'});const m=preview(f,t);assert.equal(m.layout,null);save(f,m);assert.equal(t.piano,undefined);
 unchanged(f,()=>parti(f,t),/prelievo/);f.pick(c);f.pack(c);loadAll(f,t);
 unchanged(f,()=>f.SP.parti({trasporto:t.numero,data:DATE}),/orario/);parti(f,t,'08:10');assert.equal(t.tms.stato,'in_viaggio');assert.equal(t.tms.eventi[0].tipo,'PARTENZA');assert.equal(c.pgi,DATE);quadra(f);
});
test('protezione piano TMS in caso di modifica sequenza o mezzo fuori dal TMS',()=>{
 const f=fixture(),c=pronta(f,'01-01-1',10),t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'});save(f,preview(f,t));
 unchanged(f,()=>f.SP.riordinaFermate({trasporto:t.numero,fermate:c.numero}),/TMS/);unchanged(f,()=>f.SP.salvaPiano({trasporto:t.numero,veicolo:'BILICO',criterio:'fermate'}),/TMS/);
 unchanged(f,()=>f.SP.salvaPiano({trasporto:t.numero,veicolo:'MOTRICE',criterio:'saturazione'}),/TMS/);
 t.autista='Diverso';unchanged(f,()=>f.load(f.SP.colliDi(c.numero)[0],t),/giro TMS cambiati/);assert.ok(f.SP.monitorTMS({}).avvisi.some(x=>x.rif===t.numero&&/non allineato/.test(x.testo)));
 save(f,preview(f,t,{autista:'Diverso'}));loadAll(f,t);parti(f,t);quadra(f);
});
test('targa non pianificabile su giri sovrapposti, impossibile farla partire due volte prima del rientro',()=>{
 const f=fixture(),a=pronta(f,'01-01-1',10),b=pronta(f,'01-02-1',10),t=f.tras([a],{veicolo:'MOTRICE',targa:'AA123BB'}),u=f.tras([b],{veicolo:'MOTRICE',targa:'AA123BB'});
 save(f,preview(f,t,{kmTratte:'50;50'}));unchanged(f,()=>preview(f,u,{ora:'09:00'}),/sovrapposto/);
 save(f,preview(f,u,{ora:'18:00'}));loadAll(f,t);parti(f,t);unchanged(f,()=>loadAll(f,u),/ancora in viaggio/);assert.equal(b.pgi,false);quadra(f);
});
test('partenza e salvataggio piano sono atomici anche se lo storage fallisce',()=>{
 const f=fixture(),c=pronta(f,'01-01-1',10),t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'}),m=preview(f,t);
 const salva=f.N.salva;f.N.salva=()=>{throw Error('guasto');};unchanged(f,()=>save(f,m),/guasto/);f.N.salva=salva;assert.equal(f.SP.SP().trasporti[0].tms,undefined);
 const tt=f.SP.SP().trasporti[0];save(f,preview(f,tt));loadAll(f,tt);f.N.salva=()=>{throw Error('guasto');};unchanged(f,()=>parti(f,tt),/guasto/);f.N.salva=salva;assert.equal(f.S.sped.trasporti[0].tms.stato,'pianificato');assert.equal(f.S.consegne[0].pgi,false);quadra(f);
});
test('viaggio multi-fermata completo: ritardo, recupero ETA, due POD, rientro, costi e OTIF senza nuove scritture',()=>{
 const f=fixture(),a=pronta(f,'01-01-1',10),b=pronta(f,'01-02-1',20,'C300'),t=f.tras([a,b],{veicolo:'MOTRICE',targa:'AA123BB'});due(f,a,DATE);due(f,b,DATE);
 const m=preview(f,t,{kmTratte:'40;30;20',velocita:60,sosta:20});save(f,m);loadAll(f,t);parti(f,t,'08:10');const mov=JSON.stringify(f.S.movimenti),regs=JSON.stringify(f.S.registrazioni);
 assert.equal(t.tms.ritardoPrev,10);evento(f,t,'POSIZIONE','08:20',{posizione:'Checkpoint simulato',km:15});evento(f,t,'RITARDO','08:25',{motivo:'coda',minuti:20});assert.equal(t.tms.ritardoPrev,30);assert.equal(f.SP.monitorTMS({}).trasporti[0].eta,DATE+'T09:10');
 evento(f,t,'ARRIVO','09:00',{fermata:'C100',km:40});assert.equal(t.tms.ritardoPrev,20);pod(f,t,a,'09:05');evento(f,t,'RIPARTENZA','09:15',{fermata:'C100'});assert.equal(t.tms.ritardoPrev,15);
 evento(f,t,'ARRIVO','09:45',{fermata:'C300',km:72});pod(f,t,b,'09:50');evento(f,t,'RIPARTENZA','10:00',{fermata:'C300'});evento(f,t,'RIENTRO','10:20',{km:92});
 assert.equal(t.tms.stato,'rientrato');assert.equal(f.SP.monitorTMS({}).kpi.rientrati,1);costi(f,t,'10:25');assert.equal(t.tms.stato,'chiuso');assert.equal(t.tms.consuntivo.totale,165);assert.equal(t.tms.consuntivo.scostamento,-68.5);
 const q=f.SP.monitorTMS({});assert.equal(q.kpi.pod,2);assert.equal(q.kpi.otif,2);assert.equal(q.kpi.otifDen,2);assert.equal(q.kpi.preventivo,233.5);assert.equal(q.kpi.consuntivo,165);assert.equal(JSON.stringify(f.S.movimenti),mov);assert.equal(JSON.stringify(f.S.registrazioni),regs);quadra(f);
});
test('POD parziale e respinto: documenti distinti, niente doppi movimenti, ripartenza solo dopo tutti gli esiti',()=>{
 const f=fixture(),a=pronta(f,'01-01-1',10),b=pronta(f,'01-02-1',20),t=f.tras([a,b],{veicolo:'MOTRICE',targa:'AA123BB'});due(f,a,DATE);due(f,b,DATE);save(f,preview(f,t));loadAll(f,t);parti(f,t);
 const mov=JSON.stringify(f.S.movimenti),regs=JSON.stringify(f.S.registrazioni);
 unchanged(f,()=>pod(f,t,a,'08:10'),/arrivo/);evento(f,t,'ARRIVO','08:45',{fermata:'C100'});
 unchanged(f,()=>pod(f,t,a,'08:46',{qta:5,esito:'parziale',motivo:''}),/Motivo/);
 unchanged(f,()=>pod(f,t,a,'08:46',{qta:5}),/coerenti/);
 pod(f,t,a,'08:46',{qta:5,esito:'parziale',motivo:'5 pezzi danneggiati'});unchanged(f,()=>pod(f,t,a,'08:47'),/senza POD/);
 unchanged(f,()=>evento(f,t,'RIPARTENZA','08:50',{fermata:'C100'}),/tutte le consegne/);pod(f,t,b,'08:51',{qta:0,esito:'rifiutata',motivo:'destinatario rifiuta'});
 evento(f,t,'RIPARTENZA','08:52',{fermata:'C100'});evento(f,t,'RIENTRO','09:30',{km:80});const m=f.SP.monitorTMS({});assert.equal(m.kpi.anomalie,2);assert.equal(m.kpi.otif,0);assert.equal(m.kpi.otifDen,2);
 assert.ok(f.WM.controlTower({data:DATE}).allarmi.some(x=>x.vista==='tms'&&x.rif===a.numero&&/POD parziale/.test(x.testo)));assert.equal(JSON.stringify(f.S.movimenti),mov);assert.equal(JSON.stringify(f.S.registrazioni),regs);quadra(f);
});
test('eventi cronologici, fermata errata, km regressivi, rientro anticipato e costi prima del rientro rifiutati',()=>{
 const f=fixture(),{t,c}=viaggio(f);
 unchanged(f,()=>evento(f,t,'POSIZIONE','07:59',{posizione:'A'}),/anteriore/);unchanged(f,()=>evento(f,t,'ARRIVO','08:00',{fermata:'C100'}),/non successivo/);
 unchanged(f,()=>evento(f,t,'ARRIVO','08:30',{fermata:'C200'}),/prossima fermata/);unchanged(f,()=>evento(f,t,'RIENTRO','09:00',{km:80}),/tutte le fermate/);
 unchanged(f,()=>costi(f,t,'09:00'),/rientro/);evento(f,t,'POSIZIONE','08:15',{posizione:'A',km:10});
 unchanged(f,()=>evento(f,t,'POSIZIONE','08:20',{posizione:'B',km:9}),/Km progressivi/);unchanged(f,()=>evento(f,t,'RITARDO','08:21',{minuti:0,motivo:'prova'}),/Minuti/);
 evento(f,t,'ARRIVO','08:40',{fermata:'C100'});pod(f,t,c,'08:41');evento(f,t,'RIPARTENZA','08:50',{fermata:'C100'});
 unchanged(f,()=>evento(f,t,'RIENTRO','08:50',{km:80}),/deve seguire/);unchanged(f,()=>evento(f,t,'RIENTRO','09:30',{}),/km totali/);
});
test('ritardo dichiarato dopo ETA trascorsa sposta la previsione rispetto al tempo effettivo',()=>{
 const f=fixture(),{t}=viaggio(f),before=JSON.stringify(f.S),m=f.SP.monitorTMS({data:DATE,ora:'09:00'});assert.ok(m.avvisi.some(a=>a.rif===t.numero&&/ancora non registrato/.test(a.testo)));assert.equal(JSON.stringify(f.S),before);
 evento(f,t,'RITARDO','09:00',{motivo:'traffico',minuti:10});assert.equal(t.tms.ritardoPrev,30);assert.equal(f.SP.monitorTMS({}).trasporti[0].eta,DATE+'T09:10');
 unchanged(f,()=>f.SP.monitorTMS({data:DATE,ora:'08:59'}),/precedere/);
});
test('i consuntivi corretti conservano storico e non mutano il preventivo',()=>{
 const f=fixture(),{t,c,m}=viaggio(f);evento(f,t,'ARRIVO','08:40',{fermata:'C100'});pod(f,t,c,'08:41');evento(f,t,'RIPARTENZA','09:00',{fermata:'C100'});evento(f,t,'RIENTRO','09:40',{km:80});costi(f,t,'09:45');
 unchanged(f,()=>costi(f,t,'09:46',{vettore:120}),/Motivo rettifica/);costi(f,t,'09:46',{vettore:120,motivo:'fattura vettore corretta'});
 assert.equal(t.tms.storicoConsuntivi.length,1);assert.equal(t.tms.storicoConsuntivi[0].totale,165);assert.equal(t.tms.consuntivo.totale,185);assert.equal(t.tms.preventivo,m.preventivo);
});
test('ETA multigiorno e data operativa si aggiornano solo con eventi effettivi',()=>{
 const f=fixture(),c=pronta(f,'01-01-1',10),t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'});const m=preview(f,t,{ora:'23:30',kmTratte:'60;60',velocita:60,sosta:20});assert.equal(m.fermate[0].arrivoPrev,'2027-01-06T00:30');save(f,m);assert.equal(f.WM.oggi(),DATE);
 loadAll(f,t);parti(f,t,'23:30');evento(f,t,'ARRIVO','00:30',{data:'2027-01-06',fermata:'C100'});assert.equal(f.WM.oggi(),'2027-01-06');pod(f,t,c,'00:40',{data:'2027-01-06'});assert.equal(f.SP.monitorTMS({}).kpi.otifDen,0);
});
test('annullamento piano TMS prima del carico mantiene trasporto, merce e storia; dopo partenza proibito',()=>{
 const f=fixture(),c=pronta(f,'01-01-1',10),t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'});save(f,preview(f,t));unchanged(f,()=>f.SP.tmsRimuoviPiano({trasporto:t.numero,motivo:''}),/Motivo/);
 f.SP.tmsRimuoviPiano({trasporto:t.numero,motivo:'cambio organizzazione'});assert.equal(t.tms,undefined);assert.equal(t.tmsAnnullati.length,1);assert.equal(t.consegne[0],c.numero);
 save(f,preview(f,t));loadAll(f,t);parti(f,t);unchanged(f,()=>f.SP.tmsRimuoviPiano({trasporto:t.numero,motivo:'test'}),/eliminabile/);
});
test('eventi e POD hanno rollback atomico se il salvataggio fallisce',()=>{
 const f=fixture(),{t,c}=viaggio(f);const salva=f.N.salva;f.N.salva=()=>{throw Error('guasto');};
 unchanged(f,()=>evento(f,t,'ARRIVO','08:40',{fermata:'C100'}),/guasto/);f.N.salva=salva;const tt=f.S.sped.trasporti[0];evento(f,tt,'ARRIVO','08:40',{fermata:'C100'});f.N.salva=()=>{throw Error('guasto');};
 unchanged(f,()=>pod(f,tt,c,'08:45'),/guasto/);f.N.salva=salva;assert.equal(f.S.sped.trasporti[0].tms.fermate[0].pod.length,0);
});
test('monitor TMS, selezione piano, viaggio e POD, Control Tower e tabella trasporti render senza scritture',()=>{
 const f=fixture(),c=pronta(f,'01-01-1',10),t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'});
 f.window.LAB_PAGINA.pagina='monitor';f.context.location.search='?vista=tms';
 function render(){const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);}
 render();for(const x of ['Transportation Management System','Pianifica il giro di consegne','Gestione vettori e tariffe','Salva piano TMS'])assert.ok(f.lab.innerHTML.includes(x),x);
 save(f,preview(f,t));loadAll(f,t);parti(f,t);evento(f,t,'ARRIVO','08:45',{fermata:'C100'});render();assert.ok(f.lab.innerHTML.includes('POD · prova di avvenuta consegna'));assert.ok(f.lab.innerHTML.includes('Cronologia del viaggio'));
 f.lab.dataset.monitorVista='tower';render();assert.ok(f.lab.innerHTML.includes('Transportation Management · viaggi e POD'));
 f.window.LAB_PAGINA.pagina='trasporti';vm.runInContext(read('app/blueprints/erp_spedizione/static/sp-pagine.js'),f.context);assert.ok(f.lab.innerHTML.includes('Stato TMS'));
});
