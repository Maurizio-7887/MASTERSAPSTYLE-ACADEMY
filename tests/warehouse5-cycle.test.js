/* node tests/warehouse5-cycle.test.js
 * Regression suite with actual shape of IV4 inventory documents. No production data.
 */
'use strict';
const assert=require('node:assert/strict');
let saveCount=0,postCount=0;
const state={wm:{attivo:'2027-01-04',inventari:[],quant:[],ubicazioni:{
  '01-01-1':{tipo:'001',cap:1,blocco:''},DIFF:{tipo:'999',cap:0,blocco:''}}},
  giacenze:{'TR-STD':50},movimenti:[]};
globalThis.SD4={N:{S:state,salva(){saveCount++}}};
globalThis.IV4={
 FREQ:{A:12,B:4,C:1},
 abc(){return {righe:[{mat:'TR-STD',classe:'A',valore:1600}]};},
 crea(i){if(i.tipo!=='rotazione')throw Error('wrong inventory type');
   const doc={numero:'INV-001',tipo:i.tipo,selezione:i.selezione,data:i.data,stato:'creato',
    righe:[{ubic:'01-01-1',mat:'TR-STD',udc:'PALLET-1',libro:50,conta1:null,conta2:null,riconta:false}]};
   state.wm.inventari.push(doc);},
 attiva(i){const d=state.wm.inventari[0];assert.equal(d.stato,'creato');d.stato='attivo';d.attivato=i.data;state.wm.ubicazioni['01-01-1'].blocco='inventario '+d.numero;},
 conta(i){const d=state.wm.inventari[0];
   if(d.stato==='attivo'){d.righe[0].conta1=Number(i.r0);d.righe[0].riconta=Math.abs(Number(i.r0)-50)>0;
    d.contatore=i.contatore;d.dataConta1=i.data;d.stato=d.righe[0].riconta?'riconta':'contato';}
   else if(d.stato==='riconta'){d.righe[0].conta2=Number(i.r0);d.contatore2=i.contatore;d.dataConta2=i.data;d.stato='contato';}
   else throw Error('bad state');},
 finale(r){return r.conta2==null?r.conta1:r.conta2;},
 chiudi(i){let d=state.wm.inventari[0];assert.equal(d.stato,'contato');
   d.chiuso=i.data;d.stato='chiuso';d.valoreDiff=-20;
   state.wm.ubicazioni['01-01-1'].blocco='';
   state.wm.quant.push({id:'DIFF-1',ubic:'DIFF',inventario:d.numero,qta:1,mat:'TR-STD'});},
 registra(){postCount++;state.wm.quant.find(x=>x.ubic==='DIFF').qta=0;
   state.movimenti.push({tipo:'711',mat:'TR-STD',qta:-1});
   return [{numero:'FI-123'}];}
};
require('../app/blueprints/erp_inventario/static/w5-cycle-governance.js');
const C=globalThis.W5_CYCLE;
const preview=C.preview({classe:'A',data:'2027-01-10',addetto:'Responsabile 1'});
assert.equal(preview.frequenzaAnnua,12);
assert.equal(preview.necessitaConteggio,true);
assert.equal(C.create({classe:'A',data:'2027-01-10',addetto:'Responsabile 1'}).numero,'INV-001');
assert.equal(C.status('INV-001').stato,'creato');
assert.throws(()=>C.create({classe:'A',data:'2027-01-10',addetto:'Responsabile 1'}),/già/);
assert.equal(C.activate({numero:'INV-001',data:'2027-01-10',operatore:'Sara'}).stato,'attivo');
assert.throws(()=>C.approve({numero:'INV-001',data:'2027-01-10',approvatore:'Marco',motivo:'Differenza approvata'}),/Completa prima/);
C.count({numero:'INV-001',data:'2027-01-10',contatore:'Sara',r0:49});
assert.equal(C.status('INV-001').stato,'riconta');
assert.throws(()=>C.count({numero:'INV-001',data:'2027-01-10',contatore:'Sara',r0:49}),/diversa/);
C.count({numero:'INV-001',data:'2027-01-11',contatore:'Luca',r0:49});
assert.equal(C.status('INV-001').stato,'contato');
assert.throws(()=>C.approve({numero:'INV-001',data:'2027-01-11',approvatore:'Luca',
  motivo:'Ho verificato la differenza'}),/diverso/);
assert.throws(()=>C.close({numero:'INV-001',data:'2027-01-11',operatore:'Sara'}),/approvazione/);
const a=C.approve({numero:'INV-001',data:'2027-01-11',approvatore:'Marco',
  motivo:'Analizzato scostamento e tracciabilità fisica'}).approvazione;
assert.equal(a.conDifferenza,1);
assert.equal(C.status('INV-001').approved.approvatore,'Marco');
assert.equal(C.close({numero:'INV-001',data:'2027-01-11',operatore:'Sara'}).stato,'chiuso');
state.wm.quant.push({id:'OTHER',ubic:'DIFF',inventario:'OLD-999',mat:'TR-STD',qta:-3});
assert.throws(()=>C.post({numero:'INV-001',data:'2027-01-12',operatore:'Marco'}),/altri documenti/);
assert.equal(postCount,0,'must not record foreign inventory differences');
state.wm.quant.pop();
assert.equal(C.post({numero:'INV-001',data:'2027-01-12',operatore:'Marco'}).documenti[0],'FI-123');
assert.equal(postCount,1);
assert.throws(()=>C.post({numero:'INV-001',data:'2027-01-12',operatore:'Marco'}),/già registrato/);
assert.equal(postCount,1);
assert.equal(state.wm.cycleAudit.filter(x=>x.documento==='INV-001').length,7);
assert.equal(state.giacenze['TR-STD'],50,'only IV4 can write to stock, wrapper never invents stock');
assert.ok(saveCount>=7);
console.log('PASS cycle inventory: schedule, independent count, approval, LI20/LI21, foreign DIFF isolation, audit');
