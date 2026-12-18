'use strict';
// QM operativo: ricevimento reale, quarantena, campionamento, disposizione e costi.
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
    if(b==='GR-ZONE')return WM.entrata('TR-STD',qta,dt,'ACQ-'+lotto,'',lotto);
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
function cfg(f,mat='FERRO',x={}){f.QM.configura({materiale:mat,attivo:'si',modo:'fisso',n:3,ac:0,giorni:1,data:DATE,...x});}
function po(f,mat='FERRO',qta=100){f.MM.P();const o={numero:String(f.N.numero('acquisto')),data:DATE,materiale:mat,qta,entrato:0,valoreEntrato:0,prezzo:f.S.materiali[mat].std,fornitore:Object.keys(f.S.fornitori)[0],fatturato:0,entrate:[]};f.S.acquisti.push(o);f.N.salva();return o;}
function ricevi(f,o,qta=o.qta,x={}){f.MM.entrata({ordine:o.numero,data:D2,qta,lotto:'COLATA-QM',ddt:'DDT-QM',...x});return f.QM.Q().lotti.at(-1);}
function prod(f,qta=10){let o={numero:String(f.N.numero('produzione')),materiale:'TR-STD',qta,data:DATE,eventi:[]};f.S.produzione.push(o);f.PP.entrata({ordine:o.numero,data:D2,qta});return f.QM.Q().lotti.at(-1);}
function esame(f,l,x={}){f.QM.risultati({lotto:l.numero,data:D3,esaminati:l.campione,c_DIAM:'20;20;20',c_SPES:'2;2;2',c_CERT:'si;si;si',c_VIS:'si;si;si',c_ALT:'1100;1100;1100',c_LARG:'2000;2000;2000',c_ZINC:'85;85;85',c_SALD:'si;si;si',operatore:'Qualità Anna',costo:12,...x});}
function ud(f,l,codice='A',x={}){f.QM.decisione({lotto:l.numero,data:D3,codice,...x});}
function held(f,l){return f.WM.quanti(q=>q.qm===l.numero&&q.qmInEsame&&q.qta>0);}
function rf(f,l){f.WM.aperti().filter(t=>t.qm===l.numero).forEach(t=>f.conferma(t,{data:D4}));}
function status(f,l){return f.QM.statoOperativo(f.QM.lotto(l.numero));}
test('legacy documentale invariato, 101 non isolato automaticamente',()=>{
 const f=fixture(),o=po(f);ricevi(f,o);assert.equal(f.WM.bloccato('FERRO'),0);f.QM.genera({});assert.equal(f.QM.Q().lotti.length,1);assert.equal(f.QM.Q().lotti[0].operativo,undefined);quadra(f);
});
test('piano operativo e 101: documento univoco, scorta bloccata e nessun duplicato',()=>{
 const f=fixture(),g=f.S.giacenze.FERRO||0;cfg(f);const o=po(f),l=ricevi(f,o,40),l2=ricevi(f,o,60);assert.ok(l.operativo&&l2.operativo);assert.notEqual(l.doc,l2.doc);assert.equal(l.lotto,l2.lotto);assert.equal(f.S.giacenze.FERRO,g+100);assert.equal(f.WM.bloccato('FERRO'),100);assert.equal(held(f,l).reduce((s,q)=>s+q.qta,0),40);assert.equal(f.S.movimenti.filter(m=>m.tipo==='101').length,2);f.QM.genera({});assert.equal(f.QM.Q().lotti.length,2);
 assert.equal(f.SD.atp('FERRO').giacenza,g);const b=held(f,l)[0];unchanged(f,()=>f.WM.sblocca({udc:b.udc,data:D3}),/QM/);unchanged(f,()=>f.WM.rottama({udc:b.udc,data:D3,motivo:'salta'}),/QM/);unchanged(f,()=>f.WM.trasferisci({udc:b.udc,a:'GI-ZONE',data:D3}),/qualità/);unchanged(f,()=>f.N.movimento('FERRO',-(g+1),D3,'261','ordine'),/QM/);quadra(f);
});
test('misure individuali: media conforme ma due osservazioni non conformi, un solo difetto per osservazione',()=>{
 const f=fixture();cfg(f);const l=ricevi(f,po(f));unchanged(f,()=>esame(f,l,{c_DIAM:'19;21'}),/esattamente/);
 esame(f,l,{c_DIAM:'19;21;20',c_VIS:'no;si;si'});assert.equal(l.risultati.difettosi,2);assert.equal(l.risultati.valori[0].valore,20);assert.equal(l.risultati.valori[0].ok,false);unchanged(f,()=>esame(f,l),/già/);unchanged(f,()=>ud(f,l),/oltre Ac/);unchanged(f,()=>ud(f,l,'AD',{motivo:'deroga'}),/Responsabile/);
});
test('accettazione campione entro Ac, rilascio 343 e messa a posto RF',()=>{
 const f=fixture();cfg(f,'FERRO',{ac:1});const l=ricevi(f,po(f));esame(f,l,{c_VIS:'no;si;si'});ud(f,l);assert.equal(f.WM.bloccato('FERRO'),0);assert.equal(status(f,l).stato,'messa a posto');assert.equal(f.S.movimenti.filter(m=>m.tipo==='343').length,1); assert.equal(f.S.movimenti.filter(m=>m.tipo==='343')[0].qta,0); // trasferimento, qta IM zero
 rf(f,l);assert.equal(status(f,l).stato,'chiuso');assert.equal(status(f,l).confermati,100);quadra(f);
});
test('produzione: rifiuto parziale con cernita, rilavorazione e riesame, rottamazione residuale con FI',()=>{
 const f=fixture();cfg(f,'TR-STD');const l=prod(f);assert.equal(f.WM.bloccato('TR-STD'),10);esame(f,l,{c_SALD:'no;si;si'});unchanged(f,()=>ud(f,l,'RP',{rifiutata:4,motivo:'saldature'}),/cernita/);ud(f,l,'RP',{rifiutata:4,motivo:'saldature',cernita:'Controllati tutti i dieci pezzi'});
 assert.equal(status(f,l).residuo,4);assert.equal(f.WM.bloccato('TR-STD'),4);const b=held(f,l)[0];f.QM.rilavora({lotto:l.numero,udc:b.udc,data:D3,motivo:'Rifatte saldature',operatore:'Mario',ore:2,tariffa:20,materiali:8});const rw=l.rilavorazioni[0];unchanged(f,()=>f.QM.scarto({lotto:l.numero,udc:b.udc,data:D3,motivo:'salta'}),/rilavorazione/);
 f.QM.riesame({lotto:l.numero,rw:rw.id,data:D4,conformi:3,prova:'Controllo integrale dopo saldatura',operatore:'Anna',costo:5});assert.equal(status(f,l).residuo,1);const q=held(f,l)[0];f.QM.scarto({lotto:l.numero,udc:q.udc,data:D4,motivo:'cricca non riparabile'});assert.equal(f.WM.bloccato('TR-STD'),0);assert.equal(status(f,l).scarti,1);rf(f,l);assert.equal(status(f,l).stato,'chiuso');assert.equal(status(f,l).rilasciati,9);assert.equal(f.S.movimenti.filter(m=>m.tipo==='555').length,1);let k=f.QM.quadro().kpi;assert.equal(k.perdita,f.S.materiali['TR-STD'].std);assert.equal(k.nonQualita,53+k.perdita);assert.equal(k.totale,65+k.perdita);quadra(f);
});
test('danno noto impedisce A anche con campione conforme; Q2 e valutazione per quantità decisa',()=>{
 const f=fixture();cfg(f);const o=po(f),l=ricevi(f,o,40,{danneggiati:5});ricevi(f,o,60);esame(f,l);unchanged(f,()=>ud(f,l),/danno/);ud(f,l,'RP',{rifiutata:5,motivo:'Danno visibile',cernita:'Misurati e separati tutti'});const v=f.QM.quadro().valutazioni[0];assert.equal(v.ricevuto,100);assert.equal(v.deciso,40);assert.equal(v.ppm,125000);assert.equal(f.QM.Q().avvisi[0].tipo,'Q2');assert.equal(f.WM.bloccato('FERRO'),65);quadra(f);
});
test('configurazione opt-in e snapshot; disattivazione non libera i lotti in essere',()=>{
 const f=fixture();cfg(f);const l=ricevi(f,po(f));cfg(f,'FERRO',{data:D2,n:5,ac:2});assert.equal(l.campione,3);assert.equal(l.ac,0);f.QM.configura({materiale:'FERRO',attivo:'no',data:D2});assert.equal(f.WM.bloccato('FERRO'),100);assert.equal(f.QM.pianoEntrata('FERRO','01',D3,20),null);assert.equal(l.operativo,true);
});
test('quarantena indisponibile: annulla l’operazione 101 senza scritture parziali',()=>{
 const f=fixture();cfg(f);const o=po(f);const q=f.S.wm.ubicazioni['Q-ZONE'];q.blocco='INV';f.N.salva();unchanged(f,()=>ricevi(f,o),/quarantena bloccata/);quadra(f);
});
test('Control Tower e monitor QM leggono lotti senza modificare stato; previsioni entrate QM',()=>{
 const f=fixture();cfg(f);const o=po(f);o.consegna=D4;f.N.salva();const l=ricevi(f,o,40);const prima=JSON.stringify(f.S);const p=f.WM.controlTower({data:D2});assert.equal(JSON.stringify(f.S),prima);assert.ok(JSON.stringify(p).includes('Qualità QM'));assert.ok(JSON.stringify(p).includes(l.numero));assert.ok(JSON.stringify(p).includes('Arrivo da controllare'));
});
test('schermate operative QM e monitor renderizzabili',()=>{
 const f=fixture();cfg(f);const l=ricevi(f,po(f));const js=read('app/blueprints/erp_qualita/static/qm-pagine.js');for(const [pagina,atteso] of [['piani','Controllo qualità operativo'],['lotti','valori separati da ;'],['decisione','Decisione d’impiego'],['avvisi','Avvisi qualità'],['report','Totale non qualità']]){f.window.LAB_PAGINA.pagina=pagina;vm.runInContext(js,f.context);assert.ok(f.lab.innerHTML.includes(atteso),pagina);}
 esame(f,l,{c_VIS:'no;si;si'});ud(f,l,'R',{motivo:'Difetti'});f.window.LAB_PAGINA.pagina='decisione';vm.runInContext(js,f.context);assert.ok(f.lab.innerHTML.includes('Registra rilavorazione'));f.window.LAB_PAGINA.pagina='monitor';f.lab.dataset.monitorVista='qm';f.context.location.pathname='/vuoto/magazzino/monitor';vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);assert.ok(f.lab.innerHTML.includes('Quality Management'));
});
test('rifiuto totale e avviso 8D non chiudibile prima della disposizione',()=>{
 const f=fixture();cfg(f,'TR-STD');const l=prod(f);esame(f,l,{c_SALD:'no;no;si'});ud(f,l,'R',{motivo:'Cricche diffuse nella saldatura'});const a=f.QM.Q().avvisi[0];assert.equal(a.tipo,'Q3');f.QM.aggiornaAvviso({avviso:a.numero,data:D3,d3:'Quarantena',d4:'Regolazione corrente errata',d5:'Corretto il parametro',d7:'Check list taratura'});unchanged(f,()=>f.QM.chiudiAvviso({avviso:a.numero,data:D3,efficacia:'Prova'}),/disposizioni/);for(const q of held(f,l)){f.QM.scarto({lotto:l.numero,udc:q.udc,data:D4,motivo:'Non riparabile'});}f.QM.chiudiAvviso({avviso:a.numero,data:D4,efficacia:'Tre lotti successivi conformi'});assert.equal(a.stato,'chiuso');assert.equal(status(f,l).scarti,10);quadra(f);
});
test('RMA collegata ad avviso Q1: nessun movimento o costo duplicato',()=>{
 const f=fixture();f.S.wm.reverse=[{id:'RMA-1',cliente:Object.keys(f.S.clienti)[0],mat:'TR-STD',qta:2,motivo:'Danno durante consegna',data:D2}];const m=JSON.stringify(f.S.movimenti),r=JSON.stringify(f.S.registrazioni);f.QM.avvisoRMA({rma:'RMA-1',data:D3});assert.equal(f.QM.Q().avvisi[0].rma,'RMA-1');assert.equal(f.QM.Q().avvisi[0].tipo,'Q1');unchanged(f,()=>f.QM.avvisoRMA({rma:'RMA-1',data:D3}),/già/);assert.equal(JSON.stringify(f.S.movimenti),m);assert.equal(JSON.stringify(f.S.registrazioni),r);
});
