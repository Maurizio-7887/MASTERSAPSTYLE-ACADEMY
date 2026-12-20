/* Safety of every original HTML page after adding online consultant mode. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..','app','blueprints','warehouse5','simulatori');
for(const name of ['robot_wms','asrs','smart_picking','yard_management','vision_control','drone_wms']){
 const html=fs.readFileSync(path.join(root,'master_'+name+'.html'),'utf8');
 assert.doesNotMatch(html,/<button[^>]+(?:tb-json|data-act="json")/i,name);
 assert.doesNotMatch(html,/<button[^>]+tb-salva/i,name);
 assert.doesNotMatch(html,/localStorage|sessionStorage|case 'json'/,name);
 assert.doesNotMatch(html,/<input[^>]*type=["']file/i,name);
 assert.match(html,/function carica\(\)\{return null;\}/,name);
 assert.match(html,/function salva\(/,name);
}
console.log('OK: 6 simulatori senza import/export JSON, file locali o persistenza browser');
