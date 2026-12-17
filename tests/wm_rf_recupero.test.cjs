'use strict';
// node --test tests/wm_rf_recupero.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../app/blueprints');
const logic=fs.readFileSync(path.join(root,'erp_magazzino/static/wm-logica.js'),'utf8');
const pages=fs.readFileSync(path.join(root,'erp_magazzino/static/wm-pagine.js'),'utf8');
const sdLogic=fs.readFileSync(path.join(root,'erp_vendite/static/sd-logica.js'),'utf8');
const DATE='2027-01-05';
function fixture(mat='TR-STD',qta=10) {
  const materials={'TR-STD':{tipo:'FERT',um:'pz',std:10},FERRO:{tipo:'ROH',um:'kg',std:2},SEMI:{tipo:'HALB',um:'pz',std:5}};
  const bin=(tipo,cap=0)=>({tipo,cap,blocco:''});
  const w={attivo:'2027-01-04',ubicazioni:{A:bin('001',1),B:bin('001',1),C:bin('001',1),F:bin('002',2),G:bin('002',2),'GR-ZONE':bin('902'),'GI-ZONE':bin('916'),'PSA-L1':bin('100'),DIFF:bin('999'),'Q-ZONE':bin('980')},quant:[],compiti:[],prossimoQuant:0,risorse:['MAG01 Marco']};
  const S={wm:w,materiali:materials,giacenze:{[mat]:qta},movimenti:[],registrazioni:[],produzione:[],consegne:[],ordini:[]};
  let saved=0,seq=1000000,validated=0;
  const N={S,materiale:m=>materials[m],data:d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d))throw Error('Data');return d;},numero:()=>String(++seq),salva:()=>saved++,validaPost:()=>validated++,
    movimento:(m,q,data,tipo,rif)=>{S.giacenze[m]+=q;S.movimenti.push({m,q,data,tipo,rif});return {lotti:[]};},post:r=>{S.registrazioni.push(r);return r;}};
  const bind={}, nodes={}, local={};
  const r={dataset:{},innerHTML:'',querySelector(id){return nodes[id] ||= {value:DATE,setAttribute(){},addEventListener(){},focus(){},select(){},insertAdjacentHTML(){},classList:{toggle(){}}};},querySelectorAll(){return [];},insertAdjacentHTML(where,html){this.innerHTML=where==='beforeend'?this.innerHTML+html:html+this.innerHTML;}};
  const L={r2:n=>Math.round(n*100)/100,esc:s=>String(s??''),n0:v=>Number(v).toLocaleString('it-IT',{maximumFractionDigits:0}),fd:s=>String(s??''),num:(v,name,min)=>{v=Number(String(v).replace(',','.'));if(!Number.isFinite(v)||v<min)throw Error(name);return v;},
    modulo:(id,campi,pulsanti)=>JSON.stringify({id,campi,pulsanti}),scheda:(icon,title,sub,html)=>title+html,
    tabella:(h,rows,empty)=>rows.length?JSON.stringify(rows):empty,collega:(_r,id,handlers,rendi)=>{bind[id]={handlers,rendi};}};
  const window={LabMotore:L,S4:{dopoAvvio:[],crea:()=>N},S4UI:{lista:(a,label,empty,key=(q)=>q.numero)=>a.length?a.map(q=>[key(q),label(q)]):[['',empty]]},LAB_PAGINA:{pagina:'compiti'}};
  const cvm=vm.createContext({window,document:{getElementById:()=>r,createElement:()=>({querySelector:()=>null}),body:{classList:{add(){},contains(){return false;},toggle(){}}}},navigator:{},location:{href:'https://example.test/magazzino/rf',search:''},URL,URLSearchParams,localStorage:{getItem:k=>local[k],setItem:(k,v)=>{local[k]=v;}}});
  vm.runInContext(sdLogic,cvm);const sd=window.SD4;sd.avvia();
  vm.runInContext(logic,cvm);const wm=window.WM4;
  function add(b,materiale,qta,udc,dt='2027-01-04',newStock=true) {
    const q=wm.nuovoQuant(b,materiale,qta,udc,dt,'101-001');q.lotto='L1';if(newStock)S.giacenze[materiale]=(S.giacenze[materiale]||0)+qta;return q;
  }
  const q=add(mat==='FERRO'?'F':'A',mat,qta,'1000900','2027-01-04',false);
  function task(q,tipo='PICK',qty=q.qta,a='GI-ZONE',rif='8000001') {
    return wm.compito({tipo,mat:q.mat,qta:qty,quant:q.id,udc:q.udc,da:q.ubic,a,creato:DATE,rif,consegna:tipo==='PICK'?rif:undefined,ordine:tipo==='STAGING'?'1000001':undefined});
  }
  function cons(t,v=t.qta,extra={}){return wm.conferma({compito:t.numero,da:t.da,udc:t.udc,a:t.a,qta:v,data:DATE,risorsa:'MAG01 Marco',...extra});}
  const c={numero:'8000001',wm:true,pgi:false,data:'2027-01-04',ordine:'1000009',materiale:mat,qta};S.consegne.push(c);S.ordini.push({numero:c.ordine,consegnato:0});
  return {w,S,N,wm,sd,q,c,add,task,cons,saved:()=>saved,validated:()=>validated,bind,r,cvm,window,nodes};
}
function unchanged(f,fn,re){const before=JSON.stringify(f.S),saved=f.saved();assert.throws(fn,re);assert.equal(JSON.stringify(f.S),before);assert.equal(f.saved(),saved);}
test('conferma completa, lettura UdC e doppio clic non duplicano movimenti',()=>{
  const f=fixture(),t=f.task(f.q);assert.ok(f.wm.letturaUdcValida(t,'UdC 1000900 (TR-STD)'));assert.ok(f.wm.letturaUdcValida(t,'TR-STD'));assert.ok(!f.wm.letturaUdcValida(t,'1000900 1000999'));
  f.cons(t,10,{udc:'UdC 1000900 (TR-STD)'});assert.equal(f.q.ubic,'GI-ZONE');assert.equal(f.q.docOrigine,'101-001');assert.equal(f.wm.statoPrelievo(f.c).stato,'C');assert.ok(f.wm.quadratura().every(x=>x.ok));
  unchanged(f,()=>f.cons(t),/non aperto/);
});
test('differenza senza alternativa: confermata e salvata, consegna non spedibile, poi recuperabile',()=>{
  const f=fixture(),t=f.task(f.q);const msg=f.cons(t,8);assert.match(msg,/2 pz ancora da recuperare/);assert.equal(t.stato,'confermato');assert.equal(t.qtaEff,8);assert.equal(t.diff,2);assert.equal(f.saved(),1);
  assert.equal(f.wm.inUbic('DIFF')[0].qta,2);assert.equal(f.wm.inUbic('DIFF')[0].lotto,'L1');assert.equal(f.wm.inUbic('DIFF')[0].docOrigine,'101-001');
  assert.equal(f.wm.statoPrelievo(f.c).stato,'B');assert.equal(f.wm.statoPrelievo(f.c).mancante,2);assert.ok(f.wm.quadratura().every(x=>x.ok));
  unchanged(f,()=>f.sd.uscitaMerci({consegna:f.c.numero,data:DATE}),/Recupero prelievi incompleti/);assert.equal(f.validated(),0);
  unchanged(f,()=>f.wm.recuperaPrelievo({compito:t.numero,data:DATE}),/Non c’è ancora scorta/);
  f.add('B','TR-STD',5,'1000901','2027-01-06');unchanged(f,()=>f.wm.recuperaPrelievo({compito:t.numero,data:DATE}),/Non c’è ancora scorta/);
  f.wm.recuperaPrelievo({compito:t.numero,data:'2027-01-06'});const sub=f.wm.aperti()[0];assert.equal(sub.qta,2);assert.equal(sub.origine,t.numero);
  unchanged(f,()=>f.wm.recuperaPrelievo({compito:t.numero,data:'2027-01-06'}),/Scegli una differenza/);
  f.cons(sub,2,{data:'2027-01-06'});assert.equal(f.wm.statoPrelievo(f.c).stato,'C');assert.equal(f.wm.statoPrelievo(f.c).prelevato,10);
  f.sd.uscitaMerci({consegna:f.c.numero,data:'2027-01-06'});assert.equal(f.c.pgi,'2027-01-06');assert.equal(f.S.movimenti.length,1);assert.equal(f.S.registrazioni.length,1);assert.ok(f.wm.quadratura().every(x=>x.ok));
});
test('alternativa parziale: crea solo la parte disponibile, ulteriore ripresa non duplica',()=>{
  const f=fixture(),t=f.task(f.q);f.add('B','TR-STD',2,'1000901');const msg=f.cons(t,5);assert.match(msg,/3 pz ancora da recuperare/);
  const a=f.wm.aperti()[0];assert.equal(a.qta,2);assert.equal(f.wm.residuoRecupero(t),3);assert.equal(f.wm.statoPrelievo(f.c).mancante,3);
  f.add('C','TR-STD',7,'1000902');f.wm.recuperaPrelievo({compito:t.numero,data:DATE});assert.deepEqual(Array.from(f.wm.aperti(),x=>x.qta),[2,3]);assert.equal(f.wm.residuoRecupero(t),0);
  f.wm.aperti().slice().forEach(x=>f.cons(x));assert.equal(f.wm.statoPrelievo(f.c).stato,'C');assert.ok(f.wm.quadratura().every(x=>x.ok));
});
test('zero prelevato non equivale a consegna completa; lotto preservato in 999',()=>{
  const f=fixture(),t=f.task(f.q);f.cons(t,0);assert.equal(t.qtaEff,0);assert.equal(f.wm.statoPrelievo(f.c).stato,'B');assert.equal(f.wm.residuoRecupero(t),10);assert.equal(f.wm.inUbic('DIFF')[0].qta,10);assert.ok(f.wm.quadratura().every(x=>x.ok));
});
test('STAGING semilavorati recupera da scaffale; annullamento recupero riapre residuo',()=>{
  const f=fixture('SEMI'),t=f.task(f.q,'STAGING',10,'PSA-L1','1000001');f.add('B','SEMI',5,'1000901');f.cons(t,5);
  const s=f.wm.aperti()[0];assert.equal(s.da,'B');assert.equal(s.qta,5);assert.equal(f.wm.residuoRecupero(t),0);
  f.wm.annulla({compito:s.numero,data:DATE,motivo:'ripianifica'});assert.equal(f.wm.residuoRecupero(t),5);
  f.wm.recuperaPrelievo({compito:t.numero,data:DATE});f.cons(f.wm.aperti()[0]);assert.equal(f.wm.inUbic('PSA-L1').reduce((a,q)=>a+q.qta,0),10);assert.ok(f.wm.quadratura().every(x=>x.ok));
});
test('ferro con quantità decimali: recupero in catasta e quadratura',()=>{
  const f=fixture('FERRO',1000.25),t=f.task(f.q,'STAGING',1000.25,'PSA-L1','1000001');f.add('G','FERRO',5.5,'1000901');f.cons(t,'994,75');const s=f.wm.aperti()[0];assert.equal(s.qta,5.5);assert.equal(s.da,'G');f.cons(s);assert.ok(f.wm.quadratura().every(x=>x.ok));
});
test('RF rifiuta scansioni, quantità e date errate senza cambiare stato',()=>{
  const f=fixture(),t=f.task(f.q);
  unchanged(f,()=>f.cons(t,10,{udc:'1000990'}),/Unità di carico/);unchanged(f,()=>f.cons(t,10,{da:'B'}),/origine/);unchanged(f,()=>f.cons(t,10,{a:'PSA-L1'}),/destinazione/);
  unchanged(f,()=>f.cons(t,10,{data:'2027-01-03'}),/anteriore/);
  unchanged(f,()=>f.cons(t,''),/Indica la quantità/);unchanged(f,()=>f.cons(t,10.5),/Quantità/);unchanged(f,()=>f.cons(t,11),/più della/);
  f.w.ubicazioni.DIFF.blocco='INV';unchanged(f,()=>f.cons(t,8),/999 non disponibile/);f.w.ubicazioni.DIFF.blocco='';
  f.w.ubicazioni.A.blocco='INV';unchanged(f,()=>f.cons(t),/bloccata/);
});
test('RF rifiuta quanto spostato, quantità insufficiente e riserve eccessive senza mutazioni',()=>{
  const f=fixture(),t=f.task(f.q);f.q.ubic='B';unchanged(f,()=>f.cons(t),/non coerente/);f.q.ubic='A';
  f.q.qta=9;unchanged(f,()=>f.cons(t),/non coerente/);f.q.qta=10;f.task(f.q,'PICK',1);
  unchanged(f,()=>f.cons(t),/non coerente/);
});
test('trasferimento, quarantena e deposito richiedono quantità prevista; destinazione piena rifiutata',()=>{
  const f=fixture(),t=f.task(f.q,'TRASF',10,'B','LT10');f.add('B','TR-STD',5,'1000901');
  unchanged(f,()=>f.cons(t),/destinazione piena/);unchanged(f,()=>f.cons(t,9),/quantità intera/);
  const g=fixture(),bl=g.task(g.q,'BLOCCO',10,'Q-ZONE','Q-ZONE');unchanged(g,()=>g.cons(bl,9),/quantità intera/);g.cons(bl);assert.equal(g.q.ubic,'Q-ZONE');
  const h=fixture(),dep=h.task(h.q,'DEPOSITO',5,'GI-ZONE','DEP');unchanged(h,()=>h.cons(dep,4),/quantità intera/);h.cons(dep);assert.equal(h.q.qta,5);assert.equal(h.wm.inUbic('GI-ZONE')[0].qta,5);
});
test('uscita da banchina con stock insufficiente non scarica parzialmente',()=>{
  const f=fixture(),t=f.task(f.q);f.cons(t,8);unchanged(f,()=>f.wm.uscitaSpedizione(f.c,10),/Nessuna merce scaricata/);
});
test('pagina Compiti mostra recupero, collega il pulsante al motore e aggiorna storico',()=>{
  const f=fixture(),t=f.task(f.q);f.cons(t,8);vm.runInContext(pages,f.cvm);assert.match(f.r.innerHTML,/Recupero prelievi incompleti/);assert.match(f.r.innerHTML,/Crea compiti di recupero/);assert.equal(f.bind.rcp.handlers.rcp,f.wm.recuperaPrelievo);
  f.add('B','TR-STD',2,'1000901');f.bind.rcp.handlers.rcp({compito:t.numero,data:DATE});f.bind.rcp.rendi();assert.equal(f.wm.aperti().length,1);assert.doesNotMatch(f.r.innerHTML,/Crea compiti di recupero/);
});
test('RF propone quantità esatta non formattata e collegamento al recupero',()=>{
  const f=fixture('FERRO',1000.25);f.task(f.q,'STAGING',1000.25,'PSA-L1','1000001');f.window.LAB_PAGINA.pagina='rf';vm.runInContext(pages,f.cvm);
  assert.match(f.r.innerHTML,/id="rf-qta" inputmode="decimal" value="1000.25"/);
  const g=fixture(),t=g.task(g.q);g.cons(t,8);g.window.LAB_PAGINA.pagina='rf';vm.runInContext(pages,g.cvm);
  assert.match(g.r.innerHTML,/Prelievi con materiale mancante: 1/);assert.match(g.r.innerHTML,/Recupero prelievi incompleti/);
});

