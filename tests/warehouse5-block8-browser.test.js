/* node tests/warehouse5-block8-browser.test.js
 * API / client contract: canonical IDs, 3 instructional blocks, save/retry.
 */
'use strict';
const assert=require('node:assert/strict');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const messages=[];
const calls=[];
globalThis.window=globalThis;
globalThis.Event=class Event { constructor(type){this.type=type;} };
globalThis.MSA_ESERCIZIO={codice:'magazziniere-5-v2'};
globalThis.MSA_V2_CSRF='test-token';
globalThis.MSA_SALVA=()=>Promise.resolve();
globalThis.dispatchEvent=(event)=>messages.push(event.type);
globalThis.fetch=async (url,options)=>{
  calls.push({url,options});
  if(url.endsWith('/stato'))return {ok:true,json:async()=>({
    passi:[{id:'w5v2-safe01',id_manifest:'w5-safe-01',superato:true},
           {id:'w5v2-safe02',id_manifest:'w5-safe-02',superato:false}],
    bridge_verificato:true,
    ultimi:{'w5v2-safe02':{tentativo:2}}})};
  if(url.endsWith('/verifica'))return {ok:true,json:async()=>({
    superato:false,messaggio:'Operazione ancora da registrare.',tentativo:3,
    aiuto:'Apri il controllo preuso carrello e registra il risultato.',
    cosa_e_successo:{giacenze:[{materiale:'FERRO',prima:728,dopo:700,differenza:-28}],
      movimenti_nuovi:[{tipo:'541'}]}})};
  throw Error('Unsupported request '+url);
};
require('../app/blueprints/guida/static/warehouse5-v2-server.js');
async function run(){
  await tick();await tick();
  const api=globalThis.MSA_V2_SERVER;
  assert.ok(messages.includes('w5v2-state-loaded'));
  assert.equal(api.completed('w5v2-safe01'),true,'must bind canonical id, not manifest alias');
  assert.equal(api.completed('w5v2-safe02'),false);
  assert.equal(api.completed('w5v2-continuita-dicembre'),true);
  const p={id:'w5v2-safe02',versioneVerifica:'w5-january-v2',
    titolo:'Controllo preuso carrello',percorso:'WMS → Monitor',
    campi:[['Dato da inserire','Carrello C01, esito idoneo']],
    attesa:'Controllo salvato'};
  let html=api.render(p);
  assert.ok(html.includes('Sei qui e farai questo'));
  assert.ok(html.includes('Compila questi punti con questi dati'));
  assert.ok(html.includes('Il tuo risultato sarà il seguente'));
  assert.ok(html.includes('Verifica la mia operazione'));
  await api.verify(p,true);
  assert.equal(calls.find(c=>c.url.endsWith('/verifica')).options.headers['X-CSRF'],'test-token');
  assert.equal(JSON.parse(calls.find(c=>c.url.endsWith('/verifica')).options.body).tentativo,3);
  html=api.render(p);
  assert.ok(html.includes('Operazione ancora da registrare.'));
  assert.ok(html.includes('Virgilio ti aiuta'));
  assert.ok(html.includes('728 → 700'));
  assert.ok(html.includes('Movimenti nuovi: 1'));
  assert.equal(api.completed(p.id),false);
  console.log('PASS block8 browser: persistent canonical marks, 3 blocks, CSRF, help and before→after');
}
run().catch(e=>{console.error(e);process.exit(1);});
