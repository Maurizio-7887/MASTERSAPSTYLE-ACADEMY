/* MASTER CAMPUS · Warehouse 5.0 — inventario ciclico supervisionato.
 * Adapter for the EXISTING IV4 engine. Do not copy inventory movements.
 * The existing IV4 remains owner of LI01N, LI11N/LI14, LI20 and LI21.
 * Extra layer: A/B/C planning, operator evidence, independent approval,
 * prevention of foreign DIFF postings and audit at each workflow transition.
 * Does not replace server-side legal/company authorizations.
 */
(function(root){
  'use strict';
  function N(){if(!root.SD4||!root.SD4.N)throw Error('Apri il gestionale integrato');return root.SD4.N;}
  function S(){return N().S;}
  function iv(){if(!root.IV4)throw Error('Motore inventario IV4 non caricato');return root.IV4;}
  function w(){var x=S().wm;if(!x||!x.attivo)throw Error('Il WMS W100 deve essere attivo');return x;}
  function arr(x){return Array.isArray(x)?x:[];}
  function text(v,name,max){
    var s=String(v==null?'':v).trim();
    if(!s||s.length>(max||120))throw Error(name+': dato obbligatorio');return s;
  }
  function day(v){
    var s=text(v,'Data');
    if(!/^\d{4}-\d\d-\d\d$/.test(s)||!Number.isFinite(Date.parse(s+'T00:00:00Z'))||
       new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)
      throw Error('Data obbligatoria nel formato AAAA-MM-GG');return s;
  }
  function doc(id){var d=arr(w().inventari).find(x=>String(x.numero)===String(id));if(!d)throw Error('Documento inventario non trovato');return d;}
  function audit(){return w().cycleAudit||[];}
  function event(kind,d,actor,details){
    var ww=w();ww.cycleAudit=ww.cycleAudit||[];
    var e={n:ww.cycleAudit.length+1,evento:kind,documento:String(d.numero),data:day(details.data),
           attore:text(actor,'Operatore responsabile'),dettagli:details.note||''};
    ww.cycleAudit.push(e);return e;
  }
  function transaction(fn){
    var s=S(),before=JSON.parse(JSON.stringify(s));
    try{var value=fn();N().salva();return value;}
    catch(err){Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,before);throw err;}
  }
  function planned(i){
    var classe=text(i.classe,'Classe').toUpperCase(),data=day(i.data),
        addetto=text(i.addetto,'Addetto pianificazione');
    if(!['A','B','C'].includes(classe))throw Error('Classe ABC ammessa: A, B o C');
    var freq=iv().FREQ[classe];
    if(!Number.isInteger(freq)||freq<1)throw Error('Frequenza ABC non configurata');
    var recenti=arr(w().inventari).filter(x=>x.tipo==='rotazione'&&x.selezione===classe&&x.stato==='chiuso')
      .map(x=>x.chiuso||x.data).sort().reverse();
    var last=recenti[0]||null,days=Math.ceil(365/freq);
    var due=last?new Date(Date.parse(last+'T00:00:00Z')+days*86400000).toISOString().slice(0,10):data;
    var abc=iv().abc().righe.filter(x=>x.classe===classe);
    return {classe:classe,data:data,addetto:addetto,frequenzaAnnua:freq,
      ultimaConta:last,intervalloGiorni:days,prossimaScadenza:due,
      articoli:abc.map(x=>({codice:x.mat,classe:x.classe,valore:x.valore})),
      necessitaConteggio:!last||data>=due};
  }
  function create(i){
    var p=planned(i);
    if(!p.articoli.length)throw Error('Nessun articolo censito nella classe '+p.classe);
    if(!p.necessitaConteggio)throw Error('Classe '+p.classe+' già contata: prossima scadenza '+p.prossimaScadenza);
    var ww=w();
    if(arr(ww.inventari).some(d=>d.tipo==='rotazione'&&d.selezione===p.classe&&d.stato!=='chiuso'))
      throw Error('Esiste già un inventario ciclico aperto della classe '+p.classe);
    return transaction(function(){
      var before=arr(ww.inventari).length;
      iv().crea({tipo:'rotazione',selezione:p.classe,data:p.data,
                 tolleranza:i.tolleranza===undefined?'':i.tolleranza});
      var d=arr(ww.inventari)[before];
      if(!d||d.tipo!=='rotazione'||d.selezione!==p.classe)throw Error('Documento ciclico non creato');
      d.w5Cycle={version:1,classe:p.classe,planner:p.addetto,plannedOn:p.data,
        frequency:p.frequenzaAnnua,approved:null,posted:null,events:[]};
      event('PIANIFICAZIONE',d,p.addetto,{data:p.data,note:'Classe '+p.classe+', frequenza '+p.frequenzaAnnua+'/anno'});
      return {numero:d.numero,stato:d.stato,classe:p.classe};
    });
  }
  function activate(i){
    var d=doc(i.numero),actor=text(i.operatore,'Operatore'),data=day(i.data);
    if(!d.w5Cycle||d.stato!=='creato')throw Error('Attiva prima un documento ciclico 5.0 creato con questo modulo');
    return transaction(function(){
      iv().attiva({numero:d.numero,data:data});
      event('ATTIVAZIONE',d,actor,{data:data,note:'Lista cieca e ubicazioni bloccate'});
      return {numero:d.numero,stato:d.stato,righe:d.righe.length};
    });
  }
  function count(i){
    var d=doc(i.numero),data=day(i.data),counter=text(i.contatore,'Contatore');
    if(!d.w5Cycle||!['attivo','riconta'].includes(d.stato))throw Error('Documento non disponibile per conta/riconta');
    if(d.stato==='riconta'&&counter===d.contatore)
      throw Error('La riconta deve essere effettuata da una persona diversa dalla prima');
    var second=d.stato==='riconta';
    return transaction(function(){
      // Existing IV4 validates quantities, unit of measure, unlocked bins,
      // partial counts, recounters and tolerance: no duplicate count engine.
      iv().conta(i);
      event(second?'RICONTA':'CONTA',d,counter,{data:data,
        note:second?'Seconda rilevazione indipendente':'Conta cieca registrata'});
      return {numero:d.numero,stato:d.stato,riconta:second};
    });
  }
  function differences(d){
    return d.righe.map(function(r){
      var finale=iv().finale(r);
      var diff=finale==null?null:Math.round((finale-Number(r.libro))*100)/100;
      return {ubic:r.ubic,mat:r.mat,udc:r.udc,libro:r.libro,
        conta1:r.conta1,conta2:r.conta2,finale:finale,differenza:diff};
    });
  }
  function approve(i){
    var d=doc(i.numero),by=text(i.approvatore,'Approvatore'),data=day(i.data),
        motivo=text(i.motivo,'Motivo autorizzazione',500);
    if(!d.w5Cycle||d.stato!=='contato')throw Error('Completa prima conta e riconta');
    if(d.w5Cycle.approved)throw Error('Differenze già approvate');
    if([d.contatore,d.contatore2,d.w5Cycle.planner].includes(by))
      throw Error('Chi approva deve essere diverso da chi ha pianificato e contato');
    var dif=differences(d);
    if(dif.some(x=>x.finale==null||x.differenza==null))throw Error('Conte non complete');
    if(data<(d.dataConta2||d.dataConta1||d.attivato||d.data))
      throw Error('L’approvazione non può precedere le conte');
    return transaction(function(){
      var a={data:data,approvatore:by,motivo:motivo,
        righe:dif.length,conDifferenza:dif.filter(x=>Math.abs(x.differenza)>1e-9).length,
        differenze:dif.filter(x=>Math.abs(x.differenza)>1e-9)};
      d.w5Cycle.approved=a;
      event('APPROVAZIONE',d,by,{data:data,note:motivo});
      return {numero:d.numero,approvazione:a};
    });
  }
  function close(i){
    var d=doc(i.numero),data=day(i.data),by=text(i.operatore,'Operatore');
    if(!d.w5Cycle||d.stato!=='contato'||!d.w5Cycle.approved)throw Error('Serve approvazione indipendente prima di LI20');
    if(data<d.w5Cycle.approved.data)throw Error('Chiusura anteriore all’approvazione');
    return transaction(function(){
      iv().chiudi({numero:d.numero,data:data});
      event('CHIUSURA_LI20',d,by,{data:data,note:'Rettifica WMS nel 999, non ancora FI/IM'});
      return {numero:d.numero,stato:d.stato,valoreDiff:d.valoreDiff};
    });
  }
  function post(i){
    var d=doc(i.numero),data=day(i.data),by=text(i.operatore,'Operatore');
    if(!d.w5Cycle||d.stato!=='chiuso'||!d.w5Cycle.approved)
      throw Error('Documento senza chiusura WMS e approvazione');
    if(d.w5Cycle.posted)throw Error('LI21 già registrato per questo documento');
    if(data<d.chiuso)throw Error('LI21 anteriore alla chiusura WMS');
    var q=arr(w().quant).filter(x=>x.ubic==='DIFF'&&Math.abs(Number(x.qta))>1e-9);
    if(!q.length)throw Error('Nessuna differenza fisica nella zona 999; nessun LI21 da registrare');
    if(q.some(x=>String(x.inventario||'')!==String(d.numero)))
      throw Error('La zona DIFF contiene altri documenti: LI21 generale non è isolabile. Risolvi prima la quadratura.');
    return transaction(function(){
      var posts=iv().registra({data:data});
      if(!arr(posts).length)throw Error('LI21 non ha prodotto registrazioni');
      d.w5Cycle.posted={data:data,operatore:by,documenti:posts.map(x=>x.numero)};
      event('LI21_711_712',d,by,{data:data,note:'Registrazioni contabili IM: '+d.w5Cycle.posted.documenti.join(', ')});
      return {numero:d.numero,stato:'contabilizzato',documenti:d.w5Cycle.posted.documenti};
    });
  }
  function status(id){
    var d=doc(id),info=d.w5Cycle;
    return {numero:d.numero,tipo:d.tipo,stato:d.stato,righe:d.righe.length,
      selezione:d.selezione,approved:info&&info.approved||null,
      posted:info&&info.posted||null,
      contatore:d.contatore||'',contatore2:d.contatore2||'',
      differenze:d.stato==='contato'||d.stato==='chiuso'?differences(d):null,
      eventi:audit().filter(x=>x.documento===String(d.numero))};
  }
  root.W5_CYCLE=Object.freeze({
    preview:planned,create:create,activate:activate,count:count,
    approve:approve,close:close,post:post,status:status,
    list:function(){return arr(w().inventari).filter(x=>x.w5Cycle).map(x=>status(x.numero));}
  });
})(typeof window==='undefined'?globalThis:window);
