/* Laboratorio «Ragioneria avanzata» — una funzione per ogni pagina HTML del blueprint (casi, giornale).
   Ogni pagina si ridisegna dopo una registrazione: il pannello «Cosa è successo nel sistema?» (guida/static/cosa-successo.js)
   compare sotto l'esito verde e spiega saldi prima → dopo, stato del documento e scrittura in partita doppia. */
(function () {
  'use strict';
  var L = window.LabMotore, X = window.VAR, C = window.LAB_PAGINA || {};
  var M = X.avvia(C.chiave);
  var radice = document.getElementById('lab');
  if (!radice) return;
  var e = L.esc, eur = L.eur, fd = L.fd;
  var S = function () { return M.S.var; };
  var casoAttivo = 0;

  function schedeCasi(casi, selezionato) {
    return '<div class="var-casi" role="tablist" aria-label="Scegli il caso pratico">' + casi.map(function (c) {
      var fatte = c.operazioni.filter(function (o) { return S().fatte[o.id]; }).length, ok = S().verificati[c.n];
      return '<button type="button" role="tab" class="lab-btn' + (selezionato === c.n ? '' : ' sec') + '" data-caso="' + c.n + '" aria-selected="' + (selezionato === c.n) + '">' +
        c.icona + ' Caso ' + c.n + ' · ' + e(c.titolo) + ' <small>(' + (ok ? '✅ superato' : fatte + '/' + c.operazioni.length) + ')</small></button>';
    }).join(' ') + '</div>';
  }
  function tabellaScrittura(reg) {
    return L.tabella(['Conto', 'Descrizione', 'Dare›', 'Avere›', 'Perché'], reg.righe.map(function (r) {
      return [e(r.conto), e(X.nomeConto(r.conto)), r.dareAvere === 'DARE' ? eur(r.importo) : '', r.dareAvere === 'AVERE' ? eur(r.importo) : '', e(r.testo || '')];
    }));
  }
  function schedaOperazione(c, op, k) {
    var fatta = S().fatte[op.id], reg = fatta && M.S.registrazioni.filter(function (r) { return r.id === fatta; })[0];
    var bloccata = c.operazioni.slice(0, k).some(function (o) { return !S().fatte[o.id]; });
    var testa = (fatta ? '✅ ' : bloccata ? '🔒 ' : '👉 ') + (k + 1) + '. ' + e(op.titolo);
    var corpo = '<p><b>Data:</b> ' + fd(op.data) + ' · <b>Documento:</b> ' + e(op.doc) + '</p>' +
      (c.prova ? '' : '<p class="lab-nota"><b>Che cosa succede in azienda:</b> ' + e(op.cosa) + '</p>') + window.VAR_DOCUMENTI.html(c, op);
    if (fatta && reg) {
      var ultima = M.S.registrazioni.length && M.S.registrazioni[M.S.registrazioni.length - 1].id === reg.id;
      corpo += (ultima ? '<p class="lab-esito ok">✓ Registrato adesso: scrittura <b>n. ' + reg.id + '</b>.</p>' : '<p>✓ Registrata con la scrittura <b>n. ' + reg.id + '</b>.</p>') +
        '<p>Stato del documento: <b>' + e(reg.statoDoc.prima) + ' → ' + e(reg.statoDoc.dopo) + '</b></p>' + tabellaScrittura(reg) +
        (ultima ? '<div data-msa-cs-qui></div>' : '');   // qui compare «Cosa è successo nel sistema?» dopo il salvataggio
    }
    else if (fatta && op.evento) corpo += '<p class="lab-esito ok">✓ Controllo documentale completato. Nessuna scrittura contabile.</p>';
    else if (bloccata) corpo += '<p class="lab-vuoto">Si sblocca dopo l\'operazione precedente: i documenti del caso seguono il loro ordine.</p>';
    else corpo += L.modulo('c' + c.n + 'o' + k, op.campi.map(function (f) { return [f[0], f[1], tipoCampo(f), '']; }), [[op.id, op.evento ? 'Verifica documento' : 'Calcola e registra']]).replace('<div class="lab-azioni">', (c.prova && !op.evento ? primaNota(c, k) : '') + '<div class="lab-azioni">');
    return L.scheda(fatta ? '✅' : bloccata ? '🔒' : '✍️', testa, op.tcode, corpo, 'var-' + op.id);
  }
  // numero, data o testo: per le prove il tipo arriva dal file pubblico, perché il valore atteso non è nel browser
  function tipoCampo(f) { return f[4] || (typeof f[2] === 'number' ? 'num' : /^\d{4}-\d{2}-\d{2}$/.test(f[2]) ? 'date' : 'text'); }
  // prova in autonomia: la scrittura la compone l'allieva, come in FB50
  var RIGHE = 5;
  function primaNota(c, k) {
    var conti = X.CONTI.slice().sort(function (a, b) { return a[0].localeCompare(b[0], 'it', {numeric: true}); });
    var scelta = '<option value="">Scegli il conto</option>' + conti.map(function (x) { return '<option value="' + e(x[0]) + '">' + e(x[0] + ' · ' + x[1]) + '</option>'; }).join('');
    var righe = '';
    for (var i = 0; i < RIGHE; i++) righe += '<tr><td><select aria-label="Conto riga ' + (i + 1) + '" data-pn="conto">' + scelta + '</select></td><td><select aria-label="Dare o Avere riga ' + (i + 1) + '" data-pn="lato"><option value="">Lato</option><option value="DARE">Dare</option><option value="AVERE">Avere</option></select></td><td><input aria-label="Importo riga ' + (i + 1) + '" data-pn="importo" inputmode="decimal" placeholder="0,00"></td></tr>';
    return '<h3>Componi la scrittura</h3><p>Scegli i conti e la parte. Lascia vuote le righe che non servono.</p><table class="var-prima-nota" data-prova-righe="' + k + '"><thead><tr><th>Conto</th><th>Dare / Avere</th><th>Importo €</th></tr></thead><tbody>' + righe + '</tbody></table>';
  }
  function collegaProva(c, k, op) {
    var pref = 'c' + c.n + 'o' + k, b = radice.querySelector('[data-prefisso="' + pref + '"] [data-azione="' + op.id + '"]');
    if (!b) return;
    b.addEventListener('click', function () {
      var out = radice.querySelector('#' + pref + '-esito'), valori = {}, righe = [];
      op.campi.forEach(function (f) { valori[f[0]] = radice.querySelector('#' + pref + '-' + f[0]).value; });
      radice.querySelectorAll('[data-prova-righe="' + k + '"] tbody tr').forEach(function (tr) {
        var v = function (n) { return tr.querySelector('[data-pn="' + n + '"]').value; };
        if (v('conto') || v('importo')) righe.push({conto: v('conto'), lato: v('lato'), importo: v('importo')});
      });
      b.disabled = true; out.className = 'lab-esito'; out.textContent = 'Controllo in corso…';
      X.registraProva(op.id, valori, righe).then(function () { rendi(); }, function (err) {
        b.disabled = false; out.className = 'lab-esito ko'; out.textContent = '⛔ ' + err.message;
        if (err.riallineato) rendi();
      });
    });
  }
  function schedaVerifica(c) {
    var k = X.controlli(c.n), tutte = c.operazioni.every(function (o) { return S().fatte[o.id]; });
    var righe = k.map(function (y) { return [e(y.conto) + ' ' + e(y.nome), e(y.etichetta), eur(y.atteso) + (y.lato ? ' ' + (y.lato === 'DARE' ? 'D' : 'A') : ''), eur(Math.abs(y.saldo)) + (Math.abs(y.saldo) > 0.004 ? (y.saldo > 0 ? ' D' : ' A') : ''), tutte ? (y.ok ? '✅' : '❌') : '…', e(y.perche)]; });
    return L.scheda('🧾', 'Controllo finale automatico del caso ' + c.n, S().verificati[c.n] ? '✅ superato il ' + fd(S().verificati[c.n]) : 'da fare',
      (c.prova && !S().verificati[c.n] ? '<p>Il portale controlla ogni operazione e non dà la soluzione: ti dice se il problema è nei calcoli o nella scrittura. Tentativi non corretti: '+(S().tentativi[c.n]||0)+'.</p>' : L.tabella(['Conto', 'Che cosa controllo', 'Atteso›', 'Nel tuo giornale›', 'Esito', 'Perché'], righe)) +
      L.modulo('vf' + c.n, [], [['vf', 'Esegui il controllo finale']]), 'var-verifica');
  }
  function navigazione(g) {
    var base=location.pathname.replace(/\/varianti(?:\/[^/]*)?\/?$/,'/varianti/');
    return '<div class="var-laboratori">'+Object.keys(X.GRUPPI).map(function(k){
      var cs=X.perGruppo(k),fatte=cs.filter(function(c){return S().verificati[c.n];}).length;
      return '<a class="var-lab-link'+(k===g?' attivo':'')+'" href="'+e(base+(k==='casi'?'':k))+'"><b>'+e(X.GRUPPI[k])+'</b><small>'+fatte+' / '+cs.length+' casi superati</small></a>';
    }).join('')+(X.perGruppo('prova').length?'<a class="var-lab-link'+(g==='prova'?' attivo':'')+'" href="'+e(base+'prova')+'"><b>Prove in autonomia</b><small>Sei verifiche senza suggeritore: la scrittura la componi tu</small></a>':'')+'<a class="var-lab-link" href="'+e(base+'giornale')+'"><b>Libro giornale</b><small>Scritture e saldi</small></a></div>';
  }
  function registri(c){
    if(c.prova&&!S().verificati[c.n])return '';
    var a=X.registroIVA(c.n),b=X.riepilogoIVA(c.n),ces=X.registroCespiti(c.n),html='';
    if(a.length){
      html+=L.scheda('🧾','Registro IVA dalle scritture del caso','Nessun archivio parallelo',
        L.tabella(['Data','Doc.','Registro','TD','Natura','Base›','IVA esposta›','IVA detraibile›'],a.map(function(y){return [fd(y.data),e(y.documento),e(y.registro),e(y.td),e(y.natura||'—'),eur(y.base),eur(y.imposta),eur(y.detraibile)];})) +
        '<h3>Riepilogo mensile del caso</h3>'+L.tabella(['Periodo','Vendite›','Acquisti›','IVA debito›','IVA credito›','Saldo›'],b.map(function(y){return [e(y.periodo),eur(y.vendite),eur(y.acquisti),eur(y.ivaDebito),eur(y.ivaCredito),eur(y.saldo)];}))+
        '<p>Le integrazioni generano IVA a debito e a credito dalla stessa scrittura; la base originale compare una sola volta nel registro acquisti (se documentata lì). La base doganale può differire dalla fattura estera.</p>');
      var sott=M.S.registrazioni.filter(function(reg){return reg.caso===c.n&&reg.liquidazione;}).map(function(reg){return reg.liquidazione;});
      if(sott.length){
        var mesi=['','Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'],vuoto='—';
        var righi=[['VP2','Totale operazioni attive, senza IVA','attive','dal registro vendite'],['VP3','Totale operazioni passive, senza IVA','passive','dal registro acquisti'],['VP4','IVA esigibile','esigibile','IVA delle vendite'],['VP5','IVA detratta','detratta','IVA degli acquisti'],
          ['VP6','IVA dovuta o a credito',function(x){return x.esigibile-x.detratta;},'VP4 − VP5'],['VP8','Credito periodo precedente','precedente','dal mese prima'],['VP14','IVA da versare o a credito',function(x){return x.esigibile-x.detratta-x.precedente;},'VP6 − VP8']];
        var val=function(x,r){var v=typeof r[2]==='function'?r[2](x):x[r[2]];return v?eur(Math.abs(v))+(typeof r[2]==='function'?(v>0?' a debito':' a credito'):''):vuoto;};
        html+=L.scheda('📊','Schema LIPE · quadro VP','Si riempie da solo con le tue registrazioni',
         L.tabella(['Rigo','Che cosa contiene'].concat(sott.map(function(x){return mesi[Number(x.periodo.slice(5,7))]+'›';}),['Da dove viene']),righi.map(function(r){return ['<b>'+r[0]+'</b>',e(r[1])].concat(sott.map(function(x){return val(x,r);}),[e(r[3])]);}))+
         '<p><b>Controllo di quadratura.</b> IVA vendite meno IVA acquisti dell’anno: '+eur(b.reduce(function(t,y){return t+y.saldo;},0))+' €. Versamenti registrati: '+eur(sott.reduce(function(t,y){return t+y.versato;},0))+' €. '+(sott.length>1?'La differenza è il credito che passa alla dichiarazione annuale (caso 66).':'Mancano ancora i mesi seguenti.')+'</p><p>È uno schema per esercitarsi: non è il modello ufficiale e non parte nessun invio.</p>');
      }
    }
    if(ces.length)html+=L.scheda('🏭','Registro cespite dalle scritture','Valore storico, fondo e residuo',
      L.tabella(['Data','Bene','Costo›','Fondo›','Svalutazione›','Residuo›','Stato'],ces.map(function(y){return [fd(y.data),e(y.bene),eur(y.costo),eur(y.fondo),eur(y.svalutazione),eur(y.residuo),e(y.stato||'In uso')];})));
    return html;
  }
  function schedaProfessionista(c){
    if(c.prova||!c.risultato)return '';
    return L.scheda('📝','Promemoria Certificazione Unica e casi limite','Riepilogo didattico',
          '<p>' + (c.risultato.forf ? 'Per i compensi ai forfettari, esonero dalla CU a partire dai compensi 2024 (D.Lgs. 1/2024, art. 3); verifica il raccordo 2027.' : c.risultato.profilo === 'SRL' ? 'La normale fattura di consulenza della S.r.l. del caso non comporta CU da lavoro autonomo.' : 'Per questo percettore, controlla il riepilogo annuale dei compensi e delle ritenute ai fini della CU, anche per la prestazione occasionale o il compenso assimilato.') + '</p>' +
          '<p>La simulazione non produce né trasmette una CU. Per il professionista estero che lavora in Italia verifica territorialità, ritenuta e convenzione. L’amministratore la cui attività rientra nella propria professione può fatturare invece di ricevere un cedolino. Studi associati e società tra professionisti richiedono verifica della forma e della natura del reddito.</p>' +
          '<p>Forfettario con rivalsa INPS e con cassa integrativa: il netto può essere uguale per il cliente; la rivalsa concorre ai compensi del professionista, mentre il contributo integrativo della cassa segue la propria disciplina. Non è un contributo INPS a carico del committente.</p>') +
        L.scheda('📊','Confronto dei casi svolti','FB03 · verifica',L.tabella(['Caso','Totale›','Ritenuta›','Netto›','Costo azienda›','Debiti aperti›'],X.CASI.filter(function(z){return z.risultato && S().verificati[z.n];}).map(function(z){var v=z.risultato;return [e(z.titolo),eur(v.totale),eur(v.ritenuta),eur(v.netto),eur(v.costoAzienda),eur(X.controlli(z.n).filter(function(y){return /^Debito/.test(y.etichetta);}).reduce(function(t,y){return t+Math.abs(y.saldo);},0))];}),'Completa il primo caso per confrontare i risultati.'));
  }
  // Riconoscimento guidato, facoltativo: non registra e non sostituisce la verifica del documento.
  function questionario(c){
    if(!c.risultato||!c.risultato.profilo||S().fatte[c.operazioni[0].id])return '';
    var sel=function(id,t,v){return '<label>'+e(t)+'<select id="var-q-'+id+'"><option value="">Scegli dal documento</option>'+v.map(function(x){return '<option value="'+e(x[0])+'">'+e(x[1])+'</option>';}).join('')+'</select></label>';};
    return '<div class="lab-nota"><p><b>Riconosci il profilo, una domanda alla volta.</b> Usa il fascicolo documentale qui sotto.</p><div class="lab-grid">'+
      sel('tipo','1. Che tipo di percettore?', [['prof','Professionista con partita IVA'],['occ','Autonomo occasionale senza partita IVA'],['ag','Agente di commercio'],['soc','Società'],['amm','Amministratore assimilato']])+
      sel('reg','2. Quale regime?', [['ord','Ordinario'],['forf','Forfettario RF19'],['na','Non applicabile']])+
      sel('pre','3. Quale contributo o mandato?', [['cassa','Cassa professionale'],['riv','Rivalsa INPS esposta'],['zero','Nessuna rivalsa esposta'],['ag','Agente senza collaboratori'],['agc','Agente con collaboratori'],['na','Non applicabile']])+
      '</div><button type="button" class="lab-btn sec" id="var-q-controlla">Controlla il profilo</button><p id="var-q-esito" role="status"></p></div>';
  }
  function collegaQuestionario(c){
    var bt=radice.querySelector('#var-q-controlla');if(!bt)return;
    bt.addEventListener('click',function(){
      var t=radice.querySelector('#var-q-tipo').value,g=radice.querySelector('#var-q-reg').value,p=radice.querySelector('#var-q-pre').value;
      var codice=t==='occ'?'OCC':t==='soc'?'SRL':t==='amm'?'AMM':t==='ag'?(g==='forf'?'AG-F':p==='agc'?'AG-C':'AG'):t==='prof'?(g==='forf'?(p==='cassa'?'FORF-C':p==='riv'?'FORF-R':'FORF-0'):p==='cassa'?'CASSA':p==='riv'?'GS-R':'GS-0'):'';
      var box=radice.querySelector('#var-q-esito'),ok=t&&g&&p&&codice===c.risultato.profilo&&
        ((t==='prof'&&['ord','forf'].includes(g)&&['cassa','riv','zero'].includes(p))||(t==='ag'&&['ord','forf'].includes(g)&&['ag','agc'].includes(p))||(['occ','soc','amm'].includes(t)&&g==='na'&&p==='na'));
      box.textContent=ok?'Profilo riconosciuto: '+codice+'. Ora passa alla prima operazione.':'Rileggi forma, regime e contributo o mandato: almeno una scelta non è coerente con il documento.';
      if(ok){var campo=radice.querySelector('#c'+c.n+'o0-profilo');if(campo){campo.value=codice;campo.dispatchEvent(new Event('change',{bubbles:true}));}}
    });
  }
  function storia(c){return window.VAR_DIDATTICA?window.VAR_DIDATTICA.storia(c):[c.briefing,''];}
  function lavoro(){
      var g=C.pagina==='giornale'?'casi':C.pagina||'casi',casi=X.perGruppo(g);
      if(!casi.length)return;
      var c=casi.find(function(c){return c.n===S().corrente;})||casi[0];
      var prof=!c.prova&&X.gruppo(c)==='casi';
      var apertura=(c.aperturaRighe||[['10','DARE',c.apertura],['30','AVERE',c.apertura]]).map(function(y){return [e(y[0]),e(X.nomeConto(y[0])),e(y[1]),eur(y[2])];});
      radice.innerHTML = navigazione(g)+
        L.scheda('🏢', e(X.AZIENDA), e(g==='prova'?'Prove in autonomia':X.GRUPPI[g]), '<p>'+ (c.prova?'Scegli una prova. Non c’è suggeritore e i dati e l’esito devono essere ricavati dai documenti.':'Scegli un caso indipendente; calcola i dati, registra e verifica i saldi. Ogni registrazione corretta conserva le tue scritture.')+'</p>' + schedeCasi(casi,c.n)) +
        L.scheda(c.icona, 'Caso ' + c.n + ' · ' + e(c.titolo), e(c.livello + ' · ' + c.cliente),
          (c.prova?'':'<div class="var-storia"><b>Che cosa è successo.</b> '+e(storia(c)[0])+(storia(c)[1]?'<br><b>Per capirlo.</b> '+e(storia(c)[1]):'')+'</div>')+'<p>' + e(c.briefing) + '</p>' +
          (prof?'<h3>Chi ho davanti?</h3><p>Leggi: partita IVA, forma, regime, cassa/gestione separata, rivalsa e mandato. Scrivi il codice del profilo nella prima operazione.</p>' + L.tabella(['Codice','Profilo'], window.VAR_PROFESSIONISTI.PROFILI.map(function(p){return [e(p[0]),e(p[1])];}))+questionario(c):'') +
          '<h3>Saldi di apertura autonomi</h3>'+L.tabella(['Conto','Descrizione','Lato','Importo›'],apertura)+'<h3>Fascicolo documentale</h3>' + L.tabella(['Dato', 'Valore'], c.partenza.map(function (d) { return [e(d[0]), e(d[1])]; })) +
          '<h3>Stato dei documenti</h3>' + L.tabella(['Documento', 'Stato'], X.statoDocumenti(c.n).map(function (d) { return [e(d.doc), '<b>' + e(d.stato) + '</b>']; }))) +
        c.operazioni.map(function (op, k) { return schedaOperazione(c, op, k); }).join('') + schedaVerifica(c) + registri(c)+schedaProfessionista(c);
      radice.querySelectorAll('[data-caso]').forEach(function (b) { b.addEventListener('click', function () { X.scegli(b.getAttribute('data-caso')); rendi(); }); });
      collegaQuestionario(c);
      casoAttivo=c.n;
      c.operazioni.forEach(function (op, k) {
        if(c.prova&&!S().fatte[op.id]){collegaProva(c,k,op);return;}
        var az = {}; az[op.id] = function (v) { return X.esegui(op.id, v); };
        L.collega(radice, 'c' + c.n + 'o' + k, az, rendi);
      });
      L.collega(radice, 'vf' + c.n, {vf: function () { return X.verifica(c.n); }}, rendi);
  }
  var PAGINE = {casi:lavoro,iva:lavoro,banca:lavoro,personale:lavoro,cespiti:lavoro,bilancio:lavoro,prova:lavoro,
    giornale: function () {
      radice.innerHTML = navigazione('giornale')+
        L.scheda('📚', 'Libro giornale degli scenari autonomi', 'FB03 · ultime in alto', L.giornale(M.S)) +
        L.scheda('⚖️', 'Bilancio di verifica', 'saldi di tutti i casi', L.bilancio(M.S)) +
        X.CASI.filter(function(c){return c.operazioni.some(function(o){return S().fatte[o.id];});}).map(function (c) {
          return L.scheda(c.icona, 'Caso ' + c.n + ' · saldi del caso', S().verificati[c.n] ? '✅ superato' : 'in corso',
            L.tabella(['Conto', 'Che cosa controllo', 'Saldo›', 'Esito'], X.controlli(c.n).map(function (y) {
              return [e(y.conto) + ' ' + e(y.nome), e(y.etichetta), eur(Math.abs(y.saldo)) + (Math.abs(y.saldo) > 0.004 ? (y.saldo > 0 ? ' D' : ' A') : ''), y.ok ? '✅' : '…'];
            })));
        }).join('');
    }
  };
  function rendi() { (PAGINE[C.pagina] || PAGINE.casi)(); }
  rendi();
  // ── tempo sul caso: un passo ogni 15 secondi, solo con la pagina visibile e l'allieva attiva negli ultimi 2 minuti ──
  var ultimaAzione=Date.now(),daSalvare=0;
  ['mousemove','keydown','click','scroll','touchstart','input'].forEach(function(ev){window.addEventListener(ev,function(){ultimaAzione=Date.now();},{passive:true,capture:true});});
  setInterval(function(){
    if(!casoAttivo||document.visibilityState==='hidden'||Date.now()-ultimaAzione>120000)return;
    X.aggiungiTempo(casoAttivo,15);daSalvare+=15;
    if(daSalvare>=60){daSalvare=0;try{X.salva();}catch(err){if(err.riallineato)rendi();}}
  },15000);
})();
