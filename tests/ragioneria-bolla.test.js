// Regressione di geometria del pannello, non una prova di rendering Chromium.
// La nuvoletta è una copia del suggerimento: può nascondersi quando non c'è spazio,
// ma il campo deve continuare a brillare e il testo nel pannello deve restare.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {JSDOM} = require('jsdom');
const sorgente = fs.readFileSync(path.join(__dirname, '../app/blueprints/guida/static/pannello.js'), 'utf8');
const rect = (x,y,w,h) => ({x,y,width:w,height:h,left:x,top:y,right:x+w,bottom:y+h});
const overlap = (a,b) => a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
let controlli=0;
function prova(codice, W, H, stretto) {
  const w = new JSDOM('<body><div id="lab"><input id="importo"><p class="lab-esito">Correggi l’importo perché l’IVA è diversa.</p><p id="lettura">Leggi i dati del documento.</p></div></body>',
    {url:'https://sim.local/vuoto/servizi/', runScripts:'outside-only',pretendToBeVisual:true}).window;
  Object.defineProperties(w,{innerWidth:{value:W},innerHeight:{value:H}});
  const t = rect(W<500?20:100,350,W<500?320:160,30);
  const msg = stretto ? rect(0,0,W,H) : rect(80,390,500,180);
  const letto = stretto ? rect(0,0,W,H) : rect(900,200,400,320);
  const zero=rect(0,0,0,0);
  w.HTMLElement.prototype.getBoundingClientRect=function() {
    if(this.hidden || this.closest('[hidden]')) return zero;
    if(this.id==='importo')return t;
    if(this.classList.contains('lab-esito'))return msg;
    if(this.id==='lettura')return letto;
    if(this.id==='msa-g-bolla')return rect(parseFloat(this.style.left)||0,parseFloat(this.style.top)||0,parseFloat(this.style.width)||260,140);
    return zero;
  };
  Object.defineProperty(w.HTMLElement.prototype,'offsetHeight',{get(){return this.getBoundingClientRect().height;}});
  w.HTMLElement.prototype.getClientRects=function(){const r=this.getBoundingClientRect();return r.width&&r.height?[r]:[];};
  w.HTMLElement.prototype.scrollIntoView=function(){};
  const tick=[]; w.setInterval=f=>{tick.push(f);return tick.length;}; w.setTimeout=f=>{f();return 1;};
  const chiave='bolla-test';
  w.MSA_STATO_CORRENTE=()=>({registrazioni:[]});
  w.MSA_ESERCIZIO={codice,titolo:'Prova bolla',pannelloAutomatico:true,passi:[{
    titolo:'Registra la fattura',grande:'Registra il documento',dove:{ep:'servizi.casi'},
    punti:[{t:'campo',sel:'#importo',nome:'Importo',valore:'100',serve:'È l’importo del documento.'}],
    fatto:()=>false
  }]};
  w.MSA_GUIDA={chiave,esercizio:codice,url:{'servizi.casi':'/vuoto/servizi/'}};
  w.eval(sorgente);
  let now=Date.now()+5000;w.Date.now=()=>now;
  for(let i=0;i<3;i++){now+=1000;tick.forEach(f=>f());}
  const b=w.document.querySelector('#msa-g-bolla'), brilla=w.document.querySelector('#importo');
  assert.ok(brilla.classList.contains('msa-g-brilla'),'la casella resta illuminata');
  assert.match(w.document.querySelector('.msa-g-ora').textContent,/100/,'il dato resta nel pannello');
  if (codice==='magazziniere-5') {
    assert.ok(!b.hidden,'il comportamento del corso magazzino non cambia');
  } else {
    assert.ok(b.hidden || ![t,msg,letto].some(r=>overlap(b.getBoundingClientRect(),r)), codice+' '+W+': nuvoletta copre testo, messaggio o campo');
    if(stretto) assert.ok(b.hidden,'nessuno spazio libero: la nuvoletta si nasconde');
    else assert.ok(!b.hidden,'spazio libero disponibile: non perdere il suggerimento');
  }
  controlli++;w.close();
}
for(const c of ['servizi-amministrazione','s4-integrato']) {
  prova(c,1366,768,false);
  prova(c,390,844,true);
}
prova('magazziniere-5',390,844,true);
console.log('OK guida ragioneria: '+controlli+' scenari geometrici, testo e messaggi leggibili, magazzino invariato');
