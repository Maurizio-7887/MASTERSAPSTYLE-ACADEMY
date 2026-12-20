/* Warehouse V2 — undici spiegazioni di Virgilio, mai in un popup invasivo.
 * Carica la configurazione originale dal server, non ne duplica i testi.
 * Leggibile di nuovo dal pulsante 🧭 su ogni passo della stessa fase.
 */
(function(root){
  'use strict';
  var E=root.MSA_ESERCIZIO;
  if(!E||E.codice!=='magazziniere-5-v2')return;
  var lessons=Object.create(null),ready=false;
  function fase(p){
    return p&&p.versioneVerifica==='w5-january-v2'
      ? String(p.g||'').replace(/^GENNAIO V2 · /,''):'';
  }
  function key(f){
    return 'w5v2-introduzione-'+String((root.MSA_GUIDA||{}).chiave||'allieva')+'-'+f;
  }
  function render(p,escape){
    var f=fase(p),description=lessons[f];
    if(!f)return '';
    var first=false;
    try{first=!root.sessionStorage.getItem(key(f));if(first&&description)root.sessionStorage.setItem(key(f),'1');}catch(e){first=true;}
    if(!ready)
      return '<div class="w5v2-intro" role="status">Virgilio sta caricando la spiegazione della nuova fase…</div>';
    if(!description)return '';
    return '<section class="w5v2-intro" style="border:1px solid #aebed0;padding:12px;border-radius:8px;margin:12px 0;background:#f6fafc">'+
      '<button type="button" class="w5v2-rileggi" aria-label="Rileggi spiegazione della fase" onclick="this.nextElementSibling.open=true" style="border:1px solid #bdc5cc;padding:7px;background:white;border-radius:6px;cursor:pointer">🧭 Rileggi Virgilio</button>'+
      '<details '+(first?'open':'')+'><summary><b>Perché questa fase è importante: '+escape(f)+'</b></summary><p>'+escape(description)+'</p></details>'+
      '</section>';
  }
  async function load(){
    try{
      var res=await fetch('/api/warehouse5/january-v2/fasi',{credentials:'same-origin',cache:'no-store'});
      if(res.ok){var data=await res.json();lessons=data.fasi||{};}
    }catch(error){ /* nessuna istruzione inventata: resta in attesa */ }
    ready=true;
    root.dispatchEvent(new Event('w5v2-phases-loaded'));
  }
  root.MSA_V2_PHASES={render:render,load:load,fase:fase};
  load();
})(window);
