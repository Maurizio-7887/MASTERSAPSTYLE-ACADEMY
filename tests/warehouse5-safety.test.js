/* node tests/warehouse5-safety.test.js */
'use strict';
const assert=require('node:assert/strict');
let saveCount=0;
const original={wm:{attivo:'2027-01-04',ubicazioni:{'01-01-1':{tipo:'001',cap:1,blocco:''}},compiti:[],quant:[]}};
globalThis.SD4={N:{S:original,salva(){saveCount++}}};
require('../app/blueprints/erp_magazzino/static/w5-safety-logica.js');
const A=globalThis.W5_SAFETY;
const base={tipo:'DPI',data:'2027-01-04',turno:'mattino',oggetto:'Ricevimento',operatore:'Sara',
            esito:'idoneo',dettagli:'Scarpe, guanti, occhiali, gilet verificati',difetti:[]};
assert.equal(A.eligible('DPI','Ricevimento','2027-01-04','mattino').ok,false);
let r=A.check(base);
assert.equal(r.id,'SAFE-000001');
assert.equal(A.eligible('DPI','Ricevimento','2027-01-04','mattino').ok,true);
assert.equal(saveCount,1);
assert.throws(()=>A.check(base),/già registrato/);
assert.equal(saveCount,1);
assert.throws(()=>A.check({...base,tipo:'PORTATA',oggetto:'01-01-1',caricoKg:1900,
                            portataKg:1200}),/sovraccarica/);
const unsafe=A.check({...base,tipo:'PORTATA',oggetto:'01-01-1',
                      caricoKg:1900,portataKg:1200,esito:'non_idoneo',
                      difetti:['Carico superiore alla portata']});
assert.equal(unsafe.bloccante,true);
assert.equal(A.eligible('PORTATA','01-01-1','2027-01-04','mattino').ok,false);
assert.throws(()=>A.check({...base,tipo:'PEDONI',oggetto:'Corridoio 1',
                            esito:'idoneo',difetti:['Percorso ostruito']}),/anomalia/);
assert.throws(()=>A.check({...base,tipo:'CARRELLO',oggetto:'C99'}),/non presente/);
let hand=A.handover({data:'2027-01-04',turno:'mattino',autore:'Sara',
                    ricevente:'Marco',note:'Scaffale 01-01-1 sovraccarico: zona interdetta'});
assert.equal(hand.stato,'consegnato');
assert.equal(original.wm.sicurezza.handover.length,1);
assert.equal(saveCount,3);
assert.throws(()=>A.handover({data:'2027-01-04',turno:'mattino',autore:'Sara',
                              ricevente:'Sara',note:'Anomalia'}),/diverso/);
assert.throws(()=>A.handover({data:'2027-01-04',turno:'mattino',autore:'Sara',
                              ricevente:'Luca',note:'Ritrasmissione'}),/già registrato/);
assert.equal(saveCount,3);
assert.equal(original.wm.quant.length,0);
assert.equal(original.wm.compiti.length,0);
console.log('PASS warehouse safety: safe/unsafe, portata, deduplication, handover, no stock movements.');
