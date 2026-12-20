/* Solo collegamenti consultivi: non modifica data, testi, numero, "fatto" o prove.
 * Caricato dopo il compositore Gennaio V2.
 */
(function(root){
 'use strict';
 var E=root.MSA_ESERCIZIO;
 if(!E||E.codice!=='magazziniere-5-v2')return;
 var pairs=[
  {data:'13/01/2027',test:/reintegr|reintegro/i,nome:'robot'},
  {data:'13/01/2027',test:/slotting|ubicazion/i,nome:'asrs'},
  {data:'14/01/2027',test:/ondat|preliev/i,nome:'picking'},
  {data:'15/01/2027',test:/trasport|camion|baia|viaggio/i,nome:'yard'},
  {data:'22/01/2027',test:/trasport|camion|baia|viaggio/i,nome:'yard'},
  {data:'21/01/2027',test:/coll|imball|SSCC/i,nome:'vision'},
  {data:'21/01/2027',test:/inventario|conta.*rotazion|conta.*ciclic/i,nome:'drone'},
  {data:'27/01/2027',test:/inventario|conta/i,nome:'drone'}
 ];
 function render(p,escape){
  var descrizione=String((p&&p.titolo)||'')+' '+String((p&&p.g)||'');
  var found=pairs.filter(function(i){return p&&p.data===i.data&&i.test.test(descrizione);});
  if(!found.length)return '';
  var cfg=root.MSA_GUIDA||{},v=cfg.versione==='completo'?'completo':'vuoto';
  var links=[],used=new Set();
  found.forEach(function(entry){
   var day=entry.data.split('/').reverse().join('-'),key=entry.nome+'-'+day;
   if(used.has(key))return;used.add(key);
   var url='/'+v+'/magazzino-5-0/'+entry.nome+'?contesto=1&data='+day;
   links.push('<a href="'+escape(url)+'" target="_blank" rel="noopener" '+
     'style="display:inline-block;margin:4px;padding:9px 13px;border-radius:7px;background:#1a6585;color:#fff;text-decoration:none">🧭 Chiedi al consulente</a>');
  });
  return links.length?'<div class="w5-consulenti-link" aria-label="Consulenza del giorno">'+links.join('')+'</div>':'';
 }
 root.MSA_V2_CONSULENTI={render:render};
})(typeof window==='undefined'?globalThis:window);
