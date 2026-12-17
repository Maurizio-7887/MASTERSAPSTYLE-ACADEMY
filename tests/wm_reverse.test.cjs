'use strict';
// Motori ERP reali, browser/storage isolati; nessun dispositivo fisico.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const files=['app/static/js/lab-motore.js','app/static/js/erp/nucleo.js','app/static/js/erp/ui.js','app/blueprints/erp_vendite/static/sd-logica.js','app/blueprints/erp_magazzino/static/wm-logica.js','app/blueprints/erp_spedizione/static/sp-logica.js','app/blueprints/erp_innovazione/static/in-logica.js','app/blueprints/erp_fi/static/storni-logica.js'];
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
  return {N,S,WM,SP,SD,IN,window,context,lab,stock,consegna,conferma,pick,pack,tras,load,local,get w(){return S.wm;}};
}
function unchanged(f,act,re){const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);assert.throws(act,re);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);}
function quadra(f){assert.ok(f.WM.quadratura().every(q=>q.ok));}
function cliente(f,c,k){c.cliente=k;f.S.ordini.find(o=>o.numero===c.ordine).cliente=k;f.N.salva();return c;}
function pronta(f,bin,q,cli='C100',per=10,mat='TR-STD'){f.stock(bin,q,'L'+bin,undefined,mat);const c=cliente(f,f.consegna(q,true,mat),cli);f.pick(c);f.pack(c,{perCollo:per});return c;}
const preview=(f,t,x={})=>f.SP.tmsAnteprima({...f.SP.tmsDefault(t.numero),targa:t.targa||'AA123BB',data:DATE,ora:'08:00',...x});
const save=(f,m,x={})=>f.SP.tmsSalvaPiano({...m.parametri,firma:m.firma,...x});
function loadAll(f,t,ora='07:50'){t.consegne.flatMap(k=>f.SP.colliDi(k)).forEach(x=>f.load(x,t,{ora}));}
function parti(f,t,ora='08:00'){return f.SP.parti({trasporto:t.numero,data:DATE,ora});}
function evento(f,t,tipo,ora,extra={}){return f.SP.tmsRegistraEvento({trasporto:t.numero,tipo,data:DATE,ora,...extra});}
function pod(f,t,c,ora,extra={}){return f.SP.tmsRegistraPOD({trasporto:t.numero,consegna:c.numero,data:DATE,ora,esito:'consegnata',qta:c.qta,ricevente:'Mario Rossi',riferimento:'POD-'+c.numero,...extra});}
function viaggio(f,opts={}){const c=pronta(f,'01-01-1',10);const t=f.tras([c],{veicolo:'MOTRICE',targa:'AA123BB'});const m=preview(f,t,{kmTratte:'40;40',velocita:60,sosta:20,...opts});save(f,m);loadAll(f,t);parti(f,t);return {c,t,m};}
const D2='2027-01-06',D3='2027-01-07',D4='2027-01-08',D5='2027-01-09';
function invoice(f,c,data=DATE){f.SD.fattura({consegna:c.numero,data});return f.S.fatture.at(-1);}
function shipped(f,q=10,mat='TR-STD',bill=true){const c=pronta(f,'01-01-1',q,'C100',10,mat),t=f.tras([c]);loadAll(f,t);parti(f,t);return {c,t,fattura:bill?invoice(f,c):null};}
function claim(f,c,q=5,x={}){f.WM.reverseApri({consegna:c.numero,qta:q,origine:'CLIENTE',tipo:'DANNO',riferimento:'MAIL-1',motivo:'Danno durante consegna',data:D2,...x});return f.WM.reverseCasi().at(-1);}
const spese={trasporto:40,movimentazione:10,qualita:15,smaltimento:5};
function auth(f,r,x={}){return f.WM.reverseAutorizza({rma:r.id,data:D2,atteso:D3,vettore:'V10',...spese,perdita:80,...x});}
function receipt(f,r,x={}){return f.WM.reverseRicevi({rma:r.id,data:D3,qta:r.qta,ddt:'DDT-RESO-01',...x});}
function bins(f,r){return f.WM.quanti(q=>q.reverse===r.id&&q.reverseInEsame);}
function qc(f,r,b,buoni,x={}){return f.WM.reverseQualita({rma:r.id,udc:b.udc,buoni,data:D4,esame:'Telaio e misure',operatore:'MAG03 Luca',...x});}
function rf(f,r,data=D4){f.WM.aperti().filter(t=>t.reverse===r.id).forEach(t=>f.conferma(t,{data}));}
function nc(f,r,data=D4){return f.WM.reverseCredito({rma:r.id,data});}
function close(f,r,x={}){return f.WM.reverseConsuntivo({rma:r.id,data:D5,trasporto:45,movimentazione:8,qualita:12,smaltimento:4,...x});}
function balanced(f){quadra(f);f.S.registrazioni.forEach(r=>assert.ok(Math.abs(r.righe.reduce((s,x)=>s+(x.dareAvere==='DARE'?1:-1)*x.importo,0))<.011));}
function status(f,r){return f.WM.monitorReverse().casi.find(x=>x.id===r.id);}
test('monitor vuoto puro e percorso SD legacy invariato',()=>{
 const f=fixture(),before=JSON.stringify(f.S),saved=JSON.stringify(f.local);assert.equal(f.WM.monitorReverse().kpi.aperti,0);f.WM.controlTower({data:DATE});assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);
 const {c,fattura}=shipped(f);f.SD.reso({fattura:fattura.numero,qta:2,data:D2,motivo:'legacy'});const o=f.S.ordini.at(-1);f.SD.entrataReso({reso:o.numero,data:D3});assert.equal(f.WM.bloccato(c.materiale),0);assert.ok(f.WM.inUbic('GR-ZONE').some(q=>q.rif===o.numero));f.SD.notaCreditoReso({reso:o.numero,data:D3});balanced(f);
});
test('reclamo senza RMA autorizzata non modifica giacenze e riserva residuo anche in SD',()=>{
 const f=fixture(),{c,fattura}=shipped(f);const g=f.S.giacenze[c.materiale],mv=f.S.movimenti.length,regs=f.S.registrazioni.length,r=claim(f,c,6);
 assert.equal(r.stato,undefined);assert.equal(status(f,r).stato,'reclamo');assert.equal(f.S.giacenze[c.materiale],g);assert.equal(f.S.movimenti.length,mv);assert.equal(f.S.registrazioni.length,regs);
 unchanged(f,()=>claim(f,c,5),/residuo/);unchanged(f,()=>f.SD.reso({fattura:fattura.numero,qta:5,data:D2,motivo:'duplicato'}),/riservata/);
 f.WM.reverseRisolvi({rma:r.id,data:D3,motivo:'Accordo senza restituzione'});assert.equal(status(f,r).stato,'senza reso');const nr=claim(f,c,10);assert.ok(nr.id!==r.id);balanced(f);
});
test('rientro autorizzato, quarantena 651 unica, QC misto, RF, accredito e costi riconciliati',()=>{
 const f=fixture(),{c,fattura}=shipped(f),r=claim(f,c,5),start=f.S.giacenze[c.materiale];auth(f,r);const o=f.S.ordini.at(-1);assert.equal(o.reverse,r.id);assert.equal(fattura.resi,5);assert.equal(r.preventivo.totale,150);assert.equal(f.S.giacenze[c.materiale],start);
 unchanged(f,()=>f.SD.entrataReso({reso:o.numero,data:D3}),/Reverse Logistics/);
 receipt(f,r);assert.equal(f.S.giacenze[c.materiale],start+5);assert.equal(f.WM.bloccato(c.materiale),5);assert.equal(f.S.movimenti.filter(x=>x.tipo==='651').length,1);const b=bins(f,r)[0];assert.equal(b.qta,5);assert.equal(b.ubic,'Q-ZONE');assert.equal(b.lotto,'RESO-'+o.numero);assert.equal(f.WM.aperti().filter(t=>t.reverse===r.id).length,0);balanced(f);
 unchanged(f,()=>receipt(f,r),/non ancora ricevuto/);unchanged(f,()=>f.WM.sblocca({udc:b.udc,data:D3}),/Reverse Logistics/);unchanged(f,()=>f.WM.rottama({udc:b.udc,data:D3,motivo:'scorciatoia'}),/Reverse Logistics/);unchanged(f,()=>f.WM.trasferisci({udc:b.udc,a:'GI-ZONE',data:D3}),/Reverse Logistics/);unchanged(f,()=>nc(f,r),/qualità/);
 qc(f,r,b,3);assert.equal(f.WM.bloccato(c.materiale),0);assert.equal(f.S.giacenze[c.materiale],start+3);assert.equal(f.S.movimenti.filter(x=>x.tipo==='343').length,1);assert.equal(f.S.movimenti.filter(x=>x.tipo==='555').length,1);assert.equal(status(f,r).perdita,62.8);assert.equal(status(f,r).stato,'messa a posto');assert.equal(f.WM.aperti().filter(t=>t.reverse===r.id).length,1);balanced(f);
 unchanged(f,()=>f.WM.rottama({udc:b.udc,data:D4,motivo:'annulla sblocco'}),/Reverse Logistics/);unchanged(f,()=>close(f,r),/messa a posto/);
 rf(f,r);assert.equal(status(f,r).completati,3);assert.equal(status(f,r).stato,'nota di credito');nc(f,r);assert.equal(status(f,r).stato,'consuntivo');
 const mov=JSON.stringify(f.S.movimenti),regs=JSON.stringify(f.S.registrazioni);close(f,r);const st=status(f,r);
 assert.equal(st.stato,'chiuso');assert.equal(st.consuntivo.totale,131.8);assert.equal(st.consuntivo.scostamento,-18.2);assert.equal(st.preventivo.totale,150);assert.equal(JSON.stringify(f.S.movimenti),mov);assert.equal(JSON.stringify(f.S.registrazioni),regs);assert.equal(f.WM.monitorReverse().kpi.scarti,2);balanced(f);
});
test('causali, date, quantità, budget e autorizzazione mancante validati senza scritture',()=>{
 const f=fixture(),{c}=shipped(f,10,'TR-STD',false);
 for(const x of [{qta:0},{qta:'1,5'},{data:'2027-02-30'},{data:'2027-01-04'},{origine:'POD'},{tipo:'ZZ'},{motivo:''},{riferimento:''}])unchanged(f,()=>claim(f,c,5,x),/Quantità|data|Data|POD|causa|Descrizione|Riferimento/);
 const r=claim(f,c);unchanged(f,()=>auth(f,r),/fattura/);invoice(f,c,D2);
 unchanged(f,()=>auth(f,r,{atteso:DATE}),/Data/);unchanged(f,()=>auth(f,r,{trasporto:-2}),/trasporto/);auth(f,r);
 unchanged(f,()=>auth(f,r),/già/);unchanged(f,()=>receipt(f,r,{qta:3}),/coincidere/);unchanged(f,()=>receipt(f,r,{ddt:''}),/DDT/);receipt(f,r);
 const b=bins(f,r)[0];unchanged(f,()=>qc(f,r,b,6),/Pezzi/);unchanged(f,()=>qc(f,r,b,2,{esame:''}),/Controllo/);unchanged(f,()=>qc(f,r,b,2,{operatore:''}),/Addetto/);balanced(f);
});
test('RMA POD solo sulla quantità non consegnata e ricevimento dopo rientro TMS',()=>{
 const f=fixture(),{c,t}=viaggio(f);invoice(f,c);unchanged(f,()=>claim(f,c,1),/POD/);
 evento(f,t,'ARRIVO','08:40',{fermata:'C100',km:40});pod(f,t,c,'08:45',{esito:'parziale',qta:6,motivo:'4 non accettati'});evento(f,t,'RIPARTENZA','09:00',{fermata:'C100'});
 let m=f.WM.monitorReverse();assert.equal(m.consegne[0].clienteDisp,6);assert.equal(m.consegne[0].podDisp,4);assert.ok(m.avvisi.some(a=>/POD anomalo/.test(a.testo)));
 unchanged(f,()=>claim(f,c,5,{origine:'POD'}),/residuo/);const r=claim(f,c,4,{origine:'POD'});auth(f,r);assert.equal(f.WM.monitorReverse().consegne[0].podDisp,0);unchanged(f,()=>receipt(f,r),/rientro effettivo/);
 evento(f,t,'RIENTRO','09:45',{km:85});receipt(f,r);assert.equal(r.pod.esito,'parziale');assert.equal(f.WM.bloccato(c.materiale),4);balanced(f);
});
test('tutti conformi e tutti scartati, nessuna duplicazione del movimento',()=>{
 for(const b of [0,5]){const f=fixture(),{c}=shipped(f),r=claim(f,c);auth(f,r);receipt(f,r);const q=bins(f,r)[0];qc(f,r,q,b);unchanged(f,()=>qc(f,r,q,b),/ancora da ispezionare/);if(b)rf(f,r);nc(f,r);close(f,r);assert.equal(status(f,r).buoni,b);assert.equal(status(f,r).scarti,5-b);balanced(f);}
});
test('materiale serializzato: solo seriali della consegna e lotto specifico per scarto',()=>{
 const f=fixture(),{c}=shipped(f,4,'TR-ALTA'),r=claim(f,c,2);assert.equal(c.seriali.length,4);auth(f,r);
 unchanged(f,()=>receipt(f,r,{seriali:c.seriali[0]+','+c.seriali[0]}),/seriali/);unchanged(f,()=>receipt(f,r,{seriali:'SN999999,'+c.seriali[1]}),/seriali/);
 receipt(f,r,{seriali:c.seriali.slice(0,2).join(',')});const qs=bins(f,r);assert.equal(qs.length,2);assert.notEqual(qs[0].lotto,qs[1].lotto);qc(f,r,qs[1],0);qc(f,r,qs[0],1);const an=f.S.seriali[c.materiale];assert.equal(an[c.seriali[1]].stato,'uscito');assert.equal(an[c.seriali[0]].stato,'magazzino');assert.equal(an[c.seriali[2]].stato,'cliente');rf(f,r);nc(f,r);close(f,r);balanced(f);
});
test('roll back su errore storage, anche dopo movimento contabile e split QC',()=>{
 const f=fixture(),{c}=shipped(f),r=claim(f,c),orig=f.N.salva;f.N.salva=()=>{throw Error('guasto');};unchanged(f,()=>auth(f,r),/guasto/);f.N.salva=orig;
 let rr=f.WM.reverseCasi()[0];auth(f,rr);f.N.salva=()=>{throw Error('guasto');};unchanged(f,()=>receipt(f,rr),/guasto/);f.N.salva=orig;
 rr=f.WM.reverseCasi()[0];receipt(f,rr);let q=bins(f,rr)[0];f.N.salva=()=>{throw Error('guasto');};unchanged(f,()=>qc(f,rr,q,3),/guasto/);f.N.salva=orig;
 rr=f.WM.reverseCasi()[0];q=bins(f,rr)[0];qc(f,rr,q,3);rf(f,rr);nc(f,rr);close(f,rr);balanced(f);
});
test('monitor allarmi CT, costi corretti con storico e baseline invariata',()=>{
 const f=fixture(),{c}=shipped(f),r=claim(f,c);auth(f,r);assert.equal(f.WM.monitorReverse().kpi.aperti,1);receipt(f,r);assert.ok(f.WM.controlTower({data:D3}).allarmi.some(a=>a.area==='Reverse Logistics'&&a.rif===r.id));qc(f,r,bins(f,r)[0],2);rf(f,r);nc(f,r);close(f,r);unchanged(f,()=>close(f,r,{trasporto:1}),/Motivo/);close(f,r,{trasporto:1,motivo:'fattura trasportatore rettificata'});assert.equal(r.storicoConsuntivi.length,1);assert.equal(r.preventivo.totale,150);assert.equal(f.WM.monitorReverse().kpi.chiusi,1);balanced(f);
});
test('render monitor RMA e Control Tower senza modificare stato, campi operativi inclusi',()=>{
 const f=fixture(),{c}=shipped(f),r=claim(f,c);f.window.LAB_PAGINA.pagina='monitor';f.lab.dataset.monitorVista='reverse';
 const render=()=>{const before=JSON.stringify(f.S);vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);assert.equal(JSON.stringify(f.S),before);};
 render();assert.match(f.lab.innerHTML,/Autorizzazione RMA/);auth(f,r);render();assert.match(f.lab.innerHTML,/Ricevimento del reso/);receipt(f,r);render();assert.match(f.lab.innerHTML,/Pezzi conformi/);qc(f,r,bins(f,r)[0],1);render();assert.match(f.lab.innerHTML,/Messa a posto RF/);rf(f,r);nc(f,r);render();assert.match(f.lab.innerHTML,/Consuntivo di logistica inversa/);f.lab.dataset.monitorVista='tower';render();assert.match(f.lab.innerHTML,/Reverse Logistics · reclami e resi/);
});

test('protegge i documenti collegati dagli storni isolati e consente fattura sostitutiva prima della RMA autorizzata',()=>{
 const f=fixture(),{c,fattura}=shipped(f);const old=fattura.numero,r=claim(f,c);const ST=f.window.ST4;
 ST.vf11({fattura:old,data:D2});unchanged(f,()=>ST.vl09({consegna:c.numero,data:D2}),/RMA/);
 unchanged(f,()=>auth(f,r),/fattura/);const nf=invoice(f,c,D2);auth(f,r);assert.equal(r.fattura,nf.numero);
 receipt(f,r);qc(f,r,bins(f,r)[0],3);const t=f.WM.aperti().find(x=>x.reverse===r.id);unchanged(f,()=>ST.lt15({compito:t.numero,data:D4}),/RMA/);rf(f,r);nc(f,r);
 const numero=status(f,r).notaCredito;unchanged(f,()=>ST.vf11({fattura:numero,data:D5}),/RMA/);close(f,r);balanced(f);
});

test('agenda Control Tower mostra rientro futuro in quarantena, senza computarlo come scorta disponibile',()=>{
 const f=fixture(),{c}=shipped(f),r=claim(f,c);auth(f,r);const before=JSON.stringify(f.S),p=f.WM.controlTower({data:D2,giorni:5});
 assert.ok(p.agenda.some(a=>a.rif===r.id&&a.fase==='Reverse Logistics'&&a.data===D3&&a.qta===r.qta));
 assert.equal(JSON.stringify(f.S),before);assert.ok(f.WM.controlTower({data:D4}).allarmi.some(a=>a.rif===r.id&&a.livello==='critica'));assert.equal(f.WM.bloccato(c.materiale),0);balanced(f);
});
