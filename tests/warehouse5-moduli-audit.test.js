/* Rifinitura W5: apre tutte le pagine ERP dichiarate dal server e verifica
 * tutti i moduli effettivamente costruiti, senza eseguire operazioni ERP.
 * La funzione collega() vera viene invocata su una copia DOM staccata:
 * la callback cattura ESATTAMENTE i valori che il gestionale riceverebbe.
 * Stati ulteriori, prodotti dai collaudi, si possono passare come argomenti.
 */
'use strict';
const fs = require('fs'), path = require('path'), {execFileSync} = require('child_process');
const {JSDOM, VirtualConsole} = require('jsdom');
const root=path.resolve(__dirname,'..'), R=p=>fs.readFileSync(path.join(root,p),'utf8');
const pages=JSON.parse(execFileSync(process.env.PYTHON||'python3',['-c',`import json
from app.pagine import LABORATORI
print(json.dumps({k:v for k,v in LABORATORI.items() if k.startswith('erp_')},default=str))`],{cwd:root,maxBuffer:8*1024*1024}));
const key='ferro-transenne-fi-2026-erp-ft-civilistico';
const states=[['nuovo',null],['dicembre',JSON.parse(R('tests/fixtures/dicembre-magazzino-finale.json'))]];
for(const p of process.argv.slice(2)){const s=JSON.parse(fs.readFileSync(p,'utf8'));states.push([path.basename(p),s.dopo||s]);}
const extra=['operativo','reintegro','priorita','ondate','staging','consolidamento','tms','reverse','qm','inventory','sop','tower'].map(v=>['erp_magazzino','monitor','vista='+v]);
extra.push(['erp_magazzino','monitor','w5_lab=safety','safety'],['erp_spedizione','imballi','w5_lab=epal','epal'],['erp_spedizione','ddt','w5_lab=international','international'],['erp_inventario','documenti','w5_lab=cycle','cycle']);
const file=(bp,x)=>typeof x==='string'?'app/blueprints/'+bp+'/static/'+x:(x[0]==='static'?'app/static/':'app/blueprints/'+x[0].replace('.static','')+'/static/')+x[1];
const scripts=new Map();
const get=p=>{if(!scripts.has(p))scripts.set(p,R(p));return scripts.get(p);};
const issues=new Set();let visits=0,modules=0,fields=0;
function error(where,msg){issues.add(where+' · '+msg);}
function audit(bp,page,query,kind,ss){
 const [stateName,state]=ss, where=bp+'.'+page+(query?'?'+query:'')+' ['+stateName+']';
 const vc=new VirtualConsole();
 const w=new JSDOM('<!doctype html><body><div id="lab"></div></body>',{url:'https://audit.local/vuoto/s4/'+bp+'/'+page+(query?'?'+query:''),runScripts:'outside-only',virtualConsole:vc}).window;
 const d=w.document;w.alert=()=>{};w.confirm=()=>true;w.scrollTo=()=>{};
 if(state)w.localStorage.setItem(key,JSON.stringify(state));
 w.LAB_PAGINA={chiave:key,pagina:page,slot:'erp-ft'};
 const run=f=>w.eval(get(f));
 try{
  run('app/static/js/lab-motore.js');
  const L=w.LabMotore, original=L.modulo, captured=[];
  L.modulo=function(pref,campi,buttons){const html=original.apply(this,arguments);captured.push({pref,campi,buttons,html});return html;};
  for(const f of pages[bp].js)run(file(bp,f));
  if(kind){
   const el=d.createElement('div');el.id=kind==='cycle'?'w5-cycle':'w5-ops';el.dataset.kind=kind;d.body.append(el);
   if(kind==='cycle'){
    run('app/blueprints/erp_inventario/static/w5-cycle-governance.js');run('app/blueprints/erp_inventario/static/w5-cycle-ui.js');
   }else{
    const engine={safety:'erp_magazzino/static/w5-safety-logica.js',epal:'erp_spedizione/static/epal-logica.js',international:'erp_spedizione/static/w5-international-logica.js'}[kind];
    run('app/blueprints/'+engine);run('app/blueprints/erp_magazzino/static/w5-operations-ui.js');
   }
  }
  visits++;
  // Una stessa pagina può costruire moduli non esposti (es. le scelte d'avvio).
  // Li testiamo comunque, e poi verifichiamo gli ID sul DOM effettivamente esposto.
  for(const {pref,campi,buttons,html} of captured){
   modules++;
   const el=d.createElement('div');el.innerHTML=html;
   const ids=new Map();for(const x of el.querySelectorAll('[id]'))ids.set(x.id,(ids.get(x.id)||0)+1);
   for(const [id,n] of ids)if(n>1)error(where,'id duplicato nel modulo '+pref+': '+id);
   if(!buttons.length)continue;
   let values=null;
   const button=el.querySelector('[data-azione]');
   if(!button){error(where,'pulsante non renderizzato '+pref);continue;}
   const act=button.dataset.azione;
   L.collega(el,pref,{[act]:v=>{values=v;return '<!--info-->';}});
   button.click();
   for(const c of campi){
    const id=pref+'-'+c[0],x=el.querySelector('[id="'+id+'"]');fields++;
    if(!x||!values||!Object.hasOwn(values,c[0])||values[c[0]]!==(x.type==='checkbox'?x.checked:x.value))
      error(where,'campo NON letto '+id);
   }
  }
  const ids=new Map();for(const x of d.querySelectorAll('[id]')){ids.set(x.id,(ids.get(x.id)||0)+1);}
  for(const [id,n] of ids)if(n>1)error(where,'id duplicato nel DOM '+id+' ('+n+')');
 }catch(e){error(where,'errore apertura: '+e.message);}
 finally{w.close();}
}
for(const state of states){
 for(const [bp,conf] of Object.entries(pages))for(const p of conf.pagine)audit(bp,p.endpoint,'',null,state);
 for(const [bp,page,query,kind] of extra)audit(bp,page,query,kind,state);
}
for(const x of issues)console.log('✗ '+x);
console.log((issues.size?'KO':'OK')+' audit moduli ERP: '+visits+' pagine/stati, '+modules+' moduli, '+fields+' campi, '+issues.size+' difetti');
process.exitCode=issues.size?1:0;
