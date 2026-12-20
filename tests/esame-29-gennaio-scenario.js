/* Giornata interamente nuova sui motori caricati dalle pagine Flask.
 * Solo test: simula la memoria ERP di jsdom; nessun file usato dagli allievi.
 * MSA_GENNAIO_V2_FINALE=/tmp/jan.json node tests/esame-29-gennaio-scenario.js
 */
'use strict';
const fs=require('fs'),path=require('path'),{JSDOM}=require('jsdom'),{execFileSync}=require('child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), D='2027-01-29';
const BASE=JSON.parse(fs.readFileSync(process.env.MSA_GENNAIO_V2_FINALE,'utf8'));
const prima=BASE.dopo;
assert.ok(!prima.ordini.some(o=>o.data===D),'inizio privo di documenti esame');
let memoria=JSON.stringify(prima),w,checks=0;
const BP=['erp_dati','erp_vendite','erp_acquisti','erp_produzione','erp_magazzino','erp_inventario','erp_spedizione','erp_innovazione','erp_qualita'];
const elenco=JSON.parse(execFileSync(process.env.PYTHON||'python3',['-c','import json;from app.pagine import LABORATORI as L;print(json.dumps({k:L[k]["js"] for k in '+JSON.stringify(BP)+'}))'],{cwd:root}).toString());
const KEY='ferro-transenne-fi-2026-erp-ft-civilistico';
const R=p=>fs.readFileSync(path.join(root,p),'utf8');
const ok=(b,m)=>{checks++;assert.ok(b,m);};
function apri(bp,pagina){
 if(w){memoria=w.localStorage.getItem(KEY)||memoria;w.close();}
 w=new JSDOM('<!doctype html><body><div id="lab"></div></body>',{url:'https://sim.local/vuoto/s4/x/'+pagina,runScripts:'outside-only'}).window;
 w.localStorage.setItem(KEY,memoria);w.confirm=()=>true;w.alert=()=>{};
 w.LAB_PAGINA={chiave:KEY,pagina,slot:'erp-ft'};
 w.eval(R('app/static/js/lab-motore.js'));
 elenco[bp].forEach(f=>w.eval(R(f[0]==='static'?'app/static/'+f[1]:'app/blueprints/'+f[0].replace('.static','')+'/static/'+f[1])));
 for(const f of ['erp_magazzino/static/w5-safety-logica.js','erp_spedizione/static/epal-logica.js','erp_spedizione/static/w5-international-logica.js','erp_inventario/static/w5-cycle-governance.js'])try{w.eval(R('app/blueprints/'+f));}catch(e){}
}
const S=()=>w.MSA_STATO_CORRENTE?w.MSA_STATO_CORRENTE():w.SD4.N.S;
const lab=()=>w.document.querySelector('#lab');
function fai(pref,vals,act=pref){
 for(const [k,v] of Object.entries(vals)){const el=lab().querySelector('#'+pref+'-'+k);assert.ok(el,'campo '+pref+'-'+k+' assente');if(el.type==='checkbox')el.checked=!!v;else el.value=String(v);el.dispatchEvent(new w.Event('change'));}
 const b=lab().querySelector('[data-prefisso="'+pref+'"] [data-azione="'+act+'"]');assert.ok(b,'bottone '+pref+'/'+act);b.click();
 const es=lab().querySelector('#'+pref+'-esito');const msg=es&&es.textContent.trim()?es:[...lab().querySelectorAll('.lab-esito')].filter(e=>e.textContent.trim()).at(-1);
 return (msg?msg.className+' '+msg.textContent:'');
}
function bene(r,m){ok(/lab-esito ok|✓/.test(r),m+': '+r.slice(0,800));}
function motore(fn,m){const r=fn();ok(true,m);return r;}
function safety(action,vals){
 const rootOps=w.document.createElement('div');rootOps.id='w5-ops';rootOps.dataset.kind='safety';w.document.body.append(rootOps);
 w.eval(R('app/blueprints/erp_magazzino/static/w5-operations-ui.js'));
 const f=rootOps.querySelector('form[data-action="'+action+'"]');
 for(const [k,v] of Object.entries(vals)){const el=f.elements.namedItem(k);assert.ok(el,k);el.value=v;}
 f.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
 ok(rootOps.querySelector('.w5-status').textContent.startsWith('REGISTRATO:'),'sicurezza UI: '+rootOps.querySelector('.w5-status').textContent);
 rootOps.remove();
}
function rf(tipo,n){
 apri('erp_magazzino','rf');let count=0;while(w.WM4.aperti().length){
  const t=w.WM4.aperti()[0];ok(t.tipo===tipo,'compito '+t.tipo+' atteso '+tipo);
  for(const [id,v] of [['rf-data',D],['rf-da',t.da],['rf-udc',t.udc||t.mat],['rf-qta',t.qta],['rf-a',t.a]])lab().querySelector('#'+id).value=String(v);
  lab().querySelector('#rf-ok').click();ok(S().wm.compiti.find(x=>x.numero===t.numero).stato==='confermato','RF '+t.numero+' '+lab().textContent.slice(-500));count++;
 } if(n!==undefined)ok(count===n,'numero compiti '+count+' attesi '+n);return count;
}
apri('erp_magazzino','scorte');
const sc=w.WM4.scorte().find(x=>x.mat==='FERRO'), q=sc.proposta;
ok(q>0&&q===sc.max-sc.disponibile,'riordino reale');
console.log('Riordino:',sc.giacenza,sc.max,q);
// A: nuova sicurezza
safety('check',{tipo:'DPI',data:D,turno:'1',oggetto:'corsie 01-03',operatore:'Allieva',esito:'idoneo',dettagli:'scarpe, guanti, gilet'});
safety('check',{tipo:'CARRELLO',data:D,turno:'1',oggetto:'C02',operatore:'Allieva',esito:'idoneo',dettagli:'forche, freni, luci e batteria controllati'});
// B: riordino, ingresso qualità nuovo, accettazione e deposito.
apri('erp_acquisti','ordini');bene(fai('me',{fornitore:'F100',materiale:'FERRO',qta:q,prezzo:'1',data:D,consegna:D}),'ordine riordino');
const ordineAcquisto=S().acquisti.at(-1), oa=ordineAcquisto.numero;
apri('erp_acquisti','entrate');bene(fai('mi',{ordine:oa,ddt:'DDT-AU-0129',lotto:'COL-0129',danneggiati:'0',data:D}),'101');
const lq=S().qm.lotti.at(-1);ok(lq.qta===q&&lq.data===D,'lotto nuovo della quantità esatta');
apri('erp_qualita','lotti');bene(fai('rs',{lotto:lq.numero,data:D,esaminati:lq.campione,c_DIAM:Array(lq.campione).fill('20').join(';'),c_SPES:Array(lq.campione).fill('2').join(';'),c_CERT:Array(lq.campione).fill('si').join(';'),c_VIS:Array(lq.campione).fill('si').join(';'),operatore:'Allieva',costo:'0'},'rs'),'risultati conformi');
apri('erp_qualita','decisione');bene(fai('ud',{lotto:lq.numero,data:D,codice:'A',rifiutata:'0',motivo:'Campione conforme e certificato verificato'},'ud'),'decisione A');
rf('PUTAWAY');ok(S().giacenze.FERRO===sc.max,'ferro riportato alla massima');
// C: ordine con disponibilità insufficiente, bloccato per credito prima dell'ATP
apri('erp_vendite','ordini');bene(fai('va',{cliente:'C400',materiale:'TR-STD',qta:'300',rif:'SIGMA-ESAME-0129',data:D,consegna:D}),'Sigma');
const sigma=S().ordini.at(-1);ok(sigma.credito.stato==='B'&&sigma.confermata===0,'Sigma credito bloccato e stock zero');
console.log('Sigma:',JSON.stringify(sigma.credito));
apri('erp_vendite','consegne');const failed=fai('vl',{ordine:sigma.numero,data:D});ok(/lab-esito ko/.test(failed)&&/credit/i.test(failed),'tentata consegna bloccata dal credito');
// D: micro-produzione reale di un pezzo (nessun altro prodotto finito a stock).
apri('erp_produzione','ordini');bene(fai('co',{materiale:'TR-ALTA',qta:'1',data:D,fine:D}),'produzione campione');
const op=S().produzione.at(-1),prod=op.numero;
apri('erp_magazzino','compiti');bene(fai('sg',{ordine:prod,data:D}),'staging');rf('STAGING');
apri('erp_produzione','avanzamento');bene(fai('pr',{ordine:prod,kg:op.piano.kg,data:D}),'261');
bene(fai('cf',{ordine:prod,attrezzaggio:op.piano.oreSet,ore:op.piano.ore,data:D}),'CO11N');
bene(fai('en',{ordine:prod,data:D}),'101 produzione');rf('PUTAWAY');
apri('erp_vendite','ordini');bene(fai('va',{cliente:'C200',materiale:'TR-ALTA',qta:'1',rif:'DELTA-ESAME-0129',data:D,consegna:D}),'Delta');
const delta=S().ordini.at(-1);ok(delta.credito.stato==='A'&&delta.confermata===1,'conferma Delta');
apri('erp_vendite','consegne');bene(fai('vl',{ordine:delta.numero,data:D}),'crea consegna Delta');const consegna=S().consegne.at(-1).numero;rf('PICK');
apri('erp_spedizione','imballo');bene(fai('im',{consegna,imballo:'EUR',perCollo:'50',data:D}),'imballo');
const collo=S().sped.colli.at(-1);
apri('erp_spedizione','trasporti');bene(fai('vt',{consegne:consegna,vettore:'V10',targa:'AB123CD',autista:'Mario Esempio',porto:'franco',data:D}),'trasporto del collo');
const trasporto=S().sped.trasporti.at(-1).numero;
const letto=collo.sscc.slice(0,-1)+((Number(collo.sscc.at(-1))+1)%10);
const errore=fai('ca',{sscc:letto,data:D,trasporto});
ok(/lab-esito ko/.test(errore)&&/SSCC/i.test(errore),'lettura discordante rifiutata: '+errore);
ok(!S().sped.colli.find(c=>c.sscc===collo.sscc).caricato,'collo non caricato');
console.log('Collo:',collo.sscc,collo.pesoLordo,letto,errore);
// E: risposta nuova allo stesso richiamo, non chiuderlo senza tutti i rientri.
apri('erp_qualita','report');const rec=S().tracciabilita.richiami.find(x=>x.stato==='aperto'), beta=w.QM4.trMonitor(D).richiami.find(x=>x.id===rec.id).report.clienti.find(x=>x.cliente==='C100');
bene(fai('trcontact',{pratica:rec.id,consegna:beta.consegna,data:D,riscontro:'confermato',nota:'Beta chiede i tempi di ritiro: conferma che le transenne restano isolate; in attesa di istruzioni.'},'contact'),'richiamo aggiornato');
// F: consegne scritte, senza spedire gli ordini non autorizzati.
apri('erp_magazzino','monitor');safety('handover',{data:D,turno:'1',autore:'Allieva',ricevente:'Responsabile turno 2',note:'C01 fermo. Sigma ordine '+sigma.numero+' bloccato per credito: avvisato responsabile. Collo '+collo.sscc+' di Delta fermo per SSCC discordante; non caricare. Richiamo '+rec.id+' aperto: Beta chiede tempi di ritiro.'});
const dopo=JSON.parse(JSON.stringify(S()));
const risposte={riordino:{quantita:q,motivo:'massimo'},credito:{ordine:sigma.numero,decisione:'ferma'},collo:{sscc:collo.sscc,letto,decisione:'ferma'}};
const result=JSON.parse(execFileSync(process.env.PYTHON||'python3',['-c',
 'import json,sys; from app.blueprints.warehouse5.final_exam_v2 import fotografia,briefing,valuta; from app.blueprints.warehouse5.continuity_audit import profilo_gennaio; x=json.load(sys.stdin); f=fotografia(x["prima"],profilo_gennaio(x["dicembre"])); print(json.dumps({"eventi":briefing(f,x["dopo"]),"verbale":valuta(f,x["dopo"],x["risposte"]),"foto":f}))'],{cwd:root,input:JSON.stringify({prima,dopo,dicembre:BASE.prima,risposte})}).toString());
function dice(id,...pezzi){const e=result.eventi.find(e=>e.id===id);ok(!!e,'evento '+id);for(const p of pezzi)ok(e.blocchi.join(' ').includes(String(p)),'il testo di '+id+' deve dire '+p+' come il gestionale');}
dice('turno','C02','29/01/2027');
dice('riordino',sc.giacenza+' kg',sc.max+' kg',q+' kg',ordineAcquisto.prezzo+' €/kg',lq.campione+' osservazioni',lq.piano.find(c=>c.cod==='DIAM').nominale+' mm',lq.piano.find(c=>c.cod==='SPES').nominale+' mm');
dice('credito',sigma.qta+' pezzi',sigma.credito.fido+' €',sigma.credito.esposizione+' €',sigma.numero,prima.clienti.C400.rischio,prima.giacenze['TR-STD']+' pezzi');
dice('collo',op.qta+' pezzo',op.piano.kg+' kg',op.piano.oreSet+' h',op.piano.ore+' h',collo.sscc,letto,collo.pesoLordo+' kg',delta.qta+' pezzo');
dice('richiamo',rec.id,beta.consegna);
ok(result.verbale.totale===100&&result.verbale.superato,'verbale reale '+JSON.stringify(result.verbale));
const out=process.env.MSA_ESAME_29_FINALE;
if(out)fs.writeFileSync(out,JSON.stringify({prima,dopo,risposte,foto:result.foto}));
w.close();console.log('OK Esame 29/01: '+checks+' controlli sui motori veri');
