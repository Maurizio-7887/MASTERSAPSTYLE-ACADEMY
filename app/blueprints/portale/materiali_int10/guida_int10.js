/* Guida a nuvoletta del simulatore INT10: illumina il comando da usare e spiega perché, con esempi del magazzino Ferro & Transenne. */
(function(){
var KEY='MC_INT10_guida',bolla=null,ultimo='';
function attiva(){try{return localStorage.getItem(KEY)!=='off'}catch(e){return true}}
function imposta(v){try{localStorage.setItem(KEY,v?'on':'off')}catch(e){}}
var st=document.createElement('style');
st.textContent='.msa-glow{outline:4px solid #ffca45!important;outline-offset:3px;box-shadow:0 0 0 7px rgba(255,202,69,.4),0 0 24px 8px rgba(255,202,69,.75)!important;animation:msaPulse 1.3s ease-in-out infinite;border-radius:6px}'
+'@keyframes msaPulse{50%{box-shadow:0 0 0 11px rgba(255,202,69,.25),0 0 34px 14px rgba(255,202,69,.55)}}'
+'#msa-bolla{pointer-events:none;position:absolute;z-index:9999;max-width:330px;background:#17384e;color:#fff;border:2px solid #ffca45;border-radius:12px;padding:12px 14px;font:15px/1.45 system-ui,sans-serif;box-shadow:0 8px 26px rgba(0,0,0,.35)}'
+'#msa-bolla b{display:block;color:#ffca45;font-size:12px;letter-spacing:.06em;margin-bottom:4px}#msa-bolla:before{content:"";position:absolute;top:-11px;left:var(--freccia,28px);border:10px solid transparent;border-top:0;border-bottom-color:#ffca45}'
+'#msa-guida-btn{background:#ffca45!important;color:#17384e!important;font-weight:700}@media print{#msa-bolla{display:none}}';
document.head.appendChild(st);
function el(q){return document.querySelector(q)}
var ID=function(i){return 'EPC-00'+(i+1)};
function passi(){return [
 ['Antenne e lettori',s.configured],['Associazione EPC–SSCC–DDT',s.linked],['Varco in entrata',s.received],
 ['Stoccaggio e inventario',s.inventory],['Varco in uscita',s.shipped],['Prova pratica finale',s.final]]}
function prossimo(){
 if(s.final)return {sel:'button[onclick="INT10_invia()"]',t:'Prova consegnata. Ora premi «Invia al docente»: così il tuo lavoro arriva a chi lo corregge.',tit:'FINITO'};
 var P=passi(),need=0;while(need<5&&P[need][1])need++;
 if(s.step!==need){return {sel:'#nav button:nth-child('+(need+1)+')',t:'Il passo precedente è completo. Ora vai a «'+P[need][0]+'».',tit:'PROSSIMO PASSO'}}
 var i,x;
 if(need===0){
  for(i=0;i<4;i++)if(!s.ant[i])return {sel:'#work button[onclick="toggleAnt('+i+')"]',t:'Attiva l\'antenna A'+(i+1)+'. Il varco del magazzino ha quattro antenne: se ne resta spenta una, un collo al centro del pallet può non essere letto.',tit:'1 · ANTENNE'};
  if(s.tagType!=='metal')return {sel:'#work select',t:'Scegli «UHF on-metal». Le transenne sono di ferro: un tag per cartone appoggiato sul metallo non risponde al lettore.',tit:'1 · TIPO DI TAG'};
  return {sel:'#work button[onclick="act(\'configured\')"]',t:'Tutto pronto: conferma la configurazione del varco.',tit:'1 · CONFERMA'}}
 if(need===1){
  for(i=0;i<6;i++){x=ID(i);if(s.links[x]!==String(i+1))return {sel:'#work select[onchange*="'+x+'"]',t:'Associa '+x+' al collo '+(i+1)+' del DDT 1187 (SSCC-DEMO-'+(i+1)+'): il tag sul collo n. '+(i+1)+' deve corrispondere alla riga n. '+(i+1)+' del manifesto di carico.',tit:'2 · ASSOCIAZIONE'}}
  return {sel:'#work button[onclick="act(\'linked\')"]',t:'Le sei associazioni sono giuste: confermale.',tit:'2 · CONFERMA'}}
 if(need===2||need===4){
  var d=need===2?'in':'out',R=s[d+'Read'],A=need===2?6:4,ok=false,mis='';
  if(R&&R.length){var u=R.filter(function(v,k){return R.indexOf(v)===k});var ex=(d==='in'?['EPC-001','EPC-002','EPC-003','EPC-004','EPC-005','EPC-006']:['EPC-001','EPC-002','EPC-003','EPC-004']);
   ok=ex.every(function(v){return u.indexOf(v)>=0})&&u.every(function(v){return ex.indexOf(v)>=0});
   if(!ok)mis='La lettura precedente ha un\'anomalia (collo mancante, estraneo o duplicato): non si registra. Rifai la «Lettura completa». ';}
  if(!ok)return {sel:'#work button[onclick="scan(\''+d+'\',\'complete\')"]',t:mis+(need===2?'Il muletto porta nel varco i 6 colli del DDT 1187: premi «Lettura completa». Poi, per esercizio, puoi provare anche gli scenari con anomalia.':'Il camion carica i 4 colli del DDT 301: premi «Lettura completa».'),tit:need===2?'3 · LETTURA IN ENTRATA':'5 · LETTURA IN USCITA'};
  var pf=d==='in'?'physicalIn':'physicalOut';
  if(!s[pf])return {sel:'#work input[type=checkbox]',t:'Il varco non vede i colli ammaccati né le quantità sbagliate. Apri il collo, conta i pezzi, controlla il DDT: poi spunta questa casella.',tit:'CONTROLLO FISICO'};
  return {sel:'#work button[onclick="act(\''+(d==='in'?'received':'shipped')+'\')"]',t:d==='in'?'Quadratura giusta e controllo fatto: conferma il movimento 101, entrano 60 pezzi a magazzino.':'Conferma il movimento 601: escono 40 pezzi e ne restano 20 a magazzino.',tit:d==='in'?'3 · MOVIMENTO 101':'5 · MOVIMENTO 601'}}
 if(need===3){
  for(i=0;i<6;i++){x=ID(i);if(s.locations[x]!=='MP-A01')return {sel:'#work select[onchange*="'+x+'"]',t:'Scegli MP-A01 per '+x+'. La merce è integra, quindi va nell\'ubicazione normale e non in quarantena.',tit:'4 · STOCCAGGIO'}}
  if(!s.stored)return {sel:'#work button[onclick="act(\'stored\')"]',t:'Tutti i colli sono in MP-A01: registra lo stoccaggio.',tit:'4 · STOCCAGGIO'};
  var r=s.invRead||[];var okI=['EPC-001','EPC-002','EPC-003','EPC-004','EPC-005','EPC-006'].every(function(v){return r.indexOf(v)>=0})&&r.every(function(v){return /^EPC-00[1-6]$/.test(v)});
  if(!okI)return {sel:'#work button[onclick="inv(\'complete\')"]',t:'L\'operatore passa col lettore portatile tra gli scaffali: premi «Scansione completa». Se un tag non viene letto, non si rettifica: si riconta.',tit:'4 · INVENTARIO'};
  return {sel:'#work button[onclick="act(\'inventory\')"]',t:'La scansione quadra con i 6 colli registrati: conferma l\'inventario.',tit:'4 · INVENTARIO'}}
 if(need===5){
  for(i=0;i<8;i++)if(s.answers[i]===undefined){var f=el('#work input[name="q'+i+'"]');var p=f&&f.closest('label')&&f.closest('label').previousElementSibling;return {el:p,t:'Rispondi al quesito '+(i+1)+' di 8 da solo, senza il tutor: usa quello che hai fatto nel varco e nell\'inventario.',tit:'6 · PROVA FINALE'}}
  return {sel:'#work button[onclick="finish()"]',t:'Hai risposto a tutti gli otto quesiti: consegna la prova.',tit:'6 · CONSEGNA'}}
 return null}
function togli(){document.querySelectorAll('.msa-glow').forEach(function(e){e.classList.remove('msa-glow')});if(bolla){bolla.remove();bolla=null}}
function mostra(){
 togli();var btn=el('#msa-guida-btn');if(btn)btn.textContent=attiva()?'Guida: ACCESA':'Guida: spenta';
 if(!attiva()||(typeof motionBusy!=='undefined'&&motionBusy))return;
 var g;try{g=prossimo()}catch(e){return}if(!g)return;
 var e=g.el||(g.sel&&el(g.sel));if(!e)return;
 e.classList.add('msa-glow');
 bolla=document.createElement('div');bolla.id='msa-bolla';bolla.innerHTML='<b>'+g.tit+'</b>'+g.t.replace(/</g,'&lt;');document.body.appendChild(bolla);
 var r=e.getBoundingClientRect(),W=document.documentElement.clientWidth,w=Math.min(330,W-20),left=Math.max(10,Math.min(r.left+window.scrollX,W-w-10));
 bolla.style.width=w+'px';bolla.style.left=left+'px';bolla.style.top=(r.bottom+window.scrollY+16)+'px';
 bolla.style.setProperty('--freccia',Math.max(14,Math.min(w-34,r.left+window.scrollX+r.width/2-left-10))+'px');
 var chiave=g.tit+g.t;if(chiave!==ultimo){ultimo=chiave;try{e.scrollIntoView({block:'center',behavior:'smooth'})}catch(x){}}}
var orig=window.render;
window.render=function(){var r=orig.apply(this,arguments);setTimeout(mostra,0);return r};
document.addEventListener('change',function(){setTimeout(mostra,0)});
var aside=el('aside');if(aside){var b=document.createElement('button');b.id='msa-guida-btn';b.textContent='Guida';b.onclick=function(){imposta(!attiva());mostra()};aside.insertBefore(b,aside.querySelector('button'))}
window.addEventListener('resize',mostra);
if(attiva()||true)window.render();
})();
