'use strict';
// Supplier Quality: resi 122/161, sostituzioni, crediti e qualità fornitori.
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
const D6='2027-01-10',D7='2027-01-11',D8='2027-01-12';
function prepare(f,{q=100,r=20,fattura=false,tot=false,esito='rimborso',movimento='122'}={}){
 cfg(f);let o=po(f,'FERRO',q);o.consegna=D2;const l=ricevi(f,o);
 if(fattura)f.MM.fattura({ordine:o.numero,data:D2,qta:q,rif:'FT-SQ'});
 esame(f,l,{c_VIS:'no;si;si'});
 if(tot)ud(f,l,'R',{motivo:'Lotto interamente non conforme'});
 else ud(f,l,'RP',{rifiutata:r,motivo:'Danni e difetti',cernita:'Cernita di tutte le barre'});
 return {o,l,r:tot?q:r,esito,movimento};
}
function apri(f,p,x={}){f.QM.sqApri({lotto:p.l.numero,qta:p.r,movimento:p.movimento,esito:p.esito,motivo:'Non conforme da QA11',autorizzazione:'Accordo email venditore',data:D3,scadenza:D7,...x});return f.QM.sqCasi().at(-1);}
function reso(f,c){return f.S.resiFornitore.find(a=>a.sq===c.id);}
function fase(f,c){return f.QM.sqMonitor().casi.find(x=>x.id===c.id).fase;}
function confermaSQ(f,c,data=D4){f.WM.aperti().filter(t=>t.sq===c.id).forEach(t=>f.conferma(t,{data}));}
function ddt(f,c,x={}){return f.QM.sqDDT({pratica:c.id,ddt:'DDT-'+c.id,data:D4,...x});}
function ship(f,c,x={}){return f.QM.sqSpedisci({pratica:c.id,data:D4,...x});}
function credit(f,c,x={}){return f.QM.sqCredito({pratica:c.id,data:D5,rif:'NC-'+c.id,...x});}
function sost(f,c,x={}){f.QM.sqRicevi({pratica:c.id,data:D6,ddt:'DDT-SOST-'+c.id,colata:'COLATA-SOST',...x});return f.QM.lotto(c.sostituzione.lotto);}
function cons(f,c,x={}){return f.QM.sqCosti({pratica:c.id,data:D7,trasporto:40,movimentazione:10,amministrazione:5,richiesto:50,recuperato:30,evidenza:'RIMB-'+c.id,motivazione:'Accordo definitivo con fornitore',...x});}
function close(f,c,x={}){return f.QM.sqChiudi({pratica:c.id,data:D7,...x});}
function balance(f){quadra(f);f.S.registrazioni.forEach(r=>assert.ok(Math.abs(r.righe.reduce((z,x)=>z+(x.dareAvere==='DARE'?1:-1)*x.importo,0))<.011,r.numero));}
test('122 da quarantena: zero movimenti al momento RF e DDT, quantità scaricate solo alla spedizione',()=>{
 const f=fixture(),p=prepare(f),g=f.S.giacenze.FERRO,c=apri(f,p),a=reso(f,c),mv=f.S.movimenti.length,fi=f.S.registrazioni.length;
 assert.equal(a.movimento,'122');assert.equal(a.ordineReso,undefined);assert.equal(f.WM.bloccato('FERRO'),20);assert.equal(f.S.giacenze.FERRO,g);
 unchanged(f,()=>ddt(f,c),/Conferma/);
 const task=f.WM.aperti().find(t=>t.sq===c.id),b=f.WM.quanti(q=>q.sq===c.id)[0];
 unchanged(f,()=>f.WM.sblocca({udc:b.udc,data:D3}),/compito|Supplier/);unchanged(f,()=>f.WM.rottama({udc:b.udc,data:D3,motivo:'no'}),/Supplier/);unchanged(f,()=>f.WM.trasferisci({udc:b.udc,a:'GI-ZONE',data:D3}),/qualità/);
 unchanged(f,()=>f.conferma(task,{data:D4,qta:task.qta-1}),/quantità|integralmente/);
 confermaSQ(f,c);assert.equal(f.WM.bloccato('FERRO'),20);assert.equal(f.WM.quanti(q=>q.sq===c.id)[0].ubic,'GI-ZONE');assert.equal(f.SD.atp('FERRO').giacenza,g-20);
 ddt(f,c);assert.equal(f.S.movimenti.length,mv);assert.equal(f.S.registrazioni.length,fi);ship(f,c);
 assert.equal(f.S.giacenze.FERRO,g-20);assert.equal(f.WM.bloccato('FERRO'),0);assert.equal(p.o.qta,80);assert.equal(p.o.entrato,80);assert.equal(f.S.movimenti.at(-1).tipo,'122');assert.equal(f.S.movimenti.at(-1).qta,-20);assert.equal(status(f,p.l).resi,20);
 unchanged(f,()=>ship(f,c),/DDT/);rf(f,p.l);assert.equal(status(f,p.l).stato,'chiuso');assert.equal(fase(f,c),'consuntivo costi');balance(f);
});
test('161 crea ordine di reso e nota di credito FI per merce fatturata senza duplicare 101 o scorte',()=>{
 const f=fixture(),p=prepare(f,{fattura:true,movimento:'161'}),c=apri(f,p),a=reso(f,c);
 assert.ok(a.ordineReso);assert.equal(f.S.ordiniResoFornitore[0].numero,a.ordineReso);assert.equal(f.S.ordiniResoFornitore[0].stato,'prelievo');confermaSQ(f,c);ddt(f,c);ship(f,c);
 assert.equal(f.S.movimenti.at(-1).tipo,'161');assert.equal(f.S.ordiniResoFornitore[0].stato,'spedito');assert.equal(p.o.fatturato,100);assert.equal(fase(f,c),'nota di credito');
 unchanged(f,()=>cons(f,c),/nota di credito/);const im=f.S.giacenze.FERRO,mo=f.S.movimenti.length;credit(f,c);assert.equal(p.o.fatturato,80);assert.equal(a.notaCredito.imponibile,20*p.o.prezzo);assert.equal(f.S.giacenze.FERRO,im);assert.equal(f.S.movimenti.length,mo);assert.equal(f.N.saldo('22',p.o.fornitore),0);
 unchanged(f,()=>credit(f,c),/senza nota/);unchanged(f,()=>f.MM.stornoNotaCreditoReso({reso:a.riferimento,data:D5,motivo:'no'}),/Supplier Quality/);unchanged(f,()=>f.MM.stornoReso({reso:a.riferimento,data:D5,motivo:'no'}),/Supplier Quality/);balance(f);
});
test('quantità parziale, più pratiche sullo stesso lotto, nessuna duplicazione di UdC né di reso',()=>{
 const f=fixture(),p=prepare(f,{r:40}),c1=apri(f,p,{qta:12}),c2=apri(f,p,{qta:13});
 assert.notEqual(c1.id,c2.id);assert.equal(f.WM.quanti(q=>q.qm===p.l.numero&&q.qmInEsame).reduce((s,q)=>s+q.qta,0),40);
 unchanged(f,()=>apri(f,p,{qta:16}),/valore non valido/);
 for(const c of [c1,c2]){confermaSQ(f,c);ddt(f,c);ship(f,c);}
 assert.equal(f.WM.bloccato('FERRO'),15);assert.equal(status(f,p.l).resi,25);assert.equal(p.o.qta,75);assert.equal(p.o.entrato,75);balance(f);
});
test('sostituzione fatturata: obbligo NC, ricevimento dedicato, nuovo lotto controllato anche dopo disattivazione',()=>{
 const f=fixture(),p=prepare(f,{fattura:true,esito:'sostituzione'}),c=apri(f,p);confermaSQ(f,c);ddt(f,c);ship(f,c);
 unchanged(f,()=>sost(f,c),/nota di credito/);credit(f,c);assert.equal(p.o.qta,100);assert.equal(p.o.entrato,80);assert.equal(f.QM.sqRiservato(p.o.numero),20);
 f.QM.configura({materiale:'FERRO',attivo:'no',data:D5});unchanged(f,()=>f.MM.entrata({ordine:p.o.numero,qta:20,data:D6}),/riservata/);
 const l=sost(f,c);assert.equal(l.operativo,true);assert.notEqual(l.numero,p.l.numero);assert.equal(l.sostituzioneDi,c.id);assert.equal(f.QM.sqRiservato(p.o.numero),0);assert.equal(f.WM.bloccato('FERRO'),20);assert.equal(fase(f,c),'controllo sostituzione');
 unchanged(f,()=>close(f,c),/Completa/);esame(f,l,{data:D6});ud(f,l,'A',{data:D6});f.WM.aperti().filter(t=>t.qm===l.numero).forEach(t=>f.conferma(t,{data:D7}));assert.equal(fase(f,c),'consuntivo costi');cons(f,c);close(f,c);assert.equal(fase(f,c),'chiuso');assert.equal(f.QM.sqMonitor().fornitori[0].risposta,100);balance(f);
});
test('sostituzione non conforme: nuovo rifiuto, esito negativo su pratica originale',()=>{
 const f=fixture(),p=prepare(f,{esito:'sostituzione',tot:true}),c=apri(f,p);confermaSQ(f,c);ddt(f,c);ship(f,c);const l=sost(f,c);esame(f,l,{data:D6,c_VIS:'no;si;si'});ud(f,l,'R',{data:D6,motivo:'Nuovamente difettosa'});
 const nuovo=apri(f,{l,r:l.qta,esito:'rimborso',movimento:'122'},{data:D6});confermaSQ(f,nuovo,D6);ddt(f,nuovo,{data:D6});ship(f,nuovo,{data:D6});cons(f,c);close(f,c);assert.match(fase(f,c),/non conforme/);assert.equal(f.QM.sqMonitor().fornitori[0].risposta,0);balance(f);
});
test('blocchi e date: reso solo QA11, no reso ordinario del lotto, protezione annullamento RF',()=>{
 const f=fixture(),p=prepare(f);
 unchanged(f,()=>apri(f,p,{scadenza:DATE}),/Data/);
 unchanged(f,()=>f.MM.preparaReso({ordine:p.o.numero,doc:p.l.doc,qta:10,data:D3,motivo:'no'}),/Supplier Quality/);
 const c=apri(f,p),t=f.WM.aperti().find(t=>t.sq===c.id);
 unchanged(f,()=>f.window.ST4.lt15({compito:t.numero,data:D3,motivo:'no'}),/QM/);
 unchanged(f,()=>f.N.movimento('FERRO',-p.r,D3,'122',c.reso,{sq:c.id,lotti:[{lotto:p.l.lotto,qta:p.r}]}),/non autorizzata/);
 unchanged(f,()=>cons(f,c),/spedizione/);
});
test('spedizione interrotta da blocco di zona, rollback esatto',()=>{
 const f=fixture(),p=prepare(f),c=apri(f,p);confermaSQ(f,c);ddt(f,c);f.S.wm.ubicazioni['GI-ZONE'].blocco='test';f.N.salva();unchanged(f,()=>ship(f,c),/zona spedizione/);assert.equal(f.WM.bloccato('FERRO'),20);balance(f);
});
test('indennizzo separato e cap, nota merce non può essere doppio recupero',()=>{
 const f=fixture(),p=prepare(f,{fattura:true}),c=apri(f,p);confermaSQ(f,c);ddt(f,c);ship(f,c);credit(f,c);
 unchanged(f,()=>cons(f,c,{richiesto:100}),/valore non valido/);unchanged(f,()=>cons(f,c,{recuperato:51}),/valore non valido/);unchanged(f,()=>cons(f,c,{evidenza:reso(f,c).notaCredito.rif}),/coincidente/);const reg=JSON.stringify(f.S.registrazioni);cons(f,c);close(f,c);
 const q=f.QM.quadro();assert.equal(q.supplier.costi.aggiuntivi,55);assert.equal(q.supplier.costi.recuperato,30);assert.equal(q.supplier.costi.netto,25);assert.equal(q.kpi.nonQualitaNetto,25);assert.equal(q.supplier.costi.creditiMerce,20*p.o.prezzo);assert.equal(JSON.stringify(f.S.registrazioni),reg);balance(f);
});
test('classifica dinamica: puntualità fotografata e pratica scaduta, letture senza effetti',()=>{
 const f=fixture(),p=prepare(f),c=apri(f,p,{scadenza:D4});let m=f.QM.sqMonitor();assert.equal(m.fornitori[0].puntualita,100);assert.equal(m.fornitori[0].risposta,null);assert.equal(m.fornitori[0].qualita,80);
 f.stock('01-01-1',1,'giorno-seguente',D5);const b=JSON.stringify(f.S);m=f.QM.sqMonitor();assert.equal(m.scaduti,1);assert.equal(m.fornitori[0].risposta,0);assert.equal(m.fornitori[0].indice,73);assert.equal(m.fornitori[0].classe,'C');assert.equal(JSON.stringify(f.S),b);
});
test('Control Tower e ATP: non si conta la sostituzione come stock futuro disponibile anche a piano disattivato',()=>{
 const f=fixture(),p=prepare(f,{esito:'sostituzione'}),c=apri(f,p);confermaSQ(f,c);ddt(f,c);ship(f,c);f.QM.configura({materiale:'FERRO',attivo:'no',data:D4});
 const prima=JSON.stringify(f.S),ct=f.WM.controlTower({data:D4,giorni:10});assert.equal(JSON.stringify(f.S),prima);assert.ok(JSON.stringify(ct).includes(c.id));assert.ok(JSON.stringify(ct).includes('Sostituzione prevista'));assert.ok(JSON.stringify(ct).includes('Arrivo da controllare'));assert.ok(!f.SD.disponibilita('FERRO',1000).arrivi.some(a=>a.fonte.includes(p.o.numero)));
});
test('interfacce QM: operatore, monitor e report Supplier Quality',()=>{
 const f=fixture(),p=prepare(f),c=apri(f,p),js=read('app/blueprints/erp_qualita/static/qm-pagine.js');f.window.LAB_PAGINA.pagina='decisione';vm.runInContext(js,f.context);assert.ok(f.lab.innerHTML.includes('Supplier Quality Management'));assert.ok(f.lab.innerHTML.includes(c.id));assert.ok(f.lab.innerHTML.includes('Numero DDT'));f.window.LAB_PAGINA.pagina='report';vm.runInContext(js,f.context);assert.ok(f.lab.innerHTML.includes('Non qualità netta'));assert.ok(f.lab.innerHTML.includes('Ricevimenti puntuali'));f.window.LAB_PAGINA.pagina='monitor';f.lab.dataset.monitorVista='qm';f.context.location.pathname='/vuoto/s4/magazzino/monitor';vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);assert.ok(f.lab.innerHTML.includes('Gestisci pratiche'));assert.ok(f.lab.innerHTML.includes(c.id));
});
test('annulla prima del prelievo: conserva quarantena e rende nuovamente selezionabili le quantità',()=>{
 const f=fixture(),p=prepare(f,{movimento:'161'}),c=apri(f,p),mv=JSON.stringify(f.S.movimenti),regs=JSON.stringify(f.S.registrazioni);f.QM.sqAnnulla({pratica:c.id,data:D3,motivo:'Accordo da correggere'});assert.equal(fase(f,c),'annullato');assert.equal(f.QM.sqMonitor().aperti,0);assert.equal(f.WM.bloccato('FERRO'),20);assert.equal(f.S.ordiniResoFornitore[0].stato,'annullato');assert.equal(JSON.stringify(f.S.movimenti),mv);assert.equal(JSON.stringify(f.S.registrazioni),regs);
 const c2=apri(f,p);assert.notEqual(c.id,c2.id);confermaSQ(f,c2);unchanged(f,()=>f.QM.sqAnnulla({pratica:c2.id,data:D4,motivo:'no'}),/conferma RF/);balance(f);
});
test('rimborso da contratto: adegua anche quantità e valore impegnati, con storico modifica ordine',()=>{
 const f=fixture(),p=prepare(f);f.MM.KA();const k={numero:'CONTR-SQ',tipo:'MK',qta:500,richiamato:100,valoreRichiamato:100*p.o.prezzo};f.S.contrattiAcq.push(k);p.o.contratto=k.numero;const c=apri(f,p);confermaSQ(f,c);ddt(f,c);ship(f,c);assert.equal(k.richiamato,80);assert.equal(k.valoreRichiamato,80*p.o.prezzo);assert.equal(p.o.sqRiduzioni[0].prima,100);assert.equal(p.o.sqRiduzioni[0].dopo,80);balance(f);
});
test('avviso 8D non si chiude mentre reso fisico o pratica economica sono in corso',()=>{
 const f=fixture(),p=prepare(f),c=apri(f,p),a=f.QM.Q().avvisi[0];f.QM.aggiornaAvviso({avviso:a.numero,data:D3,d3:'Quarantena',d4:'Regolazione macchina errata',d5:'Corretto il parametro',d7:'Check list taratura'});
 unchanged(f,()=>f.QM.chiudiAvviso({avviso:a.numero,data:D3,efficacia:'Prova'}),/Supplier Quality/);confermaSQ(f,c);ddt(f,c);ship(f,c);rf(f,p.l);unchanged(f,()=>f.QM.chiudiAvviso({avviso:a.numero,data:D4,efficacia:'Prova'}),/Supplier Quality/);cons(f,c);close(f,c);f.QM.chiudiAvviso({avviso:a.numero,data:D7,efficacia:'Controllati tre lotti nuovi'});assert.equal(a.stato,'chiuso');
});
