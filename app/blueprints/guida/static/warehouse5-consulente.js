/* MASTER CAMPUS — consulente, modalità online e consultiva.
 * Nessun localStorage, nessun download. Il browser non può modificare l'ERP.
 * Il server ricalcola suggerimento e firma prima di conservare il responso.
 */
(function(root){
 'use strict';
 var cfg=root.W5_CONSULENTE;
 if(!cfg || new URLSearchParams(root.location.search).get('contesto')!=='1') return;
 var p=new URLSearchParams(root.location.search),giorno=p.get('data')||'';
 var endpoint='/api/warehouse5/consulente/'+encodeURIComponent(cfg.nome)+'/';
 var escape=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
 var box=root.document.createElement('section');
 box.id='w5-consulente';
 box.setAttribute('aria-live','polite');
 box.style.cssText='max-width:980px;margin:20px auto;padding:18px;border:2px solid #185d80;border-radius:12px;background:#fff;color:#172e40;font:16px/1.5 system-ui,sans-serif';
 box.innerHTML='<h2>Il consiglio del consulente</h2><p>Sto leggendo il lavoro salvato nel gestionale…</p>';
 // Il motore didattico libero rimane in memoria per i suoi test ma non appare
 // nella modalità consulenza: MAI presentare dati dimostrativi come dati reali.
 var style=root.document.createElement('style');
 style.textContent='body.w5-consulenza>.toolbar,body.w5-consulenza>.layout,body.w5-consulenza>#print-area {display:none!important}';
 root.document.head.appendChild(style);
 root.document.body.classList.add('w5-consulenza');
 root.document.body.appendChild(box);
 function note(msg){box.innerHTML='<h2>Il consiglio del consulente</h2><p role="alert">'+escape(msg)+'</p>';}
 async function start(){
  try{
   var response=await fetch(endpoint+'contesto'+(giorno?'?data='+encodeURIComponent(giorno):''),{credentials:'same-origin',cache:'no-store'});
   var payload=await response.json();
   if(!response.ok){note(payload.error||'Il contesto non è ancora disponibile.');return;}
   var c=payload.contesto,rows=c.righe||[], labels={id:'Riferimento',materiale:'Materiale',origine:'Da',destinazione:'A',quantita:'Quantità',ubicazione:'Ubicazione attuale',ubicazione_consigliata:'Ubicazione da verificare',pallet:'Pallet',consegna:'Consegna',ondata:'Ondata',baia:'Baia',vettore:'Vettore',consegne:'Consegne',ora:'Ora',pezzi:'Pezzi',peso_lordo:'Peso lordo (kg)',documento:'Documento'};
   function record(r){return '<li>'+Object.keys(r).filter(function(k){return labels[k];}).map(function(k){return '<b>'+escape(labels[k])+'</b>: '+escape(Array.isArray(r[k])?r[k].join(', '):r[k]);}).join(' · ')+'</li>';}
   var info=payload.consiglio;
   box.innerHTML='<h2>Il consiglio del consulente</h2>'+
      '<p><b>'+escape(c.titolo)+'</b> · '+escape(c.data.split('-').reverse().join('/'))+'</p>'+
      '<h3>1) Sei qui e farai questo</h3><p>'+escape(info.prima)+'</p>'+
      '<h3>2) Nel gestionale compila questi campi con questi dati</h3><p>'+escape(info.seconda)+'</p>'+
      '<details><summary>Mostra gli elementi reali da controllare ('+rows.length+')</summary><ol>'+rows.map(record).join('')+'</ol></details>'+
      '<h3>3) Il tuo risultato sarà questo</h3><p>'+escape(info.terza)+'</p>'+
      '<p><strong>Il consulente non registra operazioni nel gestionale.</strong> Le registrazioni devono essere eseguite da te.</p>'+
      '<button type="button" id="w5-send" style="background:#185d80;color:#fff;padding:11px 18px;border:0;border-radius:7px;cursor:pointer">Registra questo consiglio online</button>'+
      '<p id="w5-feedback" role="status"></p>';
   box.querySelector('#w5-send').addEventListener('click',async function(){
      this.disabled=true;
      try{
       var res=await fetch(endpoint+'risultato',{method:'POST',credentials:'same-origin',
        headers:{'Content-Type':'application/json','X-CSRF':cfg.csrf},
        body:JSON.stringify({data:c.data,firma:payload.firma,risultato:payload.proposta})});
       var answer=await res.json();
       box.querySelector('#w5-feedback').textContent=answer.messaggio||answer.error||'Controllo non disponibile.';
       if(!res.ok)this.disabled=false;
      }catch(e){this.disabled=false;box.querySelector('#w5-feedback').textContent='Collegamento interrotto: il consiglio non è stato registrato. Riprova online.';}
   });
  }catch(e){note('Non riesco a leggere il gestionale. Verifica la connessione e riapri la consulenza.');}
 }
 start();
})(window);
