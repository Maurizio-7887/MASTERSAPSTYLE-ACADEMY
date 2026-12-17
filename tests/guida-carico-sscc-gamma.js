/* Identificativi reali di Gamma, ripresa carico parziale, nessuna spunta da vecchi clic. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'..');
function read(p){return fs.readFileSync(path.join(root,p),'utf8');}
function load(p,c){vm.runInNewContext(read(p),c,{filename:p,timeout:4000});}
const guida='app/blueprints/guida/static/';
const ship='app/blueprints/erp_spedizione/static/';
const c={window:{}};
load(guida+'esercizi/magazziniere-5.js',c);
load(guida+'esercizi/firenze-30.js',c);
const guide=c.window.MSA_ESERCIZIO;
assert.equal(guide.codice,'firenze-30');
assert.equal(guide.passi.length,81,'Nessuna variazione al percorso attivo');
const p=guide.passi.find(p=>p.titolo==='Trasporto e carico da scrivania');
assert.equal(guide.passi.indexOf(p),61,'Passo 62 invariato');
assert(p.campi.some(x=>x[1].includes('Colli della consegna')));
assert(p.punti.every(x=>x.ripeti && x.statoObbligatorio));
const [col1,col2,col3]=p.punti.filter(x=>x.sel==='#ca-sscc');
assert(col1 && col2 && col3);
const loadButtons=p.punti.filter(x=>x.sel==='[data-prefisso="ca"] [data-azione="ca"]');
assert.equal(loadButtons.length,3);

// Esercizio sintetico: progressivi diversi da quelli di altri utenti.
const S={ordini:[{rif:'BETA-350',numero:'11'},{rif:'GAMMA-150',numero:'12'}],
  consegne:[{numero:'80000500',ordine:'11',tipo:'LF',cliente:'C100',materiale:'TR-STD',qta:50,pgi:false,wm:true},
    {numero:'80000503',ordine:'12',tipo:'LF',cliente:'C300',materiale:'TR-STD',qta:150,pgi:false,wm:true}],
  sped:{colli:[],trasporti:[]}};
const h={S};
let serial=302,saves=0;
const N={S, data:v=>v, numero:()=>++serial, salva:()=>{saves++;},materiale:()=>({peso:12})};
const radice={innerHTML:'',dataset:{}};
const L={r2:v=>Math.round(v*100)/100,num:Number,n0:String,esc:v=>String(v),fd:String,eur:String,
  scheda:(_ic,tit,_sub,html)=>'<h2>'+tit+'</h2>'+html,
  modulo:(pref)=>'<form id="'+pref+'"></form>',tabella:(_headers,rows)=>rows.map(r=>r.join('|')).join('\n'),collega:()=>{}};
Object.assign(c.window,{LabMotore:L,SD4:{N:N,avvia:()=>N},WM4:{attivo:()=>true,statoPrelievo:x=>({stato:'C',prelevato:x.qta})},
  S4UI:{nome:(_s,cli)=>cli,lista:()=>[]},LAB_PAGINA:{pagina:'trasporti'}});
c.document={getElementById:()=>radice,scripts:[]};
load(ship+'sp-logica.js',c);
const SP=c.window.SP4;
assert.equal(col1.valoreDaStato(h),undefined,'Non inventare codici prima dell’imballaggio');
assert(!p.fatto(h));
SP.imballa({consegna:'80000500',imballo:'EUR',perCollo:50,data:'2027-01-20'});
SP.imballa({consegna:'80000503',imballo:'EUR',perCollo:50,data:'2027-01-20'});
const codes=S.sped.colli.filter(x=>x.consegna==='80000503').map(x=>x.sscc);
assert.equal(codes.length,3);
assert.deepEqual([col1,col2,col3].map(x=>x.valoreDaStato(h)),codes);
assert(p.diagnosi(h).some(x=>String(x[1]).includes(codes[0])));
assert(!p.diagnosi(h).some(x=>String(x[1]).includes(S.sped.colli[0].sscc)),'Nessun SSCC del cliente sbagliato');
assert.equal(p.punti.find(x=>x.sel==='#vt-consegne').valoreDaStato(h),'80000503');
SP.creaTrasporto({consegne:'80000503',vettore:'V20',data:'2027-01-21'});
assert(p.punti.slice(0,7).every(x=>x.fatto(h,null)),'Riprende il camion esistente');
let snapshot=JSON.stringify(S), count=saves;
assert.throws(()=>SP.carica({sscc:'80000503',data:'2027-01-21'}),/numero della consegna.*non un SSCC/);
assert.equal(JSON.stringify(S),snapshot);
assert.equal(saves,count,'La digitazione errata non registra movimenti');
// L'identificativo numerico lungo va confrontato come testo, non convertito in Number.
assert(!col1.fatto(h,{value:codes[0].slice(0,-1)+(codes[0].slice(-1)==='0'?'1':'0')}));
assert(col1.fatto(h,{value:codes[0]}));
assert(!loadButtons[0].fatto(h,null),'Il solo campo compilato non carica il pallet');
load(ship+'sp-pagine.js',c);
assert(radice.innerHTML.includes('Mostra i codici SSCC dei colli del trasporto'));
assert(codes.every(code=>radice.innerHTML.includes(code)));
assert(!radice.innerHTML.includes(S.sped.colli[0].sscc),'Il carico non propone un collo non assegnato al trasporto');
SP.carica({sscc:codes[0],data:'2027-01-21'});
assert(loadButtons[0].fatto(h,null) && col1.fatto(h,null));
assert(!loadButtons[1].fatto(h,null) && !p.fatto(h));
assert(p.diagnosi(h).some(x=>x[0]&&String(x[1]).includes(codes[0])&&String(x[1]).includes('GIÀ CARICATO')));
load(ship+'sp-pagine.js',c);
assert(radice.innerHTML.includes('1 / 3 caricati')&&radice.innerHTML.includes('GIÀ CARICATO'));
assert.throws(()=>SP.carica({sscc:codes[0],data:'2027-01-21'}),/già caricato/);
SP.carica({sscc:codes[1],data:'2027-01-21'});
assert(!p.fatto(h));SP.carica({sscc:codes[2],data:'2027-01-21'});
assert(p.fatto(h) && loadButtons.every(x=>x.fatto(h,null)));
assert.equal(S.sped.trasporti.length,1);
assert.equal(S.sped.trasporti[0].stato,'caricato');
// Test del vero valutatore del tutor: i clic/spunte memorizzati non prevalgono
// sul controllo live di un punto obbligatorio (neppure dopo riapertura).
const src=read(guida+'pannello.js');
const start=src.indexOf('  function fattoP('),end=src.indexOf('  function vis(',start);
assert(start>=0&&end>start);
const evaluate=new Function('p','d','h','el',`
  function chiaveP(){return 'old'}
  function memP(){return {old:1}}
  ${src.slice(start,end)}
  return fattoP(p,d,0,el,h);
`);
S.sped.colli.find(x=>x.sscc===codes[2]).caricato=false;
assert(!evaluate(p,loadButtons[2],h,null),'Un vecchio clic non vale come carico effettuato');
assert(!evaluate(p,col3,h,{value:codes[0]}));
assert(evaluate(p,col3,h,{value:codes[2]}));
assert(src.includes('d.valoreDaStato(h)'));
console.log('OK: Firenze 30, passo 62; origine SSCC, tre codici reali, nessuna duplicazione, ripresa carico e controlli esatti.');
