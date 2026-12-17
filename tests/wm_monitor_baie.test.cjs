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
  return {N,S,WM,SP,SD,IN,window,context,lab,stock,consegna,conferma,pick,pack,tras,load,local,get w(){return S.wm;}};
}
function unchanged(f,act,re){const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);assert.throws(act,re);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);}
function quadra(f){assert.ok(f.WM.quadratura().every(q=>q.ok));}
function camion(f,tag='AA123BB',q=10,veicolo='MOTRICE',bin='01-01-1'){
  f.stock(bin,q,'L'+bin);const c=f.pick(f.consegna(q)),xs=f.pack(c),t=f.tras([c],{targa:tag,veicolo});return {c,xs,t};
}
function pren(f,t,extra={}){return f.SP.prenotaBaia({trasporto:t.numero,data:DATE,baia:'B01',inizio:'08:00',fine:'09:00',...extra});}
function arr(f,t,ora='08:00',data=DATE){return f.SP.arrivoBaia({trasporto:t.numero,data,ora});}
function parte(f,t,ora='09:00',data=DATE){return f.SP.parti({trasporto:t.numero,data,ora});}
function b(f,ora='22:00',data=DATE){return f.SP.agendaBaie(data,ora).baie[0];}
test('appuntamenti: stessa baia non sovrapponibile; slot adiacente ammesso',()=>{
 const f=fixture(),a=camion(f),z=camion(f,'BB123CC',10,'MOTRICE','01-01-2');
 pren(f,a.t);unchanged(f,()=>pren(f,z.t,{inizio:'08:30',fine:'09:30'}),/sovrapposta/);
 pren(f,z.t,{inizio:'09:00',fine:'10:00'});assert.equal(b(f).minPrenotati,120);assert.equal(b(f).saturazione,12.5);
});
test('stessa targa su baie diverse: conflitto; altra data ammessa',()=>{
 const f=fixture(),a=camion(f),z=camion(f,'AA123BB',10,'MOTRICE','01-01-2');pren(f,a.t);
 unchanged(f,()=>pren(f,z.t,{baia:'B02'}),/sovrapposta/);
 pren(f,z.t,{baia:'B02',data:'2027-01-06'});assert.equal(f.SP.agendaBaie(DATE).baie[1].minPrenotati,0);
});
test('compatibilità mezza/baia e validazione orari, data e durata',()=>{
 const f=fixture(),a=camion(f,'AA123BB',10,'BILICO');
 unchanged(f,()=>pren(f,a.t),/compatibile/);
 for(const extra of [{inizio:'24:00'},{inizio:'08:61'},{inizio:'8:00'},{fine:'08:10'},{inizio:'05:45'},{fine:'22:15'},{data:'2027-02-30'}])unchanged(f,()=>pren(f,a.t,{baia:'B02',...extra}),/orario|Finestra|calendario/);
 pren(f,a.t,{baia:'B02'});assert.equal(a.t.baia.codice,'B02');
});
test('carico prenotato richiede check-in ed ora esplicita, anche via RFID',()=>{
 const f=fixture(),a=camion(f);pren(f,a.t);unchanged(f,()=>f.load(a.xs[0],a.t,{ora:'08:10'}),/registra l’arrivo/);
 unchanged(f,()=>f.IN.varco({trasporto:a.t.numero,data:DATE,ora:'08:10'}),/registra l’arrivo/);
 unchanged(f,()=>arr(f,a.t,'07:59'),/anticipato/);arr(f,a.t,'08:05');
 unchanged(f,()=>f.load(a.xs[0],a.t),/orario/);unchanged(f,()=>f.load(a.xs[0],a.t,{ora:'08:04'}),/anteriore/);
 f.IN.varco({trasporto:a.t.numero,data:DATE,ora:'08:10'});assert.equal(f.SP.colliDi(a.c.numero)[0].caricato,DATE);
});
test('camion in ritardo: minuti effettivi e permanenza registrati, niente doppia occupazione',()=>{
 const f=fixture(),a=camion(f),z=camion(f,'BB123CC',10,'MOTRICE','01-01-2');
 pren(f,a.t);pren(f,z.t,{inizio:'09:00',fine:'10:00'});arr(f,a.t,'08:15');f.load(a.xs[0],a.t,{ora:'08:30'});
 unchanged(f,()=>arr(f,z.t,'09:05'),/ancora occupato/);
 assert.equal(b(f,'09:05').minOccupati,50);assert.equal(b(f,'09:05').slot[0].ritardo,15);assert.equal(b(f,'09:05').slot[0].sforamento,5);
 parte(f,a.t,'09:20');arr(f,z.t,'09:21');assert.equal(b(f,'09:30').minOccupati,74);assert.equal(b(f,'09:30').slot[0].permanenza,65);
 assert.equal(a.t.baia.uscita,DATE+'T09:20');assert.equal(f.S.movimenti.filter(x=>x.tipo==='601').length,1);quadra(f);
});
test('partenza fallita lascia la baia occupata e nessun movimento contabile',()=>{
 const f=fixture(),a=camion(f,'AA123BB',20);pren(f,a.t);arr(f,a.t);f.load(a.xs[0],a.t,{ora:'08:20'});
 unchanged(f,()=>parte(f,a.t,'08:30'),/non tutti/);assert.equal(f.SP.attualeBaia(a.t),true);
 f.load(a.xs[1],a.t,{ora:'08:25'});unchanged(f,()=>parte(f,a.t,'08:24'),/anteriore/);
 parte(f,a.t,'08:40');assert.equal(f.SP.attualeBaia(a.t),false);assert.equal(b(f).minOccupati,40);quadra(f);
});
test('rollback contabile seconda consegna conserva occupazione e orari',()=>{
 const f=fixture();f.stock('01-01-1',30);const a=f.pick(f.consegna(10)),z=f.pick(f.consegna(10));const xs=[...f.pack(a),...f.pack(z)],t=f.tras([a,z],{targa:'AA123BB',veicolo:'MOTRICE'});pren(f,t);arr(f,t);xs.forEach(x=>f.load(x,t,{ora:'08:15'}));
 const original=f.SD.uscitaMerci;f.SD.uscitaMerci=(i,o)=>{if(i.consegna===z.numero)throw Error('guasto 601');return original(i,o);};
 unchanged(f,()=>parte(f,t,'08:30'),/guasto/);assert.equal(f.SP.attualeBaia(f.SP.SP().trasporti[0]),true);
});
test('annullamento prenotazione non autorizza carico; riprogrammazione mantiene storico',()=>{
 const f=fixture(),a=camion(f);pren(f,a.t);f.SP.annullaBaia({trasporto:a.t.numero,motivo:'cambio orario'});
 assert.equal(b(f).minPrenotati,0);unchanged(f,()=>f.load(a.xs[0],a.t),/prenota/);pren(f,a.t,{inizio:'10:00',fine:'11:00'});
 assert.equal(f.SP.SP().storicoBaie.length,1);assert.equal(b(f).minPrenotati,60);
});
test('rilascio baia senza partenza solo dopo scarico completo, conserva durata storica',()=>{
 const f=fixture(),a=camion(f);pren(f,a.t);arr(f,a.t);f.load(a.xs[0],a.t,{ora:'08:15'});
 unchanged(f,()=>f.SP.liberaBaia({trasporto:a.t.numero,data:DATE,ora:'08:20',motivo:'guasto'}),/Scarica/);
 f.SP.scaricaCollo({sscc:a.xs[0].sscc,data:DATE,ora:'08:25',motivo:'guasto'});
 f.SP.liberaBaia({trasporto:a.t.numero,data:DATE,ora:'08:30',motivo:'guasto'});
 assert.equal(b(f).minOccupati,30);pren(f,a.t,{inizio:'10:00',fine:'11:00'});assert.equal(b(f).minOccupati,30);assert.equal(b(f).extra.length,1);assert.equal(f.S.movimenti.filter(x=>x.tipo==='601').length,0);
});
test('non si può retrodatare un arrivo dopo un utilizzo già registrato',()=>{
 const f=fixture(),a=camion(f),z=camion(f,'BB123CC',10,'MOTRICE','01-01-2');pren(f,a.t,{inizio:'11:00',fine:'12:00'});arr(f,a.t,'11:00');f.load(a.xs[0],a.t,{ora:'11:10'});parte(f,a.t,'11:20');
 pren(f,z.t,{inizio:'09:00',fine:'10:00'});unchanged(f,()=>arr(f,z.t,'09:05'),/retrodatato/);
});
test('confronto mezzi suggerisce il più piccolo idoneo senza modifiche',()=>{
 const f=fixture(),a=camion(f);pren(f,a.t);
 const prima=JSON.stringify(f.S),com=f.SP.confrontoVeicoli({trasporto:a.t.numero,criterio:'fermate'});
 assert.equal(com[0].veicolo,'FURGONE');assert.equal(com.find(v=>v.veicolo==='BILICO').compatibile,false);assert.equal(JSON.stringify(f.S),prima);
 unchanged(f,()=>f.SP.salvaPiano({trasporto:a.t.numero,veicolo:'BILICO'}),/compatibile/);
});
test('monitor conta fisico + prenotato, non chiama confermato un PUTAWAY annullato',()=>{
 const f=fixture();f.stock('01-01-1',10,'L1');const [pa]=f.stock('GR-ZONE',10,'L2');
 let m=f.WM.monitorOperativo(DATE);let z=m.zone[0];assert.equal(z.presenti,1);assert.equal(z.prenotati,1);assert.equal(z.impegnati,2);assert.equal(z.liberi,28);
 f.w.crossDock=true;const c=f.consegna(10);f.pick(c);m=f.WM.monitorOperativo(DATE);assert.equal(pa.stato,'annullato');assert.equal(m.confermati,1);assert.equal(m.annullati,1);assert.equal(m.risorse[0].crossDock,1);assert.equal(m.risorse[0].pz,10);
});
test('monitor segnala blocchi, arretrato e recupero; lettura non modifica stato',()=>{
 const f=fixture();f.stock('01-01-1',10);const c=f.consegna(10),p=f.w.compiti.find(t=>t.consegna===c.numero);f.w.ubicazioni[p.da].blocco='inventario';
 const prima=JSON.stringify(f.S),m=f.WM.monitorOperativo('2027-01-06');assert.equal(m.arretrati,1);assert.ok(m.eccezioni.some(x=>x.testo.includes('Compito bloccato')));assert.equal(m.lavoro[0].bloccato,true);assert.equal(m.consegne[0].azione,'Conferma RF');assert.equal(JSON.stringify(f.S),prima);
});
test('pagine reali renderizzano monitor WMS e agenda, con moduli collegabili',()=>{
 const f=fixture(),a=camion(f);pren(f,a.t);
 f.window.LAB_PAGINA.pagina='monitor';vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 assert.match(f.lab.innerHTML,/Saturazione baie di spedizione/);assert.match(f.lab.innerHTML,/Produttività per risorsa/);assert.match(f.lab.innerHTML,/Prossima azione/);
 f.window.LAB_PAGINA.pagina='trasporti';vm.runInContext(read('app/blueprints/erp_spedizione/static/sp-pagine.js'),f.context);
 assert.match(f.lab.innerHTML,/Agenda e saturazione delle baie/);assert.match(f.lab.innerHTML,/data-prefisso="pb"/);assert.match(f.lab.innerHTML,/data-prefisso="ab"/);
});
test('suggerimento slot usa i colli esistenti, evita conflitti e non prenota',()=>{
 const f=fixture(),a=camion(f),z=camion(f,'BB123CC',10,'MOTRICE','01-01-2');pren(f,a.t);
 const prima=JSON.stringify(f.S),r=f.SP.suggerisciBaie({trasporto:z.t.numero,data:DATE,dalle:'08:00'});
 assert.equal(r[0].baia,'B02');assert.equal(r[0].inizio,'08:00');assert.equal(r[0].durata,15);assert.equal(r.find(x=>x.baia==='B01').inizio,'09:00');assert.equal(JSON.stringify(f.S),prima);
});
test('sequenza fermate richiede permutazione esatta e invalida piano precedente',()=>{
 const f=fixture();f.stock('01-01-1',30);const a=f.pick(f.consegna(10)),z=f.pick(f.consegna(10)),xs=[...f.pack(a),...f.pack(z)],t=f.tras([a,z],{targa:'AA123BB',veicolo:'MOTRICE'});
 f.SP.salvaPiano({trasporto:t.numero,veicolo:'MOTRICE',criterio:'fermate'});
 unchanged(f,()=>f.SP.riordinaFermate({trasporto:t.numero,fermate:a.numero+','+a.numero}),/una sola volta/);
 f.SP.riordinaFermate({trasporto:t.numero,fermate:z.numero+','+a.numero});assert.equal(t.consegne[0],z.numero);assert.equal(f.SP.statoPiano(t).codice,'vecchio');
 f.SP.salvaPiano({trasporto:t.numero,veicolo:'MOTRICE',criterio:'fermate'});assert.equal(t.piano.posti[0].consegne[0],a.numero);
 pren(f,t);arr(f,t);f.load(xs[0],t,{ora:'08:10'});unchanged(f,()=>f.SP.riordinaFermate({trasporto:t.numero,fermate:a.numero+','+z.numero}),/prima del carico/);
});
