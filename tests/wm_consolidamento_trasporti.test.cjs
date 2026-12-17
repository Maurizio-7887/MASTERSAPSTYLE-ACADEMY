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
const consol=(f,extra={})=>f.SP.pianoConsolidamento({data:DATE,...extra});
function cliente(f,c,k){c.cliente=k;f.S.ordini.find(o=>o.numero===c.ordine).cliente=k;f.N.salva();return c;}
function pronta(f,bin,q,cli='C100',per=10){f.stock(bin,q,'L'+bin);const c=cliente(f,f.consegna(q),cli);f.pick(c);f.pack(c,{perCollo:per});return c;}
const ril=(f,m,extra={})=>f.SP.rilasciaConsolidamento({...m.parametri,firma:m.firma,targa:'AA123BB',prenota:'no',...extra});
test('piano vuoto e assenza sped non inizializzano stato né numeratori',()=>{
 const f=fixture();delete f.S.sped;const before=JSON.stringify(f.S),local=JSON.stringify(f.local);
 const m=consol(f);assert.equal(m.carichi.length,0);assert.equal(m.kpi.costo,0);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);assert.equal(f.S.sped,undefined);
});
test('due consegne nella stessa regione consolidate su un camion e confronto omogeneo costi/km',()=>{
 const f=fixture(),a=pronta(f,'01-01-1',20),b=pronta(f,'01-02-1',20,'C300');
 const before=JSON.stringify(f.S),storage=JSON.stringify(f.local),m=consol(f);
 assert.equal(m.carichi.length,1);const g=m.carichi[0];assert.equal(g.regione,'Umbria');assert.equal(g.fermate,2);assert.equal(g.veicolo,'FURGONE');assert.equal(g.colli,4);
 assert.equal(m.kpi.costoSeparato,470);assert.equal(m.kpi.costo,266);assert.equal(m.kpi.risparmio,204);assert.equal(m.kpi.km,220);assert.equal(m.kpi.kmSeparati,400);
 assert.ok(g.consegne.includes(a.numero)&&g.consegne.includes(b.numero));assert.ok(g.kpi.saturazionePeso<=100&&g.kpi.saturazioneArea<=100);
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),storage);quadra(f);
});
test('destinazioni diverse non consolidate, estero separato e filtro corridoio',()=>{
 const f=fixture();pronta(f,'01-01-1',10,'C100');pronta(f,'01-02-1',10,'C200');const exp=pronta(f,'01-03-1',10,'C530');
 const m=consol(f);assert.equal(m.carichi.length,2);assert.equal(new Set(m.carichi.map(g=>g.regione)).size,2);assert.equal(m.rinvii[0].consegna,exp.numero);assert.match(m.rinvii[0].motivo,/estera/);
 assert.equal(consol(f,{regione:'Umbria'}).carichi.length,1);
});
test('vincolo destinatari: stesso cliente più consegne una fermata; modalità cliente impedisce consolidamento con altri',()=>{
 const f=fixture();pronta(f,'01-01-1',10);pronta(f,'01-02-1',10);pronta(f,'01-03-1',10,'C300');
 const m=consol(f,{maxFermate:1});assert.equal(m.carichi.length,2);assert.equal(m.carichi[0].fermate,1);assert.equal(m.carichi[0].consegne.length,2);assert.equal(consol(f,{modo:'cliente'}).carichi.length,2);
});
test('priorità manuale e data cliente: il camion unico va alla prioritaria anche con numero più alto',()=>{
 const f=fixture(),a=pronta(f,'01-01-1',10),b=pronta(f,'01-02-1',10,'C200');
 f.SP.impostaPrioritaSpedizione({consegna:b.numero,priorita:'urgente',motivo:'cliente in fermo'});
 let m=consol(f,{maxCamion:1});assert.equal(m.carichi[0].consegne[0],b.numero);assert.equal(m.rinvii[0].consegna,a.numero);
 due(f,a,'2027-01-04');m=consol(f,{maxCamion:1});assert.equal(m.carichi[0].consegne[0],a.numero);
 unchanged(f,()=>f.SP.impostaPrioritaSpedizione({consegna:b.numero,priorita:'urgente',motivo:''}),/motivo/i);
 f.SP.impostaPrioritaSpedizione({consegna:b.numero,priorita:'automatica'});assert.equal(b.prioritaSpedizione,undefined);
});
test('urgenza spedizione viene considerata anche nelle ondate di picking e nella Control Tower',()=>{
 const f=fixture();f.stock('01-01-1',20);f.stock('01-02-1',20,'B');const a=waiting(f,20),b=waiting(f,20);
 f.SP.impostaPrioritaSpedizione({consegna:b.numero,priorita:'urgente',motivo:'impegno consegna'});
 assert.equal(plan(f,{maxConsegne:1}).ondate[0].consegne[0].numero,b.numero);
 const ct=f.WM.controlTower({data:DATE});assert.ok(ct.allarmi.some(r=>r.vista==='consolidamento'&&r.rif===b.numero));assert.equal(ct.consolidamento.urgenti,1);
});
test('non pronta, già assegnata e carico fisicamente incoerente non sono riutilizzati',()=>{
 const f=fixture();f.stock('01-01-1',10);const not=f.consegna(10);const a=pronta(f,'01-02-1',10),b=pronta(f,'01-03-1',10);
 f.tras([a]);f.S.sped.colli.find(x=>x.consegna===b.numero).pesoLordo=-10;
 const m=consol(f);assert.equal(m.carichi.length,0);assert.match(m.rinvii.find(x=>x.consegna===not.numero).motivo,/Picking/);assert.match(m.rinvii.find(x=>x.consegna===b.numero).motivo,/fisici/);assert.ok(!m.rinvii.some(x=>x.consegna===a.numero));
});
test('portata pesa più del prezzo: due consegne da 50 non entrano sul furgone, motrice idonea',()=>{
 const f=fixture();pronta(f,'01-01-1',50,'C100',50);pronta(f,'01-02-1',50,'C100',50);const m=consol(f);
 assert.equal(m.carichi.length,1);assert.equal(m.carichi[0].veicolo,'MOTRICE');assert.equal(m.carichi[0].kpi.peso,1250);
 assert.ok(m.carichi[0].kpi.saturazionePeso<=100);
});
test('costo più basso può giustificare bilico, solo su baia compatibile; usa virgola italiana',()=>{
 const f=fixture();pronta(f,'01-01-1',10);const m=consol(f,{fissoBILICO:'1',kmBILICO:'0,01'});
 assert.equal(m.carichi[0].veicolo,'BILICO');assert.ok(['B02','B03'].includes(m.carichi[0].finestra.baia));assert.equal(m.carichi[0].costo,18);
});
test('nessun mezzo adatto: ingombro e altezza impossibili non fanno uscire parzialmente',()=>{
 const f=fixture(),a=pronta(f,'01-01-1',20);const cs=f.SP.colliDi(a.numero);cs[0].alt=400;
 const m=consol(f);assert.equal(m.carichi.length,0);assert.match(m.rinvii[0].motivo,/Nessun veicolo idoneo/);assert.equal(cs.length,2);
});
test('prenotazioni esistenti e proposte non si sovrappongono, baia fisicamente occupata non è data per libera',()=>{
 const f=fixture();f.stock('01-01-1',10);const a=f.consegna(10);const t=booking(f,a,'06:00','07:00','B01','CC123CC');f.SP.arrivoBaia({trasporto:t.numero,data:DATE,ora:'06:00'});
 pronta(f,'01-02-1',10,'C100');pronta(f,'01-03-1',10,'C200');pronta(f,'01-04-1',10,'C400');
 const m=consol(f);assert.equal(m.carichi.length,3);assert.ok(m.carichi.every(g=>g.finestra.baia!=='B01'));
 for(let a of m.carichi)for(let b of m.carichi)if(a!==b&&a.finestra.baia===b.finestra.baia)assert.ok(a.finestra.fine<=b.finestra.inizio||b.finestra.fine<=a.finestra.inizio);
});
test('slot breve e limite camion producono rinvii senza gonfiare il risparmio',()=>{
 const f=fixture();pronta(f,'01-01-1',10);pronta(f,'01-02-1',10,'C200');const m=consol(f,{maxCamion:1});
 assert.equal(m.carichi.length,1);assert.equal(m.kpi.costoSeparato,m.kpi.costo);assert.equal(m.kpi.risparmio,0);assert.equal(m.rinvii.length,1);
 const n=consol(f,{inizio:'06:00',fine:'06:15'});assert.ok(n.carichi.every(g=>g.durata<=15));
});
test('rilascio solo del primo: piano SSCC valido, nessuna uscita merci, docking esplicito, poi reale carico/601',()=>{
 const f=fixture(),a=pronta(f,'01-01-1',10),b=pronta(f,'01-02-1',10,'C300'),c=pronta(f,'01-03-1',10,'C200');
 const m=consol(f),mov=JSON.stringify(f.S.movimenti);ril(f,m,{prenota:'si'});
 assert.equal(f.S.sped.trasporti.length,1);const t=f.S.sped.trasporti[0];assert.equal(t.consegne.length,2);assert.equal(t.piano.scarti.length,0);assert.equal(f.SP.statoPiano(t).codice,'ok');assert.equal(t.baia.codice,m.carichi[0].finestra.baia);
 assert.equal(f.SP.stato(c).trasporto,'');assert.equal(JSON.stringify(f.S.movimenti),mov);assert.equal(f.SP.quadroConsolidamento(DATE).camion,1);
 assert.equal(consol(f).carichi.length,1);assert.equal(consol(f).carichi[0].consegne[0],c.numero);
 f.SP.arrivoBaia({trasporto:t.numero,data:DATE,ora:t.baia.inizio});
 [a,b].flatMap(x=>f.SP.colliDi(x.numero)).forEach(x=>f.load(x,t,{ora:t.baia.inizio}));
 f.SP.parti({trasporto:t.numero,data:DATE,ora:t.baia.fine});assert.equal(a.pgi,DATE);assert.equal(b.pgi,DATE);assert.equal(c.pgi,false);quadra(f);
});
test('firma obsoleta dopo modifica tariffa o priorità e rollback atomico se salvataggio fallisce',()=>{
 const f=fixture();const a=pronta(f,'01-01-1',10);let m=consol(f);unchanged(f,()=>ril(f,m,{kmFURGONE:2}),/Proposta cambiata/);
 f.SP.impostaPrioritaSpedizione({consegna:a.numero,priorita:'urgente',motivo:'nuova priorità'});unchanged(f,()=>ril(f,m),/Proposta cambiata/);
 m=consol(f);const salva=f.N.salva;f.N.salva=()=>{throw Error('guasto');};unchanged(f,()=>ril(f,m,{prenota:'si'}),/guasto/);f.N.salva=salva;
 assert.equal(f.S.sped.trasporti.length,0);assert.equal(f.SP.stato(a).trasporto,'');quadra(f);
});
test('conflitto targa durante prenotazione: nessun documento o numeratore resta salvato',()=>{
 const f=fixture();f.stock('01-01-1',10);const a=f.consegna(10);booking(f,a,'06:00','07:00','B01','AA123BB');pronta(f,'01-02-1',10);
 const m=consol(f);assert.equal(m.carichi[0].finestra.inizio,'06:00');assert.notEqual(m.carichi[0].finestra.baia,'B01');
 unchanged(f,()=>ril(f,m,{prenota:'si'}),/sovrapposta|Targa già/);
});
test('annullamento trasporto ripristina le consegne; costi diventano da rivalutare se cambiano piano/imballi',()=>{
 const f=fixture(),a=pronta(f,'01-01-1',10);ril(f,consol(f));const t=f.S.sped.trasporti[0];
 assert.ok(f.SP.quadroConsolidamento(DATE).avvisi.some(x=>x.rif===t.numero&&/appuntamento/.test(x.testo)));const x=f.SP.colliDi(a.numero)[0];x.alt+=10;
 assert.equal(f.SP.quadroConsolidamento(DATE).daRivalutare,1);assert.equal(f.SP.quadroConsolidamento(DATE).risparmio,0);
 f.SP.annullaTrasporto({trasporto:t.numero,data:DATE,motivo:'riprogrammazione'});assert.equal(consol(f).carichi.length,1);quadra(f);
});
test('validazione input non scrive; render monitor, Tower, trasporti senza effetti sulla sessione',()=>{
 const f=fixture(),a=pronta(f,'01-01-1',10);for(const opt of [{data:'2027-02-30'},{data:'2027-01-01'},{fine:'23:00'},{maxCamion:0},{maxFermate:11},{kmBase:0},{kmExtra:-1},{kmFURGONE:'abc'},{fissoMOTRICE:'3x'},{regione:'USA'},{modo:'x'}])unchanged(f,()=>consol(f,opt),/Data|data|Finestra|valore|corridoio|Modalità|passato/);
 f.window.LAB_PAGINA.pagina='monitor';f.context.location.search='?vista=consolidamento';const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 for(const x of ['Consolidamento trasporti e priorità spedizioni','Costo separato','Rilascia SOLO il primo camion','Carichi proposti e saturazione dei mezzi','Rinvii e azioni'])assert.ok(f.lab.innerHTML.toLowerCase().includes(x.toLowerCase()),x);
 f.lab.dataset.monitorVista='tower';vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);assert.ok(f.lab.innerHTML.includes('Consolidamento e priorità spedizioni'));
 f.window.LAB_PAGINA.pagina='trasporti';vm.runInContext(read('app/blueprints/erp_spedizione/static/sp-pagine.js'),f.context);assert.ok(f.lab.innerHTML.includes('Piano consolidato'));
 assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);
});
