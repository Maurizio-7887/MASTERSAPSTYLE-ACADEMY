/* Ragioneria avanzata: motore comune dei casi autonomi (slot lab-var). */
window.VAR = (function () {
  'use strict';
  var L=window.LabMotore, M=null, r2=L.r2, eur=L.eur;
  var CONTI=window.VAR_CONTI, CASI=window.VAR_PROFESSIONISTI.CASI.concat(window.VAR_CATALOGO?window.VAR_CATALOGO.CASI:[],window.VAR_PROVE||[]);
  var DID=window.VAR_DIDATTICA;
  // le note di ogni casella diventano frasi intere (solo testo: importi e controlli non cambiano)
  if(DID)CASI.forEach(function(c){c.operazioni.forEach(function(o){o.campi.forEach(function(f){f[3]=DID.comeSiTrova(f);});});});
  var GRUPPI=window.VAR_CATALOGO?window.VAR_CATALOGO.GRUPPI:{casi:'Professionisti e collaboratori'};
  function gruppo(c){return c.prova?'prova':c.gruppo||'casi';}
  function perGruppo(g){return CASI.filter(function(c){return gruppo(c)===g;});}
  var AZIENDA='Ferro & Transenne — scenari autonomi di ragioneria avanzata';
  function nuovo(S) {
    S.pianoDeiConti = CONTI.map(function (c) { return {codice: c[0], nome: c[1], tipo: c[2]}; });
    S.var = {corrente: 1, fatte: {}, verificati: {}, eventi:{}, tentativi:{}, errori:{}, tempi:{}};
  }
  var CHIAVE='', ULTIMO='';   // ultimo stato scritto o letto: serve a riconoscere un'altra scheda
  function avvia(chiave) {
    CHIAVE=chiave;
    M = L.crea({chiave: chiave, tipo: 'var', nuovo: nuovo}); if (!M.S.var) nuovo(M.S);
    M.S.var.eventi=M.S.var.eventi||{};M.S.var.tentativi=M.S.var.tentativi||{};M.S.var.errori=M.S.var.errori||{};M.S.var.tempi=M.S.var.tempi||{};
    // stati salvati prima del caso 4: si AGGIUNGONO solo i conti mancanti, nulla viene tolto o cambiato
    var piano = M.S.pianoDeiConti = M.S.pianoDeiConti || [];
    CONTI.forEach(function (c) { if (!piano.some(function (x) { return x.codice === c[0]; })) piano.push({codice: c[0], nome: c[1], tipo: c[2]}); });
    var scrivi=M.salva;
    M.salva=function(){scrivi();ULTIMO=leggiMemoria();};
    ULTIMO=leggiMemoria();
    return M;
  }
  function leggiMemoria(){try{return localStorage.getItem(CHIAVE)||'';}catch(e){return '';}}
  // Due schede aperte (o un salvataggio rifiutato dal server) cambiano il lavoro sotto questa pagina: prima di scrivere ci si
  // riallinea, così la scheda vecchia non cancella mai quello che è stato registrato altrove.
  function riallinea(){
    var ora=leggiMemoria();
    if(!ora||ora===ULTIMO)return;
    var nuovoStato;try{nuovoStato=JSON.parse(ora);}catch(e){return;}
    if(!nuovoStato||nuovoStato.lab!=='var'||!nuovoStato.var)return;
    Object.keys(M.S).forEach(function(k){delete M.S[k];});Object.assign(M.S,nuovoStato);
    ['fatte','verificati','eventi','tentativi','errori','tempi'].forEach(function(k){M.S.var[k]=M.S.var[k]||{};});
    ULTIMO=ora;
    var err=Error('Il lavoro è stato aggiornato da un’altra scheda o da un altro dispositivo. Ho ricaricato la versione più recente: controlla a che punto sei e ripeti, se serve.');
    err.riallineato=true;throw err;
  }
  var X = function () { return M.S.var; };
  var caso = function (n) { var c = CASI.filter(function (x) { return x.n === Number(n); })[0]; if (!c) throw Error('Scegli un caso del laboratorio.'); return c; };
  var nomeConto = function (cod) { var c = CONTI.filter(function (x) { return x[0] === cod; })[0]; return c ? c[1] : cod; };

  // numero all'italiana o testo esatto (codice tributo, mese)
  function leggi(v, atteso, etichetta) {
    if (typeof atteso === 'string') return String(v == null ? '' : v).trim();
    var t = String(v == null ? '' : v).trim();
    if (!t) throw Error('«' + etichetta + '»: casella vuota. Calcola l\'importo e scrivilo (es. 1.234,56).');
    if(!/^-?(?:\d+(?:[.,]\d+)?|\d{1,3}(?:\.\d{3})+(?:,\d+)?)$/.test(t))throw Error('«'+etichetta+'»: scrivi soltanto un numero valido.');
    return L.num(t, etichetta);
  }
  function operazione(id) {
    for (var i = 0; i < CASI.length; i++) for (var k = 0; k < CASI[i].operazioni.length; k++) if (CASI[i].operazioni[k].id === id) return {caso: CASI[i], op: CASI[i].operazioni[k], k: k};
    throw Error('Operazione sconosciuta.');
  }
  // Prima di ogni registrazione: rete presente, lavoro aggiornato, operazione non ripetuta, ordine dei documenti rispettato.
  function controllaAvvio(t){
    if (window.MSA_SYNC && !navigator.onLine) throw Error("Connessione assente: riconnettiti per salvare il lavoro sul portale.");
    riallinea();
    var x=X();
    if (x.fatte[t.op.id]) throw Error('Operazione già registrata: non si ripete. Se è sbagliata, chiedi al docente.');
    var prima = t.caso.operazioni.slice(0, t.k).filter(function (o) { return !x.fatte[o.id]; })[0];
    if (prima) throw Error('Prima devi registrare «' + prima.titolo + '»: le operazioni del caso seguono l\'ordine dei documenti.');
  }
  // errori contati per operazione: il docente vede dove ci si blocca
  function contaErrore(id,testo){
    var x=X(),v=x.errori[id]||{n:0,ultimo:''};v.n++;v.ultimo=String(testo).slice(0,240);x.errori[id]=v;
    try{M.salva();}catch(e){/* il conteggio non deve impedire la correzione */}
  }
  // registra un'operazione: controlla l'ordine, i calcoli dell'allievo (correzione formativa) e scrive in partita doppia
  function esegui(id, valori) {
    var t = operazione(id), op = t.op, c = t.caso, x;
    if (c.prova) throw Error('Questa è una prova: la registrazione passa dal controllo del portale.');
    controllaAvvio(t); x = X();
    var mostra=function(z){return typeof z==='number'?eur(z):'«'+(/^\d{4}-\d{2}-\d{2}$/.test(z)?L.fd(z):z)+'»';};
    var v = {}, errori = [];
    op.campi.forEach(function (f) {
      var dato;
      try { dato = leggi(valori[f[0]], f[2], f[1]); } catch (e) { errori.push(e.message); return; }
      var giusto = typeof f[2] === 'string' ? dato.toUpperCase() === f[2].toUpperCase() : Math.abs(dato - f[2]) < 0.005;
      if (!giusto) errori.push('«' + f[1] + '»: hai scritto ' + mostra(dato) + ', va scritto ' + mostra(f[2]) + '. Perché: ' + (DID&&DID.diagnosi(op,f,dato)?DID.diagnosi(op,f,dato)+' ':'') + f[3]);
      v[f[0]] = giusto ? f[2] : dato; // normalizza codici e importi già verificati
    });
    if (errori.length) {
      contaErrore(id,errori.join(' · '));
      throw Error(errori.join(' · '));
    }
    if (op.controlla) op.controlla(v);
    return scrivi(t, v, op.righe(v), op);
  }
  // Scrittura unica: o entra tutto (apertura, scrittura, registri, avanzamento) o non entra niente.
  function scrivi(t, v, righeOp, attr) {
    var c = t.caso, op = t.op, id = op.id, x = X();
    var righe = righeOp.map(function (r) { return {conto: r[0], dareAvere: r[1], importo: r[2], testo: r[3]}; });
    var snapshot = JSON.parse(JSON.stringify(M.S)), reg;
    try {
      // Apertura esplicita solo al primo documento corretto, nella stessa transazione locale.
      if (t.k === 0 && (c.apertura || c.aperturaRighe && c.aperturaRighe.length)) {
        var iniziale = M.post({data:'2027-01-01',tipo:'VAR_APERTURA',rif:'AP-'+c.codice,descrizione:'Apertura autonoma del caso '+c.n,
          righe:c.aperturaRighe?c.aperturaRighe.map(function(y){return {conto:y[0],dareAvere:y[1],importo:y[2]};}):[{conto:'10',dareAvere:'DARE',importo:c.apertura},{conto:'30',dareAvere:'AVERE',importo:c.apertura}]});
        iniziale.caso=c.n;
      }
      M.controllaData(attr.data);
      righe.forEach(function (r) {
        if (!CONTI.some(function (c) { return c[0] === r.conto; })) throw Error('Conto non previsto: '+r.conto);
        if (!Number.isFinite(r.importo) || r.importo<=0) throw Error('Importo di riga non valido.');
      });
      if(op.evento){
        if(righe.length)throw Error('Un controllo documentale non può avere scritture.');
        var ev={id:'ev:'+id,caso:c.n,operazione:id,data:attr.data,documento:op.doc,statoDoc:{prima:attr.stato[0],dopo:attr.stato[1]},valori:v};
        x.eventi[id]=ev;x.fatte[id]=ev.id;x.corrente=c.n;M.salva();
        return '<p>✓ Controllo documentale registrato. Nessuna scrittura contabile perché non è sorto un credito, debito, costo o ricavo.</p>';
      }
      var testi=righe.map(function(r){return r.testo;});
      reg=M.post({data:attr.data,tipo:'VAR_'+c.codice.toUpperCase(),rif:op.doc,descrizione:op.titolo,righe:righe});
      if(!reg) throw Error('La scrittura deve avere almeno una riga.');
      reg.righe.forEach(function(r,i){r.testo=testi[i]||'';});
      reg.caso=c.n;reg.operazione=op.id;reg.documento=op.doc;reg.statoDoc={prima:attr.stato[0],dopo:attr.stato[1]};reg.spiega=attr.cosa||op.cosa;
      if(attr.iva&&attr.iva.length)reg.iva=JSON.parse(JSON.stringify(attr.iva));
      if(attr.cespite)reg.cespite=JSON.parse(JSON.stringify(attr.cespite));
      if(op.liquidazione)reg.liquidazione=JSON.parse(JSON.stringify(op.liquidazione));
      reg.valori=v;
      x.fatte[id]=reg.id;x.corrente=c.n;
      M.salva();
    } catch (e) {
      if(e.riallineato)throw e;
      Object.keys(M.S).forEach(function(k){delete M.S[k];});
      Object.assign(M.S,snapshot);
      throw e;
    }
    return reg;
  }
  // PROVE: valori e scrittura composti dall'allieva vanno al server, che tiene le soluzioni. Solo se il server dice sì
  // la scrittura entra nel giornale. Restituisce una Promise.
  function registraProva(id, valori, righe) {
    var t = operazione(id);
    try { controllaAvvio(t); } catch (e) { return Promise.reject(e); }
    var x = X();
    return chiediProva({operazione: id, valori: valori, righe: righe}).then(function (r) {
      if (!r || !r.ok) {
        x = X(); x.tentativi[t.caso.n] = (x.tentativi[t.caso.n] || 0) + 1; contaErrore(id, (r && r.messaggio) || 'Prova non superata');
        throw Error((r && r.messaggio) || 'Il portale non ha risposto: riprova.');
      }
      controllaAvvio(t);
      return scrivi(t, r.valori, r.righe, {data: r.data, stato: r.stato, iva: r.iva, cespite: r.cespite, cosa: 'Registrazione composta da te e controllata dal portale.'});
    });
  }
  function chiediProva(corpo) {
    if (typeof window.VAR_PROVA_SERVER === 'function') return Promise.resolve(window.VAR_PROVA_SERVER(corpo));   // collaudo senza rete
    var csrf = (window.MSA_SYNC || {}).csrf || '';
    return fetch('/api/varianti/prova', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json', 'X-CSRF': csrf}, body: JSON.stringify(Object.assign({csrf: csrf}, corpo))})
      .then(function (r) { return r.json().catch(function () { throw Error('Il portale non ha risposto bene: ricarica la pagina e riprova. Non è stato registrato nulla.'); }); }, function () { throw Error('Connessione assente: la prova non è stata registrata. Riprova.'); });
  }
  // tempo di lavoro sul singolo caso: si conta solo con la pagina visibile e l'allieva attiva
  function aggiungiTempo(n, secondi) { var x = X(); x.tempi[n] = Math.round((x.tempi[n] || 0) + secondi); }
  // saldo di un conto limitato alle scritture di un caso (Dare positivo)
  function saldoCaso(n, conto, finoId) {
    return r2(M.S.registrazioni.filter(function (r) { return r.caso === n && (!finoId || r.id < finoId); }).reduce(function (t, r) {
      return t + r.righe.filter(function (y) { return y.conto === conto; }).reduce(function (u, y) { return u + (y.dareAvere === 'DARE' ? y.importo : -y.importo); }, 0);
    }, 0));
  }
  function statoDocumenti(n) {
    var c = caso(n), out = {}, x = X();
    c.operazioni.forEach(function (o) { if (!out[o.doc]) out[o.doc] = o.stato[0] === '—' ? 'Da emettere / registrare' : o.stato[0]; if (x.fatte[o.id]) out[o.doc] = o.stato[1]; });
    return Object.keys(out).map(function (k) { return {doc: k, stato: out[k]}; });
  }
  // nella prova il client non conosce i saldi attesi: ogni operazione è già stata controllata dal server, qui si mostra il risultato
  function contiProva(c) {
    var visti = {}, fine = c.operazioni.every(function (o) { return X().fatte[o.id]; });
    M.S.registrazioni.filter(function (r) { return r.caso === c.n; }).forEach(function (r) { r.righe.forEach(function (y) { visti[y.conto] = 1; }); });
    return Object.keys(visti).sort(function (a, b) { return a.localeCompare(b, 'it', {numeric: true}); }).map(function (k) {
      var s = saldoCaso(c.n, k);
      return {conto: k, nome: nomeConto(k), etichetta: 'Saldo finale', perche: 'Scritture controllate dal portale.', atteso: Math.abs(s), lato: s > 0.004 ? 'DARE' : s < -0.004 ? 'AVERE' : null, saldo: s, ok: fine};
    });
  }
  function controlli(n) {
    var c = caso(n);
    if (c.prova) return contiProva(c);
    return c.verifiche.map(function (v) {
      var s = saldoCaso(c.n, v[0]), atteso = v[1] === 'AVERE' ? -v[2] : v[2];
      return {conto: v[0], nome: nomeConto(v[0]), etichetta: v[3], perche: v[4], atteso: Math.abs(v[2]), lato: v[1], saldo: s, ok: Math.abs(s - atteso) < 0.005};
    });
  }
  function verifica(n) {
    riallinea();
    var c = caso(n), x = X();
    var mancanti = c.operazioni.filter(function (o) { return !x.fatte[o.id]; });
    if (mancanti.length) throw Error('Il controllo finale si fa a caso completato: manca ancora «' + mancanti[0].titolo + '».');
    var k = controlli(n), sbagliati = k.filter(function (y) { return !y.ok; });
    if (sbagliati.length) throw Error('Controllo non superato: ' + sbagliati.map(function (y) { return y.conto + ' ' + y.etichetta + ' = ' + eur(Math.abs(y.saldo)) + ', atteso ' + eur(y.atteso) + ' (' + y.perche + ')'; }).join(' · '));
    if(window.MSA_SYNC && !navigator.onLine)throw Error('Connessione assente: riconnettiti per salvare il controllo.');
    var precedente=x.verificati[c.n];x.verificati[c.n] = new Date().toISOString().slice(0, 10);
    try{M.salva();}catch(e){if(precedente)x.verificati[c.n]=precedente;else delete x.verificati[c.n];throw e;}
    return '<p class="lab-nota">✅ <b>Caso ' + c.n + ' superato</b>: tutti i saldi tornano. ' + k.map(function (y) { return y.conto + ' ' + y.etichetta + ' ' + eur(Math.abs(y.saldo)); }).join(' · ') + '.</p>';
  }
  function registroIVA(n){
    return M.S.registrazioni.filter(function(reg){return (!n||reg.caso===n)&&Array.isArray(reg.iva);}).flatMap(function(reg){
      return reg.iva.map(function(row){return Object.assign({caso:reg.caso,data:reg.data,documento:reg.documento,operazione:reg.operazione},row);});
    });
  }
  function riepilogoIVA(n){
    var out={};registroIVA(n).forEach(function(y){
      var mese=y.data.slice(0,7),v=out[mese]||(out[mese]={periodo:mese,vendite:0,acquisti:0,ivaDebito:0,ivaCredito:0,saldo:0});
      if(y.registro==='vendite')v.vendite=r2(v.vendite+y.base);
      if(y.registro==='acquisti')v.acquisti=r2(v.acquisti+y.base);
      if(y.registro==='vendite'||y.registro==='integrazioni')v.ivaDebito=r2(v.ivaDebito+y.imposta);
      if(y.registro==='acquisti'||y.registro==='integrazioni')v.ivaCredito=r2(v.ivaCredito+y.detraibile);
      v.saldo=r2(v.ivaDebito-v.ivaCredito);
    });return Object.keys(out).sort().map(function(k){return out[k];});
  }
  function registroCespiti(n){return M.S.registrazioni.filter(function(reg){return (!n||reg.caso===n)&&reg.cespite;}).map(function(reg){return Object.assign({caso:reg.caso,data:reg.data,documento:reg.documento},reg.cespite);});}
  function scegli(n) { try{riallinea();}catch(e){/* la pagina si ridisegna con il lavoro aggiornato */} X().corrente = caso(n).n; M.salva(); return '<!--info-->'; }

  return {avvia: avvia, CASI: CASI, GRUPPI:GRUPPI, gruppo:gruppo, perGruppo:perGruppo, registroIVA:registroIVA,riepilogoIVA:riepilogoIVA,registroCespiti:registroCespiti, CONTI: CONTI, AZIENDA: AZIENDA, caso: caso, operazione: operazione, esegui: esegui, registraProva: registraProva, aggiungiTempo: aggiungiTempo, salva: function () { riallinea(); M.salva(); }, saldoCaso: saldoCaso,
          statoDocumenti: statoDocumenti, controlli: controlli, verifica: verifica, scegli: scegli, nomeConto: nomeConto, X: X, M: function () { return M; }};
})();
