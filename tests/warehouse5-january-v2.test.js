/* node tests/warehouse5-january-v2.test.js
 * No real ERP database, no network, no browser necessary.
 */
'use strict';
const assert=require('node:assert/strict');
require('../app/blueprints/guida/static/esercizi/magazziniere-5-v2-operazioni.js');
const api=globalThis.MSA_WAREHOUSE_JAN_V2;
assert.ok(api, 'v2 module not loaded');
assert.equal(api.version,'w5-january-v2-draft');
assert.equal(api.readyForActivation,false,'unfinished v2 must not self-activate');
assert.equal(api.steps.length,44);
assert.equal(new Set(api.steps.map(s=>s.id)).size,44);
assert.ok(api.verifiedNow>=20,'at least 20 real-state checks');
assert.equal(api.missing.length,0,'nessun passo resta bloccato: i motori del blocco 3 sono collegati');
assert.equal(api.validation('w5v2-ret04',{S:{}}),false);
assert.ok(api.steps.every(s=>typeof s.fatto==='function' && s.cpmVerificato && s.verificaReale));
assert.ok(api.steps.every(s=>s.dove && s.dove.ep && s.campi && s.campi.length>=2));
const e=S=>({S});
function good(id,S){assert.equal(api.validation('w5v2-'+id,e(S)),true,id+' should be verified from persisted ERP data')}
function bad(id,S){assert.equal(api.validation('w5v2-'+id,e(S)),false,id+' must not complete on invalid state')}
good('qm01',{qm:{operativi:{FERRO:{origine:'01'}}}});
bad('qm01',{qm:{operativi:{FERRO:{origine:'04'}}}});
const q={numero:'010000001',operativo:true,origine:'01',doc:'100-001',piano:[],risultati:{valori:[{cod:'PESO'}]},decisione:{codice:'RP',rifiutata:4},missioni:[]};
const qa={qm:{lotti:[q]},movimenti:[{tipo:'101',qm:q.numero}]};
good('qm02',qa);good('qm03',qa);good('qm04',qa);
bad('qm04',{qm:{lotti:[{...q,decisione:null}]}});
const rf={ordine:'4500',documento:'5001',lotto:'L-1',motivo:'Danneggiato',stato:'spedito',
          riferimento:'RF-1',ddt:'DDT-1',docUscita:'5002',movimento:'122',compiti:['T1']};
const returns={resiFornitore:[rf],movimenti:[{tipo:'122',rif:'RF-1'}],wm:{compiti:[{numero:'T1',stato:'confermato'}]}};
['ret01','ret02','ret03','ret04'].forEach(id=>good(id,returns));
bad('ret04',{...returns,movimenti:[]});
// Fase 2: fefo01–04 = richiamo della colata di Dicembre
const rec={id:'REC-0001',data:'2027-01-22',stato:'aperto',motivo:'certificato errato',radici:[{mat:'FERRO',lotto:'COL-1206'}],risposte:{}};
good('fefo01',{tracciabilita:{richiami:[rec]}});
bad('fefo01',{tracciabilita:{richiami:[{...rec,data:'2026-12-20'}]}});
bad('fefo02',{tracciabilita:{richiami:[rec]}});
const r1={...rec,risposte:{'8001':{esito:'contattato'}}},r2={...rec,risposte:{'8001':{esito:'contattato'},'8002':{esito:'confermato'}}};
good('fefo02',{tracciabilita:{richiami:[r1]}});bad('fefo03',{tracciabilita:{richiami:[r1]}});
good('fefo03',{tracciabilita:{richiami:[r2]}});bad('fefo04',{tracciabilita:{richiami:[r2]}});
good('fefo04',{tracciabilita:{richiami:[{...rec,risposte:{'8001':{esito:'confermato'},'8002':{esito:'confermato'}}}]}});
good('safe04',{wm:{sicurezza:{checklist:[{tipo:'CARRELLO',data:'2027-01-13',esito:'non_idoneo',difetti:['forca piegata']}]}}});
bad('safe04',{wm:{sicurezza:{checklist:[{tipo:'CARRELLO',data:'2027-01-13',esito:'idoneo',difetti:[]}]}}});
const podS={sped:{trasporti:[{data:'2027-01-15',tms:{fermate:[{pod:[{ddt:'1',esito:'consegnata',consegna:'8001',ts:'2027-01-15T16:50'}]}]}}]},
  fatture:[{numero:'9001',consegna:'8001'}]};
good('pod04',{...podS,ordini:[{tipo:'RE',data:'2027-01-18',fattura:'9001'}]});
bad('pod04',{...podS,ordini:[{tipo:'RE',data:'2027-01-18',fattura:'9999'}]});
good('sub01',{acquisti:[{categoria:'L',numero:'4500',fornitore:'F001',materiale:'HALB',data:'2027-01-11'}]});
good('sub02',{acquisti:[{categoria:'L',numero:'4500',fornitore:'F001',materiale:'HALB',data:'2027-01-11'}],
              movimenti:[{tipo:'541',rif:'4500'}]});
bad('sub02',{acquisti:[{categoria:'L',numero:'4500',fornitore:'F001',materiale:'HALB'}],movimenti:[]});
good('pod03',{sped:{trasporti:[{tms:{fermate:[{pod:[{ddt:'DDT-1',esito:'consegnata',consegna:'8001',ts:'2027-01-15T16:50'}]}]}}]}});
bad('pod03',{sped:{trasporti:[{tms:{fermate:[{pod:[]} ]}}]}});
good('cross02',{wm:{compiti:[{tipo:'PICK',stato:'confermato',crossDock:true,da:'GR-ZONE',a:'GI-ZONE',creato:'2027-01-21'}]}});
bad('cross02',{wm:{compiti:[{tipo:'PICK',stato:'aperto',crossDock:true,da:'GR-ZONE',a:'GI-ZONE'}]}});
const unsupported=api.steps.filter(s=>s.integrazioneMancante);
unsupported.forEach(s=>{
  assert.equal(s.fatto(e({sped:{scambioPallet:[{tipo:'uscita',qta:20,vettore:'V1'}]}})),false,
               s.id+' must be locked pending integrated adapter');
});
const c={numero:'INV-001',tipo:'rotazione',selezione:'A',stato:'creato',data:'2027-01-21',
  w5Cycle:{planner:'Marco',approved:null,posted:null},
  righe:[{riconta:false,conta1:null,conta2:null,libro:50}]};
good('cyc01',{wm:{inventari:[c]}});
bad('cyc02',{wm:{inventari:[c]}});
const count={...c,stato:'contato',contatore:'Sara',contatore2:'Luca',
  righe:[{riconta:true,conta1:49,conta2:49,contatore1:'Sara',contatore2:'Luca',libro:50}]};
good('cyc02',{wm:{inventari:[count]}});
bad('cyc03',{wm:{inventari:[count]}});
good('cyc03',{wm:{inventari:[{...count,stato:'chiuso',
  w5Cycle:{planner:'Marco',approved:{approvatore:'Anna'},
           posted:{documenti:['FI-123']}}}]}});
console.log('PASS: 44 Jan v2 steps, no false completions, 20+ ERP validators, unsupported functions locked.');
