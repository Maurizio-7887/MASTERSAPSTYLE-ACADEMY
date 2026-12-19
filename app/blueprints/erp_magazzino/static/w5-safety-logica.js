/* Warehouse 5.0 — operational safety checks on the existing ERP WMS state.
 * Each checklist is a training record, NOT an equipment license or official H&S
 * certification. Unsafe checks cannot be marked "idoneo". Historic movements
 * are never silently re-written, deleted, simulated or reversed.
 */
(function(root){
 'use strict';
 var KINDS={DPI:'Dispositivi di protezione individuale',
   CARRELLO:'Preuso carrello elevatore',
   PORTATA:'Portata scaffalatura',PEDONI:'Separazione pedoni/carrelli'};
 function engine(){if(!root.SD4||!root.SD4.N)throw Error('Sistema ERP non disponibile');return root.SD4.N;}
 function S(){return engine().S;}
 function txt(s,n,max){s=String(s==null?'':s).trim();if(!s||s.length>(max||150))throw Error(n+': campo obbligatorio');return s;}
 function validDate(v){var d=txt(v,'Data');if(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d+'T00:00:00Z'))||
      new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d)throw Error('Data non valida: YYYY-MM-DD');return d;}
 function reg(){var s=S();if(!s.wm||!s.wm.attivo)throw Error('Attiva prima il WMS');return s.wm.sicurezza||{checklist:[],handover:[]};}
 function commit(fn){
   var s=S(),snapshot=JSON.parse(JSON.stringify(s));
   try{var r=fn();engine().salva();return r;}
   catch(e){Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,snapshot);throw e;}
 }
 function ledger(){
   var w=S().wm;
   if(!w||!w.attivo)throw Error('WMS non attivo');
   if(!w.sicurezza)w.sicurezza={checklist:[],handover:[]};
   return w.sicurezza;
 }
 function check(i){
   var tipo=txt(i.tipo,'Tipo'),data=validDate(i.data),turno=txt(i.turno,'Turno',40),
       responsabile=txt(i.operatore,'Operatore',90),esito=txt(i.esito,'Esito',40),
       dettagli=txt(i.dettagli,'Controlli osservati',600),oggetto=txt(i.oggetto,'Oggetto o zona',100);
   if(!Object.hasOwn(KINDS,tipo))throw Error('Tipo check non previsto');
   if(!['idoneo','non_idoneo'].includes(esito))throw Error('Esito non valido');
   if(tipo==='CARRELLO'){
     var ids=Object.keys(((S().wm||{}).carrelli)||{C01:true,C02:true,C03:true});
     if(!ids.includes(oggetto))throw Error('Carrello non presente nel registro didattico');
   }
   if(tipo==='PORTATA'){
     var ubic=(S().wm||{}).ubicazioni||{};
     if(!Object.hasOwn(ubic,oggetto))throw Error('Ubicazione non censita nel WMS');
     var kg=Number(i.caricoKg),lim=Number(i.portataKg);
     if(!Number.isFinite(kg)||kg<0||!Number.isFinite(lim)||lim<=0)throw Error('Peso e portata numerici obbligatori');
     if(kg>lim&&esito==='idoneo')throw Error('Una scaffalatura sovraccarica NON può avere esito idoneo');
   }
   var difetti=Array.isArray(i.difetti)?i.difetti.map(x=>txt(x,'Difetto',150)):[];
   if(difetti.length>15)throw Error('Troppi difetti');
   if(esito==='idoneo'&&difetti.length)throw Error('Elimina l’anomalia in modo documentato prima di dichiarare idoneità');
   if(esito==='non_idoneo'&&!difetti.length)throw Error('Descrivi almeno una non conformità');
   return commit(function(){
     var r=ledger(),list=r.checklist||[];
     if(list.some(x=>x.tipo===tipo&&x.data===data&&x.turno===turno&&x.oggetto===oggetto))
       throw Error('Check già registrato per tipo, oggetto e turno: correggi mediante nuova verifica autorizzata');
     var rec={id:'SAFE-'+String(list.length+1).padStart(6,'0'),
       tipo:tipo,data:data,turno:turno,oggetto:oggetto,operatore:responsabile,
       esito:esito,dettagli:dettagli,difetti:difetti,bloccante:esito==='non_idoneo'};
     if(tipo==='PORTATA'){rec.caricoKg=Number(i.caricoKg);rec.portataKg=Number(i.portataKg);}
     list.push(rec);r.checklist=list;
     return rec;
   });
 }
 function eligible(tipo,oggetto,data,turno){
   var checks=(reg().checklist||[]).filter(x=>x.tipo===tipo&&x.oggetto===oggetto&&x.data===data&&x.turno===turno);
   if(!checks.length)return {ok:false,why:'Check preuso mancante'};
   var rec=checks[checks.length-1];
   return {ok:rec.esito==='idoneo',why:rec.esito==='idoneo'?'Check didattico idoneo':'Non conformità aperta',id:rec.id};
 }
 function handover(i){
   var data=validDate(i.data),turno=txt(i.turno,'Turno',40),
       ricevente=txt(i.ricevente,'Responsabile ricevente',90),
       autore=txt(i.autore,'Autore',90),note=txt(i.note,'Anomalie e attività in corso',800);
   if(autore===ricevente)throw Error('Il passaggio di consegne richiede un ricevente diverso dall’autore');
   return commit(function(){
     var r=ledger();
     if((r.handover||[]).some(x=>x.data===data&&x.turno===turno&&x.autore===autore))
       throw Error('Passaggio consegne già registrato per il turno');
     var record={id:'HAND-'+String((r.handover||[]).length+1).padStart(6,'0'),
       data:data,turno:turno,autore:autore,ricevente:ricevente,note:note,stato:'consegnato'};
     (r.handover=r.handover||[]).push(record);
     return record;
   });
 }
 root.W5_SAFETY=Object.freeze({kinds:KINDS,check:check,eligible:eligible,handover:handover,
   status:function(){return reg();}});
})(typeof window==='undefined'?globalThis:window);
