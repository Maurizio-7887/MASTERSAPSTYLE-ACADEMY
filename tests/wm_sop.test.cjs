'use strict';
// Inventory Optimization: actual demand, ABC/XYZ, dynamic reorder, scenarios and document safeguards.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const files=['app/static/js/lab-motore.js','app/static/js/erp/nucleo.js','app/static/js/erp/ui.js','app/blueprints/erp_vendite/static/sd-logica.js','app/blueprints/erp_magazzino/static/wm-logica.js','app/blueprints/erp_spedizione/static/sp-logica.js','app/blueprints/erp_innovazione/static/in-logica.js','app/blueprints/erp_fi/static/storni-logica.js','app/blueprints/erp_acquisti/static/mm-logica.js','app/blueprints/erp_produzione/static/pp-logica.js','app/blueprints/erp_qualita/static/qm-logica.js'];
const code=files.map(read),DATE='2027-01-05';
function fixture(){
  const local={},lab={dataset:{},innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],insertAdjacentHTML(where,html){this.innerHTML=where==='beforeend'?this.innerHTML+html:html+this.innerHTML;}};
  const window={LAB_PAGINA:{chiave:'test-sp',pagina:'trasporti'},dispatchEvent(){}};
  const context=vm.createContext({window,location:{pathname:'/spedizione/trasporti',search:''},URLSearchParams,CustomEvent:class {},localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>{local[k]=v;},removeItem:k=>{delete local[k];}},document:{scripts:[],getElementById:()=>lab,createElement:()=>({innerHTML:'',querySelector:()=>null})}});
  code.forEach(c=>vm.runInContext(c,context));
  const N=window.SD4.avvia('test-sp'),S=N.S,WM=window.WM4,SP=window.SP4,IN=window.IN4,SD=window.SD4;
  S.avviato='2027-01-01';S.quizContabile=false;[['TR-STD',60],['TR-ALTA',72]].forEach(([materiale,valore])=>S.condizioni.push({tipo:'PR00',chiave:'materiale',materiale,valore}));WM.attiva({data:'2027-01-02'});SP.SP();
  function stock(b,qta,lotto='L1',dt='2027-01-03',mat='TR-STD'){
    N.movimento(mat,qta,dt,'101','ACQ-'+lotto,{lotto});
    if(b==='GR-ZONE')return WM.entrata(mat,qta,dt,'ACQ-'+lotto,'',lotto);
    const q=WM.nuovoQuant(b,mat,qta,String(N.numero('udc')),dt,'ACQ-'+lotto);q.lotto=lotto;q.docOrigine='ACQ-'+lotto;N.salva();return q;
  }
  function consegna(qta,plan=true,mat='TR-STD'){
    const o={numero:String(N.numero('ordine')),cliente:Object.keys(S.clienti)[0],materiale:mat,qta,consegnato:0,fatturato:0};
    o.prezzi=SD.prezzi(o.cliente,mat,qta);S.ordini.push(o);
    const c={numero:String(N.numero('consegna')),tipo:'LF',ordine:o.numero,cliente:o.cliente,materiale:o.materiale,qta,data:DATE,pgi:false,wm:true};
    S.consegne.push(c);if(plan)WM.creaPrelievo(c,DATE);N.salva();return c;
  }
  function conferma(t,extra={}){return WM.conferma({compito:t.numero,da:t.da,udc:t.udc,a:t.a,qta:t.qta,data:DATE,risorsa:'MAG01 Marco',...extra});}
  function pick(c){S.wm.compiti.filter(t=>t.tipo==='PICK'&&t.consegna===c.numero&&t.stato==='aperto').forEach(t=>conferma(t));return c;}
  function pack(c,extra={}){SP.imballa({consegna:c.numero,imballo:'EUR',perCollo:10,data:DATE,...extra});return SP.colliDi(c.numero);}
  function tras(cs,extra={}){SP.creaTrasporto({consegne:cs.map(c=>c.numero).join(','),data:DATE,...extra});return SP.SP().trasporti.at(-1);}
  function load(x,t,extra={}){return SP.carica({sscc:x.sscc,trasporto:t.numero,data:DATE,...extra});}
  return {QM:window.QM4,MM:window.MM4,PP:window.PP4,N,S,WM,SP,SD,IN,window,context,lab,stock,consegna,conferma,pick,pack,tras,load,local,get w(){return S.wm;}};
}
function unchanged(f,act,re){const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);assert.throws(act,re);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);}
function quadra(f){assert.ok(f.WM.quadratura().every(q=>q.ok));}
const D2='2027-01-06',D3='2027-01-07',D4='2027-01-08',D5='2027-01-09';
const TODAY='2027-03-01';
const addDate=(date,n)=>{let d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
function cfg(f,mat='FERRO',x={}){return f.WM.ioSave({materiale:mat,attivo:'si',storico:84,lead:7,servizio:95,costoOrdine:50,mantenimento:20,minimo:10,multiplo:5,obsoleto:90,...x});}
function report(f,mat,params={}){return f.WM.ioReport({giorni:30,scenario:100,...params}).rows.find(x=>x.mat===mat);}
function history(f,mat,byDay,stock=1000,{bin='01-01-1',start='2027-01-03'}={}){
 const q=f.stock(bin,stock,'HIST-'+mat,start,mat);
 for(let i=0;i<byDay.length;i++)if(byDay[i]>0){let d=addDate(start,i);f.N.movimento(mat,-byDay[i],d,mat==='FERRO'?'261':'601','H-'+i);q.qta-=byDay[i];}
 // Move system date forward with a real receipt; don't change the observed issues.
 f.stock(bin,1,'TIME-'+mat,TODAY,mat);f.N.salva();return q;
}
function need(f,mat,qta,d=TODAY,other={}){
 const o={numero:String(f.N.numero('ordine')),tipo:'OR',materiale:mat,cliente:Object.keys(f.S.clienti)[0],qta,consegnato:0,data:TODAY,consegnaRichiesta:d,...other};f.S.ordini.push(o);f.N.salva();return o;
}
function po(f,mat,qta,d,other={}){
 const o={numero:String(f.N.numero('acquisto')),materiale:mat,qta,entrato:0,data:TODAY,consegna:d,fornitore:Object.keys(f.S.fornitori)[0],prezzo:f.S.materiali[mat].std,entrate:[],...other};f.S.acquisti.push(o);f.N.salva();return o;
}
const row=(r,mat,j=0)=>r.months[j].rows.find(x=>x.mat===mat);
const sop=(f,p={})=>f.WM.sopReport(p);
test('S&OP demo: 36 mesi e 12 forecast, metodi ed errori riproducibili, anteprima pura',()=>{
  const f=fixture(),before=JSON.stringify(f.S),local=JSON.stringify(f.local),r=sop(f);
  assert.equal(r.months.length,12);assert.equal(r.models['TR-STD'].history.length,36);
  const a=r.models['TR-STD'];assert.equal(a.scores.length,3);
  for(const s of a.scores){assert.equal(s.n,6);const dif=s.pairs.map(x=>x.forecast-x.actual);const round=n=>Math.round(n*100)/100;
    assert.equal(s.mae,round(dif.reduce((t,v)=>t+Math.abs(v),0)/6));assert.equal(s.bias,round(dif.reduce((t,v)=>t+v,0)/6));}
  const seasonal=sop(f,{method:'stagionale'});assert.equal(row(seasonal,'TR-STD').forecast,a.history[24].qta);
  const ma=sop(f,{method:'media'});assert.equal(row(ma,'TR-STD').forecast,Math.round(a.history.slice(-3).reduce((t,v)=>t+v.qta,0)/3*100)/100);
  assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),local);
});
test('Scenario con crescita, promozione, ritardo e capacità zero',()=>{
  const f=fixture(),b=sop(f),r=sop(f,{growth:150,promo:25,promoMonth:3,hours:0,delay:30});
  assert.ok(row(r,'TR-STD',2).commercial>row(b,'TR-STD',2).commercial);assert.equal(r.totals.overMonths,12);
  assert.equal(r.months[0].centri.Saldatura.capacita,0);assert.equal(r.months[0].centri.Saldatura.util,null);
  assert.equal(row(b,'FERRO').arr,3000);assert.equal(row(r,'FERRO').arr,0);assert.equal(row(r,'FERRO',1).arr,3000);
  assert.ok(r.totals.buyValue>b.totals.buyValue);assert.ok(r.totals.late>0);
});
test('Domanda e acquisti reali senza doppio conto; stock bloccato escluso, PP esistente e distinta',()=>{
  const f=fixture();f.stock('01-01-1',20,'L',TODAY);f.stock('F-01',10,'F',TODAY,'FERRO');
  const o=need(f,'TR-STD',100,TODAY);f.S.consegne.push({numero:'LF1',tipo:'LF',ordine:o.numero,materiale:'TR-STD',qta:30,data:TODAY,pgi:false});
  f.S.produzione.push({numero:'PP1',materiale:'TR-STD',qta:10,data:TODAY,fine:addDate(TODAY,10),componente:{mat:'FERRO',q:8},eventi:[]});
  po(f,'FERRO',50,addDate(TODAY,2));po(f,'FERRO',40,addDate(TODAY,5),{rilascio:{stato:'bloccato'}});
  const before=JSON.stringify(f.S),r=sop(f,{source:'erp'}),a=row(r,'TR-STD'),raw=row(r,'FERRO');
  assert.equal(a.firm,100);assert.equal(a.forecast,0);assert.equal(a.opening,20);assert.equal(a.arr,10);assert.equal(a.produce,70);
  assert.equal(raw.internal,80);assert.equal(raw.dependent,560);assert.equal(raw.buy,580);assert.equal(r.uncertain.length,1);assert.ok(r.months[0].centri.Saldatura.impegnate>0);assert.equal(JSON.stringify(f.S),before);
});
test('Distinta multilivello: si netta lo stock semilavorato prima di esplodere ferro',()=>{
  const f=fixture();f.S.materiali['SL-A']={nome:'Semilavorato',tipo:'HALB',um:'pz',std:10,comp:{mat:'FERRO',q:8},ore:{Taglio:.25}};
  f.S.giacenze['SL-A']=0;f.S.materiali['TR-STD'].comp={mat:'SL-A',q:1};f.S.materiali['TR-STD'].ore={Saldatura:.4};
  f.stock('01-01-1',3,'SL',TODAY,'SL-A');need(f,'TR-STD',10,TODAY);
  const r=sop(f,{source:'erp'});assert.equal(row(r,'TR-STD').produce,10);assert.equal(row(r,'SL-A').dependent,10);assert.equal(row(r,'SL-A').produce,7);assert.equal(row(r,'FERRO').dependent,56);
});
test('ERP: mesi completi, storico 601 netto, forecast corrente ridotto delle spedizioni postate',()=>{
  const f=fixture();f.S.avviato='2026-01-02';f.S.wm.attivo='2026-01-03';
  const q=f.stock('01-01-1',2000,'ST','2026-02-01');
  for(let m=2;m<=12;m++){const d='2026-'+String(m).padStart(2,'0')+'-15';f.N.movimento('TR-STD',-30,d,'601','SD'+m);q.qta-=30;}
  f.N.movimento('TR-STD',10,'2026-06-18','602','SD6');q.qta+=10;
  f.N.movimento('TR-STD',-10,'2027-01-05','601','CORR');q.qta-=10;f.N.salva();
  const r=sop(f,{source:'erp',method:'media'}),a=r.models['TR-STD'];
  assert.equal(a.history[0].mese,'2026-02');assert.equal(a.history.length,11);assert.equal(a.history.find(x=>x.mese==='2026-06').qta,20);
  assert.equal(row(r,'TR-STD').forecast,30);assert.equal(row(r,'TR-STD').shipped,10);assert.equal(row(r,'TR-STD').commercial,20);
});
test('Missione: input invalidi, feedback, salvataggio e reset solo della missione',()=>{
  const f=fixture(),p={source:'demo'},r=sop(f,p),qty=r.months.reduce((a,b)=>a+b.rows.find(x=>x.mat==='TR-STD').commercial,0),raw=JSON.stringify(f.S);
  unchanged(f,()=>sop(f,{growth:-1}),/Domanda/);unchanged(f,()=>sop(f,{hours:17}),/Ore/);
  unchanged(f,()=>f.WM.sopCheck({qty,over:12,decision:'rivedi',note:'x'},p,'TR-STD'),/motiva/);
  const res=f.WM.sopCheck({qty,over:r.totals.overMonths,decision:'rivedi',note:'Spostare i picchi e verificare la capacità dei centri.'},p,'TR-STD');
  assert.equal(res.score,100);assert.equal(f.S.wm.sopMission.attempts,1);assert.ok(Object.values(f.local).some(x=>x.includes('sopMission')));
  f.WM.sopReset();assert.equal(f.S.wm.sopMission,undefined);assert.equal(JSON.stringify(f.S),raw);
});
test('Monitor WMS rende la vista S&OP e i controlli reali',()=>{
  const f=fixture();f.window.LAB_PAGINA.pagina='monitor';f.context.location.pathname='/vuoto/s4/magazzino/monitor';f.context.location.search='?vista=sop';
  vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
  for(const x of ['Demand Planning e S&OP','Capacity Planning','Supply Planning','sop-run','sop-reset','sop-print','Missione finale di Virgilio','WAPE'])assert.ok(f.lab.innerHTML.includes(x),x);
});
test('S&OP apre la missione demo anche senza W100, senza creare il WMS; il risultato sopravvive all’attivazione',()=>{
  const f=fixture();delete f.S.wm;f.N.salva();
  const prior=JSON.stringify(f.S),r=sop(f),qty=r.months.reduce((a,b)=>a+b.rows.find(x=>x.mat==='TR-STD').commercial,0);
  assert.equal(r.months.length,12);assert.equal(JSON.stringify(f.S),prior);assert.equal(f.WM.attivo(),false);
  unchanged(f,()=>sop(f,{source:'erp'}),/WMS non è attivo/);
  f.WM.sopDraft({growth:150,promo:25,promoMonth:3,delay:15},'TR-ALTA');
  assert.equal(f.S.wm,undefined);assert.equal(f.S.sopMission.draft.params.growth,150);
  const a=f.WM.sopCheck({qty,over:r.totals.overMonths,decision:'rivedi',note:'Verificare il servizio e la capacità dei centri.'},{source:'demo'},'TR-STD');
  assert.equal(a.score,100);assert.equal(f.S.sopMission.attempts,1);assert.equal(f.S.wm,undefined);
  const x=JSON.parse(JSON.stringify(f.S));delete x.sopMission;assert.equal(JSON.stringify(x),prior);
  f.WM.attiva({data:DATE});assert.equal(f.S.sopMission,undefined);assert.equal(f.S.wm.sopMission.last.score,100);
  assert.equal(f.WM.sopMission().attempts,1);
});
test('S&OP collegamento diretto con vecchio esercizio già alla consegna: calcolo, ripresa scenario e reset isolato',()=>{
  const f=fixture(),lab=f.lab;
  f.S.msaGuida={'magazziniere-5':{'Consegna il lavoro al docente':1}};f.N.salva();
  f.window.LAB_PAGINA.pagina='monitor';f.context.location.pathname='/vuoto/s4/magazzino/monitor';f.context.location.search='?vista=sop&esercizio_guida=dicembre-magazzino&riprendi=1';
  const dom=new Map();let markup='';
  Object.defineProperty(lab,'innerHTML',{get(){return markup},set(html){markup=html;dom.clear();
    for(const m of html.matchAll(/<input[^>]*id="([^"]+)"[^>]*value="([^"]*)"[^>]*>/g))dom.set(m[1],{value:m[2],id:m[1],type:'text'});
    for(const m of html.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)){const options=[...m[2].matchAll(/<option value="([^"]*)"([^>]*)>/g)];dom.set(m[1],{value:(options.find(o=>o[2].includes('selected'))||options[0])[1],id:m[1],type:'select'});}
    for(const m of html.matchAll(/<button[^>]*id="([^"]+)"[^>]*>/g))dom.set(m[1],{});
    dom.set('sop-error',{innerHTML:''});
    dom.set('sopquiz-esito',{className:'',innerHTML:''});
    if(html.includes('data-azione="check"'))dom.set('check-btn',{dataset:{azione:'check'},addEventListener(ev,fn){if(ev==='click')this.onclick=fn}});
  }});
  lab.insertAdjacentHTML=(where,html)=>{markup=where==='beforeend'?markup+html:html+markup;};
  lab.querySelector=sel=>dom.get(sel.slice(1))||null;
  lab.querySelectorAll=sel=>sel==='[data-prefisso="sopquiz"] [data-azione]'?[dom.get('check-btn')].filter(Boolean):sel==='[id^="sopquiz-"]'?[...dom.values()].filter(x=>x.id?.startsWith('sopquiz-')):[];
  f.window.confirm=()=>true;
  function render(){vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);}
  render();const original=JSON.stringify(f.window.SD4.N.S);assert.match(markup,/Missione S&amp;OP: da iniziare/);assert.doesNotMatch(markup,/data-monitor-vista=/);
  dom.get('sop-growth').value='150';dom.get('sop-promo').value='25';dom.get('sop-delay').value='15';dom.get('sop-run').onclick();
  assert.equal(f.window.SD4.N.S.wm.sopMission.draft.params.growth,150);assert.match(markup,/scenario salvato, quiz da completare/);
  // Riapertura della pagina: nessun avanzamento perso e nessuna consegna automatica.
  lab.dataset={};render();assert.equal(dom.get('sop-growth').value,'150');assert.equal(dom.get('sop-promo').value,'25');assert.equal(dom.get('sop-delay').value,'15');
  const r=f.WM.sopReport(f.WM.sopMission().draft.params),qty=r.months.reduce((a,b)=>a+b.rows.find(x=>x.mat==='TR-STD').commercial,0);
  dom.get('sopquiz-qty').value=String(qty);dom.get('sopquiz-over').value=String(r.totals.overMonths);dom.get('sopquiz-decision').value='rivedi';dom.get('sopquiz-note').value='Riprogrammare i picchi di capacità e gli arrivi.';
  dom.get('check-btn').onclick();assert.equal(f.WM.sopMission().last.score,100);assert.match(markup,/ultimo tentativo 100\/100/);
  dom.get('sop-reset').onclick();assert.equal(f.WM.sopMission(),null);assert.equal(JSON.stringify(f.window.SD4.N.S),original);
});
test('S&OP link diretto con WMS non attivato mostra campi e scenario demo senza modificare lo stato',()=>{
  const f=fixture();delete f.S.wm;f.N.salva();
  const before=JSON.stringify(f.S);f.window.LAB_PAGINA.pagina='monitor';f.context.location.pathname='/vuoto/s4/magazzino/monitor';f.context.location.search='?vista=sop';
  vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
  assert.match(f.lab.innerHTML,/Demand Planning e S&OP/);assert.match(f.lab.innerHTML,/Puoi svolgere tutto lo scenario didattico/);
  assert.ok(f.lab.innerHTML.includes('sop-run'));assert.doesNotMatch(f.lab.innerHTML,/<option value="erp"/);
  const after=f.window.SD4.N.S,old=JSON.parse(before);assert.equal(f.WM.attivo(),false);
  for(const k of ['registrazioni','movimenti','giacenze','ordini','consegne','acquisti','produzione','msaGuida','sopMission'])assert.equal(JSON.stringify(after[k]),JSON.stringify(old[k]),k);
});

test('Virgilio S&OP: pannello laterale 16 passi, evidenziazione, ripresa e nessun cambio pagina ERP',()=>{
  const f=fixture(),{window:w,context:c,lab}=f;
  c.location.pathname='/vuoto/s4/magazzino/monitor';c.location.search='?vista=sop&esercizio_guida=dicembre-magazzino';
  w.location=c.location;w.LAB_PAGINA.pagina='monitor';
  delete f.S.wm;f.S.msaGuida={'dicembre-magazzino':{'Consegna il lavoro':1}};f.N.salva();
  vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),c);
  const html=lab.innerHTML, nodes=new Map(), headers=[];
  function el(id='',text=''){
    const classes=new Set();
    return {id,textContent:text,hidden:false,disabled:false,attrs:{},
      classList:{add(x){classes.add(x)},remove(x){classes.delete(x)},contains(x){return classes.has(x)},toggle(x,v){if(v)classes.add(x);else classes.delete(x)}},
      setAttribute(k,v){this.attrs[k]=v},scrollIntoView(){this.scrolled=true},querySelector(s){return nodes.get(s.slice(1))||null}}
  }
  for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],el(m[1]));
  for(const m of html.matchAll(/<h2>(.*?)<\/h2>/g))headers.push(el('',m[1]));
  const check=el('check-btn');assert.match(html,/data-azione="check"/);
  lab.contains=n=>[...nodes.values(),...headers,check].includes(n);
  lab.querySelector=s=>s.includes('data-prefisso="sopquiz"')?check:null;
  lab.querySelectorAll=s=>s==='.lab-card h2'?headers:[];
  let observer=null, frame=null;
  c.MutationObserver=class{constructor(fn){observer=fn}observe(){}};
  c.requestAnimationFrame=fn=>{frame=fn;return 1;};
  c.document.readyState='complete';c.document.body=el('body');c.document.activeElement=c.document.body;
  c.document.body.appendChild=n=>{nodes.set(n.id,n);if(n.id==='msa-step-assistant')for(const m of n.innerHTML.matchAll(/id="([^"]+)"/g))nodes.set(m[1],el(m[1]));};
  c.document.createElement=()=>el();c.document.getElementById=id=>id==='lab'?lab:nodes.get(id)||null;
  c.document.querySelectorAll=s=>s==='.msa-step-target'?[...nodes.values(),...headers,check].filter(n=>n.classList.contains('msa-step-target')):[];
  const baseline=JSON.stringify(f.S),url=c.location.pathname+c.location.search;
  vm.runInContext(read('app/static/js/erp/tutor-laterale.js'),c);
  const panel=nodes.get('msa-step-assistant'),counter=nodes.get('msa-step-counter'),status=nodes.get('msa-sop-tutor-status');
  assert.match(panel.innerHTML,/Virgilio · S&OP/);assert.match(counter.textContent,/1 di 16/);
  assert.match(status.textContent,/da iniziare/);assert.equal(nodes.has('msa-guida'),false);
  assert.equal(nodes.get('sop-source').classList.contains('msa-step-target'),true);
  const targets=['sop-mat','sop-method','Demand Planning ·','sop-growth','sop-promo','sop-delay','sop-run','Supply Planning','Capacity Planning','sopquiz-qty','sopquiz-over','sopquiz-decision','sopquiz-note','check-btn','sop-report'];
  targets.forEach((id,i)=>{
    nodes.get('msa-step-next').onclick();
    const n=id==='check-btn'?check:nodes.get(id)||headers.find(h=>h.textContent.startsWith(id));
    assert.ok(n&&n.classList.contains('msa-step-target'),id);
    assert.match(counter.textContent,new RegExp((i+2)+' di 16'));
  });
  assert.equal(nodes.get('msa-step-next').disabled,true);
  assert.equal(JSON.stringify(f.S),baseline);
  assert.equal(c.location.pathname+c.location.search,url);
  nodes.get('msa-step-hide').onclick();assert.equal(panel.hidden,true);
  assert.equal(nodes.get('msa-step-reopen').hidden,false);nodes.get('msa-step-reopen').onclick();assert.equal(panel.hidden,false);
  nodes.get('msa-step-toggle').onclick();assert.equal(nodes.get('sop-report').classList.contains('msa-step-target'),false);
  nodes.get('msa-step-toggle').onclick();assert.equal(nodes.get('sop-report').classList.contains('msa-step-target'),true);
  assert.equal(f.local['msa-erp-guida-autonoma'],undefined);
  f.WM.sopDraft({growth:150,promo:25,promoMonth:3,delay:15},'TR-STD');
  observer();frame();assert.match(status.textContent,/Scenario salvato/);
  const p=f.WM.sopMission().draft.params,r=f.WM.sopReport(p),qty=r.months.reduce((a,b)=>a+b.rows.find(x=>x.mat==='TR-STD').commercial,0);
  f.WM.sopCheck({qty,over:r.totals.overMonths,decision:'rivedi',note:'Riprogrammare gli acquisti e la capacità.'},p,'TR-STD');
  observer();frame();assert.match(status.textContent,/100\/100/);
  f.WM.sopDraft({growth:120},'TR-STD');observer();frame();assert.match(status.textContent,/verifica finale da svolgere/);
  f.WM.sopReset();observer();frame();assert.match(status.textContent,/da iniziare/);assert.match(counter.textContent,/1 di 16/);
  assert.equal(JSON.stringify(f.S),baseline);assert.equal(c.location.pathname+c.location.search,url);
});

test('Accesso S&OP anche dal Monitor WMS tramite la pagina autonoma, conservando il corso',()=>{
  const f=fixture(),btn={dataset:{monitorVista:'sop'}};
  f.window.LAB_PAGINA.pagina='monitor';f.context.location.pathname='/vuoto/s4/magazzino/monitor';
  f.context.location.search='?vista=tower&esercizio_guida=dicembre-magazzino&riprendi=1';
  let destination='';f.context.location.assign=url=>{destination=url};
  f.lab.querySelectorAll=s=>s==='[data-monitor-vista]'?[btn]:[];
  vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
  btn.onclick();
  assert.equal(destination,'/vuoto/s4/magazzino/monitor?vista=sop&esercizio_guida=dicembre-magazzino&riprendi=1');
  assert.equal(f.lab.dataset.monitorVista,'tower');
});
