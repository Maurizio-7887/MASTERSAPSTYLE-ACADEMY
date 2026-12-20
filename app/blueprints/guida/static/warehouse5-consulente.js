/* Consulenza online. Nessuna simulazione dimostrativa né scrittura ERP. */
(function(root){
 'use strict';
 var cfg=root.W5_CONSULENTE, box=root.document.getElementById('w5-consulente');
 if(!cfg||!box)return;
 var giorno=new URLSearchParams(root.location.search).get('data')||'';
 var endpoint='/api/warehouse5/consulente/'+encodeURIComponent(cfg.nome)+'/';
 var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));};
 var labels={id:'Riferimento',materiale:'Materiale',origine:'Ubicazione di partenza',destinazione:'Ubicazione di destinazione',quantita:'Quantità',ubicazione:'Ubicazione attuale',ubicazione_consigliata:'Destinazione da verificare',pallet:'Unità di carico',consegna:'Consegna',ondata:'Ondata',baia:'Baia',vettore:'Vettore',consegne:'Consegne',ora:'Partenza TMS',inizio:'Inizio baia',fine:'Fine baia',veicolo:'Veicolo',pezzi:'Pezzi',peso_lordo:'Peso lordo (kg)',documento:'Documento',sequenza:'Ordine di prelievo',modalita:'Tipo di analisi',mezzo:'Mezzo consigliato (verificare preuso)',mezzi_fermi:'Mezzi con anomalia registrata',peso_carico:'Peso unità di carico (kg)'};
 var fields={
  robot:[['origine','Ubicazione di partenza'],['destinazione','Ubicazione di destinazione'],['quantita','Pezzi da trasferire','number'],['mezzo','Mezzo da verificare']],
  asrs:[['ubicazione','Ubicazione di partenza'],['destinazione','Destinazione da verificare'],['quantita','Pezzi del pallet','number']],
  picking:[['origine','Ubicazione da cui prelevare'],['consegna','Consegna destinataria'],['quantita','Pezzi da prelevare','number']],
  yard:[['baia','Baia (oppure Da prenotare)'],['inizio','Inizio baia (oppure Non fissato)'],['fine','Fine baia (oppure Non fissato)'],['numero_consegne','Numero di consegne','number']],
  vision:[['sscc','SSCC osservato'],['peso_lordo','Peso osservato (kg)','number'],['decisione','Decisione','select']],
  drone:[['documento','Numero documento inventario'],['ubicazione','Ubicazione da visitare']]
 };
 var hints={
 robot:'Simula la missione: scegli il compito e indica le ubicazioni e i pezzi. Prima della conferma RF verifica che il percorso e il mezzo siano sicuri.',
 asrs:'Verifica un pallet per volta. Le destinazioni preliminari sono solo posti disponibili, non un’autorizzazione al trasferimento. Le missioni di slotting già create hanno precedenza.',
 picking:'Simula il giro: rispetta la sequenza dell’ondata e collega la merce alla consegna giusta.',
 yard:'Verifica appuntamenti e consegne. Non confondere l’orario di partenza TMS con l’orario di accesso alla baia.',
 vision:'Simula la lettura dell’etichetta e della bilancia: puoi provare un dato discordante. Non sono letture di sensori reali; se il confronto fallisce devi fermare il collo.',
 drone:'Pianifica la visita di tutte le ubicazioni. La quantità a libro non è disponibile: esegui la conta cieca soltanto nel gestionale.'
 };
 var payload, rows, answers=[], index=0, busy=false;
 function message(s){box.innerHTML='<div class="w5-card"><h2>Contesto non disponibile</h2><p role="alert">'+esc(s)+'</p><button id="w5-retry" type="button">Rileggi il gestionale</button></div>';box.querySelector('#w5-retry').onclick=start;}
 async function start(){
  if(busy)return;busy=true;
  try{
   var response=await fetch(endpoint+'contesto'+(giorno?'?data='+encodeURIComponent(giorno):''),{credentials:'same-origin',cache:'no-store'});
   if(!response.ok){var e=await response.json().catch(()=>({}));message(e.error||'Accesso non disponibile: verifica la sessione o i dati del giorno.');return;}
   payload=await response.json();rows=payload.contesto.righe;answers=[];index=0;render();
  }catch(e){message('Non riesco a leggere il gestionale. Verifica la connessione e riprova.');}
  finally{busy=false;}
 }
 function renderRows(){return rows.map(r=>'<article class="w5-row"><dl>'+Object.keys(r).filter(k=>labels[k]).map(k=>'<dt>'+esc(labels[k])+'</dt><dd>'+esc(Array.isArray(r[k])?r[k].join(', '):r[k])+'</dd>').join('')+'</dl></article>').join('');}
 function input(f){
  var key=f[0],label=f[1],type=f[2]||'text';
  if(type==='select')return '<label>'+esc(label)+'<select required name="'+key+'"><option value="">Scegli</option><option value="conforme">Conforme</option><option value="ferma">Ferma e verifica</option></select></label>';
  return '<label>'+esc(label)+'<input autocomplete="off" required name="'+key+'" type="'+type+'" '+(type==='number'?'min="0" step="any"':'maxlength="100"')+'></label>';
 }
 function render(){
  var c=payload.contesto, finished=index===rows.length;
  box.innerHTML='<div class="w5-card"><h2>1. Sei qui e farai questo</h2><p><strong>'+esc(c.titolo)+' · '+esc(c.data.split('-').reverse().join('/'))+'</strong></p><p>'+esc(hints[c.simulatore])+'</p><p>Il consulente non esegue movimentazioni né modifica il gestionale.</p></div>'+
   '<div class="w5-card"><h2>Documenti e ubicazioni reali</h2><div class="w5-grid">'+renderRows()+'</div></div>'+
   '<div class="w5-card"><h2>2. Simula le operazioni</h2><p>'+index+' / '+rows.length+' elementi preparati</p><div class="w5-progress" aria-hidden="true"><span style="width:'+(index/rows.length*100)+'%"></span></div>'+
   (finished?'<p>La simulazione è pronta per la verifica del server.</p><div class="w5-actions"><button id="w5-send">Verifica e registra online</button><button id="w5-prev" class="secondary">Rivedi ultimo elemento</button></div>':
    '<form id="w5-form"><p><strong>Operazione '+(index+1)+'</strong> · scegli il riferimento e compila senza copiare automaticamente le risposte.</p><div class="w5-form"><label>Riferimento<select name="id" required><option value="">Seleziona</option>'+rows.filter(r=>!answers.some(x=>x.id===r.id)).map(r=>'<option value="'+esc(r.id)+'">'+esc(r.id)+'</option>').join('')+'</select></label>'+fields[c.simulatore].map(input).join('')+'</div><p class="w5-actions"><button type="submit">Prepara'+(index===rows.length-1?' ultima operazione':' operazione')+'</button>'+(index?'<button id="w5-prev" type="button" class="secondary">Torna indietro</button>':'')+'</p></form>')+
   '<p id="w5-feedback" role="status"></p></div>'+
   '<div class="w5-card"><h2>3. Il consiglio del consulente</h2><p>'+esc(payload.consiglio.seconda)+'</p><p>'+esc(payload.consiglio.terza)+'</p><button type="button" id="w5-refresh" class="secondary">Rileggi i dati dal gestionale</button></div>';
  var prev=box.querySelector('#w5-prev');if(prev)prev.onclick=function(){answers.pop();index--;render();};
  box.querySelector('#w5-refresh').onclick=start;
  var form=box.querySelector('#w5-form');
  if(form)form.onsubmit=function(e){
   e.preventDefault();var a={},f=new FormData(form);a.id=String(f.get('id'));
   fields[c.simulatore].forEach(k=>{var val=f.get(k[0]);a[k[0]]=k[2]==='number'?Number(val):String(val).trim();});
   answers.push(a);index++;render();
  };
  var send=box.querySelector('#w5-send');if(send)send.onclick=save;
 }
 async function save(){
  var send=box.querySelector('#w5-send'),feed=box.querySelector('#w5-feedback'),c=payload.contesto;
  if(busy)return;busy=true;send.disabled=true;
  var result={riferimento:answers[0].id,numero_elementi:answers.length,piano:answers};
  if(['robot','asrs','picking'].includes(c.simulatore))result.quantita_totale=Math.round(answers.reduce((v,r)=>v+r.quantita,0)*100)/100;
  if(c.simulatore==='yard')result.consegne_totali=answers.reduce((v,r)=>v+r.numero_consegne,0);
  if(c.simulatore==='vision')result.peso_totale=Math.round(rows.reduce((v,r)=>v+r.peso_lordo,0)*100)/100;
  try{
   var res=await fetch(endpoint+'risultato',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF':cfg.csrf},body:JSON.stringify({data:c.data,firma:payload.firma,risultato:result})});
   var a=await res.json().catch(()=>({}));
   feed.textContent=a.messaggio||a.error||'Verifica non disponibile.';feed.className='w5-feedback '+(res.ok?'w5-ok':'w5-error');
   if(!res.ok){send.disabled=false;return;}
   var prev=box.querySelector('#w5-prev');if(prev)prev.disabled=true;
  }catch(e){send.disabled=false;feed.textContent='Connessione interrotta. Verifica online prima di riprovare.';feed.className='w5-feedback w5-error';}
  finally{busy=false;}
 }
 start();
})(window);
