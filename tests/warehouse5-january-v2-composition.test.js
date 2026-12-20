/* node tests/warehouse5-january-v2-composition.test.js
 * Confirms that the guide shipped to the instructor has 126 correctly
 * versioned steps, and the historical guide is not changed on disk.
 */
'use strict';
const assert=require('node:assert/strict');
globalThis.window=globalThis;
require('../app/blueprints/guida/static/esercizi/magazziniere-5.js');
const original=globalThis.MSA_ESERCIZIO;
assert.equal(original.codice,'magazziniere-5');
assert.equal(original.passi.length,82,'historical 82-step guide contract changed');
// come in _pannello.html: Gennaio riscritto e dati concreti dei 44 passi prima del compositore
require('../app/blueprints/guida/static/esercizi/magazziniere-5-v2-gennaio.js');
const titles=original.passi.map(p=>p.titolo); // il compositore non deve toccare la guida che riceve
require('../app/blueprints/guida/static/esercizi/magazziniere-5-v2-operazioni.js');
assert.equal(globalThis.MSA_WAREHOUSE_JAN_V2.steps.length,44);
require('../app/blueprints/guida/static/esercizi/magazziniere-5-v2.js');
const data=globalThis.MSA_ESERCIZIO,report=globalThis.MSA_W5_V2_COMPOSITION;
assert.equal(data.codice,'magazziniere-5-v2');
assert.equal(data.passi.length,126);
assert.equal(report.totalSteps,126);
assert.equal(report.mode,'TEACHER_PREVIEW_ONLY');
assert.equal(report.problems.length,4);
assert.equal(original.passi.length,82);
assert.deepEqual(original.passi.map(p=>p.titolo),titles,'historical guide mutated');
assert.equal(data.passi[0].id,'w5v2-continuita-dicembre');
assert.equal(data.passi[1].id,'w5v2-wms-invariato');
assert.equal(data.passi[0].fatto({S:{corsoMagazzino:'dicembre-magazzino',wm:{attivo:'2026-12-01',quant:[],inventari:[]},giacenze:{X:1}}}),false,'cannot advance on client state alone');
assert.equal(data.passi[1].fatto({S:{wm:{attivo:'2026-12-01'}}}),false,'cannot double-activate WMS');
assert.equal(data.passi.filter(p=>/^w5v2-/.test(p.id||'')).length,46,'44 new + 2 transition steps');
const seenIds=new Set();
data.passi.forEach((s,i)=>{
  if(s.id){assert.ok(!seenIds.has(s.id),'duplicate id '+s.id);seenIds.add(s.id)}
  assert.ok(s.dove&&s.dove.ep,'missing screen at '+i);
});
const added=data.passi.filter(p=>(p.id||'').startsWith('w5v2-')&&!['w5v2-continuita-dicembre','w5v2-wms-invariato'].includes(p.id));
assert.equal(added.length,44);
const seq=added.map(p=>p.g.replace(/^GENNAIO V2 · /,''));
assert.ok(seq.indexOf('Sicurezza')<seq.indexOf('Qualità'));
assert.ok(seq.indexOf('Qualità')<seq.indexOf('Inventario ciclico'));
// Fase 2: la guida è in ordine di calendario
const iso=d=>d.split('/').reverse().join('-');
data.passi.slice(2).forEach((p,i,a)=>{if(i)assert.ok(iso(a[i-1].data)<=iso(p.data),'ordine di calendario: '+a[i-1].titolo+' → '+p.titolo);});
// In every new step the UI validator is preserved and cannot be replaced by a manual checkbox.
assert.ok(added.every(p=>p.cpmVerificato===true&&typeof p.fatto==='function'));
assert.ok(!added.some(p=>p.integrazioneMancante||/BLOCCATO/.test(p.attesa||'')),'nessun passo nuovo mostra «bloccato» alle allieve');
console.log('PASS January v2 teacher preview: 82 old unchanged + 44 guided = 126, protected bridge, stage ordering.');
