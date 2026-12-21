/* Genera, dai casi versionati:
   - attesi.json          confronto lato docente e controllo delle prove (letto SOLO dal server);
   - elenco.json          titoli dei casi e delle operazioni, per il pannello docente;
   - static/var-prove.js  le prove come le vede il browser: documenti e caselle, SENZA risultati.
   Uso: node tests/genera-varianti-attesi.js   (con --check verifica soltanto che i file siano aggiornati) */
const fs=require('fs'),assert=require('assert'),{JSDOM}=require('jsdom');
const w=new JSDOM('',{runScripts:'outside-only'}).window;
const BASE='app/blueprints/varianti/',B=BASE+'static/';
const load=p=>w.eval(fs.readFileSync(p,'utf8'));
load('app/static/js/lab-motore.js');load('app/static/js/erp/norme-fiscali.js');
['parametri','conti','professionisti','catalogo','iva','banca','personale','estero','cespiti','bilancio','perfezionamenti'].forEach(f=>load(B+'var-'+f+'.js'));
load(BASE+'riservato/var-prove.js');
const tutti=w.VAR_CATALOGO.CASI.filter(c=>c.n>=19).sort((a,b)=>a.n-b.n);
const righe=rows=>rows.map(r=>r.slice(0,3));
const casi=tutti.map(c=>{
 const saldi=Object.fromEntries(c.verifiche.map(v=>[v[0],v[2]*(v[1]==='AVERE'?-1:1)]));
 const principale=(c.controlli||[]).find(x=>x[1]!==0)?.[0]||c.controlli?.[0]?.[0]||'10';
 return {n:c.n,titolo:c.titolo,matrix:c.matrix,gruppo:c.gruppo,prova:!!c.prova,principale,saldi,
  apertura:righe(c.aperturaRighe),operazioni:c.operazioni.map(o=>({id:o.id,titolo:o.titolo,data:o.data,doc:o.doc,stato:o.stato,evento:!!o.evento,righe:righe(o.righe()),valori:Object.fromEntries(o.campi.map(f=>[f[0],f[2]])),iva:o.iva||[],cespite:o.cespite||null}))};
});
// versione pubblica: niente valori attesi, niente righe, niente perché. Si dice solo se la casella vuole un numero, un testo o una data.
const tipo=v=>typeof v==='number'?'num':/^\d{4}-\d{2}-\d{2}$/.test(v)?'date':'text';
const pubbliche=tutti.filter(c=>c.prova).map(c=>({n:c.n,gruppo:c.gruppo,prova:true,titolo:c.titolo,codice:c.codice,cliente:c.cliente,icona:'📝',livello:c.livello,briefing:c.briefing,partenza:c.partenza,apertura:c.apertura,aperturaRighe:c.aperturaRighe,verifiche:[],
  operazioni:c.operazioni.map(o=>({id:o.id,titolo:o.titolo,tcode:o.tcode,doc:o.doc,dati:o.dati,evento:!!o.evento,cosa:'',data:o.data,stato:['Da registrare','Registrato'],campi:o.campi.map(f=>[f[0],f[1],null,'',tipo(f[2])])}))}));
const elenco=w.VAR_PROFESSIONISTI.CASI.concat(w.VAR_CATALOGO.CASI).sort((a,b)=>a.n-b.n).map(c=>({n:c.n,titolo:c.titolo,gruppo:c.gruppo||'casi',prova:!!c.prova,operazioni:c.operazioni.map(o=>({id:o.id,titolo:o.titolo.replace(/^Caso \d+ · /,'')}))}));
const uscite={[BASE+'elenco.json']:'[\n'+elenco.map(c=>JSON.stringify(c)).join(',\n')+'\n]\n',
 [BASE+'attesi.json']:'[\n'+casi.map(c=>JSON.stringify(c)).join(',\n')+'\n]\n',
 [B+'var-prove.js']:'/* GENERATO da tests/genera-varianti-attesi.js: non modificare a mano. Le prove senza le soluzioni, che stanno solo sul server. */\nwindow.VAR_PROVE='+JSON.stringify(pubbliche,null,1)+';\n'};
for(const [f,testo] of Object.entries(uscite)) if(process.argv.includes('--check')) assert.strictEqual(fs.readFileSync(f,'utf8'),testo,f+' non è aggiornato'); else fs.writeFileSync(f,testo);
console.log('OK '+casi.length+' casi, '+pubbliche.length+' prove senza soluzioni nel browser');
