/* Navigazione delle viste operative di Gennaio V2. Le schermate reali e i
 * selettori sono verificati durante il collaudo del mese, prima di ogni azione. */
'use strict';
const assert=require('node:assert/strict'), fs=require('fs');
const T=require('./esercizio-gennaio-v2.js');
const w=T.apri('erp_magazzino','monitor');
const dir='app/blueprints/guida/static/esercizi/';
const luce=dir+'magazziniere-5-v2-luce.js';
w.eval(fs.readFileSync(dir+'luce-automatica.js','utf8'));
if(fs.existsSync(luce))w.eval(fs.readFileSync(luce,'utf8'));
const cases={safety:['safe01','safe02','safe03','safe04','safe05','safe06'],epal:['epal01','epal02','epal03','epal04'],international:['int01','int02'],cycle:['cyc01','cyc02','cyc03'],reintegro:['rep01','rep02'],tms:['pod01','pod02','pod03','pod05']};
let bad=0,checks=0;
function ok(x,m){checks++;if(!x){bad++;console.log('✗ '+m);}}
const steps=T.passi();ok(steps.length===126,'126 passi');
for(const [view,ids] of Object.entries(cases))for(const id of ids){
 const p=steps.find(x=>x.id==='w5v2-'+id),query=view==='reintegro'||view==='tms'?{vista:view}:{w5_lab:view};
 ok(JSON.stringify(p.dove.query)===JSON.stringify(query),id+' apre la vista '+view);
 ok(p.punti.some(d=>d.sel),id+' ha un bersaglio esplicito');
}
for(const p of steps.slice(0,2))ok(!p.punti.some(d=>d.sel&&/lg-|at-|prefisso="(lg|at)"/.test(d.sel)),p.titolo+' non suggerisce inizializzazione o attivazione');
// Il collaudo di gennaio attraversa le schermate negli stati storici reali.
// Prima dei click/submit controlliamo anche i bersagli delle schede dinamiche.
const targets=new Map();
for(const ids of Object.values(cases))for(const id of ids){const p=steps.find(x=>x.id==='w5v2-'+id);for(const d of p.punti.filter(x=>x.sel))targets.set(id+'|'+d.sel,false);}
// Non chiudiamo la finestra: apri() salva la fixture prima di sostituirla.
const orig=T.apri;
T.apri=function(bp,page,query){
 const win=orig(bp,page,query);win.eval(fs.readFileSync(dir+'luce-automatica.js','utf8'));if(fs.existsSync(luce))win.eval(fs.readFileSync(luce,'utf8'));
 const inspect=()=>{
  const d=win.document, q=new URLSearchParams(query||''), kind=d.querySelector('#w5-ops')?.dataset.kind || (d.querySelector('#w5-cycle')?'cycle':null);
  for(const p of T.passi()){
   if(!p.id||p.dove.ep!==bp+'.'+page||!p.dove.query)continue;
   if(p.dove.query.vista&&q.get('vista')!==p.dove.query.vista)continue;
   if(p.dove.query.w5_lab&&kind!==p.dove.query.w5_lab)continue;
   for(const x of p.punti.filter(x=>x.sel)){
    const el=d.querySelector(x.sel);if(el&&!el.closest('[hidden]'))targets.set(p.id.slice(5)+'|'+x.sel,true);
   }
  }
 };
 win.document.addEventListener('click',inspect,true);win.document.addEventListener('submit',inspect,true);inspect();return win;
};
process.once('exit',code=>{
 for(const [target,seen] of targets)ok(seen,'bersaglio non trovato nel flusso reale: '+target);
 console.log((bad?'KO':'OK')+' guida viste V2: '+checks+' controlli, '+bad+' errori · '+targets.size+' bersagli');process.exitCode=code|| (bad?1:0);
});
require('./esercizio-gennaio-v2-scenario.js');
