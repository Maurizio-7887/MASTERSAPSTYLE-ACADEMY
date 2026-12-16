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
  const context=vm.createContext({window,location:{pathname:'/spedizione/trasporti',search:''},URLSearchParams,CustomEvent:class {},localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>{local[k]=v;},removeItem:k=>{delete local[k];}},document:{getElementById:()=>lab,createElement:()=>({innerHTML:'',querySelector:()=>null})}});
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
  return {N,S,WM,SP,SD,IN,stock,consegna,conferma,pick,pack,tras,load,local,get w(){return S.wm;}};
}
function unchanged(f,act,re){const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);assert.throws(act,re);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);}
function quadra(f){assert.ok(f.WM.quadratura().every(q=>q.ok));}
function all(f,cs){const xs=cs.flatMap(c=>f.pack(f.pick(c)));const t=f.tras(cs);xs.forEach(x=>f.load(x,t));return {xs,t};}
test('cross-docking parziale: conserva il PUTAWAY residuo e impone prima il PICK',()=>{
 const f=fixture();f.w.crossDock=true;const [pa]=f.stock('GR-ZONE',40);const c=f.consegna(15);const p=f.w.compiti.find(t=>t.tipo==='PICK');
 assert.equal(pa.qta,25);assert.equal(pa.qtaOriginale,40);assert.equal(p.qta,15);assert.equal(p.putawayOrigine,pa.numero);
 unchanged(f,()=>f.conferma(pa),/prima conferma/i);f.pick(c);f.conferma(pa);assert.equal(f.WM.inUbic('GI-ZONE').reduce((s,q)=>s+q.qta,0),15);quadra(f);
});
test('cross-docking totale annulla il vecchio PUTAWAY e prenota ciascun pezzo una volta',()=>{
 const f=fixture();f.w.crossDock=true;const [pa]=f.stock('GR-ZONE',30);const c=f.consegna(30);assert.equal(pa.stato,'annullato');f.pick(c);quadra(f);
});
test('cross-docking e FIFO combinati, shortage senza alterare compiti o progressivi',()=>{
 const f=fixture();f.w.crossDock=true;const [pa]=f.stock('GR-ZONE',20);f.stock('01-01-1',15,'L2');
 const a=f.consegna(36,false);unchanged(f,()=>f.WM.creaPrelievo(a,DATE),/mancano/);assert.equal(pa.qta,20);
 a.qta=30;f.WM.creaPrelievo(a,DATE);assert.equal(f.w.compiti.filter(t=>t.tipo==='PICK').length,2);f.pick(a);quadra(f);
});
test('più consegne possono condividere una UdC in ricevimento senza perdita del residuo',()=>{
 const f=fixture();f.w.crossDock=true;const [pa]=f.stock('GR-ZONE',40);const a=f.consegna(10),b=f.consegna(15);assert.equal(pa.qta,15);f.pick(b);f.pick(a);f.conferma(pa);quadra(f);
});
test('ondata: se la seconda consegna non ha stock, annulla tutte le prenotazioni',()=>{
 const f=fixture();f.w.crossDock=true;f.w.ondate=true;f.stock('GR-ZONE',30);f.consegna(15);f.consegna(20);
 unchanged(f,()=>f.IN.rilasciaOndata({data:DATE}),/mancano/);
});
test('PICK duplicato e retrodatato non creano altri compiti',()=>{
 const f=fixture();f.stock('01-01-1',40);const c=f.consegna(10);
 unchanged(f,()=>f.WM.creaPrelievo(c,DATE),/già pianificato/);
 const b=f.consegna(10,false);unchanged(f,()=>f.WM.creaPrelievo(b,'2027-01-04'),/anteriore/);
});
test('packing: rifiuta prelievo incompleto, frazioni e superamento portata',()=>{
 const f=fixture();f.stock('01-01-1',40);const c=f.consegna(20);unchanged(f,()=>f.pack(c),/prelievo/);f.pick(c);
 unchanged(f,()=>f.pack(c,{perCollo:2.5}),/intero/);unchanged(f,()=>f.pack(c,{perCollo:100}),/intero/);
 const xs=f.pack(c);assert.equal(xs.length,2);assert.equal(xs.reduce((s,x)=>s+x.qta,0),20);assert.ok(xs.every(x=>x.pesoLordo===x.pesoNetto+x.tara));
});
test('SSCC: 18 cifre, check digit, AI (00) FNC1 e rifiuto codice alterato',()=>{
 const f=fixture();f.stock('01-01-1',30);const c=f.pick(f.consegna(20)),xs=f.pack(c),x=xs[0],t=f.tras([c]);
 assert.match(x.sscc,/^\d{18}$/);assert.equal(f.SP.ssccValido(x.sscc),true);
 assert.equal(f.SP.leggiSSCC(']C100'+x.sscc),x.sscc);assert.equal(f.SP.leggiSSCC('(00) '+x.sscc),x.sscc);
 unchanged(f,()=>f.load(x,t,{sscc:x.sscc.slice(0,-1)+((+x.sscc.slice(-1)+1)%10)}),/controllo/);
 f.load(x,t,{sscc:'(00) '+x.sscc});unchanged(f,()=>f.load(x,t),/già caricato/);
});
test('annullamento packing conserva la storia e non riutilizza gli SSCC',()=>{
 const f=fixture();f.stock('01-01-1',30);const c=f.pick(f.consegna(20)),a=f.pack(c).map(x=>x.sscc);
 f.SP.annullaImballo({consegna:c.numero,data:DATE,motivo:'etichetta danneggiata'});assert.equal(f.SP.colliDi(c.numero).length,0);
 const b=f.pack(c).map(x=>x.sscc);assert.ok(b.every(k=>!a.includes(k)));assert.equal(f.SP.SP().colliAnnullati.length,2);quadra(f);
});
test('trasporti: duplicati rifiutati, collo assegnato al camion sbagliato bloccato',()=>{
 const f=fixture();f.stock('01-01-1',40);const a=f.pick(f.consegna(10)),b=f.pick(f.consegna(10)),x=f.pack(a)[0];f.pack(b);
 unchanged(f,()=>f.tras([a,a]),/due volte/);const t=f.tras([a]),u=f.tras([b]);unchanged(f,()=>f.load(x,u),/Collo sbagliato/);f.load(x,t);
});
test('carico e partenza impediti se una consegna non è imballata o manca un collo',()=>{
 const f=fixture();f.stock('01-01-1',40);const a=f.pick(f.consegna(10)),b=f.pick(f.consegna(20)),x=f.pack(a)[0],t=f.tras([a,b]);
 unchanged(f,()=>f.load(x,t),/imballo/);f.pack(b);f.load(x,t);unchanged(f,()=>f.SP.parti({trasporto:t.numero,data:DATE}),/non tutti/);
});
test('uscita multipla: DDT distinti, movimenti 601 e registrazioni FI, lotto effettivo',()=>{
 const f=fixture();f.stock('01-01-1',10,'VECCHIO');f.stock('01-01-2',40,'NUOVO');const a=f.consegna(10),b=f.consegna(20);
 const {t}=all(f,[a,b]);unchanged(f,()=>f.SD.uscitaMerci({consegna:a.numero,data:DATE}),/flusso di spedizione/);
 const regs=f.SP.parti({trasporto:t.numero,data:DATE});assert.equal(regs.length,2);assert.equal(a.pgi,DATE);assert.equal(b.pgi,DATE);assert.notEqual(a.ddt,b.ddt);
 assert.equal(f.S.movimenti.filter(x=>x.tipo==='601').length,2);assert.equal(a.lotti[0].lotto,'VECCHIO');assert.equal(b.lotti[0].lotto,'NUOVO');
 assert.ok(regs.every(r=>r.righe.some(x=>x.conto==='41'&&x.dareAvere==='DARE')&&r.righe.some(x=>x.conto==='13'&&x.dareAvere==='AVERE')));quadra(f);
});
test('errore dopo prima 601: annullamento atomico inclusi DDT e storage',()=>{
 const f=fixture();f.stock('01-01-1',40);const a=f.consegna(10),b=f.consegna(20);const {t}=all(f,[a,b]);
 const original=f.SD.uscitaMerci;f.SD.uscitaMerci=(i,o)=>{if(i.consegna===b.numero)throw Error('guasto simulato seconda consegna');return original(i,o);};
 unchanged(f,()=>f.SP.parti({trasporto:t.numero,data:DATE}),/guasto simulato/);quadra(f);
});
test('scarico e annullamento trasporto prima della partenza non muovono stock/FI',()=>{
 const f=fixture();f.stock('01-01-1',20);const c=f.consegna(10);const {t,xs}=all(f,[c]);
 unchanged(f,()=>f.SP.annullaTrasporto({trasporto:t.numero,motivo:'errore',data:DATE}),/non annullabile/);
 f.SP.scaricaCollo({sscc:xs[0].sscc,motivo:'errore camion',data:DATE});
 f.SP.annullaTrasporto({trasporto:t.numero,motivo:'cambio vettore',data:DATE});assert.equal(f.SP.stato(c).trasporto,'');assert.equal(f.SP.colliDi(c.numero).length,1);quadra(f);
});
test('RFID batch: il secondo errore ripristina anche il primo collo',()=>{
 const f=fixture();f.stock('01-01-1',30);const c=f.pick(f.consegna(20)),xs=f.pack(c),t=f.tras([c]);const original=f.SP.carica;
 f.SP.carica=(i,o)=>{if(i.sscc===xs[1].sscc)throw Error('errore lettura');return original(i,o);};
 unchanged(f,()=>f.IN.varco({trasporto:t.numero,data:DATE}),/errore lettura/);
});
test('veicolo scelto: portata insufficiente blocca il carico',()=>{
 const f=fixture();f.stock('01-01-1',40);const c=f.pick(f.consegna(20)),xs=f.pack(c);
 const t=f.tras([c],{veicolo:'FURGONE'});f.SP.SP().veicoli={FURGONE:{portata:10}};unchanged(f,()=>f.load(xs[0],t),/incompatibile/);
});
