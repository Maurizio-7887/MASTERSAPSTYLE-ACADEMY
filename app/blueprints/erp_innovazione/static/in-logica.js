/* SISTEMA INTEGRATO — Innovazione dei sistemi logistici (UF 11): slotting ABC per frequenza di prelievo, prelievo a ondate
   con percorso ottimizzato, cross-docking opportunistico, KPI di magazzino, varco RFID (EPC SSCC-96).
   Distanze orizzontali dal modello W100 condiviso; i sollevamenti sono distinti nei costi. */
window.IN4 = (function () {
  'use strict';
  var L = window.LabMotore, r2 = L.r2;
  var N = function () { return window.SD4.N; }, S = function () { return N().S; }, W = function () { return S().wm; }, WM = function () { return window.WM4; };
  function pos(b) {
    var m = /^(\d\d)-(\d\d)-(\d)$/.exec(b); if (m) return {x: (+m[2]) * 3, y: (+m[1] - 1) * 8, z: (+m[3] - 1) * 2};
    var f = /^F-(\d\d)$/.exec(b); if (f) return {x: (+f[1]) * 3, y: 26, z: 0};
    return {x: 0, y: 0, z: 0};   // GI-ZONE, GR-ZONE e aree interim: alla porta
  }
  var dist = function (a,b) { var r=WM().tragitto(a,b);return r?r.metri:null; };
  var dPorta = function (b) { return dist('GI-ZONE', b); };
  // percorso di un giro di prelievo: dalla porta, ubicazioni nell'ordine dato, ritorno alla porta
  function percorso(bins) { var t=0,da='GI-ZONE';for(var b of bins){var m=dist(da,b);if(m===null)return null;t+=m;da=b;}var r=dist(da,'GI-ZONE');return r===null?null:r2(t+r); }
  // ordine a serpentina: corsie in ordine, campate avanti nelle corsie dispari e indietro nelle pari
  function serpentina(bins) {
    return bins.slice().sort(function (a, b) { var p = pos(a), q = pos(b); if (p.y !== q.y) return p.y - q.y; var dir = (p.y / 8) % 2 === 0 ? 1 : -1; return dir * (p.x - q.x) || p.z - q.z; });
  }
  // ── slotting: classi ABC per numero di righe di prelievo ──
  function paramSlot(i){
    i=i||{};var data=i.data||WM().oggi()||W().attivo,osservazione=i.osservazione==null?30:L.num(i.osservazione,'Periodo osservazione',1),orizzonte=i.orizzonte==null?30:L.num(i.orizzonte,'Orizzonte',1);
    L.dataOk(data);
    if(!Number.isInteger(osservazione)||!Number.isInteger(orizzonte)||osservazione<1||orizzonte<1||osservazione>365||orizzonte>365)throw Error('Indica da 1 a 365 giorni interi.');
    return {data:data,osservazione:osservazione,orizzonte:orizzonte,da:new Date(Date.parse(data)-(osservazione-1)*864e5).toISOString().slice(0,10)};
  }
  function abcPrelievi(i) {
    var p=paramSlot(i),w=W(),conta={};
    function inPeriodo(d){return d>=p.da&&d<=p.data;}
    Object.keys(S().materiali).filter(function(m){return ['FERT','HAWA'].includes(S().materiali[m].tipo);}).forEach(function(m){conta[m]=0;});
    (w?w.compiti:[]).forEach(function(t){if(t.tipo==='PICK'&&t.stato==='confermato'&&t.qtaEff>0&&inPeriodo(t.confermato)&&conta[t.mat]!==undefined)conta[t.mat]++;});
    S().movimenti.forEach(function(x){if(x.tipo==='601'&&inPeriodo(x.data)&&conta[x.mat]!==undefined&&!(w&&x.data>=w.attivo))conta[x.mat]++;});
    var righe=Object.keys(conta).map(function(m){return {mat:m,righe:conta[m]};}).sort(function(a,b){return b.righe-a.righe||a.mat.localeCompare(b.mat);});
    var tot=righe.reduce(function(t,x){return t+x.righe;},0),cum=0;
    righe.forEach(function(x){x.perc=tot?r2(x.righe/tot*100):0;x.classe=!x.righe?'C':cum<80?'A':cum<95?'B':'C';cum+=tot?x.righe/tot*100:0;x.cum=r2(cum);});
    return righe;
  }
  // Senza storico di prelievi nel periodo il modello economico non ha una frequenza su cui calcolare il ritorno:
  // si applica la regola classica dello slotting didattico (avvicinare alla porta i pallet degli articoli di vendita),
  // come nei corsi in essere. Le righe sono marcate regola:'distanza' e non riportano valori economici.
  function propostaDistanza() {
    var w=W(),u=w.ubicazioni,classi={},conta={};
    Object.keys(S().materiali).filter(function(m){return S().materiali[m].tipo==='FERT';}).forEach(function(m){conta[m]=0;});
    Object.keys(conta).forEach(function(m){classi[m]='A';});   // nessuno storico: tutti gli articoli di vendita trattati come A
    var dP=function(b){var d=dPorta(b);return d===null?Infinity:d;};
    var libere=Object.keys(u).filter(function(b){return u[b].tipo==='001'&&!u[b].blocco&&WM().occupazione(b)===0;}).sort(function(a,b){return dP(a)-dP(b)||(a<b?-1:1);});
    var pallet=WM().quanti(function(q){return q.qta>0&&u[q.ubic]&&u[q.ubic].tipo==='001'&&classi[q.mat]&&!WM().riservato(q.id);});
    pallet.sort(function(a,b){return dP(b.ubic)-dP(a.ubic);});
    var out=[],prese={};
    pallet.forEach(function(q){
      var meglio=libere.find(function(b){return !prese[b]&&dP(b)<dP(q.ubic);});
      if(!meglio)return;
      prese[meglio]=1;libere.push(q.ubic);libere.sort(function(a,b){return dP(a)-dP(b)||(a<b?-1:1);});
      out.push({udc:q.udc,mat:q.mat,classe:classi[q.mat],da:q.ubic,a:meglio,prima:dPorta(q.ubic),dopo:dPorta(meglio),risparmio:dP(q.ubic)-dP(meglio),regola:'distanza',prelievi:null,risparmioEuro:0,costoTrasferimento:0,netto:0,metriOrizzonte:null,giorniPayback:null});
    });
    return out;
  }
  function propostaSlotting(i) {
    var p0=paramSlot(i);if(!abcPrelievi(p0).some(function(x){return x.righe>0;}))return propostaDistanza();
    return propostaEconomica(i);
  }
  function propostaEconomica(i) {
    var p=paramSlot(i),w=W(),u=w.ubicazioni,abc={},quantita={};
    abcPrelievi(p).forEach(function(x){abc[x.mat]=x;});
    var bins=Object.keys(u).filter(function(b){return u[b].tipo==='001'&&!u[b].blocco&&u[b].cap>0&&WM().occupazione(b)===0;});
    var stocked=WM().quanti(function(q){return q.qta>0&&q.data<=p.data&&u[q.ubic]&&u[q.ubic].tipo==='001'&&abc[q.mat];});
    stocked.forEach(function(q){quantita[q.mat]=(quantita[q.mat]||0)+1;});
    var candidati=stocked.filter(function(q){return abc[q.mat].righe>0&&abc[q.mat].classe!=='C'&&!u[q.ubic].blocco&&!WM().riservato(q.id)&&q.udc;});
    var moves=[];
    // Ogni UdC è consegnata prima del prossimo viaggio. Ripartizione uniforme dei prelievi tra UdC dello stesso articolo.
    candidati.forEach(function(q){
      var frequenza=abc[q.mat].righe/p.osservazione*p.orizzonte/quantita[q.mat];
      var prima=WM().stimaCompito({da:q.ubic,a:'GI-ZONE'},'GI-ZONE',p.data,1);
      if(!prima)return;
      bins.forEach(function(b){
        var dopo=WM().stimaCompito({da:b,a:'GI-ZONE'},'GI-ZONE',p.data,1),ric=WM().stimaCompito({da:q.ubic,a:b},'PARCO',p.data,1);
        if(!dopo||!ric)return;
        var req;try{req=WM().requisitoCompito({mat:q.mat,quant:q.id,qta:q.qta,da:q.ubic,a:b});}catch(err){return;}
        if(!Object.values(WM().CARRELLI).some(function(c){return c.profili.includes(req.profilo)&&c.portata>=req.peso;}))return;
        // Il valore monetario include anche salita/discesa; niente trasferimenti senza ritorno economico.
        var risp=r2((prima.costi.totale-dopo.costi.totale)*frequenza),netto=r2(risp-ric.costi.totale);
        var recupero=prima.costi.totale-dopo.costi.totale;
        if(netto>0&&recupero>0)moves.push({udc:q.udc,mat:q.mat,classe:abc[q.mat].classe,da:q.ubic,a:b,prima:dPorta(q.ubic),dopo:dPorta(b),risparmio:dPorta(q.ubic)-dPorta(b),prelievi:r2(frequenza),risparmioEuro:risp,costoTrasferimento:ric.costi.totale,netto:netto,metriOrizzonte:r2((prima.metri-dopo.metri)*frequenza),giorniPayback:r2(ric.costi.totale/(recupero*frequenza)*p.orizzonte)});
      });
    });
    moves.sort(function(a,b){return b.netto-a.netto||String(a.udc).localeCompare(String(b.udc))||a.a.localeCompare(b.a);});
    var out=[],usate=new Set(),origini=new Set();
    moves.forEach(function(x){if(!usate.has(x.a)&&!origini.has(x.udc)){out.push(x);usate.add(x.a);origini.add(x.udc);}});
    return out;
  }
  function applicaSlotting(i) {
    WM().richiesto();var n=N(),data=n.data(i.data),p=propostaSlotting(i),snapshot=JSON.parse(JSON.stringify(S()));
    try {
      p.forEach(function(x){WM().trasferisci({udc:x.udc,a:x.a,motivo:'slotting classe '+x.classe,data:data},{differisciSalvataggio:true});});
      W().slottingVerificato=data;n.salva();
    }catch(err){var s=S();Object.keys(s).forEach(function(k){delete s[k];});Object.assign(s,snapshot);throw err;}
    return p.length?'<p class="lab-nota">Creati '+p.length+' compiti di trasferimento: '+p.map(function(x){return x.mat+' '+x.da+' → '+x.a;}).join(' · ')+'. Confermali con la pistola RF.</p>':'<p class="lab-nota">Slotting verificato: nessuno spostamento conveniente o praticabile nel periodo selezionato. Nessun movimento necessario.</p>';
  }
  // ── prelievo a ondate ──
  function impostazioni(i) {
    WM().richiesto(); var w = W();
    w.ondate = i.ondate === true || i.ondate === 'true' || i.ondate === 'si'; w.crossDock = i.crossDock === true || i.crossDock === 'true' || i.crossDock === 'si';
    N().salva();
    return '<p class="lab-nota">Prelievo a ondate: <b>' + (w.ondate ? 'attivo' : 'spento') + '</b> · cross-docking opportunistico: <b>' + (w.crossDock ? 'attivo' : 'spento') + '</b>.</p>';
  }
  function inAttesa() { return S().consegne.filter(function (c) { return c.ondata === 'in attesa' && c.pgi === false; }); }
  function rilasciaOndata(i) {
    WM().richiesto(); var n = N(), data = n.data(i.data), w = W();
    var lista = inAttesa(); if (!lista.length) throw Error('Nessuna consegna in attesa di ondata.');
    var snapshot=JSON.parse(JSON.stringify(S()));
    try {
    var nome = 'ONDA-' + ((w.ondateRilasciate || []).length + 1), tutti = [];
    lista.forEach(function (c) { c.ondata = nome; tutti = tutti.concat(WM().creaPrelievo(c, data, nome)); });
    var seq = serpentina(tutti.map(function (t) { return t.da; }).filter(function (b, k, a) { return a.indexOf(b) === k; }));
    tutti.sort(function (a, b) { return seq.indexOf(a.da) - seq.indexOf(b.da); }).forEach(function (t, k) { t.seq = k + 1; });
    var perOrdine = r2(lista.reduce(function (s, c) { return s + percorso(serpentina(tutti.filter(function (t) { return t.consegna === c.numero; }).map(function (t) { return t.da; }))); }, 0));
    var onda = percorso(seq);
    w.ondateRilasciate = (w.ondateRilasciate || []).concat([{nome: nome, data: data, consegne: lista.map(function (c) { return c.numero; }), compiti: tutti.map(function (t) { return t.numero; }), metriOrdine: perOrdine, metriOnda: onda}]);
    n.salva();
    return '<p class="lab-nota">Ondata <b>' + nome + '</b> rilasciata: ' + lista.length + ' consegne, ' + tutti.length + ' compiti ordinati a serpentina. Giro consolidato teorico (non percorrenza del carrello): <b>' + L.n0(onda) + ' m</b> invece di ' + L.n0(perOrdine) + ' m con un giro per ordine (−' + L.n0(perOrdine ? (1 - onda / perOrdine) * 100 : 0) + '%).</p>';
    } catch (err) { var s=S(); Object.keys(s).forEach(function(k){delete s[k];});Object.assign(s,snapshot);throw err; }
  }
  // ── KPI di magazzino ──
  var giorni = function (a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); };
  function kpi() {
    var s = S(), w = W() || {compiti: [], inventari: [], ubicazioni: {}};
    var righeInv = (w.inventari || []).filter(function (d) { return d.stato === 'chiuso'; }).reduce(function (a, d) { return a.concat(d.righe); }, []);
    var esatte = righeInv.filter(function (r) { return (r.conta2 !== null && r.conta2 !== undefined ? r.conta2 : r.conta1) === r.libro; }).length;
    var uscite = s.consegne.filter(function (c) { return c.wm && c.pgi; });
    var perfette = uscite.filter(function (c) { var o = s.ordini.find(function (x) { return x.numero === c.ordine; }); return o && c.qta === o.qta && giorni(o.data, c.pgi) <= 3; });
    var cicli = uscite.map(function (c) { var o = s.ordini.find(function (x) { return x.numero === c.ordine; }); return o ? giorni(o.data, c.pgi) : 0; });
    var put = (w.compiti || []).filter(function (t) { return t.tipo === 'PUTAWAY' && t.stato === 'confermato'; });
    var pick = (w.compiti || []).filter(function (t) { return t.tipo === 'PICK' && t.stato === 'confermato'; });
    var perRis = {}; (w.compiti || []).filter(function (t) { return t.stato === 'confermato'; }).forEach(function (t) { var r = t.risorsa || '(scrivania)'; perRis[r] = (perRis[r] || 0) + 1; });
    var u = w.ubicazioni || {}, b001 = Object.keys(u).filter(function (b) { return u[b].tipo === '001'; });
    var occ = b001.filter(function (b) { return WM().occupazione(b) > 0; }).length;
    var valUscite = s.movimenti.filter(function (x) { return x.tipo === '601' || x.tipo === '261'; }).reduce(function (t, x) { return t - x.qta * s.materiali[x.mat].std; }, 0);
    var valGiac = Object.keys(s.giacenze).reduce(function (t, m) { return t + (s.giacenze[m] || 0) * s.materiali[m].std; }, 0);
    var gg = s.avviato ? Math.max(1, giorni(s.avviato, s.movimenti.reduce(function (d, x) { return x.data > d ? x.data : d; }, s.avviato))) : 1;
    return {accuratezza: righeInv.length ? r2(esatte / righeInv.length * 100) : null, posizioniContate: righeInv.length,
      ordiniPerfetti: uscite.length ? r2(perfette.length / uscite.length * 100) : null, consegneWm: uscite.length,
      cicloMedio: cicli.length ? r2(cicli.reduce(function (a, b) { return a + b; }, 0) / cicli.length) : null,
      dockToStock: put.length ? r2(put.reduce(function (a, t) { return a + giorni(t.creato, t.confermato); }, 0) / put.length) : null,
      distanzaMedia: pick.some(function(t){return dist('GI-ZONE',t.da)!==null;}) ? r2(pick.reduce(function(a,t){var d=dist('GI-ZONE',t.da);return a+(d===null?0:d*2);},0)/pick.filter(function(t){return dist('GI-ZONE',t.da)!==null;}).length) : null, righePrelievo: pick.length,
      saturazione: b001.length ? r2(occ / b001.length * 100) : null, rotazione: valGiac ? r2(valUscite / valGiac) : null,
      copertura: valUscite ? r2(valGiac / (valUscite / gg)) : null, giorniOsservati: gg, perRisorsa: perRis};
  }
  // ── RFID: EPC SSCC-96 dal codice SSCC e lettura di massa al varco della porta ──
  function epc(sscc) {   // urn:epc:id:sscc:<prefisso>.<estensione + seriale>  (la cifra di controllo non entra nell'EPC)
    var pref = sscc.slice(1, 8), ref = sscc.slice(0, 1) + sscc.slice(8, 17);
    return 'urn:epc:id:sscc:' + pref + '.' + ref;
  }
  function varco(i) {
    var SP = window.SP4, t = SP.SP().trasporti.find(function (x) { return x.numero === String(i.trasporto); });
    if (!t) throw Error('Trasporto inesistente.');
    var colli = t.consegne.reduce(function (a, k) { return a.concat(SP.colliDi(k)); }, []).filter(function (x) { return !x.caricato; });
    if (!colli.length) throw Error('Nessun collo da caricare su questo trasporto.');
    var snapshot=JSON.parse(JSON.stringify(S()));
    try {
    var letti = colli.map(function (x) { SP.carica({sscc: x.sscc, trasporto: t.numero, data: i.data,ora:i.ora}, {differisciSalvataggio:true}); x.rfid = epc(x.sscc); return x; });
    t.rfid = (t.rfid || 0) + letti.length; N().salva();
    return '<p class="lab-nota">📡 Varco RFID della porta: letti <b>' + letti.length + ' tag in un passaggio</b> (circa 1 secondo), senza aprire né girare i pallet: ' + letti.map(function (x) { return x.rfid; }).join(' · ') + '. Con il barcode sarebbero ' + letti.length + ' letture una per una (circa ' + letti.length * 15 + ' secondi).</p>';
    } catch (err) { var s=S(); Object.keys(s).forEach(function(k){delete s[k];});Object.assign(s,snapshot);throw err; }
  }
  return {pos: pos, dist: dist, dPorta: dPorta, percorso: percorso, serpentina: serpentina, abcPrelievi: abcPrelievi, propostaSlotting: propostaSlotting, propostaEconomica: propostaEconomica, propostaDistanza: propostaDistanza, applicaSlotting: applicaSlotting,
    impostazioni: impostazioni, inAttesa: inAttesa, rilasciaOndata: rilasciaOndata, kpi: kpi, epc: epc, varco: varco};
})();
