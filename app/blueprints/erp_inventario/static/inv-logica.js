/* SISTEMA INTEGRATO — Inventari fisici e contabili in logica ERP (WM LI01N/LI02N/LI04/LI11N/LI14/LI20/LI21 · EWM /SCWM/PI_*).
   Documento d'inventario per ubicazione: creato → attivato (ubicazioni bloccate) → lista di conta «cieca» → conta → riconta
   (se la differenza supera la tolleranza in €) → chiusura nel WMS (differenze nella 999) → registrazione in contabilità
   di magazzino (IM 711/712: D 65 / A 12-13 o viceversa). Tipi: annuale, a rotazione (classe ABC), a ubicazione vuota, per ubicazioni.
   Valorizzazione delle rimanenze: FIFO, LIFO continuo, costo medio ponderato continuo, costo standard. */
window.IV4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; }, W = function () { return S().wm; }, WM = function () { return window.WM4; };
  var TIPI = {annuale: 'Inventario annuale (tutte le ubicazioni)', rotazione: 'Inventario a rotazione (classe ABC)', vuota: 'Inventario a ubicazione vuota', ubicazioni: 'Inventario per ubicazioni scelte'};
  var FREQ = {A: 12, B: 4, C: 1};
  var doc = function (n) { var d = W().inventari.find(function (x) { return x.numero === String(n); }); if (!d) throw Error('Documento d\'inventario ' + n + ' inesistente.'); return d; };
  var std = function (m) { return N().materiale(m).std; };
  var conto = function (m) { return N().contoMag(m); };

  // classificazione ABC sul valore dei consumi (uscite 601 e 261, al netto dei resi 651), al costo standard attuale
  function abc() {
    var s = S(), v = {};
    Object.keys(s.materiali).forEach(function (m) { v[m] = 0; });
    s.movimenti.forEach(function (x) { if (x.tipo === '601' || x.tipo === '261') v[x.mat] -= x.qta; if (x.tipo === '651') v[x.mat] -= x.qta; });
    var righe = Object.keys(v).map(function (m) { return {mat: m, qta: r2(Math.max(v[m], 0)), valore: r2(Math.max(v[m], 0) * std(m))}; }).sort(function (a, b) { return b.valore - a.valore; });
    var tot = righe.reduce(function (t, x) { return t + x.valore; }, 0), cum = 0;
    righe.forEach(function (x, i) { x.perc = tot ? r2(x.valore / tot * 100) : 0; cum = r2(cum + x.perc); x.cum = cum;
      x.classe = i === 0 || cum <= 80 ? 'A' : cum <= 95 ? 'B' : 'C'; x.freq = FREQ[x.classe]; });   // A fino all'80% cumulato, B fino al 95%, C il resto
    return {righe: righe, totale: r2(tot)};
  }
  function ubicazioniPer(tipo, selezione) {
    var u=W().ubicazioni, mag=Object.keys(u).filter(function(b){return ['001','002'].indexOf(u[b].tipo)>=0;}).sort();
    if(tipo==='annuale')return mag;
    if(tipo==='vuota')return mag.filter(function(b){return !WM().inUbic(b).length;});
    if(tipo==='rotazione'){
      var cl=String(selezione||'A').trim().toUpperCase();
      if(['A','B','C'].indexOf(cl)<0)throw Error('Indica la classe ABC: A, B oppure C.');
      var mats=abc().righe.filter(function(x){return x.classe===cl;}).map(function(x){return x.mat;});
      return mag.filter(function(b){return WM().inUbic(b).some(function(q){return mats.indexOf(q.mat)>=0;});});
    }
    var lista=String(selezione||'').toUpperCase().split(/[\s,;]+/).filter(Boolean);
    lista.forEach(function(b){
      if(!u[b])throw Error('Ubicazione '+b+' inesistente.');
      if(u[b].tipo==='930')throw Error('La merce in viaggio non si conta: è sul camion. Si conta all’arrivo, con l’entrata 101.');
      if(mag.indexOf(b)<0)throw Error('Inventario fisico W100: scegli scaffali 001 o cataste 002. Le aree tecniche si gestiscono con i relativi flussi.');
    });
    return Array.from(new Set(lista));
  }
  function fotografia(bins) {
    var righe=[];
    bins.forEach(function(b){
      var qs=WM().inUbic(b).filter(function(q){return q.qta>0;});
      if(!qs.length)righe.push({ubic:b,quant:'',udc:'',mat:'',libro:0,conta1:null,conta2:null,riconta:false});
      qs.forEach(function(q){righe.push({ubic:b,quant:q.id,udc:q.udc,mat:q.mat,lotto:q.lotto||'',libro:q.qta,conta1:null,conta2:null,riconta:false});});
    });
    return righe;
  }
  function crea(i) {
    WM().richiesto();var n=N(),data=n.data(i.data),tipo=i.tipo||'rotazione',w=W();
    if(!WM().attivo(data))throw Error('Data anteriore all’attivazione W100.');
    if(!TIPI[tipo])throw Error('Tipo di inventario sconosciuto.');
    var bins=ubicazioniPer(tipo,i.selezione);
    if(!bins.length)throw Error('Nessuna ubicazione da inventariare con questa selezione.');
    var gia=w.inventari.find(function(d){return d.stato!=='chiuso'&&d.righe.some(function(r){return bins.indexOf(r.ubic)>=0;});});
    if(gia)throw Error('Alcune ubicazioni sono già nel documento d’inventario '+gia.numero+' non chiuso.');
    var toll=i.tolleranza===undefined||i.tolleranza===''?w.tolleranza:L.num(i.tolleranza,'Tolleranza €',0);
    if(!Number.isFinite(toll)||toll<0)throw Error('Tolleranza non valida.');
    var righe=fotografia(bins);
    var d={numero:String(n.numero('inventario')),tipo:tipo,selezione:String(i.selezione||''),data:data,stato:'creato',righe:righe,tolleranza:toll,contatore:''};
    w.inventari.push(d);n.salva();
    return '<p class="lab-nota">Documento d’inventario <b>'+d.numero+'</b> creato ('+TIPI[tipo]+'): '+bins.length+' ubicazioni, '+righe.length+' posizioni provvisorie. Attivalo per fotografare le giacenze effettive e bloccare le ubicazioni.</p>';
  }
  function attiva(i) {
    WM().richiesto();var d=doc(i.numero),n=N(),w=W(),u=w.ubicazioni;
    if(d.stato!=='creato')throw Error('Il documento '+d.numero+' è già '+d.stato+'.');
    var data=n.data(i.data||d.data);
    if(data<d.data||!WM().attivo(data))throw Error('Data di riferimento anteriore alla creazione o all’attivazione W100.');
    var bins=Array.from(new Set(d.righe.map(function(r){return r.ubic;})));
    bins.forEach(function(b){if(!u[b]||['001','002'].indexOf(u[b].tipo)<0||u[b].blocco)throw Error('Ubicazione '+b+' non disponibile: verifica eventuali blocchi.');});
    var occ=WM().aperti().filter(function(t){return bins.indexOf(t.da)>=0||bins.indexOf(t.a)>=0;});
    if(occ.length)throw Error('Ci sono compiti aperti su queste ubicazioni ('+occ.map(function(t){return t.numero;}).join(', ')+'): confermali prima di attivare l’inventario.');
    // Rileva l'intera situazione all'attivazione, anche UdC nuove o posizioni svuotate dopo LI01N.
    var righe=fotografia(bins);
    if(righe.some(function(r){var q=WM().inUbic(r.ubic).find(function(x){return x.id===r.quant;});return q&&q.data>data;}))throw Error('Data anteriore a una giacenza presente. Nessuna ubicazione bloccata.');
    if(w.compiti.some(function(t){return t.stato==='confermato'&&t.confermato>data&&(bins.indexOf(t.da)>=0||bins.indexOf(t.a)>=0);})||
       (w.riconfezionamenti||[]).some(function(x){return x.data>data&&(bins.indexOf(x.da||x.ubic)>=0||bins.indexOf(x.a||x.ubic)>=0);}))
      throw Error('Data anteriore a un movimento già registrato nelle ubicazioni selezionate.');
    d.righe=righe;bins.forEach(function(b){u[b].blocco='inventario '+d.numero;});
    d.stato='attivo';d.attivato=data;n.salva();
    return '<p class="lab-nota">Documento '+d.numero+' attivo: '+bins.length+' ubicazioni bloccate, '+righe.length+' posizioni fotografate. Stampa la lista di conta cieca e conta.</p>';
  }
  var valoreDiff=function(r,q){return r.mat?r2((q-r.libro)*std(r.mat)):0;};
  var finale=function(r){return r.conta2!==null&&r.conta2!==undefined?r.conta2:r.conta1;};
  var posizioneNuova=function(r){return !r.quant&&r.libro===0;};
  function quantitaConta(v,mat,ubic) {
    var x=String(v).trim();
    // L.num accetta anche prefissi numerici: qui rifiutiamo testo aggiunto, date e quantità non esatte.
    if(!/^\d+(?:[.,]\d+)?$/.test(x)&&!/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(x))
      throw Error('Conta '+ubic+': inserisci soltanto una quantità numerica (anche 0).');
    var q=L.num(x,'Conta '+ubic,0);
    if(!Number.isFinite(q)||q<0||r2(q)!==q||(mat&&String(N().materiale(mat).um).toLowerCase()==='pz'&&!Number.isInteger(q)))
      throw Error('Conta '+ubic+': quantità non coerente con l’unità di misura (pezzi interi, massimo due decimali per kg).');
    return q;
  }
  function conta(i) {
    WM().richiesto();var d=doc(i.numero),n=N(),w=W();
    if(d.stato!=='attivo'&&d.stato!=='riconta')throw Error('Si conta un documento attivo (stato attuale: '+d.stato+').');
    var seconda=d.stato==='riconta',data=n.data(i.data||d.dataConta2||d.dataConta1||d.attivato||d.data);
    var ultima=d.dataConta2||d.dataConta1||d.attivato||d.data;
    if(data<ultima)throw Error('Data di conta anteriore alla precedente rilevazione o all’attivazione.');
    var nome=String(i.contatore||'').trim();
    if(!nome)throw Error('Indica il nome del '+(seconda?'secondo contatore':'contatore')+'.');
    // La copia viene applicata soltanto dopo avere validato tutte le caselle ricevute.
    var righe=d.righe.map(function(r){return Object.assign({},r);}),modificate=0;
    righe.forEach(function(r,k){
      if(!w.ubicazioni[r.ubic]||w.ubicazioni[r.ubic].blocco!=='inventario '+d.numero)throw Error('Ubicazione '+r.ubic+' non bloccata dal documento.');
      var v=i['r'+k];if(v===undefined||v===null||String(v).trim()===''||(seconda&&!r.riconta))return;
      var q=quantitaConta(v,posizioneNuova(r)?'':r.mat,r.ubic),mat=r.mat,precedente=seconda?r.conta2:r.conta1,matPrima=r.mat;
      if(posizioneNuova(r)){
        if(q>0){
          mat=String(i['m'+k]||r.mat||'').trim().toUpperCase();
          if(!mat)throw Error('Ubicazione '+r.ubic+': indica il codice del materiale trovato.');
          var m=n.materiale(mat),tipo=w.ubicazioni[r.ubic].tipo;
          if((tipo==='002')!==(m.tipo==='ROH'))throw Error('Materiale '+mat+' non compatibile con il tipo di ubicazione '+tipo+'.');
          q=quantitaConta(v,mat,r.ubic);
        }else mat='';
        r.mat=mat;
      }
      // Non attribuire al secondo operatore le quantità RF semplicemente ripresentate dal modulo.
      if(precedente!=null&&precedente===q&&matPrima===mat)return;
      if(seconda){r.conta2=q;r.matConta2=mat;r.contatore2=nome;r.dataConta2=data;}
      else{r.conta1=q;r.matConta1=mat;r.contatore1=nome;r.dataConta1=data;}
      modificate++;
    });
    var mancanti=righe.filter(function(r){return seconda?r.riconta&&r.conta2==null:r.conta1==null;});
    if(mancanti.length&&!i.parziale)throw Error('Mancano le conte di '+mancanti.map(function(r){return r.ubic+(r.udc?' (UdC '+r.udc+')':'');}).join(', ')+'. Nessuna nuova conta salvata.');
    if(mancanti.length&&!modificate)throw Error('Inserisci almeno una quantità da salvare, anche 0.');
    d.righe=righe;d.contatore=nome;
    if(seconda){d.contatore2=nome;d.dataConta2=data;}else{d.contatore1=nome;d.dataConta1=data;}
    if(mancanti.length){n.salva();return '<p class="lab-nota">'+modificate+' posizioni salvate; ne mancano '+mancanti.length+'.</p>';}
    if(!seconda)d.righe.forEach(function(r){r.riconta=Math.abs(valoreDiff(r,r.conta1))>d.tolleranza+1e-9;});
    var daRicontare=d.righe.filter(function(r){return r.riconta&&r.conta2==null;});
    d.stato=daRicontare.length?'riconta':'contato';n.salva();
    return '<p class="lab-nota">'+(seconda?'Riconta registrata.':'Prima conta registrata.')+
      (daRicontare.length?' <b>'+daRicontare.length+' posizioni oltre la tolleranza di '+L.eur(d.tolleranza)+' €</b> vanno ricontate (LI14): '+daRicontare.map(function(r){return r.ubic;}).join(', ')+'.':' Tutto contato: si può passare a LI20.')+'</p>';
  }
  function chiudi(i) {
    WM().richiesto();var d=doc(i.numero),n=N(),w=W(),data=n.data(i.data||d.dataConta2||d.dataConta1||d.attivato||d.data);
    if(d.stato!=='contato')throw Error(d.stato==='riconta'?'Ci sono posizioni da ricontare.':'Documento non ancora contato (stato '+d.stato+').');
    if(data<(d.dataConta2||d.dataConta1||d.attivato||d.data))throw Error('LI20 non può precedere la conta o riconta.');
    var u=w.ubicazioni,bins=Array.from(new Set(d.righe.map(function(r){return r.ubic;})));
    bins.forEach(function(b){
      if(!u[b]||u[b].blocco!=='inventario '+d.numero)throw Error('Ubicazione '+b+' non bloccata dal documento.');
      var rs=d.righe.filter(function(r){return r.ubic===b;});
      var ids=rs.filter(function(r){return r.quant;}).map(function(r){return r.quant;});
      if(new Set(ids).size!==ids.length||WM().inUbic(b).some(function(q){return ids.indexOf(q.id)<0;}))
        throw Error('Giacenza cambiata dopo l’attivazione in '+b+'. Non chiudere: occorre verificare il documento.');
      if(rs.filter(function(r){return finale(r)>0;}).length>u[b].cap)throw Error('Capacità fisica superata in '+b+'. Verifica le quantità.');
    });
    if(!u.DIFF||u.DIFF.blocco)throw Error('Zona differenze 999 non disponibile.');
    var tot=0,piani=d.righe.map(function(r,k){
      var f=finale(r);
      if(f==null||!Number.isFinite(f)||f<0||(r.riconta&&r.conta2==null))throw Error('Conta/riconta mancante in '+r.ubic+'.');
      if(f>0&&!r.mat)throw Error('Materiale mancante in '+r.ubic+'.');
      var q=r.quant?w.quant.find(function(x){return x.id===r.quant;}):null;
      if(r.quant&&(!q||q.ubic!==r.ubic||q.mat!==r.mat||Math.abs(q.qta-r.libro)>1e-9||WM().riservato(q.id)>0))
        throw Error('Giacenza o riserva cambiata dopo l’attivazione in '+r.ubic+'. Nessuna rettifica effettuata.');
      var dq=r2(f-r.libro),val=valoreDiff(r,f);
      var lotto=q?(q.lotto||''):f>0?'INV-'+d.numero+'-'+(k+1):'';
      tot=r2(tot+val);return {r:r,q:q,f:f,dq:dq,val:val,lotto:lotto,docOrigine:q?(q.docOrigine||q.rif||''):'inventario '+d.numero};
    });
    piani.forEach(function(p){
      var r=p.r;r.diff=p.dq;r.valore=p.val;
      if(!p.dq)return;
      if(p.q)p.q.qta=p.f;
      else {
        var nuovo=WM().nuovoQuant(r.ubic,r.mat,p.f,String(n.numero('udc')),data,'inventario '+d.numero);
        if(p.lotto)nuovo.lotto=p.lotto;
        nuovo.docOrigine=p.docOrigine;r.udc=nuovo.udc;r.quant=nuovo.id;
      }
      var diff=WM().nuovoQuant('DIFF',r.mat,-p.dq,'',data,'inventario '+d.numero+' '+r.ubic);
      if(p.lotto)diff.lotto=p.lotto;
      if(p.docOrigine)diff.docOrigine=p.docOrigine;
      diff.inventario=d.numero;diff.ubicOrigine=r.ubic;
    });
    bins.forEach(function(b){u[b].blocco='';});
    d.stato='chiuso';d.chiuso=data;d.valoreDiff=tot;n.salva();
    return '<p class="lab-nota">Documento '+d.numero+' chiuso (LI20): quantità fisiche aggiornate, differenza netta '+L.eur(tot)+' € nella 999; ubicazioni sbloccate. Nessuna scrittura FI fino a LI21.</p>';
  }
  // LI21: raggruppa per materiale E segno. Non compensare mancanze ed eccedenze.
  function registra(i) {
    WM().richiesto();var n=N(),s=S(),w=W(),data=n.data(i.data),diff=WM().inUbic('DIFF'),gruppi={};
    if(!diff.length)throw Error('Nessuna differenza da registrare nella zona 999.');
    if(!WM().attivo(data)||diff.some(function(q){return q.data>data;}))throw Error('LI21 non può precedere una differenza in zona 999.');
    if(w.ubicazioni.DIFF.blocco)throw Error('Zona differenze 999 bloccata.');
    diff.forEach(function(q){
      if(!q.mat||!Number.isFinite(q.qta)||!q.qta)throw Error('Quanto differenza non valido.');
      var key=q.mat+'|'+(q.qta>0?'711':'712');
      (gruppi[key]=gruppi[key]||[]).push(q);
    });
    var piani=Object.keys(gruppi).map(function(key){
      var qs=gruppi[key],m=qs[0].mat,q=r2(qs.reduce(function(t,x){return t+x.qta;},0)),perdita=q>0,val=r2(Math.abs(q)*std(m));
      var righe=perdita?[{conto:'65',dareAvere:'DARE',importo:val,testo:m},{conto:conto(m),dareAvere:'AVERE',importo:val}]:
        [{conto:conto(m),dareAvere:'DARE',importo:val},{conto:'65',dareAvere:'AVERE',importo:val,testo:m}];
      if(!n.validaPost({data:data,tipo:'DIFFERENZA_INVENTARIO',righe:righe}))throw Error('Differenza inventariale senza valore contabile per '+m+'.');
      var lotti={};
      qs.forEach(function(x){
        var l=x.lotto||(!perdita?'INV-'+data.replace(/-/g,''):'');
        if(l)lotti[l]=r2((lotti[l]||0)+Math.abs(x.qta));
      });
      return {m:m,q:q,val:val,perdita:perdita,righe:righe,qs:qs,lotti:Object.keys(lotti).map(function(l){return {lotto:l,qta:lotti[l]};})};
    }).sort(function(a,b){return Number(a.perdita)-Number(b.perdita);}); // prima eccedenze, poi mancanze
    var g=Object.assign({},s.giacenze),lottiProiettati={};
    piani.forEach(function(p){
      if(!lottiProiettati[p.m]){
        var lm=(s.lotti||{})[p.m]||{};lottiProiettati[p.m]={};
        Object.keys(lm).forEach(function(l){lottiProiettati[p.m][l]=lm[l].qta;});
      }
      var lp=lottiProiettati[p.m];
      g[p.m]=r2((g[p.m]||0)-p.q);
      if(g[p.m]<-1e-9||(p.perdita&&n.pressoTerzi&&g[p.m]+1e-9<n.pressoTerzi(p.m)))
        throw Error('Giacenza insufficiente per la rettifica di '+p.m+'. Nessuna differenza registrata.');
      p.lotti.forEach(function(x){
        if(p.perdita&&(lp[x.lotto]||0)+1e-9<x.qta)throw Error('Lotto '+x.lotto+' insufficiente nella contabilità IM per '+p.m+'. Verifica la tracciabilità prima di LI21.');
        lp[x.lotto]=r2((lp[x.lotto]||0)+(p.perdita?-x.qta:x.qta));
      });
    });
    var prima=JSON.parse(JSON.stringify(s)),regs=[];
    try{
      piani.forEach(function(p){
        var m=p.m,q=p.q,val=p.val,perdita=p.perdita;
        var mv=n.movimento(m,-q,data,perdita?'711':'712','differenze inventariali',{lotti:p.lotti});
        var r=n.post({data:data,tipo:'DIFFERENZA_INVENTARIO',rif:'LI21',descrizione:'Differenza inventariale '+m+': '+(perdita?'mancano ':'in più ')+Math.abs(q)+' '+(n.materiale(m).um||'')+' × '+L.eur(std(m))+' (movimento '+(perdita?'711':'712')+')',righe:p.righe});
        p.qs.forEach(function(x){x.qta=0;});
        (w.registrazioni=w.registrazioni||[]).push({data:data,mat:m,qta:-q,valore:perdita?-val:val,contabile:r.numero,movimento:perdita?'711':'712',
          origini:p.qs.map(function(x){return x.rif;}),lotti:mv.lotti||[]});regs.push(r);
      });
      n.salva();
    }catch(err){
      // Ripristina lo stato in memoria anche se fallisce una registrazione successiva.
      Object.keys(s).forEach(function(k){delete s[k];});Object.assign(s,prima);throw err;
    }
    return regs;
  }
  // ── valorizzazione delle rimanenze ──
  function valuta(righe, prezzoStd) {
    var fifo = [], lifo = [], cmp = {q: 0, v: 0}, scheda = [], errori = [];
    righe.slice().sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; }).forEach(function (m) {
      if (m.tipo === 'C') {
        fifo.push({q: m.qta, p: m.prezzo}); lifo.push({q: m.qta, p: m.prezzo});
        cmp.v = r2(cmp.v + m.qta * m.prezzo); cmp.q = r2(cmp.q + m.qta);
      } else {
        if (m.qta > cmp.q + 1e-9) { errori.push('Uscita del ' + L.fd(m.data) + ' di ' + L.n0(m.qta) + ' oltre la giacenza (' + L.n0(cmp.q) + ').'); return; }
        var esci = function (strati, daFondo) { var resto = m.qta, val = 0; while (resto > 1e-9 && strati.length) { var s = daFondo ? strati[strati.length - 1] : strati[0], x = Math.min(s.q, resto); val += x * s.p; s.q = r2(s.q - x); resto = r2(resto - x); if (s.q <= 1e-9) { if (daFondo) strati.pop(); else strati.shift(); } } return r2(val); };
        m.vFifo = esci(fifo, false); m.vLifo = esci(lifo, true);
        var pm = cmp.q ? cmp.v / cmp.q : 0; m.vCmp = r2(m.qta * pm); cmp.v = r2(cmp.v - m.vCmp); cmp.q = r2(cmp.q - m.qta);
      }
      var vs = function (st) { return r2(st.reduce(function (t, s) { return t + s.q * s.p; }, 0)); };
      scheda.push({data: m.data, tipo: m.tipo, causale: m.causale || '', qta: m.qta, prezzo: m.prezzo, giacenza: cmp.q, fifo: vs(fifo), lifo: vs(lifo), cmp: cmp.v, prezzoMedio: cmp.q ? r2(cmp.v / cmp.q * 10000) / 10000 : 0});
    });
    var q = cmp.q, st = r2(q * (prezzoStd || 0));
    var tot = function (s) { return r2(s.reduce(function (t, x) { return t + x.q * x.p; }, 0)); };
    return {giacenza: q, fifo: tot(fifo), lifo: tot(lifo), cmp: cmp.v, standard: st, stratiFifo: fifo, stratiLifo: lifo, scheda: scheda, errori: errori};
  }
  // movimenti del sistema per un materiale (carichi al prezzo d'acquisto; il resto al costo standard)
  function movimentiDi(mat) {
    var s = S(), out = [];
    s.movimenti.filter(function (x) { return x.mat === mat; }).forEach(function (x) {
      var prezzo = std(mat), causale = x.tipo;
      if (x.tipo === '101') { var o = (s.acquisti || []).find(function (a) { return a.numero === x.rif; }); if (o) { prezzo = o.prezzo; causale = '101 acquisto ' + o.numero; } else causale = '101 produzione ' + x.rif; }
      if (x.tipo === '561') causale = '561 saldo iniziale';
      if (x.tipo === '601') causale = '601 vendita';
      if (x.tipo === '261') causale = '261 consumo ordine ' + x.rif;
      out.push({data: x.data, tipo: x.qta > 0 ? 'C' : 'S', qta: Math.abs(x.qta), prezzo: prezzo, causale: causale});
    });
    return out;
  }
  return {TIPI: TIPI, FREQ: FREQ, abc: abc, crea: crea, attiva: attiva, conta: conta, chiudi: chiudi, registra: registra, valuta: valuta, movimentiDi: movimentiDi, finale: finale, doc: doc};
})();

