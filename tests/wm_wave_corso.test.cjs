'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const files=['app/static/js/lab-motore.js','app/static/js/erp/nucleo.js','app/static/js/erp/ui.js','app/blueprints/erp_vendite/static/sd-logica.js','app/blueprints/erp_magazzino/static/wm-logica.js','app/blueprints/erp_spedizione/static/sp-logica.js','app/blueprints/erp_innovazione/static/in-logica.js'];
const code=files.map(read);
function fixture(local={}){
  const window={LAB_PAGINA:{chiave:'wave-corso',pagina:'monitor'},dispatchEvent(){}};
  const context=vm.createContext({window,location:{pathname:'/magazzino/monitor',search:'?esercizio_guida=dicembre-magazzino'},URLSearchParams,CustomEvent:class {},localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>{local[k]=v;},removeItem:k=>{delete local[k];}},document:{scripts:[],getElementById:()=>null}});
  code.forEach(c=>vm.runInContext(c,context));
  const N=window.SD4.avvia('wave-corso'),WM=window.WM4,S=N.S;
  ['dicembre-wms.js','dicembre-wms-semplice.js','dicembre-magazzino.js'].forEach(f=>vm.runInContext(read('app/blueprints/guida/static/esercizi/'+f),context));
  const passi=window.MSA_ESERCIZIO.passi;assert.equal(passi.length,102);assert.equal(passi.at(-1).titolo,'Consegna il lavoro al docente');
  return {N,WM,S,window,local,passi};
}
const snapshot=S=>{const x=JSON.parse(JSON.stringify(S));delete x.msaMagazzinoAvanzato;return JSON.stringify(x);};
test('missione Wave: otto operazioni obbligatorie, dati reali, ripresa, nessuna contaminazione del lavoro storico',()=>{
  let f=fixture({'wave-corso':read('tests/fixtures/dicembre-magazzino-finale.json')});f.S.msaGuida={'dicembre-magazzino':{'Consegna il lavoro al docente':true}};f.N.salva();
  const base=snapshot(f.S);
  function guide(k){const steps=f.passi.filter(p=>p.laboratorioAvanzato==='wave');assert.equal(steps.length,8);assert.ok(steps.every(p=>p.dove.vista==='wave-corso'));assert.equal(steps.filter(p=>p.fatto({S:f.S})).length,k);}
  guide(0);
  function stage(k,a,v={}){assert.equal(f.WM.waveCorso().esiti.filter(Boolean).length,k);f.WM.waveCorsoAzione(a,v);assert.equal(f.WM.waveCorso().esiti.filter(Boolean).length,k+1);guide(k+1);assert.equal(snapshot(f.S),base);assert.equal(f.window.MSA_STATO_CORRENTE(),f.S);}
  function reject(a,v){const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);assert.throws(()=>f.WM.waveCorsoAzione(a,v));assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);}
  reject('rf',{});stage(0,'start');reject('start',{});reject('criticita',{fine:'08:30',minPack:5});
  stage(1,'criticita',{fine:'08:30',minPack:25});stage(2,'ottimizza',{fine:'08:30',minPack:5});
  const cs=f.WM.waveCorso().missione.stato.consegne,urgent=cs.find(c=>c.cliente==='C100').numero,later=cs.find(c=>c.cliente==='C200').numero;
  reject('rilascia',{consegna:later});stage(3,'rilascia',{consegna:urgent});
  f=fixture(f.local);assert.equal(f.WM.waveCorso().prossimo,'rf');assert.equal(snapshot(f.S),base);
  const t=f.WM.waveCorso().missione.stato.wm.compiti[0],rf={compito:t.numero,da:t.da,udc:t.udc,a:t.a,qta:t.qta};
  reject('rf',{...rf,qta:19});stage(4,'rf',rf);reject('rf',rf);
  reject('pack',{consegna:later,imballo:'EUR',perCollo:20});stage(5,'pack',{consegna:urgent,imballo:'EUR',perCollo:20});
  reject('residuo',{consegna:later,mancanti:0});stage(6,'residuo',{consegna:later,mancanti:10});
  reject('controllo',{scaffale:0,spedizione:20,im:30,quadratura:'quadra'});stage(7,'controllo',{scaffale:10,spedizione:20,im:30,quadratura:'quadra'});
  assert.equal(f.WM.waveCorso().missione.log.length,8);assert.equal(f.WM.waveCorso().prossimo,'');reject('controllo',{});
  f=fixture(f.local);assert.equal(f.WM.waveCorso().esiti.filter(Boolean).length,8);assert.equal(snapshot(f.S),base);
});
