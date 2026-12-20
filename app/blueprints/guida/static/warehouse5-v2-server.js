/* Gennaio Warehouse 5.0 — controllo dei 44 passi su ERP salvato.
 * Gli altri 82 passi della guida rimangono invariati.
 * Le prove e gli aiuti provengono dal server, non dalla memoria del browser.
 */
(function (root) {
  'use strict';
  var E=root.MSA_ESERCIZIO;
  if (!E || E.codice !== 'magazziniere-5-v2') return;
  var passed=Object.create(null), last=Object.create(null), attempts=Object.create(null), busy=false;
  var endpoint='/api/warehouse5/january-v2/';
  function clean(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function newRows(p) {
    var rows=(p.campi||[]).map(function(r){return '<li><b>'+clean(r[0])+'</b> '+clean(r[1])+'</li>';}).join('');
    return rows||'<li>Segui le istruzioni della schermata operativa.</li>';
  }
  function changes(data) {
    var change=(data||{}).cosa_e_successo||{}, stock=change.giacenze||[], moves=change.movimenti_nuovi||[];
    var html='<h4>Cosa è successo nel sistema?</h4>';
    if(!stock.length&&!moves.length) return html+'<p>Non risultano nuovi movimenti o differenze di giacenza per questa verifica.</p>';
    if(stock.length)html+='<ul>'+stock.slice(0,20).map(function(r){return '<li>'+clean(r.materiale)+': '+clean(r.prima)+' → '+clean(r.dopo)+' (differenza '+clean(r.differenza)+')</li>';}).join('')+'</ul>';
    if(moves.length)html+='<p>Movimenti nuovi: '+moves.length+'. Verifica anche i documenti originali nel gestionale.</p>';
    return html;
  }
  function render(p) {
    if(p.versioneVerifica!=='w5-january-v2')return '';
    var data=last[p.id]||null, ok=passed[p.id]===true;
    var output='<div class="w5v2-guide" style="border:2px solid #125d83;border-radius:10px;padding:14px;margin:12px 0;background:#f4faff;position:relative;z-index:0">' +
      '<h3>1) Sei qui e farai questo</h3><p>'+clean(p.titolo)+'. '+clean(p.percorso||'Apri il modulo richiesto.')+'</p>'+
      '<h3>2) Compila questi punti con questi dati</h3><ol>'+newRows(p)+'</ol>'+
      '<h3>3) Il tuo risultato sarà il seguente</h3><p>'+clean(p.attesa||'Il sistema conserverà il documento registrato.')+'</p>'+
      '<div class="w5v2-result" role="status" aria-live="polite" style="background:white;padding:10px;border-radius:7px;overflow-wrap:anywhere">';
    if(data){
      output+='<b>'+(data.superato?'✅ Passo verificato dal server':'⚠️ Correzione del passo')+'</b>'+
        '<p>'+clean(data.messaggio)+'</p>';
      if(data.aiuto)output+='<p><b>Virgilio ti aiuta:</b> '+clean(data.aiuto)+'</p>';
      output+=changes(data);
    }else if(ok)output+='<p>✅ Risulta già eseguito e registrato nel gestionale.</p>';
    else output+='<p>Prima esegui il lavoro nel gestionale, premi Salva, poi chiedi il controllo.</p>';
    output+='</div>';
    if(!ok) output+='<p><button type="button" data-w5v2-check="verify" style="padding:10px;background:#156a83;color:white;border:0;border-radius:6px;cursor:pointer">🔎 Verifica la mia operazione</button> '+
      '<button type="button" data-w5v2-check="help" style="padding:10px;background:#fff2c7;color:#382c11;border:1px solid #d5b35d;border-radius:6px;cursor:pointer">💡 Aiutami a correggere</button></p>';
    return output+'</div>';
  }
  function completed(id){return passed[id]===true;}
  async function load(){
    try{
      var res=await fetch(endpoint+'stato',{credentials:'same-origin',cache:'no-store'});
      if(!res.ok)return;
      var d=await res.json();
      (d.passi||[]).forEach(function(p){passed[p.id_manifest]=!!p.superato;});
      if(d.bridge_verificato===true){
        passed['w5v2-continuita-dicembre']=true;
        passed['w5v2-wms-invariato']=true;
      }
      Object.keys(d.ultimi||{}).forEach(function(key){attempts[key]=Number(d.ultimi[key].tentativo)||0;});
      root.dispatchEvent(new Event('w5v2-state-loaded'));
    }catch(error){ /* Non attribuire spunte quando il server è irraggiungibile. */ }
  }
  async function verify(p,help){
    if(busy||!p||p.versioneVerifica!=='w5-january-v2')return;
    busy=true;
    try{
      if(typeof root.MSA_SALVA==='function')await root.MSA_SALVA();
      var key=p.id, res=await fetch(endpoint+'verifica',{
        method:'POST',credentials:'same-origin',
        headers:{'Content-Type':'application/json','X-CSRF':root.MSA_V2_CSRF||''},
        body:JSON.stringify({passo:key,tentativo:(attempts[key]||0)+1,aiuto:!!help})
      });
      var d=await res.json();
      if(!res.ok){
        last[key]={superato:false,messaggio:d.error||'Controllo non disponibile. Riprova dopo il salvataggio.',
                   aiuto:null,cosa_e_successo:null};
        return;
      }
      attempts[key]=d.tentativo||attempts[key]+1;
      passed[key]=!!d.superato;
      last[key]=d;
    }catch(error){
      last[p.id]={superato:false,messaggio:'Non riesco a raggiungere il controllo: verifica che il lavoro sia salvato.',aiuto:null};
    }finally{busy=false;}
  }
  root.MSA_V2_SERVER={completed:completed,render:render,verify:verify,load:load};
  load();
})(window);
