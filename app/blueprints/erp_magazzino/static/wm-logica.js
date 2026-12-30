/* SISTEMA INTEGRATO — WMS in logica ERP (EWM / WM): numero magazzino W100.
   Tipi magazzino: 902 ricevimento (interim) · 001 scaffalatura porta-pallet · 002 catasta ferro · 100 approvvigionamento produzione (PSA)
   · 916 spedizione (interim) · 999 differenze (interim). Giacenze per ubicazione = quanti (materiale, quantità, unità di carico UdC, data di entrata).
   Ogni movimento fisico è un COMPITO DI MAGAZZINO (warehouse task / ordine di trasferimento): si crea, si conferma (anche dalla pistola RF).
   Strategie: messa a posto FERT → prossima ubicazione vuota; ferro → aggiunta a scorta esistente; prelievo → FIFO.
   La contabilità di magazzino (IM) cambia solo con entrate, uscite e differenze: WMS e IM devono sempre quadrare (LX23). */
window.WM4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; }, W = function () { return S().wm; };
  var TIPI = {
    '902': {nome: 'Zona di ricevimento (interim)', interim: true}, '001': {nome: 'Scaffalatura porta-pallet', interim: false},
    '002': {nome: 'Catasta ferro (a blocchi)', interim: false}, '100': {nome: 'Approvvigionamento produzione (PSA linea 1)', interim: true},
    '916': {nome: 'Zona di spedizione (interim)', interim: true}, '999': {nome: 'Differenze (interim)', interim: true},
    '980': {nome: 'Merce bloccata (quarantena)', interim: true},
    '930': {nome: 'Merce in viaggio tra depositi (sul camion)', interim: true}, '940': {nome: 'Deposito esterno D200 (filiale)', interim: true}, '960': {nome: 'Stabilimento 1100 Deposito di Firenze', interim: true}, '950': {nome: 'Presso il terzista (conto lavoro)', interim: true}};
  var UDC = {FERT: 50, ROH: 1000, HALB: 100, HAWA: 50};   // pezzi per pallet · kg per fascio · kit di semilavorati per cassone metallico
  var RISORSE = ['MAG01 Marco', 'MAG02 Sara', 'MAG03 Luca', 'MAG04 Giulia'];
  var TIPI_COMPITO = {RESO: 'Prelievo per reso fornitore', PUTAWAY: 'Messa a posto', PICK: 'Prelievo per consegna', STAGING: 'Approvvigionamento produzione', TRASF: 'Trasferimento tra ubicazioni', BLOCCO: 'Porta in quarantena', DEPOSITO: 'Prelievo per il deposito esterno'};

  function layout() {
    var u = {'GR-ZONE': {tipo: '902', cap: 0}, 'PSA-L1': {tipo: '100', cap: 0}, 'GI-ZONE': {tipo: '916', cap: 0}, 'DIFF': {tipo: '999', cap: 0}, 'Q-ZONE': {tipo: '980', cap: 0}};
    for (var c = 1; c <= 3; c++) for (var k = 1; k <= 5; k++) for (var l = 1; l <= 2; l++) u['0' + c + '-0' + k + '-' + l] = {tipo: '001', cap: 1, corsia: '0' + c};
    for (var f = 1; f <= 6; f++) u['F-0' + f] = {tipo: '002', cap: 2, corsia: 'F'};
    Object.keys(u).forEach(function (k) { u[k].blocco = ''; });
    return u;
  }
  var attivo = function (data) { var w = W(); return !!(w && w.attivo && (!data || data >= w.attivo)); };
  var richiesto = function () { if (!attivo()) throw Error('Il WMS non è attivo: Magazzino → Struttura → «Attiva il magazzino W100».'); };
  var tipoMat = function (m) { return N().materiale(m).tipo; };
  var quanti = function (f) { return W().quant.filter(function (q) { return Math.abs(q.qta) > 1e-9 && (!f || f(q)); }); };   // nella 999 un quanto può essere negativo (eccedenza)
  var inUbic = function (b) { return quanti(function (q) { return q.ubic === b; }); };
  // compiti aperti; quelli di un'ondata nell'ordine del percorso
  var aperti = function () {
    var ap=W().compiti.filter(function(t){return t.stato==='aperto';}),xd={};
    ap.forEach(function(t){if(t.tipo==='PICK'&&t.crossDock)xd[t.quant]=true;});
    // Prima i prelievi dal ricevimento, poi il PUTAWAY residuo della medesima UdC.
    function dipende(t){return t.tipo==='PUTAWAY'&&xd[t.quant]?1:0;}
    return ap.sort(function(a,b){return dipende(a)-dipende(b)||(a.seq||1e9)-(b.seq||1e9)||(a.seqLogistica||1e9)-(b.seqLogistica||1e9)||(+a.numero)-(+b.numero);});
  };
  var riservato = function (qid) { return r2(aperti().filter(function (t) { return t.quant === qid; }).reduce(function (s, t) { return s + t.qta; }, 0)); };
  var occupazione = function (b) {   // UdC presenti + UdC in arrivo (compiti aperti verso l'ubicazione)
    var udc = {}; inUbic(b).forEach(function (q) { udc[q.udc || q.id] = 1; });
    aperti().forEach(function (t) { if (t.a === b && t.tipo !== 'PICK' && t.tipo !== 'STAGING') udc['t' + t.numero] = 1; });
    return Object.keys(udc).length;
  };
  var nuovoQuant = function (ubic, mat, qta, udc, data, rif) { var q = {id: 'Q' + (++W().prossimoQuant), ubic: ubic, mat: mat, qta: r2(qta), udc: udc || '', data: data, rif: rif || ''}; W().quant.push(q); return q; };
  var numUdc = function () { return String(N().numero('udc')); };
  function libera(mat, escludi) {
    var u = W().ubicazioni, t = tipoMat(mat) === 'ROH' ? '002' : '001';
    var cand = Object.keys(u).filter(function (b) { return u[b].tipo === t && !u[b].blocco && b !== escludi && !riservataPicking(b,mat); }).sort();
    if (t === '002') {   // aggiunta a scorta esistente
      var stesso = cand.filter(function (b) { return (inUbic(b).some(function (q) { return q.mat === mat; }) || aperti().some(function (t) { return t.a === b && t.mat === mat; })) && occupazione(b) < u[b].cap; })[0];
      if (stesso) return stesso;
    }
    var vuota = cand.filter(function (b) { return occupazione(b) === 0; })[0];
    if (!vuota) throw Error('Nessuna ubicazione libera nel tipo magazzino ' + t + ' (' + TIPI[t].nome + ').');
    return vuota;
  }
  function compito(x) {
    var t = Object.assign({numero: N().numero('compito'), stato: 'aperto', risorsa: '', confermato: null, qtaEff: null, diff: 0}, x);
    W().compiti.push(t); return t;
  }
  // FIFO sulle ubicazioni del tipo indicato (quanti non bloccati e non già riservati)
  function traceOK(q,data,holds){return !window.QM4?.trBlocked?.(q.mat,q.lotto,data,holds);}
  function traceSort(a,b){return window.QM4?.trCompare?.(a.mat,a.lotto,b.lotto)||0;}
  function traceCheck(q,data){if(!traceOK(q,data))throw Error('Tracciabilità: '+(q.lotto||'lotto non identificato')+' · '+window.QM4.trBlocked(q.mat,q.lotto,data)+'.');}
  function fifo(mat, qta, tipi, filtro, consumi, data) {
    var u = W().ubicazioni, out = [], resto = qta,holds=window.QM4?.trHoldSet?.();
    quanti(function (q) { return q.qta > 0 && q.mat === mat && tipi.indexOf(u[q.ubic].tipo) >= 0 && !u[q.ubic].blocco && traceOK(q,data||oggi(),holds) && (!filtro || filtro(q)); })
      .sort(function (a, b) { return traceSort(a,b)|| (a.data < b.data ? -1 : a.data > b.data ? 1 : a.ubic < b.ubic ? -1 : a.ubic > b.ubic ? 1 : (+a.id.slice(1)) - (+b.id.slice(1))); })
      .forEach(function (q) { if (resto <= 1e-9) return; var disp = r2(q.qta - riservato(q.id) - (consumi&&consumi[q.id]||0)); if (disp <= 1e-9) return; var x = Math.min(disp, resto); out.push({q: q, qta: r2(x)}); resto = r2(resto - x); });
    return {righe: out, mancante: resto};
  }

  // ── attivazione e carico iniziale ──
  function attiva(i) {
    var n = N(), s = S(), data = n.data(i.data);
    if (attivo()) throw Error('Il magazzino W100 è già attivo dal ' + L.fd(W().attivo) + '.');
    if (s.movimenti.some(function (m) { return m.data > data; })) throw Error('Ci sono movimenti di magazzino dopo il ' + L.fd(data) + ': attiva il WMS a una data successiva.');
    s.wm = {attivo: data, magazzino: 'W100', ubicazioni: layout(), quant: [], compiti: [], inventari: [], prossimoQuant: 0, carico: [], tolleranza: 20, risorse: RISORSE.slice(), registrazioni: []};
    // La missione demo si può svolgere prima di attivare W100. Conservane il risultato.
    if (s.sopMission) { s.wm.sopMission = s.sopMission; delete s.sopMission; }
    Object.keys(s.materiali).forEach(function (m) {
      // la merce dello stabilimento 1100 e quella in transito non entra negli scaffali del W100: va nelle sue ubicazioni
      var ST = window.STB4, p1100 = ST ? ST.stock1100(m) : 0, viaggio = ST ? ST.transito(m) : 0;
      var g = r2((s.giacenze[m] || 0) - p1100 - viaggio), size = UDC[tipoMat(m)] || 50;
      while (g > 1e-9) { var q = Math.min(size, g), b = libera(m); var x = nuovoQuant(b, m, q, numUdc(), data, 'carico iniziale'); var initial=Object.entries((s.lotti||{})[m]||{}).filter(([l,v])=>v.qta>0);if(initial.length===1&&Math.abs(initial[0][1].qta-(s.giacenze[m]||0))<1e-9)x.lotto=initial[0][0]; W().carico.push({ubic: b, mat: m, qta: x.qta, udc: x.udc}); g = r2(g - q); }
      if (p1100 > 1e-9) { W().ubicazioni.P1100 = W().ubicazioni.P1100 || {tipo: '960', cap: 0, blocco: ''}; nuovoQuant('P1100', m, p1100, '', data, 'carico iniziale 1100'); }
      if (viaggio > 1e-9) { W().ubicazioni['IN-VIAGGIO'] = W().ubicazioni['IN-VIAGGIO'] || {tipo: '930', cap: 0, blocco: ''};
        ST.T().ordini.filter(function (o) { return o.materiale === m && o.spedito && !o.arrivato; }).forEach(function (o) { nuovoQuant('IN-VIAGGIO', m, o.spedito, '', data, o.numero); }); }
    });
    n.salva();
    return '<p class="lab-nota">Magazzino <b>W100</b> attivo dal ' + L.fd(data) + ': ' + Object.keys(W().ubicazioni).length + ' ubicazioni create. Carico iniziale di ' + W().carico.length + ' unità di carico dalle giacenze contabili (stessa quantità: IM e WMS quadrano). Nessuna scrittura contabile.</p>';
  }
  // ── entrate: in zona di ricevimento, con un compito di messa a posto per ogni UdC ──
  function entrata(mat, qta, data, rif, motivo, lotto) {
    var size = UDC[tipoMat(mat)] || 50, resto = qta, out = [];
    while (resto > 1e-9) {
      var q = Math.min(size, resto), u = numUdc(), x = nuovoQuant('GR-ZONE', mat, q, u, data, rif);
      if (lotto) x.lotto = lotto;
      out.push(compito({tipo: 'PUTAWAY', mat: mat, qta: x.qta, quant: x.id, udc: u, da: 'GR-ZONE', a: libera(mat), creato: data, rif: rif, motivo: motivo || ''}));
      resto = r2(resto - q);
    }
    return out;
  }
  // ── prelievo per una consegna (FIFO) verso la zona di spedizione ──
  function creaPrelievo(c, data, ondata) {
    richiesto();var w=W(),resto=c.qta;
    if(!attivo(data)||data<c.data)throw Error('Data prelievo anteriore alla consegna o all’attivazione W100.');
    if(c.pgi||!Number.isFinite(resto)||resto<=0||r2(resto)!==resto)throw Error('Consegna o quantità non valida.');
    if(w.compiti.some(function(t){return t.tipo==='PICK'&&t.consegna===c.numero;}))throw Error('Prelievo già pianificato per la consegna '+c.numero+'.');
    if(w.ondate&&!ondata){c.ondata='in attesa';return [];}
    var piano=pianoPrelievo(c,data),xd=piano.xd,f=piano.f;
    var out=xd.map(function(x){
      var pa=x.pa, residuo=r2(pa.qta-x.qta);if(pa.qtaOriginale==null)pa.qtaOriginale=pa.qta;
      if(residuo<=1e-9){pa.stato='annullato';pa.confermato=data;pa.motivo='cross-docking verso consegna '+c.numero;}
      else {pa.qta=residuo;pa.motivo='PUTAWAY residuo dopo cross-docking';}
      return compito({tipo:'PICK',mat:c.materiale,qta:x.qta,quant:x.q.id,udc:x.q.udc,da:'GR-ZONE',a:'GI-ZONE',creato:data,rif:c.numero,consegna:c.numero,crossDock:true,putawayOrigine:pa.numero,ondata:ondata||''});
    });
    return out.concat(f.righe.map(function(x){return compito({tipo:'PICK',mat:c.materiale,qta:x.qta,quant:x.q.id,udc:x.q.udc,da:x.q.ubic,a:'GI-ZONE',creato:data,rif:c.numero,consegna:c.numero,ondata:ondata||''});}));
  }
  // Stessa allocazione fisica delle missioni reali, senza numeratori né modifiche.
  // consumi contiene le quantità già assegnate teoricamente dalle altre consegne della simulazione.
  function pianoPrelievo(c,data,consumi){
    richiesto();var w=W(),u=w.ubicazioni,resto=c.qta,xd=[];consumi=consumi||Object.create(null);
    if(!attivo(data)||data<c.data)throw Error('Data prelievo anteriore alla consegna o all’attivazione W100.');
    if(c.pgi||!Number.isFinite(resto)||resto<=0||r2(resto)!==resto)throw Error('Consegna o quantità non valida.');
    if(w.compiti.some(t=>t.tipo==='PICK'&&t.consegna===c.numero))throw Error('Prelievo già pianificato per la consegna '+c.numero+'.');
    if(!u['GI-ZONE']||u['GI-ZONE'].blocco)throw Error('Zona spedizione GI-ZONE bloccata.');
    // Prepara l'intero piano senza annullare o modificare compiti esistenti.
    if(w.crossDock&&!window.QM4?.trFefo?.(c.materiale)&&u['GR-ZONE']&&!u['GR-ZONE'].blocco){
      quanti(function(q){return q.ubic==='GR-ZONE'&&q.mat===c.materiale&&q.qta>0&&q.data<=data&&traceOK(q,data);})
        .sort(function(a,b){return a.data<b.data?-1:a.data>b.data?1:(+a.id.slice(1))-(+b.id.slice(1));})
        .forEach(function(q){
          if(resto<=1e-9)return;
          var ap=aperti().filter(function(t){return t.quant===q.id;}),pa=ap.find(function(t){return t.tipo==='PUTAWAY';});
          if(!pa||pianoCompito(pa.numero)||pa.creato>data||pa.qta<=0||ap.some(function(t){return t!==pa&&!(t.tipo==='PICK'&&t.crossDock);})||
             Math.abs(riservato(q.id)-q.qta)>1e-9)return;
          var x=r2(Math.min(Math.max(0,pa.qta-(consumi[q.id]||0)),resto));if(x<=1e-9)return;
          xd.push({q:q,pa:pa,qta:x});resto=r2(resto-x);
        });
    }
    var f=fifo(c.materiale,resto,['001','002'],function(q){return q.data<=data;},consumi,data);
    if(f.mancante>1e-9)throw Error('A magazzino mancano '+f.mancante+' '+c.materiale+' disponibili. Nessun compito modificato: controlla le messe a posto e le riserve.');
    return {xd:xd,f:f};
  }
  // Riconfezionamento: conferma fisica a scaffale, senza movimento IM né scrittura FI.
  function udcRiconfezionabile(id) {
    id = String(id || '').trim();
    var qs = quanti(function (q) { return q.udc === id && q.qta > 0; });
    if (!id || qs.length !== 1) throw Error('Seleziona una UdC monomateriale esistente.');
    var q = qs[0], u = W().ubicazioni[q.ubic], m = N().materiale(q.mat);
    if (!u || u.blocco || ['001','002'].indexOf(u.tipo) < 0 || riservato(q.id) > 0)
      throw Error('UdC non libera a scaffale: verifica compiti aperti e blocchi di inventario.');
    // Profilo seriale: non modificare l'associazione seriale/UdC senza una selezione dedicata dei seriali.
    if (q.mat === 'TR-ALTA' || (q.seriali && q.seriali.length) || m.profiloSeriale || m.profiloSeriali || m.serializzato || m.seriale)
      throw Error('UdC serializzata: occorre selezionare i singoli seriali (funzione non disponibile).');
    return q;
  }
  function udcRiconfezionabili() {
    richiesto();
    return quanti(function (q) {
      if (!q.udc || q.qta <= 0) return false;
      try { return udcRiconfezionabile(q.udc) === q; } catch (x) { return false; }
    });
  }
  function dataRiconfezionamento(data, q) {
    var w = W();
    if (!attivo(data) || data < q.data ||
        (w.riconfezionamenti || []).some(function (x) {
          return (x.origine === q.udc || x.destinazione === q.udc) && x.data > data;
        }) || w.compiti.some(function (t) {
          return t.udc === q.udc && t.stato === 'confermato' && t.confermato > data;
        })) throw Error('Data anteriore all’attivazione, all’entrata o all’ultima operazione della UdC.');
  }
  function frazionaUdc(i) {
    richiesto(); var n = N(), data = n.data(i.data), w = W(), q = udcRiconfezionabile(i.udc);
    var m = n.materiale(q.mat), v = L.num(i.qta, 'Quantità nuova UdC', 0.01);
    dataRiconfezionamento(data, q);
    if (!Number.isFinite(v) || v <= 0 || v >= q.qta || r2(v) !== v || (String(m.um).toLowerCase() === 'pz' && !Number.isInteger(v)))
      throw Error('Quantità non valida: deve essere positiva, inferiore alla UdC e coerente con l’unità di misura.');
    var a = String(i.a || '').trim().toUpperCase(), u = w.ubicazioni[a];
    if (!u || u.blocco || u.tipo !== w.ubicazioni[q.ubic].tipo)
      throw Error('Scegli una ubicazione libera dello stesso tipo magazzino.');
    if (riservataPicking(a,q.mat)) throw Error('Ubicazione riservata al picking di un altro articolo.');
    if (occupazione(a) >= u.cap) throw Error('Ubicazione di destinazione piena, anche considerando i compiti in arrivo.');
    if (u.tipo === '002' && (inUbic(a).some(function (x) { return x.mat !== q.mat; }) ||
        aperti().some(function (t) { return t.a === a && t.mat !== q.mat; })))
      throw Error('La catasta di destinazione deve essere vuota o contenere lo stesso materiale.');
    var nuova = nuovoQuant(a, q.mat, v, numUdc(), q.data, q.rif);
    if (q.lotto) nuova.lotto = q.lotto;
    if (q.docOrigine) nuova.docOrigine = q.docOrigine;
    q.qta = r2(q.qta - v);
    (w.riconfezionamenti = w.riconfezionamenti || []).push({tipo:'FRAZIONAMENTO',data:data,origine:q.udc,destinazione:nuova.udc,mat:q.mat,lotto:q.lotto||'',qta:v,ubic:a,da:q.ubic,a:a,rif:q.rif,docOrigine:q.docOrigine||''});
    n.salva();
    return '<p class="lab-nota">Nuova UdC <b>' + L.esc(nuova.udc) + '</b> registrata in ' + L.esc(a) + '. Giacenza IM invariata. Stampa la nuova etichetta.</p>';
  }
  function accorpaUdc(i) {
    richiesto(); var n = N(), data = n.data(i.data), w = W();
    var q = udcRiconfezionabile(i.udc), dest = udcRiconfezionabile(i.dest);
    if (q === dest) throw Error('Scegli due UdC differenti.');
    dataRiconfezionamento(data, q); dataRiconfezionamento(data, dest);
    if (q.mat !== dest.mat || (q.lotto || '') !== (dest.lotto || '') ||
        String(q.rif || '') !== String(dest.rif || '') || String(q.docOrigine || '') !== String(dest.docOrigine || '') || q.data !== dest.data)
      throw Error('Le UdC devono avere lo stesso materiale, lotto, documento e data di entrata (FIFO).');
    if (w.ubicazioni[q.ubic].tipo !== w.ubicazioni[dest.ubic].tipo)
      throw Error('Le UdC devono appartenere allo stesso tipo magazzino.');
    var totale = r2(q.qta + dest.qta), max = UDC[tipoMat(q.mat)] || 50;
    if (totale > max) throw Error('Capacità UdC superata: massimo ' + max + ' ' + n.materiale(q.mat).um + '.');
    var v = q.qta;
    dest.qta = totale; q.qta = 0;
    (w.riconfezionamenti = w.riconfezionamenti || []).push({tipo:'ACCORPAMENTO',data:data,origine:q.udc,destinazione:dest.udc,mat:q.mat,lotto:q.lotto||'',qta:v,ubic:dest.ubic,da:q.ubic,a:dest.ubic,rif:q.rif,docOrigine:q.docOrigine||''});
    n.salva();
    return '<p class="lab-nota">UdC <b>' + L.esc(q.udc) + '</b> svuotata; UdC <b>' + L.esc(dest.udc) + '</b> ora contiene ' + totale + ' ' + L.esc(n.materiale(q.mat).um) + '. Giacenza IM invariata. Ristampa l’etichetta di destinazione.</p>';
  }
  // Reso fornitore: riserva esclusivamente il lotto/documento originale.
  function creaPrelievoReso(a) {
    richiesto(); var n=N(), u=W().ubicazioni, resto=a.qta, piano=[];
    if (!a.lotto || !a.riferimento || compitiDi(a.riferimento).length) throw Error('Riferimento reso o lotto non valido o già utilizzato.');
    if (u['GI-ZONE'].blocco) throw Error('Zona spedizione bloccata.');
    quanti(function(q){return q.mat===a.materiale && q.lotto===a.lotto && String(q.rif)===String(a.documento) && q.qta>0 && u[q.ubic] && ['001','002'].indexOf(u[q.ubic].tipo)>=0 && !u[q.ubic].blocco;}).forEach(function(q){
      var x=r2(Math.min(resto,Math.max(0,q.qta-riservato(q.id))));
      if(x>0){piano.push({q:q,qta:x});resto=r2(resto-x);}
    });
    if(resto>1e-9) throw Error('Lotto originale non disponibile a scaffale per tutta la quantità. Verifica ubicazioni, riserve e quarantena.');
    return piano.map(function(x){return compito({tipo:'RESO',mat:a.materiale,qta:x.qta,quant:x.q.id,udc:x.q.udc,da:x.q.ubic,a:'GI-ZONE',creato:a.data,rif:a.riferimento,reso:a.riferimento,lotto:a.lotto});});
  }
  function compitiDi(rif) { return attivo() ? W().compiti.filter(function (t) { return t.rif === rif; }) : []; }
  function statoPrelievo(c) {
    var t = W().compiti.filter(function (x) { return x.consegna === c.numero && x.tipo === 'PICK'; });
    var aperti = t.filter(function (x) { return x.stato === 'aperto'; });
    var prel = r2(t.filter(function (x) { return x.stato === 'confermato'; }).reduce(function (s, x) { return s + (Number(x.qtaEff) || 0); }, 0));
    var viaggio = r2(aperti.reduce(function (s, x) { return s + x.qta; }, 0));
    var mancante = Math.max(0, r2(c.qta - prel - viaggio));
    var completo = !aperti.length && Math.abs(prel - c.qta) < 1e-9;
    return {stato: !t.length ? (c.ondata === 'in attesa' ? 'A' : '') : completo ? 'C' : prel > 0 || !aperti.length ? 'B' : 'A',
      aperti: aperti.length, prelevato: prel, mancante: mancante, compiti: t};
  }
  // giorno dell'ultimo prelievo confermato con la pistola per una consegna: prima di allora non si imballa e non si spedisce
  function ultimoPrelievo(consegna) {
    return W().compiti.reduce(function(m,t){return t.consegna===consegna&&t.tipo==='PICK'&&t.stato==='confermato'&&String(t.confermato||'')>m?String(t.confermato):m;},'');
  }
  function pianoUscitaSpedizione(c,q,data) {
    if(!Number.isFinite(q)||q<=0)throw Error('Quantità di uscita non valida.');
    if(!W().ubicazioni['GI-ZONE']||W().ubicazioni['GI-ZONE'].blocco)throw Error('Zona GI-ZONE non disponibile.');
    var qs=quanti(function(x){return x.qta>0&&x.ubic==='GI-ZONE'&&x.mat===c.materiale&&x.rif===c.numero;});
    var disp=r2(qs.reduce(function(s,x){return s+x.qta;},0));
    if(disp+1e-9<q)throw Error('In zona di spedizione mancano '+r2(q-disp)+' della consegna '+c.numero+'. Nessuna merce scaricata.');
    if(disp>q+1e-9)throw Error('In GI-ZONE la quantità supera quella della consegna '+c.numero+'. Verifica i prelievi prima di spedire.');
    var prelevata=ultimoPrelievo(c.numero);
    if(data&&prelevata>data)
      throw Error('Data troppo presto: hai scritto il '+L.fd(data)+', ma con la pistola RF la merce della consegna '+c.numero+' è stata prelevata il '+L.fd(prelevata)+'. Prima si preleva, poi si imballa e si spedisce: nella casella «Data» scrivi '+L.fd(prelevata)+' (o un giorno dopo) e ripremi il pulsante.');
    qs.forEach(x=>traceCheck(x,data||oggi()));var lotti={};qs.forEach(function(x){if(x.lotto)lotti[x.lotto]=r2((lotti[x.lotto]||0)+x.qta);});
    return {quanti:qs,lotti:Object.keys(lotti).map(function(l){return {lotto:l,qta:lotti[l]};})};
  }
  function uscitaSpedizione(c,q,data) {
    var p=pianoUscitaSpedizione(c,q,data);
    p.quanti.forEach(function(x){x.qta=0;});
    return p.lotti;
  }
  // ── approvvigionamento della produzione (staging) e consumo dal PSA ──
  function approvvigiona(i) {
    richiesto(); var n = N(), data = n.data(i.data), o = window.PP4.ord(i.ordine), cp = window.PP4.comp(o), cm = cp.mat, ferro = cm === 'FERRO', um = ferro ? 'kg' : 'pz';
    var kg = L.num(i.kg == null || i.kg === '' ? r2(cp.q * o.qta) : i.kg, ferro ? 'Ferro (kg)' : cm + ' (pz)', 1);
    var f = fifo(cm, kg, ferro ? ['002'] : ['001'],q=>q.data<=data,null,data);
    if (f.mancante > 1e-9) throw Error((ferro ? 'In catasta mancano ' + L.n0(f.mancante) + ' kg di ferro disponibili.' : 'A scaffale mancano ' + L.n0(f.mancante) + ' pz di ' + cm + ' disponibili: controlla che lo stadio prima sia entrato e messo a posto.'));
    var t = f.righe.map(function (x) { return compito({tipo: 'STAGING', mat: cm, qta: x.qta, quant: x.q.id, udc: x.q.udc, da: x.q.ubic, a: 'PSA-L1', creato: data, rif: o.numero, ordine: o.numero}); });
    n.salva();
    return '<p class="lab-nota">Creati ' + t.length + ' compiti di approvvigionamento (FIFO) per ' + L.n0(kg) + ' ' + um + ' di ' + (ferro ? 'ferro' : cm) + ' verso l\'area PSA-L1 dell\'ordine ' + o.numero + ': ' + t.map(function (x) { return x.numero + ' ' + x.da + ' ' + L.n0(x.qta) + ' ' + um; }).join(' · ') + '.</p>';
  }
  function consumaPSA(mat,qta,ordine,data){
    var qs=inUbic('PSA-L1').filter(q=>q.mat===mat&&q.qta>0&&(!data||q.data<=data)&&traceOK(q,data||oggi())).sort((a,b)=>traceSort(a,b)||a.data.localeCompare(b.data)),resto=qta,plan=[],lotti={};
    qs.forEach(q=>{var d=Math.min(q.qta,resto);if(d>0){plan.push({q,d});resto=r2(resto-d);if(q.lotto)lotti[q.lotto]=r2((lotti[q.lotto]||0)+d);}});
    if(resto>1e-9)throw Error('WMS attivo: materiale utilizzabile insufficiente in PSA-L1. Prima approvvigionamento e conferma RF (controlla FEFO/richiamo).');
    plan.forEach(x=>x.q.qta=r2(x.q.qta-x.d));
    return Object.entries(lotti).map(([lotto,qta])=>({lotto,qta}));
  }
  // ── conto lavoro: 541 la merce esce dalle ubicazioni (ricevimento, scaffale, catasta o PSA, FIFO) verso l'ubicazione del terzista (tipo 950); 543 la consuma lì ──
  function inviaTerzista(mat, qta, forn, rif, data) {
    var u = W().ubicazioni, dove = 'TERZI-' + forn;
    var fonti = quanti(function (q) { return q.qta > 0 && q.mat === mat && u[q.ubic] && ['902', '001', '002', '100'].indexOf(u[q.ubic].tipo) >= 0 && !u[q.ubic].blocco && !riservato(q.id)&&q.data<=data&&traceOK(q,data); })
      .sort(function (a, b) { return traceSort(a,b)||a.data.localeCompare(b.data); });
    var disp = r2(fonti.reduce(function (t, q) { return t + q.qta; }, 0));
    if (disp + 1e-9 < qta) throw Error('WMS attivo: fra ricevimento, scaffale, catasta e bordo linea ci sono solo ' + L.n0(disp) + ' ' + mat + ' liberi (senza compiti aperti): non si possono mandare ' + L.n0(qta) + ' al terzista.');
    if (!u[dove]) u[dove] = {tipo: '950', cap: 0, blocco: ''};
    var resto = qta; fonti.forEach(function (q) { if (resto <= 1e-9) return; var x = Math.min(q.qta, resto); q.qta = r2(q.qta - x); resto = r2(resto - x); var z=nuovoQuant(dove, mat, x, q.udc, q.data, rif);if(q.lotto)z.lotto=q.lotto; });
  }
  function consumaTerzista(mat,qta,forn,data){
    var lista=inUbic('TERZI-'+forn).filter(q=>q.mat===mat&&q.qta>0&&traceOK(q,data||oggi())).sort((a,b)=>traceSort(a,b)||a.data.localeCompare(b.data)),resto=qta,plan=[],lotti={};
    lista.forEach(q=>{var d=Math.min(q.qta,resto);if(d>0){plan.push({q,d});resto=r2(resto-d);if(q.lotto)lotti[q.lotto]=r2((lotti[q.lotto]||0)+d);}});
    if(resto>1e-9)throw Error('Quantità utilizzabile presso terzista insufficiente (FEFO/richiamo).');
    plan.forEach(x=>x.q.qta=r2(x.q.qta-x.d));return Object.entries(lotti).map(([lotto,qta])=>({lotto,qta}));
  }
  // ── Wave Management: simulazione finita, rilascio selettivo e tracciabile ──
  function paramOndate(i){
    richiesto();i=i||{};var base=oggi()>W().attivo?oggi():W().attivo,data=i.data||base,inizio=i.inizio||'06:00',fine=i.fine||'22:00';
    tempo(data,inizio);tempo(data,fine);
    if(data<base||inizio<'06:00'||fine>'22:00'||fine<=inizio)throw Error('Data/finestra non valida: stato corrente, turno 06:00–22:00.');
    function intero(k,def,min,max){var v=i[k]==null?def:i[k];if(!/^\d+$/.test(String(v))||!Number.isInteger(+v)||+v<min||+v>max)throw Error(k+': indica un intero da '+min+' a '+max+'.');return +v;}
    var SP=window.SP4,imballo=i.imballo||'EUR';
    if(!SP||!SP.IMBALLI||!SP.IMBALLI[imballo])throw Error('Modulo spedizione o imballo non disponibile.');
    return {data:data,inizio:inizio,fine:fine,addettiPick:intero('addettiPick',2,1,3),addettiPack:intero('addettiPack',1,1,8),minPack:intero('minPack',5,1,60),maxConsegne:intero('maxConsegne',4,1,20),buffer:intero('buffer',15,0,120),sogliaBaie:intero('sogliaBaie',85,1,100),imballo:imballo};
  }
  function stimaColliOndata(c,p){
    var SP=window.SP4,m=N().materiale(c.materiale),sped=S().sped||{},im=Object.assign({},SP.IMBALLI[p.imballo],(sped.imballi||{})[p.imballo]||{}),key=c.materiale+'|'+p.imballo,reg=(sped.regole||{})[key]||SP.REGOLE[key],peso=Number(m.peso||1);
    var max=Math.min(reg?reg.pezzi:im.max,Math.floor((im.portata-im.tara)/peso+1e-9));
    if(String(m.um).toLowerCase()!=='pz'||!Number.isInteger(c.qta)||c.qta<=0||!Number.isInteger(max)||max<1||!(peso>0))throw Error('Packing non compatibile con materiale/unità di misura/portata dell’imballo.');
    var cs=(sped.colli||[]).filter(x=>String(x.consegna)===String(c.numero)),imb=r2(cs.reduce((s,x)=>s+x.qta,0)),resto=r2(c.qta-imb);
    if(resto<0||!Number.isInteger(resto)||cs.some(x=>x.materiale!==c.materiale||!Number.isInteger(x.qta)||x.qta<=0))throw Error('Colli esistenti non coerenti con la consegna.');
    var nuovi=Math.ceil(resto/max);return {nuovi:nuovi,totali:cs.length+nuovi,perCollo:max};
  }
  function righeOndata(c,p,consumi){
    var x=pianoPrelievo(c,p.data,consumi);
    return x.xd.map(r=>({quant:r.q.id,udc:r.q.udc,da:r.q.ubic,a:'GI-ZONE',mat:r.q.mat,qta:r.qta,crossDock:true,consegna:c.numero})).concat(x.f.righe.map(r=>({quant:r.q.id,udc:r.q.udc,da:r.q.ubic,a:'GI-ZONE',mat:r.q.mat,qta:r.qta,crossDock:false,consegna:c.numero})));
  }
  // Schedulazione virtuale a passi di 5 minuti, con coppie compatibili, finestre e UdC non simultanee.
  // I piani risultanti non sono assegnazioni registrate; i tempi del packing sono ipotesi dichiarate.
  function slotOndate(tasks,da,p,busy){
    var out=[],end=orarioMin(p.fine),data=p.data,w=W(),occupati=[];busy=busy||[];
    var vivi=pianiRisorse().filter(x=>x.stato==='in_corso');
    var tuttiPiani=pianiRisorse().filter(x=>x.stato!=='annullato'&&x.data===data);
    tuttiPiani.forEach(x=>{var t=w.compiti.find(t=>String(t.numero)===String(x.compito));occupati.push({risorsa:x.risorsa,carrello:x.carrello,quant:t&&t.quant,da:orarioMin(x.inizio),a:orarioMin(x.fine)});});
    occupati=occupati.concat(busy);
    for(var t of tasks){
      var req=requisitoCompito(t),slot=null;
      for(var j=Math.ceil(da/5)*5;j+req.durata<=end&&!slot;j+=5){
        var a=j+req.durata,over=occupati.concat(out).filter(x=>j<x.a&&x.da<a);
        if(over.some(x=>t.quant&&x.quant===t.quant))continue;
        if(Array.from({length:Math.ceil(req.durata/5)},(_,k)=>j+5*k).some(k=>over.filter(x=>x.da<k+5&&k<x.a).length>=p.addettiPick))continue;
        for(var ris of w.risorse){for(var car of Object.keys(CARRELLI)){
          if(!abilita(req,ris,car)||bloccoRisorsa(ris,car,data,oraMin(j),oraMin(a))||over.some(x=>x.risorsa===ris||x.carrello===car)||vivi.some(x=>x.risorsa===ris||x.carrello===car))continue;
          slot={risorsa:ris,carrello:car,quant:t.quant,da:j,a:a,consegna:t.consegna||'',minuti:req.durata};break;
        }if(slot)break;}
      }
      if(!slot)return null;out.push(slot);
    }
    return {slot:out,fine:out.reduce((m,x)=>Math.max(m,x.a),da),minuti:out.reduce((m,x)=>m+x.minuti,0)};
  }
  // Staging OUT: suddivisione gestionale della GI-ZONE, non nuove ubicazioni fisiche.
  // Il posto equivalente è un'UdC non imballata oppure un SSCC non caricato.
  var AREE_STAGING=['S01','S02','S03'];
  function configStaging(){
    var saved=W().stagingSped||{},c=saved.config||{};
    return {attiva:c.attiva===true,S01:c.S01==null?8:c.S01,S02:c.S02==null?8:c.S02,S03:c.S03==null?8:c.S03,soglia:c.soglia||85,addettiPack:c.addettiPack||1,minPack:c.minPack||5,orePack:c.orePack||8};
  }
  function salvaConfigStaging(i){
    richiesto();if(!['si','no'].includes(i.attiva))throw Error('Scegli se attivare lo staging spedizioni.');
    function intero(k,min,max){if(!/^\d+$/.test(String(i[k]))||+i[k]<min||+i[k]>max)throw Error(k+': intero da '+min+' a '+max+'.');return +i[k];}
    var c={attiva:i.attiva==='si',S01:intero('S01',0,999),S02:intero('S02',0,999),S03:intero('S03',0,999),soglia:intero('soglia',50,100),addettiPack:intero('addettiPack',1,8),minPack:intero('minPack',1,60),orePack:intero('orePack',1,16)};
    if(c.attiva&&!AREE_STAGING.some(k=>c[k]>0))throw Error('Attiva almeno una zona con capacità positiva.');
    var st=W().stagingSped||{assegnazioni:{}};st.config=c;W().stagingSped=st;N().salva();
    return '<p>Configurazione salvata. Nessun movimento di magazzino; eventuali eccedenze sono segnalate dal monitor.</p>';
  }
  function monitorStaging(){
    richiesto();var w=W(),s=S(),cfg=configStaging(),sped=s.sped||{},assegnazioni=(w.stagingSped||{}).assegnazioni||{},rows=[],allarmi=[];
    var aree=AREE_STAGING.map(k=>({codice:k,capacita:cfg[k],occupati:0,impegnati:0,consegne:0,liberi:cfg[k]}));
    function avviso(l,rif,testo,azione){allarmi.push({livello:l,rif:String(rif),testo:testo,azione:azione});}
    (s.consegne||[]).filter(c=>c.wm&&c.tipo==='LF'&&c.pgi===false).forEach(c=>{
      var a=assegnazioni[c.numero],area=a&&aree.find(x=>x.codice===a.area),pre=statoPrelievo(c),qs=inUbic('GI-ZONE').filter(q=>String(q.rif)===String(c.numero)&&q.mat===c.materiale&&q.qta>0),cs=(sped.colli||[]).filter(x=>String(x.consegna)===String(c.numero));
      var imballato=cs.reduce((sum,x)=>sum+x.qta,0),scarichi=cs.filter(x=>!x.caricato).length,caricati=cs.length-scarichi;
      // In caso di imballo parziale non conosciamo l'UdC sorgente dei singoli pezzi:
      // tratteniamo prudenzialmente tutti i posti UdC finché il packing non è completo.
      var udc=imballato>=c.qta?0:new Set(qs.map(q=>q.udc||q.id)).size,occupati=udc+scarichi,ap=pre.compiti.filter(t=>t.stato==='aperto'),incoming=ap.length;
      var colli=null,errore='';try{colli=stimaColliOndata(c,{imballo:a&&a.imballo||'EUR'}).nuovi;}catch(err){errore=err.message;}
      var inFlusso=!!area||occupati>0||incoming>0||pre.prelevato>0;
      var impegnati=inFlusso?Math.max(occupati+incoming,scarichi+(colli||0)):0;
      var ready=pre.stato==='C'&&imballato<c.qta,previsto=!ready&&inFlusso&&imballato<c.qta;
      var t=(sped.trasporti||[]).find(t=>!t.partenza&&(t.consegne||[]).some(k=>String(k)===String(c.numero))),b=t&&t.baia&&!t.baia.annullata&&!t.baia.rinuncia&&!t.baia.uscita?t.baia:null;
      var r={numero:c.numero,mat:c.materiale,qta:c.qta,area:area?area.codice:'',udc:udc,incoming:incoming,sscc:scarichi,caricati:caricati,occupati:occupati,impegnati:impegnati,colli:colli,ready:ready,previsto:previsto,stato:caricati&&caricati===cs.length&&imballato>=c.qta?'Caricato':scarichi&&imballato>=c.qta?'Pronto al carico':ready?'Coda packing':incoming?'Picking in corso':c.ondata==='in attesa'?'In attesa di ondata':'Da preparare',trasporto:t&&t.numero||'',baia:b&&b.codice||'',finestra:b?b.data+' '+b.inizio+'–'+b.fine:'',errore:errore};
      rows.push(r);
      if(area){area.occupati+=occupati;area.impegnati+=impegnati;area.consegne++;}
      if(cfg.attiva&&!area&&impegnati>0)avviso('critica',c.numero,'Merce o missioni senza area di staging assegnata ('+impegnati+' posti stimati).','Assegnare una zona prima di rilasciare nuove ondate');
      if(cfg.attiva&&errore&&inFlusso&&imballato<c.qta)avviso('attenzione',c.numero,'Stima packing incompleta: '+errore,'Verificare materiale e imballo');
    });
    aree.forEach(a=>{
      a.liberi=Math.max(0,a.capacita-a.impegnati);a.perc=a.capacita>0?r2(100*a.impegnati/a.capacita):a.impegnati>0?null:0;
      if(cfg.attiva&&a.impegnati>a.capacita)avviso('critica',a.codice,'Saturazione staging: '+a.impegnati+' posti impegnati su '+a.capacita+' (occupati '+a.occupati+').','Caricare i colli pronti o ridistribuire le consegne; non sovraccaricare la zona');
      else if(cfg.attiva&&a.capacita>0&&a.perc>=cfg.soglia)avviso('attenzione',a.codice,'Staging al '+a.perc+'% della capacità impegnata.','Coordinare nuove ondate con packing e camion');
    });
    var pronti=rows.filter(r=>r.ready),previsti=rows.filter(r=>r.previsto),sum=(rs,k)=>rs.reduce((n,r)=>n+(r[k]||0),0),colliPronti=sum(pronti,'colli'),colliPrevisti=sum(previsti,'colli'),minuti=(colliPronti+colliPrevisti)*cfg.minPack,capacita=cfg.addettiPack*cfg.orePack*60,perc=r2(minuti/capacita*100),unknown=pronti.concat(previsti).filter(r=>r.colli==null).length;
    if(cfg.attiva&&perc>=cfg.soglia)avviso(perc>100?'critica':'attenzione','Packing','Carico packing stimato '+perc+'% del turno ('+minuti+' min su '+capacita+').','Aumentare capacità packing o scaglionare le ondate');
    return {config:cfg,aree:aree,consegne:rows,occupati:sum(rows,'occupati'),impegnati:sum(rows,'impegnati'),senzaArea:sum(rows.filter(r=>!r.area),'impegnati'),capacita:sum(aree,'capacita'),packing:{pronti:pronti.length,previsti:previsti.length,colliPronti:colliPronti,colliPrevisti:colliPrevisti,minuti:minuti,capacita:capacita,perc:perc,unknown:unknown},allarmi:allarmi};
  }
  function assegnaStaging(i){
    richiesto();var m=monitorStaging(),r=m.consegne.find(x=>String(x.numero)===String(i.consegna)),a=m.aree.find(x=>x.codice===i.area);
    if(!m.config.attiva||!r||!a||a.capacita<1)throw Error('Attiva lo staging e scegli una consegna aperta e una zona disponibile.');
    if(r.caricati)throw Error('Carico già iniziato: non riassegnare la zona finché vi sono colli sul camion.');
    var sp=W().stagingSped,old=(sp.assegnazioni||{})[r.numero],imballo=old&&old.imballo||'EUR',c=S().consegne.find(c=>String(c.numero)===String(r.numero)),richiesti=Math.max(r.impegnati,r.sscc+stimaColliOndata(c,{imballo:imballo}).nuovi);
    if(a.impegnati-(r.area===a.codice?r.impegnati:0)+richiesti>a.capacita)throw Error('Capacità staging insufficiente in '+a.codice+'. Scegli un’altra zona o libera spazio.');
    (sp.assegnazioni=sp.assegnazioni||{})[r.numero]={area:a.codice,imballo:imballo};N().salva();
    return '<p>Consegna '+L.esc(r.numero)+' assegnata a '+a.codice+' (posti stimati: '+richiesti+').</p>';
  }
  function rimuoviStaging(i){
    richiesto();var m=monitorStaging(),r=m.consegne.find(x=>String(x.numero)===String(i.consegna));
    if(!r||!r.area)throw Error('Scegli una consegna aperta assegnata.');
    if(r.occupati||r.incoming||r.caricati)throw Error('Merce presente o missioni aperte: riassegna a un’altra zona, non eliminare la destinazione.');
    delete W().stagingSped.assegnazioni[r.numero];N().salva();return '<p>Assegnazione staging rimossa.</p>';
  }
  function pianoOndate(i){
    var stage=monitorStaging(),cfgStage=stage.config,defaults=cfgStage.attiva?{addettiPack:cfgStage.addettiPack,minPack:cfgStage.minPack}:{},p=paramOndate(Object.assign(defaults,i||{})),w=W(),s=S(),SP=window.SP4,sped=s.sped||{},data=p.data,inizio=orarioMin(p.inizio),fine=orarioMin(p.fine);
    var stageUse=Object.fromEntries(stage.aree.map(a=>[a.codice,a.impegnati]));
    var avvisi=[],rinvii=[],waves=[],consumi=Object.create(null),trasporti=(sped.trasporti||[]).filter(t=>!t.partenza),baie=[];
    // agendaBaie non deve inizializzare il sottosistema durante una semplice previsione.
    if(s.sped&&Array.isArray(sped.trasporti)&&Array.isArray(sped.colli)){
      baie=SP.agendaBaie(data,p.inizio).baie.map(b=>({baia:b.baia,saturazione:b.saturazione,utilizzo:b.utilizzo,minPrenotati:b.minPrenotati,inUso:b.inUso.slice()}));
    }else baie=Object.keys(SP.BAIE||{}).map(b=>({baia:b,saturazione:0,utilizzo:0,minPrenotati:0,inUso:[]}));
    baie.filter(b=>b.saturazione>=p.sogliaBaie).forEach(b=>avvisi.push({rif:b.baia,testo:'Saturazione prenotazioni '+b.saturazione+'%: monitorare ritardi e riprogrammazioni.'}));
    if(cfgStage.attiva)stage.allarmi.forEach(a=>avvisi.push({rif:a.rif,testo:a.testo+' '+a.azione+'.'}));
    function truck(c){return trasporti.find(t=>(t.consegne||[]).some(k=>String(k)===String(c.numero)));}
    function baia(t){var b=t&&t.baia;return b&&!b.annullata&&!b.rinuncia&&!b.uscita?b:null;}
    var tutte=(s.consegne||[]).filter(c=>c.wm&&c.tipo==='LF'&&c.pgi===false&&c.data<=data),attesa=tutte.filter(c=>c.ondata==='in attesa'),attesaIds=new Set(attesa.map(c=>String(c.numero)));
    // Lavoro preesistente: le nuove ondate non utilizzano le stesse finestre o gli stessi colli.
    var assegnati=pianiRisorse().filter(x=>pianoVivo(x)&&x.data===data),fineBack=assegnati.reduce((m,x)=>Math.max(m,orarioMin(x.fine)),inizio),backlog=[];
    aperti().filter(t=>t.creato<=data&&!pianoCompito(t.numero)).forEach(t=>{
      try{compitoPraticabile(t,data);backlog.push(t);}catch(err){avvisi.push({rif:t.numero,testo:'Compito preesistente non praticabile: '+err.message});}
    });
    var back=slotOndate(backlog,inizio,p,[]);
    if(!back&&backlog.length){fineBack=fine;avvisi.push({rif:'Picking',testo:'La capacità del turno non copre il lavoro preesistente; rinvia le nuove ondate o modifica risorse/finestra.'});}
    else if(back)fineBack=Math.max(fineBack,back.fine);
    var colliBack=0;
    tutte.filter(c=>!attesaIds.has(String(c.numero))).forEach(c=>{
      try{colliBack+=stimaColliOndata(c,p).nuovi;}catch(err){avvisi.push({rif:c.numero,testo:'Packing preesistente da verificare: '+err.message});}
    });
    var finePackBack=fineBack+Math.ceil(colliBack/p.addettiPack)*p.minPack,cursore=finePackBack,inizioPrima=cursore;
    var packBudget=cfgStage.attiva?Math.min(fine-inizio,cfgStage.orePack*60)*p.addettiPack:null,packUsati=colliBack*p.minPack;
    if(packBudget!==null&&packUsati>packBudget)avvisi.push({rif:'Packing',testo:'Arretrato superiore ai minuti disponibili del turno packing configurato nello staging.'});
    if(finePackBack>fine)avvisi.push({rif:'Packing',testo:'Arretrato packing oltre il termine del turno.'});
    // Termine camion = merce pronta prima dell'inizio della baia, al netto del buffer scelto.
    // Una baia già troppo corta non può essere risolta semplicemente anticipando il picking.
    function info(c){
      var t=truck(c),b=baia(t),prio=prioritaConsegna(c,data),colli=stimaColliOndata(c,p),risco='',termine=fine,load=null;
      if(b){
        if(b.data<data)risco='Appuntamento baia scaduto: riprogramma il camion.';
        else if(b.data===data)termine=Math.min(fine,orarioMin(b.inizio)-p.buffer);
        var all=(t.consegne||[]).map(k=>(s.consegne||[]).find(c=>String(c.numero)===String(k))).filter(Boolean);
        try{load=10+3*all.reduce((a,x)=>a+stimaColliOndata(x,p).totali,0);}catch(err){avvisi.push({rif:t.numero,testo:'Stima carico camion incompleta: '+err.message});}
        if(load!=null&&load>orarioMin(b.fine)-orarioMin(b.inizio))risco='Finestra baia insufficiente: '+load+' min stimati per il camion; riprogramma.';
      }
      return {c:c,prio:prio,colli:colli,t:t&&t.numero||'',baia:b&&b.codice||'',dataBaia:b&&b.data||'',finestra:b?b.inizio+'–'+b.fine:'',termine:termine,caricoMin:load,risco:risco};
    }
    var candidati=[];
    attesa.forEach(c=>{try{candidati.push(info(c));}catch(err){rinvii.push({consegna:c.numero,mat:c.materiale,motivo:err.message});}});
    candidati.sort((a,b)=>a.termine-b.termine||confrontoPriorita(a.prio,b.prio)||String(a.c.numero).localeCompare(String(b.c.numero)));
    var corrente=[];
    function valuta(rows,da){
      if(!rows.length)return null;
      var tasks=rows.flatMap(r=>r.picks),pk=slotOndate(tasks,da,p,[]);
      if(!pk)return null;
      var colli=rows.reduce((s,r)=>s+r.colli.nuovi,0),durPack=Math.ceil(colli/p.addettiPack)*p.minPack,fp=pk.fine+durPack;
      if(fp>fine||rows.some(r=>fp>r.termine))return null;
      return {inizio:oraMin(Math.ceil(da/5)*5),finePick:oraMin(pk.fine),finePack:oraMin(fp),fineMin:fp,minutiPick:pk.minuti,minutiPack:colli*p.minPack,colli:colli,consegne:rows.map(r=>({numero:r.c.numero,mat:r.c.materiale,qta:r.c.qta,colli:r.colli.nuovi,pezziCollo:r.colli.perCollo,trasporto:r.t,baia:r.baia,dataBaia:r.dataBaia,finestra:r.finestra,termine:r.prio.termine,urgente:r.prio.urgente,caricoMin:r.caricoMin,picks:r.picks,areaStaging:r.areaStaging||'',postiStaging:r.postiStaging||0})),slot:pk.slot};
    }
    function chiudi(){
      if(!corrente.length)return;var onda=valuta(corrente,cursore);
      if(!onda)throw Error('Piano ondata diventato incoerente: aggiorna la simulazione.');
      onda.proposta=waves.length+1;waves.push(onda);cursore=onda.fineMin;corrente=[];
    }
    candidati.forEach(r=>{
      var c=r.c;
      if(r.risco){rinvii.push({consegna:c.numero,mat:c.materiale,motivo:r.risco});return;}
      try{r.picks=righeOndata(c,p,consumi);r.picks.forEach(t=>{requisitoCompito(t);if(!tragitto(t.da,t.a))throw Error('Ubicazione fuori dal modello delle percorrenze.');});}catch(err){rinvii.push({consegna:c.numero,mat:c.materiale,motivo:err.message});return;}
      if(cfgStage.attiva){
        if(packUsati+r.colli.nuovi*p.minPack>packBudget){rinvii.push({consegna:c.numero,mat:c.materiale,motivo:'Congestione packing: superato il budget di '+packBudget+' minuti/uomo nel turno configurato. Scagliona le ondate o modifica la capacità.'});return;}
        // Nessun rilascio presunto di spazio da camion futuri: si libera solo con carico reale.
        if(stage.senzaArea>0){rinvii.push({consegna:c.numero,mat:c.materiale,motivo:'Prima assegna le consegne già in flusso senza area di staging.'});return;}
        var sr=stage.consegne.find(x=>String(x.numero)===String(c.numero));
        r.postiStaging=Math.max(r.picks.length,r.colli.nuovi+(sr?sr.sscc:0),sr?sr.occupati:0);
        var zone=stage.aree.filter(a=>a.capacita>0&&(!sr||!sr.area||sr.area===a.codice)).map(a=>({codice:a.codice,liberi:a.capacita-stageUse[a.codice]+(sr&&sr.area===a.codice?sr.impegnati:0)})).filter(a=>a.liberi>=r.postiStaging).sort((a,b)=>a.liberi-b.liberi||a.codice.localeCompare(b.codice));
        if(!zone.length){rinvii.push({consegna:c.numero,mat:c.materiale,motivo:'Staging insufficiente: servono '+r.postiStaging+' posti equivalenti. Assegna una zona più ampia o attendi il carico dei camion.'});return;}
        r.areaStaging=zone[0].codice;r.deltaStaging=r.postiStaging-(sr&&sr.area===r.areaStaging?sr.impegnati:0);
      }
      if(corrente.length>=p.maxConsegne||!valuta(corrente.concat(r),cursore))chiudi();
      if(!valuta(corrente.concat(r),cursore)){
        rinvii.push({consegna:c.numero,mat:c.materiale,motivo:r.dataBaia===data?'Capacità insufficiente prima della baia '+r.baia+' (buffer incluso): riprogramma o aumenta risorse.':'Capacità picking/packing insufficiente nella finestra o nessuna coppia compatibile.'});return;
      }
      if(cfgStage.attiva){stageUse[r.areaStaging]+=r.deltaStaging;packUsati+=r.colli.nuovi*p.minPack;}
      corrente.push(r);r.picks.forEach(t=>{consumi[t.quant]=r2((consumi[t.quant]||0)+t.qta);});
    });chiudi();
    var incluse=new Set(waves.flatMap(o=>o.consegne.map(c=>String(c.numero))));
    var camion=trasporti.map(t=>{
      var b=baia(t);if(!b||b.data!==data)return null;
      var cs=(t.consegne||[]).map(k=>(s.consegne||[]).find(c=>String(c.numero)===String(k))).filter(Boolean),mancanti=cs.filter(c=>!incluse.has(String(c.numero))&&!(statoPrelievo(c).stato==='C'&&stimaColliSicura(c)===0)).map(c=>c.numero);
      var completate=waves.filter(o=>o.consegne.some(c=>c.trasporto===t.numero)).map(o=>o.finePack).sort(),ag=baie.find(a=>a.baia===b.codice),altri=ag&&ag.inUso.filter(id=>String(id)!==String(t.numero))||[];
      if(mancanti.length)avvisi.push({rif:t.numero,testo:'Camion non completamente coperto dal piano: '+mancanti.join(', ')+'. Verifica le consegne già in lavoro.'});
      if(altri.length)avvisi.push({rif:t.numero,testo:'Baia attualmente occupata da '+altri.join(', ')+': verificare rilascio effettivo.'});
      return {numero:t.numero,baia:b.codice,finestra:b.inizio+'–'+b.fine,saturazione:ag?ag.saturazione:null,prontoPrevisto:completate.at(-1)||'',mancanti:mancanti,stato:mancanti.length?'DA VERIFICARE':altri.length?'RISCHIO OCCUPAZIONE':'COPERTO DAL PIANO'};
    }).filter(Boolean);
    function stimaColliSicura(c){try{return stimaColliOndata(c,p).nuovi;}catch(err){return -1;}}
    // La firma rende impossibile rilasciare una proposta vecchia dopo variazioni di stock, risorse o appuntamenti.
    var prima=waves[0],firma=prima?JSON.stringify([p,prima.consegne,prima.inizio,prima.finePick,prima.finePack,prima.slot,camion,cfgStage.attiva?[cfgStage,stage.aree,stage.senzaArea]:null]):'';
    return {parametri:p,ondate:waves,rinvii:rinvii,avvisi:avvisi,baie:baie,camion:camion,attesa:attesa.length,staging:cfgStage.attiva?stage.aree.map(a=>Object.assign({},a,{dopoPiano:stageUse[a.codice]})):null,stagingPacking:cfgStage.attiva?{minuti:packUsati,capacita:packBudget}:null,backlog:{compiti:backlog.length+assegnati.length,colli:colliBack,fineStimata:oraMin(Math.min(1439,inizioPrima)),oltreTurno:inizioPrima>fine},firma:firma};
  }
  function rilasciaOndataPianificata(i){
    richiesto();var n=N(),data=n.data(i.data),p=pianoOndate(i),onda=p.ondate[0],w=W();
    if(!onda)throw Error('Nessuna ondata fattibile da rilasciare.');
    if(!i.firma||i.firma!==p.firma)throw Error('Proposta cambiata: ricalcola e verifica la prima ondata prima di rilasciare.');
    var snapshot=JSON.parse(JSON.stringify(S()));
    try{
      var nome='ONDA-'+((w.ondateRilasciate||[]).length+1),tutti=[];
      onda.consegne.forEach(r=>{
        var c=S().consegne.find(c=>String(c.numero)===String(r.numero)&&c.ondata==='in attesa'&&c.pgi===false);
        if(!c)throw Error('Consegna non più in attesa: '+r.numero);
        var tasks=creaPrelievo(c,data,nome);c.ondata=nome;tutti=tutti.concat(tasks);
        if(r.areaStaging)(w.stagingSped.assegnazioni=w.stagingSped.assegnazioni||{})[c.numero]={area:r.areaStaging,imballo:p.parametri.imballo};
      });
      // Giro a serpentina come nel rilascio classico, con cross-docking prima della messa a posto residua.
      function ord(a,b){var x=geometriaUbic(a),y=geometriaUbic(b);if(!x||!y)return a.localeCompare(b);return x.x-y.x||((Math.floor(x.x/8)%2===0?1:-1)*(x.y-y.y))||x.z-y.z;}
      tutti.sort((a,b)=>Number(!!b.crossDock)-Number(!!a.crossDock)||ord(a.da,b.da)||(+a.numero)-(+b.numero)).forEach((t,k)=>{t.seq=k+1;});
      function percorso(ts){var da='GI-ZONE',sum=0;for(var t of ts){var x=tragitto(da,t.da);if(!x)return null;sum+=x.metri;da=t.da;}var r=tragitto(da,'GI-ZONE');return r?r2(sum+r.metri):null;}
      var perOrdine=r2(onda.consegne.reduce((sum,c)=>sum+(percorso(tutti.filter(t=>String(t.consegna)===String(c.numero)))||0),0)),metri=percorso(tutti);
      (w.ondateRilasciate=w.ondateRilasciate||[]).push({nome:nome,data:data,consegne:onda.consegne.map(c=>c.numero),compiti:tutti.map(t=>t.numero),metriOrdine:perOrdine,metriOnda:metri,pianificata:true,inizioPrevisto:onda.inizio,finePickingPrevista:onda.finePick,finePackingPrevista:onda.finePack,colliPrevisti:onda.colli,parametri:p.parametri});
      n.salva();return '<p>Ondata <b>'+L.esc(nome)+'</b> rilasciata: '+onda.consegne.length+' consegne, '+tutti.length+' compiti PICK. Prenotazioni di stock registrate; orari solo stimati. Pianifica le risorse e conferma in RF.</p>';
    }catch(err){var s=S();Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,snapshot);throw err;}
  }
  // ── Priorità di picking e prevenzione dei fermi (modalità facoltativa) ──
  function prioritaAttiva(){return !!(W()&&W().prioritaPicking&&W().prioritaPicking.attiva);}
  function configuraPriorita(i){
    richiesto();if(!['si','no'].includes(i.attiva))throw Error('Scegli se attivare la priorità dinamica.');
    var w=W(),cfg=w.prioritaPicking||{};cfg.attiva=i.attiva==='si';w.prioritaPicking=cfg;N().salva();
    return '<p>Priorità dinamica '+(cfg.attiva?'attiva':'disattivata')+'. Le assegnazioni già registrate non cambiano.</p>';
  }
  function consegneDaPrelevare(data){
    return (S().consegne||[]).filter(c=>c.wm&&c.tipo==='LF'&&c.pgi===false&&c.data<=data&&statoPrelievo(c).stato!=='C');
  }
  function terminePicking(c){
    var s=S(),o=(s.ordini||[]).find(o=>String(o.numero)===String(c.ordine)),due=o&&o.consegnaRichiesta||'',termine=due?due+'T23:59':'',fonte=due?'Data richiesta cliente':'Nessuna data richiesta';
    ((s.sped||{}).trasporti||[]).filter(t=>Array.isArray(t.consegne)&&t.consegne.includes(String(c.numero))&&!t.partenza&&t.baia&&!t.baia.annullata&&!t.baia.rinuncia&&!t.baia.uscita).forEach(t=>{
      var b=t.baia,k=b.data+'T'+b.inizio;if(!termine||k<termine){termine=k;fonte='Appuntamento baia '+b.codice;}
    });return {termine:termine,fonte:fonte};
  }
  function prioritaConsegna(c,data){
    var t=terminePicking(c),manuale=c.prioritaSpedizione&&c.prioritaSpedizione.urgente?c.prioritaSpedizione:c.prioritaPicking||null,giorno=t.termine.slice(0,10),urgente=!!(manuale&&manuale.urgente)||!!(giorno&&giorno<=data);
    return {numero:String(c.numero),termine:t.termine,fonte:t.fonte,urgente:urgente,manuale:!!(manuale&&manuale.urgente),motivo:manuale&&manuale.motivo||'',classe:urgente?1:3};
  }
  function impostaUrgenzaPicking(i){
    richiesto();var c=(S().consegne||[]).find(c=>String(c.numero)===String(i.consegna)&&c.wm&&c.tipo==='LF'&&c.pgi===false);
    if(!c||statoPrelievo(c).stato==='C')throw Error('Scegli una consegna WMS ancora da prelevare.');
    if(!['urgente','automatica'].includes(i.priorita))throw Error('Scegli priorità urgente o automatica.');
    var motivo=String(i.motivo||'').trim();
    if(i.priorita==='urgente'&&!motivo)throw Error('Indica il motivo dell’urgenza.');
    if(motivo.length>250)throw Error('Motivo troppo lungo (massimo 250 caratteri).');
    if(i.priorita==='urgente')c.prioritaPicking={urgente:true,motivo:motivo};else delete c.prioritaPicking;
    N().salva();return '<p>Priorità della consegna '+L.esc(c.numero)+' aggiornata. Merce e assegnazioni esistenti invariate.</p>';
  }
  function confrontoPriorita(a,b){return a.classe-b.classe||(a.termine||'9999').localeCompare(b.termine||'9999');}
  function criticitaPicking(r){
    var ap=aperti(),fisica=r2(inUbic(r.ubic).filter(q=>q.mat===r.mat&&q.qta>0).reduce((s,q)=>s+q.qta,0)),uscite=r2(ap.filter(t=>t.da===r.ubic&&t.a!==r.ubic&&t.mat===r.mat).reduce((s,t)=>s+t.qta,0));
    // Gli arrivi non sono ancora fisicamente utilizzabili; zero netto indica rischio di esaurimento locale.
    return fisica-uscite<=1e-9?{urgente:true,motivoUrgenza:'Picking esaurito o impegnato fino a zero'}:{urgente:false,motivoUrgenza:'Reintegro ordinario'};
  }
  function rankingPicking(data,lista){
    var byCon=new Map(consegneDaPrelevare(data).map(c=>[String(c.numero),prioritaConsegna(c,data)])),keys=new Map(),wave=new Map();
    lista.forEach(t=>{
      var c=byCon.get(String(t.consegna)),r=t.reintegro&&regolaPerUbic(t.a),k=t.crossDock?{classe:0,termine:''}:
        t.tipo==='PICK'?(c||{classe:3,termine:''}):
        r&&criticitaPicking(r).urgente?{classe:2,termine:''}:
        {classe:t.tipo==='PUTAWAY'?4:5,termine:''};
      keys.set(t.numero,k);
      // Conserva l'ordine interno delle ondate: i PICK della stessa ondata ereditano il livello più urgente.
      if(t.ondata&&t.tipo==='PICK'&&!t.crossDock){var precedente=wave.get(t.ondata);if(!precedente||confrontoPriorita(k,precedente)<0)wave.set(t.ondata,k);}
    });
    return function(t){return t.ondata&&t.tipo==='PICK'&&!t.crossDock&&wave.has(t.ondata)?wave.get(t.ondata):keys.get(t.numero)||{classe:5,termine:''};};
  }
  function codaCompiti(data){
    richiesto();var lista=aperti();if(!prioritaAttiva())return lista;
    var k=rankingPicking(data||oggi(),lista);
    return lista.sort((a,b)=>confrontoPriorita(k(a),k(b))||(a.seq||1e9)-(b.seq||1e9)||(a.seqLogistica||1e9)-(b.seqLogistica||1e9)||a.creato.localeCompare(b.creato)||(+a.numero)-(+b.numero));
  }
  function monitorPrioritaPicking(data){
    richiesto();var base=oggi()>W().attivo?oggi():W().attivo;data=data||base;L.dataOk(data);
    if(data<base||!Number.isFinite(Date.parse(data+'T00:00:00Z'))||new Date(data+'T00:00:00Z').toISOString().slice(0,10)!==data)throw Error('Indica una data operativa valida non antecedente allo stato corrente.');
    var w=W(),stock=Object.create(null),lista=consegneDaPrelevare(data).map(c=>({c:c,priorita:prioritaConsegna(c,data)})).sort((a,b)=>confrontoPriorita(a.priorita,b.priorita)||String(a.c.numero).localeCompare(String(b.c.numero)));
    // Disponibilità fisica non riservata: allocazione teorica una sola volta tra consegne mancanti.
    quanti(q=>q.qta>0&&q.data<=data&&w.ubicazioni[q.ubic]&&!w.ubicazioni[q.ubic].blocco&&['001','002'].includes(w.ubicazioni[q.ubic].tipo)).forEach(q=>{stock[q.mat]=r2((stock[q.mat]||0)+Math.max(0,q.qta-riservato(q.id)));});
    var righe=lista.map(x=>{
      var c=x.c,p=x.priorita,st=statoPrelievo(c),ap=st.compiti.filter(t=>t.stato==='aperto'),bloccati=ap.filter(t=>t.creato>data||[t.da,t.a].some(b=>!w.ubicazioni[b]||w.ubicazioni[b].blocco)),coperta=Math.min(st.mancante,stock[c.materiale]||0),scoperta=r2(st.mancante-coperta);
      stock[c.materiale]=r2((stock[c.materiale]||0)-coperta);
      var azione=bloccati.length?'Sblocca ubicazione o verifica data del compito':scoperta>0?'Verifica approvvigionamento / ricevimento / riserva':st.mancante>0?(c.ondata==='in attesa'?'Rilascia ondata':'Crea compiti di recupero o verifica consegna'):'Conferma i PICK in RF';
      return Object.assign({},p,{mat:c.materiale,um:N().materiale(c.materiale).um,qta:c.qta,prelevato:st.prelevato,aperti:ap.length,bloccati:bloccati.map(t=>t.numero),mancante:st.mancante,coperta:coperta,scoperta:scoperta,azione:azione});
    });
    var reintegri=proposteReintegro(data).map(r=>Object.assign({},r,criticitaPicking(r))).filter(r=>r.prevista<=r.minimo||r.urgente||r.stato==='BLOCCATO');
    var listaCompiti=codaCompiti(data),tasks=listaCompiti.filter(t=>t.creato<=data),rk=rankingPicking(data,listaCompiti);
    return {data:data,attiva:prioritaAttiva(),consegne:righe,reintegri:reintegri,compiti:tasks.map(t=>{
      var k=rk(t);return {numero:t.numero,tipo:t.tipo,mat:t.mat,da:t.da,a:t.a,qta:t.qta,classe:k.classe,termine:k.termine,stato:pianoCompito(t.numero)?'Assegnato':([t.da,t.a].some(b=>!w.ubicazioni[b]||w.ubicazioni[b].blocco)?'Bloccato':'Da assegnare')};
    })};
  }
  // ── Reintegro picking min/max (facoltativo, separato dalle scorte IM) ──
  function regoleReintegro(){return Object.values((W()&&W().regoleReintegro)||{}).sort((a,b)=>a.ubic.localeCompare(b.ubic));}
  function regolaPerUbic(b){var r=W()&&W().regoleReintegro;return r&&Object.prototype.hasOwnProperty.call(r,b)?r[b]:null;}
  function riservataPicking(b,mat){var r=regolaPerUbic(b);return !!(r&&r.mat!==mat);}
  function tipoReintegro(mat){return tipoMat(mat)==='ROH'?'002':'001';}
  function qtaReintegro(v,nome,mat){
    if(typeof v!=='number'&&!/^\d+(?:[.,]\d{1,2})?$/.test(String(v||'').trim()))throw Error(nome+': indica un numero senza separatore delle migliaia.');
    var x=L.num(v,nome,0);
    if(!Number.isFinite(x)||x<0||r2(x)!==x||(String(N().materiale(mat).um).toLowerCase()==='pz'&&!Number.isInteger(x)))throw Error(nome+': quantità incoerente con l’unità di misura.');
    return x;
  }
  function validaUbicReintegro(b,mat){
    var u=W().ubicazioni[b];
    if(!u||u.tipo!==tipoReintegro(mat)||!(u.cap>0)||u.blocco)throw Error('Scegli una ubicazione fisica non bloccata del tipo corretto.');
    if(inUbic(b).some(q=>q.mat!==mat)||aperti().some(t=>t.a===b&&t.mat!==mat))throw Error('Ubicazione con materiale diverso presente o in arrivo: libera la destinazione prima.');
    return u;
  }
  function salvaRegolaReintegro(i){
    richiesto();var n=N(),w=W(),b=String(i.ubic||'').trim().toUpperCase(),mat=String(i.mat||'').trim();
    n.materiale(mat);var u=validaUbicReintegro(b,mat);
    if(aperti().some(t=>t.a===b&&t.reintegro))throw Error('Prima conferma o annulla i compiti di reintegro aperti per questa ubicazione.');
    var min=qtaReintegro(i.minimo,'Minimo',mat),max=qtaReintegro(i.massimo,'Massimo',mat);
    if(max<=min||max>u.cap*(UDC[tipoMat(mat)]||50))throw Error('Massimo superiore al minimo e non oltre la capacità nominale delle UdC.');
    (w.regoleReintegro=w.regoleReintegro||{})[b]={ubic:b,mat:mat,minimo:min,massimo:max};
    n.salva();return '<p class="lab-nota">Regola min/max salvata per '+L.esc(b)+' · '+L.esc(mat)+'. Nessun movimento di merce.</p>';
  }
  function rimuoviRegolaReintegro(i){
    richiesto();var b=String(i.ubic||'').trim().toUpperCase();
    if(!regolaPerUbic(b))throw Error('Scegli una regola attiva.');
    if(aperti().some(t=>t.a===b&&t.reintegro))throw Error('Prima conferma o annulla i compiti di reintegro aperti per questa ubicazione.');
    delete W().regoleReintegro[b];N().salva();return '<p class="lab-nota">Regola rimossa. Nessun movimento di merce.</p>';
  }
  function analizzaReintegro(r,data,assegnati){
    var w=W(),b=r.ubic,u=w.ubicazioni[b],ap=aperti();
    var sum=(xs,f)=>r2(xs.reduce((s,x)=>s+f(x),0));
    var fisica=sum(inUbic(b).filter(q=>q.mat===r.mat&&q.qta>0),q=>q.qta),
        arrivi=sum(ap.filter(t=>t.a===b&&t.mat===r.mat&&t.da!==b),t=>t.qta),
        uscite=sum(ap.filter(t=>t.da===b&&t.mat===r.mat&&t.a!==b),t=>t.qta);
    var prevista=Math.max(0,r2(fisica+arrivi-uscite)),posti=u?Math.max(0,u.cap-occupazione(b)):0;
    var x={ubic:b,mat:r.mat,um:N().materiale(r.mat).um,minimo:r.minimo,massimo:r.massimo,fisica,arrivi,uscite,prevista,posti,proposta:[],quantita:0,residuo:0,stato:'OK',motivo:'Sopra il minimo.'};
    if(!u||u.blocco||u.tipo!==tipoReintegro(r.mat)||inUbic(b).some(q=>q.mat!==r.mat)||ap.some(t=>t.a===b&&t.mat!==r.mat)){
      x.stato='BLOCCATO';x.motivo='Ubicazione bloccata o non compatibile: verificare struttura e merce.';return x;
    }
    if(prevista>r.massimo){x.stato='ECCEDENZA';x.motivo='Scorta prevista sopra il massimo: valutare trasferimento.';return x;}
    if(prevista>r.minimo){if(fisica<=r.minimo&&arrivi>0){x.stato='IN ARRIVO';x.motivo='Compiti già aperti coprono la soglia: confermarli in RF.';}return x;}
    var fabbisogno=Math.max(0,r2(r.massimo-prevista)),spazioQ=Math.max(0,r2(r.massimo-fisica-arrivi)),capQ=Math.min(fabbisogno,spazioQ);
    // Solo UdC intere, libere, della riserva fisica; non si sottrae merce da altre ubicazioni di picking.
    var fonti=quanti(q=>{
      if(assegnati.has(q.id)||!q.udc||q.qta<=0||q.mat!==r.mat||q.ubic===b||regolaPerUbic(q.ubic)||q.data>data||riservato(q.id)>0||!w.ubicazioni[q.ubic]||w.ubicazioni[q.ubic].blocco||w.ubicazioni[q.ubic].tipo!==u.tipo||quanti(y=>y.udc===q.udc&&y.qta>0).length!==1)return false;
      try{dataRiconfezionamento(data,q);}catch(e){return false;}return true;
    }).sort((a,b)=>a.data.localeCompare(b.data)||a.ubic.localeCompare(b.ubic)||a.id.localeCompare(b.id));
    fonti.forEach(q=>{
      if(posti<=x.proposta.length||q.qta>capQ+1e-9)return;
      assegnati.add(q.id);x.proposta.push({quant:q.id,udc:q.udc,da:q.ubic,a:b,mat:q.mat,qta:q.qta,lotto:q.lotto||'',dataEntrata:q.data});
      x.quantita=r2(x.quantita+q.qta);capQ=r2(capQ-q.qta);
    });
    x.residuo=Math.max(0,r2(fabbisogno-x.quantita));
    if(x.quantita>0){
      x.stato=x.residuo>0?'PARZIALE':'DA REINTEGRARE';x.motivo=x.residuo>0?'Copertura parziale: restano '+x.residuo+' '+x.um+'.':'Proposta compatibile con capacità e massimo.';
    }else{
      x.stato='NON COPERTO';x.motivo=!posti?'Nessun posto fisico libero; completa prima prelievi/trasferimenti aperti.':spazioQ<=0?'Massimo impegnato da scorta e arrivi: completare prima i movimenti aperti.':'Nessuna UdC intera libera e compatibile con il massimo: verificare riserva o riconfezionamento.';
    }
    return x;
  }
  function proposteReintegro(data){
    richiesto();var base=oggi()>W().attivo?oggi():W().attivo;data=data||base;L.dataOk(data);
    if(!Number.isFinite(Date.parse(data+'T00:00:00Z'))||new Date(data+'T00:00:00Z').toISOString().slice(0,10)!==data)throw Error('Data operativa non valida.');
    if(data<base)throw Error('Data anteriore all’ultima operazione: le proposte usano lo stato corrente, non storico.');
    var assegnati=new Set(),regole=regoleReintegro();
    if(prioritaAttiva())regole.sort((a,b)=>Number(criticitaPicking(b).urgente)-Number(criticitaPicking(a).urgente)||a.ubic.localeCompare(b.ubic));
    return regole.map(r=>Object.assign(analizzaReintegro(r,data,assegnati),criticitaPicking(r)));
  }
  function creaReintegro(i){
    richiesto();var n=N(),data=n.data(i.data),b=String(i.ubic||'').trim().toUpperCase();
    if(!regolaPerUbic(b))throw Error('Scegli una regola attiva.');
    var p=proposteReintegro(data).find(x=>x.ubic===b);
    if(!p||!p.proposta.length)throw Error(p?p.motivo:'Nessuna proposta valida.');
    var ts=p.proposta.map(q=>compito({tipo:'TRASF',mat:q.mat,qta:q.qta,quant:q.quant,udc:q.udc,da:q.da,a:q.a,creato:data,rif:'REINTEGRO '+b,motivo:'Min/max picking',reintegro:true}));
    n.salva();return '<p class="lab-nota">Compiti '+ts.map(t=>t.numero).join(', ')+' creati. Merce ancora in riserva: conferma dalla pistola RF per trasferire le UdC.</p>';
  }
  // ── trasferimento tra ubicazioni (LT10 / /SCWM/ADHU) ──
  function trasferisci(i, opzioni) {
    richiesto(); var n = N(), data = n.data(i.data), u = W().ubicazioni;
    if (!String(i.udc || '').trim()) throw Error('Scegli dal menu «Unità di carico da spostare» la riga della merce da spostare: il numero all’inizio della riga è l’unità di carico.');
    var q = quanti(function (x) { return x.udc === String(i.udc).trim(); })[0]; if (!q) throw Error('Unità di carico ' + i.udc + ' non trovata.');
    if(q.qmInEsame)throw Error('UdC in controllo qualità: usa il modulo QM.');
    if(q.reverseInEsame)throw Error('UdC RMA in controllo qualità: usa Reverse Logistics.');
    if (riservato(q.id) > 0) throw Error('L\'UdC ' + q.udc + ' ha già un compito aperto.');
    var a = String(i.a || '').trim().toUpperCase() || libera(q.mat, q.ubic);
    if (!u[a]) throw Error('Ubicazione ' + a + ' inesistente.');
    if (u[a].blocco || u[q.ubic].blocco) throw Error('Ubicazione bloccata.');
    if (a===q.ubic) throw Error('Destinazione uguale all’origine.');
    if (u[a].tipo !== u[q.ubic].tipo && !TIPI[u[a].tipo].interim) throw Error('Il trasferimento manuale resta nello stesso tipo magazzino (' + u[q.ubic].tipo + ').');
    if (riservataPicking(a,q.mat)) throw Error('Ubicazione riservata al picking di un altro articolo.');
    if (u[a].cap && occupazione(a) >= u[a].cap) throw Error('Ubicazione ' + a + ' piena.');
    var t = compito({tipo: 'TRASF', mat: q.mat, qta: q.qta, quant: q.id, udc: q.udc, da: q.ubic, a: a, creato: data, rif: 'LT10', motivo: String(i.motivo || '')});
    if (!opzioni || !opzioni.differisciSalvataggio) n.salva(); return '<p class="lab-nota">Compito ' + t.numero + ': UdC ' + q.udc + ' da ' + t.da + ' a ' + t.a + '. Confermalo con la pistola RF.</p>';
  }
  // ── conferma di un compito (RF o scrivania), con controllo delle scansioni ──
  // LT15: annulla un compito aperto creato per errore (es. STAGING sull'ordine sbagliato). Nessun movimento di merce,
  // nessuna scrittura: la merce resta dov'è e torna disponibile per un nuovo compito. Solo approvvigionamenti e trasferimenti.
  function annulla(i) {
    richiesto(); var n = N(), w = W();
    var t = w.compiti.find(function (x) { return x.numero === String(i.compito); }); if (!t) throw Error('Scegli dal menu il compito aperto da annullare.');
    if (t.stato !== 'aperto') throw Error('Compito ' + t.numero + ' non è aperto (' + t.stato + '): si annulla solo un compito non ancora confermato.');
    if(pianoCompito(t.numero))throw Error('Prima annulla l’assegnazione operatore/carrello.');
    if (t.tipo === 'BLOCCO') return annullaBlocco(i);
    if (t.tipo !== 'STAGING' && t.tipo !== 'TRASF') throw Error('Il compito ' + t.numero + ' (' + TIPI_COMPITO[t.tipo] + ') non si annulla da qui: va confermato con la pistola RF.');
    var motivo = String(i.motivo || '').trim(); if (!motivo) throw Error('Scrivi il motivo dell\'annullamento (es. «ordine di produzione sbagliato»).');
    var data = n.data(i.data || t.creato); if (data < t.creato) throw Error('Annullamento anteriore alla creazione del compito (' + L.fd(t.creato) + ').');
    t.stato = 'annullato'; t.confermato = data; t.motivo = motivo;
    n.salva();
    return '<p class="lab-nota">Compito ' + t.numero + ' annullato: ' + L.n0(t.qta) + ' ' + (t.mat === 'FERRO' ? 'kg di ferro' : 'pz ' + t.mat) + ' (UdC ' + (t.udc || '—') + ') restano in ' + t.da + ' e tornano disponibili. Nessuna merce spostata, nessuna scrittura.</p>';
  }
  // Stessa validazione nella pistola (Invio/scansione) e nel motore.
  function letturaUdcValida(t, valore) {
    var letto = String(valore == null ? '' : valore).trim().toUpperCase();
    var pezzi = letto.replace(/^UDC\s*/, '').split(/[^A-Z0-9-]+/).filter(Boolean);
    var numeri = pezzi.filter(function (x) { return /^\d{5,}$/.test(x); });
    return (!!t.udc && pezzi.indexOf(String(t.udc)) >= 0 && numeri.every(function (x) { return x === String(t.udc); })) ||
      (!numeri.length && !!pezzi.length && pezzi.every(function (x) { return x === t.mat; }));
  }
  // Il residuo di ogni differenza viene ricavato dai compiti figli non annullati:
  // una seconda ripresa non può riservare due volte la medesima quantità.
  function residuoRecupero(t) {
    if (t.stato !== 'confermato' || !(t.diff > 0) || ['PICK','STAGING'].indexOf(t.tipo) < 0) return 0;
    var c = (S().consegne || []).find(function (x) { return t.consegna && x.numero === t.consegna; });
    var o = (S().produzione || []).find(function (x) { return t.ordine && x.numero === t.ordine; });
    if ((c && c.pgi) || (o && (o.teco || o.liquidazione))) return 0;
    var assegnato = W().compiti.filter(function (x) { return x.origine === t.numero && x.stato !== 'annullato'; })
      .reduce(function (s, x) { return s + x.qta; }, 0);
    return Math.max(0, r2(t.diff - assegnato));
  }
  function recuperiPendenti() {
    richiesto();
    return W().compiti.filter(function(t){return residuoRecupero(t) > 0;});
  }
  function creaRecupero(t, data) {
    var residuo = residuoRecupero(t);
    if (!residuo) return {compiti:[], mancante:0};
    var tipi = t.tipo === 'STAGING' ? [tipoMat(t.mat) === 'ROH' ? '002' : '001'] : ['001','002'];
    var f = fifo(t.mat, residuo, tipi, function(q) { return q.id !== t.quant && q.data <= data; },null,data);
    var nuovi = f.righe.map(function (x) {
      return compito({tipo:t.tipo,mat:t.mat,qta:x.qta,quant:x.q.id,udc:x.q.udc,da:x.q.ubic,a:t.a,
        creato:data,rif:t.rif,consegna:t.consegna,ordine:t.ordine,ondata:t.ondata||'',origine:t.numero});
    });
    return {compiti:nuovi,mancante:residuoRecupero(t)};
  }
  function recuperaPrelievo(i) {
    richiesto(); var n=N(),w=W(),data=n.data(i.data);
    var t=w.compiti.find(function(x){return String(x.numero)===String(i.compito);});
    if (!t || !residuoRecupero(t)) throw Error('Scegli una differenza con quantità ancora da recuperare.');
    if (data < (t.confermato || t.creato) || !attivo(data)) throw Error('Data del recupero precedente al compito.');
    if (!w.ubicazioni[t.a] || w.ubicazioni[t.a].blocco) throw Error('Destinazione bloccata o inesistente. Nessun recupero creato.');
    var r=creaRecupero(t,data);
    if (!r.compiti.length) throw Error('Non c’è ancora scorta libera alternativa. Prima ricevi e metti a posto la merce, poi riprova. Nessuna modifica.');
    n.salva();
    return '<p class="lab-nota">Compiti di recupero creati: ' + r.compiti.map(function(x){return x.numero+' da '+L.esc(x.da);}).join(', ') +
      '. Confermali in RF.'+(r.mancante?' Mancano ancora '+r.mancante+' '+L.esc(n.materiale(t.mat).um)+'.':' L’intera differenza è ora assegnata.')+'</p>';
  }
  function conferma(i) {
    richiesto(); var n=N(), w=W(), u=w.ubicazioni;
    var t=w.compiti.find(function(x){return String(x.numero)===String(i.compito);});
    if(!t) throw Error('Compito '+i.compito+' inesistente.');
    if(t.stato!=='aperto') throw Error('Compito '+t.numero+' non aperto ('+t.stato+'). Non ripetere la conferma.');
    var data=n.data(i.data||t.creato);
    if(data<t.creato || !attivo(data)) throw Error('Conferma anteriore alla creazione del compito ('+L.fd(t.creato)+').');
    var scan=function(v){return String(v==null?'':v).trim().toUpperCase();};
    if(i.da!==undefined && scan(i.da)!==t.da) throw Error('Ubicazione di origine sbagliata: il compito dice '+t.da+'.');
    if(i.udc!==undefined && !letturaUdcValida(t,i.udc)) throw Error('Unità di carico sbagliata: usa '+(t.udc||t.mat)+' (oppure solo '+t.mat+').');
    if(i.a!==undefined && scan(i.a)!==t.a) throw Error('Ubicazione di destinazione sbagliata: il compito dice '+t.a+'.');
    [t.da,t.a].forEach(function(b){
      if(!u[b]) throw Error('Ubicazione '+b+' inesistente. Nessun movimento.');
      if(u[b].blocco) throw Error('Ubicazione '+b+' bloccata per inventario ('+u[b].blocco+').');
    });
    var q=w.quant.find(function(x){return x.id===t.quant;});
    if(!q || q.qta<=0 || q.ubic!==t.da || q.mat!==t.mat || String(q.udc||'')!==String(t.udc||'') || data<q.data ||
       !Number.isFinite(t.qta) || t.qta<=0 || q.qta+1e-9<t.qta || riservato(q.id)>q.qta+1e-9)
      throw Error('Giacenza o riserva del compito non coerente. Non confermare di nuovo: verifica il quanto e i compiti aperti.');
    if(i.qta!==undefined && String(i.qta).trim()==='' && i.da!==undefined)
      throw Error('Indica la quantità effettivamente prelevata: 0 se non trovi nulla.');
    var eff=i.qta===undefined||i.qta===''?t.qta:L.num(i.qta,'Quantità',0);
    if(!Number.isFinite(eff)||eff<0||r2(eff)!==eff||(String(n.materiale(t.mat).um).toLowerCase()==='pz'&&!Number.isInteger(eff)))
      throw Error('Quantità non valida per l’unità di misura.');
    if(eff>0&&['PICK','STAGING','DEPOSITO'].includes(t.tipo))traceCheck(q,data);
    if(eff>t.qta+1e-9) throw Error('Non si conferma più della quantità del compito ('+t.qta+').');
    if(q.sq&&(!t.sq||t.sq!==q.sq||t.tipo!=='RESO'||t.a!=='GI-ZONE'||t.qta!==q.qta||eff!==q.qta))throw Error('Conferma integralmente la missione del reso Supplier Quality.');
    var parziale=['PICK','STAGING'].indexOf(t.tipo)>=0, diff=r2(t.qta-eff);
    if(diff>0&&!parziale) throw Error('Questo tipo di compito richiede la quantità intera prevista.');
    var intera=['PUTAWAY','TRASF','BLOCCO'].indexOf(t.tipo)>=0;
    if(t.tipo==='PUTAWAY'&&aperti().some(function(x){return x.quant===q.id&&x.tipo==='PICK'&&x.crossDock;})) throw Error('Prima conferma tutti i PICK cross-docking della UdC in ricevimento, poi il PUTAWAY residuo. Nessun movimento.');
    if(intera&&Math.abs(q.qta-t.qta)>1e-9) throw Error('La UdC non corrisponde più alla quantità del compito. Nessun movimento.');
    if(diff>0&&(!u.DIFF||u.DIFF.blocco)) throw Error('Zona differenze 999 non disponibile: nessun movimento registrato.');
    if(intera && riservataPicking(t.a,t.mat)) throw Error('Ubicazione riservata al picking di un altro articolo.');
    if(intera && u[t.a].cap && t.da!==t.a && occupazione(t.a)-1>=u[t.a].cap)
      throw Error('Ubicazione di destinazione piena. Nessun movimento registrato.');
    var finePiano=verificaFineRisorsa(t,i,data);
    var perc=stimaCompito(t,finePiano?(finePiano.p.basePercorso||baseCarrello(finePiano.p.carrello)):'PARCO',data,eff,finePiano?minTra(finePiano.p.avvio,finePiano.ts):undefined);
    // Da qui tutti i controlli sono eseguiti. La quantità non trovata resta in DIFF/999
    // fino alla registrazione inventariale: la quadratura IM-WMS non cambia.
    var rif=t.consegna||t.ordine||t.trasf||t.reso||'', doc=q.docOrigine||q.rif||'';
    if(intera || (eff===q.qta && diff===0)) {
      q.ubic=t.a;
      if(t.consegna||t.trasf||t.reso) {if(doc)q.docOrigine=doc;q.rif=t.consegna||t.trasf||t.reso;}
    } else {
      q.qta=r2(q.qta-t.qta);
      if(eff>0) {
        var spostato=nuovoQuant(t.a,t.mat,eff,'',q.data,rif);
        if(q.lotto)spostato.lotto=q.lotto;
        if(doc)spostato.docOrigine=doc;
      }
      if(diff>0) {
        var differenza=nuovoQuant('DIFF',t.mat,diff,'',data,'differenza compito '+t.numero+' su '+t.da);
        if(q.lotto)differenza.lotto=q.lotto;
        if(doc)differenza.docOrigine=doc;
      }
    }
    t.qtaEff=eff;t.diff=diff;t.stato='confermato';t.confermato=data;t.risorsa=String(i.risorsa||'');
    var r=diff>0?creaRecupero(t,data):{compiti:[],mancante:0};
    if(perc)t.percorrenza=perc;
    if(finePiano){finePiano.p.stato='completato';finePiano.p.chiusura=finePiano.ts;t.carrello=finePiano.p.carrello;(w.posCarrelli=w.posCarrelli||{})[t.carrello]=perc?perc.fine:null;}
    n.salva();
    return '<p class="lab-nota">✓ Compito <b>'+t.numero+'</b> confermato'+(t.risorsa?' da '+L.esc(t.risorsa):'')+
      ': '+eff+' '+L.esc(t.mat)+' da '+L.esc(t.da)+' a '+L.esc(t.a)+'.'+
      (diff>0?' Differenza '+diff+' registrata nella zona 999, da sistemare in inventario (LI21).':'')+
      (r.compiti.length?' Nuovi compiti da confermare: '+r.compiti.map(function(x){return x.numero+' da '+L.esc(x.da);}).join(', ')+'.':'')+
      (r.mancante?' <strong>ATTENZIONE: '+r.mancante+' '+L.esc(n.materiale(t.mat).um)+' ancora da recuperare.</strong> Prima rendi disponibile altra merce; poi vai in Magazzino → Compiti → Recupero prelievi incompleti. NON ripetere il compito già confermato.':'')+'</p>';
  }
  // ── merce bloccata (tipo di stock «bloccato»): danneggiata al ricevimento o scoperta a scaffale ──
  // 344 da libero a bloccato · 343 da bloccato a libero · 555 rottamazione dal bloccato. La merce bloccata resta nella giacenza
  // contabile (IM) ma non è disponibile per le consegne (ATP) e sta fisicamente nell'area di quarantena Q-ZONE.
  var assicuraQ = function () { var u = W().ubicazioni; if (!u['Q-ZONE']) u['Q-ZONE'] = {tipo: '980', cap: 0, blocco: ''}; if (!W().blocchi) W().blocchi = []; };
  var B = function () { var s = S(); s.bloccato = s.bloccato || {}; return s.bloccato; };
  var bloccato = function (mat) { return r2((S().bloccato || {})[mat] || 0); };
  var logBlocco = function (x) { assicuraQ(); W().blocchi.push(x); };
  var registra344 = function (mat, qta, data, tipo, rif) { S().movimenti.push({data: data, mat: mat, qta: 0, tipo: tipo, rif: rif, lotti: [], stock: qta}); };
  function entrataBloccata(mat, qta, data, rif, motivo, lotto) {
    assicuraQ(); var size = UDC[tipoMat(mat)] || 50, resto = qta, out = [];
    while (resto > 1e-9) { var q = Math.min(size, resto), x = nuovoQuant('Q-ZONE', mat, q, numUdc(), data, rif); if (lotto) x.lotto = lotto; out.push(x); resto = r2(resto - q); }
    B()[mat] = r2(bloccato(mat) + qta);
    logBlocco({data: data, tipo: '101 in bloccato', mat: mat, qta: qta, udc: out.map(function (x) { return x.udc; }).join(', '), motivo: motivo || 'merce danneggiata al ricevimento', rif: rif});
    return out;
  }
  function annullaBlocco(i) {
    richiesto(); assicuraQ(); var n = N(), t = W().compiti.find(function(x){return String(x.numero) === String(i.compito);});
    if (!t || t.tipo !== 'BLOCCO' || t.stato !== 'aperto') throw Error('Seleziona un compito BLOCCO ancora aperto.');
    if(pianoCompito(t.numero))throw Error('Prima annulla l’assegnazione operatore/carrello.');
    var data = n.data(i.data || t.creato), q = W().quant.find(function(x){return x.id === t.quant;});
    if (data < t.creato || !q || q.ubic !== t.da || q.mat !== t.mat || Math.abs(q.qta-t.qta)>1e-6 || bloccato(t.mat)<t.qta) throw Error('Blocco incoerente: richiedi verifica docente prima dello storno.');
    var destinazione = q.ubic === 'GR-ZONE' ? libera(q.mat) : null;
    B()[t.mat] = r2(bloccato(t.mat)-t.qta);
    registra344(t.mat,-t.qta,data,'343',t.udc);
    t.stato='annullato'; t.confermato=data; t.stornoBlocco=data;
    logBlocco({data:data,tipo:'343 annullamento blocco',mat:t.mat,qta:t.qta,udc:t.udc,motivo:'LT15 compito '+t.numero,rif:t.da});
    if(destinazione) compito({tipo:'PUTAWAY',mat:q.mat,qta:q.qta,quant:q.id,udc:q.udc,da:q.ubic,a:destinazione,creato:data,rif:q.rif});
    n.salva();
    return '<p class="lab-nota">Compito '+t.numero+' annullato: movimento 343, stock libero ripristinato. Nessuna scrittura contabile.</p>';
  }
  function blocca(i) {
    richiesto(); assicuraQ(); var n = N(), data = n.data(i.data), u = W().ubicazioni, motivo = String(i.motivo || '').trim();
    if (!motivo) throw Error('Scrivi il motivo del blocco (es. «pallet urtato dal carrello»).');
    var q = quanti(function (x) { return x.udc === String(i.udc || '').trim() && x.qta > 0; })[0];
    if (!q) throw Error('Unità di carico ' + (i.udc || '') + ' non trovata.');
    if (['001', '002', '902'].indexOf(u[q.ubic].tipo) < 0) throw Error('Si blocca la merce a scaffale, in catasta o in zona di ricevimento (UdC ' + q.udc + ' in ' + q.ubic + ').');
    var pa = aperti().filter(function (t) { return t.quant === q.id; });
    if (pa.some(function (t) { return t.tipo !== 'PUTAWAY'; })) throw Error('L\'UdC ' + q.udc + ' ha un compito aperto (' + pa[0].numero + '): confermalo o annullalo prima.');
    var x = i.qta == null || i.qta === '' ? q.qta : L.num(i.qta, 'Quantità da bloccare', 0.001);
    if (x > q.qta + 1e-9) throw Error('Nell\'UdC ' + q.udc + ' ci sono solo ' + L.n0(q.qta) + ' ' + q.mat + '.');
    var qb = q;
    if (x < q.qta - 1e-9) { q.qta = r2(q.qta - x); qb = nuovoQuant(q.ubic, q.mat, x, numUdc(), q.data, q.rif); if (q.lotto) qb.lotto = q.lotto; pa.forEach(function (t) { t.qta = q.qta; }); }
    else pa.forEach(function (t) { t.stato = 'annullato'; t.confermato = data; t.motivo = 'merce bloccata: ' + motivo; });
    B()[q.mat] = r2(bloccato(q.mat) + x); registra344(q.mat, x, data, '344', qb.udc);
    var t = compito({tipo: 'BLOCCO', mat: q.mat, qta: x, quant: qb.id, udc: qb.udc, da: qb.ubic, a: 'Q-ZONE', creato: data, rif: 'Q-ZONE', motivo: motivo});
    logBlocco({data: data, tipo: '344 da libero a bloccato', mat: q.mat, qta: x, udc: qb.udc, motivo: motivo, rif: qb.ubic});
    n.salva();
    return '<p class="lab-nota">🚫 ' + L.n0(x) + ' ' + q.mat + ' bloccati (movimento 344): non sono più disponibili per le consegne. Compito ' + t.numero + ': porta l\'UdC <b>' + qb.udc + '</b> da ' + qb.ubic + ' all\'area di quarantena Q-ZONE con la pistola RF. La giacenza contabile non cambia: nessuna scrittura.</p>';
  }
  var inQuarantena = function (udc, consenteStorno) {
    var q = quanti(function (x) { return x.udc === String(udc || '').trim() && x.qta > 0; })[0];
    if (!q) throw Error('Unità di carico ' + (udc || '') + ' non trovata.');
    if (q.ubic !== 'Q-ZONE') throw Error('L\'UdC ' + q.udc + ' non è ancora nell\'area di quarantena (è in ' + q.ubic + '): prima conferma il compito con la pistola.');
    if (riservato(q.id) > 0) {
      var ap = aperti().filter(function (t) { return t.quant === q.id; });
      // Ha premuto «Sblocca» per errore: l'UdC è ancora in Q-ZONE ma con il compito di rimessa a scaffale. Si può ancora rottamare: lo sblocco si storna (344) e il compito si annulla.
      if (consenteStorno && ap.every(function (t) { return t.tipo === 'PUTAWAY' && /^sblocco/.test(String(t.motivo || '')); })) {
        var dt = consenteStorno;
        ap.forEach(function (t) { t.stato = 'annullato'; t.confermato = dt; t.motivo = 'sblocco stornato: la merce viene rottamata'; });
        B()[q.mat] = r2(bloccato(q.mat) + q.qta); registra344(q.mat, q.qta, dt, '344', q.udc);
        logBlocco({data: dt, tipo: '344 storno dello sblocco', mat: q.mat, qta: q.qta, udc: q.udc, motivo: 'era stato premuto «Sblocca»: annullato il compito ' + ap.map(function (t) { return t.numero; }).join(', '), rif: 'Q-ZONE'});
        return q;
      }
      throw Error('L\'UdC ' + q.udc + ' ha già un compito aperto (' + ap.map(function (t) { return t.numero; }).join(', ') + '): conferma o annulla prima quel compito dal Monitor / pistola RF.');
    }
    return q;
  };
  function sblocca(i,opzioni) {
    opzioni=opzioni||{};
    if (i.qta != null && String(i.qta).trim() !== '') throw Error('Per sbloccare tutta la quantità residua lascia vuoto il campo quantità da rottamare.');
    richiesto(); var n = N(), data = n.data(i.data), q = inQuarantena(i.udc);
    if(q.sq)throw Error('UdC riservata al reso Supplier Quality.');
    if(q.qmInEsame&&opzioni.qm!==q.qm)throw Error('UdC QM: prima decisione di impiego nel modulo Qualità.');
    if(q.reverseInEsame&&opzioni.reverse!==q.reverse)throw Error('UdC RMA: prima controllo qualità in Reverse Logistics.');
    B()[q.mat] = r2(Math.max(0, bloccato(q.mat) - q.qta)); registra344(q.mat, -q.qta, data, '343', q.udc);
    var t = compito({tipo: 'PUTAWAY', mat: q.mat, qta: q.qta, quant: q.id, udc: q.udc, da: 'Q-ZONE', a: libera(q.mat), creato: data, rif: 'Q-ZONE', motivo: 'sblocco: ' + String(i.motivo || 'merce controllata, buona')});
    logBlocco({data: data, tipo: '343 da bloccato a libero', mat: q.mat, qta: q.qta, udc: q.udc, motivo: String(i.motivo || 'merce controllata, buona'), rif: t.a});
    if(!opzioni.differisciSalvataggio)n.salva();
    return '<p class="lab-nota">✅ UdC ' + q.udc + ' sbloccata (movimento 343): ' + L.n0(q.qta) + ' ' + q.mat + ' di nuovo disponibili. Compito ' + t.numero + ': rimettila a scaffale in ' + t.a + '.</p>';
  }
  function rottama(i,opzioni) {
    opzioni=opzioni||{};
    richiesto(); var n = N(), data = n.data(i.data), motivo = String(i.motivo || '').trim();
    if (!motivo) throw Error('Scrivi il motivo della rottamazione (es. «tubi piegati, non riparabili»).');
    var candidato = quanti(function (x) { return x.udc === String(i.udc || '').trim() && x.qta > 0 && x.ubic === 'Q-ZONE'; })[0];
    if (!candidato) throw Error('Seleziona una UdC presente in quarantena.');
    if(candidato.sq)throw Error('UdC riservata al reso Supplier Quality.');
    if(candidato.qm&&opzioni.qm!==candidato.qm&&(candidato.qmInEsame||aperti().some(t=>t.quant===candidato.id&&t.qm===candidato.qm)))throw Error('UdC QM: gestisci la disposizione nel modulo Qualità.');
    if(candidato.reverse&&opzioni.reverse!==candidato.reverse&&(candidato.reverseInEsame||aperti().some(t=>t.quant===candidato.id&&t.reverse===candidato.reverse)))throw Error('UdC RMA: segui controllo qualità e messa a posto in Reverse Logistics.');
    var qta = i.qta == null || String(i.qta).trim() === '' ? candidato.qta : Number(String(i.qta).replace(',', '.'));
    if (!Number.isFinite(qta) || qta <= 0 || qta > candidato.qta || Math.abs(qta - r2(qta)) > 1e-8) throw Error('Quantità da rottamare non valida: deve essere positiva e non superiore alla quantità in quarantena (massimo ' + candidato.qta + ').');
    var m = n.materiale(candidato.mat), val = r2(qta * m.std);
    if (String(m.um).toLowerCase() === 'pz' && !Number.isInteger(qta)) throw Error('Per i pezzi occorre una quantità intera.');
    n.validaPost({data: data, tipo: 'ROTTAMAZIONE', righe: [{conto: '69', dareAvere: 'DARE', importo: val}, {conto: n.contoMag(candidato.mat), dareAvere: 'AVERE', importo: val}]});
    var q = inQuarantena(i.udc, data);
    n.movimento(q.mat, -qta, data, '555', 'rottamazione ' + q.udc, {lotti: q.lotto ? [{lotto: q.lotto, qta: qta}] : null,qm:opzioni.qm?{lotto:q.lotto,id:q.qm,udc:q.udc}:undefined});
    q.qta = r2(q.qta - qta); B()[q.mat] = r2(Math.max(0, bloccato(q.mat) - qta));
    var r = n.post({data: data, tipo: 'ROTTAMAZIONE', rif: q.udc, descrizione: 'Movimento 555 — rottamazione dal bloccato: ' + L.n0(qta) + ' ' + m.um + ' ' + q.mat + ' × ' + L.eur(m.std) + ' (UdC ' + q.udc + ', ' + motivo + ')',
      righe: [{conto: '69', dareAvere: 'DARE', importo: val, testo: q.mat + ' ' + motivo}, {conto: N().contoMag(q.mat), dareAvere: 'AVERE', importo: val, testo: q.mat}]});
    logBlocco({data: data, tipo: '555 rottamazione', mat: q.mat, qta: qta, udc: q.udc, motivo: motivo, rif: r.numero});
    if(!opzioni.differisciSalvataggio)n.salva(); return r;
  }
  function bloccati(includiRientri) {
    var u = W().ubicazioni, ap = aperti(), out = [];
    // Il 343 libera lo stock IM subito: fino alla conferma RF il quanto
    // resta fisicamente in Q-ZONE, riservato al PUTAWAY di rientro.
    // Riconosci solo il compito univoco e coerente generato dallo sblocco.
    quanti(function (q) { return q.qta > 0 && u[q.ubic] && u[q.ubic].tipo === '980'; }).forEach(function (q) {
      var ts = ap.filter(function (t) { return t.quant === q.id; }), t = ts[0];
      var rientro = ts.length === 1 && t.tipo === 'PUTAWAY' && t.da === q.ubic &&
        q.ubic === 'Q-ZONE' && t.mat === q.mat && String(t.udc) === String(q.udc) &&
        Math.abs(t.qta - q.qta) < 1e-9 && /^sblocco:/.test(String(t.motivo || '')) &&
        u[t.a] && ['001', '002'].indexOf(u[t.a].tipo) >= 0;
      if (!rientro) out.push(q);
      else if (includiRientri) out.push(Object.assign({}, q, {inRientro: t.numero, rientroA: t.a}));
    });
    return out.concat(ap.filter(function (t) { return t.tipo === 'BLOCCO'; }).map(function (t) {
      var q = W().quant.find(function (x) { return x.id === t.quant; }); return Object.assign({}, q, {inViaggio: t.numero});
    }));
  }
  // Ricevimento QM: il 101 IM/FI è già stato registrato dal chiamante.
  function entrataQM(l){
    richiesto();assicuraQ();if(W().ubicazioni['Q-ZONE'].blocco)throw Error('Zona quarantena bloccata.');
    var resto=l.qta,size=UDC[tipoMat(l.mat)]||50,qs=[];
    while(resto>1e-9){var qty=Math.min(resto,size),q=nuovoQuant('Q-ZONE',l.mat,qty,numUdc(),l.data,l.doc);q.lotto=l.lotto;q.docOrigine=l.doc;q.qm=l.numero;q.qmInEsame=true;qs.push(q);resto=r2(resto-qty);}
    B()[l.mat]=r2(bloccato(l.mat)+l.qta);logBlocco({data:l.data,tipo:'101 in controllo QM',mat:l.mat,qta:l.qta,udc:qs.map(q=>q.udc).join(', '),rif:l.doc,qm:l.numero,motivo:'Attesa decisione QA11'});
    return qs;
  }
  function rilascioQM(id,qty,data,motivo,udc){
    var qs=quanti(q=>q.qm===id&&q.qmInEsame&&!q.sq&&q.ubic==='Q-ZONE'&&q.qta>0&&(!udc||q.udc===udc));
    if(!qs.length||qty<=0||qs.reduce((a,q)=>a+q.qta,0)+1e-9<qty||W().ubicazioni['Q-ZONE'].blocco)throw Error('Quantità QM in quarantena insufficiente o zona bloccata.');
    var mat=qs[0].mat;if(bloccato(mat)+1e-9<qty)throw Error('Stock bloccato non coerente con il lotto QM.');
    var resto=qty,out=[];
    qs.forEach(q=>{if(resto<=1e-9)return;if(riservato(q.id)>0||q.data>data)throw Error('UdC QM già riservata o data non valida.');
      var n=Math.min(resto,q.qta),lib=q;
      if(n<q.qta-1e-9){lib=nuovoQuant('Q-ZONE',q.mat,n,numUdc(),q.data,q.rif);lib.lotto=q.lotto;lib.docOrigine=q.docOrigine;lib.qm=id;lib.qmInEsame=true;q.qta=r2(q.qta-n);}
      sblocca({udc:lib.udc,data,motivo},{qm:id,differisciSalvataggio:true});lib.qmInEsame=false;
      var t=W().compiti.at(-1);t.qm=id;t.rif=lib.rif;out.push({compito:t.numero,udc:lib.udc,qta:n,data});resto=r2(resto-n);
    });return out;
  }
  function creaPrelievoSQ(a,l){
    richiesto();var w=W(),u=w.ubicazioni,resto=a.qta,ts=[];
    if(!a.sq||!a.riferimento||compitiDi(a.riferimento).length||u['GI-ZONE'].blocco||u['Q-ZONE'].blocco)throw Error('Zone Q/GI non disponibili o riferimento reso già utilizzato.');
    var qs=quanti(q=>q.qm===l.numero&&q.qmInEsame&&!q.sq&&q.ubic==='Q-ZONE'&&q.mat===a.materiale&&q.lotto===a.lotto&&String(q.docOrigine)===String(a.documento)&&q.qta>0&&!riservato(q.id)&&q.data<=a.data&&!l.rilavorazioni.some(r=>r.udc===q.udc&&r.stato==='in corso'));
    if(qs.reduce((z,x)=>z+x.qta,0)+1e-9<resto)throw Error('Quantità non conforme del documento originale insufficiente.');
    qs.forEach(q=>{if(resto<=1e-9)return;var n=Math.min(resto,q.qta),part=q;
      if(n<q.qta-1e-9){part=nuovoQuant('Q-ZONE',q.mat,n,numUdc(),q.data,q.rif);part.lotto=q.lotto;part.docOrigine=q.docOrigine;part.qm=q.qm;part.qmInEsame=true;q.qta=r2(q.qta-n);}
      part.sq=a.sq;ts.push(compito({tipo:'RESO',mat:a.materiale,qta:n,quant:part.id,udc:part.udc,da:'Q-ZONE',a:'GI-ZONE',creato:a.data,rif:a.riferimento,reso:a.riferimento,lotto:a.lotto,qm:l.numero,sq:a.sq}));resto=r2(resto-n);
    });return ts;
  }
  function annullaSQ(a,data,motivo){
    var ts=compitiDi(a.riferimento);
    if(!ts.length||ts.some(t=>t.stato!=='aperto'||t.sq!==a.sq||t.creato>data||pianoCompito(t.numero)))throw Error('Annullabile solo prima di qualsiasi conferma RF, senza assegnazioni di risorse attive.');
    var qs=quanti(q=>q.sq===a.sq&&q.qmInEsame&&q.ubic==='Q-ZONE'&&q.qta>0);
    if(Math.abs(qs.reduce((s,q)=>s+q.qta,0)-a.qta)>1e-9||ts.some(t=>!qs.some(q=>q.id===t.quant&&q.qta===t.qta)))throw Error('UdC non coerenti con il reso da annullare.');
    ts.forEach(t=>{t.stato='annullato';t.confermato=data;t.motivo=motivo;});qs.forEach(q=>delete q.sq);
  }
  function uscitaSQ(a,data){
    var qs=quanti(q=>q.sq===a.sq&&q.qmInEsame&&q.ubic==='GI-ZONE'&&q.rif===a.riferimento&&q.mat===a.materiale&&q.lotto===a.lotto&&q.qta>0);
    if(qs.some(q=>riservato(q.id)||q.data>data)||Math.abs(qs.reduce((s,q)=>s+q.qta,0)-a.qta)>1e-9||bloccato(a.materiale)+1e-9<a.qta)throw Error('Quantità QM in spedizione non coerente con il reso.');
    B()[a.materiale]=r2(bloccato(a.materiale)-a.qta);qs.forEach(q=>{q.qta=0;q.qmInEsame=false;});
    logBlocco({data,tipo:a.movimento+' reso QM',mat:a.materiale,qta:a.qta,udc:qs.map(q=>q.udc).join(', '),rif:a.riferimento,qm:a.qm,sq:a.sq,motivo:a.motivo});
  }
  function scartoQM(id,udc,data,motivo){
    var q=quanti(x=>x.qm===id&&x.qmInEsame&&x.udc===udc&&x.ubic==='Q-ZONE')[0];
    if(!q||q.qta<=0||q.data>data||riservato(q.id)||W().ubicazioni['Q-ZONE'].blocco||bloccato(q.mat)+1e-9<q.qta)throw Error('UdC QM non disponibile per lo scarto.');
    var reg=rottama({udc,data,qta:q.qta,motivo},{qm:id,differisciSalvataggio:true});q.qmInEsame=false;return reg;
  }

  // ── Reverse Logistics: RMA riferita a una spedizione reale del simulatore, senza duplicare SD / MM / FI ──
  var REV_COSTI=['trasporto','movimentazione','qualita','smaltimento'];
  var reverseCasi=function(){return ((S().wm||{}).reverse||[]);};
  function reverseTransazione(fn){var s=S(),prima=JSON.parse(JSON.stringify(s));try{var out=fn();N().salva();return out;}catch(err){Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,prima);throw err;}}
  function reverseTesto(v,n,max){v=String(v==null?'':v).trim();if(!v||v.length>(max||250))throw Error(n+': campo obbligatorio (max '+(max||250)+' caratteri).');return v;}
  function reverseData(v,min){
    var d=String(v||'');if(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d+'T00:00:00Z'))||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d)throw Error('Indica una data valida.');
    N().data(d);if(!attivo(d)||d<(min||W().attivo))throw Error('Data anteriore alla fase precedente del reso.');return d;
  }
  function reverseNum(v,n,min,max,intero){
    if(v==null||!/^\d+(?:[.,]\d{1,2})?$/.test(String(v).trim()))throw Error(n+': valore numerico obbligatorio.');
    var x=Number(String(v).replace(',','.'));if(!Number.isFinite(x)||x<min||x>max||(intero&&!Number.isInteger(x)))throw Error(n+': valore non valido (da '+min+' a '+max+').');return x;
  }
  function reverseCosti(i){var x={};REV_COSTI.forEach(k=>x[k]=reverseNum(i[k],k,0,1000000,false));return x;}
  function reverseTot(x){return r2(Object.values(x).reduce((a,b)=>a+b,0));}
  function reverseCaso(id){richiesto();var r=reverseCasi().find(x=>x.id===String(id));if(!r)throw Error('Seleziona un reclamo RMA esistente.');return r;}
  function reverseConsegna(id){var c=(S().consegne||[]).find(x=>x.numero===String(id)&&x.tipo==='LF'&&x.pgi&&x.wm);if(!c)throw Error('Seleziona una consegna WMS con uscita merci 601 già registrata.');return c;}
  var reverseFattura=function(c){return (S().fatture||[]).find(f=>f.tipo==='F2'&&!f.stornata&&f.consegna===c.numero);};
  var reverseOrdine=function(r){return (S().ordini||[]).find(o=>o.tipo==='RE'&&o.numero===r.reso&&o.reverse===r.id);};
  function reversePOD(c){
    var t=((S().sped||{}).trasporti||[]).find(t=>t.tms&&t.consegne.indexOf(c.numero)>=0);
    if(!t)return null;var p=t.tms.fermate.flatMap(f=>f.pod||[]).find(p=>p.consegna===c.numero);
    return p?{trasporto:t.numero,esito:p.esito,qta:p.qta,rif:p.riferimento,ddt:p.ddt,data:p.ts.slice(0,10),motivo:p.motivo||'',rientro:t.tms.rientroEff||null}:null;
  }
  var reverseAttivo=function(r){return !r.risolto;};
  function reverseDisponibile(c,origine){
    var f=reverseFattura(c),rs=reverseCasi().filter(r=>r.consegna===c.numero&&reverseAttivo(r)),p=reversePOD(c);
    // RE già autorizzati sono riservati in f.resi; le richieste RMA ancora aperte vanno sottratte a parte.
    var tot=r2(c.qta-(f?Number(f.resi||0):0)-rs.filter(r=>!r.reso).reduce((a,r)=>a+r.qta,0));
    if(!p&&((S().sped||{}).trasporti||[]).some(t=>t.tms&&t.consegne.includes(c.numero)))return 0;
    if(p){var cap=origine==='POD'?r2(c.qta-p.qta):p.qta;var stesso=rs.filter(r=>r.origine===origine).reduce((a,r)=>a+r.qta,0);tot=Math.min(tot,r2(cap-stesso));}
    else if(origine==='POD')tot=0;
    return Math.max(0,tot);
  }
  function reverseVerificaRiserva(f,q,escluso){
    if(!f||!f.consegna)return;
    var ris=reverseCasi().filter(r=>r.consegna===f.consegna&&reverseAttivo(r)&&!r.reso&&r.id!==escluso).reduce((a,r)=>a+r.qta,0);
    if(ris&&q>f.qta-Number(f.resi||0)-ris+1e-9)throw Error('Quantità già riservata da reclami RMA aperti. Gestisci il reso in Reverse Logistics.');
  }
  function reverseApri(i){
    richiesto();var c=reverseConsegna(i.consegna),pod=reversePOD(c),origine=i.origine;
    if(!['CLIENTE','POD'].includes(origine))throw Error('Seleziona origine del reclamo.');
    var data=reverseData(i.data,typeof c.pgi==='string'?c.pgi:c.data);
    if(!pod&&((S().sped||{}).trasporti||[]).some(t=>t.tms&&t.consegne.includes(c.numero)))throw Error('Registra prima il POD del viaggio TMS.');
    if(pod&&data<pod.data)throw Error('Il reclamo non può precedere il POD registrato.');
    if(origine==='POD'&&(!pod||pod.esito==='consegnata'))throw Error('Serve un POD anomalo (parziale o rifiutato).');
    var tipo=i.tipo;if(!['DANNO','NON_CONFORME','ERRATO','RIFIUTO','ECCEDENZA','ALTRO'].includes(tipo))throw Error('Seleziona la causa del reclamo.');
    var q=reverseNum(i.qta,'Quantità contestata',1,c.qta,true),disp=reverseDisponibile(c,origine);
    if(q>disp+1e-9)throw Error('Quantità superiore al residuo reclamabile ('+disp+'). Verifica POD e resi già richiesti.');
    var motivo=reverseTesto(i.motivo,'Descrizione del reclamo'),rif=reverseTesto(i.riferimento,'Riferimento reclamo / prova',100);
    return reverseTransazione(()=>{
      var rs=(W().reverse=W().reverse||[]),id='RMA-'+String((W().reverseProgressivo||0)+1).padStart(5,'0');W().reverseProgressivo=(W().reverseProgressivo||0)+1;
      rs.push({id:id,consegna:c.numero,ddt:c.ddt||'',cliente:c.cliente,mat:c.materiale,qta:q,origine:origine,pod:pod?{trasporto:pod.trasporto,esito:pod.esito,rif:pod.rif,qta:pod.qta,data:pod.data}:null,tipo:tipo,motivo:motivo,riferimento:rif,data:data,ultimo:data,reso:'',ispezioni:[],eventi:[{data:data,tipo:'RECLAMO',nota:motivo}]});
      return '<p>Reclamo <b>'+id+'</b> aperto: la merce è ancora fuori dal magazzino. Autorizza il reso oppure chiudi motivando.</p>';
    });
  }
  function reverseRisolvi(i){
    var r=reverseCaso(i.rma);if(r.reso||r.risolto)throw Error('Solo un reclamo non ancora autorizzato può essere chiuso senza reso.');
    var data=reverseData(i.data,r.ultimo),motivo=reverseTesto(i.motivo,'Motivo di chiusura');
    return reverseTransazione(()=>{r.risolto={data,motivo};r.ultimo=data;r.eventi.push({data,tipo:'CHIUSO SENZA RESO',nota:motivo});return '<p>Reclamo chiuso senza rientro fisico né accredito automatico.</p>';});
  }
  function reverseAutorizza(i){
    var r=reverseCaso(i.rma);if(r.reso||r.risolto)throw Error('Reclamo già autorizzato o chiuso.');
    var c=reverseConsegna(r.consegna),f=reverseFattura(c);if(!f)throw Error('Manca la fattura F2 della consegna. Completa la fatturazione SD prima di creare RE; il reclamo resta aperto.');
    var data=reverseData(i.data,r.ultimo);if(data<f.data)throw Error('Autorizzazione anteriore alla fattura.');
    var atteso=reverseData(i.atteso,data),vettore=reverseTesto(i.vettore,'Vettore / ritiro',100),voci=reverseCosti(i),perdita=reverseNum(i.perdita,'Perdita merce prevista €',0,1000000,false);
    return reverseTransazione(()=>{
      window.SD4.reso({fattura:f.numero,data,qta:r.qta,motivo:r.id+' — '+r.motivo},{reverse:r.id,differisciSalvataggio:true});
      var o=S().ordini.find(o=>o.reverse===r.id);r.reso=o.numero;r.fattura=f.numero;r.atteso=atteso;r.vettore=vettore;r.preventivo={voci,perdita,totale:r2(reverseTot(voci)+perdita)};r.ultimo=data;
      r.eventi.push({data,tipo:'AUTORIZZATO',nota:'RE '+o.numero+' · rientro atteso '+atteso+' · '+vettore});
      return '<p>RMA autorizzata, ordine RE '+L.esc(o.numero)+'. Prenotato il rientro: nessun movimento finché la merce non arriva.</p>';
    });
  }
  // SD chiama questa funzione una sola volta durante la 651. Ogni ritorno ha un nuovo lotto
  // identificato da RE; per materiali serializzati, un lotto/una UdC per seriale realmente verificato.
  function reverseEntrata(o,data,seriali){
    var r=reverseCaso(o.reverse),c=reverseConsegna(r.consegna);
    if(r.reso!==o.numero||r.ricevuto||o.rientrato)throw Error('RMA non autorizzata o già ricevuta.');
    var mat=o.materiale,profilo=N().materiale(mat).seriale,base='RESO-'+o.numero,lotti=[],qs=[];
    if(W().ubicazioni['Q-ZONE']&&W().ubicazioni['Q-ZONE'].blocco)throw Error('Quarantena bloccata per inventario.');
    if(profilo){
      var an=((S().seriali||{})[mat]||{});if(seriali.length!==o.qta||new Set(seriali).size!==seriali.length||seriali.some(sn=>{var a=an[sn],u=a&&a.storia.at(-1);return !(c.seriali||[]).includes(sn)||!a||a.stato!=='cliente'||a.cliente!==c.cliente||!u||u.rif!==c.ordine||u.data!==c.pgi;}))throw Error('Inserisci esattamente i seriali univoci della consegna ancora presso il cliente.');
      lotti=seriali.map((sn,j)=>({lotto:base+'-'+(j+1),qta:1}));
    }else{if(seriali.length)throw Error('Il materiale non richiede numeri di serie.');lotti=[{lotto:base,qta:o.qta}];}
    var mv=N().movimento(mat,o.qta,data,'651',o.numero,{lotti,seriali});
    assicuraQ();lotti.forEach((l,j)=>{var resto=l.qta;while(resto>0){var qta=Math.min(UDC[tipoMat(mat)]||50,resto),q=nuovoQuant('Q-ZONE',mat,qta,numUdc(),data,o.numero);q.lotto=l.lotto;q.docOrigine=c.numero;q.reverse=r.id;q.reverseInEsame=true;if(profilo)q.seriale=seriali[j];qs.push(q);resto=r2(resto-qta);}});
    B()[mat]=r2(bloccato(mat)+o.qta);
    logBlocco({data,tipo:'651 reso in quarantena',mat,qta:o.qta,udc:qs.map(q=>q.udc).join(', '),motivo:r.id,rif:o.numero});
    return mv;
  }
  function reverseRicevi(i){
    var r=reverseCaso(i.rma),o=reverseOrdine(r);if(!o||r.ricevuto||o.rientrato)throw Error('Serve un RE autorizzato, non ancora ricevuto.');
    var data=reverseData(i.data,r.ultimo),ddt=reverseTesto(i.ddt,'DDT / documento di rientro',120),qta=reverseNum(i.qta,'Quantità fisica ricevuta',1,r.qta,true);
    if(qta!==r.qta)throw Error('La quantità deve coincidere con il RE autorizzato. Per arrivi scaglionati apri RMA separate prima di autorizzare.');
    var c=reverseConsegna(r.consegna),p=reversePOD(c);
    if(r.origine==='POD'&&(!p||!p.rientro||data<p.rientro.slice(0,10)))throw Error('Prima registra il rientro effettivo del camion TMS con la merce rifiutata.');
    var seriali=String(i.seriali||'').trim().toUpperCase().split(/[\s,;]+/).filter(Boolean);
    return reverseTransazione(()=>{
      var cont=window.SD4.entrataReso({reso:o.numero,data},{reverse:r.id,seriali,differisciSalvataggio:true});
      var lr=S().consegne.find(x=>x.tipo==='LR'&&x.ordine===o.numero);lr.ddtRientro=ddt;lr.reverse=r.id;
      r.ricevuto={data,ddt,consegna:lr.numero,contabile:cont.numero,qta};r.ultimo=data;r.eventi.push({data,tipo:'RICEVUTO 651',nota:ddt+' · '+lr.numero+' · quarantena Q-ZONE'});
      return '<p>Merce rientrata con 651 · LR '+L.esc(lr.numero)+'. Tutti i pezzi sono bloccati in Q-ZONE e non ancora prelevabili. Esegui il controllo qualità.</p>';
    });
  }
  function reverseQualita(i){
    var r=reverseCaso(i.rma);if(!r.ricevuto||r.chiuso)throw Error('Prima ricevi il reso in quarantena.');
    var q=quanti(x=>x.reverse===r.id&&x.reverseInEsame&&x.udc===String(i.udc)&&x.ubic==='Q-ZONE'&&x.qta>0)[0];if(!q)throw Error('Seleziona una UdC del reso ancora da ispezionare.');
    var data=reverseData(i.data,r.ultimo);if(W().ubicazioni['Q-ZONE'].blocco||riservato(q.id)>0||bloccato(q.mat)+1e-9<q.qta)throw Error('Quarantena bloccata o quantità riservata/non coerente.');
    var buoni=reverseNum(i.buoni,'Pezzi conformi',0,q.qta,true),scarti=r2(q.qta-buoni),esame=reverseTesto(i.esame,'Controllo eseguito / difetto'),operatore=reverseTesto(i.operatore,'Addetto qualità',100);
    return reverseTransazione(()=>{
      var tutti=q.qta,scarto=q,comp=null,reg=null;
      if(buoni&&scarti){scarto=nuovoQuant('Q-ZONE',q.mat,scarti,numUdc(),q.data,q.rif);scarto.lotto=q.lotto;scarto.docOrigine=q.docOrigine;scarto.reverse=q.reverse;scarto.reverseInEsame=true;q.qta=buoni;}
      if(buoni){
        sblocca({udc:q.udc,data,motivo:'QC '+r.id+': '+esame},{reverse:r.id,differisciSalvataggio:true});
        q.reverseInEsame=false;comp=W().compiti.at(-1);comp.reverse=r.id;comp.rif=r.id;
      }
      if(scarti){reg=rottama({udc:scarto.udc,qta:scarti,data,motivo:'QC '+r.id+': '+esame},{reverse:r.id,differisciSalvataggio:true});scarto.reverseInEsame=false;}
      r.ispezioni.push({data,udc:q.udc,udcScarto:scarti?scarto.udc:'',qta:tutti,buoni,scarti,esame,operatore,compito:comp?comp.numero:'',contabile:reg?reg.numero:'',perdita:reg?r2(reg.righe.filter(x=>x.conto==='69'&&x.dareAvere==='DARE').reduce((s,x)=>s+x.importo,0)):0});
      r.ultimo=data;r.eventi.push({data,tipo:'CONTROLLO QUALITÀ',nota:'UdC '+q.udc+' · '+buoni+' conformi · '+scarti+' scarti · '+esame});
      return '<p>Controllo concluso: '+buoni+' conformi (343, conferma messa a posto RF), '+scarti+' rottamati (555). Esito registrato per UdC.</p>';
    });
  }
  function reverseStato(r){
    var o=reverseOrdine(r),buoni=r.ispezioni.reduce((a,x)=>a+x.buoni,0),scarti=r.ispezioni.reduce((a,x)=>a+x.scarti,0),perdita=r2(r.ispezioni.reduce((a,x)=>a+x.perdita,0));
    var completati=r.ispezioni.filter(x=>x.compito&&W().compiti.some(t=>t.numero===x.compito&&t.stato==='confermato')).reduce((a,x)=>a+x.buoni,0);
    var stato=r.risolto?'senza reso':r.chiuso?'chiuso':!o?'reclamo':!r.ricevuto?'attesa rientro':buoni+scarti<r.qta?'controllo qualità':completati<buoni?'messa a posto':!o.accreditato?'nota di credito':'consuntivo';
    var nc=o&&(S().fatture||[]).find(f=>f.tipo==='RE'&&!f.stornata&&f.riferimento===o.numero);
    return {stato,buoni,scarti,perdita,completati,daControllare:r.ricevuto?r.qta-buoni-scarti:0,notaCredito:nc?nc.numero:'',accredito:nc?nc.totale:0};
  }
  function reverseVerificaCredito(o,data){
    var r=reverseCaso(o.reverse),q=reverseStato(r);
    if(!r.ricevuto||q.daControllare>0||data<r.ultimo)throw Error('Completa prima tutti i controlli qualità della RMA e usa una data coerente.');
  }
  function reverseCredito(i){
    var r=reverseCaso(i.rma),o=reverseOrdine(r);if(!o||o.accreditato)throw Error('Serve un reso ricevuto senza nota di credito.');
    var data=reverseData(i.data,r.ultimo);reverseVerificaCredito(o,data);
    return reverseTransazione(()=>{var reg=window.SD4.notaCreditoReso({reso:o.numero,data},{reverse:r.id,differisciSalvataggio:true});r.ultimo=data;r.eventi.push({data,tipo:'NOTA DI CREDITO',nota:reg.numero});return reg;});
  }
  function reverseConsuntivo(i){
    var r=reverseCaso(i.rma),s=reverseStato(r),o=reverseOrdine(r);
    if(s.stato!=='consuntivo'&&s.stato!=='chiuso')throw Error('Completa controllo qualità, messa a posto RF e nota di credito prima del consuntivo.');
    var ultimaRF=r.ispezioni.filter(x=>x.compito).map(x=>W().compiti.find(t=>t.numero===x.compito).confermato).sort().at(-1)||r.ultimo;
    var data=reverseData(i.data,[r.ultimo,o.accreditato,ultimaRF].sort().at(-1)),voci=reverseCosti(i),motivo=r.chiuso?reverseTesto(i.motivo,'Motivo rettifica'):'',totale=r2(reverseTot(voci)+s.perdita);
    return reverseTransazione(()=>{if(r.consuntivo)(r.storicoConsuntivi=r.storicoConsuntivi||[]).push({...r.consuntivo,motivoRettifica:motivo});r.consuntivo={data,voci,perdita:s.perdita,totale,scostamento:r2(totale-r.preventivo.totale)};r.chiuso=data;r.ultimo=data;r.eventi.push({data,tipo:'CONSUNTIVO',nota:'€ '+L.eur(totale)+(motivo?' — '+motivo:'')});return '<p>Pratica chiusa: costo operativo + perdita da rottamazione € '+L.eur(totale)+'. Gli oneri operativi sono stime gestionali dichiarate, non nuove scritture FI.</p>';});
  }
  function monitorReverse(){
    var avvisi=[],d=oggi(),rs=reverseCasi().map(r=>Object.assign({},r,reverseStato(r))),consegne=(S().consegne||[]).filter(c=>c.tipo==='LF'&&c.wm&&c.pgi).map(c=>{var p=reversePOD(c);return {numero:c.numero,cliente:c.cliente,mat:c.materiale,qta:c.qta,ddt:c.ddt||'',fattura:(reverseFattura(c)||{}).numero||'',pod:p,clienteDisp:reverseDisponibile(c,'CLIENTE'),podDisp:reverseDisponibile(c,'POD')};});
    function warn(l,r,testo,azione){avvisi.push({livello:l,rif:r,testo,azione});}
    consegne.filter(c=>c.podDisp>0).forEach(c=>warn('attenzione',c.ddt||c.numero,'POD anomalo: '+c.podDisp+' pezzi ancora senza pratica di reso.','Aprire reclamo per POD.'));
    rs.forEach(r=>{if(r.stato==='reclamo')warn('attenzione',r.id,'Reclamo non ancora autorizzato.','Verificare prova e fattura; autorizzare o chiudere.');if(r.stato==='attesa rientro'&&r.atteso<d)warn('critica',r.id,'Rientro atteso scaduto.','Contattare il vettore.');if(r.stato==='controllo qualità')warn('attenzione',r.id,r.daControllare+' pezzi ancora in quarantena.','Eseguire QC per UdC.');if(r.stato==='messa a posto')warn('attenzione',r.id,'Pezzi conformi ancora da mettere a scaffale.','Confermare compiti RF.');if(r.stato==='nota di credito')warn('attenzione',r.id,'Reso ricevuto e verificato senza nota di credito.','Completare documento SD.');});
    var chiusi=rs.filter(r=>r.consuntivo),sum=(a,k)=>a.reduce((s,x)=>s+(x[k]||0),0),kpi={aperti:rs.filter(r=>!['chiuso','senza reso'].includes(r.stato)).length,chiusi:chiusi.length,daControllare:sum(rs,'daControllare'),inScaffale:sum(rs,'completati'),scarti:sum(rs,'scarti'),perdita:r2(sum(rs,'perdita')),preventivo:r2(chiusi.reduce((s,r)=>s+r.preventivo.totale,0)),consuntivo:r2(chiusi.reduce((s,r)=>s+r.consuntivo.totale,0))};
    kpi.scostamento=r2(kpi.consuntivo-kpi.preventivo);
    return {data:d,casi:rs,consegne,avvisi,kpi};
  }

  // ── quadratura IM–WMS (LX23 / /SCWM/ERP_STOCKCHECK) ──
  function quadratura() {
    return Object.keys(S().materiali).map(function (m) {
      var im = r2(S().giacenze[m] || 0), wm = r2(quanti(function (q) { return q.mat === m; }).reduce(function (s, q) { return s + q.qta; }, 0));
      var diff999 = r2(quanti(function (q) { return q.mat === m && q.ubic === 'DIFF'; }).reduce(function (s, q) { return s + q.qta; }, 0));
      return {mat: m, im: im, wm: wm, diff999: diff999, ok: Math.abs(im - wm) < 1e-6};
    });
  }
  function ubicazione(b) { b = String(b || '').trim().toUpperCase(); var x = W().ubicazioni[b]; if (!x) throw Error('Ubicazione ' + b + ' inesistente.'); return {id: b, tipo: x.tipo, cap: x.cap, blocco: x.blocco, quanti: inUbic(b), occupazione: occupazione(b)}; }

  // ── domande di tutti i giorni del magazziniere: dove si trova, che cosa aspetta di essere messo a posto, chi è in ritardo,
  //    che cosa è sotto la scorta minima. Sono LETTURE: nessun movimento e nessuna scrittura (la scorta minima è solo un parametro). ──
  var giorni = function (da, a) { return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(da + 'T00:00:00Z')) / 864e5); };
  function oggi() {   // l'ultima data di lavoro registrata nel sistema: è la «data di oggi» proposta nelle interrogazioni
    var s = S(), d = s.avviato || '';
    var su = function (x) { if (x && /^\d{4}-\d\d-\d\d$/.test(x) && x > d) d = x; };
    (s.movimenti || []).forEach(function (m) { su(m.data); });
    (s.registrazioni || []).forEach(function (r) { su(r.data); });
    (s.ordini || []).forEach(function (o) { su(o.data); });
    (s.acquisti || []).forEach(function (o) { su(o.data); });
    (s.produzione || []).forEach(function (o) { su(o.data); });
    (s.consegne || []).forEach(function (c) { su(c.data); su(c.pgi || ''); });
    ((s.sped || {}).trasporti || []).concat((s.sped || {}).trasportiAnnullati || []).forEach(function(t){if(t.baia){su((t.baia.arrivo||'').slice(0,10));su((t.baia.uscita||'').slice(0,10));}if(t.tms)su((t.tms.ultimo||'').slice(0,10));});
    ((s.wm || {}).compiti || []).forEach(function (t) { su(t.creato); su(t.confermato || ''); });
    ((s.wm||{}).visiteYard||[]).forEach(function(v){(v.eventi||[]).forEach(function(e){su((e.ts||'').slice(0,10));});});
    ((s.wm||{}).pianiRisorse||[]).forEach(function(p){su((p.avvio||'').slice(0,10));su((p.chiusura||'').slice(0,10));});
    reverseCasi().forEach(r=>su(r.ultimo));
    ((s.qm||{}).lotti||[]).filter(l=>l.operativo).forEach(l=>su(l.ultimo));
    ((s.qm||{}).supplier||[]).forEach(c=>su(c.ultimo));
    Object.values(s.tracciabilita?.scadenze||{}).forEach(x=>su(x.data));Object.values(s.tracciabilita?.fefo||{}).forEach(x=>su(x.data));(s.tracciabilita?.richiami||[]).forEach(c=>{su(c.data);su(c.chiusura?.data);(c.storia||[]).forEach(x=>su(x.data));});
    return d;
  }
  var COSA = {'960': 'NELLO STABILIMENTO 1100 di Firenze: si vende da lì, non dal W100', '902': 'IN RICEVIMENTO: arrivata, ma ancora da mettere a scaffale', '980': 'BLOCCATA in quarantena: non si può spedire', '916': 'IN SPEDIZIONE: già prelevata, pronta a partire',
    '930': 'SUL CAMION tra due depositi: non è né qua né là, ma è nostra', '940': 'NEL DEPOSITO ESTERNO D200: non si preleva dal magazzino W100', '950': 'PRESSO IL TERZISTA in conto lavoro: è nostra e valorizzata, ma è fuori dal magazzino',
    '100': 'A BORDO LINEA: portata alla produzione', '999': 'DIFFERENZA d’inventario da registrare'};
  // «Dove si trova?»: tutte le ubicazioni di un articolo, con che cosa significa ogni riga per chi deve prelevare
  function dove(mat) {
    var s = S(), m = String(mat || '').trim().toUpperCase(); if (!s.materiali[m]) throw Error('Articolo ' + (mat || '') + ' inesistente: scegli un codice dall’elenco.');
    var u = W().ubicazioni, ap = aperti();
    var righe = quanti(function (q) { return q.mat === m; }).map(function (q) {
      var x = u[q.ubic] || {}, ris = riservato(q.id), t = ap.filter(function (c) { return c.quant === q.id; })[0];
      var cosa = COSA[x.tipo] || (x.blocco ? 'FERMA: ubicazione bloccata per l’inventario' : t && ris >= q.qta - 1e-9 ? 'GIÀ IMPEGNATA dal compito ' + t.numero + ' (' + TIPI_COMPITO[t.tipo].toLowerCase() + ' → ' + t.a + ')'
        : t ? 'IN PARTE IMPEGNATA: ' + L.n0(ris) + ' dal compito ' + t.numero : 'LIBERA a scaffale: si può prelevare');
      var libera = !COSA[x.tipo] && !x.blocco && ris < q.qta - 1e-9;
      return {ubic: q.ubic, tipo: x.tipo, udc: q.udc, qta: q.qta, data: q.data, rif: q.rif, cosa: cosa, libera: libera, prelevabile: libera ? r2(q.qta - ris) : 0};
    }).sort(function (a, b) { return (b.libera - a.libera) || (a.data < b.data ? -1 : a.data > b.data ? 1 : a.ubic < b.ubic ? -1 : 1); });
    return {mat: m, nome: s.materiali[m].nome, um: s.materiali[m].um, righe: righe, im: r2(s.giacenze[m] || 0),
      wms: r2(righe.reduce(function (t, x) { return t + x.qta; }, 0)), prelevabile: r2(righe.reduce(function (t, x) { return t + x.prelevabile; }, 0)), bloccata: bloccato(m)};
  }
  // «Merce da mettere a posto»: messe a posto (PUTAWAY) ancora aperte, da qualunque area arrivino, e merce in ricevimento senza compito
  function daAllocare(rif) {
    var w = W(), coperti = {}, al = rif || oggi();
    var righe = aperti().filter(function (t) { return t.tipo === 'PUTAWAY'; }).map(function (t) {
      coperti[t.quant] = 1; var q = w.quant.find(function (x) { return x.id === t.quant; }) || {};
      return {compito: t.numero, mat: t.mat, qta: t.qta, udc: t.udc, da: t.da, a: t.a, arrivo: q.data || t.creato, creato: t.creato, attesa: Math.max(0, giorni(t.creato, al)), rif: t.rif, motivo: t.motivo || ''};
    }).sort(function (a, b) { return a.creato < b.creato ? -1 : a.creato > b.creato ? 1 : (+a.compito) - (+b.compito); });
    var orfani = quanti(function (q) { return q.ubic === 'GR-ZONE' && q.qta > 0 && !coperti[q.id] && riservato(q.id) === 0; });
    return {righe: righe, orfani: orfani, al: al};
  }
  // «Arretrato e scadenze»: clienti, fornitori, produzione e lavoro di magazzino rispetto alla data di oggi
  function semaforo(scad, al) {
    if (!scad) return {cls: 'grigio', testo: 'data non indicata', peso: 4};
    var g = giorni(al, scad);
    return g < 0 ? {cls: 'rosso', testo: 'IN RITARDO di ' + (-g) + (g === -1 ? ' giorno' : ' giorni'), peso: 0, g: g}
      : g === 0 ? {cls: 'arancio', testo: 'SCADE OGGI', peso: 1, g: g}
      : g <= 3 ? {cls: 'giallo', testo: 'scade fra ' + g + (g === 1 ? ' giorno' : ' giorni'), peso: 2, g: g}
      : {cls: 'verde', testo: 'in tempo (mancano ' + g + ' giorni)', peso: 3, g: g};
  }
  var perGravita = function (a, b) { return a.sem.peso - b.sem.peso || ((a.scad || '9') < (b.scad || '9') ? -1 : (a.scad || '9') > (b.scad || '9') ? 1 : 0); };
  function arretrato(rif) {
    var s = S(), al = rif ? N().data(rif) : oggi(), wmOn = attivo();
    var clienti = (s.ordini || []).filter(function (o) { return o.tipo === 'OR' && !o.rifiutato && o.data <= al && o.qta - (o.consegnato || 0) > 1e-9; }).map(function (o) {
      var aperte = (s.consegne || []).filter(function (c) { return c.ordine === o.numero && c.tipo === 'LF' && c.pgi === false; });
      var punto = !aperte.length ? 'consegna non ancora creata' : aperte.map(function (c) {
        if (!c.wm || !wmOn) return 'consegna ' + c.numero;
        var p = statoPrelievo(c);
        return 'consegna ' + c.numero + ': ' + (c.ondata === 'in attesa' && !p.compiti.length ? 'aspetta l’ondata' : p.stato === 'C' ? 'prelevata, da imballare e spedire' : p.stato === 'B' ? 'prelievo a metà' : 'da prelevare');
      }).join(' · ');
      var scad = o.consegnaRichiesta || o.data;
      return {numero: o.numero, chi: (s.clienti[o.cliente] || {}).nome || o.cliente, mat: o.materiale, qta: r2(o.qta - (o.consegnato || 0)), scad: scad, sem: semaforo(scad, al), punto: punto};
    }).sort(perGravita);
    var fornitori = (s.acquisti || []).filter(function (o) { return o.data <= al && o.qta - (o.entrato || 0) > 1e-9 && !(o.rilascio && o.rilascio.stato === 'rifiutato'); }).map(function (o) {
      return {numero: o.numero, chi: (s.fornitori[o.fornitore] || {}).nome || o.fornitore, mat: o.materiale, qta: r2(o.qta - (o.entrato || 0)), scad: o.consegna || '', sem: semaforo(o.consegna, al),
        punto: o.rilascio && o.rilascio.stato === 'bloccato' ? 'ordine bloccato: aspetta il rilascio (ME29N)' : (o.entrato ? 'arrivato in parte' : 'non ancora arrivato')};
    }).sort(perGravita);
    var PP = window.PP4;
    var produzione = (s.produzione || []).filter(function (o) { return o.data <= al && !o.teco && !o.liquidazione && (!PP || PP.somma(o, '101', 'qta') < o.qta - 1e-9); }).map(function (o) {
      var fatti = PP ? PP.somma(o, '101', 'qta') : 0;
      return {numero: o.numero, chi: 'produzione interna', mat: o.materiale, qta: r2(o.qta - fatti), scad: o.fine || '', sem: semaforo(o.fine, al), punto: fatti ? 'versati ' + L.n0(fatti) + ' su ' + L.n0(o.qta) : 'nessun pezzo ancora versato'};
    }).sort(perGravita);
    var lavoro = wmOn ? aperti().filter(function (t) { return t.creato <= al; }).map(function (t) {
      var g = giorni(t.creato, al);
      return {numero: t.numero, tipo: TIPI_COMPITO[t.tipo], mat: t.mat, qta: t.qta, da: t.da, a: t.a, creato: t.creato, giorni: g,
        sem: g >= 1 ? {cls: 'rosso', testo: 'aperto da ' + g + (g === 1 ? ' giorno' : ' giorni'), peso: 0} : {cls: 'giallo', testo: 'creato oggi: da fare', peso: 2}};
    }).sort(function (a, b) { return a.sem.peso - b.sem.peso || (a.creato < b.creato ? -1 : 1); }) : [];
    var viaggi = trasferimenti().filter(function (t) { return t.data <= al && !t.arrivato; }).map(function (t) {
      return {numero: t.numero, chi: t.da + ' → ' + t.a, mat: t.mat, qta: t.spedito || t.qta, scad: t.consegna || '', sem: semaforo(t.consegna, al), punto: statoTrasf(t).testo};
    }).sort(perGravita);
    var rossi = function (l) { return l.filter(function (x) { return x.sem.cls === 'rosso'; }).length; };
    return {al: al, clienti: clienti, fornitori: fornitori, produzione: produzione, lavoro: lavoro, viaggi: viaggi,
      ritardi: {clienti: rossi(clienti), fornitori: rossi(fornitori), produzione: rossi(produzione), lavoro: rossi(lavoro), viaggi: rossi(viaggi)}};
  }
  // Piazzale didattico W100: 6 posti attesa, 2 baie inbound distinte dalle baie outbound.
  // Non contiene giacenze: solo il MIGO 101 e la partenza 601 muovono la contabilità.
  var YARD_POSTI=['Y01','Y02','Y03','Y04','Y05','Y06'], BAIE_GR={'R01':'Ricevimento pallet e fasci','R02':'Ricevimento pallet e fasci'};
  function orarioMin(v){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v||'')))throw Error('Indica ora HH:MM valida.');return +v.slice(0,2)*60 + +v.slice(3);}
  function tempo(data,ora){L.dataOk(data);var d=new Date(data+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==data)throw Error('Data di calendario non valida.');orarioMin(ora);return data+'T'+ora;}
  function minTra(a,b){return Math.round((Date.parse(b+'Z')-Date.parse(a+'Z'))/60000);}
  function oraMin(n){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
  function visiteYard(){return W()&&W().visiteYard||[];}
  function viva(v){return ['uscito','annullato'].indexOf(v.stato)<0;}
  function fisico(v){return viva(v)&&v.stato!=='prenotato';}
  function visitaYard(id){var v=visiteYard().find(function(v){return v.id===String(id);});if(!v)throw Error('Visita piazzale inesistente.');return v;}
  function ordineYard(id){var o=(S().acquisti||[]).find(function(o){return String(o.numero)===String(id);});if(!o)throw Error('Ordine acquisto inesistente.');return o;}
  function mezziUscita(){return (S().sped||{}).trasporti||[];}
  function targaNorm(s){return String(s||'').trim().toUpperCase().replace(/\s+/g,'');}
  function visitaTrasporto(t){return visiteYard().find(function(v){return viva(v)&&v.tipo==='OUT'&&v.doc===String(t.numero);});}
  function conflittoYard(targa,data,da,a,ignora){
    return visiteYard().find(function(v){return viva(v)&&v!==ignora&&v.targa===targa&&v.data===data&&da<v.fine&&v.inizio<a;});
  }
  function verificaFinestraUscita(t,data,da,a){
    if(visitaTrasporto(t))throw Error('Trasporto già registrato nel piazzale: annulla prima la visita prenotata o completa l’uscita dal gate.');
    if(conflittoYard(targaNorm(t.targa),data,da,a))throw Error('Targa già prenotata nel piazzale per la stessa finestra.');
  }
  function creaVisita(x){
    var w=W(),v=Object.assign({id:'YV-'+String((w.prossimaVisitaYard||0)+1).padStart(4,'0'),stato:'prenotato',arrivo:null,posto:'',ricevuto:0,entrate:[],eventi:[]},x);
    w.prossimaVisitaYard=(w.prossimaVisitaYard||0)+1;(w.visiteYard=w.visiteYard||[]).push(v);N().salva();return v;
  }
  function prenotaInbound(i){
    richiesto();var n=N(),o=ordineYard(i.ordine),data=n.data(i.data),da=String(i.inizio||''),a=String(i.fine||''),baia=String(i.baia),tg=targaNorm(i.targa),ddt=String(i.ddt||'').trim(),q=L.num(i.qta,'Quantità attesa',0.001);
    tempo(data,da);tempo(data,a);
    if(!attivo(data)||data<o.data||!BAIE_GR[baia]||da<'06:00'||a>'22:00'||orarioMin(a)-orarioMin(da)<15)throw Error('Baia o finestra inbound non valida (06:00–22:00, minimo 15 min).');
    if(!tg||!ddt||o.categoria==='L'||o.categoria==='R'||o.reso||(o.rilascio&&o.rilascio.stato!=='rilasciato'))throw Error('Serve un ordine di acquisto ordinario rilasciato, targa e DDT atteso.');
    var m=n.materiale(o.materiale);if((m.um==='pz'&&!Number.isInteger(q))||r2(q)!==q)throw Error('Quantità non valida per l’unità di misura.');
    var ris=visiteYard().filter(function(v){return viva(v)&&v.tipo==='IN'&&v.doc===String(o.numero);}).reduce(function(t,v){return t+Math.max(0,v.qta-v.ricevuto);},0);
    if(q>r2(o.qta-(o.entrato||0)-ris)+1e-9)throw Error('Quantità superiore al residuo non già prenotato dell’ordine.');
    if(visiteYard().some(function(v){return viva(v)&&v.tipo==='IN'&&v.data===data&&v.baia===baia&&da<v.fine&&v.inizio<a;}))throw Error('Baia di ricevimento già prenotata nella finestra.');
    if(conflittoYard(tg,data,da,a)||mezziUscita().some(function(t){var b=t.baia;return targaNorm(t.targa)===tg&&!t.partenza&&b&&!b.annullata&&!b.rinuncia&&b.data===data&&da<b.fine&&b.inizio<a;}))throw Error('Targa già prenotata nella stessa finestra inbound/outbound.');
    if(visiteYard().some(function(v){return v.tipo==='IN'&&v.doc===String(o.numero)&&v.ddt.toUpperCase()===ddt.toUpperCase()&&(viva(v)||v.ricevuto>0);}))throw Error('DDT già associato a una visita per questo ordine.');
    var v=creaVisita({tipo:'IN',doc:String(o.numero),data:data,inizio:da,fine:a,baia:baia,targa:tg,ddt:ddt,qta:q,materiale:o.materiale,partner:o.fornitore});
    return '<p>Visita '+v.id+' prenotata: '+baia+' · '+da+'–'+a+'. Nessun movimento di stock.</p>';
  }
  function registraOutbound(i){
    richiesto();var t=mezziUscita().find(function(t){return String(t.numero)===String(i.trasporto);}),b=t&&t.baia;
    if(!t||t.partenza||!b||b.annullata||b.rinuncia||b.arrivo||!targaNorm(t.targa)||visitaTrasporto(t))throw Error('Serve un trasporto con baia prenotata, non ancora arrivato e senza visita.');
    if(conflittoYard(targaNorm(t.targa),b.data,b.inizio,b.fine))throw Error('Targa già prenotata per questa finestra.');
    var v=creaVisita({tipo:'OUT',doc:String(t.numero),data:b.data,inizio:b.inizio,fine:b.fine,baia:b.codice,targa:targaNorm(t.targa)});
    return '<p>Visita outbound '+v.id+' collegata al trasporto '+L.esc(t.numero)+'.</p>';
  }
  function eventoY(v,tipo,ts,extra){v.eventi.push(Object.assign({tipo:tipo,ts:ts},extra||{}));v.ultimo=ts;}
  function validaEventoY(v,i){var ts=tempo(N().data(i.data),String(i.ora||''));if(v.ultimo&&ts<v.ultimo)throw Error('Evento anteriore all’ultimo evento del camion.');return ts;}
  function ingressoYard(i){
    var v=visitaYard(i.visita),ts=validaEventoY(v,i),tg=targaNorm(i.targa);
    if(v.stato!=='prenotato'||tg!==v.targa)throw Error('Visita non prenotata o targa diversa da quella attesa.');
    if(i.data!==v.data||i.ora>='22:00')throw Error('Ingresso nella data prenotata entro le 22:00.');
    if(visiteYard().some(function(x){return x!==v&&x.targa===tg&&(fisico(x)||(x.uscita&&x.uscita>ts));})||
       mezziUscita().some(function(t){return targaNorm(t.targa)===tg&&t.baia&&t.baia.arrivo&&!t.baia.uscita;}))throw Error('Camion già presente o ingresso retrodatato.');
    var posto=YARD_POSTI.find(function(p){return !visiteYard().some(function(x){return fisico(x)&&x.posto===p;});});
    if(!posto)throw Error('Piazzale pieno: nessun posto di attesa disponibile.');
    v.arrivo=ts;v.posto=posto;v.stato='in_piazzale';eventoY(v,'GATE_IN',ts,{posto:posto});N().salva();
    return '<p>Camion '+L.esc(tg)+' ammesso al posto '+posto+'. Attendi la baia.</p>';
  }
  function attraccaInbound(i){
    var v=visitaYard(i.visita),ts=validaEventoY(v,i);
    if(v.tipo!=='IN'||v.stato!=='in_piazzale'||i.data!==v.data||i.ora<v.inizio||i.ora>='22:00')throw Error('Serve una visita inbound in piazzale, all’orario della prenotazione (o successivo nel turno).');
    if(visiteYard().some(function(x){return x!==v&&x.tipo==='IN'&&x.baia===v.baia&&(x.stato==='in_baia'||(x.fineBaia&&x.fineBaia>ts));}))throw Error('Baia ricevimento occupata o attracco retrodatato.');
    if(visiteYard().some(function(x){return x!==v&&viva(x)&&x.tipo==='IN'&&x.baia===v.baia&&x.data===i.data&&x.inizio<=i.ora&&i.ora<x.fine;}))throw Error('Orario ora riservato a un altro camion.');
    v.stato='in_baia';v.posto='';v.inizioBaia=ts;eventoY(v,'DOCK_IN',ts);N().salva();
    return '<p>Camion alla baia '+v.baia+'. Registra il ricevimento MIGO 101 scegliendo la visita.</p>';
  }
  function verificaMigoYard(i,o,q,data){
    var aperte=visiteYard().filter(function(v){return viva(v)&&v.tipo==='IN'&&v.doc===String(o.numero);});
    if(!i.visita&&!aperte.length)return null;
    if(!i.visita)throw Error('Ordine pianificato nel piazzale: scegli la visita inbound nella MIGO.');
    var v=visitaYard(i.visita),ts=tempo(data,String(i.ora||''));
    if(v.tipo!=='IN'||v.doc!==String(o.numero)||v.stato!=='in_baia'||ts<v.ultimo)throw Error('Visita non in baia, ordine o orario non coerente.');
    if(String(i.ddt||'').trim().toUpperCase()!==v.ddt.toUpperCase())throw Error('DDT diverso da quello atteso nel piazzale.');
    if(!(q>0)||q>r2(v.qta-v.ricevuto)+1e-9)throw Error('Quantità superiore al residuo atteso della visita.');
    return {v:v,ts:ts};
  }
  function registraMigoYard(p,doc,q,dann){
    if(!p)return;var v=p.v;v.ricevuto=r2(v.ricevuto+q);v.entrate.push({doc:String(doc),qta:q,danneggiati:dann,ts:p.ts});eventoY(v,'MIGO_101',p.ts,{doc:String(doc),qta:q});
  }
  function liberaInbound(i){
    var v=visitaYard(i.visita),ts=validaEventoY(v,i),motivo=String(i.motivo||'').trim();
    if(v.tipo!=='IN'||v.stato!=='in_baia')throw Error('Camion non in baia inbound.');
    if(v.ricevuto<v.qta&&!motivo)throw Error('Ricevimento non completo: indica motivo della differenza prima del rilascio.');
    v.fineBaia=ts;v.stato='pronto_uscita';eventoY(v,'DOCK_OUT',ts,{motivo:motivo});N().salva();
    return '<p>Baia '+v.baia+' liberata. Ricevuti '+L.n0(v.ricevuto)+' / '+L.n0(v.qta)+'. Completa il gate-out.</p>';
  }
  function verificaAttraccoOut(t,ts){
    var v=visitaTrasporto(t);
    if(v&&(v.stato!=='in_piazzale'||ts<v.ultimo))throw Error('Prima registra il gate-in della visita outbound nel piazzale.');
    if(visiteYard().some(function(x){return x!==v&&x.targa===targaNorm(t.targa)&&fisico(x);}))throw Error('Targa già presente nel piazzale in un’altra visita.');
  }
  function attraccoOut(t,ts){var v=visitaTrasporto(t);if(v){v.stato='in_baia';v.posto='';v.inizioBaia=ts;eventoY(v,'DOCK_IN',ts);}}
  function rilascioOut(t,ts,motivo){var v=visitaTrasporto(t);if(v){v.stato='pronto_uscita';v.fineBaia=ts;eventoY(v,'DOCK_OUT',ts,{motivo:motivo||'601 registrata'});}}
  function annullaVisita(i){
    var v=visitaYard(i.visita),motivo=String(i.motivo||'').trim();if(v.stato!=='prenotato'||!motivo)throw Error('Annullabile una visita non ancora entrata, con motivo.');
    v.stato='annullato';v.motivo=motivo;N().salva();return '<p>Visita annullata. Prenotazione della baia outbound eventualmente ancora presente nel trasporto.</p>';
  }
  function uscitaYard(i){
    var v=visitaYard(i.visita),ts=validaEventoY(v,i),motivo=String(i.motivo||'').trim();
    if(v.stato!=='pronto_uscita'&&!(v.stato==='in_piazzale'&&motivo))throw Error('Libera la baia prima del gate-out oppure indica motivo per uscita senza servizio dal piazzale.');
    if(v.stato==='in_piazzale'&&v.tipo==='OUT'){var t=mezziUscita().find(function(t){return String(t.numero)===v.doc;});if(t&&t.baia){t.baia.annullata=true;t.baia.motivo=motivo;}}
    v.posto='';v.uscita=ts;v.stato='uscito';eventoY(v,'GATE_OUT',ts,{motivo:motivo});N().salva();
    return '<p>Gate-out registrato: '+v.id+'. Permanenza '+minTra(v.arrivo,ts)+' min.</p>';
  }
  function monitorYard(data,ora){
    var ts=tempo(data,ora||'22:00'),rows=visiteYard(),corr=rows.filter(fisico),giorno=rows.filter(function(v){return v.data===data;});
    var baie=Object.keys(BAIE_GR).map(function(k){
      var pren=giorno.filter(function(v){return v.tipo==='IN'&&v.baia===k&&v.stato!=='annullato';}),mp=pren.reduce(function(s,v){return s+orarioMin(v.fine)-orarioMin(v.inizio);},0),ma=0;
      rows.filter(function(v){return v.tipo==='IN'&&v.baia===k&&v.inizioBaia&&v.inizioBaia<=ts;}).forEach(function(v){var a=v.inizioBaia>data+'T06:00'?v.inizioBaia:data+'T06:00',b=v.fineBaia&&v.fineBaia<ts?v.fineBaia:ts;if(b>data+'T22:00')b=data+'T22:00';if(b>a)ma+=minTra(a,b);});
      return {baia:k,prenotati:mp,effettivi:ma,saturazione:r2(mp/960*100),utilizzo:r2(ma/960*100),inUso:corr.filter(function(v){return v.tipo==='IN'&&v.baia===k&&v.stato==='in_baia';}).map(function(v){return v.id;})};
    });
    return {data:data,ora:ora||'22:00',posti:YARD_POSTI.map(function(p){return {posto:p,visita:corr.find(function(v){return v.posto===p;})||null};}),baie:baie,attesa:corr.filter(function(v){return v.stato==='in_piazzale';}).length,presenti:corr.length,visite:rows.map(function(v){return Object.assign({},v,{attesa:v.arrivo&&v.arrivo<=ts?minTra(v.arrivo,v.inizioBaia&&v.inizioBaia<=ts?v.inizioBaia:v.uscita&&v.uscita<=ts?v.uscita:ts):null,permanenza:v.arrivo&&v.arrivo<=ts?minTra(v.arrivo,v.uscita&&v.uscita<=ts?v.uscita:ts):null});})};
  }
  // W100: modello didattico a corsie, due corridoi trasversali alle estremità.
  function geometriaUbic(b){
    var m=/^(0[1-3])-(0[1-5])-([12])$/.exec(b),f=/^F-(0[1-6])$/.exec(b);
    if(m)return {x:(+m[1]-1)*8,y:+m[2]*3,z:(+m[3]-1)*2};
    if(f)return {x:26,y:+f[1]*3,z:0};
    var zone={PARCO:[-6,0], 'GI-ZONE':[0,0], 'GR-ZONE':[8,0], 'Q-ZONE':[16,0], 'PSA-L1':[20,18], DIFF:[-6,18]};
    return Object.prototype.hasOwnProperty.call(zone,b)?{x:zone[b][0],y:zone[b][1],z:0}:null;
  }
  function tragitto(a,b){
    var p=geometriaUbic(a),q=geometriaUbic(b);if(!p||!q)return null;
    var c=p.y+q.y<=36-p.y-q.y?0:18;
    var punti=p.x===q.x?[p,q]:[p,{x:p.x,y:c},{x:q.x,y:c},q],metri=0;
    for(var k=1;k<punti.length;k++)metri+=Math.abs(punti[k].x-punti[k-1].x)+Math.abs(punti[k].y-punti[k-1].y);
    return {da:a,a:b,punti:punti,metri:metri,sollevamento:a===b?0:p.z+q.z};
  }
  var STD_LOG={operatore:24,carrello:12,kwhKm:3,euroKwh:0.30,vuoto:80,carico:55,verticale:8,handling:2};
  function tariffeLogistica(data){
    var lista=(W()&&W().tariffeLogistica||[]).filter(function(x){return x.data<=data;}).sort(function(a,b){return b.data.localeCompare(a.data);});
    return Object.assign({data:'base'},STD_LOG,lista[0]||{});
  }
  function salvaTariffeLogistica(i){
    richiesto();var data=N().data(i.data),t={data:data};
    if(!attivo(data))throw Error('Data tariffa anteriore all’attivazione.');
    Object.keys(STD_LOG).forEach(function(k){if(typeof i[k]!=='number'&&!/^\d+(?:[.,]\d+)*$/.test(String(i[k]||'').trim()))throw Error('Parametro non valido: '+k);var v=L.num(i[k],k,0);if(!Number.isFinite(v)||(['vuoto','carico','verticale'].includes(k)?v<=0:v<0))throw Error('Parametro non valido: '+k);t[k]=v;});
    if((W().tariffeLogistica||[]).some(function(x){return x.data===data;}))throw Error('Tariffa già presente per questa data: usa una nuova decorrenza.');
    (W().tariffeLogistica=W().tariffeLogistica||[]).push(t);N().salva();return '<p>Tariffe didattiche salvate con decorrenza '+L.fd(data)+'. Le conferme precedenti restano invariate.</p>';
  }
  function baseCarrello(car){
    var b=(W().posCarrelli||{})[car];return geometriaUbic(b)?b:'PARCO';
  }
  function costoPercorso(metri, minuti,tar){
    var operatore=r2(minuti/60*tar.operatore),carrello=r2(minuti/60*tar.carrello),energia=r2(metri/1000*tar.kwhKm*tar.euroKwh);
    return {operatore:operatore,carrello:carrello,energia:energia,totale:r2(operatore+carrello+energia)};
  }
  function stimaCompito(t,base,data,eff,minuti){
    var tar=tariffeLogistica(data),v=tragitto(base,t.da),c=eff>0?tragitto(t.da,t.a):{metri:0,sollevamento:0,punti:[]};
    if(!v||!c)return null;
    // Le forche salgono/scendono durante la presa e deposito, non per il semplice arrivo a vuoto.
    var lift=eff>0?c.sollevamento:0,standard=r2(v.metri/tar.vuoto+c.metri/tar.carico+lift/tar.verticale+tar.handling);
    var reale=Number.isFinite(minuti)&&minuti>=0,tempo=reale?minuti:standard;
    return {base:base,fine:eff>0?t.a:t.da,vuoto:v.metri,carico:c.metri,metri:v.metri+c.metri,sollevamento:lift,minutiStandard:standard,minuti:tempo,fonte:reale?'registrato':'stimato',tariffe:tar,costi:costoPercorso(v.metri+c.metri,tempo,tar),puntiVuoto:v.punti,puntiCarico:c.punti};
  }
  function prioritaTragitto(t){return t.crossDock?0:t.tipo==='PICK'?1:t.tipo==='PUTAWAY'?2:3;}
  function simulaTragitti(i){
    richiesto();var data=i.data,car=String(i.carrello||'C02'),base=baseCarrello(car),esclusi=[];
    L.dataOk(data);if(!CARRELLI[car]||!attivo(data))throw Error('Carrello o data non validi.');
    var lista=aperti(),attivaPriorita=prioritaAttiva(),rk=attivaPriorita?rankingPicking(data,lista):null,rank=t=>rk?rk(t):{classe:prioritaTragitto(t),termine:''};
    var cand=lista.filter(function(t){
      try{
        if(pianoCompito(t.numero))throw Error('Già assegnato');
        var req=compitoPraticabile(t,data);
        if(!CARRELLI[car].profili.includes(req.profilo)||CARRELLI[car].portata<req.peso)throw Error('Carrello non compatibile');
        if(!tragitto(t.da,t.a))throw Error('Ubicazione fuori dal modello');
        return true;
      }catch(err){esclusi.push({compito:t.numero,motivo:err.message});return false;}
    }).sort(function(a,b){return confrontoPriorita(rank(a),rank(b))||(a.seq||1e9)-(b.seq||1e9)||a.creato.localeCompare(b.creato)||(+a.numero)-(+b.numero);});
    function valuta(ts){
      var pos=base,m=0,c=0,min=0,righe=ts.map(function(t){var x=stimaCompito(t,pos,data,t.qta);pos=x.fine;m+=x.metri;c+=x.costi.totale;min+=x.minuti;return Object.assign({compito:t.numero,tipo:t.tipo,da:t.da,a:t.a},x);});
      return {metri:m,costo:r2(c),minuti:r2(min),righe:righe};
    }
    var rest=cand.slice(),opt=[],pos=base;
    while(rest.length){
      var primo=rest[0],k=0,d=tragitto(pos,primo.da).metri;
      rest.forEach(function(t,j){if(confrontoPriorita(rank(t),rank(primo))!==0||(t.seq||1e9)!==(primo.seq||1e9))return;var m=tragitto(pos,t.da).metri;if(m<d){d=m;k=j;}});
      var t=rest.splice(k,1)[0];opt.push(t);pos=t.a;
    }
    var prima=valuta(cand),dopo=valuta(opt);if(dopo.metri>prima.metri||dopo.costo>prima.costo)dopo=prima;
    return {data:data,carrello:car,base:base,prima:prima,dopo:dopo,esclusi:esclusi,risparmioMetri:prima.metri-dopo.metri,risparmioCosto:r2(prima.costo-dopo.costo)};
  }
  function applicaSequenzaTragitti(i){
    N().data(i.data);var p=simulaTragitti(i);
    p.dopo.righe.forEach(function(x,k){var t=W().compiti.find(function(t){return t.numero===x.compito;});t.seqLogistica=k+1;});
    N().salva();return '<p>Sequenza preferenziale salvata su '+p.dopo.righe.length+' compiti. Non assegna risorse né sposta merce: il pianificatore conserva vincoli e precedenze.</p>';
  }
  function costiLogistica(da,a){
    richiesto();L.dataOk(da);L.dataOk(a);if(da>a)throw Error('Periodo invertito.');
    var righe=[],nonStimabili=0;
    W().compiti.filter(function(t){return t.stato==='confermato'&&t.confermato>=da&&t.confermato<=a;}).forEach(function(t){
      var x=t.percorrenza||stimaCompito(t,'PARCO',t.confermato,t.qtaEff==null?t.qta:t.qtaEff);
      if(!x){nonStimabili++;return;}
      righe.push(Object.assign({compito:t.numero,data:t.confermato,tipo:t.tipo,carrello:t.carrello||'Non assegnato',risorsa:t.risorsa||'Non indicata',storico:!t.percorrenza},x));
    });
    pianiRisorse().filter(function(p){return p.stato==='annullato'&&p.avvio&&p.chiusura&&p.chiusura.slice(0,10)>=da&&p.chiusura.slice(0,10)<=a;}).forEach(function(p){
      var tar=p.tariffaAnnullamento||tariffeLogistica(p.chiusura.slice(0,10)),minuti=minTra(p.avvio,p.chiusura);
      righe.push({compito:p.compito,data:p.chiusura.slice(0,10),tipo:'ANNULLATO',carrello:p.carrello,risorsa:p.risorsa,storico:!p.tariffaAnnullamento,metri:null,vuoto:null,carico:null,minuti:minuti,fonte:'registrato',costi:costoPercorso(0,minuti,tar)});
    });
    function somma(xs){var o={compiti:xs.length,metri:0,vuoto:0,carico:0,minuti:0,registrati:0,stimati:0,operatore:0,carrello:0,energia:0,totale:0,storici:0};
      xs.forEach(function(x){['metri','vuoto','carico','minuti'].forEach(function(k){o[k]+=x[k]||0;});o[x.fonte==='registrato'?'registrati':'stimati']+=x.minuti;['operatore','carrello','energia','totale'].forEach(function(k){o[k]+=x.costi[k];});if(x.storico)o.storici++;});
      Object.keys(o).forEach(function(k){o[k]=r2(o[k]);});return o;}
    function gruppo(k){var g=Object.create(null);righe.forEach(function(x){(g[x[k]]=g[x[k]]||[]).push(x);});return Object.keys(g).map(function(x){return Object.assign({voce:x},somma(g[x]));});}
    return {righe:righe,totali:somma(righe),perTipo:gruppo('tipo'),perCarrello:gruppo('carrello'),perRisorsa:gruppo('risorsa'),nonStimabili:nonStimabili};
  }
  // Modellazione didattica, non autorizzazione reale alla guida di mezzi.
  var CARRELLI={C01:{nome:'Frontale pallet',portata:1200,profili:['pallet']},C02:{nome:'Retrattile scaffalatura',portata:1500,profili:['pallet','alto']},C03:{nome:'Frontale fasci pesanti',portata:2500,profili:['ferro','pallet']}};
  var ABILITAZIONI={'MAG01 Marco':['pallet','alto','ferro'],'MAG02 Sara':['pallet','alto'],'MAG03 Luca':['pallet','ferro'],'MAG04 Giulia':['pallet']};
  function pianiRisorse(){return W()&&W().pianiRisorse||[];}
  function pianoVivo(p){return p.stato==='assegnato'||p.stato==='in_corso';}
  function pianoCompito(id){return pianiRisorse().find(function(p){return pianoVivo(p)&&p.compito===String(id);});}
  function compitoRisorse(id){var t=W().compiti.find(function(t){return String(t.numero)===String(id);});if(!t||t.stato!=='aperto')throw Error('Compito non aperto o inesistente.');return t;}
  function requisitoCompito(t){
    var m=N().materiale(t.mat),q=W().quant.find(function(q){return q.id===t.quant;}),ferro=m.um==='kg',alto=[t.da,t.a].some(function(b){return /^\d\d-\d\d-2$/.test(b);}),
      peso=(ferro?1:Number(m.peso))*Math.max(t.qta,q&&q.qta||0)+(ferro?30:25);
    if(!Number.isFinite(peso)||peso<=0)throw Error('Peso merce non definito.');
    return {profilo:ferro?'ferro':alto?'alto':'pallet',peso:r2(peso),durata:ferro||alto?20:15};
  }
  function compitoPraticabile(t,data){
    if(t.creato>data||[t.da,t.a].some(function(b){return !W().ubicazioni[b]||W().ubicazioni[b].blocco;}))throw Error('Compito futuro o ubicazione bloccata.');
    if(t.tipo==='PUTAWAY'&&aperti().some(function(x){return x.quant===t.quant&&x.tipo==='PICK'&&x.crossDock;}))throw Error('Prima completa i PICK cross-docking collegati.');
    return requisitoCompito(t);
  }
  function abilita(req,ris,car){
    return !!(CARRELLI[car]&&(W().risorse||[]).indexOf(ris)>=0&&(ABILITAZIONI[ris]||[]).indexOf(req.profilo)>=0&&CARRELLI[car].profili.indexOf(req.profilo)>=0&&CARRELLI[car].portata>=req.peso);
  }
  function indisponibilitaRisorse(){return W()&&W().indisponibilitaRisorse||[];}
  function bloccoRisorsa(ris,car,data,da,a){
    return indisponibilitaRisorse().some(function(x){return !x.revocata&&x.data===data&&da<x.fine&&x.inizio<a&&(x.id==='R|'+ris||x.id==='C|'+car);});
  }
  function programmaIndisponibilita(i){
    var id=String(i.risorsaCarrello||''),data=N().data(i.data),da=String(i.inizio||''),a=String(i.fine||''),motivo=String(i.motivo||'').trim();
    tempo(data,da);tempo(data,a);
    if(!(id.startsWith('R|')&&W().risorse.indexOf(id.slice(2))>=0)&&!(id.startsWith('C|')&&CARRELLI[id.slice(2)]))throw Error('Scegli una risorsa o un carrello esistente.');
    if(!motivo||da<'06:00'||a>'22:00'||a<=da)throw Error('Indica motivo e finestra valida nel turno.');
    if(indisponibilitaRisorse().some(function(x){return !x.revocata&&x.id===id&&x.data===data&&da<x.fine&&x.inizio<a;}))throw Error('Indisponibilità già registrata nella finestra.');
    if(pianiRisorse().some(function(p){return pianoVivo(p)&&(id==='R|'+p.risorsa||id==='C|'+p.carrello)&&(p.stato==='in_corso'||p.data===data&&da<p.fine&&p.inizio<a);}))throw Error('Risorsa/carrello con compito assegnato o in corso: annulla o ripianifica prima.');
    var w=W(),x={numero:'IND-'+String((w.prossimaIndisponibilita||0)+1),id:id,data:data,inizio:da,fine:a,motivo:motivo,revocata:false};
    w.prossimaIndisponibilita=(w.prossimaIndisponibilita||0)+1;(w.indisponibilitaRisorse=w.indisponibilitaRisorse||[]).push(x);N().salva();return '<p>Indisponibilità registrata. Il pianificatore eviterà la finestra.</p>';
  }
  function revocaIndisponibilita(i){
    var x=indisponibilitaRisorse().find(function(x){return x.numero===String(i.numero);}),motivo=String(i.motivo||'').trim();
    if(!x||x.revocata||!motivo)throw Error('Seleziona un’indisponibilità attiva e indica il motivo della revoca.');
    x.revocata=true;x.motivoRevoca=motivo;N().salva();return '<p>Indisponibilità revocata. La risorsa è di nuovo pianificabile.</p>';
  }
  function collisioneRisorse(lista,ris,car,data,da,a,escludi){
    return lista.some(function(p){return p!==escludi&&p.stato!=='annullato'&&(p.risorsa===ris||p.carrello===car)&&p.data===data&&da<p.fine&&p.inizio<a;});
  }
  function creaPiano(t,i,lista){
    var data=i.data,da=String(i.inizio||''),a=String(i.fine||''),ris=String(i.risorsa||''),car=String(i.carrello||''),req=compitoPraticabile(t,data);tempo(data,da);tempo(data,a);
    if(!attivo(data)||da<'06:00'||a>'22:00'||orarioMin(a)-orarioMin(da)<req.durata)throw Error('Finestra non valida o troppo breve (minimo '+req.durata+' min).');
    if(lista.some(function(p){return pianoVivo(p)&&p.compito===String(t.numero);}))throw Error('Compito già pianificato.');
    var wo=(W().ewm&&W().ewm.ordini||[]).find(function(o){return o.numero===t.wo;});
    if(wo&&wo.risorsa&&wo.risorsa!==ris)throw Error('L’ordine EWM è assegnato a '+wo.risorsa+'.');
    if(!abilita(req,ris,car))throw Error('Operatore o carrello non compatibile con profilo '+req.profilo+' e peso stimato '+req.peso+' kg.');
    if(bloccoRisorsa(ris,car,data,da,a))throw Error('Operatore assente o carrello in manutenzione nella finestra.');
    if(collisioneRisorse(lista,ris,car,data,da,a)||lista.some(function(p){return p.stato==='in_corso'&&(p.risorsa===ris||p.carrello===car)&&p.avvio.slice(0,10)<=data;}))throw Error('Risorsa o carrello già impegnati nella finestra o in un compito in corso.');
    return {compito:String(t.numero),data:data,inizio:da,fine:a,risorsa:ris,carrello:car,peso:req.peso,profilo:req.profilo,stato:'assegnato',avvio:null,chiusura:null};
  }
  function pianificaCompito(i){
    richiesto();N().data(i.data);var p=creaPiano(compitoRisorse(i.compito),i,pianiRisorse());(W().pianiRisorse=W().pianiRisorse||[]).push(p);N().salva();
    return '<p>Compito '+p.compito+' assegnato a '+L.esc(p.risorsa)+' · '+p.carrello+' · '+p.inizio+'–'+p.fine+'.</p>';
  }
  // Ordina per cross-dock e prelievi urgenti, poi per anzianità; stima finestre da 5 min.
  function propostaRisorse(i){
    richiesto();var data=i.data,inizio=String(i.inizio||'06:00');tempo(data,inizio);var lista=pianiRisorse().slice(),nuovi=[],nonAssegnati=[];
    var cand=codaCompiti(data).filter(function(t){return t.creato<=data&&!pianoCompito(t.numero);});
    if(!prioritaAttiva())cand.sort(function(a,b){
      function pr(t){return t.crossDock?0:t.tipo==='PICK'?1:t.tipo==='PUTAWAY'?2:3;}
      return pr(a)-pr(b)||(a.seq||1e9)-(b.seq||1e9)||(a.seqLogistica||1e9)-(b.seqLogistica||1e9)||a.creato.localeCompare(b.creato)||(+a.numero)-(+b.numero);
    });
    cand.forEach(function(t){
      var req;try{req=compitoPraticabile(t,data);}catch(err){nonAssegnati.push({compito:t.numero,motivo:err.message});return;}
      var p=null;
      for(var j=Math.ceil(Math.max(360,orarioMin(inizio))/5)*5;j+req.durata<=1320&&!p;j+=5){
        for(var r of W().risorse){for(var c of Object.keys(CARRELLI)){
          if(!abilita(req,r,c))continue;
          try{p=creaPiano(t,{data:data,inizio:oraMin(j),fine:oraMin(j+req.durata),risorsa:r,carrello:c},lista);}catch(err){continue;}if(p)break;
        }if(p)break;}
      }
      if(p){nuovi.push(p);lista.push(p);}else nonAssegnati.push({compito:t.numero,motivo:'Nessuna coppia operatore/carrello compatibile e disponibile nel turno.'});
    });
    return {piani:nuovi,nonAssegnati:nonAssegnati};
  }
  function pianificaAutomatico(i){
    N().data(i.data);var p=propostaRisorse(i);if(!p.piani.length)return '<!--info--><p>Nessun compito assegnabile.</p>'+p.nonAssegnati.map(function(x){return '<p>'+L.esc(x.compito+' · '+x.motivo)+'</p>';}).join('');
    W().pianiRisorse=pianiRisorse().concat(p.piani);N().salva();
    return '<p>Assegnati '+p.piani.length+' compiti. Non assegnati: '+p.nonAssegnati.length+'. Avvia ciascun compito prima della conferma RF.</p>'+p.nonAssegnati.map(function(x){return '<p>'+L.esc(x.compito+' · '+x.motivo)+'</p>';}).join('');
  }
  function avviaCompito(i){
    var t=compitoRisorse(i.compito),p=pianoCompito(t.numero),ts=tempo(N().data(i.data),String(i.ora||''));
    if(!p||p.stato!=='assegnato'||i.risorsa!==p.risorsa||i.carrello!==p.carrello)throw Error('Avvio riservato all’operatore e carrello assegnati.');
    var req=compitoPraticabile(t,i.data);if(!abilita(req,p.risorsa,p.carrello))throw Error('Compatibilità di peso o ubicazione cambiata: ripianifica.');
    if(i.data!==p.data||i.ora<p.inizio||i.ora>='22:00')throw Error('Avvio fuori giornata, prima della finestra o dopo il turno.');
    if(indisponibilitaRisorse().some(function(x){return !x.revocata&&x.data===i.data&&x.inizio<=i.ora&&i.ora<x.fine&&(x.id==='R|'+p.risorsa||x.id==='C|'+p.carrello);}))throw Error('Operatore/carrello non disponibile all’avvio.');
    if(pianiRisorse().some(function(x){return x!==p&&(x.risorsa===p.risorsa||x.carrello===p.carrello)&&(x.stato==='in_corso'||(x.chiusura&&x.chiusura>ts)||(x.stato==='assegnato'&&x.data===i.data&&x.inizio<=i.ora&&i.ora<x.fine));}))throw Error('Operatore o carrello ancora occupato, riservato o avvio retrodatato.');
    p.basePercorso=baseCarrello(p.carrello);p.avvio=ts;p.stato='in_corso';N().salva();return '<p>Compito '+p.compito+' in corso. Completa con RF.</p>';
  }
  function annullaPiano(i){
    var p=pianoCompito(i.compito),motivo=String(i.motivo||'').trim();if(!p||!motivo)throw Error('Scegli un piano attivo e indica il motivo.');
    var ts=tempo(N().data(i.data),String(i.ora||''));if(p.avvio&&ts<p.avvio)throw Error('Annullamento anteriore all’avvio.');
    if(p.avvio){(W().posCarrelli=W().posCarrelli||{})[p.carrello]=null;p.tariffaAnnullamento=tariffeLogistica(i.data);}
    p.stato='annullato';p.chiusura=p.avvio?ts:null;p.motivo=motivo;N().salva();return '<p>Assegnazione annullata. Compito ancora aperto: nessuna merce spostata.</p>';
  }
  function verificaFineRisorsa(t,i,data){
    var p=pianoCompito(t.numero),ris=String(i.risorsa||'');
    if(!p){
      if(pianiRisorse().some(function(x){return x.stato==='in_corso'&&x.risorsa===ris;}))throw Error('Operatore impegnato su un altro compito avviato.');
      return null;
    }
    if(p.stato!=='in_corso'||ris!==p.risorsa||String(i.carrello||'')!==p.carrello)throw Error('Avvia prima il compito con l’operatore e il carrello assegnati.');
    var ts=tempo(data,String(i.ora||''));if(ts<p.avvio)throw Error('Conferma anteriore all’avvio del compito.');
    if(!abilita(requisitoCompito(t),p.risorsa,p.carrello))throw Error('Carico non più compatibile: annulla l’assegnazione e ripianifica.');
    return {p:p,ts:ts};
  }
  function monitorRisorse(data,ora){
    var ts=tempo(data,ora||'22:00'),lista=pianiRisorse(),turnoDa=data+'T06:00',turnoA=data+'T22:00';
    function righe(chiavi,campo){return chiavi.map(function(k){
      var p=lista.filter(function(x){return x[campo]===k;}),m=p.filter(function(x){return x.data===data&&x.stato!=='annullato';}).reduce(function(s,x){return s+orarioMin(x.fine)-orarioMin(x.inizio);},0),a=0;
      p.filter(function(x){return x.avvio&&x.avvio<=ts;}).forEach(function(x){var da=x.avvio>turnoDa?x.avvio:turnoDa,b=x.chiusura&&x.chiusura<ts?x.chiusura:ts;if(b>turnoA)b=turnoA;if(b>da)a+=minTra(da,b);});
      return {id:k,prenotati:m,effettivi:a,saturazione:r2(100*m/960),utilizzo:r2(100*a/960),inCorso:p.filter(function(x){return x.stato==='in_corso';}).map(function(x){return x.compito;})};
    });}
    return {data:data,operatori:righe(W().risorse,'risorsa'),carrelli:righe(Object.keys(CARRELLI),'carrello'),piani:lista.filter(function(p){return p.data===data||p.stato==='in_corso';})};
  }
  // Simulazione a eventi discreti, in secondi. Le zone sono risorse astratte di traffico:
  // nessuna istruzione di sicurezza o di marcia reale. Le code aspettano fuori dal segmento.
  var FL_ZONE=['C01','C02','C03','FERRO','NORD','SUD','GI','GR','Q','PSA','999','PARCO'];
  var FL_NOMI={C01:'Corsia 01',C02:'Corsia 02',C03:'Corsia 03',FERRO:'Catasta ferro',NORD:'Corridoio anteriore',SUD:'Corridoio posteriore',GI:'Spedizione',GR:'Ricevimento',Q:'Quarantena',PSA:'Produzione',999:'Differenze',PARCO:'Parco mezzi'};
  function flOra(s){s=Math.max(0,Math.floor(s));return String(Math.floor(s/3600)).padStart(2,'0')+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
  function flMin(s){return r2(s/60);}
  function flIntervallo(a,b,c,d){return a<d&&c<b;}
  function flParam(i){
    richiesto();i=i||{};var data=i.data||oggi(),inizio=i.inizio||'06:00',fine=i.fine||'14:00';tempo(data,inizio);tempo(data,fine);
    if(!attivo(data)||inizio<'06:00'||fine>'22:00'||inizio>=fine)throw Error('Scegli un turno valido tra 06:00 e 22:00 dopo l’attivazione del WMS.');
    function lista(v,validi,nome){var xs=v===undefined?validi.slice():Array.isArray(v)?v.slice():String(v).split(',').filter(Boolean);if(!xs.length||xs.some(function(x){return !validi.includes(x);})||new Set(xs).size!==xs.length)throw Error('Seleziona almeno un '+nome+' valido, senza duplicati.');return validi.filter(function(x){return xs.includes(x);});}
    var cap=i.capacita===undefined?1:Number(i.capacita),ril=i.rilascio===undefined?0:Number(i.rilascio);
    if(![1,2].includes(cap)||!Number.isInteger(ril)||ril<0||ril>60)throw Error('Capacità teorica: 1 o 2; rilascio intero fra 0 e 60 minuti.');
    return {data:data,inizio:inizio,fine:fine,da:orarioMin(inizio)*60,a:orarioMin(fine)*60,operatori:lista(i.operatori,W().risorse,'operatore'),carrelli:lista(i.carrelli,Object.keys(CARRELLI),'carrello'),capacita:cap,rilascio:ril};
  }
  function flZonaUbic(b){
    var m=/^0([1-3])-/.exec(b);if(m)return 'C0'+m[1];if(/^F-/.test(b))return 'FERRO';
    return {'GI-ZONE':'GI','GR-ZONE':'GR','Q-ZONE':'Q','PSA-L1':'PSA',DIFF:'999',PARCO:'PARCO'}[b]||null;
  }
  function flZonaSegmento(p,q){
    if(p.x!==q.x)return p.y===18?'SUD':'NORD';
    return {0:'C01',8:'C02',16:'C03',26:'FERRO',20:'PSA','-6':'PARCO'}[p.x]||'NORD';
  }
  function flVie(a,b,alt){
    var r=tragitto(a,b);if(!r)return [];
    var out=[r.punti],p=r.punti[0],q=r.punti[r.punti.length-1];
    if(alt&&p.x!==q.x){var c=p.y+q.y<=36-p.y-q.y?18:0;out.push([p,{x:p.x,y:c},{x:q.x,y:c},q]);}
    return out;
  }
  function flFasi(t,base,tar,alt){
    var vv=flVie(base,t.da,alt),cc=flVie(t.da,t.a,alt),out=[];
    function movimento(ps,speed,tipo){
      var f=[];for(var k=1;k<ps.length;k++){var p=ps[k-1],q=ps[k],m=Math.abs(p.x-q.x)+Math.abs(p.y-q.y);if(m>0)f.push({zona:flZonaSegmento(p,q),tipo:tipo,secondi:Math.ceil(m/speed*60),metri:m});}return f;
    }
    function handling(b,tipo){
      var p=geometriaUbic(b),s=Math.ceil(tar.handling*30+(t.da===t.a?0:p.z/tar.verticale*60));
      return s>0?[{zona:flZonaUbic(b),tipo:tipo,secondi:s,metri:0}]:[];
    }
    vv.forEach(function(v){cc.forEach(function(c){
      var f=movimento(v,tar.vuoto,'vuoto').concat(handling(t.da,'presa'),movimento(c,tar.carico,'carico'),handling(t.a,'deposito'));
      // Garantisce un evento di servizio anche con ubicazioni coincidenti e handling zero.
      if(!f.length)f=[{zona:flZonaUbic(t.da),tipo:'presa/deposito',secondi:1,metri:0}];
      if(f.every(function(x){return x.zona&&Number.isFinite(x.secondi)&&x.secondi>0;}))out.push(f);
    });});return out;
  }
  // Primo intervallo [a,b) con capacità libera lungo l'intera fase. Gli estremi
  // coincidenti non sono un conflitto. Le finestre già prenotate restano fisse.
  function flSlot(l,a,dur,cap,lim){
    while(a+dur<=lim){
      var sov=l.filter(function(x){return flIntervallo(a,a+dur,x.inizio,x.fine);}),ev=[a];
      sov.forEach(function(x){if(x.inizio>a&&x.inizio<a+dur)ev.push(x.inizio);});ev.sort(function(x,y){return x-y;});
      var next=null;for(var t of ev){var active=sov.filter(function(x){return x.inizio<=t&&t<x.fine;});if(active.length>=cap){next=Math.min.apply(null,active.map(function(x){return x.fine;}));break;}}
      if(next===null)return a;a=next;
    }return null;
  }
  function flSecondi(ts,data){return (Date.parse(ts+'Z')-Date.parse(data+'T00:00Z'))/1000;}
  function flFissi(p){
    var o=Object.create(null);p.operatori.forEach(function(k){o['R|'+k]=[];});p.carrelli.forEach(function(k){o['C|'+k]=[];});
    function ins(k,a,b,m,tipo){if(o[k]&&Number.isFinite(a)&&Number.isFinite(b)&&b>p.da&&a<p.a&&b>a)o[k].push({inizio:Math.max(p.da,a),fine:Math.min(p.a,b),motivo:m,tipo:tipo});}
    indisponibilitaRisorse().filter(function(x){return !x.revocata&&x.data===p.data;}).forEach(function(x){ins(x.id,orarioMin(x.inizio)*60,orarioMin(x.fine)*60,x.motivo,'indisponibilita');});
    pianiRisorse().forEach(function(x){
      var a,b;
      if(x.stato==='in_corso'&&x.avvio){a=flSecondi(x.avvio,p.data);b=p.a;}
      else if(x.avvio&&x.chiusura){a=flSecondi(x.avvio,p.data);b=flSecondi(x.chiusura,p.data);}
      else if(x.stato==='assegnato'&&x.data===p.data){a=orarioMin(x.inizio)*60;b=orarioMin(x.fine)*60;}
      else return;
      ins('R|'+x.risorsa,a,b,'Compito '+x.compito+' · '+x.stato,'piano_'+x.stato);ins('C|'+x.carrello,a,b,'Compito '+x.compito+' · '+x.stato,'piano_'+x.stato);
    });
    Object.keys(o).forEach(function(k){o[k].sort(function(a,b){return a.inizio-b.inizio;});});return o;
  }
  function flUnion(l){var end=-Infinity,s=0;l.slice().sort(function(a,b){return a.inizio-b.inizio;}).forEach(function(x){s+=Math.max(0,x.fine-Math.max(end,x.inizio));end=Math.max(end,x.fine);});return s;}
  function flChiaveUdc(t){return t.udc?'U|'+t.udc:'Q|'+t.quant;}
  function flScenario(p,mode,candidati,esclusi,fissi){
    var tar=tariffeLogistica(p.data),zones=Object.create(null),lastR=Object.create(null),lastC=Object.create(null),pos=Object.create(null),lastQ=Object.create(null),done=Object.create(null),righe=[],rest=candidati.slice(),pendenti=[];
    FL_ZONE.forEach(function(k){zones[k]=[];});p.operatori.forEach(function(k){lastR[k]=p.da;});p.carrelli.forEach(function(k){lastC[k]=p.da;pos[k]=baseCarrello(k);});
    function cap(k){return ['C01','C02','C03','FERRO','NORD','SUD'].includes(k)?p.capacita:1;}
    function prova(j,r,c,pronto){
      var t=j.t,inizio=Math.max(pronto,lastR[r],lastC[c]),fixed=fissi['R|'+r].concat(fissi['C|'+c]);
      while(inizio<p.a){
        // Una prenotazione esterna interrompe la continuità del percorso del mezzo.
        var base=fissi['C|'+c].some(function(x){return x.fine>lastC[c]&&x.fine<=inizio;})?'PARCO':pos[c];
        var varianti=flFasi(t,base,tar,mode==='adattiva'),best=null;
        var active=fixed.filter(function(x){return x.inizio<=inizio&&inizio<x.fine;});
        if(active.length){inizio=Math.max.apply(null,active.map(function(x){return x.fine;}));continue;}
        var limite=Math.min(p.a,...fixed.filter(function(x){return x.inizio>inizio;}).map(function(x){return x.inizio;}));
        varianti.forEach(function(fs){
          var time=inizio,steps=[],wait=0,metri=0,service=0,vuoto=0,carico=0;
          for(var f of fs){
            var s=flSlot(zones[f.zona],time,f.secondi,cap(f.zona),limite);if(s===null)return;
            steps.push(Object.assign({},f,{attesaDa:time,inizio:s,fine:s+f.secondi,attesa:s-time,carrello:c,compito:t.numero}));
            wait+=s-time;time=s+f.secondi;metri+=f.metri;service+=f.secondi;if(f.tipo==='vuoto')vuoto+=f.metri;if(f.tipo==='carico')carico+=f.metri;
          }
          var x={compito:t.numero,tipo:t.tipo,mat:t.mat,da:t.da,a:t.a,base:base,carrello:c,risorsa:r,rilascio:j.rilascio,pronto:pronto,inizio:inizio,fine:time,secondiServizio:service,attesaCorsie:wait,attesaRisorse:inizio-pronto,attesaPrecedenze:pronto-j.rilascio,metri:metri,vuoto:vuoto,carico:carico,costi:costoPercorso(metri,(time-inizio)/60,tar),fasi:steps};
          if(!best||x.fine<best.fine||x.fine===best.fine&&x.metri<best.metri)best=x;
        });
        if(best)return best;if(limite===p.a)return null;
        // Nessuna variante entra nella finestra precedente: prova dopo l'impegno.
        var post=fixed.filter(function(x){return x.inizio===limite;});inizio=Math.max.apply(null,post.map(function(x){return x.fine;}));
      }return null;
    }
    while(rest.length){
      var k=rest.findIndex(function(j){return j.dipende.every(function(id){return !!done[id];});});
      if(k<0){rest.forEach(function(j){pendenti.push({compito:j.t.numero,rilascio:j.rilascio,motivo:'Precedenza non completata nel turno: '+j.dipende.filter(function(id){return !done[id];}).join(', ')});});break;}
      var j=rest.splice(k,1)[0],t=j.t,pronto=Math.max(j.rilascio,lastQ[flChiaveUdc(t)]||p.da,...j.dipende.map(function(id){return done[id].fine;})),opzioni=[];
      if(pronto>=p.a){pendenti.push({compito:t.numero,rilascio:j.rilascio,motivo:'Rilascio o precedenza oltre fine turno'});continue;}
      j.coppie.forEach(function(x){var r=prova(j,x.risorsa,x.carrello,pronto);if(r)opzioni.push(r);});
      opzioni.sort(function(a,b){return mode==='adattiva'?a.fine-b.fine||a.attesaCorsie-b.attesaCorsie||a.metri-b.metri||a.inizio-b.inizio:a.inizio-b.inizio||p.carrelli.indexOf(a.carrello)-p.carrelli.indexOf(b.carrello)||p.operatori.indexOf(a.risorsa)-p.operatori.indexOf(b.risorsa);});
      if(!opzioni.length){pendenti.push({compito:t.numero,rilascio:j.rilascio,motivo:'Nessuna missione completa entro il turno (risorse, finestre o traffico)'});continue;}
      var x=opzioni[0];righe.push(x);done[t.numero]=x;lastR[x.risorsa]=x.fine;lastC[x.carrello]=x.fine;lastQ[flChiaveUdc(t)]=x.fine;pos[x.carrello]=t.a;
      x.fasi.forEach(function(f){zones[f.zona].push(f);});
    }
    var durata=p.a-p.da,metriche={completati:righe.length,pendenti:pendenti.length,esclusi:esclusi.length,metri:0,metriVuoto:0,metriCarico:0,secondiServizio:0,attesaCorsie:0,attesaRisorse:0,attesaPrecedenze:0,costo:0,produttivita:r2(righe.length/(durata/3600)),ultimo:righe.length?Math.max.apply(null,righe.map(function(x){return x.fine;})):null};
    righe.forEach(function(x){metriche.metri+=x.metri;metriche.metriVuoto+=x.vuoto;metriche.metriCarico+=x.carico;metriche.secondiServizio+=x.secondiServizio;metriche.attesaCorsie+=x.attesaCorsie;metriche.attesaRisorse+=x.attesaRisorse;metriche.attesaPrecedenze+=x.attesaPrecedenze;metriche.costo+=x.costi.totale;});metriche.costo=r2(metriche.costo);
    function utilizzo(xs,campo,pref){return xs.map(function(id){var f=fissi[pref+id],m=righe.filter(function(x){return x[campo]===id;}),fissiSec=flUnion(f),serv=m.reduce(function(s,x){return s+x.secondiServizio;},0),att=m.reduce(function(s,x){return s+x.attesaCorsie;},0),disp=durata-fissiSec;return {id:id,impegni:fissiSec,disponibili:disp,servizio:serv,attesa:att,completati:m.length,utilizzo:disp?r2((serv+att)/disp*100):null,produttivita:disp?r2(m.length/(disp/3600)):null};});}
    function picco(l,da,a){var ev=[];l.forEach(function(x){if(x[a]>x[da]){ev.push([x[da],1]);ev.push([x[a],-1]);}});ev.sort(function(x,y){return x[0]-y[0]||x[1]-y[1];});var n=0,max=0;ev.forEach(function(x){n+=x[1];max=Math.max(max,n);});return max;}
    var cons=FL_ZONE.map(function(k){var l=zones[k],occupato=l.reduce(function(s,f){return s+f.secondi;},0),att=l.reduce(function(s,f){return s+f.attesa;},0);return {id:k,nome:FL_NOMI[k],capacita:cap(k),occupato:occupato,attesa:att,accessi:l.length,accodati:l.filter(function(f){return f.attesa>0;}).length,piccoCoda:picco(l,'attesaDa','inizio'),piccoOccupazione:picco(l,'inizio','fine'),saturazione:r2(occupato/durata/cap(k)*100),fasi:l};}).sort(function(a,b){return b.attesa-a.attesa||b.saturazione-a.saturazione;});
    var istanti=[];for(var s=p.da;s<p.a;s+=900)istanti.push(s);istanti.push(p.a);
    var timeline=istanti.map(function(s){return statoFlussi({righe:righe,pendenti:pendenti,zone:cons},s);});
    metriche.piccoBacklog=picco(righe.map(function(x){return {da:x.rilascio,a:x.inizio};}).concat(pendenti.map(function(x){return {da:x.rilascio,a:p.a};})),'da','a');
    return {politica:mode,metriche:metriche,righe:righe,pendenti:pendenti,esclusi:esclusi,zone:cons,carrelli:utilizzo(p.carrelli,'carrello','C|'),operatori:utilizzo(p.operatori,'risorsa','R|'),timeline:timeline};
  }
  function statoFlussi(r,s){
    var active=r.righe.filter(function(x){return x.inizio<=s&&s<x.fine;});
    return {secondi:s,ora:flOra(s),completati:r.righe.filter(function(x){return x.fine<=s;}).length,inCorso:active.length,
      inCoda:r.righe.filter(function(x){return x.rilascio<=s&&s<x.inizio;}).length+r.pendenti.filter(function(x){return x.rilascio<=s;}).length,
      nonRilasciati:r.righe.filter(function(x){return x.rilascio>s;}).length+r.pendenti.filter(function(x){return x.rilascio>s;}).length,
      zona:r.zone.map(function(z){return {id:z.id,nome:z.nome,capacita:z.capacita,occupati:z.fasi.filter(function(f){return f.inizio<=s&&s<f.fine;}).map(function(f){return f.carrello;}),coda:z.fasi.filter(function(f){return f.attesaDa<=s&&s<f.inizio;}).map(function(f){return f.carrello;})};}),
      mezzi:active.map(function(x){var f=x.fasi.find(function(f){return f.attesaDa<=s&&s<f.fine;});return {carrello:x.carrello,risorsa:x.risorsa,compito:x.compito,zona:f&&f.zona,stato:f&&s<f.inizio?'In coda al segmento':f?f.tipo:'In missione'};})};
  }
  function simulaFlussi(i){
    var p=flParam(i),fissi=flFissi(p),ap=aperti(),cand=[],esclusi=[];
    ap.slice().sort(function(a,b){return prioritaTragitto(a)-prioritaTragitto(b)||(a.seq||1e9)-(b.seq||1e9)||(a.seqLogistica||1e9)-(b.seqLogistica||1e9)||a.creato.localeCompare(b.creato)||(+a.numero)-(+b.numero);}).forEach(function(t){
      try{
        if(t.creato>p.data)throw Error('Compito futuro');
        if(pianoCompito(t.numero))throw Error('Compito già pianificato; impegno esistente preservato');
        if([t.da,t.a].some(function(b){return !W().ubicazioni[b]||W().ubicazioni[b].blocco;}))throw Error('Ubicazione inesistente o bloccata');
        if(!tragitto(t.da,t.a)||!flZonaUbic(t.da)||!flZonaUbic(t.a))throw Error('Geometria non disponibile');
        var q=W().quant.find(function(q){return q.id===t.quant;});
        if(!q||q.ubic!==t.da||q.mat!==t.mat||q.data>p.data||String(q.udc||'')!==String(t.udc||'')||!Number.isFinite(t.qta)||t.qta<=0||q.qta<=0||q.qta<t.qta||riservato(q.id)>q.qta+1e-9)throw Error('Giacenza o riserva incoerente');
        var req=requisitoCompito(t),wo=(W().ewm&&W().ewm.ordini||[]).find(function(o){return o.numero===t.wo;}),coppie=[];
        p.operatori.forEach(function(r){p.carrelli.forEach(function(c){if(abilita(req,r,c)&&(!wo||!wo.risorsa||wo.risorsa===r))coppie.push({risorsa:r,carrello:c});});});
        if(!coppie.length)throw Error('Nessuna coppia mezzo/operatore abilitata nello scenario');
        var dip=ap.filter(function(x){return x!==t&&((t.tipo==='PUTAWAY'&&x.tipo==='PICK'&&x.crossDock&&x.quant===t.quant)||(t.ondata&&x.ondata===t.ondata&&x.seq&&t.seq&&x.seq<t.seq)||(flChiaveUdc(t)===flChiaveUdc(x)&&pianoCompito(x.numero)));}).map(function(x){return x.numero;});
        cand.push({t:t,coppie:coppie,dipende:dip,rilascio:p.da+cand.length*p.rilascio*60});
      }catch(err){esclusi.push({compito:t.numero,motivo:err.message});}
    });
    var standard=flScenario(p,'standard',cand,esclusi,fissi),adattiva=flScenario(p,'adattiva',cand,esclusi,fissi);
    return {parametri:p,backlog:ap.length,standard:standard,adattiva:adattiva,impegni:fissi,
      delta:{completati:adattiva.metriche.completati-standard.metriche.completati,attesaCorsie:standard.metriche.attesaCorsie-adattiva.metriche.attesaCorsie,metri:standard.metriche.metri-adattiva.metriche.metri,costo:r2(standard.metriche.costo-adattiva.metriche.costo)}};
  }
  function produttivitaTurno(i){
    var p=flParam(i),lista=pianiRisorse(),inizio=p.data+'T'+p.inizio,fine=p.data+'T'+p.fine,
      eseguiti=lista.filter(function(x){return x.stato==='completato'&&x.avvio&&x.chiusura&&x.chiusura>=inizio&&x.chiusura<fine;}),ids=new Set(eseguiti.map(function(x){return x.compito;})),
      nonDatati=W().compiti.filter(function(t){return t.stato==='confermato'&&t.confermato===p.data&&!lista.some(function(x){return x.compito===t.numero&&x.stato==='completato'&&x.chiusura;});}).length;
    function righe(chiavi,campo){return chiavi.map(function(k){
      var l=lista.filter(function(x){return x[campo]===k&&x.avvio&&x.chiusura;}).map(function(x){return {inizio:Math.max(p.da,flSecondi(x.avvio,p.data)),fine:Math.min(p.a,flSecondi(x.chiusura,p.data))};}).filter(function(x){return x.fine>x.inizio;});
      var s=flUnion(l),n=new Set(eseguiti.filter(function(x){return x[campo]===k;}).map(function(x){return x.compito;})).size;
      return {id:k,completati:n,minuti:flMin(s),compitiOraRegistrata:s?r2(n/(s/3600)):null};
    });}
    return {data:p.data,inizio:p.inizio,fine:p.fine,completati:ids.size,nonDatati:nonDatati,produttivita:r2(ids.size/((p.a-p.da)/3600)),operatori:righe(W().risorse,'risorsa'),carrelli:righe(Object.keys(CARRELLI),'carrello')};
  }
  // Control Tower: scenario giornaliero deterministico a partire dallo stato corrente.
  // Non modifica documenti, non simula scritture, non promette date ATP.
  function ctGiorno(d,n){var t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);}
  function ctSum(xs,f){return r2(xs.reduce(function(s,x){return s+(Number(f(x))||0);},0));}
  function ctParam(i){
    richiesto();i=i||{};var snapshot=oggi()>W().attivo?oggi():W().attivo,data=i.data||snapshot;tempo(data,'06:00');
    function intero(k,def,min,max){var n=i[k]===undefined?def:Number(i[k]);if(!Number.isInteger(n)||n<min||n>max)throw Error(k+': scegli un intero da '+min+' a '+max+'.');return n;}
    if(data<snapshot)throw Error('La previsione parte dallo stato corrente ('+L.fd(snapshot)+'), non ricostruisce il passato.');
    var n=intero('giorni',7,1,30);
    return {snapshot:snapshot,data:data,giorni:n,fine:ctGiorno(data,n-1),oreWms:intero('oreWms',8,1,16),oreCentro:intero('oreCentro',8,1,16),addettiPack:intero('addettiPack',1,1,8),minPack:intero('minPack',5,1,60),leadPutaway:intero('leadPutaway',1,0,3),soglia:intero('soglia',85,50,100)};
  }
  function controlTower(i){
    var p=ctParam(i),s=S(),w=W(),ap=aperti(),SP=window.SP4,sped=s.sped||{},tras=(sped.trasporti||[]),giornaliero=Object.create(null),allarmi=[],agenda=[],senzaData=[],arrivi=[],futureSupply=[],prod=[],sales=[],visite=visiteYard(),materiali=s.materiali,stock=Object.create(null),psa=Object.create(null),centri=new Set();
    var cat=['001','002'],zoneAttuali=cat.map(function(tipo){
      var bins=Object.keys(w.ubicazioni).filter(function(b){return w.ubicazioni[b].tipo===tipo;}),fis=0,cap=0,bloccata=0,impegnata=0;
      bins.forEach(function(b){var u=w.ubicazioni[b],n=new Set(inUbic(b).filter(function(q){return q.qta>0;}).map(function(q){return q.udc||q.id;})).size;fis+=n;cap+=u.cap||0;impegnata+=occupazione(b);if(u.blocco)bloccata+=Math.max(0,(u.cap||0)-n);});
      return {tipo:tipo,capacita:cap,capacitaEffettiva:cap-bloccata,presenti:fis,impegnati:impegnata,postiBloccatiLiberi:bloccata};
    });
    function uTipo(mat){return materiali[mat]&&UDC[materiali[mat].tipo]||50;}
    function uN(mat,q){return q>1e-9?Math.ceil((q-1e-9)/uTipo(mat)):0;}
    function zMat(mat){return materiali[mat]&&materiali[mat].tipo==='ROH'?'002':'001';}
    function day(d){return !d?null:d<p.data?p.data:d;}
    function nei(d){return d&&d>=p.data&&d<=p.fine;}
    function dateOrNull(d){return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)?d:null;}
    function percent(v,c){return c>0?r2(v/c*100):v>0?null:0;}
    function warn(l,data,area,rif,testo,azione,vista){allarmi.push({livello:l,data:data||p.data,area:area,rif:String(rif||'—'),testo:testo,azione:azione,vista:vista||'operativo'});}
    function scad(data,area,rif,testo,azione,vista){if(data&&data<p.data)warn('critica',p.data,area,rif,testo+' (scadenza '+data+')',azione,vista);}
    function undated(area,rif,mat,q,azione){senzaData.push({area:area,rif:String(rif),mat:mat||'',qta:q,azione:azione});warn('attenzione',p.data,area,rif,'Manca una data operativa certa.',azione,area==='Ricevimento'?'yard':'operativo');}
    function linea(d,ora,fase,rif,mat,q,udc,stato,azione,fonte){if(nei(d))agenda.push({data:d,ora:ora||'',fase:fase,rif:String(rif),mat:mat||'',qta:q==null?null:q,um:materiali[mat]&&materiali[mat].um||'',udc:udc||0,stato:stato,azione:azione,fonte:fonte});}
    for(var k=0;k<p.giorni;k++){
      var d=ctGiorno(p.data,k);giornaliero[d]={data:d,baieIn:0,baieOut:0,inStima:0,outStima:0,slot:Object.create(null),yard:[],yardPicco:0,arriviUdC:0,produzioneUdC:0,putaway:0,staging:0,picking:0,trasferimenti:0,wmsMin:0,wmsProfilo:{pallet:0,alto:0,ferro:0},wmsDisponibili:0,profiloDisponibili:{},packMin:0,packDomanda:0,packDisponibili:p.addettiPack*p.oreWms*60,colliPronti:0,consegneDovute:0,consegnePronte:0,consegneARischio:0,trasporti:0,trasportiARischio:0,prodOrdini:0,prodCompletati:0,centri:Object.create(null),posti:{'001':{arrivi:0,rilasci:0},'002':{arrivi:0,rilasci:0}}};
    }
    function g(d){return giornaliero[d];}
    function addStock(mat,q){stock[mat]=r2((stock[mat]||0)+q);}
    function take(mat,q){var n=Math.min(Math.max(0,stock[mat]||0),Math.max(0,q));addStock(mat,-n);return r2(n);}
    // La disponibilità ombra esclude le quantità già promesse in PICK/STAGING/BLOCCO.
    // Le riserve di PUTAWAY e trasferimenti interni non sono consumi.
    quanti(function(q){return q.qta>0;}).forEach(function(q){
      var u=w.ubicazioni[q.ubic];if(!u||u.blocco||!traceOK(q,p.data))return;
      if(q.ubic==='PSA-L1'){psa[q.mat]=r2((psa[q.mat]||0)+q.qta);return;}
      var impegnato=ctSum(ap.filter(function(t){return t.quant===q.id&&(['PICK','STAGING','BLOCCO'].includes(t.tipo)||(['001','002','902'].includes(u.tipo)&&!['001','002','902'].includes((w.ubicazioni[t.a]||{}).tipo)&&t.tipo==='TRASF'));}),function(t){return t.qta;}),lib=Math.max(0,r2(q.qta-impegnato));
      if(cat.includes(u.tipo))addStock(q.mat,lib);
      else if(u.tipo==='902'&&lib>0){
        // Una UdC già arrivata non è ancora prelevabile. Rispettare la data
        // effettivamente pianificata per il suo PUTAWAY e non accreditare gli orfani.
        var puts=ap.filter(function(t){return t.quant===q.id&&t.tipo==='PUTAWAY'&&feasible(t);}),coperto=Math.min(lib,ctSum(puts,function(t){return t.qta;}));
        if(coperto>0){var lead=ctGiorno(p.data,p.leadPutaway),disp=puts.reduce(function(d,t){var x=taskDay(t);return x>d?x:d;},lead);futureSupply.push({data:disp,mat:q.mat,qta:coperto});}
      }
    });
    function taskDay(t){var x=pianoCompito(t.numero);return day(x&&x.data||t.creato||p.data);}
    function feasible(t){return [t.da,t.a].every(function(b){return w.ubicazioni[b]&&!w.ubicazioni[b].blocco;})&&w.quant.some(function(q){return q.id===t.quant&&q.ubic===t.da&&q.mat===t.mat&&String(q.udc||'')===String(t.udc||'')&&Number.isFinite(t.qta)&&t.qta>0&&q.qta>=t.qta-1e-9&&riservato(q.id)<=q.qta+1e-9;});}
    function wms(d,tipo,n,profilo,min){var x=g(d);if(!x||!n)return;var field=tipo==='PUTAWAY'?'putaway':tipo==='STAGING'?'staging':tipo==='PICK'?'picking':'trasferimenti';x[field]+=n;x.wmsMin+=min;x.wmsProfilo[profilo]=(x.wmsProfilo[profilo]||0)+min;}
    function posti(d,tipo,field,n){if(g(d)&&cat.includes(tipo))g(d).posti[tipo][field]+=n;}
    function supply(d,mat,q,rif,fonte){
      if(!nei(d)||q<=1e-9)return;
      var n=uN(mat,q),type=zMat(mat);if(fonte==='PP')g(d).produzioneUdC+=n;else g(d).arriviUdC+=n;
      var cfg=((s.qm||{}).operativi||{})[mat];if(fonte==='SQ'||cfg&&((fonte==='PP'&&cfg.origine==='04')||(/^IN/.test(fonte)&&cfg.origine==='01'))){
        linea(d,'','Qualità QM',rif,mat,q,n,'Arrivo da controllare','Ricevere in quarantena; disponibilità subordinata a QA11',fonte);return;
      }
      posti(d,type,'arrivi',n);wms(d,'PUTAWAY',n,type==='002'?'ferro':'pallet',n*(type==='002'?20:15));
      futureSupply.push({data:ctGiorno(d,p.leadPutaway),mat:mat,qta:q});
      linea(d,'','Stoccaggio',rif,mat,q,n,'Stima','Pianificare messa a posto',fonte+' · nuovo arrivo');
    }
    function slot(d,baia,dir,inizio,fine,rif,preGate){
      var x=g(d);if(!x)return;var da=orarioMin(inizio),a=orarioMin(fine),m=a-da;if(m<=0)return;
      x.slot[baia]=(x.slot[baia]||0)+m;if(dir==='IN')x.baieIn+=m;else x.baieOut+=m;
      if(preGate&&da>360)x.yard.push({inizio:Math.max(360,da-15),fine:da,rif:rif});
    }
    function servDock(n){return Math.max(15,Math.ceil((10+3*n)/15)*15);}
    // Due fonti per inbound: visite prenotate (residuo) e residuo ordine non prenotato.
    // Le MIGO già contabilizzate sono nella fotografia WMS, mai un secondo arrivo.
    (s.acquisti||[]).filter(function(o){return o.qta>(o.entrato||0)&&o.categoria!=='L'&&o.categoria!=='R'&&!o.reso;}).forEach(function(o){
      var id=String(o.numero),res=Math.max(0,r2(o.qta-(o.entrato||0)-(window.QM4?.sqRiservato?window.QM4.sqRiservato(String(o.numero)):0))),vis=visite.filter(function(v){return v.tipo==='IN'&&v.doc===id&&['prenotato','in_piazzale','in_baia'].includes(v.stato);}).sort(function(a,b){return (a.data+a.inizio).localeCompare(b.data+b.inizio);});
      if(o.rilascio&&o.rilascio.stato!=='rilasciato'){warn('critica',p.data,'Ricevimento',id,'Ordine non rilasciato; entrata esclusa.','Verificare rilascio acquisti','yard');return;}
      vis.forEach(function(v){
        var q=Math.min(res,Math.max(0,r2(v.qta-(v.ricevuto||0))));res=r2(res-q);
        var d=day(v.data);if(q>0){
          if(nei(d)){arrivi.push({data:d,mat:o.materiale,qta:q,rif:id,fonte:'IN prenotato'});linea(d,v.data===d?v.inizio:'','Ricevimento',v.id,o.materiale,q,uN(o.materiale,q),v.data===d?'Prenotato':'Arretrato','MIGO su visita '+v.id,'MM · '+id);}
          if(v.data<p.data&&g(p.data)){g(p.data).inStima+=servDock(uN(o.materiale,q));scad(v.data,'Ricevimento',v.id,'Visita non completata','Ripianificare visita','yard');}
        }
      });
      if(res>1e-9){
        var dc=dateOrNull(o.consegna),d=day(dc);
        if(!d){undated('Ricevimento',id,o.materiale,res,'Prenotare ricevimento / definire data');return;}
        if(nei(d)){
          arrivi.push({data:d,mat:o.materiale,qta:res,rif:id,fonte:'IN non prenotato'});g(d).inStima+=servDock(uN(o.materiale,res));
          linea(d,'','Ricevimento',id,o.materiale,res,uN(o.materiale,res),'Da prenotare','Prenotare baia inbound','MM · consegna prevista');warn('attenzione',d,'Ricevimento',id,'Residuo datato senza appuntamento: '+res+' '+(materiali[o.materiale]||{}).um+'.','Prenotare ricevimento','yard');
        }scad(dc,'Ricevimento',id,'Residuo ordine in ritardo','Contattare fornitore / ripianificare','yard');
      }
    });
    if(window.QM4?.sqCasi)window.QM4.sqCasi().filter(c=>c.esito==='sostituzione'&&!c.sostituzione&&(s.resiFornitore||[]).some(a=>a.sq===c.id&&a.stato==='spedito')).forEach(c=>{
      var d=day(c.atteso);if(nei(d)){arrivi.push({data:d,mat:c.mat,qta:c.qta,rif:c.id,fonte:'SQ'});g(d).inStima+=servDock(uN(c.mat,c.qta));linea(d,'','Ricevimento',c.id,c.mat,c.qta,uN(c.mat,c.qta),'Sostituzione prevista','Ricevere dal fascicolo Supplier Quality','SQ');}
    });
    trasferimenti().filter(function(t){return t.a==='W100'&&t.partito&&!t.arrivato&&t.spedito>0;}).forEach(function(t){var d=day(dateOrNull(t.consegna));if(!d){undated('Ricevimento',t.numero,t.mat,t.spedito,'Definire arrivo del trasferimento in viaggio');return;}if(nei(d)){arrivi.push({data:d,mat:t.mat,qta:t.spedito,rif:t.numero,fonte:'UB in viaggio'});g(d).inStima+=servDock(uN(t.mat,t.spedito));linea(d,'','Ricevimento',t.numero,t.mat,t.spedito,uN(t.mat,t.spedito),'In viaggio','Registrare entrata trasferimento','UB · D200');}});
    visite.filter(function(v){return v.tipo==='IN'&&v.stato!=='annullato';}).forEach(function(v){if(nei(v.data))slot(v.data,v.baia,'IN',v.inizio,v.fine,v.id,v.stato==='prenotato');});
    function baiaAttiva(t){var b=t.baia;return b&&!b.annullata&&!b.rinuncia&&!b.uscita&&!t.partenza?b:null;}
    tras.forEach(function(t){var b=t.baia;if(b&&!b.annullata&&!b.rinuncia&&nei(b.data)){var v=visite.find(function(v){return v.tipo==='OUT'&&v.doc===String(t.numero)&&viva(v);});slot(b.data,b.codice,'OUT',b.inizio,b.fine,String(t.numero),!b.arrivo&&(!v||v.stato==='prenotato'));}});
    // Missioni esistenti: riserve effettive e fabbisogno standard. Non contare di nuovo
    // un GR già entrato: il PUTAWAY esistente o l'orfano genera soltanto stoccaggio.
    var validi=Object.create(null),rilasciQuant=Object.create(null),postiArrivi=new Set();
    ap.forEach(function(t){
      var d=taskDay(t),x=pianoCompito(t.numero),pr;
      if(!feasible(t)){warn('critica',d,'WMS',t.numero,'Compito bloccato o riserva incoerente: '+t.da+' → '+t.a,'Sbloccare / verificare missione','operativo');return;}
      try{pr=requisitoCompito(t);if(!w.risorse.some(function(r){return Object.keys(CARRELLI).some(function(c){return abilita(pr,r,c);});}))throw Error('Nessuna coppia mezzo/operatore compatibile con profilo e peso.');}catch(err){warn('critica',d,'WMS',t.numero,err.message,'Verificare anagrafica e abilitazioni','risorse');return;}
      // Anche una destinazione oltre capacità o una dipendenza non eseguibile è un rischio.
      validi[String(t.numero)]=true;
      if(nei(d)){
        var min=x?orarioMin(x.fine)-orarioMin(x.inizio):pr.durata;
        if(x&&x.stato==='assegnato'&&orarioMin(x.fine)>360+p.oreWms*60)warn('attenzione',d,'WMS',t.numero,'Piano oltre la finestra 06:00 + ore WMS dello scenario.','Verificare turno e ripianificare','risorse');
        // I compiti avviati con chiusura ignota vengono considerati indisponibilità nel profilo, non nuova domanda.
        if(!x||x.stato!=='in_corso')wms(d,t.tipo,1,pr.profilo,min);else warn('attenzione',p.data,'WMS',t.numero,'Missione in corso senza chiusura: disponibilità del primo giorno ridotta cautelativamente.','Registrare fine missione o ripianificare','risorse');
        linea(d,x&&x.data===d?x.inizio:'',t.tipo==='PUTAWAY'?'Stoccaggio':t.tipo==='STAGING'?'Produzione · staging':t.tipo==='PICK'?'Picking':'WMS',t.numero,t.mat,t.qta,1,x?x.stato:'Da pianificare','Confermare RF',t.da+' → '+t.a);
      }
      var origin=w.ubicazioni[t.da],dest=w.ubicazioni[t.a],q=w.quant.find(function(q){return q.id===t.quant;});
      // La richiesta di un posto destinazione conta una volta per compito di UdC intera.
      if(cat.includes(dest.tipo)&&t.da!==t.a&&['PUTAWAY','TRASF','BLOCCO'].includes(t.tipo)&&!postiArrivi.has(String(t.numero))){posti(d,dest.tipo,'arrivi',1);postiArrivi.add(String(t.numero));}
      if(cat.includes(origin.tipo)&&t.da!==t.a){
        var z=rilasciQuant[q.id]||(rilasciQuant[q.id]={q:q,tot:0,data:d,tipo:origin.tipo});z.tot=r2(z.tot+t.qta);if(d>z.data)z.data=d;
      }
    });
    Object.keys(rilasciQuant).forEach(function(k){var x=rilasciQuant[k];if(x.tot>=x.q.qta-1e-9){
      // Un quanto su UdC mista non libera il posto se un altro quanto rimane nello stesso posto.
      var altri=inUbic(x.q.ubic).filter(function(q){return q.id!==x.q.id&&q.udc&&q.udc===x.q.udc&&q.qta>0;});if(!altri.length)posti(x.data,x.tipo,'rilasci',1);
    }});
    daAllocare(p.data).orfani.forEach(function(q){
      posti(p.data,zMat(q.mat),'arrivi',1);wms(p.data,'PUTAWAY',1,zMat(q.mat)==='002'?'ferro':'pallet',zMat(q.mat)==='002'?20:15);
      warn('critica',p.data,'Stoccaggio',q.udc||q.id,'Merce in ricevimento senza PUTAWAY.','Creare compito di messa a posto','operativo');
    });
    // PP: capacità residua per centro, distinta ordine, consumo 261 attivo e fasi confermate.
    function ev(o,t,k){return ctSum((o.eventi||[]).filter(function(x){return x.tipo===t&&!x.stornato;}),function(x){return x[k];});}
    (s.produzione||[]).filter(function(o){return !o.teco&&!o.liquidazione&&o.qta>ev(o,'101','qta');}).sort(function(a,b){return (a.fine||'9999').localeCompare(b.fine||'9999')||String(a.numero).localeCompare(String(b.numero));}).forEach(function(o){
      var id=String(o.numero),m=materiali[o.materiale]||{},cp=o.componente||m.comp||{mat:'FERRO',q:m.ferro},qta=r2(o.qta-ev(o,'101','qta')),start=day(o.data),due=dateOrNull(o.fine),need=Math.max(0,r2((Number(cp.q)||0)*o.qta-ev(o,'261','kg'))),ore=Object.create(null),std=m.ore||{},ks=Object.keys(std),oreLegacy=ctSum((o.eventi||[]).filter(function(e){return e.tipo==='CO11N'&&!e.stornato&&!e.centro&&!e.fase;}),function(e){return e.ore;}),totStd=ctSum(ks,function(k){return std[k]*o.qta;});
      ks.forEach(function(k,j){
        centri.add(k);var specifiche=ctSum((o.eventi||[]).filter(function(e){return e.tipo==='CO11N'&&!e.stornato&&(e.centro||e.fase)===k;}),function(e){return e.ore;});
        var fasiReal=Array.isArray(o.fasi)&&o.fasi.includes(k),qFase=ctSum((o.eventi||[]).filter(function(e){return e.tipo==='CO11N'&&!e.stornato&&e.fase===k;}),function(e){return e.qta;}),lavoro=fasiReal?std[k]*Math.max(0,o.qta-qFase):std[k]*o.qta-specifiche-(totStd?oreLegacy*std[k]*o.qta/totStd:0);
        ore[k]=Math.max(0,r2(lavoro+(j===0?Math.max(0,(m.attrezzaggio||0)-ev(o,'CO11N','attrezzaggio')):0)));
      });
      if(!due)undated('Produzione',id,o.materiale,qta,'Definire fine pianificata dell’ordine');
      if(!cp.mat||!Number.isFinite(Number(cp.q))||!ks.length){warn('critica',start,'Produzione',id,'Distinta/ciclo non disponibili per la previsione.','Verificare ordine e anagrafica');return;}
      var stage=ap.filter(function(t){return t.tipo==='STAGING'&&String(t.ordine||t.rif)===id&&t.mat===cp.mat&&validi[String(t.numero)];}).map(function(t){return {data:taskDay(t),qta:t.qta};});
      var j={id:id,mat:o.materiale,qta:qta,componente:cp.mat,need:need,ancora:need,ore:ore,centri:ks,start:start,due:due,stage:stage,stageCredited:new Set(),allocPsa:false,allocato:0,pronto:null,finePrevista:null,ritardo:null};
      prod.push(j);scad(due,'Produzione',id,'Versamento residuo in ritardo','Verificare avanzamenti / capacità');
    });
    // Domanda SD: consegne aperte + residui ordine non ancora in consegna, senza duplicazione.
    function ordineDi(c){return (s.ordini||[]).find(function(o){return String(o.numero)===String(c.ordine);});}
    var consegne=(s.consegne||[]).filter(function(c){return c.tipo==='LF'&&c.wm&&c.pgi===false;});
    function vendita(id,mat,qta,scadenza,c,t,o){
      var b=t&&baiaAttiva(t),due=dateOrNull(scadenza),target=b?(!due||b.data<due?b.data:due):due,deadline=day(target)||p.data,actual=!!c,st=c?statoPrelievo(c):{prelevato:0,mancante:qta,compiti:[],stato:'A'},stSP=c&&SP&&Array.isArray(sped.colli)&&Array.isArray(sped.trasporti)?SP.stato(c):null;
      var ps=st.compiti.filter(function(t){return t.stato==='aperto';}),ok=ps.filter(function(t){return validi[String(t.numero)];}),ko=ps.length!==ok.length,prontoPick=ok.reduce(function(d,t){var x=taskDay(t);return x>d?x:d;},p.data),mancante=actual?Math.max(0,r2(qta-st.prelevato-ctSum(ps,function(t){return t.qta;}))):qta;
      var imballato=stSP?stSP.imballato:0,packed=stSP&&stSP.imballo==='C',reg=(sped.regole||{})[mat+'|EUR']||(SP&&SP.REGOLE||{})[mat+'|EUR']||(SP&&SP.REGOLE||{})[mat+'|CASSA'],perCollo=reg&&reg.pezzi>0?reg.pezzi:50,ncolli=packed?0:Math.ceil(Math.max(0,qta-imballato)/perCollo),colliTot=ncolli+(stSP?stSP.colli.length:0),blocked=!!(o&&o.credito&&o.credito.stato==='B'&&!actual);
      var j={id:String(id),mat:mat,qta:qta,due:due,target:deadline,bDate:b&&b.data||null,trasporto:t&&String(t.numero)||'',consegna:actual,need:mancante,ancora:mancante,prelevato:st.prelevato,pickDate:prontoPick,pickBloccato:ko,bloccato:blocked,packResto:ncolli*p.minPack,packTot:ncolli*p.minPack,colli:ncolli,colliTot:colliTot,imballoAttuale:!!packed,ready:packed&&st.stato==='C'?p.data:null,stato:packed?'Imballato':st.stato==='C'?'Prelevato':actual?'Picking':'Da creare consegna'};
      sales.push(j);
      if(!target)undated('Spedizioni',id,mat,qta,'Definire data consegna / trasporto');
      if(!t&&actual)warn('attenzione',deadline,'Spedizioni',id,'Consegna senza trasporto.','Creare trasporto','operativo');
      if(blocked)warn('critica',deadline,'Picking',id,'Ordine bloccato dal credito; domanda non allocata.','Verificare rilascio credito');
      if(ko)warn('critica',deadline,'Picking',id,'Missioni di prelievo bloccate; preparazione non prevista.','Sbloccare compiti RF');
      if(b&&due&&b.data>due)warn('critica',day(due),'Spedizioni',id,'Appuntamento outbound successivo alla data cliente.','Anticipare appuntamento','yard');
      scad(due,'Spedizioni',id,'Consegna cliente non conclusa','Verificare preparazione e uscita 601');
    }
    consegne.forEach(function(c){var o=ordineDi(c),t=tras.find(function(t){return !t.partenza&&t.consegne.includes(c.numero);});vendita(c.numero,c.materiale,c.qta,o&&o.consegnaRichiesta,c,t,o);});
    (s.ordini||[]).filter(function(o){return o.tipo==='OR'&&!o.rifiutato;}).forEach(function(o){
      var n=r2(o.qta-(o.consegnato||0)-ctSum((s.consegne||[]).filter(function(c){return c.tipo==='LF'&&c.pgi===false&&String(c.ordine)===String(o.numero);}),function(c){return c.qta;}));
      if(n>1e-9)vendita(o.numero,o.materiale,n,o.consegnaRichiesta,null,null,o);
    });
    sales.sort(function(a,b){return a.target.localeCompare(b.target)||a.id.localeCompare(b.id);});
    // Capacità WMS netta di manutenzioni e attività già consumate; piani assegnati
    // sono domanda, non una seconda sottrazione di capacità. Gli avviati senza fine
    // impegnano cautelativamente la risorsa per il resto del giorno.
    function capacitaWms(d){
      var x=g(d),da=6*3600,a=da+p.oreWms*3600,rc={},cc={};
      var fp=flFissi({data:d,da:da,a:a,operatori:w.risorse,carrelli:Object.keys(CARRELLI)});
      function free(pref,k){var l=fp[pref+k].filter(function(x){return x.tipo!=='piano_assegnato'&&(x.tipo!=='piano_in_corso'||d===p.data);});return Math.max(0,(a-da-flUnion(l))/60);}
      w.risorse.forEach(function(k){rc[k]=free('R|',k);});Object.keys(CARRELLI).forEach(function(k){cc[k]=free('C|',k);});
      x.wmsDisponibili=Math.min(ctSum(Object.keys(rc),function(k){return rc[k];}),ctSum(Object.keys(cc),function(k){return cc[k];}));
      ['pallet','alto','ferro'].forEach(function(k){x.profiloDisponibili[k]=Math.min(ctSum(Object.keys(rc).filter(function(r){return (ABILITAZIONI[r]||[]).includes(k);}),function(r){return rc[r];}),ctSum(Object.keys(cc).filter(function(c){return CARRELLI[c].profili.includes(k);}),function(c){return cc[c];}));});
    }
    function capCentro(d,c){
      var usate=0;(s.produzione||[]).forEach(function(o){var m=materiali[o.materiale]||{},ks=Object.keys(m.ore||{}),tot=ctSum(ks,function(k){return m.ore[k];});
        (o.eventi||[]).filter(function(e){return e.tipo==='CO11N'&&!e.stornato&&e.data===d;}).forEach(function(e){var k=e.centro||e.fase;if(k===c)usate+=(e.ore||0)+(e.attrezzaggio||0);else if(!k&&ks.includes(c)){usate+=(tot?(e.ore||0)*m.ore[c]/tot:0)+(ks[0]===c?(e.attrezzaggio||0):0);}});});
      return {capacita:Math.max(0,r2(p.oreCentro-usate)),registrate:r2(usate),carico:0,allocate:0};
    }
    // Proiezione giornaliera: arrivi -> disponibilità dopo lead putaway -> PP ->
    // picking/packing. PP e packing sono limitati da capacità giornaliere.
    // I movimenti WMS e le baie rimangono fabbisogni, non una simulazione di esecuzione.
        Object.keys(giornaliero).forEach(function(d){
      var x=g(d);capacitaWms(d);
      arrivi.filter(function(a){return a.data===d;}).forEach(function(a){supply(d,a.mat,a.qta,a.rif,a.fonte);});
      futureSupply.filter(function(a){return a.data===d;}).forEach(function(a){addStock(a.mat,a.qta);});
      centri.forEach(function(c){x.centri[c]=capCentro(d,c);});
      prod.forEach(function(j){
        if(!j.due||j.start>d||j.finePrevista)return;
        if(!j.allocPsa){var z=Math.min(Math.max(0,j.ancora-ctSum(j.stage,function(a){return a.qta;})),psa[j.componente]||0);psa[j.componente]=r2((psa[j.componente]||0)-z);j.ancora=r2(j.ancora-z);j.allocPsa=true;}
        j.stage.forEach(function(a,k){if(a.data<=d&&!j.stageCredited.has(k)){j.ancora=Math.max(0,r2(j.ancora-a.qta));j.stageCredited.add(k);}});
        // Non comprare due volte la parte già riservata in un compito STAGING futuro.
        var previsto=ctSum(j.stage.filter(function(a,k){return !j.stageCredited.has(k);}),function(a){return a.qta;}),alloc=take(j.componente,Math.max(0,r2(j.ancora-previsto)));
        if(alloc>0){j.ancora=r2(j.ancora-alloc);j.allocato=r2(j.allocato+alloc);var n=uN(j.componente,alloc);wms(d,'STAGING',n,zMat(j.componente)==='002'?'ferro':'pallet',n*(zMat(j.componente)==='002'?20:15));linea(d,'','Produzione · staging',j.id,j.componente,alloc,n,'Stima','Creare approvvigionamento PSA','PP · fabbisogno non riservato');}
        var due=day(j.due),restDays=Math.max(1,giorni(d,due)+1);
        j.centri.forEach(function(c){x.centri[c].carico=r2(x.centri[c].carico+j.ore[c]/restDays);});
        if(d===due)j.mancanteAllaScadenza=j.ancora;
        if(j.ancora>1e-9)return;
        if(!j.pronto)j.pronto=d;
        // Ordine dei centri del ciclo. Nessun consumo oltre capacità, niente fasi successive prima delle precedenti.
        for(var c of j.centri){var z=x.centri[c],alloc=Math.min(j.ore[c],Math.max(0,r2(z.capacita-z.allocate)));z.allocate=r2(z.allocate+alloc);j.ore[c]=r2(j.ore[c]-alloc);if(j.ore[c]>1e-9)break;}
        if(j.centri.every(function(c){return j.ore[c]<=1e-9;})&&d>=due){
          j.finePrevista=d;x.prodCompletati++;supply(d,j.mat,j.qta,j.id,'PP'); // il 101 futuro è condizionale
          // La produzione completata oggi alimenta gli altri flussi non prima di domani
          // anche con lead=0 (manca l'ordine intragiornaliero delle operazioni).
          if(p.leadPutaway===0){var a=futureSupply[futureSupply.length-1];if(a&&a.data===d)a.data=ctGiorno(d,1);}
          linea(d,'','Produzione',j.id,j.mat,j.qta,uN(j.mat,j.qta),'Previsto','Completare ciclo e versare 101','PP · scenario a capacità finita');
        }
      });
      // Priorità cliente per scadenza. Le richieste future già prenotate in WMS
      // sono escluse dal pool. Nessuna nuova consegna viene creata.
      var packCap=x.packDisponibili;
      sales.forEach(function(j){
        if(j.bloccato||j.pickBloccato||j.target>p.fine||j.ready)return;
        if(j.ancora>0){var a=take(j.mat,j.ancora);if(a>0){j.ancora=r2(j.ancora-a);var n=uN(j.mat,a);wms(d,'PICK',n,'pallet',15*n);if(d>j.pickDate)j.pickDate=d;linea(d,'','Picking',j.id,j.mat,a,n,'Stima','Allocare / creare compiti','SD · domanda non riservata');}}
        if(j.ancora>1e-9||j.pickDate>d)return;
        x.packDomanda+=j.packResto;
        var m=Math.min(packCap,j.packResto);packCap-=m;j.packResto-=m;x.packMin+=m;
        if(j.packResto<=1e-9){j.ready=d;x.colliPronti+=j.colli;linea(d,'','Packing',j.id,j.mat,j.qta,j.colli,'Previsto','Imballare / etichettare SSCC','SD · scenario capacità packing');}
      });
      // Congela la diagnosi alla data obiettivo: un recupero successivo non
      // deve cancellare la causa del ritardo osservata nella previsione.
      sales.filter(function(j){return j.target===d;}).forEach(function(j){
        j.allaScadenza={mancante:j.ancora,packMin:j.packResto,pickDate:j.pickDate,
          causa:j.bloccato?'Credito bloccato':j.pickBloccato?'Missioni RF bloccate':j.ready&&j.ready<=d?'Pronta':j.ancora>1e-9?'Materiale non disponibile':j.pickDate>d?'Picking pianificato dopo il target':j.packResto>1e-9?'Capacità packing / coda':'Verificare flusso WMS'};
      });
    });
    // Previsioni spedizioni: data appuntamento o data cliente. Niente camion
    // inventati per le consegne non ancora assegnate a un trasporto.
    prod.forEach(function(j){
      if(!j.due)return;var d=day(j.due);if(!nei(d))return;g(d).prodOrdini++;
      if((j.mancanteAllaScadenza||0)>1e-9||j.ancora>1e-9)warn('critica',d,'Produzione',j.id,'Fabbisogno non coperto alla scadenza: '+(j.mancanteAllaScadenza||j.ancora)+' '+j.componente+'.','Anticipare acquisto/stoccaggio o ripianificare');
      else if(!j.finePrevista||j.finePrevista>j.due)warn('critica',d,'Produzione',j.id,'Versamento previsto '+(j.finePrevista||'oltre orizzonte')+' rispetto a '+j.due+'.','Riequilibrare capacità e date');
    });
    sales.forEach(function(j){
      if(!nei(j.target))return;var x=g(j.target);x.consegneDovute++;var ready=j.ready&&j.ready<=j.target&&!j.bloccato&&!j.pickBloccato;
      if(ready)x.consegnePronte++;else{x.consegneARischio++;warn('critica',j.target,'Spedizioni',j.id,'Preparazione non prevista entro la scadenza'+(j.ancora>0?': mancano '+j.ancora+' '+j.mat:j.ready?' (pronta '+j.ready+')':'.'),'Verificare disponibilità, picking e packing','operativo');}
      linea(j.target,'','Spedizioni',j.id,j.mat,j.qta,j.colli,ready?'Prontezza prevista':'A rischio',j.trasporto?'Verificare trasporto '+j.trasporto:'Creare consegna / trasporto','SD · scadenza');
    });
    tras.filter(function(t){return !t.partenza;}).forEach(function(t){
      var js=sales.filter(function(j){return j.trasporto===String(t.numero);}),b=baiaAttiva(t),d=b?day(b.data):js.length?js[0].target:p.data;
      if(!nei(d))return;
      var x=g(d);x.trasporti++;
      if(!b||b.data<p.data){x.outStima+=servDock(ctSum(js,function(j){return j.colliTot;}));warn('attenzione',d,'Spedizioni',t.numero,'Trasporto senza appuntamento futuro utilizzabile.','Prenotare / ripianificare baia outbound','yard');}
      var risk=!b||b.data<p.data||!js.length||js.some(function(j){return !j.ready||j.ready>d||j.bloccato||j.pickBloccato;});
      if(b&&js.some(function(j){return j.ready===d&&!j.imballoAttuale;}))warn('attenzione',d,'Spedizioni',t.numero,'Preparazione prevista nello stesso giorno della baia: la sequenza oraria non è verificata.','Anticipare picking/packing prima della finestra','operativo');
      if(risk){x.trasportiARischio++;warn('critica',d,'Spedizioni',t.numero,'Partenza a rischio: appuntamento o preparazione delle consegne non risolti.','Intervenire su picking, packing o baia','operativo');}
      if(SP&&Array.isArray(sped.colli)&&Array.isArray(sped.trasporti)&&SP.statoPiano){var st=SP.statoPiano(t);if(st.codice!=='ok')warn('attenzione',d,'Spedizioni',t.numero,st.testo,'Verificare piano di carico','operativo');else if(t.piano&&t.piano.kpi&&t.piano.kpi.scartati>0)warn('critica',d,'Spedizioni',t.numero,'Piano con colli non caricabili.','Rivedere mezzo e carico','operativo');}
      linea(d,b&&b.data===d?b.inizio:'','Trasporto',t.numero,'',null,0,risk?'A rischio':'Prontezza prevista','Verificare carico e partenza 601','SP · '+(b?b.codice:'senza baia'));
    });
    // Saturazioni: domanda di posti prima dei rilasci (picco prudenziale), capacità
    // al netto dei posti vuoti bloccati, e saldo condizionale dopo movimenti.
    var saldo=Object.fromEntries(zoneAttuali.map(function(z){return [z.tipo,z.presenti];})),yardNow=visite.filter(function(v){return v.stato==='in_piazzale';}).length,righe=[];
    function rischio(d,area,rif,val,cap,azione,vista){
      if(val>cap+1e-9)warn('critica',d,area,rif,'Domanda '+r2(val)+' > capacità '+r2(cap)+'.',azione,vista);
      else if(cap>0&&val/cap*100>=p.soglia)warn('attenzione',d,area,rif,'Saturazione prevista '+r2(val/cap*100)+'%.',azione,vista);
    }
    Object.keys(giornaliero).forEach(function(d){
      var x=g(d),events=x.yard.flatMap(function(q){return [[q.inizio,1],[q.fine,-1]];}).sort(function(a,b){return a[0]-b[0]||a[1]-b[1];}),n=0,max=0;events.forEach(function(e){n+=e[1];max=Math.max(max,n);});
      x.yardPicco=max+(d===p.data?yardNow:0);x.yardPerc=percent(x.yardPicco,YARD_POSTI.length);
      x.inCap=Object.keys(BAIE_GR).length*960;x.outCap=Object.keys(SP&&SP.BAIE||{B01:1,B02:1,B03:1}).length*960;
      x.inPerc=percent(x.baieIn+x.inStima,x.inCap);x.outPerc=percent(x.baieOut+x.outStima,x.outCap);x.wmsPerc=percent(x.wmsMin,x.wmsDisponibili);x.packPerc=percent(x.packDomanda,x.packDisponibili);
      x.zone=zoneAttuali.map(function(z){var m=x.posti[z.tipo],picco=saldo[z.tipo]+m.arrivi,netto=Math.max(0,picco-m.rilasci);saldo[z.tipo]=netto;rischio(d,'Stoccaggio',z.tipo,picco,z.capacitaEffettiva,'Anticipare uscite / liberare posti / rinviare arrivi','operativo');return {tipo:z.tipo,capacita:z.capacitaEffettiva,arrivi:m.arrivi,rilasci:m.rilasci,picco:picco,netto:netto,perc:percent(picco,z.capacitaEffettiva)};});
      rischio(d,'Piazzale','Gate',x.yardPicco,YARD_POSTI.length,'Scaglionare arrivi','yard');
      rischio(d,'Ricevimento','Baie inbound',x.baieIn+x.inStima,x.inCap,'Distribuire appuntamenti','yard');
      rischio(d,'Spedizioni','Baie outbound',x.baieOut+x.outStima,x.outCap,'Distribuire appuntamenti','yard');
      Object.keys(x.slot).forEach(function(b){rischio(d,'Baie',b,x.slot[b],960,'Spostare appuntamenti su una baia libera','yard');});
      rischio(d,'WMS','Operatore/carrello',x.wmsMin,x.wmsDisponibili,'Ripianificare missioni / verificare carrelli','risorse');
      Object.keys(x.wmsProfilo).forEach(function(k){rischio(d,'WMS',k,x.wmsProfilo[k],x.profiloDisponibili[k],'Riequilibrare profilo mezzi e abilitazioni','risorse');});
      rischio(d,'Packing','Postazioni',x.packDomanda,x.packDisponibili,'Aumentare capacità packing o anticipare picking','operativo');
      Object.keys(x.centri).forEach(function(c){rischio(d,'Produzione',c,x.centri[c].carico,x.centri[c].capacita,'Ripianificare ciclo o aumentare capacità del centro');});
      x.prodPerc=Object.values(x.centri).some(function(c){return c.carico>0&&c.capacita===0;})?null:Object.keys(x.centri).reduce(function(m,k){return Math.max(m,percent(x.centri[k].carico,x.centri[k].capacita)||0);},0);
      righe.push(x);
    });
    // Criticità operative rilevate, con riferimenti navigabili alle viste già esistenti.
    visite.filter(function(v){return ['in_baia','in_piazzale'].includes(v.stato);}).forEach(function(v){
      if(v.data<p.data||(v.ultimo||'')>v.data+'T'+v.fine)warn('critica',p.data,'Piazzale',v.id,'Visita ancora aperta oltre finestra.','Liberare baia / gestire anomalia','yard');
      if(v.stato==='in_baia'){
        var prossimo=v.tipo==='IN'?visite.find(function(a){return a!==v&&a.tipo==='IN'&&a.baia===v.baia&&a.stato==='prenotato'&&a.data>=p.data;}):tras.find(function(t){var b=baiaAttiva(t);return b&&b.codice===v.baia&&b.data>=p.data&&String(t.numero)!==v.doc;});
        if(prossimo)warn('attenzione',p.data,'Baie',v.id,'Baia occupata con appuntamento successivo: rilascio non ancora registrato.','Verificare fine servizio prima del prossimo arrivo','yard');
      }
    });
    quadratura().filter(function(q){return !q.ok;}).forEach(function(q){warn('critica',p.data,'Inventario',q.mat,'Giacenza IM–WMS non quadrata.','Riconciliare giacenze','operativo');});
    inUbic('DIFF').forEach(function(q){warn('attenzione',p.data,'Inventario',q.udc||q.id,'Differenza 999 da regolare: '+q.mat+' '+q.qta+'.','Verificare inventario','operativo');});
    var stagingSped=monitorStaging();
    if(stagingSped.config.attiva)stagingSped.allarmi.forEach(a=>warn(a.livello,p.data,'Staging / packing',a.rif,a.testo,a.azione,'staging'));
    var consolidamento=SP&&SP.quadroConsolidamento?SP.quadroConsolidamento(p.data):null;
    if(consolidamento)consolidamento.avvisi.forEach(a=>warn(a.livello,p.data,'Consolidamento spedizioni',a.rif,a.testo,a.azione,'consolidamento'));
    var tms=SP&&SP.monitorTMS?SP.monitorTMS({}):null;
    if(tms)tms.avvisi.forEach(a=>warn(a.livello,p.data,'Trasporti TMS',a.rif,a.testo,a.azione,'tms'));
    var qm=window.QM4&&window.QM4.quadro?window.QM4.quadro():null;if(qm)qm.avvisi.forEach(a=>warn(a.livello,p.data,'Qualità QM',a.rif,a.testo,a.azione,'qm'));
    var reverse=monitorReverse();reverse.avvisi.forEach(a=>warn(a.livello,p.data,'Reverse Logistics',a.rif,a.testo,a.azione,'reverse'));
    reverse.casi.filter(r=>r.stato==='attesa rientro').forEach(r=>{
      // Rientro atteso in quarantena: non è disponibilità futura per ATP/picking prima del controllo.
      linea(day(r.atteso),'','Reverse Logistics',r.id,r.mat,r.qta,materiali[r.mat]&&materiali[r.mat].seriale?r.qta:uN(r.mat,r.qta),r.atteso<p.data?'Rientro scaduto':'Rientro atteso','Ricevere in quarantena / QC','RMA · RE '+r.reso);
      if(r.atteso>=reverse.data&&r.atteso<p.data)warn('critica',p.data,'Reverse Logistics',r.id,'Rientro non registrato entro la data di pianificazione.','Verificare il vettore','reverse');
    });
    if(window.QM4?.trMonitor){var tr=window.QM4.trMonitor(p.data);
      tr.richiami.filter(c=>c.stato==='aperto').forEach(c=>warn('critica',p.data,'Product Recall',c.id,'Richiamo attivo: '+c.report.clienti.length+' consegne interessate; '+c.report.incerte.length+' da verificare.','Qualità → Cruscotto qualità → Tracciabilità','recall'));
      tr.lotti.filter(l=>l.qta>0&&l.fefo&&l.scadenza&&l.scadenza<p.fine&&l.blocco!=='Product Recall').forEach(l=>warn(l.scadenza<p.data?'critica':'attenzione',l.scadenza<p.data?p.data:l.scadenza,'FEFO',l.mat+' '+l.lotto,'Lotto in scadenza / scaduto: '+l.scadenza,'Verificare il lotto prima del prelievo','fefo'));
      tr.lotti.filter(l=>l.qta>0&&l.fefo&&!l.scadenza).forEach(l=>warn('critica',p.data,'FEFO',l.mat+' '+l.lotto,'Scadenza non documentata.','Registrare la fonte della scadenza','fefo'));
    }
    if(Object.values(w.inventoryOptimization||{}).some(x=>x.attivo)){
      var io=ioReport({giorni:Math.max(1,Math.min(180,ioDays(p.snapshot,p.fine)+1)),scenario:100});
      io.rows.filter(x=>x.attivo).forEach(x=>{
        if(x.rischio&&x.rischio<=p.fine)warn('critica',x.rischio<p.data?p.data:x.rischio,'Inventory Optimization',x.mat,'Rischio sottoscorta con politica attuale; arretrato finale '+x.base.arretratoFinale+' '+x.um+'.','Confrontare riordini e date di arrivo','inventory');
        if(x.proposta&&x.proposta.data<=p.fine)warn('attenzione',x.proposta.data<p.data?p.data:x.proposta.data,'Inventory Optimization',x.mat,'Proposta '+x.proposta.qta+' '+x.um+' il '+x.proposta.data+'; arrivo stimato '+x.proposta.arrivo+'.','Verificare RDA/PP e capacità, nessun ordine automatico','inventory');
        if(x.stock.obsolescenza)warn('attenzione',p.data,'Inventory Optimization',x.mat,'Stock anziano senza consumi documentati: '+x.stock.valoreObsolescenza+' € a standard.','Valutare rotazione, riutilizzo e obsolescenza','inventory');
        if(!x.obs.affidabile)warn('attenzione',p.data,'Inventory Optimization',x.mat,'Storico insufficiente per una scorta di sicurezza statistica.','Usare solo fabbisogni documentati; ampliare lo storico','inventory');
      });
    }
    var sop=sopProVersions().find(v=>v.stato==='approvata');
    if(sop){
      var corrente=false;try{corrente=sop.data===p.snapshot&&sop.firma===sopProSignature(sopProReport(sop.parametri));}catch(e){corrente=false;}
      if(!corrente)warn('attenzione',p.data,'S&OP',sop.id,'Scenario approvato da aggiornare: fotografia o dati variati.','Ricalcolare e salvare una nuova versione','sop');
      sop.criticita.filter(a=>a.mese>=p.data.slice(0,7)&&a.mese<=p.fine.slice(0,7)).forEach(a=>warn('critica',p.data,'S&OP',sop.id+' · '+a.mat,'Scenario approvato, mese '+a.mese+': '+a.testo,'Verificare il piano mensile e la capacità','sop'));
    }
    var sev={critica:0,attenzione:1};allarmi=allarmi.filter(function(a){return a.data<=p.fine;}).sort(function(a,b){return sev[a.livello]-sev[b.livello]||a.data.localeCompare(b.data)||a.area.localeCompare(b.area)||a.rif.localeCompare(b.rif);});
    var fasiAgenda=['Ricevimento','Qualità QM','Reverse Logistics','Stoccaggio','Produzione · staging','Produzione','WMS','Picking','Packing','Spedizioni','Trasporto'];
    agenda.sort(function(a,b){return a.data.localeCompare(b.data)||fasiAgenda.indexOf(a.fase)-fasiAgenda.indexOf(b.fase)||(a.ora||'99:99').localeCompare(b.ora||'99:99')||a.rif.localeCompare(b.rif);});
    return {parametri:p,tms:tms,reverse:reverse,qm:qm,consolidamento:consolidamento,stagingSped:stagingSped.config.attiva?stagingSped:null,zoneAttuali:zoneAttuali,aperti:ap.length,visitePresenti:visite.filter(fisico).length,piazzaleAttuale:yardNow,giorni:righe,agenda:agenda,allarmi:allarmi,senzaData:senzaData,
      produzione:prod.map(function(j){return {rif:j.id,materiale:j.mat,residuo:j.qta,componente:j.componente,fabbisogno:j.need,mancante:j.ancora,mancanteAllaScadenza:j.mancanteAllaScadenza==null?null:j.mancanteAllaScadenza,inizio:j.start,fine:j.due,finePrevista:j.finePrevista,oreResidue:ctSum(j.centri,function(c){return j.ore[c];})};}),
      spedizioni:sales.map(function(j){return {rif:j.id,mat:j.mat,qta:j.qta,scadenza:j.due,target:j.target,mancante:j.ancora,pronta:j.ready,trasporto:j.trasporto,consegna:j.consegna,bloccata:j.bloccato||j.pickBloccato,allaScadenza:j.allaScadenza||null};})};
  }
  // Confronto di scenari omogenei: stessi ordini, fotografia e orizzonte.
  // Non crea piani né presuppone che un aumento di capacità WMS risolva
  // automaticamente la data di prontezza (il modello WMS resta a pressione).
  function confrontaTower(i){
    var base=controlTower(i),p=base.parametri,scelte=[],letti=new Set();
    var keys=['oreWms','oreCentro','addettiPack','minPack','leadPutaway','soglia'];
    function param(s){var z={data:p.data,giorni:p.giorni};keys.forEach(function(k){z[k]=p[k];});return Object.assign(z,s);}
    function m(plan){
      var d=plan.giorni,pp=plan.produzione.filter(function(o){return o.fine&&o.fine<=p.fine;}),sd=plan.spedizioni.filter(function(o){return o.target<=p.fine;}),causa=Object.create(null);
      sd.forEach(function(o){if(o.allaScadenza&&o.allaScadenza.causa!=='Pronta'){var k=o.allaScadenza.causa;causa[k]=(causa[k]||0)+1;}});
      function ore(k){return r2(ctSum(d,function(x){return x[k];})/60);}
      // Conta giorni-area saturi, non il numero di messaggi duplicati.
      var sov={wms:0,packing:0,pp:0,baie:0,stoccaggio:0,piazzale:0};
      function oltre(v){return v===null||v>100;}
      d.forEach(function(x){
        if(oltre(x.wmsPerc)||Object.keys(x.wmsProfilo).some(function(k){return x.wmsProfilo[k]>x.profiloDisponibili[k]+1e-9;}))sov.wms++;
        if(oltre(x.packPerc))sov.packing++;
        if(oltre(x.prodPerc))sov.pp++;
        if(oltre(x.inPerc)||oltre(x.outPerc)||Object.keys(x.slot).some(function(k){return x.slot[k]>960;}))sov.baie++;
        if(x.zone.some(function(z){return oltre(z.perc);}))sov.stoccaggio++;
        if(oltre(x.yardPerc))sov.piazzale++;
      });
      return {consegneDovute:ctSum(d,function(x){return x.consegneDovute;}),consegneRischio:ctSum(d,function(x){return x.consegneARischio;}),
        trasportiRischio:ctSum(d,function(x){return x.trasportiARischio;}),ppDovuti:pp.length,ppRischio:pp.filter(function(o){return !o.finePrevista||o.finePrevista>o.fine;}).length,
        giorniAreaSovraccarichi:ctSum(Object.keys(sov),function(k){return sov[k];}),sovraccarichi:sov,causa:causa,oreWms:ore('wmsDisponibili'),orePacking:ore('packDisponibili'),
        orePP:ctSum(d,function(x){return ctSum(Object.values(x.centri),function(c){return c.capacita;});}),
        giorniRitardoSD:ctSum(sd,function(o){return Math.max(0,giorni(o.target,o.pronta||ctGiorno(p.fine,1)));}),
        colliPronti:ctSum(d,function(x){return x.colliPronti;}),allarmiCritici:plan.allarmi.filter(function(a){return a.livello==='critica';}).length};
    }
    var bm=m(base);
    function add(id,titolo,nota,mod,plan){
      var cfg=param(mod),sig=keys.map(function(k){return cfg[k];}).join('|');
      if(letti.has(sig))return;letti.add(sig);
      var v=plan||controlTower(cfg),met=m(v),delta={};
      ['consegneRischio','trasportiRischio','ppRischio','giorniAreaSovraccarichi','giorniRitardoSD','oreWms','orePacking','orePP','allarmiCritici','colliPronti'].forEach(function(k){delta[k]=r2(met[k]-bm[k]);});
      var principali=['consegneRischio','trasportiRischio','ppRischio'],qualita=principali.concat(['giorniAreaSovraccarichi','giorniRitardoSD']);
      // Nessun consiglio che peggiori un indicatore di rischio, anche se ne migliora un altro.
      var deltaSovraccarichi=Object.fromEntries(Object.keys(bm.sovraccarichi).map(function(k){return [k,met.sovraccarichi[k]-bm.sovraccarichi[k]];}));
      var ammissibile=id!=='base'&&qualita.every(function(k){return delta[k]<=0;})&&Object.values(deltaSovraccarichi).every(function(v){return v<=0;})&&qualita.some(function(k){return delta[k]<0;});
      var extraOre=r2(['oreWms','orePacking','orePP'].reduce(function(sum,k){return sum+Math.max(0,delta[k]);},0));
      scelte.push({id:id,titolo:titolo,nota:nota,config:cfg,metriche:met,delta:delta,deltaSovraccarichi:deltaSovraccarichi,ammissibile:ammissibile,extraOre:extraOre});
    }
    var w={oreWms:Math.min(16,p.oreWms+2)},pp={oreCentro:Math.min(16,p.oreCentro+2)},pack={addettiPack:Math.min(8,p.addettiPack+1)},lead={leadPutaway:Math.max(0,p.leadPutaway-1)};
    add('base','Scenario corrente','Parametri attuali',{},base);
    add('wms','Estendi turno WMS','Fino a +2 ore; estende anche il turno delle postazioni packing.',w);
    add('pp','Potenzia capacità PP','Fino a +2 ore per centro di lavoro al giorno.',pp);
    add('packing','Un addetto packing in più','Risorsa dedicata; non sottratta ai magazzinieri.',pack);
    add('putaway','Riduci lead messa a posto','Ipotesi di processo: fino a un giorno prima, da validare.',lead);
    add('combinato','Intervento combinato','Capacità WMS, PP, packing e lead putaway insieme.',Object.assign({},w,pp,pack,lead));
    var ranking=scelte.filter(function(x){return x.ammissibile;}).sort(function(a,b){
      var ks=['consegneRischio','trasportiRischio','ppRischio','giorniAreaSovraccarichi','giorniRitardoSD'];
      for(var k of ks){var z=a.metriche[k]-b.metriche[k];if(z)return z;}
      return a.extraOre-b.extraOre||a.id.localeCompare(b.id);
    });
    return {base:scelte[0],scenari:scelte,raccomandato:ranking.length?ranking[0].id:null};
  }
  // Business case didattico: confronto incrementale tra scenari, non contabilità.
  // L'ora WMS è una coppia operatore/mezzo; packing è personale dedicato.
  // I ritardi non sono penali contrattuali. Il costo del ritardo è un'ipotesi.
  function economiaTower(i,ipotesi){
    ipotesi=ipotesi||{};
    var p=ctParam(i),tar=tariffeLogistica(p.data),valori={wms:r2(tar.operatore+tar.carrello),pp:65,packing:25,putaway:120,ritardo:200,budget:1500};
    Object.keys(valori).forEach(function(k){
      if(ipotesi[k]===undefined)return;
      var raw=ipotesi[k];if(typeof raw!=='number'&&(typeof raw!=='string'||!/^\d+(?:[.,]\d{1,2})?$/.test(raw.trim())))throw Error('Ipotesi economica non valida: '+k);
      var n=Number(String(raw).replace(',','.')),max=k==='budget'?100000000:1000000;
      if(!Number.isFinite(n)||n<0||n>max)throw Error('Ipotesi economica '+k+': scegliere un importo da 0 a '+max+'.');
      valori[k]=r2(n);
    });
    var c=confrontaTower(i),base=c.base,righe=c.scenari.map(function(x){
      var cause=x.metriche.causa,delta=x.delta,lead=Math.max(0,base.config.leadPutaway-x.config.leadPutaway);
      var costi={wms:r2(Math.max(0,delta.oreWms)*valori.wms),pp:r2(Math.max(0,delta.orePP)*valori.pp),packing:r2(Math.max(0,delta.orePacking)*valori.packing),putaway:r2(lead*valori.putaway)};
      var costo=r2(Object.values(costi).reduce(function(s,v){return s+v;},0)),giorniEvitati=-delta.giorniRitardoSD,beneficio=r2(giorniEvitati*valori.ritardo),netto=r2(beneficio-costo),entro=costo<=valori.budget;
      var breakEven=giorniEvitati>0?r2(costo/giorniEvitati):null;
      return {id:x.id,titolo:x.titolo,costi:costi,costo:costo,giorniEvitati:giorniEvitati,beneficio:beneficio,netto:netto,entroBudget:entro,ammissibile:x.ammissibile,pausaLead:lead,pareggioEuroGiorno:breakEven,consegneRischio:x.metriche.consegneRischio,trasportiRischio:x.metriche.trasportiRischio,ppRischio:x.metriche.ppRischio,sovraccarichi:x.metriche.giorniAreaSovraccarichi};
    });
    // La graduatoria economica non sostituisce la graduatoria operativa: scarta
    // scenari che peggiorano rischi, fuori budget o con beneficio netto non positivo.
    var candidati=righe.filter(function(x){return x.ammissibile&&x.entroBudget&&x.netto>0;}).sort(function(a,b){return b.netto-a.netto||a.consegneRischio-b.consegneRischio||a.trasportiRischio-b.trasportiRischio||a.ppRischio-b.ppRischio||a.costo-b.costo||a.id.localeCompare(b.id);});
    return {ipotesi:valori,confronto:c,righe:righe,raccomandato:candidati.length?candidati[0].id:null,esposizioneBase:r2(base.metriche.giorniRitardoSD*valori.ritardo)};
  }
  // Stato corrente delle ubicazioni e del lavoro. La data seleziona l'età del backlog
  // e il giorno di produttività; non è una ricostruzione delle giacenze storiche.
  function monitorOperativo(al){
    richiesto();al=al||oggi();L.dataOk(al);
    var w=W(),ap=aperti(),tutti=w.compiti||[],u=w.ubicazioni,ris=Object.create(null),inc=[];
    var zone=['001','002'].map(function(tipo){
      var b=Object.keys(u).filter(function(k){return u[k].tipo===tipo;}),cap=0,fis=0,imp=0,bloccati=0,liberi=0;
      b.forEach(function(k){
        var c=u[k].cap||0,ids={};inUbic(k).forEach(function(q){ids[q.udc||q.id]=1;});
        var f=Object.keys(ids).length,p=occupazione(k);
        cap+=c;fis+=f;imp+=p;if(u[k].blocco)bloccati++;else liberi+=Math.max(0,c-p);
        if(p>c)inc.push({priorita:'critica',rif:k,testo:'Capacità superata (presenti + arrivi '+p+' / '+c+')'});
      });
      return {tipo:tipo,cap:cap,presenti:fis,prenotati:imp-fis,impegnati:imp,liberi:liberi,bloccati:bloccati,saturazione:cap?r2(100*imp/cap):null};
    });
    function perMat(qs){var m={};qs.forEach(function(q){m[q.mat]=r2((m[q.mat]||0)+q.qta);});return Object.keys(m).sort().map(function(k){return {mat:k,um:N().materiale(k).um,qta:m[k]};});}
    var lavoro=ap.filter(function(t){return t.creato<=al;}).map(function(t){
      var g=Math.max(0,giorni(t.creato,al)),bl=!!((u[t.da]||{}).blocco||(u[t.a]||{}).blocco);
      return {numero:t.numero,tipo:t.tipo,mat:t.mat,qta:t.qta,um:N().materiale(t.mat).um,da:t.da,a:t.a,creato:t.creato,giorni:g,bloccato:bl,urgente:bl||g>=1};
    }).sort(function(a,b){return Number(b.bloccato)-Number(a.bloccato)||b.giorni-a.giorni||String(a.numero).localeCompare(String(b.numero));});
    lavoro.filter(function(t){return t.bloccato;}).forEach(function(t){inc.push({priorita:'critica',rif:t.numero,testo:'Compito bloccato: '+t.da+' → '+t.a});});
    var confermati=tutti.filter(function(t){return t.stato==='confermato'&&t.confermato===al;});
    confermati.forEach(function(t){
      var k=t.risorsa||'(scrivania)',r=ris[k]||(ris[k]={risorsa:k,compiti:0,pick:0,putaway:0,parziali:0,pz:0,kg:0,crossDock:0});
      r.compiti++;if(t.tipo==='PICK')r.pick++;if(t.tipo==='PUTAWAY')r.putaway++;if(t.crossDock)r.crossDock++;
      if(t.diff>0)r.parziali++;var um=N().materiale(t.mat).um;if(um==='pz'||um==='kg')r[um]=r2(r[um]+(Number(t.qtaEff)||0));
    });
    var da=daAllocare(al);da.orfani.forEach(function(q){inc.push({priorita:'critica',rif:q.udc||q.id,testo:'Merce in ricevimento senza compito PUTAWAY'});});
    var diff=inUbic('DIFF');diff.forEach(function(q){inc.push({priorita:'attenzione',rif:q.udc||q.id,testo:'Differenza 999: '+q.mat+' '+q.qta+' '+N().materiale(q.mat).um});});
    quadratura().filter(function(q){return !q.ok;}).forEach(function(q){inc.push({priorita:'critica',rif:q.mat,testo:'Giacenza IM–WMS non quadrata'});});
    var SP=window.SP4,sped=S().sped||{},consegne=(S().consegne||[]).filter(function(c){return c.wm&&c.tipo==='LF'&&c.pgi===false;}).map(function(c){
      var p=statoPrelievo(c),s=SP&&sped.colli?SP.stato(c):null,o=(S().ordini||[]).find(function(o){return o.numero===c.ordine;}),scad=o&&o.consegnaRichiesta||'';
      var t=s&&s.trasporto&&(sped.trasporti||[]).find(function(t){return t.numero===s.trasporto;}),azione=c.ondata==='in attesa'?'Rilascia ondata':p.mancante>0?'Recupera prelievo':p.stato!=='C'?'Conferma RF':!s||s.imballo!=='C'?'Imballa e stampa SSCC':!t?'Crea trasporto':t.baia&&!SP.attualeBaia(t)?'Prenota / registra arrivo':s.carico!=='C'?'Carica colli':'Registra partenza 601';
      if(scad&&scad<al)inc.push({priorita:'attenzione',rif:c.numero,testo:'Consegna in ritardo rispetto al '+L.fd(scad)+' · '+azione});
      return {numero:c.numero,cliente:c.cliente,materiale:c.materiale,scadenza:scad,qta:c.qta,prelevato:p.prelevato,mancante:p.mancante,colli:s?s.colli.length:0,caricati:s?s.colli.filter(function(x){return x.caricato;}).length:0,trasporto:t?t.numero:'',baia:t&&t.baia?t.baia.codice:'',azione:azione};
    }).sort(function(a,b){return (a.scadenza||'9999').localeCompare(b.scadenza||'9999');});
    return {al:al,zone:zone,aperti:ap.length,arretrati:lavoro.filter(function(t){return t.giorni>=1;}).length,lavoro:lavoro,
      confermati:confermati.length,annullati:tutti.filter(function(t){return t.stato==='annullato'&&t.confermato===al;}).length,risorse:Object.keys(ris).map(function(k){return ris[k];}).sort(function(a,b){return b.compiti-a.compiti;}),
      ricevimento:perMat(inUbic('GR-ZONE')),spedizione:perMat(inUbic('GI-ZONE')),quarantena:perMat(inUbic('Q-ZONE')),differenze:perMat(diff),consegne:consegne,eccezioni:inc};
  }
  // Inventory Optimization — analisi W100 in quantità per materiale e valore a standard.
  // Non attribuisce ai dati didattici una storia mancante e non crea ordini in anteprima.
  var IO_Z={'90':1.282,'95':1.645,'98':2.054,'99':2.326};
  var ioPolicyDefault={storico:84,lead:7,servizio:95,costoOrdine:50,mantenimento:20,minimo:1,multiplo:1,obsoleto:90};
  function ioNumber(v,n,min,max,integer){
    if(v===null||v===undefined||String(v).trim()===''||!/^\d+(?:[.,]\d+)?$/.test(String(v).trim()))throw Error(n+': inserisci un numero valido.');
    var x=Number(String(v).replace(',','.'));if(!Number.isFinite(x)||x<min||x>max||integer&&!Number.isInteger(x))throw Error(n+': valore da '+min+' a '+max+'.');return x;
  }
  function ioPolicy(mat){return {...ioPolicyDefault,...((W().inventoryOptimization||{})[mat]||{})};}
  function ioSave(i){
    richiesto();var mat=String(i.materiale||'');N().materiale(mat);
    if(!['si','no'].includes(i.attivo))throw Error('Scegli se attivare i suggerimenti in Control Tower.');
    var p={attivo:i.attivo==='si',storico:ioNumber(i.storico,'Finestra storica (giorni)',28,365,true),lead:ioNumber(i.lead,'Lead time in giorni di calendario',1,180,true),servizio:ioNumber(i.servizio,'Livello di servizio obiettivo',90,99,true),costoOrdine:ioNumber(i.costoOrdine,'Costo ordine / lancio',0.01,100000,false),mantenimento:ioNumber(i.mantenimento,'Mantenimento % annuo',0.1,100,false),minimo:ioNumber(i.minimo,'Lotto minimo',1,1000000,true),multiplo:ioNumber(i.multiplo,'Multiplo di riordino',1,1000000,true),obsoleto:ioNumber(i.obsoleto,'Giorni inattività/aging',28,730,true)};
    if(!IO_Z[p.servizio])throw Error('Livello di servizio ammesso: 90, 95, 98, 99%.');
    (W().inventoryOptimization=W().inventoryOptimization||{})[mat]=p;N().salva();
    return '<p>Parametri gestionali salvati. Nessun movimento, ordine o scrittura creati; la scorta minima tradizionale resta invariata.</p>';
  }
  var ioDays=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
  var ioValidDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  var ioSum=(xs,fn)=>xs.reduce((a,x)=>a+Number(fn?fn(x):x||0),0);
  function ioStats(xs){var mean=xs.length?ioSum(xs)/xs.length:0;return {media:mean,sigma:xs.length?Math.sqrt(ioSum(xs,x=>(x-mean)**2)/xs.length):0};}
  // Storni abbinati alle uscite dello stesso tipo/materiale/riferimento, a ritroso.
  // Un 651 è un reso reale, NON cancella il fabbisogno storico.
  function ioDemandHistory(data){
    var map=new Map(),righe=[],orphan=0,storni={'602':'601','262':'261','544':'543'};
    (S().movimenti||[]).map((x,j)=>({x,j})).filter(({x})=>ioValidDate(x.data)&&x.data<=data).sort((a,b)=>a.x.data.localeCompare(b.x.data)||a.j-b.j).forEach(({x})=>{
      if(!['601','261','543','602','262','544'].includes(x.tipo))return;
      var k=JSON.stringify([x.mat,String(x.rif||''),storni[x.tipo]||x.tipo]),l=map.get(k)||[];
      if(x.qta<0&&!storni[x.tipo]){var row={mat:x.mat,data:x.data,qta:-x.qta,tipo:x.tipo,rif:x.rif};l.push(row);map.set(k,l);righe.push(row);}
      if(x.qta>0&&storni[x.tipo]){var rest=x.qta;
        for(var j=l.length-1;j>=0&&rest>1e-9;j--){var d=Math.min(rest,l[j].qta);l[j].qta=r2(l[j].qta-d);rest=r2(rest-d);}
        if(rest>1e-9)orphan++;
      }
    });
    return {righe:righe.filter(x=>x.qta>1e-9),storniNonAbbinati:orphan};
  }
  function ioObserved(mat,p,data,hist){
    var first=S().avviato&&ioValidDate(S().avviato)?S().avviato:data,da=ctGiorno(data,-p.storico+1);if(da<first)da=first;
    var giorni=Math.max(1,ioDays(da,data)+1),demand=Array(giorni).fill(0),last=null;
    hist.filter(x=>x.mat===mat).forEach(x=>{if(!last||x.data>last)last=x.data;if(x.data>=da)demand[ioDays(da,x.data)]+=x.qta;});
    var st=ioStats(demand),weeks=[];for(var i=giorni-7;i>=0;i-=7)weeks.unshift(ioSum(demand.slice(i,i+7)));
    var w=ioStats(weeks),cv=weeks.length>=4&&w.media>0?w.sigma/w.media:null,qta=ioSum(demand),attivi=demand.filter(x=>x>0).length;
    return {da,giorni,qta:r2(qta),media:st.media,sigma:st.sigma,settimane:weeks.map(r2),cv,xyz:cv==null?'—':cv<=0.5?'X':cv<=1?'Y':'Z',ultimo:last,attivi,annuo:giorni>=28?r2(st.media*365):null,affidabile:giorni>=28&&attivi>=3};
  }
  // Lead time del completamento effettivo (101), non data promessa.
  // Se meno di tre ordini conclusi, si usa la stima configurata.
  function ioLead(mat,p,data){
    var s=S(),campioni=[];
    function append(o,ev){
      if(!ioValidDate(o.data)||o.data>data||!Number.isFinite(o.qta)||o.qta<=0)return;
      var sorted=ev.filter(x=>ioValidDate(x.data)&&x.data>=o.data&&x.data<=data&&x.qta>0).sort((a,b)=>a.data.localeCompare(b.data)),cum=0,done=null;
      for(var e of sorted){cum+=e.qta;if(cum+1e-9>=o.qta){done=e.data;break;}}
      if(done&&ioDays(done,data)<p.storico)campioni.push({rif:String(o.numero),giorni:Math.max(1,ioDays(o.data,done)),fine:done});
    }
    (s.acquisti||[]).filter(o=>o.materiale===mat&&(!o.rilascio||o.rilascio.stato==='rilasciato')&&o.entrato>=o.qta&&o.entrato>0).forEach(o=>append(o,(o.entrate||[]).filter(x=>!x.stornato)));
    (s.produzione||[]).filter(o=>o.materiale===mat).forEach(o=>append(o,(o.eventi||[]).filter(x=>x.tipo==='101'&&!x.stornato)));
    var st=ioStats(campioni.map(x=>x.giorni)),use=campioni.length>=3;return {media:use?st.media:p.lead,sigma:use?st.sigma:0,fonte:use?'misurato su ordini completati':'stima configurata (meno di 3 completamenti)',campioni,days:Math.max(1,Math.ceil(use?st.media:p.lead))};
  }
  function ioStock(mat,data,p,obs,traceLots,holds){
    var s=S(),qs=quanti(q=>q.mat===mat&&q.qta>0),ap=aperti(),usable=[],excluded=[],age=[],std=s.materiali[mat].std||0,fefo=window.QM4?.trFefo?.(mat)||false;
    var pendingBlock=new Set(ap.filter(t=>t.tipo==='BLOCCO').map(t=>t.quant));
    qs.forEach(q=>{
      var u=W().ubicazioni[q.ubic],lot=traceLots.get(JSON.stringify([mat,q.lotto])),exp=fefo?lot?.scadenza||'':null;
      var days=ioValidDate(q.data)?ioDays(q.data,data):null,reason='';
      if(!u||u.blocco)reason='ubicazione bloccata';
      else if(q.qmInEsame||q.reverseInEsame||pendingBlock.has(q.id)||q.ubic==='Q-ZONE')reason='qualità / quarantena';
      else if(!['001','002','100','916'].includes(u.tipo))reason='fuori stock utilizzabile W100';
      else if(u.tipo==='916'&&!(s.consegne||[]).some(c=>c.tipo==='LF'&&c.pgi===false&&String(c.numero)===String(q.rif)))reason='GI-ZONE senza consegna cliente aperta';
      else if(!traceOK(q,data,holds))reason=window.QM4.trBlocked(mat,q.lotto,data,holds);
      var r={qta:q.qta,lotto:q.lotto||'',ubic:q.ubic,udc:q.udc,ingresso:q.data,scadenza:exp,giorni:days};
      if(days!=null&&days>=p.obsoleto)age.push({...r,valore:r2(q.qta*std)});
      if(reason)excluded.push({...r,motivo:reason});
      else {
        // Riserva del trasferimento verso deposito: uscita già impegnata, non domanda cliente.
        var out=ctSum(ap.filter(t=>t.quant===q.id&&(t.tipo==='DEPOSITO'||t.tipo==='TRASF'&&['930','940','950','960'].includes(W().ubicazioni[t.a]?.tipo))),t=>t.qta);
        if(u.tipo==='916'&&trasferimenti().some(t=>t.numero===q.rif&&!t.partito))out=q.qta;
        out=Math.min(q.qta,out);
        if(out)excluded.push({...r,qta:out,motivo:'trasferimento impegnato'});
        if(q.qta>out)usable.push({...r,qta:r2(q.qta-out)});
      }
    });
    var q=ctSum(usable,x=>x.qta),aged=ctSum(age,x=>x.qta),noDemand=ioDays(S().avviato,data)+1>=p.obsoleto&&(!obs.ultimo||ioDays(obs.ultimo,data)>=p.obsoleto);
    return {giacenza:s.giacenze[mat]||0,capitale:r2((s.giacenze[mat]||0)*std),utilizzabile:q,coorti:usable,esclusi:excluded,eta:age,anziana:aged,valoreAnziana:r2(aged*std),obsolescenza:noDemand&&aged>0,valoreObsolescenza:noDemand?r2(aged*std):0,fefo};
  }
  function ioFlows(data,traceLots,holds){
    var s=S(),dem={},arr={},unc={},add=(target,m,x)=>{if(!s.materiali[m]||!(x.qta>1e-9))return;(target[m]=target[m]||[]).push(x);};
    function need(m,q,d,rif,fonte){add(dem,m,{qta:r2(q),data:ioValidDate(d)&&d>data?d:data,rif:String(rif),fonte,incerta:!ioValidDate(d)});}
    function supply(m,q,d,rif,fonte,motivo){
      if(!ioValidDate(d))motivo=motivo||'senza data';
      else if(d<data)motivo=motivo||'in ritardo (nuova data da confermare)';
      if(!motivo&&window.QM4?.trFefo?.(m))motivo='FEFO: scadenza del nuovo lotto da verificare';
      add(motivo?unc:arr,m,{qta:r2(q),data:d||'',rif:String(rif),fonte,motivo:motivo||''});
    }
    function ev(o,t,k){return ctSum((o.eventi||[]).filter(x=>x.tipo===t&&!x.stornato),x=>x[k]);}
    var deliveries=(s.consegne||[]).filter(c=>c.tipo==='LF'&&c.pgi===false);
    deliveries.forEach(c=>{var o=(s.ordini||[]).find(o=>String(o.numero)===String(c.ordine));need(c.materiale,c.qta,o?.consegnaRichiesta||c.data,c.numero,'LF aperta');});
    (s.ordini||[]).filter(o=>o.tipo==='OR'&&!o.rifiutato).forEach(o=>need(o.materiale,Math.max(0,o.qta-(o.consegnato||0)-ctSum(deliveries.filter(c=>String(c.ordine)===String(o.numero)),c=>c.qta)),o.consegnaRichiesta,o.numero,'OR residuo'+(o.credito?.stato==='B'?' (credito bloccato)':'')));
    var qm=s.qm?.operativi||{};
    (s.acquisti||[]).filter(o=>o.rilascio?.stato!=='rifiutato').forEach(o=>{
      var res=Math.max(0,o.qta-(o.entrato||0)-(window.QM4?.sqRiservato?.(String(o.numero))||0)),motivo=o.rilascio&&o.rilascio.stato!=='rilasciato'?'rilascio mancante':qm[o.materiale]?.origine==='01'?'atteso controllo QM':'';
      supply(o.materiale,res,o.consegna,o.numero,'ODA residuo',motivo);
      if(o.categoria==='L'&&o.componente)need(o.componente.mat,Math.max(0,o.componente.q*res-((o.inviato||0)-(o.consumato||0))),o.consegna,o.numero,'Componenti da inviare a terzista');
    });
    (s.produzione||[]).filter(o=>!o.teco&&!o.liquidazione).forEach(o=>{
      var res=Math.max(0,o.qta-ev(o,'101','qta')),mat=o.materiale,cp=o.componente||s.materiali[mat]?.comp||{mat:'FERRO',q:s.materiali[mat]?.ferro};
      if(res>0){supply(mat,res,o.fine,o.numero,'PP residuo (fine pianificata)',qm[mat]?.origine==='04'?'atteso controllo QM':'');
        if(cp.mat&&cp.q>0)need(cp.mat,Math.max(0,o.qta*cp.q-ev(o,'261','kg')),o.data,o.numero,'PP componenti residui');}
    });
    // Merce già ricevuta, con messa a posto esistente: ingresso stimato giorno successivo.
    quanti(q=>q.ubic==='GR-ZONE'&&q.qta>0).forEach(q=>{
      var put=aperti().find(t=>t.quant===q.id&&t.tipo==='PUTAWAY');
      if(!put||!W().ubicazioni[put.a]||W().ubicazioni[put.a].blocco||q.qmInEsame||!traceOK(q,data,holds))return add(unc,q.mat,{qta:q.qta,data:'',rif:q.udc,fonte:'GR-ZONE',motivo:'messa a posto / qualità da verificare'});
      var d=ctGiorno(data,1),piano=pianoCompito(put.numero);if(piano?.data&&piano.data>d)d=piano.data;
      // Scadenza è nota per uno stock già ricevuto, va portata nella coorte.
      var exp=window.QM4?.trFefo?.(q.mat)?traceLots.get(JSON.stringify([q.mat,q.lotto]))?.scadenza:'';
      if(exp&&exp<d)return add(unc,q.mat,{qta:q.qta,data:d,rif:q.udc,fonte:'GR-ZONE',motivo:'scade prima della messa a posto'});
      add(arr,q.mat,{qta:Math.min(q.qta,put.qta),data:d,rif:q.udc,fonte:'PUTAWAY stimato',scadenza:exp||''});
    });
    (s.wm?.trasferimenti||[]).filter(t=>t.a==='W100'&&t.partito&&!t.arrivato).forEach(t=>supply(t.mat,t.spedito,t.consegna,t.numero,'UB in viaggio','lotto e disponibilità all’arrivo da verificare'));
    return {dem,arr,unc};
  }
  // Confronto in giorni di calendario, previsione = massimo(domanda media, fabbisogno
  // documentato giornaliero). Arrivi e fabbisogni non ancora databili sono espliciti.
  // Le nuove proposte assumono esecuzione puntuale e merce conforme, NON sono MRP.
  function ioSim(row,params,policy){
    var p=row.policy,lead=row.lead.days,rate=row.obs.affidabile?row.obs.media*params.scenario:0,coh=row.stock.coorti.map(x=>({...x})),future=row.arrivi.map(x=>({...x,nuovo:false})),backlog=0,orders=[],line=[],stockVal=0,miss=0,total=0,expired=0,first=null;
    var firm={};row.domanda.forEach(x=>firm[x.data]=(firm[x.data]||0)+x.qta);
    function demand(d){return Math.max(d===params.data?0:rate,firm[d]||0);}
    function balance(){return ioSum(coh,x=>x.qta);}
    function roundOrder(n){return Math.ceil(Math.max(p.minimo,n)/p.multiplo-1e-10)*p.multiplo;}
    function remove(q){coh.sort((a,b)=>(a.scadenza||'9999-12-31').localeCompare(b.scadenza||'9999-12-31')||String(a.ingresso||'').localeCompare(String(b.ingresso||'')));
      var rest=q;coh.forEach(x=>{var n=Math.min(rest,x.qta);x.qta=r2(x.qta-n);rest=r2(rest-n);});return r2(rest);}
    for(var k=0;k<params.giorni;k++){
      var d=ctGiorno(params.data,k),scad=0;
      // I lotti sono ancora validi il giorno della scadenza.
      coh=coh.filter(x=>{if(x.scadenza&&x.scadenza<d){scad+=x.qta;return false;}return x.qta>1e-9;});expired+=scad;
      var today=future.filter(a=>a.data===d),receipts=ioSum(today,x=>x.qta);future=future.filter(a=>a.data!==d);
      today.forEach(x=>coh.push({qta:x.qta,ingresso:d,scadenza:x.scadenza||''}));
      backlog=remove(backlog);var dem=r2(demand(d)),missing=remove(dem);backlog=r2(backlog+missing);miss+=missing;total+=dem;
      if(backlog>1e-9&&!first)first=d;
      var on=balance(),arrivo=ctGiorno(d,lead),inbound=ioSum(future.filter(a=>a.data<=arrivo),x=>x.qta),pos=r2(on+inbound-backlog),order=0;
      var knownLead=0;for(var j=1;j<=lead;j++)knownLead+=demand(ctGiorno(d,j));
      // FEFO: anticipa la perdita delle sole unità che resterebbero inutilizzate alla
      // scadenza, non l'intero lotto (una parte può ancora coprire i fabbisogni).
      var scadenzeLead=0;
      if(policy.kind==='ottimizzata'&&coh.concat(future.filter(a=>a.data<=arrivo)).some(x=>x.scadenza&&x.scadenza<arrivo)){
        var shadow=coh.map(x=>({...x})),bq=backlog;
        for(var j=1;j<=lead;j++){
          var day=ctGiorno(d,j);shadow=shadow.filter(x=>{if(x.scadenza&&x.scadenza<day){scadenzeLead+=x.qta;return false;}return x.qta>1e-9;});
          future.filter(a=>a.data===day).forEach(x=>shadow.push({...x}));
          var demShadow=bq+r2(demand(day));
          shadow.sort((a,b)=>(a.scadenza||'9999-12-31').localeCompare(b.scadenza||'9999-12-31'));
          shadow.forEach(x=>{var n=Math.min(demShadow,x.qta);x.qta=r2(x.qta-n);demShadow=r2(demShadow-n);});bq=demShadow;
        }
      }
      var target=policy.kind==='ottimizzata'?Math.max(policy.rop,knownLead+(policy.ss||0))+scadenzeLead:policy.min;
      if(policy.kind!=='none'&&pos<target-1e-9){
        var need=Math.max(0,target-pos),raw=policy.kind==='ottimizzata'?Math.max(policy.lot||0,need):Math.max(need,policy.max-pos);
        if(raw>0){order=roundOrder(raw);var o={data:d,arrivo,qta:order};orders.push(o);future.push({data:arrivo,qta:order,nuovo:true});}
      }
      stockVal+=on*row.std;line.push({data:d,domanda:dem,domandaDocumentata:r2(firm[d]||0),ricevimenti:r2(receipts),scaduti:r2(scad),giacenza:r2(on),arretrato:backlog,nuovoArretrato:missing,proposta:order,posizione:pos});
    }
    var media=stockVal/params.giorni,costoScorta=media*p.mantenimento/100*params.giorni/365,costoOrdini=orders.length*p.costoOrdine;
    return {kind:policy.kind,righe:line,ordini:orders,primaCarenza:first,domanda:r2(total),ritardo:r2(miss),arretratoFinale:backlog,servizio:total?r2((total-miss)/total*100):null,stockFinale:r2(balance()),capitaleMedio:r2(media),costoScorta:r2(costoScorta),costoOrdini:r2(costoOrdini),costoTotale:r2(costoScorta+costoOrdini),scaduti:r2(expired),primaProposta:orders[0]||null};
  }
  function ioReport(i){
    richiesto();i=i||{};var data=oggi()>W().attivo?oggi():W().attivo;
    var params={data,giorni:ioNumber(i.giorni??60,'Orizzonte',1,180,true),scenario:ioNumber(i.scenario??100,'Domanda %',0,300,false)/100};
    var s=S(),hist=ioDemandHistory(data),trace=window.QM4?.trMonitor?.(data),tl=new Map((trace?.lotti||[]).map(l=>[JSON.stringify([l.mat,l.lotto]),l])),holds=window.QM4?.trHoldSet?.(),f=ioFlows(data,tl,holds);
    var rows=Object.keys(s.materiali).map(mat=>{
      var m=s.materiali[mat],std=Number(m.std)||0,p=ioPolicy(mat),obs=ioObserved(mat,p,data,hist.righe),lead=ioLead(mat,p,data),stock=ioStock(mat,data,p,obs,tl,holds);
      var d=obs.affidabile?obs.media*params.scenario:0,sigma=obs.sigma*params.scenario,ss=obs.affidabile?Math.ceil(IO_Z[p.servizio]*Math.sqrt(lead.media*sigma*sigma+d*d*lead.sigma*lead.sigma)):null;
      var rop=Math.ceil(d*lead.media+(ss||0)),ann=d*365,h=std*p.mantenimento/100,eoq=obs.affidabile&&ann>0&&h>0?Math.sqrt(2*ann*p.costoOrdine/h):null,lot=eoq==null?null:Math.ceil(Math.max(p.minimo,eoq)/p.multiplo)*p.multiplo;
      var r={mat,nome:m.nome,um:m.um,tipo:m.tipo,std,policy:p,obs,lead,stock,abc:'—',valoreAnn:obs.annuo==null?null:r2(obs.annuo*std),ss,rop,lot,eoq:eoq==null?null:r2(eoq),domanda:f.dem[mat]||[],arrivi:f.arr[mat]||[],incerti:f.unc[mat]||[],rda:(s.rda||[]).filter(x=>x.materiale===mat&&['da approvare','approvata'].includes(x.stato)).map(x=>({rif:x.numero,qta:x.qta,stato:x.stato})),attivo:!!p.attivo};
      var prev=(s.scorte||{})[mat],base=prev?{kind:'fissa',min:prev.min,max:prev.max??prev.min}:{kind:'none',min:0,max:0};
      r.base=ioSim(r,params,base);r.ott=ioSim(r,params,{kind:'ottimizzata',rop,ss,lot});
      r.rischio=r.base.primaCarenza;r.proposta=r.ott.primaProposta;r.eccedenza=lot==null?null:r2(Math.max(0,stock.utilizzabile-(rop+lot)));r.valoreEccedenza=r.eccedenza==null?null:r2(r.eccedenza*std);
      return r;
    });
    // ABC confrontabile: annualizzazione sul periodo osservato, classe determinata
    // dal cumulato PRIMA dell'articolo (quello che supera la soglia è ancora A/B).
    var rank=rows.filter(r=>r.valoreAnn>0).sort((a,b)=>b.valoreAnn-a.valoreAnn||a.mat.localeCompare(b.mat)),total=ioSum(rank,r=>r.valoreAnn),cum=0;
    rank.forEach(r=>{r.abc=cum/total<0.8?'A':cum/total<0.95?'B':'C';r.quota=r2(r.valoreAnn/total*100);cum+=r.valoreAnn;r.cumulato=r2(cum/total*100);});
    rows.forEach(r=>{if(r.obs.annuo!==null&&!r.obs.qta)r.abc='N';r.classe=r.abc+r.obs.xyz;});
    rows.sort((a,b)=>(b.valoreAnn||0)-(a.valoreAnn||0)||a.mat.localeCompare(b.mat));
    var totals={capitale:r2(ioSum(rows,r=>r.stock.capitale)),capitaleMedioBase:r2(ioSum(rows,r=>r.base.capitaleMedio)),capitaleMedioOtt:r2(ioSum(rows,r=>r.ott.capitaleMedio)),costoBase:r2(ioSum(rows,r=>r.base.costoTotale)),costoOtt:r2(ioSum(rows,r=>r.ott.costoTotale)),rischiBase:rows.filter(r=>r.base.primaCarenza).length,rischiOtt:rows.filter(r=>r.ott.primaCarenza).length,anziana:r2(ioSum(rows,r=>r.stock.valoreAnziana)),obsolescenza:r2(ioSum(rows,r=>r.stock.valoreObsolescenza))};
    return {params,rows,totals,storniNonAbbinati:hist.storniNonAbbinati};
  }
  // La simulazione non genera documenti. Su conferma esplicita solo una RDA
  // per un riordino suggerito oggi, ricalcolata sullo stato corrente.
  // Demand Planning / S&OP: monthly, unconstrained planning, not an execution transaction.
  // Historical demand = customer shipments 601 net of matched 602; returns do not cancel demand.
  var SOP_METHODS=['media','trend','stagionale'];
  function sopMonth(d,n){var t=new Date(d.slice(0,7)+'-01T00:00:00Z');t.setUTCMonth(t.getUTCMonth()+n);return t.toISOString().slice(0,10);}
  function sopForecast(xs,method,h){
    if(method==='firm')return 0;
    if(method==='stagionale')return xs[xs.length-12+(h-1)%12];
    if(method==='media')return ioSum(xs.slice(-3))/3;
    var n=xs.length,mx=(n-1)/2,my=ioSum(xs)/n,den=ioSum(xs.map((_,j)=>(j-mx)**2));
    var slope=den?ioSum(xs.map((y,j)=>(j-mx)*(y-my)))/den:0;
    return Math.max(0,my+slope*(n-1+h-mx));
  }
  function sopErrors(pairs){
    if(!pairs.length)return {n:0,mae:null,rmse:null,mape:null,wape:null,bias:null,biasPct:null,mapeN:0};
    var err=pairs.map(x=>x.forecast-x.actual),abs=ioSum(err,Math.abs),total=ioSum(pairs,x=>x.actual),nz=pairs.filter(x=>x.actual>0),n=pairs.length;
    return {n,mae:r2(abs/n),rmse:r2(Math.sqrt(ioSum(err,x=>x*x)/n)),mape:nz.length?r2(100*ioSum(nz,x=>Math.abs(x.forecast-x.actual)/x.actual)/nz.length):null,wape:total?r2(100*abs/total):null,bias:r2(ioSum(err)/n),biasPct:total?r2(100*ioSum(err)/total):null,mapeN:nz.length};
  }
  function sopModel(hist,requested){
    var xs=hist.map(x=>x.qta),n=xs.length,available=n>=6&&xs.some(x=>x>0)?SOP_METHODS.filter(m=>m!=='stagionale'||n>=24):[];
    // Same holdout origins for each candidate; only training months before the evaluated month.
    // Keep at least 3 training months for MA/trend and 12 for seasonal naive.
    var start=Math.max(n-6,available.includes('stagionale')?12:3),scores=available.map(method=>{
      var pairs=xs.slice(start).map((actual,j)=>({mese:hist[start+j].mese,actual,forecast:r2(sopForecast(xs.slice(0,start+j),method,1))}));
      return {method,...sopErrors(pairs),pairs};
    });
    var sorted=scores.slice().sort((a,b)=>(a.wape??a.mae)-(b.wape??b.mae)||a.mae-b.mae||SOP_METHODS.indexOf(a.method)-SOP_METHODS.indexOf(b.method));
    var method=requested==='auto'?(sorted[0]?.method||'firm'):available.includes(requested)?requested:'firm';
    return {history:hist,method,scores,metrics:scores.find(x=>x.method===method)||sopErrors([]),forecast:h=>r2(Math.max(0,sopForecast(xs,method,h)))};
  }
  function sopReport(i){
    i=i||{};
    var source=i.source??'demo',method=i.method??'auto';
    if(!['demo','erp'].includes(source)||!['auto',...SOP_METHODS].includes(method))throw Error('Scegli una fonte e un metodo validi.');
    if(source==='erp')richiesto(); // Solo i dati ERP effettivi richiedono W100 attivo.
    var p={source,method,growth:ioNumber(i.growth??100,'Domanda %',0,300,false),promo:ioNumber(i.promo??0,'Promozione %',0,200,false),promoMonth:ioNumber(i.promoMonth??3,'Mese promozione',1,12,true),hours:ioNumber(i.hours??8,'Ore per centro / giorno lavorativo',0,16,false),delay:ioNumber(i.delay??0,'Ritardo fornitore (giorni)',0,90,true)};
    var s=S(),demo=source==='demo',date=demo?'2027-01-01':(oggi()>W().attivo?oggi():W().attivo),first=sopMonth(date,0),hist=demo?{righe:[],storniNonAbbinati:0}:ioDemandHistory(date),months=Array.from({length:12},(_,j)=>{
      var start=j===0?date:sopMonth(first,j),end=ctGiorno(sopMonth(first,j+1),-1),work=0;
      for(var d=start;d<=end;d=ctGiorno(d,1)){var w=new Date(d+'T00:00:00Z').getUTCDay();if(w>0&&w<6)work++;}
      return {mese:sopMonth(first,j).slice(0,7),start,end,work,centri:{},rows:[]};
    }),warnings=[],trace=demo?null:window.QM4?.trMonitor?.(date),tl=new Map((trace?.lotti||[]).map(l=>[JSON.stringify([l.mat,l.lotto]),l])),holds=demo?null:window.QM4?.trHoldSet?.(),flows=demo?{dem:{},arr:{},unc:{}}:ioFlows(date,tl,holds);
    // Demo entirely separate from the learner's ERP documents, even the BOM and capacity.
    var materials=demo?{
      'TR-STD':{nome:'Transenna standard',tipo:'FERT',um:'pz',std:31.4,ferro:8,ore:{Taglio:.25,Piegatura:.2,Saldatura:.4},attrezzaggio:3},
      'TR-ALTA':{nome:'Transenna alta',tipo:'FERT',um:'pz',std:36.1,ferro:10,ore:{Taglio:.25,Piegatura:.2,Saldatura:.5},attrezzaggio:3},
      'TR-PED':{nome:'Transenna pedonale',tipo:'FERT',um:'pz',std:29.55,ferro:9,ore:{Taglio:.25,Piegatura:.2,Saldatura:.3},attrezzaggio:3},
      FERRO:{nome:'Tubo di ferro',tipo:'ROH',um:'kg',std:.95}
    }:s.materiali;
    var demoStocks={'TR-STD':160,'TR-ALTA':80,'TR-PED':100,FERRO:2800},demoBases={'TR-STD':420,'TR-ALTA':180,'TR-PED':150},season=[.65,.72,.95,1.15,1.34,1.45,1.5,.72,1.22,1.02,.82,.62];
    if(demo){flows.dem['TR-STD']=[{qta:180,data:date,fonte:'Ordine cliente demo',rif:'DEMO-SD'}];flows.arr.FERRO=[{qta:3000,data:'2027-01-15',fonte:'ODA residuo',rif:'DEMO-MM'}];}
    var codes=Object.keys(materials),models={},cohorts={},component={},incoming={},firm={},dependent={},backlog={},uncertain=[],order=[],visited=new Set(),visiting=new Set();
    function visit(mat){if(visited.has(mat))return;if(visiting.has(mat))throw Error('Distinta circolare: '+mat);visiting.add(mat);
      var m=materials[mat],cp=m.comp||(m.ferro?{mat:'FERRO',q:m.ferro}:null);
      if(cp&&(!materials[cp.mat]||!(Number(cp.q)>0)))throw Error('Distinta incompleta: '+mat);
      component[mat]=cp;if(cp)visit(cp.mat);visiting.delete(mat);visited.add(mat);order.unshift(mat);}
    codes.forEach(visit);
    codes.forEach(mat=>{
      var m=materials[mat],h=[];
      if(m.tipo==='FERT'||m.tipo==='HAWA'){
        if(demo){for(var j=0;j<36;j++){var dt=sopMonth(first,j-36);h.push({mese:dt.slice(0,7),qta:Math.round(demoBases[mat]*season[Number(dt.slice(5,7))-1]*(1+j*.009)+(j%5-2)*4)});}}
        else {var begin=ioValidDate(s.avviato)?sopMonth(s.avviato,s.avviato.endsWith('-01')?0:1):first;if(begin<sopMonth(first,-36))begin=sopMonth(first,-36);
          for(var d=begin;d<first;d=sopMonth(d,1))h.push({mese:d.slice(0,7),qta:r2(ioSum(hist.righe.filter(x=>x.tipo==='601'&&x.mat===mat&&x.data.slice(0,7)===d.slice(0,7)),x=>x.qta))});}
      }
      models[mat]=sopModel(h,method);
      if(!demo&&['FERT','HAWA'].includes(m.tipo)&&models[mat].method==='firm')warnings.push(mat+': previsione statistica non stimabile; integrare lo storico.');
      var obs=demo?{}:ioObserved(mat,ioPolicy(mat),date,hist.righe),stock=demo?{coorti:[{qta:demoStocks[mat]||0,scadenza:''}],fefo:false}:ioStock(mat,date,ioPolicy(mat),obs,tl,holds);
      cohorts[mat]=stock.coorti.map(x=>({...x}));backlog[mat]=0;dependent[mat]=0;firm[mat]=flows.dem[mat]||[];
      incoming[mat]=(flows.arr[mat]||[]).map(x=>({...x,data:x.fonte==='ODA residuo'?ctGiorno(x.data,p.delay):x.data}));
      (flows.unc[mat]||[]).forEach(x=>uncertain.push({mat,...x}));
      if(stock.fefo)warnings.push(mat+': nuove proposte richiedono lotti conformi e scadenza verificata; non sono disponibilità garantita.');
    });
    function center(bucket,k){return bucket.centri[k]||(bucket.centri[k]={centro:k,capacita:r2(bucket.work*p.hours),impegnate:0,proposte:0});}
    codes.forEach(mat=>Object.keys(materials[mat].ore||{}).forEach(k=>months.forEach(b=>center(b,k))));
    // Existing PP load is counted at planned completion month, even where an arrival is uncertain.
    if(!demo)(s.produzione||[]).filter(o=>!o.teco&&!o.liquidazione).forEach(o=>{
      var m=materials[o.materiale];if(!m)return;
      var ev=(o.eventi||[]).filter(x=>!x.stornato),sum=(t,k)=>ioSum(ev.filter(x=>x.tipo===t),x=>x[k]||0),res=Math.max(0,o.qta-sum('101','qta'));if(!res)return;
      var due=ioValidDate(o.fine)&&o.fine>=date?o.fine:date,b=months.find(x=>due>=x.start&&due<=x.end);if(!b)return;
      if(!ioValidDate(o.fine)||o.fine<date)warnings.push('PP '+o.numero+': fine mancante o scaduta, carico prudenzialmente nel primo mese.');
      var snap=o.piano?.par?.snapshot,cycle=snap?.ore||m.ore||{},ks=Object.keys(cycle),total=ioSum(ks,k=>Number(cycle[k])*o.qta),legacy=ioSum(ev.filter(x=>x.tipo==='CO11N'&&!x.fase&&!x.centro),x=>x.ore||0);
      if(!ks.length)warnings.push('PP '+o.numero+': ciclo assente, capacità non verificabile.');
      ks.forEach((k,j)=>{var actual=ioSum(ev.filter(x=>x.tipo==='CO11N'&&(x.fase||x.centro)===k),x=>x.ore||0),qphase=ioSum(ev.filter(x=>x.tipo==='CO11N'&&x.fase===k),x=>x.qta||0),
        h=Array.isArray(o.fasi)&&o.fasi.includes(k)?Number(cycle[k])*Math.max(0,o.qta-qphase):Number(cycle[k])*o.qta-actual-(total?legacy*Number(cycle[k])*o.qta/total:0);
        var c=center(b,k);c.impegnate=r2(c.impegnate+Math.max(0,h)+(j===0?Math.max(0,(m.attrezzaggio||0)-sum('CO11N','attrezzaggio')):0));});
    });
    months.forEach((b,j)=>{
      codes.forEach(mat=>dependent[mat]=0);
      order.forEach(mat=>{
        var m=materials[mat],model=models[mat],sales=firm[mat].filter(x=>x.data>=b.start&&x.data<=b.end&&(/LF aperta|OR residuo|Ordine cliente demo/.test(x.fonte))),other=firm[mat].filter(x=>x.data>=b.start&&x.data<=b.end&&!sales.includes(x));
        var firmSales=ioSum(sales,x=>x.qta),internal=ioSum(other,x=>x.qta),forecast=model.forecast(j+1);
        // Current incomplete month: subtract actual shipments already posted, not extrapolated daily.
        var shipped=demo||j!==0?0:ioSum(hist.righe.filter(x=>x.mat===mat&&x.tipo==='601'&&x.data>=first&&x.data<=date),x=>x.qta);
        var scenario=Math.max(0,Math.round(forecast*p.growth/100*(j+1===p.promoMonth?1+p.promo/100:1)-shipped));
        var commercial=Math.max(firmSales,scenario),dep=dependent[mat],demand=r2(commercial+internal+dep+backlog[mat]);
        var old=cohorts[mat],opening=ioSum(old,x=>x.qta),expired=ioSum(old.filter(x=>x.scadenza&&x.scadenza<b.end),x=>x.qta);
        var receipts=incoming[mat].filter(x=>x.data>=b.start&&x.data<=b.end),valid=receipts.filter(x=>!x.scadenza||x.scadenza>=b.end);
        expired+=ioSum(receipts.filter(x=>!valid.includes(x)),x=>x.qta);var arr=ioSum(receipts,x=>x.qta);
        var usable=old.filter(x=>!x.scadenza||x.scadenza>=b.end).concat(valid),available=ioSum(usable,x=>x.qta),target=demo?0:Math.max(0,Number(s.scorte?.[mat]?.min)||0),net=Math.max(0,r2(demand+target-available));
        var produce=['FERT','HALB'].includes(m.tipo),buy=['ROH','HAWA'].includes(m.tipo),qty=net?(produce?Math.ceil(net):buy?Math.ceil(net*100)/100:0):0;
        var lead=demo?7:ioPolicy(mat).lead,release=buy&&qty>0?ctGiorno(b.start,-lead):null,late=!!release&&release<date;
        if(qty&&produce){var cp=component[mat];if(cp)dependent[cp.mat]=r2(dependent[cp.mat]+qty*cp.q);else warnings.push(mat+': distinta mancante.');
          var cycle=m.ore||{},ks=Object.keys(cycle);if(!ks.length)warnings.push(mat+': ciclo mancante.');
          ks.forEach((k,z)=>{var c=center(b,k);c.proposte=r2(c.proposte+qty*cycle[k]+(z===0?m.attrezzaggio||0:0));});}
        // Proposals are assumed executed for supply balance only, never firm receipts.
        if(qty)usable.push({qta:qty,scadenza:''});
        usable.sort((a,b)=>(a.scadenza||'9999-12-31').localeCompare(b.scadenza||'9999-12-31'));
        var left=demand;usable.forEach(x=>{var used=Math.min(left,x.qta);left=r2(left-used);x.qta=r2(x.qta-used);});cohorts[mat]=usable.filter(x=>x.qta>0);
        backlog[mat]=Math.max(0,left);var closing=r2(ioSum(cohorts[mat],x=>x.qta));
        b.rows.push({mat,um:m.um,forecast,shipped,scenario,firm:firmSales,commercial,internal,dependent:dep,demand,opening:r2(opening),arr:r2(arr),expired:r2(expired),target,produce:produce?qty:0,buy:buy?qty:0,release,late,closing,backlog:backlog[mat],uncovered:r2(Math.max(0,demand-available)),value:r2(closing*(m.std||0)),buyValue:r2((buy?qty:0)*(m.std||0))});
      });
      Object.values(b.centri).forEach(c=>{c.load=r2(c.impegnate+c.proposte);c.over=r2(Math.max(0,c.load-c.capacita));c.util=c.capacita?r2(c.load/c.capacita*100):null;});
    });
    var totals={buyValue:r2(ioSum(months,b=>ioSum(b.rows,x=>x.buyValue))),overHours:r2(ioSum(months,b=>ioSum(Object.values(b.centri),x=>x.over))),late:ioSum(months,b=>b.rows.filter(x=>x.late).length),overMonths:months.filter(b=>Object.values(b.centri).some(c=>c.over>0)).length,stockValue:ioSum(months.at(-1).rows,x=>x.value)};
    return {params:p,date,months,models:Object.fromEntries(codes.map(mat=>{var {forecast,...model}=models[mat];return [mat,model];})),materials:codes.map(mat=>({mat,nome:materials[mat].nome,um:materials[mat].um,tipo:materials[mat].tipo})),totals,uncertain,warnings:[...new Set(warnings)],storniNonAbbinati:hist.storniNonAbbinati};
  }
  // Un unico archivio della missione: compatibile con i risultati già salvati in wm.
  // Non inizializzare il WMS (né cambiare ordini/giacenze) per il solo laboratorio demo.
  function sopHolder(){return attivo()?W():S();}
  function sopMission(){return sopHolder().sopMission||null;}
  function sopSave(value){
    var holder=sopHolder(),old=holder.sopMission;
    if(value)holder.sopMission=value;else delete holder.sopMission;
    try{N().salva();}catch(err){if(old)holder.sopMission=old;else delete holder.sopMission;throw err;}
  }
  function sopDraft(params,mat){
    var r=sopReport(params);
    if(!r.materials.some(x=>x.mat===mat&&['FERT','HAWA'].includes(x.tipo)))throw Error('Scegli un prodotto finito o commerciale.');
    var old=sopMission()||{attempts:0};
    sopSave({...old,draft:{params:r.params,mat}});return r;
  }
  function sopCheck(i,params,mat){
    var report=sopReport(params),m=report.materials.find(x=>x.mat===mat);if(!m||m.tipo!=='FERT'&&m.tipo!=='HAWA')throw Error('Scegli un prodotto finito o commerciale.');
    var rows=report.months.map(b=>b.rows.find(x=>x.mat===mat)),q=ioSum(rows,x=>x.commercial),over=report.totals.overMonths,decision=String(i.decision||''),note=String(i.note||'').trim();
    if(!['rivedi','valida'].includes(decision)||note.length<20||note.length>1000)throw Error('Scegli la decisione e motiva il compromesso (20–1000 caratteri).');
    var qty=ioNumber(i.qty,'Domanda commerciale annua',0,100000000,false),months=ioNumber(i.over,'Mesi sovraccarichi',0,12,true);
    var checks=[Math.abs(qty-q)<.01,months===over,decision===((over||report.totals.late||report.uncertain.length||report.warnings.length||report.months.some(b=>b.rows.some(r=>r.backlog>0)))?'rivedi':'valida')];
    var result={date:report.date,params:report.params,mat,qty,over:months,decision,note,expected:{qty:q,over},checks,score:Math.round(checks.filter(Boolean).length*100/3),totals:report.totals,method:report.models[mat].method,wape:report.models[mat].metrics.wape,bias:report.models[mat].metrics.bias};
    var old=sopMission();sopSave({attempts:(old?.attempts||0)+1,last:result,draft:{params:report.params,mat}});return result;
  }
  function sopReset(){if(sopMission())sopSave(null);return 'Risultati S&OP azzerati; documenti e avanzamento ERP conservati.';}
  function ioCreateRda(i){
    richiesto();if(i.conferma!=='si')throw Error('Conferma espressamente la creazione della richiesta d’acquisto.');
    var r=ioReport({giorni:i.giorni??60,scenario:i.scenario??100}).rows.find(r=>r.mat===i.materiale);
    if(!r||!['ROH','HAWA'].includes(r.tipo))throw Error('Materiale non acquistabile: per prodotti usa la pianificazione PP.');
    if(r.rda.length)throw Error('RDA già aperta per questo materiale: verifica il documento prima di crearne un altro.');
    var o=r.proposta,d=oggi()>W().attivo?oggi():W().attivo;
    if(!r.attivo||!o||o.data!==d||o.qta!==Number(i.qta)||String(i.arrivo)!==o.arrivo)throw Error('Proposta modificata, futura o non attiva: ricalcola e conferma.');
    if(Number(i.scenario??100)!==100)throw Error('La RDA reale del simulatore si crea solo dallo scenario domanda 100%.');
    return window.MM4.richiesta({materiale:r.mat,qta:o.qta,data:d,consegna:o.arrivo,richiedente:'Inventory Planner',motivo:'Inventory Optimization · riordino proposto, previa approvazione'});
  }
  // «Scorta minima e riordino» (negli ERP enterprise: punto di riordino, pianificazione VB in MD04): parametro per materiale e proposta di riordino
  function scorte() {
    var s = S(), sc = s.scorte || {}, PP = window.PP4;
    return Object.keys(s.materiali).map(function (m) {
      var mm = s.materiali[m], g = r2(s.giacenze[m] || 0), b = bloccato(m), fs = fuoriSede(m), lib = r2(g - b - fs);
      var acq = r2((s.acquisti || []).filter(function (o) { return o.materiale === m && !(o.rilascio && o.rilascio.stato === 'rifiutato'); }).reduce(function (t, o) { return t + Math.max(0, o.qta - (o.entrato || 0)); }, 0));
      var prod = r2((s.produzione || []).filter(function (o) { return o.materiale === m && !o.teco && !o.liquidazione; }).reduce(function (t, o) { return t + Math.max(0, o.qta - (PP ? PP.somma(o, '101', 'qta') : 0)); }, 0));
      var arrivo = r2(acq + prod), disp = r2(lib + arrivo), x = sc[m] || null, min = x ? x.min : null, max = x ? x.max : null;
      var stato = !x ? 'nessuno' : disp < min - 1e-9 ? 'riordina' : lib < min - 1e-9 ? 'in arrivo' : 'ok';
      return {mat: m, nome: mm.nome, um: mm.um, tipo: mm.tipo, giacenza: g, bloccata: b, fuori: fs, libera: lib, acquisti: acq, produzione: prod, arrivo: arrivo, disponibile: disp,
        min: min, max: max, stato: stato, proposta: stato === 'riordina' ? r2((max != null ? max : min) - disp) : 0, azione: mm.tipo === 'ROH' ? 'acquisto' : 'produzione'};
    });
  }
  var sottoScorta = function () { return scorte().filter(function (x) { return x.stato === 'riordina'; }); };
  function impostaScorta(i) {
    var n = N(), s = S(), mat = String(i.materiale || '').trim(); n.materiale(mat);
    var min = L.num(i.minimo, 'Scorta minima', 0), max = i.massimo == null || String(i.massimo).trim() === '' ? null : L.num(i.massimo, 'Scorta massima', 0);
    if (max != null && max < min) throw Error('La scorta massima (' + L.n0(max) + ') non può essere più bassa della minima (' + L.n0(min) + ').');
    if (!s.scorte) s.scorte = {};
    if (min === 0 && max == null) delete s.scorte[mat]; else s.scorte[mat] = {min: min, max: max};
    n.salva();
    var x = scorte().find(function (y) { return y.mat === mat; }), um = s.materiali[mat].um;
    if (!s.scorte[mat]) return '<p class="lab-nota">Scorta minima di ' + mat + ' tolta: il materiale non è più controllato.</p>';
    return '<p class="lab-nota">Scorta minima di <b>' + mat + '</b>: ' + L.n0(min) + ' ' + um + (max != null ? ', massima ' + L.n0(max) + ' ' + um : '') + '. Oggi: libera ' + L.n0(x.libera) + ' + in arrivo ' + L.n0(x.arrivo) + ' = ' + L.n0(x.disponibile) + ' ' + um + ' → ' +
      (x.stato === 'riordina' ? '<b>SOTTO SCORTA: proposta di riordino ' + L.n0(x.proposta) + ' ' + um + '</b>.' : x.stato === 'in arrivo' ? 'sotto il minimo a scaffale, ma il riordino è già in arrivo.' : 'sopra il minimo, nessun riordino.') + ' Nessun movimento e nessuna scrittura.</p>';
  }
  // ── trasferimento tra depositi (ordine di trasferimento UB, in due passi come nei grandi ERP: uscita 351 → merce in viaggio → entrata 101) ──
  // W100 → D200: prelievo FIFO con la pistola verso GI-ZONE, poi uscita 351 sul camion (IN-VIAGGIO), poi entrata 101 al deposito.
  // D200 → W100: il deposito non ha ubicazioni: uscita 351 diretta, poi entrata 101 in GR-ZONE con la messa a posto.
  // La merce resta nostra e nella stessa contabilità: nessuna scrittura; cambia solo DOVE si trova. Una differenza all'arrivo va nella 999.
  var DEPOSITI = {W100: 'Magazzino principale W100', D200: 'Deposito esterno D200 (filiale)'};
  var assicuraDep = function () { var w = W(); if (!w.ubicazioni['IN-VIAGGIO']) w.ubicazioni['IN-VIAGGIO'] = {tipo: '930', cap: 0, blocco: ''}; if (!w.ubicazioni.D200) w.ubicazioni.D200 = {tipo: '940', cap: 0, blocco: ''}; if (!w.trasferimenti) w.trasferimenti = []; return w.trasferimenti; };
  var trasferimenti = function () { return (W() && W().trasferimenti) || []; };
  var trasfDi = function (n) { var t = trasferimenti().find(function (x) { return x.numero === String(n || '').trim(); }); if (!t) throw Error('Trasferimento ' + (n || '') + ' inesistente.'); return t; };
  var registraDep = function (mat, data, tipo, rif) { S().movimenti.push({data: data, mat: mat, qta: 0, tipo: tipo, rif: rif, lotti: []}); };
  function statoTrasf(t) {
    if (t.arrivato) return {codice: 'arrivato', testo: 'arrivato il ' + L.fd(t.arrivato)};
    if (t.partito) return {codice: 'viaggio', testo: 'IN VIAGGIO dal ' + L.fd(t.partito) + ': non è né qua né là'};
    if (t.da === 'D200') return {codice: 'pronto', testo: 'pronto da spedire dal deposito'};
    var c = W().compiti.filter(function (x) { return x.trasf === t.numero && x.stato !== 'annullato'; });
    return c.length && c.every(function (x) { return x.stato === 'confermato'; }) ? {codice: 'pronto', testo: 'prelevato: in banchina, pronto da spedire'} : {codice: 'prelievo', testo: 'da prelevare con la pistola RF'};
  }
  function creaTrasferimento(i) {
    richiesto(); var n = N(), data = n.data(i.data), lista = assicuraDep(), mat = String(i.materiale || '').trim(); n.materiale(mat);
    var da = String(i.da || 'W100') === 'D200' ? 'D200' : 'W100', a = da === 'W100' ? 'D200' : 'W100';
    var qta = L.num(i.qta, 'Quantità da trasferire', 0.001), cons = i.consegna ? n.data(i.consegna) : '';
    if (cons && cons < data) throw Error('L’arrivo previsto non può precedere la data del trasferimento.');
    var t = {numero: 'UB' + String(lista.length + 1).padStart(3, '0'), data: data, da: da, a: a, mat: mat, qta: r2(qta), consegna: cons, partito: '', arrivato: '', ricevuto: null, diff: 0};
    if (da === 'W100') {
      var f = fifo(mat, qta, ['001', '002'],q=>q.data<=data,null,data);
      if (f.mancante > 1e-9) throw Error('A scaffale mancano ' + L.n0(f.mancante) + ' ' + mat + ' liberi da prelevare per il deposito.');
      lista.push(t);
      var c = f.righe.map(function (x) { return compito({tipo: 'DEPOSITO', mat: mat, qta: x.qta, quant: x.q.id, udc: x.q.udc, da: x.q.ubic, a: 'GI-ZONE', creato: data, rif: t.numero, trasf: t.numero}); });
      n.salva();
      return '<p class="lab-nota">Trasferimento <b>' + t.numero + '</b> (ordine di trasferimento UB): ' + L.n0(qta) + ' ' + mat + ' da W100 al deposito D200. ' + (c.length === 1 ? 'Creato 1 compito' : 'Creati ' + c.length + ' compiti') + ' di prelievo (FIFO) verso la banchina GI-ZONE: ' + c.map(function (x) { return x.numero + ' da ' + x.da; }).join(' · ') + '. Confermali con la pistola RF, poi registra l’uscita 351. Nessuna scrittura.</p>';
    }
    var disp = r2(inUbic('D200').filter(function (q) { return q.mat === mat; }).reduce(function (s0, q) { return s0 + q.qta; }, 0));
    if (disp + 1e-9 < qta) throw Error('Nel deposito D200 ci sono solo ' + L.n0(disp) + ' ' + mat + '.');
    lista.push(t); n.salva();
    return '<p class="lab-nota">Trasferimento <b>' + t.numero + '</b>: ' + L.n0(qta) + ' ' + mat + ' dal deposito D200 al magazzino W100. Il deposito non ha ubicazioni: registra subito l’uscita 351. Nessuna scrittura.</p>';
  }
  function spedisciTrasferimento(i) {
    richiesto(); var n = N(), t = trasfDi(i.trasferimento), data = n.data(i.data || t.data), st = statoTrasf(t);
    if (t.partito) throw Error('Il trasferimento ' + t.numero + ' è già partito il ' + L.fd(t.partito) + '.');
    if (data < t.data) throw Error('L’uscita non può precedere il trasferimento (' + L.fd(t.data) + ').');
    if (st.codice !== 'pronto') throw Error('Prima conferma con la pistola RF tutti i compiti di prelievo del trasferimento ' + t.numero + '.');
    var origine = t.da === 'W100' ? quanti(function (q) { return q.ubic === 'GI-ZONE' && q.rif === t.numero && q.qta > 0; }) : inUbic('D200').filter(function (q) { return q.mat === t.mat && q.qta > 0; });
    var primaOrigine=origine.length;if(t.da==='W100')origine.forEach(q=>traceCheck(q,data));else origine=origine.filter(q=>traceOK(q,data)).sort((a,b)=>traceSort(a,b)||a.data.localeCompare(b.data));
    if(origine.length<primaOrigine&&origine.reduce((a,q)=>a+q.qta,0)+1e-9<t.qta)throw Error('Tracciabilità: trasferimento con lotti non utilizzabili.');
    var resto = t.qta, tot = 0;
    origine.forEach(function (q) { if (resto <= 1e-9) return; var x = Math.min(q.qta, resto); q.qta = r2(q.qta - x); resto = r2(resto - x); tot = r2(tot + x); var z=nuovoQuant('IN-VIAGGIO', t.mat, x, q.udc, q.data, t.numero);if(q.lotto)z.lotto=q.lotto; });
    if (tot < 1e-9) throw Error('Non c’è merce del trasferimento ' + t.numero + ' da caricare.');
    t.spedito = tot; t.partito = data; registraDep(t.mat, data, '351', t.numero); n.salva();
    return '<p class="lab-nota">🚚 Uscita <b>351</b> del trasferimento ' + t.numero + ': ' + L.n0(tot) + ' ' + t.mat + ' sono sul camion verso ' + DEPOSITI[t.a] + '. Ora la merce <b>non è né qua né là</b>: non si può vendere da W100 e non è ancora nel deposito, ma è nostra e resta nel magazzino contabile (stock in transito). Nessuna scrittura.</p>';
  }
  function riceviTrasferimento(i) {
    richiesto(); var n = N(), t = trasfDi(i.trasferimento), data = n.data(i.data || t.partito);
    if (!t.partito) throw Error('Il trasferimento ' + t.numero + ' non è ancora partito: prima l’uscita 351.');
    if (t.arrivato) throw Error('Il trasferimento ' + t.numero + ' è già arrivato.');
    if (data < t.partito) throw Error('L’arrivo non può precedere la partenza (' + L.fd(t.partito) + ').');
    var rec = i.qta == null || String(i.qta).trim() === '' ? t.spedito : L.num(i.qta, 'Quantità ricevuta', 0);
    if (rec > t.spedito + 1e-9) throw Error('Non si riceve più di quanto è partito (' + L.n0(t.spedito) + ').');
    var viaggio = quanti(function (q) { return q.ubic === 'IN-VIAGGIO' && q.rif === t.numero && q.qta > 0; }), resto = rec, out = [];
    viaggio.forEach(function (q) {
      var x = Math.min(q.qta, resto); resto = r2(resto - x);
      if (x > 1e-9) { if (t.a === 'D200') {var z=nuovoQuant('D200', t.mat, x, q.udc, q.data, t.numero);if(q.lotto)z.lotto=q.lotto;} else out = out.concat(entrata(t.mat, x, data, t.numero, 'rientro dal deposito D200',q.lotto)); }
      q.qta = r2(q.qta - x);
    });
    var diff = r2(t.spedito - rec);
    if (diff > 1e-9) { viaggio.forEach(function (q) { q.qta = 0; }); nuovoQuant('DIFF', t.mat, diff, '', data, 'differenza trasferimento ' + t.numero); }
    t.arrivato = data; t.ricevuto = rec; t.diff = diff; registraDep(t.mat, data, '101 deposito', t.numero); n.salva();
    return '<p class="lab-nota">✅ Entrata <b>101</b> al ' + DEPOSITI[t.a] + ': ' + L.n0(rec) + ' ' + t.mat + ' arrivati, il viaggio è chiuso.' +
      (t.a === 'W100' ? ' La merce è in ricevimento GR-ZONE: ' + out.length + ' compiti di messa a posto da confermare con la pistola.' : ' Ora è nel deposito: non si preleva da W100.') +
      (diff ? ' <b>Mancano ' + L.n0(diff) + ' ' + t.mat + '</b>: vanno nella zona differenze 999 e si registrano con l’inventario (LI21).' : '') + ' Nessuna scrittura.</p>';
  }
  var fuoriSede = function (mat) { var w = W(); if (!w || !w.quant) return 0; return r2(quanti(function (q) { return q.mat === mat && (q.ubic === 'IN-VIAGGIO' || q.ubic === 'D200' || q.ubic === 'P1100' || /^TERZI-/.test(q.ubic)); }).reduce(function (s0, q) { return s0 + q.qta; }, 0)); };
  var inArrivoW100 = function (mat) { return trasferimenti().filter(function (t) { return t.a === 'W100' && t.mat === mat && t.partito && !t.arrivato; }).map(function (t) { return {data: t.consegna || t.partito, qta: t.spedito, fonte: 'trasferimento ' + t.numero + ' dal deposito D200'}; }); };
  function perLuogo() {
    return Object.keys(S().materiali).map(function (m) {
      var somma = function (f) { return r2(quanti(function (q) { return q.mat === m && f(q.ubic); }).reduce(function (s0, q) { return s0 + q.qta; }, 0)); };
      var viaggio = somma(function (u) { return u === 'IN-VIAGGIO'; }), dep = somma(function (u) { return u === 'D200'; });
      return {mat: m, um: S().materiali[m].um, w100: r2(somma(function () { return true; }) - viaggio - dep), viaggio: viaggio, d200: dep, contabile: r2(S().giacenze[m] || 0)};
    });
  }
  var SOP_PRO_METHODS=['auto','media3','esponenziale','trend','stagionale'];
  function sopProMonth(d,n){var t=new Date(d.slice(0,7)+'-01T00:00:00Z');t.setUTCMonth(t.getUTCMonth()+n);return t.toISOString().slice(0,7);}
  function sopProEnd(m){return ctGiorno(sopProMonth(m,1)+'-01',-1);}
  function sopProParams(i){
    richiesto();i=i||{};var data=oggi()>W().attivo?oggi():W().attivo,metodo=i.metodo||'auto';
    if(!SOP_PRO_METHODS.includes(metodo))throw Error('Metodo previsionale non valido.');
    var prodotto=String(i.prodotto||''),promoMese=String(i.promoMese||''),mesi=ioNumber(i.mesi??6,'Mesi completi futuri',1,12,true);
    if(prodotto&&!['FERT','HAWA'].includes(S().materiali[prodotto]?.tipo))throw Error('La promozione richiede un articolo vendibile.');
    if(promoMese&&(!/^\d{4}-\d{2}$/.test(promoMese)||!ioValidDate(promoMese+'-01')||promoMese<data.slice(0,7)||promoMese>sopProMonth(data,mesi)))throw Error('Mese promozione fuori orizzonte.');
    var centro=String(i.centro||''),centri=[...new Set(Object.values(S().materiali).flatMap(m=>Object.keys(m.ore||{})))];
    if(centro&&!centri.includes(centro))throw Error('Centro produttivo non valido.');
    if(i.sabato!=null&&!['si','no'].includes(i.sabato)||i.acquisti!=null&&!['si','no'].includes(i.acquisti))throw Error('Scegli sì o no per calendario e acquisti simulati.');
    return {data,mesi,metodo,scenario:ioNumber(i.scenario??100,'Scenario domanda %',0,300,false),alpha:ioNumber(i.alpha??0.3,'Alpha',0.05,1,false),prodotto,promoMese,promo:ioNumber(i.promo??100,'Promozione %',0,300,false),ore:ioNumber(i.ore??8,'Ore/giorno per centro',1,24,false),eff:ioNumber(i.eff??85,'Efficienza %',1,100,false),centro,extra:ioNumber(i.extra??0,'Ore aggiuntive per centro',0,16,false),sabato:i.sabato==='si'?'si':'no',acquisti:i.acquisti==='no'?'no':'si'};
  }
  function sopProHistory(data,mat,hist){
    var first=S().avviato;if(!ioValidDate(first))return [];
    var from=first.endsWith('-01')?first.slice(0,7):sopProMonth(first,1),last=sopProMonth(data,-1),lim=sopProMonth(data,-48);if(from<lim)from=lim;
    var vals={};hist.filter(x=>x.mat===mat&&x.tipo==='601').forEach(x=>vals[x.data.slice(0,7)]=(vals[x.data.slice(0,7)]||0)+x.qta);
    var out=[];for(var m=from;m<=last;m=sopProMonth(m,1))out.push({mese:m,qta:r2(vals[m]||0)});
    return out;
  }
  // Nessun fitting sul mese di verifica. Stagionale moltiplicativo su 2 cicli annuali.
  function sopProForecast(hist,metodo,step,alpha){
    var n=hist.length,vals=hist.map(x=>x.qta);if(n<3||!vals.some(x=>x>0))return null;
    if(metodo==='media3')return ioStats(vals.slice(-3)).media;
    if(metodo==='esponenziale'){var level=vals[0];vals.slice(1).forEach(y=>level=alpha*y+(1-alpha)*level);return level;}
    if(metodo==='trend'){
      if(n<6)return null;var y=vals.slice(-6),mu=ioStats(y).media,xm=2.5;
      var slope=ioSum(y.map((v,j)=>(j-xm)*(v-mu)))/ioSum(y.map((v,j)=>(j-xm)**2));
      return Math.max(0,mu+slope*(5+step-xm));
    }
    if(metodo==='stagionale'){
      if(n<24)return null;var base=hist.slice(-24),mean=ioStats(base.map(x=>x.qta)).media;if(mean<=0)return null;
      var target=sopProMonth(hist[n-1].mese,step).slice(5),factor=ioStats(base.filter(x=>x.mese.slice(5)===target).map(x=>x.qta)).media/mean;
      return ioStats(vals.slice(-12)).media*factor;
    }
    return null;
  }
  function sopProMetrics(rows){
    var n=rows.length;if(!n)return {n:0,mae:null,rmse:null,wape:null,mape:null,bias:null};
    var absolute=ioSum(rows,x=>Math.abs(x.forecast-x.actual)),actual=ioSum(rows,x=>x.actual),nz=rows.filter(x=>x.actual>0),signed=ioSum(rows,x=>x.forecast-x.actual);
    return {n,mae:r2(absolute/n),rmse:r2(Math.sqrt(ioSum(rows,x=>(x.forecast-x.actual)**2)/n)),wape:actual?r2(absolute/actual*100):null,mape:nz.length?r2(ioSum(nz,x=>Math.abs(x.forecast-x.actual)/x.actual)/nz.length*100):null,bias:r2(signed/n),biasPct:actual?r2(signed/actual*100):null};
  }
  function sopProModel(hist,p){
    var aliases=['media3','esponenziale','trend','stagionale'],n=hist.length,available=aliases.filter(k=>sopProForecast(hist,k,1,p.alpha)!=null);
    // Stesso insieme di mesi di validazione per i modelli in gara.
    // Una stagionalità con soli 24 mesi è disponibile manualmente ma non ha ancora
    // un backtest con training di 24 mesi, perciò non gareggia in auto.
    var compare=available.filter(k=>n>=(k==='stagionale'?27:k==='trend'?9:6));
    var start=Math.max(n-6,...compare.map(k=>k==='stagionale'?24:k==='trend'?6:3)),tests={};
    aliases.forEach(k=>{
      var rows=[];
      for(var j=Math.max(n-6,compare.includes(k)?start:k==='stagionale'?24:k==='trend'?6:3);j<n;j++){
        var pred=sopProForecast(hist.slice(0,j),k,1,p.alpha);if(pred!=null)rows.push({mese:hist[j].mese,forecast:r2(pred),actual:hist[j].qta});
      }
      tests[k]={...sopProMetrics(rows),righe:rows,comparabile:compare.includes(k)&&rows.length>=3};
    });
    // Scarta le origini non condivise prima di confrontare gli errori.
    var shared=compare.length?tests[compare[0]].righe.map(r=>r.mese).filter(m=>compare.every(k=>tests[k].righe.some(r=>r.mese===m))):[];
    compare.forEach(k=>{var rows=tests[k].righe.filter(r=>shared.includes(r.mese));tests[k]={...sopProMetrics(rows),righe:rows,comparabile:rows.length>=3};});
    var valid=compare.filter(k=>tests[k].comparabile).sort((a,b)=>(tests[a].wape??tests[a].mae)-(tests[b].wape??tests[b].mae)||aliases.indexOf(a)-aliases.indexOf(b));
    var scelto=p.metodo==='auto'?(valid[0]||available[0]||null):available.includes(p.metodo)?p.metodo:available[0]||null;
    return {scelto,richiesto:p.metodo,nota:!scelto?'Storico insufficiente (3 mesi completi con almeno una vendita)':p.metodo!=='auto'&&scelto!==p.metodo?'Metodo richiesto non stimabile; fallback '+scelto:p.metodo==='auto'&&!valid.length?'Storico limitato: metodo base, backtest comparabile insufficiente':'',tests,candidati:valid};
  }
  function sopProPeriods(p){
    return Array.from({length:p.mesi+1},(_,j)=>{var mese=sopProMonth(p.data,j),da=j===0?p.data:mese+'-01',a=sopProEnd(mese),giorni=ioDays(da,a)+1,lavorativi=0;
      for(var d=da;d<=a;d=ctGiorno(d,1)){var dow=new Date(d+'T00:00:00Z').getUTCDay();if(dow!==0&&(dow!==6||p.sabato==='si'))lavorativi++;}
      return {mese,da,a,giorni,lavorativi,parziale:j===0,righe:{},centri:{},acquisti:[],produzione:[],avvisi:[]};});
  }
  // Anagrafica distinta: lo stesso componente singolo usato da PP/MM, eventuale
  // semilavorato espanso ricorsivamente. Niente BOM artificiale se non documentata.
  function sopProBom(mat){var m=S().materiali[mat]||{},c=m.comp||(m.ferro>0?{mat:'FERRO',q:m.ferro}:null);return c&&S().materiali[c.mat]&&Number(c.q)>0?{mat:c.mat,q:Number(c.q)}:null;}
  function sopProRouting(mat,o){var m=S().materiali[mat]||{},snap=o?.piano?.par?.snapshot,ore=snap?.ore||m.ore||{},ks=Object.keys(ore);if(o?.fasi?.length&&o.fasi.every(c=>ks.includes(c)))ks=o.fasi.slice();return ks.length&&ks.every(c=>Number.isFinite(Number(ore[c]))&&ore[c]>0)?{ore,ks,setup:Math.max(0,Number(snap?.attrezzaggio??m.attrezzaggio)||0),centroSet:snap?.centroSet||ks[0]}:null;}
  function sopProReport(i){
    var p=sopProParams(i),s=S(),histDoc=ioDemandHistory(p.data),hist=histDoc.righe,periods=sopProPeriods(p),mats=Object.keys(s.materiali).sort(),sales=mats.filter(m=>['FERT','HAWA'].includes(s.materiali[m].tipo)),models={},trace=window.QM4?.trMonitor?.(p.data),tl=new Map((trace?.lotti||[]).map(l=>[JSON.stringify([l.mat,l.lotto]),l])),holds=window.QM4?.trHoldSet?.(),flows=ioFlows(p.data,tl,holds),pools={},stocks={},pending=[],jobs=[],warnings=[],uncredited={},allCenters=[...new Set(mats.flatMap(m=>Object.keys(s.materiali[m].ore||{})).concat((s.produzione||[]).flatMap(o=>sopProRouting(o.materiale,o)?.ks||[])))].sort(),lead={};
    function alert(period,mat,testo,livello='attenzione',rif=''){var a={mese:period.mese,data:period.a,mat,testo,livello,rif};period.avvisi.push(a);warnings.push(a);}
    function bucket(d){return ioValidDate(d)?(d<p.data?p.data.slice(0,7):d.slice(0,7)):p.data.slice(0,7);}
    mats.forEach(mat=>{
      var ip=ioPolicy(mat),obs=ioObserved(mat,ip,p.data,hist),st=ioStock(mat,p.data,ip,obs,tl,holds);
      stocks[mat]=st;pools[mat]=st.coorti.map(x=>({...x}));lead[mat]=ioLead(mat,ip,p.data);
      // I PP residui sono gestiti come lavori, non come arrivi automaticamente disponibili.
      (flows.arr[mat]||[]).filter(a=>!a.fonte.startsWith('PP')).forEach(a=>{
        var o=a.fonte==='ODA residuo'?(s.acquisti||[]).find(x=>String(x.numero)===a.rif):null;
        if(o?.categoria==='L'&&(!o.componente||o.componente.q*a.qta>Math.max(0,(o.inviato||0)-(o.consumato||0)))){
          (flows.unc[mat]=flows.unc[mat]||[]).push({...a,motivo:'Conto lavoro: componenti non ancora messi a disposizione; arrivo condizionato'});
        }else pending.push({...a,mat,nuovo:false});
      });
    });
    sales.forEach(mat=>{
      var h=sopProHistory(p.data,mat,hist),model=sopProModel(h,p),actual=ctSum(hist.filter(x=>x.tipo==='601'&&x.mat===mat&&x.data.slice(0,7)===p.data.slice(0,7)),x=>x.qta);
      var righe=periods.map((b,j)=>{
        var base=model.scelto?sopProForecast(h,model.scelto,j+1,p.alpha):null,bonus=p.prodotto===mat&&p.promoMese===b.mese?p.promo/100:1,mult=p.scenario/100*bonus;
        var forecast=base==null?null:Math.max(0,Math.round(base*mult)),cons=j===0?actual:0,residuo=forecast==null?null:Math.max(0,forecast-cons);
        var firm=ctSum((flows.dem[mat]||[]).filter(x=>['LF aperta','OR residuo','OR residuo (credito bloccato)'].includes(x.fonte)&&bucket(x.data)===b.mese),x=>x.qta);
        return {mese:b.mese,base:base==null?null:r2(base),forecast,consuntivoCorrente:cons,residuo,firm,domanda:Math.max(firm,residuo||0),nonImpegnata:Math.max(0,(residuo||0)-firm)};
      });
      var h24=h.slice(-24),mean=ioStats(h24.map(x=>x.qta)).media;
      var fattoriStagionali=h24.length===24&&mean>0?Array.from({length:12},(_,j)=>{var mese=String(j+1).padStart(2,'0');return {mese,fattore:r2(ioStats(h24.filter(x=>x.mese.slice(5)===mese).map(x=>x.qta)).media/mean)};}):[];
      models[mat]={mat,nome:s.materiali[mat].nome,storico:h,modello:model,righe,fattoriStagionali};
    });
    function qStock(mat){return r2(ioSum(pools[mat]||[],x=>x.qta));}
    function consume(mat,q){var rest=q,coh=pools[mat];coh.sort((a,b)=>(a.scadenza||'9999-12-31').localeCompare(b.scadenza||'9999-12-31')||String(a.ingresso||'').localeCompare(String(b.ingresso||'')));
      coh.forEach(x=>{var n=Math.min(rest,x.qta);rest=r2(rest-n);x.qta=r2(x.qta-n);});return r2(q-rest);}
    function put(mat,q,d,scadenza){if(q>1e-9)pools[mat].push({qta:r2(q),ingresso:d,scadenza:scadenza||''});}
    function ev(o,t,k){return ctSum((o.eventi||[]).filter(e=>e.tipo===t&&!e.stornato),e=>e[k]);}
    var qm=s.qm?.operativi||{};
    // Lavori PP ordinati per scadenza, con fabbisogno residuo e ore non confermate.
    (s.produzione||[]).filter(o=>!o.teco&&!o.liquidazione&&o.qta>ev(o,'101','qta')).forEach(o=>{
      var m=s.materiali[o.materiale];if(!m)return;
      var rt=sopProRouting(o.materiale,o),cp=o.componente||sopProBom(o.materiale),remaining=r2(o.qta-ev(o,'101','qta')),ore={};
      var valid=!!rt&&!!cp&&mats.includes(cp.mat)&&Number(cp.q)>0&&cp.mat!==o.materiale;
      if(rt){
        var legacy=ctSum((o.eventi||[]).filter(e=>e.tipo==='CO11N'&&!e.stornato&&!e.centro&&!e.fase),e=>e.ore),sum=ioSum(rt.ks,c=>Number(rt.ore[c]));
        rt.ks.forEach((c,j)=>{
          var spec=(o.eventi||[]).filter(e=>e.tipo==='CO11N'&&!e.stornato&&(e.centro||e.fase)===c);
          var done=o.fasi?.includes(c)?ctSum(spec,e=>e.qta):null;
          var lavoro=done==null?Number(rt.ore[c])*o.qta-ctSum(spec,e=>e.ore)-(sum?legacy*Number(rt.ore[c])/sum:0):Number(rt.ore[c])*Math.max(0,o.qta-done);
          ore[c]=Math.max(0,r2(lavoro+(c===rt.centroSet?Math.max(0,rt.setup-ev(o,'CO11N','attrezzaggio')):0)));
        });
      }
      jobs.push({rif:String(o.numero),mat:o.materiale,qta:remaining,due:ioValidDate(o.fine)?o.fine:null,start:ioValidDate(o.data)?o.data:p.data,ore,ks:rt?.ks||[],comp:cp?.mat||'',need:valid?Math.max(0,r2(o.qta*Number(cp.q)-ev(o,'261','kg'))):null,valid,materialePronto:false,finito:false});
    });
    jobs.sort((a,b)=>(a.due||p.data).localeCompare(b.due||p.data)||a.rif.localeCompare(b.rif));
    var firmBack={},forecastBack={},depBack={};
    mats.forEach(mat=>{firmBack[mat]=0;forecastBack[mat]=0;depBack[mat]=0;});
    for(var b of periods){
      mats.forEach(mat=>{var row={mat,mese:b.mese,iniziale:qStock(mat),arrivi:0,arriviSimulati:0,scaduti:0,firm:0,forecast:null,domanda:0,arretratoInizio:r2(firmBack[mat]+forecastBack[mat]),fabbisognoDipendente:0,consumoDipendente:0,arretratoDipendente:0,produzioneRichiesta:0,produzioneNuova:0,produzioneEsistente:0,produzioneCondizionata:0,acquistoProposto:0,servitoFirm:0,servitoForecast:0,nuovoArretratoFirm:0,arretrato:0,stockFinale:0};
        b.righe[mat]=row;
        pools[mat]=pools[mat].filter(x=>{if(x.scadenza&&x.scadenza<b.a){row.scaduti=r2(row.scaduti+x.qta);return false;}return x.qta>1e-9;});
      });
      allCenters.forEach(c=>{
        var used=0;if(b.parziale)(s.produzione||[]).forEach(o=>{
          var rt=sopProRouting(o.materiale,o);if(!rt||!rt.ks.includes(c))return;var sum=ioSum(rt.ks,k=>Number(rt.ore[k]));
          (o.eventi||[]).filter(e=>e.tipo==='CO11N'&&!e.stornato&&e.data===p.data).forEach(e=>{
            var k=e.centro||e.fase;if(k===c)used+=(e.ore||0)+(e.attrezzaggio||0);else if(!k)used+=(sum?(e.ore||0)*rt.ore[c]/sum:0)+(c===rt.centroSet?(e.attrezzaggio||0):0);
          });
        });
        var cap=Math.max(0,r2(b.lavorativi*Math.min(24,p.ore+(c===p.centro?p.extra:0))*p.eff/100-used));
        b.centri[c]={centro:c,capacita:cap,registrate:r2(used),richieste:0,allocate:0,esistente:0,nuovo:0,saturazione:null,overload:0};
      });
      function receipt(a){
        var r=b.righe[a.mat];if(a.scadenza&&a.scadenza<b.a){r.scaduti=r2(r.scaduti+a.qta);return;}
        put(a.mat,a.qta,a.data,a.scadenza);r[a.nuovo?'arriviSimulati':'arrivi']=r2(r[a.nuovo?'arriviSimulati':'arrivi']+a.qta);
      }
      pending.filter(a=>a.data<=b.a).forEach(receipt);pending=pending.filter(a=>a.data>b.a);
      function requestBuy(mat,qty,motivo){
        var row=b.righe[mat],ip=ioPolicy(mat),r=lead[mat],later=ctSum(pending.filter(a=>a.mat===mat),a=>a.qta),need=Math.max(0,r2(qty-later-(p.acquisti==='no'?(uncredited[mat]||0):0)));
        if(need<=1e-9)return;
        var q=Math.ceil(Math.max(ip.minimo,need)/ip.multiplo-1e-10)*ip.multiplo;
        // Richiesta retrodatata al più presto alla fotografia corrente; lead giorni solari.
        var rilascio=ctGiorno(b.a,-r.days);if(rilascio<p.data)rilascio=p.data;
        var arrivo=ctGiorno(rilascio,r.days);
        var pr={mat,qta:q,rilascio,arrivo,lead:r.days,fonte:r.fonte,motivo,simulato:p.acquisti==='si',valore:r2(q*(s.materiali[mat].std||0)),condizionato:!!qm[mat]||!!window.QM4?.trFefo?.(mat)};
        b.acquisti.push(pr);row.acquistoProposto=r2(row.acquistoProposto+q);
        if(p.acquisti==='si'){
          var a={mat,qta:q,data:arrivo,nuovo:true,fonte:'Acquisto simulato',scadenza:''};if(arrivo<=b.a)receipt(a);else pending.push(a);
        }else {uncredited[mat]=r2((uncredited[mat]||0)+q);alert(b,mat,'Acquisto non inserito negli arrivi (scenario senza nuovi acquisti).');}
        if(arrivo>b.a)alert(b,mat,'Lead time incompatibile con il mese richiesto: arrivo '+arrivo+'.','critica');
        if(pr.condizionato)alert(b,mat,'Nuovo acquisto solo ipotizzato utilizzabile dopo QM/FEFO; verificare tempi e conformità.');
      }
      function ensure(mat,total,motivo,stack=[]){
        if(!mats.includes(mat)||total<=qStock(mat)+1e-9)return;
        if(stack.includes(mat)){alert(b,mat,'Ciclo in distinta: pianificazione interrotta.','critica');return;}
        var m=s.materiali[mat],row=b.righe[mat],lack=Math.max(0,r2(total-qStock(mat)));
        if(['ROH','HAWA'].includes(m.tipo)){requestBuy(mat,lack,motivo);return;}
        var rt=sopProRouting(mat),cp=sopProBom(mat);
        if(!rt||!cp){alert(b,mat,'Distinta/ciclo non documentati: nessuna produzione inventata.','critica');return;}
        // Un lavoro esistente non ancora versato non è scorta disponibile; non
        // duplichiamo il suo residuo con nuovi ordini.
        var existing=ctSum(jobs.filter(j=>j.mat===mat&&!j.finito),j=>j.qta),requested=Math.max(0,Math.ceil(lack-existing-1e-9));
        if(!requested)return;
        row.produzioneRichiesta=r2(row.produzioneRichiesta+requested);
        rt.ks.forEach((c,j)=>b.centri[c].richieste=r2(b.centri[c].richieste+requested*rt.ore[c]+(j===0?rt.setup:0)));
        var feasible=requested;
        rt.ks.forEach((c,j)=>{var a=b.centri[c],free=Math.max(0,a.capacita-a.allocate-(j===0?rt.setup:0));feasible=Math.min(feasible,Math.floor(free/rt.ore[c]+1e-9));});
        // Fabbisogno teorico espanso anche se il centro è saturo: suggerisce
        // acquisti solo per quantità producibile nello scenario corrente.
        b.righe[cp.mat].fabbisognoDipendente=r2(b.righe[cp.mat].fabbisognoDipendente+requested*cp.q);
        if(feasible>0){
          ensure(cp.mat,r2(feasible*cp.q),mat+' · distinta',stack.concat(mat));
          feasible=Math.min(feasible,Math.floor(qStock(cp.mat)/cp.q+1e-9));
          // La ricorsione può avere usato gli stessi centri.
          rt.ks.forEach((c,j)=>{var a=b.centri[c],free=Math.max(0,a.capacita-a.allocate-(j===0?rt.setup:0));feasible=Math.min(feasible,Math.floor(free/rt.ore[c]+1e-9));});
        }
        if(feasible>0){
          var used=consume(cp.mat,r2(feasible*cp.q));b.righe[cp.mat].consumoDipendente=r2(b.righe[cp.mat].consumoDipendente+used);
          rt.ks.forEach((c,j)=>{var h=r2(feasible*rt.ore[c]+(j===0?rt.setup:0)),a=b.centri[c];a.allocate=r2(a.allocate+h);a.nuovo=r2(a.nuovo+h);});
          row.produzioneNuova=r2(row.produzioneNuova+feasible);put(mat,feasible,b.a,'');
        }
        b.produzione.push({mat,rif:'Proposta',richiesta:requested,fattibile:feasible,componente:cp.mat,fabbisogno:r2(requested*cp.q),consumato:r2(feasible*cp.q),condizionato:!!qm[mat]||!!window.QM4?.trFefo?.(mat),motivo});
        if(feasible<requested)alert(b,mat,'Produzione proposta '+requested+', fattibile '+feasible+' con materiali e capacità stimati.','critica');
        if(feasible>0&&(qm[mat]||window.QM4?.trFefo?.(mat)))alert(b,mat,'Versamento nuovo ipotizzato conforme e utilizzabile dopo QM/FEFO.');
      }
      // Priorità alla produzione già ordinata; riserva materiale una sola volta.
      jobs.filter(j=>!j.finito&&bucket(j.due)<=b.mese&&j.start<=b.a).forEach(j=>{
        var row=b.righe[j.mat];
        if(!j.valid){alert(b,j.mat,'Ordine PP '+j.rif+' con distinta o ciclo non validi: nessun versamento.','critica',j.rif);return;}
        if(!j.due||j.due<p.data)alert(b,j.mat,'Ordine PP senza fine pianificata o già in ritardo: carico prioritario.','critica',j.rif);
        j.ks.forEach(c=>b.centri[c].richieste=r2(b.centri[c].richieste+j.ore[c]));
        if(!j.materialePronto&&j.need>0){
          var cr=b.righe[j.comp];cr.fabbisognoDipendente=r2(cr.fabbisognoDipendente+j.need);
          ensure(j.comp,j.need,'Componenti ordine PP '+j.rif,[j.mat]);
          if(qStock(j.comp)+1e-9<j.need){alert(b,j.mat,'Ordine PP '+j.rif+' in attesa di '+r2(j.need-qStock(j.comp))+' '+j.comp+'.','critica',j.rif);return;}
          cr.consumoDipendente=r2(cr.consumoDipendente+consume(j.comp,j.need));j.materialePronto=true;
        }else j.materialePronto=true;
        for(var c of j.ks){var z=b.centri[c],h=Math.min(j.ore[c],Math.max(0,r2(z.capacita-z.allocate)));z.allocate=r2(z.allocate+h);z.esistente=r2(z.esistente+h);j.ore[c]=r2(j.ore[c]-h);if(j.ore[c]>1e-9)break;}
        if(j.ks.every(c=>j.ore[c]<=1e-9)){
          j.finito=true;
          // Esistente sotto QM/FEFO: nessun accredito prima dell'esito/scadenza,
          // a differenza dei nuovi lotti ipotetici esplicitamente conformi.
          var cond=qm[j.mat]?.origine==='04'||!!window.QM4?.trFefo?.(j.mat);
          if(cond){row.produzioneCondizionata=r2(row.produzioneCondizionata+j.qta);alert(b,j.mat,'PP '+j.rif+' completabile, ma versamento utilizzabile subordinato a QM/FEFO.','attenzione',j.rif);}
          else {row.produzioneEsistente=r2(row.produzioneEsistente+j.qta);put(j.mat,j.qta,b.a,'');}
          b.produzione.push({mat:j.mat,rif:j.rif,richiesta:j.qta,fattibile:cond?0:j.qta,componente:j.comp,fabbisogno:j.need,consumato:j.need,condizionato:cond,motivo:'Ordine esistente completabile'});
        }else alert(b,j.mat,'PP '+j.rif+' non completabile nel mese: ore residue trasferite al successivo.','critica',j.rif);
      });
      // Conto lavoro: materiale da inviare, non il consumo 543 già coperto dal terzista.
      mats.forEach(mat=>{
        var q=r2(depBack[mat]+ctSum((flows.dem[mat]||[]).filter(x=>x.fonte==='Componenti da inviare a terzista'&&bucket(x.data)===b.mese),x=>x.qta));if(q<=0)return;
        var row=b.righe[mat];row.fabbisognoDipendente=r2(row.fabbisognoDipendente+q);ensure(mat,q,'Componenti conto lavoro');var used=consume(mat,q);row.consumoDipendente=r2(row.consumoDipendente+used);depBack[mat]=r2(q-used);
        if(depBack[mat]>0)alert(b,mat,'Componenti conto lavoro non coperti: '+depBack[mat]+'.','critica');
      });
      sales.forEach(mat=>{var row=b.righe[mat],f=models[mat].righe.find(x=>x.mese===b.mese);row.firm=f.firm;row.forecast=f.residuo;row.domanda=f.domanda;});
      // Prima tutti gli impegni cliente, poi domanda previsionale aggiuntiva.
      sales.slice().sort((a,c)=>firmBack[c]+b.righe[c].firm-firmBack[a]-b.righe[a].firm||a.localeCompare(c)).forEach(mat=>{
        var row=b.righe[mat],old=firmBack[mat],q=r2(old+row.firm);if(!q)return;
        ensure(mat,q,'Ordini cliente / arretrato');var got=consume(mat,q);firmBack[mat]=r2(q-got);row.servitoFirm=got;row.nuovoArretratoFirm=r2(Math.max(0,row.firm-Math.max(0,got-old)));
      });
      sales.forEach(mat=>{
        var row=b.righe[mat],q=r2(forecastBack[mat]+Math.max(0,row.domanda-row.firm));if(!q)return;
        ensure(mat,q,'Domanda previsionale / arretrato');var got=consume(mat,q);forecastBack[mat]=r2(q-got);row.servitoForecast=got;
      });
      mats.forEach(mat=>{
        var row=b.righe[mat];row.arretrato=r2(firmBack[mat]+forecastBack[mat]);row.arretratoDipendente=depBack[mat];row.stockFinale=qStock(mat);row.valoreFinale=r2(row.stockFinale*(s.materiali[mat].std||0));
        if(row.arretrato>0)alert(b,mat,'Domanda non coperta: '+row.arretrato+' '+s.materiali[mat].um+' (di cui ordini cliente '+firmBack[mat]+').','critica');
      });
      Object.values(b.centri).forEach(c=>{c.saturazione=c.capacita?r2(c.richieste/c.capacita*100):c.richieste>0?null:0;c.overload=r2(Math.max(0,c.richieste-c.capacita));
        if(c.overload>0)alert(b,c.centro,'Carico richiesto oltre capacità: '+c.overload+' ore.','critica');});
      b.capitale=r2(ioSum(Object.values(b.righe),r=>r.valoreFinale));b.arretratoValore=r2(ioSum(Object.values(b.righe),r=>r.arretrato*(s.materiali[r.mat].std||0)));
    }
    var last=periods.at(-1),ordered=periods.flatMap(b=>b.acquisti),firmTot=ioSum(periods,b=>ioSum(sales,m=>b.righe[m].firm)),firmMiss=ioSum(periods,b=>ioSum(sales,m=>b.righe[m].nuovoArretratoFirm));
    return {parametri:p,periodi:periods,modelli:models,stock:stocks,arriviIncerto:flows.unc,lead,ppResidui:jobs.filter(j=>!j.finito).map(j=>({rif:j.rif,mat:j.mat,qta:j.qta,ore:j.ore,need:j.materialePronto?0:j.need})),arriviOltre:pending,storniNonAbbinati:histDoc.storniNonAbbinati,avvisi:warnings,kpi:{firmTot:r2(firmTot),firmServizio:firmTot?r2((firmTot-firmMiss)/firmTot*100):null,arretratoValore:last.arretratoValore,capitaleFinale:last.capitale,capitaleMedio:r2(ioSum(periods,b=>b.capitale)/periods.length),valoreAcquisti:r2(ioSum(ordered,a=>a.valore)),ordiniAcquisto:ordered.length,bottleneck:periods.reduce((n,b)=>n+Object.values(b.centri).filter(c=>c.overload>0).length,0)}};
  }
  // Versioni decisionali S&OP. Nessuna scrittura / ordine operativo. Il forecast
  // congelato confronta solo i mesi futuri completi con 601 dei mesi chiusi.
  function sopProSignature(r){
    var payload=JSON.stringify([r.parametri,r.periodi,r.modelli,r.stock,r.arriviIncerto,r.ppResidui,r.arriviOltre]);
    // Impronta deterministica di revisione (non una firma crittografica).
    var h=2166136261;for(var j=0;j<payload.length;j++){h^=payload.charCodeAt(j);h=Math.imul(h,16777619);}return (h>>>0).toString(16)+':'+payload.length;
  }
  function sopProVersions(){return W().sopProVersions||[];}
  function sopProSave(i){
    var nome=String(i.nome||'').trim(),nota=String(i.nota||'').trim();
    if(!nome||nome.length>100||!nota||nota.length>500)throw Error('Indica nome scenario e motivazione (max 100/500 caratteri).');
    var r=sopProReport(i),a=sopProVersions(),id='SOP-'+String(a.length+1).padStart(4,'0'),v={id,nome,nota,data:r.parametri.data,stato:'bozza',firma:sopProSignature(r),parametri:r.parametri,kpi:r.kpi,forecast:Object.values(r.modelli).flatMap(m=>m.righe.slice(1).filter(x=>x.forecast!=null).map(x=>({mat:m.mat,mese:x.mese,forecast:x.forecast,metodo:m.modello.scelto}))),criticita:r.avvisi.filter(x=>x.livello==='critica').map(x=>({data:x.data,mese:x.mese,mat:x.mat,testo:x.testo}))};
    (W().sopProVersions=W().sopProVersions||[]).push(v);N().salva();return '<p>Versione '+id+' salvata in bozza. Previsioni congelate; nessun ordine generato.</p>';
  }
  function sopProApprove(i){
    richiesto();var v=sopProVersions().find(x=>x.id===String(i.versione||'')),nota=String(i.nota||'').trim(),today=oggi()>W().attivo?oggi():W().attivo;
    if(!v||v.stato!=='bozza'||!nota||nota.length>500||i.conferma!=='si')throw Error('Seleziona una bozza, motiva la decisione e conferma.');
    if(v.data!==today)throw Error('Fotografia non più corrente: ricalcola e salva una nuova versione prima di approvare.');
    if(v.firma!==sopProSignature(sopProReport(v.parametri)))throw Error('Dati variati dopo il salvataggio: ricalcola e salva una nuova versione.');
    if(v.criticita.length&&i.accetta!=='si')throw Error('Sono presenti criticità: esplicita il compromesso prima di approvare.');
    sopProVersions().filter(x=>x.stato==='approvata').forEach(x=>{x.stato='superata';x.superataDa=v.id;});
    v.stato='approvata';v.approvazione={data:today,nota,criticitaAccettate:!!v.criticita.length};N().salva();return '<p>'+L.esc(v.id)+' approvata come scenario di pianificazione. Nessun movimento / ordine creato.</p>';
  }
  function sopProAccuracy(id){
    richiesto();var v=sopProVersions().find(x=>x.id===String(id)),data=oggi()>W().attivo?oggi():W().attivo;
    if(!v)throw Error('Versione non trovata.');
    var hist=ioDemandHistory(data).righe.filter(x=>x.tipo==='601'),rows=v.forecast.filter(x=>x.mese<data.slice(0,7)&&x.mese>v.data.slice(0,7)).map(x=>({...x,actual:ctSum(hist.filter(h=>h.mat===x.mat&&h.data.slice(0,7)===x.mese),h=>h.qta)}));
    var byMat=Object.keys(S().materiali).filter(m=>rows.some(x=>x.mat===m)).map(mat=>({mat,um:S().materiali[mat].um,...sopProMetrics(rows.filter(x=>x.mat===mat))}));
    return {versione:v.id,data,righe:rows,materiali:byMat};
  }

  return {sopProReport,sopProVersions,sopProSave,sopProApprove,sopProAccuracy,sopReport,sopCheck,sopReset,sopMission,sopDraft,ioReport,ioPolicy,ioSave,ioCreateRda,creaPrelievoSQ,annullaSQ,uscitaSQ,entrataQM:entrataQM,rilascioQM:rilascioQM,scartoQM:scartoQM,reverseCasi:reverseCasi,reverseApri:reverseApri,reverseAutorizza:reverseAutorizza,reverseRisolvi:reverseRisolvi,reverseRicevi:reverseRicevi,reverseEntrata:reverseEntrata,reverseQualita:reverseQualita,reverseCredito:reverseCredito,reverseConsuntivo:reverseConsuntivo,reverseVerificaRiserva:reverseVerificaRiserva,reverseVerificaCredito:reverseVerificaCredito,monitorReverse:monitorReverse,configStaging:configStaging,salvaConfigStaging:salvaConfigStaging,monitorStaging:monitorStaging,assegnaStaging:assegnaStaging,rimuoviStaging:rimuoviStaging,pianoOndate:pianoOndate,rilasciaOndataPianificata:rilasciaOndataPianificata,prioritaAttiva:prioritaAttiva,configuraPriorita:configuraPriorita,impostaUrgenzaPicking:impostaUrgenzaPicking,monitorPrioritaPicking:monitorPrioritaPicking,codaCompiti:codaCompiti,regoleReintegro:regoleReintegro,salvaRegolaReintegro:salvaRegolaReintegro,rimuoviRegolaReintegro:rimuoviRegolaReintegro,proposteReintegro:proposteReintegro,creaReintegro:creaReintegro,controlTower:controlTower,confrontaTower:confrontaTower,economiaTower:economiaTower,simulaFlussi:simulaFlussi,statoFlussi:statoFlussi,produttivitaTurno:produttivitaTurno,geometriaUbic:geometriaUbic,tragitto:tragitto,tariffeLogistica:tariffeLogistica,salvaTariffeLogistica:salvaTariffeLogistica,stimaCompito:stimaCompito,simulaTragitti:simulaTragitti,applicaSequenzaTragitti:applicaSequenzaTragitti,costiLogistica:costiLogistica,indisponibilitaRisorse:indisponibilitaRisorse,programmaIndisponibilita:programmaIndisponibilita,revocaIndisponibilita:revocaIndisponibilita,CARRELLI:CARRELLI,ABILITAZIONI:ABILITAZIONI,pianiRisorse:pianiRisorse,pianoCompito:pianoCompito,requisitoCompito:requisitoCompito,pianificaCompito:pianificaCompito,propostaRisorse:propostaRisorse,pianificaAutomatico:pianificaAutomatico,avviaCompito:avviaCompito,annullaPiano:annullaPiano,monitorRisorse:monitorRisorse,YARD_POSTI:YARD_POSTI,BAIE_GR:BAIE_GR,visiteYard:visiteYard,prenotaInbound:prenotaInbound,registraOutbound:registraOutbound,ingressoYard:ingressoYard,attraccaInbound:attraccaInbound,liberaInbound:liberaInbound,annullaVisita:annullaVisita,uscitaYard:uscitaYard,monitorYard:monitorYard,verificaMigoYard:verificaMigoYard,registraMigoYard:registraMigoYard,verificaFinestraUscita:verificaFinestraUscita,visitaTrasporto:visitaTrasporto,verificaAttraccoOut:verificaAttraccoOut,attraccoOut:attraccoOut,rilascioOut:rilascioOut,TIPI: TIPI, TIPI_COMPITO: TIPI_COMPITO, UDC: UDC, DEPOSITI: DEPOSITI, trasferimenti: trasferimenti, statoTrasf: statoTrasf, creaTrasferimento: creaTrasferimento,
    inviaTerzista: inviaTerzista, consumaTerzista: consumaTerzista, spedisciTrasferimento: spedisciTrasferimento, riceviTrasferimento: riceviTrasferimento, fuoriSede: fuoriSede, inArrivoW100: inArrivoW100, perLuogo: perLuogo, attivo: attivo, attiva: attiva, entrata: entrata, creaPrelievo: creaPrelievo, creaPrelievoReso: creaPrelievoReso, frazionaUdc: frazionaUdc, accorpaUdc: accorpaUdc, udcRiconfezionabili: udcRiconfezionabili, compitiDi: compitiDi, statoPrelievo: statoPrelievo,
    pianoUscitaSpedizione: pianoUscitaSpedizione, uscitaSpedizione: uscitaSpedizione, approvvigiona: approvvigiona, consumaPSA: consumaPSA, trasferisci: trasferisci, conferma: conferma, letturaUdcValida: letturaUdcValida, residuoRecupero: residuoRecupero, recuperiPendenti: recuperiPendenti, recuperaPrelievo: recuperaPrelievo, annulla: annulla, quadratura: quadratura,
    entrataBloccata: entrataBloccata, blocca: blocca, annullaBlocco: annullaBlocco, sblocca: sblocca, rottama: rottama, bloccati: bloccati, bloccato: bloccato,
    monitorOperativo: monitorOperativo, oggi: oggi, dove: dove, daAllocare: daAllocare, arretrato: arretrato, semaforo: semaforo, scorte: scorte, sottoScorta: sottoScorta, impostaScorta: impostaScorta,
    ubicazione: ubicazione, quanti: quanti, inUbic: inUbic, aperti: aperti, occupazione: occupazione, nuovoQuant: nuovoQuant, libera: libera, richiesto: richiesto, compito: compito, fifo: fifo, riservato: riservato};
})();

/* Aiuti contestuali condivisi: decorazione della sola UI, non del motore WM4.
 * I prefissi dei moduli non sono univoci: verificare SEMPRE la firma dei campi.
 * Gli id degli aiuti non iniziano con il prefisso del modulo: L.valori legge
 * tutti gli elementi con quel prefisso, non soltanto gli input. */
window.WMGuida = (function () {
  'use strict';
  var L = window.LabMotore, esc = L.esc, originale = L.modulo;
  var data = 'Data della simulazione: non prima del documento di origine o della creazione del compito. Usa il calendario; non è la data del DDT.';
  var regole = {
    at: ['data', 'Magazzino → Struttura e attivazione', 'Controlla le giacenze iniziali e scegli una data non precedente ai movimenti già registrati.', 'Premi Attiva una sola volta.', 'Crea W100, ubicazioni e UdC dalle giacenze esistenti: nessun nuovo carico contabile.', {data: data}],
    mi: ['ordine,qta,ddt,lotto,danneggiati,danno,data|ordine,qta,ddt,lotto,danneggiati,danno,data,visita,ora', 'Acquisti → Entrate merci · MIGO 101', 'Prima crea e, se necessario, rilascia un ordine di acquisto. Conta la merce e confronta il DDT sintetico.', 'Premi Registra entrata una sola volta dopo il controllo di quantità, danni e data.', 'Il 101 aumenta la giacenza IM e registra il valore. Con WMS attivo la parte buona è in GR-ZONE con compiti PUTAWAY; i danneggiati entrano direttamente in Q-ZONE. Conferma poi la messa a posto in RF: MIGO non significa merce già a scaffale.', {
      ordine: 'Scegli l’ordine del fornitore corretto, ancora da ricevere e rilasciato. Il materiale e l’unità di misura derivano dall’ordine.',
      qta: 'Quantità totale arrivata, compresa la parte danneggiata, nell’unità del materiale (FERRO: kg). Vuoto = tutto il residuo dell’ordine; non reinserire il totale già ricevuto.',
      ddt: 'Numero del DDT sintetico del fornitore: è un riferimento documentale, non un codice ubicazione.',
      lotto: 'Colata del certificato sintetico: consente la tracciabilità. Vuoto = lotto automatico. Lotto, UdC e numero di serie sono identificativi diversi.',
      danneggiati: 'Parte della quantità totale da bloccare, non una quantità aggiuntiva. Zero o vuoto se integra; non superare la quantità ricevuta.',
      danno: 'Descrivi il difetto osservato, per esempio imballo rotto; usa solo dati simulati.', visita:'Se l’ordine è prenotato nel piazzale, seleziona la visita in baia con DDT corrispondente.',ora:'Ora effettiva del 101 dopo l’attracco.', data: data}],
    sg: ['ordine,kg,data', 'Magazzino → Compiti → Approvvigionamento produzione', 'Prima rilascia il costo standard nel periodo consentito (CK11N + CK24), crea/rilascia l’ordine di produzione e metti a posto i componenti. Controlla fabbisogno, prelievi 261 già fatti, compiti e scorta in PSA.', 'Premi Crea compiti (FIFO), poi conferma ogni STAGING in RF.', 'Sposta componenti in PSA-L1 senza consumarli e senza scrittura. Solo Produzione → Avanzamento → MIGO 261 riduce giacenza e addebita il costo all’ordine. Non ricreare lo stesso fabbisogno già approvvigionato.', {
      ordine: 'Scegli l’ordine aperto: la descrizione indica il componente effettivo della distinta (ferro o semilavorato). Non scegliere un ordine cliente.',
      kg: 'Quantità del componente: kg se FERRO, pz se semilavorato. Vuoto = fabbisogno TOTALE da distinta, non residuo al netto di prelievi o staging precedenti. Per un’integrazione scrivi solo quanto manca.', data: data}],
    tr: ['udc,a,motivo,data', 'Magazzino → Mappa / RF Interroga → Compiti', 'Leggi l’UdC e verifica dove si trova, contenuto, capienza della destinazione e compiti aperti.', 'Premi Crea compito; poi sposta realmente nella simulazione e conferma in RF origine, UdC e destinazione.', 'La creazione impegna l’UdC ma lascia il contenuto all’origine. Solo la conferma aggiorna l’ubicazione. Nessun 101/261/601 e nessuna variazione della giacenza IM.', {
      udc: 'Codice dell’unità di carico dall’etichetta, non materiale o lotto. Il trasferimento riguarda l’intera quantità del quanto trovato e non offre una quantità parziale; l’UdC non deve avere compiti aperti. Se è stata frazionata, verifica tutte le righe in Mappa.',
      a: 'Codice ubicazione esistente, per esempio 03-05-2 o F-03. Vuoto = proposta automatica. Per un riordino usa lo stesso tipo magazzino e un posto con capacità; le aree interim non sostituiscono i flussi dedicati di staging/quarantena.',
      motivo: 'Spiega il motivo del riordino, per esempio liberare corsia (dato sintetico). Non cambia lo stato dello stock.', data: data}],
    an: ['compito,motivo,data', 'Magazzino → Compiti → Annulla un compito creato per errore (LT15)', 'Controlla che il compito sia davvero sbagliato (es. ordine di produzione diverso da quello da 300 transenne) e che non sia ancora stato fatto con la pistola.', 'Premi Annulla compito una volta per ogni compito sbagliato, poi ricrea il compito giusto.', 'Il compito diventa «annullato»: la merce resta dov’era e torna disponibile; nessun movimento e nessuna scrittura.', {compito: 'Solo approvvigionamenti (STAGING) e trasferimenti ancora aperti.', motivo: 'Perché lo annulli, es. «ordine sbagliato: va sul 1000004».', data: data}],
    cf: ['compito,risorsa,data', 'Magazzino → Compiti → Conferma da scrivania', 'Confronta compito, materiale, quantità e percorso con ciò che hai spostato.', 'Premi Conferma. Per imparare il controllo delle scansioni usa invece Pistola RF.', 'Chiude il compito e cambia il dove; non effettua il consumo 261 né l’uscita merci 601.', {compito: 'Scegli un compito aperto, non un numero UdC. La riga mostra origine, destinazione e quantità.', risorsa: 'Magazziniere simulato a cui attribuire la conferma.', data: data}],
    bl: ['udc,qta,motivo,data', 'Magazzino → Merce bloccata / quarantena', 'Controlla l’UdC libera a scaffale, in catasta o ricevimento e il difetto.', 'Premi Metti in quarantena e conferma il compito BLOCCO in RF verso Q-ZONE.', '344 cambia lo stato libero → bloccato senza cambiare il totale IM. Il trasferimento fisico si completa solo alla conferma RF. Per un blocco parziale viene creata un’altra UdC.', {udc: 'Scegli l’UdC da controllare, verificando quantità e ubicazione nella descrizione.', qta: 'Vuoto = tutta l’UdC. Per un controllo parziale scrivi solo la parte danneggiata nell’unità del materiale.', motivo: 'Obbligatorio: descrivi perché la merce non è utilizzabile.', data: data}],
    dq: ['udc,qta,motivo,data', 'Magazzino → Decisione sulla merce in quarantena', 'Prima conferma il viaggio verso Q-ZONE: soltanto le UdC arrivate sono selezionabili.', 'Sblocca (343) se integra oppure Rottama (555) se inutilizzabile: sono alternative, non passaggi consecutivi.', '343 mantiene il totale IM e crea PUTAWAY da confermare. 555 elimina la quantità bloccata e registra il costo di rottamazione. Controlla registro blocchi e Monitor.', {udc: 'UdC arrivata in Q-ZONE; lo sblocco riguarda tutta la quantità residua.', qta: 'Solo per 555: quantità da rottamare; vuoto = tutta la UdC. Per sbloccare lascia vuoto.', motivo: 'Esito del controllo; obbligatorio per rottamare. Non usare la rottamazione per liberare un’ubicazione durante un esercizio.', data: data}],
    pr: ['ordine,kg,data', 'Produzione → Avanzamento → MIGO 261', 'Prima crea STAGING in Magazzino → Compiti e confermalo in RF fino a PSA-L1.', 'Premi Registra prelievo solo per la quantità consumata dall’ordine.', '261 riduce IM e scorta PSA e addebita il componente all’ordine. Non è il semplice spostamento dallo scaffale alla linea.', {ordine: 'Ordine di produzione che consuma il componente della propria distinta.', kg: 'Consumo effettivo positivo del componente: ferro in kg, semilavorato in pz. Non confondere con i pezzi finiti da produrre.', data: data}],
    en: ['ordine,qta,data', 'Produzione → Avanzamento → MIGO 101', 'Completa i passaggi produttivi richiesti prima di versare il finito o semilavorato.', 'Premi Registra entrata.', 'Aumenta IM del prodotto; con WMS attivo crea UdC in GR-ZONE e PUTAWAY da confermare prima del normale prelievo da scaffale.', {ordine: 'Ordine di produzione che versa il proprio prodotto, non ordine acquisto.', qta: 'Pezzi completati da versare. Vuoto = residuo; nel ciclo a operazioni devono avere completato la Saldatura.', data: data}],
    vl: ['ordine,data', 'Vendite → Consegne · picking', 'Prima crea un ordine cliente con disponibilità confermata.', 'Crea la consegna, poi conferma i PICK in RF verso GI-ZONE (se ondate attive, prima rilasciale).', 'Con WMS attivo la consegna genera lavoro fisico, non ancora il 601. Il prelievo riserva quanti e la conferma porta la merce in zona spedizione.', {ordine: 'Ordine cliente da consegnare: controlla cliente, materiale e quantità.', data: data}],
    pg: ['consegna,data', 'Vendite → Uscita merci diretta', 'Completa tutti i PICK della consegna.', 'Premi Registra uscita merci soltanto se scegli il percorso diretto, alternativo alla partenza del trasporto.', '601 riduce IM e GI-ZONE e contabilizza il costo del venduto. Questa alternativa non crea colli, trasporto o DDT: non ripetere poi una partenza per la stessa uscita.', {consegna: 'Seleziona la consegna già prelevata, ancora senza uscita merci.', data: data}],
    yin: ['ordine,qta,ddt,targa,baia,data,inizio,fine','Magazzino → Monitor → Piazzale','Scegli ordine, quantità residua e DDT atteso.','Prenota ricevimento.','Non cambia stock: il camion attenderà gate-in e attracco.',{qta:'Quantità prevista nel camion, nella UM dell’ordine.',ddt:'DDT atteso del fornitore.',targa:'Targa didattica.',baia:'R01 o R02 dedicate all’inbound.'}],
    ygi: ['visita,targa,data,ora','Magazzino → Piazzale','Identifica visita e targa rilevata.','Gate-in.','Controlla posto di attesa assegnato, non movimento merci.',{ora:'Ora effettiva di ingresso.'}],
    ydk: ['visita,data,ora','Magazzino → Piazzale','Scegli visita in attesa; rispetta la finestra e la baia libera.','Registra attracco.','La baia diventa occupata; per inbound registra poi la MIGO 101.',{ora:'Ora effettiva di ingresso in baia.'}],
    rau: ['data,inizio','Magazzino → Monitor → Operatori e carrelli','Scegli il giorno e il primo orario utile.','Mostra proposta e poi registra il piano automatico.','Le coppie operatore/carrello non si sovrappongono; le righe non assegnate restano aperte.',{inizio:'Primo orario di pianificazione (HH:MM).'}],
    rma: ['compito,risorsa,carrello,data,inizio,fine','Magazzino → Operatori e carrelli','Scegli compito, operatore e profilo compatibile con il peso stimato.','Assegna compito.','L’assegnazione non muove la merce.',{carrello:'Carrello didattico idoneo per profilo e portata.',inizio:'HH:MM inizio finestra.',fine:'HH:MM fine finestra.'}],
    rav: ['compito,risorsa,carrello,data,ora','Magazzino → Operatori e carrelli','Rispetta l’assegnazione e la finestra.','Avvia compito poi conferma in RF.','Il mezzo e l’operatore restano occupati fino alla conferma o all’annullamento motivato.',{ora:'Ora effettiva di avvio.'}],
    pb: ['trasporto,baia,data,inizio,fine','Spedizione → Trasporti e carico','Scegli trasporto con targa e veicolo, una baia compatibile e una finestra di almeno 15 min.','Premi Prenota la baia.','Controlla nella timeline: nessuna sovrapposizione di baia o targa. Nessuna scrittura FI.', {trasporto:'Trasporto da pianificare.',baia:'B01 fino a motrice; B02 e B03 anche bilico.',data:'Data dell’appuntamento.',inizio:'HH:MM nel turno 06:00–22:00.',fine:'HH:MM successivo di almeno 15 minuti.'}],
    sb: ['trasporto,data,dalle,durata','Spedizione → Ricerca finestra','Usa la durata manuale o la stima dai colli già imballati.','Premi Suggerisci baia e orario.','La proposta precompila la prenotazione, ma non la registra.',{durata:'Minuti interi, almeno 15; vuoto = stima dai colli definitivi.',dalle:'Primo orario accettabile.'}],
    ab: ['trasporto,data,ora','Spedizione → Check-in','Il camion deve avere una prenotazione valida e la baia deve essere libera.','Registra l’arrivo effettivo.','Il monitor mostra la baia occupata; ora è possibile caricare.',{ora:'Ora effettiva HH:MM, non precedente alla finestra.'}],
    xb: ['trasporto,motivo,data,ora','Spedizione → Correggi prenotazione','Annullamento prima dell’arrivo; dopo l’arrivo scarica tutti i colli.','Scegli Annulla prenotazione oppure Libera baia senza partenza.','Nessuna 601; occorre una nuova prenotazione.',{motivo:'Spiega il problema operativo.',ora:'Ora effettiva del rilascio, se il camion è in baia.'}],
    sf: ['trasporto,fermate','Spedizione → Piano di carico','Riordina le consegne del camion prima del carico.','Salva ordine delle fermate; ricalcola e salva il piano.','Il primo destinatario sarà vicino alle porte nel criterio per fermate.',{fermate:'Tutti i numeri delle consegne, una sola volta, in ordine di scarico.'}],
    im: ['consegna,imballo,perCollo,data', 'Spedizione → Imballo · packing', 'Completa il picking in RF fino a GI-ZONE.', 'Premi Crea i colli (SSCC) e verifica numero colli, pezzi e pesi.', 'Genera colli identificati da SSCC; non diminuisce IM. L’SSCC del collo non è il codice UdC interno.', {consegna: 'Consegna con prelievo completo e imballaggio da completare.', imballo: 'Scegli il tipo di imballo confrontando tara e massimo pezzi.', perCollo: 'Pezzi per collo, non numero colli; vuoto = massimo del tipo. L’ultimo collo contiene il residuo.', data: data}],
    vt: ['consegne,vettore,targa,autista,porto,data|consegne,vettore,targa,autista,porto,data,veicolo', 'Spedizione → Trasporti', 'Scegli consegne, vettore, targa e veicolo.', 'Premi Crea trasporto. Per la pianificazione avanzata prenota la baia, registra l’arrivo, poi carica gli SSCC.', 'Collega consegne e colli al trasporto simulato; non registra ancora uscita merci.', {consegne: 'Numeri delle consegne libere separati da virgola, non numeri ordine o SSCC.', vettore: 'Vettore sintetico dall’elenco; nessuna prenotazione reale.', targa: 'Targa fittizia del mezzo dell’esercizio.', autista: 'Nome fittizio: non inserire dati personali reali.', porto: 'Franco = paga il mittente; assegnato = paga il destinatario.', veicolo:'Scegli il mezzo prima della prenotazione della baia.', data: data}],
    ca: ['sscc,data|trasporto,sscc,data|trasporto,sscc,data,ora', 'Spedizione → Carico / Magazzino → RF → Carico', 'Crea colli e trasporto prima di leggere le etichette.', 'Leggi un SSCC per volta e premi Carica il collo (in RF premi Invio).', 'Segna il collo caricato sul suo trasporto, senza 601. Controlla il contatore caricati/totale.', {sscc: 'Le 18 cifre dell’etichetta SSCC del collo assegnato al trasporto; non il materiale o l’UdC interna.', trasporto:'Camion effettivamente alla baia.',ora:'Ora HH:MM; obbligatoria se hai prenotato una baia.', data: data}],
    pt: ['trasporto,data|trasporto,data,ora', 'Spedizione → Fine carico e uscita merci', 'Verifica che tutti i colli siano caricati e che il trasporto non sia già partito.', 'Premi Registra la partenza e l’uscita merci.', 'Registra 601 per le consegne, riduce IM/GI-ZONE, contabilizza il costo del venduto e assegna i DDT simulati. Controlla Monitor e quadratura.', {trasporto: 'Trasporto da far partire, non consegna singola.',ora:'Ora effettiva: con una prenotazione libera la baia solo dopo la 601.', data: data}],
    in: ['tipo,selezione,tolleranza,data', 'Inventario → Documenti', 'Controlla le ubicazioni e completa prima i compiti aperti che le interessano.', 'Crea il documento, poi Attiva: inizia il blocco ubicazioni. Conta da lista cieca o RF Inventario.', 'La creazione seleziona le righe; l’attivazione impedisce movimenti durante la conta. Nessun cambiamento IM in questa fase.', {tipo: 'Scegli la modalità: rotazione per classe ABC, ubicazioni specifiche oppure ubicazioni vuote.', selezione: 'Per rotazione indica A, B o C; per ubicazioni codici separati da virgola, per esempio 01-01-1,01-01-2. Per vuote non serve una classe.', tolleranza: 'Soglia in euro PER POSIZIONE per richiedere riconta, non percentuale né pezzi.', data: data}],
    ia: ['data', 'Inventario → Documento creato → Attiva', 'Seleziona il documento corretto e libera le ubicazioni dai compiti aperti.', 'Premi Attiva (blocca le ubicazioni).', 'Documento attivo, ubicazioni bloccate per la conta; non è stock danneggiato e non è un movimento 344.', {data: data}],
    ic: [null, 'Inventario → Conta / riconta', 'Conta fisicamente nella simulazione senza copiare il contabile. In riconta compila le sole righe richieste.', 'Inserisci tutte le quantità richieste e premi Registra conta o riconta. In RF puoi registrare per ubicazione.', 'L’ultima riga completa porta a riconta se necessaria oppure a contato. Non modifica ancora la giacenza IM.', {contatore: 'Nome o sigla sintetica di chi ha contato; per la riconta usa un secondo controllo.', data: 'Data della rilevazione: non anteriore all’attivazione né alle conte già salvate.'}],
    ix: ['data', 'Inventario → Documento contato → LI20', 'Termina tutte le conte e riconte richieste.', 'Premi Chiudi nel WMS.', 'Adegua lo scaffale alla conta e mette lo scarto in DIFF/999; IM è ancora invariato. Se esistono differenze passa a LI21; se non ce ne sono il flusso termina qui.', {data: data}],
    rg: ['data', 'Inventario → Differenze → LI21', 'Prima chiudi il documento nel WMS (LI20) e verifica lo scarto nella 999.', 'Premi Registra le differenze solo se esistono differenze da registrare.', '711/712 allinea IM e valore alla conta, svuota le differenze registrate e ripristina la quadratura. Non usare un secondo ricevimento per correggere uno scarto.', {data: data}],
    mo: ['ondate,crossDock', 'Innovazione → Ondate', 'Controlla come vuoi generare i nuovi prelievi.', 'Salva le opzioni prima di creare le nuove consegne.', 'Con ondate sì le consegne attendono il rilascio; con cross-docking sì la merce idonea in GR-ZONE può andare direttamente a GI-ZONE anziché a scaffale.', {ondate: 'Sì = PICK al rilascio dell’ondata; no = PICK subito alla consegna.', crossDock: 'Sì = usa il ricevimento ancora da mettere a posto se idoneo, riducendo il PUTAWAY alla quantità residua (o annullandolo se tutto il pallet è destinato alla spedizione). Conferma prima i PICK cross-docking, poi la messa a posto residua.'}],
    on: ['data', 'Innovazione → Rilascia ondata', 'Prima abilita le ondate e crea consegne in attesa.', 'Premi Rilascia l’ondata, poi esegui la coda RF in ordine di percorso.', 'Crea PICK e sequenza di prelievo, non l’uscita contabile 601.', {data: data}],
    sl: ['data', 'Innovazione → Slotting', 'Esamina le proposte di riordino e le destinazioni disponibili.', 'Crea i compiti proposti e confermali in RF.', 'Migliora il dove; lascia invariati giacenze IM e valori. Una proposta non è uno spostamento già eseguito.', {data: data}],
    ub: ['da,materiale,qta,data,consegna', 'Magazzino → Deposito esterno e merce in viaggio → 1 · Crea il trasferimento', 'Controlla in «Dove si trova?» quanta merce libera c’è nel luogo di partenza.', 'Premi Crea il trasferimento una sola volta; da W100 conferma poi i compiti di prelievo con la pistola RF.', 'Nasce l’ordine di trasferimento UB: da W100 i compiti portano la merce in banchina GI-ZONE. Nessun movimento contabile e nessuna scrittura.', {
      da: 'W100 → D200 per rifornire il deposito esterno; D200 → W100 per riportare la merce nel magazzino principale.',
      materiale: 'Codice del materiale da spostare: deve esserci abbastanza merce libera nel luogo di partenza.',
      qta: 'Quantità da trasferire nell’unità del materiale (pz o kg). Da W100 il prelievo segue il FIFO: prima i pallet più vecchi.',
      data: data, consegna: 'Facoltativa: quando il camion dovrebbe arrivare. Serve all’arretrato: se passa la data e la merce non è arrivata, la riga diventa rossa.'}],
    us: ['trasferimento,data', 'Magazzino → Deposito esterno → 2 · Carica il camion', 'Da W100: tutti i compiti di prelievo del trasferimento confermati in RF (stato «pronto da spedire»).', 'Premi Registra l’uscita 351 quando il camion parte.', 'La merce passa nella zona «merce in viaggio»: non è più nel luogo di partenza e non è ancora arrivata. Il totale contabile non cambia: nessuna scrittura.', {
      trasferimento: 'Trasferimento pronto: la riga mostra numero, da → a, quantità e materiale.', data: data}],
    er: ['trasferimento,qta,data', 'Magazzino → Deposito esterno → 3 · Ricevi all’arrivo', 'Conta la merce scaricata dal camion e confrontala con il trasferimento.', 'Premi Registra l’entrata 101.', 'Il viaggio si chiude: la merce è nel deposito D200, oppure in ricevimento GR-ZONE di W100 con la messa a posto da confermare. Se manca qualcosa la differenza va nella 999. Nessuna scrittura.', {
      trasferimento: 'Trasferimento in viaggio da ricevere.', qta: 'Quantità davvero contata all’arrivo. Vuoto = tutta quella partita. Meno = differenza nella zona 999, da registrare con l’inventario.', data: data}],
    sm: ['materiale,minimo,massimo', 'Magazzino → Scorta minima e riordino', 'Scegli il materiale; scrivi la quantità minima sotto la quale va riordinato e, se vuoi, la massima a cui riportarlo. Usa l’unità del materiale (FERRO: kg).', 'Premi Salva la scorta minima una sola volta; per toglierla scrivi 0 e lascia vuota la massima.', 'Cambia solo il parametro del materiale: nessun movimento, nessuna scrittura e nessun ordine automatico. Leggi semaforo e proposta di riordino nella tabella: l’ordine (ME51N/ME21N o CO01) resta una decisione da fare a mano.', {
      materiale: 'Codice del materiale da controllare: FERRO si compra (proposta di acquisto), transenne e kit si producono (proposta di produzione).',
      minimo: 'Scorta minima o punto di riordino, nell’unità del materiale: quando libera + in arrivo scende sotto questo numero il sistema propone di riordinare. 0 = nessun controllo.',
      massimo: 'Facoltativa: la quantità a cui riportare la scorta con il riordino (proposta = massima − libera − in arrivo). Vuota = si riporta solo al minimo. Non può essere sotto la minima.'}],
    rf: ['trasporto,data|trasporto,data,ora', 'Innovazione → RFID (simulato)', 'Prima crea il trasporto con colli SSCC.', 'Scegli il trasporto e fai passare il carrello dal varco simulato.', 'Registra il carico dei colli come la lettura RF, non la partenza o il 601. Nessun lettore o servizio esterno reale.', {trasporto: 'Trasporto in carico i cui tag EPC derivano dagli SSCC.',ora:'Ora HH:MM della lettura se il trasporto ha una baia prenotata.', data: data}]
  };
  function guida(r, pref) {
    return '<div class="wms-guida-modulo lab-nota" data-wms-guida="' + esc(pref) + '"><ol>' +
      ['Ingresso: ' + r[1], 'Campi: ' + r[2], 'Conferma: ' + r[3], 'Risultato da verificare: ' + r[4]].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>';
  }
  L.modulo = function (pref, campi, pulsanti) {
    var html = originale.apply(this, arguments), r = regole[pref], firma = campi.map(function (c) { return c[0]; }).join(',');
    // Anche ia/rg/sl/on hanno firme comuni: verifica inoltre il pulsante reale.
    var azioni = pulsanti.map(function (p) { return p[1]; }).join(' ');
    if (!r || (r[0] !== null && r[0].split('|').indexOf(firma)<0) ||
        (pref === 'ia' && !/blocca le ubicazioni/.test(azioni)) ||
        (pref === 'rg' && !/differenze/.test(azioni)) ||
        (pref === 'ic' && !campi.some(function (c) { return c[0] === 'contatore'; })) ||
        (pref === 'vl' && !/consegna/i.test(azioni))) return html;
    var box = document.createElement('div'); box.innerHTML = html;
    campi.forEach(function (c) {
      var testo = r[5][c[0]];
      if (!testo && pref === 'ic') testo = /^r\d+$/.test(c[0]) ? 'Quantità effettivamente contata nell’unità del materiale. Scrivi 0 se vuota: vuoto significa non ancora contata, non zero.' : 'Codice del materiale realmente trovato nell’ubicazione vuota; compila se la quantità è maggiore di zero.';
      if (!testo) return;
      var input = box.querySelector('#' + pref + '-' + c[0]), id = 'wms-aiuto-' + pref + '-' + c[0];
      if (!input) return;
      input.setAttribute('aria-describedby', id);
      var aiuto = document.createElement('small'); aiuto.id = id; aiuto.className = 'wms-aiuto-campo lab-nota'; aiuto.style.display = 'block'; aiuto.textContent = testo;
      input.parentNode.appendChild(aiuto);
    });
    return guida(r, pref) + box.innerHTML;
  };
  var percorso = {
    scwm: 'Monitor EWM: a sinistra l\'albero (consegne in entrata e in uscita, ordini di magazzino, compiti, stock, risorse, avvisi), a destra la tabella del nodo scelto. Sotto: assegna un ordine di magazzino a un magazziniere e confermalo intero con /SCWM/TO_CONF. Poi controlla nel nodo Avvisi che IM e EWM quadrino.',
    ewm: 'Leggi la tabella riga per riga: a sinistra il codice del WM classico (ECC), al centro quello di EWM in S/4HANA, a destra la pagina del simulatore dove fai la stessa cosa → poi rispondi alle 8 domande in fondo: per ogni attività scegli il codice EWM giusto e premi «Verifica»; se sbagli, leggi il perché.',
    struttura: 'Controlla la situazione iniziale → scegli la data → attiva W100 → verifica UdC iniziali e Monitor. L’attivazione distribuisce stock esistente: non è MIGO 101. Non caricare scenari sostitutivi per ottenere una semplice guida.',
    mappa: 'Per sapere DOVE SI TROVA un articolo sceglilo nel menu «Dove si trova?»: le sue ubicazioni si colorano e la tabella dice quali sono libere da prelevare e quali sono bloccate, impegnate o in un’area di passaggio. Oppure tocca un’ubicazione → leggi materiale, quanto, quantità e UdC → controlla compiti da/a → per spostare vai a Compiti, non modificare un saldo. Bordo di arrivo = destinazione impegnata, non merce già presente.',
    allocare: 'Scegli la data di oggi → leggi le UdC arrivate e non ancora messe a scaffale (ricevimento, resi, merce sbloccata) con la destinazione proposta e i giorni di attesa → premi «Metti a posto»: si apre la pistola RF con quel compito → conferma origine, UdC e destinazione. La pagina non sposta niente da sola.',
    arretrato: 'Scegli la data di oggi → leggi in rosso chi è IN RITARDO e in giallo/arancio chi scade nei prossimi giorni: consegne ai clienti, arrivi dai fornitori, ordini di produzione, compiti di magazzino ancora aperti → parti dalle righe rosse. È solo una lettura: per recuperare si usano le pagine di consegna, entrata merci, produzione e la pistola RF.',
    giornale: 'Sola lettura: scegli una fase in alto (nascita, acquisti, scarti, produzione, spedizione, inventario) e leggi ogni scrittura: conti in Dare e in Avere, importi e il riquadro verde «Perché». Poi guarda che cosa NON scrive niente e i saldi finali del magazzino.',
    depositi: 'Crea il trasferimento (UB) → da W100 conferma i prelievi con la pistola RF → registra l’uscita 351: la merce è SUL CAMION, né qua né là → all’arrivo registra l’entrata 101 → controlla la tabella per luogo: W100 + in viaggio + D200 = totale contabile. Nessuna scrittura: la merce cambia posto, non proprietario.',
    scorte: 'Scegli il materiale → scrivi scorta minima (e massima) → Salva → leggi il semaforo: libera + in arrivo sotto il minimo = SOTTO SCORTA con la quantità da riordinare. Il sistema propone, non ordina: la richiesta d’acquisto o l’ordine di produzione si fanno a mano.',
    compiti: 'Scegli approvvigionamento produzione o trasferimento → compila il modulo relativo → crea il compito → esegui RF → verifica ubicazione e Monitor. Non duplicare i compiti già aperti.',
    rf: 'Scegli risorsa e data → Compiti: origine, UdC (il materiale è accettato come alternativa), quantità, destinazione → Conferma → verifica coda e Mappa. Carico legge SSCC, Interroga legge ubicazione/UdC e non modifica nulla, Inventario registra la conta di documenti già attivi.',
    monitor: 'Scegli il giorno operativo → intervieni sulle eccezioni → confronta posti fisici e prenotati → verifica saturazione delle baie, coda delle consegne e produttività per risorsa → controlla quadratura IM–WMS. Il giorno filtra le conferme e l’anzianità, non ricostruisce giacenze storiche.',
    etichette: 'Scegli ubicazioni o UdC → controlla il codice e il contenuto → Stampa → usa le etichette nelle scansioni RF. Stampare non crea né sposta merce; SSCC dei colli si crea invece in Spedizione → Imballo.',
    bloccato: 'Seleziona UdC e quantità → 344 → conferma BLOCCO verso Q-ZONE in RF → decidi 343 con ritorno a scaffale oppure 555 con costo. Non confondere la quarantena con il blocco ubicazione per inventario.',
    lotti: 'Filtra materiale e lotti esauriti → Traccia per vedere monte e valle → scegli una consegna per un reclamo simulato oppure cerca un numero di serie → Visualizza. Queste consultazioni non movimentano stock e non inviano comunicazioni reali.'
  };
  function pagina(nome) {
    return '<section class="wms-guida-pagina lab-nota" aria-label="Guida operativa WMS"><h3>Passo passo · WMS Academy</h3><p>' + esc(percorso[nome] || percorso.compiti) + '</p>' +
      '<details><summary>Intero percorso: MIGO, giacenze, impegni e movimenti fisici</summary>' +
      '<p><b>AMBIENTE FORMATIVO — DATI SIMULATI.</b> Nessuna spedizione, lettura hardware o azione esterna reale.</p>' +
      '<p><b>Materiale</b> = che cosa; <b>lotto</b> = origine comune; <b>numero di serie</b> = singolo pezzo; <b>quanto</b> = riga di stock per materiale/UdC/ubicazione/data; <b>UdC</b> = pallet, fascio o cassone interno; <b>SSCC</b> = collo di spedizione. Non sono codici intercambiabili.</p>' +
      '<p><b>Giacenza IM</b> = quantità contabile totale. <b>Giacenza WMS</b> = somma dei quanti in tutte le aree. <b>Impegni commerciali/ATP</b> e <b>quantità riservate da compiti aperti</b> sono controlli diversi: stock esistente non significa tutto prelevabile. I compiti riservano i quanti; il FIFO esclude quantità già riservate e ubicazioni bloccate. La merce in Q-ZONE non è stock libero. Una destinazione impegnata non è ancora una giacenza fisica.</p>' +
      '<ol><li><b>Ricevimento:</b> Acquisti → ordine rilasciato → Entrate MIGO 101: ordine, quantità contata, DDT, lotto, danni e data → Registra → controlla IM e compiti. Parte buona in GR-ZONE; danneggiati in Q-ZONE.</li>' +
      '<li><b>Deposito:</b> Magazzino → RF → leggi origine GR-ZONE, UdC, quantità intera e destinazione proposta → Conferma PUTAWAY → verifica Mappa. 001 scaffali; 002 catasta ferro. MIGO 101 non equivale a deposito già eseguito.</li>' +
      '<li><b>Spostamenti UdC:</b> Mappa/Interroga → scegli UdC senza compiti → Compiti → destinazione e motivo → Crea → RF → Conferma → nuova ubicazione, stesso totale IM.</li>' +
      '<li><b>Fabbisogni produzione:</b> ordine rilasciato → Compiti → ordine, quantità componente, data → STAGING FIFO → RF verso PSA-L1 → Produzione → MIGO 261 per il consumo. Il fabbisogno totale non sottrae automaticamente staging già fatti: evita duplicazioni; PSA può contenere scorta condivisa.</li>' +
      '<li><b>Produzione:</b> dopo lavorazioni richieste, MIGO 101 del prodotto → GR-ZONE → PUTAWAY RF → scaffale. Non effettuare una seconda entrata contabile per mettere a posto.</li>' +
      '<li><b>Picking:</b> ordine cliente → consegna → PICK (oppure rilascio ondata) → RF da scaffale a GI-ZONE → prelievo completo. Quantità ridotta solo per PICK/STAGING: registra la differenza in 999, crea compiti per la scorta disponibile. Se manca ancora merce, non ripetere la conferma: usa Compiti → Recupero prelievi incompleti dopo aver reso disponibile altra scorta.</li>' +
      '<li><b>Packing e ship:</b> Spedizione → Imballo → consegna, imballo, pezzi/collo → SSCC → Trasporti → consegne, vettore e dati sintetici → carica ogni SSCC in RF o RFID simulato → partenza/601 → controlla DDT e costo del venduto. Uscita diretta da Vendite è alternativa, non una seconda uscita.</li>' +
      '<li><b>Blocchi e quarantena:</b> 344 cambia tipo stock, RF porta in Q-ZONE, 343 libera e crea ritorno; 555 rottama con riduzione quantità e costo. Il blocco inventario riguarda invece l’ubicazione durante la conta.</li>' +
      '<li><b>Inventario:</b> crea documento → attiva/blocca ubicazioni → conta cieca (0 = vuota, vuoto = non contata) → eventuale riconta → LI20 aggiorna scaffale e DIFF mantenendo IM → LI21 solo se differenze per allineare contabilità (711/712).</li>' +
      '<li><b>Innovazione:</b> Slotting crea trasferimenti da confermare; Ondate raggruppa PICK; Cross-docking sostituisce PUTAWAY con PICK idonei GR-ZONE → GI-ZONE; RFID simula il carico, non il 601.</li></ol>' +
      '<h4>Esercizio breve verificabile: sposta senza caricare due volte</h4><ol>' +
      '<li>Apri Monitor e annota la giacenza IM del materiale scelto. In Mappa scegli un’UdC esistente senza compiti aperti e annota codice, quantità e ubicazione di origine.</li>' +
      '<li>In Compiti → Trasferimento compila UdC con quel codice, destinazione con un posto libero dello stesso tipo (o lascia vuoto per proposta), motivo con riordino didattico, data con una data valida dell’esercizio. Premi Crea compito una sola volta.</li>' +
      '<li>Prima della conferma verifica che l’UdC risulti ancora all’origine e la quantità impegnata dal compito; la destinazione risulta prenotata. Non fare MIGO: la merce esiste già.</li>' +
      '<li>In RF scegli risorsa e data non precedente al compito; leggi origine → UdC → quantità intera → destinazione. Premi Conferma (o Invio sull’ultimo campo).</li>' +
      '<li>Risultato atteso: compito confermato, UdC nella destinazione, stessa quantità e giacenza IM di partenza, nessuna nuova scrittura contabile, Monitor in quadratura. Per il fabbisogno di produzione usa invece STAGING e solo dopo il 261: non è questo trasferimento di riordino.</li></ol>' +
      '<p><b>Verifica finale:</b> compiti previsti confermati, UdC nella destinazione, nessun doppio 101/261/601, bloccato separato dal libero, DIFF trattata, Monitor con IM = WMS. Un errore si legge e si corregge nel relativo flusso: non serve alcun reset.</p></details></section>';
  }
  function rfCampi(radice) {
    var testi = {
      lm: 'Filtra i lotti per codice materiale; tutti non applica il filtro. È una consultazione: non cambia giacenze.',
      le: 'Seleziona per includere lotti con quantità esaurita: serve a ricostruire la storia, non li rende disponibili.',
      lc: 'Seleziona la consegna del reclamo sintetico per risalire ai lotti e alle colate; non invia richiami reali.',
      sn: 'Numero di serie del singolo pezzo, per esempio SN000001. Premi Visualizza o Invio; non inserire un lotto o una UdC.',
      cosa: 'Scegli se stampare codici ubicazione oppure UdC presenti; il comando Stampa non crea stock.',
      'et-codice': 'Scegli il singolo codice da stampare (un’ubicazione o una UdC): la stampa contiene soltanto quell’etichetta e non sposta merce.',
      'rf-ris': 'Magazziniere simulato che esegue o conta; questa scelta non assegna automaticamente tutti i compiti.',
      'rf-data': data,
      'rf-da': 'Leggi il codice esatto dell’origine del compito e premi Invio. La merce resta qui fino alla conferma.',
      'rf-udc': 'Leggi l’etichetta UdC del compito; è accettato anche il suo materiale. Preferisci UdC per identificare il carico.',
      'rf-qta': 'Quantità effettivamente prelevata nell’unità mostrata (kg/pz). PUTAWAY/TRASF/BLOCCO: intera e non modificabile. Solo PICK/STAGING consentono meno: controlla differenza 999 e nuovo compito, non confondere con un trasferimento parziale libero.',
      'rf-a': 'Leggi la destinazione esatta dopo aver portato la merce; Invio sull’ultimo campo conferma. Controlla prima la quantità.',
      'rf-trasporto':'Scegli il camion effettivamente in baia prima di leggere l’SSCC.',
      'rf-ora':'Ora operativa HH:MM obbligatoria per carico con baia prenotata o compito pianificato.',
      'rf-carrello':'Verifica il carrello simulato assegnato al compito; avvia prima della conferma.',
      'rf-sscc': 'Leggi le 18 cifre SSCC di un collo già assegnato al trasporto, poi Invio. Registra carico, non uscita merci 601.',
      'rf-q': 'Codice ubicazione (es. F-01), UdC oppure codice articolo (es. TR-STD), poi Invio: mostra contenuto o tutte le ubicazioni dell’articolo senza spostamenti. Non cerca lotto o SSCC.',
      'dove-mat': 'Scegli il codice dell’articolo da cercare: le sue ubicazioni si colorano sulla mappa e la tabella dice dove prelevare. È una lettura: non sposta niente.',
      'al-data': 'Data di oggi nella simulazione: serve solo a contare i giorni di attesa. Vuota = ultima data di lavoro registrata.',
      'ar-data': 'Data di oggi nella simulazione: il confronto con le date promesse decide rosso (in ritardo), arancio (scade oggi), giallo (entro 3 giorni). Vuota = ultima data di lavoro registrata.',
      'fu-udc': 'Unità di carico da dividere: il frazionamento separa fisicamente una parte del carico, lo stesso lotto resta tracciato.',
      'fu-qta': 'Quantità che passa nella nuova unità di carico, nell’unità di misura del materiale. Deve essere minore di quella presente.',
      'fu-a': 'Ubicazione a scaffale dove metti la nuova unità di carico: compaiono solo posti liberi e non bloccati.',
      'fu-data': 'Data in cui hai diviso fisicamente il carico. Non cambia la giacenza contabile: è un movimento interno.',
      'au-udc': 'Unità di carico che svuoti: tutto il suo contenuto passa nell’altra.',
      'au-dest': 'Unità di carico che riceve: stesso materiale, lotto, documento e data di entrata, e con capacità sufficiente.',
      'au-data': 'Data dell’accorpamento. Dopo ristampa l’etichetta dell’unità di carico che ha ricevuto la merce.',
      'monitor-data': 'Giorno operativo da guardare nel monitor: mostra arrivi, compiti e spedizioni di quella data. È una lettura: non registra niente.',
      'rf-inv': 'Codice ubicazione inclusa in un inventario attivo o in riconta, poi Invio: compaiono le righe da contare.'
    };
    radice.querySelectorAll('input, select').forEach(function (input) {
      var t = testi[input.id] || (/^rf-c\d+$/.test(input.id) ? 'Quantità realmente contata: 0 se vuota. Lascia vuoto soltanto per una riga non ancora contata; Registra la conta salva le righe compilate. L’ultima completa passa a riconta oppure contato, non registra LI21.' : /^rf-m\d+$/.test(input.id) ? 'Materiale trovato in un’ubicazione attesa vuota: codice presente nell’anagrafica; necessario se conti più di zero.' : '');
      var id = 'wms-aiuto-' + input.id;
      if (!t || document.getElementById(id)) return;
      var small = document.createElement('small'); small.id = id; small.className = 'wms-aiuto-campo lab-nota'; small.style.display = 'block'; small.textContent = t;
      input.setAttribute('aria-describedby', id); input.parentNode.appendChild(small);
    });
  }
  return {pagina: pagina, rfCampi: rfCampi};
})();

