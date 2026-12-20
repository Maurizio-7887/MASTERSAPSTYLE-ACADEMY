/* Test del browser: le scelte vengono compilate, non copiate dalla proposta. */
'use strict';
const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('fs');
const source=fs.readFileSync('app/blueprints/guida/static/warehouse5-consulente.js','utf8');
(async()=>{
 const w=new JSDOM('<section id="w5-consulente"></section>',{url:'https://test.local/vuoto/magazzino-5-0/robot?contesto=1&data=2027-01-13',runScripts:'outside-only'}).window;
 w.W5_CONSULENTE={nome:'robot',csrf:'test'};
 const calls=[];const rows=[{id:'901',origine:'01-01-1',destinazione:'01-04-1',quantita:50,mezzo:'C02',materiale:'TR-STD'}];
 w.fetch=async(url,opt)=>{
  calls.push({url,opt});
  return {ok:true,json:async()=>opt.method==='POST'?{messaggio:'Registrato'}:{contesto:{simulatore:'robot',data:'2027-01-13',titolo:'Reintegro',righe:rows},firma:'firma',proposta:{finto:'NON INVIARE'},consiglio:{seconda:'Verifica',terza:'Conferma nel WMS'}}};
 };
 w.eval(source);
 await new Promise(r=>setTimeout(r,10));
 assert.equal(calls.length,1);const f=w.document.querySelector('#w5-form');assert.ok(f);
 for(const [k,v] of Object.entries({id:'901',origine:'01-01-1',destinazione:'01-04-1',quantita:'50',mezzo:'C02'}))f.elements[k].value=v;
 f.dispatchEvent(new w.Event('submit',{cancelable:true,bubbles:true}));
 assert.equal(calls.length,1,'non salvare prima della verifica esplicita');
 w.document.querySelector('#w5-send').click();await new Promise(r=>setTimeout(r,10));
 assert.equal(calls.length,2);
 const result=JSON.parse(calls[1].opt.body).risultato;
 assert.deepEqual(result,{riferimento:'901',numero_elementi:1,piano:[{id:'901',origine:'01-01-1',destinazione:'01-04-1',quantita:50,mezzo:'C02'}],quantita_totale:50});
 assert.equal(w.document.querySelector('#w5-feedback').textContent,'Registrato');
 w.close();console.log('OK: compilazione reale, invio esplicito, esito server; nessuna risposta automatica');
})().catch(e=>{console.error(e);process.exit(1);});
