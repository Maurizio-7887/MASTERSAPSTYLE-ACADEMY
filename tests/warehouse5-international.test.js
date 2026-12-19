/* node tests/warehouse5-international.test.js */
'use strict';
const assert=require('node:assert/strict');
let saves=0;
const S={sped:{trasporti:[{numero:'70001',vettore:'V10',consegne:['80001']}]},
         consegne:[{numero:'80001',ddt:'DDT-001',cliente:'C200'}]};
globalThis.SD4={N:{S,salva(){saves++;}}};
require('../app/blueprints/erp_spedizione/static/w5-international-logica.js');
const I=globalThis.W5_INTERNATIONAL;
let input={numero:'CMR-001',data:'2027-01-21',trasporto:'70001',ddt:'DDT-001',
           mittente:'Ferro & Transenne',destinatario:'Società Francese',vettore:'V10',
           paeseOrigine:'IT',paeseDestinazione:'FR',colli:12,massaKg:900,
           descrizioneMerce:'Transenne acciaio'};
assert.equal(I.cmr(input).stato,'bozza_didattica');
assert.equal(S.sped.cmr[0].firmato,false);
assert.equal(saves,1);
assert.throws(()=>I.cmr(input),/già esistente/);
assert.throws(()=>I.cmr({...input,numero:'CMR-002',ddt:'FAKE'}),/DDT/);
assert.throws(()=>I.cmr({...input,numero:'CMR-002',paeseDestinazione:'IT'}),/Paesi diversi/);
assert.equal(saves,1);
assert.equal(I.adr({rif:'70001',data:'2027-01-21',responsabile:'Marco',
                    esito:'non_applicabile',categoria:'MERCE_ORDINARIA',
                    motivo:'Solo transenne comuni senza classificazione ADR'}).esito,
                    'non_applicabile');
assert.equal(saves,2);
assert.throws(()=>I.adr({rif:'70001',data:'2027-01-22',responsabile:'Marco',
                         esito:'non_applicabile',categoria:'UN1203',
                         motivo:'Contraddizione'}),/classificazione ordinaria/);
assert.throws(()=>I.adr({rif:'70001',data:'2027-01-22',responsabile:'Marco',
                         esito:'autorizzato',categoria:'UN1203',
                         motivo:'Nessuna licenza'}),/Esito non valido/);
const report=I.report();
assert.equal(report.cmr.length,1);
assert.equal(report.adr.length,1);
assert.equal(report.adr[0].autorizzazioneTrasporto,false);
assert.equal(S.consegne.length,1);
assert.equal(S.sped.trasporti.length,1);
console.log('PASS CMR/ADR: ERP DDT linkage, draft-only, validation, escalation, no cargo mutations');
