/* Collegamenti per i passi effettivi: nessuna mutazione della guida. */
(function(root){
 'use strict';
 var E=root.MSA_ESERCIZIO;
 if(!E||E.codice!=='magazziniere-5-v2')return;
 var pairs=[
  {data:'13/01/2027',id:'w5v2-rep03',nome:'robot',label:'Robot WMS'},
  {data:'13/01/2027',test:/^(Slotting:|RF: conferma i trasferimenti dello slotting)/,nome:'asrs',label:'AS/RS'},
  {data:'14/01/2027',test:/^(Stampa la lista di prelievo|RF: preleva i 6 pallet)/,nome:'picking',label:'Smart Picking'},
  {data:'15/01/2027',id:'w5v2-pod01',nome:'yard',label:'Yard Management'},
  {data:'15/01/2027',test:/^RF Carico:/,nome:'yard',label:'Yard Management'},
  // Il passo del 22 contiene l'imballo con data 21: Vision va aperto dopo
  // l'imballo e prima del carico, senza cambiare la data del passo.
  {data:'22/01/2027',id:'w5v2-cross03',giorno:'2027-01-21',nome:'vision',label:'Vision Control'},
  {data:'22/01/2027',id:'w5v2-cross03',nome:'yard',label:'Yard Management'},
  {data:'21/01/2027',id:'w5v2-cyc02',nome:'drone',label:'Drone WMS'},
  {data:'27/01/2027',test:/^(Attiva l’inventario|RF Inventario:|LI14:)/,nome:'drone',label:'Drone WMS'}
 ];
 function render(p,escape){
  var found=pairs.filter(i=>p&&p.data===i.data&&(i.id?p.id===i.id:i.test.test(String(p.titolo||''))));
  if(!found.length)return '';
  var cfg=root.MSA_GUIDA||{},v=cfg.versione==='completo'?'completo':'vuoto';
  return '<div class="w5-consulenti-link" aria-label="Consulenza del giorno">'+found.map(function(entry){
   var day=entry.giorno||entry.data.split('/').reverse().join('-');
   var url='/'+v+'/magazzino-5-0/'+entry.nome+'?contesto=1&data='+day;
   return '<a href="'+escape(url)+'" target="_blank" rel="noopener" style="display:inline-block;margin:4px;padding:9px 13px;border-radius:7px;background:#1a6585;color:#fff;text-decoration:none">Chiedi al consulente · '+entry.label+'</a>';
  }).join('')+'</div>';
 }
 root.MSA_V2_CONSULENTI={render:render};
})(typeof window==='undefined'?globalThis:window);
