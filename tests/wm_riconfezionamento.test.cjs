'use strict';
// node --test tests/wm_riconfezionamento.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../app/blueprints/erp_magazzino/static');
const logic = fs.readFileSync(path.join(root, 'wm-logica.js'), 'utf8');
const pages = fs.readFileSync(path.join(root, 'wm-pagine.js'), 'utf8');
const DATE = '2027-01-05';
function fixture() {
  const materials = { 'TR-STD': { tipo:'FERT', um:'pz' }, 'TR-ALTA':{tipo:'FERT',um:'pz'}, FERRO:{tipo:'ROH',um:'kg'} };
  const bin = (tipo, cap) => ({tipo,cap,blocco:''});
  const w = {attivo:'2027-01-04',ubicazioni:{A:bin('001',1),B:bin('001',1),C:bin('001',1),F:bin('002',2),G:bin('002',2)},quant:[],compiti:[],prossimoQuant:0};
  const S = {wm:w,materiali:materials,giacenze:{'TR-STD':40},movimenti:[],giornale:[]};
  let saved=0, seq=1000000;
  const N = {S,materiale:m=>materials[m],data:d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d))throw Error('Data');return d;},numero:()=>String(++seq),salva:()=>saved++};
  const bind = {};
  const root = {dataset:{},innerHTML:'',nodes:{},querySelector(id){return this.nodes[id] ||= {};},querySelectorAll(){return [];},insertAdjacentHTML(where,html){this.innerHTML=where==='beforeend'?this.innerHTML+html:html+this.innerHTML;}};
  const L = {r2:n=>Math.round(n*100)/100,esc:s=>String(s??''),n0:String,fd:String,num:(v,name,min)=>{v=Number(v); if(!Number.isFinite(v)||v<min)throw Error(name);return v;},
    modulo:(id,campi,pulsanti)=>JSON.stringify({id,campi,pulsanti}),scheda:(icon,title,sub,html)=>title+html,
    tabella:(h,rows,empty)=>rows.length?JSON.stringify(rows):empty,collega:(_r,id,handlers,rendi)=>{bind[id]={handlers,rendi};}};
  const window = {LabMotore:L,SD4:{N,avvia:()=>N},S4UI:{lista:(a,label,empty,key)=>a.length?a.map(q=>[key(q),label(q)]):[['',empty]]},S4Etichette:{etichetta:()=>'<label>ETICHETTA</label>'},LAB_PAGINA:{pagina:'etichette'},print:()=>{}};
  const cvm = vm.createContext({window,document:{getElementById:()=>root}});
  vm.runInContext(logic,cvm);
  const wm=window.WM4;
  function add(b,mat,qta,udc,lotto='L1',rif='101-001') {
    const q=wm.nuovoQuant(b,mat,qta,udc,'2027-01-04',rif);q.lotto=lotto;q.docOrigine=rif;return q;
  }
  const q=add('A','TR-STD',40,'1000900');
  return {w,S,N,wm,q,add,saved:()=>saved,bind,root,cvm};
}
function rejectUnchanged(f, run, re) {
  const before=JSON.stringify(f.S), saved=f.saved();
  assert.throws(run,re);assert.equal(JSON.stringify(f.S),before);assert.equal(f.saved(),saved);
}
test('frazionamento in scaffale libero conserva quantità, lotto, documento, FIFO e IM',()=>{
  const f=fixture();f.wm.frazionaUdc({udc:f.q.udc,qta:'15',a:'B',data:DATE});
  const q2=f.w.quant[1];assert.equal(f.q.qta,25);assert.equal(q2.qta,15);assert.equal(q2.ubic,'B');
  for(const key of ['lotto','docOrigine','rif','data','mat'])assert.equal(q2[key],f.q[key]);
  assert.notEqual(q2.udc,f.q.udc);assert.equal(f.wm.occupazione('A'),1);assert.equal(f.wm.occupazione('B'),1);
  assert.ok(f.wm.quadratura().every(q=>q.ok));assert.equal(f.S.movimenti.length,0);assert.equal(f.S.giornale.length,0);assert.equal(f.saved(),1);
  assert.equal(f.w.riconfezionamenti[0].a,'B');
});
test('destinazione piena, inclusa capacità prenotata, o bloccata: nessuna mutazione',()=>{
  const f=fixture();const op=a=>()=>f.wm.frazionaUdc({udc:f.q.udc,qta:10,a,data:DATE});
  rejectUnchanged(f,op('A'),/piena/);
  f.w.compiti.push({numero:'900',stato:'aperto',a:'B',mat:'TR-STD',tipo:'PUTAWAY',qta:20,quant:'Q999'});
  rejectUnchanged(f,op('B'),/piena/);f.w.ubicazioni.C.blocco='INV';rejectUnchanged(f,op('C'),/ubicazione/);
  rejectUnchanged(f,op('F'),/stesso tipo/);
});
test('quantità negativa, intera UdC, frazione di pezzo, data non valida, riserva e seriale',()=>{
  const f=fixture();const op=(qta,data=DATE,udc=f.q.udc)=>()=>f.wm.frazionaUdc({udc,qta,a:'B',data});
  for(const v of [0,-1,40,41,2.5,NaN])rejectUnchanged(f,op(v),/Quantità/);
  rejectUnchanged(f,op(5,'2027-01-03'),/Data/);
  f.w.compiti.push({numero:'900',stato:'aperto',quant:f.q.id,qta:1,tipo:'PICK',a:'GI-ZONE'});
  rejectUnchanged(f,op(5),/non libera/);
  const s=f.add('C','TR-ALTA',20,'1000901');
  rejectUnchanged(f,op(5,DATE,s.udc),/serializzata/);
});
test('fascio frazionato in catasta con un posto libero, quantità frazionaria esatta',()=>{
  const f=fixture();const q=f.add('F','FERRO',800.5,'1000901');f.S.giacenze.FERRO=800.5;
  f.wm.frazionaUdc({udc:q.udc,qta:125.25,a:'F',data:DATE});
  assert.equal(q.qta,675.25);assert.equal(f.wm.occupazione('F'),2);assert.ok(f.wm.quadratura().every(q=>q.ok));
  rejectUnchanged(f,()=>f.wm.frazionaUdc({udc:q.udc,qta:1,a:'F',data:DATE}),/piena/);
});
test('accorpamento ricostituisce UdC e libera ubicazione, senza modifiche IM/FI',()=>{
  const f=fixture();f.wm.frazionaUdc({udc:f.q.udc,qta:15,a:'B',data:DATE});
  const q2=f.w.quant[1];f.wm.accorpaUdc({udc:q2.udc,dest:f.q.udc,data:'2027-01-06'});
  assert.equal(q2.qta,0);assert.equal(f.q.qta,40);assert.equal(f.wm.occupazione('B'),0);
  assert.ok(f.wm.quadratura().every(q=>q.ok));assert.equal(f.S.movimenti.length,0);assert.equal(f.S.giornale.length,0);
  assert.equal(f.w.riconfezionamenti.length,2);assert.equal(f.w.riconfezionamenti[1].tipo,'ACCORPAMENTO');
  rejectUnchanged(f,()=>f.wm.accorpaUdc({udc:q2.udc,dest:f.q.udc,data:DATE}),/esistente/);
});
test('accorpamento rifiutato per identità, lotto, provenienza, data, riserva e capacità',()=>{
  const f=fixture(), q2=f.add('B','TR-STD',20,'1000901');
  const op=()=>f.wm.accorpaUdc({udc:q2.udc,dest:f.q.udc,data:DATE});
  rejectUnchanged(f,op,/Capacità/);q2.qta=10;
  rejectUnchanged(f,()=>f.wm.accorpaUdc({udc:q2.udc,dest:q2.udc,data:DATE}),/differenti/);
  q2.lotto='L2';rejectUnchanged(f,op,/stesso materiale/);q2.lotto='L1';
  q2.docOrigine='101-002';rejectUnchanged(f,op,/stesso materiale/);q2.docOrigine=f.q.docOrigine;
  q2.rif='101-003';rejectUnchanged(f,op,/stesso materiale/);q2.rif=f.q.rif;
  q2.data='2027-01-05';rejectUnchanged(f,op,/stesso materiale/);q2.data=f.q.data;
  f.w.compiti.push({numero:'900',stato:'aperto',quant:q2.id,qta:1,tipo:'PICK'});
  rejectUnchanged(f,op,/non libera/);
});
test('impossibile retrodatare il riconfezionamento dopo il frazionamento',()=>{
  const f=fixture();f.wm.frazionaUdc({udc:f.q.udc,qta:10,a:'B',data:DATE});
  rejectUnchanged(f,()=>f.wm.accorpaUdc({udc:f.w.quant[1].udc,dest:f.q.udc,data:'2027-01-04'}),/Data/);
});
test('pagina Etichette: entrambe le funzioni sono renderizzate e collegate al motore',()=>{
  const f=fixture();vm.runInContext(pages,f.cvm);
  assert.match(f.root.innerHTML,/Registra frazionamento/);assert.match(f.root.innerHTML,/Registra accorpamento/);
  assert.match(f.root.innerHTML,/no-stampa/);assert.equal(f.bind.fu.handlers.fu,f.wm.frazionaUdc);assert.equal(f.bind.au.handlers.au,f.wm.accorpaUdc);
  f.bind.fu.handlers.fu({udc:f.q.udc,qta:10,a:'B',data:DATE});f.bind.fu.rendi();
  assert.match(f.root.innerHTML,/FRAZIONAMENTO/);
  f.bind.au.handlers.au({udc:f.w.quant[1].udc,dest:f.q.udc,data:DATE});f.bind.au.rendi();
  assert.match(f.root.innerHTML,/ACCORPAMENTO/);
});

