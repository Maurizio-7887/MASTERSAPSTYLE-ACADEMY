/* Run from repo root: node tests/regressione-rientro-quarantena.js */
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const root=process.env.MAG5_FIXTURE||path.resolve(__dirname,'..');
function read(name){return fs.readFileSync(path.join(root,process.env.MAG5_FIXTURE?name:'app/blueprints/erp_magazzino/static/'+name),'utf8');}
const mat='TR-ALTA', data='2027-01-13';
const q={id:'Q1',udc:'1000005',mat,qta:50,ubic:'01-01-1',data};
const state={materiali:{[mat]:{um:'pz',tipo:'FERT',std:10}},giacenze:{[mat]:200},bloccato:{[mat]:0},movimenti:[],wm:{attivo:data,magazzino:'W100',quant:[q],compiti:[],blocchi:[],ubicazioni:{'Q-ZONE':{tipo:'980',cap:0},'01-01-1':{tipo:'001',cap:1},'01-01-2':{tipo:'001',cap:1}},prossimoQuant:1}};
let salva=0, num=100;
const n={S:state,data:x=>x||data,numero:()=>String(++num),materiale:m=>state.materiali[m],salva:()=>salva++};
const L={r2:x=>Math.round(x*100)/100,esc:String,n0:String,fd:String,num:x=>Number(x),scheda:(a,b,c,d)=>d,tabella:(heads,rows)=>JSON.stringify(rows),modulo:(id,f)=>JSON.stringify(f),collega:()=>{}};
const window={LabMotore:L,SD4:{N:n,avvia:()=>({S:state})},S4UI:{avviso:()=>'',lista:(a,label,empty,key)=>a.map(x=>[key(x),label(x)])},LAB_PAGINA:{pagina:'bloccato'}};
vm.runInNewContext(read('wm-logica.js'),{window});
const wm=window.WM4;
L.modulo=(id,f)=>JSON.stringify(f);
window.WMGuida={pagina:()=>'',rfCampi:()=>{}};
const radice={dataset:{},innerHTML:'',insertAdjacentHTML(){},querySelectorAll(){return[]},querySelector(){return null}};
const ctx={window,document:{getElementById:()=>radice},URLSearchParams,location:{search:''},sessionStorage:{getItem:()=>null}};
function page(){vm.runInNewContext(read('wm-pagine.js'),ctx);return radice.innerHTML;}
const red=/Stock bloccato non coerente con le UdC/;
let count=0;function check(name,f){f();count++;console.log('OK '+name);}
check('344: pallet ancora a scaffale, contato bloccato in viaggio',()=>{wm.blocca({udc:q.udc,motivo:'urtato',data});assert.equal(wm.bloccato(mat),50);assert.equal(wm.bloccati().length,1);assert.ok(wm.bloccati()[0].inViaggio);assert.doesNotMatch(page(),red);});
check('arrivo in quarantena: stock bloccato resta 50',()=>{state.wm.compiti[0].stato='confermato';q.ubic='Q-ZONE';assert.equal(wm.bloccati().length,1);assert.doesNotMatch(page(),red);});
check('343: stock libero ma pallet in Q-ZONE, nessuna falsa striscia rossa',()=>{wm.sblocca({udc:q.udc,motivo:'integro',data});assert.equal(wm.bloccato(mat),0);assert.equal(wm.bloccati().length,0);const r=wm.bloccati(true)[0];assert.ok(r.inRientro);assert.equal(q.ubic,'Q-ZONE');const html=page();assert.doesNotMatch(html,red);assert.match(html,/Merce già sbloccata/);assert.match(html,/PUTAWAY 102/);assert.equal(state.giacenze[mat],200);assert.equal(state.movimenti.length,2);});
check('ricarica pagina non altera lo stato o genera movimenti',()=>{const before=JSON.stringify(state),s=salva;page();page();assert.equal(JSON.stringify(state),before);assert.equal(salva,s);});
check('secondo 343 respinto e movimenti immutati',()=>{assert.throws(()=>wm.sblocca({udc:q.udc,data}),/compito aperto/);assert.equal(state.movimenti.length,2);});
check('incoerenza autentica NON viene nascosta',()=>{state.bloccato[mat]=50;assert.match(page(),red);state.bloccato[mat]=0;});
check('compito PUTAWAY estraneo o alterato NON libera la quarantena dal controllo',()=>{const t=state.wm.compiti[1],m=t.motivo;t.motivo='altro';assert.match(page(),red);t.motivo=m;t.qta=49;assert.match(page(),red);t.qta=50;});
check('altro pallet veramente bloccato resta conteggiato separatamente',()=>{state.wm.quant.push({...q,id:'Q2',udc:'1000006'});state.bloccato[mat]=50;assert.equal(wm.bloccati().length,1);assert.equal(wm.bloccati(true).length,2);assert.doesNotMatch(page(),red);state.wm.quant.pop();state.bloccato[mat]=0;});
check('rientro RF confermato: non compare più lo stato di attesa',()=>{const t=state.wm.compiti[1];t.stato='confermato';q.ubic=t.a;assert.equal(wm.bloccati(true).length,0);assert.doesNotMatch(page(),/Merce già sbloccata|Stock bloccato non coerente/);assert.equal(state.movimenti.length,2);});
console.log(count+' controlli superati');
