/* Warehouse 5.0 — opt-in forms for safety and EPAL, hidden in normal ERP screens.
 * Only loaded on ?w5_lab=safety or ?w5_lab=epal. Data persist via ERP N().salva.
 */
(function(){
'use strict';
function elt(tag,props,children){
  var e=document.createElement(tag);
  Object.entries(props||{}).forEach(([k,v])=>{if(k==='text')e.textContent=v;
    else if(k==='className')e.className=v;else e.setAttribute(k,v);});
  (children||[]).forEach(x=>e.appendChild(typeof x==='string'?document.createTextNode(x):x));return e;
}
function field(key,label,type,opts){
  var sel=type==='select'?elt('select',{name:key,required:'required'},
    (opts||[]).map(x=>elt('option',{value:x[0],text:x[1]}))):
    type==='textarea'?elt('textarea',{name:key,required:'required',rows:'2'}):
    elt('input',{name:key,type:type||'text',required:'required'});
  if(type==='date')sel.value='2027-01-04';
  return elt('label',{className:'w5-field'},[elt('span',{text:label}),sel]);
}
function form(config,action){
  var f=elt('form',{className:'w5-form','data-action':action});
  config.forEach(p=>f.appendChild(field(...p)));
  f.appendChild(elt('button',{type:'submit',text:'Registra nel sistema ERP'}));
  return f;
}
var root=document.getElementById('w5-ops');
if(!root)return;
var kind=root.dataset.kind;
var sections;
if(kind==='safety'){
 sections=[
  ['Controllo preoperativo', 'check',[
   ['tipo','Tipo controllo','select',[['DPI','DPI'],['CARRELLO','Carrello'],['PORTATA','Portata scaffalatura'],['PEDONI','Separazione pedoni/carrelli']]],
   ['data','Data','date'],['turno','Turno','text'],['oggetto','Zona / ubicazione / carrello','text'],
   ['operatore','Operatore','text'],['esito','Esito','select',[['idoneo','Idoneo'],['non_idoneo','Non idoneo']]],
   ['caricoKg','Carico in kg (solo PORTATA)','number'],['portataKg','Portata in kg (solo PORTATA)','number'],
   ['dettagli','Cosa hai controllato','textarea'],['difetti','Anomalie riscontrate (una per riga se NON idoneo)','textarea']
  ]],
  ['Passaggio consegne','handover',[
   ['data','Data','date'],['turno','Turno','text'],['autore','Operatore uscente','text'],
   ['ricevente','Responsabile entrante','text'],['note','Anomalie e attività aperte','textarea']
  ]]
 ];
} else if(kind==='epal'){
 sections=[
  ['EPAL usciti col viaggio','uscita',[
   ['vettore','Codice vettore (V10, V20, V00)','text'],['trasporto','Numero viaggio/trasporto','text'],
   ['ddt','Numero DDT','text'],['qta','Numero bancali EPAL','number'],['data','Data','date'],
   ['rif','Riferimento univoco interscambio','text']
  ]],
  ['EPAL rientrati','rientro',[
   ['vettore','Vettore','text'],['qta','Bancali rientrati','number'],['data','Data','date'],
   ['rif','Numero documento rientro','text']
  ]],
  ['Conferma saldo','confermaSaldo',[
   ['vettore','Vettore','text'],['data','Data','date'],['verificatore','Responsabile','text']
  ]],
  ['Contesta una differenza','contestazione',[
   ['vettore','Vettore','text'],['qta','Bancali contestati','number'],['data','Data','date'],
   ['rif','Numero pratica contestazione','text'],['motivo','Motivazione','textarea']
  ]]
 ];
} else if(kind==='international'){
 sections=[
  ['CMR — lettera di vettura internazionale (bozza didattica)','cmr',[
    ['numero','Numero univoco CMR','text'],['data','Data','date'],
    ['trasporto','Numero trasporto ERP','text'],['ddt','Numero DDT','text'],
    ['mittente','Mittente','text'],['destinatario','Destinatario','text'],
    ['vettore','Codice vettore (V10, V20, V00)','text'],
    ['paeseOrigine','Paese partenza (es. IT)','text'],['paeseDestinazione','Paese destinazione (es. FR)','text'],
    ['colli','Numero colli','number'],['massaKg','Massa lorda in kg (intera)','number'],
    ['descrizioneMerce','Descrizione merce','textarea']
  ]],
  ['ADR — verifica documentale ed escalation','adr',[
    ['rif','Numero trasporto ERP','text'],['data','Data','date'],
    ['categoria','Classificazione merce (MERCE_ORDINARIA oppure classe pertinente)','text'],
    ['esito','Esito preliminare','select',[['da_valutare','Da valutare'],['richiede_specialista','Invia a specialista'],['non_applicabile','ADR non applicabile (solo ordinaria)']]],
    ['responsabile','Nome verificatore','text'],['motivo','Motivazione e fonte','textarea']
  ]]
 ];
} else return;
root.appendChild(elt('h2',{text:kind==='safety'?'Sicurezza operativa 5.0':kind==='epal'?'Interscambio bancali EPAL':'Spedizioni estere: CMR e ADR'}));
root.appendChild(elt('p',{text:'Ambiente didattico: la registrazione è salvata nello stato ERP dell’allieva. Verifica prima di confermare; non inventare eventi. La sicurezza simulata non sostituisce le abilitazioni.'}));
var status=elt('p',{role:'status','aria-live':'polite',className:'w5-status',text:'Scegli una scheda e registra un evento verificabile.'});
root.appendChild(status);
sections.forEach(([heading,action,fields])=>{
 var card=elt('section',{className:'w5-operation'},[
   elt('h3',{text:heading}),form(fields,action)
 ]);
 // Numeric fields only required when checking rack portata.
 var q=card.querySelector('[name="caricoKg"]'),p=card.querySelector('[name="portataKg"]');
 if(q&&p){
   q.required=false;p.required=false;
   var type=card.querySelector('[name="tipo"]');
   function adapt(){q.required=p.required=type.value==='PORTATA';
      q.closest('label').hidden=p.closest('label').hidden=type.value!=='PORTATA';}
   type.addEventListener('change',adapt);adapt();
 }
 var dif=card.querySelector('[name="difetti"]');
 if(dif)dif.required=false;
 root.appendChild(card);
});
root.addEventListener('submit',function(evt){
 var target=evt.target;if(!(target instanceof HTMLFormElement))return;
 evt.preventDefault();
 var action=target.dataset.action,raw=Object.fromEntries(new FormData(target).entries());
 try{
  var api=kind==='safety'?window.W5_SAFETY:kind==='epal'?window.W5_EPAL:window.W5_INTERNATIONAL;
  if(!api||typeof api[action]!=='function')throw Error('Il modulo ERP non è stato caricato.');
  if(action==='check')raw.difetti=(raw.difetti||'').split('\n').map(s=>s.trim()).filter(Boolean);
  var output=api[action](raw);
  status.textContent='REGISTRATO: '+JSON.stringify(output);
  status.className='w5-status w5-ok';
  showBalances();
 }catch(e){status.textContent='OPERAZIONE NON REGISTRATA: '+e.message;status.className='w5-status w5-error';}
});
var overview=elt('section',{className:'w5-operation'});root.appendChild(overview);
function showBalances(){
 overview.replaceChildren();
 if(kind==='safety'){
  try{
   var d=window.W5_SAFETY.status();
   overview.appendChild(elt('h3',{text:'Registro sicurezza'}));
   overview.appendChild(elt('p',{text:(d.checklist||[]).length+' controlli, '+(d.handover||[]).length+' passaggi consegne.'}));
  }catch(e){overview.appendChild(elt('p',{text:'Attiva WMS per consultare i registri.'}));}
 } else if(kind==='international'){
  try{var data=window.W5_INTERNATIONAL.report();overview.appendChild(elt('h3',{text:'Registro internazionale'}));overview.appendChild(elt('p',{text:data.cmr.length+' CMR didattici; '+data.adr.length+' verifiche ADR preliminari.'}));}
  catch(e){overview.appendChild(elt('p',{text:'Documenti non disponibili: '+e.message}));}
 } else {
  overview.appendChild(elt('h3',{text:'Saldo EPAL per vettore'}));
  ['V10','V20','V00'].forEach(v=>{
    try{var s=window.W5_EPAL.saldo(v);
      overview.appendChild(elt('p',{text:v+': usciti '+s.usciti+', rientrati '+s.rientrati+', ancora da rendere '+s.daRientrare}));}
    catch(e){overview.appendChild(elt('p',{text:'Controllo saldo non disponibile: '+e.message}));}
  });
 }
}
showBalances();
})();
