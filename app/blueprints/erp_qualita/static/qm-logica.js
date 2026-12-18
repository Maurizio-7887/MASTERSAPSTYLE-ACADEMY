/* SISTEMA INTEGRATO — Gestione della qualità (QM) della Ferro & Transenne.
   Piani di controllo per materiale (QP01), lotti di controllo creati dai movimenti reali (origine 01 = entrata merci 101 da ordine
   d'acquisto, origine 04 = versamento 101 da ordine di produzione), registrazione dei risultati (QE51N), decisione d'impiego (QA11),
   avvisi qualità con metodo 8D (QM01: Q1 reclamo cliente, Q2 reclamo a fornitore, Q3 non conformità interna) e valutazione
   dei fornitori (PPM e indice qualità).
   Il modulo NON sposta merce e NON registra in contabilità: la merce scartata si blocca e si decide nel WMS (344 → Q-ZONE,
   poi 343 se recuperata o 555 se rottamata, con il suo costo sul conto 69). Il lotto si chiude solo quando quel movimento
   esiste davvero nei dati: così giacenze, quarantena e libro giornale restano un'unica verità.
   Campionamento: ISO 2859-1, livello generale II, per i materiali a pezzi; per i materiali a peso 3 prelievi per lotto. */
window.QM4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; };
  // piani di base (si possono ampliare): Q = misura con limiti, S = controllo sì/no
  var PIANI_BASE = {
    'FERRO': {origine: '01', descrizione: 'Barre e tubi di acciaio al ricevimento', caratteristiche: [
      {cod: 'DIAM', nome: 'Diametro esterno del tubo', tipo: 'Q', um: 'mm', nominale: 20, min: 19.6, max: 20.4},
      {cod: 'SPES', nome: 'Spessore della parete', tipo: 'Q', um: 'mm', nominale: 2, min: 1.9, max: 2.3},
      {cod: 'CERT', nome: 'Certificato di collaudo 3.1 (EN 10204) con la colata giusta', tipo: 'S'},
      {cod: 'VIS', nome: 'Nessuna schiacciatura, piega o ruggine passante', tipo: 'S'}]},
    'TR-STD': {origine: '04', descrizione: 'Transenna standard al versamento dalla produzione', caratteristiche: [
      {cod: 'ALT', nome: 'Altezza', tipo: 'Q', um: 'mm', nominale: 1100, min: 1095, max: 1105},
      {cod: 'LARG', nome: 'Larghezza', tipo: 'Q', um: 'mm', nominale: 2000, min: 1995, max: 2005},
      {cod: 'ZINC', nome: 'Spessore medio della zincatura', tipo: 'Q', um: 'µm', nominale: 85, min: 70, max: null},
      {cod: 'SALD', nome: 'Saldature continue, senza porosità né cricche', tipo: 'S'}]}
  };
  var DECISIONI = {A: 'A · accettato', AD: 'AD · accettato in deroga', RP: 'RP · rifiuto parziale', R: 'R · rifiutato'};
  var TIPI_AVVISO = {Q1: 'Q1 · reclamo del cliente', Q2: 'Q2 · reclamo al fornitore', Q3: 'Q3 · non conformità interna'};
  var FASI = [['d2', 'D2 · Descrizione del problema (cosa, dove, quanti)'], ['d3', 'D3 · Contenimento immediato'], ['d4', 'D4 · Causa radice (5 perché)'],
    ['d5', 'D5 · Azione correttiva'], ['d7', 'D7 · Azione preventiva (perché non si ripeta)']];
  function Q() {
    var s = S();
    if (!s.qm) s.qm = {piani: {}, lotti: [], avvisi: [], prog: {lotto: 0, avviso: 0}};
    var q = s.qm;
    Object.keys(PIANI_BASE).forEach(function (m) { if (!q.piani[m] && (s.materiali || {})[m]) q.piani[m] = JSON.parse(JSON.stringify(PIANI_BASE[m])); });
    return q;
  }
  // ── QM operativo, attivabile senza modificare i lotti didattici già esistenti ──
  var WM=function(){return window.WM4;};
  var qOps=function(){return (S().qm||{}).operativi||{};};
  function transazione(fn){var s=S(),prima=JSON.parse(JSON.stringify(s));try{var out=fn();N().salva();return out;}catch(err){Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,prima);throw err;}}
  function testo(v,n,max){v=String(v==null?'':v).trim();if(!v||v.length>(max||250))throw Error(n+': campo obbligatorio (max '+(max||250)+' caratteri).');return v;}
  function numero(v,n,min,max,intero){
    if(v==null||!/^\d+(?:[.,]\d{1,2})?$/.test(String(v).trim()))throw Error(n+': numero obbligatorio.');
    var x=Number(String(v).replace(',','.'));if(!Number.isFinite(x)||x<min||x>max||intero&&!Number.isInteger(x))throw Error(n+': valore non valido (da '+min+' a '+max+').');return x;
  }
  function giorno(v,min){
    var d=String(v||'');if(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d+'T00:00:00Z'))||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d)throw Error('Indica una data valida.');
    N().data(d);if(min&&d<min)throw Error('Data anteriore alla fase precedente.');return d;
  }
  function piuGiorni(d,n){return new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);}
  function configura(i){
    var mat=String(i.materiale||''),m=N().materiale(mat),p=(S().qm||{}).piani?.[mat]||PIANI_BASE[mat],d=giorno(i.data,WM()&&WM().attivo()?WM().oggi():S().avviato);
    if(!['si','no'].includes(i.attivo))throw Error('Scegli se attivare il controllo operativo.');
    if(i.attivo==='no')return transazione(()=>{var q=Q();if(q.operativi)delete q.operativi[mat];return '<p>Controllo automatico disattivato per le nuove entrate. I lotti già aperti restano obbligatori.</p>';});
    if(!WM()||!WM().attivo(d))throw Error('Attiva prima il magazzino W100.');
    if(!p||!p.caratteristiche.length)throw Error('Crea un piano di controllo con caratteristiche prima di attivarlo.');
    if(m.seriale)throw Error('Il controllo operativo richiede un articolo non serializzato; per i serializzati mantieni il controllo documentale.');
    var modo=i.modo;if(!['fisso','tabella','totale'].includes(modo))throw Error('Scegli il piano di campionamento.');
    if(m.um!=='pz'&&modo!=='fisso')throw Error('Per materiali a peso usa un numero fisso di prelievi.');
    var n=modo==='fisso'?numero(i.n,'Campione fisso',1,500,true):null,ac=numero(i.ac,'Numero di accettazione Ac',0,modo==='fisso'?n-1:499,true),gg=numero(i.giorni,'Giorni per il controllo',0,30,true);
    if(modo==='totale'&&ac!==0)throw Error('Nel controllo integrale usa Ac = 0.');
    return transazione(()=>{var q=Q();(q.operativi=q.operativi||{})[mat]={mat,origine:p.origine,dal:d,modo,n,ac,giorni:gg};return '<p>Piano operativo attivo per '+L.esc(mat)+' da '+L.fd(d)+'. Le nuove entrate 101 sono bloccate fino alla decisione.</p>';});
  }
  function pianoEntrata(mat,origine,data,qta){
    var cfg=qOps()[mat];if(!cfg||cfg.origine!==origine)return null;
    giorno(data,cfg.dal);
    if(!WM()||!WM().attivo(data))throw Error('Piano QM attivo: è necessario il WMS W100.');
    var p=S().qm.piani[mat],m=N().materiale(mat);
    if(!p||!p.caratteristiche.length||p.origine!==origine)throw Error('Piano QM non più coerente: aggiorna la configurazione.');
    if(!Number.isFinite(qta)||qta<=0||Math.abs(qta-r2(qta))>1e-8||m.um==='pz'&&!Number.isInteger(qta))throw Error('Quantità 101 non valida per il piano QM.');
    var n=cfg.modo==='totale'?qta:cfg.modo==='tabella'?campione(mat,qta).n:cfg.n;
    if(m.um==='pz')n=Math.min(qta,n);
    if(n>500)throw Error('Il controllo integrale didattico gestisce fino a 500 pezzi per lotto: suddividi il versamento o scegli un campionamento.');
    var ac=Math.min(cfg.ac,n-1);
    return {origine,mat,qta,n,ac,re:ac+1,scadenza:piuGiorni(data,cfg.giorni),modo:cfg.modo,piano:JSON.parse(JSON.stringify(p.caratteristiche))};
  }
  // chiamato da MM/PP all'interno della transazione 101; nessun ulteriore movimento IM o salvataggio
  function riceviOperativo(p,mv,doc,fornitore,danno){
    if(!p)return null;
    var q=Q();if(q.lotti.some(l=>l.operativo&&l.doc===doc))throw Error('Documento materiale già associato al lotto QM.');
    if(!mv||mv.tipo!=='101'||mv.mat!==p.mat||mv.qta!==p.qta)throw Error('Movimento 101 non coerente con il piano qualità.');
    if(!Number.isFinite(danno)||danno<0||danno>p.qta||Math.abs(danno-r2(danno))>1e-8||N().materiale(p.mat).um==='pz'&&!Number.isInteger(danno))throw Error('Quantità visibilmente danneggiata non valida.');
    var num=p.origine+String(++q.prog.lotto).padStart(10,'0'),l={numero:num,chiave:'QM|'+doc,operativo:true,doc,origine:p.origine,mat:p.mat,qta:p.qta,data:mv.data,ultimo:mv.data,rif:mv.rif,fornitore:fornitore||'',lotto:mv.lotti[0].lotto,campione:p.n,ac:p.ac,re:p.re,modo:p.modo,scadenza:p.scadenza,piano:p.piano,regola:p.n+' osservazioni · Ac '+p.ac+' / Re '+p.re+' (regola didattica)',danno:danno,risultati:null,decisione:null,stato:'aperto',rilavorazioni:[],disposizioni:[],missioni:[],costi:[]};
    q.lotti.push(l);WM().entrataQM(l);mv.qm=num;mv.documento=doc;return num;
  }
  function valoriOperativi(l,i,n){
    var dif=new Set();
    var ris=l.piano.map(c=>{
      var arr=String(i['c_'+c.cod]??'').trim().split(';').map(x=>x.trim());
      if(arr.length!==n||arr.some(x=>!x))throw Error(c.nome+': inserisci esattamente '+n+' risultati separati da punto e virgola.');
      var vals=arr.map((v,j)=>{var x,ok;if(c.tipo==='S'){if(!['si','no'].includes(v.toLowerCase()))throw Error(c.nome+': usa si o no per ogni osservazione.');ok=v.toLowerCase()==='si';x=ok?'conforme':'non conforme';}else{if(!/^-?\d+(?:[.,]\d+)?$/.test(v))throw Error(c.nome+': misura numerica non valida.');x=Number(v.replace(',','.'));if(!Number.isFinite(x))throw Error(c.nome+': misura non valida.');ok=dentro(c,x);}if(!ok)dif.add(j);return {valore:x,ok};});
      var media=c.tipo==='Q'?r2(vals.reduce((a,x)=>a+x.valore,0)/n):vals.every(x=>x.ok)?'conforme':'non conforme';
      return {cod:c.cod,valore:media,ok:vals.every(x=>x.ok),osservazioni:vals,fuori:vals.filter(x=>!x.ok).length};
    });
    return {valori:ris,difettosi:dif.size,esaminati:n};
  }
  function risultatiOperativi(l,i){
    if(l.decisione||l.risultati)throw Error('Risultati già registrati per questo lotto.');
    var data=giorno(i.data,l.ultimo),n=numero(i.esaminati,'Osservazioni',l.campione,l.campione,true);
    var ris=valoriOperativi(l,i,n),addetto=testo(i.operatore,'Addetto qualità',100),costo=numero(i.costo,'Costo controllo €',0,1000000,false);
    return transazione(()=>{l.risultati=Object.assign({data,addetto},ris);l.ultimo=data;l.stato='risultati';l.costi.push({data,tipo:'controllo',importo:costo});return '<p>Campione registrato: '+ris.difettosi+' osservazioni difettose su '+n+'. Ac '+l.ac+' / Re '+l.re+'. '+(ris.difettosi>l.ac||l.danno>0?'Lotto non accettabile senza disposizione o deroga.':'Campione entro il criterio.')+'</p>';});
  }
  function qtaLotto(l,v,n,min,max){return numero(v,n,min,max,N().materiale(l.mat).um==='pz');}
  function statoOperativo(l){
    var confermati=l.missioni.filter(m=>((S().wm||{}).compiti||[]).some(t=>t.numero===m.compito&&t.stato==='confermato')).reduce((a,m)=>a+m.qta,0);
    var rilasciati=r2(l.missioni.reduce((a,m)=>a+m.qta,0)),scarti=r2(l.disposizioni.filter(x=>x.tipo==='rottamazione').reduce((a,x)=>a+x.qta,0)),resi=r2(sqCasi().filter(c=>c.lotto===l.numero&&sqReso(c)?.stato==='spedito').reduce((a,c)=>a+c.qta,0)),residuo=l.decisione?r2(l.qta-rilasciati-scarti-resi):l.qta,aperti=l.rilavorazioni.filter(x=>x.stato==='in corso');
    return {stato:!l.decisione?l.risultati?'risultati':'aperto':residuo>1e-9?'disposizione':confermati<rilasciati?'messa a posto':'chiuso',residuo,rilasciati,confermati,scarti,resi,inRilavorazione:aperti.length};
  }
  function decisioneOperativa(l,i){
    if(!l.risultati||l.decisione)throw Error('Serve un lotto con risultati, non ancora deciso.');
    var data=giorno(i.data,l.ultimo),cod=i.codice;if(!DECISIONI[cod])throw Error('Scegli la decisione.');
    var ko=l.risultati.difettosi>l.ac||l.danno>0,motivo=String(i.motivo||'').trim(),rif=0,autorizzato=String(i.autorizzato||'').trim();
    if(cod==='A'&&ko)throw Error('Campione oltre Ac o danno accertato: non si accetta senza disposizione.');
    if(cod==='AD'){if(!ko)throw Error('La deroga serve solo per una non conformità.');motivo=testo(motivo,'Motivo deroga');autorizzato=testo(autorizzato,'Responsabile autorizzante',100);}
    if(cod==='R')rif=l.qta;
    if(cod==='RP'){
      rif=qtaLotto(l,i.rifiutata,'Quantità isolata dopo cernita',N().materiale(l.mat).um==='pz'?1:0.01,l.qta);
      if(rif>=l.qta)throw Error('Usa R per il rifiuto totale.');
      var minimo=Math.max(l.danno,N().materiale(l.mat).um==='pz'?l.risultati.difettosi:0);if(rif<minimo)throw Error('Quantità inferiore ai difetti/danni già accertati.');
      testo(i.cernita,'Verbale della cernita integrale');
    }
    if(rif)motivo=testo(motivo,'Motivo rifiuto');
    var acc=r2(l.qta-rif),punti=cod==='A'?100:cod==='AD'?80:Math.round(100*acc/l.qta);
    return transazione(()=>{
      if(acc>0)l.missioni.push(...WM().rilascioQM(l.numero,acc,data,'QA11 '+cod));
      l.decisione={codice:cod,data,rifiutata:rif,accettata:acc,motivo,autorizzato,punti,cernita:String(i.cernita||'').trim()};
      if(rif||cod==='AD'){
        var av=nuovoAvviso({tipo:l.origine==='01'?'Q2':'Q3',mat:l.mat,qta:rif||l.qta,data,partner:l.fornitore,lotto:l.numero,d2:motivo+' · documento '+l.doc});
        l.decisione.avviso=av.numero;
      }
      l.stato=statoOperativo(l).stato;l.ultimo=data;if(acc&&window.SD4.riconferma)window.SD4.riconferma(l.mat,{differisciSalvataggio:true});
      return '<p>QA11: '+acc+' accettati · '+rif+' isolati. '+(acc?'Conferma i compiti RF per lo scaffale. ':'')+(rif?'Smaltisci o rilavora le UdC rifiutate dal pannello QM.':'')+'</p>';
    });
  }
  function held(l,udc){var q=WM().quanti(x=>x.qm===l.numero&&x.qmInEsame&&!x.sq&&x.ubic==='Q-ZONE'&&x.udc===String(udc)&&x.qta>0)[0];if(!q)throw Error('Seleziona una UdC ancora isolata di questo lotto.');return q;}
  function operativo(i){
    var l=lotto(i.lotto);if(!l.operativo||!l.decisione)throw Error('Serve un lotto operativo con decisione QA11.');
    var q=held(l,i.udc),data=giorno(i.data,l.ultimo);
    if(l.rilavorazioni.some(x=>x.udc===q.udc&&x.stato==='in corso'))throw Error('UdC già in rilavorazione: registra prima il riesame.');
    return {l,q,data};
  }
  function scarto(i){
    var {l,q,data}=operativo(i),motivo=testo(i.motivo,'Motivo rottamazione'),qta=q.qta;
    return transazione(()=>{
      var reg=WM().scartoQM(l.numero,q.udc,data,motivo);
      var perdita=r2(reg.righe.filter(x=>x.conto==='69'&&x.dareAvere==='DARE').reduce((s,x)=>s+x.importo,0));
      l.disposizioni.push({tipo:'rottamazione',data,udc:q.udc,qta,contabile:reg.numero,perdita,motivo});l.ultimo=data;l.stato=statoOperativo(l).stato;return '<p>Rottamazione 555 registrata: '+qta+' · perdita € '+L.eur(perdita)+'.</p>';
    });
  }
  function rilavora(i){
    var {l,q,data}=operativo(i),motivo=testo(i.motivo,'Lavorazione correttiva'),operatore=testo(i.operatore,'Addetto rilavorazione',100),ore=numero(i.ore,'Ore',0,1000,false),tariffa=numero(i.tariffa,'€/ora',0,10000,false),materiali=numero(i.materiali,'Ricambi/consumabili €',0,1000000,false);
    if(!ore&&materiali===0)throw Error('Indica il lavoro effettuato o i consumabili impiegati.');
    return transazione(()=>{var id=l.numero+'-RW'+(l.rilavorazioni.length+1),costo=r2(ore*tariffa+materiali);l.rilavorazioni.push({id,udc:q.udc,qta:q.qta,data,motivo,operatore,ore,tariffa,materiali,costo,stato:'in corso'});l.costi.push({data,tipo:'rilavorazione',importo:costo,rif:id});l.ultimo=data;return '<p>Rilavorazione '+L.esc(id)+' registrata. La merce resta bloccata fino al riesame.</p>';});
  }
  function riesame(i){
    var l=lotto(i.lotto),rw=l.operativo&&l.rilavorazioni.find(x=>x.id===String(i.rw)&&x.stato==='in corso');
    if(!rw)throw Error('Seleziona una rilavorazione da verificare.');
    var q=held(l,rw.udc),data=giorno(i.data,l.ultimo),addetto=testo(i.operatore,'Addetto al riesame',100),prova=testo(i.prova,'Verbale del controllo finale'),costo=numero(i.costo,'Costo riesame €',0,1000000,false);
    var conformi=qtaLotto(l,i.conformi,'Quantità conforme verificata',0,q.qta);
    return transazione(()=>{if(conformi>0)l.missioni.push(...WM().rilascioQM(l.numero,conformi,data,'Riesame '+rw.id,q.udc));rw.stato='verificato';rw.esito={data,addetto,prova,conformi,nonConformi:r2(rw.qta-conformi)};l.costi.push({data,tipo:'riesame',importo:costo,rif:rw.id});l.ultimo=data;l.stato=statoOperativo(l).stato;if(conformi&&window.SD4.riconferma)window.SD4.riconferma(l.mat,{differisciSalvataggio:true});return '<p>Riesame: '+conformi+' recuperati; '+(rw.qta-conformi)+' ancora non conformi. Completa la disposizione e RF.</p>';});
  }
  function avvisoRMA(i){
    var r=((S().wm||{}).reverse||[]).find(x=>x.id===String(i.rma));if(!r)throw Error('Seleziona una pratica RMA esistente.');
    if((S().qm||{}).avvisi?.some(a=>a.rma===r.id))throw Error('La pratica RMA ha già un avviso qualità.');
    var data=giorno(i.data,r.data);
    return transazione(()=>{var a=nuovoAvviso({tipo:'Q1',mat:r.mat,qta:r.qta,data,partner:r.cliente,d2:r.motivo+' · '+r.id});a.rma=r.id;return '<p>Avviso Q1 '+L.esc(a.numero)+' collegato alla RMA. Nessun movimento di stock duplicato.</p>';});
  }
  // Supplier Quality: fascicolo di reso collegato a un lotto operativo e al documento originale.
  var sqCasi=()=>((S().qm||{}).supplier||[]);
  function sqCaso(id){var c=sqCasi().find(c=>c.id===String(id||''));if(!c)throw Error('Pratica Supplier Quality inesistente.');return c;}
  function sqReso(c){return (S().resiFornitore||[]).find(x=>x.riferimento===c.reso&&x.sq===c.id);}
  function sqFase(c){
    var a=sqReso(c),l=c.sostituzione&&((S().qm||{}).lotti||[]).find(x=>x.numero===c.sostituzione.lotto);
    if(c.annullato)return 'annullato';
    if(c.chiuso)return c.esitoFinale==='negativo'?'chiuso · sostituzione non conforme':'chiuso';
    if(!a)return 'incoerente';
    if(a.stato==='prelievo')return 'prelievo RF';
    if(a.stato==='ddt')return 'spedizione';
    if(a.stato!=='spedito')return 'incoerente';
    if(a.fatturaReso&&!a.notaCredito)return 'nota di credito';
    if(c.esito==='sostituzione'){
      if(!l)return 'attesa sostituzione';
      if(statoOperativo(l).stato!=='chiuso')return 'controllo sostituzione';
    }
    return c.consuntivo?'da chiudere':'consuntivo costi';
  }
  function sqApri(i){
    var l=lotto(i.lotto);
    if(!l.operativo||l.origine!=='01'||!l.decisione||!l.decisione.rifiutata)throw Error('Serve un lotto QM di acquisto con merce rifiutata (QA11).');
    var data=giorno(i.data,l.ultimo),scadenza=giorno(i.scadenza,data),motivo=testo(i.motivo,'Motivo del reso'),autorizzazione=testo(i.autorizzazione,'Accordo/riferimento del fornitore',120);
    if(!['122','161'].includes(i.movimento)||!['rimborso','sostituzione'].includes(i.esito))throw Error('Scegli movimento 122/161 e accordo con il fornitore.');
    var qs=WM().quanti(q=>q.qm===l.numero&&q.qmInEsame&&q.ubic==='Q-ZONE'&&!q.sq&&q.qta>0&&!l.rilavorazioni.some(r=>r.udc===q.udc&&r.stato==='in corso'));
    var max=r2(qs.reduce((a,q)=>a+q.qta,0)),qta=qtaLotto(l,i.qta,'Quantità da rendere',N().materiale(l.mat).um==='pz'?1:0.01,max);
    var costiBase=r2(l.costi.filter(x=>['rilavorazione','riesame'].includes(x.tipo)).reduce((a,x)=>a+x.importo,0)*qta/l.qta);
    return transazione(()=>{
      var q=Q(),ls=q.supplier=q.supplier||[],c={id:'SQ-'+String(ls.length+1).padStart(5,'0'),lotto:l.numero,ordine:l.rif,documento:l.doc,mat:l.mat,fornitore:l.fornitore,qta,data,ultimo:data,scadenza,motivo,autorizzazione,movimento:i.movimento,esito:i.esito,costiBase,atteso:i.esito==='sostituzione'?scadenza:null,consuntivo:null};
      ls.push(c);c.reso=window.MM4.sqPrepara(c,l);l.ultimo=data;l.stato=statoOperativo(l).stato;
      return '<p>Pratica '+L.esc(c.id)+' · '+L.esc(c.reso)+' aperta. Conferma le missioni RF da Q-ZONE a GI-ZONE, poi DDT e uscita '+c.movimento+'. La merce resta indisponibile fino alla spedizione.</p>';
    });
  }
  // Residuo aperto dell'ordine da riservare alla sola sostituzione; gli altri ricevimenti non possono assorbirlo.
  function sqAnnulla(i){
    var c=sqCaso(i.pratica),a=sqReso(c),data=giorno(i.data,c.ultimo),motivo=testo(i.motivo,'Motivo annullamento');
    if(c.chiuso||c.annullato||!a||a.stato!=='prelievo')throw Error('Annullamento consentito solo prima del prelievo RF e DDT.');
    return transazione(()=>{WM().annullaSQ(a,data,motivo);a.stato='annullato';a.motivoAnnullamento=motivo;a.dataAnnullamento=data;if(a.ordineReso){var or=(S().ordiniResoFornitore||[]).find(x=>x.numero===a.ordineReso);if(or)or.stato='annullato';}c.annullato=data;c.ultimo=data;c.motivoAnnullamento=motivo;lotto(c.lotto).ultimo=data;return '<p>Pratica annullata. Le UdC rimangono in quarantena e sono nuovamente disponibili per una disposizione QM; nessuna uscita merci.</p>';});
  }
  function sqRiservato(ordine){
    return r2(sqCasi().filter(c=>String(c.ordine)===String(ordine)&&c.esito==='sostituzione'&&!c.sostituzione&&sqReso(c)?.stato==='spedito').reduce((s,c)=>s+c.qta,0));
  }
  function sqVerificaEntrata(id,o,data,qta,i){
    var c=sqCaso(id),a=sqReso(c);
    if(String(c.ordine)!==String(o.numero)||c.esito!=='sostituzione'||c.sostituzione||!a||a.stato!=='spedito'||c.chiuso||a.fatturaReso&&!a.notaCredito)throw Error('Sostituzione non autorizzata: completa reso e nota di credito prima del nuovo 101.');
    giorno(data,[c.ultimo,a.dataUscita,a.notaCredito?.data||''].sort().at(-1));
    testo(i?.lotto,'Lotto/colata sostitutiva',120);var ddt=testo(i?.ddt,'DDT sostitutivo',120);if((S().acquisti||[]).some(o=>o.fornitore===c.fornitore&&(o.entrate||[]).some(e=>e.ddt&&e.ddt.toUpperCase()===ddt.toUpperCase()&&e.data.slice(0,4)===data.slice(0,4))))throw Error('DDT sostitutivo già registrato.');
    if(qta!==c.qta)throw Error('La sostituzione deve coincidere con la quantità concordata ('+c.qta+').');
    var l=lotto(c.lotto),n=l.modo==='totale'?qta:l.campione;if(N().materiale(l.mat).um==='pz')n=Math.min(qta,n);
    return {c,piano:{origine:'01',mat:l.mat,qta,n,ac:Math.min(l.ac,n-1),re:Math.min(l.ac,n-1)+1,scadenza:piuGiorni(data,Math.max(0,Math.round((Date.parse(l.scadenza)-Date.parse(l.data))/864e5))),modo:l.modo,piano:JSON.parse(JSON.stringify(l.piano))}};
  }
  function sqRegistraEntrata(info,id,doc,data){
    var c=info.c,l=lotto(id);l.sostituzioneDi=c.id;c.sostituzione={lotto:id,doc,data};c.ultimo=data;
  }
  function sqRicevi(i){
    var c=sqCaso(i.pratica),lot=String(i.colata||'').trim();
    if(!lot)throw Error('Indica il lotto/colata della merce sostitutiva.');
    var ddt=testo(i.ddt,'DDT sostitutivo',120);if((S().acquisti||[]).some(o=>o.fornitore===c.fornitore&&(o.entrate||[]).some(e=>e.ddt&&e.ddt.toUpperCase()===ddt.toUpperCase()&&e.data.slice(0,4)===String(i.data||'').slice(0,4))))throw Error('DDT sostitutivo già registrato.');
    return window.MM4.entrata({ordine:c.ordine,data:i.data,qta:c.qta,lotto:lot,ddt,danneggiati:i.danneggiati, sqSostituzione:c.id});
  }
  function sqDDT(i){var c=sqCaso(i.pratica);giorno(i.data,c.ultimo);return window.MM4.ddtReso({reso:c.reso,data:i.data,ddt:i.ddt});}
  function sqSpedisci(i){var c=sqCaso(i.pratica);giorno(i.data,c.ultimo);return window.MM4.uscitaReso({reso:c.reso,data:i.data});}
  function sqCredito(i){var c=sqCaso(i.pratica);giorno(i.data,c.ultimo);return window.MM4.notaCreditoReso({reso:c.reso,data:i.data,rif:i.rif});}
  function sqCosti(i){
    var c=sqCaso(i.pratica),a=sqReso(c);
    if(c.chiuso||c.consuntivo||!a||a.stato!=='spedito'||a.fatturaReso&&!a.notaCredito)throw Error('Prima completa la spedizione e l’eventuale nota di credito; il consuntivo si registra una sola volta.');
    if(c.esito==='sostituzione'&&(!c.sostituzione||statoOperativo(lotto(c.sostituzione.lotto)).stato!=='chiuso'))throw Error('Completa anche il controllo della sostituzione.');
    var ultimo=[c.ultimo,a.dataUscita,a.notaCredito?.data||'',c.sostituzione?lotto(c.sostituzione.lotto).ultimo:'',...((S().wm||{}).compiti||[]).filter(t=>t.qm===c.sostituzione?.lotto&&t.stato==='confermato'&&t.qm).map(t=>t.confermato)].sort().at(-1),data=giorno(i.data,ultimo);
    var trasporto=numero(i.trasporto,'Trasporto reso €',0,1000000,false),movimentazione=numero(i.movimentazione,'Movimentazione €',0,1000000,false),amministrazione=numero(i.amministrazione,'Gestione reclamo €',0,1000000,false);
    var totale=r2(c.costiBase+trasporto+movimentazione+amministrazione),richiesto=numero(i.richiesto,'Indennizzo richiesto €',0,totale,false),recuperato=numero(i.recuperato,'Indennizzo documentato €',0,richiesto,false);
    var evidenza=recuperato?testo(i.evidenza,'Documento distinto dalla NC merce',120):String(i.evidenza||'').trim(),motivazione=testo(i.motivazione,'Accordo finale/motivo mancato recupero');
    if(recuperato&&((a.notaCredito&&a.notaCredito.rif.toUpperCase()===evidenza.toUpperCase())||sqCasi().some(x=>x.fornitore===c.fornitore&&x.consuntivo?.recuperato&&x.consuntivo.evidenza.toUpperCase()===evidenza.toUpperCase())))throw Error('Evidenza già utilizzata o coincidente con la nota di credito merce.');
    return transazione(()=>{c.consuntivo={data,trasporto,movimentazione,amministrazione,base:c.costiBase,totale,richiesto,recuperato,netto:r2(totale-recuperato),evidenza,motivazione};c.ultimo=data;return '<p>Costi della pratica € '+L.eur(totale)+' · recuperati € '+L.eur(recuperato)+' · costo residuo € '+L.eur(totale-recuperato)+'. Valori gestionali, separati dal credito merce FI.</p>';});
  }
  function sqChiudi(i){
    var c=sqCaso(i.pratica);if(sqFase(c)!=='da chiudere')throw Error('Completa tutte le fasi della pratica prima della chiusura.');
    var data=giorno(i.data,c.ultimo),l=c.sostituzione?lotto(c.sostituzione.lotto):null,esito=l&&(l.decisione.codice!=='A'||l.decisione.rifiutata>0)?'negativo':'positivo';
    return transazione(()=>{c.chiuso=data;c.ultimo=data;c.esitoFinale=esito;return '<p>Pratica '+L.esc(c.id)+' chiusa: '+(esito==='negativo'?'sostituzione non conforme, esito negativo nella valutazione.':'accordo completato.')+'</p>';});
  }
  function sqMonitor(){
    var oggi=WM()&&WM().attivo()?WM().oggi():S().avviato,ls=(S().qm||{}).lotti||[],casi=sqCasi().map(c=>Object.assign({},c,{fase:sqFase(c),resoDoc:sqReso(c)||null,ritardo:!c.annullato&&((!c.chiuso&&c.scadenza<oggi)||(c.chiuso&&c.chiuso>c.scadenza))})),gruppi={};
    function g(f){return gruppi[f]||(gruppi[f]={fornitore:f,decisi:0,punti:0,consegne:0,puntuali:0,pratiche:0,risolteInTempo:0,aperte:0});}
    ls.filter(l=>l.origine==='01'&&l.decisione&&l.fornitore).forEach(l=>{var f=g(l.fornitore);f.decisi++;f.punti+=l.decisione.punti;});
    // Ogni ricevimento è confrontato con la data promessa fotografata al 101; nessuna aggregazione di kg e pezzi.
    (S().acquisti||[]).forEach(o=>(o.entrate||[]).filter(e=>!e.stornato&&e.attesoSQ).forEach(e=>{var f=g(o.fornitore);f.consegne++;if(e.data<=e.attesoSQ)f.puntuali++;}));
    casi.forEach(c=>{var f=g(c.fornitore);if(c.annullato)return;if(!c.chiuso)f.aperte++;if(c.chiuso||c.ritardo){f.pratiche++;if(c.chiuso&&!c.ritardo&&c.esitoFinale!=='negativo')f.risolteInTempo++;}});
    var fornitori=Object.values(gruppi).map(f=>{
      var qualita=f.decisi?Math.round(f.punti/f.decisi):null,puntualita=f.consegne?Math.round(100*f.puntuali/f.consegne):null,risposta=f.pratiche?Math.round(100*f.risolteInTempo/f.pratiche):null,criteri=[[qualita,60],[puntualita,25],[risposta,15]].filter(x=>x[0]!=null),indice=criteri.length?Math.round(criteri.reduce((s,x)=>s+x[0]*x[1],0)/criteri.reduce((s,x)=>s+x[1],0)):null;
      return Object.assign(f,{qualita,puntualita,risposta,indice,classe:indice==null?'—':indice>=95?'A':indice>=80?'B':'C'});
    }).sort((a,b)=>(b.indice??-1)-(a.indice??-1));
    var costi={base:0,aggiuntivi:0,recuperato:0,netto:0,creditiMerce:0};
    casi.forEach(c=>{if(c.consuntivo){costi.base=r2(costi.base+c.consuntivo.base);costi.aggiuntivi=r2(costi.aggiuntivi+c.consuntivo.totale-c.consuntivo.base);costi.recuperato=r2(costi.recuperato+c.consuntivo.recuperato);}if(c.resoDoc?.notaCredito)costi.creditiMerce=r2(costi.creditiMerce+c.resoDoc.notaCredito.imponibile);});
    costi.netto=r2(costi.base+costi.aggiuntivi-costi.recuperato);
    return {oggi,casi,fornitori,costi,aperti:casi.filter(c=>!c.chiuso&&!c.annullato).length,scaduti:casi.filter(c=>!c.chiuso&&c.ritardo).length};
  }

  function quadro(){
    var q=S().qm||{},d=WM()&&WM().attivo()?WM().oggi():S().avviato,ls=(q.lotti||[]).filter(l=>l.operativo).map(l=>{
      var st=statoOperativo(l),costi=l.costi.reduce((a,x)=>a+x.importo,0),perdita=l.disposizioni.reduce((a,x)=>a+(x.perdita||0),0);
      return Object.assign({},l,st,{costoOperativo:r2(costi),perdita:r2(perdita),totale:r2(costi+perdita)});
    }),avvisi=[],gruppi={};
    function warn(l,r,testo,azione){avvisi.push({livello:l,rif:r,testo,azione});}
    ls.forEach(l=>{if(['aperto','risultati'].includes(l.stato))warn(l.scadenza<d?'critica':'attenzione',l.numero,'Controllo / decisione '+(l.scadenza<d?'scaduta':'da completare')+' entro '+l.scadenza,'Registrare risultati e QA11.');if(l.stato==='disposizione')warn('attenzione',l.numero,'Merce non conforme ancora isolata.','Completare disposizione: reso fornitore, rilavorazione o rottamazione.');if(l.stato==='messa a posto')warn('attenzione',l.numero,'Merce approvata in attesa di RF.','Confermare la messa a posto.');});
    (q.lotti||[]).filter(l=>l.origine==='01').forEach(l=>{
      var k=l.fornitore+'|'+l.mat,um=(S().materiali[l.mat]||{}).um||'',f=gruppi[k]||(gruppi[k]={fornitore:l.fornitore,mat:l.mat,um,ricevuto:0,deciso:0,rifiutato:0,lotti:0,decisi:0,punti:0,operativi:0});
      f.lotti++;f.ricevuto=r2(f.ricevuto+l.qta);if(l.operativo)f.operativi++;if(l.decisione){f.decisi++;f.deciso=r2(f.deciso+l.qta);f.rifiutato=r2(f.rifiutato+l.decisione.rifiutata);f.punti+=l.decisione.punti;}
    });
    var valutazioni=Object.values(gruppi).map(f=>Object.assign(f,{ppm:f.deciso?Math.round(f.rifiutato/f.deciso*1e6):null,indice:f.decisi?Math.round(f.punti/f.decisi):null}));
    var kpi={aperti:ls.filter(l=>l.stato!=='chiuso').length,nonConformi:ls.filter(l=>l.stato==='disposizione').length,scaduti:ls.filter(l=>['aperto','risultati'].includes(l.stato)&&l.scadenza<d).length,rilavorazioni:ls.reduce((a,l)=>a+l.inRilavorazione,0),perdita:r2(ls.reduce((a,l)=>a+l.perdita,0)),costoOperativo:r2(ls.reduce((a,l)=>a+l.costoOperativo,0)),totale:r2(ls.reduce((a,l)=>a+l.totale,0))};
    var costi={controllo:0,rilavorazione:0,riesame:0,rottamazione:kpi.perdita};ls.forEach(l=>l.costi.forEach(c=>costi[c.tipo]=r2((costi[c.tipo]||0)+c.importo)));
    kpi.nonQualita=r2(costi.rilavorazione+costi.riesame+costi.rottamazione); valutazioni.forEach(f=>f.classe=f.indice==null?'—':f.indice>=95?'A':f.indice>=80?'B':'C');
    var sq=sqMonitor();sq.casi.filter(c=>!c.chiuso&&!c.annullato).forEach(c=>warn(c.ritardo?'critica':'attenzione',c.id,'Supplier Quality · '+c.fase+' · accordo entro '+c.scadenza,'Aprire la pratica Supplier Quality nel modulo QM.'));
    kpi.sqAperti=sq.aperti;kpi.sqScaduti=sq.scaduti;kpi.nonQualitaLordo=r2(kpi.nonQualita+sq.costi.aggiuntivi);kpi.nonQualitaNetto=r2(kpi.nonQualitaLordo-sq.costi.recuperato);
    return {data:d,lotti:ls,config:qOps(),avvisi,valutazioni,kpi,costi,supplier:sq};
  }

  // ── piano di controllo (QP01) ──
  function caratteristica(i) {
    var q = Q(), m = String(i.materiale || '').trim(); N().materiale(m);
    var p = q.piani[m] || (q.piani[m] = {origine: i.origine === '04' ? '04' : '01', descrizione: 'Piano creato dall’allievo', caratteristiche: []});
    var nome = String(i.nome || '').trim(); if (!nome) throw Error('Scrivi che cosa si controlla (es. «planarità della base»).');
    var cod = String(i.codice || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); if (!cod) throw Error('Dai un codice breve alla caratteristica (es. PLAN).');
    if (p.caratteristiche.some(function (c) { return c.cod === cod; })) throw Error('Nel piano di ' + m + ' esiste già la caratteristica ' + cod + '.');
    var c = {cod: cod, nome: nome, tipo: i.tipo === 'S' ? 'S' : 'Q'};
    if (c.tipo === 'Q') {
      c.um = String(i.um || '').trim() || 'mm';
      c.min = i.min == null || i.min === '' ? null : L.num(i.min, 'Limite inferiore', -1e9);
      c.max = i.max == null || i.max === '' ? null : L.num(i.max, 'Limite superiore', -1e9);
      if (c.min == null && c.max == null) throw Error('Una misura ha bisogno di almeno un limite (inferiore o superiore).');
      if (c.min != null && c.max != null && c.min >= c.max) throw Error('Il limite inferiore deve essere minore del superiore.');
      c.nominale = i.nominale == null || i.nominale === '' ? null : L.num(i.nominale, 'Valore nominale', -1e9);
    }
    p.caratteristiche.push(c); N().salva();
    return '<p class="lab-nota">Caratteristica <b>' + L.esc(cod) + '</b> aggiunta al piano di ' + L.esc(m) + '. Vale per i lotti di controllo creati da adesso: quelli già aperti mantengono il piano con cui sono nati.</p>';
  }
  // ── campionamento: ISO 2859-1, livello generale II (lettere A–L) ──
  var TAB = [[8, 2], [15, 3], [25, 5], [50, 8], [90, 13], [150, 20], [280, 32], [500, 50], [1200, 80], [3200, 125], [10000, 200], [35000, 315]];
  function campione(mat, qta) {
    var m = N().materiale(mat);
    if (m.um !== 'pz') return {n: 3, regola: '3 prelievi per lotto (materiale a peso: si misura su 3 barre di fasci diversi)'};
    var n = qta <= 1 ? 1 : (TAB.find(function (t) { return qta <= t[0]; }) || [0, 500])[1];
    n = Math.min(n, Math.round(qta));
    return {n: n, regola: 'ISO 2859-1 livello II: lotto di ' + L.n0(qta) + ' pz → campione di ' + n + ' pz'};
  }
  // ── lotti di controllo dai movimenti 101 reali ──
  var chiaveMov = function (x) { return [x.data, x.mat, x.tipo, x.rif, x.qta].join('|'); };
  function origineDi(x) {
    var s = S();
    if ((s.acquisti || []).some(function (o) { return o.numero === String(x.rif); })) return '01';
    if ((s.produzione || []).some(function (o) { return o.numero === String(x.rif); })) return '04';
    return '';
  }
  function genera(i) {
    var q = Q(), n = N(), data = i && i.data ? n.data(i.data) : null, nuovi = [];
    (S().movimenti || []).forEach(function (x) {
      if (x.qm || x.tipo !== '101' || !(x.qta > 0) || !q.piani[x.mat]) return;
      if (data && x.data > data) return;
      var o = origineDi(x); if (!o || o !== q.piani[x.mat].origine) return;
      var k = chiaveMov(x); if (q.lotti.some(function (l) { return l.chiave === k; })) return;
      var c = campione(x.mat, x.qta), num = o + String(++q.prog.lotto).padStart(10, '0');
      var ord = o === '01' ? (S().acquisti || []).find(function (a) { return a.numero === String(x.rif); }) : null;
      nuovi.push(num);
      q.lotti.push({numero: num, chiave: k, origine: o, mat: x.mat, qta: x.qta, data: x.data, rif: String(x.rif), fornitore: ord ? ord.fornitore : '',
        lotto: (x.lotti && x.lotti[0] && x.lotti[0].lotto) || '', campione: c.n, regola: c.regola, piano: JSON.parse(JSON.stringify(q.piani[x.mat].caratteristiche)),
        risultati: null, decisione: null, stato: 'aperto'});
    });
    n.salva();
    return '<p class="lab-nota">' + (nuovi.length ? 'Creati ' + nuovi.length + ' lotti di controllo: <b>' + nuovi.join(', ') + '</b>. Fino alla decisione d’impiego la merce è «in controllo qualità».'
      : 'Nessun movimento nuovo da controllare: ogni entrata o versamento dei materiali con piano ha già il suo lotto.') + '</p>';
  }
  var lotto = function (num) { var l = Q().lotti.find(function (x) { return x.numero === String(num || '').trim(); }); if (!l) throw Error('Lotto di controllo ' + (num || '') + ' inesistente: prima creali da «Genera lotti».'); return l; };
  var dentro = function (c, v) { return (c.min == null || v >= c.min - 1e-9) && (c.max == null || v <= c.max + 1e-9); };
  // ── registrazione risultati (QE51N): un valore per misura (media del campione), sì/no per i controlli visivi ──
  function risultati(i) {
    var l = lotto(i.lotto);if(l.operativo)return risultatiOperativi(l,i);
    var n = N(), data = n.data(i.data);
    if (l.decisione) throw Error('Il lotto ' + l.numero + ' ha già la decisione d’impiego: i risultati non si cambiano più.');
    if (data < l.data) throw Error('Il controllo non può precedere l’arrivo della merce (' + L.fd(l.data) + ').');
    var esame = i.esaminati == null || i.esaminati === '' ? l.campione : Math.round(L.num(i.esaminati, 'Pezzi o prelievi esaminati', 1));
    if (esame < l.campione) throw Error('Il piano chiede ' + l.campione + ' ' + (l.campione === 1 ? 'pezzo' : 'pezzi/prelievi') + ' (' + l.regola + '): ne hai esaminati ' + esame + '.');
    var ris = l.piano.map(function (c) {
      var v = i['c_' + c.cod];
      if (v == null || String(v).trim() === '') throw Error('Manca il risultato di «' + c.nome + '».');
      if (c.tipo === 'S') { var okv = v === true || v === 'si' || v === 'ok'; if (!okv && v !== 'no' && v !== false) throw Error('Per «' + c.nome + '» scegli conforme o non conforme.'); return {cod: c.cod, valore: okv ? 'conforme' : 'non conforme', ok: okv}; }
      var x = L.num(v, c.nome, -1e9); return {cod: c.cod, valore: x, ok: dentro(c, x)};
    });
    l.risultati = {data: data, esaminati: esame, valori: ris, difettosi: i.difettosi == null || i.difettosi === '' ? 0 : Math.round(L.num(i.difettosi, 'Pezzi difettosi trovati', 0))};
    if (l.risultati.difettosi > esame) throw Error('I difettosi non possono essere più degli esaminati.');
    l.stato = 'risultati'; n.salva();
    var ko = ris.filter(function (r) { return !r.ok; });
    return '<p class="lab-nota">Risultati del lotto ' + l.numero + ' registrati: ' + (ko.length ? '<b>' + ko.length + ' caratteristiche fuori specifica</b> (' + ko.map(function (r) { return r.cod; }).join(', ') + '). Ora decidi: rifiuto (totale o parziale) o accettazione in deroga motivata.' : 'tutto conforme. Ora la decisione d’impiego.') + '</p>';
  }
  // ── decisione d'impiego (QA11) ──
  function decisione(i) {
    var l = lotto(i.lotto);if(l.operativo)return decisioneOperativa(l,i);
    var n = N(), data = n.data(i.data), cod = String(i.codice || '');
    if (!DECISIONI[cod]) throw Error('Scegli il codice della decisione.');
    if (!l.risultati) throw Error('Prima registra i risultati del lotto ' + l.numero + ' (Risultati).');
    if (l.decisione) throw Error('Il lotto ' + l.numero + ' ha già la decisione ' + l.decisione.codice + '.');
    if (data < l.risultati.data) throw Error('La decisione non può precedere il controllo (' + L.fd(l.risultati.data) + ').');
    var ko = l.risultati.valori.filter(function (r) { return !r.ok; }).length || l.risultati.difettosi > 0;
    var motivo = String(i.motivo || '').trim(), rif = 0;
    if (cod === 'A' && ko) throw Error('Ci sono caratteristiche fuori specifica o pezzi difettosi: non si accetta «pulito». Scegli rifiuto parziale/totale oppure accettazione in deroga con motivo e autorizzazione.');
    if (cod === 'AD') {
      if (!ko) throw Error('La deroga serve solo se qualcosa è fuori specifica: qui è tutto conforme, usa A.');
      if (!motivo) throw Error('La deroga va motivata (es. «spessore 2,35: il cliente accetta, nessun effetto sulla resistenza»).');
      if (!String(i.autorizzato || '').trim()) throw Error('Scrivi chi autorizza la deroga (responsabile qualità).');
    }
    if (cod === 'R') rif = l.qta;
    if (cod === 'RP') {
      rif = L.num(i.rifiutata, 'Quantità rifiutata', 0.001);
      if (rif >= l.qta - 1e-9) throw Error('Rifiutare tutto il lotto è la decisione R.');
    }
    if ((cod === 'R' || cod === 'RP') && !motivo) throw Error('Scrivi il motivo del rifiuto: finisce nell’avviso qualità.');
    var punti = cod === 'A' ? 100 : cod === 'AD' ? 80 : Math.max(0, Math.round(100 * (1 - rif / l.qta)));
    l.decisione = {codice: cod, data: data, rifiutata: r2(rif), accettata: r2(l.qta - rif), motivo: motivo, autorizzato: String(i.autorizzato || '').trim(), punti: punti};
    var msg = '';
    if (rif > 0) {
      var tipo = l.origine === '01' ? 'Q2' : 'Q3';
      var av = nuovoAvviso({tipo: tipo, mat: l.mat, qta: rif, data: data, partner: l.fornitore, lotto: l.numero, d2: motivo + ' — lotto di controllo ' + l.numero + (l.lotto ? ', lotto ' + l.lotto : '') + '.'});
      l.decisione.avviso = av.numero; l.stato = 'attesa movimento';
      msg = ' Creato l’avviso <b>' + av.numero + '</b> (' + TIPI_AVVISO[tipo] + '). <b>Adesso nel WMS → Stock bloccato</b> blocca ' + L.n0(rif) + ' ' + N().materiale(l.mat).um + ' di ' + l.mat + ' (344, verso Q-ZONE): il lotto si chiude da solo quando il blocco risulta nei dati.';
    } else l.stato = 'chiuso';
    aggiornaMovimenti(); n.salva();
    return '<p class="lab-nota">Decisione <b>' + DECISIONI[cod] + '</b> sul lotto ' + l.numero + ': accettati ' + L.n0(l.decisione.accettata) + ', rifiutati ' + L.n0(rif) + '. Indice qualità del lotto ' + punti + '/100.' + msg + ' Nessuna scrittura contabile: il costo di uno scarto nasce solo con la rottamazione 555.</p>';
  }
  // abbina i rifiuti ai blocchi reali del WMS (101 in bloccato o 344), ognuno usato una volta sola
  function aggiornaMovimenti() {
    var q = Q(), blocchi = ((S().wm || {}).blocchi || []), usati = {};
    q.lotti.forEach(function (l) { (l.movimenti || []).forEach(function (k) { usati[k] = true; }); });
    q.lotti.filter(function (l) { return !l.operativo && l.stato === 'attesa movimento'; }).forEach(function (l) {
      var serve = l.decisione.rifiutata - (l.movimenti || []).reduce(function (t, k) { return t + Number(k.split('|')[3] || 0); }, 0);
      blocchi.forEach(function (b, idx) {
        if (serve <= 1e-9) return;
        var k = [idx, b.data, b.tipo, b.qta].join('|');
        if (usati[k] || b.mat !== l.mat || b.data < l.data || !/^(101 in bloccato|344 da libero)/.test(b.tipo)) return;
        usati[k] = true; (l.movimenti = l.movimenti || []).push(k); serve -= b.qta;
      });
      if (serve <= 1e-9) { l.stato = 'chiuso'; l.chiusoIl = (l.movimenti || []).map(function (k) { return k.split('|')[1]; }).sort().slice(-1)[0]; }
    });
  }
  // ── avvisi qualità (QM01 / QM02) con 8D ──
  function nuovoAvviso(x) {
    var q = Q(), num = '2' + String(++q.prog.avviso).padStart(8, '0');
    var a = {numero: num, tipo: x.tipo, mat: x.mat, qta: r2(x.qta), data: x.data, partner: x.partner || '', lotto: x.lotto || '', d2: x.d2 || '', d3: '', d4: '', d5: '', d7: '', stato: 'aperto', storia: [{data: x.data, testo: 'aperto'}]};
    q.avvisi.push(a); return a;
  }
  function avviso(i) {
    var n = N(), data = n.data(i.data), tipo = String(i.tipo || ''); if (!TIPI_AVVISO[tipo]) throw Error('Scegli il tipo di avviso.');
    var mat = String(i.materiale || '').trim(); n.materiale(mat);
    var partner = String(i.partner || '').trim();
    if (tipo === 'Q1') n.cliente(partner); else if (tipo === 'Q2') n.fornitore(partner);
    var qta = L.num(i.qta, 'Quantità non conforme', 0.001), d2 = String(i.descrizione || '').trim();
    if (d2.length < 15) throw Error('Descrivi il problema in modo che un collega lo capisca senza chiederti nulla (almeno 15 caratteri: cosa, dove, quanti).');
    var a = nuovoAvviso({tipo: tipo, mat: mat, qta: qta, data: data, partner: partner, d2: d2});
    n.salva(); return '<p class="lab-nota">Avviso <b>' + a.numero + '</b> aperto (' + TIPI_AVVISO[tipo] + '). Compila il contenimento entro 24 ore, poi causa radice e azioni.</p>';
  }
  var avvisoDi = function (num) { var a = Q().avvisi.find(function (x) { return x.numero === String(num || '').trim(); }); if (!a) throw Error('Avviso ' + (num || '') + ' inesistente.'); return a; };
  function aggiornaAvviso(i) {
    var a = avvisoDi(i.avviso), n = N(), data = n.data(i.data);
    if (a.stato === 'chiuso') throw Error('L’avviso ' + a.numero + ' è chiuso.');
    if(a.rma||Q().lotti.some(x=>x.operativo&&x.numero===a.lotto))giorno(data,a.storia.at(-1).data);
    var cambiati = FASI.filter(function (f) { var v = String(i[f[0]] || '').trim(); if (v && v !== a[f[0]]) { a[f[0]] = v; return true; } return false; });
    if (!cambiati.length) throw Error('Scrivi almeno una fase nuova o modificata.');
    a.stato = a.d5 ? 'in verifica' : a.d3 ? 'contenuto' : 'aperto';
    a.storia.push({data: data, testo: cambiati.map(function (f) { return f[0].toUpperCase(); }).join(', ') + ' aggiornate'});
    n.salva(); return '<p class="lab-nota">Avviso ' + a.numero + ': ' + cambiati.map(function (f) { return f[1].split(' · ')[0]; }).join(', ') + ' salvate. Stato: ' + a.stato + '.</p>';
  }
  function chiudiAvviso(i) {
    var a = avvisoDi(i.avviso), n = N(), data = n.data(i.data);
    if (a.stato === 'chiuso') throw Error('Già chiuso.');
    var l = Q().lotti.find(x=>x.numero===a.lotto&&x.operativo);
    if(l||a.rma){giorno(data,a.storia.at(-1).data);if(l&&sqCasi().some(c=>c.lotto===l.numero&&!c.chiuso&&!c.annullato))throw Error('Completa le pratiche Supplier Quality collegate prima della chiusura 8D.');if(l&&statoOperativo(l).stato!=='chiuso')throw Error('Completa le disposizioni del lotto e le missioni RF prima della chiusura.');}
    var manca = FASI.filter(function (f) { return (l||a.rma||f[0] !== 'd7') && !a[f[0]]; });
    if (manca.length) throw Error('Per chiudere servono: ' + manca.map(function (f) { return f[1]; }).join('; ') + '.');
    if (/^(errore umano|distrazione|disattenzione)\.?$/i.test(a.d4.trim())) throw Error('«Errore umano» non è una causa radice: chiediti ancora «perché?» (formazione, istruzione, attrezzo, controllo mancante).');
    var eff = String(i.efficacia || '').trim(); if (!eff) throw Error('D8: scrivi come hai verificato che l’azione correttiva funziona (es. «3 lotti successivi senza difetti»).');
    a.efficacia = eff; a.stato = 'chiuso'; a.chiuso = data; a.storia.push({data: data, testo: 'chiuso · efficacia: ' + eff});
    n.salva(); return '<p class="lab-nota">Avviso ' + a.numero + ' chiuso il ' + L.fd(data) + ' (' + Math.round((new Date(data) - new Date(a.data)) / 864e5) + ' giorni).</p>';
  }
  // ── valutazione fornitori e cruscotto ──
  function report() {
    aggiornaMovimenti();
    var q = Q(), forn = {};
    q.lotti.filter(function (l) { return l.origine === '01'; }).forEach(function (l) {
      var f = forn[l.fornitore] || (forn[l.fornitore] = {fornitore: l.fornitore, lotti: 0, decisi: 0, ricevuto: 0, rifiutato: 0, punti: 0});
      f.lotti++; f.ricevuto += l.qta;
      if (l.decisione) { f.decisi++; f.rifiutato += l.decisione.rifiutata; f.punti += l.decisione.punti; }
    });
    var fornitori = Object.keys(forn).map(function (k) {
      var f = forn[k]; f.ppm = f.ricevuto ? Math.round(f.rifiutato / f.ricevuto * 1e6) : 0; f.indice = f.decisi ? Math.round(f.punti / f.decisi) : null;
      f.classe = f.indice == null ? '—' : f.indice >= 95 ? 'A · affidabile' : f.indice >= 80 ? 'B · da sorvegliare' : 'C · piano di miglioramento';
      return f;
    });
    var interni = q.lotti.filter(function (l) { return l.origine === '04' && l.decisione; });
    var prodotti = interni.reduce(function (t, l) { return t + l.qta; }, 0), scarti = interni.reduce(function (t, l) { return t + l.decisione.rifiutata; }, 0);
    return {quadro:quadro(),fornitori: fornitori, aperti: q.lotti.filter(function (l) { return (l.operativo?statoOperativo(l).stato:l.stato) !== 'chiuso'; }).length, lotti: q.lotti.length,
      avvisiAperti: q.avvisi.filter(function (a) { return a.stato !== 'chiuso'; }).length, avvisi: q.avvisi.length,
      primaPassata: prodotti ? r2((prodotti - scarti) / prodotti * 100) : null};
  }
  // Tracciabilità transazionale: consultazione pura, anagrafiche separate e blocco logico
  // indipendente dal QM (nessun movimento IM/FI né doppio conteggio in quarantena).
  var trState=()=>S().tracciabilita||{fefo:{},scadenze:{},richiami:[]};
  var trWrite=()=>S().tracciabilita=S().tracciabilita||{fefo:{},scadenze:{},richiami:[]};
  var trKey=(m,l)=>JSON.stringify([m,l]);
  var trLots=m=>((S().lotti||{})[m]||{});
  var trToday=()=>window.WM4?.oggi()||S().avviato;
  var trKnown=(m,l)=>Object.prototype.hasOwnProperty.call(trLots(m),l)&&l!=='SENZA LOTTO';
  var trExpiry=(m,l)=>trState().scadenze[trKey(m,l)]?.scadenza||'';
  var trFefo=m=>!!trState().fefo[m]?.attivo;
  function trConfig(i){
    var m=String(i.materiale||''),data=N().data(i.data);
    N().materiale(m);if(!['si','no'].includes(i.attivo))throw Error('Scegli FIFO o FEFO.');
    trWrite().fefo[m]={attivo:i.attivo==='si',data};N().salva();
    return '<p>Politica '+(trFefo(m)?'FEFO: scadenza più vicina, esclusi lotti scaduti o senza data':'FIFO: data di entrata; i richiami restano bloccati')+'.</p>';
  }
  function trSetExpiry(i){
    var m=String(i.materiale||''),l=String(i.lotto||'').trim().toUpperCase(),data=N().data(i.data),scadenza=L.dataOk(i.scadenza),motivo=String(i.motivo||'').trim();
    if(!trKnown(m,l)||!motivo||motivo.length>500)throw Error('Lotto IM esistente e fonte della scadenza obbligatori.');
    if(!Number.isFinite(Date.parse(scadenza))||new Date(scadenza).toISOString().slice(0,10)!==scadenza)throw Error('Scadenza non valida.');
    if(scadenza<trLots(m)[l].data)throw Error('Scadenza anteriore alla prima entrata del lotto.');
    var t=trWrite(),k=trKey(m,l),old=t.scadenze[k];
    if(old&&data<old.data)throw Error('Data anteriore alla registrazione precedente.');
    t.scadenze[k]={scadenza,data,motivo,storia:(old?.storia||[]).concat(old?[{data:old.data,scadenza:old.scadenza,motivo:old.motivo}]:[])};
    N().salva();return '<p>Scadenza registrata con fonte documentale.</p>';
  }
  // Genealogia prudenziale: un ordine con più colate può averle mescolate in qualsiasi
  // pezzo del lotto prodotto. Conserviamo anche i consumi poi stornati: verifica manuale.
  function trGraph(){
    var edges=[],seen=new Set(),mv=S().movimenti||[];
    function edge(m,l,n,k,rif,fonte){
      if(!l||!k||l==='SENZA LOTTO'||k==='SENZA LOTTO'||trKey(m,l)===trKey(n,k))return;
      var id=JSON.stringify([m,l,n,k,rif]);if(seen.has(id))return;seen.add(id);
      edges.push({da:{mat:m,lotto:l},a:{mat:n,lotto:k},rif:String(rif),fonte});
    }
    function order(o,cons,source){
      var input=mv.filter(x=>String(x.rif)===String(o.numero)&&x.tipo===cons&&x.qta<0);
      var output=mv.filter(x=>String(x.rif)===String(o.numero)&&x.tipo==='101'&&x.qta>0&&x.mat===o.materiale);
      input.forEach(a=>output.forEach(b=>(a.lotti||[]).forEach(l=>(b.lotti||[]).forEach(k=>edge(a.mat,l.lotto,b.mat,k.lotto,o.numero,source)))));
    }
    (S().produzione||[]).forEach(o=>order(o,'261','PP · 261 → 101 (lotto misto prudenziale)'));
    (S().acquisti||[]).forEach(o=>order(o,'543','Conto lavoro · 543 → 101'));
    // Rientri 651: il documento di vendita prova la provenienza. Se più lotti
    // erano nella consegna, il nuovo lotto di reso è potenzialmente misto.
    (S().ordini||[]).filter(o=>o.tipo==='RE'&&o.rientrato).forEach(o=>{
      var r=((S().wm||{}).reverse||[]).find(x=>x.id===o.reverse);
      var f=(S().fatture||[]).find(x=>x.numero===o.fattura);
      var c=(S().consegne||[]).find(x=>x.numero===(r?.consegna||f?.consegna)&&x.tipo==='LF');
      if(!c)return;
      mv.filter(x=>x.tipo==='651'&&x.mat===o.materiale&&String(x.rif)===String(o.numero)).forEach(b=>
        (c.lotti||[]).forEach(l=>(b.lotti||[]).forEach(k=>edge(c.materiale,l.lotto,b.mat,k.lotto,o.numero,'651 · provenienza consegna (prudenziale)'))));
    });
    return edges;
  }
  function trReach(roots,edges,inverse=false){
    var found=new Map(roots.map(x=>[trKey(x.mat,x.lotto),x])),queue=roots.slice(),from=inverse?'a':'da',to=inverse?'da':'a',index=new Map();
    edges.forEach(e=>{var k=trKey(e[from].mat,e[from].lotto);if(!index.has(k))index.set(k,[]);index.get(k).push(e[to]);});
    for(var i=0;i<queue.length;i++)for(var x of index.get(trKey(queue[i].mat,queue[i].lotto))||[]){var k=trKey(x.mat,x.lotto);if(!found.has(k)){found.set(k,x);queue.push(x);}}
    return found;
  }
  function trRoots(i){
    var m=String(i.materiale||''),l=String(i.lotto||'').trim().toUpperCase(),sn=String(i.seriale||'').trim().toUpperCase();
    if(sn){
      var a=((S().seriali||{})[m]||{})[sn];if(!a)throw Error('Numero di serie inesistente per questo materiale.');
      var roots=[a.lotto];(S().movimenti||[]).filter(x=>x.mat===m&&(x.seriali||[]).includes(sn)).forEach(x=>{
        // Per i nuovi movimenti l'associazione seriale/lotto è esatta; per gli storici
        // plurilotto adottiamo il perimetro prudenziale, non una falsa precisione.
        var k=x.serialiLotto?.[sn];if(k)roots.push(k);else (x.lotti||[]).forEach(v=>roots.push(v.lotto));
      });
      return [...new Set(roots)].filter(k=>trKnown(m,k)).map(lotto=>({mat:m,lotto}));
    }
    if(!trKnown(m,l))throw Error('Seleziona un lotto IM esistente (oppure un seriale).');
    return [{mat:m,lotto:l}];
  }
  function trHoldSet(){
    var cases=trState().richiami;if(!cases.length)return new Map();
    return trReach(cases.flatMap(c=>c.radici),trGraph());
  }
  function trBlocked(m,l,data,holds){
    data=data||trToday();holds=holds||trHoldSet();
    if(holds.has(trKey(m,l)))return 'Product Recall';
    if((!l||l==='SENZA LOTTO'||!trKnown(m,l))&&[...holds.values()].some(x=>x.mat===m))return 'Lotto non identificato: richiamo da verificare';
    if(trFefo(m)){var d=trExpiry(m,l);if(!d)return 'Scadenza non documentata';if(d<data)return 'Lotto scaduto';}
    return '';
  }
  function trCompare(m,a,b){
    if(!trFefo(m))return 0;
    return (trExpiry(m,a)||'9999-12-31').localeCompare(trExpiry(m,b)||'9999-12-31');
  }
  // ATP: solo la quota aggiuntiva rispetto alle unità già bloccate QM/reso/344.
  function trExtra(m,data){
    var h=trHoldSet();if(!trFefo(m)&&![...h.values()].some(x=>x.mat===m))return 0;
    var lm=trLots(m),qs=((S().wm||{}).quant||[]).filter(q=>q.mat===m&&q.qta>0),blocked=0;
    if(window.WM4?.attivo()){
      var pending=new Set(((S().wm||{}).compiti||[]).filter(t=>t.stato==='aperto'&&t.tipo==='BLOCCO').map(t=>t.quant));
      blocked=qs.filter(q=>!pending.has(q.id)&&!q.qmInEsame&&!q.reverseInEsame&&!['Q-ZONE','DIFF','D200','P1100','IN-VIAGGIO'].includes(q.ubic)&&!String(q.ubic).startsWith('TERZI-')&&trBlocked(m,q.lotto,data,h)).reduce((a,q)=>a+q.qta,0);
    }else blocked=Object.keys(lm).filter(l=>trBlocked(m,l,data,h)).reduce((a,l)=>a+Math.max(0,lm[l].qta),0);
    return r2(Math.max(0,Math.min(blocked,(S().giacenze[m]||0)-((S().bloccato||{})[m]||0))));
  }
  function trReport(roots){
    var edges=trGraph(),desc=trReach(roots,edges),asc=trReach(roots,edges,true),lots=[...desc.values()].map(x=>({...x,qta:trLots(x.mat)[x.lotto]?.qta||0,scadenza:trExpiry(x.mat,x.lotto),origine:trLots(x.mat)[x.lotto]||{}}));
    var stock=((S().wm||{}).quant||[]).filter(q=>q.qta>0&&desc.has(trKey(q.mat,q.lotto))).map(q=>({mat:q.mat,lotto:q.lotto,ubic:q.ubic,udc:q.udc,qta:q.qta}));
    var matSet=new Set(lots.map(x=>x.mat)),incerte=[],clienti=[];
    (S().consegne||[]).filter(c=>c.tipo==='LF'&&c.pgi!==false&&matSet.has(c.materiale)).forEach(c=>{
      var ls=(c.lotti||[]).filter(l=>desc.has(trKey(c.materiale,l.lotto))),qta=r2(ls.reduce((a,l)=>a+l.qta,0));
      if(!c.lotti||c.lotti.some(l=>!trKnown(c.materiale,l.lotto))||Math.abs((c.lotti||[]).reduce((a,l)=>a+l.qta,0)-c.qta)>1e-9)incerte.push(c.numero);
      if(!qta)return;
      var resi=((S().wm||{}).reverse||[]).filter(r=>r.consegna===c.numero&&r.ricevuto).map(r=>({id:r.id,qta:r.ricevuto.qta}));
      // Solo un rientro documentato di una consegna interamente interessata
      // è attribuibile con certezza quantitativa; gli altri devono essere verificati.
      var recuperati=qta===c.qta?r2(Math.min(qta,resi.reduce((a,r)=>a+r.qta,0))):0;
      clienti.push({consegna:c.numero,cliente:c.cliente,mat:c.materiale,data:c.pgi||c.data,lotti:ls,qta,recuperati,resi,daVerificare:qta!==c.qta&&resi.length>0,seriali:(c.seriali||[]).filter(sn=>{var m=(S().movimenti||[]).find(x=>x.tipo==='601'&&x.mat===c.materiale&&x.rif===c.ordine&&(x.seriali||[]).includes(sn));return !m?.serialiLotto?.[sn]||desc.has(trKey(c.materiale,m.serialiLotto[sn]));})});
    });
    var seriali=[];matSet.forEach(m=>Object.entries((S().seriali||{})[m]||{}).forEach(([sn,a])=>{
      if(desc.has(trKey(m,a.lotto))||clienti.some(c=>c.mat===m&&c.seriali.includes(sn)))seriali.push({mat:m,sn,lotto:a.lotto,stato:a.stato,storia:a.storia||[]});
    }));
    var movimenti=(S().movimenti||[]).filter(x=>(x.lotti||[]).some(l=>desc.has(trKey(x.mat,l.lotto))));
    var nonIdentificati=((S().wm||{}).quant||[]).filter(q=>q.qta>0&&matSet.has(q.mat)&&!trKnown(q.mat,q.lotto)).map(q=>({mat:q.mat,ubic:q.ubic,udc:q.udc,qta:q.qta}));
    return {radici:roots,lotti:lots,nonIdentificati,antenati:[...asc.values()],archi:edges.filter(x=>desc.has(trKey(x.da.mat,x.da.lotto))||asc.has(trKey(x.a.mat,x.a.lotto))&&asc.has(trKey(x.da.mat,x.da.lotto))),stock,clienti,incerte,seriali,movimenti};
  }
  function trPreview(i){return trReport(trRoots(i));}
  function trOpen(i){
    var radici=trRoots(i),data=N().data(i.data),motivo=String(i.motivo||'').trim();
    if(!radici.length||!motivo||motivo.length>500)throw Error('Indica lotto/seriale e motivo del richiamo.');
    if(radici.some(x=>x&&trHoldSet().has(trKey(x.mat,x.lotto))))throw Error('Lotto già compreso in un richiamo.');
    var t=trWrite(),c={id:'REC-'+String(t.richiami.length+1).padStart(4,'0'),radici,data,motivo,stato:'aperto',risposte:{},storia:[]};
    t.richiami.push(c);N().salva();return '<p>Richiamo '+c.id+' aperto: blocco logico dei lotti coinvolti. Nessuna comunicazione reale inviata.</p>';
  }
  function trCase(id){var c=trState().richiami.find(x=>x.id===String(id));if(!c)throw Error('Richiamo inesistente.');return c;}
  function trContact(i){
    var c=trCase(i.pratica),data=N().data(i.data),dest=trReport(c.radici).clienti.find(x=>x.consegna===String(i.consegna)),nota=String(i.nota||'').trim();
    if(c.stato!=='aperto'||!dest||!nota||nota.length>500||data<c.data||data<dest.data||!['contattato','confermato'].includes(i.esito))throw Error('Richiamo, consegna, data e riscontro documentato obbligatori.');
    var prev=c.risposte[dest.consegna];if(prev&&(data<prev.data||prev.esito==='confermato'&&i.esito!=='confermato'))throw Error('Riscontro precedente non annullabile.');
    c.risposte[dest.consegna]={data,esito:i.esito,nota};c.storia.push({data,consegna:dest.consegna,esito:i.esito,nota});N().salva();return '<p>Riscontro simulato registrato.</p>';
  }
  function trClose(i){
    var c=trCase(i.pratica),data=N().data(i.data),nota=String(i.nota||'').trim(),r=trReport(c.radici);
    if(c.stato!=='aperto'||!nota||nota.length>500||data<c.data||c.storia.some(x=>x.data>data)||r.incerte.length||r.nonIdentificati.length||r.clienti.some(x=>c.risposte[x.consegna]?.esito!=='confermato'||x.recuperati<x.qta))throw Error('Completa i riscontri, i rientri RMA documentati e la verifica delle consegne incerte prima di chiudere.');
    c.stato='chiuso · blocco permanente';c.chiusura={data,nota};N().salva();return '<p>Richiamo chiuso. I lotti rimangono in blocco permanente; nessuna liberazione automatica.</p>';
  }
  function trMonitor(data){
    data=data||trToday();var holds=trHoldSet(),lotti=[];
    Object.keys(S().lotti||{}).forEach(m=>Object.entries(trLots(m)).forEach(([lotto,x])=>lotti.push({mat:m,lotto,qta:x.qta,data:x.data,scadenza:trExpiry(m,lotto),fefo:trFefo(m),blocco:trBlocked(m,lotto,data,holds)})));
    return {data,lotti,richiami:trState().richiami.map(c=>({...c,report:trReport(c.radici)}))};
  }
  return {trConfig,trSetExpiry,trBlocked,trCompare,trExtra,trPreview,trOpen,trContact,trClose,trMonitor,trFefo,trHoldSet,sqCasi,sqMonitor,sqCaso,sqApri,sqAnnulla,sqRiservato,sqVerificaEntrata,sqRegistraEntrata,sqRicevi,sqDDT,sqSpedisci,sqCredito,sqCosti,sqChiudi,configura:configura,pianoEntrata:pianoEntrata,riceviOperativo:riceviOperativo,quadro:quadro,statoOperativo:statoOperativo,scarto:scarto,rilavora:rilavora,riesame:riesame,avvisoRMA:avvisoRMA,Q: Q, PIANI_BASE: PIANI_BASE, DECISIONI: DECISIONI, TIPI_AVVISO: TIPI_AVVISO, FASI: FASI, caratteristica: caratteristica, campione: campione, genera: genera,
    lotto: lotto, risultati: risultati, decisione: decisione, aggiornaMovimenti: aggiornaMovimenti, avviso: avviso, aggiornaAvviso: aggiornaAvviso, chiudiAvviso: chiudiAvviso, report: report, dentro: dentro};
})();
