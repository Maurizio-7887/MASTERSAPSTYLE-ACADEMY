/* Contratto di confronto docente riproducibile, non derivato dal lavoro dell'allievo. */
const fs=require('fs'),{JSDOM}=require('jsdom');
const w=new JSDOM('',{runScripts:'outside-only'}).window;
const B='app/blueprints/varianti/static/';
const load=p=>w.eval(fs.readFileSync(p,'utf8'));
load('app/static/js/lab-motore.js');load('app/static/js/erp/norme-fiscali.js');
['parametri','conti','professionisti','catalogo','iva','banca','personale','estero','cespiti','bilancio','perfezionamenti','motore'].forEach(f=>load(B+'var-'+f+'.js'));
const casi=w.VAR.CASI.filter(c=>c.n>=19).sort((a,b)=>a.n-b.n).map(c=>{
 const saldi=Object.fromEntries(c.verifiche.map(v=>[v[0],v[2]*(v[1]==='AVERE'?-1:1)]));
 const principale=(c.controlli||[]).find(x=>x[1]!==0)?.[0]||c.controlli?.[0]?.[0]||'10';
 const righe=rows=>rows.map(r=>r.slice(0,3));
 return {n:c.n,titolo:c.titolo,matrix:c.matrix,gruppo:c.gruppo,prova:!!c.prova,principale,saldi,
  apertura:righe(c.aperturaRighe),operazioni:c.operazioni.map(o=>({id:o.id,data:o.data,doc:o.doc,evento:!!o.evento,righe:righe(o.righe()),valori:Object.fromEntries(o.campi.map(f=>[f[0],f[2]])),iva:o.iva||[],cespite:o.cespite||null}))};
});
const out='[\n'+casi.map(c=>JSON.stringify(c)).join(',\n')+'\n]\n',path='app/blueprints/varianti/attesi.json';
if(process.argv.includes('--check')) require('assert').strictEqual(fs.readFileSync(path,'utf8'),out);else fs.writeFileSync(path,out);
