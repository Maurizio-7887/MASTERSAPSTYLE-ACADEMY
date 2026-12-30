/* SISTEMA INTEGRATO — Magazzino WMS: struttura e attivazione, mappa delle ubicazioni, compiti, pistola RF, monitor, etichette. */
(function () {
  'use strict';
  var L = window.LabMotore, U = window.S4UI, SD = window.SD4, WM = window.WM4, IV = window.IV4, C = window.LAB_PAGINA || {};
  var N = SD.avvia(C.chiave), radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, eur = L.eur, n0 = L.n0, fd = L.fd, S = function () { return N.S; }, W = function () { return S().wm; };
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (x) { return null; } };
  var nonAttivo = function () { return WM.attivo() ? '' : '<div class="lab-esito ko">⚠ Il WMS non è ancora attivo: vai su <b>Magazzino → Struttura e attivazione</b>.</div>'; };
  var um = function (m) { return (S().materiali[m] || {}).um || 'pz'; };
  // Le missioni di quarantena non condividono materiale, quantità o data.
  function contestoQuarantena() {
    var E = window.MSA_ESERCIZIO, G = window.MSA_GUIDA || {}, corso = (E || {}).codice || G.esercizio;
    var titolo = '';
    try {
      if (E && window.MSA_GUIDA_API) titolo = (E.passi[window.MSA_GUIDA_API.passo()] || {}).titolo || '';
      var query = new URLSearchParams(location.search);
      if (!corso) corso = query.get('esercizio_guida');
      if (!titolo) titolo = query.get('passo') || '';
      if (!titolo && E) { var pos = sessionStorage.getItem('msa-guida-pos-' + E.codice); if (pos !== null) titolo = (E.passi[Number(pos)] || {}).titolo || ''; }
    } catch (x) { /* contesto non disponibile: schermata neutra */ }
    if (corso === 'magazziniere-5') {
      if (/^(Blocca un pallet di TR-ALTA|RF: porta il pallet in quarantena)/.test(titolo)) return {mat:'TR-ALTA', qta:50, data:'2027-01-13', blocca:/^Blocca/.test(titolo)};
      if (/^(Blocca il reso:|RF: porta il reso in quarantena)/.test(titolo)) return {mat:'TR-STD', qta:10, data:'2027-01-19', blocca:/^Blocca/.test(titolo)};
    }
    if (/^(dicembre-magazzino(-30)?|dicembre-wms|coo-operativo)$/.test(corso || '')) return {mat:'TR-STD', qta:50, data:'2026-12-13', dicembre:true};
    return null;
  }
  function compitoQuarantena(t, c) {
    return !!c && t.tipo === 'BLOCCO' && t.mat === c.mat && Number(t.qta) === c.qta && t.a === 'Q-ZONE' && t.creato === c.data;
  }
  function bloccaGuidato(i) {
    var c = contestoQuarantena();
    if (c && c.blocca) {
      var errati = (W().compiti || []).filter(function(t) { return t.tipo === 'BLOCCO' && t.stato === 'aperto' && t.creato === c.data && !compitoQuarantena(t,c); });
      if (errati.length) throw Error('Prima annulla solo il compito BLOCCO errato ancora aperto (' + errati.map(function(t){return t.numero+' · '+t.mat+' · '+t.qta+' pz';}).join(', ') + ') in FI → Storni e annullamenti (LT15). Non azzerare.');
      var q = WM.quanti(function(x){return String(x.udc) === String(i.udc);})[0];
      if (!q || q.mat !== c.mat || Number(q.qta) !== c.qta || (String(i.qta || '').trim() && Number(String(i.qta).replace(',','.')) !== c.qta)) throw Error('Per questo passo seleziona una UdC da '+c.qta+' pz '+c.mat+' e lascia vuota la quantità. Nessun movimento registrato.');
      if (i.data !== c.data) throw Error('Imposta la data '+fd(c.data)+' prima di procedere. Nessun movimento registrato.');
      if ((W().compiti || []).some(function(t){return compitoQuarantena(t,c) && t.stato !== 'annullato';})) throw Error('Il movimento corretto è già registrato. Non ripetere il 344: prosegui con il tutor.');
    }
    return WM.blocca(i);
  }
  var tabCompiti = function (lista, vuoto) {
    return L.tabella(['Compito', 'Tipo', 'Creato', 'Materiale', 'Prevista›', 'Effettiva›', 'UdC', 'Da', 'A', 'Rif.', 'Stato', 'Risorsa', 'Diff.›'], lista.map(function (t) {
      return [t.numero, WM.TIPI_COMPITO[t.tipo], fd(t.creato), t.mat, t.qta + ' ' + um(t.mat), t.stato === 'confermato' ? t.qtaEff + ' ' + um(t.mat) : '—', t.udc, '<b>' + t.da + '</b>', '<b>' + t.a + '</b>', t.rif, t.stato === 'aperto' ? '<b>aperto</b>' : e(t.stato) + ' ' + fd(t.confermato), e(t.risorsa), t.diff ? t.diff : '']; }), vuoto || 'Nessun compito.');
  };
  function pannelloRecupero(pendenti) {
    if (!pendenti.length) return '';
    return L.scheda('⚠️','Recupero prelievi incompleti','PICK / STAGING',
      '<p class="lab-nota">Il compito originario è già confermato per la quantità trovata. Non ripeterlo: la differenza rimane in 999 fino all’inventario. Dopo aver ricevuto e messo a posto altra merce, crea i compiti per la quantità non ancora assegnata e confermali in RF.</p>'+
      L.tabella(['Compito originario','Riferimento','Materiale','Differenza 999','Ancora da assegnare'],pendenti.map(function(t) {
        return [e(t.numero),e(t.rif),e(t.mat),t.diff+' '+um(t.mat),WM.residuoRecupero(t)+' '+um(t.mat)];
      }))+
      L.modulo('rcp',[['compito','Compito con differenza','select','',[['','— seleziona —']].concat(U.lista(pendenti,function(t){return t.numero+' · '+t.mat+' · da recuperare '+WM.residuoRecupero(t)+' '+um(t.mat);},'— nessuno —').filter(function(o){return o[0];}))],['data','Data recupero','date']],[['rcp','Crea compiti di recupero']]));
  }
  function navMonitor(){
    var vista=radice.dataset.monitorVista||'operativo';
    return '<div class="lab-filtro" style="gap:8px;margin-bottom:12px">'+[['operativo','Monitor operativo'],['reintegro','Reintegro picking'],['priorita','Priorità picking'],['ondate','Wave Management'],['staging','Staging e packing'],['consolidamento','Consolidamento trasporti'],['tms','Transportation Management'],['reverse','Reverse Logistics'],['qm','Quality Management'],['inventory','Inventory Optimization'],['sop','Demand Planning / S&OP'],['yard','Piazzale e ricevimento'],['risorse','Operatori e carrelli'],['tragitti','Tragitti e costi'],['flussi','Flussi e congestione'],['tower','Control Tower']].map(function(x){return '<button type="button" class="lab-btn '+(x[0]===vista?'':'sec')+'" data-monitor-vista="'+x[0]+'">'+x[1]+'</button>';}).join('')+'</div>';
  }
  function collegaNavMonitor(){radice.querySelectorAll('[data-monitor-vista]').forEach(function(b){b.onclick=function(){
    if(b.dataset.monitorVista==='sop'){
      // Passa sempre alla pagina autonoma: il server esclude il tutor ERP generale.
      var q=new URLSearchParams(location.search);q.set('vista','sop');
      location.assign(location.pathname+'?'+q.toString());return;
    }
    radice.dataset.monitorVista=b.dataset.monitorVista;rendi();
  };});}
  function dataPiano(){return radice.dataset.giornoPiano||WM.oggi()||W().attivo;}
  function oraPiano(){return radice.dataset.oraPiano||'22:00';}
  function filtroPiano(){return '<div class="lab-filtro"><label>Giorno <input id="piano-giorno" type="date" value="'+e(dataPiano())+'"></label><label>Ora osservazione <input id="piano-ora" type="time" value="'+e(oraPiano())+'"></label><button type="button" class="lab-btn sec" id="piano-aggiorna">Aggiorna</button></div>';}
  function legaFiltro(){var b=radice.querySelector('#piano-aggiorna');if(b)b.onclick=function(){var d=radice.querySelector('#piano-giorno').value,o=radice.querySelector('#piano-ora').value;if(d&&o){radice.dataset.giornoPiano=d;radice.dataset.oraPiano=o;rendi();}};}
  function etVis(v){return v.id+' · '+v.tipo+' · '+v.targa+' · '+v.baia+' · '+v.stato;}
  function dataOra(ts){return ts?fd(ts.slice(0,10))+' '+ts.slice(11):'—';}
  function barraK(p){return '<b>'+n0(p)+'%</b><div style="height:8px;min-width:80px;background:#dbe2ea;border-radius:4px;overflow:hidden"><div style="height:100%;width:'+Math.min(100,p)+'%;background:'+(p>=90?'#c2410c':p>=75?'#ca8a04':'#137c65')+'"></div></div>';}
  function mostraQM(){
    var q=window.QM4&&window.QM4.quadro(),base=location.pathname.replace(/\/magazzino\/[^/]*$/, '/qualita/');
    var links=['','lotti','decisione','avvisi','report'].map((p,i)=>'<a class="lab-btn sec" href="'+e(base+p)+'">'+['Piani di controllo','Lotti e risultati','Decisione e disposizioni','Avvisi 8D','Costi e fornitori'][i]+'</a>').join(' ');
    radice.innerHTML=navMonitor()+L.scheda('','Quality Management · controllo operativo','Ricevimento 101 → quarantena → campione → QA11 → RF o disposizione',
      '<p class="lab-nota">Attiva il piano per materiale nelle funzioni QM. I lotti automatici bloccano la merce fino alla decisione; qui trovi i rischi per la pianificazione.</p>'+links+' <a class="lab-btn" href="'+e(base+'report#tracciabilita')+'">Tracciabilità, FEFO e Product Recall</a>'+
      (q?'<div class="kpi4"><div><b>'+q.kpi.aperti+'</b><span>lotti non chiusi</span></div><div><b>'+q.kpi.scaduti+'</b><span>controlli scaduti</span></div><div><b>'+q.kpi.rilavorazioni+'</b><span>rilavorazioni</span></div><div><b>'+eur(q.kpi.nonQualitaNetto??q.kpi.nonQualita)+'</b><span>costi non qualità netti €</span></div></div>'+
      (q.supplier?L.scheda('','Supplier Quality · resi e sostituzioni','Pratiche aperte '+q.supplier.aperti+' · scadute '+q.supplier.scaduti,L.tabella(['Pratica','Fornitore','Materiale','Quantità','Termine','Stato'],q.supplier.casi.map(c=>[e(c.id),e(c.fornitore),e(c.mat),n0(c.qta)+' '+um(c.mat),fd(c.scadenza),e(c.fase)]),'Nessun reso Supplier Quality.')+'<a class="lab-btn" href="'+e(base+'decisione')+'">Gestisci pratiche</a>'):'')+
      L.tabella(['Lotto','Materiale','Documento','Scadenza','Stato','Isolato','Costo €'],q.lotti.map(l=>[e(l.numero),e(l.mat),e(l.doc),fd(l.scadenza),e(l.stato),n0(l.residuo)+' '+um(l.mat),eur(l.totale)]),'Nessun lotto operativo.')+
      L.tabella(['Livello','Lotto','Criticità','Azione'],q.avvisi.map(a=>[e(a.livello),e(a.rif),e(a.testo),e(a.azione)]),'Nessuna criticità.'):'<p>Apri il modulo Qualità.</p>'));
    collegaNavMonitor();
  }
  function mostraReverse(){
    var ds=radice.dataset,m=WM.monitorReverse(),k=m.kpi,d=m.data,rs=m.casi,sel=rs.find(r=>r.id===ds.reverseRma)||rs.at(-1),v=sel||null;
    function card(q,l){return '<div><b>'+q+'</b><span>'+l+'</span></div>';}
    function euro(x){return x==null?'—':eur(x)+' €';}
    var tipi=[['DANNO','Merce danneggiata'],['NON_CONFORME','Non conforme'],['ERRATO','Articolo errato'],['RIFIUTO','Rifiuto alla consegna'],['ECCEDENZA','Quantità eccedente'],['ALTRO','Altro']];
    var opts=[['','— seleziona DDT / consegna —']].concat(m.consegne.filter(c=>c.clienteDisp>0||c.podDisp>0).map(c=>[c.numero,(c.ddt||c.numero)+' · '+U.nome(S(),c.cliente)+' · '+c.mat+' · cliente '+c.clienteDisp+' / POD '+c.podDisp+' pz']));
    function campoRma(prefix,campi,azione,label){return L.modulo(prefix,[['rma','Pratica RMA','select',v.id,[[v.id,v.id]]]].concat(campi),[[azione,label]]);}
    function spese(voci){return [['trasporto','Ritiro / trasporto €','num',voci?voci.trasporto:0],['movimentazione','Movimentazione €','num',voci?voci.movimentazione:0],['qualita','Controllo qualità €','num',voci?voci.qualita:0],['smaltimento','Smaltimento / oneri accessori €','num',voci?voci.smaltimento:0]];}
    var nuova=L.scheda('','Apri un reclamo','Scegli una consegna effettivamente partita; un POD anomalo può generare una richiesta di reso per la merce non consegnata.',
      L.modulo('rva',[['consegna','DDT / consegna origine','select','',opts],['origine','Origine','select','CLIENTE',[['CLIENTE','Reclamo dopo consegna'],['POD','POD parziale / rifiutato']]],['tipo','Causa','select','DANNO',tipi],['qta','Pezzi contestati','num',''],['riferimento','Riferimento della prova (email / verbale)','text'],['motivo','Descrizione del problema','text'],['data','Data reclamo','date',d]],[['apri','Apri pratica RMA']]));
    var elenco=L.scheda('','Registro reclami e resi','Quantità e documenti riconciliati con la spedizione originale',L.tabella(['RMA','DDT / consegna','Cliente','Materiale','Pezzi','Causa','RE','Stato','Atteso','Conformi / scarti','Costo prev.','Costo cons.'],rs.map(r=>[e(r.id),e(r.ddt||r.consegna),e(U.nome(S(),r.cliente)),e(r.mat),r.qta,e(tipi.find(x=>x[0]===r.tipo)?.[1]||r.tipo),e(r.reso||'—'),'<b>'+e(r.stato)+'</b>',r.atteso?fd(r.atteso):'—',r.buoni+' / '+r.scarti,euro(r.preventivo?.totale),euro(r.consuntivo?.totale)]),'Nessuna pratica aperta.'));
    var dettaglio='';
    if(v){
      var doc=S().consegne.find(c=>c.numero===v.consegna),seriali=doc&&doc.seriali||[],o=S().ordini.find(o=>o.numero===v.reso&&o.reverse===v.id);
      var controlli=WM.quanti(q=>q.reverse===v.id&&q.reverseInEsame&&q.ubic==='Q-ZONE'&&q.qta>0),next='';
      if(v.stato==='reclamo'){
        next=L.scheda('','Autorizzazione RMA e ritiro','Con la fattura F2 si crea il RE originale; nessun movimento di stock.',
          campoRma('rvb',[['data','Data autorizzazione','date',d],['atteso','Rientro atteso','date',d],['vettore','Vettore / ritiro previsto','text','']].concat(spese(),[['perdita','Perdita merce prevista €','num',0]]),'aut','Autorizza e crea RE'))+
          L.scheda('','Risoluzione senza reso','Solo prima dell’autorizzazione; non registra accrediti o movimenti.',campoRma('rvc',[['data','Data chiusura','date',d],['motivo','Motivo / esito del reclamo','text']],'ris','Chiudi senza reso'));
      }else if(v.stato==='attesa rientro'){
        next=L.scheda('','Ricevimento del reso · 651','Verifica fisicamente il documento e la quantità del RE. La merce entra in Q-ZONE bloccata.',
          (seriali.length?'<p class="lab-nota">Seriali della consegna: '+seriali.map(e).join(', ')+'. Inserisci soltanto quelli effettivamente rientrati.</p>':'')+
          campoRma('rvd',[['ddt','DDT / verbale di rientro','text'],['qta','Pezzi fisicamente ricevuti','num',''],['seriali','Seriali (solo per articoli serializzati; separati da virgola)','text'],['data','Data ricezione','date',d]],'ricevi','Registra 651 in quarantena'));
      }else if(v.stato==='controllo qualità'){
        next=L.scheda('','Controllo qualità per UdC','Controlla integrità, identificazione e quantità: i conformi si sbloccano, gli altri sono rottamati con causale motivata.',
          L.tabella(['UdC','Lotto di rientro','Seriale','Pezzi da controllare','Ubicazione'],controlli.map(q=>[e(q.udc),e(q.lotto),e(q.seriale||'—'),q.qta,e(q.ubic)]),'Nessuna UdC disponibile; controlla la quadratura.')+
          campoRma('rve',[['udc','UdC da ispezionare','select','',[['','— seleziona —']].concat(controlli.map(q=>[q.udc,q.udc+' · '+q.qta+' pz'+(q.seriale?' · '+q.seriale:'')]))],['buoni','Pezzi conformi (resto = scarto)','num',''],['esame','Controllo effettuato / difetto rilevato','text'],['operatore','Addetto controllo qualità','text'],['data','Data controllo','date',d]],'qc','Registra esito QC e genera movimenti'));
      }else if(v.stato==='messa a posto'){
        next=L.scheda('','Messa a posto RF','Le UdC conformi sono sbloccate in Q-ZONE; conferma i compiti di messa a posto prima di dichiarare il reintegro fisico.',
          tabCompiti(WM.aperti().filter(t=>t.reverse===v.id))+'<a class="lab-btn" href="'+e(location.pathname.replace(/\/[^/]*$/,'/'))+'rf">Vai alla pistola RF</a>');
      }
      if(v.ricevuto&&v.daControllare===0&&o&&!o.accreditato){
        next+=L.scheda('','Nota di credito SD','Il RE è ricevuto e controllato. L’accredito commerciale resta separato dal costo logistico.',campoRma('rvf',[['data','Data nota di credito','date',d]],'nc','Emetti nota di credito RE'));
      }
      if(v.stato==='consuntivo'||v.stato==='chiuso'){
        next+=L.scheda('','Consuntivo di logistica inversa','Indica i costi operativi aggiuntivi (non duplicare quelli TMS). La perdita merce deriva dai 555 effettivamente registrati.',
          '<p class="lab-nota">Perdita da rottamazione: <b>'+euro(v.perdita)+'</b> · preventivo totale: <b>'+euro(v.preventivo?.totale)+'</b>. L’importo della nota di credito non è un costo logistico.</p>'+
          campoRma('rvg',[['data','Data consuntivo','date',d]].concat(spese(v.consuntivo?.voci),v.chiuso?[['motivo','Motivo della rettifica','text']]:[]),'close',v.chiuso?'Rettifica consuntivo':'Chiudi la pratica'));
      }
      dettaglio='<div class="lab-filtro"><label>Pratica da gestire <select id="reverse-sel">'+rs.map(r=>'<option value="'+e(r.id)+'" '+(r.id===v.id?'selected':'')+'>'+e(r.id+' · '+r.stato+' · '+r.mat)+'</option>').join('')+'</select></label></div>'+
        L.scheda('',v.id+' · '+e(v.stato),'Documento originale: '+e(v.ddt||v.consegna),'<p>'+e(v.motivo)+' · rif. '+e(v.riferimento)+(v.pod?' · POD '+e(v.pod.esito)+' / '+e(v.pod.rif):'')+'</p>'+
        '<div class="kpi4">'+card(v.qta,'pezzi contestati')+card(v.daControllare,'da controllare')+card(v.completati,'rimessi a scaffale')+card(v.scarti,'rottamati')+card(euro(v.perdita),'perdita da rottamazione')+card(e(v.notaCredito||'—'),'nota di credito')+card(euro(v.preventivo?.totale),'preventivo')+card(euro(v.consuntivo?.scostamento),'scostamento')+'</div>'+
        '<p>RE: '+e(v.reso||'—')+' · fattura origine: '+e(v.fattura||'—')+' · LR / DDT rientro: '+e(v.ricevuto?.consegna||'—')+' / '+e(v.ricevuto?.ddt||'—')+'</p>')+
        next+
        L.scheda('','Storico controllo qualità','Decisioni e riferimenti fisici',L.tabella(['Data','UdC','Addetto','Esame','Conformi','Scarti','Compito RF','Doc. 555','Perdita €'],v.ispezioni.map(x=>[fd(x.data),e(x.udc),e(x.operatore),e(x.esame),x.buoni,x.scarti,e(x.compito||'—'),e(x.contabile||'—'),eur(x.perdita)]),'Nessun controllo registrato.'))+
        L.scheda('','Cronologia della pratica','Eventi e rettifiche',L.tabella(['Data','Evento','Dettaglio'],v.eventi.map(x=>[fd(x.data),e(x.tipo),e(x.nota)])));
    }
    radice.innerHTML=navMonitor()+'<h2>Reverse Logistics · Reclami e resi</h2><p class="lab-nota">DDT / POD → RMA → RE → 651 in quarantena → QC → 343 e RF oppure 555 → nota di credito → consuntivo. I costi operativi sono dati gestionali didattici.</p>'+
      '<div class="kpi4">'+card(k.aperti,'pratiche aperte')+card(k.chiusi,'resi chiusi')+card(k.daControllare,'pezzi in attesa QC')+card(k.inScaffale,'pezzi reintegrati')+card(k.scarti,'pezzi rottamati')+card(euro(k.preventivo),'preventivo chiusi')+card(euro(k.consuntivo),'consuntivo chiusi')+card(euro(k.scostamento),'scostamento chiusi')+'</div>'+
      L.scheda('','Criticità e POD da gestire','Condivise con la Control Tower',L.tabella(['Livello','Riferimento','Problema','Azione'],m.avvisi.map(x=>[e(x.livello.toUpperCase()),e(x.rif),e(x.testo),e(x.azione)]),'Nessuna criticità.'))+nuova+elenco+dettaglio;
    var x=radice.querySelector('#reverse-sel');if(x)x.onchange=function(){ds.reverseRma=this.value;rendi();};
    L.collega(radice,'rva',{apri:function(i){var out=WM.reverseApri(i);ds.reverseRma=WM.reverseCasi().at(-1).id;return out;}},rendi);
    L.collega(radice,'rvb',{aut:WM.reverseAutorizza},rendi);L.collega(radice,'rvc',{ris:WM.reverseRisolvi},rendi);L.collega(radice,'rvd',{ricevi:WM.reverseRicevi},rendi);
    L.collega(radice,'rve',{qc:WM.reverseQualita},rendi);L.collega(radice,'rvf',{nc:WM.reverseCredito},rendi);L.collega(radice,'rvg',{close:WM.reverseConsuntivo},rendi);collegaNavMonitor();
  }
  function mostraTMS(){
    var SP=window.SP4,ds=radice.dataset,obs={};
    try{obs=JSON.parse(ds.tmsObs||'{}');}catch(err){obs={};}
    var m;try{m=SP.monitorTMS(obs);}catch(err){m=SP.monitorTMS({});ds.tmsObs='';}
    var k=m.kpi,tras=((S().sped||{}).trasporti||[]).filter(t=>t.tms||!t.partenza);
    var t=tras.find(t=>t.numero===ds.tmsTransport)||tras.find(t=>t.tms&&t.tms.stato==='in_viaggio')||tras.find(t=>!t.partenza)||tras[0];
    if(t)ds.tmsTransport=t.numero;
    var a=t&&t.tms,editable=t&&!t.partenza&&!SP.attualeBaia(t)&&!SP.colliDelTrasporto(t).some(x=>x.caricato),pr=null,p=null,errore='';
    if(editable){
      p=SP.tmsDefault(t.numero);
      try{var cached=JSON.parse(ds.tmsPreview||'{}');if(cached.trasporto===t.numero)p=Object.assign(p,cached);}catch(err){}
      try{pr=SP.tmsAnteprima(p);p=pr.parametri;}catch(err){errore=err.message;}
    }
    function card(v,l){return '<div><b>'+v+'</b><span>'+l+'</span></div>';}
    function dt(s){return s?fd(s.slice(0,10))+' '+e(s.slice(11)):'—';}
    function money(n){return n==null?'—':eur(n);}
    function percent(n,d){return d? n0(n/d*100)+'%':'—';}
    function stato(s){return {pianificato:'Pianificato',in_viaggio:'In viaggio',rientrato:'Rientrato · costi da chiudere',chiuso:'Chiuso'}[s]||s;}
    function optV(){return Object.keys(SP.VETTORI).map(v=>[v,SP.VETTORI[v]]);}
    function optM(){return Object.keys(SP.VEICOLI).map(v=>[v,SP.VEICOLI[v].nome]);}
    var tv=p&&p.vettore||t&&t.vettore||'V10',tm=p&&p.veicolo||t&&t.veicolo||'MOTRICE',tar=SP.tmsTariffa(tv,tm);
    var select=tras.length?'<div class="lab-filtro"><label>Trasporto <select id="tms-trasporto">'+tras.map(x=>'<option value="'+e(x.numero)+'" '+(x===t?'selected':'')+'>'+e(x.numero+' · '+(x.targa||'targa da definire')+' · '+(x.tms?stato(x.tms.stato):'Da pianificare in TMS'))+'</option>').join('')+'</select></label></div>':'<p>Nessun trasporto pianificabile: crea un camion in Spedizione → Trasporti oppure rilascia un consolidamento.</p>';
    var piano='';
    if(editable){
      piano=L.scheda('','Pianifica il giro di consegne','Sequenza destinatari → tratte → servizio → rientro',
        '<p>Codici cliente da visitare: '+e(Array.from(new Set(t.consegne.map(n=>S().consegne.find(c=>c.numero===n).cliente))).join(', '))+'. Un codice per fermata; le consegne dello stesso cliente sono raggruppate. Scrivi i km separati da punto e virgola, aggiungendo l’ultima tratta per il rientro.</p>'+
        L.modulo('tpl',[['trasporto','Trasporto','select',t.numero,[[t.numero,t.numero]]],['vettore','Vettore','select',p.vettore,optV()],['veicolo','Mezzo','select',p.veicolo,optM()],['targa','Targa','text',p.targa],['autista','Autista','text',p.autista],['data','Data partenza prevista','date',p.data],['ora','Ora partenza HH:MM','text',p.ora],['sequenza','Codici clienti in ordine','text',p.sequenza],['kmTratte','Km tratte (anche rientro; separa con ;)','text',p.kmTratte],['velocita','Velocità media di scenario (km/h)','num',p.velocita],['sosta','Minuti servizio per fermata','num',p.sosta],['extra','Extra preventivo (€)','num',p.extra]], [['sim','Calcola / aggiorna giro'],...(pr?[['save','Salva piano TMS']]:[])])+
        (errore?'<p class="lab-esito ko">'+e(errore)+'</p>':'')+
        (pr?'<div class="kpi4">'+card(n0(pr.kmPrev),'km totali ipotizzati')+card(eur(pr.preventivo),'preventivo vettore scelto')+card(dt(pr.rientroPrev),'rientro stimato')+card(pr.layout?'Verificato':'Da completare','piano fisico di carico')+'</div>'+
        L.tabella(['Fermata','Cliente','Regione','Consegne','Km tratta','ETA arrivo','Fine servizio'],pr.fermate.map((f,j)=>[j+1,e(f.nome),e(f.regione||'—'),e(f.consegne.map(c=>c.numero).join(', ')),n0(f.kmTratta),dt(f.arrivoPrev),dt(f.partenzaPrev)]))+
        L.tabella(['Vettore','Quota fissa','€/km','€/fermata','Preventivo stesso giro'],pr.confronto.map(x=>[e(SP.VETTORI[x.vettore]),eur(x.tariffa.fisso),eur(x.tariffa.km),eur(x.tariffa.fermata),eur(x.costo)]))+
        (pr.avvisi.length?L.tabella(['Consegna','Preallarme scadenza'],pr.avvisi.map(x=>[e(x.rif),e(x.testo)])):''):'')+
        '<p class="lab-nota">Le tratte sono distanze inserite/assunte per l’esercizio; non è navigazione GPS, non verifica normative di guida o tempi del traffico. Salvando il giro, l’ordine delle fermate è condiviso con il piano di carico. Se i colli non sono ancora definitivi, calcola il piano fisico dopo il packing. Per partire esegui il normale flusso 601 in Spedizione → Trasporti.</p>'+
        (a?L.modulo('tann',[['trasporto','Trasporto','select',t.numero,[[t.numero,t.numero]]],['motivo','Motivo annullamento piano TMS','text']],[['del','Annulla solo piano TMS']]):''));
    }
    var attuale='';
    if(a){
      var next=a.fermate.find(f=>!f.partenzaEff),pod=a.fermate.flatMap(f=>f.pod),pend=next?next.consegne.filter(c=>!next.pod.some(x=>x.consegna===c.numero)):[],last=a.ultimo||a.partenzaPrev,dd=last.slice(0,10),hh=last.slice(11);
      var cost=a.consuntivo&&a.consuntivo.voci||{};
      attuale=L.scheda('','Viaggio '+e(t.numero)+' · '+e(stato(a.stato)),'Piano salvato e avanzamento effettivo','<div class="kpi4">'+card(e(a.posizione),'ultima posizione dichiarata')+card(a.fermate.filter(f=>f.partenzaEff).length+' / '+a.fermate.length,'fermate chiuse')+card(eur(a.preventivo),'preventivo fissato')+card(a.consuntivo?eur(a.consuntivo.totale):'—','consuntivo')+'</div>'+
        '<p>Partenza prevista '+dt(a.partenzaPrev)+' · effettiva '+dt(a.partenzaEff)+' | Rientro previsto '+dt(a.rientroPrev)+' · effettivo '+dt(a.rientroEff)+'.</p>'+
        L.tabella(['Cliente','Consegne','Km tratta','Arrivo previsto','Arrivo effettivo','Fine servizio prevista','Ripartenza effettiva','POD'],a.fermate.map(f=>[e(f.nome),e(f.consegne.map(c=>c.numero).join(', ')),n0(f.kmTratta),dt(f.arrivoPrev),dt(f.arrivoEff),dt(f.partenzaPrev),dt(f.partenzaEff),f.pod.length+' / '+f.consegne.length]))+
        (a.stato==='pianificato'?'<p class="lab-nota">Il viaggio parte solo registrando l’uscita merci in Spedizione → Trasporti. Indica anche l’ora effettiva di partenza, obbligatoria per il TMS.</p>':'')+
        (a.consuntivo?'<p>Scostamento economico (consuntivo − preventivo): <b>'+eur(a.consuntivo.scostamento)+'</b> · Km reali: '+n0(a.kmEff)+' contro '+n0(a.kmPrev)+' previsti.</p>':''));
      if(a.stato==='in_viaggio'){
        var eventi=[['POSIZIONE','Aggiorna posizione dichiarata'],['RITARDO','Comunica minuti aggiuntivi di ritardo']];
        var def=next?next.arrivoEff?(pend.length?'POSIZIONE':'RIPARTENZA'):'ARRIVO':'RIENTRO';
        if(next&&!next.arrivoEff)eventi.unshift(['ARRIVO','Arrivo alla prossima fermata']);
        if(next&&next.arrivoEff&&!pend.length)eventi.unshift(['RIPARTENZA','Chiudi fermata e riparti']);
        if(!next)eventi.unshift(['RIENTRO','Rientro al magazzino']);
        attuale+=L.scheda('','Aggiorna il viaggio','Eventi manuali simulati, non telemetria GPS',L.modulo('tevt',[['trasporto','Trasporto','select',t.numero,[[t.numero,t.numero]]],['tipo','Evento','select',def,eventi],['fermata','Prossima fermata','select',next?next.cliente:'',[[next?next.cliente:'',next?next.nome:'Rientro W100']]],['data','Data evento','date',dd],['ora','Ora effettiva HH:MM','text',hh],['posizione','Località / checkpoint (se posizione)','text'],['minuti','Minuti extra (se ritardo)','num'],['motivo','Motivo (se ritardo)','text'],['km','Km cumulati (obbligatori al rientro)','num']],[['add','Registra evento']])+'<p class="lab-nota">Le ore effettive non possono precedere gli eventi già registrati. I km sono progressivi dall’uscita magazzino. Il ritardo aggiuntivo aggiorna le ETA; l’arrivo reale ricalibra la stima.</p>');
        if(next&&next.arrivoEff&&pend.length)attuale+=L.scheda('','POD · prova di avvenuta consegna','Registra un esito per ogni DDT della fermata',L.modulo('tpod',[['trasporto','Trasporto','select',t.numero,[[t.numero,t.numero]]],['consegna','Consegna da attestare','select',pend[0].numero,pend.map(c=>[c.numero,c.numero+' · '+c.qta+' '+c.materiale])],['riscontro','Esito','select','consegnata',[['consegnata','Completa'],['parziale','Parziale'],['rifiutata','Rifiutata']]],['qta','Quantità effettiva','num',pend[0].qta],['ricevente','Nome ricevente','text'],['riferimento','Riferimento ricevuta / DDT firmato','text'],['motivo','Motivo (se parziale o rifiutata)','text'],['data','Data POD','date',dd],['ora','Ora POD HH:MM','text',hh]],[['pod','Registra prova / anomalia']])+'<p class="lab-nota">È una prova documentale didattica, non una firma digitale. Il POD non effettua una seconda uscita merci. Un esito parziale/rifiutato apre un’anomalia da gestire separatamente.</p>');
      }
      attuale+=L.scheda('','Registro POD e consegne','Riferimento univoco alla consegna e al DDT',L.tabella(['Consegna','DDT','Esito','Qtà effettiva / prevista','Ricevente','Rif. prova','Data/ora','Scadenza cliente','Motivo'],pod.map(x=>[e(x.consegna),e(x.ddt),e(x.esito),n0(x.qta)+' / '+n0(x.richiesta),e(x.ricevente||'—'),e(x.riferimento),dt(x.ts),x.inTempo==null?'Non nota':x.inTempo?'In tempo':'In ritardo',e(x.motivo||'—')]),'Nessun POD registrato.'));
      if(['rientrato','chiuso'].includes(a.stato))attuale+=L.scheda('','Consuntivo di trasporto','Registrazione gestionale: confronto omogeneo preventivo / effettivo',
        L.modulo('tcost',[['trasporto','Trasporto','select',t.numero,[[t.numero,t.numero]]],['vettore','Costo vettore / nolo (€) al netto delle voci separate','num',cost.vettore],['carburante','Carburante separato (€; 0 se assente)','num',cost.carburante],['pedaggi','Pedaggi (€; 0 se assenti)','num',cost.pedaggi],['accessori','Altri costi (€; 0 se assenti)','num',cost.accessori],['motivo','Motivo (obbligatorio per rettifica)','text'],['data','Data consuntivo','date',dd],['ora','Ora HH:MM','text',hh]],[['close',a.consuntivo?'Rettifica consuntivo':'Chiudi consuntivo']])+'<p class="lab-nota">Inserisci gli importi effettivi senza duplicare carburante o pedaggi già inclusi nella fattura del vettore. Nessuna registrazione contabile automatica.</p>');
      attuale+=L.scheda('','Cronologia del viaggio','Eventi registrati in ordine cronologico',L.tabella(['Data / ora','Evento','Località / fermata','Dettagli','Km cumulati'],a.eventi.map(x=>[dt(x.ts),e(x.tipo),e(x.posizione||x.fermata||'—'),e([x.consegna,x.esito,x.motivo,x.minuti?'+'+x.minuti+' min':'',x.totale!=null?eur(x.totale):''].filter(Boolean).join(' · ')||'—'),x.km==null?'—':n0(x.km)]),'Nessun evento effettivo: viaggio non ancora partito.'));
    }
    radice.innerHTML=navMonitor()+'<h2>Transportation Management System (TMS)</h2><p class="lab-nota">Il TMS segue la merce dopo il magazzino. Pianifica le consegne, registra la posizione dichiarata dal conducente, gestisci ritardi e POD, confronta i costi del giro. I trasporti storici senza piano TMS rimangono invariati ('+m.legacy+' non gestiti nel TMS).</p>'+
      '<div class="lab-filtro"><label>Data osservazione <input type="date" id="tms-data" value="'+e(m.orologio.data)+'"></label><label>Ora osservazione <input type="time" id="tms-ora" value="'+e(m.orologio.ora)+'"></label><button class="lab-btn sec" type="button" id="tms-refresh">Aggiorna monitor</button> <span id="tms-errore" role="alert"></span></div>'+
      '<div class="kpi4">'+card(k.pianificati,'giri pianificati')+card(k.inViaggio,'camion in viaggio')+card(k.ritardi,'viaggi con ritardo')+card(k.pod+' / '+k.consegne,'POD / consegne')+card(k.anomalie,'POD anomali')+card(percent(k.otif,k.otifDen),'OTIF su POD con data cliente')+card(eur(k.preventivo),'preventivo dei giri chiusi')+card(eur(k.consuntivo),'consuntivo degli stessi giri')+'</div>'+
      L.scheda('','Monitor viaggi','Ultima posizione dichiarata e prossimo evento stimato',L.tabella(['Trasporto','Targa','Vettore','Stato TMS','Posizione','Fermate chiuse','ETA prossimo evento','Ritardo min','POD','Km prev. / reali','Preventivo','Consuntivo','Scostamento'],m.trasporti.map(r=>[e(r.numero),e(r.targa),e(SP.VETTORI[r.vettore]||r.vettore),e(stato(r.stato)),e(r.posizione),r.fermateChiuse+' / '+r.fermate,dt(r.eta),n0(r.ritardo),r.pod+' / '+r.consegne,n0(r.kmPrev)+' / '+n0(r.kmEff),money(r.preventivo),money(r.consuntivo),money(r.scostamento)]),'Nessun giro TMS salvato.'))+
      L.scheda('','Preallarmi operativi','Condivisi con la Logistics Control Tower',L.tabella(['Livello','Riferimento','Problema','Intervento'],m.avvisi.map(x=>[e(x.livello.toUpperCase()),e(x.rif),e(x.testo),e(x.azione)]),'Nessuna anomalia TMS.'))+
      L.scheda('','Gestione vettori e tariffe','Ipotesi modificabili per vettore e mezzo',L.modulo('tquote',[['vettore','Vettore','select',tv,optV()],['veicolo','Tipo veicolo','select',tm,optM()],['fisso','Quota fissa €','num',tar.fisso],['km','€/km','num',tar.km],['fermata','€/destinatario','num',tar.fermata]],[['tar','Salva tariffa didattica']])+
        L.tabella(['Vettore','Giri','In viaggio','Chiusi','POD','OTIF (datati)','Prev. chiusi','Cons. chiusi','Scostamento'],m.vettori.map(r=>[e(SP.VETTORI[r.vettore]),r.viaggi,r.inViaggio,r.chiusi,r.pod,percent(r.otif,r.otifDen),eur(r.preventivo),eur(r.consuntivo),eur(r.scostamento)])))+
      select+piano+attuale+'<button class="lab-btn sec" type="button" data-monitor-vista="consolidamento">Consolidamento trasporti</button> <button class="lab-btn sec" type="button" data-monitor-vista="tower">Control Tower</button>';
    var scelta=radice.querySelector('#tms-trasporto');if(scelta)scelta.onchange=function(){ds.tmsTransport=this.value;ds.tmsPreview='';rendi();};
    var ref=radice.querySelector('#tms-refresh');if(ref)ref.onclick=function(){try{var q={data:radice.querySelector('#tms-data').value,ora:radice.querySelector('#tms-ora').value};SP.monitorTMS(q);ds.tmsObs=JSON.stringify(q);rendi();}catch(err){radice.querySelector('#tms-errore').textContent=err.message;}};
    function cambiaTariffa(){var v=radice.querySelector('#tquote-vettore').value,k=radice.querySelector('#tquote-veicolo').value,q=SP.tmsTariffa(v,k);['fisso','km','fermata'].forEach(x=>{radice.querySelector('#tquote-'+x).value=String(q[x]).replace('.',',');});}
    ['vettore','veicolo'].forEach(x=>{var el=radice.querySelector('#tquote-'+x);if(el)el.onchange=cambiaTariffa;});
    var pd=radice.querySelector('#tpod-consegna'),es=radice.querySelector('#tpod-riscontro'),qty=radice.querySelector('#tpod-qta');
    if(pd&&es&&qty){var qtaPOD=function(){qty.value=es.value==='rifiutata'?'0':es.value==='parziale'?'':S().consegne.find(c=>c.numero===pd.value).qta;};pd.onchange=qtaPOD;es.onchange=qtaPOD;}
    L.collega(radice,'tquote',{tar:SP.tmsSalvaTariffa},rendi);
    L.collega(radice,'tpl',{sim:function(v){var q=SP.tmsAnteprima(v);ds.tmsPreview=JSON.stringify(q.parametri);rendi();return '<!--info--><p>Giro aggiornato.</p>';},save:function(v){var out=SP.tmsSalvaPiano(Object.assign({},v,{firma:pr&&pr.firma}));ds.tmsPreview='';return out;}},rendi);
    L.collega(radice,'tann',{del:function(v){var out=SP.tmsRimuoviPiano(v);ds.tmsPreview='';return out;}},rendi);
    L.collega(radice,'tevt',{add:SP.tmsRegistraEvento},rendi);L.collega(radice,'tpod',{pod:i=>SP.tmsRegistraPOD({...i,esito:i.riscontro})},rendi);// campo «riscontro»: «esito» si scontrava con il riquadro tpod-esito
    L.collega(radice,'tcost',{close:SP.tmsConsuntivo},rendi);collegaNavMonitor();
  }
  function mostraConsolidamento(){
    var SP=window.SP4,ds=radice.dataset,base=WM.oggi()>W().attivo?WM.oggi():W().attivo,cfg={};
    try{cfg=JSON.parse(ds.consCfg||'{}');}catch(err){cfg={};}
    if(!cfg.data||cfg.data<base)cfg.data=base;
    var m=SP.pianoConsolidamento(cfg),p=m.parametri,k=m.kpi,primo=m.carichi[0],tras=((S().sped||{}).trasporti||[]).filter(t=>t.consolidamento);
    function card(v,l){return '<div><b>'+v+'</b><span>'+l+'</span></div>';}
    function classe(r){return ['Scaduta','Urgente manuale','In scadenza oggi','Con data futura','Senza scadenza'][r.classe]||'—';}
    function num(k,lab){return [k,lab,'num',p[k]];}
    var fields=[['data','Data operativa','date',p.data],['inizio','Dalle HH:MM','text',p.inizio],['fine','Alle HH:MM','text',p.fine],['regione','Corridoio / destinazione','select',p.regione,[['tutte','Tutte le regioni italiane']].concat(SP.REGIONI_IT.map(x=>[x,x]))],['modo','Consolidamento','select',p.modo,[['regione','Stessa regione (anche più clienti)'],['cliente','Solo stesso cliente']]],['vettore','Vettore ipotizzato','select',p.vettore,Object.keys(SP.VETTORI).map(k=>[k,k+' · '+SP.VETTORI[k]])],num('maxCamion','Max nuovi camion'),num('maxFermate','Max destinatari/camion'),num('kmBase','Km andata + ritorno per corridoio'),num('kmExtra','Km aggiuntivi per destinatario oltre il primo'),num('costoFermata','Costo per destinatario (€)')];
    Object.keys(SP.VEICOLI).forEach(v=>{fields.push(num('fisso'+v,v+' · costo fisso viaggio (€)'),num('km'+v,v+' · tariffa €/km'));});
    fields.push(['targa','Targa effettiva del 1° camion (per il rilascio)','text'],['autista','Autista (facoltativo)','text'],['prenota','Conferma anche la baia della prima proposta?','select','no',[['no','No: suggerimento da confermare in Trasporti'],['si','Sì: prenota la baia proposta']]]);
    radice.innerHTML=navMonitor()+'<h2>Consolidamento trasporti e priorità spedizioni</h2><p class="lab-nota">Le consegne sono ordinate per scadenza e urgenza. Entrano nei carichi soltanto consegne interamente prelevate e imballate, con SSCC disponibili e scorta fisica coerente. Il programma prova mezzi alternativi, verifica gli ingombri, l’impilabilità, la portata e gli slot delle baie; non divide le consegne. Destinazioni estere o mancanti richiedono pianificazione manuale.</p>'+
      '<div class="kpi4">'+card(k.camion,'camion proposti')+card(k.consegne,'consegne consolidate nel piano')+card(k.colli,'SSCC nel piano')+card(m.rinvii.length,'consegne da verificare')+card(eur(k.costoSeparato),'costo separato (stesse consegne)')+card(eur(k.costo),'costo consolidato stimato')+card(eur(k.risparmio),k.perc==null?'differenza costi':'risparmio stimato '+n0(k.perc)+'%')+card(n0(k.kmSeparati-k.km),'km risparmiati stimati')+'</div>'+
      L.scheda('','Priorità delle spedizioni','Prima le scadenze già superate, poi le urgenze esplicite e le scadenze del giorno',
        L.modulo('cup',[['consegna','Consegna WMS aperta','select','',[['','— seleziona —']].concat(m.consegne.map(r=>[r.numero,r.numero+' · '+r.nome+' · '+classe(r)]))],['priorita','Livello','select','urgente',[['urgente','Urgente'],['automatica','Automatica (data cliente / priorità picking)']]],['motivo','Motivo dell’urgenza','text']],[['set','Aggiorna priorità']])+
        L.tabella(['Consegna','Cliente / regione','Scadenza cliente','Priorità','Motivo','Stato','SSCC','Trasporto / baia'],m.consegne.map(r=>[e(r.numero),e(r.nome+' · '+(r.regione||'non definita')),r.scadenza?fd(r.scadenza):'—','<b>'+e(classe(r))+'</b>',e(r.motivo||'—'),e(r.stato),r.colli,e([r.trasporto,r.baia].filter(Boolean).join(' · ')||'—')]),'Nessuna consegna WMS aperta.'))+
      L.scheda('','Simula il piano logistico','Parametri economici didattici modificabili',L.modulo('cpl',fields,[['sim','Calcola / aggiorna proposte'],...(primo?[['rel','Rilascia SOLO il primo camion']]:[])])+
        '<p class="lab-nota">Costo = quota fissa + km ipotizzati × tariffa + costo per destinatario. Con «tutte le regioni» si applica lo stesso km base a ogni corridoio; seleziona una regione per impostare la sua distanza. Non è un percorso GPS, né una tariffa reale o una promessa di consegna. L’erogazione del costo è una simulazione, non una registrazione contabile.</p>')+
      L.scheda('','Carichi proposti e saturazione dei mezzi','Ordine di rilascio; le finestre sono stime finché non confermate',L.tabella(['#','Regione','Consegne','Destinatari','Mezzo','SSCC','Peso kg','Pianale','Portata','Baia proposta','Costo','Risparmio'],m.carichi.map(g=>[g.proposta,e(g.regione),e(g.consegne.join(', ')),g.fermate,e(g.veicolo),g.colli,n0(g.kpi.peso),barraK(g.kpi.saturazioneArea),barraK(g.kpi.saturazionePeso),e(g.finestra.baia+' '+g.finestra.inizio+'–'+g.finestra.fine),eur(g.costo),eur(g.risparmio)]),'Nessun carico fattibile.')+
        (primo?'<p><b>Primo camion:</b> '+e(primo.veicolo+' · '+primo.regione)+' · '+n0(primo.km)+' km ipotizzati · '+primo.colli+' colli · '+primo.layout.kpi.posti+' posti a pianale.</p><details><summary>Verifica la disposizione dei colli del primo camion</summary>'+L.tabella(['Posto','Coordinate x/y cm','Ingombro cm','Altezza cm','Peso kg','SSCC'],primo.layout.posti.map(x=>[x.n,x.x+'/'+x.y,x.lung+'×'+x.larg,x.alt,n0(x.peso),e(x.colli.join(', '))]))+'</details>':'')+
        '<p class="lab-nota">Le baie già occupate non sono date per libere; le proposte non si sovrappongono alle prenotazioni. L’ordine delle fermate segue la priorità e non deriva da un calcolo stradale. Il riempimento è una buona euristica, non una certificazione del carico o dei pesi sugli assi.</p>')+
      L.scheda('','Rinvii e azioni','Non si confrontano costi di consegne diverse',L.tabella(['Consegna','Destinazione','Urgenza','Motivo'],m.rinvii.map(r=>[e(r.consegna),e(r.regione||'—'),r.urgente?'Prioritaria':'Ordinaria',e(r.motivo)]),'Nessun rinvio nella selezione.'))+
      L.scheda('','Trasporti già rilasciati','Stime al momento del rilascio, non costi consuntivi',L.tabella(['Trasporto','Targa','Regione','Consegne','Veicolo','Baia','Costo stimato al rilascio','Risparmio stimato','Piano / stato'],tras.slice().reverse().map(t=>[e(t.numero),e(t.targa),e(t.consolidamento.regione),e(t.consegne.join(', ')),e(t.veicolo),e(t.baia&&!t.baia.annullata&&!t.baia.rinuncia?t.baia.codice+' '+t.baia.inizio:'Da confermare'),eur(t.consolidamento.costo),eur(t.consolidamento.risparmio),e(t.partenza?'Partito '+t.partenza:SP.statoPiano(t).codice==='ok'&&t.piano.firma===t.consolidamento.firma?'Piano valido':'Da rivalutare')]),'Nessun trasporto consolidato rilasciato.')+
        '<p>Per arrivo, scansione dei colli e uscita merci vai a <b>Spedizione → Trasporti</b>. Il rilascio crea solo il documento e il piano di carico. Dopo il rilascio ricalcola il piano per gli altri camion.</p><button class="lab-btn sec" type="button" data-monitor-vista="staging">Staging e packing</button> <button class="lab-btn sec" type="button" data-monitor-vista="tower">Control Tower</button>');
    L.collega(radice,'cup',{set:SP.impostaPrioritaSpedizione},rendi);
    L.collega(radice,'cpl',{sim:function(v){var q=SP.pianoConsolidamento(v);ds.consCfg=JSON.stringify(q.parametri);rendi();return '<!--info--><p>Proposte aggiornate.</p>';},rel:function(v){var result=SP.rilasciaConsolidamento(Object.assign({},v,{firma:m.firma}));ds.consCfg=JSON.stringify(m.parametri);return result;}},rendi);collegaNavMonitor();
  }
  function mostraStaging(){
    var m=WM.monitorStaging(),c=m.config,pack=m.packing,opzioni=[['','— seleziona —']].concat(m.consegne.filter(r=>!r.caricati).map(r=>[r.numero,r.numero+' · '+r.mat+' · '+r.stato+' · '+(r.area||'senza area')]));
    function kpi(v,l){return '<div><b>'+v+'</b><span>'+l+'</span></div>';}
    function pressione(a){return a.perc===null?'<b style="color:#b91c1c">Capacità zero</b>':barraK(a.perc);}
    radice.innerHTML=navMonitor()+'<h2>Staging spedizioni e congestione packing</h2><p class="lab-nota">Dopo il picking, la merce aspetta in GI-ZONE: una consegna può essere assegnata a una zona organizzativa S01, S02 o S03. Un posto equivale a un’UdC ancora da imballare o a un SSCC non caricato. I posti impegnati includono le missioni PICK aperte e il fabbisogno stimato di colli, senza sommarli due volte. Il carico SSCC libera spazio, lo scarico lo rioccupa; il 601 resta una registrazione separata.</p>'+
      '<div class="kpi4">'+kpi(m.occupati,'posti occupati')+kpi(m.impegnati,'posti impegnati')+kpi(m.capacita,'capacità complessiva')+kpi(m.senzaArea,'posti senza area')+'</div>'+
      L.scheda('','Configurazione delle zone',c.attiva?'VINCOLI ONDATE ATTIVI':'Modalità facoltativa · nessuna limitazione',L.modulo('stcfg',[['attiva','Staging nel pianificatore','select',c.attiva?'si':'no',[['no','Disattivato'],['si','Attivato']]],['S01','S01 · posti','num',c.S01],['S02','S02 · posti','num',c.S02],['S03','S03 · posti','num',c.S03],['soglia','Soglia di allerta (%)','num',c.soglia],['addettiPack','Addetti packing','num',c.addettiPack],['minPack','Minuti stimati/collo','num',c.minPack],['orePack','Ore turno packing','num',c.orePack]],[['save','Salva configurazione']])+
        '<p class="lab-nota">Capacità zero = zona chiusa a nuove assegnazioni. L’attivazione non sposta merci, non modifica i compiti in corso né obbliga a interrompere l’esercizio. Gli errori operativi fuori piano sono segnalati, non impediscono il normale flusso RF/packing.</p>')+
      L.scheda('','Saturazione per zona','Occupazione attuale e pressione prevista',L.tabella(['Area','Capacità','Occupati','Impegnati','Liberi per nuovi flussi','Saturazione impegnata','Consegne'],m.aree.map(a=>[e(a.codice),a.capacita,a.occupati,a.impegnati,a.liberi,pressione(a),a.consegne]))+
        (c.attiva?L.modulo('starea',[['consegna','Consegna','select','',opzioni],['area','Area','select','',[['','— seleziona —']].concat(m.aree.filter(a=>a.capacita>0).map(a=>[a.codice,a.codice+' · liberi '+a.liberi]))]],[['assign','Assegna / sposta area'],['remove','Rimuovi prenotazione vuota']]):'<p>Attiva lo staging per assegnare le consegne e vincolare le prossime ondate.</p>'))+
      L.scheda('','Packing · coda e capacità turno','Stima operativa sui flussi già avviati / assegnati','<div class="kpi4">'+kpi(pack.pronti,'consegne pronte da imballare')+kpi(pack.colliPronti,'colli nella coda immediata')+kpi(pack.colliPrevisti,'colli in arrivo stimati')+kpi(pack.minuti+' / '+pack.capacita,'minuti/uomo previsti / turno')+'</div><p>Pressione di lavoro: '+barraK(pack.perc)+'</p><p class="lab-nota">Stima al massimo pezzi consentito dall’imballo (EUR salvo proposta ondata). Non è un cronometraggio né una capacità residua effettiva del turno. '+(pack.unknown?'Attenzione: '+pack.unknown+' consegne con stima non disponibile.':'')+'</p>')+
      L.scheda('','Flusso delle singole consegne','Dalla missione PICK al camion',L.tabella(['Consegna','Articolo','Area','Stato','UdC in zona','PICK aperti','SSCC in zona','SSCC caricati','Posti impegnati','Colli da fare (stima)','Camion / baia'],m.consegne.map(r=>[e(r.numero),e(r.mat),e(r.area||'Non assegnata'),e(r.stato),r.udc,r.incoming,r.sscc,r.caricati,r.impegnati,r.colli==null?'—':r.colli,e([r.trasporto,r.baia,r.finestra].filter(Boolean).join(' · ')||'—')]),'Nessuna consegna WMS aperta.'))+
      L.scheda('','Interventi operativi','Preallarmi condivisi con la Logistics Control Tower',L.tabella(['Livello','Riferimento','Criticità','Azione'],m.allarmi.map(a=>[e(a.livello.toUpperCase()),e(a.rif),e(a.testo),e(a.azione)]),'Nessuna criticità di staging attiva.')+'<button class="lab-btn" type="button" data-monitor-vista="ondate">Pianifica nuove ondate</button> <button class="lab-btn sec" type="button" data-monitor-vista="tower">Apri Logistics Control Tower</button>');
    L.collega(radice,'stcfg',{save:WM.salvaConfigStaging},rendi);L.collega(radice,'starea',{assign:WM.assegnaStaging,remove:WM.rimuoviStaging},rendi);collegaNavMonitor();
  }
  function mostraOndate(){
    var ds=radice.dataset,base=WM.oggi()>W().attivo?WM.oggi():W().attivo,cfg={};
    try{cfg=JSON.parse(ds.waveConfig||'{}');}catch(err){cfg={};}
    if(!cfg.data||cfg.data<base)cfg.data=base;
    var m=WM.pianoOndate(cfg),p=m.parametri,prima=m.ondate[0],proposte=m.ondate.flatMap(o=>o.consegne.map(c=>Object.assign({proposta:o.proposta},c))),history=(W().ondateRilasciate||[]).filter(o=>o.pianificata);
    function pct(v){return v==null?'—':n0(v)+'%';}
    function barra(v){return '<b>'+pct(v)+'</b><div style="background:#dbe2ea;border-radius:4px;height:7px;min-width:70px"><div style="background:'+(v>=p.sogliaBaie?'#b45309':'#0f766e')+';height:7px;width:'+Math.min(100,v||0)+'%"></div></div>';}
    radice.innerHTML=navMonitor()+'<p class="lab-nota"><b>Wave Management:</b> simula il turno prima di rilasciare le missioni. Sono ammesse solo consegne già in attesa di ondata, con scorta fisica disponibile o cross-docking idoneo. Il picking usa coppie operatore/carrello compatibili; il packing viene stimato in base alla portata dell’imballo, ai colli e agli addetti. Gli orari sono stime, non assegnazioni o prenotazioni.</p>'+
      '<div class="kpi4"><div><b>'+m.attesa+'</b><span>consegne in attesa</span></div><div><b>'+m.ondate.length+'</b><span>ondate fattibili</span></div><div><b>'+m.rinvii.length+'</b><span>consegne rinviate</span></div><div><b>'+proposte.length+'</b><span>consegne nel piano</span></div></div>'+
      L.scheda('','Pianifica il turno','Simulazione e rilascio selettivo',L.modulo('wav',[['data','Data operativa','date',p.data],['inizio','Dalle HH:MM','text',p.inizio],['fine','Alle HH:MM','text',p.fine],['addettiPick','Coppie picking contemporanee (max 3)','num',p.addettiPick],['addettiPack','Addetti al packing','num',p.addettiPack],['minPack','Minuti stimati per collo','num',p.minPack],['maxConsegne','Massimo consegne per ondata','num',p.maxConsegne],['buffer','Anticipo merce pronta prima baia (min)','num',p.buffer],['sogliaBaie','Soglia di allerta baie (%)','num',p.sogliaBaie],['imballo','Imballo previsto','select',p.imballo,Object.keys(window.SP4.IMBALLI).map(k=>[k,k+' · '+window.SP4.IMBALLI[k].nome])]], [['sim','Simula / aggiorna piano'],...(prima?[['rel','Rilascia SOLO la prima ondata']]:[])])+
      '<p class="lab-nota">Per mettere le nuove consegne in attesa: Innovazione → Ondate → abilita il prelievo a ondate. Il rilascio ricalcola e riserva le UdC della prima proposta; non crea colli, non sposta merci, non assegna mezzi e non registra il 601. Dopo ogni rilascio ricalcola il piano.</p>'+
      '<p class="lab-nota"><b>Arretrato considerato:</b> '+m.backlog.compiti+' compiti aperti e '+m.backlog.colli+' colli da preparare; nuovo lavoro dopo '+e(m.backlog.fineStimata)+(m.backlog.oltreTurno?' (oltre turno)':'')+'. Stima conservativa: il packing di ciascuna ondata parte dopo la fine del relativo picking.</p>')+
      (m.staging?L.scheda('','Capacità staging nel piano','I posti non vengono liberati dalle partenze solo previste',L.tabella(['Zona','Capacità','Occupati','Impegnati ora','Impegnati dopo tutte le proposte'],m.staging.map(a=>[e(a.codice),a.capacita,a.occupati,a.impegnati,a.dopoPiano]))+'<p>Budget packing: '+m.stagingPacking.minuti+' / '+m.stagingPacking.capacita+' minuti/uomo (arretrato + ondate proposte, limite ore configurate nello staging).</p><button class="lab-btn sec" type="button" data-monitor-vista="staging">Gestisci staging e packing</button>'):'')+
      L.scheda('','Agenda picking e packing','Sequenza proposta delle ondate',L.tabella(['Ondata','Consegne','Compiti PICK›','Colli›','Inizio','Fine picking','Fine packing','Minuti lavoro pick›','Minuti lavoro pack›'],m.ondate.map(o=>[o.proposta,e(o.consegne.map(c=>c.numero).join(', ')),o.consegne.reduce((s,c)=>s+c.picks.length,0),o.colli,o.inizio,o.finePick,o.finePack,o.minutiPick,o.minutiPack]),'Nessuna ondata fattibile nella finestra.'))+
      L.scheda('','Consegne incluse','Allocazioni e finestre di spedizione',L.tabella(['Ondata','Consegna','Articolo','Quantità›','Colli stimati›','Staging / posti','Trasporto','Baia / finestra','Termine cliente o baia','Priorità'],proposte.map(c=>[c.proposta,e(c.numero),e(c.mat),n0(c.qta)+' '+e(um(c.mat)),c.colli,c.areaStaging?e(c.areaStaging)+' / '+c.postiStaging:'—',e(c.trasporto||'Da creare'),c.baia?e(c.baia)+' · '+fd(c.dataBaia)+' '+e(c.finestra):'Da prenotare',c.termine?fd(c.termine.slice(0,10))+' '+e(c.termine.slice(11)):'—',c.urgente?'Urgente':'Ordinaria']),'Nessuna consegna inclusa.')+
        L.tabella(['Ondata','Consegna','UdC','Origine','Destinazione','Quantità›','Flusso'],proposte.flatMap(c=>c.picks.map(t=>[c.proposta,e(c.numero),e(t.udc||t.quant),e(t.da),e(t.a),n0(t.qta)+' '+e(um(t.mat)),t.crossDock?'Cross-docking':'Scaffale FIFO'])),'Nessuna UdC proposta.'))+
      L.scheda('','Finestre simulate di picking','Coppie compatibili, non assegnazioni registrate',L.tabella(['Ondata','Consegna','Quanto','Operatore','Carrello','Dalle','Alle'],m.ondate.flatMap(o=>o.slot.map(x=>[o.proposta,e(x.consegna),e(x.quant),e(x.risorsa),e(x.carrello),String(Math.floor(x.da/60)).padStart(2,'0')+':'+String(x.da%60).padStart(2,'0'),String(Math.floor(x.a/60)).padStart(2,'0')+':'+String(x.a%60).padStart(2,'0')])),'Nessuna finestra simulata.'))+
      L.scheda('','Camion e saturazione delle baie','Appuntamenti esistenti: nessuna nuova prenotazione',L.tabella(['Baia','Minuti prenotati›','Saturazione pianificata','Utilizzo al momento osservato','Trasporti presenti'],m.baie.map(b=>[e(b.baia),b.minPrenotati,barra(b.saturazione),pct(b.utilizzo),e(b.inUso.join(', ')||'—')]))+
        L.tabella(['Camion','Baia','Finestra','Fine packing proposta','Consegne da verificare','Esito stimato'],m.camion.map(t=>[e(t.numero),e(t.baia),e(t.finestra),e(t.prontoPrevisto||'—'),e(t.mancanti.join(', ')||'—'),e(t.stato)]),'Nessun camion prenotato nella data.'))+
      L.scheda('','Rinvii e criticità','Azioni prima del rilascio',L.tabella(['Consegna','Materiale','Motivo / azione'],m.rinvii.map(r=>[e(r.consegna),e(r.mat),e(r.motivo)]),'Nessuna consegna rinviata.')+
        L.tabella(['Riferimento','Avviso'],m.avvisi.map(a=>[e(a.rif),e(a.testo)]),'Nessun preallarme.'))+
      L.scheda('','Ondate rilasciate dal pianificatore','Avanzamento reale dei compiti RF',L.tabella(['Ondata','Data','Consegne','Finestra stimata','Colli previsti›','PICK confermati / tot.'],history.slice().reverse().map(o=>[e(o.nome),fd(o.data),e(o.consegne.join(', ')),e(o.inizioPrevisto+'–'+o.finePackingPrevista),o.colliPrevisti,W().compiti.filter(t=>o.compiti.includes(t.numero)&&t.stato==='confermato').length+' / '+o.compiti.length]),'Ancora nessuna ondata rilasciata dal pianificatore.')+'<button type="button" class="lab-btn" data-monitor-vista="risorse">Pianifica operatori e carrelli</button>');
    L.collega(radice,'wav',{sim:function(v){var q=WM.pianoOndate(v);ds.waveConfig=JSON.stringify(q.parametri);rendi();return '<!--info--><p>Simulazione aggiornata.</p>';},rel:function(v){var out=WM.rilasciaOndataPianificata(Object.assign({},v,{firma:m.firma}));ds.waveConfig=JSON.stringify(m.parametri);return out;}},rendi);collegaNavMonitor();
  }
  function mostraPrioritaPicking(){
    var ds=radice.dataset,base=WM.oggi()>W().attivo?WM.oggi():W().attivo,d=ds.prioritaData&&ds.prioritaData>=base?ds.prioritaData:base,m=WM.monitorPrioritaPicking(d),empty=[['','— seleziona —']];
    var opt=empty.concat(m.consegne.map(c=>[c.numero,c.numero+' · '+c.mat+' · '+(c.urgente?'URGENTE':'Automatica')]));
    function qty(c,v){return n0(v)+' '+e(c.um);}
    function termine(v){return v?fd(v.slice(0,10))+' '+v.slice(11):'—';}
    function classe(c){return ['Cross-docking','Picking urgente','Reintegro urgente','Picking ordinario','Messa a posto','Altri'][c]||'—';}
    radice.innerHTML=navMonitor()+'<div class="lab-filtro"><label>Data operativa <input type="date" id="priorita-data" value="'+e(d)+'" min="'+e(base)+'"></label><button type="button" class="lab-btn sec" id="priorita-aggiorna">Aggiorna analisi</button> <span id="priorita-errore" role="alert"></span></div>'+
      '<p class="lab-nota">Le scadenze derivano dalla data richiesta dal cliente o dalla prima prenotazione baia. La scorta libera è quella fisica non riservata: la copertura teorica è attribuita una sola volta, in ordine di priorità. Non è un’assegnazione né una promessa di spedizione.</p>'+
      '<div class="kpi4"><div><b>'+m.consegne.filter(c=>c.urgente).length+'</b><span>consegne urgenti</span></div><div><b>'+m.consegne.filter(c=>c.scoperta>0||c.bloccati.length).length+'</b><span>consegne a rischio</span></div><div><b>'+m.reintegri.filter(r=>r.urgente).length+'</b><span>ubicazioni a rischio esaurimento</span></div><div><b>'+(m.attiva?'ON':'OFF')+'</b><span>priorità dinamica</span></div></div>'+
      '<div class="lab-griglia">'+
      L.scheda('','Priorità dinamica','Facoltativa',L.modulo('pka',[['attiva','Modalità','select',m.attiva?'si':'no',[['no','Disattivata — sequenza standard'],['si','Attiva — scadenze e reintegri urgenti']]]],[['pka','Salva modalità']])+'<p class="lab-nota">Attivandola, le nuove proposte operatore/carrello, la coda RF e la simulazione tragitti considerano queste priorità. Non riassegna compiti già assegnati.</p>')+
      L.scheda('','Urgenza di una consegna','Priorità manuale motivata',L.modulo('pku',[['consegna','Consegna da prelevare','select','',opt],['priorita','Priorità','select','urgente',[['urgente','Urgente'],['automatica','Ripristina automatica']]],['motivo','Motivo urgenza','text']],[['pku','Aggiorna priorità della consegna']]))+'</div>'+
      L.scheda('','Consegne da prelevare','Scadenze, scorta e azioni operative',L.tabella(['Consegna','Materiale','Termine / fonte','Priorità','Da prelevare›','Compiti aperti','Compiti bloccati','Non assegnato›','Copertura teorica›','Scoperto›','Azione'],m.consegne.map(c=>[e(c.numero),e(c.mat),e(termine(c.termine))+' · '+e(c.fonte),'<b style="color:'+(c.urgente?'#b91c1c':'inherit')+'">'+(c.urgente?'URGENTE':'Automatica')+'</b>'+(c.manuale?' · '+e(c.motivo):''),qty(c,Math.max(0,c.qta-c.prelevato)),c.aperti,e(c.bloccati.join(', ')||'—'),qty(c,c.mancante),qty(c,c.coperta),qty(c,c.scoperta),e(c.azione)]),'Nessuna consegna da prelevare.'))+
      L.scheda('','Reintegri critici','Ubicazioni con esaurimento o soglia minima',L.tabella(['Ubicazione','Articolo','Fisica›','Arrivi›','Uscite›','Prevista›','Proposta›','Priorità','Stato'],m.reintegri.map(r=>[e(r.ubic),e(r.mat),qty(r,r.fisica),qty(r,r.arrivi),qty(r,r.uscite),qty(r,r.prevista),qty(r,r.quantita),r.urgente?'<b style="color:#b91c1c">URGENTE</b>':'Ordinaria',e(r.stato)+' · '+e(r.motivo)]),'Nessun reintegro critico.')+'<button type="button" class="lab-btn" data-monitor-vista="reintegro">Apri reintegro picking</button>')+
      L.scheda('','Coda operativa dei compiti',m.attiva?'Ordine dinamico preferenziale (cross-docking preservato)':'Sequenza corrente; attiva la modalità per applicare le priorità',L.tabella(['Compito','Tipo','Articolo','Da','A','Quantità›','Priorità proposta','Termine','Stato'],m.compiti.map(t=>[e(t.numero),e(t.tipo),e(t.mat),e(t.da),e(t.a),n0(t.qta)+' '+e(um(t.mat)),e(classe(t.classe)),e(termine(t.termine)),e(t.stato)]),'Nessun compito aperto.')+'<button type="button" class="lab-btn" data-monitor-vista="risorse">Pianifica operatori e carrelli</button>');
    L.collega(radice,'pka',{pka:WM.configuraPriorita},rendi);L.collega(radice,'pku',{pku:WM.impostaUrgenzaPicking},rendi);collegaNavMonitor();
    var b=radice.querySelector('#priorita-aggiorna');if(b)b.onclick=function(){try{var v=radice.querySelector('#priorita-data').value;if(!v)throw Error('Indica la data operativa.');WM.monitorPrioritaPicking(v);ds.prioritaData=v;rendi();}catch(err){radice.querySelector('#priorita-errore').textContent=err.message;}};
  }
  function mostraReintegro(){
    var ds=radice.dataset,base=WM.oggi()>W().attivo?WM.oggi():W().attivo,d=ds.reintegroData&&ds.reintegroData>=base?ds.reintegroData:base,p=WM.proposteReintegro(d),w=W();
    var empty=[['','— seleziona —']],mats=empty.concat(Object.keys(S().materiali).sort().map(m=>[m,m+' · '+S().materiali[m].nome+' ('+um(m)+')']));
    var bins=empty.concat(Object.keys(w.ubicazioni).filter(b=>['001','002'].includes(w.ubicazioni[b].tipo)&&!w.ubicazioni[b].blocco).sort().map(b=>[b,b+' · '+WM.TIPI[w.ubicazioni[b].tipo].nome+' · '+w.ubicazioni[b].cap+' posti']));
    var rules=empty.concat(p.map(x=>[x.ubic,x.ubic+' · '+x.mat+' · '+x.stato]));
    var proposals=empty.concat(p.filter(x=>x.proposta.length).map(x=>[x.ubic,x.ubic+' · '+x.mat+' · '+n0(x.quantita)+' '+x.um+(x.urgente?' · URGENTE':'')]));
    var missions=w.compiti.filter(t=>t.reintegro);
    function qty(x,v){return n0(v)+' '+e(x.um);}
    radice.innerHTML=navMonitor()+'<div class="lab-filtro"><label>Data operativa <input type="date" id="reintegro-data" value="'+e(d)+'" min="'+e(base)+'"></label><button type="button" class="lab-btn sec" id="reintegro-aggiorna">Aggiorna proposte</button> <span id="reintegro-errore" role="alert"></span></div>'+
      '<p class="lab-nota"><b>Dal magazzino di riserva al picking:</b> definisci minimo e massimo per un articolo in una ubicazione. Sotto o al minimo previsto, il WMS propone UdC intere libere in ordine FIFO compatibile. Le proposte non spostano merce; solo la conferma RF esegue il trasferimento. La giacenza contabile totale non cambia.</p>'+
      '<div class="kpi4"><div><b>'+p.length+'</b><span>regole attive</span></div><div><b>'+p.filter(x=>x.proposta.length).length+'</b><span>reintegri proponibili</span></div><div><b>'+p.filter(x=>['PARZIALE','NON COPERTO','BLOCCATO','ECCEDENZA'].includes(x.stato)).length+'</b><span>criticità</span></div><div><b>'+missions.filter(t=>t.stato==='aperto').length+'</b><span>missioni aperte</span></div></div>'+
      '<div class="lab-griglia">'+
      L.scheda('','Configura ubicazione di picking','Riserva per un solo articolo',L.modulo('wpr',[['ubic','Ubicazione','select','',bins],['mat','Materiale riservato','select','',mats],['minimo','Minimo (unità del materiale)','num'],['massimo','Massimo (unità del materiale)','num']],[['wpr','Salva regola min/max']]))+
      L.scheda('','Crea missioni di reintegro','Ricalcolo e prenotazione delle UdC',L.modulo('wpc',[['ubic','Ubicazione da reintegrare','select','',proposals],['data','Data operativa','date',d]],[['wpc','Crea compiti di reintegro']])+ '<p class="lab-nota">Apri Magazzino → Pistola RF / Compiti per confermare origine, UdC, destinazione e quantità.</p>')+
      L.scheda('','Rimuovi configurazione','Non cancella giacenze o storico',L.modulo('wpe',[['ubic','Regola attiva','select','',rules]],[['wpe','Rimuovi regola']]))+'</div>'+
      L.scheda('','Fabbisogni e disponibilità','Prevista = fisica + arrivi − uscite',L.tabella(['Ubicazione','Articolo','Minimo›','Massimo›','Fisica›','Arrivi›','Uscite›','Prevista›','Posti liberi›','Proposta›','Residuo›','Stato e motivazione'],p.map(x=>[e(x.ubic),e(x.mat),qty(x,x.minimo),qty(x,x.massimo),qty(x,x.fisica),qty(x,x.arrivi),qty(x,x.uscite),qty(x,x.prevista),x.posti,qty(x,x.quantita),qty(x,x.residuo),'<b>'+e(x.stato)+'</b>'+(x.urgente?' · <b style="color:#b91c1c">URGENTE</b>':'')+' · '+e(x.motivo)]),'Nessuna regola configurata.'))+
      L.scheda('','Dettaglio delle UdC consigliate','Dalla riserva alla posizione di picking',L.tabella(['UdC','Articolo','Da','A','Quantità›','Lotto','Data di entrata'],p.flatMap(x=>x.proposta.map(q=>[e(q.udc),e(q.mat),e(q.da),e(q.a),qty(x,q.qta),e(q.lotto||'—'),fd(q.dataEntrata)])),'Nessuna proposta disponibile.'))+
      L.scheda('','Missioni di reintegro','Aperte, confermate, annullate',tabCompiti(missions.slice().reverse(),'Nessuna missione creata.'));
    L.collega(radice,'wpr',{wpr:WM.salvaRegolaReintegro},rendi);
    L.collega(radice,'wpc',{wpc:function(v){var esito=WM.creaReintegro(v);ds.reintegroData=v.data;return esito;}},rendi);
    L.collega(radice,'wpe',{wpe:WM.rimuoviRegolaReintegro},rendi);
    collegaNavMonitor();var button=radice.querySelector('#reintegro-aggiorna');
    if(button)button.onclick=function(){try{var v=radice.querySelector('#reintegro-data').value;if(!v)throw Error('Indica la data operativa.');WM.proposteReintegro(v);ds.reintegroData=v;rendi();}catch(err){radice.querySelector('#reintegro-errore').textContent=err.message;}};
  }
  function mostraYard(){
    var d=dataPiano(),m=WM.monitorYard(d,oraPiano()),v=WM.visiteYard(),att=v.filter(function(x){return ['uscito','annullato'].indexOf(x.stato)<0;}),inb=(S().acquisti||[]).filter(function(o){return o.qta>(o.entrato||0)&&o.categoria!=='L'&&o.categoria!=='R';}),out=((S().sped||{}).trasporti||[]).filter(function(t){return t.baia&&!t.partenza&&!t.baia.annullata&&!t.baia.rinuncia&&!t.baia.arrivo&&!WM.visitaTrasporto(t);});
    function op(xs){return U.lista(xs,etVis,'— seleziona visita —',function(v){return v.id;});}
    var stato=function(x){return x.stato==='in_baia'?'In baia':x.stato==='in_piazzale'?'In attesa':x.stato==='pronto_uscita'?'Pronto gate-out':x.stato==='prenotato'?'Prenotato':x.stato==='uscito'?'Uscito':'Annullato';};
    var filtra=function(s){return att.filter(function(x){return x.stato===s;});};
    radice.innerHTML=navMonitor()+filtroPiano()+'<div class="kpi4"><div><b>'+m.presenti+'</b><span>camion presenti (stato corrente)</span></div><div><b>'+m.attesa+' / '+m.posti.length+'</b><span>posti attesa occupati</span></div><div><b>'+att.filter(function(x){return x.stato==='in_baia';}).length+'</b><span>camion in baia</span></div><div><b>'+att.filter(function(x){return x.stato==='pronto_uscita';}).length+'</b><span>in corsia uscita</span></div></div>'+
      L.scheda('🅿️','Piazzale camion W100','Gate-in → attesa → baia → gate-out','<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px">'+m.posti.map(function(p){return '<div style="border:1px solid #aebac7;padding:12px;border-radius:6px;background:'+(p.visita?'#fff3cd':'transparent')+'"><b>'+p.posto+'</b><p>'+(p.visita?e(p.visita.targa)+' · '+e(p.visita.tipo):'Libero')+'</p></div>';}).join('')+'</div><p class="lab-nota">I sei posti sono aree di attesa; dopo l’attracco il posto torna libero. Il rilascio baia porta il camion nella corsia di uscita.</p>')+
      L.scheda('🚪','Baie ricevimento','Turno 06:00–22:00',L.tabella(['Baia','Visita in servizio','Min prenotati›','Saturazione pianificata','Min occupati›','Utilizzo effettivo'],m.baie.map(function(b){return [e(b.baia),e(b.inUso.join(', ')||'Libera'),b.prenotati,barraK(b.saturazione),b.effettivi,barraK(b.utilizzo)];})))+
      '<div class="lab-griglia">'+
      L.scheda('📅','Prenota ricevimento inbound','Ordine acquisto e DDT atteso',L.modulo('yin',[['ordine','Ordine acquisto','select','',U.lista(inb,function(o){return o.numero+' · '+o.materiale+' · residuo '+n0(o.qta-o.entrato);},'— nessun ordine aperto —')],['qta','Quantità attesa','num'],['ddt','Numero DDT atteso','text'],['targa','Targa simulata','text'],['baia','Baia ricevimento','select','R01',Object.keys(WM.BAIE_GR)],['data','Giorno','date',d],['inizio','Dalle HH:MM','text','08:00'],['fine','Alle HH:MM','text','09:00']],[['yin','Prenota ricevimento']]))+
      L.scheda('🚛','Registra visita outbound','Collega trasporto e appuntamento già prenotati',L.modulo('yout',[['trasporto','Trasporto prenotato','select','',U.lista(out,function(t){return t.numero+' · '+t.targa+' · '+t.baia.codice+' '+t.baia.inizio;},'— nessuno —')]], [['yout','Crea visita outbound']]))+
      L.scheda('🛂','Registra ingresso al gate','Check targa e posto libero',L.modulo('ygi',[['visita','Visita prenotata','select','',op(filtra('prenotato'))],['targa','Targa rilevata','text'],['data','Giorno','date',d],['ora','Ora effettiva HH:MM','text','07:45']],[['ygi','Gate-in']]))+
      L.scheda('🚪','Chiama camion alla baia','Inbound o outbound',L.modulo('ydk',[['visita','Visita in attesa','select','',op(filtra('in_piazzale'))],['data','Giorno','date',d],['ora','Ora effettiva HH:MM','text','08:00']],[['ydk','Registra attracco']])+'<p class="lab-nota">Per inbound registra poi la MIGO 101 in Acquisti (visita, DDT, quantità, ora). Per outbound usa Spedizione → Carico e partenza.</p>')+
      L.scheda('↩️','Libera baia inbound','Dopo il ricevimento MIGO',L.modulo('ylb',[['visita','Visita inbound in baia','select','',op(filtra('in_baia').filter(function(v){return v.tipo==='IN';}))],['motivo','Motivo se quantità non completa','text'],['data','Giorno','date',d],['ora','Ora effettiva HH:MM','text','09:00']],[['ylb','Libera baia']]))+
      L.scheda('🏁','Uscita dal gate','Camion pronto in corsia uscita',L.modulo('ygo',[['visita','Visita','select','',op(att.filter(function(x){return ['pronto_uscita','in_piazzale'].indexOf(x.stato)>=0;}))],['motivo','Motivo se esce senza servizio','text'],['data','Giorno','date',d],['ora','Ora uscita HH:MM','text','09:10']],[['ygo','Gate-out']]))+
      L.scheda('🗑️','Annulla visita prenotata','Solo prima dell’ingresso',L.modulo('yan',[['visita','Visita','select','',op(filtra('prenotato'))],['motivo','Motivo','text']],[['yan','Annulla visita']]))+'</div>'+
      L.scheda('📋','Visite e tracciabilità','Cronologia camion',L.tabella(['Visita','Flusso','Doc.','Targa','Stato','Posto','Baia / finestra','Arrivo','Attesa min›','Permanenza min›','Ricevuto›','Doc. MIGO'],m.visite.map(function(v){return [e(v.id),v.tipo,e(v.doc),e(v.targa),stato(v),e(v.posto),e(v.baia)+' · '+fd(v.data)+' '+v.inizio+'–'+v.fine,e(dataOra(v.arrivo)),v.attesa==null?'—':v.attesa,v.permanenza==null?'—':v.permanenza,v.tipo==='IN'?n0(v.ricevuto)+' / '+n0(v.qta):'—',v.entrate.map(function(x){return e(x.doc);}).join(', ')];}),'Nessuna visita.')+L.tabella(['Visita','Evento','Data / ora','Dettaglio'],v.flatMap(function(x){return x.eventi.map(function(y){return [e(x.id),e(y.tipo),e(dataOra(y.ts)),e(y.doc||y.posto||y.motivo||'')];});}),'Nessun evento.'));
    L.collega(radice,'yin',{yin:WM.prenotaInbound},rendi);L.collega(radice,'yout',{yout:WM.registraOutbound},rendi);L.collega(radice,'ygi',{ygi:WM.ingressoYard},rendi);
    L.collega(radice,'ydk',{ydk:function(i){var v=WM.visiteYard().find(function(v){return v.id===i.visita;});if(!v)throw Error('Scegli una visita.');return v.tipo==='IN'?WM.attraccaInbound(i):window.SP4.arrivoBaia({trasporto:v.doc,data:i.data,ora:i.ora});}},rendi);
    L.collega(radice,'ylb',{ylb:WM.liberaInbound},rendi);L.collega(radice,'ygo',{ygo:WM.uscitaYard},rendi);L.collega(radice,'yan',{yan:WM.annullaVisita},rendi);collegaNavMonitor();legaFiltro();
  }
  function sopModeLink(pro){var q=new URLSearchParams(location.search);q.set('vista','sop');if(pro)q.set('modalita','professionale');else q.delete('modalita');return '<p><a class="lab-btn sec" href="?'+e(q.toString())+'">'+(pro?'Apri S&OP professionale':'Torna a S&OP didattico')+'</a></p>';}
  function mostraSopPro(){
    var ds=radice.dataset,params={};try{params=JSON.parse(ds.sopParams||'{}');}catch(x){}
    var r,reset='';try{r=WM.sopProReport(params);}catch(x){r=WM.sopProReport({});ds.sopParams='{}';reset='<p class="lab-esito ko">'+e(x.message)+' · Parametri ripristinati.</p>';}
    var p=r.parametri,base=WM.sopProReport({...p,scenario:100,promo:100}),items=Object.keys(r.modelli),mat=items.includes(ds.sopMat)?ds.sopMat:items[0],m=r.modelli[mat],versions=WM.sopProVersions(),v=versions.find(x=>x.id===ds.sopVersion)||versions.at(-1),acc=v?WM.sopProAccuracy(v.id):null;
    var labels={auto:'Automatico (backtest)',media3:'Media mobile 3 mesi',esponenziale:'Livellamento esponenziale',trend:'Trend lineare',stagionale:'Stagionale (24 mesi)'};
    var fmt=x=>x==null?'—':Number(x).toLocaleString('it-IT',{maximumFractionDigits:2}),pct=x=>x==null?'—':fmt(x)+'%',money=x=>x==null?'—':eur(x),yn=[['no','No'],['si','Sì']],opt=[['','— nessuno —'],...items.map(x=>[x,x+' · '+r.modelli[x].nome])],centers=[['','— nessuno —'],...Object.keys(r.periodi[0].centri).map(x=>[x,x])];
    var k=(x,l)=>'<div><b>'+x+'</b><span>'+l+'</span></div>',metrics=x=>[x.n,fmt(x.mae),fmt(x.rmse),pct(x.wape),pct(x.mape),fmt(x.bias)],comparison=(x,name)=>[name,pct(x.firmServizio),money(x.arretratoValore),money(x.valoreAcquisti),money(x.capitaleMedio),money(x.capitaleFinale),x.bottleneck];
    var form=L.modulo('soprun',[['mesi','Mesi futuri completi','num',p.mesi],['metodo','Metodo previsionale','select',p.metodo,Object.entries(labels)],['alpha','Alpha (0,05–1)','num',p.alpha],['scenario','Domanda commerciale %','num',p.scenario],['prodotto','Articolo in promozione','select',p.prodotto,opt],['promoMese','Mese promozione','select',p.promoMese,[['','— nessuno —'],...r.periodi.map(b=>[b.mese,b.mese])]],['promo','Domanda promozionale aggiuntiva % (100 = invariata)','num',p.promo],['ore','Ore lorde/giorno per centro','num',p.ore],['eff','Efficienza %','num',p.eff],['centro','Centro con turno aggiuntivo','select',p.centro,centers],['extra','Ore aggiuntive/giorno','num',p.extra],['sabato','Lavorare sabato','select',p.sabato,yn],['acquisti','Simulare nuovi arrivi da acquisti','select',p.acquisti,yn]],[['run','Calcola scenario S&OP']]);
    var historical=m?m.storico.slice(-24).map(x=>({mese:x.mese,qta:x.qta,kind:'Consuntivo'})).concat(m.righe.slice(1).map(x=>({mese:x.mese,qta:x.forecast,kind:'Forecast'}))):[];
    var max=Math.max(1,...historical.map(x=>x.qta||0)),bars=historical.length?'<div style="overflow:auto"><div style="display:flex;align-items:flex-end;gap:6px;min-width:'+Math.max(520,historical.length*36)+'px;height:176px;padding:8px 0">'+historical.map(x=>'<div style="flex:1;text-align:center;min-width:28px"><div style="font-size:10px">'+fmt(x.qta)+'</div><div style="margin:auto;width:80%;height:'+Math.max(2,(x.qta||0)/max*124)+'px;background:'+(x.qta==null?'#dce4ec':x.kind==='Consuntivo'?'#55758f':'#138678')+'" title="'+e(x.kind+' '+x.mese+': '+fmt(x.qta))+'"></div><small>'+e(x.mese.slice(2))+'</small></div>').join('')+'</div></div><p>■ Consuntivo 601 netto · <span style="color:#138678">■ Forecast</span> · grigio chiaro = non stimabile</p>':'';
    var versionOpts=versions.map(x=>[x.id,x.id+' · '+x.nome+' ('+x.stato+')']),drafts=versions.filter(x=>x.stato==='bozza').map(x=>[x.id,x.id+' · '+x.nome]);
    radice.innerHTML=navMonitor()+sopModeLink(false)+L.scheda('','Demand Planning · Sales & Operations Planning','Ferro & Transenne · scenario mensile integrato · '+fd(p.data),
      '<p class="lab-nota">Virgilio: la domanda commerciale non è ancora una promessa al cliente. Prima prevedi, poi verifica materiali e ore produttive; approva solo un compromesso motivato. Nessun movimento, ordine o scrittura nasce da questo cockpit.</p>'+reset+form+
      '<div class="kpi4">'+k(pct(r.kpi.firmServizio),'Ordini cliente coperti entro il mese')+k(money(r.kpi.arretratoValore),'Domanda residua finale a standard')+k(money(r.kpi.valoreAcquisti),'Nuovi acquisti proposti a standard')+k(money(r.kpi.capitaleFinale),'Stock finale W100 a standard')+k(r.kpi.bottleneck,'Centri/mese oltre capacità')+k(r.avvisi.filter(a=>a.livello==='critica').length,'Criticità da risolvere')+'</div>')+
      L.scheda('','Confronto scenari commerciali','Stesso orizzonte, materiali e capacità; base senza incremento commerciale',
        L.tabella(['Scenario','Servizio ordini','Arretrato finale €','Acquisti proposti €','Capitale medio €','Capitale finale €','Sovraccarichi'],[comparison(base.kpi,'Base · 100%'),comparison(r.kpi,'Scenario · '+fmt(p.scenario)+'%')])+
        '<p class="lab-nota">Servizio = unità degli ordini cliente coperte entro il mese richiesto, non OTIF giornaliero. Il capitale medio è la media delle fotografie a fine mese. I valori sono a costo standard, non flussi di cassa.</p>')+
      L.scheda('','Demand Planning · previsioni ed errori','Serie delle spedizioni effettive 601 al netto di 602 associati; i resi non cancellano la domanda',
        '<div class="lab-filtro"><label>Articolo vendibile <select id="sop-mat">'+items.map(x=>'<option value="'+e(x)+'" '+(x===mat?'selected':'')+'>'+e(x+' · '+r.modelli[x].nome)+'</option>').join('')+'</select></label></div>'+
        (m?'<p><b>Metodo selezionato:</b> '+e(labels[m.modello.scelto]||'Non stimabile')+' · '+m.storico.length+' mesi completi.</p>'+(m.modello.nota?'<p class="lab-esito ko">'+e(m.modello.nota)+'</p>':'')+bars+
        L.tabella(['Mese','Forecast base','Forecast scenario','Spedito già nel mese','Previsione residua','Ordini aperti','Domanda da pianificare'],m.righe.map(x=>[e(x.mese),fmt(x.base),fmt(x.forecast),fmt(x.consuntivoCorrente),fmt(x.residuo),fmt(x.firm),fmt(x.domanda)]))+
        '<p>La domanda del mese è il maggiore fra forecast residuo e ordini aperti: non li sommiamo due volte.</p>'+
        '<h3>Backtest rolling-origin</h3>'+L.tabella(['Metodo','In gara auto?','Mesi','MAE','RMSE','WAPE','MAPE','Bias (F−A)'],Object.entries(m.modello.tests).map(([name,x])=>[e(labels[name]),x.comparabile?'Sì':'No',...metrics(x)]))+
        '<p class="lab-nota">MAE: errore assoluto medio · RMSE: penalizza errori grandi · WAPE: somma errori assoluti / totale effettivo · MAPE: media errori percentuali solo mesi con vendita positiva · Bias positivo: sovrastima. Nessun mese di verifica viene usato come storico di addestramento. L’auto confronta gli stessi mesi (almeno 3).</p>'+
        '<details><summary>Dettaglio previsioni di verifica e stagionalità</summary>'+L.tabella(['Mese','Previsto','Effettivo','Errore'],(m.modello.tests[m.modello.scelto]?.righe||[]).map(x=>[e(x.mese),fmt(x.forecast),fmt(x.actual),fmt(x.forecast-x.actual)]),'Nessuna verifica disponibile.')+
        L.tabella(['Mese dell’anno','Indice stagionale (1 = media)'],m.fattoriStagionali.map(x=>[e(x.mese),fmt(x.fattore)]),'Servono due anni completi con domanda positiva.')+'</details>':'Nessun articolo vendibile.')+
        '<p class="lab-nota">Le spedizioni sono un indicatore della domanda osservabile: non misurano vendite perse o vincoli già subiti. Il mese corrente non entra nella stima; il suo forecast intero viene ridotto delle spedizioni già registrate. La stagionalità richiede almeno 24 mesi completi. Le promozioni sono ipotesi, non ordini.</p>')+
      L.scheda('','Piano integrato acquisti e produzione','Magazzino, ordini aperti, componenti, output e fabbisogni per mese',
        L.tabella(['Mese','Articolo','Stock iniz.','Arrivi certi/stim.','Arrivi simulati','Scaduti','Ordini aperti','Domanda totale','Fabb. componenti','Consumo comp.','Produzione nuova','Produzione PP','Arretrato cliente/forecast','Arretrato conto lavoro','Stock finale'],r.periodi.flatMap(b=>Object.values(b.righe).filter(x=>x.iniziale||x.arrivi||x.arriviSimulati||x.domanda||x.fabbisognoDipendente||x.produzioneNuova||x.produzioneEsistente||x.arretrato||x.scaduti||x.stockFinale).map(x=>[e(b.mese),e(x.mat+' · '+um(x.mat)),fmt(x.iniziale),fmt(x.arrivi),fmt(x.arriviSimulati),fmt(x.scaduti),fmt(x.firm),fmt(x.domanda),fmt(x.fabbisognoDipendente),fmt(x.consumoDipendente),fmt(x.produzioneNuova),fmt(x.produzioneEsistente),fmt(x.arretrato),fmt(x.arretratoDipendente),fmt(x.stockFinale)])),'Nessun fabbisogno o stock nel periodo.')+
        '<h3>Proposte acquisti · lead time e calendario</h3>'+L.tabella(['Materiale','Quantità','Rilascio ipotetico','Arrivo stimato','Lead gg','Fonte lead','Valore','Motivo / condizione'],r.periodi.flatMap(b=>b.acquisti.map(x=>[e(x.mat),fmt(x.qta)+' '+e(um(x.mat)),fd(x.rilascio),fd(x.arrivo),x.lead,e(x.fonte),money(x.valore),e(x.motivo+(x.simulato?' · simulato':' · non accreditato')+(x.condizionato?' · QM/FEFO da verificare':''))])),'Nessun nuovo acquisto proposto.')+
        '<h3>Lanci PP e ordini esistenti</h3>'+L.tabella(['Mese','Materiale','Riferimento','Richiesti','Utilizzabili','Componente','Fabbisogno lordo','Consumato','Condizione'],r.periodi.flatMap(b=>b.produzione.map(x=>[e(b.mese),e(x.mat),e(x.rif),fmt(x.richiesta),fmt(x.fattibile),e(x.componente),fmt(x.fabbisogno),fmt(x.consumato),e(x.motivo+(x.condizionato?' · QM/FEFO':''))])),'Nessun lancio necessario.')+
        '<details><summary>Arrivi non accreditati e scorte escluse dal pool</summary>'+L.tabella(['Materiale','Rif. / UdC','Qta','Motivo'],Object.entries(r.arriviIncerto).flatMap(([mat,xs])=>xs.map(x=>[e(mat),e(x.rif),fmt(x.qta),e(x.motivo)])).concat(Object.entries(r.stock).flatMap(([mat,x])=>x.esclusi.map(q=>[e(mat),e(q.udc||q.lotto||'—'),fmt(q.qta),e(q.motivo)]))),'Nessuna esclusione.')+'</details>')+
      L.scheda('','Rough-cut capacity planning','Capacità mensile per centro · non è una schedulazione giornaliera',
        L.tabella(['Mese','Giorni lavorativi','Centro','Capacità netta h','Carico richiesto h','Assegnato h','Saturazione richiesta','Sovraccarico h'],r.periodi.flatMap(b=>Object.values(b.centri).map(x=>[e(b.mese),b.lavorativi,e(x.centro),fmt(x.capacita),fmt(x.richieste),fmt(x.allocate),x.saturazione==null?'Capacità zero':barraK(x.saturazione),fmt(x.overload)])))+
        '<p class="lab-nota">Lunedì–venerdì (sabato opzionale), senza festività o manutenzioni specifiche. Capacità = giorni × ore × efficienza, al netto delle conferme odierne. I carichi richiesti includono ripianificazioni; le ore assegnate non superano la capacità. Si assume un unico centro per fase e sequenza mensile semplificata; gli arrivi conformi entro fine mese possono coprire lo stesso mese. Non è ATP giornaliero, piano a capacità finita di dettaglio o MRP operativo.</p>'+
        L.tabella(['Livello','Mese','Materiale/centro','Criticità'],r.avvisi.map(x=>[e(x.livello),e(x.mese),e(x.mat),e(x.testo)]),'Nessuna criticità nello scenario.')+
        '<button type="button" class="lab-btn sec" data-monitor-vista="tower">Logistics Control Tower</button> <button type="button" class="lab-btn sec" data-monitor-vista="inventory">Inventory Optimization</button>')+
      L.scheda('','S&OP review · versioni e decisioni','Responsabilità commerciale e industriale: salva, motiva e approva il piano',
        L.modulo('sopsave',[['nome','Nome scenario','text',''],['nota','Motivazione commerciale / produttiva','text','']],[['save','Salva bozza congelata']])+
        L.tabella(['Versione','Data','Scenario','Stato','Criticità','Motivazione'],versions.map(x=>[e(x.id),fd(x.data),e(x.nome),e(x.stato),x.criticita.length,e(x.nota)+(x.approvazione?'<p>Approvazione: '+e(x.approvazione.nota)+'</p>':'')]),'Nessuna versione salvata.')+
        (drafts.length?L.modulo('sopapprove',[['versione','Versione da approvare','select',drafts.at(-1)[0],drafts],['nota','Decisione e compromessi','text',''],['accetta','Accetto esplicitamente le criticità residue','select','no',yn],['conferma','Confermo approvazione (solo scenario)','select','no',yn]],[['approve','Approva piano']]):'')+
        (v?'<div class="lab-filtro"><label>Forecast congelato per verifica <select id="sop-version">'+versionOpts.map(x=>'<option value="'+e(x[0])+'" '+(v.id===x[0]?'selected':'')+'>'+e(x[1])+'</option>').join('')+'</select></label></div>'+
        '<p>Versione '+e(v.id)+' · '+e(v.stato)+' · vengono valutati solo i mesi futuri completi già conclusi.</p>'+
        L.tabella(['Articolo','Mesi','MAE','RMSE','WAPE','MAPE','Bias'],acc.materiali.map(x=>[e(x.mat),...metrics(x)]),'Attendi la conclusione di almeno un mese previsto; nessun errore consuntivabile oggi.')+
        L.tabella(['Articolo','Mese','Forecast congelato','Effettivo','Errore'],acc.righe.map(x=>[e(x.mat),e(x.mese),fmt(x.forecast),fmt(x.actual),fmt(x.forecast-x.actual)]),'Nessun mese chiuso.'):'')+
        '<p class="lab-nota">L’approvazione sostituisce la precedente versione approvata; non genera RDA, ODA, PP o movimenti. Se intervengono nuove registrazioni, ricalcola. Il piano approvato alimenta gli avvisi della Control Tower.</p>')+
      L.scheda('','Missione operativa · S&OP','Sei responsabile della pianificazione della Ferro & Transenne',
        '<p>Simula domanda 150%, poi aggiungi un turno al centro più saturo. Confronta acquisti, ritardi e servizio. Indica il numero di sovraccarichi centro/mese e motiva se approvare o rinviare.</p>'+L.modulo('sopquiz',[['over','Sovraccarichi dello scenario corrente','num',''],['decisione','Decisione','select','',[['','— scegli —'],['approva','Approva con condizioni'],['rivedi','Rivedi piano']]],['motivo','Motivazione (capacità, disponibilità e servizio)','text','']],[['check','Verifica ragionamento']]));
    collegaNavMonitor();
    var sel=radice.querySelector('#sop-mat');if(sel)sel.onchange=()=>{ds.sopMat=sel.value;rendi();};
    var ver=radice.querySelector('#sop-version');if(ver)ver.onchange=()=>{ds.sopVersion=ver.value;rendi();};
    L.collega(radice,'soprun',{run:i=>{var next=WM.sopProReport(i);ds.sopParams=JSON.stringify(next.parametri);return '<p>Scenario ricalcolato, nessun documento creato.</p>';}},rendi);
    L.collega(radice,'sopsave',{save:i=>WM.sopProSave({...p,...i})},rendi);
    L.collega(radice,'sopapprove',{approve:WM.sopProApprove},rendi);
    L.collega(radice,'sopquiz',{check:i=>{if(!String(i.over||'').trim()||!/^\d+$/.test(String(i.over).trim())||!i.decisione||String(i.motivo||'').trim().length<15)throw Error('Indica il numero e motiva la decisione.');return '<!--info--><p>Virgilio: '+(Number(i.over)===r.kpi.bottleneck?'✓ Numero corretto.':'Rivedi la capacità: il totale è '+r.kpi.bottleneck+'.')+' '+(r.kpi.bottleneck&&i.decisione==='approva'?'Attenzione: esistono sovraccarichi; spiega quali azioni correttive adotteresti.':'Confronta anche gli arretrati e i nuovi acquisti.')+'</p>';}},null);
  }
  function mostraSop(){
    var ds=radice.dataset,mission=WM.sopMission(),draft=mission?.draft||mission?.last||{},dp=draft.params||{},
      params={source:ds.sopSource||dp.source||'demo',method:ds.sopMethod||dp.method||'auto',growth:ds.sopGrowth??dp.growth??100,promo:ds.sopPromo??dp.promo??0,promoMonth:ds.sopPromoMonth??dp.promoMonth??3,hours:ds.sopHours??dp.hours??8,delay:ds.sopDelay??dp.delay??0};
    var standalone=new URLSearchParams(location.search).get('vista')==='sop',nav=standalone?'':navMonitor(),r,base;
    if(!WM.attivo())params.source='demo';
    try{r=WM.sopReport(params);base=WM.sopReport({...params,growth:100,promo:0,hours:8,delay:0});}
    catch(err){radice.innerHTML=nav+'<div role="alert" class="lab-esito ko">Impossibile calcolare lo scenario: '+e(err.message)+'. Il lavoro salvato non è stato modificato.</div><button type="button" class="lab-btn" id="sop-retry">Riapri lo scenario didattico</button>';var retry=radice.querySelector('#sop-retry');if(retry)retry.onclick=function(){Object.assign(ds,{sopSource:'demo',sopMethod:'auto',sopGrowth:'100',sopPromo:'0',sopPromoMonth:'3',sopHours:'8',sopDelay:'0'});rendi();};collegaNavMonitor();return;}
    var products=r.materials.filter(x=>['FERT','HAWA'].includes(x.tipo)),mat=products.find(x=>x.mat===(ds.sopMat||draft.mat))||products[0];
    if(!mat){radice.innerHTML=nav+(WM.attivo()?sopModeLink(true):'')+'<p class="lab-esito ko">Nessun prodotto finito nell’anagrafica.</p><button type="button" class="lab-btn" id="sop-no-prod">Apri scenario didattico</button>';var b=radice.querySelector('#sop-no-prod');if(b)b.onclick=function(){ds.sopSource='demo';rendi();};collegaNavMonitor();return;}
    var model=r.models[mat.mat],rows=r.months.map(b=>b.rows.find(x=>x.mat===mat.mat)),baseRows=base.months.map(b=>b.rows.find(x=>x.mat===mat.mat)),fmt=n=>n==null?'—':Number(n).toLocaleString('it-IT',{maximumFractionDigits:2}),val=n=>fmt(n)+' €',methods={auto:'Automatico (backtest)',media:'Media mobile 3 mesi',trend:'Regressione lineare',stagionale:'Stagionale (stesso mese anno prima)',firm:'Solo fabbisogni documentati'},total=xs=>xs.reduce((a,x)=>a+x.commercial,0);
    function kpi(v,label){return '<div><b>'+v+'</b><span>'+label+'</span></div>';}
    function options(xs,current){return xs.map(x=>'<option value="'+e(x[0])+'" '+(String(current)===String(x[0])?'selected':'')+'>'+e(x[1])+'</option>').join('');}
    function number(id,label,n,min,max){return '<label>'+label+' <input id="sop-'+id+'" type="number" min="'+min+'" max="'+max+'" step="any" value="'+e(n)+'"></label>';}
    function select(id,label,opts,current){return '<label>'+label+' <select id="sop-'+id+'">'+options(opts,current)+'</select></label>';}
    function bars(){var mx=Math.max(1,...rows.map(x=>x.commercial),...baseRows.map(x=>x.commercial));return '<div style="overflow:auto"><div style="display:flex;align-items:flex-end;gap:6px;min-width:520px;height:176px;border-bottom:1px solid #9db0c0;padding:0 6px">'+rows.map((x,j)=>'<div style="flex:1;text-align:center"><div style="height:130px;display:flex;align-items:flex-end;justify-content:center;gap:3px"><div style="width:38%;height:'+baseRows[j].commercial/mx*125+'px;background:#8194aa" title="Base '+fmt(baseRows[j].commercial)+'"></div><div style="width:38%;height:'+x.commercial/mx*125+'px;background:#127c72" title="Scenario '+fmt(x.commercial)+'"></div></div><small>'+e(r.months[j].mese.slice(5))+'</small></div>').join('')+'</div></div><p><span style="color:#536b85">■ Base</span> &nbsp; <span style="color:#127c72">■ Scenario</span> · '+e(mat.um)+' · scala comune 0–'+fmt(mx)+'</p>';}
    var saved=mission?.last,report=saved?'<h3>Relazione ultimo tentativo · '+e(saved.date)+'</h3><p>Fonte: '+e(saved.params.source)+' · '+e(saved.mat)+' · metodo: '+e(methods[saved.method]||saved.params.method)+' · tentativi: '+mission.attempts+' · punteggio: '+fmt(saved.score)+'/100 (3 quesiti a pari peso; motivazione da valutare dal docente)</p><p>Domanda annua: '+fmt(saved.qty)+' (attesa '+fmt(saved.expected.qty)+') · mesi sovraccarichi: '+saved.over+' (attesi '+saved.expected.over+') · scelta: '+e(saved.decision)+'</p><p><b>Motivazione:</b> '+e(saved.note)+'</p><p>Esito: '+saved.checks.map((x,j)=>'Q'+(j+1)+' '+(x?'corretto':'da rivedere')).join(' · ')+'</p><p><b>Scenario salvato:</b> domanda '+fmt(saved.params.growth)+'%, promozione '+fmt(saved.params.promo)+'% al mese '+fmt(saved.params.promoMonth)+', capacità '+fmt(saved.params.hours)+' h/giorno, ritardo ODA '+fmt(saved.params.delay)+' gg.</p><p>WAPE '+fmt(saved.wape)+'% · Bias '+fmt(saved.bias)+' · Acquisti stimati '+val(saved.totals.buyValue)+' · sovraccarico '+fmt(saved.totals.overHours)+' h · stock finale teorico '+val(saved.totals.stockValue)+'.</p><p>Proposte condizionate: nessun ordine è stato registrato.</p>':'<p>Nessun tentativo salvato.</p>';
    radice.innerHTML=nav+(WM.attivo()?sopModeLink(true):'')+L.scheda('📅','Demand Planning e S&OP','Previsioni, acquisti e produzione · orizzonte 12 mesi',
      '<p><b>Missione S&amp;OP: '+(saved?'ultimo tentativo '+fmt(saved.score)+'/100':draft.params?'scenario salvato, quiz da completare':'da iniziare · nessun tentativo')+'</b>. Questa missione è indipendente dalla consegna dell’esercizio ERP.</p>'+(!WM.attivo()?'<p class="lab-nota">Puoi svolgere tutto lo scenario didattico senza attivare W100; i dati ERP richiedono il WMS attivo.</p>':'')+'<p class="lab-nota"><b>Virgilio:</b> il piano commerciale non è una promessa di consegna. Prima calcola la domanda, poi confronta scorte, fabbisogni, acquisti e capacità dei centri. Esegui lo scenario didattico e poi prova sui tuoi dati ERP. Nessun movimento o ordine viene creato.</p>'+
      '<div class="lab-filtro">'+select('source','Fonte',[['demo','Ferro & Transenne · scenario didattico 36 mesi']].concat(WM.attivo()?[['erp','Dati ERP della tua esercitazione']]:[]),params.source)+select('mat','Prodotto',products.map(x=>[x.mat,x.mat+' · '+x.nome]),mat.mat)+select('method','Metodo',Object.keys(methods).filter(x=>x!=='firm').map(x=>[x,methods[x]]),params.method)+number('growth','Domanda (%)',params.growth,0,300)+number('promo','Incremento promozione (%)',params.promo,0,200)+number('promoMonth','Mese promozione (1–12)',params.promoMonth,1,12)+number('hours','Ore per centro / giorno lun-ven',params.hours,0,16)+number('delay','Ritardo ODA (gg)',params.delay,0,90)+'<button type="button" class="lab-btn" id="sop-run">Calcola / salva scenario</button><button type="button" class="lab-btn sec" id="sop-base">Ripristina scenario</button></div><div id="sop-error"></div>'+
      '<p><b>Fonte:</b> '+(params.source==='demo'?'Dati inventati per l’esercizio, completamente separati dallo storico ERP.':'Spedizioni 601 nette di 602 abbinati; la domanda inespressa o persa per sottoscorta non è osservabile.')+' Fotografia: '+fd(r.date)+'.</p>'+
      '<div class="kpi4">'+kpi(fmt(total(rows))+' '+e(mat.um),'Domanda 12 mesi · '+e(mat.mat))+kpi(val(r.totals.buyValue),'Acquisti proposti a standard')+kpi(fmt(r.totals.overHours)+' h','Sovraccarico complessivo')+kpi(r.totals.overMonths+' / 12','Mesi sovraccarichi')+kpi(r.totals.late,'Proposte acquisto da anticipare')+kpi(val(r.totals.stockValue),'Stock finale teorico a standard')+'</div>'+
      '<p class="lab-nota">Il saldo teorico include tutte le proposte di produzione/acquisto come se fossero eseguite nel mese. Non è un piano fattibile a capacità finita. Verifica prima ore, date, conformità e disponibilità. Un acquisto con lancio anteriore a oggi richiede ripianificazione.</p>')+
      L.scheda('📊','Demand Planning · '+e(mat.mat),'Storico mensile, stagionalità e accuratezza',
      '<p>Metodo selezionato: <b>'+e(methods[model.method])+'</b> · '+model.history.length+' mesi completi. Auto: migliore WAPE su massimo sei mesi di verifica a previsioni rolling un passo avanti (a parità, MAE). Non è accuratezza futura a 12 mesi.</p>'+
      (model.method==='firm'?'<div class="lab-esito ko">Storico insufficiente o metodo non stimabile: si considerano solo ordini documentati. Servono almeno 6 mesi completi con domanda positiva in almeno un mese; stagionalità almeno 24 mesi.</div>':'')+
      L.tabella(['Metodo','Test mesi','MAE','RMSE','MAPE %','WAPE %','Bias pz','Bias %'],model.scores.map(x=>[e(methods[x.method]),x.n,fmt(x.mae),fmt(x.rmse),fmt(x.mape),fmt(x.wape),fmt(x.bias),fmt(x.biasPct)]),'Nessuna metrica stimabile.')+
      '<p>MAPE esclude valori effettivi zero; WAPE non definito quando il totale effettivo è zero. Bias = previsione meno effettivo; positivo = sovrastima. MAE e RMSE in unità del prodotto.</p>'+
      '<details><summary>Storico e controllo delle finestre di verifica</summary>'+L.tabella(['Mese','Spedito / domanda demo'],model.history.map(x=>[e(x.mese),fmt(x.qta)]),'Storico assente.')+L.tabella(['Mese','Effettivo','Forecast ex ante'],(model.metrics.pairs||[]).map(x=>[e(x.mese),fmt(x.actual),fmt(x.forecast)]),'Nessun test disponibile.')+'</details>'+bars()+
      L.tabella(['Mese','Forecast pieno','Spedito mese corrente','Scenario residuo','Ordini aperti','Piano domanda base / scenario'],rows.map((x,j)=>[r.months[j].mese,fmt(x.forecast),fmt(x.shipped),fmt(x.scenario),fmt(x.firm),fmt(baseRows[j].commercial)+' / '+fmt(x.commercial)]))+
      '<p class="lab-nota">Piano = max(previsione scenario residua, ordini aperti), senza doppio conteggio. Le spedizioni del mese corrente sono sottratte dalla previsione mensile. Promozione modifica la stima nel mese selezionato, mai l’ordine già acquisito.</p>')+
      L.scheda('🏭','Supply Planning · prodotti, semilavorati e acquisti','Bilanci mensili e distinta a più livelli',
      '<details open><summary>Dettaglio mensile · tutti i materiali</summary>'+L.tabella(['Mese','Materiale / UM','Stock iniz.','Arrivi datati','Scaduti (prud.)','Domanda SD','Fabb. interni / dipendenti','Totale incl. arretrato','Stock obiettivo','PP proposta','Acquisto proposto','Lancio MM entro','Stock teorico','Scoperto senza proposte'],r.months.flatMap(b=>b.rows.map(x=>[e(b.mese),e(x.mat+' / '+x.um),fmt(x.opening),fmt(x.arr),fmt(x.expired),fmt(x.commercial),fmt(x.internal)+' / '+fmt(x.dependent),fmt(x.demand),fmt(x.target),fmt(x.produce),fmt(x.buy),x.release?e(x.release)+(x.late?' ⚠':''):'—',fmt(x.closing),fmt(x.uncovered)])))+'</details>'+
      '<p>Il fabbisogno dipendente è esploso dalla nuova PP alla distinta; le esigenze residue degli ordini PP esistenti sono già incluse nei fabbisogni interni. I lotti che scadono prima della fine del mese sono esclusi prudenzialmente; gli arrivi con qualità o data incerta sono esclusi. La scorta minima esistente è obiettivo finale, non una movimentazione. Lead time MM a giorni di calendario (configurazione Inventory Optimization; demo 7 gg).</p>'+
      (r.uncertain.length?'<h3>Arrivi condizionati esclusi</h3>'+L.tabella(['Materiale','Riferimento','Quantità','Motivo'],r.uncertain.map(x=>[e(x.mat),e(x.rif),fmt(x.qta),e(x.motivo)])):'')+
      (r.warnings.length?'<ul>'+r.warnings.map(x=>'<li>'+e(x)+'</li>').join('')+'</ul>':'')+
      (r.storniNonAbbinati?'<p>⚠ Storni non abbinati nello storico: '+r.storniNonAbbinati+'</p>':''))+
      L.scheda('⏱️','Capacity Planning','Carico condiviso fra prodotti: confronto base / scenario',
      L.tabella(['Mese','Centro','Capacità h','PP esistente h','Nuove proposte h','Carico totale h','Saturazione %','Eccedenza base / scenario h'],r.months.flatMap((b,j)=>Object.values(b.centri).map(c=>({cls:c.over?'ko':'',celle:[e(b.mese),e(c.centro),fmt(c.capacita),fmt(c.impegnate),fmt(c.proposte),fmt(c.load),c.util==null?(c.load?'Cap. zero':'—'):fmt(c.util),fmt(base.months[j].centri[c.centro]?.over||0)+' / <b>'+fmt(c.over)+'</b>']}))))+
      '<p>Ore disponibili per centro = giorni lun–ven × ore/giorno (festività, turni e guasti non modellati). Un attrezzaggio per nuovo lotto mensile, ore standard da anagrafica, ordini esistenti nel mese di fine; non è schedulazione giornaliera. Riduci il picco, aumenta le ore realisticamente o negozia il piano.</p>')+
      L.scheda('🎓','Missione finale di Virgilio','Tre verifiche e relazione di sintesi',
      '<ol><li>Confronta le precisioni previsionali e seleziona un metodo.</li><li>Simula domanda 150%, promozione 25% al mese 3 e ritardo fornitori 15 giorni; prova anche una capacità alternativa.</li><li>Per lo scenario corrente leggi la domanda commerciale annua di '+e(mat.mat)+' e conta i mesi sovraccarichi. Scegli se ripianificare oppure condividere il piano preliminare.</li></ol>'+
      L.modulo('sopquiz',[['qty','Domanda commerciale 12 mesi ('+e(mat.um)+')','num',''],['over','Mesi con almeno un centro sovraccarico','num',''],['decision','Decisione S&OP','select','',[['','Scegli'],['rivedi','Rivedere capacità, forniture o disponibilità'],['valida','Condividere piano preliminare (da verificare)']]],['note','Motiva la scelta: servizio, fornitori, capacità (20–1000 caratteri)','text','']],[['check','Controlla e salva la missione']])+
      '<p>Verifica automatica dei 3 quesiti; la motivazione testuale non è valutata automaticamente. Il salvataggio riguarda solo la missione S&OP.</p><div id="sop-report">'+report+'</div><button type="button" class="lab-btn sec" id="sop-print">Stampa / salva PDF</button> <button type="button" class="lab-btn sec" id="sop-download" '+(saved?'':'disabled')+'>Scarica relazione HTML</button> <button type="button" class="lab-btn sec" id="sop-reset">Azzera solo la missione S&OP</button>');
    collegaNavMonitor();
    function read(id){return radice.querySelector('#sop-'+id).value;}
    function saveScenario(v,product){WM.sopDraft(v,product);Object.keys(v).forEach(k=>ds['sop'+k.charAt(0).toUpperCase()+k.slice(1)]=v[k]);ds.sopMat=product;rendi();}
    function errScenario(err){var box=radice.querySelector('#sop-error');if(box)box.innerHTML='<div role="alert" class="lab-esito ko">'+e(err.message)+'</div>';}
    var run=radice.querySelector('#sop-run');if(run)run.onclick=function(){try{var v={source:read('source'),method:read('method'),growth:read('growth'),promo:read('promo'),promoMonth:read('promoMonth'),hours:read('hours'),delay:read('delay')},product=read('mat'),preview=WM.sopReport(v);if(!preview.materials.some(x=>x.mat===product&&['FERT','HAWA'].includes(x.tipo)))product=preview.materials.find(x=>['FERT','HAWA'].includes(x.tipo))?.mat;saveScenario(v,product);}catch(err){errScenario(err);}};
    var sel=radice.querySelector('#sop-mat');if(sel)sel.onchange=function(){try{saveScenario(params,sel.value);}catch(err){errScenario(err);}};
    var reset=radice.querySelector('#sop-base');if(reset)reset.onclick=function(){try{saveScenario({...params,growth:100,promo:0,promoMonth:3,hours:8,delay:0},mat.mat);}catch(err){errScenario(err);}};
    var print=radice.querySelector('#sop-print');if(print)print.onclick=function(){window.print();};
    var dl=radice.querySelector('#sop-download');if(dl&&saved)dl.onclick=function(){var html='<!doctype html><html lang="it"><meta charset="utf-8"><title>Relazione S&amp;OP</title><body style="font:16px Arial;max-width:800px;margin:40px auto;padding:16px"><h1>Magazzino 5.0 — Relazione S&amp;OP</h1>'+report+'</body></html>',url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='relazione-SOP.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    var missionReset=radice.querySelector('#sop-reset');if(missionReset)missionReset.onclick=function(){if(window.confirm('Azzero soltanto i risultati della missione S&OP? I documenti ERP e la guida restano invariati.')){try{WM.sopReset();['Source','Method','Growth','Promo','PromoMonth','Hours','Delay','Mat'].forEach(k=>delete ds['sop'+k]);rendi();}catch(err){errScenario(err);}}};
    L.collega(radice,'sopquiz',{check:i=>{var result=WM.sopCheck(i,params,mat.mat);return '<p>Virgilio · '+fmt(result.score)+'/100. '+(result.checks[0]?'Domanda corretta.':'Somma la colonna Piano domanda scenario: '+fmt(result.expected.qty)+'.')+' '+(result.checks[1]?'Mesi corretti.':'Conta i mesi con almeno un centro oltre capacità: '+result.expected.over+'.')+' '+(result.checks[2]?'Decisione coerente.':'Ricontrolla sovraccarichi, forniture e disponibilità condizionate.')+'</p>';}},rendi);
  }
  function mostraInventory(){
    var ds=radice.dataset,params={giorni:ds.ioGiorni||60,scenario:ds.ioScenario??100},r=WM.ioReport(params),m=r.rows.find(x=>x.mat===ds.ioMat)||r.rows.find(x=>x.attivo)||r.rows[0],p=m.policy,t=r.totals,fmt=x=>x==null?'—':Number(x).toLocaleString('it-IT',{maximumFractionDigits:2}),val=x=>x==null?'—':eur(x)+' €',opts=r.rows.map(x=>[x.mat,x.mat+' · '+x.nome]),data=r.params.data,s4=location.pathname.replace(/\/magazzino\/[^/]*$/, '/');
    var cfg=L.modulo('iocfg',[['materiale','Materiale','select',m.mat,[[m.mat,m.mat]]],['attivo','Avvisi Control Tower','select',p.attivo?'si':'no',[['si','Attivi'],['no','Solo simulazione']]],['storico','Finestra storica (giorni)','num',p.storico],['lead','Lead time stimato (giorni)','num',p.lead],['servizio','Livello di servizio obiettivo','select',p.servizio,[90,95,98,99].map(x=>[x,x+'%'])],['costoOrdine','Costo ordine / lancio €','num',p.costoOrdine],['mantenimento','Costo mantenimento annuo %','num',p.mantenimento],['minimo','Lotto minimo','num',p.minimo],['multiplo','Multiplo di riordino','num',p.multiplo],['obsoleto','Soglia aging e inattività (giorni)','num',p.obsoleto]],[['save','Salva parametri']]);
    function kpi(v,label){return '<div><b>'+v+'</b><span>'+label+'</span></div>';}
    function compare(x){return [e(x.kind==='none'?'Nessun nuovo riordino (min. non configurato)':x.kind==='fissa'?'Minimo / massimo attuale':'Ottimizzata'),x.ordini.length,val(x.capitaleMedio),val(x.costoScorta),val(x.costoOrdini),val(x.costoTotale),fmt(x.servizio)+(x.servizio==null?'':'%'),fmt(x.arretratoFinale),x.primaCarenza?fd(x.primaCarenza):'—',fmt(x.scaduti)];}
    var max=Math.max(1,...m.base.righe.map(x=>x.giacenza),...m.ott.righe.map(x=>x.giacenza),m.rop),step=Math.max(1,Math.ceil(r.params.giorni/14)),dates=m.base.righe.filter((x,j)=>j%step===0||j===m.base.righe.length-1);
    var bars='<div style="overflow:auto"><div style="display:flex;align-items:flex-end;gap:6px;min-width:520px;height:176px;border-bottom:1px solid #9db0c0;padding:0 6px">'+dates.map(x=>{var y=m.ott.righe.find(z=>z.data===x.data);return '<div style="flex:1;min-width:24px;text-align:center"><div style="height:130px;display:flex;align-items:flex-end;justify-content:center;gap:3px"><div style="width:38%;height:'+Math.max(1,x.giacenza/max*125)+'px;background:#8194aa;border-radius:3px 3px 0 0" title="Politica attuale '+e(fmt(x.giacenza))+'"></div><div style="width:38%;height:'+Math.max(1,y.giacenza/max*125)+'px;background:#127c72;border-radius:3px 3px 0 0" title="Ottimizzata '+e(fmt(y.giacenza))+'"></div></div><small>'+e(x.data.slice(5).replace('-','/'))+'</small></div>';}).join('')+'</div></div><p style="font-size:.92em"><span style="color:#536b85">■ Attuale</span> &nbsp; <span style="color:#127c72">■ Ottimizzata</span> · '+e(m.um)+' a fine giorno; asse comune 0–'+fmt(max)+'</p>';
    var matris=L.tabella(['ABC / XYZ','X · stabile','Y · variabile','Z · irregolare','XYZ non stimabile'],['A','B','C','N','—'].map(a=>[a,...['X','Y','Z','—'].map(z=>e(r.rows.filter(x=>x.abc===a&&x.obs.xyz===z).map(x=>x.mat).join(', ')||'—'))]));
    var tr=m.proposta,rd=m.rda.length,Llink='<a class="lab-btn sec" href="'+e(s4+'acquisti/')+'">Vai ad Acquisti</a> <a class="lab-btn sec" href="'+e(s4+'produzione/')+'">Vai a Produzione</a>';
    var rdaForm=tr&&tr.data===data&&m.attivo&&!rd&&['ROH','HAWA'].includes(m.tipo)&&Number(params.scenario)===100?L.modulo('iorda',[
      ['materiale','Materiale','select',m.mat,[[m.mat,m.mat]]],['qta','Quantità suggerita','num',tr.qta],['arrivo','Arrivo stimato','date',tr.arrivo],['giorni','Orizzonte','select',params.giorni,[[params.giorni,params.giorni]]],['scenario','Domanda %','select',100,[[100,'100%']]],['conferma','Confermo: crea una RDA da approvare','select','no',[['no','No (anteprima)'],['si','Sì, crea richiesta']]]],[['rda','Crea RDA (ME51N)']]):'';
    radice.innerHTML=navMonitor()+L.scheda('📈','Inventory Optimization','Pianificazione fabbisogni, servizio e capitale immobilizzato',
      '<p class="lab-nota"><b>Virgilio:</b> spendere meno per le scorte non significa lasciare il cliente senza merce. Confronta il livello di servizio e i costi della politica attuale con quelli della proposta. La fotografia è del '+fd(data)+'. I risultati sono simulazioni, non promesse di disponibilità.</p>'+
      '<div class="lab-filtro"><label>Materiale <select id="io-mat">'+opts.map(x=>'<option value="'+e(x[0])+'" '+(m.mat===x[0]?'selected':'')+'>'+e(x[1])+'</option>').join('')+'</select></label><label>Orizzonte giorni <input type="number" id="io-giorni" min="1" max="180" value="'+e(params.giorni)+'"></label><label>Domanda storica % <input type="number" id="io-scenario" min="0" max="300" value="'+e(params.scenario)+'"></label><button class="lab-btn" id="io-run">Simula / confronta</button></div><div id="io-error"></div>'+
      '<div class="kpi4">'+kpi(val(t.capitale),'Capitale attuale IM a standard')+kpi(val(t.capitaleMedioBase),'Capitale medio W100 · attuale')+kpi(val(t.capitaleMedioOtt),'Capitale medio W100 · ottimizzata')+kpi(val(t.capitaleMedioBase-t.capitaleMedioOtt),'Riduzione stimata (negativa = aumento)')+kpi(t.rischiBase+' → '+t.rischiOtt,'Materiali a rischio carenza')+kpi(val(t.costoBase-t.costoOtt),'Differenza costi nello scenario')+kpi(val(t.anziana),'Stock anziano a standard')+kpi(val(t.obsolescenza),'Candidato obsolescenza')+'</div>')+
      L.scheda('🧮','Classificazione ABC / XYZ','ABC: consumo annuo valorizzato · XYZ: coefficiente di variazione settimanale',
       '<p class="lab-nota">ABC: A fino alla soglia cumulata dell’80%, B fino al 95%, C oltre (la classe include il materiale che supera la soglia); N = nessun consumo nel periodo. XYZ: X CV ≤ 0,50 · Y fino a 1 · Z oltre 1. Servono almeno 4 settimane complete, comprese quelle a zero. Il valore annuo è estrapolato a costo standard, non un consuntivo.</p>'+matris+
       L.tabella(['Materiale','ABC/XYZ','Giorni osservati','Consumo','Valore annuo stimato','Quota %','CV','Storico sufficiente?','Rischio attuale','Prossima proposta'],r.rows.map(x=>[e(x.mat),e(x.abc+'/'+x.obs.xyz),x.obs.giorni,fmt(x.obs.qta)+' '+e(x.um),val(x.valoreAnn),fmt(x.quota),fmt(x.obs.cv),x.obs.affidabile?'Sì':'No',x.rischio?fd(x.rischio):'—',x.proposta?fd(x.proposta.data)+' · '+fmt(x.proposta.qta)+' '+e(x.um):'—'])))+
      L.scheda('⚙️','Parametri di '+e(m.mat),'Ipotesi registrate per materiale; non modificano la scorta minima esistente',cfg)+
      L.scheda('📦',e(m.mat)+' · scorta di sicurezza e punto di riordino','Consumi netti da 601 / 261 / 543; storni abbinati, resi 651 non sottratti',
      '<div class="kpi4">'+kpi(fmt(m.obs.media)+' '+e(m.um),'Consumo medio giornaliero')+kpi(fmt(m.obs.sigma),'Deviazione standard giornaliera')+kpi(fmt(m.lead.media)+' gg','Lead time medio')+kpi(fmt(m.ss),'Scorta di sicurezza')+kpi(fmt(m.rop),'Punto di riordino')+kpi(fmt(m.lot),'Lotto economico arrotondato')+kpi(fmt(m.stock.utilizzabile)+' '+e(m.um),'Pool utilizzabile per fabbisogni W100')+kpi(val(m.valoreEccedenza),'Eccedenza sopra ROP + lotto')+'</div>'+
      '<p><b>Lead time:</b> '+e(m.lead.fonte)+', '+m.lead.campioni.length+' campioni; σ '+fmt(m.lead.sigma)+' giorni. <b>Ultimo consumo:</b> '+e(m.obs.ultimo||'non osservato')+'.</p>'+
      (!m.obs.affidabile?'<div class="lab-esito ko">Storico insufficiente: occorrono almeno 28 giorni osservati e 3 giorni con consumi. Scorta di sicurezza e lotto economico non stimabili; il simulatore considera solo fabbisogni documentati.</div>':'')+
      '<details><summary>Come Virgilio calcola i parametri</summary><p>Scorta di sicurezza = z × √(lead time medio × σ domanda² + domanda media² × σ lead time²), arrotondata per eccesso. Punto di riordino = domanda media scenario × lead time medio + scorta di sicurezza. EOQ = √(2 × domanda annua × costo ordine / costo mantenimento unitario annuo), arrotondato al multiplo e al lotto minimo. Per domanda intermittente (Z) il servizio teorico non è una garanzia: confronta gli scenari.</p>'+
      L.tabella(['Ordine completato','Tempo gg','Completamento 101'],m.lead.campioni.map(x=>[e(x.rif),x.giorni,fd(x.fine)]),'Nessun campione completato.')+'</details>')+
      L.scheda('📊','Confronto delle politiche','Stesso orizzonte, stessi ordini, stessi fabbisogni e ipotesi',
        bars+L.tabella(['Politica','Nuovi ordini','Capitale medio W100 €','Mantenimento €','Lanci €','Totale €','Servizio puntuale','Arretrato finale ('+e(m.um)+')','Prima carenza','Scaduti'],[compare(m.base),compare(m.ott)])+
        '<p class="lab-nota">La domanda documentata sostituisce la previsione quando è maggiore, non viene aggiunta due volte. Oggi si considerano i soli fabbisogni ancora aperti. Il servizio è la quota servita puntualmente nello scenario deterministico; l’arretrato si trascina. Gli arrivi nuovi sono ipotizzati puntuali, conformi e utilizzabili. Entrambe le politiche rispettano lotto minimo e multiplo configurati; la politica attuale usa le soglie min/max esistenti, applicandole qui agli arrivi datati entro il lead time. I tempi PP pianificati non sono verifiche di capacità. Si usano costi di lancio/mantenimento, non il prezzo dell’acquisto come costo di periodo; nessuna riduzione garantita o svalutazione FI.</p>'+
        L.tabella(['Giorno','Fabbisogno','Arrivi base / ott.','Stock base / ott.','Arretrato base / ott.','Riordino base / ott.'],m.base.righe.map((x,j)=>{var y=m.ott.righe[j];return [fd(x.data),fmt(x.domanda),fmt(x.ricevimenti)+' / '+fmt(y.ricevimenti),fmt(x.giacenza)+' / '+fmt(y.giacenza),fmt(x.arretrato)+' / '+fmt(y.arretrato),fmt(x.proposta)+' / '+fmt(y.proposta)];})))+
      L.scheda('🎓','Missione di Virgilio · prendi una decisione','Verifica ragionamento, non modifica documenti',
        '<p><b>Situazione:</b> sei il responsabile delle scorte di '+e(m.mat)+'. Stima il punto di riordino usando i dati calcolati, confronta i costi delle due politiche e valuta se ridurre il capitale penalizza il servizio. Prova anche domanda al 150%.</p>'+
        L.modulo('ioquiz',[['rop','Punto di riordino calcolato ('+e(m.um)+')','num',''],['delta','Capitale medio attuale meno ottimizzato (€; anche negativo)','num',''],['decisione','Quale politica sceglieresti?','select','',[['','— scegli dopo aver ragionato —'],['fissa','Attuale'],['ott','Ottimizzata'],['rivedi','Rivedere parametri / capacità']]],['motivo','Motivazione (costo e servizio)','text','']],[['check','Verifica il ragionamento']])+
        '<p class="lab-nota">Le quantità dipendono dallo scenario; la risposta è verificata contro i calcoli di questa schermata. Non esiste una politica sempre migliore: motiva il compromesso tra servizio e capitale.</p>')+
      L.scheda('🛒','Piano di riordino e documenti','Le proposte non registrano acquisti o versamenti',
        L.tabella(['Data proposta','Arrivo stimato','Quantità','Valore a standard','Azione'],m.ott.ordini.map(x=>[fd(x.data),fd(x.arrivo),fmt(x.qta)+' '+e(m.um),val(x.qta*m.std),['ROH','HAWA'].includes(m.tipo)?'Valuta RDA':'Valuta PP / capacità']),'Nessun nuovo ordine proposto nello scenario.')+rdaForm+(rd?'<p>RDA già aperte: '+m.rda.map(x=>e(x.rif+' · '+x.qta+' · '+x.stato)).join('; ')+' — non generare duplicati.</p>':'')+Llink+
        '<p class="lab-nota">Per creare una RDA dalla proposta di oggi: salva l’attivazione per il materiale, usa domanda 100% e conferma esplicitamente; il documento rimane da approvare. Per produzione si valuta il ciclo PP, non si promette capacità.</p>')+
      L.scheda('🔍','Fabbisogni, disponibilità condizionata e obsolescenza','Motivi e fonti documentali',
        '<h3>Fabbisogni documentati (residui, non doppie consegne)</h3>'+L.tabella(['Data','Rif.','Quantità','Fonte'],m.domanda.map(x=>[fd(x.data),e(x.rif),fmt(x.qta),e(x.fonte+(x.incerta?' · data mancante, considerato oggi':''))]),'Nessun fabbisogno aperto.')+
        '<h3>Arrivi considerati</h3>'+L.tabella(['Data','Rif.','Quantità','Fonte'],m.arrivi.map(x=>[fd(x.data),e(x.rif),fmt(x.qta),e(x.fonte)]),'Nessun arrivo datato e utilizzabile.')+
        '<h3>Arrivi non accreditati nella previsione</h3>'+L.tabella(['Data','Rif.','Quantità','Motivo'],m.incerti.map(x=>[e(x.data||'—'),e(x.rif),fmt(x.qta),e(x.fonte+' · '+x.motivo)]),'Nessun arrivo incerto.')+
        '<h3>Scorte non utilizzabili / escluse</h3>'+L.tabella(['UdC / lotto','Ubicazione','Quantità','Motivo'],m.stock.esclusi.map(x=>[e((x.udc||'—')+' / '+(x.lotto||'—')),e(x.ubic),fmt(x.qta),e(x.motivo)]),'Nessuna esclusione.')+
        '<h3>Aging stock — soglia '+p.obsoleto+' giorni</h3>'+L.tabella(['UdC / lotto','Ubicazione','Giorni','Quantità','Valore standard'],m.stock.eta.map(x=>[e((x.udc||'—')+' / '+(x.lotto||'—')),e(x.ubic),x.giorni,fmt(x.qta),val(x.valore)]),'Nessuna UdC sopra soglia.')+
        '<p class="lab-nota">L’età deriva dalle date WMS disponibili; “candidato obsolescenza” richiede anche assenza di consumi nel periodo osservabile. Non equivale a perdita certa; valuta qualità, vendibilità, riutilizzo e fabbisogni aperti. Le scorte IM e il pool fisico pianificabile W100 hanno perimetri distinti.</p>'+
        (r.storniNonAbbinati?'<p>⚠ '+r.storniNonAbbinati+' storni non abbinabili: verificare lo storico.</p>':''));
    collegaNavMonitor();
    var sel=radice.querySelector('#io-mat'),run=radice.querySelector('#io-run');
    if(sel)sel.onchange=function(){ds.ioMat=sel.value;rendi();};
    if(run)run.onclick=function(){try{
      var g=radice.querySelector('#io-giorni').value,sc=radice.querySelector('#io-scenario').value;WM.ioReport({giorni:g,scenario:sc});ds.ioGiorni=g;ds.ioScenario=sc;ds.ioMat=sel.value;rendi();
    }catch(err){radice.querySelector('#io-error').innerHTML='<div class="lab-esito ko">'+e(err.message)+'</div>';}};
    L.collega(radice,'iocfg',{save:WM.ioSave},rendi);L.collega(radice,'iorda',{rda:WM.ioCreateRda},rendi);
    L.collega(radice,'ioquiz',{check:i=>{
      function leggi(v){if(v==null||!String(v).trim()||!/^[-+]?\d+(?:[.,]\d+)?$/.test(String(v).trim()))throw Error('Indica entrambi i risultati numerici (usa la virgola per i decimali).');return Number(String(v).replace(',','.'));}
      var rop=leggi(i.rop),delta=leggi(i.delta),d=m.base.capitaleMedio-m.ott.capitaleMedio;
      if(!['fissa','ott','rivedi'].includes(i.decisione)||String(i.motivo||'').trim().length<15)throw Error('Scegli una politica e spiega il compromesso fra costo e servizio.');
      var rok=Math.abs(rop-m.rop)<0.01,dok=Math.abs(delta-d)<0.02;
      return '<!--info--><p><b>Virgilio:</b> '+(rok?'✓ Punto di riordino corretto.':'Ricalcola: punto di riordino = domanda media dello scenario × lead time + scorta di sicurezza; il risultato atteso è '+fmt(m.rop)+'.')+' '+(dok?'✓ Differenza capitale corretta.':'Sottrai il capitale medio ottimizzato da quello attuale: '+val(d)+'.')+'</p>'+
        '<p>Servizio puntuale: '+(m.base.servizio==null?'—':fmt(m.base.servizio)+'%')+' → '+(m.ott.servizio==null?'—':fmt(m.ott.servizio)+'%')+'; differenza costi di periodo: '+val(m.base.costoTotale-m.ott.costoTotale)+'. '+(i.decisione==='ott'&&m.ott.servizio!=null&&m.base.servizio!=null&&m.ott.servizio<m.base.servizio?'Attenzione: scegliendo la proposta ottimizzata stai accettando un livello di servizio inferiore; verifica il compromesso.':'Verifica che la politica scelta rispetti l’obiettivo e che i documenti/tempi siano realistici.')+'</p><p>Motivazione da te indicata: '+e(i.motivo)+'</p>';
    }},null);
  }
  function mostraTower(){
    var ds=radice.dataset,base=WM.oggi()>W().attivo?WM.oggi():W().attivo,cfg={data:ds.ctData&&ds.ctData>=base?ds.ctData:base,giorni:ds.ctGiorni||7,oreWms:ds.ctOreWms||8,oreCentro:ds.ctOreCentro||8,addettiPack:ds.ctAddettiPack||1,minPack:ds.ctMinPack||5,leadPutaway:ds.ctLeadPutaway==null?1:ds.ctLeadPutaway,soglia:ds.ctSoglia||85};
    var p=WM.controlTower(cfg),q=p.parametri,sel=p.giorni.find(function(d){return d.data===ds.ctDay;})||p.giorni[0],crit=p.allarmi.filter(function(a){return a.livello==='critica';}),avv=p.allarmi.filter(function(a){return a.livello==='attenzione';});
    function nm(n){return n==null?'—':Number(n).toLocaleString('it-IT',{maximumFractionDigits:2});}
    function numero(id,lab,v,min,max){return '<label>'+lab+' <input id="ct-'+id+'" type="number" min="'+min+'" max="'+max+'" value="'+e(v)+'"></label>';}
    function press(v){
      if(v==null)return '<b style="color:#b91c1c">Cap. zero</b>';
      var color=v>100?'#b91c1c':v>=q.soglia?'#b45309':v>=60?'#2563eb':'#0f766e';
      return '<div style="min-width:76px"><b style="color:'+color+'">'+nm(v)+'%</b><div style="height:7px;background:#dbe2ea;border-radius:4px;overflow:hidden"><div style="height:100%;width:'+Math.max(0,Math.min(v,100))+'%;background:'+color+'"></div></div></div>';
    }
    function pct(n,c){return c>0?n/c*100:n>0?null:0;}
    function seleziona(xs,v){return xs.map(function(x){return '<option value="'+e(x[0])+'" '+(String(x[0])===String(v)?'selected':'')+'>'+e(x[1])+'</option>';}).join('');}
    function cardKpi(v,l){return '<div><b>'+v+'</b><span>'+l+'</span></div>';}
    function somma(k){return p.giorni.reduce(function(s,x){return s+x[k];},0);}
    var chiaviEco=['wms','pp','packing','putaway','ritardo','budget'],ipotesiEco={};
    chiaviEco.forEach(function(k){var x=ds['ctEco'+k];if(x!==undefined)ipotesiEco[k]=x;});
    var economia=ds.ctConfronto==='1'?WM.economiaTower(cfg,ipotesiEco):null,confronto=economia?economia.confronto:null;
    function businessCase(){
      if(!economia)return '';
      var eco=economia.ipotesi,rec=economia.righe.find(function(x){return x.id===economia.raccomandato;});
      function price(k,label){return '<label>'+label+' <input id="ct-e-'+k+'" type="number" min="0" max="'+(k==='budget'?100000000:1000000)+'" step="0.01" value="'+e(eco[k])+'"></label>';}
      var esito=rec?'<b>Scenario economicamente preferibile nelle ipotesi: '+e(rec.titolo)+'</b> · costo incrementale '+eur(rec.costo)+' · beneficio netto indicativo '+eur(rec.netto)+'.':'<b>Nessun intervento testato è economicamente preferibile</b> con il budget e i valori impostati; un intervento può comunque essere necessario per il servizio.';
      return L.scheda('','Business case degli interventi','Budget, costo incrementale e beneficio stimato',
        '<p class="lab-nota">Importi ipotetici modificabili. La tariffa WMS di partenza somma operatore e carrello dalla tariffa logistica in vigore; gli altri valori sono didattici. Non sono penali, fatture o costi registrati.</p>'+
        '<div class="lab-filtro">'+price('wms','€/ora coppia WMS')+price('pp','€/ora centro PP')+price('packing','€/ora addetto packing')+price('putaway','€ per giorno di lead ridotto (una tantum)')+price('ritardo','€ per documento/giorno di ritardo')+price('budget','Budget massimo € nell’orizzonte')+'</div><button type="button" class="lab-btn" id="ct-e-calcola">Ricalcola business case</button> <span id="ct-e-errore" role="alert"></span>'+
        '<p class="lab-nota">'+esito+' Esposizione indicativa base: '+eur(economia.esposizioneBase)+'.</p>'+
        L.tabella(['Scenario','WMS €›','PP €›','Packing €›','Processo €›','Costo aggiuntivo €›','Gg-doc evitati›','Beneficio ipotetico €›','Netto €›','Pareggio €/gg-doc›','Budget / esito'],economia.righe.map(function(x){return [e(x.titolo),eur(x.costi.wms),eur(x.costi.pp),eur(x.costi.packing),eur(x.costi.putaway),eur(x.costo),nm(x.giorniEvitati),eur(x.beneficio),'<b style="color:'+(x.netto>0?'#0f766e':x.netto<0?'#b91c1c':'inherit')+'">'+eur(x.netto)+'</b>',x.pareggioEuroGiorno==null?'—':eur(x.pareggioEuroGiorno),x.id==='base'?'Riferimento':!x.entroBudget?'Fuori budget':!x.ammissibile?'Non migliora tutti i vincoli':x.netto<=0?'Netto non positivo':rec&&rec.id===x.id?'<b style="color:#0f766e">✓ Suggerito economicamente</b>':'Entro budget'];}))+
        '<p class="lab-nota">Costo = ore di capacità aggiuntiva × tariffe + intervento sul lead. Beneficio = differenza dei giorni-documento di ritardo nello stesso orizzonte × valore ipotizzato. I documenti non pronti usano il ritardo troncato al giorno dopo l’orizzonte: non è un risparmio garantito. Il pareggio indica il valore per giorno-documento che coprirebbe il costo. La proposta economica esclude peggioramenti dei rischi misurati, ma non sostituisce la raccomandazione operativa né crea assegnazioni.</p>');
    }
    function scenari(){
      if(!confronto)return '';
      var rec=confronto.scenari.find(function(x){return x.id===confronto.raccomandato;});
      function delta(x,k){var n=x.delta[k];return nm(x.metriche[k])+(n===0?'':' <b style="color:'+(n<0?'#0f766e':'#b91c1c')+'">('+(n>0?'+':'')+nm(n)+')</b>');}
      function oreExtra(x,k){var n=x.delta[k];return (n>0?'+':'')+nm(n);}
      var cause=Object.entries(confronto.base.metriche.causa);
      var detail=rec?'<p class="lab-nota"><b>Scenario da approfondire: '+e(rec.titolo)+'</b> · '+e(rec.nota)+'. Non peggiora gli indicatori di rischio confrontati; non è un piano operativo esecutivo.</p>':'<p class="lab-nota"><b>Nessun intervento testato migliora i rischi misurati senza peggiorarne altri.</b> Verifica materiali, appuntamenti, missioni bloccate e altre cause prima di aumentare le risorse.</p>';
      return L.scheda('','Confronto scenari e raccomandazioni','Stessi documenti e orizzonte, capacità alternative',
        detail+L.tabella(['Scenario','Turno WMS / centro PP','Addetti packing / lead','Consegne a rischio','Trasporti a rischio','PP in ritardo o non previsti','Giorni-area sovraccarichi','Ritardo SD minimo (gg)','Ore WMS in più','Ore PP in più','Ore packing in più','Simula'],confronto.scenari.map(function(x){
          var c=x.config;return ['<b>'+e(x.titolo)+'</b>'+(rec&&x.id===rec.id?' <strong style="color:#0f766e">✓ Suggerito</strong>':'')+'<br><small>'+e(x.nota)+'</small>',c.oreWms+' h / '+c.oreCentro+' h',c.addettiPack+' / '+c.leadPutaway+' gg',delta(x,'consegneRischio'),delta(x,'trasportiRischio'),delta(x,'ppRischio'),delta(x,'giorniAreaSovraccarichi'),delta(x,'giorniRitardoSD'),oreExtra(x,'oreWms'),oreExtra(x,'orePP'),oreExtra(x,'orePacking'),x.id==='base'?'Attivo':'<button type="button" class="lab-btn sec" data-ct-scenario="'+e(x.id)+'">Usa ipotesi</button>'];
        }))+
        L.tabella(['Cause alla scadenza · scenario corrente','Documenti›'],cause.map(function(x){return [e(x[0]),nm(x[1])];}),'Nessuna preparazione a rischio alla data obiettivo.')+
        '<p class="lab-nota">Le variazioni tra parentesi sono rispetto allo scenario corrente. Il ritardo SD per un documento non pronto è un minimo fino al giorno successivo all’orizzonte, non una promessa. Ore in più: capacità disponibile stimata per mezzo/operatore, centro PP e addetto packing, non costi o ore lavorate; a parità di rischio la graduatoria preferisce il minore incremento totale indicativo, non un ottimo economico. L’estensione WMS estende anche il turno packing. L’effetto di WMS/baie/posti rimane un confronto di pressione, non una schedulazione di dettaglio. Le ipotesi non assegnano persone né registrano movimenti.</p>');
    }
    var filtroArea=ds.ctArea||'',filtroAlert=ds.ctAlert||'tutti',filtroGiorno=ds.ctAlertDay||'tutti',fasi=Array.from(new Set(p.agenda.map(function(a){return a.fase;})));
    var ag=p.agenda.filter(function(a){return a.data===sel.data&&(!filtroArea||a.fase===filtroArea);}),alar=p.allarmi.filter(function(a){return (filtroAlert==='tutti'||a.livello===filtroAlert)&&(filtroGiorno==='tutti'||a.data===sel.data);});
    var capacityRows=p.giorni.map(function(x){
      var a=x.zone.find(function(z){return z.tipo==='001';}),b=x.zone.find(function(z){return z.tipo==='002';}),hot=p.allarmi.filter(function(z){return z.data===x.data&&z.livello==='critica';}).length;
      return ['<button type="button" class="lab-btn sec" data-ct-day="'+x.data+'">'+fd(x.data)+(x.data===sel.data?' ✓':'')+'</button>',press(x.yardPerc),press(x.inPerc),press(a.perc),press(b.perc),press(x.prodPerc),press(x.wmsPerc),press(x.packPerc),press(x.outPerc),'<b>'+x.consegneARischio+'</b> / '+x.consegneDovute,hot?'<b style="color:#b91c1c">'+hot+'</b>':'0'];
    });
    function tabArea(){return L.tabella(['Area','Carico / domanda','Capacità disponibile','Saturazione'],[
      ['Piazzale · picco',sel.yardPicco+' posti',WM.YARD_POSTI.length+' posti',press(sel.yardPerc)],
      ['Ricevimento · baie',nm(sel.baieIn)+' min prenotati + '+nm(sel.inStima)+' min stimati',nm(sel.inCap)+' min',press(sel.inPerc)],
      ['WMS · missioni',nm(sel.wmsMin)+' min',nm(sel.wmsDisponibili)+' min',press(sel.wmsPerc)],
      ['Packing · domanda pronta',nm(sel.packDomanda)+' min',nm(sel.packDisponibili)+' min',press(sel.packPerc)],
      ['Spedizioni · baie',nm(sel.baieOut)+' min prenotati + '+nm(sel.outStima)+' min stimati',nm(sel.outCap)+' min',press(sel.outPerc)]
    ]);}
    var allBaie=Object.keys(WM.BAIE_GR).concat(Object.keys(window.SP4&&window.SP4.BAIE||{B01:1,B02:1,B03:1}));
    radice.innerHTML=navMonitor()+L.scheda('','Logistics Control Tower · W100','Pianificazione integrata e previsioni di capacità',
      '<p class="lab-nota">Fotografia del gestionale al '+fd(q.snapshot)+'. Scenario dal '+fd(q.data)+' al '+fd(q.fine)+'. Nessuna scrittura, assegnazione o modifica automatica.</p>'+
      '<div class="lab-filtro"><label>Inizio previsione <input type="date" id="ct-data" min="'+e(q.snapshot)+'" value="'+e(q.data)+'"></label>'+numero('giorni','Orizzonte (giorni)',q.giorni,1,30)+numero('oreWms','Ore WMS dalle 06:00',q.oreWms,1,16)+numero('oreCentro','Ore/giorno per centro PP',q.oreCentro,1,16)+numero('addettiPack','Addetti packing dedicati',q.addettiPack,1,8)+numero('minPack','Minuti per collo',q.minPack,1,60)+numero('leadPutaway','Lead messa a posto (gg)',q.leadPutaway,0,3)+numero('soglia','Preallarme (%)',q.soglia,50,100)+'</div><button class="lab-btn" type="button" id="ct-calcola">Ricalcola scenario</button> <button class="lab-btn sec" type="button" id="ct-confronta">'+(confronto?'Chiudi confronto':'Confronta scenari what-if')+'</button> <span id="ct-errore" role="alert"></span>')+
      '<div class="kpi4">'+cardKpi('<span style="color:#b91c1c">'+crit.length+'</span>','criticità nell’orizzonte')+cardKpi('<span style="color:#b45309">'+avv.length+'</span>','preallarmi')+cardKpi(somma('consegneARischio')+' / '+somma('consegneDovute'),'preparazioni a rischio / dovute')+cardKpi(p.senzaData.length,'documenti senza data')+'</div>'+
      scenari()+businessCase()+
      (p.qm?L.scheda('','Quality Management · quarantena e non conformità','Stato corrente dei lotti; le entrate soggette a QM non alimentano la disponibilità prevista prima della decisione','<div class="kpi4">'+cardKpi(p.qm.kpi.aperti,'lotti non chiusi')+cardKpi(p.qm.kpi.scaduti,'controlli scaduti')+cardKpi(p.qm.kpi.nonConformi,'lotti da disporre')+cardKpi(eur(p.qm.kpi.nonQualitaNetto??p.qm.kpi.nonQualita),'costi non qualità netti €')+'</div><p>Supplier Quality: '+(p.qm.kpi.sqAperti||0)+' pratiche aperte, '+(p.qm.kpi.sqScaduti||0)+' scadute.</p><button class="lab-btn sec" type="button" data-monitor-vista="qm">Apri monitor QM</button>'):'')+
      (p.reverse?L.scheda('','Reverse Logistics · reclami e resi','Stato corrente e costi dei resi chiusi','<div class="kpi4">'+cardKpi(p.reverse.kpi.aperti,'pratiche aperte')+cardKpi(p.reverse.kpi.daControllare,'pezzi da controllare')+cardKpi(p.reverse.kpi.scarti,'pezzi rottamati')+cardKpi(eur(p.reverse.kpi.scostamento),'scostamento costi chiusi')+'</div><button class="lab-btn sec" type="button" data-monitor-vista="reverse">Apri Reverse Logistics</button>'):'')+
      (p.tms?L.scheda('','Transportation Management · viaggi e POD','Fotografia corrente degli eventi registrati; non una previsione GPS','<div class="kpi4">'+cardKpi(p.tms.kpi.inViaggio,'camion in viaggio')+cardKpi(p.tms.kpi.ritardi,'giri in ritardo')+cardKpi(p.tms.kpi.pod+' / '+p.tms.kpi.consegne,'POD / consegne')+cardKpi(eur(p.tms.kpi.scostamento),'scostamento giri chiusi')+'</div><button class="lab-btn" type="button" data-monitor-vista="tms">Apri monitor TMS</button>'):'')+
      (p.consolidamento?L.scheda('','Consolidamento e priorità spedizioni','Situazione corrente e stime dei soli trasporti consolidati rilasciati','<div class="kpi4">'+cardKpi(p.consolidamento.pronte,'consegne nazionali pronte senza camion')+cardKpi(p.consolidamento.urgenti,'prioritarie senza trasporto')+cardKpi(p.consolidamento.camion,'camion consolidati non partiti')+cardKpi(eur(p.consolidamento.risparmio),'risparmio stimato al rilascio (piani coerenti)')+'</div>'+(p.consolidamento.daRivalutare?'<p>'+p.consolidamento.daRivalutare+' stime da rivalutare dopo modifiche ai piani.</p>':'')+'<button class="lab-btn" type="button" data-monitor-vista="consolidamento">Pianifica consolidamento trasporti</button>'):'')+
      (p.stagingSped?L.scheda('','Staging e packing · situazione corrente','Zone virtuali GI-ZONE; carico del turno secondo configurazione staging',L.tabella(['Area','Capacità','Occupati','Impegnati','Pressione'],p.stagingSped.aree.map(a=>[e(a.codice),a.capacita,a.occupati,a.impegnati,press(a.perc)]))+'<p>Posizioni senza area: '+p.stagingSped.senzaArea+' · colli da preparare ora: '+p.stagingSped.packing.colliPronti+' · in arrivo: '+p.stagingSped.packing.colliPrevisti+' · pressione packing: '+nm(p.stagingSped.packing.perc)+'%. Il prospetto giornaliero sotto usa le ipotesi what-if della Tower, non modifica la configurazione reale.</p><button class="lab-btn" type="button" data-monitor-vista="staging">Apri monitor staging e packing</button>'):'')+
      '<div class="lab-griglia">'+L.scheda('','Fotografia corrente','Giacenza fisica distinta dalle riserve',L.tabella(['Tipo','Presenti›','Impegni attuali›','Capacità fisica›','Capacità utile›'],p.zoneAttuali.map(function(z){return [e(z.tipo),z.presenti,z.impegnati,z.capacita,z.capacitaEffettiva];}))+'<p>Compiti aperti '+p.aperti+' · visite fisiche '+p.visitePresenti+' · camion in attesa '+p.piazzaleAttuale+'.</p>')+
      L.scheda('','Flusso integrato nell’orizzonte','Volumi stimati, non operazioni confermate','<div class="kpi4">'+cardKpi(somma('arriviUdC'),'UdC inbound')+cardKpi(somma('produzioneUdC'),'UdC da PP')+cardKpi(somma('putaway'),'missioni putaway')+cardKpi(somma('picking'),'missioni picking')+cardKpi(somma('staging'),'missioni staging')+cardKpi(somma('colliPronti'),'nuovi colli pronti')+cardKpi(somma('prodCompletati'),'ordini PP con versamento previsto')+cardKpi(somma('trasportiARischio')+' / '+somma('trasporti'),'trasporti a rischio')+'</div>')+'</div>'+
      L.scheda('','Previsione saturazioni giornaliere','Seleziona il giorno per approfondire',
        L.tabella(['Giorno','Piazzale','Baie IN','Scaffali 001','Catasta 002','Produzione¹','WMS','Packing','Baie OUT','A rischio / dovute','Criticità'],capacityRows)+
        '<p class="lab-nota">¹ Pressione del centro PP più carico. Arancio da '+q.soglia+'%, rosso oltre capacità. Posti: picco teorico prima dei rilasci di UdC intere. Baie: minuti prenotati + lavoro datato senza appuntamento; i trasporti da creare non sono camion inventati. Piazzale: ingressi prenotati con anticipo ipotetico di 15 min + coda corrente prudenzialmente nel primo giorno.</p>')+
      L.scheda('','Priorità operative e preallarmi','Criticità prima degli avvisi',
        '<div class="lab-filtro"><label>Gravità <select id="ct-alert">'+seleziona([['tutti','Tutte'],['critica','Solo criticità'],['attenzione','Solo preallarmi']],filtroAlert)+'</select></label><label>Periodo <select id="ct-alert-day">'+seleziona([['tutti','Intero orizzonte'],['giorno','Solo '+fd(sel.data)]],filtroGiorno)+'</select></label></div>'+
        L.tabella(['Livello','Data','Area / riferimento','Criticità','Intervento suggerito'],alar.map(function(a){return ['<b style="color:'+(a.livello==='critica'?'#b91c1c':'#b45309')+'">'+e(a.livello.toUpperCase())+'</b>',fd(a.data),e(a.area+' · '+a.rif),e(a.testo),e(a.azione)+' <button type="button" class="lab-btn sec" data-ct-vista="'+e(a.vista)+'" data-ct-rif-data="'+e(a.data)+'" data-ct-rif="'+e(a.rif)+'">Apri monitor</button>'];}),'Nessuna criticità secondo i dati e i parametri dello scenario.'))+
      L.scheda('','Carico di lavoro · '+fd(sel.data),'Dettaglio giornaliero',
        '<div class="lab-filtro"><label>Giorno <select id="ct-day">'+seleziona(p.giorni.map(function(x){return [x.data,fd(x.data)];}),sel.data)+'</select></label></div>'+tabArea()+
        L.tabella(['Magazzino','Arrivi UdC›','Rilasci potenziali›','Picco posti›','Saldo teorico›','Capacità utile›'],sel.zone.map(function(z){return [z.tipo,z.arrivi,z.rilasci,z.picco,z.netto,z.capacita];})))+
      '<div class="lab-griglia">'+L.scheda('','Baie · appuntamenti registrati','Turno banchine 06–22',L.tabella(['Baia','Minuti prenotati›','Saturazione'],allBaie.map(function(b){var m=sel.slot[b]||0;return [e(b),m,press(pct(m,960))];})))+
      L.scheda('','WMS · profili e mezzi','Capacità condivise: i profili non si sommano',L.tabella(['Profilo','Minuti richiesti›','Minuti disponibili›','Saturazione'],Object.keys(sel.wmsProfilo).map(function(k){var n=sel.wmsProfilo[k],c=sel.profiloDisponibili[k];return [e(k),nm(n),nm(c),press(pct(n,c))];}))+'<p>Putaway '+sel.putaway+' · staging '+sel.staging+' · picking '+sel.picking+' · altre '+sel.trasferimenti+'.</p>')+'</div>'+
      L.scheda('','Produzione · carico per centro','Ore standard residue, capacità al netto delle conferme del giorno',
        L.tabella(['Centro','Ore già registrate›','Ore residue richieste›','Ore disponibili›','Ore allocate previste›','Pressione'],Object.keys(sel.centri).map(function(k){var c=sel.centri[k];return [e(k),nm(c.registrate),nm(c.carico),nm(c.capacita),nm(c.allocate),press(pct(c.carico,c.capacita))];}),'Nessun centro da pianificare nel giorno.'))+
      L.scheda('','Agenda integrata · '+fd(sel.data),'Orari solo per appuntamenti e piani già registrati',
        '<div class="lab-filtro"><label>Fase <select id="ct-area">'+seleziona([['','Tutte']].concat(fasi.map(function(k){return [k,k];})),filtroArea)+'</select></label></div>'+
        L.tabella(['Fase','Ora','Riferimento','Materiale','Quantità›','UdC / colli›','Stato','Azione','Fonte'],ag.map(function(a){return [e(a.fase),e(a.ora||'—'),e(a.rif),e(a.mat||'—'),a.qta==null?'—':nm(a.qta)+' '+e(a.um),a.udc||'—',e(a.stato),e(a.azione),e(a.fonte)];}),'Nessuna attività per il filtro.'))+
      L.scheda('','Ordini di produzione · previsione versamento','Il materiale non disponibile o la capacità insufficiente spostano l’uscita',
        L.tabella(['Ordine','Prodotto','Residuo›','Componente','Fabbisogno residuo iniziale›','Manca a scadenza›','Manca a fine scenario›','Fine pianificata','Versamento previsto','Ore residue finali›'],p.produzione.map(function(a){return [e(a.rif),e(a.materiale),nm(a.residuo),e(a.componente),nm(a.fabbisogno),nm(a.mancanteAllaScadenza),nm(a.mancante),a.fine?fd(a.fine):'Da pianificare',a.finePrevista?fd(a.finePrevista):'Non previsto',nm(a.oreResidue)];}),'Nessun ordine residuo.'))+
      L.scheda('','Ordini cliente e consegne · prontezza stimata','Prontezza per preparazione, non prova dell’uscita merci',
        L.tabella(['Documento','Materiale','Quantità›','Data cliente','Target scenario','Manca al target›','Manca a fine scenario›','Diagnosi al target','Pronta stimata','Trasporto'],p.spedizioni.map(function(a){return [e(a.rif+(a.consegna?' · consegna':' · ordine')),e(a.mat),nm(a.qta),a.scadenza?fd(a.scadenza):'—',fd(a.target),nm(a.allaScadenza?a.allaScadenza.mancante:null),nm(a.mancante),e(a.allaScadenza?a.allaScadenza.causa:'Fuori orizzonte'),a.bloccata?'Bloccata':a.pronta?fd(a.pronta):'Non prevista',e(a.trasporto||'Da creare')];}),'Nessun residuo SD.'))+
      L.scheda('','Documenti senza data operativa','Da completare prima di una pianificazione certa',
        L.tabella(['Area','Riferimento','Materiale','Residuo›','Azione'],p.senzaData.map(function(a){return [e(a.area),e(a.rif),e(a.mat),nm(a.qta),e(a.azione)];}),'Nessun documento undatato.'))+
      L.scheda('','Ipotesi del modello','Leggere prima di usare la previsione',
        '<ul class="lab-elenco"><li>Scenario sulla fotografia corrente: arretrati riportati al primo giorno, non ricostruzione delle giacenze storiche. Giorni di calendario, incluse festività.</li><li>Ricevimenti datati senza prenotazione e versamenti PP previsti sono condizionali; il materiale entra nel pool virtuale dopo il lead di messa a posto. I PP senza fine pianificata non alimentano la previsione. I fabbisogni PP vengono allocati per scadenza prima del residuo SD nel giorno.</li><li>Ore centri da ciclo standard corrente, avanzamenti non stornati; PP e packing limitati dalle capacità impostate. Packing con addetti dedicati, non sottratti ai magazzinieri. Stima colli da regole aziendali disponibili o 50 pz/collo.</li><li>WMS: durata standard missioni non assegnate, finestre dei piani esistenti, capacità per profilo al netto di assenze/consuntivi. La pressione WMS, dei posti e delle baie evidenzia fabbisogni e attese potenziali, non ripianifica automaticamente le date di prontezza; usare Flussi e congestione per la simulazione di dettaglio. Compiti in corso bloccano cautelativamente il primo giorno, si assume disponibilità nei successivi.</li><li>Stoccaggio: picco prudenziale, i soli rilasci di posti derivano da compiti esistenti su UdC intere. Gli arrivi ipotetici possono superare la capacità, senza implicare una registrazione fisica. Nessuna previsione certificata di sicurezza o di tempi garantiti.</li></ul>');
    collegaNavMonitor();
    var calc=radice.querySelector('#ct-calcola');if(calc)calc.onclick=function(){
      var keys=['data','giorni','oreWms','oreCentro','addettiPack','minPack','leadPutaway','soglia'],x={};keys.forEach(function(k){x[k]=radice.querySelector('#ct-'+k).value;});
      try{WM.controlTower(x);keys.forEach(function(k){ds['ct'+k[0].toUpperCase()+k.slice(1)]=x[k];});ds.ctDay=x.data;ds.ctArea='';rendi();}catch(err){radice.querySelector('#ct-errore').textContent=err.message;}
    };
    var ecoCalc=radice.querySelector('#ct-e-calcola');if(ecoCalc)ecoCalc.onclick=function(){
      var x={};chiaviEco.forEach(function(k){x[k]=radice.querySelector('#ct-e-'+k).value;});
      try{WM.economiaTower(cfg,x);chiaviEco.forEach(function(k){ds['ctEco'+k]=x[k];});rendi();}catch(err){radice.querySelector('#ct-e-errore').textContent=err.message;}
    };
    var compare=radice.querySelector('#ct-confronta');if(compare)compare.onclick=function(){ds.ctConfronto=confronto?'0':'1';rendi();};
    radice.querySelectorAll('[data-ct-scenario]').forEach(function(b){b.onclick=function(){
      var x=confronto&&confronto.scenari.find(function(s){return s.id===b.dataset.ctScenario;});if(!x)return;
      Object.keys(x.config).forEach(function(k){ds['ct'+k[0].toUpperCase()+k.slice(1)]=x.config[k];});ds.ctDay=x.config.data;ds.ctArea='';rendi();
    };});
    [['day','ctDay'],['area','ctArea'],['alert','ctAlert'],['alert-day','ctAlertDay']].forEach(function(k){var x=radice.querySelector('#ct-'+k[0]);if(x)x.onchange=function(){ds[k[1]]=x.value;rendi();};});
    radice.querySelectorAll('[data-ct-day]').forEach(function(b){b.onclick=function(){ds.ctDay=b.dataset.ctDay;rendi();};});
    radice.querySelectorAll('[data-ct-vista]').forEach(function(b){b.onclick=function(){ds.monitorVista=b.dataset.ctVista;ds.giornoPiano=b.dataset.ctRifData;ds.monitorData=b.dataset.ctRifData;if(b.dataset.ctVista==='inventory')ds.ioMat=b.dataset.ctRif;rendi();};});
  }
  function mostraFlussi(){
    var cfg={data:radice.dataset.flData||(dataPiano()<W().attivo?W().attivo:dataPiano()),inizio:radice.dataset.flInizio||'06:00',fine:radice.dataset.flFine||'14:00',capacita:radice.dataset.flCap||'1',rilascio:radice.dataset.flRil||'0'};
    if(radice.dataset.flCar)cfg.carrelli=radice.dataset.flCar.split(',');
    if(radice.dataset.flRis)cfg.operatori=radice.dataset.flRis.split(',');
    var p=WM.simulaFlussi(cfg),par=p.parametri,real=WM.produttivitaTurno(cfg),policy=radice.dataset.flPolicy==='standard'?'standard':'adattiva',r=p[policy],m=r.metriche;
    var sec=Number(radice.dataset.flSec||par.da);if(!Number.isFinite(sec)||sec<par.da||sec>par.a)sec=par.da;
    function minuti(s){return s==null?'—':(s/60).toLocaleString('it-IT',{maximumFractionDigits:2});}
    function num(n){return n==null?'—':Number(n).toLocaleString('it-IT',{maximumFractionDigits:2});}
    function hh(s){return s==null?'—':String(Math.floor(s/3600)).padStart(2,'0')+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(Math.floor(s)%60).padStart(2,'0');}
    function compare(){
      var a=p.standard.metriche,b=p.adattiva.metriche;
      function row(label,k,f){return [label,f(a[k]),f(b[k])];}
      return L.tabella(['Indicatore','Standard','Adattiva'],[row('Compiti conclusi','completati',num),row('Residuo eleggibile','pendenti',num),row('Compiti/ora del turno','produttivita',num),row('Metri totali','metri',num),row('Metri a vuoto','metriVuoto',num),row('Metri a carico','metriCarico',num),row('Attesa traffico (min)','attesaCorsie',minuti),row('Attesa risorse/dispatch (min)','attesaRisorse',minuti),row('Attesa precedenze/UdC (min)','attesaPrecedenze',minuti),row('Picco backlog','piccoBacklog',num),row('Ultima missione conclusa','ultimo',hh),row('Costo missioni','costo',eur),['Costo medio per conclusa',a.completati?eur(a.costo/a.completati):'—',b.completati?eur(b.costo/b.completati):'—']])+
        '<p class="lab-nota">Le due politiche utilizzano lo stesso carico e le stesse disponibilità. Standard: prima coppia disponibile e percorso più corto; adattiva: valuta completamento, traffico e corridoi alternativi. L’euristica non garantisce un ottimo globale. Se i compiti conclusi differiscono, confronta capacità e residuo prima di interpretare i costi.</p>';
    }
    function checks(xs,sel,prefix,et){return xs.map(function(x){return '<label style="display:inline-flex;align-items:center;gap:4px;margin-right:12px"><input type="checkbox" data-fl-check="'+prefix+'" value="'+e(x)+'" '+(sel.includes(x)?'checked':'')+'> '+e(et(x))+'</label>';}).join('');}
    function snapshot(s){
      var v=WM.statoFlussi(r,s),q=v.zona.reduce(function(t,z){return t+z.coda.length;},0),by=Object.fromEntries(v.zona.map(function(z){return [z.id,z];}));
      function colore(z){return z.coda.length?'#b45309':z.occupati.length>=z.capacita?'#c2410c':z.occupati.length?'#2563eb':'#cbd5e1';}
      function rett(k,x,y,w,h,lab){var z=by[k];return '<g><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx=".25" fill="'+colore(z)+'" stroke="#64748b" stroke-width=".08"/><title>'+e(z.nome+' · occupati '+z.occupati.length+'/'+z.capacita+' · in coda '+z.coda.length)+'</title><text x="'+(x+w/2)+'" y="'+(y+h/2+.32)+'" text-anchor="middle" font-size=".92" font-weight="600" fill="'+(z.occupati.length||z.coda.length?'white':'#1e293b')+'">'+lab+'</text></g>';}
      var map='<svg viewBox="-10 -5 42 29" role="img" aria-label="Mappa della congestione simulata per area del W100" style="width:100%;max-height:370px;display:block">'+rett('NORD',-7,-.65,35,1.3,'Corridoio anteriore')+rett('SUD',-7,17.35,35,1.3,'Corridoio posteriore')+
        rett('C01',-.7,1.1,1.4,15.8,'01')+rett('C02',7.3,1.1,1.4,15.8,'02')+rett('C03',15.3,1.1,1.4,15.8,'03')+rett('FERRO',25.3,1.1,1.9,15.8,'F')+
        rett('PARCO',-8,-4,4,2,'P')+rett('GI',-2,-4,4,2,'GI')+rett('GR',6,-4,4,2,'GR')+rett('Q',14,-4,4,2,'Q')+rett('999',-8,20,4,2,'999')+rett('PSA',18,20,4,2,'PSA')+'</svg>';
      return '<div class="kpi4"><div><b>'+e(v.ora)+'</b><span>tempo simulato</span></div><div><b>'+v.completati+'</b><span>missioni concluse</span></div><div><b>'+v.inCorso+'</b><span>missioni in corso</span></div><div><b>'+v.inCoda+'</b><span>backlog rilasciato</span></div></div>'+
        '<div class="lab-griglia">'+L.scheda('','Pianta congestione W100','Occupazione al tempo selezionato',map+'<p class="lab-nota"><span style="color:#64748b">● Libero</span> · <span style="color:#2563eb">● In uso</span> · <span style="color:#c2410c">● Capacità modellata esaurita</span> · <span style="color:#b45309">● Coda</span></p>')+
        L.scheda('','Stato dei veicoli','Missioni in corso · '+q+' carrelli in attesa di segmento',L.tabella(['Carrello','Operatore','Missione','Zona','Attività'],v.mezzi.map(function(x){var z=by[x.zona];return [e(x.carrello),e(x.risorsa),e(x.compito),e(z?z.nome:'—'),e(x.stato)];}),'Nessuna missione in corso.')+
          L.tabella(['Zona','Occupazione','Carrelli in coda'],v.zona.filter(function(z){return z.occupati.length||z.coda.length;}).map(function(z){return [e(z.nome),e(z.occupati.length+'/'+z.capacita+' · '+z.occupati.join(', ')),e(z.coda.join(', ')||'—')];}),'Nessuna zona occupata.')+'<p>Compiti non ancora rilasciati: '+v.nonRilasciati+'</p>')+'</div>';
    }
    function util(xs){return L.tabella(['Risorsa','Minuti indisponibili/prenotati›','Minuti disponibili›','Minuti servizio›','Minuti coda›','Utilizzo›','Compiti›','Compiti/ora disponibile›'],xs.map(function(x){return [e(x.id),minuti(x.impegni),minuti(x.disponibili),minuti(x.servizio),minuti(x.attesa),x.utilizzo==null?'—':barraK(x.utilizzo),x.completati,num(x.produttivita)];}));}
    function actual(xs){return L.tabella(['Risorsa','Completati nel turno›','Minuti registrati nel turno›','Compiti/ora registrata›'],xs.map(function(x){return [e(x.id),x.completati,num(x.minuti),num(x.compitiOraRegistrata)];}));}
    var bott=r.zone[0],attivi=r.zone.filter(function(z){return z.accessi>0;});
    radice.innerHTML=navMonitor()+L.scheda('','Simulazione dinamica dei flussi','Scenario what-if · nessun movimento o prenotazione reale',
      '<div class="lab-filtro"><label>Giorno <input id="fl-data" type="date" value="'+e(par.data)+'"></label><label>Inizio <input id="fl-inizio" type="time" value="'+e(par.inizio)+'"></label><label>Fine <input id="fl-fine" type="time" value="'+e(par.fine)+'"></label><label>Capacità teorica corsie/corridoi <select id="fl-cap"><option value="1" '+(par.capacita===1?'selected':'')+'>1 missione per zona</option><option value="2" '+(par.capacita===2?'selected':'')+'>2 missioni per zona (what-if)</option></select></label><label>Rilascio scaglionato (min/compito) <input id="fl-ril" type="number" min="0" max="60" value="'+par.rilascio+'"></label></div>'+
      '<p><b>Carrelli</b> '+checks(Object.keys(WM.CARRELLI),par.carrelli,'car',function(x){return x+' · '+WM.CARRELLI[x].nome;})+'</p><p><b>Operatori</b> '+checks(W().risorse,par.operatori,'ris',function(x){return x;})+'</p>'+
      '<button class="lab-btn" type="button" id="fl-simula">Simula turno e confronta</button> <span id="fl-errore" role="alert"></span>'+
      '<p class="lab-nota">Carico: compiti aperti del magazzino corrente. Compiti già assegnati esclusi dal carico da distribuire e impegni riservati sui mezzi/operatori; il loro traffico nelle corsie non è modellato. Posizione iniziale corrente o PARCO; dopo un impegno esterno si assume PARCO. Le zone sono risorse astratte: capacità e attese non sono indicazioni di sicurezza reale. Lo scaglionamento è un’ipotesi didattica.</p>')+
      '<div class="kpi4"><div><b>'+p.backlog+'</b><span>compiti aperti attuali</span></div><div><b>'+m.completati+'</b><span>missioni simulate concluse</span></div><div><b>'+m.pendenti+'</b><span>residuo eleggibile</span></div><div><b>'+m.esclusi+'</b><span>compiti esclusi</span></div></div>'+
      L.scheda('','Confronto delle politiche di lavoro','Stesso turno, stesse risorse, stesso carico',compare())+
      L.scheda('','Riproduzione temporale','Avanza nel turno simulato',
        '<div class="lab-filtro"><label>Politica osservata <select id="fl-policy"><option value="standard" '+(policy==='standard'?'selected':'')+'>Standard</option><option value="adattiva" '+(policy==='adattiva'?'selected':'')+'>Adattiva</option></select></label><button class="lab-btn sec" type="button" id="fl-prev">−5 min</button><button class="lab-btn sec" type="button" id="fl-next">+5 min</button><button class="lab-btn sec" type="button" id="fl-event-prev">Evento precedente</button><button class="lab-btn sec" type="button" id="fl-event-next">Prossimo evento</button><button class="lab-btn sec" type="button" id="fl-start">Inizio</button><button class="lab-btn sec" type="button" id="fl-end">Fine</button></div><label style="display:block">Orario simulato <input id="fl-time" aria-label="Orario simulato" type="range" min="'+par.da+'" max="'+par.a+'" step="1" value="'+sec+'" style="width:100%"></label><div id="fl-snapshot">'+snapshot(sec)+'</div>')+
      L.scheda('','Colli di bottiglia per zona','Ordine per tempo di coda, poi saturazione',
        (attivi.length?'<p><b>'+e(bott.nome)+'</b> · '+minuti(bott.attesa)+' min di attesa complessiva · '+num(bott.saturazione)+'% di saturazione media.'+(bott.attesa?' Intervieni sulla sequenza dei rilasci o confronta una diversa disponibilità di mezzi.':' Nessuna attesa di traffico stimata; la zona indicata è quella più utilizzata.')+'</p>':'<p>Nessun transito simulato.</p>')+
        L.tabella(['Zona','Accessi›','Capacità','Occupazione min›','Saturazione media','Picco occupazione','Accessi accodati›','Picco coda›','Attesa min›'],r.zone.map(function(z){return [e(z.nome),z.accessi,z.capacita,minuti(z.occupato),barraK(z.saturazione),z.piccoOccupazione+'/'+z.capacita,z.accodati,z.piccoCoda,minuti(z.attesa)];})))+
      L.scheda('','Utilizzo e produttività simulata per carrello','Minuti disponibili al netto di impegni e manutenzioni; utilizzo = servizio + coda',util(r.carrelli))+
      L.scheda('','Utilizzo e produttività simulata per operatore','Compiti per ora disponibile',util(r.operatori))+
      L.scheda('','Cronologia del turno','Osservazioni ogni 15 minuti',L.tabella(['Ora','Completati cumulati›','In missione›','Backlog rilasciato›','Non rilasciati›','Mezzi in coda a zone›'],r.timeline.map(function(v){return [e(v.ora),v.completati,v.inCorso,v.inCoda,v.nonRilasciati,v.zona.reduce(function(s,z){return s+z.coda.length;},0)];})))+
      L.scheda('','Registro missioni simulate','Finestre comprensive dei tempi di attesa',L.tabella(['Compito','Tipo','Operatore','Carrello','Rilascio','Avvio','Fine','Vuoto m›','Carico m›','Coda zone min›','Attesa risorse min›','Costo›'],r.righe.slice().sort(function(a,b){return a.inizio-b.inizio;}).map(function(x){return [e(x.compito),e(x.tipo),e(x.risorsa),e(x.carrello),hh(x.rilascio),hh(x.inizio),hh(x.fine),x.vuoto,x.carico,minuti(x.attesaCorsie),minuti(x.attesaRisorse),eur(x.costi.totale)];}),'Nessuna missione conclusa.')+
        L.tabella(['Compito residuo','Motivo'],r.pendenti.map(function(x){return [e(x.compito),e(x.motivo)];}),'Nessun residuo eleggibile.')+
        L.tabella(['Compito escluso','Motivo'],r.esclusi.map(function(x){return [e(x.compito),e(x.motivo)];}),'Nessuna esclusione.'))+
      L.scheda('','Produttività registrata del turno','Consuntivo separato dal what-if',
        '<p>Compiti conclusi con orario nel turno: <b>'+real.completati+'</b> · '+num(real.produttivita)+' compiti/ora di turno. Conferme senza orario nel giorno: '+real.nonDatati+' (non attribuibili al turno).</p><p class="lab-nota">Solo finestre con inizio/fine registrati, incluse interruzioni chiuse. Fine del turno esclusiva per conteggiare le conferme. Non è rilevazione di traffico.</p>')+
      L.scheda('','Operatori · consuntivo','',actual(real.operatori))+L.scheda('','Carrelli · consuntivo','',actual(real.carrelli));
    collegaNavMonitor();
    var run=radice.querySelector('#fl-simula');if(run)run.onclick=function(){
      function val(id){return radice.querySelector('#fl-'+id).value;}
      function scelta(k){return Array.from(radice.querySelectorAll('[data-fl-check="'+k+'"]:checked')).map(function(x){return x.value;});}
      var x={data:val('data'),inizio:val('inizio'),fine:val('fine'),capacita:val('cap'),rilascio:val('ril'),carrelli:scelta('car'),operatori:scelta('ris')};
      try{var test=WM.simulaFlussi(x);radice.dataset.flData=x.data;radice.dataset.flInizio=x.inizio;radice.dataset.flFine=x.fine;radice.dataset.flCap=x.capacita;radice.dataset.flRil=x.rilascio;radice.dataset.flCar=x.carrelli.join(',');radice.dataset.flRis=x.operatori.join(',');radice.dataset.flSec=test.parametri.da;rendi();}catch(err){radice.querySelector('#fl-errore').textContent=err.message;}
    };
    var slider=radice.querySelector('#fl-time'),out=radice.querySelector('#fl-snapshot');
    function vai(s){s=Math.max(par.da,Math.min(par.a,Number(s)));radice.dataset.flSec=s;if(slider)slider.value=s;if(out)out.innerHTML=snapshot(s);}
    if(slider)slider.oninput=function(){vai(slider.value);};
    [['prev',-300],['next',300],['start',null],['end',null]].forEach(function(x){var b=radice.querySelector('#fl-'+x[0]);if(b)b.onclick=function(){vai(x[0]==='start'?par.da:x[0]==='end'?par.a:Number(slider.value)+x[1]);};});
    var eventi=Array.from(new Set([par.da,par.a].concat(r.righe.flatMap(function(x){return [x.rilascio,x.inizio,x.fine].concat(x.fasi.flatMap(function(f){return [f.attesaDa,f.inizio,f.fine];}));}),r.pendenti.map(function(x){return x.rilascio;})))).filter(function(x){return x>=par.da&&x<=par.a;}).sort(function(a,b){return a-b;});
    var nxt=radice.querySelector('#fl-event-next'),prev=radice.querySelector('#fl-event-prev');
    if(nxt)nxt.onclick=function(){vai(eventi.find(function(x){return x>Number(slider.value);})||par.a);};
    if(prev)prev.onclick=function(){var xs=eventi.filter(function(x){return x<Number(slider.value);});vai(xs.length?xs[xs.length-1]:par.da);};
    var pol=radice.querySelector('#fl-policy');if(pol)pol.onchange=function(){radice.dataset.flPolicy=pol.value;rendi();};
  }
  function mostraTragitti(){
    var d=dataPiano()<W().attivo?W().attivo:dataPiano(),car=radice.dataset.carTragitto||'C02',da=radice.dataset.costiDa||W().attivo,a=radice.dataset.costiA||d,
      p=WM.simulaTragitti({data:d,carrello:car}),c=WM.costiLogistica(da,a),t=WM.tariffeLogistica(d),tot=c.totali;
    var n2=function(x){return x==null?'—':Number(x).toLocaleString('it-IT',{maximumFractionDigits:2});};
    function gruppo(xs){return L.tabella(['Voce','Attività','Metri›','Minuti›','Operatore›','Mezzo›','Energia›','Totale›'],xs.map(function(x){return [e(x.voce),x.compiti,n2(x.metri),n2(x.minuti),eur(x.operatore),eur(x.carrello),eur(x.energia),eur(x.totale)];}));}
    var indice=Math.min(Math.max(0,Number(radice.dataset.tragittoIndice)||0),Math.max(0,p.dopo.righe.length-1)),r=p.dopo.righe[indice];
    function linea(ps,color,dash){return ps&&ps.length?'<polyline points="'+ps.map(function(x){return x.x+','+x.y;}).join(' ')+'" fill="none" stroke="'+color+'" stroke-width=".45" stroke-linecap="round" '+(dash?'stroke-dasharray=".8 .65"':'')+'/>':'';}
    function mappa(){
      var corsie=[0,8,16,26].map(function(x){return '<line x1="'+x+'" y1="0" x2="'+x+'" y2="18" stroke="#94a3b8" stroke-width=".26"/>'+[3,6,9,12,15].map(function(y){return '<rect x="'+(x+0.65)+'" y="'+(y-.55)+'" width="1.25" height="1.1" rx=".15" fill="#cbd5e1"/>';}).join('');}).join('');
      var zone=[['PARCO','P'],['GI-ZONE','GI'],['GR-ZONE','GR'],['Q-ZONE','Q'],['PSA-L1','PSA'],['DIFF','999']].map(function(z){var x=WM.geometriaUbic(z[0]);return '<circle cx="'+x.x+'" cy="'+x.y+'" r=".55" fill="#475569"/><text x="'+x.x+'" y="'+(x.y===0?-1.35:20.1)+'" text-anchor="middle" font-size="1.05" fill="currentColor">'+z[1]+'</text>';}).join('');
      return '<svg viewBox="-9 -4 39 27" role="img" aria-label="Mappa schematica delle corsie e tragitto selezionato" style="width:100%;max-height:420px;display:block"><g stroke="#94a3b8" stroke-width=".26"><line x1="-6" y1="0" x2="26" y2="0"/><line x1="-6" y1="18" x2="26" y2="18"/></g>'+corsie+zone+(r?linea(r.puntiVuoto,'#2563eb',true)+linea(r.puntiCarico,'#059669',false):'')+'</svg><p class="lab-nota"><span style="color:#2563eb">● Blu tratteggiato: a vuoto</span> · <span style="color:#059669">● Verde: a carico</span>. P = parco mezzi; GI = spedizione; GR = ricevimento. Pianta didattica, non telemetria.</p>';
    }
    var sel='<div class="lab-filtro"><label>Giorno <input id="tr-data" type="date" value="'+e(d)+'"></label><label>Carrello <select id="tr-car">'+Object.keys(WM.CARRELLI).map(function(k){return '<option value="'+k+'" '+(k===car?'selected':'')+'>'+k+' · '+e(WM.CARRELLI[k].nome)+'</option>';}).join('')+'</select></label><button type="button" class="lab-btn sec" id="tr-simula">Simula</button></div>';
    var filtro='<div class="lab-filtro"><label>Dal <input id="costi-da" type="date" value="'+e(da)+'"></label><label>Al <input id="costi-a" type="date" value="'+e(a)+'"></label><button type="button" class="lab-btn sec" id="costi-aggiorna">Aggiorna consuntivo</button><span id="tr-errore" role="alert"></span></div>';
    radice.innerHTML=navMonitor()+L.scheda('','Simulazione tragitti carrelli','W100 · una UdC per missione',sel+'<p class="lab-nota">Partenza simulata: <b>'+e(p.base)+'</b> (PARCO se posizione non registrata). La proposta ordina i compiti non assegnati compatibili; non prenota il mezzo, non garantisce disponibilità nel turno e non scavalca cross-docking o sequenze di ondata.</p><div class="kpi4"><div><b>'+p.prima.metri+' m</b><span>sequenza di partenza</span></div><div><b>'+p.dopo.metri+' m</b><span>sequenza ottimizzata</span></div><div><b>'+p.risparmioMetri+' m</b><span>metri evitati</span></div><div><b>'+eur(p.risparmioCosto)+'</b><span>costo evitato</span></div></div><p>Tempo stimato: '+n2(p.prima.minuti)+' → '+n2(p.dopo.minuti)+' min · Costo '+eur(p.prima.costo)+' → '+eur(p.dopo.costo)+'</p>')+
      '<div class="lab-griglia">'+L.scheda('','Mappa della missione','Corridoi trasversali alle estremità',r?'<label>Compito visualizzato <select id="tr-missione">'+p.dopo.righe.map(function(x,k){return '<option value="'+k+'" '+(k===indice?'selected':'')+'>'+e(x.compito+' · '+x.da+' → '+x.a)+'</option>';}).join('')+'</select></label>'+mappa():mappa())+
      L.scheda('','Sequenza proposta','Distanze orizzontali e sollevamento',L.tabella(['N.','Compito','Da → A','Vuoto m›','Carico m›','Sollev. m›','Minuti›','Costo›'],p.dopo.righe.map(function(x,k){return [k+1,e(x.compito),e(x.da+' → '+x.a),x.vuoto,x.carico,x.sollevamento,n2(x.minuti),eur(x.costi.totale)];}),'Nessun compito compatibile.')+
      L.modulo('trapp',[['data','Giorno simulato','date',d],['carrello','Carrello','select',car,Object.keys(WM.CARRELLI)]],[['trapp','Salva sequenza preferenziale']])+
      L.tabella(['Compito escluso','Motivo'],p.esclusi.map(function(x){return [e(x.compito),e(x.motivo)];}),'Nessuna esclusione.'))+'</div>'+
      L.scheda('','Costi della logistica interna','Consuntivo gestionale · nessuna scrittura FI',filtro+'<div class="kpi4"><div><b>'+eur(tot.totale)+'</b><span>costo totale calcolato</span></div><div><b>'+tot.metri+' m</b><span>metri modellati</span></div><div><b>'+n2(tot.registrati)+' min</b><span>tempo registrato</span></div><div><b>'+n2(tot.stimati)+' min</b><span>tempo standard stimato</span></div></div><p>Vuoto '+tot.vuoto+' m · Carico '+tot.carico+' m · Attività incluse '+tot.compiti+' · Costo medio '+eur(tot.compiti?tot.totale/tot.compiti:0)+' · Ricostruzioni storiche '+tot.storici+' · Non stimabili '+c.nonStimabili+'.</p><p class="lab-nota">I metri sono sempre simulati; i tempi registrati provengono da avvio/chiusura del piano. Le attività interrotte comprendono solo il costo del tempo, non i metri o l’energia non noti. Le attività storiche senza dettaglio partono dal PARCO.</p>')+
      L.scheda('','Ripartizione per tipo attività','',gruppo(c.perTipo))+L.scheda('','Ripartizione per carrello','',gruppo(c.perCarrello))+L.scheda('','Ripartizione per operatore','',gruppo(c.perRisorsa))+
      L.scheda('','Registro missioni e costi','Tariffe storicizzate alla conferma',L.tabella(['Data','Compito','Tipo','Mezzo','Metri›','Min›','Fonte tempo','Costo›'],c.righe.map(function(x){return [fd(x.data),e(x.compito),e(x.tipo),e(x.carrello),n2(x.metri),n2(x.minuti),e(x.fonte+(x.storico?' / ricostruito':'')),eur(x.costi.totale)];})))+
      L.scheda('','Tariffe e parametri di simulazione','Valori configurabili · decorrenza '+e(t.data),L.modulo('trtar',[['data','Decorrenza','date',d],['operatore','Operatore €/h','num',t.operatore],['carrello','Mezzo €/h, energia esclusa','num',t.carrello],['kwhKm','Consumo kWh/km','num',t.kwhKm],['euroKwh','Prezzo €/kWh','num',t.euroKwh],['vuoto','Velocità a vuoto m/min','num',t.vuoto],['carico','Velocità a carico m/min','num',t.carico],['verticale','Sollevamento m/min','num',t.verticale],['handling','Presa/deposito min','num',t.handling]],[['trtar','Salva nuova decorrenza']])+'<p class="lab-nota">Costi = tempo × tariffa oraria + distanza × consumo energetico × prezzo. Valori iniziali ipotetici, modificabili; non comprendono canoni di superficie o imballi.</p>');
    collegaNavMonitor();L.collega(radice,'trapp',{trapp:WM.applicaSequenzaTragitti},rendi);L.collega(radice,'trtar',{trtar:WM.salvaTariffeLogistica},rendi);
    var b=radice.querySelector('#tr-simula');if(b)b.onclick=function(){var d1=radice.querySelector('#tr-data').value,c1=radice.querySelector('#tr-car').value;try{WM.simulaTragitti({data:d1,carrello:c1});radice.dataset.giornoPiano=d1;radice.dataset.carTragitto=c1;radice.dataset.tragittoIndice=0;radice.dataset.costiA=a;rendi();}catch(err){radice.querySelector('#tr-errore').textContent=err.message;}};
    var s=radice.querySelector('#tr-missione');if(s)s.onchange=function(){radice.dataset.tragittoIndice=s.value;rendi();};
    var f=radice.querySelector('#costi-aggiorna');if(f)f.onclick=function(){var d1=radice.querySelector('#costi-da').value,a1=radice.querySelector('#costi-a').value;try{WM.costiLogistica(d1,a1);radice.dataset.costiDa=d1;radice.dataset.costiA=a1;rendi();}catch(err){radice.querySelector('#tr-errore').textContent=err.message;}};
  }
  function mostraRisorse(){
    var d=dataPiano(),m=WM.monitorRisorse(d,oraPiano()),ap=WM.aperti().filter(function(t){return !WM.pianoCompito(t.numero);}),piani=WM.pianiRisorse().filter(function(p){return p.stato==='assegnato'||p.stato==='in_corso';}),car=Object.keys(WM.CARRELLI),ris=W().risorse,op=U.lista(piani,function(p){return p.compito+' · '+p.risorsa+' · '+p.carrello+' · '+p.stato;},'— nessuna —',function(p){return p.compito;});
    function tab(xs){return L.tabella(['Risorsa','Minuti pianificati›','Saturazione pianificata','Minuti effettivi›','Utilizzo effettivo','Compito in corso'],xs.map(function(x){return [e(x.id),x.prenotati,barraK(x.saturazione),x.effettivi,barraK(x.utilizzo),e(x.inCorso.join(', ')||'—')];}));}
    radice.innerHTML=navMonitor()+filtroPiano()+'<div class="kpi4"><div><b>'+ap.length+'</b><span>Compiti non pianificati</span></div><div><b>'+piani.filter(function(p){return p.stato==='assegnato';}).length+'</b><span>Piani da avviare</span></div><div><b>'+piani.filter(function(p){return p.stato==='in_corso';}).length+'</b><span>Compiti in corso</span></div></div>'+
      '<div class="lab-griglia">'+L.scheda('👷','Disponibilità operatori','Turno 06:00–22:00',tab(m.operatori))+L.scheda('🚜','Disponibilità carrelli','Turno 06:00–22:00',tab(m.carrelli))+'</div>'+
      L.scheda('📋','Agenda operativa','Dalla finestra pianificata ai tempi effettivi',L.tabella(['Compito','Operatore','Carrello','Profilo','Peso stimato kg›','Finestra','Stato','Avvio','Fine'],m.piani.map(function(p){return [e(p.compito),e(p.risorsa),e(p.carrello),e(p.profilo),n0(p.peso),fd(p.data)+' '+p.inizio+'–'+p.fine,e(p.stato),e(dataOra(p.avvio)),e(dataOra(p.chiusura))];}),'Nessun piano nel giorno.'))+
      '<div class="lab-griglia">'+L.scheda('⚡','Assegna automaticamente','Priorità cross-dock e picking',L.modulo('rau',[['data','Giorno','date',d],['inizio','Non prima delle HH:MM','text','06:00']],[['preview','Mostra proposta'],['rau','Registra piano automatico']])+'<p class="lab-nota">Il motore cerca operatori abilitati e carrelli compatibili senza sovrapposizioni; i compiti bloccati restano da gestire. Durate didattiche 15 o 20 minuti.</p>')+
      L.scheda('📅','Assegna singolo compito','Operatore e carrello',L.modulo('rma',[['compito','Compito aperto','select','',U.lista(ap,function(t){return t.numero+' · '+t.tipo+' · '+t.mat+' · '+t.da+' → '+t.a;},'— nessuno —')],['risorsa','Operatore','select',ris[0],ris],['carrello','Carrello','select','C01',car.map(function(c){return [c,c+' · '+WM.CARRELLI[c].nome];})],['data','Giorno','date',d],['inizio','Dalle HH:MM','text','08:00'],['fine','Alle HH:MM','text','08:20']],[['rma','Assegna compito']]))+
      L.scheda('▶️','Avvia compito pianificato','Prima della conferma RF',L.modulo('rav',[['compito','Compito pianificato','select','',op],['risorsa','Operatore','select',ris[0],ris],['carrello','Carrello','select','C01',car],['data','Giorno','date',d],['ora','Ora di avvio HH:MM','text','08:00']],[['rav','Avvia compito']]))+
      L.scheda('↩️','Annulla assegnazione','Il compito resta aperto',L.modulo('ran',[['compito','Compito pianificato','select','',op],['motivo','Motivo','text'],['data','Giorno','date',d],['ora','Ora HH:MM','text','08:00']],[['ran','Libera operatore e carrello']]))+'</div>'+
      L.scheda('🛠️','Assenze e manutenzione mezzi','Finestre di indisponibilità',L.modulo('rim',[['risorsaCarrello','Risorsa o carrello','select','',ris.map(function(r){return ['R|'+r,'Operatore · '+r];}).concat(car.map(function(c){return ['C|'+c,'Carrello · '+c];}))],['motivo','Motivo (assenza/manutenzione)','text'],['data','Giorno','date',d],['inizio','Dalle HH:MM','text','08:00'],['fine','Alle HH:MM','text','09:00']],[['rim','Programma indisponibilità']])+L.tabella(['Riferimento','Risorsa','Finestra','Motivo','Stato'],WM.indisponibilitaRisorse().map(function(x){return [e(x.numero),e(x.id.slice(2)),fd(x.data)+' '+x.inizio+'–'+x.fine,e(x.motivo),x.revocata?'Revocata':'Attiva'];}),'Nessuna indisponibilità.')+L.modulo('rir',[['numero','Indisponibilità attiva','select','',WM.indisponibilitaRisorse().filter(function(x){return !x.revocata;}).map(function(x){return [x.numero,x.numero+' · '+x.id.slice(2)];})],['motivo','Motivo revoca','text']],[['rir','Revoca indisponibilità']]))+
      L.scheda('🚜','Anagrafica carrelli e abilitazioni simulate','Non costituiscono autorizzazioni reali',L.tabella(['Carrello','Tipo','Portata simulata kg›','Profili'],car.map(function(k){var c=WM.CARRELLI[k];return [k,e(c.nome),n0(c.portata),e(c.profili.join(', '))];}))+L.tabella(['Operatore','Profili abilitati'],ris.map(function(r){return [e(r),e((WM.ABILITAZIONI[r]||[]).join(', '))];}))+'<p class="lab-nota">Il peso stimato comprende la maggiore quantità tra compito e UdC di origine più tara didattica. Nella realtà valgono le verifiche di sicurezza, la targhetta del mezzo e le abilitazioni effettive.</p>');
    L.collega(radice,'rau',{rau:WM.pianificaAutomatico,preview:function(i){var p=WM.propostaRisorse(i);return '<!--info-->'+L.tabella(['Compito','Operatore','Carrello','Finestra'],p.piani.map(function(x){return [e(x.compito),e(x.risorsa),e(x.carrello),x.inizio+'–'+x.fine];}),'Nessuna assegnazione possibile.')+L.tabella(['Non assegnato','Motivo'],p.nonAssegnati.map(function(x){return [e(x.compito),e(x.motivo)];}),'Tutti i compiti assegnabili.');}},rendi);
    L.collega(radice,'rma',{rma:WM.pianificaCompito},rendi);L.collega(radice,'rav',{rav:WM.avviaCompito},rendi);L.collega(radice,'ran',{ran:WM.annullaPiano},rendi);L.collega(radice,'rim',{rim:WM.programmaIndisponibilita},rendi);L.collega(radice,'rir',{rir:WM.revocaIndisponibilita},rendi);collegaNavMonitor();legaFiltro();
  }
  var PAGINE = {
    struttura: function () {
      var w = W(), att = WM.attivo();
      radice.innerHTML = U.avviso(S()) +
        L.scheda('🏬', 'Numero magazzino W100', att ? 'attivo dal ' + fd(w.attivo) : 'da attivare', att
          ? '<div class="lab-esito ok">✓ WMS attivo dal ' + fd(w.attivo) + ': ' + Object.keys(w.ubicazioni).length + ' ubicazioni, carico iniziale di ' + w.carico.length + ' unità di carico. Da qui ogni entrata, prelievo e consegna passa dai compiti di magazzino.</div>'
          : L.modulo('at', [['data', 'Data di attivazione', 'date']], [['at', 'Attiva il magazzino W100 e carica le giacenze nelle ubicazioni']]) +
            '<p class="lab-nota">Crea tipi magazzino e ubicazioni, poi sistema le giacenze contabili di oggi in unità di carico (pallet da 50 pz, fasci di ferro da 1.000 kg) con le stesse strategie di messa a posto. Nessuna scrittura contabile: cambia solo il «dove».</p>' +
            '<p><button type="button" class="lab-btn sec" id="febbraio">Carica la situazione di fine febbraio (vendite, costi e Material Ledger già fatti)</button></p>') +
        '<div class="lab-griglia">' +
        L.scheda('🗂️', 'Tipi magazzino', 'SPRO · /SCWM/LGTY', L.tabella(['Tipo', 'Descrizione', 'Ubicazioni', 'Interim', 'Strategia'], Object.keys(WM.TIPI).map(function (t) {
          var nb = att ? Object.keys(w.ubicazioni).filter(function (b) { return w.ubicazioni[b].tipo === t; }).length : '';
          var st = {'001': 'messa a posto: prossima ubicazione vuota · prelievo FIFO', '002': 'aggiunta a scorta esistente · prelievo FIFO', '902': 'ricevimento: le UdC aspettano la messa a posto', '916': 'spedizione: dal prelievo all\'uscita merci', '100': 'PSA: il ferro per l\'ordine di produzione', '999': 'differenze in attesa di registrazione'}[t];
          return [t, WM.TIPI[t].nome, nb, WM.TIPI[t].interim ? 'sì' : 'no', st]; }))) +
        L.scheda('📐', 'Regole', '', '<ul class="lab-elenco"><li><b>Ubicazioni scaffale</b> 01-01-1 … 03-05-2: corsia-campata-livello, 1 pallet ciascuna (30 posti).</li><li><b>Catasta ferro</b> F-01 … F-06: 2 fasci ciascuna.</li>' +
          '<li><b>Unità di carico</b>: pallet da ' + WM.UDC.FERT + ' transenne · fascio da ' + n0(WM.UDC.ROH) + ' kg di ferro.</li><li><b>Risorse</b> (magazzinieri): ' + e((att ? w.risorse : ['MAG01 Marco', 'MAG02 Sara', 'MAG03 Luca', 'MAG04 Giulia']).join(' · ')) + '.</li>' +
          '<li><b>Tolleranza di riconta</b> negli inventari: ' + eur(att ? w.tolleranza : 20) + ' € per posizione.</li></ul>') + '</div>' +
        (att ? L.scheda('📦', 'Carico iniziale delle giacenze', '/SCWM/ISU', L.tabella(['Ubicazione', 'Materiale', 'Quantità›', 'UdC'], w.carico.map(function (c) { return [c.ubic, c.mat, n0(c.qta) + ' ' + um(c.mat), c.udc]; }))) : '');
      L.collega(radice, 'at', {at: WM.attiva}, rendi);
      var fb = radice.querySelector('#febbraio');
      if (fb) fb.onclick = function () { if (confirm('Sostituire il lavoro del sistema integrato con la situazione di fine febbraio?')) { window.LabCopioni.esegui(window.LabCopioni.SD4, SD, 'Marzo:'); if (window.MSA_SALVA) window.MSA_SALVA(); rendi(); } };
    },
    mappa: function () {
      if (!WM.attivo()) { radice.innerHTML = nonAttivo(); return; }
      var w = W(), sel = radice.dataset.ubic || '', cerca = radice.dataset.dove || '';
      var cella = function (b) {
        var qs = WM.inUbic(b), x = w.ubicazioni[b], arr = WM.aperti().some(function (t) { return t.a === b; }), m = qs[0] ? qs[0].mat : '';
        var trovata = cerca && qs.some(function (q) { return q.mat === cerca; });
        return '<div class="ubic ' + (qs.length ? 'm-' + m : 'vuota') + (x.blocco ? ' bloc' : '') + (arr ? ' arrivo' : '') + (b === sel ? ' sel' : '') + (trovata ? ' trovata' : '') + '" data-u="' + b + '"><b>' + b + '</b>' +
          (qs.length ? qs.map(function (q) { return e(q.mat) + ' ' + n0(q.qta); }).join('<br>') : 'vuota') + (x.blocco ? '<br>🔒' : '') + '</div>';
      };
      var corsie = ['01', '02', '03'].map(function (c) {
        var celle = [];
        [2, 1].forEach(function (l) { for (var k = 1; k <= 5; k++) celle.push(cella(c + '-0' + k + '-' + l)); });
        return '<div class="mappa-corsia"><h4>Corsia ' + c + ' · livello 2 (sopra) e 1 (sotto) · campate 1 → 5</h4><div class="mappa-griglia">' + celle.join('') + '</div></div>';
      }).join('');
      var ferro = '<div class="mappa-corsia"><h4>Catasta ferro (tipo 002)</h4><div class="mappa-griglia">' + ['F-01', 'F-02', 'F-03', 'F-04', 'F-05', 'F-06'].map(cella).join('') + '</div></div>';
      var interim = '<div class="mappa-corsia"><h4>Aree interim</h4><div class="mappa-griglia">' + ['GR-ZONE', 'PSA-L1', 'GI-ZONE', 'DIFF', 'Q-ZONE'].filter(function (b) { return W().ubicazioni[b]; }).map(cella).join('') + '</div></div>' +
        (W().ubicazioni['IN-VIAGGIO'] ? '<div class="mappa-corsia"><h4>Fuori dal magazzino W100: sul camion e nel deposito esterno</h4><div class="mappa-griglia">' + ['IN-VIAGGIO', 'D200'].map(cella).join('') + '</div></div>' : '');
      var det = '';
      if (sel) {
        var u = WM.ubicazione(sel);
        det = L.scheda('🔎', 'Ubicazione ' + sel, 'LS26 · /SCWM/MON', '<p class="lab-nota">Tipo ' + u.tipo + ' (' + WM.TIPI[u.tipo].nome + ')' + (u.cap ? ' · capacità ' + u.cap + ' UdC · occupate ' + u.occupazione : '') + (u.blocco ? ' · <b>bloccata: ' + e(u.blocco) + '</b>' : '') + '</p>' +
          L.tabella(['Quanto', 'Materiale', 'Quantità›', 'UdC', 'Impegnata da compiti›', 'Non impegnata da compiti›', 'Data di entrata (FIFO)', 'Riferimento'], u.quanti.map(function (q) { var ris = WM.riservato(q.id); return [q.id, q.mat, n0(q.qta) + ' ' + um(q.mat), q.udc, n0(ris), n0(Math.max(0, q.qta - ris)), fd(q.data), e(q.rif)]; }), 'Ubicazione vuota.') +
          '<p class="lab-nota">Non impegnata da compiti non significa ATP vendibile: verifica tipo stock e area, blocco inventario e impegni commerciali. L’occupazione comprende UdC presenti e destinazioni prenotate da compiti aperti; una prenotazione non prova l’arrivo fisico.</p>' +
          tabCompiti(WM.aperti().filter(function (t) { return t.da === sel || t.a === sel; }), 'Nessun compito aperto su questa ubicazione.'));
      }
      var trova = '<div class="lab-filtro dove-cerca"><label>🔎 <b>Dove si trova?</b> Articolo <select id="dove-mat"><option value="">— scegli l’articolo —</option>' + Object.keys(S().materiali).map(function (m) { return '<option value="' + m + '"' + (m === cerca ? ' selected' : '') + '>' + m + ' — ' + e(S().materiali[m].nome) + '</option>'; }).join('') + '</select></label></div>';
      if (cerca) {
        var dv = WM.dove(cerca);
        trova += L.scheda('📍', 'Dove si trova ' + dv.mat + ' — ' + e(dv.nome), 'LS24 · LX02 · /SCWM/MON per prodotto',
          '<div class="kpi4"><div><b>' + n0(dv.prelevabile) + ' ' + dv.um + '</b><span>libere a scaffale: si possono prelevare</span></div><div><b>' + n0(dv.wms) + ' ' + dv.um + '</b><span>in tutte le ubicazioni del magazzino</span></div>' +
          '<div><b>' + n0(dv.im) + ' ' + dv.um + '</b><span>giacenza contabile (deve essere uguale)</span></div><div><b>' + n0(dv.bloccata) + ' ' + dv.um + '</b><span>di cui bloccate in quarantena</span></div></div>' +
          L.tabella(['Ubicazione', 'UdC', 'Quantità›', 'Entrata il', 'Che cosa significa'], dv.righe.map(function (r) {
            return {cls: r.libera ? '' : 'riga-ferma', celle: ['<b>' + r.ubic + '</b>', r.udc || '—', n0(r.qta) + ' ' + dv.um, fd(r.data), (r.libera ? '✅ ' : '⛔ ') + e(r.cosa)]}; }), 'Questo articolo non è in nessuna ubicazione: giacenza zero.') +
          (window.LT4 ? '<p class="lab-nota">Lotti in giacenza (si preleva prima il più vecchio): ' + (window.LT4.elenco().filter(function (x) { return x.mat === cerca && x.qta > 1e-9; }).map(function (x) { return '<b>' + e(x.lotto) + '</b> ' + n0(x.qta) + ' ' + dv.um + ' del ' + fd(x.data); }).join(' · ') || 'nessuno') + '.</p>' : '') +
          '<p class="lab-nota">Sulla mappa le ubicazioni con questo articolo hanno il bordo arancione. «Libera a scaffale» = puoi prelevarla; le altre righe esistono ma sono ferme (bloccate, già impegnate da un compito o in un’area di passaggio).</p>');
      }
      radice.innerHTML = trova + '<p class="lab-nota">Colori: <span class="ubic m-TR-STD" style="display:inline;padding:2px 6px">TR-STD</span> <span class="ubic m-TR-ALTA" style="display:inline;padding:2px 6px">TR-ALTA</span> <span class="ubic m-TR-PED" style="display:inline;padding:2px 6px">TR-PED</span> <span class="ubic m-FERRO" style="display:inline;padding:2px 6px">FERRO</span> · bordo tratteggiato = merce in arrivo · righe rosse = bloccata per inventario. Tocca un\'ubicazione per vederne il contenuto.</p>' +
        det + '<div class="mappa' + (cerca ? ' cerca' : '') + '">' + corsie + ferro + interim + '</div>';
      radice.querySelector('#dove-mat').onchange = function () { radice.dataset.dove = this.value; rendi(); };
      radice.querySelectorAll('.ubic[data-u]').forEach(function (x) { x.onclick = function () { radice.dataset.ubic = x.dataset.u; rendi(); if (window.scrollY) window.scrollTo(0, 0); }; });
    },
    compiti: function () {
      if (!WM.attivo()) { radice.innerHTML = nonAttivo(); return; }
      var ordini = S().produzione.filter(function (o) { return !o.liquidazione && !o.teco; });
      var ap = WM.aperti(), pendenti = WM.recuperiPendenti();
      var spostabili = WM.quanti(function (q) { var u = W().ubicazioni[q.ubic]; return q.udc && q.qta > 0 && u && (u.tipo === '001' || u.tipo === '002') && !(WM.riservato(q.id) > 0); }).sort(function (a, b) { return a.ubic < b.ubic ? -1 : a.ubic > b.ubic ? 1 : 0; });
      radice.innerHTML = '<div class="lab-griglia">' +
        L.scheda('🏭', 'Approvvigionamento della produzione', 'staging · /SCWM/STAGE', L.modulo('sg', [['ordine', 'Ordine di produzione', 'select', '', U.lista(ordini, function (o) { var cp = window.PP4.comp(o); return o.numero + ' · ' + o.qta + ' pz ' + o.materiale + ' · dal ' + L.fd(o.data) + ' · ' + (cp.mat === 'FERRO' ? 'ferro ' + n0(cp.q * o.qta) + ' kg' : n0(cp.q * o.qta) + ' pz ' + cp.mat); }, '— nessun ordine aperto —')],
          ['kg', 'Quantità del componente (vuoto = da distinta)', 'num'], ['data', 'Data', 'date']], [['sg', 'Crea compiti (FIFO)']]) + '<p class="lab-nota">Il componente va all\'area PSA-L1 della linea: il ferro dalla catasta (tipo 002), i semilavorati dagli scaffali (tipo 001). Solo da lì il prelievo 261 dell\'ordine lo consuma.</p>') +
        L.scheda('🔁', 'Trasferimento tra ubicazioni', 'LT10 · /SCWM/ADHU', L.modulo('tr', [['udc', 'Unità di carico da spostare', 'select', '', [['', '— scegli dal menu l’unità di carico —']].concat(U.lista(spostabili, function (q) { return q.udc + ' · ' + n0(q.qta) + ' ' + um(q.mat) + ' ' + q.mat + ' · in ' + q.ubic; }, '— nessuna unità di carico a scaffale —', function (q) { return q.udc; }).filter(function (o) { return o[0]; }))], ['a', 'Ubicazione di destinazione (vuoto = proposta)', 'text'], ['motivo', 'Motivo', 'text'], ['data', 'Data', 'date']], [['tr', 'Crea compito']])) +
        L.scheda('🖥️', 'Conferma da scrivania', 'LT12', L.modulo('cf', [['compito', 'Compito aperto', 'select', '', U.lista(ap, function (t) { return t.numero + ' · ' + WM.TIPI_COMPITO[t.tipo] + ' · ' + t.da + ' → ' + t.a + ' · ' + n0(t.qta) + ' ' + t.mat; }, '— nessun compito aperto —')],
          ['risorsa', 'Risorsa', 'select', W().risorse[0], W().risorse], ['data', 'Data', 'date']], [['cf', 'Conferma']]) + '<p class="lab-nota">In magazzino si conferma con la pistola RF, che controlla ubicazioni e UdC lette: qui è la conferma del capo magazzino, senza scansioni.</p>') +
        L.scheda('🗑️', 'Annulla un compito creato per errore', 'LT15', L.modulo('an', [['compito', 'Compito aperto da annullare', 'select', '', U.lista(ap.filter(function (t) { return t.tipo === 'STAGING' || t.tipo === 'TRASF'; }), function (t) { return t.numero + ' · ' + WM.TIPI_COMPITO[t.tipo] + ' · ' + n0(t.qta) + ' ' + um(t.mat) + ' ' + t.mat + ' · ' + t.da + ' → ' + t.a + (t.ordine ? ' · ordine ' + t.ordine : ''); }, '— nessun compito annullabile —')],
          ['motivo', 'Motivo', 'text'], ['data', 'Data', 'date']], [['an', 'Annulla compito']]) + '<p class="lab-nota">Per esempio un approvvigionamento creato sull’ordine di produzione sbagliato: la merce non si è mossa, il compito sparisce dalla coda e il ferro torna disponibile. Poi ricrea il compito sull’ordine giusto.</p>') +
        '</div>' + pannelloRecupero(pendenti) + L.scheda('🧮', 'Fabbisogni e impegni dei componenti', 'lettura prima di creare STAGING',
          '<p class="lab-nota">Il fabbisogno è quello totale da distinta, non un suggerimento automatico di ulteriore prelievo. Confronta consumi già registrati, viaggi aperti e PSA prima di compilare la quantità. La scorta PSA è condivisa per materiale: non è una riserva esclusiva dell’ordine. Il motore non sottrae automaticamente questi valori quando lasci vuota la quantità.</p>' +
          L.tabella(['Ordine', 'Componente', 'Fabbisogno totale›', 'Consumato 261›', 'STAGING aperto ordine›', 'Scorta PSA condivisa›'], ordini.map(function (o) {
            var cp = window.PP4.comp(o), consumo = (o.eventi || []).filter(function (x) { return x.tipo === '261' && (!x.mat || x.mat === cp.mat); }).reduce(function (tot, x) { return tot + x.kg; }, 0);
            var viaggio = ap.filter(function (t) { return t.tipo === 'STAGING' && t.ordine === o.numero && t.mat === cp.mat; }).reduce(function (tot, t) { return tot + t.qta; }, 0);
            var psa = WM.inUbic('PSA-L1').filter(function (q) { return q.mat === cp.mat; }).reduce(function (tot, q) { return tot + q.qta; }, 0);
            return [o.numero, cp.mat, n0(cp.q * o.qta) + ' ' + um(cp.mat), n0(consumo), n0(viaggio), n0(psa)];
          }), 'Nessun ordine di produzione aperto.')) + L.scheda('📋', 'Compiti aperti', '/SCWM/MON · LT22', tabCompiti(ap, pendenti.length ? 'Nessun compito aperto, ma ci sono prelievi incompleti: usa Recupero prelievi incompleti.' : 'Nessun compito aperto.')) +
        L.scheda('✅', 'Compiti confermati', 'LT22', tabCompiti(W().compiti.filter(function (t) { return t.stato !== 'aperto'; }).slice().reverse(), 'Nessuno.'));
      if (pendenti.length) L.collega(radice, 'rcp', {rcp: WM.recuperaPrelievo}, rendi);
      L.collega(radice, 'sg', {sg: WM.approvvigiona}, rendi); L.collega(radice, 'tr', {tr: WM.trasferisci}, rendi);
      L.collega(radice, 'an', {an: function (v) { return WM.annulla({compito: v.compito, motivo: v.motivo, data: v.data}); }}, rendi);
      L.collega(radice, 'cf', {cf: function (v) { return WM.conferma({compito: v.compito, risorsa: v.risorsa, data: v.data}); }}, rendi);
    },
    rf: function () {
      if (!WM.attivo()) { radice.innerHTML = nonAttivo(); return; }
      if (ls('s4-rf-pieno') === '1') document.body.classList.add('rf-pieno');
      var w = W(), ris = ls('s4-rf-risorsa') || w.risorse[0], dl = ls('s4-rf-data') || w.attivo, scheda = radice.dataset.rf || 'compiti';
      var testa = '<div class="rf-testa"><label>Risorsa<select id="rf-ris">' + w.risorse.map(function (r) { return '<option' + (r === ris ? ' selected' : '') + '>' + e(r) + '</option>'; }).join('') + '</select></label>' +
        '<label>Data di lavoro<input type="date" id="rf-data" value="' + e(dl) + '"></label>' + (scheda==='carico'||(scheda==='compiti'&&WM.pianiRisorse().some(function(p){return p.stato==='assegnato'||p.stato==='in_corso';}))?'<label>Ora operativa HH:MM<input type="time" id="rf-ora" value="'+e(radice.dataset.rfOra||'08:00')+'"></label>':'') + '<button type="button" class="rf-pieno-btn" id="rf-pieno">' + (document.body.classList.contains('rf-pieno') ? '↩ Menu' : '⛶ Schermo pistola') + '</button></div>' +
        '<div class="rf-schede">' + [['compiti', '📦 Compiti'], ['carico', '🚛 Carico'], ['interroga', '🔎 Interroga'], ['inventario', '📝 Inventario']].map(function (x) { return '<button type="button" data-s="' + x[0] + '" class="' + (x[0] === scheda ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
      var corpo = '';
      if (!radice.dataset.daUrl) { radice.dataset.daUrl = '1'; try { var cu = new URLSearchParams(location.search).get('compito'); if (cu) radice.dataset.compito = cu; } catch (x) { /* nessun parametro */ } }
      if (scheda === 'compiti') {
        var ap = WM.codaCompiti(WM.oggi()), cq = contestoQuarantena(), quarantena = ap.filter(function(t) { return compitoQuarantena(t,cq); }), sel = radice.dataset.compito && ap.find(function (t) { return String(t.numero) === String(radice.dataset.compito); }) || (quarantena.length === 1 ? quarantena[0] : null) || ap.find(function(t){var p=WM.pianoCompito(t.numero);return p&&p.risorsa===ris;}) || ap.find(function (t) { return t.risorsa === ris; }) || ap[0];
        if (!sel && WM.recuperiPendenti().length) {
          corpo = '<p class="lab-nota">Nessun compito da confermare al momento. Le differenze già registrate richiedono un recupero prima di proseguire.</p>';
        } else if (!sel) {
          var storico = (w.compiti || []).filter(function(t){return t.tipo==='BLOCCO' && (!cq || t.mat===cq.mat);});
          var materiali = cq ? [cq.mat] : Array.from(new Set(storico.map(function(t){return t.mat;})));
          var pallet = (w.quant || []).filter(function(q){return materiali.indexOf(q.mat)>=0 && Number(q.qta)>0;});
          var mov344 = (S().movimenti || []).filter(function(m){return String(m.tipo)==='344' && (!cq || (m.mat===cq.mat && m.data===cq.data));});
          var link = new URL(location.href); link.pathname = link.pathname.replace(/\/rf\/?$/, '/compiti');
          corpo = '<style>@keyframes msaRfPulse{0%,100%{box-shadow:0 0 0 0 #ff9800}50%{box-shadow:0 0 0 5px #ffcf80;background:#ffbd55}}@media(prefers-reduced-motion:reduce){[style*="msaRfPulse"]{animation:none!important}}</style><div class="lab-esito"><b>Nessun compito aperto — verifica del pallet</b><p>Non ci sono campi da compilare. Verifica lo storico e il passo del tutor; non duplicare un movimento già registrato e non azzerare.</p>' +
            '<p>Movimenti 344'+(cq?' '+e(cq.mat)+' del '+fd(cq.data):' registrati')+': '+mov344.length+'</p>' +
            '<b>Storico compiti di quarantena</b>' + L.tabella(['Compito','Materiale','Quantità','Data','UdC','Origine','Destinazione','Stato'], storico.map(function(t){return [e(t.numero),e(t.mat),n0(t.qta),fd(t.creato),e(t.udc),e(t.da),e(t.a),e(t.stato)];}), 'Nessun compito BLOCCO trovato.') +
            '<b>Ubicazioni attuali dei materiali</b>' + L.tabella(['Materiale','UdC','Ubicazione','Quantità'],pallet.map(function(q){return [e(q.mat),e(q.udc),e(q.ubic),n0(q.qta)];}), 'Nessuna UdC corrispondente.') +
            materiali.map(function(m){return '<p>Stock bloccato '+e(m)+': '+n0(WM.bloccato(m))+' '+um(m)+'.</p>';}).join('')+'<a class="lab-btn" style="display:block;width:100%;box-sizing:border-box;background:#ff9800!important;color:#171717!important;border:2px solid #a34a00!important;border-radius:8px;padding:12px;margin:8px 0;font-weight:800;font-size:16px;text-align:center;animation:msaRfPulse 1.4s ease-in-out 4" href="'+e(link.href)+'">Visualizza tutti i compiti di magazzino</a><p>Salva il lavoro e invia al docente una foto di questo riquadro.</p></div>';
        }
        else {
          var parz = sel.tipo === 'PICK' || sel.tipo === 'STAGING', piano=WM.pianoCompito(sel.numero);
          var pianHTML=piano?'<div class="rf-compito"><b>Piano '+e(piano.risorsa)+' · '+e(piano.carrello)+' · '+piano.inizio+'–'+piano.fine+' · '+e(piano.stato)+'</b><label>Carrello effettivo <select id="rf-carrello">'+Object.keys(WM.CARRELLI).map(function(c){return '<option value="'+c+'"'+(c===piano.carrello?' selected':'')+'>'+c+'</option>';}).join('')+'</select></label>'+(piano.stato==='assegnato'?'<button type="button" class="lab-btn" id="rf-avvia">Avvia compito pianificato</button>':'')+'<div id="rf-avvio-esito"></div></div>':'';
          corpo = pianHTML + '<div class="lab-esito" style="border:2px solid #e5a000;padding:12px"><b>🎯 Compito visualizzato: verifica che sia quello richiesto dal tutor.</b><p>Se la destinazione richiesta è Q-ZONE ma il compito visualizzato è diverso, cerca nella coda il compito verso Q-ZONE e premi Prendi sulla sua riga. Prendi non registra movimenti. Per registrare il movimento, compila le caselle qui sotto e premi Conferma il compito. Dopo la conferma passa al prossimo compito.</p><p><b>1. Origine:</b> scrivi <code>' + e(sel.da) + '</code><br><b>2. Unità di carico:</b> scrivi <code>' + e(sel.udc || sel.mat) + '</code><br><b>3. Quantità:</b> ' + sel.qta + ' ' + um(sel.mat) + (parz ? ' (modifica solo se il prelievo effettivo è diverso)' : ' (già impostata, non modificarla)') + '<br><b>4. Destinazione:</b> scrivi <code>' + e(sel.a) + '</code></p></div><div class="rf-compito"><h3>' + WM.TIPI_COMPITO[sel.tipo] + ' · compito ' + sel.numero + '</h3>' +
            '<div class="rf-riga"><span>Da</span><b>' + sel.da + '</b></div><div class="rf-riga"><span>UdC / materiale</span><b>' + (sel.udc || '—') + ' · ' + sel.mat + '</b></div>' +
            '<div class="rf-riga"><span>Quantità</span><b>' + sel.qta + ' ' + um(sel.mat) + '</b></div><div class="rf-riga"><span>A</span><b>' + sel.a + '</b></div></div>' +
            '<div class="rf-campo"><label>1 · Leggi l\'ubicazione di ORIGINE<input id="rf-da" autocomplete="off" data-atteso="' + sel.da + '"></label></div>' +
            '<div class="rf-campo"><label>2 · Leggi l\'unità di carico (o il materiale)<input id="rf-udc" autocomplete="off" data-atteso="' + (sel.udc || sel.mat) + '" data-alt="' + sel.mat + '"></label></div>' +
            '<div class="rf-campo"><label>3 · Quantità prelevata' + (parz ? ' (meno = differenza)' : '') + '<input id="rf-qta" inputmode="decimal" value="' + sel.qta + '"' + (parz ? '' : ' readonly') + '></label></div>' +
            '<div class="rf-campo"><label>4 · Leggi l\'ubicazione di DESTINAZIONE<input id="rf-a" autocomplete="off" data-atteso="' + sel.a + '"></label></div>' +
            '<button type="button" class="rf-btn" id="rf-ok">✔ Conferma il compito</button><div class="lab-esito" id="rf-esito"></div>' +
            '<h4>Coda (' + ap.length + ')</h4><ul class="rf-coda">' + ap.map(function (t) { return '<li><span>' + t.numero + ' · ' + t.da + ' → ' + t.a + ' · ' + n0(t.qta) + ' ' + t.mat + (t.risorsa ? ' · ' + e(t.risorsa) : '') + '</span>' + (t === sel ? '<b>in corso</b>' : '<button type="button" class="lab-btn sec" data-prendi="' + t.numero + '">Prendi</button>') + '</li>'; }).join('') + '</ul>';
        }
      } else if (scheda === 'carico') {
        var trs = window.SP4 ? window.SP4.SP().trasporti.filter(function (t) { return !t.partenza; }) : [];
        corpo = trs.length ? trs.map(function (t) {
          var col = t.consegne.reduce(function (a, k) { return a.concat(window.SP4.colliDi(k)); }, []);
          return '<div class="rf-compito"><h3>Trasporto ' + t.numero + ' · ' + e(window.SP4.VETTORI[t.vettore]) + (t.targa ? ' · ' + e(t.targa) : '') + '</h3><div class="rf-riga"><span>Colli caricati</span><b>' + col.filter(function (x) { return x.caricato; }).length + ' / ' + col.length + '</b></div>' +
            col.map(function (x) { return '<div class="rf-riga"><span>' + (x.caricato ? '✅' : '⬜') + ' ' + e(x.sscc) + ' · ' + x.qta + ' ' + x.materiale + '</span><span>cons. ' + x.consegna + '</span></div>'; }).join('') + '</div>';
        }).join('') + '<div class="rf-campo"><label>Camion alla baia<select id="rf-trasporto"><option value="">— seleziona il trasporto —</option>' + trs.map(function(t){return '<option value="'+t.numero+'"'+(t.numero===radice.dataset.rfTrasporto||trs.length===1?' selected':'')+'>'+t.numero+' · '+e(t.targa||window.SP4.VETTORI[t.vettore])+(t.baia?' · '+e(t.baia.codice)+(window.SP4.attualeBaia(t)?' (in baia)':' (attende arrivo)'):'')+'</option>';}).join('') + '</select></label></div><div class="rf-campo"><label>Leggi o copia l\'SSCC completo (18 cifre) del collo da caricare<input id="rf-sscc" autocomplete="off"></label></div><div class="lab-esito" id="rf-ce"></div>'
          : '<p class="lab-nota">Nessun trasporto da caricare: crealo da Spedizione → Trasporti.</p>';
      } else if (scheda === 'interroga') {
        corpo = '<div class="lab-esito" style="margin-bottom:12px"><b>🎯 PROVA RF: tre interrogazioni senza muovere la merce</b>' +
          '<p><b>1.</b> Scrivi <code>01-03-1</code> (una sola cifra nell’ultimo gruppo) e premi <b>Invio</b>: leggi articolo, quantità e UdC nell’ubicazione. ' +
          '<b>2.</b> Copia uno dei codici UdC restituiti e premi Invio: verifica il pallet. ' +
          '<b>3.</b> Scrivi <code>TR-PED</code> e premi Invio: verifica le ubicazioni e le quantità dell’articolo.</p>' +
          '<p>La casella si svuota dopo ogni lettura, ma il risultato rimane qui sotto. Non sono richiesti clic su «Conferma», né movimenti, né scritture.</p></div>' +
          '<div class="rf-campo"><label>Codice da interrogare (prima prova: 01-03-1)<input id="rf-q" autocomplete="off" placeholder="01-03-1" aria-describedby="rf-istruzione"></label>' +
          '<small id="rf-istruzione">Digita il codice e premi INVIO sulla tastiera, come con una pistola barcode.</small></div><div id="rf-ris-q" role="status" aria-live="polite"></div>';
      } else {
        var docs = w.inventari.filter(function (d) { return d.stato === 'attivo' || d.stato === 'riconta'; });
        corpo = docs.length ? '<p class="lab-nota">Documenti in conta: ' + docs.map(function (d) { return d.numero + ' (' + d.stato + ')'; }).join(', ') + '. Conta «cieca»: la quantità a sistema non si vede.</p>' +
          '<div class="rf-campo"><label>Leggi l\'ubicazione da contare<input id="rf-inv" autocomplete="off"></label></div><div id="rf-inv-righe"></div>' : '<p class="lab-nota">Nessun documento d\'inventario attivo.</p>';
      }
      if (scheda === 'compiti' && WM.recuperiPendenti().length) {
        var linkRec = new URL(location.href); linkRec.pathname = linkRec.pathname.replace(/\/rf\/?$/, '/compiti'); linkRec.search = ''; linkRec.hash = '';
        corpo = '<div class="lab-esito ko"><b>Prelievi con materiale mancante: '+WM.recuperiPendenti().length+'</b><p>Le quantità effettive sono già registrate. Non ripetere i compiti: dopo aver reso disponibile altra merce, crea i compiti di recupero.</p><a class="lab-btn" href="'+e(linkRec.href)+'">Recupero prelievi incompleti</a></div>'+corpo;
      }
      radice.innerHTML = '<div class="rf">' + testa + '<div class="rf-corpo">' + corpo + '</div></div>';
      radice.querySelector('#rf-ris').onchange = function () { ls('s4-rf-risorsa', this.value); };
      radice.querySelector('#rf-pieno').onclick = function () { var si = !document.body.classList.contains('rf-pieno'); document.body.classList.toggle('rf-pieno', si); ls('s4-rf-pieno', si ? '1' : ''); rendi(); };
      radice.querySelector('#rf-data').onchange = function () { ls('s4-rf-data', this.value); };
      // la pistola ricorda l'ultima data usata: se è precedente alla creazione del compito selezionato
      // (es. 06/12 rimasta dal passo prima, compito del 07/12) propone la data del compito, altrimenti «Conferma» rifiuta
      if (scheda === 'compiti' && sel && sel.creato) {
        var rd = radice.querySelector('#rf-data');
        rd.setAttribute('data-creato', sel.creato);
        if (!rd.value || rd.value < sel.creato) { rd.value = sel.creato; ls('s4-rf-data', sel.creato); rd.insertAdjacentHTML('afterend', '<small class="rf-data-nota" style="display:block;color:#7a5b00">Data portata al ' + L.fd(sel.creato) + ', giorno del compito</small>'); }
        else if (rd.value > sel.creato) rd.insertAdjacentHTML('afterend', '<small class="rf-data-nota" style="display:block;color:#7a5b00">⚠ Il compito è del ' + L.fd(sel.creato) + ': se lavori quel giorno, cambia la data qui</small>');
      }
      radice.querySelectorAll('.rf-schede button').forEach(function (b) { b.onclick = function () { if (scheda === b.dataset.s) return; radice.dataset.rf = b.dataset.s; rendi(); }; });
      var campi = Array.prototype.slice.call(radice.querySelectorAll('.rf-corpo input:not([readonly])'));
      campi.forEach(function (inp, k) {
        if (window.S4Lettore && inp.id !== 'rf-qta') window.S4Lettore.campo(inp);
        inp.addEventListener('keydown', function (ev) {
          if (ev.key !== 'Enter') return; ev.preventDefault();
          var v = inp.value.trim().toUpperCase();
          if (inp.dataset.atteso) { var ok = inp.id === 'rf-udc' && sel ? WM.letturaUdcValida(sel, v) : v === inp.dataset.atteso || (inp.dataset.alt && v === inp.dataset.alt); inp.classList.toggle('ok', ok); inp.classList.toggle('ko', !ok); if (!ok) { if (navigator.vibrate) navigator.vibrate([60, 60, 60]); inp.select(); return; } }
          if (inp.id === 'rf-q') return interroga(v);
          if (inp.id === 'rf-inv') return contaUbic(v);
          if (inp.id === 'rf-sscc') { try { var camion=radice.querySelector('#rf-trasporto'); if(!camion||!camion.value)throw Error('Seleziona prima il trasporto alla baia.'); radice.dataset.rfTrasporto=camion.value; var or=radice.querySelector('#rf-ora');radice.dataset.rfOra=or?or.value:''; var msg = window.SP4.carica({sscc: v, trasporto:camion.value, data: radice.querySelector('#rf-data').value,ora:radice.dataset.rfOra}); if (navigator.vibrate) navigator.vibrate(120); rendi(); var o3 = radice.querySelector('#rf-ce'); o3.className = 'lab-esito ok'; o3.innerHTML = msg; }
            catch (x) { var o4 = radice.querySelector('#rf-ce'); o4.className = 'lab-esito ko'; o4.textContent = '⛔ ' + x.message; if (navigator.vibrate) navigator.vibrate([60, 60, 60]); inp.select(); } return; }
          var dopo = campi[k + 1]; if (dopo) dopo.focus(); else { var b = radice.querySelector('#rf-ok'); if (b) b.click(); }
        });
      });
      if (campi[0]) campi[0].focus();
      radice.querySelectorAll('[data-prendi]').forEach(function (b) { b.onclick = function () { radice.dataset.compito = b.dataset.prendi; rendi(); var primo = radice.querySelector('#rf-da'); if (primo) { primo.focus(); primo.scrollIntoView({block:'center'}); } }; });
      var start=radice.querySelector('#rf-avvia');if(start)start.onclick=function(){var out=radice.querySelector('#rf-avvio-esito');try{var ora=radice.querySelector('#rf-ora').value;WM.avviaCompito({compito:sel.numero,risorsa:radice.querySelector('#rf-ris').value,carrello:radice.querySelector('#rf-carrello').value,data:radice.querySelector('#rf-data').value,ora:ora});radice.dataset.rfOra=ora;rendi();}catch(err){out.className='lab-esito ko';out.textContent=err.message;}};
      var okb = radice.querySelector('#rf-ok');
      if (okb) okb.onclick = function () {
        var out = radice.querySelector('#rf-esito'), g = function (id) { return radice.querySelector(id).value; };
        try {
          var atteso = contestoQuarantena();
          if (atteso && !atteso.dicembre && !atteso.blocca && !compitoQuarantena(sel,atteso)) throw Error('Il tutor richiede il BLOCCO di '+atteso.qta+' pz '+atteso.mat+' verso Q-ZONE. Seleziona il compito corretto; se hai bloccato merce errata, annulla il BLOCCO aperto in LT15. Nessun movimento registrato.');
          if (atteso && !atteso.dicembre && !atteso.blocca && g('#rf-data') !== atteso.data) throw Error('Imposta la data '+fd(atteso.data)+'. Nessun movimento registrato.');
          if (sel.tipo === 'BLOCCO' && sel.mat === 'TR-STD' && Number(sel.qta) === 50 && sel.a === 'Q-ZONE' && sel.creato === '2026-12-13' && g('#rf-data') !== sel.creato) throw new Error('Per questo compito imposta la data di lavoro al 13/12/2026 prima di confermare. Nessun movimento registrato.');
           var html = WM.conferma({compito: sel.numero, da: g('#rf-da'), udc: g('#rf-udc'), qta: g('#rf-qta'), a: g('#rf-a'), risorsa: radice.querySelector('#rf-ris').value, data: radice.querySelector('#rf-data').value,ora:radice.querySelector('#rf-ora')?radice.querySelector('#rf-ora').value:'',carrello:radice.querySelector('#rf-carrello')?radice.querySelector('#rf-carrello').value:''});
          if (navigator.vibrate) navigator.vibrate(120);
          delete radice.dataset.compito; rendi(); var o2 = radice.querySelector('#rf-esito') || radice.querySelector('.rf-corpo'); o2.insertAdjacentHTML('afterbegin', '<div class="lab-esito ok">' + html + '</div>');
        } catch (x) { out.className = 'lab-esito ko'; out.textContent = '⛔ ' + x.message; if (navigator.vibrate) navigator.vibrate([60, 60, 60]); }
      };
      function interroga(v) {
        var box = radice.querySelector('#rf-ris-q'), q = WM.quanti(function (x) { return x.udc === v; })[0];
        if (!q && S().materiali[v]) {   // codice articolo: tutte le sue ubicazioni, prima quelle da cui si può prelevare
          var dv = WM.dove(v);
          box.innerHTML = '<div class="rf-compito"><h3>Articolo ' + v + ' · prelevabili ' + n0(dv.prelevabile) + ' ' + dv.um + '</h3>' + (dv.righe.length ? dv.righe.map(function (r) { return '<div class="rf-riga"><span>' + (r.libera ? '✅ ' : '⛔ ') + '<b>' + r.ubic + '</b> · UdC ' + (r.udc || '—') + ' · ' + e(r.cosa) + '</span><b>' + n0(r.qta) + ' ' + dv.um + '</b></div>'; }).join('') : '<p>In nessuna ubicazione.</p>') + '</div>';
          var i0 = radice.querySelector('#rf-q'); i0.value = ''; i0.focus(); return;
        }
        try {
          var u = q ? WM.ubicazione(q.ubic) : WM.ubicazione(v);
          box.innerHTML = '<div class="rf-compito"><h3>' + (q ? 'UdC ' + v + ' in ' + q.ubic : 'Ubicazione ' + u.id) + (u.blocco ? ' 🔒' : '') + '</h3>' + (u.quanti.length ? u.quanti.map(function (x) { return '<div class="rf-riga"><span>' + x.mat + ' · UdC ' + (x.udc || '—') + ' · ' + fd(x.data) + '</span><b>' + n0(x.qta) + ' ' + um(x.mat) + '</b></div>'; }).join('') : '<p>Vuota.</p>') + '</div>';
        } catch (x) {
          box.innerHTML = '<div class="lab-esito ko">⛔ ' + e(x.message) +
            (v === '01-03-01' ? '<p><b>Correggi il codice:</b> usa <code>01-03-1</code>, con una sola cifra per il livello, poi premi Invio. Non modificare i dati di magazzino.</p>' : '') + '</div>';
        }
        var i = radice.querySelector('#rf-q'); i.value = ''; i.focus();
      }
      function contaUbic(v) {
        var box=radice.querySelector('#rf-inv-righe');
        var d=w.inventari.find(function(x){return (x.stato==='attivo'||x.stato==='riconta')&&x.righe.some(function(r){return r.ubic===v;});});
        if(!d){box.innerHTML='<div class="lab-esito ko">⛔ L’ubicazione '+e(v)+' non è in un documento d’inventario attivo.</div>';return;}
        var sec=d.stato==='riconta',righe=d.righe.map(function(r,k){return {r:r,k:k};}).filter(function(x){return x.r.ubic===v&&(!sec||x.r.riconta);});
        if(!righe.length){box.innerHTML='<p class="lab-nota">Questa ubicazione non richiede la riconta. Scansiona quella indicata nel documento.</p>';return;}
        var rd=radice.querySelector('#rf-data'),min=d.dataConta2||d.dataConta1||d.attivato||d.data;
        if(!rd.value||rd.value<min){rd.value=min;ls('s4-rf-data',min);}
        box.innerHTML='<div class="rf-compito"><h3>Inventario '+e(d.numero)+' · '+e(v)+(sec?' · RICONTA':'')+'</h3><p class="lab-nota">Data di conta '+fd(rd.value)+'. Inserisci 0 se non trovi merce; vuoto significa non contato.</p>'+
          righe.map(function(x){
            var r=x.r,k=x.k,salvata=sec?r.conta2:r.conta1,nuova=!r.quant&&r.libro===0;
            return '<div class="rf-campo"><label>'+e(r.mat||'Ubicazione senza materiale a sistema')+(r.udc?' · UdC '+e(r.udc):'')+
              (r.lotto?' · lotto '+e(r.lotto):'')+
              (nuova?'<input id="rf-m'+k+'" placeholder="Materiale trovato (se quantità positiva)" value="'+e(r.mat||'')+'">':'')+
              '<input id="rf-c'+k+'" inputmode="decimal" placeholder="Quantità contata" value="'+e(salvata==null?'':String(salvata).replace('.',','))+'"></label></div>';
          }).join('')+'<button type="button" class="rf-btn" id="rf-conta">'+(sec?'Registra la riconta':'Registra la conta')+'</button><div class="lab-esito" id="rf-ce" role="status" aria-live="polite"></div></div>';
        window.WMGuida.rfCampi(radice);
        var btn=radice.querySelector('#rf-conta');
        btn.onclick=function(){
          if(btn.disabled)return;
          var val={numero:d.numero,parziale:true,contatore:radice.querySelector('#rf-ris').value,data:radice.querySelector('#rf-data').value};
          righe.forEach(function(x){var k=x.k,c=radice.querySelector('#rf-c'+k);if(c&&c.value.trim()!==''){val['r'+k]=c.value;var m=radice.querySelector('#rf-m'+k);if(m)val['m'+k]=m.value;}});
          var o=radice.querySelector('#rf-ce');btn.disabled=true;
          try{
            var t=IV.conta(val);ls('s4-rf-risorsa',val.contatore);ls('s4-rf-data',val.data);rendi();
            var out=radice.querySelector('.rf-corpo');out.insertAdjacentHTML('afterbegin','<div id="rf-ce" class="lab-esito ok" role="status">'+t+
              (d.stato==='contato'?'<p>Procedi in Inventario → Documenti per LI20.</p>':'<p>Scansiona la prossima ubicazione da '+(d.stato==='riconta'?'ricontare':'contare')+'.</p>')+'</div>');
            var ii=radice.querySelector('#rf-inv');if(ii){ii.value='';ii.focus();}
          }catch(x){o.className='lab-esito ko';o.textContent='⛔ '+x.message;btn.disabled=false;}
        };
      }
    },
    monitor: function () {
      // Il link didattico apre la vista Control Tower una sola volta; i tab restano navigabili.
      if (!radice.dataset.monitorVista) {
        radice.dataset.monitorVista='operativo';
        try { var richiesta=new URLSearchParams(location.search).get('vista'); if(['tower','reintegro','priorita','ondate','staging','consolidamento','tms','reverse','qm','inventory','sop'].includes(richiesta))radice.dataset.monitorVista=richiesta; } catch (x) { /* default operativo */ }
      }
      if(radice.dataset.monitorVista==='sop'){if(new URLSearchParams(location.search).get('modalita')==='professionale'&&WM.attivo())mostraSopPro();else mostraSop();return;}
      if (!WM.attivo()) { radice.innerHTML = nonAttivo(); return; }
      if(radice.dataset.monitorVista==='inventory'){mostraInventory();return;}
      if(radice.dataset.monitorVista==='qm'){mostraQM();return;}
      if(radice.dataset.monitorVista==='reverse'){mostraReverse();return;}
      if(radice.dataset.monitorVista==='tms'){mostraTMS();return;}
      if(radice.dataset.monitorVista==='consolidamento'){mostraConsolidamento();return;}
      if(radice.dataset.monitorVista==='staging'){mostraStaging();return;}
      if(radice.dataset.monitorVista==='ondate'){mostraOndate();return;}
      if(radice.dataset.monitorVista==='priorita'){mostraPrioritaPicking();return;}
      if(radice.dataset.monitorVista==='reintegro'){mostraReintegro();return;}
      if(radice.dataset.monitorVista==='yard'){mostraYard();return;}
      if(radice.dataset.monitorVista==='risorse'){mostraRisorse();return;}
      if(radice.dataset.monitorVista==='tragitti'){mostraTragitti();return;}
      if(radice.dataset.monitorVista==='flussi'){mostraFlussi();return;}
      if(radice.dataset.monitorVista==='tower'){mostraTower();return;}
      var al=radice.dataset.monitorData||WM.oggi(),m=WM.monitorOperativo(al),quad=WM.quadratura(),ss=WM.sottoScorta(),cartella=location.pathname.replace(/\/[^/]*$/,'/');
      var SP=window.SP4,agenda=SP&&S().sped?SP.agendaBaie(al,'22:00'):null;
      function barra(p){return p==null?'—':'<div style="min-width:100px"><b>'+n0(p)+'%</b><div style="height:8px;background:#dbe2ea;border-radius:4px;overflow:hidden"><div style="height:100%;width:'+Math.max(0,Math.min(100,p))+'%;background:'+(p>=90?'#c2410c':p>=75?'#ca8a04':'#137c65')+'"></div></div></div>';}
      radice.innerHTML=navMonitor()+'<div class="lab-filtro"><label>Giorno operativo <input id="monitor-data" type="date" value="'+e(al)+'"></label> <button class="lab-btn sec" type="button" id="monitor-refresh">Aggiorna monitor</button></div>'+
        '<p class="lab-nota">Giacenze e compiti: stato corrente. Il giorno filtra le conferme e determina l’età degli arretrati; non ricostruisce le giacenze storiche.</p>'+
        '<div class="kpi4"><div><b>'+m.aperti+'</b><span>compiti aperti (totale)</span></div><div><b>'+m.arretrati+'</b><span>aperti da almeno 1 giorno</span></div><div><b>'+m.confermati+'</b><span>confermati nel giorno</span></div><div><b>'+m.annullati+'</b><span>annullati nel giorno</span></div><div><b>'+m.consegne.length+'</b><span>consegne da evadere</span></div><div><b>'+m.eccezioni.length+'</b><span>eccezioni da gestire</span></div></div>'+
        (ss.length?'<div class="lab-esito ko">⚠ <b>Sotto la scorta minima:</b> '+ss.map(function(x){return e(x.mat)+' (riordina '+n0(x.proposta)+' '+e(x.um)+')';}).join(' · ')+' — <a href="'+cartella+'scorte">Scorta minima e riordino</a></div>':'')+
        L.scheda('⚠️','Eccezioni operative','Priorità di intervento',L.tabella(['Priorità','Riferimento','Problema / intervento'],m.eccezioni.map(function(x){return [x.priorita==='critica'?'<b>🔴 Critica</b>':'🟠 Attenzione',e(x.rif),e(x.testo)];}),'Nessuna eccezione rilevata.'))+
        L.scheda('📦','Capacità delle ubicazioni','UdC e posti a scaffale',L.tabella(['Area','Posti›','Presenti›','In arrivo›','Liberi utilizzabili›','Ubicazioni bloccate›','Saturazione impegnata'],m.zone.map(function(z){return [e(WM.TIPI[z.tipo].nome),z.cap,z.presenti,z.prenotati,z.liberi,z.bloccati,barra(z.saturazione)];}))+ '<p class="lab-nota">Saturazione = (UdC presenti + compiti di arrivo) / posti nominali. I posti bloccati non sono disponibili.</p>')+
        L.scheda('🚪','Saturazione baie di spedizione','Turno 06:00–22:00',agenda?L.tabella(['Baia','Prenotazioni›','Minuti pianificati›','Saturazione pianificata','Minuti occupati al termine del turno›','Utilizzo effettivo'],agenda.baie.map(function(b){return [e(b.nome),b.slot.length,b.minPrenotati,barra(b.saturazione),b.minOccupati,barra(b.utilizzo)];}))+'<p class="lab-nota">Per agenda oraria, arrivo e rilascio del camion: Spedizione → Trasporti e carico.</p>':'<p class="lab-nota">Nessun trasporto pianificato. Prenota la baia in Spedizione → Trasporti e carico.</p>')+
        L.scheda('📊','Materiale nelle zone operative','Quantità per materiale e unità',L.tabella(['Zona','Materiale','Quantità›','UM'],[['Ricevimento',m.ricevimento],['Spedizione (GI-ZONE)',m.spedizione],['Quarantena',m.quarantena],['Differenze 999',m.differenze]].flatMap(function(z){return z[1].map(function(x){return [z[0],e(x.mat),n0(x.qta),e(x.um)];});}),'Nessun materiale nelle zone operative.'))+
        L.scheda('🚚','Consegne: prossima azione','Coda operativa',L.tabella(['Consegna','Cliente','Materiale','Richiesta','Prelevati / previsti›','Da recuperare›','Colli caricati / totali›','Trasporto','Baia','Prossima azione'],m.consegne.map(function(c){return [e(c.numero),e(U.nome(S(),c.cliente)),e(c.materiale),fd(c.scadenza),n0(c.prelevato)+' / '+n0(c.qta),n0(c.mancante),c.caricati+' / '+c.colli,e(c.trasporto),e(c.baia),'<b>'+e(c.azione)+'</b>'];}),'Nessuna consegna aperta.'))+
        L.scheda('👷','Produttività per risorsa nel giorno','Conferme effettive, senza stime orarie',L.tabella(['Risorsa','Compiti›','PICK›','PUTAWAY›','Cross-dock›','Parziali›','Pezzi movimentati›','Kg movimentati›'],m.risorse.map(function(r){return [e(r.risorsa),r.compiti,r.pick,r.putaway,r.crossDock,r.parziali,n0(r.pz),n0(r.kg)];}),'Nessuna conferma nel giorno.')+'<p class="lab-nota">Le quantità movimentate possono comprendere più movimenti della stessa merce: non equivalgono alle quantità spedite.</p>')+
        L.scheda('📋','Compiti aperti e anzianità','Ordina per blocco e giorni di attesa',L.tabella(['Compito','Tipo','Materiale','Quantità›','Da','A','Creato','Giorni›','Priorità'],m.lavoro.map(function(t){return [e(t.numero),e(t.tipo),e(t.mat),n0(t.qta)+' '+e(t.um),e(t.da),e(t.a),fd(t.creato),t.giorni,t.bloccato?'🔴 Bloccato':t.urgente?'🟠 Arretrato':'Da fare'];}),'Nessun compito aperto entro il giorno.'))+
        L.scheda('⚖️','Quadratura IM – WMS','LX23',L.tabella(['Materiale','IM›','WMS›','Differenze 999›','Esito'],quad.map(function(q){return [e(q.mat),n0(q.im)+' '+e(um(q.mat)),n0(q.wm),n0(q.diff999),q.ok?'✓ Quadra':'⚠ Differenza '+n0(q.im-q.wm)];})));
      var dataInput=radice.querySelector('#monitor-data'),refresh=radice.querySelector('#monitor-refresh');
      if(refresh)refresh.onclick=function(){if(dataInput&&dataInput.value){radice.dataset.monitorData=dataInput.value;rendi();}};collegaNavMonitor();
    },
    etichette: function () {
      if (!WM.attivo()) { radice.innerHTML = nonAttivo(); return; }
      var w = W(), cosa = radice.dataset.cosa || 'ubicazioni';
      var ubics = Object.keys(w.ubicazioni).sort();
      var carichi = WM.quanti(function (q) { return q.udc && q.qta > 0; });
      var codici = cosa === 'udc' ? carichi.map(function(q){return q.udc;}) : ubics;
      var preferito = cosa === 'udc'
        ? (carichi.find(function(q){return q.mat === 'TR-ALTA';}) || carichi[0] || {}).udc
        : (ubics.indexOf('01-03-1') >= 0 ? '01-03-1' : ubics[0]);
      var sel = radice.dataset.etCodice;
      if (codici.indexOf(sel) < 0) sel = preferito || '';
      radice.dataset.etCodice = sel;
      var et = cosa === 'udc'
        ? carichi.filter(function(q){return q.udc === sel;}).map(function (q) {
            return window.S4Etichette.etichetta(q.udc, 'UNITÀ DI CARICO · W100', q.mat + ' · ' + q.qta + ' ' + um(q.mat) + ' · in ' + q.ubic);
          })
        : ubics.filter(function(b){return b === sel;}).map(function (b) {
            return window.S4Etichette.etichetta(b, 'UBICAZIONE · W100 · tipo ' + w.ubicazioni[b].tipo, WM.TIPI[w.ubicazioni[b].tipo].nome);
          });
      var opzioni = (cosa === 'udc' ? carichi.map(function(q) {
        return {codice:q.udc, testo:q.udc + ' · ' + q.mat + ' · ' + q.qta + ' ' + um(q.mat) + ' · ubicazione ' + q.ubic};
      }) : ubics.map(function(b) {
        return {codice:b, testo:b + ' · scaffale / ubicazione'};
      })).map(function(x) {
        return '<option value="' + e(x.codice) + '"' + (x.codice === sel ? ' selected' : '') + '>' + e(x.testo) + '</option>';
      }).join('');
      radice.innerHTML = '<div class="lab-esito" style="margin-bottom:12px"><b>🎯 Esercitazione etichette: due prove, una alla volta</b>' +
        '<p><b>1.</b> Seleziona «Ubicazioni» e il codice 01-03-1: identifica il posto sullo scaffale. <b>2.</b> Seleziona «Unità di carico» e una UdC del materiale TR-ALTA: identifica il pallet. ' +
        'Controlla testo, codice a barre e QR. La stampa può essere fatta su carta o salvata come PDF; non sposta né contabilizza la merce.</p></div>' +
        '<div class="lab-filtro no-stampa"><label>Tipo di etichetta <select id="cosa"><option value="ubicazioni"' + (cosa === 'ubicazioni' ? ' selected' : '') + '>Ubicazioni (scaffale)</option><option value="udc"' + (cosa === 'udc' ? ' selected' : '') + '>Unità di carico (pallet)</option></select></label> ' +
        '<label>Codice da stampare <select id="et-codice">' + opzioni + '</select></label> ' +
        '<button type="button" class="lab-btn" id="stampa">🖨️ Stampa / salva PDF</button>' +
        '<span class="lab-nota">Code 128: pistola RF · QR: smartphone. La stampa contiene soltanto l’etichetta scelta.</span></div>' +
        '<div class="s4-ets">' + (et.length ? et.join('') : '<p class="lab-nota">Nessuna etichetta per questo filtro.</p>') + '</div>';
      radice.querySelector('#cosa').onchange = function () { radice.dataset.cosa = this.value; radice.dataset.etCodice = ''; rendi(); };
      radice.querySelector('#et-codice').onchange = function () { radice.dataset.etCodice = this.value; rendi(); };
      radice.querySelector('#stampa').onclick = function () { window.print(); };
      // I due moduli sono esclusi dalla stampa dell'etichetta.
      var qs = WM.udcRiconfezionabili();
      var labelUdc = function (q) { return q.udc + ' · ' + q.mat + ' · ' + q.qta + ' ' + um(q.mat) + ' · ' + q.ubic + (q.lotto ? ' · lotto ' + q.lotto : ''); };
      var opUdc = [['','— seleziona UdC —']].concat(U.lista(qs, labelUdc, '— nessuna UdC libera —', function (q) { return q.udc; }).filter(function(o){return o[0];}));
      var opUbic = [['','— scegli la destinazione —']].concat(ubics.filter(function (b) {
        var u = w.ubicazioni[b];
        return ['001','002'].indexOf(u.tipo) >= 0 && !u.blocco && WM.occupazione(b) < u.cap;
      }).map(function (b) { return [b,b + ' · tipo ' + w.ubicazioni[b].tipo + ' · posti liberi ' + (w.ubicazioni[b].cap - WM.occupazione(b))]; }));
      radice.insertAdjacentHTML('beforeend', '<div class="no-stampa">' +
        L.scheda('📦','Frazionamento unità di carico','WMS · riconfezionamento', 
          '<p class="lab-nota">Separa fisicamente una parte del carico, collocala nell’ubicazione scelta e registra l’operazione. La nuova UdC conserva lotto e data di entrata. Non cambia la giacenza contabile.</p>' +
          L.modulo('fu',[['udc','UdC originale','select','',opUdc],['qta','Quantità nella nuova UdC','num'],['a','Ubicazione nuova UdC','select','',opUbic],['data','Data operazione','date']],[['fu','Registra frazionamento']])) +
        L.scheda('📦','Accorpamento unità di carico','WMS · riconfezionamento',
          '<p class="lab-nota">Svuota fisicamente la UdC di origine nella UdC di destinazione. Possono essere in ubicazioni diverse dello stesso tipo, ma devono avere materiale, lotto, documento e data di entrata uguali. Rispettare la capacità del pallet/fascio; ristampare l’etichetta finale.</p>' +
          L.modulo('au',[['udc','UdC da svuotare','select','',opUdc],['dest','UdC che riceve','select','',opUdc],['data','Data operazione','date']],[['au','Registra accorpamento']])) +
        '<p class="lab-nota">Sono ammesse solo UdC monomateriale a scaffale, non serializzate, senza compiti aperti e fuori da ubicazioni bloccate.</p>' +
        L.scheda('📋','Storico riconfezionamenti','WMS · tracciabilità',
          L.tabella(['Data','Operazione','UdC origine','UdC destinazione','Materiale','Lotto','Quantità','Da','A','Documento'],(w.riconfezionamenti||[]).map(function(x){
            return [fd(x.data),e(x.tipo),e(x.origine),e(x.destinazione),e(x.mat),e(x.lotto),e(String(x.qta))+' '+e(um(x.mat)),e(x.da||x.ubic),e(x.a||x.ubic),e(x.docOrigine||x.rif||'')];
          }),'Nessuna operazione di riconfezionamento.')) + '</div>');
      L.collega(radice,'fu',{fu:WM.frazionaUdc},rendi);
      L.collega(radice,'au',{au:WM.accorpaUdc},rendi);
    },
    bloccato: function () {
      if (!WM.attivo()) { radice.innerHTML = nonAttivo(); return; }
      var fis = WM.bloccati(true), bl = fis.filter(function (q) { return !q.inRientro; }), inQ = fis.filter(function (q) { return !q.inViaggio; });
      var rientri = fis.filter(function (q) { return q.inRientro; });
      var scaffale = WM.quanti(function (q) { return q.qta > 0 && ['001', '002', '902'].indexOf((W().ubicazioni[q.ubic] || {}).tipo) >= 0 && WM.riservato(q.id) === 0; });
      var cq = contestoQuarantena();
      if (cq) scaffale.sort(function(a,b){return Number(b.mat===cq.mat && Number(b.qta)===cq.qta)-Number(a.mat===cq.mat && Number(a.qta)===cq.qta);});
      var indicazione = cq ? ' Per questa esercitazione cerca '+cq.qta+' pz '+e(cq.mat)+', data '+fd(cq.data)+'.' : ' Segui materiale e quantità indicati dal tutor del tuo esercizio.';
      var etQ = function (q) { return q.udc + ' · ' + n0(q.qta) + ' ' + um(q.mat) + ' ' + q.mat + ' · ' + q.ubic + (q.inRientro ? ' · già sbloccata, attesa RF' : ''); };
      var incoerenti = Object.keys(S().materiali).filter(function(m) {
        return Math.abs(WM.bloccato(m) - bl.reduce(function(s,q){return s+(q.mat===m ? Number(q.qta) : 0);},0)) > 1e-6;
      });
      var avvisoBlocchi = incoerenti.length ? '<div class="lab-esito ko" role="alert">Stock bloccato non coerente con le UdC: '+incoerenti.map(e).join(', ')+'. Non ripetere il movimento 344 e non azzerare il lavoro. Chiedi al docente di verificare i movimenti e i compiti annullati.</div>' : '';

      var avvisoRientri = rientri.length ? '<div class="lab-esito" role="status"><b>Merce già sbloccata (343).</b> Non ripetere il movimento: apri WMS → Pistola RF → Compiti e conferma ' + rientri.map(function(q){return 'PUTAWAY '+e(q.inRientro)+' · UdC '+e(q.udc)+' · '+e(q.mat)+' → '+e(q.rientroA);}).join('; ') + '.</div>' : '';
      radice.innerHTML = U.avviso(S()) + avvisoBlocchi + avvisoRientri + '<div class="lab-esito"><b>Uno stato, tre passaggi — non due tipi di blocco diversi</b><ol><li><b>1 · Metti in quarantena:</b> scegli una UdC e la quantità. '+indicazione+' La merce passa da libera a bloccata (344); rimane nostra, ma non è disponibile.</li><li><b>2 · Conferma lo spostamento in RF:</b> porta la merce a Q-ZONE e conferma il compito. Prima della conferma è ancora all’origine, ma già bloccata. Per annullare un BLOCCO aperto usa FI → Storni e annullamenti (LT15): viene registrato il 343.</li><li><b>3 · Decidi dopo il controllo:</b> rottama la parte inutilizzabile (555), poi sblocca il residuo buono (343), oppure scegli una sola operazione per tutta la UdC.</li></ol><p>"Merce bloccata" descrive lo <b>stato</b>; "Metti in quarantena una UdC" è l’<b>azione</b> che lo genera. Non è il blocco di un’ubicazione per l’inventario: quello impedisce movimenti durante la conta, ma non dichiara merce difettosa.</p></div><div class="lab-griglia">' +
        L.scheda('🚫', '1 · Metti in quarantena una UdC', 'MIGO 344 · da libero a bloccato', L.modulo('bl', [['udc', 'Unità di carico (leggi l\'etichetta)', 'select', '', [['','— seleziona la UdC indicata dal tutor —']].concat(U.lista(scaffale, etQ, '— nessuna UdC bloccabile —', function (q) { return q.udc; }).filter(function(o){return o[0];}))],
          ['qta', 'Quantità da controllare (vuoto = tutta l\'UdC)', 'num'], ['motivo', 'Motivo', 'text', 'pallet urtato dal carrello'], ['data', 'Data', 'date']], [['bl', 'Metti in quarantena e crea il compito RF', 'rosso']]) +
          '<p class="lab-nota">La giacenza contabile non cambia: cambia il <b>tipo di stock</b> (libero → bloccato). Il compito si conferma con la pistola RF quando il pallet è davvero in quarantena.</p>') +
        L.scheda('🔎', '3 · Decidi sulla merce arrivata in quarantena', 'MIGO 343 · 555', L.modulo('dq', [['udc', 'UdC in quarantena', 'select', '', U.lista(inQ, etQ, '— quarantena vuota —', function (q) { return q.udc; })],
          ['qta', 'Quantità da rottamare (vuoto = tutta la UdC)', 'num'], ['motivo', 'Esito del controllo / motivo', 'text'], ['data', 'Data', 'date']], [['sb', 'Sblocca: è buona (343)'], ['ro', 'Rottama: da buttare (555)', 'rosso']]) +
          '<p class="lab-nota">Sblocco: torna disponibile e nasce il compito per rimetterla a scaffale. Rottamazione totale o parziale: solo la quantità indicata esce dal magazzino e diventa un costo; il residuo resta in quarantena. Per sbloccare il residuo lascia vuoto il campo quantità. Contabilizzazione — D 69 Rottamazioni / A 12-13 Magazzino, a costo standard.</p>') + '</div>' +
        L.scheda('📦', 'Stato attuale: quarantena e rientri RF', 'MMBE · stock bloccato', L.tabella(['UdC', 'Materiale', 'Quantità›', 'Dove', 'Lotto / rif.', 'Nota'], fis.map(function (q) {
          return [q.udc, q.mat, n0(q.qta) + ' ' + um(q.mat), q.inViaggio ? q.ubic + ' → Q-ZONE' : '<b>Q-ZONE</b>', e(q.rif || ''), q.inRientro ? 'Stock libero · conferma PUTAWAY RF ' + e(q.inRientro) : q.inViaggio ? '2 · Conferma in RF il compito ' + q.inViaggio : '3 · Pronta per controllo e decisione']; }), 'Nessuna merce bloccata.') +
          L.tabella(['Materiale', 'Giacenza contabile›', 'di cui bloccata›', 'Stock non bloccato (prima di riserve/compiti)›'], Object.keys(S().materiali).map(function (m) { var b = WM.bloccato(m); return [m, n0(S().giacenze[m]) + ' ' + um(m), b ? '<b>' + n0(b) + '</b>' : '0', n0((S().giacenze[m] || 0) - b)]; }))) +
        L.scheda('📜', 'Registro dei blocchi', 'MB51 · 101 bloccato · 344 · 343 · 555', L.tabella(['Data', 'Movimento', 'Materiale', 'Q.tà›', 'UdC', 'Motivo', 'Rif.'], (W().blocchi || []).slice().reverse().map(function (x) { return [fd(x.data), x.tipo, x.mat, n0(x.qta), x.udc, e(x.motivo), x.rif]; }), 'Nessun movimento.'));
      L.collega(radice, 'bl', {bl: bloccaGuidato}, rendi);
      L.collega(radice, 'dq', {sb: WM.sblocca, ro: WM.rottama}, rendi);
    },
    lotti: function () {
      var serieCons = function (n) { var c = S().consegne.find(function (k) { return k.numero === n; }); var sn = (c && c.seriali) || []; return sn.length ? '<p class="lab-nota">Numeri di serie consegnati: <b>' + sn[0] + (sn.length > 1 ? ' … ' + sn[sn.length - 1] : '') + '</b> (' + sn.length + ' pezzi).</p>' : ''; };
      var serieDett = function () { if (!radice.dataset.sn) return ''; try { var x = window.LT4.seriale(radice.dataset.sn);
        return '<p>Numero <b>' + x.sn + '</b> · ' + x.mat + ' · lotto ' + e(x.lotto) + ' · <b>' + x.stato + '</b>' + (x.cliente ? ' · ' + e(x.cliente) : '') + '</p>' + L.tabella(['Data', 'Movimento'], x.storia.map(function (h) { return [fd(h.data), e(h.testo)]; })); }
        catch (err) { return '<p class="lab-esito ko">' + e(err.message) + '</p>'; } };
      var LT = window.LT4, tutti = LT.elenco(), mat = radice.dataset.mat || '', sel = radice.dataset.lotto || '', cons = radice.dataset.cons || '';
      var vista = tutti.filter(function (x) { return (!mat || x.mat === mat) && (x.qta > 1e-9 || radice.dataset.esauriti === '1'); });
      var albero = function (righe) { return '<ul class="lab-elenco">' + righe.map(function (x) { return '<li style="margin-left:' + (x.livello * 1.4) + 'rem">' + (x.tipo === 'lotto' ? '🧬 ' : x.tipo === '601' || x.tipo === 'consegna' ? '🚚 ' : x.tipo === '261' ? '🏭 ' : x.tipo === 'origine' ? '📥 ' : '• ') + e(x.testo) + '</li>'; }).join('') + '</ul>'; };
      var dett = '';
      if (sel) { var p = sel.split('|'); try { var x = LT.lotto(p[0], p[1]);
        dett = L.scheda('🧬', 'Lotto ' + e(p[1]) + ' · ' + p[0], 'MSC3N', '<p>Giacenza del lotto <b>' + n0(x.qta) + ' ' + um(p[0]) + '</b> · nato il ' + fd(x.data) + (x.colata ? ' · colata del fornitore ' + e(x.colata) : '') + '</p>' +
          '<div class="lab-griglia"><div><h3>⬅️ A monte: da dove viene</h3>' + albero(LT.monte(p[0], p[1])) + '</div><div><h3>➡️ A valle: dove è finito</h3>' + albero(LT.valle(p[0], p[1])) + '</div></div>'); } catch (err) { dett = '<p class="lab-esito ko">' + e(err.message) + '</p>'; } }
      radice.innerHTML = U.avviso(S()) + '<div class="lab-filtro"><label>Materiale <select id="lm"><option value="">tutti</option>' + Object.keys(S().materiali).map(function (m) { return '<option' + (m === mat ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>' +
          ' <label class="chk"><input type="checkbox" id="le"' + (radice.dataset.esauriti === '1' ? ' checked' : '') + '> mostra anche i lotti esauriti</label></div>' +
        L.scheda('📦', 'Giacenza per lotto', 'MMBE · MSC3N', L.tabella(['Materiale', 'Lotto', 'Nato il', 'Origine', 'Colata / fornitore', 'Giacenza›', ''], vista.map(function (x) {
          return [x.mat, '<b>' + e(x.lotto) + '</b>', fd(x.data), ({'561': 'apertura', '101': 'entrata 101', '651': 'reso', '712': 'inventario', '602': 'rientro', '262': 'rientro'}[x.tipo] || x.tipo) + (x.rif ? ' · ' + e(x.rif) : ''), e(x.colata || '') + (x.fornitore ? ' · ' + x.fornitore : ''), n0(x.qta) + ' ' + um(x.mat),
            '<button type="button" class="lab-btn sec" data-lotto="' + e(x.mat + '|' + x.lotto) + '">Traccia</button>']; }), 'Nessun lotto.') +
          '<p class="lab-nota">Il ferro prende il lotto della <b>colata</b> scritta sul certificato del fornitore all\'entrata merci; le transenne prendono il lotto dell\'<b>ordine di produzione</b>. Le uscite consumano i lotti più vecchi (FIFO).</p>') + dett +
        L.scheda('🔎', 'Reclamo di un cliente: risali dalla consegna', 'MB56 a monte', '<div class="lab-filtro"><label>Consegna <select id="lc"><option value="">— scegli —</option>' + S().consegne.filter(function (c) { return c.tipo === 'LF' && c.lotti; }).map(function (c) { return '<option' + (c.numero === cons ? ' selected' : '') + ' value="' + c.numero + '">' + c.numero + ' · ' + e(U.nome(S(), c.cliente)) + ' · ' + c.qta + ' ' + c.materiale + '</option>'; }).join('') + '</select></label></div>' +
          (cons ? albero(LT.daConsegna(cons)) + serieCons(cons) : '<p class="lab-nota">Se un cliente segnala un difetto, dalla consegna risali ai lotti di transenne e alle colate di ferro; poi dal lotto di ferro scendi a valle per trovare <b>tutti</b> i clienti da avvisare (richiamo).</p>')) +
        L.scheda('🔢', 'Numeri di serie', 'IQ03 · profilo Z001 sulla TR-ALTA', L.tabella(['Materiale', 'Totale›', 'In magazzino›', 'Presso i clienti›', 'Altri›'], LT.serieRiepilogo().map(function (t) { return [t.mat, n0(t.totale), n0(t.magazzino || 0), n0(t.cliente || 0), n0(t.totale - (t.magazzino || 0) - (t.cliente || 0))]; }), 'Nessun materiale con numero di serie.') +
          '<div class="lab-filtro"><label>Numero di serie <input id="sn" value="' + e(radice.dataset.sn || '') + '" placeholder="SN000001" autocomplete="off"></label> <button type="button" class="lab-btn" id="snv">Visualizza (IQ03)</button></div>' + serieDett() +
          '<p class="lab-nota">La transenna alta ha il <b>profilo di numero di serie</b>: ogni pezzo riceve un numero all\'entrata (produzione o apertura) e lo porta fino al cliente. Il lotto dice «fatte insieme con quel ferro», il numero di serie dice «proprio quel pezzo»: serve per garanzie, collaudi e richiami mirati.</p>');
      radice.querySelectorAll('[data-lotto]').forEach(function (b) { b.onclick = function () { radice.dataset.lotto = this.dataset.lotto; rendi(); }; });
      radice.querySelector('#lm').onchange = function () { radice.dataset.mat = this.value; rendi(); };
      radice.querySelector('#le').onchange = function () { radice.dataset.esauriti = this.checked ? '1' : ''; rendi(); };
      radice.querySelector('#lc').onchange = function () { radice.dataset.cons = this.value; rendi(); };
      radice.querySelector('#snv').onclick = function () { radice.dataset.sn = radice.querySelector('#sn').value.trim().toUpperCase(); rendi(); };
      radice.querySelector('#sn').onkeydown = function (ev) { if (ev.key === 'Enter') radice.querySelector('#snv').click(); };
    },
    allocare: function () {
      if (!WM.attivo()) { radice.innerHTML = nonAttivo(); return; }
      var al = radice.dataset.al || WM.oggi(), x = WM.daAllocare(al), cartella = location.pathname.replace(/\/[^/]*$/, '/');
      var perMat = {}; x.righe.forEach(function (r) { perMat[r.mat] = (perMat[r.mat] || 0) + r.qta; });
      var vecchia = x.righe.reduce(function (m, r) { return Math.max(m, r.attesa); }, 0);
      var da = function (r) { return r.da === 'GR-ZONE' ? 'ricevimento (GR-ZONE)' : r.da === 'Q-ZONE' ? 'quarantena: merce sbloccata' : r.da; };
      radice.innerHTML = '<div class="lab-filtro"><label>Data di oggi <input type="date" id="al-data" value="' + e(al) + '"></label></div>' +
        '<div class="kpi4"><div><b>' + x.righe.length + '</b><span>UdC da mettere a posto</span></div><div><b>' + (x.righe.length ? vecchia + ' gg' : '—') + '</b><span>attesa più lunga</span></div>' +
        Object.keys(perMat).map(function (m) { return '<div><b>' + n0(perMat[m]) + ' ' + um(m) + '</b><span>' + m + ' in attesa</span></div>'; }).join('') + '</div>' +
        (x.orfani.length ? '<div class="lab-esito ko">⚠ In ricevimento ci sono ' + x.orfani.length + ' UdC <b>senza compito</b> di messa a posto (' + x.orfani.map(function (q) { return q.udc + ' · ' + n0(q.qta) + ' ' + q.mat; }).join(', ') + '): avvisa il capo magazzino, non spostarle a mano.</div>' : '') +
        L.scheda('📥', 'Merce arrivata da mettere a posto', '/SCWM/PRDI · messe a posto aperte', L.tabella(['Compito', 'Articolo', 'Quantità›', 'UdC', 'Da dove arriva', 'Va in (proposta)', 'Arrivata il', 'Attesa', 'Riferimento', ''], x.righe.map(function (r) {
          return [r.compito, '<b>' + r.mat + '</b>', n0(r.qta) + ' ' + um(r.mat), r.udc, da(r), '<b>' + r.a + '</b>', fd(r.arrivo),
            r.attesa ? '<span class="lab-bd ' + (r.attesa >= 2 ? 'rosso' : 'giallo') + '">' + r.attesa + (r.attesa === 1 ? ' giorno' : ' giorni') + '</span>' : '<span class="lab-bd verde">oggi</span>', e(r.rif),
            '<a class="lab-btn sec" href="' + cartella + 'rf?compito=' + r.compito + '">▶ Metti a posto</a>']; }), 'Niente da mettere a posto: tutta la merce arrivata è già a scaffale. 👍') +
          '<p class="lab-nota"><b>Perché è importante:</b> la merce in ricevimento è già nostra e già in contabilità, ma finché non è a scaffale <b>non si può prelevare</b> e intasa la zona di scarico. «Metti a posto» apre la pistola RF con quel compito: leggi origine, UdC e la destinazione proposta, poi conferma. La pagina non sposta niente da sola.</p>');
      radice.querySelector('#al-data').onchange = function () { radice.dataset.al = this.value; rendi(); };
    },
    arretrato: function () {
      var al = radice.dataset.al || WM.oggi(), a;
      try { a = WM.arretrato(al); } catch (err) { radice.innerHTML = '<div class="lab-esito ko">⛔ ' + e(err.message) + '</div>'; return; }
      var bd = function (x) { return '<span class="lab-bd ' + x.sem.cls + '">' + (x.sem.cls === 'rosso' ? '🔴 ' : x.sem.cls === 'arancio' ? '🟠 ' : x.sem.cls === 'giallo' ? '🟡 ' : x.sem.cls === 'verde' ? '🟢 ' : '') + x.sem.testo + '</span>'; };
      var riga = function (x) { return {cls: x.sem.cls === 'rosso' ? 'riga-ritardo' : '', celle: [bd(x), x.numero, e(x.chi), '<b>' + x.mat + '</b>', n0(x.qta) + ' ' + um(x.mat), x.scad ? fd(x.scad) : '—', e(x.punto)]}; };
      var testa = ['Stato', 'Documento', 'Chi', 'Articolo', 'Manca›', 'Data promessa', 'A che punto è'];
      radice.innerHTML = '<div class="lab-filtro"><label>Data di oggi <input type="date" id="ar-data" value="' + e(a.al) + '"></label> <span class="lab-nota">🔴 in ritardo · 🟠 scade oggi · 🟡 scade entro 3 giorni · 🟢 in tempo</span></div>' +
        '<div class="kpi4"><div><b>' + a.ritardi.clienti + '</b><span>consegne ai clienti in ritardo</span></div><div><b>' + a.ritardi.fornitori + '</b><span>arrivi dai fornitori in ritardo</span></div>' +
        '<div><b>' + a.ritardi.produzione + '</b><span>ordini di produzione in ritardo</span></div><div><b>' + a.ritardi.lavoro + '</b><span>compiti di magazzino arretrati</span></div></div>' +
        L.scheda('🚚', '1 · Clienti che aspettano la merce', 'VL10 · VA05 · ordini da consegnare', L.tabella(testa, a.clienti.map(riga), 'Nessun ordine cliente da consegnare.') +
          '<p class="lab-nota">Data promessa = data di consegna richiesta dal cliente. Un ordine resta qui finché la merce non è partita (uscita merci).</p>') +
        L.scheda('🏭', '2 · Fornitori: merce che deve arrivare', 'ME2M · ordini d’acquisto aperti', L.tabella(testa, a.fornitori.map(riga), 'Nessun ordine d’acquisto da ricevere.') +
          '<p class="lab-nota">Data promessa = data di consegna prevista scritta nell’ordine d’acquisto (ME21N o assegnazione dell’offerta). Se manca, la riga è grigia: chiedi la data al fornitore.</p>') +
        L.scheda('⚙️', '3 · Produzione: pezzi che devono entrare a magazzino', 'COOIS · data di fine pianificata', L.tabella(testa, a.produzione.map(riga), 'Nessun ordine di produzione aperto.')) +
        L.scheda('📋', '4 · Lavoro di magazzino arretrato', '/SCWM/MON · compiti aperti', L.tabella(['Stato', 'Compito', 'Tipo', 'Articolo', 'Quantità›', 'Da', 'A', 'Creato il'], a.lavoro.map(function (t) {
          return {cls: t.sem.cls === 'rosso' ? 'riga-ritardo' : '', celle: [bd(t), t.numero, t.tipo, '<b>' + t.mat + '</b>', n0(t.qta) + ' ' + um(t.mat), t.da, t.a, fd(t.creato)]}; }), WM.attivo() ? 'Nessun compito aperto: il magazzino è in pari.' : 'WMS non attivo.') +
          '<p class="lab-nota">Un compito aperto da ieri o prima è lavoro rimasto indietro: la merce è ferma a metà strada. Si chiude con la pistola RF.</p>') +
        (a.viaggi.length ? L.scheda('🚚', '5 · Merce in viaggio tra depositi', 'UB · 351 / 101', L.tabella(testa, a.viaggi.map(riga)) + '<p class="lab-nota">Data promessa = arrivo previsto scritto nel trasferimento. Finché non arriva, la merce non è né qua né là.</p>') : '') +
        '<p class="lab-nota"><b>Come si legge:</b> parti dalle righe rosse, poi arancio e gialle. È solo una lettura: per recuperare si usano consegne e spedizione, entrata merci, produzione e pistola RF.</p>';
      radice.querySelector('#ar-data').onchange = function () { radice.dataset.al = this.value; rendi(); };
    },
    scorte: function () {
      var tutte = WM.scorte(), sotto = tutte.filter(function (x) { return x.stato === 'riordina'; }), s4 = location.pathname.replace(/\/magazzino\/[^/]*$/, '/');
      var bd = {riordina: '<span class="lab-bd rosso">🔴 SOTTO SCORTA: riordina</span>', 'in arrivo': '<span class="lab-bd giallo">🟡 sotto il minimo, già in arrivo</span>', ok: '<span class="lab-bd verde">🟢 sopra il minimo</span>', nessuno: '<span class="lab-bd grigio">minimo non impostato</span>'};
      radice.innerHTML = '<div class="lab-filtro"><a class="lab-btn" href="'+e(s4+'magazzino/monitor?vista=inventory')+'">Apri Inventory Optimization · ABC/XYZ e riordino dinamico</a></div>'+(sotto.length ? '<div class="lab-esito ko">⚠ <b>' + sotto.length + (sotto.length === 1 ? ' materiale sotto' : ' materiali sotto') + ' la scorta minima:</b> ' + sotto.map(function (x) { return x.mat + ' → riordina ' + n0(x.proposta) + ' ' + x.um; }).join(' · ') + '</div>' : '') +
        '<div class="lab-griglia">' + L.scheda('📉', 'Imposta la scorta minima', 'MM02 · punto di riordino', L.modulo('sm', [['materiale', 'Materiale', 'select', radice.dataset.mat || 'FERRO', Object.keys(S().materiali).map(function (m) { return [m, m + ' — ' + S().materiali[m].nome + ' (' + S().materiali[m].um + ')']; })],
          ['minimo', 'Scorta minima (punto di riordino)', 'num'], ['massimo', 'Scorta massima (vuoto = riporta al minimo)', 'num']], [['sm', 'Salva la scorta minima']])) +
        L.scheda('🧠', 'Come ragiona il sistema', '', '<ol class="lab-elenco"><li><b>Libera</b> = giacenza − merce bloccata − merce sul camion o nel deposito esterno.</li><li><b>In arrivo</b> = ordini d’acquisto non ancora ricevuti + pezzi degli ordini di produzione non ancora versati.</li>' +
          '<li>Se <b>libera + in arrivo</b> è sotto la <b>scorta minima</b> → 🔴 riordina.</li><li><b>Proposta</b> = scorta massima (o minima) − libera − in arrivo.</li><li>Il sistema <b>propone</b>: la richiesta d’acquisto o l’ordine di produzione li fai tu.</li></ol>') + '</div>' +
        L.scheda('📦', 'Scorte e semaforo', 'MD04 · MMBE', L.tabella(['Materiale', 'Giacenza›', 'di cui bloccata›', 'in viaggio o nel deposito›', 'Libera in W100›', 'In arrivo›', 'Libera + in arrivo›', 'Minima›', 'Massima›', 'Stato', 'Proposta di riordino›'], tutte.map(function (x) {
          return {cls: x.stato === 'riordina' ? 'riga-ritardo' : '', celle: ['<b>' + x.mat + '</b> ' + e(x.nome), n0(x.giacenza) + ' ' + x.um, x.bloccata ? n0(x.bloccata) : '0', x.fuori ? n0(x.fuori) : '0', n0(x.libera), n0(x.arrivo), '<b>' + n0(x.disponibile) + '</b>',
            x.min == null ? '—' : n0(x.min), x.max == null ? '—' : n0(x.max), bd[x.stato], x.proposta ? '<b>' + n0(x.proposta) + ' ' + x.um + '</b>' : '']}; }))) +
        (sotto.length ? L.scheda('🛒', 'Proposte di riordino', 'da trasformare a mano', '<ul class="lab-elenco">' + sotto.map(function (x) {
          return '<li><b>' + x.mat + '</b>: ' + n0(x.proposta) + ' ' + x.um + ' → ' + (x.azione === 'acquisto' ? '<a href="' + s4 + 'acquisti/richieste">richiesta d’acquisto (ME51N)</a> e poi ordine al fornitore' : '<a href="' + s4 + 'produzione/ordini">ordine di produzione (CO01)</a>') + '</li>'; }).join('') + '</ul>' +
          '<p class="lab-nota">Prima di ordinare controlla i fabbisogni dei clienti e della produzione: la scorta minima protegge dagli imprevisti, non sostituisce il calcolo del fabbisogno.</p>') : '');
      L.collega(radice, 'sm', {sm: function (v) { radice.dataset.mat = v.materiale; return WM.impostaScorta(v); }}, rendi);
    },
    depositi: function () {
      if (!WM.attivo()) { radice.innerHTML = nonAttivo(); return; }
      var tr = WM.trasferimenti(), pl = WM.perLuogo(), mats = Object.keys(S().materiali).map(function (m) { return [m, m + ' — ' + S().materiali[m].nome + ' (' + S().materiali[m].um + ')']; });
      var etT = function (t) { return t.numero + ' · ' + t.da + ' → ' + t.a + ' · ' + n0(t.spedito || t.qta) + ' ' + t.mat; };
      var pronti = tr.filter(function (t) { return WM.statoTrasf(t).codice === 'pronto'; }), viaggio = tr.filter(function (t) { return t.partito && !t.arrivato; });
      var bd = {prelievo: 'giallo', pronto: 'blu', viaggio: 'arancio', arrivato: 'verde'};
      var tot = function (k) { return pl.filter(function (x) { return x[k] > 0; }).map(function (x) { return n0(x[k]) + ' ' + x.um + ' ' + x.mat; }).join(' · ') || 'niente'; };
      radice.innerHTML = '<div class="lab-esito dep-idea"><b>🚚 LA MERCE SUL CAMION NON È NÉ QUA NÉ LÀ.</b> Quando mandiamo merce al deposito esterno (o la riportiamo indietro) per qualche giorno non è più nel magazzino W100 e non è ancora arrivata: <b>è nostra</b> e resta nel magazzino contabile, ma <b>non si può vendere né prelevare</b>. Il sistema la tiene in un posto apposta: «merce in viaggio».</div>' +
        '<div class="kpi4"><div><b>' + viaggio.length + '</b><span>camion in viaggio</span></div><div><b>' + e(tot('viaggio')) + '</b><span>sul camion: né qua né là</span></div><div><b>' + e(tot('d200')) + '</b><span>nel deposito esterno D200</span></div></div>' +
        '<div class="lab-griglia">' +
        L.scheda('1️⃣', 'Crea il trasferimento', 'ME21N tipo UB · ordine di trasferimento', L.modulo('ub', [['da', 'Da dove parte', 'select', 'W100', [['W100', 'dal magazzino W100 al deposito esterno D200'], ['D200', 'dal deposito esterno D200 al magazzino W100']]], ['materiale', 'Materiale', 'select', 'TR-PED', mats],
          ['qta', 'Quantità da trasferire', 'num'], ['data', 'Data', 'date'], ['consegna', 'Arrivo previsto (facoltativo)', 'date']], [['ub', 'Crea il trasferimento']]) +
          '<p class="lab-nota">Da W100 nascono i compiti di prelievo (FIFO) verso la banchina GI-ZONE: confermali con la pistola RF.</p>') +
        L.scheda('2️⃣', 'Carica il camion: uscita 351', 'VL10B · MIGO 351', L.modulo('us', [['trasferimento', 'Trasferimento pronto', 'select', '', U.lista(pronti, etT, '— nessun trasferimento pronto —')], ['data', 'Data di partenza', 'date']], [['us', 'Registra l’uscita 351 (merce in viaggio)']]) +
          '<p class="lab-nota">Da qui la merce è «in viaggio»: esce dal magazzino di partenza, non entra ancora in quello di arrivo.</p>') +
        L.scheda('3️⃣', 'Ricevi all’arrivo: entrata 101', 'MIGO 101 · con riferimento al trasferimento', L.modulo('er', [['trasferimento', 'Trasferimento in viaggio', 'select', '', U.lista(viaggio, etT, '— niente in viaggio —')], ['qta', 'Quantità contata all’arrivo (vuoto = tutta)', 'num'], ['data', 'Data di arrivo', 'date']], [['er', 'Registra l’entrata 101']]) +
          '<p class="lab-nota">Se all’arrivo manca qualcosa, la differenza va nella zona 999 e si registra con l’inventario (LI21).</p>') + '</div>' +
        L.scheda('📋', 'Trasferimenti tra depositi', 'ME2M · MB5T merce in transito', L.tabella(['Trasferimento', 'Data', 'Da → a', 'Materiale', 'Quantità›', 'Arrivo previsto', 'Partito', 'Arrivato', 'Stato'], tr.slice().reverse().map(function (t) {
          var st = WM.statoTrasf(t);
          return [t.numero, fd(t.data), t.da + ' → ' + t.a, '<b>' + t.mat + '</b>', n0(t.spedito || t.qta) + ' ' + um(t.mat) + (t.diff ? ' (mancano ' + n0(t.diff) + ')' : ''), t.consegna ? fd(t.consegna) : '—', t.partito ? fd(t.partito) : '', t.arrivato ? fd(t.arrivato) : '', '<span class="lab-bd ' + bd[st.codice] + '">' + (st.codice === 'viaggio' ? '🚚 ' : '') + e(st.testo) + '</span>']; }), 'Nessun trasferimento.')) +
        L.scheda('📦', 'Dove sono le scorte: per luogo', 'MMBE · per deposito', L.tabella(['Materiale', 'Magazzino W100›', '🚚 In viaggio›', 'Deposito D200›', 'Totale contabile›'], pl.map(function (x) {
          return [x.mat, n0(x.w100) + ' ' + x.um, x.viaggio ? '<b>' + n0(x.viaggio) + '</b>' : '0', n0(x.d200), n0(x.contabile) + ' ' + x.um]; })) +
          '<p class="lab-nota">W100 + in viaggio + D200 = totale contabile: la merce cambia posto, non proprietario. Per questo non c’è nessuna scrittura. Solo la merce in W100 si può vendere e prelevare dal magazzino principale. La rete dei depositi (quanti depositi, dove, quanta scorta in ciascuno) si studia nella MasterSupplyChain Academy.</p>');
      L.collega(radice, 'ub', {ub: WM.creaTrasferimento}, rendi);
      L.collega(radice, 'us', {us: WM.spedisciTrasferimento}, rendi);
      L.collega(radice, 'er', {er: WM.riceviTrasferimento}, rendi);
    },
  };
  // WM classico ed EWM: tabella di confronto, Stock Room Management ed esercizio di riconoscimento (nessuna registrazione)
  var CONFRONTO = [
    ['Numero di magazzino', '3 caratteri (es. 100)', '4 caratteri (es. W100, come il nostro)', 'struttura', 'Struttura e attivazione'],
    ['Struttura: tipo, sezione, ubicazione', 'LS01N · LS26', 'stessi termini; in più aree di attività e tipi di processo di magazzino', 'mappa', 'Mappa delle ubicazioni'],
    ['Che cosa chiede di muovere merce', 'fabbisogno di trasferimento (LB01 · LB10)', 'richiesta di magazzino: consegna in entrata /SCWM/PRDI, in uscita /SCWM/PRDO', 'scwm', 'Monitor EWM: consegne in entrata e in uscita'],
    ['Il documento che fa muovere la merce', 'ordine di trasferimento (LT01 crea · LT12 conferma)', 'compito di magazzino (/SCWM/ADPROD o /SCWM/ADHU crea · /SCWM/TO_CONF conferma), raccolti in ordini di magazzino', 'compiti', 'Compiti di magazzino'],
    ['Lavorare con la pistola', 'LM00 (RF classico)', '/SCWM/RFUI (RF framework)', 'rf', 'Pistola RF'],
    ['Vedere tutto il magazzino', 'LX02 · LS26 · LL01', '/SCWM/MON (monitor del magazzino)', 'scwm', 'Monitor EWM e ordini di magazzino'],
    ['Confronto scorte gestionale ↔ magazzino', 'LX23', '/SCWM/ERP_STOCKCHECK', 'monitor', 'Monitor del magazzino'],
    ['Cambio di stato della merce (bloccata, libera)', 'LU04 · LQ02', '/SCWM/POST', 'bloccato', 'Merce bloccata e danneggiata'],
    ['Prelievo a ondate', 'VL35', '/SCWM/WAVE', 'innovazione/ondate', 'Prelievo a ondate'],
    ['Imballo e unità di movimentazione', 'VL02N · HU02', '/SCWM/PACK', 'spedizione/imballo', 'Imballo e SSCC'],
    ['Riapprovvigionamento delle ubicazioni', 'LP21', '/SCWM/REPL', 'scorte', 'Scorta minima e riordino'],
    ['Collocazione ottimale (slotting)', '— (non c\'è)', '/SCWM/SLOT · /SCWM/REARR', 'innovazione/slotting', 'Slotting ABC'],
    ['Inventario fisico', 'LI01N crea · LI11N conta · LI20/LI21 differenze', '/SCWM/PI_CREATE · /SCWM/PI_COUNT · /SCWM/PI_PROCESS · /SCWM/DIFF_ANALYZER', 'inventario/', 'Documenti d\'inventario']];
  var QUIZ = [
    ['Devi confermare che il magazziniere ha messo il pallet nell\'ubicazione proposta.', '/SCWM/TO_CONF', ['/SCWM/TO_CONF', '/SCWM/PRDI', '/SCWM/MON', 'LT12'], 'In EWM si conferma il <b>compito di magazzino</b> con /SCWM/TO_CONF (o dalla pistola /SCWM/RFUI). LT12 è la stessa cosa nel WM classico: in S/4HANA con EWM non si usa.'],
    ['Il capo magazzino vuole vedere in un colpo solo compiti aperti, scorte per ubicazione e consegne in corso.', '/SCWM/MON', ['/SCWM/MON', 'LX02', '/SCWM/WAVE', 'MMBE'], '/SCWM/MON è il <b>monitor del magazzino</b>: un albero con tutti gli oggetti (scorte, compiti, ordini, consegne). LX02 dava solo le scorte per ubicazione del WM classico; MMBE è la panoramica di gestione materiali, senza ubicazioni.'],
    ['Arriva un camion: chi crea il documento che dice al magazzino cosa sta per entrare?', '/SCWM/PRDI', ['/SCWM/PRDI', '/SCWM/PRDO', 'LB01', '/SCWM/PACK'], 'L\'entrata merci dal fornitore diventa in EWM una <b>consegna in entrata</b> (/SCWM/PRDI). PRDO è la consegna in <b>uscita</b>; LB01 è il fabbisogno di trasferimento del WM classico.'],
    ['Venti ordini cliente da prelevare insieme, con un giro solo del carrello.', '/SCWM/WAVE', ['/SCWM/WAVE', 'VL35', '/SCWM/REPL', '/SCWM/POST'], 'Le <b>ondate</b> in EWM si gestiscono con /SCWM/WAVE. VL35 era l\'ondata di prelievo del WM classico; REPL riempie le ubicazioni, POST cambia lo stato della merce.'],
    ['La merce resa dal cliente è danneggiata: va messa in stato bloccato senza spostarla.', '/SCWM/POST', ['/SCWM/POST', '/SCWM/ADHU', 'LU04', '/SCWM/ERP_STOCKCHECK'], 'Un <b>cambio di stato</b> senza movimento fisico in EWM si registra con /SCWM/POST. ADHU crea un compito di movimento (sposta la merce); LU04 è il cambio di stato del WM classico.'],
    ['A fine anno vuoi controllare che le quantità del gestionale e quelle del magazzino coincidano.', '/SCWM/ERP_STOCKCHECK', ['/SCWM/ERP_STOCKCHECK', '/SCWM/DIFF_ANALYZER', 'LX23', '/SCWM/MON'], '/SCWM/ERP_STOCKCHECK confronta le scorte della gestione materiali con quelle del magazzino. L\'analizzatore delle differenze (DIFF_ANALYZER) serve dopo l\'inventario, per registrare le differenze contate.'],
    ['Gli articoli di classe A sono nelle ubicazioni più lontane: vuoi che il sistema proponga dove spostarli.', '/SCWM/SLOT', ['/SCWM/SLOT', '/SCWM/REPL', '/SCWM/WAVE', 'LP21'], 'Lo <b>slotting</b> (/SCWM/SLOT, poi /SCWM/REARR per i movimenti) calcola l\'ubicazione migliore in base a rotazione e misure. Nel WM classico non esisteva: è uno dei motivi per passare a EWM.'],
    ['Hai contato le ubicazioni del corridoio 3 e devi registrare le quantità trovate.', '/SCWM/PI_COUNT', ['/SCWM/PI_COUNT', '/SCWM/PI_CREATE', 'LI11N', '/SCWM/DIFF_ANALYZER'], 'Il <b>conteggio</b> si registra con /SCWM/PI_COUNT. Prima si crea il documento (PI_CREATE), dopo si chiudono le differenze (PI_PROCESS e DIFF_ANALYZER). LI11N è il conteggio del WM classico.']];
  PAGINE.ewm = function () {
    var base = window.location.pathname.split('/s4/')[0] + '/s4/', link = function (d, t) { return '<a href="' + base + (d.indexOf('/') >= 0 ? d : 'magazzino/' + d) + '">' + e(t) + ' →</a>'; };
    radice.innerHTML =
      L.scheda('🔀', 'Due strade per lo stesso magazzino', 'LE-WM · Stock Room · EWM',
        '<p>Il magazzino a ubicazioni di SAP ha due generazioni. Il <b>WM classico</b> (LE-WM) è nato con R/3 ed ECC: codici LTxx, LSxx, LIxx. <b>EWM</b> (Extended Warehouse Management) è la soluzione strategica di S/4HANA: codici /SCWM/… e, in più, slotting, ondate, gestione delle risorse e automazione.</p>' +
        '<p>Dentro S/4HANA il WM classico è stato tollerato solo come «compatibilità»: per la maggior parte dei clienti i diritti d\'uso sono scaduti il <b>31/12/2025</b>; per S/4HANA installato in azienda SAP ha concesso una proroga finale fino a <b>fine maggio 2026</b> (nota SAP 2269324). Oggi un\'azienda su S/4HANA sceglie fra <b>EWM</b> (integrato nello stesso sistema o separato) e, per i magazzini semplici, <b>Stock Room Management</b>.</p>' +
        '<p class="lab-nota">Nel nostro simulatore le pagine del sistema integrato lavorano come EWM (magazzino W100 a 4 caratteri, compiti di magazzino, monitor, pistola RF, ondate, slotting); accanto trovi anche i codici del WM classico, perché molte aziende italiane li usano ancora su ECC e li vedrai nei colloqui e nei manuali.</p>') +
      L.scheda('📑', 'Tabella di confronto: stessa attività, due codici', 'ECC → S/4HANA',
        L.tabella(['Attività', 'WM classico (ECC)', 'EWM in S/4HANA', 'Lo provi qui'], CONFRONTO.map(function (r) { return [r[0], '<code>' + e(r[1]) + '</code>', '<code>' + e(r[2]) + '</code>', link(r[3], r[4])]; })) +
        '<p class="lab-nota">Il concetto più importante da ricordare: in ECC la merce si muove con l\'<b>ordine di trasferimento</b>; in EWM con il <b>compito di magazzino</b>, che viene raccolto in <b>ordini di magazzino</b> (il «giro» assegnato a un magazziniere). Il fabbisogno di trasferimento del WM classico diventa la <b>richiesta di magazzino</b>, cioè la consegna in entrata o in uscita.</p>') +
      L.scheda('🏪', 'Stock Room Management: il WM classico ridotto', 'magazzini semplici',
        '<p>È il WM classico che resta usabile in S/4HANA, ma <b>senza</b>: gestione di compiti e risorse (TRM), interfaccia verso impianti automatici, servizi a valore aggiunto, gestione del piazzale e cross-docking. SAP non lo sviluppa più: va bene per un piccolo magazzino manuale, non per un centro di distribuzione.</p>' +
        '<p class="lab-nota">Esempio concreto: il magazzino ricambi di un\'officina con 3 scaffali può restare su Stock Room Management; il magazzino della Ferro &amp; Transenne, con pistole RF, ondate di prelievo e SSCC, va su EWM.</p>') +
      L.scheda('🎯', 'Prova: quale codice useresti in EWM?', '8 domande · correzione spiegata',
        QUIZ.map(function (q, i) {
          return '<div class="lab-mod" data-quiz="' + i + '" style="margin:10px 0;padding:10px;border:1px solid #d9e2ec;border-radius:8px"><p><b>' + (i + 1) + '.</b> ' + e(q[0]) + '</p>' +
            '<label><span>Codice EWM</span><select id="ewm-q' + i + '"><option value="">— scegli —</option>' + q[2].map(function (o) { return '<option>' + e(o) + '</option>'; }).join('') + '</select></label> ' +
            '<button type="button" class="lab-btn sec" data-ver="' + i + '">Verifica</button><div class="lab-esito" id="ewm-e' + i + '"></div></div>';
        }).join('') + '<p class="lab-nota" id="ewm-punti">Risposte giuste: 0 su 8.</p>');
    var giuste = {};
    radice.querySelectorAll('[data-ver]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.dataset.ver, q = QUIZ[i], v = radice.querySelector('#ewm-q' + i).value, out = radice.querySelector('#ewm-e' + i);
        if (!v) { L.esito(out, false, 'Scegli prima un codice.'); return; }
        giuste[i] = v === q[1];
        L.esito(out, v === q[1], (v === q[1] ? '✓ Giusto. ' : '✗ Non è ' + e(v) + ': la risposta è <b>' + e(q[1]) + '</b>. ') + q[3]);
        radice.querySelector('#ewm-punti').textContent = 'Risposte giuste: ' + Object.keys(giuste).filter(function (k) { return giuste[k]; }).length + ' su 8.';
      });
    });
  };
  // EWM in S/4HANA: monitor ad albero, richieste di magazzino, ordini di magazzino, risorse, conferma dell'ordine intero
  PAGINE.scwm = function () {
    if (!WM.attivo()) { radice.innerHTML = nonAttivo(); return; }
    var X = window.EWM4, nodo = ls('msa-scwm-nodo') || 'wo';
    var tutti = X.ordini(), aperti = tutti.filter(function (o) { return !X.chiuso(o); });
    var ultima = W().compiti.reduce(function (d, t) { return [t.creato, t.confermato || ''].reduce(function (a, b) { return b > a ? b : a; }, d); }, S().avviato || '');
    var avv = X.avvisi(ultima), entr = X.inEntrata(), usc = X.inUscita();
    var etichWO = function (o) { return o.numero + ' · ' + o.coda + ' · ' + o.area + ' · ' + o.compiti.length + ' compiti · ' + X.stato(o) + (o.risorsa ? ' · ' + o.risorsa : ''); };
    var RIS = ['MAG01 Marco', 'MAG02 Sara', 'MAG03 Luca', 'MAG04 Giulia'];
    var conta = {prdi: entr.length, prdo: usc.length, wo: aperti.length + ' aperti su ' + tutti.length, wt: WM.aperti().length, stock: WM.quanti().length, risorse: RIS.length, avvisi: avv.length};
    var albero = '<div style="min-width:240px;border-right:1px solid #d9e2ec;padding-right:10px">' + X.NODI.map(function (x) {
      return '<button type="button" class="lab-btn ' + (x[0] === nodo ? '' : 'sec') + '" data-nodo="' + x[0] + '" style="display:block;width:100%;text-align:left;margin:4px 0">' + (x[0] === nodo ? '▾ ' : '▸ ') + e(x[1]) + ' <small>(' + conta[x[0]] + ')</small><br><small><code>' + x[2] + '</code></small></button>'; }).join('') + '</div>';
    var tab = {
      prdi: function () { return L.tabella(['Documento (entrata merci)', 'Data', 'Materiali', 'Q.tà›', 'Compiti›', 'Aperti›', 'Stato'], entr.map(function (d) { return [d.documento, fd(d.data), d.materiali, n0(d.qta), d.compiti, d.aperti, d.aperti ? '<b>' + d.stato + '</b>' : d.stato]; }), 'Nessuna consegna in entrata: registra un\'entrata merci (MIGO 101) con il WMS attivo.') +
        '<p class="lab-nota">In EWM l\'entrata non nasce in magazzino: l\'ordine d\'acquisto genera la <b>consegna in entrata</b>, il camion arriva, si registra l\'entrata e nascono i compiti di <b>messa a posto</b> dalla zona di ricevimento (902) agli scaffali.</p>'; },
      prdo: function () { return L.tabella(['Consegna in uscita', 'Data', 'Cliente', 'Materiale', 'Q.tà›', 'Prelevato›', 'Compiti aperti›', 'Stato'], usc.map(function (d) { return [d.documento, fd(d.data), e(U.nome(S(), d.cliente)), d.materiale, n0(d.qta), n0(d.prelevato), d.aperti, '<b>' + d.stato + '</b>']; }), 'Nessuna consegna in uscita gestita a magazzino.') +
        '<p class="lab-nota">La consegna di vendita (VL01N) diventa in EWM una <b>consegna in uscita</b>: da lì nascono i compiti di prelievo, eventualmente raccolti in un\'<b>ondata</b> (/SCWM/WAVE). Quando tutto è in zona spedizione si registra l\'<b>uscita merci</b> sulla consegna in uscita (/SCWM/PRDO; qui VL02N): è il momento in cui cambia la contabilità. Attenzione: /SCWM/ADGI è un\'altra cosa, l\'uscita merci <b>non pianificata</b> senza consegna (rottamazione, campioni).</p>'; },
      wo: function () { return L.tabella(['Ordine di magazzino', 'Coda', 'Processo', 'Area di attività', 'Documento', 'Creato', 'Compiti', 'Risorsa', 'Stato'], tutti.slice().reverse().map(function (o) { return [o.numero, o.coda, o.processo, o.area, o.rif, fd(o.creato), o.compiti.join(', '), e(o.risorsa || '—'), /^C/.test(X.stato(o)) ? X.stato(o) : '<b>' + X.stato(o) + '</b>']; }), 'Nessun ordine di magazzino.') +
        '<p class="lab-nota">Regola di creazione: stessi tipo di processo, documento, area di attività e giorno, al massimo ' + X.MAX + ' compiti per ordine. L\'ordine di magazzino è il «pacchetto di lavoro» che si dà a un magazziniere: un giro tra gli scaffali, non un pallet alla volta.</p>'; },
      wt: function () { return tabCompiti(WM.aperti(), 'Nessun compito aperto.'); },
      stock: function () { return L.tabella(['Ubicazione', 'Tipo', 'Materiale', 'Q.tà›', 'UdC', 'Entrato il', 'Riservato da compiti›'], WM.quanti().slice().sort(function (a, b) { return a.ubic < b.ubic ? -1 : 1; }).map(function (q) { return [q.ubic, (W().ubicazioni[q.ubic] || {}).tipo || '', q.mat, n0(q.qta) + ' ' + um(q.mat), q.udc, fd(q.data), n0(WM.riservato(q.id))]; }), 'Magazzino vuoto.'); },
      risorse: function () { return L.tabella(['Risorsa', 'Ordini assegnati aperti›', 'Compiti confermati›'], RIS.map(function (r) { return [r, aperti.filter(function (o) { return o.risorsa === r; }).length, W().compiti.filter(function (t) { return t.risorsa === r; }).length]; })) +
        L.tabella(['Coda', 'Ordini aperti›', 'Compiti aperti›'], ['INBOUND', 'OUTBOUND', 'PRODUZIONE', 'INTERNO'].map(function (c) { var o = aperti.filter(function (x) { return x.coda === c; }); return [c, o.length, o.reduce(function (t, x) { return t + X.compiti(x).filter(function (k) { return k.stato === 'aperto'; }).length; }, 0)]; })) +
        '<p class="lab-nota">Le <b>code</b> dividono il lavoro: chi è al ricevimento vede la coda INBOUND, chi prepara le spedizioni la OUTBOUND. Assegnando un ordine a un magazziniere, la sua pistola RF glielo propone per primo.</p>'; },
      avvisi: function () { return L.tabella(['Gravità', 'Avviso'], avv.map(function (a) { return [a.gravita === 'alta' ? '<b style="color:#b00">alta</b>' : a.gravita, e(a.testo)]; }), '✓ Nessun avviso: il magazzino è in ordine.') + '<p class="lab-nota">Gli avvisi si contano rispetto all\'ultimo movimento del magazzino (' + fd(ultima) + '): compiti fermi da più di 2 giorni, differenze da registrare, quadratura con la contabilità, consegne prelevate senza uscita merci.</p>'; }
    };
    radice.innerHTML = nonAttivo() + '<div class="kpi4"><div><b>' + aperti.length + '</b><span>ordini di magazzino aperti</span></div><div><b>' + WM.aperti().length + '</b><span>compiti aperti</span></div><div><b>' + entr.filter(function (d) { return d.aperti; }).length + '</b><span>entrate da mettere a posto</span></div><div><b>' + usc.filter(function (d) { return !/registrata/.test(d.stato); }).length + '</b><span>uscite non ancora spedite</span></div><div><b>' + avv.length + '</b><span>avvisi</span></div></div>' +
      L.scheda('🌳', 'Monitor del magazzino W100', '/SCWM/MON', '<div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">' + albero + '<div style="flex:1;min-width:320px"><h4 style="margin:4px 0 8px">' + e(X.NODI.find(function (x) { return x[0] === nodo; })[1]) + '</h4>' + tab[nodo]() + '</div></div>') +
      '<div class="lab-griglia">' +
      L.scheda('👷', 'Assegna l\'ordine a una risorsa', '/SCWM/MON › Risorse', L.modulo('wr', [['ordine', 'Ordine di magazzino', 'select', '', U.lista(aperti, etichWO, '— nessun ordine di magazzino aperto —')], ['risorsa', 'Magazziniere', 'select', RIS[0], RIS.map(function (r) { return [r, r]; })]], [['wr', 'Assegna']])) +
      L.scheda('✅', 'Conferma l\'ordine intero', '/SCWM/TO_CONF', L.modulo('wc', [['ordine', 'Ordine di magazzino', 'select', '', U.lista(aperti, etichWO, '— nessun ordine di magazzino aperto —')], ['data', 'Data di conferma', 'date']], [['wc', 'Conferma tutti i compiti']]) +
        '<p class="lab-nota">Conferma da scrivania tutti i compiti dell\'ordine, come se il magazziniere avesse finito il giro: ogni compito passa dagli stessi controlli della pistola (ubicazioni bloccate, quantità, date). Per imparare a leggere ubicazioni e UdC usa la <b>Pistola RF</b>.</p>') + '</div>';
    radice.querySelectorAll('[data-nodo]').forEach(function (b) { b.addEventListener('click', function () { ls('msa-scwm-nodo', b.dataset.nodo); rendi(); }); });
    L.collega(radice, 'wr', {wr: X.assegnaRisorsa}, rendi);
    L.collega(radice, 'wc', {wc: X.confermaOrdine}, rendi);
  };
  // La ragioneria del magazzino: il libro giornale spiegato (giornale-magazzino.js), sola lettura
  PAGINE.giornale = function () {
    if (window.WMGiornale) window.WMGiornale.render(radice, N, L);
    else radice.innerHTML = '<div class="lab-esito ko">Pagina del libro giornale non caricata: ricarica la pagina.</div>';
  };
  function rendi() {
    (PAGINE[C.pagina] || PAGINE.struttura)();
    radice.insertAdjacentHTML('afterbegin', window.WMGuida.pagina(C.pagina));
    window.WMGuida.rfCampi(radice);
  }
  rendi();
})();

