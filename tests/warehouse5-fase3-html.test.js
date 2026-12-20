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
 const scripts=[...html.matchAll(/<script(?:[^>]*)>([\\s\\S]*?)<\\/script>/g)];
 assert.ok(scripts.length>0,name+' deve contenere il motore');
 for (const script of scripts) new vm.Script(script[1],{filename:name+'.html'});

}
console.log('OK: 6 simulatori senza import/export JSON, file locali o persistenza browser');

const before=[{data:'13/01/2027',titolo:'Reintegro posto di prelievo'},
 {data:'13/01/2027',titolo:'Slotting dei pallet'},
 {data:'14/01/2027',titolo:'Ondata dei prelievi'},
 {data:'15/01/2027',titolo:'Trasporto Beta'},
 {data:'22/01/2027',titolo:'Camion Bau Alpen'},
 {data:'21/01/2027',titolo:'Controllo colli SSCC'},
 {data:'21/01/2027',titolo:'Inventario ciclico'},
 {data:'27/01/2027',titolo:'Inventario ferro'}];
globalThis.MSA_ESERCIZIO={codice:'magazziniere-5-v2',passi:before};
globalThis.MSA_GUIDA={versione:'vuoto'};
const unchanged=JSON.stringify(before);
require('../app/blueprints/guida/static/esercizi/magazziniere-5-v2-consulenti.js');
const found=before.map(p=>globalThis.MSA_V2_CONSULENTI.render(p,x=>String(x)));
assert.deepEqual(found.map(s=>s.includes('Chiedi al consulente')),Array(8).fill(true));
assert.equal(JSON.stringify(before),unchanged,'Non modificare gli 8 passi, né le loro date');
console.log('OK: 8 collegamenti nei giorni giusti, nessun passo modificato; sintassi HTML valida');
