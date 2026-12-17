/* Il tutor è facoltativo; la preferenza non modifica l'esercitazione. */
(function(){
  'use strict';
  var c=window.MSA_VIRGILIO;
  if(!c) return;
  var key='msa-virgilio-off:'+c.scope, off=false;
  try{off=localStorage.getItem(key)==='1';}catch(e){}
  var root=document.documentElement;
  root.style.setProperty('--msa-virgilio-portrait','url("'+c.ritratto+'")');
  var button,cardContent;
  function refresh(){
    root.classList.toggle('msa-vg-off',off);
    if(button){button.textContent=off?'Mostra Virgilio':'Nascondi Virgilio';button.setAttribute('aria-pressed',String(!off));}
    if(cardContent)cardContent.hidden=off;
  }
  window.VirgilioGuide={spento:function(){return off;},imposta:function(v){
    off=!!v;try{localStorage.setItem(key,off?'1':'0');}catch(e){}
    refresh();
    if(c.tipo==='avanzato'&&typeof window.renderVirgilio==='function')window.renderVirgilio();
  }};
  refresh();
  function makeButton(text){var b=document.createElement('button');b.type='button';b.className='msa-vg-button';b.textContent=text;return b;}
  function intro(messaggio, toggle){
    var card=document.createElement('aside');card.className='msa-vg-card';
    var img=document.createElement('img');img.src=c.ritratto;img.alt='Virgilio';img.width=64;img.height=64;card.appendChild(img);
    var content=document.createElement('div'),title=document.createElement('strong'),p=document.createElement('p');
    title.textContent='VIRGILIO — Il tuo maestro';p.textContent=messaggio;
    content.append(title,p);card.appendChild(content);
    var b=makeButton(toggle?'Nascondi Virgilio':'Continuiamo');
    card.appendChild(b);
    if(toggle){button=b;cardContent=content;b.onclick=function(){window.VirgilioGuide.imposta(!off);};refresh();}
    else{card.setAttribute('role','status');b.onclick=function(){card.remove();};}
    return card;
  }
  function prepend(card){
    var host=document.querySelector('main.msa-lessoni, main.u9, main.shell, #msa-workspace');
    if(host)host.prepend(card);else {
      var layout=document.querySelector('.layout');if(layout)layout.before(card);
      else document.body.prepend(card);
    }
  }
  function reminder(msg){if(msg&&!document.getElementById('msa-virgilio-rientro')){
    var card=intro(msg,false);card.id='msa-virgilio-rientro';prepend(card);
  }}
  function start(){
    if(c.tipo==='corso'||c.tipo==='inventario'){
      prepend(intro(c.tipo==='corso'?'Non temere, allievo mio. Studia una lezione alla volta, poi mettiti alla prova nei simulatori. Ti guiderò finché sarai capace di procedere da solo.':'Leggi il foglio di conta, verifica articolo, ubicazione, lotto e unità di misura. Trascrivi e controlla ogni operazione prima di passare alle rettifiche.',true));
    }else if(c.tipo==='avanzato'){
      var tools=document.createElement('div');tools.className='msa-vg-tools';button=makeButton('Nascondi Virgilio');
      button.onclick=function(){window.VirgilioGuide.imposta(!off);};tools.appendChild(button);
      var layout=document.querySelector('.layout');if(layout)layout.before(tools);else document.body.prepend(tools);refresh();
    }else if(c.tipo==='erp'){
      // Usa il pannello nativo: chiuderlo interrompe anche i punti luminosi.
      var open=document.querySelector('.msa-g-apri .txt'),close=document.querySelector('.msa-g-chiudi'),heading=document.querySelector('.msa-g-pannello header b');
      if(open)open.textContent='Mostra Virgilio';
      if(close){close.textContent='Nascondi Virgilio';close.title='Nascondi Virgilio';close.setAttribute('aria-label','Nascondi Virgilio');}
      if(heading){heading.textContent='Virgilio — Il tuo maestro';heading.classList.add('msa-vg-name');}
      var side=document.querySelector('.msa-step-heading strong'),hide=document.getElementById('msa-step-hide'),reopen=document.getElementById('msa-step-reopen');
      if(side){side.textContent='Virgilio — Il tuo maestro';side.classList.add('msa-vg-name');}
      if(hide){hide.setAttribute('aria-label','Nascondi Virgilio');hide.title='Nascondi Virgilio';}
      if(reopen)reopen.textContent='Mostra Virgilio';
    }
    reminder(c.richiamo);
    if(c.battito){
      var last=Date.now();
      ['click','keydown','pointermove','touchstart'].forEach(function(e){document.addEventListener(e,function(){last=Date.now();},{passive:true});});
      function beat(){
        if(document.visibilityState==='hidden'||Date.now()-last>600000)return;
        fetch('/api/battito',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF':c.csrf},body:JSON.stringify({pagina:'virgilio:'+c.tipo})}).then(function(r){return r.ok?r.json():null;}).then(function(d){if(d)reminder(d.virgilio_rientro);}).catch(function(){});
      }
      beat();setInterval(beat,60000);
      document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'){last=Date.now();beat();}});
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
