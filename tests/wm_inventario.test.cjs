'use strict';
// node --test tests/wm_inventario.test.cjs
// Usa i motori reali S4/SD/WM/IV, con localStorage isolato (nessun database o rete).
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const files=['app/static/js/lab-motore.js','app/static/js/erp/nucleo.js','app/static/js/erp/ui.js','app/blueprints/erp_vendite/static/sd-logica.js','app/blueprints/erp_magazzino/static/wm-logica.js','app/blueprints/erp_inventario/static/inv-logica.js'];
const code=files.map(read),DATE='2027-01-05';
function fixture(){
  const local={},lab={dataset:{},innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],insertAdjacentHTML(where,html){this.innerHTML=where==='beforeend'?this.innerHTML+html:html+this.innerHTML;}};
  const window={LAB_PAGINA:{chiave:'test-inv',pagina:'documenti'},dispatchEvent(){}};
  const context=vm.createContext({window,location:{pathname:'/inventario/documenti',search:''},URLSearchParams,CustomEvent:class {},localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>{local[k]=v;},removeItem:k=>{delete local[k];}},document:{getElementById:()=>lab,createElement:()=>({innerHTML:'',querySelector:()=>null})}});
  code.forEach(c=>vm.runInContext(c,context));
  const N=window.SD4.avvia('test-inv'),S=N.S,WM=window.WM4,IV=window.IV4;
  S.avviato='2027-01-01';S.quizContabile=false;
  WM.attiva({data:'2027-01-02'});
  function stock(b,mat,qta,lotto='L1',dt='2027-01-03'){
    N.movimento(mat,qta,dt,'101','ACQ-'+lotto,{lotto});
    const q=WM.nuovoQuant(b,mat,qta,String(N.numero('udc')),dt,'ACQ-'+lotto);
    q.lotto=lotto;q.docOrigine='ACQ-'+lotto;N.salva();return q;
  }
  function crea(bins,toll=10){IV.crea({tipo:'ubicazioni',selezione:bins,tolleranza:toll,data:DATE});return S.wm.inventari.at(-1);}
  function attiva(d,dt=DATE){IV.attiva({numero:d.numero,data:dt});return d;}
  function conta(d,fields,extra={}){return IV.conta({numero:d.numero,contatore:'Operatore 1',...fields,...extra});}
  function chiudi(d,dt=DATE){return IV.chiudi({numero:d.numero,data:dt});}
  function registra(dt=DATE){return IV.registra({data:dt});}
  function reload(){return window.SD4.avvia('test-inv').S;}
  return {N,S,WM,IV,stock,crea,attiva,conta,chiudi,registra,reload,context,window,lab,get w(){return S.wm;}};
}
function unchanged(f,act,re){const before=JSON.stringify(f.S);assert.throws(act,re);assert.equal(JSON.stringify(f.S),before);}
function quadra(f){assert.ok(f.WM.quadratura().every(q=>q.ok));}
function allDIFF(f){return f.WM.inUbic('DIFF');}
test('LI01N deduplica ubicazioni e rifiuta aree tecniche; LI04 non duplica righe',()=>{
  const f=fixture();f.stock('01-01-1','TR-STD',30);const d=f.crea('01-01-1,01-01-1,01-01-2');
  assert.equal(d.righe.length,2);
  unchanged(f,()=>f.crea('DIFF'),/aree tecniche/);
  unchanged(f,()=>f.crea('01-01-1'),/già nel documento/);
});
test('LI02N fotografa UdC nuove e posizioni svuotate tra creazione e attivazione',()=>{
  const f=fixture(),q=f.stock('01-01-1','TR-STD',30),d=f.crea('01-01-1,01-01-2');
  q.ubic='01-01-2';f.attiva(d);
  assert.equal(d.righe[0].libro,0);assert.equal(d.righe[1].quant,q.id);assert.equal(d.righe[1].libro,30);
  assert.equal(f.w.ubicazioni['01-01-1'].blocco,'inventario '+d.numero);
});
test('LI02N data precedente, compiti aperti e blocco preesistente non alterano lo stato',()=>{
  const f=fixture(),q=f.stock('01-01-1','TR-STD',30),d=f.crea('01-01-1,01-01-2');
  unchanged(f,()=>f.attiva(d,'2027-01-04'),/anteriore/);
  f.w.ubicazioni['01-01-2'].blocco='ALTRO';unchanged(f,()=>f.attiva(d),/non disponibile/);f.w.ubicazioni['01-01-2'].blocco='';
  f.WM.trasferisci({udc:q.udc,a:'01-01-2',data:DATE,motivo:'test'});unchanged(f,()=>f.attiva(d),/compiti aperti/);
});
test('LI11N rifiuta in modo atomico una quantità non numerica/decimale sui pezzi',()=>{
  const f=fixture();f.stock('01-01-1','TR-STD',30);f.stock('01-01-2','TR-STD',20);const d=f.attiva(f.crea('01-01-1,01-01-2'));
  unchanged(f,()=>f.conta(d,{r0:29,r1:'20abc'}),/soltanto una quantità/);
  unchanged(f,()=>f.conta(d,{r0:29,r1:'19,5'}),/unità di misura/);
  unchanged(f,()=>f.conta(d,{r0:29}),/Mancano le conte/);
  unchanged(f,()=>f.conta(d,{r0:'',r1:''},{parziale:true}),/almeno una quantità/);
  assert.equal(d.righe[0].conta1,null);
});
test('RF parziale e correzioni salvano i contatori; riconta solo oltre soglia',()=>{
  const f=fixture();f.stock('01-01-1','TR-STD',30);f.stock('F-01','FERRO',500,'COL-1');const d=f.attiva(f.crea('01-01-1,F-01',10));
  f.conta(d,{r0:29},{parziale:true,contatore:'MAG01 Marco'});
  assert.equal(d.stato,'attivo');assert.equal(d.righe[0].contatore1,'MAG01 Marco');
  f.conta(d,{r0:30,r1:'488'},{parziale:true,contatore:'Allievo'});
  assert.equal(d.stato,'riconta');assert.equal(d.righe[0].riconta,false);assert.equal(d.righe[1].riconta,true);
  unchanged(f,()=>f.conta(d,{r1:488},{data:'2027-01-04'}),/anteriore/);
  f.conta(d,{r0:1,r1:488},{contatore:'Secondo operatore'});assert.equal(d.stato,'contato');assert.equal(d.righe[0].conta1,30);assert.equal(d.righe[1].conta2,488);
  assert.equal(d.contatore2,'Secondo operatore');assert.equal(f.reload().wm.inventari[0].stato,'contato');
});
test('una conta già salvata in RF conserva il suo autore se il modulo la ripresenta senza variazioni',()=>{
  const f=fixture();f.stock('01-01-1','TR-STD',30);f.stock('01-01-2','TR-STD',20);const d=f.attiva(f.crea('01-01-1,01-01-2',999));
  f.conta(d,{r0:30},{parziale:true,contatore:'MAG01 Marco'});
  f.conta(d,{r0:30,r1:20},{parziale:true,contatore:'Contatore scrivania'});
  assert.equal(d.righe[0].contatore1,'MAG01 Marco');assert.equal(d.righe[1].contatore1,'Contatore scrivania');
  assert.equal(d.stato,'contato');
});
test('ubicazione vuota: 0 distinto dal vuoto, materiale trovato modificabile prima della chiusura',()=>{
  const f=fixture(),d=f.attiva(f.crea('01-01-1,01-01-2',999));
  unchanged(f,()=>f.conta(d,{r0:1,r1:0}),/materiale trovato/);
  unchanged(f,()=>f.conta(d,{r0:1,m0:'FERRO',r1:0}),/non compatibile/);
  f.conta(d,{r0:2,m0:'TR-STD'},{parziale:true});assert.equal(d.righe[0].mat,'TR-STD');
  f.conta(d,{r0:0,r1:0});assert.equal(d.righe[0].mat,'');assert.equal(d.stato,'contato');
  f.chiudi(d);assert.equal(allDIFF(f).length,0);assert.equal(f.w.ubicazioni['01-01-1'].blocco,'');quadra(f);
});
test('eccedenza trovata: LI20 crea lotto inventariale, LI21 712 incrementa IM e D magazzino',()=>{
  const f=fixture(),d=f.attiva(f.crea('01-01-1',9999));
  f.conta(d,{r0:2,m0:'TR-STD'});
  f.chiudi(d);const q=f.WM.inUbic('01-01-1')[0];assert.match(q.lotto,/^INV-/);assert.equal(allDIFF(f)[0].qta,-2);assert.equal(f.S.registrazioni.length,0);quadra(f);
  f.registra();assert.equal(f.S.giacenze['TR-STD'],2);assert.equal(f.S.lotti['TR-STD'][q.lotto].qta,2);assert.equal(f.S.movimenti.at(-1).tipo,'712');assert.equal(f.N.saldo('13'),62.8);assert.equal(f.N.saldo('65'),-62.8);quadra(f);
});
test('LI20 e LI21: caso didattico 12 kg ferro + 1 semilavorato mancanti = 26 euro',()=>{
  const f=fixture();
  // Anagrafica HALB del caso WIP a fasi (standard 14,60).
  f.S.materiali['SL-TAGLIO']={tipo:'HALB',um:'pz',std:14.6};
  const q=f.stock('F-01','FERRO',500,'COL-1206');f.stock('01-01-1','SL-TAGLIO',20,'SL-1');
  const d=f.attiva(f.crea('F-01,01-01-1',10));f.conta(d,{r0:488,r1:19});assert.equal(d.stato,'riconta');
  f.conta(d,{r0:488,r1:19},{contatore:'Secondo operatore'});
  unchanged(f,()=>f.chiudi(d,'2027-01-04'),/precedere/);
  f.chiudi(d);assert.equal(q.qta,488);assert.equal(f.S.giacenze.FERRO,500);assert.equal(f.S.registrazioni.length,0);quadra(f);
  const a=allDIFF(f).find(q=>q.mat==='FERRO');assert.equal(a.lotto,'COL-1206');assert.equal(a.qta,12);assert.equal(a.ubicOrigine,'F-01');
  unchanged(f,()=>f.registra('2027-01-04'),/precedere/);
  const regs=f.registra();assert.equal(regs.length,2);assert.equal(f.S.giacenze.FERRO,488);assert.equal(f.S.giacenze['SL-TAGLIO'],19);
  assert.equal(f.N.saldo('65'),26);assert.equal(f.N.saldo('12'),-11.4);assert.equal(f.N.saldo('07'),-14.6);
  assert.equal(f.S.lotti.FERRO['COL-1206'].qta,488);assert.equal(allDIFF(f).length,0);quadra(f);
  unchanged(f,()=>f.registra(),/Nessuna differenza/);
});
test('differenze opposte stesso materiale: 711 e 712 registrate separatamente, niente residui',()=>{
  const f=fixture();f.stock('01-01-1','TR-STD',30,'L-A');f.stock('01-01-2','TR-STD',20,'L-B');const d=f.attiva(f.crea('01-01-1,01-01-2',999));
  f.conta(d,{r0:28,r1:22});f.chiudi(d);assert.equal(allDIFF(f).length,2);quadra(f);
  const r=f.registra();assert.equal(r.length,2);assert.equal(f.S.giacenze['TR-STD'],50);assert.equal(f.N.saldo('65'),0);
  assert.equal(f.S.lotti['TR-STD']['L-A'].qta,28);assert.equal(f.S.lotti['TR-STD']['L-B'].qta,22);assert.equal(allDIFF(f).length,0);
  assert.deepEqual(Array.from(f.w.registrazioni.map(x=>x.movimento)),['712','711']);quadra(f);
});
test('LI20 controlla tutta la fotografia prima di aggiornare un solo quanto',()=>{
  const f=fixture(),q=f.stock('01-01-1','TR-STD',30),q2=f.stock('01-01-2','TR-STD',20);const d=f.attiva(f.crea('01-01-1,01-01-2',999));
  f.conta(d,{r0:29,r1:19});q2.qta=18;
  unchanged(f,()=>f.chiudi(d),/cambiata dopo/);assert.equal(q.qta,30);
});
test('LI21 validates all lots and restores state if the second posting unexpectedly fails',()=>{
  const f=fixture();f.stock('01-01-1','TR-STD',30,'L-A');f.stock('F-01','FERRO',100,'L-F');const d=f.attiva(f.crea('01-01-1,F-01',999));
  f.conta(d,{r0:29,r1:99});f.chiudi(d);f.S.lotti.FERRO['L-F'].qta=0;
  unchanged(f,()=>f.registra(),/Lotto L-F insufficiente/);f.S.lotti.FERRO['L-F'].qta=100;
  const post=f.N.post;let calls=0;f.N.post=r=>{if(++calls===2)throw Error('test failure');return post(r);};
  unchanged(f,()=>f.registra(),/test failure/);f.N.post=post;f.registra();assert.equal(allDIFF(f).length,0);quadra(f);
});
test('LI21 differenze RF senza lotto esplicito mantengono compatibilità con storico',()=>{
  const f=fixture();const q=f.stock('01-01-1','TR-STD',30);q.qta-=1;
  f.WM.nuovoQuant('DIFF','TR-STD',1,'',DATE,'differenza RF storica');
  f.registra();assert.equal(f.S.giacenze['TR-STD'],29);assert.equal(f.N.saldo('65'),31.4);quadra(f);
});
test('pagina documenti mantiene la conta cieca e il pulsante LI11N/LI14',()=>{
  const f=fixture();f.stock('01-01-1','TR-STD',30);const d=f.attiva(f.crea('01-01-1',10));
  vm.runInContext(read('app/blueprints/erp_inventario/static/inv-pagine.js'),f.context);
  assert.match(f.lab.innerHTML,/Registra la conta \(LI11N\)/);assert.match(f.lab.innerHTML,/nascosta/);
  f.IV.conta({numero:d.numero,contatore:'Allievo',r0:29});
  vm.runInContext(read('app/blueprints/erp_inventario/static/inv-pagine.js'),f.context);
  assert.match(f.lab.innerHTML,/Registra la riconta \(LI14\)/);assert.match(f.lab.innerHTML,/nascosta/);
});

