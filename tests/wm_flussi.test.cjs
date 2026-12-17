'use strict';
// Motori ERP reali, browser/storage isolati; nessun dispositivo fisico.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const files=['app/static/js/lab-motore.js','app/static/js/erp/nucleo.js','app/static/js/erp/ui.js','app/blueprints/erp_vendite/static/sd-logica.js','app/blueprints/erp_magazzino/static/wm-logica.js','app/blueprints/erp_spedizione/static/sp-logica.js','app/blueprints/erp_innovazione/static/in-logica.js','app/blueprints/erp_acquisti/static/mm-logica.js'];
const code=files.map(read),DATE='2027-01-05';
function fixture(){
  const local={},lab={dataset:{},innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],insertAdjacentHTML(where,html){this.innerHTML=where==='beforeend'?this.innerHTML+html:html+this.innerHTML;}};
  const window={LAB_PAGINA:{chiave:'test-sp',pagina:'trasporti'},dispatchEvent(){}};
  const context=vm.createContext({window,location:{pathname:'/spedizione/trasporti',search:''},URLSearchParams,CustomEvent:class {},localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>{local[k]=v;},removeItem:k=>{delete local[k];}},document:{scripts:[],getElementById:()=>lab,createElement:()=>({innerHTML:'',querySelector:()=>null})}});
  code.forEach(c=>vm.runInContext(c,context));
  const N=window.SD4.avvia('test-sp'),S=N.S,WM=window.WM4,SP=window.SP4,IN=window.IN4,SD=window.SD4;
  S.avviato='2027-01-01';S.quizContabile=false;WM.attiva({data:'2027-01-02'});SP.SP();window.MM4.P();
  function stock(b,qta,lotto='L1',dt='2027-01-03'){
    N.movimento('TR-STD',qta,dt,'101','ACQ-'+lotto,{lotto});
    if(b==='GR-ZONE')return WM.entrata('TR-STD',qta,dt,'ACQ-'+lotto,'',lotto);
    const q=WM.nuovoQuant(b,'TR-STD',qta,String(N.numero('udc')),dt,'ACQ-'+lotto);q.lotto=lotto;q.docOrigine='ACQ-'+lotto;N.salva();return q;
  }
  function consegna(qta,plan=true){
    const o={numero:String(N.numero('ordine')),cliente:Object.keys(S.clienti)[0],materiale:'TR-STD',qta,consegnato:0};
    S.ordini.push(o);
    const c={numero:String(N.numero('consegna')),tipo:'LF',ordine:o.numero,cliente:o.cliente,materiale:o.materiale,qta,data:DATE,pgi:false,wm:true};
    S.consegne.push(c);if(plan)WM.creaPrelievo(c,DATE);N.salva();return c;
  }
  function conferma(t,extra={}){return WM.conferma({compito:t.numero,da:t.da,udc:t.udc,a:t.a,qta:t.qta,data:DATE,risorsa:'MAG01 Marco',...extra});}
  function pick(c){S.wm.compiti.filter(t=>t.tipo==='PICK'&&t.consegna===c.numero&&t.stato==='aperto').forEach(t=>conferma(t));return c;}
  function pack(c,extra={}){SP.imballa({consegna:c.numero,imballo:'EUR',perCollo:10,data:DATE,...extra});return SP.colliDi(c.numero);}
  function tras(cs,extra={}){SP.creaTrasporto({consegne:cs.map(c=>c.numero).join(','),data:DATE,...extra});return SP.SP().trasporti.at(-1);}
  function load(x,t,extra={}){return SP.carica({sscc:x.sscc,trasporto:t.numero,data:DATE,...extra});}
  return {N,S,WM,SP,SD,IN,MM:window.MM4,window,context,lab,stock,consegna,conferma,pick,pack,tras,load,local,get w(){return S.wm;}};
}
function unchanged(f,act,re){const before=JSON.stringify(f.S),saved=JSON.stringify(f.local);assert.throws(act,re);assert.equal(JSON.stringify(f.S),before);assert.equal(JSON.stringify(f.local),saved);}
function quadra(f){assert.ok(f.WM.quadratura().every(q=>q.ok));}

function trasferimento(f,b,a,qta=10){
 const q=f.stock(b,qta,'L'+b);f.WM.trasferisci({udc:q.udc,a,data:DATE});return f.w.compiti.at(-1);
}
function esegui(f,t,inizio='08:00',fine='08:20',chiusura='08:12',car='C02'){
 f.WM.pianificaCompito({compito:t.numero,risorsa:'MAG01 Marco',carrello:car,data:DATE,inizio,fine});
 f.WM.avviaCompito({compito:t.numero,risorsa:'MAG01 Marco',carrello:car,data:DATE,ora:inizio});
 f.conferma(t,{carrello:car,ora:chiusura});
}

const cfg={data:DATE,inizio:'08:00',fine:'08:30'};
function traffico(f){
 return [trasferimento(f,'01-01-1','02-01-1'),trasferimento(f,'01-02-1','02-02-1'),trasferimento(f,'01-03-1','02-03-1')];
}
function verifica(r,p){
 const all=r.righe;
 const by=new Set(all.map(x=>x.compito));assert.equal(by.size,all.length);
 for(const x of all){
  assert.ok(x.inizio>=p.da&&x.fine<=p.a&&x.inizio>=x.pronto&&x.pronto>=x.rilascio);
  assert.equal(x.fine-x.inizio,x.secondiServizio+x.attesaCorsie);
  assert.equal(x.metri,x.vuoto+x.carico);
  assert.equal(x.attesaCorsie,x.fasi.reduce((s,f)=>s+f.attesa,0));
  let time=x.inizio;
  for(const z of x.fasi){assert.equal(z.attesaDa,time);assert.equal(z.inizio-z.attesaDa,z.attesa);assert.equal(z.fine-z.inizio,z.secondi);time=z.fine;}
  assert.equal(time,x.fine);
 }
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
  const a=all[i],b=all[j];if(a.carrello===b.carrello||a.risorsa===b.risorsa)assert.ok(a.fine<=b.inizio||b.fine<=a.inizio);
 }
 for(const z of r.zone){
  const events=z.fasi.flatMap(x=>[[x.inizio,1],[x.fine,-1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  let n=0,max=0;for(const ev of events){n+=ev[1];assert.ok(n>=0&&n<=z.capacita);max=Math.max(max,n);}
  assert.equal(n,0);assert.equal(max,z.piccoOccupazione);assert.ok(z.saturazione<=100);
 }
 for(const x of [...r.carrelli,...r.operatori])assert.ok(x.utilizzo===null||x.utilizzo<=100);
 for(const v of r.timeline)assert.equal(v.completati+v.inCorso+v.inCoda+v.nonRilasciati,r.metriche.completati+r.metriche.pendenti);
}
test('simulazione pura, ripetibile, congestione effettiva del modello, risorse e zone non sovrapposte',()=>{
 const f=fixture();traffico(f);const prima=JSON.stringify(f.S),saved=JSON.stringify(f.local);
 const p=f.WM.simulaFlussi(cfg),p2=f.WM.simulaFlussi(cfg);
 assert.equal(JSON.stringify(p),JSON.stringify(p2));assert.equal(JSON.stringify(f.S),prima);assert.equal(JSON.stringify(f.local),saved);
 assert.equal(p.standard.metriche.completati,3);assert.equal(p.adattiva.metriche.completati,3);
 assert.ok(p.standard.metriche.attesaCorsie>0);assert.ok(p.standard.zone.some(z=>z.piccoCoda>0));
 verifica(p.standard,p.parametri);verifica(p.adattiva,p.parametri);quadra(f);
 const zona=p.standard.zone.find(z=>z.fasi.some(x=>x.attesa>0)),fase=zona.fasi.find(x=>x.attesa>0);
 const a=f.WM.statoFlussi(p.standard,fase.attesaDa),z=a.zona.find(z=>z.id===zona.id);
 assert.ok(z.coda.includes(fase.carrello));assert.ok(a.mezzi.some(x=>x.carrello===fase.carrello&&x.stato==='In coda al segmento'));
});
test('what-if capacità 2: due accessi nel medesimo segmento ammessi solo nel modello e mai oltre il limite',()=>{
 const f=fixture();traffico(f);const a=f.WM.simulaFlussi(cfg),b=f.WM.simulaFlussi({...cfg,capacita:2});
 verifica(b.standard,b.parametri);verifica(b.adattiva,b.parametri);
 assert.ok(b.standard.zone.some(z=>z.capacita===2&&z.piccoOccupazione===2));assert.ok(b.standard.metriche.attesaCorsie<=a.standard.metriche.attesaCorsie);
 assert.ok(b.standard.zone.filter(z=>['GI','GR','Q','PSA','999','PARCO'].includes(z.id)).every(z=>z.capacita===1));
});
test('scaglionamento rilasci e orizzonte breve: niente missioni parziali, residuo spiegato',()=>{
 const f=fixture();traffico(f);const p=f.WM.simulaFlussi({...cfg,fine:'08:08',rilascio:5});
 for(const r of [p.standard,p.adattiva]){verifica(r,p.parametri);assert.ok(r.metriche.pendenti>0);assert.equal(r.metriche.completati+r.metriche.pendenti,3);assert.ok(r.pendenti.some(x=>/oltre fine/.test(x.motivo)));assert.ok(r.righe.every(x=>x.fine<=p.parametri.a));}
});
test('manutenzione mezzo e assenza operatore riducono la capacità, impegni preesistenti non vengono spostati',()=>{
 const f=fixture();const t1=trasferimento(f,'01-01-1','02-01-1'),t2=trasferimento(f,'01-02-1','02-02-1'),t3=trasferimento(f,'01-03-1','02-03-1');
 f.WM.programmaIndisponibilita({risorsaCarrello:'C|C01',motivo:'manutenzione',data:DATE,inizio:'08:00',fine:'08:10'});
 f.WM.programmaIndisponibilita({risorsaCarrello:'R|MAG01 Marco',motivo:'assenza',data:DATE,inizio:'08:00',fine:'08:10'});
 f.WM.pianificaCompito({compito:t1.numero,data:DATE,inizio:'08:12',fine:'08:27',risorsa:'MAG01 Marco',carrello:'C01'});
 const p=f.WM.simulaFlussi({...cfg,fine:'09:00',carrelli:['C01'],operatori:['MAG01 Marco']});
 for(const r of [p.standard,p.adattiva]){
  verifica(r,p.parametri);assert.equal(r.metriche.completati,2);assert.ok(r.righe.every(x=>x.inizio>=8*3600+27*60));assert.equal(r.carrelli[0].impegni,25*60);assert.equal(r.operatori[0].disponibili,35*60);
  assert.ok(r.esclusi.some(x=>x.compito===t1.numero&&/già pianificato/.test(x.motivo)));
 }
 assert.equal(f.WM.pianoCompito(t1.numero).inizio,'08:12');assert.ok(!f.WM.pianoCompito(t2.numero)&&!f.WM.pianoCompito(t3.numero));
});
test('compito in corso: non inventa un orario di rilascio del mezzo e non contabilizza tempi futuri',()=>{
 const f=fixture();const [t1,t2]=traffico(f);f.WM.pianificaCompito({compito:t1.numero,data:DATE,inizio:'08:00',fine:'08:15',risorsa:'MAG01 Marco',carrello:'C01'});
 f.WM.avviaCompito({compito:t1.numero,data:DATE,ora:'08:00',risorsa:'MAG01 Marco',carrello:'C01'});
 const p=f.WM.simulaFlussi({...cfg,carrelli:['C01'],operatori:['MAG01 Marco']});
 assert.equal(p.standard.metriche.completati,0);assert.equal(p.standard.metriche.pendenti,2);assert.equal(p.standard.carrelli[0].disponibili,0);assert.equal(p.standard.carrelli[0].utilizzo,null);
 assert.equal(f.WM.produttivitaTurno(cfg).operatori.find(x=>x.id==='MAG01 Marco').minuti,0);assert.equal(t2.stato,'aperto');
});
test('esclusione di scaffale bloccato, profilo incompatibile, futuro e operatore non abilitato',()=>{
 const f=fixture(),t1=trasferimento(f,'01-01-2','02-01-1'),t2=trasferimento(f,'01-02-1','02-02-1'),t3=trasferimento(f,'01-03-1','02-03-1');
 f.w.ubicazioni[t2.da].blocco='INV';t3.creato='2027-01-06';
 const p=f.WM.simulaFlussi({...cfg,carrelli:['C01'],operatori:['MAG04 Giulia']});
 assert.equal(p.standard.metriche.completati,0);assert.equal(p.standard.esclusi.length,3);
 assert.ok(p.standard.esclusi.some(x=>x.compito===t1.numero&&/abilitata/.test(x.motivo)));
 assert.ok(p.standard.esclusi.some(x=>x.compito===t2.numero&&/bloccata/.test(x.motivo)));
 assert.ok(p.standard.esclusi.some(x=>x.compito===t3.numero&&/futuro/.test(x.motivo)));
});
test('cross-docking con residuo: PUTAWAY solo dopo PICK, una UdC mai contemporaneamente su due mezzi',()=>{
 const f=fixture();f.w.crossDock=true;const [pa]=f.stock('GR-ZONE',30);f.consegna(10);f.consegna(10);
 const ps=f.w.compiti.filter(x=>x.crossDock&&x.stato==='aperto'),p=f.WM.simulaFlussi({...cfg,fine:'09:00'});
 assert.equal(ps.length,2);
 for(const r of [p.standard,p.adattiva]){
  verifica(r,p.parametri);const xs=ps.map(x=>r.righe.find(t=>t.compito===x.numero)),pu=r.righe.find(x=>x.compito===pa.numero);
  assert.ok(xs.every(Boolean)&&pu);assert.ok(pu.inizio>=Math.max(...xs.map(x=>x.fine)));assert.ok(xs[0].fine<=xs[1].inizio||xs[1].fine<=xs[0].inizio);
 }
 quadra(f);
});
test('due prelievi sulla stessa UdC: serializzati anche se più carrelli compatibili',()=>{
 const f=fixture();f.stock('01-01-1',20);f.consegna(5);f.consegna(5);
 const picks=f.w.compiti.filter(t=>t.tipo==='PICK');assert.equal(picks.length,2);assert.equal(picks[0].quant,picks[1].quant);
 const p=f.WM.simulaFlussi(cfg);assert.equal(p.standard.righe.length,2);assert.equal(p.adattiva.righe.length,2);
 for(const r of [p.standard,p.adattiva])assert.ok(r.righe[0].fine<=r.righe[1].inizio);
});
test('precedenza ondata rispettata fra UdC distinte; predecessore escluso impedisce simulazione seguenti',()=>{
 const f=fixture();const ts=traffico(f);ts.forEach((t,k)=>{t.ondata='ONDA-X';t.seq=k+1;});
 let p=f.WM.simulaFlussi(cfg);
 for(const r of [p.standard,p.adattiva]){assert.equal(r.righe.length,3);assert.ok(r.righe.every((x,k)=>k===0||x.inizio>=r.righe[k-1].fine));}
 f.w.ubicazioni[ts[0].da].blocco='INV';p=f.WM.simulaFlussi(cfg);
 assert.equal(p.standard.metriche.completati,0);assert.equal(p.standard.metriche.pendenti,2);assert.equal(p.standard.metriche.esclusi,1);
});
test('produttività registrata: separa conferme senza orario, attribuisce completamenti a un solo turno, clippa le durate',()=>{
 const f=fixture(),t1=trasferimento(f,'01-01-1','02-01-1'),t2=trasferimento(f,'01-02-1','02-02-1');
 esegui(f,t1,'13:45','14:05','14:00','C01');f.conferma(t2);
 const a=f.WM.produttivitaTurno({...cfg,inizio:'06:00',fine:'14:00'}),b=f.WM.produttivitaTurno({...cfg,inizio:'14:00',fine:'22:00'});
 assert.equal(a.completati,0);assert.equal(b.completati,1);assert.equal(a.nonDatati,1);assert.equal(b.nonDatati,1);
 assert.equal(a.carrelli.find(x=>x.id==='C01').minuti,15);assert.equal(b.carrelli.find(x=>x.id==='C01').minuti,0);
});
test('parametri non validi non cambiano lo stato e scenario vuoto è informativo',()=>{
 const f=fixture();const p=f.WM.simulaFlussi(cfg);assert.equal(p.backlog,0);assert.equal(p.standard.metriche.completati,0);assert.equal(p.adattiva.metriche.costo,0);
 for(const x of [{fine:'07:59'},{carrelli:[]},{operatori:['X']},{capacita:3},{rilascio:-1},{data:'2027-02-30'}])unchanged(f,()=>f.WM.simulaFlussi({...cfg,...x}),/turno|carrello|operatore|Capacità|Data/);
});
test('monitor flussi: confronto, controlli what-if, replay, mappa, costi e consuntivo renderizzati',()=>{
 const f=fixture();traffico(f);f.window.LAB_PAGINA.pagina='monitor';f.lab.dataset.monitorVista='flussi';f.lab.dataset.flData=DATE;
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 for(const x of ['Simulazione dinamica dei flussi','Confronto delle politiche','fl-simula','fl-time','Pianta congestione W100','Colli di bottiglia per zona','Cronologia del turno','Produttività registrata del turno'])assert.ok(f.lab.innerHTML.includes(x),x);
});
test('politica adattiva sfrutta la diversa posizione di partenza e riduce tragitto e tempo',()=>{
 const f=fixture(),t=trasferimento(f,'01-01-1','02-01-1');
 f.w.posCarrelli={C01:'03-05-1',C02:'01-01-1',C03:'PARCO'};
 const p=f.WM.simulaFlussi(cfg);
 assert.equal(p.standard.righe[0].compito,t.numero);assert.equal(p.standard.righe[0].carrello,'C01');
 assert.equal(p.adattiva.righe[0].carrello,'C02');assert.ok(p.delta.metri>0);assert.ok(p.adattiva.metriche.ultimo<p.standard.metriche.ultimo);
});
test('UdC impegnata in un piano esistente: secondo prelievo non simulato prima della conferma',()=>{
 const f=fixture();f.stock('01-01-1',20);f.consegna(5);f.consegna(5);const ts=f.w.compiti.filter(t=>t.tipo==='PICK');
 f.WM.pianificaCompito({compito:ts[0].numero,data:DATE,inizio:'08:00',fine:'08:15',risorsa:'MAG01 Marco',carrello:'C01'});
 const p=f.WM.simulaFlussi(cfg);
 for(const r of [p.standard,p.adattiva]){assert.equal(r.metriche.completati,0);assert.equal(r.metriche.esclusi,1);assert.equal(r.metriche.pendenti,1);assert.equal(r.pendenti[0].compito,ts[1].numero);assert.match(r.pendenti[0].motivo,/Precedenza/);}
});
test('controlli del monitor: simulazione con risorse selezionate, scrubbing e passo a evento, cambio politica',()=>{
 const f=fixture();traffico(f);f.window.LAB_PAGINA.pagina='monitor';f.lab.dataset.monitorVista='flussi';f.lab.dataset.flData=DATE;
 const elements=Object.fromEntries(['simula','data','inizio','fine','cap','ril','errore','time','snapshot','event-next','event-prev','next','prev','start','end','policy'].map(k=>['#fl-'+k,{value:'',innerHTML:'',textContent:''}]));
 Object.assign(elements['#fl-data'],{value:DATE});elements['#fl-inizio'].value='08:00';elements['#fl-fine'].value='09:00';elements['#fl-cap'].value='1';elements['#fl-ril'].value='0';
 f.lab.querySelector=k=>elements[k]||null;f.lab.querySelectorAll=k=>k==='[data-fl-check="car"]:checked'?[{value:'C01'},{value:'C02'}]:k==='[data-fl-check="ris"]:checked'?[{value:'MAG01 Marco'},{value:'MAG02 Sara'}]:[];
 vm.runInContext(read('app/blueprints/erp_magazzino/static/wm-pagine.js'),f.context);
 elements['#fl-simula'].onclick();assert.equal(f.lab.dataset.flCar,'C01,C02');assert.equal(f.lab.dataset.flRis,'MAG01 Marco,MAG02 Sara');assert.equal(f.lab.dataset.flSec,28800);
 elements['#fl-time'].value=28800;elements['#fl-event-next'].onclick();assert.ok(Number(elements['#fl-time'].value)>28800);assert.match(elements['#fl-snapshot'].innerHTML,/tempo simulato/);
 elements['#fl-event-prev'].onclick();assert.equal(Number(elements['#fl-time'].value),28800);
 elements['#fl-time'].value=28860;elements['#fl-time'].oninput();assert.match(elements['#fl-snapshot'].innerHTML,/08:01:00/);
 elements['#fl-policy'].value='standard';elements['#fl-policy'].onchange();assert.equal(f.lab.dataset.flPolicy,'standard');assert.match(f.lab.innerHTML,/value="standard" selected/);
});
