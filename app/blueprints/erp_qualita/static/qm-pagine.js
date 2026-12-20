/* SISTEMA INTEGRATO — Qualità (QM): piani di controllo, lotti, risultati, decisione d'impiego, avvisi 8D, valutazione fornitori. */
(function () {
  'use strict';
  var L = window.LabMotore, U = window.S4UI, SD = window.SD4, QM = window.QM4, C = window.LAB_PAGINA || {};
  var N = SD.avvia(C.chiave), radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, fd = L.fd, n0 = L.n0, S = function () { return N.S; };
  var oggi = function () { return window.WM4 && window.WM4.attivo() ? window.WM4.oggi() : S().avviato || ''; };
  var limiti = function (c) { return c.tipo === 'S' ? 'conforme / non conforme' : (c.min != null ? 'min ' + String(c.min).replace('.', ',') : '') + (c.min != null && c.max != null ? ' · ' : '') + (c.max != null ? 'max ' + String(c.max).replace('.', ',') : '') + ' ' + (c.um || ''); };
  var STATO = {aperto: '🟡 da controllare', risultati: '🟠 da decidere', 'attesa movimento': '🔴 attesa blocco nel WMS', chiuso: '🟢 chiuso', disposizione:'🔴 non conformi isolati', 'messa a posto':'🟠 in attesa di RF'};
  var nome = function (f) { return f && S().fornitori[f] ? S().fornitori[f].nome : (f || ''); };
  var stato = l => l.operativo ? QM.statoOperativo(l).stato : l.stato;
  var mostra = function (l) { return l.numero + ' · ' + l.mat + ' · ' + n0(l.qta) + ' ' + (S().materiali[l.mat] || {}).um + ' del ' + fd(l.data) + ' · ' + (STATO[stato(l)] || stato(l)); };
  // se dopo l'azione il modulo sparisce (lotto deciso, ordine chiuso…), l'esito resta visibile in alto
  var ultimo = null;
  var conEsito = function (pref, azioni) { var out = {}; Object.keys(azioni).forEach(function (k) { out[k] = function (v) { var r = azioni[k](v); ultimo = {pref: pref, r: r}; return r; }; }); return out; };
  function mostraUltimo() {
    if (!ultimo) return; var u = ultimo; ultimo = null;
    if (radice.querySelector('[data-prefisso="' + u.pref + '"]')) return;
    var d = document.createElement('div'); d.className = 'lab-esito ok lab-esito-globale';
    d.innerHTML = '✓ Registrato.' + (typeof u.r === 'string' ? u.r : '<p class="lab-nota">Scrittura ' + L.esc((u.r || {}).numero || '') + ' registrata nel libro giornale.</p>');
    radice.insertBefore(d, radice.firstChild);
  }
  function trDettaglio(r){
    var cliente=c=>e(S().clienti[c]?.nome||c),rif=x=>e(x.mat+' / '+x.lotto);
    return '<p class="lab-nota"><b>Virgilio:</b> parti dal lotto sospetto. Segui prima la genealogia, poi verifica pezzi a magazzino, consegne e resi. Gli ordini con colate mescolate sono trattati prudenzialmente: tutti i lotti in uscita possono essere coinvolti. Lo storico senza lotto fisico non può essere ricostruito con certezza.</p>'+
      '<h3>Provenienza e lotti a valle</h3>'+L.tabella(['Materiale / lotto','IM attuale','Scadenza','Origine / riferimento'],r.lotti.map(x=>[rif(x),n0(x.qta),e(x.scadenza||'—'),e([x.origine.fornitore,x.origine.rif,x.origine.colata].filter(Boolean).join(' · ')||'—')]),'Nessun lotto identificato.')+
      '<p><b>Lotti a monte:</b> '+r.antenati.map(rif).join(' · ')+'</p>'+
      L.tabella(['Componente / lotto','Prodotto / lotto','Documento','Fonte'],r.archi.map(x=>[rif(x.da),rif(x.a),e(x.rif),e(x.fonte)]),'Nessun legame di trasformazione documentato.')+
      '<h3>Giacenze fisiche interessate</h3>'+L.tabella(['Materiale / lotto','Ubicazione','UdC','Quantità'],r.stock.map(x=>[rif(x),e(x.ubic),e(x.udc||'—'),n0(x.qta)]),'Nessuna UdC identificata nello stock WMS corrente; confronta IM.')+
      (r.nonIdentificati.length?'<p class="lab-nota"><b>⚠ UdC prive di lotto identificato:</b> verifica manuale obbligatoria.</p>'+L.tabella(['Materiale','Ubicazione','UdC','Quantità'],r.nonIdentificati.map(x=>[e(x.mat),e(x.ubic),e(x.udc||'—'),n0(x.qta)])):'')+
      '<h3>Consegne già uscite (601)</h3>'+L.tabella(['Consegna','Cliente','Materiale / lotti','Data','Quantità spedita coinvolta','Rientro RMA certo','Da recuperare','RMA / verifica'],r.clienti.map(c=>[e(c.consegna),cliente(c.cliente),e(c.mat+' / '+c.lotti.map(l=>l.lotto).join(', ')),fd(c.data),n0(c.qta),n0(c.recuperati),n0(Math.max(0,c.qta-c.recuperati)),e(c.resi.map(r=>r.id+' ('+r.qta+')').join(', ')+(c.daVerificare?' · attribuzione da verificare':''))]),'Nessuna consegna coinvolta documentata.')+
      (r.incerte.length?'<p class="lab-nota"><b>⚠ Consegne con lotti incompleti: '+r.incerte.map(e).join(', ')+'.</b> Non sono escluse dal rischio: richiedono verifica; impossibile chiudere il richiamo automaticamente.</p>':'')+
      '<details><summary>Movimenti e numeri di serie ('+r.movimenti.length+' / '+r.seriali.length+')</summary>'+
      L.tabella(['Data','Materiale','Movimento','Riferimento','Quantità','Lotti'],r.movimenti.map(x=>[fd(x.data),e(x.mat),e(x.tipo),e(x.rif),n0(x.qta),e((x.lotti||[]).map(l=>l.lotto+' ('+l.qta+')').join(', '))]),'Nessun movimento.')+
      L.tabella(['Materiale','Seriale','Lotto attuale','Stato','Storia'],r.seriali.map(x=>[e(x.mat),e(x.sn),e(x.lotto),e(x.stato),e(x.storia.map(v=>v.data+' · '+v.tipo+' · '+v.rif).join(' → '))]),'Nessun numero di serie documentato.')+'</details>';
  }
  function trPannello(){
    var t=QM.trMonitor(),ms=Object.keys(S().materiali),opts=ms.map(m=>[m,m+' · '+S().materiali[m].nome]),d=t.data||oggi(),first=t.lotti.find(l=>l.qta>0)||t.lotti[0],mat=first?.mat||ms[0],lot=first?.lotto||'';
    var ricerca=[['materiale','Materiale','select',mat,opts],['lotto','Lotto IM (oppure seriale)','text',lot],['seriale','Numero di serie (opzionale: prevale sul lotto)','text','']];
    var out=L.scheda('🔎','Tracciabilità lotti, seriali e Product Recall','Registro operativo · dalla materia prima al cliente',
      '<p class="lab-nota"><b>Virgilio:</b> il lotto identifica un insieme di prodotti; il seriale identifica il singolo pezzo. Prima cerca la provenienza e la destinazione, quindi simula il richiamo. Nessun avviso viene inviato ai clienti reali.</p>'+
      L.modulo('trp',ricerca.concat([['data','Data del richiamo','date',d],['motivo','Motivo / evidenza del difetto','text','']]),[['prev','Analizza tracciabilità (senza registrare)'],['open','Apri richiamo e blocca lotti']])+
      '<p class="lab-nota">Il blocco logico impedisce prelievo, consumo e uscita dei lotti coinvolti; non crea movimenti contabili e non sostituisce la quarantena fisica. Il richiamo resta bloccante anche dopo la chiusura.</p>', 'tracciabilita')+
      L.scheda('📅','FEFO — First Expired, First Out','Configurazione e registro scadenze',
      '<p class="lab-nota"><b>Virgilio:</b> FIFO sceglie il lotto entrato prima; FEFO sceglie quello che scade prima, indipendentemente dall’arrivo. Attivalo solo per materiali con scadenza documentata. Il giorno riportato è incluso; dal giorno successivo il lotto è scaduto. I lotti senza data non sono prelevabili. Con FEFO il cross-docking automatico cede il passo alla selezione a scaffale.</p>'+
      L.modulo('trcfg',[['materiale','Materiale','select',mat,opts],['attivo','Politica','select','si',[['si','FEFO'],['no','FIFO']]],['data','Data registrazione','date',d]],[['cfg','Salva politica']])+
      L.modulo('trexp',[['materiale','Materiale','select',mat,opts],['lotto','Lotto IM','text',lot],['scadenza','Scadenza da etichetta / certificato','date',''],['data','Data registrazione','date',d],['motivo','Fonte documentale / motivazione correzione','text','']],[['exp','Registra scadenza']])+
      L.tabella(['Materiale','Lotto','IM','Entrata','Scadenza','Politica','Blocco utilizzo'],t.lotti.map(x=>[e(x.mat),e(x.lotto),n0(x.qta),fd(x.data),e(x.scadenza||'—'),x.fefo?'FEFO':'FIFO',e(x.blocco||'—')]),'Nessun lotto: registra prima un ricevimento.'));
    out+=L.scheda('🚨','Fascicoli di richiamo','Contenimento e riconciliazione',
      (t.richiami.length?t.richiami.map(c=>'<details '+(c.stato==='aperto'?'open':'')+'><summary><b>'+e(c.id+' · '+c.stato)+'</b> — '+e(c.motivo)+'</summary>'+trDettaglio(c.report)+
        L.tabella(['Consegna','Riscontro simulato','Nota'],c.report.clienti.map(x=>[e(x.consegna),e(c.risposte[x.consegna]?.esito||'da contattare'),e(c.risposte[x.consegna]?.nota||'—')]),'Nessun cliente identificato.')+
        (c.stato==='aperto'?'<p>Usa Reverse Logistics per il rientro 651 autorizzato; il richiamo non registra un reso fittizio.</p>':'')+'</details>').join(''):'<p>Nessun richiamo aperto.</p>')+
      (t.richiami.some(c=>c.stato==='aperto')?
      L.modulo('trcontact',[['pratica','Fascicolo aperto','select',t.richiami.find(c=>c.stato==='aperto').id,t.richiami.filter(c=>c.stato==='aperto').map(c=>[c.id,c.id])],['consegna','Numero di consegna LF','text',''],['riscontro','Esito','select','contattato',[['contattato','Contattato (simulazione)'],['confermato','Confermato dal cliente (simulazione)']]],['nota','Evidenza / nota','text',''],['data','Data','date',d]],[['contact','Registra riscontro']])+
      L.modulo('trclose',[['pratica','Fascicolo aperto','select',t.richiami.find(c=>c.stato==='aperto').id,t.richiami.filter(c=>c.stato==='aperto').map(c=>[c.id,c.id])],['data','Data','date',d],['nota','Verbale di riconciliazione','text','']],[['close','Chiudi fascicolo (senza sbloccare)']]):''));
    return out;
  }
  function trCollega(){
    L.collega(radice,'trp',{prev:i=>'<!--info-->'+trDettaglio(QM.trPreview(i)),open:conEsito('trp',{open:QM.trOpen}).open},rendi);
    L.collega(radice,'trcfg',conEsito('trcfg',{cfg:QM.trConfig}),rendi);
    L.collega(radice,'trexp',conEsito('trexp',{exp:QM.trSetExpiry}),rendi);
    // Il suffisso -esito è riservato al messaggio: il campo usa riscontro.
    L.collega(radice,'trcontact',conEsito('trcontact',{contact:i=>QM.trContact({...i,esito:i.riscontro})}),rendi);
    L.collega(radice,'trclose',conEsito('trclose',{close:QM.trClose}),rendi);
  }
  function configurazioni(){
    var q=QM.Q(), cfg=QM.quadro().config;
    return L.scheda('🛡️','Controllo qualità operativo','QP01 · attivazione per materiale',
      '<p class="lab-nota">Attiva prima W100. Le nuove entrate 101 del materiale vengono isolate in Q-ZONE. Nessuna modifica ai lotti precedenti. Usa un piano per fornitura (01) o produzione (04); Ac è il massimo di osservazioni difettose ammesse, Re = Ac + 1. Regola didattica, non certificazione AQL/ISO. Per articoli serializzati resta il controllo documentale.</p>'+
      L.modulo('qcfg',[['materiale','Materiale con piano','select',Object.keys(q.piani)[0],Object.keys(q.piani).map(m=>[m,m+' · origine '+q.piani[m].origine])],['attivo','Controllo automatico','select','si',[['si','Attiva'],['no','Disattiva per nuove entrate']]],['modo','Campionamento','select','fisso',[['fisso','Numero fisso di osservazioni'],['tabella','Tabella didattica per pezzi'],['totale','Controllo integrale (max 500 pezzi)']]],['n','Numero fisso','num',5],['ac','Ac · massimo difettosi','num',0],['giorni','Giorni per completare controllo','num',2],['data','Data attivazione','date',oggi()]], [['cfg','Salva piano operativo']])+
      L.tabella(['Materiale','Origine','Attivo dal','Metodo','Campione','Ac','Giorni'],Object.values(cfg).map(p=>[e(p.mat),e(p.origine),fd(p.dal),e(p.modo),p.n||'automatico',p.ac,p.giorni]),'Nessun piano operativo attivo.'));
  }
  function disposizioni(q){
    var ls=q.lotti.filter(l=>l.operativo&&l.decisione),l=ls.find(x=>x.numero===radice.dataset.qmDispo)||ls.at(-1);
    if(!l)return '';
    var wm=window.WM4,held=wm.quanti(x=>x.qm===l.numero&&x.qmInEsame&&x.ubic==='Q-ZONE'),liberi=held.filter(x=>!x.sq&&!l.rilavorazioni.some(r=>r.udc===x.udc&&r.stato==='in corso')),rw=l.rilavorazioni.filter(r=>r.stato==='in corso'),st=QM.statoOperativo(l);
    var sel=L.modulo('qmsel',[['lotto','Lotto operativo','select',l.numero,U.lista(ls,mostra)]],[]);
    var campi=[['lotto','Lotto','select',l.numero,[[l.numero,l.numero]]],['udc','UdC isolata','select',liberi[0]?.udc,liberi.map(x=>[x.udc,x.udc+' · '+x.qta+' '+S().materiali[l.mat].um])],['data','Data','date',l.ultimo]];
    return L.scheda('🛠️','Disposizione della merce non conforme','QM · rilavorazione, riesame, rottamazione',sel+
      '<p class="lab-nota">Residuo isolato: '+n0(st.residuo)+' · recuperato/rilasciato: '+n0(st.rilasciati)+' · messo a posto: '+n0(st.confermati)+' · scartato: '+n0(st.scarti)+' · resi fornitore: '+n0(st.resi||0)+'. Le UdC rimangono bloccate fino alla disposizione. Conferma le missioni in WMS → Pistola RF.</p>'+
      L.tabella(['UdC in quarantena','Quantità','Stato'],held.map(x=>[e(x.udc),n0(x.qta),x.sq?'Riservata al reso '+e(x.sq):liberi.includes(x)?'Da disporre':'In rilavorazione']),'Nessuna UdC isolata.')+
      (liberi.length?'<div class="lab-griglia">'+L.scheda('🔧','Registra rilavorazione','Costo gestionale, nessuna uscita stock',L.modulo('qmr',campi.concat([['operatore','Addetto','text',''],['motivo','Intervento eseguito','text',''],['ore','Ore impiegate','num',1],['tariffa','Costo orario €','num',25],['materiali','Ricambi e consumabili €','num',0]]),[['rw','Registra rilavorazione']]))+
      L.scheda('🗑️','Rottamazione','555 · perdita reale registrata in FI',L.modulo('qms',campi.concat([['motivo','Motivo della rottamazione integrale UdC','text','']]),[['sc','Rottama UdC']]))+'</div>':'')+
      (rw.length?L.scheda('🧪','Riesamina la merce rilavorata','Registra esito dopo verifica fisica integrale',L.modulo('qmt',[['lotto','Lotto','select',l.numero,[[l.numero,l.numero]]],['rw','Rilavorazione','select',rw[0].id,rw.map(r=>[r.id,r.id+' · '+r.qta])],['data','Data','date',l.ultimo],['operatore','Addetto','text',''],['prova','Verbale del controllo finale','text',''],['conformi','Quantità conforme verificata','num',0],['costo','Costo riesame €','num',0]],[['rs','Registra riesame']])):'')+
      L.tabella(['Intervento','UdC','Costo €','Stato','Conformi al riesame'],l.rilavorazioni.map(r=>[e(r.id),e(r.udc),L.eur(r.costo),e(r.stato),r.esito?n0(r.esito.conformi):'—']),'Nessuna rilavorazione.'));
  }
  function sqOperativo(){
    var m=QM.sqMonitor(),ls=QM.Q().lotti.filter(l=>l.operativo&&l.origine==='01'&&l.decisione&&l.decisione.rifiutata),qta=l=>window.WM4.quanti(q=>q.qm===l.numero&&q.qmInEsame&&q.ubic==='Q-ZONE'&&!q.sq&&!l.rilavorazioni.some(r=>r.udc===q.udc&&r.stato==='in corso')).reduce((s,q)=>s+q.qta,0),possibili=ls.filter(l=>qta(l)>0),l=possibili.find(l=>l.numero===radice.dataset.sqLotto)||possibili[0],aperte=m.casi.filter(c=>!c.chiuso&&!c.annullato),c=aperte.find(c=>c.id===radice.dataset.sqPratica)||aperte.at(-1),d=oggi();
    var form=l?L.modulo('sqap',[['lotto','Lotto QM rifiutato','select',l.numero,possibili.map(x=>[x.numero,x.numero+' · '+x.mat+' · disponibile al reso '+n0(qta(x))])],['qta','Quantità da rendere','num',qta(l)],['movimento','Movimento di uscita','select','122',[['122','122 · reso sul ricevimento originario'],['161','161 · ordine di reso dedicato']]],['accordo','Accordo di risoluzione','select','sostituzione',[['sostituzione','Sostituzione con nuovo ricevimento 101'],['rimborso','Credito/annullamento quantità ordinata']]],['motivo','Difetto contestato','text',''],['autorizzazione','Riferimento accordo del fornitore','text',''],['data','Data apertura','date',d],['scadenza','Termine concordato','date',d]],[['ap','Apri pratica e prepara RF']]):'<p class="lab-nota">Nessun residuo di acquisto rifiutato disponibile: esegui prima il controllo e la decisione QA11.</p>';
    var lavoro='';
    if(c){
      var a=c.resoDoc||{},fase=c.fase,base=[['pratica','Pratica','select',c.id,[[c.id,c.id]]],['data','Data operativa','date',d]],rf=(S().wm?.compiti||[]).filter(t=>t.sq===c.id);
      lavoro=L.modulo('sqsel',[['pratica','Pratica da lavorare','select',c.id,aperte.map(x=>[x.id,x.id+' · '+x.mat+' · '+x.fase])]],[])+
        '<p><b>'+e(c.id)+'</b> · '+e(c.fase)+' · '+n0(c.qta)+' '+e(S().materiali[c.mat].um)+' · ordine '+e(c.ordine)+' · documento 101 '+e(c.documento)+' · reso '+e(c.reso)+(a.ordineReso?' · ordine 161 '+e(a.ordineReso):'')+' · termine '+fd(c.scadenza)+'</p>'+
        L.tabella(['Compito RF','UdC','Origine','Destinazione','Quantità','Stato'],rf.map(t=>[e(t.numero),e(t.udc),e(t.da),e(t.a),n0(t.qta),e(t.stato)]),'Nessuna missione.')+
        (a.ddt?'<p>DDT '+e(a.ddt)+(a.docUscita?' · MIGO '+e(a.movimento)+' n. '+e(a.docUscita):'')+(a.notaCredito?' · NC '+e(a.notaCredito.rif)+' · imponibile € '+L.eur(a.notaCredito.imponibile):'')+'</p>':'');
      if(fase==='prelievo RF')lavoro+='<p class="lab-nota">Conferma integralmente ogni missione in Magazzino → Pistola RF. Il DDT non scarica le scorte.</p>'+L.modulo('sqdd',base.concat([['ddt','Numero DDT di reso','text','']]),[['dd','Registra DDT']])+(rf.every(t=>t.stato==='aperto')?L.modulo('sqan',base.concat([['motivo','Motivo annullamento prima del prelievo','text','']]),[['an','Annulla pratica','sec']]):'');
      if(fase==='spedizione')lavoro+='<p class="lab-nota">L’uscita '+e(c.movimento)+' scarica il lotto dalla giacenza e dal bloccato, e registra la contropartita contabile.</p>'+L.modulo('sqsp',base,[['sp','Registra uscita effettiva']]);
      if(fase==='nota di credito')lavoro+=L.modulo('sqnc',base.concat([['rif','Numero nota di credito ricevuta dal fornitore','text','']]),[['nc','Registra MIRO nota di credito']]);
      if(fase==='attesa sostituzione')lavoro+='<p class="lab-nota">Una nuova entrata 101 deve avere il proprio DDT e lotto di controllo. La merce viene nuovamente isolata, anche se il piano automatico è stato disattivato nel frattempo.</p>'+L.modulo('sqri',base.concat([['ddt','DDT di sostituzione','text',''],['colata','Nuovo lotto o colata','text',''],['danneggiati','Quantità visibilmente danneggiata','num',0]]),[['ri','Ricevi e crea nuovo lotto QM']]);
      if(fase==='controllo sostituzione')lavoro+='<p>Nuovo lotto <b>'+e(c.sostituzione.lotto)+'</b> · <a href="lotti">Registra misure</a> · <a href="decisione">Decisione QA11</a>. Completa la disposizione e le missioni RF prima di chiudere.</p>';
      if(fase==='consuntivo costi')lavoro+='<p class="lab-nota">Quota di rilavorazione/riesame già attribuita: € '+L.eur(c.costiBase)+'. Inserisci gli ulteriori costi e l’indennizzo documentato, senza duplicare il credito della merce. La regolazione è gestionale: non genera automaticamente una scrittura FI.</p>'+L.modulo('sqco',base.concat([['trasporto','Trasporto reso €','num',0],['movimentazione','Movimentazione €','num',0],['amministrazione','Gestione reclamo €','num',0],['richiesto','Indennizzo richiesto €','num',0],['recuperato','Indennizzo documentato €','num',0],['evidenza','Riferimento distinto dalla NC merce','text',''],['motivazione','Accordo finale / mancato recupero','text','']]),[['co','Registra consuntivo']]);
      if(fase==='da chiudere')lavoro+='<p>Costi € '+L.eur(c.consuntivo.totale)+' · recuperati € '+L.eur(c.consuntivo.recuperato)+' · residuo € '+L.eur(c.consuntivo.netto)+'</p>'+L.modulo('sqch',base,[['ch','Chiudi pratica']]);
    }
    return L.scheda('','Supplier Quality Management · resi al fornitore','Lotto rifiutato → accordo → RF → DDT → 122/161 → eventuale NC → sostituzione/QM → consuntivo',
      '<p class="lab-nota">122: reso riferito direttamente al ricevimento. 161: reso tramite ordine dedicato. Per la sostituzione sullo stesso ordine, il reso riapre il residuo; con accordo di credito, si riduce la quantità ordinata. La merce riservata al reso rimane bloccata fino all’uscita effettiva.</p>'+form+
      L.scheda('','Lavora la pratica','Passaggio corrente',lavoro||'<p class="lab-nota">Nessuna pratica aperta.</p>')+
      L.tabella(['Pratica','Fornitore','Lotto','Movimento','Quantità','Accordo','Scadenza','Stato','Recupero €'],m.casi.map(x=>[e(x.id),e(nome(x.fornitore)),e(x.lotto),x.movimento,n0(x.qta)+' '+e(S().materiali[x.mat].um),e(x.esito),fd(x.scadenza),e(x.fase)+(x.ritardo?' · in ritardo':''),x.consuntivo?L.eur(x.consuntivo.recuperato):'—']),'Nessun reso Supplier Quality.'));
  }
  function collegaSQ(){
    var sl=radice.querySelector('#sqap-lotto');if(sl)sl.onchange=function(){radice.dataset.sqLotto=this.value;rendi();};
    var sp=radice.querySelector('#sqsel-pratica');if(sp)sp.onchange=function(){radice.dataset.sqPratica=this.value;rendi();};
    // Il campo «esito» aveva lo stesso id del riquadro del messaggio (sqap-esito): il gestionale non lo leggeva e
    // la pratica di reso dal modulo veniva sempre rifiutata. Il campo si chiama «accordo» e si passa al motore come esito.
    [['sqap','ap',i=>QM.sqApri({...i,esito:i.accordo})],['sqan','an',QM.sqAnnulla],['sqdd','dd',QM.sqDDT],['sqsp','sp',QM.sqSpedisci],['sqnc','nc',QM.sqCredito],['sqri','ri',QM.sqRicevi],['sqco','co',QM.sqCosti],['sqch','ch',QM.sqChiudi]].forEach(x=>{var a={};a[x[1]]=x[2];L.collega(radice,x[0],conEsito(x[0],a),rendi);});
  }
  function sqReport(q){
    var s=q.supplier,k=q.kpi,c=s.costi,fmt=v=>v==null?'—':v+'%';
    return L.scheda('','Supplier Quality · affidabilità dinamica','Valutazione per fornitore e numero di evidenze',
      L.tabella(['Fornitore','Qualità (60%)','Ricevimenti puntuali (25%)','Risoluzione in tempo (15%)','Pratiche aperte','Indice','Classe'],s.fornitori.map(f=>[e(nome(f.fornitore)),fmt(f.qualita)+' · '+f.decisi+' lotti',fmt(f.puntualita)+' · '+f.consegne+' ricevimenti',fmt(f.risposta)+' · '+f.pratiche+' pratiche',f.aperte,f.indice??'—',e(f.classe)]),'Dati insufficienti.')+
      '<p class="lab-nota">Indice ponderato sulle metriche disponibili, con classi A ≥95, B ≥80, C &lt;80. Nessun punteggio fittizio per dati mancanti. Una pratica scaduta o una sostituzione non conforme peggiorano l’indice.</p>'+
      L.tabella(['Voce','Euro'],[['Costi non qualità QM già registrati',L.eur(k.nonQualita)],['Costi aggiuntivi resi (logistica e reclamo)',L.eur(c.aggiuntivi)],['Totale non qualità lordo',L.eur(k.nonQualitaLordo)],['Indennizzi documentati',L.eur(c.recuperato)],['Non qualità netta',L.eur(k.nonQualitaNetto)],['Note di credito merce · imponibile (separato)',L.eur(c.creditiMerce)]])+
      '<p class="lab-nota">La quota QM già inclusa nel costo del lotto non viene sommata una seconda volta; il recupero dei costi è un consuntivo gestionale distinto dalle registrazioni FI per reso/nota di credito.</p>');
  }

  function storico(){
    var g={};
    QM.Q().lotti.filter(l=>!l.operativo&&l.origine==='01').forEach(l=>{var k=l.fornitore+'|'+l.mat,f=g[k]||(g[k]={fornitore:l.fornitore,mat:l.mat,ricevuto:0,rifiutato:0});f.ricevuto+=l.qta;f.rifiutato+=l.decisione?l.decisione.rifiutata:0;});
    return Object.values(g).map(f=>[e(nome(f.fornitore)),e(f.mat+' / '+(S().materiali[f.mat]||{}).um),n0(f.ricevuto),n0(f.rifiutato),n0(Math.round(f.rifiutato/f.ricevuto*1e6))]);
  }
  function dashboard(r){
    var q=r.quadro,k=q.kpi,c=q.costi;
    return L.scheda('💶','Costo della qualità e della non qualità','QM operativo · euro',
      L.tabella(['Voce','Importo €'],[['Controlli iniziali (costo di valutazione)',L.eur(c.controllo)],['Rilavorazioni',L.eur(c.rilavorazione)],['Riesami dopo rilavorazione',L.eur(c.riesame)],['Rottamazioni 555 (perdita contabilizzata)',L.eur(c.rottamazione)],['Totale non qualità',L.eur(k.nonQualita)],['Totale costi qualità + non qualità',L.eur(k.totale)]])+
      '<p class="lab-nota">I costi di personale, controllo e materiali di rilavorazione sono stime/consuntivi gestionali inseriti dall’operatore; solo la rottamazione genera una scrittura FI. I costi RMA e TMS restano nei rispettivi monitor.</p>')+
      L.scheda('📋','Lotti operativi','Tracciabilità per documento materiale',L.tabella(['Lotto','Documento','Materiale','Scadenza','Stato','Isolato','Costo €'],q.lotti.map(l=>[e(l.numero),e(l.doc),e(l.mat),fd(l.scadenza),e(STATO[l.stato]||l.stato),n0(l.residuo),L.eur(l.totale)]),'Nessun lotto operativo.')+
      L.tabella(['Livello','Lotto','Criticità','Azione'],q.avvisi.map(a=>[e(a.livello),e(a.rif),e(a.testo),e(a.azione)]),'Nessuna criticità.'))+
      L.scheda('🏭','Valutazione fornitori per materiale','ME61 · solo quantità decise nel denominatore',L.tabella(['Fornitore','Materiale/UM','Ricevuto','Deciso','Rifiutato','Per milione','Indice','Classe'],q.valutazioni.map(f=>[e(nome(f.fornitore)),e(f.mat+' / '+f.um),n0(f.ricevuto),n0(f.deciso),n0(f.rifiutato),f.ppm==null?'—':n0(f.ppm),f.indice??'—',e(f.classe)]),'Nessun lotto da fornitore.')+
      '<p class="lab-nota">PPM per pezzi = rifiutati / quantità decisa × 1.000.000. Per materiali a peso indica la frazione di massa per milione, non il numero di pezzi difettosi. Le classi A ≥95, B ≥80, C &lt;80 usano il punteggio medio delle decisioni; i lotti in esame non abbassano artificialmente il tasso di rifiuto.</p>')+
      (QM.Q().lotti.some(l=>!l.operativo&&l.origine==='01')?L.scheda('','Serie storica · indicatore delle esercitazioni precedenti','Metodo precedente: rifiutati / ricevuti, solo lotti documentali',L.tabella(['Fornitore','Materiale / UM','Ricevuto','Rifiutato','Per milione storico'],storico()),''):'');

  }

  var PAGINE = {
    piani: function () {
      var q = QM.Q();
      radice.innerHTML = U.avviso(S()) + '<p><a class="lab-btn" href="decisione">Supplier Quality · resi e sostituzioni</a> <a class="lab-btn sec" href="report">Affidabilità fornitori e costi</a></p>' + configurazioni() + Object.keys(q.piani).map(function (m) {
        var p = q.piani[m];
        return L.scheda('📐', 'Piano di controllo · ' + e(m) + ' — ' + e(p.descrizione), 'QP01 · origine ' + p.origine + (p.origine === '01' ? ' entrata merci' : ' produzione'),
          L.tabella(['Codice', 'Caratteristica', 'Tipo', 'Nominale›', 'Limiti'], p.caratteristiche.map(function (c) {
            return [e(c.cod), e(c.nome), c.tipo === 'S' ? 'attributo (sì/no)' : 'misura', c.nominale == null ? '' : String(c.nominale).replace('.', ',') + ' ' + (c.um || ''), e(limiti(c))]; })));
      }).join('') +
        L.scheda('➕', 'Aggiungi una caratteristica', 'QP02', L.modulo('pc', [['materiale', 'Materiale', 'select', 'TR-STD', Object.keys(S().materiali).map(function (m) { return [m, m + ' — ' + S().materiali[m].nome]; })],
          ['origine', 'Quando si controlla (solo per un piano nuovo)', 'select', '04', [['01', '01 · all’entrata merci da fornitore'], ['04', '04 · al versamento dalla produzione']]],
          ['codice', 'Codice breve', 'text', ''], ['nome', 'Che cosa si controlla', 'text', ''], ['tipo', 'Tipo', 'select', 'Q', [['Q', 'misura con limiti'], ['S', 'attributo sì/no']]],
          ['um', 'Unità di misura', 'text', 'mm'], ['nominale', 'Valore nominale', 'num', ''], ['min', 'Limite inferiore', 'num', ''], ['max', 'Limite superiore', 'num', '']], [['pc', 'Aggiungi al piano']]) +
          '<p class="lab-nota">Il piano dice <b>che cosa</b> si controlla, <b>con quali limiti</b> e <b>quanti pezzi</b>. La tabella di campionamento didattica riprende le numerosità del livello generale II della ISO 2859-1 (non costituisce validazione normativa): un lotto di 300 transenne si giudica su 50 pezzi, non su tutti.</p>');
      L.collega(radice,'qcfg',conEsito('qcfg',{cfg:QM.configura}),rendi);
      L.collega(radice, 'pc', conEsito('pc', {pc: QM.caratteristica}), rendi);
    },
    lotti: function () {
      var q = QM.Q(); QM.aggiornaMovimenti();
      var aperti = q.lotti.filter(function (l) { return l.stato === 'aperto'; });
      var sel = radice.dataset.lotto && aperti.some(function (l) { return l.numero === radice.dataset.lotto; }) ? radice.dataset.lotto : (aperti[0] || {}).numero;
      var l = sel ? QM.lotto(sel) : null;
      var form = '';
      if(l && l.operativo && !l.risultati){
        form=L.modulo('rs',[['lotto','Lotto di controllo','select',l.numero,U.lista(aperti,mostra)],['data','Data','date',l.data],['esaminati','Osservazioni richieste','num',l.campione]].concat(l.piano.map(c=>['c_'+c.cod,e(c.nome)+' · '+e(limiti(c))+' · '+l.campione+' valori separati da ;','text',''])).concat([['operatore','Addetto qualità','text',''],['costo','Costo controllo €','num',0]]),[['rs','Registra campione']])+'<p class="lab-nota">Campione '+l.campione+' · Ac '+l.ac+' · Re '+l.re+'. Inserisci una misura per ogni pezzo/prelievo, sempre nello stesso ordine per tutte le caratteristiche. Esempio: 19,9;20,1;20 oppure si;no;si. Si calcolano i difetti per osservazione, non sulla media. Danno visibile in ricezione: '+n0(l.danno)+'.</p>';
      } else if (l && !l.risultati) {
        form = L.modulo('rs', [['lotto', 'Lotto di controllo', 'select', l.numero, U.lista(aperti, mostra)], ['data', 'Data del controllo', 'date', l.data], ['esaminati', 'Pezzi o prelievi esaminati', 'num', l.campione]]
          .concat(l.piano.map(function (c) { return c.tipo === 'S' ? ['c_' + c.cod, e(c.nome), 'select', '', [['', '— scegli —'], ['si', 'conforme'], ['no', 'non conforme']]] : ['c_' + c.cod, e(c.nome) + ' (' + e(limiti(c)) + ') — media del campione', 'num', '']; }))
          .concat([['difettosi', 'Pezzi difettosi trovati nel campione', 'num', 0]]), [['rs', 'Registra i risultati']]) +
          '<p class="lab-nota">' + e(l.regola) + '. Per una misura scrivi la <b>media</b> del campione; se anche un solo pezzo è fuori, contalo tra i difettosi.</p>';
      } else if (l) form = '<p class="lab-nota">Il lotto ' + l.numero + ' ha già i risultati del ' + fd(l.risultati.data) + ': passa alla <b>Decisione d’impiego</b>.</p>';
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('🧪', 'Genera lotti documentali pregressi', 'QA51 · origine 01 e 04', L.modulo('gl', [['data', 'Fino alla data (vuoto = tutti)', 'date', '']], [['gl', 'Genera lotti']]) +
          '<p class="lab-nota">Ogni entrata merci 101 di un materiale con piano «01» e ogni versamento 101 da un ordine di produzione con piano «04» apre un lotto di controllo. I lotti operativi sono già creati al 101 e non vengono duplicati qui. I lotti documentali non bloccano automaticamente la merce.</p>') +
        L.scheda('📝', 'Registra i risultati', 'QE51N', form || '<p class="lab-vuoto">Nessun lotto da controllare. Se hai registrato i risultati, passa alla Decisione d’impiego. Altrimenti registra una nuova entrata o genera i lotti documentali.</p>') + '</div>' +
        L.scheda('📋', 'Lotti di controllo', 'QA32', L.tabella(['Lotto', 'Origine', 'Materiale', 'Quantità›', 'Data', 'Riferimento', 'Fornitore', 'Campione›', 'Stato'], q.lotti.slice().reverse().map(function (x) {
          return [x.numero, x.origine === '01' ? '01 entrata' : '04 produzione', x.mat, n0(x.qta), fd(x.data), x.rif + (x.lotto ? ' · ' + e(x.lotto) : ''), e(nome(x.fornitore)), x.campione, STATO[stato(x)] || stato(x)]; }), 'Nessun lotto di controllo.'));
      var s = radice.querySelector('#rs-lotto'); if (s) s.onchange = function () { radice.dataset.lotto = this.value; rendi(); };
      L.collega(radice, 'gl', conEsito('gl', {gl: QM.genera}), rendi); L.collega(radice, 'rs', conEsito('rs', {rs: QM.risultati}), rendi);
    },
    decisione: function () {
      var q = QM.Q(); QM.aggiornaMovimenti();
      var pronti = q.lotti.filter(function (l) { return l.stato === 'risultati'; });
      var sel = radice.dataset.lotto && pronti.some(function (l) { return l.numero === radice.dataset.lotto; }) ? radice.dataset.lotto : (pronti[0] || {}).numero;
      var l = sel ? QM.lotto(sel) : null, dett = '';
      if (l) dett = L.tabella(['Caratteristica', 'Limiti', 'Risultato›', 'Esito'], l.risultati.valori.map(function (r) {
        var c = l.piano.find(function (x) { return x.cod === r.cod; }); return [e(c.nome), e(limiti(c)), typeof r.valore === 'number' ? String(r.valore).replace('.', ',') + ' ' + (c.um || '') : r.valore, r.ok ? '✅ conforme' : '❌ fuori specifica']; })) +
        '<p class="lab-nota">Esaminati ' + l.risultati.esaminati + ', difettosi ' + l.risultati.difettosi + (l.operativo?' · Ac '+l.ac+' / Re '+l.re+' · danno visibile '+l.danno:'')+'.</p>';
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('⚖️', 'Decisione d’impiego', 'QA11', l ? L.modulo('ud', [['lotto', 'Lotto', 'select', l.numero, U.lista(pronti, mostra)], ['data', 'Data', 'date', l.risultati.data],
          ['codice', 'Decisione', 'select', '', [['', '— scegli —']].concat(Object.keys(QM.DECISIONI).map(function (k) { return [k, QM.DECISIONI[k]]; }))],
          ['rifiutata', 'Quantità rifiutata (solo rifiuto parziale)', 'num', ''], ['motivo', 'Motivo (rifiuto o deroga)', 'text', ''], ['autorizzato', 'Autorizza la deroga (solo AD)', 'text', '']].concat(l.operativo?[['cernita','Verbale della cernita integrale (RP)','text','']]:[]), [['ud', 'Registra la decisione']]) + dett
          : '<p class="lab-vuoto">Nessun lotto con i risultati da decidere.</p>') +
        L.scheda('📖', 'Come si decide', 'regole', '<ul class="lab-nota"><li><b>A</b>: nel QM operativo, difetti entro Ac e nessun danno accertato; nei lotti documentali, tutto conforme.</li><li><b>AD</b> (deroga): si usa la merce anche se fuori, con motivo e firma del responsabile qualità. Abbassa l’indice del fornitore.</li><li><b>RP / R</b>: nei lotti documentali la parte rifiutata va <b>bloccata nel WMS</b> (344 verso Q-ZONE); poi 343 se si recupera, 555 se si rottama (costo sul 69), oppure reso al fornitore. Si apre da solo un avviso qualità.</li><li>Nel QM operativo il 101 isola già la merce; QA11 rilascia solo la parte approvata con 343 e missioni RF, il residuo va disposto qui. Solo la rottamazione 555 genera una perdita FI.</li></ul>') + '</div>' +
        L.scheda('📋', 'Decisioni prese', 'QA32 · stato', L.tabella(['Lotto', 'Materiale', 'Decisione', 'Accettati›', 'Rifiutati›', 'Indice›', 'Avviso', 'Blocco nel WMS'], q.lotti.filter(function (x) { return x.decisione; }).reverse().map(function (x) {
          return [x.numero, x.mat, QM.DECISIONI[x.decisione.codice], n0(x.decisione.accettata), n0(x.decisione.rifiutata), x.decisione.punti, x.decisione.avviso || '', x.operativo ? e(STATO[stato(x)] || stato(x)) : x.decisione.rifiutata ? (x.stato === 'chiuso' ? '✅ trovato (' + fd(x.chiusoIl) + ')' : '🔴 da fare: WMS → Stock bloccato') : '—']; }), 'Nessuna decisione.')) + disposizioni(q) + sqOperativo();
      collegaSQ();
      var scelta=radice.querySelector('#qmsel-lotto');if(scelta)scelta.onchange=function(){radice.dataset.qmDispo=this.value;rendi();};
      L.collega(radice,'qms',conEsito('qms',{sc:QM.scarto}),rendi);L.collega(radice,'qmr',conEsito('qmr',{rw:QM.rilavora}),rendi);L.collega(radice,'qmt',conEsito('qmt',{rs:QM.riesame}),rendi);
      var s = radice.querySelector('#ud-lotto'); if (s) s.onchange = function () { radice.dataset.lotto = this.value; rendi(); };
      L.collega(radice, 'ud', conEsito('ud', {ud: QM.decisione}), rendi);
    },
    avvisi: function () {
      var q = QM.Q(), aperti = q.avvisi.filter(function (a) { return a.stato !== 'chiuso'; });
      var sel = radice.dataset.avviso && aperti.some(function (a) { return a.numero === radice.dataset.avviso; }) ? radice.dataset.avviso : (aperti[0] || {}).numero;
      var a = sel ? aperti.find(function (x) { return x.numero === sel; }) : null;
      var partner = Object.keys(S().clienti).map(function (k) { return [k, 'cliente ' + k + ' — ' + S().clienti[k].nome]; }).concat(Object.keys(S().fornitori).map(function (k) { return [k, 'fornitore ' + k + ' — ' + S().fornitori[k].nome]; }));
      radice.innerHTML = U.avviso(S()) + '<div class="lab-griglia">' +
        L.scheda('📣', 'Nuovo avviso qualità', 'QM01', L.modulo('av', [['tipo', 'Tipo', 'select', 'Q1', Object.keys(QM.TIPI_AVVISO).map(function (k) { return [k, QM.TIPI_AVVISO[k]]; })],
          ['partner', 'Cliente o fornitore (vuoto per Q3)', 'select', '', [['', '—']].concat(partner)], ['materiale', 'Materiale', 'select', 'TR-STD', Object.keys(S().materiali).map(function (m) { return [m, m]; })],
          ['qta', 'Quantità non conforme', 'num', ''], ['descrizione', 'D2 · Descrizione del problema', 'text', ''], ['data', 'Data', 'date', oggi()]], [['av', 'Apri l’avviso']])) +
        L.scheda('🛠️', 'Metodo 8D sull’avviso', 'QM02', a ? L.modulo('ad', [['avviso', 'Avviso', 'select', a.numero, U.lista(aperti, function (x) { return x.numero + ' · ' + x.tipo + ' · ' + x.mat + ' · ' + x.stato; })], ['data', 'Data', 'date', a.data]]
          .concat(QM.FASI.map(function (f) { return [f[0], f[1], 'text', a[f[0]] || '']; })).concat([['efficacia', 'D8 · Verifica di efficacia (per chiudere)', 'text', '']]), [['ad', 'Salva le fasi'], ['ch', 'Chiudi l’avviso', 'sec']]) +
          '<p class="lab-nota">D1 è il gruppo di lavoro, D6 l’attuazione: qui servono il contenimento (D3), la <b>causa radice</b> (D4: «errore umano» non basta) e le azioni. Senza D8 l’avviso non si chiude.</p>'
          : '<p class="lab-vuoto">Nessun avviso aperto.</p>') + '</div>' +
        L.scheda('📋', 'Avvisi qualità', 'QM10', L.tabella(['Avviso', 'Tipo', 'Materiale', 'Quantità›', 'Partner', 'Aperto', 'Stato', 'Causa radice'], q.avvisi.slice().reverse().map(function (x) {
          return [x.numero, QM.TIPI_AVVISO[x.tipo], x.mat, n0(x.qta), e(nome(x.partner) || (S().clienti[x.partner] || {}).nome || ''), fd(x.data), x.stato + (x.chiuso ? ' (' + fd(x.chiuso) + ')' : ''), e(x.d4 || '')]; }), 'Nessun avviso.'));
      var rma=(((S().wm||{}).reverse)||[]).filter(r=>!q.avvisi.some(a=>a.rma===r.id));if(rma.length){radice.innerHTML+=L.scheda('↩','Collega reclamo Reverse Logistics','Q1 · senza duplicare movimenti',L.modulo('qar',[['rma','Pratica RMA','select',rma[0].id,rma.map(r=>[r.id,r.id+' · '+r.mat])],['data','Data','date',oggi()]],[['ar','Apri avviso da RMA']])); L.collega(radice,'qar',conEsito('qar',{ar:QM.avvisoRMA}),rendi);}
      var s = radice.querySelector('#ad-avviso'); if (s) s.onchange = function () { radice.dataset.avviso = this.value; rendi(); };
      L.collega(radice, 'av', conEsito('av', {av: QM.avviso}), rendi); L.collega(radice, 'ad', conEsito('ad', {ad: QM.aggiornaAvviso, ch: QM.chiudiAvviso}), rendi);
    },
    report: function () {
      var r = QM.report();
      radice.innerHTML = U.avviso(S()) +
        L.scheda('📊', 'Cruscotto qualità', 'QM · KPI', L.tabella(['Indicatore', 'Valore›'], [['Lotti di controllo', r.lotti], ['Lotti ancora aperti', r.aperti], ['Avvisi qualità aperti / totali', r.avvisiAperti + ' / ' + r.avvisi],
          ['Resa al primo passaggio della produzione (lotti 04 decisi)', r.primaPassata == null ? '—' : String(r.primaPassata).replace('.', ',') + ' %']])) +
        dashboard(r)+sqReport(r.quadro)+trPannello();
      trCollega();
    }
  };
  function rendi() { (PAGINE[C.pagina] || PAGINE.lotti)(); mostraUltimo(); }
  rendi();
})();
