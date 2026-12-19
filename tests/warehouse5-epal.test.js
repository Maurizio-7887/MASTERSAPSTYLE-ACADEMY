/* Fully isolated EPAL ledger regression suite. */
'use strict';
const assert=require('node:assert/strict');
const state={
  sped:{trasporti:[{numero:'7000001',vettore:'V10',consegne:['80001'],data:'2027-01-21'}]},
  consegne:[{numero:'80001',ddt:'DDT-9001'}]
};
let saves=0;
globalThis.SD4={N:{S:state,salva(){saves++;}}};
globalThis.SP4={VETTORI:{V10:'Vettore Toscano',V20:'Vettore Emilia'}};
require('../app/blueprints/erp_spedizione/static/epal-logica.js');
const E=globalThis.W5_EPAL;
assert.ok(E);
let out=E.uscita({vettore:'V10',trasporto:'7000001',ddt:'DDT-9001',
                 qta:12,data:'2027-01-21',rif:'SC-001'});
assert.equal(out.saldo.usciti,12);
assert.equal(out.saldo.daRientrare,12);
assert.equal(state.sped.scambioPallet.length,1);
assert.equal(saves,1);
assert.throws(()=>E.uscita({vettore:'V10',trasporto:'7000001',ddt:'DDT-9001',
                           qta:12,data:'2027-01-21',rif:'SC-001'}),/già utilizzato/);
assert.throws(()=>E.uscita({vettore:'V10',trasporto:'7000001',ddt:'WRONG',
                           qta:1,data:'2027-01-21',rif:'SC-002'}),/DDT/);
assert.throws(()=>E.rientro({vettore:'V10',qta:13,
                            data:'2027-01-22',rif:'RET-001'}),/superiori/);
assert.throws(()=>E.rientro({vettore:'V10',qta:1,
                            data:'2027-19-88',rif:'RET-001'}),/Data/);
out=E.rientro({vettore:'V10',qta:7,data:'2027-01-22',rif:'RET-001'});
assert.equal(out.saldo.daRientrare,5);
const bal=E.confermaSaldo({vettore:'V10',data:'2027-01-22',verificatore:'Responsabile 02'});
assert.equal(bal.usciti,12);
assert.equal(bal.rientrati,7);
assert.equal(bal.daRientrare,5);
assert.ok(state.sped.saldoPallet[0].confermato);
const contest=E.contestazione({vettore:'V10',data:'2027-01-23',
                               qta:5,rif:'EPAL-DIFF-001',
                               motivo:'Il vettore non riconosce 5 bancali restituiti'});
assert.equal(contest.stato,'aperta');
assert.equal(state.sped.contestazioniPallet.length,1);
assert.equal(saves,4);
assert.throws(()=>E.contestazione({vettore:'V10',data:'2027-01-23',qta:6,
                      rif:'EPAL-DIFF-002',motivo:'Disallineamento'}),/Non puoi contestare/);
assert.equal(state.sped.contestazioniPallet.length,1);
assert.ok(!state.giacenze,'EPAL does not change commercial merchandise stock');
console.log('PASS EPAL: carrier+DDT linked out, returns, audit, balance, dispute, duplicates, rollback.');
