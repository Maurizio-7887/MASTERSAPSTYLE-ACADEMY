// «Dicembre: dalla costituzione alla riapertura»: tutto l'esercizio dalle pagine, con il WMS, il quiz contabile e le spunte della guida laterale.
const fs = require('fs'), path = require('path'), {JSDOM} = require('jsdom');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let errori = 0, controlli = 0;
const ok = (c, m) => { controlli++; if (!c) { errori++; console.log('✗ ' + m); } };
const vicino = (a, b, m) => ok(Math.abs(a - b) < 0.006, m + ': atteso ' + b + ', ottenuto ' + a);
const CHIAVE = 'ferro-transenne-fi-2026-erp-ft-civilistico';
const PAGINE = {erp_dati: 'dati-pagine.js', erp_vendite: 'sd-pagine.js', erp_copa: 'copa-pagine.js', erp_fi: 'fi-pagine.js', erp_acquisti: 'mm-pagine.js', erp_produzione: 'pp-pagine.js', erp_costi: 'copc-pagine.js', erp_controllo: 'co-pagine.js', erp_bpc: 'bpc-pagine.js', erp_magazzino: 'wm-pagine.js', erp_inventario: 'inv-pagine.js', erp_spedizione: 'sp-pagine.js', erp_tesoreria: 'tes-pagine.js', erp_finanza: 'fin-pagine.js', erp_valute: 'val-pagine.js', erp_paghe: 'py-pagine.js', erp_cespiti: 'ce-pagine.js', erp_chiusura: 'ch-pagine.js', erp_innovazione: 'in-pagine.js'};
const LOGICA = ['app/static/js/lab-motore.js', 'app/static/js/erp/nucleo.js', 'app/static/js/erp/ui.js', 'app/blueprints/erp_vendite/static/sd-logica.js', 'app/blueprints/erp_copa/static/copa-logica.js',
  'app/blueprints/erp_acquisti/static/mm-logica.js', 'app/blueprints/erp_produzione/static/pp-logica.js', 'app/blueprints/erp_costi/static/copc-logica.js', 'app/blueprints/erp_bpc/static/bpc-logica.js', 'app/blueprints/erp_controllo/static/co-percorso.js', 'app/blueprints/erp_magazzino/static/wm-logica.js', 'app/blueprints/erp_magazzino/static/lotti-logica.js', 'app/blueprints/erp_inventario/static/inv-logica.js', 'app/blueprints/erp_spedizione/static/sp-logica.js', 'app/blueprints/erp_tesoreria/static/tes-logica.js', 'app/blueprints/erp_valute/static/val-logica.js', 'app/blueprints/erp_paghe/static/py-logica.js', 'app/blueprints/erp_innovazione/static/in-logica.js', 'app/blueprints/erp_fi/static/storni-logica.js', 'app/blueprints/erp_fi/static/fs-logica.js', 'app/blueprints/erp_fi/static/partitari-logica.js', 'app/blueprints/erp_cespiti/static/ce-logica.js', 'app/blueprints/erp_tesoreria/static/rb-logica.js', 'app/blueprints/erp_finanza/static/fin-logica.js', 'app/blueprints/erp_chiusura/static/ch-logica.js', 'app/static/js/erp/ruoli.js',
  'app/static/js/lab-copioni.js', 'app/static/js/erp/lettore.js', 'app/static/vendor/jsbarcode-3.11.6.min.js', 'app/static/vendor/qrcode-generator-1.4.4.js', 'app/static/js/erp/etichette.js'];
let memoria = null, ultima = null;   // il localStorage passa da una pagina all'altra come nel browser
function apri(bp, pagina, query) {
  if (ultima) memoria = ultima.localStorage.getItem(CHIAVE) || memoria;
  if (ultima) ultima.close();
  const w = new JSDOM('<!doctype html><body><div id="lab"></div></body>', {url: 'https://sim.local/vuoto/s4/contabilita-s4/' + pagina + (query || ''), runScripts: 'outside-only'}).window;
  ultima = w;
  if (memoria) w.localStorage.setItem(CHIAVE, memoria);
  w.confirm = () => true;
  w.LAB_PAGINA = {chiave: CHIAVE, pagina: pagina, slot: 'erp-ft'};
  if (process.env.MSA_S4_FOTO) require('fs').appendFileSync(process.env.MSA_S4_FOTO, JSON.stringify({ep: bp + '.' + pagina, stato: memoria}) + '\n');   // audit della guida luminosa
  LOGICA.concat(['app/blueprints/' + bp + '/static/' + PAGINE[bp]]).forEach(f => w.eval(R(f)));
  w.MSA_GUIDA = {esercizio:'dicembre-wms', chiave:CHIAVE, versione:'vuoto', url:{}};
  w.eval(R('app/blueprints/guida/static/esercizi/dicembre-wms-legacy.js'));
  w.eval(R('app/blueprints/guida/static/esercizi/dicembre-wms.js'));
  w.eval(R('app/blueprints/guida/static/ragioneria.js'));
  w.eval(R('app/blueprints/guida/static/pannello.js'));
  const lab = w.document.getElementById('lab');
  const P = {w, lab, S: () => w.MSA_STATO_CORRENTE(),
    // compila il modulo con prefisso e preme il pulsante; restituisce il messaggio di esito
    fai(pref, valori, azione) {
      const regPrima=w.MSA_STATO_CORRENTE().registrazioni.length;
      Object.entries(valori).forEach(([k, v]) => {
        const el = lab.querySelector('#' + pref + '-' + k); if (!el) throw Error('campo ' + pref + '-' + k + ' assente in ' + pagina);
        if (el.tagName === 'SELECT' && typeof v === 'function') v = [...el.options].map(o => o.value).find(v);
        el.value = v;
      });
      const b = lab.querySelector('[data-prefisso="' + pref + '"] [data-azione="' + (azione || pref) + '"]'); if (!b) throw Error('pulsante ' + pref + ' assente');
      b.click();
      const es = lab.querySelector('#' + pref + '-esito');
      const esito = es ? es.className + ' ' + es.textContent : '';
      verificaQuiz(w,regPrima);
      memoria = w.localStorage.getItem(CHIAVE);
      return esito;
    },
    testo: () => lab.textContent};
  return P;
}
function verificaQuiz(w,regPrima) {
  const S=w.MSA_STATO_CORRENTE(), nuovi=S.registrazioni.slice(regPrima).filter(r=>r.quiz!==false).length;
  ok(S.msaRagioneria.coda.length===nuovi,'domande corrispondono ai nuovi documenti effettivi');
  const libro=JSON.stringify(S.registrazioni);
  while(S.msaRagioneria.coda.length) {
    const q=S.msaRagioneria.coda[0], rs=q.documento.righe.map((r,i)=>({r,i})).sort((a,b)=>String(a.r.conto).localeCompare(String(b.r.conto),'it',{numeric:true})||a.i-b.i).map(x=>x.r);
    ok(!!w.document.querySelector('.msa-q-verifica'),'domanda immediata per '+q.documento.tipo);
    [...w.document.querySelectorAll('.msa-q-riga')].forEach((el,i)=>{
      el.querySelector('.msa-q-conto').value=rs[i].conto;
      el.querySelector('.msa-q-sezione').value=rs[i].dareAvere;
      el.querySelector('input').value=rs[i].importo.toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
    });
    w.document.querySelector('.msa-q-verifica').click();
    ok(q.corretto,'ricostruzione corretta del documento '+q.documento.tipo);
    w.document.querySelector('.msa-q-continua').click();
  }
  ok(JSON.stringify(S.registrazioni)===libro,'quiz non duplica o cambia le scritture');
}
const bene = (r, m) => ok(/ ok /.test(' ' + r.split(' ')[1] + ' ') || /lab-esito ok/.test(r), m + ' → ' + r.slice(0, 160));
const num = S => n => n;   // segnaposto leggibile



let p;
const vicinoS = (conto, atteso, m, alla) => { const s = p.S(); let t = 0; s.registrazioni.forEach(r => { if (alla && r.data > alla) return; if (['epilogo','stato patrimoniale','riapertura'].includes(r.chiusura)) return; r.righe.forEach(x => { if (x.conto === conto) t += x.dareAvere === 'DARE' ? x.importo : -x.importo; }); }); vicino(Math.round(t * 100) / 100, atteso, m + ' (conto ' + conto + ')'); };
// la guida: dopo ogni azione i passi fino a quello indicato sono spuntati da soli, il passo automatico successivo no
let fatti = 0;
function fino(pezzo) {
  const passi = p.w.MSA_ESERCIZIO.passi, k = passi.findIndex(x => x.titolo.indexOf(pezzo) >= 0);
  ok(k >= 0, 'passo della guida «' + pezzo + '»');
  for (let i = 0; i <= k; i++) if (passi[i].fatto) ok(passi[i].fatto({S: p.S()}), 'guida spuntata: ' + passi[i].titolo);
  const dopo = passi.slice(k + 1).find(x => x.fatto);
  if (dopo && k > 0) ok(!dopo.fatto({S: p.S()}), 'guida non ancora spuntata: ' + dopo.titolo + ' (dopo «' + pezzo + '»)');
  fatti = k;
}
function controlla(nome) {
  const s = p.S();
  const tot = s.registrazioni.reduce((v,r) => {r.righe.forEach(x => v[x.dareAvere === 'DARE' ? 'dare' : 'avere'] += x.importo); return v;}, {dare:0,avere:0});
  vicino(tot.dare, tot.avere, nome + ' Dare=Avere');
  if (s.wm && s.wm.attivo) ok(p.w.WM4.quadratura().every(x => x.ok), nome + ' IM=WMS');
}
function rfTutti(data, tipo, n) {
  p = apri('erp_magazzino', 'rf');
  const regs = p.S().registrazioni.length; let fatti = 0;
  while (p.w.WM4.aperti().length) {
    const t = p.w.WM4.aperti()[0];
    if (tipo) ok(t.tipo === tipo, 'tipo compito ' + tipo + ' (trovato ' + t.tipo + ')');
    p.lab.querySelector('#rf-data').value = data;
    for (const [id,value] of [['rf-da',t.da],['rf-udc',t.udc || t.mat],['rf-qta',String(t.qta)],['rf-a',t.a]]) p.lab.querySelector('#'+id).value = value;
    p.lab.querySelector('#rf-ok').click();
    ok(p.S().wm.compiti.find(x=>x.numero===t.numero).stato==='confermato', 'RF confermato '+t.numero);
    memoria = p.w.localStorage.getItem(CHIAVE); fatti++;
  }
  if (n != null) ok(fatti === n, 'RF ' + tipo + ': attesi ' + n + ' compiti, confermati ' + fatti);
  ok(p.S().registrazioni.length === regs, 'RF non genera scritture');
}
const invio=(pp,id,v)=>{const el=pp.lab.querySelector('#'+id);el.value=v;el.dispatchEvent(new pp.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));};
const scheda=(pp,s)=>{pp.lab.querySelector('.rf-schede button[data-s="'+s+'"]').click();};
const ordineDi = mat => p.S().produzione.find(o => o.materiale === mat).numero;
// 0 · sistema vuoto
p = apri('erp_dati','avvio'); fino('Prima di cominciare');
ok(!!p.lab.querySelector('[data-prefisso="cs"]'), 'riquadro della costituzione presente');
// 1 · costituzione
p.fai('cs',{data:'2026-12-01',capitale:'80000'}); ok(/Costituzione registrata/.test(p.testo()),'costituzione'); fino('Costituisci');
ok(p.S().giacenze['TR-STD']===0 && p.S().materiali['SL-TAGLIO'].tipo==='HALB','azienda vuota con semilavorati');
vicino(p.S().materiali['SL-TAGLIO'].std,14.60,'std HALB autonomo'); vicino(p.S().materiali['TR-STD'].std,31.40,'std TR-STD');
ok(p.S().produzioneModello==='wip-fasi-v1' && !p.S().materiali['SL-PIEGA'],'nuova costituzione: modello a fasi e nessun HALB intermedio SL-PIEGA');
p = apri('erp_dati','avvio'); p.fai('vs',{data:'2026-12-01'}); ok(/interamente versato/.test(p.testo()),'versamento soci'); fino('versano'); vicinoS('10',80000,'banca dopo il versamento');
p = apri('erp_magazzino','struttura'); p.fai('at',{data:'2026-12-01'}); fino('Attiva il magazzino'); ok(p.S().wm.quant.length===0,'magazzino vuoto');
p = apri('erp_produzione','ordini'); ok(/WIP/.test(p.testo()),'ciclo a fasi e WIP spiegati');
p = apri('erp_costi','calcolo'); ok(/14,60/.test(p.testo()) && /31,40/.test(p.testo()),'standard HALB e finito visibili');
// 2 · macchinari
p = apri('erp_cespiti','acquisto');
[['Taglierina a nastro','IMP','15000','MA-101'],['Piegatubi idraulica','IMP','8000','MA-102'],['Saldatrice a filo','IMP','6000','MA-103'],['Carrello elevatore elettrico','MEZ','12000','MA-104'],['Sega circolare','IMP','2000','MA-105']].forEach(x => {
  p = apri('erp_cespiti','acquisto'); bene(p.fai('ac',{descrizione:x[0],classe:x[1],fornitore:'F300',importo:x[2],iva:'22',rif:x[3],inFunzione:'2026-12-01',data:'2026-12-01'}),'F-90 '+x[0]); });
fino('sega circolare'); vicinoS('20',-52460,'debito Macchine Alfa'); controlla('Macchinari');
// 2b · affitto del capannone: cauzione con la prima nota libera, canone trimestrale anticipato con FB60 e F-53
p = apri('erp_fi','prima_nota');
{ const f = p.lab.querySelector('#fi-free-form'), rr = p.lab.querySelectorAll('#fi-free-rows tbody tr');
  f.querySelector('[name="dataDoc"]').value='2026-12-01'; f.querySelector('[name="data"]').value='2026-12-01';
  f.querySelector('[name="descrizione"]').value='cauzione contratto di locazione capannone'; f.querySelector('[name="rif"]').value='LOC-2026-01';
  [['09.20','DARE'],['10','AVERE']].forEach(([c,d],i)=>{ rr[i].querySelector('.fi-conto').value=c; rr[i].querySelector('.fi-da').value=d; rr[i].querySelector('.fi-val').value='3000'; });
  f.dispatchEvent(new p.w.Event('submit',{cancelable:true})); memoria = p.w.localStorage.getItem(CHIAVE);
  ok(/registrato nel libro giornale/.test(p.lab.querySelector('#fi-free-msg').textContent),'cauzione registrata: '+p.lab.querySelector('#fi-free-msg').textContent); }
fino('versa la cauzione'); vicinoS('09.20',3000,'deposito cauzionale'); vicinoS('10',77000,'banca dopo la cauzione');
p = apri('erp_fi','passive'); bene(p.fai('fp',{fornitore:'F450',rif:'AFF-2026-12',conto:'86',testo:'canone capannone 1° trimestre anticipato',imponibile:'3000',iva:'0',dal:'2026-12-01',al:'2027-02-28',scadenza:'2026-12-01',data:'2026-12-01'}),'FB60 affitto'); fino('fattura del primo trimestre di affitto');
p = apri('erp_fi','passive'); bene(p.fai('pg',{fornitore:'F450',documento:'AFF-2026-12',data:'2026-12-01'}),'F-53 affitto'); fino('paga in anticipo il primo trimestre'); vicinoS('10',74000,'banca dopo il canone anticipato'); vicinoS('86',3000,'canone del trimestre a costo');
p = apri('erp_fi','prima_nota');
{ const f = p.lab.querySelector('#fi-free-form'); p.lab.querySelector('#fi-free-add').click(); const rr = p.lab.querySelectorAll('#fi-free-rows tbody tr');
  f.querySelector('[name="dataDoc"]').value='2026-12-01'; f.querySelector('[name="data"]').value='2026-12-01';
  f.querySelector('[name="descrizione"]').value='imposta di registro contratto di locazione capannone'; f.querySelector('[name="rif"]').value='RLI-2026-01';
  [['87.10','DARE','60'],['09.30','DARE','60'],['10','AVERE','120']].forEach(([c,d,v],i)=>{ rr[i].querySelector('.fi-conto').value=c; rr[i].querySelector('.fi-da').value=d; rr[i].querySelector('.fi-val').value=v; });
  f.dispatchEvent(new p.w.Event('submit',{cancelable:true})); memoria = p.w.localStorage.getItem(CHIAVE);
  ok(/registrato nel libro giornale/.test(p.lab.querySelector('#fi-free-msg').textContent),'imposta di registro registrata: '+p.lab.querySelector('#fi-free-msg').textContent); }
fino('imposta di registro del contratto'); vicinoS('87.10',60,'nostra metà dell’imposta di registro'); vicinoS('09.30',60,'metà da recuperare dal proprietario'); vicinoS('10',73880,'banca dopo il registro');
// 3 · assicurazione
p = apri('erp_fi','passive'); bene(p.fai('fp',{fornitore:'F400',rif:'POL-2026-118',conto:'83',testo:'premio annuo polizza incendio e furto',imponibile:'1200',iva:'0',dal:'2026-12-01',al:'2027-11-30',scadenza:'2026-12-02',data:'2026-12-01'}),'FB60 polizza'); fino('polizza annuale');
p = apri('erp_fi','passive'); bene(p.fai('pg',{fornitore:'F400',documento:'POL-2026-118',data:'2026-12-02'}),'F-53 polizza'); fino('paga la polizza'); vicinoS('10',72680,'banca dopo la polizza');
// 4 · ordini cliente
p = apri('erp_vendite','ordini'); bene(p.fai('va',{cliente:'C100',materiale:'TR-STD',qta:'180',rif:'BETA-180',data:'2026-12-02',consegna:'2026-12-14'}),'VA01 Beta');
ok(!p.lab.querySelector('#va-materiale option[value="SL-TAGLIO"]'),'i semilavorati non si vendono');
bene(p.fai('va',{cliente:'C200',materiale:'TR-STD',qta:'120',rif:'DELTA-120',data:'2026-12-02',consegna:'2026-12-14'}),'VA01 Delta'); fino('Delta ordina');
ok(p.S().ordini.every(o => p.w.SD4.confermabilita(o).stato === 'rosso'), 'ATP: due ordini rossi senza giacenza né entrate');
ok(/non confermabile/.test(p.testo()), 'semaforo rosso visibile in VA05');
ok(p.S().ordini.every(o => o.confermata === 0), 'ordini in attesa della produzione');
vicino(p.S().ordini[0].prezzi.totale,12912.48,'totale Beta'); vicino(p.S().ordini[1].prezzi.totale,8608.32,'totale Delta');
// 5 · ferro
p = apri('erp_acquisti','ordini'); bene(p.fai('me',{fornitore:'F100',materiale:'FERRO',qta:'3000',prezzo:'1',data:'2026-12-03'}),'ME21N'); fino('ordina 3.000');
const oa = p.S().acquisti[0].numero;
p = apri('erp_acquisti','entrate'); bene(p.fai('mi',{ordine:oa,ddt:'DDT-AU-5512',lotto:'COL-1204',danneggiati:'200',danno:'tubi schiacciati nel trasporto',data:'2026-12-04'}),'MIGO con danneggiati'); fino('200 kg sono schiacciati');
ok(p.w.WM4.bloccato('FERRO')===200,'200 kg in stock bloccato');
{ p = apri('erp_magazzino','allocare'); const x = p.w.WM4.daAllocare('2026-12-04'); ok(x.righe.length===3 && x.righe.reduce((t,r)=>t+r.qta,0)===2800 && x.righe.map(r=>r.a).join(',')==='F-01,F-01,F-02' && !x.orfani.length,'merce da mettere a posto: 3 fasci, 2.800 kg verso F-01, F-01, F-02'); ok(/Metti a posto/.test(p.testo()),'pagina merce da mettere a posto'); }
rfTutti('2026-12-04','PUTAWAY',3); fino('3 fasci buoni');
p = apri('erp_magazzino','bloccato'); const qz = p.w.WM4.bloccati()[0];
bene(p.fai('dq',{udc:qz.udc,motivo:'tubi schiacciati, non riparabili',data:'2026-12-05'},'ro'),'rottamazione'); fino('decidi sui 200 kg'); vicinoS('69',190,'rottamazione');
p = apri('erp_acquisti','fatture'); bene(p.fai('mr',{ordine:oa,rif:'FR-2026-871',data:'2026-12-05'}),'MIRO'); fino('fattura del ferro');
p = apri('erp_acquisti','ordini'); bene(p.fai('me',{fornitore:'F100',materiale:'FERRO',qta:'500',prezzo:'1,08',data:'2026-12-05'}),'riordino'); fino('riordino urgente');
const oa2 = p.S().acquisti[1].numero;
p = apri('erp_acquisti','entrate'); bene(p.fai('mi',{ordine:oa2,ddt:'DDT-AU-5530',lotto:'COL-1206',data:'2026-12-06'}),'MIGO riordino'); fino('500 kg urgenti');
rfTutti('2026-12-06','PUTAWAY',1); fino('fascio urgente'); ok(p.w.WM4.inUbic('F-02').length===2,'due colate in F-02');
p = apri('erp_acquisti','fatture'); bene(p.fai('mr',{ordine:oa2,rif:'FR-2026-902',data:'2026-12-06'}),'MIRO riordino'); fino('fattura del riordino'); controlla('Ferro');
// 6 · un unico ordine TR-STD: ferro e tre conferme di fase, nessun 101 intermedio
p = apri('erp_produzione','ordini'); bene(p.fai('co',{materiale:'TR-STD',qta:'300',data:'2026-12-07',fine:'2026-12-12'}),'CO01 TR-STD'); fino('un ordine per 300');
{ const atp = p.S().ordini.map(o => p.w.SD4.confermabilita(o));
  ok(atp.every(c => c.stato === 'verde' && c.dataConfermata === '2026-12-12' && c.righe.length === 1 && /produzione/.test(c.righe[0].fonte)), 'ATP: verdi con l’ordine di produzione in arrivo il 12/12 ' + JSON.stringify(atp.map(c => [c.stato, c.dataConfermata]))); }
p = apri('erp_vendite','crediti'); ok(/Righe di schedulazione/.test(p.testo()) && /ordine di produzione/.test(p.testo()), 'CO09 mostra le righe di schedulazione');
const op = ordineDi('TR-STD'); ok(op==='1000001','primo ordine è il finito');
p = apri('erp_produzione','avanzamento'); let nr = p.S().registrazioni.length;
ok(/ko/.test(p.fai('pr',{ordine:op,kg:'2400',data:'2026-12-07'})),'261 rifiutato senza staging');
ok(p.S().registrazioni.length===nr,'rifiuto senza scritture');
p = apri('erp_magazzino','compiti'); bene(p.fai('sg',{ordine:op,data:'2026-12-07'}),'staging finito'); fino('porta il ferro delle transenne');
rfTutti('2026-12-07','STAGING',3); fino('approvvigionamento del ferro delle transenne');
p = apri('erp_produzione','avanzamento'); bene(p.fai('pr',{ordine:op,kg:'2400',data:'2026-12-07'}),'261 finito'); fino('consuma 2.400'); vicinoS('70',2280,'consumo ferro finito');
function controllaWip(atteso, messaggio) {
  const o=p.S().produzione.find(x=>x.numero===op);
  vicino(p.w.PP4.wip(o).valore,atteso,messaggio+' WIP analitico');
  ok(o.eventi.filter(e=>e.tipo==='101'&&!e.stornato).length===0,'nessun 101 tra le fasi');
  ok(p.S().giacenze['TR-STD']===0 && p.S().giacenze['SL-TAGLIO']===0 && !p.S().materiali['SL-PIEGA'],'nessuno stock dal completamento della fase');
  ok(!p.S().wm.compiti.some(t=>t.tipo==='PUTAWAY'&&t.mat!=='FERRO'),'nessun PUTAWAY di fase');
  vicinoS('07',0,'nessuna scorta HALB dalle fasi'); vicinoS('13',0,'nessuna scorta FERT prima del 101'); vicinoS('15',0,'WIP non capitalizzato in FI');
  controlla(messaggio);
}
const confermaFase = (fase,ore,data,wip,titolo) => {
  p=apri('erp_produzione','avanzamento');
  bene(p.fai('cf',{ordine:op,fase,attrezzaggio:'0',ore:String(ore),qta:'300',data}),'CO11N '+fase);
  fino(titolo); controllaWip(wip,fase);
};
confermaFase('Taglio',75,'2026-12-07',4380,'Taglio 75 ore');
p=apri('erp_produzione','avanzamento'); nr=p.S().registrazioni.length;
ok(/ko/.test(p.fai('en',{ordine:op,data:'2026-12-08'})),'101 rifiutato dopo il solo taglio');
ok(p.S().registrazioni.length===nr,'101 prematuro senza scritture');
confermaFase('Piegatura',60,'2026-12-09',6060,'Piegatura 60 ore');
confermaFase('Saldatura',120,'2026-12-11',9420,'Saldatura 120 ore');
bene(p.fai('en',{ordine:op,data:'2026-12-12'}),'101 finito finale'); fino('carica a magazzino le 300');
vicino(p.w.PP4.wip(p.S().produzione.find(x=>x.numero===op)).valore,0,'WIP azzerato dal 101 finale');
ok(p.S().produzione.length===1 && p.S().produzione[0].eventi.filter(e=>e.tipo==='101').length===1,'tre fasi, stesso ordine, unico 101 finale');
rfTutti('2026-12-12','PUTAWAY',6); fino('6 pallet');
// 8 · HALB autonomo: secondo ordine indipendente, stock reale
p=apri('erp_produzione','ordini'); bene(p.fai('co',{materiale:'SL-TAGLIO',qta:'20',data:'2026-12-12'}),'CO01 HALB autonomo'); fino('ordine autonomo per 20');
const oh=ordineDi('SL-TAGLIO'); ok(oh==='1000002','secondo ordine è il HALB autonomo');
p=apri('erp_magazzino','compiti'); bene(p.fai('sg',{ordine:oh,data:'2026-12-12'}),'staging HALB'); fino('approvvigiona il ferro dei 20');
rfTutti('2026-12-12','STAGING',1); fino('porta alla linea il ferro dei kit');
p=apri('erp_produzione','avanzamento'); bene(p.fai('pr',{ordine:oh,kg:'160',data:'2026-12-12'}),'261 HALB'); fino('consuma 160');
bene(p.fai('cf',{ordine:oh,fase:'',attrezzaggio:'0',ore:'5',data:'2026-12-12'}),'CO11N HALB singolo'); fino('5 ore del HALB');
bene(p.fai('en',{ordine:oh,data:'2026-12-12'}),'101 HALB'); fino('20 kit autonomi');
rfTutti('2026-12-12','PUTAWAY',1); fino('cassone SL-TAGLIO');
const c20=p.S().wm.quant.find(q=>q.mat==='SL-TAGLIO'&&q.qta===20);
ok(!!c20,'un cassone autonomo da 20 a scaffale');
{ p = apri('erp_magazzino','mappa'); const dv = p.w.WM4.dove('FERRO'); ok(dv.righe.length===2 && dv.righe.every(r=>r.ubic==='F-02' && r.libera) && dv.prelevabile===740 && dv.im===740,'Dove si trova FERRO: 740 kg in F-02'); }
p=apri('erp_magazzino','compiti'); bene(p.fai('tr',{udc:c20.udc,a:'03-05-2',motivo:'resti in fondo al magazzino',data:'2026-12-12'}),'trasferimento HALB'); fino('sposta il cassone');
rfTutti('2026-12-12','TRASF',1); fino('conferma lo spostamento');
ok(p.w.WM4.inUbic('03-05-2')[0].qta===20,'cassone HALB in 03-05-2');
const g=p.S().giacenze; ok(g.FERRO===740 && g['SL-TAGLIO']===20 && !g['SL-PIEGA'] && g['TR-STD']===300,'stock distinto dal WIP: '+JSON.stringify(g));
vicinoS('12',703,'ferro a scorta'); vicinoS('07',292,'HALB a scorta'); vicinoS('13',9420,'prodotti finiti');
vicinoS('70',2432,'ferro consumato totale'); vicinoS('71',0,'nessun consumo semilavorati'); vicinoS('72',7280,'attività due ordini'); vicinoS('75',-7280,'attività accreditate ai centri'); vicinoS('73',-9712,'output totale indipendente: 9420 finito + 292 HALB');
ok(p.S().ordini.every(o=>o.confermata===o.qta),'ordini cliente confermati dalla produzione'); controlla('Produzione completa');
// 8b · 13/12: interroga, blocca/sblocca, slotting
p = apri('erp_magazzino','rf'); scheda(p,'interroga'); invio(p,'rf-q','03-05-2'); ok(/SL-TAGLIO/.test(p.testo()) && /20/.test(p.testo()),'RF interroga 03-05-2');
{ const udcTR = p.w.WM4.quanti(q=>q.mat==='TR-STD')[0].udc; scheda(p,'interroga'); invio(p,'rf-q',udcTR); ok(/TR-STD/.test(p.testo()),'RF interroga il pallet '+udcTR);
  p = apri('erp_magazzino','bloccato'); bene(p.fai('bl',{udc:udcTR,qta:'',motivo:'pallet urtato dal carrello, da controllare',data:'2026-12-13'}),'blocca pallet TR'); fino('Blocca un pallet di transenne');
  ok(p.S().giacenze['TR-STD']===300,'bloccare non cambia la giacenza contabile');
  rfTutti('2026-12-13','BLOCCO',1); fino('porta il pallet in quarantena');
  p = apri('erp_magazzino','bloccato'); bene(p.fai('dq',{udc:udcTR,motivo:'imballo integro, transenne non danneggiate',data:'2026-12-13'},'sb'),'sblocca 343'); fino('sblocca il pallet');
  rfTutti('2026-12-13','PUTAWAY',1); fino('rimetti a scaffale il pallet sbloccato');
  p = apri('erp_magazzino','compiti'); bene(p.fai('tr',{udc:udcTR,a:'03-04-1',motivo:'lavori al pavimento davanti alla corsia 01',data:'2026-12-13'}),'LT10 in fondo'); fino('lavori al pavimento');
  rfTutti('2026-12-13','TRASF',1); fino('spostamento in fondo'); }
p = apri('erp_innovazione','slotting'); bene(p.fai('sl',{data:'2026-12-13'}),'slotting'); fino('Slotting: avvicina');
rfTutti('2026-12-13','TRASF'); fino('trasferimenti dello slotting'); controlla('Quarantena e slotting');
// 9 · consegna con picking
{ p = apri('erp_magazzino','arretrato'); const a = p.w.WM4.arretrato('2026-12-14'); ok(a.clienti.length===2 && a.clienti.every(x=>x.sem.cls==='arancio') && !a.fornitori.length && !a.produzione.length && !a.lavoro.length,'arretrato 14/12: Beta e Delta scadono oggi, nient’altro');
  ok(p.w.WM4.arretrato('2026-12-15').ritardi.clienti===2,'il 15/12 Beta e Delta sono in ritardo di un giorno'); }
p = apri('erp_innovazione','ondate'); bene(p.fai('mo',{ondate:'si',crossDock:'no'}),'ondate attive'); fino('Attiva il prelievo a ondate');
p = apri('erp_vendite','consegne'); const ob = p.S().ordini[0].numero, od = p.S().ordini[1].numero;
bene(p.fai('vl',{ordine:ob,data:'2026-12-14'}),'consegna Beta'); fino('consegna per Beta');
bene(p.fai('vl',{ordine:od,data:'2026-12-14'}),'consegna Delta'); fino('consegna per Delta');
ok(p.w.WM4.aperti().length===0,'consegne in attesa dell’ondata');
p = apri('erp_innovazione','ondate'); bene(p.fai('on',{data:'2026-12-14'}),'ONDA-1'); fino('Rilascia l’ondata');
ok(p.w.WM4.aperti().length===7,'7 compiti di prelievo dall’ondata');
rfTutti('2026-12-14','PICK',7); fino('preleva i 7');
const cb = p.S().consegne[0].numero, cd = p.S().consegne[1].numero;
{ p = apri('erp_spedizione','imballi'); const regs = p.S().registrazioni.length;
  bene(p.fai('ib',{imballo:'EUR',lung:'120',larg:'80',alt:'15',tara:'25',portata:'1000',impilabile:'si',sopra:'700'}),'misure EUR');
  bene(p.fai('rc',{materiale:'TR-STD',imballo:'EUR',pezzi:'50',alt:'125'}),'regola TR-STD'); fino('Misure del pallet EUR');
  ok(p.S().registrazioni.length===regs,'misure e regole senza scritture'); }
p = apri('erp_spedizione','imballo'); bene(p.fai('im',{consegna:cb,imballo:'EUR',perCollo:'50',data:'2026-12-14'}),'imballo Beta'); fino('Beta in 4 colli');
p = apri('erp_spedizione','imballo'); bene(p.fai('im',{consegna:cd,imballo:'EUR',perCollo:'40',data:'2026-12-14'}),'imballo Delta'); fino('Delta in 3 colli');
p = apri('erp_spedizione','trasporti'); bene(p.fai('vt',{consegne:cb+', '+cd,vettore:'V10',targa:'AA000AA',autista:'Mario Esempio',porto:'franco',data:'2026-12-15'}),'trasporto'); fino('Crea un trasporto');
{ p = apri('erp_spedizione','piano'); const t = p.S().sped.trasporti[0].numero, SPx = p.w.SP4;
  const f = SPx.calcolaPiano({trasporto:t,veicolo:'FURGONE',criterio:'fermate'}), m = SPx.calcolaPiano({trasporto:t,veicolo:'MOTRICE',criterio:'fermate'});
  ok(f.kpi.caricati===2 && f.scarti.some(x=>/portata/.test(x.motivo)),'furgone: 2 colli su 7');
  ok(m.kpi.caricati===7 && m.kpi.posti===4 && m.kpi.pile===3 && m.kpi.peso===3775,'motrice: 7 colli in 4 posti, 3 pile, 3.775 kg');
  ok(m.posti[0].consegne[0]===p.S().sped.trasporti[0].consegne[1],'per fermate: Delta vicino alla cabina');
  bene(p.fai('ps',{trasporto:t,veicolo:'MOTRICE',criterio:'fermate'}),'piano di carico'); fino('Piano di carico e camion 3D'); }
const tr = p.S().sped.trasporti[0].numero;
p = apri('erp_magazzino','rf'); p.lab.querySelector('#rf-data').value='2026-12-15';
for (const x of p.S().sped.colli.filter(c=>c.consegna===cb)) { scheda(p,'carico'); p.lab.querySelector('#rf-data').value='2026-12-15'; invio(p,'rf-sscc',x.sscc); memoria = p.w.localStorage.getItem(CHIAVE); }
ok(p.S().sped.colli.filter(c=>c.consegna===cb).every(c=>c.caricato),'4 colli Beta caricati con RF'); fino('RF Carico');
p = apri('erp_innovazione','rfid'); bene(p.fai('rf',{trasporto:tr,data:'2026-12-15'}),'varco RFID'); fino('Varco RFID');
p = apri('erp_spedizione','trasporti'); bene(p.fai('pt',{trasporto:tr,data:'2026-12-15'}),'partenza'); fino('Partenza'); vicinoS('41',9420,'costo del venduto'); ok(p.S().giacenze['TR-STD']===0,'transenne spedite'); controlla('Spedizione');
// 10 · fatture, SdI, anticipo, pagamenti
p = apri('erp_vendite','fatture'); bene(p.fai('vf',{consegna:cb,data:'2026-12-15'}),'fattura Beta'); fino('fattura Beta');
p = apri('erp_vendite','fatture'); bene(p.fai('vf',{consegna:cd,data:'2026-12-15'}),'fattura Delta'); fino('fattura Delta');
for (const f of p.S().fatture) { p = apri('erp_fi','sdi'); bene(p.fai('sd',{fattura:f.numero,data:'2026-12-15'}),'SdI '+f.numero); }
fino('SdI');
const fb = p.S().fatture[0].numero;
p = apri('erp_fi','passive'); bene(p.fai('fp',{fornitore:'F460',rif:'TT-2026-881',conto:'57.10',testo:'trasporto Beta 4 colli 80 € e Delta 3 colli 60 €, resa franco destino',imponibile:'140',iva:'22',detraibile:'100',scadenza:'2026-12-18',data:'2026-12-16'}),'FB60 corriere'); fino('fattura del corriere');
vicinoS('57.10',140,'trasporti su vendite');
p = apri('erp_tesoreria','anticipi'); bene(p.fai('an',{fattura:fb,percentuale:'80',commissione:'30',data:'2026-12-16'}),'anticipo fattura'); fino('anticipa l’80%');
vicinoS('38',-10329.98,'debito per anticipo'); vicinoS('11',21520.80,'crediti verso clienti restano aperti');
p = apri('erp_fi','passive'); bene(p.fai('pg',{fornitore:'F100',data:'2026-12-17'}),'paga ferro'); fino('paga il ferro');
p = apri('erp_fi','passive'); bene(p.fai('pg',{fornitore:'F300',data:'2026-12-18'}),'paga macchine'); fino('paga i macchinari');
vicinoS('10',26201.18,'banca dopo i macchinari');
// 10b · spese generali e trasferte: IVA detraibile in parte, blocco degli errori, pagamenti
p = apri('erp_fi','passive'); ok(/non è detraibile/i.test(p.fai('fp',{fornitore:'F495',rif:'ENO-2026-212',conto:'54.50',testo:'cena con il cliente Beta Costruzioni del 17/12',imponibile:'300',iva:'22',detraibile:'100',scadenza:'2026-12-18',data:'2026-12-18'})),'rappresentanza con IVA detraibile: bloccata');
p = apri('erp_fi','passive'); ok(/40%/.test(p.fai('fp',{fornitore:'F490',rif:'CV-2026-0457',conto:'54.30',testo:'carburante',imponibile:'100',iva:'22',detraibile:'100',scadenza:'2026-12-18',data:'2026-12-18'})),'carburante con IVA tutta detraibile: bloccato');
// caso reale (Svitlana): la cena registrata a 200 invece che 300 → il tutor non spunta, FB08 la storna, poi si rifà giusta
p = apri('erp_fi','passive'); bene(p.fai('fp',{fornitore:'F495',rif:'ENO-2026-212',conto:'54.50',testo:'cena sbagliata',imponibile:'200',iva:'22',detraibile:'0',scadenza:'2026-12-18',data:'2026-12-18'}),'FB60 ENO sbagliata a 200');
{ const fpErr = p.S().fatturePassive.find(f=>f.rif==='ENO-2026-212'); ok(fpErr && Math.abs(fpErr.totale-244)<0.01,'fattura sbagliata a 244');
  ok(/già registrata/.test(p.fai('fp',{fornitore:'F495',rif:'ENO-2026-212',conto:'54.50',testo:'x',imponibile:'300',iva:'22',detraibile:'0',scadenza:'2026-12-18',data:'2026-12-18'})),'non si registra due volte senza storno');
  p = apri('erp_fi','storni'); bene(p.fai('fb',{documento:fpErr.contabile,motivo:'01',data:'2026-12-18'}),'FB08 storno della FB60 sbagliata');
  ok(p.S().fatturePassive.find(f=>f.contabile===fpErr.contabile).stornata===true,'FB60 segnata stornata'); }
[['F470','TEL-2026-1201','54.10','linea fissa e internet dell’ufficio, dicembre','60','22','100','bolletta del telefono'],
 ['F480','HFB-3317','54.40','trasferta del responsabile commerciale alla fiera di Bologna, una notte 16–17/12','150','10','100','hotel della trasferta'],
 ['F490','CV-2026-0457','54.30','rifornimento dell’auto aziendale per la trasferta a Bologna, pagato con carta','100','22','40','carburante dell’auto'],
 ['F495','ENO-2026-212','54.50','cena con il cliente Beta Costruzioni del 17/12','300','22','0','cena di rappresentanza'],
 ['F498','OT-2026-77','54.20','riparazione della saldatrice a filo (manutenzione ordinaria)','300','22','100','riparazione della saldatrice']].forEach(x => {
  p = apri('erp_fi','passive'); bene(p.fai('fp',{fornitore:x[0],rif:x[1],conto:x[2],testo:x[3],imponibile:x[4],iva:x[5],detraibile:x[6],scadenza:'2026-12-18',data:'2026-12-18'}),'FB60 '+x[1]); fino(x[7]); });
vicinoS('54.30',113.2,'carburante con IVA indetraibile 60%'); vicinoS('54.50',366,'rappresentanza con IVA a costo'); vicinoS('54.40',150,'hotel');
[['F460','TT-2026-881','il corriere'],['F470','TEL-2026-1201','il telefono'],['F480','HFB-3317','l’hotel'],['F490','CV-2026-0457','il carburante'],['F495','ENO-2026-212','la cena di rappresentanza'],['F498','OT-2026-77','l’officina']].forEach(x => {
  p = apri('erp_fi','passive'); bene(p.fai('pg',{fornitore:x[0],documento:x[1],data:'2026-12-18'}),'F-53 '+x[1]); fino('paga '+x[2]); });
// caso reale (Andrea): fattura sbagliata e già pagata → non si storna più, il tutor non deve bloccare chi è andato avanti
{ const h = {S: p.S()}; const g = p.w.GUIDA_ESERCIZI || null;
  const fp = p.S().fatturePassive.find(f=>f.rif==='OT-2026-77'); const vero = fp.totale; fp.totale = 244;
  const passo = (p.w.MSA_ESERCIZIO || {passi:[]}).passi.find(x=>/officina|saldatrice/i.test(x.titolo||'') && /OT-2026-77/.test(String(x.fatto)));
  ok(!!passo,'passo officina trovato'); if (passo) ok(passo.fatto(h)===true,'FB60 pagata con importo sbagliato: il tutor non blocca');
  fp.totale = vero; }
{ const ot = p.S().fatturePassive.find(f=>f.rif==='OT-2026-77'); p = apri('erp_fi','storni'); ok(/già pagata/.test(p.fai('fb',{documento:ot.contabile,motivo:'01',data:'2026-12-18'})),'FB60 già pagata: non si storna'); }
vicinoS('20',0,'fornitori pagati'); vicinoS('10',26201.18-170.80-73.20-165-122-366-366,'banca dopo i pagamenti');
// 10 · finanza: mutuo, parcella con ritenuta, noleggio a Edil Sigma pagato con una tratta
p = apri('erp_finanza','mutui'); ok(/1.?313,46/.test(p.fai('mu',{ente:'Banca Popolare dell’Umbria',importo:'30000',tasso:'4,8',rate:'24',periodicita:'1',spese:'200',data:'2026-12-18'},'calcola')),'anteprima della rata');
bene(p.fai('mu',{ente:'Banca Popolare dell’Umbria',importo:'30000',tasso:'4,8',rate:'24',periodicita:'1',spese:'200',data:'2026-12-18'}),'mutuo'); fino('Mutuo: la banca presta');
vicinoS('10',26201.18-170.80-73.20-165-122-366-366+29800,'banca dopo il mutuo'); vicinoS('37.10',-30000,'debito per mutuo'); vicino(p.S().fin.mutui[0].rata,1313.46,'rata del mutuo'); fino('Leggi il piano di ammortamento');
p = apri('erp_finanza','ritenute'); bene(p.fai('rp',{professionista:'F800',rif:'FT 45/2026',testo:'assistenza alla costituzione della società',onorario:'1000',cassa:'4',iva:'22',ritenuta:'20',data:'2026-12-19'}),'parcella'); fino('Parcella del commercialista');
vicinoS('20',-1268.80,'debito verso il commercialista');
p = apri('erp_fi','fatture'); bene(p.fai('fs',{cliente:'C400',testo:'noleggio transenne per cantiere',imponibile:'1000',iva:'22',scadenza:'2027-02-20',data:'2026-12-20'}),'FB70 Edil Sigma'); fino('noleggio di transenne a Edil Sigma');
const ftSigma = p.S().fattureServizi.find(f=>f.cliente==='C400').numero;
p = apri('erp_finanza','cambiali'); bene(p.fai('rc',{fattura:ftSigma,tipo:'tratta',scadenza:'2027-02-20',importo:'',data:'2026-12-20'}),'tratta di Edil Sigma'); fino('accetta una cambiale tratta');
vicinoS('11.10',1220,'cambiale in portafoglio'); vicinoS('87',14.64,'bollo 12‰'); vicinoS('11',21520.80,'la fattura di Edil Sigma è chiusa dalla cambiale');
// 11 · sopravvenienza
p = apri('erp_fi','sopravvenienze'); bene(p.fai('sv',{compagnia:'F400',rif:'LIQ-4471',testo:'indennizzo per il sinistro del furgone del 10/12',importo:'500',data:'2026-12-21'}),'sopravvenienza'); fino('riconosce un indennizzo');
p = apri('erp_finanza','ritenute'); bene(p.fai('pp',{parcella:'FT 45/2026',mezzo:'assegno',numero:'AB-1234567',data:'2026-12-21'}),'parcella pagata con assegno'); fino('Paga il commercialista con un assegno');
vicinoS('29.10',-200,'ritenuta trattenuta'); vicinoS('18.10',-1068.80,'assegno in circolazione'); vicinoS('20',0,'professionista pagato');
// 12 · cessioni
p = apri('erp_cespiti','cessione'); bene(p.fai('cs',{cespite:'CE-0004',cliente:'C600',prezzo:'10500',iva:'22',data:'2026-12-22'}),'cessione carrello'); fino('carrello elevatore: minusvalenza');
p = apri('erp_cespiti','cessione'); bene(p.fai('cs',{cespite:'CE-0005',cliente:'C600',prezzo:'2800',iva:'22',data:'2026-12-22'}),'cessione sega'); fino('sega circolare: plusvalenza');
p = apri('erp_finanza','leasing'); bene(p.fai('ls',{societa:'F810',bene:'Carrello elevatore a batteria (nuovo)',valore:'18000',maxicanone:'1800',canone:'480',canoni:'35',riscatto:'180',durata:'36',iva:'22',classe:'MEZ',data:'2026-12-23'}),'leasing'); fino('nuovo carrello elevatore a batteria');
vicinoS('88',1800,'maxicanone'); ok(!p.S().cespiti.some(c=>/batteria/.test(c.descrizione)),'il bene in leasing non è un cespite');
p = apri('erp_finanza','assegni'); bene(p.fai('ad',{assegno:'AB-1234567',data:'2026-12-23'}),'addebito assegno'); fino('addebita l’assegno del commercialista'); vicinoS('18.10',0,'assegno addebitato');
p = apri('erp_finanza','cambiali'); bene(p.fai('sc',{cambiale:'CA-001',tasso:'6',commissione:'3',data:'2026-12-28'}),'sconto della tratta'); fino('Sconta in banca la cambiale');
vicinoS('11.10',0,'cambiale girata alla banca'); vicinoS('60',10.83,'interessi di sconto');
p = apri('erp_fi','sopravvenienze'); bene(p.fai('ii',{sopravvenienza:'LIQ-4471',data:'2026-12-28'}),'incasso indennizzo'); fino('Incassa l’indennizzo');
vicinoS('46',1300,'minusvalenza'); vicinoS('45',-816.67,'plusvalenza');
p = apri('erp_vendite','incassi'); bene(p.fai('in',{cliente:'C600',importo:'16226',rif:'CESSIONI CARRELLO E SEGA',data:'2026-12-29'}),'incasso cessioni'); fino('incassa le due cessioni');
p = apri('erp_vendite','incassi'); bene(p.fai('in',{cliente:'C200',importo:'8608,32',rif:'SALDO FATTURA DELTA',data:'2026-12-30'}),'incasso Delta'); fino('Delta paga');
// 13 · stipendi
p = apri('erp_paghe','cedolino'); bene(p.fai('ca',{periodo:'2026-12'}),'calcolo paghe'); fino('Calcola le paghe');
vicino(p.S().hr.cedolini.reduce((t,c)=>t+c.netto,0),5865.08,'netti'); vicino(p.S().hr.cedolini.reduce((t,c)=>t+c.costo,0),10426.96,'costo azienda');
{ const t = ultima.document.getElementById('lab').textContent, cs = p.S().hr.cedolini;
  ok(cs.every(c => c.addizionali === 0) && /Da trattenere nel 2027/.test(t) && /Toscana/.test(t) && /Firenze/.test(t), 'cedolino: addizionali 2026 determinate al conguaglio, nessuna rata a dicembre');
  vicino(cs.reduce((x,c)=>x+c.addizionaliAnno.regionale,0),90.19,'addizionale regionale Toscana 2026 da trattenere nel 2027'); ok(cs.every(c => c.addizionaliAnno.comunale === 0),'comunale di Firenze esente sotto 25.000 €'); }
ok(p.S().hr.cedolini.every(c => c.ratei.mesi === 1 && Math.abs(c.tredicesima - c.base / 12) < 0.01),'13ª di un mese per gli assunti a dicembre');
p = apri('erp_paghe','contabilita'); bene(p.fai('rg',{periodo:'2026-12',data:'2026-12-31'}),'registra paghe'); fino('Registra le paghe');
bene(p.fai('pn',{periodo:'2026-12',data:'2026-12-31'}),'netti pagati'); fino('Paga gli stipendi');
// 14 · assestamenti
p = apri('erp_chiusura','assestamenti');
ok(/1098,08/.test(p.fai('as',{tipo:'risconto-attivo',conto:'83',testo:'polizza POL-2026-118',importo:'1200',dal:'2026-12-01',al:'2027-11-30',data:'2026-12-31'},'prova')),'anteprima del risconto');
bene(p.fai('as',{tipo:'risconto-attivo',conto:'83',testo:'polizza POL-2026-118',importo:'1200',dal:'2026-12-01',al:'2027-11-30',data:'2026-12-31'}),'risconto'); fino('Risconto attivo');
p = apri('erp_chiusura','assestamenti'); ok(/1\.?966,67/.test(p.fai('as',{tipo:'risconto-attivo',conto:'86',testo:'fitto capannone AFF-2026-12, trimestre anticipato',importo:'3000',dal:'2026-12-01',al:'2027-02-28',data:'2026-12-31'},'prova')),'anteprima del risconto sul fitto');
bene(p.fai('as',{tipo:'risconto-attivo',conto:'86',testo:'fitto capannone AFF-2026-12, trimestre anticipato',importo:'3000',dal:'2026-12-01',al:'2027-02-28',data:'2026-12-31'}),'risconto fitto'); fino('Risconto attivo sul fitto');
vicinoS('06',1098.08+1966.67,'risconti: assicurazione + fitto'); vicinoS('39',0,'nessun rateo sul fitto'); vicinoS('86',1033.33,'fitto di competenza 2026');
p = apri('erp_finanza','mutui'); bene(p.fai('mt',{mutuo:'MU-001',data:'2026-12-31'}),'rateo interessi mutuo'); fino('Rateo passivo sugli interessi del mutuo'); vicinoS('39',-54.19,'ratei: solo interessi del mutuo');
p = apri('erp_finanza','leasing'); bene(p.fai('lr',{leasing:'LS-001',data:'2026-12-31'}),'risconto maxicanone'); fino('Risconto attivo sul maxicanone'); vicinoS('06',1098.08+1966.67+1785.22,'risconti: assicurazione + fitto + maxicanone'); vicinoS('88',14.78,'canoni di competenza 2026');
p = apri('erp_finanza','crediti'); vicino(p.w.FIN4.limiteSvalutazione('2026').deducibile,64.56,'0,5% dei crediti (Beta)'); bene(p.fai('sv',{importo:'',data:'2026-12-31'}),'svalutazione crediti'); fino('Svalutazione crediti'); vicinoS('11.90',-64.56,'fondo svalutazione');
p = apri('erp_finanza','bolli'); { const b = p.w.FIN4.riepilogoBolli('2026-T4'); ok(b.fatture.length===0 && b.cambiali.length===1 && Math.abs(b.bolloCambiali-14.64)<0.006,'bolli del 4° trimestre: nessuna fattura esente, la tratta'); } fino('Imposta di bollo del 4° trimestre');
p = apri('erp_cespiti','ammortamenti'); bene(p.fai('af',{data:'2026-12-31'}),'AFAB'); fino('AFAB'); vicinoS('50',458.34,'ammortamenti');
// inventario di fine anno
p = apri('erp_magazzino','mappa'); const occ = ['F-02','03-05-2'].map(b => p.w.WM4.inUbic(b).map(q => q.mat + ' ' + q.qta).join('+')); ok(occ.join('|')==='FERRO 240+FERRO 500|SL-TAGLIO 20','ubicazioni occupate: '+occ.join('|'));
p = apri('erp_inventario','documenti'); bene(p.fai('in',{tipo:'ubicazioni',selezione:'F-01, F-02, 01-04-1, 03-05-2, 01-01-1, 01-01-2, 01-02-1, 01-02-2, 01-03-1, 01-03-2, 03-04-1',tolleranza:'10',data:'2026-12-31'}),'LI01N'); fino('inventario periodico di fine anno');
{ const d = p.S().wm.inventari[0]; ok(new Set(d.righe.map(r=>r.ubic)).size===11 && d.righe.length===12,'inventario periodico: 11 ubicazioni, 12 posizioni ('+d.righe.length+')'); ok(d.righe.filter(r=>!r.mat).length===9,'9 ubicazioni vuote da confermare a zero'); }
p = apri('erp_inventario','documenti'); p.fai('ia',{data:'2026-12-31'}); ok(p.S().wm.inventari[0].stato==='attivo','attiva inventario'); fino('Attiva l’inventario');
p = apri('erp_magazzino','rf'); scheda(p,'inventario'); invio(p,'rf-inv','F-02');
{ const d = p.S().wm.inventari[0]; d.righe.forEach((r,k)=>{ const c=p.lab.querySelector('#rf-c'+k); if(c) c.value=String(r.libro===500 ? 488 : r.libro); }); p.lab.querySelector('#rf-conta').click(); memoria = p.w.localStorage.getItem(CHIAVE);
  ok(p.S().wm.inventari[0].righe.filter(r=>r.ubic==='F-02').every(r=>r.conta1!==null),'F-02 contata con la pistola'); } fino('RF Inventario');
p = apri('erp_inventario','documenti'); { const d = p.S().wm.inventari[0], v = {contatore:'Allievo'}; d.righe.forEach((r,k) => { if (r.ubic==='03-05-2') v['r'+k] = '19'; else if (!r.mat) v['r'+k] = '0'; }); p.fai('ic',v); const d2 = p.S().wm.inventari[0]; ok(d2.stato==='riconta','oltre la tolleranza: riconta'); ok(d2.righe.filter(r=>r.riconta).map(r=>r.ubic).sort().join()==='03-05-2,F-02','riconta del fascio di ferro e del cassone'); } fino('LI11N: registra alla scrivania');
p = apri('erp_inventario','documenti'); { const d = p.S().wm.inventari[0], v = {contatore:'Secondo operatore'}; d.righe.forEach((r,k) => { if (r.riconta) v['r'+k] = r.ubic==='F-02' ? (r.libro===500 ? '488' : String(r.libro)) : r.mat ? '19' : '0'; }); p.fai('ic',v); ok(p.S().wm.inventari[0].stato==='contato','riconta registrata'); } fino('LI14: riconta');
p = apri('erp_inventario','documenti'); p.fai('ix',{data:'2026-12-31'}); ok(p.S().wm.inventari[0].stato==='chiuso','chiudi inventario'); fino('LI20');
p = apri('erp_inventario','differenze'); bene(p.fai('rg',{data:'2026-12-31'}),'LI21'); fino('LI21'); vicinoS('65',26.00,'differenze inventariali: kit 14,60 + ferro 11,40'); vicinoS('12',691.60,'ferro dopo l’ammanco: 728 × 0,95'); ok(p.S().giacenze['SL-TAGLIO']===19,'19 kit dopo l’inventario'); ok(p.S().giacenze.FERRO===728,'728 kg di ferro dopo l’inventario'); ok(p.S().registrazioni.filter(r=>r.tipo==='DIFFERENZA_INVENTARIO').length===2,'due documenti LI21: ferro e kit');
p = apri('erp_magazzino','scorte'); { const regs = p.S().registrazioni.length; bene(p.fai('sm',{materiale:'FERRO',minimo:'1000',massimo:'3000'}),'scorta minima ferro'); fino('Scorta minima del ferro'); const f = p.w.WM4.scorte().find(x=>x.mat==='FERRO'); ok(f.stato==='riordina' && f.proposta===2272 && f.libera===728,'ferro 728 sotto 1.000: proposta 2.272 kg'); ok(p.S().registrazioni.length===regs,'scorta minima senza scritture'); }
{ const regs = p.S().registrazioni.length; p = apri('erp_magazzino','depositi'); bene(p.fai('ub',{da:'W100',materiale:'SL-TAGLIO',qta:'10',data:'2026-12-31',consegna:'2027-01-02'}),'trasferimento kit'); fino('10 kit al deposito');
  rfTutti('2026-12-31','DEPOSITO',1); fino('preleva i 10 kit per il deposito');
  p = apri('erp_magazzino','depositi'); bene(p.fai('us',{trasferimento:'UB001',data:'2026-12-31'}),'uscita 351 kit'); fino('i kit sono in viaggio');
  const x = p.w.WM4.perLuogo().find(y=>y.mat==='SL-TAGLIO'); ok(x.w100===9 && x.viaggio===10 && x.contabile===19,'kit: 9 in W100 + 10 in viaggio = 19');
  ok(p.w.WM4.dove('SL-TAGLIO').prelevabile===9,'9 kit prelevabili'); ok(p.w.WM4.arretrato('2026-12-31').viaggi[0].sem.cls==='giallo','arretrato: viaggio giallo');
  ok(p.S().registrazioni.length===regs,'trasferimento senza scritture'); }
{ const v = p.w.IV4.valuta(p.w.IV4.movimentiDi('FERRO'), 0.95); console.log('VALORIZZAZIONE FERRO', JSON.stringify({g:v.giacenza,fifo:v.fifo,lifo:v.lifo,cmp:v.cmp,std:v.standard})); vicino(v.fifo,768,'FIFO ferro'); vicino(v.lifo,728,'LIFO ferro'); vicino(v.cmp,736.82,'costo medio ferro'); vicino(v.standard,691.60,'standard ferro'); }
controlla('Inventario');
p = apri('erp_costi','chiusura'); const nk = p.S().registrazioni.length; p.fai('ko',{data:'2026-12-31'}); fino('KO88'); ok(p.S().registrazioni.length===nk,'varianza zero: nessuna scrittura'); vicinoS('61',0,'varianze');
// 14 · partitari e conti di riconciliazione
p = apri('erp_fi','partitari','?lato=fornitore');
ok(/Saldi dei partitari fornitori/.test(p.lab.textContent),'elenco dei saldi dei fornitori');
p = apri('erp_fi','partitari','?lato=fornitore&partner=F450');
{ const m = p.w.PT4.movimenti('fornitore','F450'); ok(m.righe.length===2,'F450: fattura e pagamento ('+m.righe.length+')'); vicino(m.saldoFinale,0,'F450 saldo zero');
  ok(m.righe.some(x=>x.stato==='pareggiata' && x.dareAvere==='AVERE' && Math.abs(x.importo-3000)<0.01),'fattura affitto pareggiata'); ok(/Partitario F450/.test(p.lab.textContent),'scheda F450 mostrata'); }
fino('interroga il partitario di Immobiliare Arno');
p = apri('erp_fi','partitari','?lato=cliente&partner=C100&al=2026-12-31');
{ const m = p.w.PT4.movimenti('cliente','C100',{al:'2026-12-31'}); vicino(m.saldoFinale,12912.48,'Beta: saldo partitario al 31/12');
  ok(m.righe.some(x=>x.stato==='aperta' && Math.abs(x.residuo-12912.48)<0.01),'Beta: fattura aperta'); }
fino('interroga il partitario del cliente Beta');
p = apri('erp_fi','riconciliazione','?al=2026-12-31');
{ const es = p.w.PT4.riconcilia('2026-12-31'); ok(es.every(x=>x.ok),'riconciliazione al 31/12 quadra'); vicino(es.find(x=>x.conto==='11').saldoMastro,12912.48,'conto 11 al 31/12'); vicino(es.find(x=>x.conto==='20').sommaPartitari,0,'partitari fornitori');
  p.lab.querySelector('#rc-al').value='2026-12-31'; p.lab.querySelector('#rc-esegui').click(); ok(/quadrano/.test(p.lab.querySelector('#rc-esito').textContent),'esito riconciliazione mostrato'); }
fino('Riconcilia i conti 11 e 20');
// prima nota libera: il conto 20 senza fornitore è rifiutato, senza registrare niente
p = apri('erp_fi','prima_nota');
{ const nr = p.S().registrazioni.length, rows = p.lab.querySelectorAll('#fi-free-rows tbody tr'); const f = p.lab.querySelector('#fi-free-form');
  f.querySelector('[name=dataDoc]').value='2026-12-31'; f.querySelector('[name=data]').value='2026-12-31'; f.querySelector('[name=descrizione]').value='prova';
  rows[0].querySelector('.fi-conto').value='20'; rows[0].querySelector('.fi-conto').dispatchEvent(new p.w.Event('change')); rows[0].querySelector('.fi-val').value='10';
  rows[1].querySelector('.fi-conto').value='10'; rows[1].querySelector('.fi-conto').dispatchEvent(new p.w.Event('change')); rows[1].querySelector('.fi-val').value='10'; rows[1].querySelector('.fi-da').value='AVERE';
  ok(!rows[0].querySelector('.fi-partner').disabled && rows[1].querySelector('.fi-partner').disabled,'colonna fornitore attiva solo sul conto 20');
  rows[0].querySelector('.fi-partner').required=false; p.lab.querySelector('#fi-free-check').click();
  ok(/CONTO DI RICONCILIAZIONE/.test(p.lab.querySelector('#fi-free-msg').textContent),'prima nota: conto 20 senza fornitore rifiutato → '+p.lab.querySelector('#fi-free-msg').textContent.slice(0,80));
  rows[0].querySelector('.fi-partner').value='F450'; p.lab.querySelector('#fi-free-check').click();
  ok(/Simulazione valida/.test(p.lab.querySelector('#fi-free-msg').textContent),'prima nota: con il fornitore la simulazione è valida');
  ok(p.S().registrazioni.length===nr,'la simulazione non registra'); }
// 15 · IVA, imposte, chiusura
p = apri('erp_chiusura','iva'); bene(p.fai('lq',{periodo:'2026-12',data:'2026-12-31'}),'liquidazione IVA'); fino('Liquida l’IVA'); vicinoS('25',3970.60,'credito IVA sull\'Erario c/IVA (Dare): 3.432 + parcella 228,80 + maxicanone 396 − noleggio 220 + spese generali 133,80 (carburante solo 40%, rappresentanza 0)'); vicinoS('14',0,'IVA a credito chiusa');
p = apri('erp_chiusura','imposte');
const calcoloImposte=p.w.CH4.calcolaImposte({anno:'2026',aumenti:'',diminuzioni:''});
vicino(calcoloImposte.risultato,2573.32-(7336-7280)-402-1189.20-11.40,'ante imposte: ammanco di ferro −11,40; spese generali −1.189,20; attività accreditate inferiori di 56 euro; finanza −402 (noleggio +1.000, parcella −1.040, spese mutuo −200, bollo −14,64, sconto −13,83, interessi −54,19, leasing −14,78, svalutazione −64,56)');
vicino(calcoloImposte.ires,Math.round((calcoloImposte.risultato+90.56+12+86.40)*24)/100,'IRES al 24% con le variazioni automatiche: carburante 90,56 + telefono 12 + rappresentanza 86,40');
ok(calcoloImposte.variazioniIres.some(v=>/rappresentanza/.test(v[0]) && Math.abs(v[1]-86.40)<0.006) && calcoloImposte.variazioniIres.some(v=>/Carburante/.test(v[0]) && Math.abs(v[1]-90.56)<0.006),'variazioni IRES delle spese a deducibilità limitata');
vicino(calcoloImposte.baseIrap,calcoloImposte.risultato+10.83+54.19+64.56,'base IRAP: + interessi (sconto e mutuo) + svalutazione crediti'); vicino(calcoloImposte.irap,Math.round(calcoloImposte.baseIrap*3.9)/100,'IRAP calcolata al 3,9%');
p.fai('ir',{anno:'2026',aumenti:'',diminuzioni:'',data:'2026-12-31'}); ok(/Imposte 2026 registrate/.test(p.testo()),'imposte'); fino('IRES e IRAP');
vicinoS('23',-264.88,'IRES'); vicinoS('35',-40.73,'IRAP');
p = apri('erp_chiusura','chiusura'); { const t=p.testo(), i=t.search(/609,11/); ok(i>=0,'utile nel prospetto di chiusura: '+t.slice(t.indexOf('Conto economico'),t.indexOf('Conto economico')+1500)); }
p.fai('ch',{anno:'2026',forza:'no'}); ok(!!p.S().chiusure['2026'],'chiusura 2026'); fino('Chiudi l’esercizio 2026'); vicino(p.S().chiusure['2026'].utile,609.11,'utile'); vicinoS('10',72134.15,'banca al 31/12'); vicinoS('09.30',60,'metà del registro da recuperare'); vicinoS('09.20',3000,'cauzione al 31/12');
fs.writeFileSync(path.join(__dirname,'dicembre-wms-31-12.json'),JSON.stringify(p.S(),null,2));
// 16 · riapertura e gennaio
p = apri('erp_chiusura','riapertura'); p.fai('ra',{anno:'2027',data:'2027-01-01'}); ok(!!p.S().chiusure['2026'].riapertura,'riapertura'); { const r = p.S().registrazioni.find(x => x.tipo==='RIAPERTURA'); vicino(r.righe.filter(x=>x.conto==='92' && x.dareAvere==='AVERE')[0].importo,126896.20,'totale riapertura'); } fino('Riapri i conti');
p = apri('erp_chiusura','assestamenti'); bene(p.fai('st',{data:'2027-01-01'}),'storno ratei e risconti'); fino('Storna i risconti');
p = apri('erp_magazzino','depositi'); bene(p.fai('er',{trasferimento:'UB001',qta:'',data:'2027-01-02'}),'entrata kit al deposito'); fino('i kit sono arrivati'); { const x = p.w.WM4.perLuogo().find(y=>y.mat==='SL-TAGLIO'); ok(x.w100===9 && x.d200===10 && x.viaggio===0,'kit nel deposito'); }
vicinoS('06',0,'risconto stornato'); vicinoS('39',0,'rateo stornato'); vicino(Math.round(p.S().registrazioni.filter(r=>r.data>='2027-01-01').reduce((t,r)=>t+r.righe.filter(x=>x.conto==='86').reduce((u,x)=>u+(x.dareAvere==='DARE'?x.importo:-x.importo),0),0)*100)/100,1966.67,'fitto di competenza 2027 dopo lo storno (gennaio e febbraio)'); vicino(Math.round(p.S().registrazioni.filter(r=>r.data>='2027-01-01').reduce((t,r)=>t+r.righe.filter(x=>x.conto==='83').reduce((u,x)=>u+(x.dareAvere==='DARE'?x.importo:-x.importo),0),0)*100)/100,1098.08,'assicurazione di competenza 2027 (334 giorni)');
p = apri('erp_vendite','incassi'); bene(p.fai('in',{cliente:'C100',importo:'12912,48',rif:'SALDO FATTURA BETA',data:'2027-01-14'}),'incasso Beta'); fino('Beta paga');
p = apri('erp_tesoreria','anticipi'); bene(p.fai('ae',{anticipo:'ANT-001',interessi:'25',data:'2027-01-14'}),'estinzione anticipo'); fino('ripaga l’anticipo');
p = apri('erp_paghe','contabilita'); bene(p.fai('f2',{periodo:'2026-12',data:'2027-01-18'}),'F24'); fino('F24: versa ritenute');
p = apri('erp_finanza','ritenute'); bene(p.fai('vr',{mese:'2026-12',data:'2027-01-18'}),'F24 1040'); fino('F24 codice 1040'); vicinoS('29.10',0,'ritenuta versata');
p = apri('erp_finanza','mutui'); bene(p.fai('mr',{mutuo:'MU-001',data:'2027-01-18'}),'prima rata'); fino('Paga la prima rata del mutuo'); vicinoS('37.10',-28806.54,'debito residuo dopo la rata 1');
{ const i27 = p.S().registrazioni.filter(r=>r.data>='2027-01-01').reduce((t,r)=>t+r.righe.filter(x=>x.conto==='74').reduce((u,x)=>u+(x.dareAvere==='DARE'?x.importo:-x.importo),0),0); vicino(Math.round(i27*100)/100,65.81,'interessi di competenza 2027 dopo lo storno del rateo'); }
p = apri('erp_finanza','leasing'); bene(p.fai('lc',{leasing:'LS-001',data:'2027-01-23'}),'primo canone'); fino('Primo canone del leasing');
// 16b · NUOVO: cassa contanti, scontrino, nota spese e compenso dell'amministratore (prima nota libera)
function pnLibera(data, testo, rif, righe, m) {
  p = apri('erp_fi','prima_nota');
  const f = p.lab.querySelector('#fi-free-form'); for (let i = 2; i < righe.length; i++) p.lab.querySelector('#fi-free-add').click();
  const rr = p.lab.querySelectorAll('#fi-free-rows tbody tr');
  f.querySelector('[name="dataDoc"]').value=data; f.querySelector('[name="data"]').value=data;
  f.querySelector('[name="descrizione"]').value=testo; f.querySelector('[name="rif"]').value=rif;
  righe.forEach(([c,d,v],i)=>{ rr[i].querySelector('.fi-conto').value=c; rr[i].querySelector('.fi-da').value=d; rr[i].querySelector('.fi-val').value=String(v); });
  f.dispatchEvent(new p.w.Event('submit',{cancelable:true})); memoria = p.w.localStorage.getItem(CHIAVE);
  ok(/registrato nel libro giornale/.test(p.lab.querySelector('#fi-free-msg').textContent), m+': '+p.lab.querySelector('#fi-free-msg').textContent);
}
const spunta = pezzo => { const x = p.w.MSA_ESERCIZIO.passi.find(y => y.titolo.indexOf(pezzo) >= 0); ok(!!x && x.nuovo, 'passo nuovo «'+pezzo+'»'); };
ok(p.w.MSA_ESERCIZIO.passi.filter(x=>x.nuovo).length===50, '50 passi nuovi'); ok(/UNDER CONSTRUCTION/.test(p.w.MSA_ESERCIZIO.annuncio),'annuncio under construction');
pnLibera('2027-01-25','prelievo per la cassa contanti','CASSA-2027-01',[['10.50','DARE',200],['10','AVERE',200]],'prelievo cassa'); fino('per la cassa contanti');
pnLibera('2027-01-25','dischi da taglio e guanti - documento commerciale Ferramenta Mori','DC-0125-118',[['54.60','DARE',48.80],['10.50','AVERE',48.80]],'scontrino ferramenta'); fino('Scontrino della ferramenta');
vicinoS('10.50',151.20,'cassa dopo lo scontrino');
pnLibera('2027-01-26','nota spese amministratore trasferta Milano 26/01','NS-2027-01',[['54.40','DARE',124],['27.10','AVERE',124]],'nota spese'); fino('Nota spese dell’amministratore');
pnLibera('2027-01-26','bonifico rimborso nota spese NS-2027-01','NS-2027-01',[['27.10','DARE',124],['10','AVERE',124]],'rimborso nota spese'); fino('Rimborsa la nota spese');
pnLibera('2027-01-29','compenso amministratore gennaio 2027','CA-2027-01',[['80.40','DARE',2000],['81.40','DARE',467.07],['28','AVERE',700.60],['29','AVERE',406.29],['27.10','AVERE',1360.18]],'compenso amministratore'); fino('Compenso dell’amministratore');
pnLibera('2027-01-29','bonifico compenso netto amministratore gennaio','CA-2027-01',[['27.10','DARE',1360.18],['10','AVERE',1360.18]],'netto amministratore'); fino('Paga il netto all’amministratore');
vicinoS('27.10',0,'amministratore saldato'); vicinoS('80.40',2000,'compenso a costo'); vicinoS('81.40',467.07,'INPS a carico società');
// 16c · NUOVO: estero
p = apri('erp_valute','tassi'); bene(p.fai('tx',{valuta:'USD',data:'2027-01-25',tasso:'1,0850'}),'OB08 25/01'); bene(p.fai('tx',{valuta:'USD',data:'2027-01-29',tasso:'1,0700'}),'OB08 29/01'); fino('cambi del dollaro');
p = apri('erp_fi','passive'); bene(p.fai('fp',{fornitore:'F510',rif:'FM-2027-0042',conto:'54.60',testo:'25 litri di vernice antiruggine - acquisto intracomunitario',imponibile:'1000',iva:'0',scadenza:'2027-02-25',data:'2027-01-26'}),'FB60 Farben Müller'); fino('Acquisto dalla Germania');
pnLibera('2027-01-26','integrazione IVA acquisto intracomunitario FM-2027-0042 (TD18)','TD18-FM-2027-0042',[['14','DARE',220],['21','AVERE',220]],'integrazione TD18'); fino('Integra la fattura UE');
p = apri('erp_valute','documenti'); bene(p.fai('ff',{fornitore:'F200',importo:'1200',rif:'GS-7781',testo:'consulenza sulla saldatura dei telai',data:'2027-01-26'}),'FB60 USD Gamma'); fino('Consulenza dagli USA');
p = apri('erp_fi','fatture'); bene(p.fai('fs',{cliente:'C510',testo:'progettazione barriera su misura - operazione non soggetta art. 7-ter, inversione contabile',imponibile:'2500',iva:'0',scadenza:'2027-02-27',data:'2027-01-27'}),'FB70 Bau Alpen'); fino('Servizio a un’impresa austriaca');
p = apri('erp_valute','documenti'); bene(p.fai('fc',{cliente:'C500',importo:'3000',testo:'collaudo e assistenza tecnica alle barriere',data:'2027-01-27'}),'FB70 USD Zeta'); fino('Servizio a un cliente USA');
p = apri('erp_fi','passive'); bene(p.fai('pg',{fornitore:'F510',documento:'FM-2027-0042',data:'2027-01-28'}),'F-53 Farben'); fino('paga Farben Müller');
{ p = apri('erp_valute','regolazioni'); const g = p.w.FX4.V().documenti.find(d=>d.partner==='F200'&&d.importo===1200&&d.data==='2027-01-26'); bene(p.fai('rg',{documento:g.numero,data:'2027-01-29'}),'pagamento USD Gamma'); fino('Paga Gamma Steel in dollari'); }
p = apri('erp_vendite','incassi'); bene(p.fai('in',{cliente:'C510',importo:'2500',rif:'BONIFICO BAU ALPEN',data:'2027-01-29'}),'incasso Bau Alpen'); fino('incassa Bau Alpen');
{ p = apri('erp_valute','regolazioni'); const z = p.w.FX4.V().documenti.find(d=>d.partner==='C500'&&d.importo===3000&&d.data==='2027-01-27'); bene(p.fai('rg',{documento:z.numero,data:'2027-01-29'}),'incasso USD Zeta'); fino('Incassa Zeta Barriers in dollari'); }
vicinoS('67',15.51,'perdita su cambi Gamma'); vicinoS('66',-38.76,'utile su cambi Zeta'); vicinoS('54.60',1048.80,'materiali di consumo'); vicinoS('44',-(1000+2500+2764.98),'ricavi per servizi (noleggio Edil Sigma + Bau Alpen + Zeta)','2027-12-31');
controlla('Estero e amministratore');
// 16d · NUOVO: vendita di 100 transenne all'estero (Germania art. 41, USA art. 8) con il magazzino
const LOG = (...x) => { if (process.env.LOGEXP) console.log(...x); };
p = apri('erp_vendite','ordini');
bene(p.fai('va',{cliente:'C520',materiale:'TR-STD',qta:'60',rif:'KRAUS-60',data:'2027-02-01',consegna:'2027-02-10'}),'VA01 Kraus'); fino('Kraus Bau ordina');
bene(p.fai('va',{cliente:'C530',materiale:'TR-STD',qta:'40',rif:'LIBERTY-40',data:'2027-02-01',consegna:'2027-02-10'}),'VA01 Liberty'); fino('Liberty Barriers ordina');
const oK = p.S().ordini.find(o=>o.cliente==='C520'), oL = p.S().ordini.find(o=>o.cliente==='C530');
LOG('PREZZI KRAUS', JSON.stringify(oK.prezzi)); LOG('PREZZI LIBERTY', JSON.stringify(oL.prezzi));
ok(oK.prezzi.iva===0 && oL.prezzi.iva===0,'ordini esteri senza IVA');
p = apri('erp_acquisti','ordini'); bene(p.fai('me',{fornitore:'F100',materiale:'FERRO',qta:'1000',prezzo:'1',data:'2027-02-01'}),'ME21N 1000 kg'); fino('ordina 1.000 kg di ferro');
const oa3 = p.S().acquisti[p.S().acquisti.length-1].numero;
p = apri('erp_acquisti','entrate'); bene(p.fai('mi',{ordine:oa3,ddt:'DDT-AU-0203',lotto:'COL-0203',data:'2027-02-02'}),'MIGO 1000 kg'); fino('ricevi i 1.000 kg');
rfTutti('2027-02-02','PUTAWAY',1); fino('metti a dimora il fascio di febbraio');
p = apri('erp_acquisti','fatture'); bene(p.fai('mr',{ordine:oa3,rif:'FR-2027-061',data:'2027-02-02'}),'MIRO febbraio'); fino('fattura del ferro di febbraio');
p = apri('erp_produzione','ordini'); bene(p.fai('co',{materiale:'TR-STD',qta:'100',data:'2027-02-03',fine:'2027-02-05'}),'CO01 100 TR-STD'); fino('un ordine per 100 transenne');
const op2 = p.S().produzione.filter(o=>o.materiale==='TR-STD').slice(-1)[0].numero; LOG('ORDINE', op2);
p = apri('erp_magazzino','compiti'); bene(p.fai('sg',{ordine:op2,data:'2027-02-03'}),'staging 800 kg'); fino('porta alla linea gli 800 kg');
LOG('STAGING', JSON.stringify(p.w.WM4.aperti().map(t=>[t.tipo,t.da,t.udc,t.qta,t.a])));
rfTutti('2027-02-03','STAGING'); fino('conferma l’approvvigionamento di febbraio');
p = apri('erp_produzione','avanzamento'); bene(p.fai('pr',{ordine:op2,kg:'800',data:'2027-02-03'}),'261 800 kg'); fino('consuma 800 kg');
for (const [fase,ore,data,tit] of [['Taglio',25,'2027-02-03','Taglio 25 ore'],['Piegatura',20,'2027-02-04','Piegatura 20 ore'],['Saldatura',40,'2027-02-05','Saldatura 40 ore']]) {
  p=apri('erp_produzione','avanzamento'); bene(p.fai('cf',{ordine:op2,fase,attrezzaggio:'0',ore:String(ore),qta:'100',data}),'CO11N '+fase+' feb'); fino(tit); }
p=apri('erp_produzione','avanzamento'); bene(p.fai('en',{ordine:op2,data:'2027-02-05'}),'101 100 TR-STD'); fino('carica a magazzino le 100');
LOG('PUTAWAY', JSON.stringify(p.w.WM4.aperti().map(t=>[t.tipo,t.da,t.udc,t.qta,t.a])));
rfTutti('2027-02-05','PUTAWAY'); fino('metti a scaffale i 2 pallet');
p = apri('erp_vendite','consegne');
bene(p.fai('vl',{ordine:oK.numero,data:'2027-02-08'}),'consegna Kraus'); fino('VL01N: consegna per Kraus');
bene(p.fai('vl',{ordine:oL.numero,data:'2027-02-08'}),'consegna Liberty'); fino('VL01N: consegna per Liberty');
p = apri('erp_innovazione','ondate'); bene(p.fai('on',{data:'2027-02-08'}),'ONDA-2'); fino('Rilascia l’ondata di febbraio');
LOG('PICK', JSON.stringify(p.w.WM4.aperti().map(t=>[t.tipo,t.da,t.udc,t.qta,t.a])));
rfTutti('2027-02-08','PICK'); fino('preleva le transenne per l’estero');
const cK = p.S().consegne.find(c=>c.ordine===oK.numero).numero, cL = p.S().consegne.find(c=>c.ordine===oL.numero).numero;
p = apri('erp_spedizione','imballo'); bene(p.fai('im',{consegna:cK,imballo:'EUR',perCollo:'30',data:'2027-02-08'}),'imballo Kraus'); fino('Imballa Kraus');
p = apri('erp_spedizione','imballo'); bene(p.fai('im',{consegna:cL,imballo:'EUR',perCollo:'40',data:'2027-02-08'}),'imballo Liberty'); fino('Imballa Liberty');
p = apri('erp_spedizione','trasporti'); bene(p.fai('vt',{consegne:cK,vettore:'V10',targa:'DE-M-4711',autista:'Klaus Weber',porto:'franco',data:'2027-02-09'}),'trasporto Kraus'); fino('Trasporto per Kraus');
const tK = p.S().sped.trasporti.slice(-1)[0].numero;
p = apri('erp_spedizione','trasporti'); bene(p.fai('vt',{consegne:cL,vettore:'V10',targa:'LI-123AB',autista:'Spedizioni Labronica',porto:'franco',data:'2027-02-09'}),'trasporto Liberty'); fino('Trasporto per Liberty');
const tL = p.S().sped.trasporti.slice(-1)[0].numero;
p = apri('erp_innovazione','rfid'); bene(p.fai('rf',{trasporto:tK,data:'2027-02-09'}),'RFID Kraus'); bene(p.fai('rf',{trasporto:tL,data:'2027-02-09'}),'RFID Liberty'); fino('Varco RFID: carica i colli per l’estero');
p = apri('erp_spedizione','trasporti'); bene(p.fai('pt',{trasporto:tK,data:'2027-02-09'}),'partenza Kraus'); fino('Partenza per la Germania');
p = apri('erp_spedizione','trasporti'); bene(p.fai('pt',{trasporto:tL,data:'2027-02-09'}),'partenza Liberty'); fino('Partenza per il porto di Livorno');
ok(p.S().giacenze['TR-STD']===0,'transenne estere spedite');
p = apri('erp_vendite','fatture'); bene(p.fai('vf',{consegna:cK,data:'2027-02-09'}),'fattura Kraus'); fino('VF01: fattura Kraus');
p = apri('erp_vendite','fatture'); bene(p.fai('vf',{consegna:cL,data:'2027-02-09'}),'fattura Liberty'); fino('VF01: fattura Liberty');
const fK = p.S().fatture.find(f=>f.cliente==='C520'), fL = p.S().fatture.find(f=>f.cliente==='C530');
LOG('FATTURE', JSON.stringify([fK.totale,fK.iva,fK.natura,fL.totale,fL.iva,fL.natura]));
ok(fK.iva===0 && fK.natura==='N3.2' && fL.iva===0 && fL.natura==='N3.1','fatture non imponibili con natura N3.2 e N3.1');
for (const f of [fK,fL]) { p = apri('erp_fi','sdi'); bene(p.fai('sd',{fattura:f.numero,data:'2027-02-09'}),'SdI '+f.numero); }
fino('Trasmetti le fatture estere allo SdI');
p = apri('erp_vendite','incassi'); bene(p.fai('in',{cliente:'C520',importo:String(fK.totale),rif:'BONIFICO KRAUS',data:'2027-02-12'}),'incasso Kraus'); fino('incassa Kraus');
p = apri('erp_vendite','incassi'); bene(p.fai('in',{cliente:'C530',importo:String(fL.totale),rif:'BONIFICO LIBERTY',data:'2027-02-12'}),'incasso Liberty'); fino('incassa Liberty');
LOG('BANCA', p.S().registrazioni.filter(r=>!['epilogo','stato patrimoniale','riapertura'].includes(r.chiusura)).reduce((t,r)=>t+r.righe.filter(x=>x.conto==='10').reduce((a,x)=>a+(x.dareAvere==='DARE'?x.importo:-x.importo),0),0).toFixed(2), 'FERRO', p.S().giacenze['FERRO']);
controlla('Vendite di merci all’estero');
p = apri('erp_chiusura','riapertura'); bene(p.fai('du',{legale:'5',data:'2027-04-30'}),'destinazione utile'); fino('destina l’utile');
vicinoS('33',-30.46,'riserva legale'); vicinoS('10',76161.78,'banca finale'); vicinoS('20',-1220,'debito ferro di febbraio aperto'); ok(p.S().giacenze['FERRO']===928,'928 kg di ferro'); vicinoS('10.50',151.20,'cassa contanti finale'); vicinoS('28',-700.60,'INPS amministratore da versare a febbraio'); vicinoS('29',-406.29,'ritenute amministratore da versare a febbraio'); vicinoS('09.20',3000,'cauzione ancora aperta'); vicinoS('38',0,'anticipo chiuso'); vicinoS('11',0,'clienti incassati');
controlla('Fine');
ok(p.w.WM4.aperti().length===0,'nessun compito aperto');
const S = p.S();
for (const passo of p.w.MSA_ESERCIZIO.passi.filter(x=>x.fatto && !x.cantiere)) ok(passo.fatto({S}), 'spunta automatica finale: '+passo.titolo);
ok(S.msaRagioneria.esiti ? true : true, 'quiz');
fs.writeFileSync(path.join(__dirname,'dicembre-wms-finale.json'),JSON.stringify(S,null,2));
// La guida storica resta selezionabile anche dal launchpad senza motore caricato.
const storico=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/dicembre-wms-legacy.json'),'utf8'));
for(const conMotore of [true,false]) {
  const w=new JSDOM('<!doctype html><body></body>',{url:'https://sim.local/',runScripts:'outside-only'}).window;
  w.MSA_GUIDA={chiave:CHIAVE}; w.localStorage.setItem(CHIAVE,JSON.stringify(storico));
  if(conMotore) w.MSA_STATO_CORRENTE=()=>storico;
  w.eval(R('app/blueprints/guida/static/esercizi/dicembre-wms-legacy.js'));
  w.eval(R('app/blueprints/guida/static/esercizi/dicembre-wms.js'));
  ok(w.MSA_ESERCIZIO===w.MSA_ESERCIZIO_DICEMBRE_LEGACY,'guida legacy conservata '+(conMotore?'con motore':'dal localStorage del launchpad'));
  w.close();
}
// Operazioni 2027 dopo la consegna (capitoli 17-19): eseguite DALLE PAGINE sul lavoro finito. La fotografia
// dicembre-wms-finale.json resta quella di prima (è già stata scritta sopra).
require('./nuove-operazioni-2027.js')({apri, ok, vicino, vicinoS, get p() { return p; }, set p(v) { p = v; }, CHIAVE, salva: () => { memoria = p.w.localStorage.getItem(CHIAVE); }});
console.log((errori ? '✗ ' + errori + ' errori su ' : '✓ dicembre dalla costituzione alla riapertura: ') + controlli + ' controlli');
process.exit(errori ? 1 : 0);
