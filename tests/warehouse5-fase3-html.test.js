/* Safety of every original HTML page after adding online consultant mode. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..','app','blueprints','warehouse5','simulatori');
const vm=require('node:vm');
for(const name of ['robot_wms','asrs','smart_picking','yard_management','vision_control','drone_wms']){
 const html=fs.readFileSync(path.join(root,'master_'+name+'.html'),'utf8');
 assert.doesNotMatch(html,/<button[^>]+(?:tb-json|data-act="json")/i,name);
 assert.doesNotMatch(html,/<button[^>]+tb-salva/i,name);
 assert.doesNotMatch(html,/localStorage|sessionStorage|case 'json'/,name);
 assert.doesNotMatch(html,/<input[^>]*type=["']file/i,name);
 assert.match(html,/function carica\(\)\{return null;\}/,name);
 assert.match(html,/function salva\(/,name);
 const scripts=[...html.matchAll(/<script(?:[^>]*)>([\s\S]*?)<\/script>/g)];
 assert.ok(scripts.length>0,name+' deve contenere il motore');
 for (const script of scripts) new vm.Script(script[1],{filename:name+'.html'});

}
console.log('OK: 6 simulatori senza import/export JSON, file locali o persistenza browser');

// Caricare i 126 passi reali: vietato collegare Vision a inventario o
// un consulente a documenti già chiusi.
const context=vm.createContext({console});
context.window=context;context.globalThis=context;
const dir=path.join(__dirname,'..','app','blueprints','guida','static','esercizi');
for(const f of ['magazziniere-5.js','magazziniere-5-v2-gennaio.js','magazziniere-5-v2-operazioni.js','magazziniere-5-v2.js'])
 vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),context);
const before=JSON.stringify(context.MSA_ESERCIZIO.passi);
vm.runInContext(fs.readFileSync(path.join(dir,'magazziniere-5-v2-consulenti.js'),'utf8'),context);
const passi=context.MSA_ESERCIZIO.passi;
assert.equal(passi.length,126);
const links=passi.map(p=>({p,html:context.MSA_V2_CONSULENTI.render(p,x=>String(x))})).filter(x=>x.html);
const unique=new Set(links.flatMap(x=>[...x.html.matchAll(/magazzino-5-0\/(\w+)\?contesto=1&data=([0-9-]+)/g)].map(m=>m[1]+':'+m[2])));
assert.deepEqual([...unique].sort(),['asrs:2027-01-13','drone:2027-01-21','drone:2027-01-27','picking:2027-01-14','robot:2027-01-13','vision:2027-01-21','yard:2027-01-15','yard:2027-01-22']);
assert.ok(links.find(x=>x.p.id==='w5v2-cross03').html.includes('/vision?'));
assert.ok(!links.find(x=>x.p.id==='w5v2-cyc02').html.includes('/vision?'));
assert.equal(JSON.stringify(passi),before);
console.log('OK: 8 abbinamenti verificati sui 126 passi effettivi, nessun passo modificato; sintassi HTML valida');
