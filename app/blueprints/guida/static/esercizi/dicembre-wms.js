/* Esercitazione «Dicembre: dalla costituzione alla riapertura» sul sistema integrato con il WMS attivo.
   L'azienda nasce il 01/12/2026 da zero: capitale, macchinari, affitto del capannone (cauzione e trimestre anticipato), assicurazione, ferro, un ordine transenna
   con tre fasi e WIP analitico, un semilavorato autonomo a scorta, consegna con picking WMS, fatture,
   anticipo su fatture, pagamenti, sopravvenienza, cessioni con plus e minusvalenza, stipendi, ratei e risconti,
   ammortamenti, IVA, imposte, chiusura, riapertura e primi giorni di gennaio 2027.
   Date e numeri appartengono all'azienda didattica. */
(function () {
  'use strict';
  // guida punto per punto: MIGO 101 (entrata del ferro) e F-53 (pagamento al fornitore). Vedi pannello.js: p.punti
  function PMIGO(riga, fatto) {
    var f = function (x) { return Object.assign({fatto: fatto}, x); };
    return [
      f({t: 'scelta', sel: '#mi-ordine', nome: 'Ordine d’acquisto', valore: '4500000001', serve: 'La merce si riceve sempre «contro un ordine»: scegli quello del ferro. Così il programma sa fornitore, prezzo e quantità attesi.'}),
      f({t: 'leggi', sel: '#mi-qta', nome: 'Quantità contata', serve: 'Lasciala VUOTA se è arrivato tutto come da DDT: il programma carica l’intero residuo. Scrivi un numero solo se il magazziniere ha contato di meno.'}),
      f({t: 'campo', sel: '#mi-ddt', nome: 'Numero DDT del fornitore', valore: riga.ddt, serve: 'Il documento di trasporto che accompagna la merce: è la prova di che cosa è arrivato e da chi. Serve per ritrovare il carico se c’è un reclamo.'}),
      f({t: 'campo', sel: '#mi-lotto', nome: 'Lotto (colata)', valore: riga.lotto, serve: 'Il numero di colata del certificato del fornitore: tiene la tracciabilità del materiale (da quale colata viene ogni pezzo).'}),
      f({t: 'campo', sel: '#mi-danneggiati', nome: 'Di cui danneggiati', valore: riga.dann, serve: 'Quanti kg sono arrivati rovinati. Sono DENTRO i 3.000 ricevuti, non in più. Entrano in stock bloccato (quarantena) e non si useranno finché non c’è il reclamo.'}),
      f({t: 'campo', sel: '#mi-danno', nome: 'Descrizione del danno', valore: riga.danno, serve: 'Che cosa è successo: resta scritto e servirà per il reclamo al fornitore.'}),
      f({t: 'campo', sel: '#mi-data', nome: 'Data di registrazione', valore: riga.data, serve: 'Il giorno in cui la merce è arrivata davvero: da qui decide la competenza del magazzino.'}),
      f({t: 'pulsante', sel: '[data-prefisso="mi"] [data-azione="mi"]', nome: 'Registra entrata', serve: 'Registra il carico: il magazzino sale e nasce il debito presunto verso il fornitore (conto 22 «fatture da ricevere»).', finale: true})
    ];
  }
  // VF01: stesso tutor contestuale usato dai pagamenti, senza rivelare la soluzione contabile.
  // I selettori corrispondono ai campi reali di erp_vendite/static/sd-pagine.js.
  function PVF(rif, numero, cliente) {
    var completata = function(h) { return !!fattura(h, rif); };
    return [
      {t:'scelta',sel:'#vf-consegna',nome:'Consegna da fatturare',valore:numero,
       serve:'Scegli la consegna '+numero+' di '+cliente+'. La fattura deve partire da questa consegna già uscita dal magazzino, non da una consegna dell’altro cliente.',fatto:completata},
      {t:'campo',sel:'#vf-data',nome:'Data della fattura',valore:'2026-12-15',
       serve:'Imposta il 15/12/2026. È la data contabile della fattura e deve essere coerente con la consegna e il periodo dell’esercizio.',fatto:completata},
      {t:'pulsante',sel:'[data-prefisso="vf"] [data-azione="vf"]',nome:'Crea e contabilizza',
       serve:'Premi una volta dopo aver verificato consegna e data. Il sistema genera la fattura e la registrazione contabile; poi ricostruisci personalmente Dare, Avere e importi nel laboratorio di ragioneria.',fatto:completata,finale:true}
    ];
  }

  function PPAGA(forn, nome, doc, data, fatto, nota) {
    var f = function (x) { return Object.assign({fatto: fatto}, x); }, p = [
      f({t: 'scelta', sel: '#pg-fornitore', nome: 'Fornitore', valore: forn, serve: 'Scegli ' + forn + ' ' + nome + '. ATTENZIONE: il modulo propone da solo il primo fornitore con debiti aperti, che spesso NON è quello giusto. Se sbagli fornitore, paghi un debito che non è quello della fattura.'})];
    if (doc) p.push(f({t: 'campo', sel: '#pg-documento', nome: 'Fattura da pagare', valore: doc, serve: 'Il numero della fattura che stai pagando: chiude proprio quella voce nel debito del fornitore. Deve essere una fattura di ' + nome + '.'}));
    p.push(f({t: 'leggi', sel: '#pg-importo', nome: 'Importo', serve: nota || 'Lascialo vuoto: il programma paga tutto il debito aperto verso questo fornitore.'}),
      f({t: 'campo', sel: '#pg-data', nome: 'Data del bonifico', valore: data, serve: 'Il giorno in cui la banca addebita: la banca scende da quella data.'}),
      f({t: 'pulsante', sel: '[data-prefisso="pg"] [data-azione="pg"]', nome: 'Registra il pagamento', serve: 'Registra: D 20 Debiti verso fornitori / A 10 Banca. Controlla poi che il debito del fornitore scenda a zero.', finale: true}));
    return p;
  }

  // guida punto per punto del passo «ordina il ferro» + conferma d'ordine del fornitore (vedi pannello.js: p.punti)
  function PME(data, qta, prezzo, trova) {
    var ord = function (h) { try { return trova(h); } catch (e) { return null; } }, conf = function (h) { var o = ord(h); return !!o && !!o.conferma && o.conferma.stato !== 'revocata'; }, esiste = function (h) { return !!ord(h); };
    var c = function (sel, nome, valore, serve, x) { return Object.assign({t: 'campo', sel: sel, nome: nome, valore: valore, serve: serve, fatto: esiste}, x || {}); };
    return [
      {t: 'scelta', sel: '#me-fornitore', nome: 'Fornitore', valore: 'F100', serve: 'F100 Acciaierie Umbre è il fornitore del ferro: l’ordine è un impegno verso di lui.', fatto: esiste, controlla: true},
      {t: 'scelta', sel: '#me-materiale', nome: 'Materiale', valore: 'FERRO', serve: 'Cosa stai comprando: il ferro è la materia prima di transenne e kit.', fatto: esiste, controlla: true},
      c('#me-qta', 'Quantità', String(qta), 'Quanti kg ordini. È una quantità d’ordine: la merce non è ancora arrivata e non scrivi nulla in contabilità.'),
      c('#me-prezzo', 'Prezzo netto €/unità', prezzo, 'Scrivi ' + prezzo + ' nella casella Prezzo netto €/unità. È il prezzo di acquisto di un kg di ferro concordato con Acciaierie Umbre, non il totale dell’ordine. Quantità ' + qta + ' kg × prezzo unitario ' + prezzo + ' = ' + (qta * Number(prezzo.replace(',', '.'))).toLocaleString('it-IT', {minimumFractionDigits:2}) + ' di imponibile. Conferma il valore anche se è già presente.', {controlla:true, verificaValore:true}),
      c('#me-data', 'Data', data, 'La data dell’ordine: serve alla competenza e per stabilire gli eventi successivi (consegna, fattura).'),
      {t: 'pulsante', sel: '[data-prefisso="me"] [data-azione="me"]', nome: 'Salva ordine', serve: 'Crea l’ordine d’acquisto e gli dà il numero 4500000001.', fatto: esiste},
      {t: 'scelta', sel: '#cf-ordine', nome: 'Ordine inviato', valore: '4500000001', serve: 'Ora simula la risposta del fornitore: scegli l’ordine di cui ti è tornata la conferma.', fatto: conf},
      {t: 'campo', sel: '#cf-rif', nome: 'Riferimento della conferma', valore: 'CONF-001', serve: 'Il numero (o la data) del documento con cui il fornitore ti conferma che accetta ordine, prezzo e quantità.', fatto: conf},
      {t: 'pulsante', sel: '[data-prefisso="cf"] [data-azione="cf"]', nome: 'Registra la conferma tornata', serve: 'Da questo momento l’ordine non è più «⏳ in attesa»: il fornitore lo ha accettato. Se prezzo o quantità confermati fossero diversi, il programma te lo segnalerebbe prima che arrivi la merce.', fatto: conf, finale: true}
    ];
  }

  // Non reinterpretare le aziende già costituite con il precedente modello a tre ordini.
  var corrente = null;
  try {
    corrente = typeof window.MSA_STATO_CORRENTE === 'function' ? window.MSA_STATO_CORRENTE() : window.MSA_STATO_CORRENTE;
    if (!corrente && window.MSA_GUIDA && window.MSA_GUIDA.chiave) corrente = JSON.parse(window.localStorage.getItem(window.MSA_GUIDA.chiave) || 'null');
  } catch (e) { /* Un salvataggio non leggibile non va alterato dalla guida. */ }
  if (corrente && corrente.costituzione && corrente.produzioneModello !== 'wip-fasi-v1' && window.MSA_ESERCIZIO_DICEMBRE_LEGACY) {
    window.MSA_ESERCIZIO = window.MSA_ESERCIZIO_DICEMBRE_LEGACY;
    return;
  }
  var D='erp_dati.', M='erp_magazzino.', A='erp_acquisti.', P='erp_produzione.', C='erp_costi.', V='erp_vendite.', X='erp_spedizione.', T='erp_tesoreria.', F='erp_fi.', K='erp_cespiti.', H='erp_chiusura.', Y='erp_paghe.', I='erp_inventario.', Z='erp_innovazione.';
  // FB60: il passo è fatto solo se la fattura c'è, non è stornata e ha il totale giusto (un importo sbagliato si storna con FB08 e si rifà)
  function fb60ok(h,rif,totale){
    // importo sbagliato: blocca solo finché la fattura non è pagata (si corregge con FB08 e si rifà);
    // una fattura già pagata non si storna più, quindi non deve fermare chi è andato avanti
    var pagata=function(f){return (h.S.registrazioni || []).some(function(r){return r.tipo==='PAGAMENTO_FORNITORE' && !r.stornato && !r.stornoDi && String(r.descrizione||'').toUpperCase().indexOf('FATTURA '+String(f.rif).toUpperCase()+':')>=0;});};
    return (h.S.fatturePassive || []).some(function(f){return String(f.rif||'').trim().toUpperCase()===rif && !f.stornata && (Math.abs((f.totale||0)-totale)<0.01 || pagata(f));});}
  var regs = function(h) { return h.S.registrazioni || []; };
  // prima nota libera: tutte le righe indicate presenti nello stesso documento della data (conto, dare/avere, importo)
  var primaNota = function(h,data,righe) { return regs(h).some(function(r){ if (r.data!==data || r.stornato || r.stornoDi) return false; return righe.every(function(x){ return (r.righe||[]).some(function(y){ return y.conto===x[0] && y.dareAvere===x[1] && Math.abs(y.importo-x[2])<0.005; }); }); }); };
  // ── 16d · febbraio 2027: secondo lotto di 100 transenne per l'estero ──
  var acqFeb = function(h) { return (h.S.acquisti || []).find(function(o){return o.materiale==='FERRO' && o.qta===1000 && o.data==='2027-02-01';}); };
  var prodFeb = function(h) { return (h.S.produzione || []).find(function(o){return o.materiale==='TR-STD' && o.qta===100 && o.data.slice(0,7)==='2027-02';}); };
  var eventoFeb = function(h,tipo) { var o=prodFeb(h); return !!o && o.eventi.some(function(e){return e.tipo===tipo && !e.stornato;}); };
  var faseFeb = function(h,nome) { var o=prodFeb(h); return !!o && o.eventi.filter(function(e){return e.tipo==='CO11N' && e.fase===nome && !e.stornato;}).reduce(function(q,e){return q+(e.qta || 0);},0)>=o.qta; };
  var stagingFeb = function(h) { var o=prodFeb(h); return ((h.S.wm || {}).compiti || []).filter(function(t){return t.tipo==='STAGING' && t.stato!=='annullato' && !!o && t.ordine===o.numero;}); };
  var traspDi = function(h,c) { return (((h.S.sped || {}).trasporti) || []).find(function(t){return !!c && t.consegne.indexOf(c.numero)>=0;}); };
  var incassoDa = function(h,cli,imp,data) { return regs(h).some(function(r){return r.tipo==='INCASSO' && r.data===data && (r.righe||[]).some(function(x){return x.conto==='11' && x.partner===cli && Math.abs(x.importo-imp)<0.01;});}); };
  // documento in valuta (modulo Valute) del partner, importo in valuta e data
  var fxDoc = function(h,lato,partner,importo,data) { return (((h.S.fx||{}).documenti)||[]).find(function(d){ return d.lato===lato && d.partner===partner && Math.abs(d.importo-importo)<0.005 && d.data===data && !d.stornata; }); };
  var reg = function(h,tipo,data) { return regs(h).some(function(r){return r.tipo===tipo && (!data || r.data===data);}); };
  var saldo = function(h,c,alla,partner) { return Math.round(regs(h).reduce(function(s,r){if(alla && r.data>alla)return s;if(r.chiusura==='stato patrimoniale'||r.chiusura==='epilogo'||r.chiusura==='riapertura')return s;return s+(r.righe || []).filter(function(x){return x.conto===c && (!partner || x.partner===partner);}).reduce(function(t,x){return t+(x.dareAvere==='DARE'?x.importo:-x.importo);},0);},0)*100)/100; };
  var cesp = function(h,d) { return (h.S.cespiti || []).find(function(c){return String(c.descrizione||"").trim().toLowerCase()===String(d).toLowerCase();}); };
  // F-90: la spunta deve seguire il documento e il cespite REALMENTE salvati,
  // non un'etichetta digitata con identici accenti/spazi rispetto alla guida.
  // Mai convalidare soltanto il costo: potrebbe essere un altro bene.
  var normalizzaCespite = function(x) {return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');};
  var cespiteAcquistato = function(h,rif,descrizione,costo,classe) {
    var items = h.S.cespiti || [], scritture = h.S.registrazioni || [], ref = normalizzaCespite(rif);
    return items.some(function(c) {
      if (Math.abs(Number(c.costo)-costo)>0.011 || c.classe!==classe || c.acquisto!=='2026-12-01') return false;
      var stessaFattura = normalizzaCespite(c.fattura)===ref;
      var stessoBene = normalizzaCespite(c.descrizione)===normalizzaCespite(descrizione);
      if (!stessaFattura && !stessoBene) return false;
      return scritture.some(function(r) {
        return r.tipo==='FATTURA_CESPITE' && (String(r.numero)===String(c.contabile) ||
          (normalizzaCespite(r.rif)===normalizzaCespite(c.fattura) && r.data===c.acquisto));
      });
    });
  };
  // l'ordine si riconosce dal riferimento cliente (senza badare a maiuscole, spazi e trattini) oppure, se l'allievo lo ha scritto diverso o vuoto,
  // da cliente + materiale + quantità: un riferimento scritto a modo suo non deve fermare l'esercizio
  var ORDINI_ATTESI = {'KRAUS-60':['C520','TR-STD',60],'LIBERTY-40':['C530','TR-STD',40],'BETA-180': ['C100', 'TR-STD', 180], 'DELTA-120': ['C200', 'TR-STD', 120]};
  var norm = function(t) { return String(t == null ? '' : t).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var ordine = function(h,rif) {
    var lista = h.S.ordini || [], a = ORDINI_ATTESI[rif];
    return lista.find(function(o){return norm(o.rif)===norm(rif);}) ||
      (a && lista.find(function(o){return o.cliente===a[0] && o.materiale===a[1] && Number(o.qta)===a[2];}));
  };
  var consegna = function(h,rif) { var o=ordine(h,rif); return o && (h.S.consegne || []).find(function(c){return c.ordine===o.numero && c.wm;}); };
  var fattura = function(h,rif) { var c=consegna(h,rif); return c && (h.S.fatture || []).find(function(f){return f.tipo==='F2' && f.consegna===c.numero;}); };
  var prod = function(h,mat) { var ordini = (h.S.produzione || []).filter(function(o){return o.materiale===mat && String(o.data||'').slice(0,7)==='2026-12';}); var atteso = mat==='TR-STD' ? 300 : mat==='SL-TAGLIO' ? 20 : null; /* più ordini giusti (es. CO01 premuto due volte): vale quello su cui l'allieva lavora davvero, cioè con compiti di magazzino o movimenti; prima la guida sorvegliava l'altro e il passo non si spuntava mai */ var usati = atteso===null ? [] : ordini.filter(function(o){return Number(o.qta)===atteso && (((h.S.wm||{}).compiti||[]).some(function(t){return t.ordine===o.numero && t.stato!=='annullato';}) || (o.eventi||[]).some(function(e){return e.tipo!=='creazione' && e.tipo!=='rilascio';}));}); if (usati.length===1 && ordini.filter(function(o){return Number(o.qta)===atteso;}).length>1) return usati[0]; return atteso===null ? ordini[0] : ordini.find(function(o){return Number(o.qta)===atteso && o.data===(mat==='TR-STD'?'2026-12-07':'2026-12-12') && (mat!=='TR-STD'||o.fine==='2026-12-12');}) || ordini.find(function(o){return Number(o.qta)===atteso;}); };
  var evento = function(h,mat,tipo) { var o=prod(h,mat); return !!o && o.eventi.some(function(e){return e.tipo===tipo && !e.stornato;}); };
  var fase = function(h,nome) { var o=prod(h,'TR-STD');return !!o && o.eventi.filter(function(e){return e.tipo==='CO11N' && e.fase===nome && !e.stornato;}).reduce(function(q,e){return q+(e.qta || 0);},0)>=o.qta; };
  var compiti = function(h,tipo,f) { return ((h.S.wm || {}).compiti || []).filter(function(t){return t.tipo===tipo && t.stato!=='annullato' && (!f || f(t));}); };
  var trasfKit = function(h){return ((h.S.wm||{}).trasferimenti||[]).filter(function(t){return t.mat==='SL-TAGLIO';})[0];};
  var fatti = function(ts,n) { return ts.length>=n && ts.every(function(t){return t.stato==='confermato' && Math.abs(t.qtaEff-t.qta)<1e-6;}); };
  // Staging: contano i compiti confermati per intero. Un compito in più creato per errore (per esempio sull'ordine
  // sbagliato, più avanti nell'esercizio) non deve togliere la spunta ai passi già fatti.
  var confermati = function(ts) { return ts.filter(function(t){return t.stato==='confermato' && Math.abs(t.qtaEff-t.qta)<1e-6;}); };
  var stagingOk = function(h,mat,n) { var ts=compiti(h,'STAGING',diOrdine(h,mat)); return ts.length>=n || confermati(ts).length>=n; };
  var stagingFatto = function(h,mat,n) { return confermati(compiti(h,'STAGING',diOrdine(h,mat))).length>=n; };
  var diOrdine = function(h,mat) { var o=prod(h,mat); return function(t){return !!o && t.ordine===o.numero;}; };
  var entrataDi = function(h,mat) { var o=prod(h,mat), docs=o?o.eventi.filter(function(e){return e.tipo==='101';}).map(function(e){return e.doc;}):[]; return function(t){return t.mat===mat && docs.indexOf(t.rif)>=0;}; };
  var acquisto = function(h) { return (h.S.acquisti || []).find(function(o){return o.materiale==='FERRO' && Number(o.qta)===3000 && o.data==='2026-12-03';}); };
  var riordino = function(h) { return (h.S.acquisti || []).find(function(o){return o.materiale==='FERRO' && o.qta===500 && o.data==='2026-12-05';}); };
  var entrataAcq = function(o) { var docs=o?(o.entrate || []).map(function(e){return e.doc;}):[]; return function(t){return t.mat==='FERRO' && docs.indexOf(t.rif)>=0;}; };
  var trasp = function(h) { return (((h.S.sped || {}).trasporti) || [])[0]; };
  var colliDi = function(h,rif) { var c=consegna(h,rif); return c ? (((h.S.sped || {}).colli) || []).filter(function(x){return x.consegna===c.numero;}) : []; };
  var bloccoTR = function(t){return t.mat==='TR-STD' && Number(t.qta)===50 && t.creato==='2026-12-13' && t.a==='Q-ZONE';};
  var rientroTR = function(t){return t.mat==='TR-STD' && t.da==='Q-ZONE';};
  var slot = function(t){return /slotting/i.test(t.motivo || '');};
  var inv = function(h) { return (((h.S.wm || {}).inventari) || []).find(function(d){return d.data==='2026-12-31';}); };
  var paga = function(h,f,data) { return regs(h).some(function(r){return r.tipo==='PAGAMENTO_FORNITORE' && r.data===data && r.righe.some(function(x){return x.conto==='20' && x.partner===f;});}); };
  var ass = function(h,tipo,conto) { return ((h.S.chiusura || {}).assestamenti || []).find(function(x){return x.tipo===tipo && x.data==='2026-12-31' && (!conto || x.conto===conto);}); };
  // finanza: mutuo, parcella con ritenuta, cambiale di Edil Sigma, leasing del carrello
  var FIN = function(h) { return h.S.fin || {}; };
  var mutuo = function(h) { return (FIN(h).mutui || []).find(function(m){return m.importo===30000;}); };
  var parcella = function(h) { return (FIN(h).parcelle || []).find(function(p){return p.fornitore==='F800';}); };
  var noleggio = function(h) { return (h.S.fattureServizi || []).find(function(f){return f.cliente==='C400' && f.data==='2026-12-20';}); };
  var tratta = function(h) { return (FIN(h).cambiali || []).find(function(c){return c.verso==='attiva' && c.partner==='C400';}); };
  var leasing = function(h) { return (FIN(h).leasing || []).find(function(x){return /carrello/i.test(x.bene);}); };
  var assegnoComm = function(h) { return (FIN(h).assegni || []).find(function(a){return a.verso==='emesso' && a.partner==='F800';}); };
  var W='erp_finanza.';
  var rf = 'Per OGNI compito aperto: imposta la data di lavoro; copia nel campo 1 l’origine mostrata, nel 2 l’UdC mostrata (oppure il codice materiale), lascia la quantità intera, copia nel 4 la destinazione proposta e premi «Conferma il compito». Ripeti fino a coda vuota. Le destinazioni e le UdC si leggono dalla schermata, non si inventano.';
  var passi = [
    {id:'dicembre-avvio-vuoto',g:'0 · Preparazione azienda',titolo:'Prima di cominciare: un sistema vuoto',dove:{ep:D+'avvio'},percorso:'Launchpad → Avvio e dati di base → Avvio del sistema',
     campi:[['Ambiente','Sistema integrato, guida «Dicembre: dalla costituzione alla riapertura», azienda didattica vuota dedicata a questo caso'],['Se l’account è già vuoto','Usa la scheda «Nuova azienda · parti da zero»: nessun backup o reset necessario; costituisci la società al passo seguente'],['Se in alto c’è il riquadro rosso «In questo account c’è già un’azienda»','Solo con autorizzazione del docente: premi «♻️ RICOMINCIA DA ZERO» e conferma con OK. Il programma salva da solo una copia di sicurezza sul computer, svuota l’azienda e ricarica la pagina: compare la scheda «Nuova azienda · parti da zero». Se invece vuoi continuare il lavoro, non premere niente'],['Ordine del percorso','Prima società e capitale, WMS vuoto, acquisto beni e standard; poi gli ordini cliente aprono il CICLO OPERATIVO'],['Durata orientativa','Percorso su più lezioni: il lavoro resta salvato; il percorso completo comprende ulteriori laboratori']],
     nota:'Preserva i lavori precedenti: cambiare guida non crea una nuova azienda. Account e password restano invariati se ricominci nello stesso account. Non scegliere la modalità con saldi/scorte pronti. Nessun reset viene eseguito automaticamente dalla guida.',
     fatto:function(h){return !h.S.avviato || !!h.S.costituzione;}},
    // ── 1 · costituzione ──
    {g:'1 · Costituzione',data:'01/12/2026',titolo:'Costituisci la società con 80.000 € di capitale',contabile:true,dove:{ep:D+'avvio'},percorso:'Avvio e dati di base → Avvio del sistema → scheda «Nuova azienda · parti da zero»',
     campi:[['Data di costituzione','01/12/2026'],['Capitale sociale sottoscritto','80000'],['Pulsante','Crea nuova azienda vuota (costituzione); NON usare l’avvio con saldi pronti, che caricherebbe scorte e banca già valorizzate']],
     attesa:'D 08 Crediti verso soci per versamenti ancora dovuti / A 30 Capitale sociale 80.000. Banca a zero, magazzino vuoto. Il sistema prepara la TR-STD con tre fasi sullo stesso ordine, un solo HALB autonomo SL-TAGLIO, i costi standard e i tre dipendenti assunti oggi.',
     nota:'Con l’atto costitutivo i soci si impegnano a versare: nasce un credito della società verso i soci. Il denaro arriva con il passo dopo.',fatto:function(h){return !!h.S.costituzione && h.S.costituzione.data==='2026-12-01';}},
    {g:'1 · Costituzione',data:'01/12/2026',titolo:'I soci versano il capitale in banca',contabile:true,dove:{ep:D+'avvio'},percorso:'Avvio e dati di base → Avvio del sistema → riquadro dell’azienda nuova',campi:[['Importo versato','vuoto = tutto il sottoscritto (80.000)'],['Data del versamento','01/12/2026']],
     attesa:'D 10 Banca / A 08 Crediti verso soci 80.000. Il credito verso i soci va a zero; banca 80.000.',fatto:function(h){return reg(h,'VERSAMENTO_SOCI') && saldo(h,'08')===0;}},
    {id:'dicembre-wms-vuoto',g:'1 · Preparazione: WMS',data:'01/12/2026',titolo:'Attiva il magazzino W100 (vuoto)',dove:{ep:M+'struttura'},percorso:'WMS → Struttura e attivazione',campi:[['Prerequisito','Società costituita e capitale versato, ma nessuna scorta; questa è configurazione logistica, non acquisto né produzione'],['Data di attivazione','01/12/2026']],
     attesa:'41 ubicazioni create, nessuna unità di carico: il magazzino è vuoto come la contabilità. Nessuna scrittura.',
     nota:'Attiva W100 dopo la costituzione e prima del primo ricevimento di materiali, ancora senza merci: il passo non registra capitale e non carica scorte. In seguito entrate, spostamenti e uscite sono governati dai relativi compiti RF.',fatto:function(h){return (h.S.wm || {}).attivo==='2026-12-01';}},
    {id:'dicembre-lettura-standard',g:'2 · Preparazione: budget e standard',data:'01/12/2026',titolo:'Leggi il ciclo a fasi e il semilavorato autonomo',dove:{ep:P+'ordini'},percorso:'PP → Ordini di produzione → Distinta e ciclo; poi CO → Calcolo del costo standard',
     campi:[['TR-STD','8 kg ferro × 0,95 = 7,60; Taglio 0,25 h + Piegatura 0,20 h + Saldatura 0,40 h, a 28 €/h: standard 31,40 €/pz'],['Un solo ordine','Il ferro e le ore delle tre fasi si accumulano nello stesso WIP analitico. Nessuna entrata merci tra le fasi; un solo 101 del finito alla fine'],['HALB autonomo','SL-TAGLIO: 8 kg ferro 7,60 + Taglio 0,25 h × 28 = 7,00 → 14,60 €/pz. Un ordine separato produce 20 kit a scorta, non alimenta l’ordine TR-STD'],['Scheda di calcolo','sovraccosti 0%, tariffa 28 €/h, lotto 100']],
     nota:'Prima della produzione acquista e metti in funzione i beni strumentali; verifica poi budget, distinta e tempi. WIP analitico = costi addebitati all’ordine meno output accreditato: non è una scorta IM/WMS e non genera da solo una capitalizzazione FI. I vecchi salvataggi mantengono il percorso precedente.'},
    // ── 2 · macchinari ──
    {g:'2 · Macchinari',data:'01/12/2026',titolo:'F-90: compra la taglierina a nastro',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Taglierina a nastro'],['Classe','IMP Impianti e macchinari (10%)'],['Fornitore','F300 Macchine Alfa'],['Imponibile','15000'],['IVA %','22'],['Numero fattura','MA-101'],['Entrata in funzione','01/12/2026'],['Data','01/12/2026']],
     attesa:'Cespite CE-0001. D 01 Impianti e macchinari 15.000 + D 14 IVA a credito 3.300 / A 20 Fornitore 18.300.',fatto:function(h){return cespiteAcquistato(h,'MA-101','Taglierina a nastro',15000,'IMP');}},
    {g:'2 · Macchinari',data:'01/12/2026',titolo:'F-90: compra la piegatubi idraulica',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Piegatubi idraulica'],['Classe','IMP'],['Fornitore','F300'],['Imponibile','8000'],['IVA %','22'],['Numero fattura','MA-102'],['Entrata in funzione','01/12/2026'],['Data','01/12/2026']],
     attesa:'CE-0002. D 01 8.000 + D 14 1.760 / A 20 9.760.',fatto:function(h){return cespiteAcquistato(h,'MA-102','Piegatubi idraulica',8000,'IMP');}},
    {g:'2 · Macchinari',data:'01/12/2026',titolo:'F-90: compra la saldatrice a filo',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Saldatrice a filo'],['Classe','IMP'],['Fornitore','F300'],['Imponibile','6000'],['IVA %','22'],['Numero fattura','MA-103'],['Entrata in funzione','01/12/2026'],['Data','01/12/2026']],
     attesa:'CE-0003. D 01 6.000 + D 14 1.320 / A 20 7.320. Le tre fasi hanno le proprie macchine: gli acquisti precedono il loro uso produttivo.',fatto:function(h){return cespiteAcquistato(h,'MA-103','Saldatrice a filo',6000,'IMP');}},
    {g:'2 · Macchinari',data:'01/12/2026',titolo:'F-90: compra il carrello elevatore del magazzino',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Carrello elevatore elettrico'],['Classe','MEZ Mezzi di movimentazione interna (20%)'],['Fornitore','F300'],['Imponibile','12000'],['IVA %','22'],['Numero fattura','MA-104'],['Entrata in funzione','01/12/2026'],['Data','01/12/2026']],
     attesa:'CE-0004. D 03 Mezzi di movimentazione 12.000 + D 14 2.640 / A 20 14.640.',fatto:function(h){return cespiteAcquistato(h,'MA-104','Carrello elevatore elettrico',12000,'MEZ');}},
    {g:'2 · Macchinari',data:'01/12/2026',titolo:'F-90: compra una sega circolare d’occasione',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Sega circolare'],['Classe','IMP'],['Fornitore','F300'],['Imponibile','2000'],['IVA %','22'],['Numero fattura','MA-105'],['Entrata in funzione','01/12/2026'],['Data','01/12/2026']],
     attesa:'CE-0005. D 01 2.000 + D 14 440 / A 20 2.440. Debito verso Macchine Alfa: 52.460.',
     nota:'Tutti e cinque gli acquisti F-90 registrano direttamente fattura e cespite: non creare anche un ordine MM per gli stessi beni. La data di entrata in funzione è 01/12/2026; uso, ammortamento e cessione sono successivi. La sega sarà rivenduta con plusvalenza; il carrello con minusvalenza.',fatto:function(h){return cespiteAcquistato(h,'MA-105','Sega circolare',2000,'IMP');}},
    // ── 2b · affitto del capannone: contratto, cauzione e canone trimestrale anticipato ──
    {g:'2b · Affitto del capannone',data:'01/12/2026',titolo:'Firma il contratto d’affitto e versa la cauzione',contabile:true,dove:{ep:F+'prima_nota'},percorso:'FI → Contabilità → Prima nota libera (F0718 / FB50)',
     campi:[['Contratto','Locazione del capannone da F450 Immobiliare Arno Srl: 6 anni + 6 dal 01/12/2026, canone 12.000 € l’anno pagato a TRIMESTRI ANTICIPATI (3.000 €), cauzione 3.000 € (3 mensilità, il massimo per legge)'],
       ['Data documento e di registrazione','01/12/2026'],['Testo testata','cauzione contratto di locazione capannone'],['Riferimento','LOC-2026-01'],
       ['Posizione 1','09.20 Depositi cauzionali attivi · Dare · 3000'],['Posizione 2','10 Banca c/c · Avere · 3000'],['Pulsante','Simula / Verifica, poi Registra documento']],
     attesa:'D 09.20 Depositi cauzionali attivi / A 10 Banca 3.000. Banca 77.000.',
     nota:'La cauzione NON è un costo: è un credito verso il proprietario, che la restituirà alla fine del contratto. Resta nello stato patrimoniale finché il contratto dura (anche al 31/12 e alla riapertura). La firma del contratto da sola non fa scritture: si registrano solo i soldi che escono.',
     fatto:function(h){return regs(h).some(function(r){return r.data==='2026-12-01' && (r.righe||[]).some(function(x){return x.conto==='09.20' && x.dareAvere==='DARE' && Math.abs(x.importo-3000)<0.005;});});}},
    {g:'2b · Affitto del capannone',data:'01/12/2026',titolo:'FB60: registra la fattura del primo trimestre di affitto',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive di servizi e pagamenti',
     campi:[['Fornitore','F450 Immobiliare Arno'],['Numero','AFF-2026-12'],['Conto di costo','86 Fitti passivi'],['Descrizione','canone capannone 1° trimestre anticipato'],['Imponibile','3000'],['IVA %','0 (locazione di immobile strumentale esente, art. 10 n. 8 DPR 633/72)'],['Competenza','dal 01/12/2026 al 28/02/2027'],['Scadenza','01/12/2026'],['Data','01/12/2026']],
     attesa:'D 86 Fitti passivi / A 20 Fornitore 3.000, senza IVA. Il canone copre dicembre, gennaio e febbraio: solo dicembre è del 2026. A fine anno lo sistemeremo con il risconto attivo.',
     fatto:function(h){return fb60ok(h,'AFF-2026-12',3000);}},
    {g:'2b · Affitto del capannone',data:'01/12/2026',titolo:'F-53: paga in anticipo il primo trimestre di affitto',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive e pagamenti → Pagamento a un fornitore',
     campi:[['Fornitore','F450 Immobiliare Arno: cambialo, il modulo propone il primo fornitore con debiti aperti'],['Fattura','AFF-2026-12'],['Importo','vuoto = tutto il debito'],['Data','01/12/2026']],punti:PPAGA('F450','Immobiliare Arno','AFF-2026-12','2026-12-01',function(h){return paga(h,'F450','2026-12-01');}),
     attesa:'D 20 / A 10 Banca 3.000. Banca 74.000: 80.000 − cauzione 3.000 − canone 3.000.',fatto:function(h){return paga(h,'F450','2026-12-01');}},
    {g:'2b · Affitto del capannone',data:'01/12/2026',titolo:'F24: versa l’imposta di registro del contratto d’affitto',contabile:true,dove:{ep:F+'prima_nota'},percorso:'FI → Contabilità → Prima nota libera (F0718 / FB50)',
     campi:[['Calcolo','Locazione di un capannone (immobile strumentale) esente IVA: imposta di registro 1% del canone annuo = 12.000 × 1% = 120 €'],
       ['Chi paga','Per legge metà a testa (art. 8 L. 392/78): versiamo noi tutti i 120 € con l’F24 alla registrazione e chiediamo 60 € al proprietario'],
       ['Data documento e di registrazione','01/12/2026'],['Testo testata','imposta di registro contratto di locazione capannone'],['Riferimento','RLI-2026-01'],
       ['Posizione 1','87.10 Imposta di registro · Dare · 60'],['Posizione 2','09.30 Crediti verso il locatore · Dare · 60'],['Posizione 3','10 Banca c/c · Avere · 120'],['Pulsante','Simula / Verifica, poi Registra documento']],
     attesa:'D 87.10 Imposta di registro 60 + D 09.30 Crediti verso il locatore 60 / A 10 Banca 120.',
     nota:'Solo la NOSTRA metà è un costo (60 €). L’altra metà è un credito verso Immobiliare Arno: si recupera trattenendola dal canone di marzo. L’imposta di registro è deducibile sia per l’IRES sia per l’IRAP.',
     fatto:function(h){return regs(h).some(function(r){return r.data==='2026-12-01' && (r.righe||[]).some(function(x){return x.conto==='87.10' && x.dareAvere==='DARE' && Math.abs(x.importo-60)<0.005;});});}},
    // ── 3 · assicurazione ──
    {g:'3 · Assicurazione',data:'01/12/2026',titolo:'FB60: registra la polizza annuale',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive di servizi e pagamenti',
     campi:[['Fornitore','F400 Assicurazioni Omega'],['Numero','POL-2026-118'],['Conto di costo','83 Assicurazioni'],['Descrizione','premio annuo polizza incendio e furto'],['Imponibile','1200'],['IVA %','0 (assicurazioni esenti)'],['Competenza','dal 01/12/2026 al 30/11/2027'],['Scadenza','02/12/2026'],['Data','01/12/2026']],
     attesa:'D 83 Assicurazioni / A 20 Fornitore 1.200, senza IVA. Il premio copre 12 mesi, ma solo dicembre è del 2026: lo sistemeremo a fine anno con il risconto.',
     fatto:function(h){return fb60ok(h,'POL-2026-118',1200);}},
    {g:'3 · Assicurazione',data:'02/12/2026',titolo:'F-53: paga la polizza',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive e pagamenti → Pagamento a un fornitore',
     campi:[['Fornitore','F400 Assicurazioni Omega: cambialo, il modulo propone il primo fornitore con debiti aperti'],['Fattura','POL-2026-118'],['Importo','vuoto = tutto il debito'],['Data','02/12/2026']],punti:PPAGA('F400','Assicurazioni Omega','POL-2026-118','2026-12-02',function(h){return (paga(h,'F400','2026-12-02')||paga(h,'F400','2026-12-01'));}),attesa:'D 20 / A 10 Banca 1.200. Banca 72.680.',fatto:function(h){return (paga(h,'F400','2026-12-02')||paga(h,'F400','2026-12-01'));}},
    // ── 4 · ordini cliente ──
    {id:'dicembre-inizio-ciclo-operativo',g:'4 · CICLO OPERATIVO: ordini dei clienti',data:'02/12/2026',titolo:'VA01: Beta ordina 180 TR-STD',dove:{ep:V+'ordini'},percorso:'SD → Ordini cliente',
     campi:[['Committente','C100 Beta Costruzioni'],['Materiale','TR-STD'],['Quantità','180'],['Riferimento cliente','BETA-180'],['Data','02/12/2026'],['Data di consegna richiesta','14/12/2026']],
     attesa:'Lordo 10.800 − sconto quantità 2% 216 = netto 10.584; IVA 2.328,48; totale 12.912,48. Controllo di disponibilità (ATP): giacenza 0 e niente in arrivo → confermati 0 su 180, l’ordine aspetta la produzione. Nessuna scrittura.',nota:'Qui inizia il ciclo operativo su domanda cliente: ordini → fabbisogni → acquisto materie → ricevimento e fattura → produzione → consegna → fattura cliente. La precedente costituzione e gli acquisti dei macchinari erano preparazione dell’azienda, non ordini dei clienti. Produrre per scorta è un’alternativa: la userai solo per i 20 kit autonomi.',fatto:function(h){return !!ordine(h,'BETA-180');}},
    {g:'4 · CICLO OPERATIVO: ordini dei clienti',data:'02/12/2026',titolo:'VA01: Delta ordina 120 TR-STD',dove:{ep:V+'ordini'},percorso:'SD → Ordini cliente',
     campi:[['Committente','C200 Delta Noleggi'],['Materiale','TR-STD'],['Quantità','120'],['Riferimento cliente','DELTA-120'],['Data','02/12/2026'],['Data di consegna richiesta','14/12/2026']],
     attesa:'Netto 7.056 (7.200 − 2%); IVA 1.552,32; totale 8.608,32. Confermati 0 su 120. Totale da produrre: 300 transenne.',fatto:function(h){return !!ordine(h,'DELTA-120');}},
    {id:'dicembre-atp-ordini',g:'4 · CICLO OPERATIVO: ordini dei clienti',data:'02/12/2026',titolo:'VA05: leggi il semaforo di disponibilità dei due ordini',dove:{ep:V+'ordini'},percorso:'SD → Ordini cliente → elenco VA05, colonna Disponibilità; poi SD → Gestione crediti e disponibilità → CO09',
     campi:[['Colonna Disponibilità','Beta 180 e Delta 120: semaforo rosso «non confermabile: niente a magazzino né in arrivo»; data confermabile vuota'],['Legenda','Verde: confermabile per intero alla data richiesta · giallo: confermabile più tardi o solo in parte · rosso: niente a magazzino né in arrivo'],['CO09 · materiale TR-STD','Giacenza 0, nessuna entrata pianificata: le righe di schedulazione sono vuote e lo scoperto è 300']],
     attesa:'Il controllo di disponibilità guarda la giacenza libera e le entrate pianificate (ordini di produzione e d’acquisto). Oggi non c’è nessuna delle due: per questo serve un ordine di produzione.',nota:'Chi ha ordinato prima è servito prima: a parità di data vale il numero d’ordine, quindi Beta prima di Delta. Spunta con «Fatto» dopo la lettura.'},
    {id:'dicembre-fabbisogni',g:'4 · CICLO OPERATIVO: fabbisogni',data:'02/12/2026',titolo:'Dalla domanda ai fabbisogni: 300 transenne e 20 kit a scorta',dove:{ep:P+'ordini'},percorso:'SD → Ordini cliente; PP → Ordini di produzione → Distinta e ciclo',
     campi:[['Domanda acquisita','Beta 180 + Delta 120 = 300 TR-STD, giacenza finito zero'],['Fabbisogno TR-STD','300 × 8 = 2.400 kg FERRO; Taglio 75 h, Piegatura 60 h, Saldatura 120 h'],['Scorta HALB separata','20 SL-TAGLIO: 160 kg FERRO + 5 h Taglio; non è un componente delle 300 transenne'],['Acquisti da pianificare','2.560 kg netti per i due ordini; primo acquisto 3.000 kg, poi reintegro urgente di 500 kg dopo i 200 kg danneggiati'],['Non creare ancora','Nessun ordine PP aggiuntivo, nessuna entrata merci e nessuna scrittura per questo calcolo']],
     attesa:'Riconcilia domanda cliente, distinta e fabbisogni prima dell’ordine MM del 03/12. Il budget annuo da 1.200 TR-STD è un piano annuale, non sostituisce questi 300 pezzi né genera automaticamente un ordine.',nota:'È un controllo ragionato della distinta consultabile: non viene promesso un lancio MRP automatico. Spunta dopo aver documentato il calcolo.'},
    // ── 5 · ferro ──
    {g:'5 · Acquisto del ferro',data:'03/12/2026',titolo:'ME21N: ordina 3.000 kg di ferro',dove:{ep:A+'ordini'},percorso:'MM → Ordini d’acquisto e rilascio',campi:[['Fornitore','F100 Acciaierie Umbre'],['Materiale','FERRO'],['Quantità','3000'],['Prezzo','1,00'],['Data','03/12/2026']],
     attesa:'Ordine 4500000001 da 3.000 €. Ne servono 2.560 kg (300 transenne × 8 + 20 kit autonomi × 8): il resto è scorta. Nessuna scrittura. Poi, nella stessa pagina, riquadro «Conferma d’ordine del fornitore»: il fornitore deve rispedirti la sua conferma. Scegli l’ordine, scrivi il riferimento (es. CONF-001) e premi «Registra la conferma tornata»: finché non torna, l’ordine resta «⏳ in attesa». Non cambia la contabilità, ma ti dice che il fornitore ha accettato prezzo e quantità.',punti:PME('2026-12-03',3000,'1,00',function(h){return acquisto(h);}),fatto:function(h){return !!acquisto(h);}},
    {g:'5 · Acquisto del ferro',data:'04/12/2026',titolo:'MIGO 101: ricevi il ferro, 200 kg sono schiacciati',contabile:true,dove:{ep:A+'entrate'},percorso:'MM → Entrata merci (anche da WMS)',
     campi:[['Ordine','4500000001'],['Quantità contata','vuoto = 3.000 come sul DDT'],['Numero DDT','DDT-AU-5512'],['Lotto (colata dal certificato)','COL-1204'],['Di cui danneggiati','200'],['Descrizione del danno','tubi schiacciati nel trasporto'],['Data','04/12/2026']],
     punti:PMIGO({ddt:'DDT-AU-5512',lotto:'COL-1204',dann:'200',danno:'tubi schiacciati nel trasporto',data:'2026-12-04'},function(h){var o=acquisto(h);return !!o && o.entrato===3000;}),attesa:'D 12 Ferro 2.850 (a standard 0,95) + D 63 Differenza prezzo 150 / A 22 Fatture da ricevere 3.000: la merce è arrivata tutta ed è nostra. WMS: 2.800 kg buoni in 3 fasci (1.000 + 1.000 + 800) in GR-ZONE con 3 compiti di messa a posto; i 200 kg danneggiati vanno in stock BLOCCATO nella quarantena Q-ZONE.',
     nota:'Al ricevimento il magazziniere conta, confronta con il DDT e controlla lo stato della merce prima di firmare.',fatto:function(h){var o=acquisto(h);return !!o && o.entrato===3000 && ((h.S.wm || {}).blocchi || []).length>0;}},
    {g:'5 · Acquisto del ferro',data:'04/12/2026',titolo:'Merce da mettere a posto: che cosa aspetta in ricevimento?',dove:{ep:M+'allocare'},percorso:'WMS → Merce da mettere a posto',
     campi:[['Data di oggi','04/12/2026'],['Leggi','articolo, quantità, UdC, «Da dove arriva» e «Va in (proposta)» di ogni riga'],['Pulsante','«▶ Metti a posto» sulla prima riga: si apre la pistola RF con quel compito (continua nel passo dopo)']],
     attesa:'3 UdC di FERRO, 2.800 kg arrivati oggi: 1.000 e 1.000 kg verso F-01, 800 kg verso F-02. I 200 kg schiacciati NON sono qui: sono bloccati in quarantena.',nota:'Lettura: spunta a mano. La merce in ricevimento è già nostra e già in contabilità, ma finché non è a scaffale non si può prelevare.'},
    {g:'5 · Acquisto del ferro',data:'04/12/2026',titolo:'RF: metti a dimora i 3 fasci buoni in catasta',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','04/12/2026'],['Risorsa','MAG01 Marco'],['Compiti','i 3 PUTAWAY del ferro']],
     attesa:'F-01 con due fasci, F-02 con quello da 800. GR-ZONE vuota; i 200 kg restano in Q-ZONE. Nessuna scrittura: il ferro era già in contabilità.',nota:rf,fatto:function(h){return fatti(compiti(h,'PUTAWAY',entrataAcq(acquisto(h))),3);}},
    {g:'5 · Acquisto del ferro',data:'05/12/2026',titolo:'Quarantena: decidi sui 200 kg schiacciati',contabile:true,dove:{ep:M+'bloccato'},percorso:'WMS → Merce bloccata e danneggiata → 3 · Decidi sulla merce arrivata in quarantena',
     campi:[['UdC in quarantena','quella da 200 kg di FERRO'],['Esito del controllo','tubi schiacciati, non riparabili'],['Pulsante','Rottama: da buttare (555)'],['Data','05/12/2026']],
     attesa:'D 69 Rottamazioni e merce danneggiata / A 12 Ferro 190 (200 × 0,95). Il ferro esce dal magazzino e diventa un costo. Se il controllo avesse detto «buona», si sbloccava (343) e tornava a scaffale.',
     nota:'Questi 200 kg sono già entrati bloccati in Q-ZONE al ricevimento: non premere «Metti in quarantena e crea il compito RF» su altri fasci. Quel comando serve quando una UdC prima libera deve diventare bloccata e richiede poi conferma RF. Qui devi solo decidere sulla merce già in quarantena. Non confondere con il blocco delle ubicazioni durante l’inventario. Il trasporto era a nostro rischio (franco partenza): il fornitore fattura tutti i 3.000 kg.',fatto:function(h){return reg(h,'ROTTAMAZIONE','2026-12-05');}},
    {g:'5 · Acquisto del ferro',data:'05/12/2026',titolo:'MIRO: registra la fattura del ferro',contabile:true,dove:{ep:A+'fatture'},percorso:'MM → Fatture fornitore',campi:[['Ordine','4500000001'],['Numero fattura','FR-2026-871'],['Prezzo','vuoto = quello dell’ordine'],['Data','05/12/2026']],
     attesa:'D 22 3.000 + D 14 IVA 660 / A 20 Acciaierie Umbre 3.660. Il conto 22 torna a zero.',fatto:function(h){return (h.S.fattureFornitore || []).some(function(f){return String(f.rif||'').trim().toUpperCase()==='FR-2026-871';});}},
    {g:'5 · Acquisto del ferro',data:'05/12/2026',titolo:'ME21N: riordino urgente di 500 kg',dove:{ep:A+'ordini'},percorso:'MM → Ordini d’acquisto e rilascio',campi:[['Fornitore','F100'],['Materiale','FERRO'],['Quantità','500'],['Prezzo','1,08 (consegna urgente)'],['Data','05/12/2026']],
     attesa:'Ordine 4500000002 da 540 €. Con 2.800 kg buoni ne restano solo 240 dopo i due ordini: si riduce il rischio di sottoscorta. Nessuna scrittura.',grande:'MI RACCOMANDO: COMPRA I 500 KG DI FERRO! Senza il riordino resteranno solo 240 kg dopo la produzione.',fatto:function(h){return !!riordino(h);}},
    {g:'5 · Acquisto del ferro',data:'06/12/2026',titolo:'MIGO 101: ricevi i 500 kg urgenti',contabile:true,dove:{ep:A+'entrate'},percorso:'MM → Entrata merci',campi:[['Ordine','4500000002'],['Numero DDT','DDT-AU-5530'],['Lotto (colata)','COL-1206'],['Danneggiati','0'],['Data','06/12/2026']],
     attesa:'D 12 475 + D 63 65 / A 22 540. Un fascio da 500 kg in GR-ZONE.',fatto:function(h){var o=riordino(h);return !!o && o.entrato===500;}},
    {g:'5 · Acquisto del ferro',data:'06/12/2026',titolo:'RF: metti a dimora il fascio urgente',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','06/12/2026'],['Compiti','il PUTAWAY del ferro']],
     attesa:'Strategia «aggiunta a scorta esistente»: il fascio va in F-02, accanto a quello da 800. Le due colate restano distinte.',nota:rf,fatto:function(h){return fatti(compiti(h,'PUTAWAY',entrataAcq(riordino(h))),1);}},
    {g:'5 · Acquisto del ferro',data:'06/12/2026',titolo:'MIRO: fattura del riordino',contabile:true,dove:{ep:A+'fatture'},percorso:'MM → Fatture fornitore',campi:[['Ordine','4500000002'],['Numero fattura','FR-2026-902'],['Data','06/12/2026']],
     attesa:'D 22 540 + D 14 118,80 / A 20 658,80.',fatto:function(h){return (h.S.fattureFornitore || []).some(function(f){return String(f.rif||'').trim().toUpperCase()==='FR-2026-902';});}},
    // ── 6 · un ordine, tre fasi: nessuna scorta intermedia ──
    {g:'6 · Ordine transenne',data:'07/12/2026',titolo:'CO01: un ordine per 300 transenne',dove:{ep:P+'ordini'},percorso:'PP → Ordini di produzione',campi:[['Materiale','TR-STD'],['Quantità','300'],['Data','07/12/2026'],['Data di fine pianificata','12/12/2026']],
     attesa:'Ordine 1000001: 2.400 kg di ferro, Taglio 75 h, Piegatura 60 h, Saldatura 120 h; costo pianificato 9.420. Non creare ordini per ogni fase.',fatto:function(h){var o=prod(h,'TR-STD');return !!o && o.qta===300;}},
    {id:'dicembre-atp-produzione',g:'6 · Ordine transenne',data:'07/12/2026',titolo:'CO09: le 300 transenne in arrivo rendono confermabili i due ordini',dove:{ep:V+'crediti'},percorso:'SD → Gestione crediti e disponibilità → Disponibilità per materiale (CO09), materiale TR-STD; poi SD → Ordini cliente',
     campi:[['Righe di schedulazione di Beta','180 · 12/12/2026 · ordine di produzione 1000001'],['Righe di schedulazione di Delta','120 · 12/12/2026 · ordine di produzione 1000001'],['Semaforo VA05','Tutti e due verdi: confermabili per intero alla data richiesta 14/12, data confermabile 12/12/2026']],
     attesa:'L’ordine di produzione è un’entrata pianificata alla sua data di fine: 300 pezzi il 12/12, prima del 14/12 richiesto dai clienti. Niente è ancora a magazzino: la quantità «Confermata da giacenza» resta 0 finché non registri il 101.',nota:'Se la data di fine fosse dopo il 14/12 il semaforo sarebbe giallo («confermabile per intero dal …»). Spunta con «Fatto» dopo la lettura.'},
    {g:'6 · Ordine transenne',data:'07/12/2026',titolo:'WMS: porta il ferro delle transenne alla linea',dove:{ep:M+'compiti'},percorso:'WMS → Compiti → Approvvigionamento della produzione',campi:[['Ordine','1000001 TR-STD'],['Quantità','vuoto = 2.400 kg'],['Data','07/12/2026']],
     attesa:'3 STAGING FIFO: F-01 1.000 + 1.000, F-02 400 → PSA-L1.',fatto:function(h){return stagingOk(h,'TR-STD',3);}},
    {g:'6 · Ordine transenne',data:'07/12/2026',titolo:'RF: conferma l’approvvigionamento del ferro delle transenne',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','07/12/2026'],['Compiti','i 3 STAGING']],
     attesa:'2.400 kg nella PSA; F-02 conserva 400 kg COL-1204 e 500 kg COL-1206. IM resta 3.300 kg: nessun consumo.',nota:rf,fatto:function(h){return stagingFatto(h,'TR-STD',3);}},
    {g:'6 · Ordine transenne',data:'07/12/2026',titolo:'261: consuma 2.400 kg sullo stesso ordine',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Prelievo',campi:[['Ordine','1000001'],['Quantità','2400'],['Data','07/12/2026']],
     attesa:'D 70 / A 12 2.280 (2.400 × 0,95). Costo sul solo ordine 1000001; PSA vuota. Nessun semilavorato a magazzino.',fatto:function(h){return evento(h,'TR-STD','261');}},
    {g:'6 · Ordine transenne',data:'07/12/2026',titolo:'CO11N: Taglio 75 ore, WIP 4.380',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Conferma delle ore',campi:[['Ordine','1000001'],['Fase','Taglio'],['Attrezzaggio','0'],['Ore','75'],['Pezzi della fase','300 (oppure vuoto = residuo)'],['Data','07/12/2026']],
     attesa:'75 × 28 = 2.100: D 72 / A 75. WIP analitico 2.280 + 2.100 = 4.380. Nessun 101, nessun PUTAWAY e nessuna scorta tagliata: la lavorazione resta sull’ordine.',fatto:function(h){return fase(h,'Taglio');}},
    // ── 7 · avanzamento sul medesimo ordine ──
    {g:'7 · Fasi sullo stesso ordine',data:'09/12/2026',titolo:'CO11N: Piegatura 60 ore, WIP 6.060',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Conferma delle ore',campi:[['Ordine','1000001, lo stesso del taglio'],['Fase','Piegatura'],['Attrezzaggio','0'],['Ore','60'],['Pezzi della fase','300 (oppure vuoto)'],['Data','09/12/2026']],
     attesa:'60 × 28 = 1.680: D 72 / A 75. WIP analitico 4.380 + 1.680 = 6.060. Nessun prelievo di SL-TAGLIO, nessun ordine SL-PIEGA e nessun 101 intermedio.',fatto:function(h){return fase(h,'Piegatura');}},
    {g:'7 · Fasi sullo stesso ordine',data:'11/12/2026',titolo:'CO11N: Saldatura 120 ore, WIP 9.420',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Conferma delle ore',campi:[['Ordine','1000001'],['Fase','Saldatura'],['Attrezzaggio','0'],['Ore','120'],['Pezzi della fase','300 (oppure vuoto)'],['Data','11/12/2026']],
     attesa:'120 × 28 = 3.360: D 72 / A 75. WIP analitico 6.060 + 3.360 = 9.420; le tre fasi sono complete. La merce non è ancora entrata nello stock.',fatto:function(h){return fase(h,'Saldatura');}},
    {g:'7 · Fasi sullo stesso ordine',data:'12/12/2026',titolo:'101: carica a magazzino le 300 transenne',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Entrata del prodotto',campi:[['Ordine','1000001'],['Pezzi','vuoto = 300'],['Data','12/12/2026']],
     attesa:'Unico 101 dell’ordine: D 13 / A 73 9.420. WIP residuo zero, 6 pallet da 50 in GR-ZONE. Beta e Delta confermati per intero. Prima del completamento delle tre fasi il programma rifiuta il 101.',fatto:function(h){return evento(h,'TR-STD','101');}},
    {g:'7 · Fasi sullo stesso ordine',data:'12/12/2026',titolo:'RF: metti a scaffale i 6 pallet di transenne',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','12/12/2026'],['Compiti','i 6 PUTAWAY di TR-STD']],
     attesa:'300 TR-STD a scaffale. Nessun’altra entrata contabile.',nota:rf,fatto:function(h){return fatti(compiti(h,'PUTAWAY',entrataDi(h,'TR-STD')),6);}},
    // ── 8 · un vero HALB a scorta, indipendente dal finito ──
    {g:'8 · HALB autonomo a scorta',data:'12/12/2026',titolo:'CO01: ordine autonomo per 20 kit SL-TAGLIO',dove:{ep:P+'ordini'},percorso:'PP → Ordini di produzione',campi:[['Materiale','SL-TAGLIO'],['Quantità','20'],['Data','12/12/2026']],
     attesa:'Ordine 1000002, 160 kg ferro + 5 h Taglio: 292 euro pianificati. È produzione autonoma a stock, non una fase dell’ordine delle transenne.',fatto:function(h){var o=prod(h,'SL-TAGLIO');return !!o && Number(o.qta)===20;}},
    {g:'8 · HALB autonomo a scorta',data:'12/12/2026',titolo:'WMS: approvvigiona il ferro dei 20 kit',dove:{ep:M+'compiti'},percorso:'WMS → Compiti → Approvvigionamento',campi:[['ATTENZIONE al menu «Ordine di produzione»','scegli 1000002 · 20 SL-TAGLIO (i kit). NON lasciare 1000001 · 300 TR-STD, che il programma propone per primo: quello è l’ordine delle transenne, già rifornito al passo 44'],['Ordine','1000002 SL-TAGLIO'],['Quantità','vuoto = 160 kg'],['Data','12/12/2026']],
     attesa:'Un STAGING per 160 kg COL-1204 da F-02 alla PSA-L1.',fatto:function(h){return stagingOk(h,'SL-TAGLIO',1);}},
    {g:'8 · HALB autonomo a scorta',data:'12/12/2026',titolo:'RF: porta alla linea il ferro dei kit',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data','12/12/2026'],['Compito','lo STAGING da 160 kg']],attesa:'PSA 160 kg; F-02 conserva 240 + 500 kg.',nota:rf,fatto:function(h){return stagingFatto(h,'SL-TAGLIO',1);}},
    {g:'8 · HALB autonomo a scorta',data:'12/12/2026',titolo:'261: consuma 160 kg per il HALB',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievo',campi:[['Ordine','1000002'],['Quantità','160'],['Data','12/12/2026']],attesa:'D 70 / A 12 152. In totale i due ordini consumano 2.560 kg; ferro finale 740 kg.',fatto:function(h){return evento(h,'SL-TAGLIO','261');}},
    {g:'8 · HALB autonomo a scorta',data:'12/12/2026',titolo:'CO11N: conferma 5 ore del HALB',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Conferma',campi:[['Ordine','1000002'],['Fase','Taglio nel percorso CPM: anche l’ordine autonomo conserva la propria operazione nello snapshot. Il campo resta vuoto solo nel precedente ciclo aggregato senza CPM'],['Attrezzaggio','0'],['Ore','5'],['Data','12/12/2026']],attesa:'5 × 28 = 140: D 72 / A 75. Costo dell’ordine HALB 152 + 140 = 292.',fatto:function(h){return evento(h,'SL-TAGLIO','CO11N');}},
    {g:'8 · HALB autonomo a scorta',data:'12/12/2026',titolo:'101: versa a magazzino i 20 kit autonomi',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Entrata del prodotto',campi:[['Ordine','1000002'],['Pezzi','vuoto = 20'],['Data','12/12/2026']],attesa:'D 07 Magazzino semilavorati / A 73 292. Un cassone da 20 in GR-ZONE, un solo PUTAWAY.',fatto:function(h){return evento(h,'SL-TAGLIO','101');}},
    {g:'8 · HALB autonomo a scorta',data:'12/12/2026',titolo:'RF: metti a scaffale il cassone SL-TAGLIO',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF',campi:[['Data','12/12/2026'],['Compito','il PUTAWAY del cassone da 20']],attesa:'20 kit a scaffale, disponibili come vero stock HALB. Non sono WIP delle transenne.',nota:rf,fatto:function(h){return fatti(compiti(h,'PUTAWAY',entrataDi(h,'SL-TAGLIO')),1);}},
    {g:'8 · HALB autonomo a scorta',titolo:'Leggi la mappa delle ubicazioni',dove:{ep:M+'mappa'},percorso:'WMS → Mappa',campi:[['Ferro','F-02: 240 kg COL-1204 e 500 kg COL-1206'],['HALB','individua il cassone da 20 SL-TAGLIO e annota il codice UdC e la sua ubicazione effettiva, letti dalla mappa']],nota:'Non inventare l’ubicazione iniziale: dipende dai posti già occupati dai finiti. Annota UdC e scaffale che leggi davvero sulla mappa; poi premi «✓ Fatto». È una lettura, non un movimento di magazzino.'},
    {g:'8 · HALB autonomo a scorta',data:'12/12/2026',titolo:'Dove si trova? Cerca il ferro',dove:{ep:M+'mappa'},percorso:'WMS → Mappa delle ubicazioni → menu «🔎 Dove si trova?» in alto',
     campi:[['Articolo','FERRO'],['Guarda la mappa','la catasta F-02 ha il bordo arancione, il resto si sbiadisce'],['Leggi la tabella','due righe in F-02, una per colata, entrambe ✅ «LIBERA a scaffale»'],['Lotti','sotto la tabella: COL-1204 e COL-1206, dal più vecchio']],
     attesa:'740 kg liberi da prelevare = 740 nelle ubicazioni = 740 in contabilità: 240 kg COL-1204 e 500 kg COL-1206, tutti in F-02. 0 bloccati.',nota:'Lettura: spunta a mano. Puoi cercare anche SL-TAGLIO: trovi il cassone dei kit. Dalla pistola RF (Interroga) basta leggere il codice articolo.'},
    {g:'8 · HALB autonomo a scorta',data:'12/12/2026',titolo:'LT10: sposta il cassone da 20 in fondo al magazzino',dove:{ep:M+'compiti'},percorso:'WMS → Compiti → Trasferimento',campi:[['Unità di carico da spostare','dal menu, la riga «… · 20 pz SL-TAGLIO · in 01-04-1» (di solito 1000012): il numero è l’unità di carico, non si scrive a mano'],['Destinazione','03-05-2'],['Motivo','resti in fondo al magazzino'],['Data','12/12/2026']],attesa:'Un TRASF verso 03-05-2, nessuna scrittura contabile.',fatto:function(h){return compiti(h,'TRASF',function(t){return t.mat==='SL-TAGLIO';}).length>=1;}},
    {g:'8 · HALB autonomo a scorta',data:'12/12/2026',titolo:'RF: conferma lo spostamento del cassone',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF',campi:[['Data','12/12/2026'],['Compito','il TRASF del cassone']],attesa:'03-05-2 contiene 20 SL-TAGLIO.',nota:rf,fatto:function(h){return fatti(compiti(h,'TRASF',function(t){return t.mat==='SL-TAGLIO';}),1);}},
    {g:'8 · HALB autonomo a scorta',titolo:'Stampa le etichette del cassone e dell’ubicazione',dove:{ep:M+'etichette'},percorso:'WMS → Etichette barcode e QR',campi:[['Etichette','UdC del cassone e ubicazione 03-05-2'],['Stampa','🖨️ oppure salva in PDF']],nota:'Spunta a mano dopo aver controllato i codici.'},
    {g:'8 · HALB autonomo a scorta',titolo:'Controlla WIP e stock: due concetti distinti',dove:{ep:M+'monitor'},percorso:'WMS → Monitor; PP → Ordini; FI → Bilancio',campi:[['Ferro','740 kg → conto 12: 703'],['HALB autonomo','20 SL-TAGLIO → conto 07: 292'],['Finito','300 TR-STD → conto 13: 9.420'],['WIP transenne','zero dopo il solo 101 finale; nessuno stock SL-PIEGA'],['Quadratura','IM = WMS; aree interim vuote']],nota:'Le fasi non creano stock. Solo il HALB autonomo e il finito ricevono un proprio 101.'},
    // ── 8b · merce bloccata, interrogazione e slotting (13/12) ──
    {g:'8b · Pistola RF, quarantena e slotting',data:'13/12/2026',titolo:'RF Interroga: che cosa c’è in un’ubicazione?',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → scheda 🔎 Interroga',
     campi:[['Leggi','03-05-2 (premi Invio)'],['Poi leggi','l’UdC di un pallet da 50 pz TR-STD, copiata dalla Mappa (non FERRO e non SL-TAGLIO)'],['Guarda','materiale, quantità, lotto e ubicazione del pallet']],
     attesa:'03-05-2 contiene il cassone da 20 SL-TAGLIO; il pallet letto mostra 50 TR-STD e la sua ubicazione. Interrogare non cambia nulla.',nota:'Dopo aver letto il cassone e il pallet, premi «✓ Fatto» nel tutor a destra. Non aspettare una registrazione automatica: questa consultazione non genera movimenti.'},
    {g:'8b · Pistola RF, quarantena e slotting',data:'13/12/2026',titolo:'Blocca un pallet di transenne urtato dal carrello',dove:{ep:M+'bloccato'},percorso:'WMS → Merce bloccata e danneggiata → Metti in quarantena',
     campi:[['Unità di carico','scegli una riga con 50 pz TR-STD; NON il primo elemento generico, NON FERRO o SL-TAGLIO'],['Quantità','scrivi 50 (pezzi)'],['Motivo','pallet urtato dal carrello, da controllare'],['Data','13/12/2026'],['Pulsante','Metti in quarantena e crea il compito RF']],
     attesa:'Movimento 344: 50 TR-STD da liberi a bloccati, non più disponibili per le consegne. Nasce un compito BLOCCO verso Q-ZONE. Nessuna scrittura: la giacenza contabile resta 300.',
     nota:'Bloccare è diverso da rottamare: la merce resta nostra e nel bilancio, solo non si può vendere finché non la controlli.',fatto:function(h){return compiti(h,'BLOCCO',bloccoTR).length===1 && compiti(h,'BLOCCO').length===1;}},
    {g:'8b · Pistola RF, quarantena e slotting',data:'13/12/2026',titolo:'RF: porta il pallet in quarantena',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data','13/12/2026'],['Compito','BLOCCO di 50 pz TR-STD creato il 13/12/2026; verifica UdC, origine e destinazione Q-ZONE']],
     attesa:'Il pallet è in Q-ZONE; lo scaffale che occupava è libero.',nota:rf,fatto:function(h){var ts=compiti(h,'BLOCCO',bloccoTR); if(ts.length!==1 || compiti(h,'BLOCCO').length!==1 || !fatti(ts,1)) return false; var t=ts[0]; return !!t.confermato; /* La conferma storica del BLOCCO resta valida dopo il successivo 343 e PUTAWAY: non verificare la posizione corrente del pallet. */}},
    {g:'8b · Pistola RF, quarantena e slotting',data:'13/12/2026',titolo:'Controllo superato: sblocca il pallet (343)',dove:{ep:M+'bloccato'},percorso:'WMS → Merce bloccata e danneggiata → Decidi sulla merce in quarantena',
     campi:[['UdC in quarantena','il pallet TR-STD'],['Esito del controllo','imballo integro, transenne non danneggiate'],['Pulsante','Sblocca: è buona (343)'],['Data','13/12/2026']],
     attesa:'Movimento 343: i 50 TR-STD tornano liberi. Nasce un compito PUTAWAY da Q-ZONE verso uno scaffale libero. Nessuna scrittura.',fatto:function(h){return compiti(h,'PUTAWAY',rientroTR).length>=1;}},
    {g:'8b · Pistola RF, quarantena e slotting',data:'13/12/2026',titolo:'RF: rimetti a scaffale il pallet sbloccato',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data','13/12/2026'],['Compito','il PUTAWAY da Q-ZONE']],
     attesa:'Q-ZONE vuota; di nuovo 300 TR-STD disponibili a scaffale.',nota:rf,fatto:function(h){return fatti(compiti(h,'PUTAWAY',rientroTR),1);}},
    {g:'8b · Pistola RF, quarantena e slotting',data:'13/12/2026',titolo:'LT10: lavori al pavimento, sposta un pallet di transenne in fondo',dove:{ep:M+'compiti'},percorso:'WMS → Compiti → Trasferimento',
     campi:[['Unità di carico da spostare','dal menu, la riga del pallet «50 pz TR-STD» appena sbloccato: il numero all’inizio è l’unità di carico, non si scrive a mano'],['Destinazione','03-04-1'],['Motivo','lavori al pavimento davanti alla corsia 01'],['Data','13/12/2026']],
     attesa:'Un compito TRASF verso 03-04-1, in fondo al magazzino. Nessuna scrittura.',fatto:function(h){return compiti(h,'TRASF',function(t){return t.mat==='TR-STD' && t.a==='03-04-1';}).length>=1;}},
    {g:'8b · Pistola RF, quarantena e slotting',data:'13/12/2026',titolo:'RF: conferma lo spostamento in fondo',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data','13/12/2026'],['Compito','il TRASF verso 03-04-1']],
     attesa:'Il pallet è in 03-04-1, lontano dalla porta di spedizione.',nota:rf,fatto:function(h){return fatti(compiti(h,'TRASF',function(t){return t.mat==='TR-STD' && t.a==='03-04-1';}),1);}},
    {g:'8b · Pistola RF, quarantena e slotting',data:'13/12/2026',titolo:'Slotting: avvicina le transenne alla porta di spedizione',dove:{ep:Z+'slotting'},percorso:'WMS → Innovazione → Slotting',
     campi:[['Leggi','classe ABC per righe di prelievo e proposta: quali pallet, da dove, a dove, quanti metri risparmiati'],['Data','13/12/2026'],['Pulsante','Crea i compiti di trasferimento proposti']],
     attesa:'Finiti i lavori, la proposta riporta vicino alla porta il pallet di classe A rimasto in 03-04-1: un compito TRASF verso uno scaffale libero più vicino, con i metri risparmiati per ogni giro. Nessuna scrittura: cambia solo il posto.',
     nota:'Lo slotting si fa prima dei prelievi: i materiali che escono più spesso vanno vicino alla spedizione, così ogni giro è più corto.',fatto:function(h){return compiti(h,'TRASF',slot).length>=1 || !!(h.S.wm||{}).slottingVerificato;}},
    {g:'8b · Pistola RF, quarantena e slotting',data:'13/12/2026',titolo:'RF: conferma i trasferimenti dello slotting',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data','13/12/2026'],['Compiti','tutti i TRASF dello slotting']],
     attesa:'I pallet di transenne sono più vicini alla porta: guardalo sulla Mappa.',nota:rf,fatto:function(h){var t=compiti(h,'TRASF',slot);return (t.length>=1 && fatti(t,t.length)) || (!t.length && !!(h.S.wm||{}).slottingVerificato);}},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'Arretrato e scadenze: chi aspetta la merce?',dove:{ep:M+'arretrato'},percorso:'WMS → Arretrato e scadenze',
     campi:[['Data di oggi','14/12/2026'],['1 · Clienti','Beta 180 TR-STD e Delta 120 TR-STD: 🟠 «SCADE OGGI» (consegna richiesta il 14/12)'],['2, 3, 4','fornitori, produzione e compiti di magazzino: nessuna riga (ferro arrivato, ordini versati, compiti confermati)'],
       ['Prova','scrivi 15/12/2026: Beta e Delta diventano 🔴 IN RITARDO di 1 giorno. È quello che succederà: il camion parte domani. Poi rimetti 14/12/2026']],
     attesa:'Oggi nessuna riga rossa, due arancioni: le transenne vanno preparate subito. Partiranno il 15/12, un giorno dopo la data richiesta: in un’azienda vera si avvisano i clienti.',nota:'Lettura: spunta a mano. L’arretrato si guarda ogni mattina: prima le righe rosse, poi arancio e gialle.'},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'Attiva il prelievo a ondate',dove:{ep:Z+'ondate'},percorso:'WMS → Innovazione → Prelievo a ondate → Impostazioni',
     campi:[['Prelievo a ondate','sì: le consegne aspettano l’ondata'],['Cross-docking','no'],['Pulsante','Salva']],
     attesa:'Da adesso una consegna non crea subito i compiti: aspetta che il capo magazzino rilasci l’ondata.',fatto:function(h){return (h.S.wm || {}).ondate===true;}},
    // ── 9 · consegna ──
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'VL01N: consegna per Beta',dove:{ep:V+'consegne'},percorso:'SD → Consegne',campi:[['Ordine','10000001 Beta 180 TR-STD'],['Data','14/12/2026']],
     attesa:'Consegna 80000001 in attesa dell’ondata: ancora nessun compito di prelievo. Nessuna uscita merci e nessuna scrittura.',fatto:function(h){return !!consegna(h,'BETA-180');}},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'VL01N: consegna per Delta',dove:{ep:V+'consegne'},percorso:'SD → Consegne',campi:[['Ordine','10000002 Delta 120 TR-STD'],['Data','14/12/2026']],
     attesa:'Consegna 80000002 anche lei in attesa dell’ondata.',fatto:function(h){return !!consegna(h,'DELTA-120');}},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'Rilascia l’ondata ONDA-1',dove:{ep:Z+'ondate'},percorso:'WMS → Innovazione → Prelievo a ondate → Rilascia l’ondata',campi:[['Data','14/12/2026'],['Pulsante','Rilascia l’ondata (compiti in ordine di percorso)']],
     attesa:'ONDA-1: 2 consegne, 7 compiti PICK (Beta 50+50+50+30; Delta 20 dal pallet già toccato da Beta, poi 50+50) in un solo giro a serpentina. La pagina confronta i metri del giro unico con un giro per ordine.',
     fatto:function(h){return (((h.S.wm || {}).ondateRilasciate) || []).length>=1;}},
    {g:'9 · Consegna con picking',titolo:'Stampa la lista di prelievo',dove:{ep:X+'prelievo'},percorso:'WMS → Spedizione → Lista di prelievo',campi:[['Consegne','80000001 Beta e 80000002 Delta'],['Leggi','ubicazione, UdC e quantità di ogni riga, nell’ordine del percorso'],['Stampa','🖨️ (il carrellista la porta con sé)']],
     nota:'Spunta a mano. Con la lista o con la pistola il risultato è lo stesso: ogni riga è un compito PICK da confermare.'},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'RF: preleva i 7 pallet (FIFO)',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','14/12/2026'],['Compiti','i 7 PICK, nessuna differenza di quantità']],
     attesa:'300 TR-STD in GI-ZONE, scaffali vuoti di transenne. Giacenza contabile ancora 300: nessun costo del venduto finché la merce non parte.',nota:rf,
     fatto:function(h){var b=consegna(h,'BETA-180'),d=consegna(h,'DELTA-120');return !!b && !!d && fatti(compiti(h,'PICK',function(t){return t.consegna===b.numero || t.consegna===d.numero;}),7);}},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'Misure del pallet EUR e regola: quante transenne per collo',dove:{ep:X+'imballi'},percorso:'WMS → Spedizione → Imballi, regole e veicoli',
     campi:[['1 · Imballo EUR','120 × 80 × 15 cm, tara 25 kg, portata 1000 kg, impilabile sì, regge sopra 700 kg → Salva l’imballo'],['2 · Regola TR-STD','su pallet EUR: 50 pezzi, collo alto 125 cm → Salva la regola']],
     attesa:'Collo pieno di TR-STD: 50 × 12 kg + 25 kg di pallet = 625 kg. Nella tabella delle regole la riga TR-STD su pallet EUR ha «✏️ tu». Nessuna scrittura.',
     nota:'Senza misure non si progetta il carico: il camion si riempie per spazio (cm) e per peso (kg). La regola dice anche all’imballo quanti pezzi proporre.',fatto:function(h){var r=(h.S.sped||{}).regole||{};return !!r['TR-STD|EUR'];}},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'Imballa Beta in 4 colli SSCC',dove:{ep:X+'imballo'},percorso:'WMS → Imballo e etichette SSCC',campi:[['Consegna','80000001'],['Imballo','EUR'],['Pezzi per collo','50'],['Data','14/12/2026']],
     attesa:'4 colli (50+50+50+30) con SSCC univoci. Nessuna scrittura.',fatto:function(h){var c=consegna(h,'BETA-180');return !!c && ((h.S.sped || {}).colli || []).filter(function(x){return x.consegna===c.numero;}).length===4;}},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'Imballa Delta in 3 colli SSCC',dove:{ep:X+'imballo'},percorso:'WMS → Imballo e etichette SSCC',campi:[['Consegna','80000002'],['Imballo','EUR'],['Pezzi per collo','40'],['Data','14/12/2026']],
     attesa:'3 colli da 40.',fatto:function(h){var c=consegna(h,'DELTA-120');return !!c && ((h.S.sped || {}).colli || []).filter(function(x){return x.consegna===c.numero;}).length===3;}},
    {g:'9 · Consegna con picking',data:'15/12/2026',titolo:'Crea un trasporto per le due consegne',dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Crea il trasporto',campi:[['Consegne','80000001, 80000002'],['Vettore','V10 Trasporti Toscani'],['Targa del mezzo','AA000AA'],['Autista fittizio','Mario Esempio'],['Data di carico','15/12/2026']],
     attesa:'Un camion, due clienti. Nessuna scrittura.',fatto:function(h){var b=consegna(h,'BETA-180');return !!b && ((h.S.sped || {}).trasporti || []).some(function(t){return t.consegne.indexOf(b.numero)>=0;});}},
    {g:'9 · Consegna con picking',data:'15/12/2026',titolo:'Piano di carico e camion 3D: quale camion per Beta e Delta?',dove:{ep:X+'piano'},percorso:'WMS → Spedizione → Piano di carico del camion',
     campi:[['Trasporto','quello appena creato (consegne Beta e Delta)'],['Prova il furgone','Veicolo «Furgone 3,5 t»: ci stanno 2 colli su 7, porta solo 1.200 kg; poi torna alla motrice'],['Scegli la motrice','Veicolo «Motrice 10 t», criterio «per fermate»'],
       ['Camion in 3D','premi «🧊 Camion in 3D», gira il camion con il mouse e guardalo «dalle porte»'],['Pulsante','Salva il piano sul trasporto']],
     attesa:'7 colli su 7 in 4 posti a terra (3 pile da due), 3.775 kg = 47% della portata. Delta scende per ultima: posti 1 e 2 vicino alla CABINA; Beta verso le PORTE nei posti 3 e 4. Nessuna scrittura.',nota:'Si carica dal posto 1 (cabina) verso le porte. Con la pistola RF → Carico ogni collo ti dice il suo posto; un collo che nel piano resta a terra viene rifiutato.',
     fatto:function(h){var t=((h.S.sped||{}).trasporti||[])[0];return !!(t&&t.piano&&t.piano.veicolo==='MOTRICE');}},
    {g:'9 · Consegna con picking',data:'15/12/2026',titolo:'RF Carico: carica i 4 colli di Beta con la pistola',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → scheda 🚛 Carico',campi:[['Data','15/12/2026'],['SSCC','leggi uno alla volta i 4 SSCC della consegna 80000001 (copiali da Imballo e SSCC) e premi Invio'],['Ripetizioni','4']],
     attesa:'4 colli di Beta caricati (✅). Un collo letto due volte viene rifiutato.',fatto:function(h){var c=colliDi(h,'BETA-180');return c.length===4 && c.every(function(x){return !!x.caricato;});}},
    {g:'9 · Consegna con picking',data:'15/12/2026',titolo:'Varco RFID: carica i 3 colli di Delta in un passaggio',dove:{ep:Z+'rfid'},percorso:'WMS → Innovazione → Varco RFID',campi:[['Trasporto','quello appena creato'],['Data','15/12/2026'],['Pulsante','Fai passare il carrello dal varco']],
     attesa:'3 tag letti in un solo passaggio, senza girare i pallet: 7/7 colli caricati. La pagina mostra il codice EPC derivato da ogni SSCC.',fatto:function(h){var t=trasp(h),c=((h.S.sped || {}).colli || []).filter(function(x){return !!t && t.consegne.indexOf(x.consegna)>=0;});return !!t && (t.rfid || 0)>=3 && c.length>=7 && c.every(function(x){return !!x.caricato;});}},
    {g:'9 · Consegna con picking',data:'15/12/2026',titolo:'Partenza: uscita merci 601 e DDT',contabile:true,dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Fine carico e uscita merci',campi:[['Trasporto','quello appena creato'],['Data di partenza','15/12/2026']],
     attesa:'Due scritture: D 41 Costo del venduto / A 13 Prodotti finiti 5.652 (Beta, 180 × 31,40) e 3.768 (Delta, 120 × 31,40). Nascono i DDT. Transenne a magazzino: 0.',
     fatto:function(h){var b=consegna(h,'BETA-180'),d=consegna(h,'DELTA-120');return !!b && !!d && b.pgi==='2026-12-15' && d.pgi==='2026-12-15';}},
    {g:'9 · Consegna con picking',titolo:'VL06O: controlla il monitor della spedizione',dove:{ep:X+'monitor'},percorso:'WMS → Spedizione → Monitor delle consegne',campi:[['Consegne','80000001 e 80000002'],['Leggi','prelievo completato, colli, trasporto, uscita merci 15/12']],nota:'Il monitor è la schermata del capo spedizioni: si vede subito se una consegna è ferma. Spunta a mano.'},
    {g:'9 · Consegna con picking',titolo:'Stampa i DDT delle due consegne',dove:{ep:X+'ddt'},percorso:'WMS → Spedizione → DDT',campi:[['DDT','uno per consegna: mittente, destinatario, vettore, colli e SSCC'],['Stampa','🖨️ oppure salva in PDF']],nota:'Il DDT accompagna la merce sul camion. Spunta a mano.'},
    {g:'9 · Consegna con picking',titolo:'Reclamo simulato: da quale ferro vengono le transenne di Beta?',dove:{ep:M+'lotti'},percorso:'WMS → Lotti, numeri di serie e tracciabilità → Reclamo di un cliente',
     campi:[['Consegna','80000001 Beta'],['Risali','TR-STD lotto L1000001 → ferro colata COL-1204, Acciaierie Umbre (direttamente dal 261 dell’ordine 1000001)'],['Poi a valle','premi «Traccia» sulla colata COL-1204: arriva a Beta e a Delta']],
     nota:'Se la colata fosse difettosa, sapremmo subito quali clienti avvisare. La colata COL-1206 non è nelle transenne: è ancora in catasta. Spunta a mano.'},
    // ── 10 · fatture e banca ──
    {g:'10 · Fatture e anticipo',data:'15/12/2026',titolo:'VF01: fattura Beta',contabile:true,dove:{ep:V+'fatture'},percorso:'SD → Fatturazione',campi:[['Consegna','80000001'],['Data','15/12/2026']],
      punti:PVF('BETA-180','80000001','Beta Costruzioni'),
     attesa:'D 11 Beta 12.912,48 + D 47 Sconti 216 / A 40 Ricavi 10.800 + A 21 IVA 2.328,48. Provvigione all’agente 3%: D 57 / A 26 317,52.',fatto:function(h){return !!fattura(h,'BETA-180');}},
    {g:'10 · Fatture e anticipo',data:'15/12/2026',titolo:'VF01: fattura Delta',contabile:true,dove:{ep:V+'fatture'},percorso:'SD → Fatturazione',campi:[['Consegna','80000002'],['Data','15/12/2026']],
      punti:PVF('DELTA-120','80000002','Delta Noleggi'),
     attesa:'D 11 Delta 8.608,32 + D 47 144 / A 40 7.200 + A 21 1.552,32. Provvigione D 57 / A 26 211,68.',fatto:function(h){return !!fattura(h,'DELTA-120');}},
    {g:'10 · Fatture e anticipo',data:'15/12/2026',titolo:'Trasmetti le due fatture allo SdI',dove:{ep:F+'sdi'},percorso:'FI → Fattura elettronica (SdI)',campi:[['Documento','prima la fattura Beta, poi quella Delta'],['Data di invio','15/12/2026']],
      punti:[
        {t:'leggi',sel:'#sd-fattura',nome:'Documento da trasmettere: Beta prima, Delta poi',serve:'Apri il menu «Documento di vendita» e scegli la fattura di Beta. Dopo la trasmissione, ripeti sulla fattura di Delta; i numeri documento sono quelli emessi realmente da VF01.'},
        {t:'campo',sel:'#sd-data',nome:'Data di invio',valore:'2026-12-15',serve:'Imposta 15/12/2026 per la trasmissione di ciascuna delle due fatture.'},
        {t:'pulsante',sel:'[data-prefisso="sd"] [data-azione="sd"]',nome:'Invia allo SdI',serve:'Controlla che il documento selezionato sia di Beta, premi «Invia allo SdI», poi seleziona Delta e ripeti. Il controllo finale richiede due ricevute, non soltanto un clic.',fatto:function(h){var b=fattura(h,'BETA-180'),d=fattura(h,'DELTA-120');return !!b&&!!d&&!!b.sdi&&!!d.sdi;},finale:true}
      ],
     attesa:'Due ricevute di consegna. Da ora una fattura sbagliata non si storna più: serve la nota di credito.',fatto:function(h){var b=fattura(h,'BETA-180'),d=fattura(h,'DELTA-120');return !!b && !!d && !!b.sdi && !!d.sdi;}},
    {g:'10 · Fatture e anticipo',data:'16/12/2026',titolo:'FB60: fattura del corriere per le due spedizioni',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive di servizi e pagamenti',
     campi:[['Fornitore','F460 Trasporti Toscani (il vettore V10 del trasporto del 15/12)'],['Numero','TT-2026-881'],['Conto di costo','57.10 Trasporti su vendite (corrieri)'],['Descrizione','trasporto Beta 4 colli 80 € e Delta 3 colli 60 €, resa franco destino'],['Imponibile','140'],['IVA %','22'],['IVA detraibile %','100'],['Scadenza','18/12/2026'],['Data','16/12/2026']],
     attesa:'D 57.10 Trasporti su vendite 140 + D 14 IVA a credito 30,80 / A 20 Fornitore 170,80.',
     nota:'Resa franco destino: il trasporto è a carico nostro, non si addebita ai clienti (niente condizione KF00 in fattura). È un costo commerciale di vendita, interamente deducibile.',
     fatto:function(h){return fb60ok(h,'TT-2026-881',170.8);}},
    {g:'10 · Fatture e anticipo',data:'16/12/2026',titolo:'Anticipo su fattura: la banca anticipa l’80% di Beta',contabile:true,dove:{ep:T+'anticipi'},percorso:'Tesoreria → Anticipo su fatture',campi:[['Fattura','quella di Beta (12.912,48, scade il 14/01/2027)'],['Percentuale','80'],['Commissione','30'],['Data','16/12/2026']],
      punti:[
        {t:'leggi',sel:'#an-fattura',nome:'Fattura del cliente Beta',serve:'Nel menu scegli la fattura di Beta emessa il 15/12, totale 12.912,48 €. Questo anticipo riguarda Beta, non Delta.'},
        {t:'campo',sel:'#an-percentuale',nome:'Percentuale anticipata',valore:'80',serve:'L’80% della fattura diventa un finanziamento a breve termine; non è un incasso definitivo del cliente.'},
        {t:'campo',sel:'#an-commissione',nome:'Commissione',valore:'30',serve:'La banca trattiene 30 € di commissione: l’accredito netto sarà inferiore all’anticipo lordo.'},
        {t:'campo',sel:'#an-data',nome:'Data accredito',valore:'2026-12-16',serve:'Registra il finanziamento alla data effettiva del 16 dicembre 2026.'},
        {t:'pulsante',sel:'[data-prefisso="an"] [data-azione="an"]',nome:'Registra l’anticipo',serve:'Verifica cliente, fattura, percentuale, commissione e data. Premi una sola volta; il tutor controlla che l’anticipo sia registrato.',fatto:function(h){return (((h.S.tes||{}).anticipi)||[]).some(function(x){return x.data==='2026-12-16';});},finale:true}
      ],
     attesa:'Anticipo 10.329,98: D 10 Banca 10.299,98 + D 58 Commissione 30 / A 38 Banca c/anticipi su fatture 10.329,98. Il credito verso Beta resta aperto: la fattura è la garanzia del prestito.',
     fatto:function(h){return (((h.S.tes || {}).anticipi) || []).some(function(x){return x.data==='2026-12-16';});}},
    {g:'10 · Fatture e anticipo',data:'17/12/2026',titolo:'F-53: paga il ferro',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Fatture passive e pagamenti → Pagamento a un fornitore',campi:[['Fornitore','F100 Acciaierie Umbre'],['Importo','vuoto = 4.318,80 (le due fatture del ferro)'],['Data','17/12/2026']],
     punti:PPAGA('F100','Acciaierie Umbre','','2026-12-17',function(h){return paga(h,'F100','2026-12-17');},'Lascialo vuoto: paga le due fatture del ferro, 4.318,80 in tutto.'),attesa:'D 20 / A 10 4.318,80 (3.660 + 658,80). Si paga prima della scadenza (60 giorni) grazie all’anticipo.',fatto:function(h){return paga(h,'F100','2026-12-17');}},
    {g:'10 · Fatture e anticipo',data:'18/12/2026',titolo:'F-53: paga i macchinari',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Fatture passive e pagamenti → Pagamento a un fornitore',campi:[['Fornitore','F300 Macchine Alfa'],['Importo','vuoto = 52.460'],['Data','18/12/2026']],
     punti:PPAGA('F300','Macchine Alfa','','2026-12-18',function(h){return paga(h,'F300','2026-12-18');},'Lascialo vuoto: paga tutto il debito verso Macchine Alfa, 52.460.'),attesa:'D 20 / A 10 52.460. Debito verso Macchine Alfa a zero; banca 26.201,18 (resta da pagare il corriere).',fatto:function(h){return paga(h,'F300','2026-12-18');}},
    // ── 10 · finanza: mutuo, professionista con ritenuta, cambiale ──
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'FB60: bolletta del telefono e internet di dicembre',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive di servizi e pagamenti',
     campi:[['Fornitore','F470 Telecomunicazioni Etruria'],['Numero','TEL-2026-1201'],['Conto di costo','54.10 Spese telefoniche'],['Descrizione','linea fissa e internet dell’ufficio, dicembre'],['Imponibile','60'],['IVA %','22'],['IVA detraibile %','100'],['Scadenza','18/12/2026'],['Data','18/12/2026']],
     attesa:'D 54.10 Spese telefoniche 60 + D 14 IVA a credito 13,20 / A 20 Fornitore 73,20.',
     nota:'IVA tutta detraibile (linea dell’ufficio usata per l’azienda). Per l’IRES le spese telefoniche si deducono all’80% (art. 102, c. 9, TUIR): alle imposte il programma aggiunge da solo una variazione in aumento di 12 € (20%). Per l’IRAP si deducono per intero.',
     fatto:function(h){return fb60ok(h,'TEL-2026-1201',73.2);}},
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'FB60: hotel della trasferta alla fiera di Bologna',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive di servizi e pagamenti',
     campi:[['Fornitore','F480 Hotel Fiera Bologna'],['Numero','HFB-3317'],['Conto di costo','54.40 Viaggi e soggiorni (alberghi)'],['Descrizione','trasferta del responsabile commerciale alla fiera di Bologna, una notte 16–17/12'],['Imponibile','150'],['IVA %','10'],['IVA detraibile %','100'],['Scadenza','18/12/2026'],['Data','18/12/2026']],
     attesa:'D 54.40 Viaggi e soggiorni 150 + D 14 IVA a credito 15 / A 20 Fornitore 165.',
     nota:'Gli alberghi hanno l’IVA al 10%, detraibile se la fattura è intestata alla società e la trasferta riguarda l’attività. La notte di un dipendente in trasferta è un costo interamente deducibile.',
     fatto:function(h){return fb60ok(h,'HFB-3317',165);}},
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'FB60: carburante dell’auto aziendale',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive di servizi e pagamenti',
     campi:[['Fornitore','F490 Carburanti Valdarno'],['Numero','CV-2026-0457'],['Conto di costo','54.30 Carburanti e lubrificanti (auto a uso promiscuo)'],['Descrizione','rifornimento dell’auto aziendale per la trasferta a Bologna, pagato con carta'],['Imponibile','100'],['IVA %','22'],['IVA detraibile %','40'],['Scadenza','18/12/2026'],['Data','18/12/2026']],
     attesa:'IVA 22 €: detraibile il 40% = 8,80; indetraibile 13,20 che diventa costo. D 54.30 Carburanti 113,20 + D 14 IVA a credito 8,80 / A 20 Fornitore 122.',
     nota:'Auto aziendale a uso promiscuo (non assegnata a un dipendente): IVA detraibile al 40% (art. 19-bis1, lett. c, DPR 633/72) e costo deducibile ai fini IRES solo al 20% (art. 164 TUIR): alle imposte il programma aggiunge da solo una variazione in aumento di 90,56 € (80% di 113,20). Per l’IRAP il costo si deduce per intero. Il carburante va pagato con mezzi tracciabili, altrimenti niente detrazione né deduzione.',
     fatto:function(h){return fb60ok(h,'CV-2026-0457',122);}},
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'FB60: cena di rappresentanza con il cliente Beta',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive di servizi e pagamenti',
     campi:[['Fornitore','F495 Enoteca Il Ceppo'],['Numero','ENO-2026-212'],['Conto di costo','54.50 Spese di rappresentanza'],['Descrizione','cena con il cliente Beta Costruzioni del 17/12'],['Imponibile','300'],['IVA %','22'],['IVA detraibile %','0'],['Scadenza','18/12/2026'],['Data','18/12/2026']],
     attesa:'IVA 66 € NON detraibile: diventa costo. D 54.50 Spese di rappresentanza 366 / A 20 Fornitore 366. Nessuna IVA a credito.',
     nota:'Spese di rappresentanza: IVA mai detraibile, salvo beni fino a 50 € l’uno (art. 19-bis1, lett. h, DPR 633/72). Il programma blocca l’errore se scrivi una percentuale diversa da 0. Per l’IRES sono deducibili fino all’1,5% dei ricavi caratteristici (art. 108, c. 2, TUIR): il resto è una variazione in aumento calcolata dal programma alle imposte. Per l’IRAP si deducono per intero.',
     fatto:function(h){return fb60ok(h,'ENO-2026-212',366);}},
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'FB60: riparazione della saldatrice',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive di servizi e pagamenti',
     campi:[['Fornitore','F498 Officina Meccanica Tosi'],['Numero','OT-2026-77'],['Conto di costo','54.20 Manutenzioni e riparazioni'],['Descrizione','riparazione della saldatrice a filo (manutenzione ordinaria)'],['Imponibile','300'],['IVA %','22'],['IVA detraibile %','100'],['Scadenza','18/12/2026'],['Data','18/12/2026']],
     attesa:'D 54.20 Manutenzioni e riparazioni 300 + D 14 IVA a credito 66 / A 20 Fornitore 366.',
     nota:'La manutenzione ordinaria è un costo dell’anno (non aumenta il valore del cespite). Per l’IRES è deducibile fino al 5% del costo dei beni ammortizzabili (art. 102, c. 6, TUIR): 5% di 29.000 = 1.450, quindi i 300 € si deducono tutti.',
     fatto:function(h){return fb60ok(h,'OT-2026-77',366);}},
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'F-53: paga il corriere',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive e pagamenti → Pagamento a un fornitore',
     campi:[['Fornitore','F460 Trasporti Toscani: cambialo, il modulo propone il primo fornitore con debiti aperti'],['Fattura','TT-2026-881'],['Importo','vuoto = tutto il debito'],['Data','18/12/2026']],punti:PPAGA('F460','Trasporti Toscani','TT-2026-881','2026-12-18',function(h){return paga(h,'F460','2026-12-18');}),
     attesa:'D 20 / A 10 Banca: il debito verso Trasporti Toscani va a zero.',fatto:function(h){return paga(h,'F460','2026-12-18');}},
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'F-53: paga il telefono',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive e pagamenti → Pagamento a un fornitore',
     campi:[['Fornitore','F470 Telecomunicazioni Etruria: cambialo, il modulo propone il primo fornitore con debiti aperti'],['Fattura','TEL-2026-1201'],['Importo','vuoto = tutto il debito'],['Data','18/12/2026']],punti:PPAGA('F470','Telecomunicazioni Etruria','TEL-2026-1201','2026-12-18',function(h){return paga(h,'F470','2026-12-18');}),
     attesa:'D 20 / A 10 Banca: il debito verso Telecomunicazioni Etruria va a zero.',fatto:function(h){return paga(h,'F470','2026-12-18');}},
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'F-53: paga l’hotel',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive e pagamenti → Pagamento a un fornitore',
     campi:[['Fornitore','F480 Hotel Fiera Bologna: cambialo, il modulo propone il primo fornitore con debiti aperti'],['Fattura','HFB-3317'],['Importo','vuoto = tutto il debito'],['Data','18/12/2026']],punti:PPAGA('F480','Hotel Fiera Bologna','HFB-3317','2026-12-18',function(h){return paga(h,'F480','2026-12-18');}),
     attesa:'D 20 / A 10 Banca: il debito verso Hotel Fiera Bologna va a zero.',fatto:function(h){return paga(h,'F480','2026-12-18');}},
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'F-53: paga il carburante',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive e pagamenti → Pagamento a un fornitore',
     campi:[['Fornitore','F490 Carburanti Valdarno: cambialo, il modulo propone il primo fornitore con debiti aperti'],['Fattura','CV-2026-0457'],['Importo','vuoto = tutto il debito'],['Data','18/12/2026']],punti:PPAGA('F490','Carburanti Valdarno','CV-2026-0457','2026-12-18',function(h){return paga(h,'F490','2026-12-18');}),
     attesa:'D 20 / A 10 Banca: il debito verso Carburanti Valdarno va a zero.',fatto:function(h){return paga(h,'F490','2026-12-18');}},
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'F-53: paga la cena di rappresentanza',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive e pagamenti → Pagamento a un fornitore',
     campi:[['Fornitore','F495 Enoteca Il Ceppo: cambialo, il modulo propone il primo fornitore con debiti aperti'],['Fattura','ENO-2026-212'],['Importo','vuoto = tutto il debito'],['Data','18/12/2026']],punti:PPAGA('F495','Enoteca Il Ceppo','ENO-2026-212','2026-12-18',function(h){return paga(h,'F495','2026-12-18');}),
     attesa:'D 20 / A 10 Banca: il debito verso Enoteca Il Ceppo va a zero.',fatto:function(h){return paga(h,'F495','2026-12-18');}},
    {g:'10b · Spese generali e trasferte',data:'18/12/2026',titolo:'F-53: paga l’officina',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive e pagamenti → Pagamento a un fornitore',
     campi:[['Fornitore','F498 Officina Meccanica Tosi: cambialo, il modulo propone il primo fornitore con debiti aperti'],['Fattura','OT-2026-77'],['Importo','vuoto = tutto il debito'],['Data','18/12/2026']],punti:PPAGA('F498','Officina Meccanica Tosi','OT-2026-77','2026-12-18',function(h){return paga(h,'F498','2026-12-18');}),
     attesa:'D 20 / A 10 Banca: il debito verso Officina Meccanica Tosi va a zero.',fatto:function(h){return paga(h,'F498','2026-12-18');}},
    {g:'10 · Finanza: mutuo, ritenuta, cambiale',data:'18/12/2026',titolo:'Mutuo: la banca presta 30.000 € per le macchine',contabile:true,dove:{ep:W+'mutui'},percorso:'Tesoreria e finanza → Mutui e rate → Chiedi un mutuo',
     campi:[['Banca','Banca Popolare dell’Umbria'],['Importo','30000'],['Tasso annuo %','4,8'],['Numero di rate','24'],['Rate','mensili'],['Prima rata','vuoto = 18/01/2027'],['Spese di istruttoria','200'],['Data','18/12/2026'],['Prima','«Calcola il piano» per vedere la rata (1.313,46) senza registrare nulla']],
     attesa:'D 10 Banca / A 37.10 Mutui passivi 30.000 · D 58 Spese / A 10 200. La banca risale a 62.121,18. Il mutuo NON è un ricavo: è un debito da restituire in 24 rate da 1.313,46.',
     nota:'Le macchine si usano per anni: si finanziano con un debito a medio termine, non con il conto corrente. Così l’anticipo su fatture resta per il circolante.',fatto:function(h){return !!mutuo(h);}},
    {g:'10 · Finanza: mutuo, ritenuta, cambiale',titolo:'Leggi il piano di ammortamento del mutuo',dove:{ep:W+'mutui'},percorso:'Tesoreria e finanza → Mutui e rate → Piano del mutuo',
     campi:[['Rata 1 (18/01/2027)','1.313,46 = capitale 1.193,46 + interessi 120 (30.000 × 4,8% / 12)'],['Rata 24 (18/12/2028)','quasi tutta capitale'],['Al 31/12/2026','debito 30.000: entro 12 mesi la parte delle rate 1–12, oltre 12 mesi il resto (bilancio, voce D4)']],
     nota:'Ammortamento francese: la rata è sempre uguale, cambia la composizione. Solo gli interessi sono un costo. Spunta a mano.'},
    {g:'10 · Finanza: mutuo, ritenuta, cambiale',data:'19/12/2026',titolo:'Parcella del commercialista con ritenuta d’acconto',contabile:true,dove:{ep:W+'ritenute'},percorso:'Tesoreria e finanza → Ritenute d’acconto → Registra la parcella',
     campi:[['Professionista','F800 Studio Rossi Commercialisti Associati'],['Numero','FT 45/2026'],['Prestazione','assistenza alla costituzione della società'],['Onorario','1000'],['Cassa previdenza %','4'],['IVA %','22'],['Ritenuta %','20'],['Data','19/12/2026']],
     attesa:'Onorario 1.000 + cassa 40 = 1.040 di costo (D 54) + IVA 22% su 1.040 = 228,80 (D 14) / A 20 Studio Rossi 1.268,80. La ritenuta non si scrive adesso: si trattiene al pagamento.',fatto:function(h){return !!parcella(h);}},
    {g:'10 · Finanza: mutuo, ritenuta, cambiale',data:'20/12/2026',titolo:'FB70: noleggio di transenne a Edil Sigma',contabile:true,dove:{ep:F+'fatture'},percorso:'FI → Fatture di servizi',
     campi:[['Cliente','C400 Edil Sigma'],['Descrizione','noleggio transenne per cantiere'],['Imponibile','1000'],['IVA %','22'],['Scadenza','20/02/2027'],['Data','20/12/2026']],
     attesa:'D 11 Edil Sigma 1.220 / A 44 Ricavi per servizi 1.000 + A 21 IVA 220.',nota:'Edil Sigma ha rischio C: prima di concedere 60 giorni chiediamo una cambiale, che è un titolo esecutivo.',fatto:function(h){return !!noleggio(h);}},
    {g:'10 · Finanza: mutuo, ritenuta, cambiale',data:'20/12/2026',titolo:'Edil Sigma accetta una cambiale tratta',contabile:true,dove:{ep:W+'cambiali'},percorso:'Tesoreria e finanza → Cambiali e bolli → Il cliente paga con una cambiale',
     campi:[['Fattura','quella del noleggio a Edil Sigma (1.220)'],['Tipo','tratta: la emettiamo noi, il cliente la accetta'],['Scadenza','20/02/2027'],['Importo','vuoto = tutta la fattura'],['Data','20/12/2026']],
     attesa:'D 11.10 Cambiali attive / A 11 Edil Sigma 1.220: la fattura si chiude, il credito cambia forma. Bollo 12‰ della tratta a nostro carico: D 87 Imposta di bollo / A 10 14,64.',fatto:function(h){return !!tratta(h);}},
    // ── 11 · sopravvenienza ──
    {g:'11 · Sopravvenienza',data:'21/12/2026',titolo:'L’assicurazione riconosce un indennizzo',contabile:true,dove:{ep:F+'sopravvenienze'},percorso:'FI → Sopravvenienze attive',
     campi:[['Compagnia','F400 Assicurazioni Omega'],['Riferimento','LIQ-4471'],['Evento','indennizzo per il sinistro del 10/12'],['Importo','500'],['Data','21/12/2026']],
     attesa:'D 09 Crediti verso compagnie di assicurazione / A 84 Sopravvenienze attive 500. Fuori campo IVA: nessuna fattura.',
     nota:'È un provento che non nasce dalla gestione caratteristica e non era previsto: per questo è una sopravvenienza attiva (nel bilancio, «altri ricavi e proventi» A5).',fatto:function(h){return (h.S.sopravvenienze || []).some(function(x){return x.rif==='LIQ-4471';});}},
    {g:'11 · Sopravvenienza',data:'21/12/2026',titolo:'Paga il commercialista con un assegno: trattieni la ritenuta',contabile:true,dove:{ep:W+'ritenute'},percorso:'Tesoreria e finanza → Ritenute d’acconto → Paga la parcella al netto',
     campi:[['Parcella','FT 45/2026'],['Mezzo','assegno bancario'],['Numero dell’assegno','AB-1234567'],['Data','21/12/2026']],
     attesa:'D 20 Studio Rossi 1.268,80 / A 29.10 Erario c/ritenute 200 (20% del solo onorario) / A 18.10 Assegni emessi in circolazione 1.068,80. La banca non scende ancora: l’assegno sarà addebitato quando il commercialista lo versa.',
     nota:'L’azienda è sostituto d’imposta: trattiene 200 € di IRPEF del professionista e li verserà allo Stato con l’F24 (codice 1040) entro il 16 gennaio.',fatto:function(h){var p=parcella(h);return !!p && !!p.pagata;}},
    {g:'11 · Sopravvenienza',data:'28/12/2026',titolo:'Incassa l’indennizzo',contabile:true,dove:{ep:F+'sopravvenienze'},percorso:'FI → Sopravvenienze attive → Incasso dell’indennizzo',campi:[['Indennizzo','LIQ-4471'],['Data','28/12/2026']],
     attesa:'D 10 / A 09 500. Il ricavo era già nel conto 84: l’incasso non lo raddoppia.',fatto:function(h){return (h.S.sopravvenienze || []).some(function(x){return x.rif==='LIQ-4471' && x.incassato;});}},
    // ── 12 · cessioni ──
    {g:'12 · Rivendita dei macchinari',data:'22/12/2026',titolo:'Vendi il carrello elevatore: minusvalenza',contabile:true,dove:{ep:K+'cessione'},percorso:'FI → Cespiti → Cessione di un cespite',campi:[['Cespite','CE-0004 Carrello elevatore elettrico'],['Acquirente','C600 Usato Epsilon'],['Prezzo','10500'],['IVA %','22'],['Data','22/12/2026']],
     attesa:'Prima la quota di dicembre: 12.000 × 20% × 1/12 = 200 (D 50 / A 04). Poi la vendita: D 11 12.810 + D 04 200 + D 46 Minusvalenza 1.300 / A 03 12.000 + A 21 2.310. Valore netto 11.800 > prezzo 10.500.',
     fatto:function(h){var c=cesp(h,'Carrello elevatore elettrico');return !!c && !!c.cessione && !!c.cessione.contabile;}},
    {g:'12 · Rivendita dei macchinari',data:'22/12/2026',titolo:'Vendi la sega circolare: plusvalenza',contabile:true,dove:{ep:K+'cessione'},percorso:'FI → Cespiti → Cessione di un cespite',campi:[['Cespite','CE-0005 Sega circolare'],['Acquirente','C600'],['Prezzo','2800'],['IVA %','22'],['Data','22/12/2026']],
     attesa:'Quota di dicembre 2.000 × 10% × 1/12 = 16,67 (D 50 / A 02). Vendita: D 11 3.416 + D 02 16,67 / A 01 2.000 + A 21 616 + A 45 Plusvalenza 816,67. Prezzo 2.800 > valore netto 1.983,33.',
     fatto:function(h){var c=cesp(h,'Sega circolare');return !!c && !!c.cessione && !!c.cessione.contabile;}},
    {g:'12 · Leasing e assegno',data:'23/12/2026',titolo:'Leasing: il nuovo carrello elevatore a batteria',contabile:true,dove:{ep:W+'leasing'},percorso:'Tesoreria e finanza → Leasing e canoni → Firma il contratto',
     campi:[['Società','F810 Leasing Umbria'],['Bene','Carrello elevatore a batteria (nuovo)'],['Valore','18000'],['Maxicanone','1800'],['Canone mensile','480'],['Numero di canoni','35'],['Riscatto','180'],['Durata','36 mesi'],['IVA %','22'],['Classe al riscatto','Mezzi di movimentazione'],['Data','23/12/2026']],
     attesa:'D 88 Canoni di leasing 1.800 + D 14 IVA 396 / A 10 2.196 (addebito SDD). Il carrello NON entra tra i cespiti: lo si usa, ma è della società di leasing fino al riscatto.',
     nota:'Abbiamo venduto il carrello usato (minusvalenza) e ne prendiamo uno nuovo senza immobilizzare 18.000 €: il leasing è un modo di finanziare un bene.',fatto:function(h){return !!leasing(h);}},
    {g:'12 · Leasing e assegno',data:'23/12/2026',titolo:'La banca addebita l’assegno del commercialista',contabile:true,dove:{ep:W+'assegni'},percorso:'Tesoreria e finanza → Assegni → La banca addebita l’assegno',
     campi:[['Assegno','AB-1234567 Studio Rossi 1.068,80'],['Data','23/12/2026']],
     attesa:'D 18.10 Assegni emessi in circolazione / A 10 Banca 1.068,80. Ora l’estratto conto e la contabilità tornano uguali.',fatto:function(h){var a=assegnoComm(h);return !!a && a.stato==='addebitato';}},
    {g:'12 · Leasing e assegno',data:'28/12/2026',titolo:'Sconta in banca la cambiale di Edil Sigma',contabile:true,dove:{ep:W+'cambiali'},percorso:'Tesoreria e finanza → Cambiali e bolli → Sconto in banca',
     campi:[['Cambiale','CA-001 Edil Sigma 1.220, scade il 20/02/2027'],['Tasso di sconto','6'],['Commissione','3'],['Data','28/12/2026']],
     attesa:'Interessi 1.220 × 6% × 54/365 = 10,83. D 10 1.206,17 + D 60 Interessi 10,83 + D 58 Commissione 3 / A 11.10 Cambiali attive 1.220. Se Edil Sigma non pagherà, la banca ci riaddebiterà la cambiale.',fatto:function(h){var c=tratta(h);return !!c && c.stato==='scontata';}},
    {g:'12 · Rivendita dei macchinari',data:'29/12/2026',titolo:'F-28: incassa le due cessioni',contabile:true,dove:{ep:V+'incassi'},percorso:'SD → Incassi e partite',campi:[['Cliente','C600 Usato Epsilon'],['Importo','16226'],['Riferimento','CESSIONI CARRELLO E SEGA'],['Data valuta','29/12/2026']],
     attesa:'D 10 / A 11 16.226 (12.810 + 3.416).',fatto:function(h){return reg(h,'INCASSO','2026-12-29');}},
    {g:'12 · Rivendita dei macchinari',data:'30/12/2026',titolo:'F-28: Delta paga in anticipo',contabile:true,dove:{ep:V+'incassi'},percorso:'SD → Incassi e partite',campi:[['Cliente','C200 Delta Noleggi'],['Importo','8608,32'],['Riferimento','SALDO FATTURA DELTA'],['Data valuta','30/12/2026']],
     attesa:'D 10 / A 11 8.608,32. Resta aperto solo il credito verso Beta (anticipato dalla banca).',nota:'Per i centesimi usa la virgola.',fatto:function(h){return reg(h,'INCASSO','2026-12-30');}},
    // ── 13 · stipendi ──
    {g:'13 · Stipendi',data:'31/12/2026',titolo:'Calcola le paghe di dicembre',dove:{ep:Y+'cedolino'},percorso:'Paghe → Presenze e cedolino → Calcolo',campi:[['Periodo','2026-12']],
     attesa:'3 cedolini (assunti il 01/12: un solo mese). Con la tredicesima di 1/12 e il conguaglio IRPEF: netti 5.865,08; costo per l’azienda 10.426,96. Nessuna addizionale trattenuta a dicembre. Nessuna scrittura.',
     nota:'Leggi un cedolino: la 13ª matura per i mesi lavorati, le detrazioni per lavoro dipendente si rapportano al periodo di lavoro. Leggi anche il riquadro delle addizionali: la regionale della Toscana (1,42% fino a 15.000 €) e la comunale di Firenze (0,20%, esente fino a 25.000 €) del 2026 si calcolano al conguaglio sull’imponibile dell’anno, ma si trattengono nel 2027 in 11 rate da gennaio a novembre. Assunti a dicembre, in busta non c’è nessuna rata: regionale 27,25 + 29,20 + 33,74 = 90,19 € da trattenere nel 2027, comunale zero (sotto i 25.000 €).',fatto:function(h){return ((h.S.hr || {}).cedolini || []).some(function(c){return c.periodo==='2026-12';});}},
    {g:'13 · Stipendi',data:'31/12/2026',titolo:'Registra le paghe in contabilità',contabile:true,dove:{ep:Y+'contabilita'},percorso:'Paghe → Registrazione, stipendi e F24',campi:[['Periodo','2026-12'],['Data','31/12/2026']],
     attesa:'D 80 Salari 7.529,17 + D 81 Oneri sociali 2.340,07 + D 82 TFR 557,72 / A 27 Netti 5.865,08 + A 28 INPS 2.956,71 + A 24 INAIL 112,94 + A 29 Ritenute 972,16 + A 31 Fondo TFR 520,07.',
     dopo:'Nel giornale il programma scrive una riga per dipendente, con il centro di costo: 80, 81 e 82 compaiono tre volte (es. Salari 2.275,00 + 2.437,50 + 2.816,67 = 7.529,17). La somma per conto è quella qui sopra. Nel laboratorio di ragioneria puoi ricostruirla riga per riga oppure con un’unica riga per conto.',
     fatto:function(h){return reg(h,'PAGHE','2026-12-31');}},
    {g:'13 · Stipendi',data:'31/12/2026',titolo:'Paga gli stipendi',contabile:true,dove:{ep:Y+'contabilita'},percorso:'Paghe → Registrazione, stipendi e F24 → Pagamento dei netti',campi:[['Periodo','2026-12'],['Data','31/12/2026']],
     attesa:'D 27 / A 10 5.865,08. Ritenute e contributi si versano con l’F24 a gennaio: a fine anno sono debiti. Le addizionali 2026 no: non sono ancora state trattenute, quindi al 31/12 non sono un debito dell’azienda.',fatto:function(h){return reg(h,'PAGAMENTO_STIPENDI','2026-12-31');}},
    // ── 14 · assestamenti ──
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'Risconto attivo sull’assicurazione',contabile:true,dove:{ep:H+'assestamenti'},percorso:'FI → IVA, imposte, chiusura → Ratei e risconti',
     campi:[['Tipo','Risconto attivo'],['Conto','83 Assicurazioni'],['Descrizione','polizza POL-2026-118'],['Importo','1200'],['Periodo','dal 01/12/2026 al 30/11/2027'],['Data','31/12/2026'],['Prima','«Calcola la quota» per vedere il conto']],
     attesa:'1.200 × 334 / 365 giorni = 1.098,08 di competenza del 2027: D 06 Risconti attivi / A 83 Assicurazioni 1.098,08. Nel 2026 resta un costo di 101,92 (31 giorni).',fatto:function(h){return !!ass(h,'risconto-attivo','83');}},
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'Risconto attivo sul fitto del capannone',contabile:true,dove:{ep:H+'assestamenti'},percorso:'FI → IVA, imposte, chiusura → Ratei e risconti',
     campi:[['Tipo','Risconto attivo'],['Conto','86 Fitti passivi'],['Descrizione','fitto capannone AFF-2026-12, trimestre anticipato'],['Importo','3000'],['Periodo','dal 01/12/2026 al 28/02/2027'],['Data','31/12/2026'],['Prima','«Calcola la quota» per vedere il conto']],
     attesa:'Il 01/12 abbiamo pagato in anticipo dicembre, gennaio e febbraio (3.000 €, 90 giorni), ma solo dicembre è del 2026: 3.000 × 59 / 90 = 1.966,67 sono di competenza del 2027. D 06 Risconti attivi / A 86 Fitti passivi 1.966,67. Nel 2026 resta un costo di 1.033,33 (31 giorni), lo stesso di un mese di fitto.',nota:'Se il fitto si pagasse a fine trimestre (posticipato) servirebbe invece un rateo passivo di 1.033,33: il costo del 2026 è lo stesso, cambia solo se i soldi escono prima o dopo. La cauzione (09.20) non si tocca: non è un costo.',fatto:function(h){return !!ass(h,'risconto-attivo','86');}},
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'Rateo passivo sugli interessi del mutuo',contabile:true,dove:{ep:W+'mutui'},percorso:'Tesoreria e finanza → Mutui e rate → Registra il rateo di interessi',
     campi:[['Mutuo','MU-001'],['Data di bilancio','31/12/2026']],
     attesa:'La prima rata (18/01/2027) paga 120 € di interessi per il periodo 18/12/2026 – 17/01/2027 (31 giorni); 14 giorni sono del 2026: 120 × 14 / 31 = 54,19. D 74 Interessi passivi su mutui / A 39 Ratei passivi 54,19.',fatto:function(h){return !!ass(h,'rateo-passivo','74');}},
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'Risconto attivo sul maxicanone del leasing',contabile:true,dove:{ep:W+'leasing'},percorso:'Tesoreria e finanza → Leasing e canoni → Risconta il maxicanone',
     campi:[['Contratto','LS-001 carrello'],['Data di bilancio','31/12/2026']],
     attesa:'Il maxicanone paga in anticipo tutto il contratto (23/12/2026 – 22/12/2029, 1.096 giorni): 1.800 × 1.087 / 1.096 = 1.785,22 di competenza futura. D 06 Risconti attivi / A 88 Canoni di leasing 1.785,22. Nel 2026 restano 14,78 (9 giorni).',fatto:function(h){return !!ass(h,'risconto-attivo','88');}},
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'Svalutazione crediti: lo 0,5% dei crediti verso clienti',contabile:true,dove:{ep:W+'crediti'},percorso:'Tesoreria e finanza → Crediti dubbi e perdite → Accantona',
     campi:[['Importo','vuoto = il limite fiscale'],['Data','31/12/2026']],
     attesa:'Crediti al 31/12: solo Beta 12.912,48 (la cambiale di Edil Sigma è scontata, Delta e Usato Epsilon hanno pagato). 0,5% = 64,56: D 89 Svalutazione crediti / A 11.90 Fondo svalutazione crediti 64,56. Deducibile IRES, non deducibile IRAP.',
     fatto:function(h){return (FIN(h).svalutazioni || []).some(function(s){return s.anno==='2026';});}},
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'Imposta di bollo del 4° trimestre',dove:{ep:W+'bolli'},percorso:'Tesoreria e finanza → Imposta di bollo',
     campi:[['Trimestre','2026-T4'],['Fatture senza IVA oltre 77,47 €','nessuna: tutte le nostre fatture hanno l’IVA'],['Cambiali','tratta CA-001: bollo 14,64 già pagato con la marca']],
     nota:'Se avessimo fatture esenti o export, ognuna pagherebbe 2 € con l’F24 (codice 2524 entro il 28/02/2027). Spunta a mano.'},
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'AFAB: ammortamenti di dicembre',contabile:true,dove:{ep:K+'ammortamenti'},percorso:'FI → Cespiti → Ammortamenti',campi:[['Data di registrazione','31/12/2026']],
     attesa:'Una mensilità per le tre macchine rimaste: taglierina 15.000 × 10% / 12 = 125 · piegatubi 66,67 · saldatrice 50 = 241,67 (D 50 / A 02). Carrello e sega sono già ammortizzati fino alla cessione.',
     nota:'Il fisco ammette nel primo anno metà del coefficiente: 750, 400, 300. La quota di bilancio è più bassa: nessuna variazione fiscale.',dopo:'Nel giornale il programma scrive una coppia di righe per cespite (D 50 125 / A 02 125, poi 66,67 e 50); nel laboratorio di ragioneria puoi ricostruirla così oppure con un’unica riga D 50 241,67 / A 02 241,67. Se trovi 20% invece di 10% hai scritto un’aliquota diversa all’acquisto.',fatto:function(h){var c=cesp(h,'Taglierina a nastro');return !!c && c.ammortamenti.some(function(a){return a.data==='2026-12-31';});}},
    {g:'14 · Inventario di fine anno',titolo:'Classificazione ABC dei materiali',dove:{ep:I+'abc'},percorso:'WMS → Inventari → Classificazione ABC',campi:[['Criterio','valore dei consumi e delle vendite di dicembre a costo standard'],['Risultato','TR-STD in classe A; leggi la classe dei semilavorati e del ferro e quante conte l’anno prevede']],
     nota:'Si contano più spesso i materiali di classe A. Spunta a mano.'},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'Prepara l’inventario periodico: perimetro, cut-off e documenti',dove:{ep:M+'mappa'},percorso:'WMS → Mappa delle ubicazioni; poi WMS → Monitor',
     campi:[['Che cosa si conta','TUTTO il ferro, tutti i semilavorati (HALB SL-TAGLIO) e tutti i prodotti finiti (TR-STD): è l’inventario periodico di fine anno, una volta, a magazzino fermo'],['Dove','ferro F-01 e F-02 · semilavorati 01-04-1 e 03-05-2 · prodotti finiti 01-01-1, 01-01-2, 01-02-1, 01-02-2, 01-03-1, 01-03-2, 03-04-1: sono le ubicazioni dove questi materiali sono stati a dicembre, anche se oggi alcune sono vuote'],['Cut-off','31/12/2026 a fine giornata: vendite, produzione, rottamazione e spedizioni di dicembre sono già registrate. Durante la conta nessun prelievo e nessuna messa a posto'],['Controllo prima','Monitor: nessun compito RF aperto; se ce n’è uno, confermalo prima'],['Documenti','lista di conta numerata e cieca; i fasci di ferro si pesano con la bilancia della gru, i kit e le transenne si contano a pezzi']],
     nota:'Differenza con l’inventario a rotazione (classe ABC) del Laboratorio 2: a rotazione si conta un po’ alla volta durante l’anno; il periodico conta tutto il perimetro alla stessa data, a fine esercizio, e serve per le rimanenze di bilancio. Le ubicazioni vuote si contano lo stesso: si conferma a zero. Spunta a mano.'},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'LI01N: crea il documento dell’inventario periodico di fine anno',dove:{ep:I+'documenti'},percorso:'WMS → Inventari → Documenti d’inventario → Crea',
     campi:[['Tipo','Inventario per ubicazioni scelte'],['Ubicazioni','F-01, F-02, 01-04-1, 03-05-2, 01-01-1, 01-01-2, 01-02-1, 01-02-2, 01-03-1, 01-03-2, 03-04-1'],['Tolleranza','10'],['Data','31/12/2026']],
     attesa:'Documento con 11 ubicazioni e 12 posizioni: F-02 due fasci di ferro (colate COL-1204 e COL-1206), 03-05-2 un cassone SL-TAGLIO e 9 ubicazioni vuote da confermare a zero (F-01, 01-04-1 e le sette dei prodotti finiti). Nessuna scrittura.',
     nota:'I 10 kit per il deposito esterno D200 non sono ancora partiti: il trasferimento si fa DOPO l’inventario, così nessun kit è contato due volte o dimenticato.',fatto:function(h){return !!inv(h);}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'Attiva l’inventario e stampa la lista di conta',dove:{ep:I+'documenti'},percorso:'WMS → Inventari → Documenti → Attiva; poi Lista di conta da stampare',campi:[['Data di riferimento','31/12/2026'],['Lista','conta cieca: le quantità a sistema non si vedono']],
     attesa:'Le 11 ubicazioni sono bloccate: niente prelievi né messe a posto finché non si chiude.',fatto:function(h){var d=inv(h);return !!d && d.stato!=='creato';}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'RF Inventario: conta la catasta F-02 con la pistola',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → scheda 📝 Inventario',
     campi:[['Leggi l’ubicazione','F-02 (Invio)'],['Colata COL-1204','240 (peso del fascio sulla bilancia della gru)'],['Colata COL-1206','488 (peso del fascio sulla bilancia della gru)'],['Pulsante','Registra la conta']],
     attesa:'Conta cieca salvata per F-02: mancano ancora il cassone 03-05-2 e le 9 ubicazioni vuote.',nota:'Conta cieca: la pistola non ti dice quanto dovresti trovare. Scrivi il peso che leggi, non quello che ti aspetti.',fatto:function(h){var d=inv(h);return !!d && d.righe.filter(function(r){return r.ubic==='F-02';}).every(function(r){return r.conta1!==null;});}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'LI11N: registra alla scrivania la conta del cassone e delle ubicazioni vuote',dove:{ep:I+'documenti'},percorso:'WMS → Inventari → Documenti → Registra la conta',
     campi:[['03-05-2 SL-TAGLIO','19 (ne trovi uno in meno)'],['F-01, 01-04-1, 01-01-1, 01-01-2, 01-02-1, 01-02-2, 01-03-1, 01-03-2, 03-04-1','0 per ciascuna: sono vuote, lascia vuoto il campo «materiale trovato»'],['F-02','già contata con la pistola: lascia com’è'],['Contato da','il tuo nome']],
     attesa:'Due posizioni oltre la tolleranza di 10 €: F-02 colata COL-1206 −12 kg × 0,95 = 11,40 € e 03-05-2 −1 kit × 14,60 = 14,60 €. Il documento passa a «riconta». Le ubicazioni dei prodotti finiti sono confermate a zero: tutte le 300 transenne sono state vendute.',
     nota:'Lo zero è una conta: dice «ho guardato e non c’è niente». Un campo lasciato vuoto invece vuol dire «non ho ancora contato».',fatto:function(h){var d=inv(h);return !!d && ['riconta','contato','chiuso'].indexOf(d.stato)>=0;}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'LI14: riconta il fascio di ferro e il cassone',dove:{ep:I+'documenti'},percorso:'WMS → Inventari → Documenti → Registra la riconta',
     campi:[['ATTENZIONE: una casella per ogni UdC','Compila TUTTE le righe RICONTA visualizzate, anche quelle aggiuntive. Non lasciare vuoti.'],['F-01 se compare il fascio esaurito','0 kg'],['F-02 colata COL-1204 se richiesta','240 kg (fascio residuo)'],['F-02 colata COL-1206','488 (un collega ripesa il fascio con la stessa bilancia)'],['03-05-2 SL-TAGLIO','19 (il secondo conteggio conferma il primo)'],['Contato da','Secondo operatore (scrivi il nome nella casella)'],['Pulsante','Registra la riconta (LI14)']],
     attesa:'Riconta registrata: stato «contato». Tutte le righe richieste devono avere una quantità di riconta. Se rimane da ricontare, cerca le righe ancora vuote e completa anche quelle.',nota:'Se il pulsante LI14 non compare, controlla il documento selezionato: deve essere quello di inventario di fine anno, in stato da ricontare. Se risulta ancora attivo, completa LI11N; se risulta contato senza riconta, verifica le quantità e la tolleranza della prima conta con il docente. Non creare un altro documento e non chiudere quello esistente. In azienda la riconta la fa un’altra persona.',fatto:function(h){var d=inv(h);return !!d && ['contato','chiuso'].indexOf(d.stato)>=0 && d.righe.some(function(r){return r.conta2!==null;});}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'Ammanco di ferro: cerca la causa e fatti autorizzare la rettifica',dove:{ep:I+'documenti'},percorso:'WMS → Inventari → Documenti (lettura); lista di conta stampata, colonna Note',
     campi:[['Riscontro','riconta confermata: nella colata COL-1206 ci sono 488 kg invece di 500'],['Documento trovato','in reparto taglio il capo magazzino trova il buono di prelievo cartaceo BP-2912 del 29/12/2026: 12 kg di barre della colata COL-1206 presi per costruire due staffe di rinforzo della rastrelliera, mai registrati nel gestionale'],['Autorizzazione','il responsabile di magazzino autorizza la rettifica con AUT-2026-12'],['Causale da scrivere nella colonna Note della lista di conta','FERRO colata COL-1206 in F-02: 500 kg a sistema, 488 contati e ricontati; prelievo interno BP-2912 non registrato; rettifica −12 kg autorizzata AUT-2026-12'],['Il kit SL-TAGLIO','nessun documento spiega il pezzo mancante: la causale dice solo «ammanco verificato con riconta», senza inventare una causa']],
     nota:'È la regola del Laboratorio 2: prima il riconteggio e i documenti, poi la rettifica autorizzata con una causale che cita articolo, riconteggio, documento e autorizzazione. Le barre usate per la rastrelliera sono un costo dell’anno: con la rettifica entrano in contabilità. Spunta a mano.'},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'LI20: chiudi l’inventario nel WMS',dove:{ep:I+'documenti'},percorso:'WMS → Inventari → Documenti → Chiudi nel WMS',campi:[['Data','31/12/2026']],
     attesa:'F-02 ora riporta 240 + 488 = 728 kg, 03-05-2 riporta 19 kit; i 12 kg e il kit mancante vanno nella zona differenze 999. Ubicazioni sbloccate. Ancora nessuna scrittura.',fatto:function(h){var d=inv(h);return !!d && d.stato==='chiuso';}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'LI21: registra le differenze in contabilità',contabile:true,dove:{ep:I+'differenze'},percorso:'WMS → Inventari → Differenze inventariali → Registra',campi:[['Data','31/12/2026']],
     attesa:'Due documenti con il movimento 711. FERRO: D 65 Differenze inventariali / A 12 Magazzino ferro 11,40 (12 kg × 0,95 al costo standard). SL-TAGLIO: D 65 / A 07 Magazzino semilavorati 14,60. Sul conto 65 ci sono 26,00. Ora la contabilità dice quello che c’è davvero: 728 kg di ferro e 19 SL-TAGLIO.',fatto:function(h){return reg(h,'DIFFERENZA_INVENTARIO','2026-12-31');}},
    {g:'14 · Inventario di fine anno',titolo:'Valorizza la rimanenza di ferro con i quattro metodi',dove:{ep:I+'valorizzazione'},percorso:'WMS → Inventari → Valorizzazione delle rimanenze',
     campi:[['Materiale','FERRO, 728 kg dopo la rettifica dei 12 kg'],['FIFO','restano gli acquisti più recenti: 228 × 1,00 + 500 × 1,08 = 768'],['LIFO','restano i più vecchi: 728 × 1,00 = 728'],['Costo medio ponderato','736,82 (prezzo medio (2.800 × 1,00 + 500 × 1,08) ÷ 3.300 kg = 1,0121 €/kg; 728 × 1,0121)'],['Costo standard (in bilancio)','728 × 0,95 = 691,60']],
     nota:'Il bilancio di questo sistema tiene il magazzino a costo standard: le differenze verso il prezzo pagato sono nel conto 63. Spunta a mano.'},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'Scorta minima del ferro: è ora di riordinare?',dove:{ep:M+'scorte'},percorso:'WMS → Scorta minima e riordino → Imposta la scorta minima',
     grande:'IO PROPONGO MA TU NON COMPRARE: ALLA FINE ANDRAI VOLUTAMENTE SOTTOSCORTA.',campi:[['Materiale','FERRO'],['Scorta minima (punto di riordino)','1000'],['Scorta massima','3000'],['Pulsante','Salva la scorta minima']],
     attesa:'Riga FERRO: libera 728 + in arrivo 0 = 728 kg, sotto il minimo di 1.000 → 🔴 SOTTO SCORTA, proposta di riordino 2.272 kg (3.000 − 728). L’avviso rosso compare anche nel Monitor: è una segnalazione gestionale prevista, NON un errore dell’allievo. Nessun movimento e nessuna scrittura.',
     nota:'IO PROPONGO IL RIORDINO DI 2.272 KG, MA TU NON COMPRARE! Così a fine esercizio andrai volutamente sottoscorta: è proprio ciò che prevede la traccia. I 728 kg sono corretti, anche dopo il riordino urgente obbligatorio di 500 kg. Il sistema PROPONE 2.272 kg, non ordina: la richiesta d’acquisto si farà a gennaio, in questo esercizio NON crearla. Le transenne e i kit non hanno un minimo: riga grigia.',fatto:function(h){return !!(h.S.scorte && h.S.scorte.FERRO && h.S.scorte.FERRO.min===1000);}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'Trasferimento: 10 kit al deposito esterno D200',dove:{ep:M+'depositi'},percorso:'WMS → Deposito esterno e merce in viaggio → 1 · Crea il trasferimento',
     campi:[['Da dove parte','dal magazzino W100 al deposito esterno D200'],['Materiale','SL-TAGLIO'],['Quantità da trasferire','10'],['Data','31/12/2026'],['Arrivo previsto','02/01/2027'],['Pulsante','Crea il trasferimento']],
     attesa:'Trasferimento UB001 e 1 compito «Prelievo per il deposito esterno»: 10 kit dal cassone in 03-05-2 alla banchina GI-ZONE. Nessuna scrittura: la merce resta nostra.',
     nota:'La filiale vicina ai cantieri vuole 10 kit pronti per gennaio. Negli ERP enterprise è un ordine di trasferimento (tipo UB) tra due depositi della stessa azienda.',fatto:function(h){return !!trasfKit(h);}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'RF: preleva i 10 kit per il deposito',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','31/12/2026'],['Compito','il «Prelievo per il deposito esterno» da 03-05-2 a GI-ZONE']],
     attesa:'10 kit in banchina GI-ZONE, 9 restano nel cassone in 03-05-2. Il trasferimento è «prelevato, pronto da spedire».',nota:rf,fatto:function(h){return fatti(compiti(h,'DEPOSITO'),1);}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'Uscita 351: il camion parte, i kit sono in viaggio',dove:{ep:M+'depositi'},percorso:'WMS → Deposito esterno e merce in viaggio → 2 · Carica il camion',
     campi:[['Trasferimento','UB001 · W100 → D200 · 10 SL-TAGLIO'],['Data di partenza','31/12/2026'],['Pulsante','Registra l’uscita 351 (merce in viaggio)']],
     attesa:'Stato 🚚 «IN VIAGGIO: non è né qua né là». Tabella per luogo, SL-TAGLIO: W100 9 + in viaggio 10 + D200 0 = 19 contabili. Nessuna scrittura.',
     nota:'Il camion parte l’ultimo giorno dell’anno e arriva il 2 gennaio: a fine anno questi 10 kit sono sulla strada.',fatto:function(h){var t=trasfKit(h);return !!t && !!t.partito;}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'Dove si trova? I kit sul camion a fine anno',dove:{ep:M+'mappa'},percorso:'WMS → Mappa delle ubicazioni → «🔎 Dove si trova?» SL-TAGLIO; poi WMS → Arretrato e scadenze',
     campi:[['Dove si trova','SL-TAGLIO: 9 ✅ libere in 03-05-2; 10 ⛔ «SUL CAMION tra due depositi»'],['Mappa','in fondo il riquadro «Fuori dal magazzino W100»: IN-VIAGGIO con 10 SL-TAGLIO'],['Arretrato','data di oggi 31/12/2026: «5 · Merce in viaggio tra depositi», UB001 🟡 scade fra 2 giorni']],
     attesa:'19 kit in contabilità, ma solo 9 prelevabili da W100. Al 31/12 anche i 10 sul camion sono nelle rimanenze di bilancio (conto 07): sono nostri, anche se non sono né qua né là.',
     nota:'Lettura: spunta a mano. È lo «stock in transito» della rete dei depositi che si studia nella MasterSupplyChain Academy.'},
    {g:'14 · Inventario di fine anno',titolo:'KPI di magazzino di dicembre',dove:{ep:Z+'kpi'},percorso:'WMS → Innovazione → KPI di magazzino',campi:[['Leggi','accuratezza dell’inventario, ordini perfetti, tempo dal ricevimento allo scaffale, compiti per risorsa']],
     nota:'Facoltativo: spunta a mano dopo la lettura.'},
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'KO88: chiudi i due ordini indipendenti',dove:{ep:C+'chiusura'},percorso:'CO → Chiusura degli ordini e varianze → Varianze e liquidazione',campi:[['Data','31/12/2026']],
     attesa:'Varianza zero sui due ordini: ferro e ore effettivi uguali allo standard. Gli ordini passano a CLSD. Nessuna scrittura.',
     nota:'Se avessimo confermato ore in più, la differenza andrebbe sul conto 61 Varianze di produzione.',fatto:function(h){return ['TR-STD','SL-TAGLIO'].every(function(m){var o=prod(h,m);return !!o && !!o.liquidazione;});}},
    {id:'dicembre-giornale',g:'14 · Controllo contabile',data:'31/12/2026',titolo:'Rileggi il giornale dopo il tentativo di ragioneria',dove:{ep:F+'giornale'},percorso:'Laboratorio di ragioneria → invia un tentativo completo; FI → Libro giornale',
     campi:[['Prima della soluzione','Per ogni domanda compila conti, sezioni Dare/Avere e importi e invia un tentativo valutabile; un clic senza dati non vale'],['Dopo il tentativo','Confronta il documento nel giornale: data, numero, descrizione, righe Dare e righe Avere, totale del documento e quadratura'],['Evidenza','Conserva il numero di una fattura cespite, di un consumo 261 e di una conferma CO11N; distingui i rispettivi conti e gli importi']],
     attesa:'Un solo libro giornale integrato. Gli errori del tentativo rimangono evidenze didattiche: consultare la soluzione non trasforma il tentativo in risposta corretta.',nota:'Se ci sono documenti ancora bloccati dal quiz, viste e totali consultabili possono essere parziali. Completa il tentativo prima di cercare le scritture nelle viste derivate.'},
    {id:'dicembre-mastrini',g:'14 · Controllo contabile',data:'31/12/2026',titolo:'Apri i mastrini e riconciliali con il giornale',dove:{ep:F+'mastro'},percorso:'FI → Mastrini per conto; oppure dal conto del documento nel giornale',
     campi:[['Conto','Scegli un conto nel selettore e premi Mostra mastrino: prova 10 Banca, 12 Ferro, 07 Semilavorati, 72 e 75 Attività'],['Lettura','Data, documento, descrizione, Dare, Avere e saldo progressivo con sezione Dare/Avere esplicita'],['Collegamenti','Apri dal mastrino il documento del giornale; dal conto del giornale torna al relativo mastrino'],['Quadratura','Somma i movimenti dello stesso conto nel giornale e confronta Dare, Avere e saldo finale; non registrare altre scritture per ottenere il mastrino']],
     attesa:'Il mastrino è una vista delle medesime registrazioni, non una seconda contabilità. Sul conto 75 gli accrediti delle attività dei due ordini sommano 7.280.',nota:'La protezione del quiz vale anche qui. Un saldo residuo di centro non dimostra da solo inefficienza e non genera automaticamente WIP patrimoniale FI.'},
    // ── 14 · Partitari e conti di riconciliazione ──
    {id:'dicembre-partitario-fornitori',g:'14 · Partitari e riconciliazione',data:'31/12/2026',titolo:'FBL1N: interroga il partitario di Immobiliare Arno',dove:{ep:F+'partitari'},percorso:'FI → Contabilità → Partitari clienti e fornitori',
     campi:[['Partitario','Fornitori (FBL1N · conto 20)'],['Prima','Lascia «— tutti —» e premi «Mostra partitario»: vedi l’elenco dei saldi di tutti i fornitori'],['Fornitore','F450 Immobiliare Arno'],['Partite','tutte'],['Pulsante','Mostra partitario']],
     attesa:'Due righe: la fattura AFF-2026-12 del 01/12 in Avere 3.000 (partita PAREGGIATA) e il bonifico F-53 del 01/12 in Dare 3.000. Saldo zero: a Immobiliare Arno non dobbiamo niente. Nell’elenco dei saldi tutti i fornitori sono a zero: abbiamo pagato tutti entro il 31/12.',
     nota:'Il partitario è la scheda di UN fornitore. Il conto 20 Debiti verso fornitori è il suo «conto di riconciliazione»: ogni riga del partitario è anche lì. La cauzione (09.20) non c’è: non è un debito verso il fornitore, è un nostro credito.',
     fatto:function(h){return (h.S.fiInterrogazioni || []).some(function(x){return x.lato==='fornitore' && x.partner==='F450';});}},
    {id:'dicembre-partitario-clienti',g:'14 · Partitari e riconciliazione',data:'31/12/2026',titolo:'FBL5N: interroga il partitario del cliente Beta',dove:{ep:F+'partitari'},percorso:'FI → Contabilità → Partitari clienti e fornitori',
     campi:[['Partitario','Clienti (FBL5N · conto 11)'],['Cliente','C100 Beta Costruzioni'],['Al','31/12/2026'],['Partite','tutte, poi prova «solo aperte»'],['Pulsante','Mostra partitario']],
     attesa:'La fattura di Beta del 15/12 è APERTA: Beta ha 30 giorni e la pagherà il 14/01/2027. Il saldo del partitario al 31/12 è 12.912,48 Dare: è il credito verso Beta che va in bilancio. Gli altri clienti sono a zero (Delta ha pagato in anticipo, Edil Sigma con la cambiale).',
     nota:'L’anticipo su fattura della banca NON chiude la partita di Beta: la banca ci ha prestato dei soldi (conto 38), ma il debitore resta Beta finché non paga.',
     fatto:function(h){return (h.S.fiInterrogazioni || []).some(function(x){return x.lato==='cliente' && x.partner==='C100';});}},
    {id:'dicembre-riconciliazione',g:'14 · Partitari e riconciliazione',data:'31/12/2026',titolo:'Riconcilia i conti 11 e 20 con i partitari al 31/12',dove:{ep:F+'riconciliazione'},percorso:'FI → Contabilità → Conti di riconciliazione',
     campi:[['Riconcilia alla data','31/12/2026'],['Pulsante','Esegui la riconciliazione'],['Controlla','Per ogni conto: saldo del mastro = somma dei partitari, differenza 0,00']],
     attesa:'Conto 11 Crediti verso clienti: mastro 12.912,48 Dare = partitari clienti 12.912,48 (tutto Beta). Conto 20 Debiti verso fornitori: mastro zero = partitari fornitori zero. Esito: ✅ quadra. Ora i saldi dei clienti e dei fornitori sono pronti per il bilancio.',
     nota:'Se non quadrasse, la pagina mostra le righe registrate sul conto 11 o 20 senza il cliente o il fornitore: per questo la prima nota libera non accetta i conti 11 e 20 senza il nome del cliente o del fornitore.',
     fatto:function(h){return (h.S.fiRiconciliazioni || []).some(function(x){return x.data==='2026-12-31' && x.ok;});}},
    // ── 15 · IVA, imposte, chiusura ──
    {g:'15 · IVA, imposte e chiusura',data:'31/12/2026',titolo:'Liquida l’IVA di dicembre',contabile:true,dove:{ep:H+'iva'},percorso:'FI → IVA, imposte, chiusura → Liquidazione IVA',campi:[['Periodo','2026-12'],['Data','31/12/2026']],
     attesa:'A debito 7.026,80 (vendite 3.880,80 + cessioni 2.926 + noleggio 220) − a credito 10.997,40 (macchine 9.460 + ferro 660 + riordino 118,80 + commercialista 228,80 + maxicanone 396 + spese generali 133,80: corriere 30,80, telefono 13,20, hotel 15, carburante 8,80 solo il 40%, officina 66; la cena di rappresentanza 0) = credito 3.970,60 riportato al 2027. Si chiudono i due conti IVA contro l’Erario: D 21 7.026,80 / A 14 10.997,40 / D 25 Erario c/IVA 3.970,60 (il credito sta sull’Erario, non resta sul 14).',fatto:function(h){return ((h.S.chiusura || {}).iva || []).some(function(x){return x.periodo==='2026-12';});}},
    {g:'15 · IVA, imposte e chiusura',data:'31/12/2026',titolo:'Calcola e registra IRES e IRAP',contabile:true,dove:{ep:H+'imposte'},percorso:'FI → IVA, imposte, chiusura → Imposte',campi:[['Esercizio','2026'],['Altre variazioni','0 e 0'],['Aliquote','IRES 24 · IRAP 3,9'],['Data','31/12/2026']],
     attesa:'Risultato prima delle imposte 914,72. IRES: il programma aggiunge da solo le variazioni in aumento delle spese a deducibilità limitata: carburante 90,56 (deducibile solo il 20%) + telefono 12 (deducibile l’80%) + rappresentanza 86,40 (366 oltre il tetto di 279,60 = 1,5% dei ricavi 18.640). Base 1.103,68 × 24% = 264,88 (D 56 / A 23); la svalutazione crediti sta nello 0,5%, nessuna variazione. IRAP 3,9% sul valore della produzione 1.044,30 = 40,73 (D 52 / A 35): per l’IRAP si tolgono gli interessi (sconto 10,83 + mutuo 54,19) e la svalutazione crediti 64,56, che non si deducono, mentre carburante, telefono e rappresentanza si deducono per intero (società di capitali: vale il bilancio). Utile netto 609,11.',
     fatto:function(h){return ((h.S.chiusura || {}).imposte || []).some(function(x){return x.anno==='2026';});}},
    {g:'15 · IVA, imposte e chiusura',titolo:'Leggi il conto economico di dicembre',dove:{ep:H+'chiusura'},percorso:'FI → IVA, imposte, chiusura → Chiusura dell’esercizio (prospetti)',
     campi:[['Vendite','ricavi 18.000 − sconti 360 = 17.640; costo del venduto 9.420'],['Produzione','due ordini indipendenti: ferro 2.432 + attività 7.280 = output 9.712 (9.420 finiti + 292 HALB), varianza zero; le attività accreditate ai centri (75: 7.280) compensano in parte il costo vero del personale. WIP analitico non capitalizzato in FI'],['Magazzino','rottamazione del ferro schiacciato 190 · differenze inventariali 26,00 (kit 14,60 + ferro 11,40) · differenze prezzo del ferro 215 (150 + 65)'],['Altro','paghe 10.426,96 · ammortamenti 458,34 · minusvalenza 1.300 · plusvalenza 816,67 · sopravvenienza 500 · fitto 1.033,33 · assicurazione 101,92 · provvigioni 529,20'],['Finanza','noleggio 1.000 · commercialista 1.040 · spese e commissioni bancarie 233 (anticipo 30, mutuo 200, sconto 3) · interessi di sconto 10,83 · interessi sul mutuo 54,19 · bollo 14,64 · leasing 14,78 · svalutazione crediti 64,56'],['Spese generali','corriere 140 · telefono 60 · hotel 150 · carburante 113,20 (con IVA indetraibile) · rappresentanza 366 (con IVA) · manutenzione 300 · imposta di registro 60 = 1.189,20'],['Risultato','prima delle imposte 914,72 − IRES 264,88 − IRAP 40,73 = utile 609,11']],
     nota:'Spunta a mano dopo aver letto. I controlli prima della chiusura devono essere tutti verdi.'},
    {g:'15 · IVA, imposte e chiusura',data:'31/12/2026',titolo:'Chiudi l’esercizio 2026',contabile:true,dove:{ep:H+'chiusura'},percorso:'FI → IVA, imposte, chiusura → Chiusura dell’esercizio',campi:[['Esercizio','2026'],['Chiudi anche con avvertenze','no']],
     attesa:'Epilogo dei costi e dei ricavi nel conto 90; utile: D 90 / A 32 Utile d’esercizio 609,11; chiusura delle attività e passività nel 91. Dopo, nessuna scrittura con data 2026.',
     nota:'Il pannello chiede di ricostruire tutti e tre i documenti della chiusura: l’epilogo dei costi e dei ricavi, la rilevazione dell’utile e la chiusura delle attività e passività nello stato patrimoniale finale. Per epilogo e chiusura puoi scrivere una riga per conto oppure una riga riepilogativa per lato (totale costi, totale ricavi; totale attività, totale passività): conta che la scrittura quadri con i saldi. Poi confronta con il libro giornale.',fatto:function(h){return !!(h.S.chiusure || {})['2026'];}},
    // ── 16 · riapertura e gennaio ──
    {g:'16 · Riapertura e gennaio',data:'01/01/2027',titolo:'Riapri i conti al 1° gennaio 2027',contabile:true,dove:{ep:H+'riapertura'},percorso:'FI → IVA, imposte, chiusura → Riapertura',campi:[['Nuovo esercizio','2027'],['Data','01/01/2027']],
     attesa:'D attività / A 92 e D 92 / A passività per 126.896,20: macchine 29.000 (fondo 241,67), risconti 4.849,97 (assicurazione 1.098,08 + fitto 1.966,67 + maxicanone 1.785,22), cauzione 3.000, credito verso il locatore 60, semilavorati 277,40, ferro 691,60 (728 kg), banca 72.134,15, credito Beta 12.912,48 (fondo svalutazione 64,56), IVA a credito 3.970,60; capitale 80.000, utile 609,11, mutuo 30.000, anticipo bancario 10.329,98, ratei 54,19, ritenuta del commercialista 200, debiti verso INPS, Erario, INAIL, agenti, TFR e imposte.',
     fatto:function(h){var c=(h.S.chiusure || {})['2026'];return !!c && !!c.riapertura;}},
    {g:'16 · Riapertura e gennaio',data:'01/01/2027',titolo:'Storna i risconti e i ratei',contabile:true,dove:{ep:H+'assestamenti'},percorso:'FI → IVA, imposte, chiusura → Ratei e risconti → Storno al 1° gennaio',campi:[['Data dello storno','01/01/2027']],
     attesa:'D 83 Assicurazioni / A 06 1.098,08 · D 86 Fitti passivi / A 06 1.966,67 · D 88 Canoni di leasing / A 06 1.785,22 · D 39 / A 74 Interessi su mutui 54,19. Il 2027 ha così 11 mesi di polizza, gennaio e febbraio di fitto (già pagati il 01/12: nessuna nuova fattura) e la sua parte di maxicanone; degli interessi della prima rata (120) restano al 2027 solo 65,81. La cauzione 09.20 non si storna: è un credito che resta aperto fino alla fine del contratto.',
     fatto:function(h){return reg(h,'STORNO_ASSESTAMENTI','2027-01-01');}},
    {g:'16 · Riapertura e gennaio',data:'02/01/2027',titolo:'Entrata 101 al deposito: i kit sono arrivati',dove:{ep:M+'depositi'},percorso:'WMS → Deposito esterno e merce in viaggio → 3 · Ricevi all’arrivo',
     campi:[['Trasferimento','UB001 in viaggio'],['Quantità contata all’arrivo','vuoto = tutti i 10'],['Data di arrivo','02/01/2027'],['Pulsante','Registra l’entrata 101']],
     attesa:'Stato «arrivato il 02/01/2027». SL-TAGLIO: W100 9 + in viaggio 0 + D200 10 = 19. Nessuna scrittura.',nota:'Se all’arrivo ne mancasse uno, la differenza andrebbe nella zona 999 e si registrerebbe con l’inventario (LI21).',fatto:function(h){var t=trasfKit(h);return !!t && !!t.arrivato;}},
    {g:'16 · Riapertura e gennaio',data:'14/01/2027',titolo:'F-28: Beta paga la fattura alla scadenza',contabile:true,dove:{ep:V+'incassi'},percorso:'SD → Incassi e partite',campi:[['Cliente','C100 Beta Costruzioni'],['Importo','12912,48'],['Riferimento','SALDO FATTURA BETA'],['Data valuta','14/01/2027']],
     attesa:'D 10 / A 11 12.912,48. Il credito verso Beta va a zero.',fatto:function(h){return reg(h,'INCASSO','2027-01-14');}},
    {g:'16 · Riapertura e gennaio',data:'14/01/2027',titolo:'La banca si ripaga l’anticipo con gli interessi',contabile:true,dove:{ep:T+'anticipi'},percorso:'Tesoreria → Anticipo su fatture → Estingui l’anticipo',campi:[['Anticipo','ANT-001 Beta'],['Interessi','25'],['Data','14/01/2027']],
     attesa:'D 38 Banca c/anticipi 10.329,98 + D 60 Interessi passivi 25 / A 10 10.354,98. Il debito verso la banca è chiuso.',fatto:function(h){return (((h.S.tes || {}).anticipi) || []).some(function(x){return !!x.estinto;});}},
    {g:'16 · Riapertura e gennaio',data:'18/01/2027',titolo:'F24: versa ritenute e contributi di dicembre',contabile:true,dove:{ep:Y+'contabilita'},percorso:'Paghe → Registrazione, stipendi e F24 → F24',campi:[['Periodo','2026-12'],['Data di versamento','18/01/2027']],
     attesa:'D 29 Erario 972,16 + D 28 INPS 2.956,71 / A 10 3.928,87. Banca 70.762,78.',nota:'Il 16 gennaio 2027 è sabato: la scadenza slitta al lunedì 18. Nell’F24 c’è solo il codice 1001 (IRPEF): le addizionali regionali (3802) e comunali (3848, acconto 3847) compariranno negli F24 del 2027, dopo ogni rata trattenuta in busta.',fatto:function(h){return reg(h,'F24');}},
    {g:'16 · Riapertura e gennaio',data:'18/01/2027',titolo:'F24 codice 1040: versa la ritenuta del commercialista',contabile:true,dove:{ep:W+'ritenute'},percorso:'Tesoreria e finanza → Ritenute d’acconto → Versa con F24 (1040)',
     campi:[['Mese dei pagamenti','2026-12'],['Data','18/01/2027']],
     attesa:'D 29.10 Erario c/ritenute / A 10 200. Il 16/01/2027 è sabato: la scadenza va a lunedì 18.',fatto:function(h){return (FIN(h).f24 || []).some(function(x){return x.tributo==='1040' && x.mese==='2026-12';});}},
    {g:'16 · Riapertura e gennaio',data:'18/01/2027',titolo:'Paga la prima rata del mutuo',contabile:true,dove:{ep:W+'mutui'},percorso:'Tesoreria e finanza → Mutui e rate → Paga la rata',
     campi:[['Mutuo','MU-001'],['Data','18/01/2027']],
     attesa:'D 37.10 Mutui passivi 1.193,46 + D 74 Interessi 120 / A 10 1.313,46. Dopo lo storno del rateo del 1° gennaio, al 2027 restano 65,81 di interessi: proprio i 17 giorni di gennaio.',
     fatto:function(h){var m=mutuo(h);return !!m && !!m.piano[0].pagata;}},
    {g:'16 · Riapertura e gennaio',data:'23/01/2027',titolo:'Primo canone del leasing',contabile:true,dove:{ep:W+'leasing'},percorso:'Tesoreria e finanza → Leasing e canoni → Paga il canone',
     campi:[['Contratto','LS-001'],['Data','23/01/2027']],
     attesa:'D 88 Canoni di leasing 480 + D 14 IVA 105,60 / A 10 585,60.',fatto:function(h){var x=leasing(h);return !!x && !!x.canoni[0].pagato;}},
    // ── 16b · NUOVO: documento commerciale (scontrino), cassa contanti, nota spese e compenso dell'amministratore ──
    {nuovo:true,g:'16b · Amministratore e scontrini',data:'25/01/2027',titolo:'Preleva 200 € dalla banca per la cassa contanti',contabile:true,dove:{ep:F+'prima_nota'},percorso:'FI → Contabilità → Prima nota libera (F0718 / FB50)',
     campi:[['Data documento e di registrazione','25/01/2027'],['Testo testata','prelievo per la cassa contanti'],['Riferimento','CASSA-2027-01'],['Posizione 1','10.50 Cassa contanti · Dare · 200'],['Posizione 2','10 Banca c/c · Avere · 200'],['Pulsante','Simula / Verifica, poi Registra documento']],
     attesa:'D 10.50 Cassa contanti / A 10 Banca 200. È solo un giro tra due conti di liquidità: nessun costo.',
     nota:'La cassa contanti serve per le piccole spese pagate in negozio. Da qui in poi ogni uscita di contanti va registrata con il suo documento (scontrino, ricevuta).',
     fatto:function(h){return primaNota(h,'2027-01-25',[['10.50','DARE',200],['10','AVERE',200]]);}},
    {nuovo:true,g:'16b · Amministratore e scontrini',data:'25/01/2027',titolo:'Scontrino della ferramenta: dischi da taglio pagati in contanti',contabile:true,dove:{ep:F+'prima_nota'},percorso:'FI → Contabilità → Prima nota libera (F0718 / FB50)',
     campi:[['Documento','Documento commerciale (lo «scontrino») della Ferramenta Mori: 10 dischi da taglio e 2 paia di guanti, totale 48,80 € IVA compresa, pagato in contanti'],
       ['Data documento e di registrazione','25/01/2027'],['Testo testata','dischi da taglio e guanti - documento commerciale Ferramenta Mori'],['Riferimento','DC-0125-118'],
       ['Posizione 1','54.60 Materiali di consumo · Dare · 48,80'],['Posizione 2','10.50 Cassa contanti · Avere · 48,80'],['Pulsante','Simula / Verifica, poi Registra documento']],
     attesa:'D 54.60 Materiali di consumo / A 10.50 Cassa 48,80. Tutto a costo: niente IVA a credito.',
     nota:'Con il documento commerciale l’IVA NON si detrae: per detrarla serve la fattura elettronica intestata alla società. I 8,80 € di IVA diventano costo. Il costo è deducibile se la spesa è inerente e documentata (meglio chiedere il documento con la partita IVA della società). Per spese di qualche importo conviene sempre chiedere la fattura: è 8,80 € di IVA recuperata ogni 48,80 €.',
     fatto:function(h){return primaNota(h,'2027-01-25',[['54.60','DARE',48.80],['10.50','AVERE',48.80]]);}},
    {nuovo:true,g:'16b · Amministratore e scontrini',data:'26/01/2027',titolo:'Fattura o scontrino? Leggi la differenza',dove:{ep:F+'prima_nota'},percorso:'FI → Contabilità → Prima nota libera (F0718 / FB50)',
     campi:[['Fattura elettronica','intestata alla società, passa dallo SdI: IVA detraibile (se inerente), costo deducibile'],['Documento commerciale (scontrino)','non è una fattura: IVA mai detraibile, entra nel costo; costo deducibile se inerente e documentato'],['Ricevuta del POS','prova che il pagamento è tracciabile: dal 2025 serve per dedurre vitto, alloggio e taxi delle trasferte'],['Biglietto del treno o del bus','documento di viaggio: niente IVA detraibile, e non serve il pagamento tracciabile (trasporto di linea)']],
     nota:'Spunta a mano dopo aver letto. Nel passo dopo ritrovi tutte e quattro le situazioni nella nota spese dell’amministratore.'},
    {nuovo:true,g:'16b · Amministratore e scontrini',data:'26/01/2027',titolo:'Nota spese dell’amministratore: trasferta a Milano',contabile:true,dove:{ep:F+'prima_nota'},percorso:'FI → Contabilità → Prima nota libera (F0718 / FB50)',
     campi:[['Trasferta','L’amministratore va a Milano da un cliente (fuori dal comune della sede) e presenta la nota spese con i documenti: treno A/R 89,00 € (biglietto), pranzo 35,00 € (documento commerciale + ricevuta POS della sua carta)'],
       ['Data documento e di registrazione','26/01/2027'],['Testo testata','nota spese amministratore trasferta Milano 26/01'],['Riferimento','NS-2027-01'],
       ['Posizione 1','54.40 Viaggi e soggiorni · Dare · 124'],['Posizione 2','27.10 Debiti verso amministratori · Avere · 124'],['Pulsante','Simula / Verifica, poi Registra documento']],
     attesa:'D 54.40 Viaggi e soggiorni / A 27.10 Debiti verso amministratori 124. È un rimborso: NON è compenso, niente contributi né ritenute.',
     nota:'Il rimborso «a piè di lista» restituisce all’amministratore ciò che ha anticipato per la società, documento per documento: per lui non è reddito (art. 51 c. 5 TUIR) e per la società è costo. Il pranzo è pagato con carta: dal 2025 vitto e alloggio devono essere pagati in modo tracciabile, altrimenti il rimborso diventa reddito e la società non lo deduce. Il treno è trasporto di linea: basta il biglietto.',
     fatto:function(h){return primaNota(h,'2027-01-26',[['54.40','DARE',124],['27.10','AVERE',124]]);}},
    {nuovo:true,g:'16b · Amministratore e scontrini',data:'26/01/2027',titolo:'Rimborsa la nota spese all’amministratore',contabile:true,dove:{ep:F+'prima_nota'},percorso:'FI → Contabilità → Prima nota libera (F0718 / FB50)',
     campi:[['Data documento e di registrazione','26/01/2027'],['Testo testata','bonifico rimborso nota spese NS-2027-01'],['Riferimento','NS-2027-01'],['Posizione 1','27.10 Debiti verso amministratori · Dare · 124'],['Posizione 2','10 Banca c/c · Avere · 124'],['Pulsante','Simula / Verifica, poi Registra documento']],
     attesa:'D 27.10 / A 10 Banca 124. Il debito verso l’amministratore per le spese è chiuso.',
     fatto:function(h){return primaNota(h,'2027-01-26',[['27.10','DARE',124],['10','AVERE',124]]);}},
    {nuovo:true,g:'16b · Amministratore e scontrini',data:'29/01/2027',titolo:'Compenso dell’amministratore di gennaio',contabile:true,dove:{ep:F+'prima_nota'},percorso:'FI → Contabilità → Prima nota libera (F0718 / FB50)',
     campi:[['Delibera','L’assemblea ha fissato un compenso di 24.000 € l’anno, 2.000 € al mese. L’amministratore non è pensionato e non ha altra cassa: gestione separata INPS 35,03% (circolare INPS 8/2026), 2/3 a carico della società e 1/3 suo'],
       ['Calcolo','Contributi 2.000 × 35,03% = 700,60 → società 467,07, amministratore 233,53. Imponibile IRPEF 2.000 − 233,53 = 1.766,47 × 23% (ha già un altro lavoro: niente detrazioni qui) = ritenuta 406,29. Netto 2.000 − 233,53 − 406,29 = 1.360,18'],
       ['Data documento e di registrazione','29/01/2027'],['Testo testata','compenso amministratore gennaio 2027'],['Riferimento','CA-2027-01'],
       ['Posizione 1','80.40 Compensi amministratori · Dare · 2000'],['Posizione 2','81.40 Contributi INPS su compensi amministratori · Dare · 467,07'],['Posizione 3','28 Debiti verso INPS · Avere · 700,60'],['Posizione 4','29 Erario c/ritenute · Avere · 406,29'],['Posizione 5','27.10 Debiti verso amministratori · Avere · 1360,18'],['Pulsante','Simula / Verifica, poi Registra documento']],
     attesa:'D 80.40 2.000 + D 81.40 467,07 / A 28 INPS 700,60 + A 29 Ritenute 406,29 + A 27.10 Amministratore 1.360,18 (totale 2.467,07).',
     nota:'Il compenso dell’amministratore è un reddito «assimilato» al lavoro dipendente: la società fa da sostituto d’imposta (trattiene IRPEF e la sua quota INPS) e versa tutto con l’F24 entro il 16 del mese dopo. Per la società il costo è 2.000 + 467,07. Attenzione alla data: il compenso si deduce nell’anno in cui è PAGATO (principio di cassa, art. 95 c. 5 TUIR).',
     fatto:function(h){return primaNota(h,'2027-01-29',[['80.40','DARE',2000],['81.40','DARE',467.07],['28','AVERE',700.60],['29','AVERE',406.29],['27.10','AVERE',1360.18]]);}},
    {nuovo:true,g:'16b · Amministratore e scontrini',data:'29/01/2027',titolo:'Paga il netto all’amministratore',contabile:true,dove:{ep:F+'prima_nota'},percorso:'FI → Contabilità → Prima nota libera (F0718 / FB50)',
     campi:[['Data documento e di registrazione','29/01/2027'],['Testo testata','bonifico compenso netto amministratore gennaio'],['Riferimento','CA-2027-01'],['Posizione 1','27.10 Debiti verso amministratori · Dare · 1360,18'],['Posizione 2','10 Banca c/c · Avere · 1360,18'],['Pulsante','Simula / Verifica, poi Registra documento']],
     attesa:'D 27.10 / A 10 Banca 1.360,18. Restano aperti INPS 700,60 e ritenute 406,29: si versano con l’F24 entro il 16/02/2027.',
     fatto:function(h){return primaNota(h,'2027-01-29',[['27.10','DARE',1360.18],['10','AVERE',1360.18]]);}},
    {nuovo:true,g:'16b · Amministratore e scontrini',data:'29/01/2027',titolo:'Leggi: compenso, rimborso e principio di cassa',dove:{ep:F+'mastro'},percorso:'FI → Contabilità → Mastrini per conto',
     campi:[['Conto 27.10','a zero: compenso netto e rimborso spese pagati'],['Conto 28 e 29','700,60 e 406,29 aperti fino all’F24 di febbraio (codice 1001 per le ritenute, causale C10 per la gestione separata)'],['Compenso o rimborso?','Compenso: costo con contributi e ritenute. Rimborso a piè di lista: costo, niente contributi né ritenute, purché documentato e (per vitto e alloggio) pagato in modo tracciabile'],['Principio di cassa','Un compenso di dicembre pagato a gennaio si deduce l’anno dopo (salvo pagamento entro il 12 gennaio, «cassa allargata»)']],
     nota:'Spunta a mano dopo il controllo dei mastrini.'},
    // ── 16c · NUOVO: acquisti e vendite con l'estero (UE ed extra-UE, euro e dollari) ──
    {nuovo:true,g:'16c · Acquisti e vendite con l’estero',data:'25/01/2027',titolo:'OB08: inserisci i cambi del dollaro',dove:{ep:'erp_valute.'+'tassi'},percorso:'Valute → Tassi di cambio (OB08)',
     campi:[['Primo tasso','Valuta USD · valido dal 25/01/2027 · 1 EUR = 1,0850 USD → Salva tasso'],['Secondo tasso','Valuta USD · valido dal 29/01/2027 · 1 EUR = 1,0700 USD → Salva tasso']],
     attesa:'Due tassi USD salvati. Nessuna scrittura: il cambio serve a convertire in euro le fatture in dollari.',
     nota:'1 EUR = 1,0850 USD vuol dire che un dollaro vale 1 / 1,0850 = 0,9217 €. Se il dollaro si rafforza (1,0700), ogni dollaro vale più euro: chi deve INCASSARE dollari guadagna, chi deve PAGARE dollari perde.',
     fatto:function(h){var t=((h.S.fx||{}).tassi||[]);var c=function(d,v){return t.some(function(x){return x.valuta==='USD'&&x.data===d&&Math.abs(x.tasso-v)<0.00005;});};return c('2027-01-25',1.085)&&c('2027-01-29',1.07);}},
    {nuovo:true,g:'16c · Acquisti e vendite con l’estero',data:'26/01/2027',titolo:'Acquisto dalla Germania: la fattura di Farben Müller (UE)',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive di servizi e pagamenti',
     campi:[['Fornitore','F510 Farben Müller GmbH (Germania, partita IVA DE811234567)'],['Numero','FM-2027-0042'],['Conto di costo','54.60 Materiali di consumo'],['Descrizione','25 litri di vernice antiruggine - acquisto intracomunitario'],['Imponibile','1000'],['IVA %','0 (il fornitore tedesco fattura senza IVA: «non imponibile art. 138 direttiva»)'],['Scadenza','25/02/2027'],['Data','26/01/2027']],
     attesa:'D 54.60 Materiali di consumo / A 20 Farben Müller 1.000, senza IVA. L’IVA italiana la mettiamo noi nel passo dopo.',
     nota:'Tra imprese di due Paesi UE la merce viaggia senza IVA del Paese di partenza: l’IVA la applica chi compra, nel suo Paese, con il meccanismo dell’«integrazione».',
     fatto:function(h){return fb60ok(h,'FM-2027-0042',1000);}},
    {nuovo:true,g:'16c · Acquisti e vendite con l’estero',data:'26/01/2027',titolo:'Integra la fattura UE: IVA a debito e a credito (TD18)',contabile:true,dove:{ep:F+'prima_nota'},percorso:'FI → Contabilità → Prima nota libera (F0718 / FB50)',
     campi:[['Documento','Integrazione TD18 trasmessa allo SdI: 1.000 × 22% = 220 €'],['Data documento e di registrazione','26/01/2027'],['Testo testata','integrazione IVA acquisto intracomunitario FM-2027-0042 (TD18)'],['Riferimento','TD18-FM-2027-0042'],
       ['Posizione 1','14 IVA a credito · Dare · 220'],['Posizione 2','21 IVA a debito · Avere · 220'],['Pulsante','Simula / Verifica, poi Registra documento']],
     attesa:'D 14 IVA a credito / A 21 IVA a debito 220. Effetto sulla liquidazione IVA: zero.',
     nota:'L’IVA va sia nel registro degli acquisti sia in quello delle vendite (reverse charge): si annulla. Il documento TD18 si manda allo SdI entro il 15 del mese dopo. Il costo resta 1.000: l’IVA non è un costo perché è detraibile.',
     fatto:function(h){return primaNota(h,'2027-01-26',[['14','DARE',220],['21','AVERE',220]]);}},
    {nuovo:true,g:'16c · Acquisti e vendite con l’estero',data:'26/01/2027',titolo:'Consulenza dagli USA in dollari: Gamma Steel (reverse charge TD17)',contabile:true,dove:{ep:'erp_valute.'+'documenti'},percorso:'Valute → Documenti in valuta → Fattura da fornitore estero',
     campi:[['Fornitore','F200 Gamma Steel Engineering LLC (USA)'],['Importo in valuta','1200 (dollari)'],['Numero fattura del fornitore','GS-7781'],['Descrizione','consulenza sulla saldatura dei telai'],['Data','26/01/2027']],
     attesa:'1.200 / 1,0850 = 1.105,99 €. D 54 Consulenze 1.105,99 / A 20 Gamma Steel 1.105,99 (1.200 USD) + D 14 / A 21 IVA 243,32 (TD17).',
     nota:'Un servizio comprato da un’impresa extra-UE è soggetto a IVA in Italia (art. 7-ter): l’IVA la applichiamo noi con l’autofattura TD17, a debito e a credito insieme. Il debito resta in dollari: quanti euro costerà lo sapremo solo al pagamento.',
     fatto:function(h){return !!fxDoc(h,'fornitore','F200',1200,'2027-01-26');}},
    {nuovo:true,g:'16c · Acquisti e vendite con l’estero',data:'27/01/2027',titolo:'Servizio a un’impresa austriaca: fattura senza IVA a Bau Alpen',contabile:true,dove:{ep:F+'fatture'},percorso:'FI → Fatture di servizi',
     campi:[['Cliente','C510 Bau Alpen GmbH (Austria, partita IVA ATU12345678)'],['Descrizione','progettazione barriera su misura - operazione non soggetta art. 7-ter, inversione contabile'],['Imponibile','2500'],['IVA %','0'],['Scadenza','27/02/2027'],['Data','27/01/2027']],
     attesa:'D 11 Bau Alpen 2.500 / A 44 Ricavi per servizi 2.500, senza IVA.',
     nota:'Un servizio a un’impresa di un altro Paese UE non è soggetto a IVA in Italia: l’IVA la applica il cliente austriaco nel suo Paese. In fattura scriviamo «inversione contabile» e la sua partita IVA (verificata nel VIES), e lo comunichiamo negli elenchi Intrastat dei servizi resi.',
     fatto:function(h){return (h.S.fattureServizi||[]).some(function(f){return f.cliente==='C510'&&Math.abs(f.imponibile-2500)<0.01&&Math.abs(f.iva||0)<0.01;});}},
    {nuovo:true,g:'16c · Acquisti e vendite con l’estero',data:'27/01/2027',titolo:'Servizio a un cliente USA in dollari: fattura a Zeta Barriers',contabile:true,dove:{ep:'erp_valute.'+'documenti'},percorso:'Valute → Documenti in valuta → Fattura a cliente estero',
     campi:[['Cliente','C500 Zeta Barriers Inc. (USA)'],['Importo in valuta','3000 (dollari)'],['Descrizione del servizio','collaudo e assistenza tecnica alle barriere'],['Data','27/01/2027']],
     attesa:'3.000 / 1,0850 = 2.764,98 €. D 11 Zeta 2.764,98 (3.000 USD) / A 44 Ricavi per servizi 2.764,98, senza IVA (non soggetta art. 7-ter).',
     fatto:function(h){return !!fxDoc(h,'cliente','C500',3000,'2027-01-27');}},
    {nuovo:true,g:'16c · Acquisti e vendite con l’estero',data:'28/01/2027',titolo:'F-53: paga Farben Müller con un bonifico SEPA',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive e pagamenti → Pagamento a un fornitore',
     campi:[['Fornitore','F510 Farben Müller GmbH: cambialo, il modulo propone il primo fornitore con debiti aperti'],['Fattura','FM-2027-0042'],['Importo','vuoto = tutto il debito'],['Data','28/01/2027']],
     attesa:'D 20 / A 10 Banca 1.000. In euro: niente differenze di cambio.',fatto:function(h){return paga(h,'F510','2027-01-28');}},
    {nuovo:true,g:'16c · Acquisti e vendite con l’estero',data:'29/01/2027',titolo:'Paga Gamma Steel in dollari: perdita su cambi',contabile:true,dove:{ep:'erp_valute.'+'regolazioni'},percorso:'Valute → Incassi e pagamenti in valuta',
     campi:[['Partita in valuta','la fattura di Gamma Steel da 1.200 USD al cambio 1,0850'],['Data dell’incasso/pagamento','29/01/2027']],
     attesa:'1.200 / 1,0700 = 1.121,50 € pagati. D 20 1.105,99 + D 67 Perdite su cambi 15,51 / A 10 Banca 1.121,50.',
     nota:'Il dollaro si è rafforzato: per pagare gli stessi 1.200 USD servono più euro. La differenza è un costo finanziario, non un maggior costo della consulenza.',
     fatto:function(h){var d=fxDoc(h,'fornitore','F200',1200,'2027-01-26');return !!(d&&d.chiuso);}},
    {nuovo:true,g:'16c · Acquisti e vendite con l’estero',data:'29/01/2027',titolo:'F-28: incassa Bau Alpen',contabile:true,dove:{ep:V+'incassi'},percorso:'SD → Incassi e partite',
     campi:[['Cliente','C510 Bau Alpen GmbH'],['Importo','2500'],['Riferimento','BONIFICO BAU ALPEN'],['Data valuta','29/01/2027']],
     attesa:'D 10 / A 11 2.500. Il credito verso Bau Alpen è chiuso.',fatto:function(h){return regs(h).some(function(r){return r.tipo==='INCASSO'&&r.data==='2027-01-29'&&(r.righe||[]).some(function(x){return x.conto==='11'&&x.partner==='C510'&&Math.abs(x.importo-2500)<0.01;});});}},
    {nuovo:true,g:'16c · Acquisti e vendite con l’estero',data:'29/01/2027',titolo:'Incassa Zeta Barriers in dollari: utile su cambi',contabile:true,dove:{ep:'erp_valute.'+'regolazioni'},percorso:'Valute → Incassi e pagamenti in valuta',
     campi:[['Partita in valuta','la fattura a Zeta Barriers da 3.000 USD al cambio 1,0850'],['Data dell’incasso/pagamento','29/01/2027']],
     attesa:'3.000 / 1,0700 = 2.803,74 € incassati. D 10 Banca 2.803,74 / A 11 2.764,98 + A 66 Utili su cambi 38,76.',
     nota:'Lo stesso rafforzamento del dollaro che ci ha fatto perdere sul debito ci fa guadagnare sul credito. Se una partita in dollari fosse ancora aperta al 31/12, andrebbe valutata al cambio di fine anno (FAGL_FCV).',
     fatto:function(h){var d=fxDoc(h,'cliente','C500',3000,'2027-01-27');return !!(d&&d.chiuso);}},
    // ── 16d · NUOVO: 100 transenne vendute all'estero (Germania e USA), prodotte e spedite dal magazzino ──
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'01/02/2027',titolo:'VA01: Kraus Bau ordina 60 transenne (Germania)',contabile:true,dove:{ep:V+'ordini'},percorso:'SD → Ordini cliente',
     campi:[['Committente','C520 Kraus Bau GmbH (Germania, partita IVA DE298765432 verificata nel VIES)'],['Materiale','TR-STD'],['Quantità','60'],['Riferimento cliente','KRAUS-60'],['Data','01/02/2027'],['Data di consegna richiesta','10/02/2027']],
     attesa:'Ordine da 60 × 60 € = 3.600 €, IVA 0: cessione intracomunitaria NON imponibile (art. 41 DL 331/93). Resa DAP Monaco di Baviera. Semaforo rosso: le transenne non ci sono ancora.',
     nota:'L’anagrafica del cliente dice già il regime IVA: tra imprese UE la merce viaggia senza IVA italiana, l’IVA la applica Kraus in Germania. Condizione: il cliente deve avere una partita IVA valida nel VIES e la merce deve uscire davvero dall’Italia (CMR firmato).',
     fatto:function(h){return !!ordine(h,'KRAUS-60');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'01/02/2027',titolo:'VA01: Liberty Barriers ordina 40 transenne (USA)',contabile:true,dove:{ep:V+'ordini'},percorso:'SD → Ordini cliente',
     campi:[['Committente','C530 Liberty Barriers Corp. (USA)'],['Materiale','TR-STD'],['Quantità','40'],['Riferimento cliente','LIBERTY-40'],['Data','01/02/2027'],['Data di consegna richiesta','10/02/2027']],
     attesa:'Ordine da 40 × 60 € = 2.400 €, IVA 0: esportazione NON imponibile (art. 8 DPR 633/72). Resa FCA porto di Livorno. Fatturiamo in euro.',
     nota:'Verso un Paese extra-UE la merce esce dall’Unione con la dogana: è l’esportazione. Niente IVA, ma serve la prova dell’uscita (il «visto uscire» sul documento doganale).',
     fatto:function(h){return !!ordine(h,'LIBERTY-40');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'01/02/2027',titolo:'ME21N: ordina 1.000 kg di ferro',contabile:true,dove:{ep:A+'ordini'},percorso:'MM → Ordini d’acquisto e rilascio',
     campi:[['Fornitore','F100 Acciaierie Umbre'],['Materiale','FERRO'],['Quantità','1000'],['Prezzo','1,00'],['Data','01/02/2027']],
     attesa:'Ordine da 1.000 €. Ci servono 800 kg (100 × 8 kg): in magazzino ne abbiamo 728, il resto lo compriamo e ci teniamo una scorta.',
     fatto:function(h){return !!acqFeb(h);}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'02/02/2027',titolo:'MIGO 101: ricevi i 1.000 kg di ferro',contabile:true,dove:{ep:A+'entrate'},percorso:'MM → Entrata merci (anche da WMS)',
     campi:[['Ordine','quello appena creato (1.000 kg FERRO)'],['Numero DDT','DDT-AU-0203'],['Lotto (colata dal certificato)','COL-0203'],['Data','02/02/2027']],
     attesa:'D 12 Ferro 950 + D 63 Differenza prezzo 50 / A 22 Fatture da ricevere 1.000. Un fascio da 1.000 kg in ricevimento.',
     fatto:function(h){var o=acqFeb(h);return !!o && o.entrato===1000;}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'02/02/2027',titolo:'RF: metti a dimora il fascio di febbraio',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',
     campi:[['Data di lavoro','02/02/2027'],['Compiti','1 PUTAWAY del ferro: leggi Da, il NUMERO dell’unità di carico e A']],
     attesa:'Il fascio va in catasta. Nessuna scrittura.',fatto:function(h){return fatti(compiti(h,'PUTAWAY',entrataAcq(acqFeb(h))),1);}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'02/02/2027',titolo:'MIRO: fattura del ferro di febbraio',contabile:true,dove:{ep:A+'fatture'},percorso:'MM → Fatture fornitore',
     campi:[['Ordine','l’ordine da 1.000 kg'],['Numero fattura','FR-2027-061'],['Prezzo','vuoto = quello dell’ordine'],['Data','02/02/2027']],
     attesa:'D 22 1.000 + D 14 IVA 220 / A 20 Acciaierie Umbre 1.220 (fornitore italiano: IVA normale).',
     fatto:function(h){return (h.S.fattureFornitore || []).some(function(f){return String(f.rif||'').trim().toUpperCase()==='FR-2027-061';});}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'03/02/2027',titolo:'CO01: un ordine per 100 transenne',contabile:true,dove:{ep:P+'ordini'},percorso:'PP → Ordini di produzione',
     campi:[['Materiale','TR-STD'],['Quantità','100'],['Data','03/02/2027'],['Data di fine pianificata','05/02/2027']],
     attesa:'Ordine da 100 transenne, budget 3.140 € (100 × 31,40). I due ordini esteri diventano verdi.',fatto:function(h){return !!prodFeb(h);}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'03/02/2027',titolo:'WMS: porta alla linea gli 800 kg di ferro',dove:{ep:M+'compiti'},percorso:'WMS → Compiti → Approvvigionamento della produzione',
     campi:[['Ordine','il nuovo ordine da 100 TR-STD'],['Quantità','vuoto = 800 kg'],['Data','03/02/2027']],
     attesa:'3 compiti STAGING in ordine FIFO: prima i resti delle colate di dicembre (240 + 488 kg in F-02), poi 72 kg dal fascio nuovo.',
     nota:'FIFO: il ferro più vecchio esce per primo, così nessuna colata invecchia in catasta.',fatto:function(h){return stagingFeb(h).length>=1;}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'03/02/2027',titolo:'RF: conferma l’approvvigionamento di febbraio',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',
     campi:[['Data di lavoro','03/02/2027'],['Compiti','i 3 STAGING verso PSA-L1']],
     attesa:'800 kg alla linea. Nessuna scrittura.',fatto:function(h){var ts=stagingFeb(h);return ts.length>=1 && confermati(ts).length===ts.length && confermati(ts).reduce(function(q,t){return q+t.qta;},0)>=800;}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'03/02/2027',titolo:'261: consuma 800 kg sull’ordine',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Prelievo',
     campi:[['Ordine','il nuovo ordine da 100 TR-STD'],['Quantità','800'],['Data','03/02/2027']],
     attesa:'D 70 Consumi / A 12 Ferro 760 (800 × 0,95). WIP 760.',fatto:function(h){return eventoFeb(h,'261');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'03/02/2027',titolo:'CO11N: Taglio 25 ore',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Conferma delle ore',
     campi:[['Ordine','il nuovo ordine da 100 TR-STD'],['Fase','Taglio'],['Attrezzaggio','0'],['Ore','25'],['Pezzi della fase','100'],['Data','03/02/2027']],
     attesa:'25 h × 28 = 700. WIP 1.460.',fatto:function(h){return faseFeb(h,'Taglio');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'04/02/2027',titolo:'CO11N: Piegatura 20 ore',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Conferma delle ore',
     campi:[['Ordine','il nuovo ordine da 100 TR-STD'],['Fase','Piegatura'],['Attrezzaggio','0'],['Ore','20'],['Pezzi della fase','100'],['Data','04/02/2027']],
     attesa:'20 h × 28 = 560. WIP 2.020.',fatto:function(h){return faseFeb(h,'Piegatura');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'05/02/2027',titolo:'CO11N: Saldatura 40 ore',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Conferma delle ore',
     campi:[['Ordine','il nuovo ordine da 100 TR-STD'],['Fase','Saldatura'],['Attrezzaggio','0'],['Ore','40'],['Pezzi della fase','100'],['Data','05/02/2027']],
     attesa:'40 h × 28 = 1.120. WIP 3.140 = 100 × 31,40.',fatto:function(h){return faseFeb(h,'Saldatura');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'05/02/2027',titolo:'101: carica a magazzino le 100 transenne',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Entrata del prodotto',
     campi:[['Ordine','il nuovo ordine da 100 TR-STD'],['Pezzi','vuoto = 100'],['Data','05/02/2027']],
     attesa:'D 13 Prodotti finiti / A 73 Output di produzione 3.140. Due pallet da 50 in ricevimento.',fatto:function(h){return eventoFeb(h,'101');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'05/02/2027',titolo:'RF: metti a scaffale i 2 pallet di transenne',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',
     campi:[['Data di lavoro','05/02/2027'],['Compiti','i 2 PUTAWAY di TR-STD (scaffale 01-01-1 e 01-01-2)']],
     attesa:'Due pallet a scaffale. Nessuna scrittura.',
     fatto:function(h){var o=prodFeb(h),docs=o?o.eventi.filter(function(e){return e.tipo==='101';}).map(function(e){return e.doc;}):[];return fatti(compiti(h,'PUTAWAY',function(t){return t.mat==='TR-STD' && docs.indexOf(t.rif)>=0;}),2);}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'08/02/2027',titolo:'VL01N: consegna per Kraus',dove:{ep:V+'consegne'},percorso:'SD → Consegne',
     campi:[['Ordine','quello di Kraus Bau, 60 TR-STD'],['Data','08/02/2027']],
     attesa:'Consegna creata: con il prelievo a ondate attivo aspetta l’ondata.',fatto:function(h){return !!consegna(h,'KRAUS-60');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'08/02/2027',titolo:'VL01N: consegna per Liberty',dove:{ep:V+'consegne'},percorso:'SD → Consegne',
     campi:[['Ordine','quello di Liberty Barriers, 40 TR-STD'],['Data','08/02/2027']],
     attesa:'Seconda consegna in attesa dell’ondata.',fatto:function(h){return !!consegna(h,'LIBERTY-40');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'08/02/2027',titolo:'Rilascia l’ondata di febbraio',dove:{ep:'erp_innovazione.ondate'},percorso:'WMS → Innovazione → Prelievo a ondate → Rilascia l’ondata',
     campi:[['Data','08/02/2027'],['Pulsante','Rilascia l’ondata']],
     attesa:'3 compiti di prelievo: 50 + 10 per Kraus, 40 per Liberty (FIFO sui pallet).',fatto:function(h){return (((h.S.wm || {}).ondateRilasciate) || []).length>=2;}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'08/02/2027',titolo:'RF: preleva le transenne per l’estero',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',
     campi:[['Data di lavoro','08/02/2027'],['Compiti','i 3 PICK verso GI-ZONE: scrivi il NUMERO dell’unità di carico']],
     attesa:'100 transenne in zona spedizione. Nessuna scrittura.',
     fatto:function(h){var k=consegna(h,'KRAUS-60'),l=consegna(h,'LIBERTY-40');return !!k && !!l && fatti(compiti(h,'PICK',function(t){return t.consegna===k.numero || t.consegna===l.numero;}),3);}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'08/02/2027',titolo:'Imballa Kraus in 2 colli SSCC',dove:{ep:X+'imballo'},percorso:'WMS → Imballo e etichette SSCC',
     campi:[['Consegna','quella di Kraus Bau'],['Imballo','EUR'],['Pezzi per collo','30'],['Data','08/02/2027']],
     attesa:'2 colli da 30 transenne con etichetta SSCC.',fatto:function(h){return colliDi(h,'KRAUS-60').length===2;}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'08/02/2027',titolo:'Imballa Liberty in 1 collo SSCC',dove:{ep:X+'imballo'},percorso:'WMS → Imballo e etichette SSCC',
     campi:[['Consegna','quella di Liberty Barriers'],['Imballo','EUR'],['Pezzi per collo','40'],['Data','08/02/2027']],
     attesa:'1 collo da 40 transenne.',fatto:function(h){return colliDi(h,'LIBERTY-40').length===1;}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'09/02/2027',titolo:'Trasporto per Kraus: camion per la Germania (CMR)',dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Crea il trasporto',
     campi:[['Consegne','solo quella di Kraus Bau'],['Vettore','V10 Trasporti Toscani'],['Targa del mezzo','DE-M-4711'],['Autista fittizio','Klaus Weber'],['Data di carico','09/02/2027']],
     attesa:'Trasporto creato. Per la Germania il documento di viaggio è la lettera di vettura internazionale CMR.',fatto:function(h){return !!traspDi(h,consegna(h,'KRAUS-60'));}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'09/02/2027',titolo:'Trasporto per Liberty: al porto di Livorno',dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Crea il trasporto',
     campi:[['Consegne','solo quella di Liberty Barriers'],['Vettore','V10 Trasporti Toscani (per conto dello spedizioniere)'],['Targa del mezzo','LI-123AB'],['Autista fittizio','Spedizioni Labronica'],['Data di carico','09/02/2027']],
     attesa:'Trasporto creato. Con resa FCA Livorno il nostro compito finisce quando consegniamo la merce allo spedizioniere al porto.',fatto:function(h){return !!traspDi(h,consegna(h,'LIBERTY-40'));}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'09/02/2027',titolo:'Varco RFID: carica i colli per l’estero',dove:{ep:'erp_innovazione.rfid'},percorso:'WMS → Innovazione → Varco RFID',
     campi:[['Trasporto','prima quello di Kraus, poi quello di Liberty'],['Data','09/02/2027'],['Pulsante','Fai passare il carrello dal varco (una volta per trasporto)']],
     attesa:'3 colli caricati: 2 sul camion per la Germania, 1 su quello per il porto.',
     fatto:function(h){var c=colliDi(h,'KRAUS-60').concat(colliDi(h,'LIBERTY-40'));return c.length===3 && c.every(function(x){return !!x.caricato;});}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'09/02/2027',titolo:'Partenza per la Germania: uscita merci 601',contabile:true,dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Fine carico e uscita merci',
     campi:[['Trasporto','quello di Kraus'],['Data di partenza','09/02/2027']],
     attesa:'D 41 Costo del venduto / A 13 Prodotti finiti 1.884 (60 × 31,40). DDT e CMR stampati.',fatto:function(h){var c=consegna(h,'KRAUS-60');return !!c && c.pgi==='2027-02-09';}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'09/02/2027',titolo:'Partenza per il porto di Livorno: uscita merci 601',contabile:true,dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Fine carico e uscita merci',
     campi:[['Trasporto','quello di Liberty'],['Data di partenza','09/02/2027']],
     attesa:'D 41 / A 13 1.256 (40 × 31,40). Magazzino transenne di nuovo a zero.',fatto:function(h){var c=consegna(h,'LIBERTY-40');return !!c && c.pgi==='2027-02-09';}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'09/02/2027',titolo:'VF01: fattura Kraus (non imponibile art. 41)',contabile:true,dove:{ep:V+'fatture'},percorso:'SD → Fatturazione',
     campi:[['Consegna','quella di Kraus Bau'],['Data','09/02/2027']],
     attesa:'D 11 Kraus 3.600 / A 40 Ricavi 3.600, IVA 0 (natura N3.2). Provvigione D 57 / A 26 108.',
     nota:'In fattura: «non imponibile art. 41 DL 331/93» e la partita IVA tedesca del cliente. Ogni mese la cessione va negli elenchi Intrastat.',fatto:function(h){return !!fattura(h,'KRAUS-60');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'09/02/2027',titolo:'VF01: fattura Liberty (non imponibile art. 8)',contabile:true,dove:{ep:V+'fatture'},percorso:'SD → Fatturazione',
     campi:[['Consegna','quella di Liberty Barriers'],['Data','09/02/2027']],
     attesa:'D 11 Liberty 2.400 / A 40 Ricavi 2.400, IVA 0 (natura N3.1). Provvigione D 57 / A 26 72.',
     nota:'In fattura: «non imponibile art. 8 c. 1 lett. a DPR 633/72». La fattura accompagna la merce in dogana per la dichiarazione di esportazione.',fatto:function(h){return !!fattura(h,'LIBERTY-40');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'09/02/2027',titolo:'Trasmetti le fatture estere allo SdI',dove:{ep:F+'sdi'},percorso:'FI → Fattura elettronica (SdI)',
     campi:[['Documento','prima la fattura Kraus, poi quella Liberty'],['Data di invio','09/02/2027']],
     attesa:'Due file FatturaPA con codice destinatario XXXXXXX (cliente estero) e natura N3.2 / N3.1.',
     nota:'Anche le fatture a clienti esteri passano dallo SdI: così sostituiscono l’«esterometro».',
     fatto:function(h){var k=fattura(h,'KRAUS-60'),l=fattura(h,'LIBERTY-40');return !!k && !!l && !!k.sdi && !!l.sdi;}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'10/02/2027',titolo:'Documenti per l’estero: CMR, Intrastat e prova dell’esportazione',dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico',
     campi:[['Germania (art. 41)','CMR firmato dal vettore e dal cliente all’arrivo: prova che la merce è uscita dall’Italia. Elenco Intrastat delle cessioni di beni (mensile, se si superano le soglie)'],['USA (art. 8)','Dichiarazione doganale di esportazione con numero MRN e messaggio di «uscita» dalla UE: senza, la cessione diventa imponibile al 22%'],['Incoterms','DAP: il rischio passa a Kraus quando il camion arriva a Monaco. FCA Livorno: il rischio passa a Liberty quando consegniamo allo spedizioniere al porto'],['Il magazzino','stesso giro di dicembre (ondata, prelievo, colli SSCC, carico, 601): cambiano i documenti che accompagnano la merce']],
     nota:'Spunta a mano dopo aver letto.'},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'12/02/2027',titolo:'F-28: incassa Kraus',contabile:true,dove:{ep:V+'incassi'},percorso:'SD → Incassi e partite',
     campi:[['Cliente','C520 Kraus Bau'],['Importo','3600'],['Riferimento','BONIFICO KRAUS'],['Data valuta','12/02/2027']],
     attesa:'D 10 / A 11 3.600: bonifico SEPA in euro, niente IVA da incassare.',fatto:function(h){return incassoDa(h,'C520',3600,'2027-02-12');}},
    {nuovo:true,g:'16d · Vendite di merci all’estero (con il magazzino)',data:'12/02/2027',titolo:'F-28: incassa Liberty',contabile:true,dove:{ep:V+'incassi'},percorso:'SD → Incassi e partite',
     campi:[['Cliente','C530 Liberty Barriers'],['Importo','2400'],['Riferimento','BONIFICO LIBERTY'],['Data valuta','12/02/2027']],
     attesa:'D 10 / A 11 2.400. Banca 76.161,78.',fatto:function(h){return incassoDa(h,'C530',2400,'2027-02-12');}},
    {g:'16 · Riapertura e gennaio',data:'30/04/2027',titolo:'L’assemblea approva il bilancio e destina l’utile',contabile:true,dove:{ep:H+'riapertura'},percorso:'FI → IVA, imposte, chiusura → Riapertura → Destinazione dell’utile',campi:[['A riserva legale %','5'],['Data della delibera','30/04/2027']],
     attesa:'D 32 Utile 609,11 / A 33 Riserva legale 30,46 + A 30 Riserve 578,65.',fatto:function(h){return reg(h,'DESTINAZIONE_UTILE');}},
    // Controller: analisi di un ordine prima della consegna finale, senza riscrivere la contabilità.
    {id:'dicembre-co-commessa-fert',g:'16 · Controllo economico e decisioni',titolo:'Controller: verifica il costo della commessa TR-STD',
     dove:{ep:C+'commessa'},percorso:'CO → Costi del prodotto → Scheda economica di commessa (KKBC / KKS2)',
     campi:[['Seleziona l’ordine','1000001 · TR-STD · 300 transenne'],['Controlla il budget','9.420,00 € per il lotto: ferro 2.280, lavorazioni Taglio 2.100, Piegatura 1.680, Saldatura 3.360'],['Controlla il consuntivo','Somma dei movimenti 261, CO11N e degli eventuali sovraccosti KGI2'],['Controlla la chiusura','Il 101 accredita il valore standard. KKS2 confronta costi effettivi e accredito; KO88 liquida la varianza dopo DLV/TECO'],['Interpretazione','Se il saldo è zero: coincidenza standard/effettivo; se è diverso da zero, individua la categoria che ha prodotto lo scostamento']],
     idea:'Sei il controller. Non devi inserire nuovi costi: devi leggere e interpretare ciò che gli operai, il magazzino e le paghe hanno già registrato.',
     fai:[['Apri','CO → Costi del prodotto → Scheda economica di commessa'],['Ordine','Seleziona 1000001 TR-STD'],['Budget / effettivo','Leggi i cinque componenti di costo e confronta la colonna degli scostamenti'],['Varianza','Apri il dettaglio KKS2: distingui quantità materiale, ore, attrezzaggio e costi indiretti'],['Conclusione','Spiega se l’ordine ha assorbito i costi previsti e se KO88 risulta già eseguito']],
     punti:[
       {t:'scelta',sel:'#co-commessa-ordine',nome:'Ordine da controllare',valore:'1000001',serve:'Scegli l’ordine di produzione del lotto da 300 transenne. La scheda legge il budget congelato quando hai rilasciato CO01: non lo ricostruisce dalla tariffa attuale.'},
       {t:'leggi',sel:'#co-commessa-kpi-costi',nome:'Budget, consuntivo, entrata 101 e saldo',serve:'Confronta quanto era previsto col costo realmente imputato. Finché l’ordine non è terminato, il saldo è WIP analitico, non una perdita; evita di contare due volte il personale.'},
       {t:'leggi',sel:'#co-commessa-varianze',nome:'Cause della varianza KKS2',serve:'Leggi una per una le cause: materiali, lavorazioni, attrezzaggio, sovraccosti e lotto. Se lo scostamento è nullo, spiega che il caso ha rispettato lo standard. Conferma la lettura qui nel tutor.'}
     ],
     nota:'Non registrare un altro 261/CO11N per far tornare il conto: la scheda è di sola lettura. Nel caso standard un ordine completato con costi 9.420 e accredito 9.420 presenta varianza zero.'},
    {id:'dicembre-co-commessa-halb',g:'16 · Controllo economico e decisioni',titolo:'Controller: controlla il lotto HALB e distingui il margine commerciale',
     dove:{ep:C+'commessa'},percorso:'CO → Costi del prodotto → Scheda economica di commessa; CO-PA → KE30',
     campi:[['Seleziona','1000002 · SL-TAGLIO · 20 semilavorati a scorta'],['Costo previsto del lotto','20 × 14,60 = 292,00 €'],['Costo effettivo','Ferro 152 € + lavorazione Taglio 140 € = 292 €, se non ci sono scostamenti'],['Controllo liquidazione','Ordine DLV/TECO: se varianza zero, KKS2 e KO88 non devono inventare differenze'],['Perché il margine non è qui','Il lotto HALB è prodotto per magazzino: non è una fattura di vendita. I ricavi commerciali non sono attribuibili automaticamente al singolo ordine produttivo'],['Dove leggere i margini','La sezione CO-PA mostra margini per materiale/periodo, separati dal costo di questo specifico lotto']],
     idea:'Un buon controller distingue il risultato produttivo di un lotto dalla redditività di una vendita: non sono lo stesso oggetto contabile.',
     fai:[['Ordine','Seleziona 1000002 SL-TAGLIO'],['Verifica','Confronta 292 € di piano con costi e accredito 101 effettivamente registrati'],['Causa','Leggi la categoria KKS2 e il risultato dell’eventuale KO88'],['Redditività','Leggi la sezione CO-PA separata: sono margini delle vendite del materiale, non profitti imputati a questa commessa'],['Conclusione','Spiega la differenza fra costo di fabbricazione, WIP, varianza e margine commerciale']],
     punti:[
       {t:'scelta',sel:'#co-commessa-ordine',nome:'Ordine HALB da controllare',valore:'1000002',serve:'Seleziona il lotto autonomo di 20 kit SL-TAGLIO. È una produzione a magazzino distinta dall’ordine 1000001.'},
       {t:'leggi',sel:'#co-commessa-kpi-costi',nome:'Costo lotto 20 pezzi, entrata e saldo',serve:'Controlla i 292 € attesi, non confondere la quantità HALB con le 300 transenne TR-STD.'},
       {t:'leggi',sel:'#co-commessa-copa',nome:'Differenza fra ordine produttivo e CO-PA',serve:'Non sottrarre ricavi di Beta/Delta ai costi del lotto HALB. I ricavi non sono univocamente legati a questo ordine; il margine commerciale va studiato separatamente in KE30.'}
     ],
     nota:'Il tutor chiede una lettura ragionata, non un nuovo movimento contabile. Spunta il passo come svolto solo dopo aver verificato le tre sezioni.'},
    {g:'16 · Riapertura e gennaio',titolo:'Verifica finale',dove:{ep:F+'bilancio'},percorso:'FI → Contabilità → Bilancio di verifica; WMS → Monitor',
     campi:[['Banca','31/12/2026: 72.134,15 · dopo il 23/01/2027: 68.663,72 · dopo il 29/01/2027 (estero e amministratore): 70.161,78 · dopo il 12/02/2027 (merci all’estero): 76.161,78'],['Merci all’estero','100 TR-STD prodotte e spedite (Kraus 60, Liberty 40); ricavi 6.000 senza IVA; debito verso Acciaierie Umbre 1.220 per il ferro di febbraio'],['Cassa e amministratore','cassa contanti 10.50: 151,20 · 27.10 amministratore a zero · INPS 700,60 e ritenute 406,29 del compenso di gennaio da versare entro il 16/02/2027'],['Cambi','perdita su cambi 15,51 (Gamma Steel) · utile su cambi 38,76 (Zeta Barriers) · nessuna partita in dollari aperta'],['Affitto','cauzione 09.20 3.000 ancora aperta; il 01/03/2027 si pagherà in anticipo il 2° trimestre (marzo–maggio)'],['Finanza','mutuo residuo 28.806,54 · leasing: 1 canone su 35 · ritenuta 1040 versata · cambiale scontata in attesa della scadenza 20/02/2027'],['Scorte','FERRO 928 kg (728 + 1.000 − 800) · SL-TAGLIO 19 · TR-STD 0; IM = WMS; nessun compito aperto'],['Cespiti','01 29.000 − fondo 02 241,67'],['Controllo','Dare = Avere; conti 90, 91 e 92 a zero']],
     nota:'Spunta a mano dopo il controllo.'},
    {g:'16 · Riapertura e gennaio',titolo:'Consegna il lavoro al docente',dove:{ep:'allievo.consegna'},percorso:'La mia area → Consegna il lavoro',campi:[['Lavoro','Sistema integrato'],['Esercizio','Dicembre: dalla costituzione alla riapertura'],['Nota','Spiega la differenza tra la minusvalenza del carrello e la plusvalenza della sega']]},
  ];
  // Riordino esclusivamente didattico: nessuna esecuzione di operazioni o mutazione dello stato.
  // Le cessioni del 22/12 precedono l'incasso assicurativo del 28/12, senza cambiare le date.
  var indennizzo = passi.splice(passi.findIndex(function(p){return p.titolo==='Incassa l’indennizzo';}),1)[0];
  var incassi = passi.findIndex(function(p){return p.titolo==='F-28: incassa le due cessioni';});
  passi.splice(incassi,0,indennizzo);
  var lettura = passi.splice(passi.findIndex(function(p){return p.id==='dicembre-lettura-standard';}),1)[0];
  var preparazione = passi.findIndex(function(p){return p.g==='3 · Assicurazione';});
  var cpm = window.MSA_CPM_FORMAS;
  var standard = cpm && Array.isArray(cpm.passiPreparazione) ? cpm.passiPreparazione : [];
  passi.splice.apply(passi,[preparazione,0].concat(standard,[lettura]));
  if(cpm && Array.isArray(cpm.passiConsuntivo)) {
    var controllo = passi.findIndex(function(p){return p.titolo==='Leggi la mappa delle ubicazioni';});
    passi.splice.apply(passi,[controllo,0].concat(cpm.passiConsuntivo));
  }
  if(cpm && Array.isArray(cpm.passiRiconciliazione)) {
    var fineMese = passi.findIndex(function(p){return p.titolo==='KO88: chiudi i due ordini indipendenti';});
    passi.splice.apply(passi,[fineMese,0].concat(cpm.passiRiconciliazione));
  }
  // Prima nota libera (F0718): il tipo documento è sempre SA ed è l'unico in
  // elenco. Lo diciamo esplicitamente, così nessuno prova a cambiarlo.
  passi.forEach(function(p){
    if (!p.dove || p.dove.ep !== F+'prima_nota' || !p.contabile || !p.campi) return;
    if (p.campi.some(function(c){return /^Tipo documento/.test(c[0]);})) return;
    var i = p.campi.findIndex(function(c){return /^Data documento/.test(c[0]);});
    p.campi.splice(i >= 0 ? i + 1 : 0, 0, ['Tipo documento','SA · Contabilità generale: è già impostato ed è l’unico possibile nella prima nota libera. Non va cambiato, nemmeno per scontrini, note spese o compensi: il tipo di operazione lo dicono i conti e il testo.']);
  });
  // Dalle fatture in poi, mostra sempre istruzioni operative anche per i
  // passi privi di un tutor contestuale specifico. Non modificare la sequenza,
  // gli ID, i controlli automatici né il lavoro già salvato dagli allievi.
  var daFatture = passi.findIndex(function(p){return p.titolo==='VF01: fattura Beta';});
  if (daFatture >= 0) passi.slice(daFatture).forEach(function(p){
    if (p.fai && p.fai.length) return; // conserva le guide specialistiche esistenti
    var azioni = ['Apri il modulo indicato nel percorso in alto, con «Apri ➜» se necessario.'];
    (p.campi || []).forEach(function(c) {
      azioni.push([c[0], String(c[1])]);
    });
    if (p.fatto) azioni.push('Controlla tutti i dati, esegui il comando previsto dal modulo e attendi la conferma effettiva del sistema. Il tutor passerà avanti solo quando l’operazione sarà registrata.');
    else azioni.push('Leggi il risultato nella schermata, confrontalo con i valori richiesti e poi premi «✓ Fatto» nel tutor.');
    p.fai = azioni;
    if (!p.idea) p.idea = 'Esegui questo passaggio nel programma: le caselle e i valori da utilizzare sono elencati qui sotto, senza anticipare la soluzione dell’eventuale esercizio contabile.';
    if (!p.vedi && p.attesa && !p.contabile) p.vedi = [p.attesa];
  });
  // ── 17-19 · IL 2027 DELL’UFFICIO AMMINISTRATIVO (richiesta del docente, dic 2026: 10 operazioni di ragioneria in più) ──
  // Vanno IN CODA, dopo «Consegna il lavoro al docente»: l'avanzamento salvato usa l'indice del passo (posizione,
  // posizione_massima e passi completati per numero), quindi accodando gli indici 0-232 restano identici per tutte.
  // Le date sono maggio 2027 – febbraio 2028, dopo l'approvazione del bilancio 2026 (30/04/2027): nessun numero del
  // 2026 cambia. Il passo si spunta solo con il documento vero salvato. Importi che dipendono dal lavoro dell'allieva
  // (imposte 2026, fondo svalutazione, vendite 2027) sono calcolati dallo stato in «prepara», mai inventati.
  (function aggiungiOperazioni2027() {
    var G = window.MSA_GUIDA || {};
    if (G.esercizio && G.esercizio !== 'dicembre-wms') return;   // completo-formas e i corsi di magazzino restano com'erano
    var r2 = function (x) { return Math.round((Number(x) || 0) * 100) / 100; };
    var eu = function (x) { return r2(x).toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
    var vivi = function (h) { return regs(h).filter(function (r) { return !r.stornato && !r.stornoDi; }); };
    var saldoAl = function (h, conto, alla) { return r2(vivi(h).reduce(function (t, r) { if (alla && r.data > alla) return t; if (['epilogo', 'stato patrimoniale', 'riapertura'].indexOf(r.chiusura) >= 0) return t;
      return t + (r.righe || []).filter(function (x) { return x.conto === conto; }).reduce(function (u, x) { return u + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }, 0); }, 0)); };
    // prima nota con le righe giuste (anche il cliente/fornitore sulle righe 11 e 20)
    var pn = function (h, data, righe) { return vivi(h).some(function (r) { if (r.data !== data) return false;
      return righe.length === (r.righe || []).length && righe.every(function (x) { return r.righe.some(function (y) { return y.conto === x[0] && y.dareAvere === x[1] && Math.abs(y.importo - x[2]) < 0.005 && (!x[3] || y.partner === x[3]); }); }); }); };
    var stessaData = function (h, data) { return vivi(h).filter(function (r) { return r.data === data && r.tipo === 'SA'; }); };
    // ── documenti del caso ──
    var fs27 = function (h, cli) { return (h.S.fattureServizi || []).find(function (f) { return f.cliente === cli && f.data === '2027-05-03'; }); };
    var rb27 = function (h, cli) { var f = fs27(h, cli); return f && (((h.S.tes || {}).riba) || []).find(function (x) { return x.fattura === f.numero; }); };
    var tardiva = function (h) { return (h.S.fatturePassive || []).find(function (f) { return f.fornitore === 'F460' && String(f.rif).trim().toUpperCase() === 'TT-2027-0458' && !f.stornata; }); };
    var rimborso = function (h) { return (h.S.sopravvenienze || []).find(function (x) { return String(x.rif).trim().toUpperCase() === 'REG-2027-031'; }); };
    // ── numeri che dipendono dal lavoro dell'allieva ──
    var imp26 = function (h) { var x = (((h.S.chiusura || {}).imposte) || []).find(function (y) { return String(y.anno) === '2026'; }); return {ires: r2(x ? x.ires : 264.88), irap: r2(x ? x.irap : 40.73)}; };
    // acconti col metodo storico (100% dell'imposta 2026, nessun acconto versato nel 2026, primo anno): fino a 20,66 € niente;
    // fino a 257,52 € unica rata a novembre; sopra, due rate del 50% (soggetti ISA, art. 58 DL 124/2019; ris. 93/E/2019)
    var acc = function (t) { if (t <= 20.66) return {prima: 0, seconda: 0}; if (t <= 257.52) return {prima: 0, seconda: r2(t)}; var p1 = r2(t * 0.5); return {prima: p1, seconda: r2(t - p1)}; };
    // 30/06: saldo IRES 2026 + primo acconto IRES 2027 (e IRAP se in due rate). Il saldo IRAP viene dimenticato: ravvedimento il 10/07.
    var f24giugno = function (h) { var i = imp26(h), a = acc(i.ires), b = acc(i.irap), righe = [];
      if (i.ires) righe.push(['23', 'DARE', i.ires]); if (a.prima) righe.push(['17.10', 'DARE', a.prima]); if (b.prima) righe.push(['17.20', 'DARE', b.prima]);
      righe.push(['10', 'AVERE', r2(i.ires + a.prima + b.prima)]); return {righe: righe, i: i, a: a, b: b}; };
    var f24novembre = function (h) { var i = imp26(h), a = acc(i.ires).seconda, b = acc(i.irap).seconda, righe = [];
      if (a) righe.push(['17.10', 'DARE', a]); if (b) righe.push(['17.20', 'DARE', b]); if (righe.length) righe.push(['10', 'AVERE', r2(a + b)]); return righe; };
    // ravvedimento del saldo IRAP 2026: 10 giorni (30/06 → 10/07/2027). Sanzione 25% (art. 13 D.Lgs. 471/97 dopo il D.Lgs. 87/2024),
    // metà entro 90 giorni e 1/15 per giorno entro 15 giorni, ridotta a 1/10 col ravvedimento entro 30 giorni (art. 13 D.Lgs. 472/97);
    // interessi al tasso legale 2027 3,40% (DM MEF 14/12/2026) giorno per giorno. Codici 3800, 8907, 1993.
    var ravv = function (h) { var R = imp26(h).irap, s = r2(R * 0.25 * 0.5 * 10 / 15 / 10), it = r2(R * 0.034 * 10 / 365);
      return {R: R, s: s, it: it, righe: [['35', 'DARE', R], ['85.10', 'DARE', s], ['60.20', 'DARE', it], ['10', 'AVERE', r2(R + s + it)]]}; };
    // TFR: rivalutazione al 31/12/2027 del fondo al 31/12/2026 (art. 2120 c.c.: 1,5% + 75% dell'aumento FOI dicembre su dicembre).
    // L'indice di dicembre 2027 esce a gennaio 2028: il caso usa l'ultimo coefficiente ufficiale noto, dicembre 2025 = 2,311148%.
    var COEFF_TFR = 2.311148;
    var tfr = function (h) { var F = r2(-saldoAl(h, '31', '2026-12-31')), riv = r2(F * COEFF_TFR / 100), imp = r2(riv * 0.17);
      return {F: F, riv: riv, imp: imp, righe: [['82', 'DARE', riv], ['31', 'AVERE', r2(riv - imp)], ['29.20', 'AVERE', imp]]}; };
    var perdita = function (h) { var fondo = Math.min(1500, r2(-saldoAl(h, '11.90', '2027-09-19'))); fondo = fondo > 0.004 ? fondo : 0;
      var righe = [['21', 'DARE', 330]]; if (fondo) righe.push(['11.90', 'DARE', fondo]); righe.push(['62', 'DARE', r2(1500 - fondo)], ['11', 'AVERE', 1830, 'C600']); return {fondo: fondo, righe: righe}; };
    var garanzia = function (h) { var ric = r2(-vivi(h).reduce(function (t, r) { if (r.data < '2027-01-01' || r.data > '2027-12-31' || r.chiusura) return t;
      return t + (r.righe || []).filter(function (x) { return x.conto === '40'; }).reduce(function (u, x) { return u + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }, 0); }, 0)); return {ricavi: ric, quota: r2(ric * 0.02)}; };
    // ── guida luminosa: punti precisi per moduli e prima nota ──
    var campo = function (sel, nome, valore, serve, attenzione, x) { return Object.assign({t: 'campo', sel: sel, nome: nome, valore: valore, serve: serve, attenzione: attenzione}, x || {}); };
    var scelta = function (sel, nome, valore, serve, attenzione, x) { return Object.assign({t: 'scelta', sel: sel, nome: nome, valore: valore, serve: serve, attenzione: attenzione}, x || {}); };
    var tasto = function (pref, az, nome, serve, fatto) { return {t: 'pulsante', sel: '[data-prefisso="' + pref + '"] [data-azione="' + az + '"]', nome: nome, serve: serve, fatto: fatto, finale: true}; };
    function PN(data, testo, rif, righe, fatto) {
      var riga = function (i, q) { return '#fi-free-rows tbody tr:nth-child(' + (i + 1) + ') ' + q; }, out = [
        campo('#fi-free-form [name="dataDoc"]', 'Data documento', data, 'La data del documento che hai in mano (F24, contratto, nota spese, estratto conto).', 'Usa esattamente questa data: decide l’esercizio e il mese in cui la scrittura entra.', {fatto: fatto}),
        campo('#fi-free-form [name="data"]', 'Data registrazione', data, 'Il giorno in cui la scrittura entra nel libro giornale: qui coincide con il documento.', 'Stessa data del documento: se è diversa il passo non si spunta.', {fatto: fatto}),
        campo('#fi-free-form [name="descrizione"]', 'Testo testata', testo, 'Il testo che chi legge il giornale tra un anno deve capire senza aprire altro.', 'Scrivi una descrizione chiara: non è controllata parola per parola, ma deve dire che cosa è successo.', {fatto: fatto, libero: true}),
        campo('#fi-free-form [name="rif"]', 'Riferimento', rif, 'Il numero del documento: serve a ritrovarlo e ad abbinarlo.', 'Copia il riferimento così com’è.', {fatto: fatto, libero: true})];
      if (righe.length > 2) out.push({t: 'pulsante', sel: '#fi-free-add', nome: '+ Aggiungi posizione (' + (righe.length - 2) + ' volte)', serve: 'La prima nota parte con due righe: questa scrittura ne ha ' + righe.length + '.', fatto: function (h, el) { return fatto(h) || document.querySelectorAll('#fi-free-rows tbody tr').length >= righe.length; }});
      righe.forEach(function (x, i) {
        var n = 'Posizione ' + (i + 1) + ' · ';
        out.push(scelta(riga(i, '.fi-conto'), n + 'conto', x[0], 'Conto ' + x[0] + ': ' + (x[4] || 'è il conto che cambia con questo fatto.'), 'Scegli esattamente il conto ' + x[0] + ': con un altro conto il bilancio racconta un fatto diverso e il passo non si spunta.', {fatto: fatto}));
        out.push(scelta(riga(i, '.fi-da'), n + 'Dare / Avere', x[1] === 'DARE' ? 'Dare' : 'Avere', x[1] === 'DARE' ? 'In Dare: il conto aumenta se è un’attività o un costo, diminuisce se è un debito.' : 'In Avere: il conto aumenta se è un debito, un fondo o un ricavo, diminuisce se è un’attività.', 'Il lato decide se il saldo sale o scende: col lato sbagliato la scrittura raddoppia l’errore invece di correggerlo.', {fatto: fatto}));
        out.push(campo(riga(i, '.fi-val'), n + 'importo', eu(x[2]), 'Importo in euro con i centesimi.', 'Scrivi esattamente ' + eu(x[2]) + ': Dare e Avere devono quadrare al centesimo.', {fatto: fatto}));
        if (x[3]) out.push(scelta(riga(i, '.fi-partner'), n + 'cliente/fornitore', x[3], 'Sul conto ' + x[0] + ' va sempre indicato chi è il cliente o il fornitore, altrimenti il suo partitario non si chiude.', 'Scegli ' + x[3] + ': il credito o il debito è di quel soggetto, non di un altro.', {fatto: fatto}));
      });
      out.push({t: 'pulsante', sel: '#fi-free-check', nome: 'Simula / Verifica', serve: 'Il programma controlla che Dare = Avere prima di registrare.', fatto: fatto});
      out.push({t: 'pulsante', sel: '#fi-free-post', nome: 'Registra documento', serve: 'Solo ora la scrittura entra nel libro giornale.', fatto: fatto, finale: true});
      return out;
    }
    var aggiorna = function (p, data, testo, rif, righe, fatto, campi) { p.punti = PN(data, testo, rif, righe, fatto); p.campi = campi.concat(righe.map(function (x, i) { return ['Posizione ' + (i + 1), x[0] + ' · ' + (x[1] === 'DARE' ? 'Dare' : 'Avere') + ' · ' + eu(x[2]) + (x[3] ? ' · ' + x[3] : '')]; })); };
    var scrittura = function (righe) { return righe.map(function (x) { return (x[1] === 'DARE' ? 'D ' : 'A ') + x[0] + ' ' + eu(x[2]) + (x[3] ? ' (' + x[3] + ')' : ''); }).join(' / '); };
    // correzione formativa: che cosa c'è già e che cosa manca, con il perché
    var diagPN = function (data, atteso, perche) { return function (h) { var giorno = stessaData(h, data), esatta = pn(h, data, atteso(h));
      if (esatta) return [[true, 'Scrittura del ' + data.split('-').reverse().join('/') + ' trovata: è giusta.']];
      var out = [[false, giorno.length ? 'C’è una prima nota del ' + data.split('-').reverse().join('/') + ' ma i conti o gli importi non sono questi: ' + scrittura(atteso(h)) + '. Non registrarne un’altra sopra: stornala da «Manage Journal Entries» e rifalla.' : 'Manca la prima nota del ' + data.split('-').reverse().join('/') + '.']];
      if (perche) out.push([false, perche]); return out; }; };
    var Ftes = T, Ffi = F, base = {cantiere: true};
    var nuovi = [
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '03/05/2027', titolo: 'FB70: fattura a Edil Sigma il noleggio di maggio', contabile: true, dove: {ep: Ffi + 'fatture'}, percorso: 'FI → Contabilità → Fatture di servizi',
       grande: 'Il bilancio 2026 è approvato: si torna alla vita di tutti i giorni. Edil Sigma noleggia 60 transenne per un cantiere e ti paga con Ri.Ba. a fine giugno.',
       campi: [['Documento', 'Fattura n. (la dà il programma) del 03/05/2027 a Edil Sigma Srl: noleggio di 60 transenne per il cantiere di via Pisana, maggio 2027'], ['Cliente', 'C400 Edil Sigma Srl'], ['Descrizione', 'noleggio 60 transenne cantiere via Pisana maggio 2027'], ['Imponibile', '2.000'], ['IVA %', '22'], ['Scadenza', '30/06/2027 (Ri.Ba.)'], ['Data', '03/05/2027']],
       attesa: 'D 11 Edil Sigma 2.440 / A 44 Ricavi per servizi 2.000 / A 21 IVA a debito 440. Il credito resta aperto fino alla Ri.Ba. di fine giugno.',
       perche: 'Un noleggio è una prestazione di servizi: la fattura si emette con IVA 22% e non muove il magazzino (le transenne restano nostre).',
       punti: [scelta('#fs-cliente', 'Cliente', 'C400', 'Il cliente che riceve la fattura e a cui sarà addebitata la Ri.Ba.', 'Scegli C400 Edil Sigma: con un altro cliente la Ri.Ba. partirebbe verso la persona sbagliata.'),
         campo('#fs-testo', 'Descrizione del servizio', 'noleggio 60 transenne cantiere via Pisana maggio 2027', 'Che cosa fatturi: si legge in fattura e nel partitario.', 'Descrivi il servizio: un testo generico non fa capire al cliente che cosa paga.', {libero: true}),
         campo('#fs-imponibile', 'Imponibile €', '2000', 'Il prezzo del noleggio senza IVA.', 'Scrivi 2000: l’IVA la calcola il programma.'),
         campo('#fs-iva', 'IVA %', '22', 'Aliquota ordinaria dei servizi.', 'Lascia 22: il noleggio non ha aliquote ridotte.', {controlla: true}),
         campo('#fs-scadenza', 'Scadenza del pagamento', '2027-06-30', 'La Ri.Ba. si presenta per questa data.', 'Usa il 30/06/2027: è la scadenza concordata e la Ri.Ba. la eredita.'),
         campo('#fs-data', 'Data della fattura', '2027-05-03', 'Data del documento: decide il mese dell’IVA.', 'Usa il 03/05/2027.'),
         tasto('fs', 'fs', 'Registra la fattura', 'Crea la fattura e la scrittura D 11 / A 44 / A 21.', function (h) { return !!fs27(h, 'C400'); })],
       diagnosi: function (h) { var f = fs27(h, 'C400'); return [[!!f, f ? 'Fattura ' + f.numero + ' a Edil Sigma registrata.' : 'Nessuna fattura di servizi del 03/05/2027 a C400: controlla cliente e data.'], [!f || Math.abs(f.imponibile - 2000) < 0.005, f ? 'Imponibile ' + eu(f.imponibile) + ' (deve essere 2.000: è il prezzo del noleggio).' : '']].filter(function (x) { return x[1]; }); },
       fatto: function (h) { var f = fs27(h, 'C400'); return !!f && Math.abs(f.imponibile - 2000) < 0.005 && Math.abs(f.iva - 440) < 0.005; }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '03/05/2027', titolo: 'FB70: fattura a Usato Epsilon il noleggio per la fiera', contabile: true, dove: {ep: Ffi + 'fatture'}, percorso: 'FI → Contabilità → Fatture di servizi',
       grande: 'Secondo noleggio del giorno: Usato Epsilon prende 45 transenne per la sua fiera dell’usato. Anche lui paga con Ri.Ba. al 30/06.',
       campi: [['Documento', 'Fattura del 03/05/2027 a Usato Epsilon Srl: noleggio di 45 transenne per la fiera di maggio'], ['Cliente', 'C600 Usato Epsilon Srl'], ['Descrizione', 'noleggio 45 transenne fiera dell’usato maggio 2027'], ['Imponibile', '1.500'], ['IVA %', '22'], ['Scadenza', '30/06/2027 (Ri.Ba.)'], ['Data', '03/05/2027']],
       attesa: 'D 11 Usato Epsilon 1.830 / A 44 1.500 / A 21 330.',
       punti: [scelta('#fs-cliente', 'Cliente', 'C600', 'Il cliente della fiera.', 'Scegli C600 Usato Epsilon.'),
         campo('#fs-testo', 'Descrizione del servizio', 'noleggio 45 transenne fiera dell’usato maggio 2027', 'Che cosa fatturi.', 'Descrivi il servizio.', {libero: true}),
         campo('#fs-imponibile', 'Imponibile €', '1500', 'Prezzo del noleggio senza IVA.', 'Scrivi 1500.'),
         campo('#fs-iva', 'IVA %', '22', 'Aliquota ordinaria.', 'Lascia 22.', {controlla: true}),
         campo('#fs-scadenza', 'Scadenza del pagamento', '2027-06-30', 'Scadenza della Ri.Ba.', 'Usa il 30/06/2027.'),
         campo('#fs-data', 'Data della fattura', '2027-05-03', 'Data del documento.', 'Usa il 03/05/2027.'),
         tasto('fs', 'fs', 'Registra la fattura', 'Crea la fattura e il credito verso Usato Epsilon.', function (h) { return !!fs27(h, 'C600'); })],
       fatto: function (h) { var f = fs27(h, 'C600'); return !!f && Math.abs(f.imponibile - 1500) < 0.005 && Math.abs(f.iva - 330) < 0.005; }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '03/05/2027', titolo: 'Trasmetti allo SdI le due fatture di noleggio', dove: {ep: Ffi + 'sdi'}, percorso: 'FI → Contabilità → Fattura elettronica (SdI)',
       grande: 'Una fattura esiste per il fisco solo quando passa dal Sistema di Interscambio: le mandi una alla volta.',
       campi: [['Documenti', 'le due fatture del 03/05/2027 (Edil Sigma 2.440 e Usato Epsilon 1.830)'], ['Data di invio', '03/05/2027']],
       attesa: 'Le due fatture risultano «consegnate». Nessuna scrittura: da adesso non si stornano più, si correggono solo con una nota di credito.',
       prepara: function (h) { var a = fs27(h, 'C400'), b = fs27(h, 'C600'), passo = this, ok = function (f) { return function (hh) { var x = f && (hh.S.fattureServizi || []).find(function (y) { return y.numero === f.numero; }); return !!x && !!x.sdi; }; };
         passo.punti = [a, b].filter(Boolean).reduce(function (t, f) { return t.concat([scelta('#sd-fattura', 'Documento di vendita', f.numero, 'La fattura ' + f.numero + ' (' + eu(f.totale) + ').', 'Scegli ' + f.numero + ': ogni fattura si trasmette da sola.', {fatto: ok(f)}),
           campo('#sd-data', 'Data di invio', '2027-05-03', 'Lo stesso giorno della fattura.', 'Usa il 03/05/2027.', {fatto: ok(f)}), tasto('sd', 'sd', 'Invia allo SdI', 'Trasmette la fattura ' + f.numero + '.', ok(f))]); }, []); },
       fatto: function (h) { var a = fs27(h, 'C400'), b = fs27(h, 'C600'); return !!a && !!b && !!a.sdi && !!b.sdi; }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '05/05/2027', titolo: 'Presenta in banca la Ri.Ba. di Edil Sigma salvo buon fine', contabile: true, dove: {ep: Ftes + 'riba'}, percorso: 'Tesoreria → Ri.Ba. salvo buon fine',
       grande: 'Hai bisogno di liquidità subito: presenti la Ri.Ba. di Edil Sigma con anticipo dell’80% «salvo buon fine».',
       campi: [['Fattura', 'quella di Edil Sigma del 03/05/2027 (2.440)'], ['Scadenza', 'vuoto = quella della fattura (30/06/2027)'], ['Anticipo SBF %', '80'], ['Commissione di presentazione', '4 €'], ['Data', '05/05/2027']],
       attesa: 'D 10 Banca 1.952 / A 36 Banca c/anticipi SBF 1.952 e D 58 4 / A 10 4. Il credito verso Edil Sigma NON si chiude: l’anticipo è un debito verso la banca finché il cliente non paga.',
       perche: '«Salvo buon fine» vuol dire che la banca ti anticipa i soldi ma non si prende il rischio: se il cliente non paga, l’anticipo torna indietro.',
       prepara: function (h) { var f = fs27(h, 'C400'), fatto = function (hh) { return !!rb27(hh, 'C400'); };
         this.punti = [scelta('#rp-fattura', 'Fattura del cliente', f ? f.numero : '', 'La partita aperta di Edil Sigma da 2.440.', 'Scegli la fattura di Edil Sigma: ogni Ri.Ba. è legata a una sola fattura.', {fatto: fatto}),
           campo('#rp-scadenza', 'Scadenza della Ri.Ba.', 'vuoto', 'Vuoto = la scadenza scritta in fattura (30/06/2027).', 'Lasciala vuota: una scadenza diversa da quella concordata sarebbe un sollecito anticipato al cliente.', {fatto: fatto, descrittivo: true}),
           campo('#rp-anticipo', 'Anticipo salvo buon fine %', '80', 'La banca anticipa l’80% del credito.', 'Scrivi 80: è il fido SBF concordato con la banca.', {fatto: fatto}),
           campo('#rp-commissione', 'Commissione di presentazione €', '4', 'Costo bancario della distinta.', 'Scrivi 4: va a costo (58) subito.', {fatto: fatto}),
           campo('#rp-data', 'Data di presentazione', '2027-05-05', 'Il giorno in cui porti la distinta in banca.', 'Usa il 05/05/2027.', {fatto: fatto}),
           tasto('rp', 'rp', 'Presenta la distinta', 'Registra l’anticipo SBF e la commissione.', fatto)]; },
       fatto: function (h) { var x = rb27(h, 'C400'); return !!x && Math.abs(x.anticipo - 1952) < 0.005; }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '05/05/2027', titolo: 'Presenta in banca la Ri.Ba. di Usato Epsilon salvo buon fine', contabile: true, dove: {ep: Ftes + 'riba'}, percorso: 'Tesoreria → Ri.Ba. salvo buon fine',
       grande: 'Nella stessa distinta metti anche Usato Epsilon, alle stesse condizioni.',
       campi: [['Fattura', 'quella di Usato Epsilon del 03/05/2027 (1.830)'], ['Scadenza', 'vuoto (30/06/2027)'], ['Anticipo SBF %', '80'], ['Commissione', '4 €'], ['Data', '05/05/2027']],
       attesa: 'D 10 1.464 / A 36 1.464 e D 58 4 / A 10 4.',
       prepara: function (h) { var f = fs27(h, 'C600'), fatto = function (hh) { return !!rb27(hh, 'C600'); };
         this.punti = [scelta('#rp-fattura', 'Fattura del cliente', f ? f.numero : '', 'La partita aperta di Usato Epsilon da 1.830.', 'Scegli la fattura di Usato Epsilon.', {fatto: fatto}),
           campo('#rp-scadenza', 'Scadenza della Ri.Ba.', 'vuoto', 'Vuoto = 30/06/2027.', 'Lasciala vuota.', {fatto: fatto, descrittivo: true}),
           campo('#rp-anticipo', 'Anticipo salvo buon fine %', '80', 'Anticipo dell’80%.', 'Scrivi 80.', {fatto: fatto}),
           campo('#rp-commissione', 'Commissione di presentazione €', '4', 'Costo della distinta.', 'Scrivi 4.', {fatto: fatto}),
           campo('#rp-data', 'Data di presentazione', '2027-05-05', 'Stessa distinta.', 'Usa il 05/05/2027.', {fatto: fatto}),
           tasto('rp', 'rp', 'Presenta la distinta', 'Registra l’anticipo SBF.', fatto)]; },
       fatto: function (h) { var x = rb27(h, 'C600'); return !!x && Math.abs(x.anticipo - 1464) < 0.005; }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '20/05/2027', titolo: 'FB60: arriva tardi la fattura di un trasporto di dicembre 2026 (sopravvenienza passiva)', contabile: true, dove: {ep: Ffi + 'passive'}, percorso: 'FI → Contabilità → Fatture passive di servizi (FB60)',
       grande: 'Trasporti Toscani ti fattura oggi una consegna fatta a Beta il 22/12/2026 che nessuno aveva registrato tra le fatture da ricevere. Il bilancio 2026 è già approvato: il costo entra nel 2027 come sopravvenienza passiva.',
       campi: [['Documento', 'Fattura TT-2027-0458 del 20/05/2027 di Trasporti Toscani Srl: «trasporto del 22/12/2026, 1 viaggio Firenze–Prato per Beta Costruzioni», 150 + IVA 22% 33 = 183'], ['Fornitore', 'F460 Trasporti Toscani Srl'], ['Numero della fattura', 'TT-2027-0458'], ['Conto di costo', '85 Sopravvenienze passive'], ['Descrizione', 'trasporto del 22/12/2026 non rilevato nel 2026'], ['Imponibile', '150'], ['IVA %', '22'], ['IVA detraibile %', '100'], ['Scadenza', '30/06/2027'], ['Data', '20/05/2027']],
       attesa: 'D 85 Sopravvenienze passive 150 + D 14 IVA a credito 33 / A 20 Trasporti Toscani 183.',
       perche: 'Il costo è di un esercizio già chiuso e approvato: non si riapre il bilancio 2026 per un errore non rilevante, lo si corregge nel conto economico dell’anno in cui lo scopri (OIC 29), alla voce «oneri diversi di gestione». L’IVA si detrae nel 2027, quando la fattura arriva. Per le imposte il costo è di competenza 2026: nel 2027 si riprende in aumento e si recupera con la dichiarazione integrativa del 2026 (art. 109 TUIR; art. 2 c. 8 DPR 322/98).',
       punti: [scelta('#fp-fornitore', 'Fornitore', 'F460', 'Il corriere che ha fatto il trasporto.', 'Scegli F460 Trasporti Toscani: il debito è verso di lui.'),
         campo('#fp-rif', 'Numero della fattura del fornitore', 'TT-2027-0458', 'Il numero stampato sulla fattura.', 'Copia TT-2027-0458: con un altro numero il pagamento non si abbina.'),
         scelta('#fp-conto', 'Conto di costo', '85', 'Sopravvenienze passive: costo di un esercizio già chiuso.', 'Scegli 85, non 57.10 Trasporti: il trasporto è del 2026, se lo metti tra i trasporti 2027 il costo dell’anno risulta gonfiato.'),
         campo('#fp-testo', 'Descrizione', 'trasporto del 22/12/2026 non rilevato nel 2026', 'Spiega perché è una sopravvenienza.', 'Scrivi che è un costo del 2026 arrivato dopo.', {libero: true}),
         campo('#fp-imponibile', 'Imponibile €', '150', 'Il prezzo del viaggio senza IVA.', 'Scrivi 150.'),
         campo('#fp-iva', 'IVA %', '22', 'Il trasporto merci ha IVA ordinaria.', 'Scrivi 22.'),
         campo('#fp-detraibile', 'IVA detraibile %', '100', 'Trasporto per l’attività: IVA tutta detraibile.', 'Lascia 100.', {controlla: true}),
         campo('#fp-scadenza', 'Scadenza del pagamento', '2027-06-30', 'Quando pagheremo il corriere.', 'Usa il 30/06/2027.'),
         campo('#fp-data', 'Data di registrazione', '2027-05-20', 'Il giorno in cui la fattura arriva.', 'Usa il 20/05/2027: è il 2027 che paga questo costo.'),
         tasto('fp', 'fp', 'Registra la fattura', 'Registra il costo sul conto 85 e il debito verso il corriere.', function (h) { return !!tardiva(h); })],
       diagnosi: function (h) { var f = tardiva(h); return f ? [[f.conto === '85', 'Conto ' + f.conto + (f.conto === '85' ? ': giusto.' : ': doveva essere 85 Sopravvenienze passive. Storna la fattura (FB08) e rifalla.')], [Math.abs(f.totale - 183) < 0.005, 'Totale ' + eu(f.totale) + ' (atteso 183,00).']] : [[false, 'Manca la fattura TT-2027-0458 di F460.']]; },
       fatto: function (h) { var f = tardiva(h); return !!f && f.conto === '85' && Math.abs(f.totale - 183) < 0.005; }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '24/05/2027', titolo: 'Sopravvenienza attiva: l’assicurazione rimborsa parte del premio 2026', contabile: true, dove: {ep: Ffi + 'sopravvenienze'}, percorso: 'FI → Contabilità → Sopravvenienze attive',
       grande: 'Lettera di Assicurazioni Omega: regolando la polizza a consuntivo, il premio 2026 era troppo alto e ti restituisce 180 €. Nessuno lo aveva previsto.',
       campi: [['Documento', 'Lettera REG-2027-031 del 24/05/2027 di Assicurazioni Omega: «regolazione del premio 2026, rimborso di 180,00 €»'], ['Compagnia', 'F400 Assicurazioni Omega Spa'], ['Riferimento', 'REG-2027-031'], ['Evento', 'rimborso per regolazione del premio 2026'], ['Importo', '180'], ['Data', '24/05/2027']],
       attesa: 'D 09 Crediti verso compagnie di assicurazione 180 / A 84 Sopravvenienze attive 180. Nessuna IVA: le assicurazioni sono esenti.',
       perche: 'È un provento che riguarda un anno già chiuso e che nessuno aveva stimato: una sopravvenienza attiva (altri ricavi e proventi, A5). Per il fisco è un ricavo tassato nell’anno in cui lo ottieni (art. 88 TUIR).',
       punti: [scelta('#sv-compagnia', 'Compagnia di assicurazione', 'F400', 'Chi ti deve i soldi.', 'Scegli F400 Assicurazioni Omega.'),
         campo('#sv-rif', 'Riferimento', 'REG-2027-031', 'Il numero della lettera.', 'Copia REG-2027-031: serve per l’incasso.'),
         campo('#sv-testo', 'Evento', 'rimborso per regolazione del premio 2026', 'Perché ti pagano.', 'Descrivi il rimborso.', {libero: true}),
         campo('#sv-importo', 'Importo €', '180', 'Importo riconosciuto.', 'Scrivi 180.'),
         campo('#sv-data', 'Data', '2027-05-24', 'Il giorno della lettera.', 'Usa il 10/06/2027.'),
         tasto('sv', 'sv', 'Registra la sopravvenienza', 'Crea il credito verso la compagnia e il provento.', function (h) { return !!rimborso(h); })],
       fatto: function (h) { var x = rimborso(h); return !!x && Math.abs(x.importo - 180) < 0.005; }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '25/05/2027', titolo: 'I soci versano 10.000 € in conto capitale', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Per comprare altre transenne da noleggio i soci mettono soldi in azienda in due modi diversi. Primo: 10.000 € «in conto capitale», senza obbligo di restituzione.',
       campi: [['Documento', 'Verbale dell’assemblea del 20/05/2027 e contabile del bonifico dei soci del 25/05/2027: «versamento in conto capitale, senza obbligo di restituzione, 10.000 €»']],
       attesa: 'D 10 Banca 10.000 / A 30.20 Riserva per versamenti in conto capitale 10.000.',
       perche: 'Senza obbligo di restituzione il versamento è patrimonio netto (riserva di capitale, OIC 28), non un debito: rafforza l’azienda e non si restituisce, se non distribuendo la riserva. Non è un ricavo e non paga imposte. Deve risultare dal bilancio: altrimenti il fisco lo considera un prestito (art. 46 TUIR).',
       prepara: function () { aggiorna(this, '2027-05-25', 'versamento dei soci in conto capitale (verbale 20/05/2027)', 'VCC-2027-01', [['10', 'DARE', 10000, '', 'la banca riceve il bonifico dei soci.'], ['30.20', 'AVERE', 10000, '', 'riserva di patrimonio netto: nessun obbligo di restituzione.']], function (hh) { return pn(hh, '2027-05-25', [['10', 'DARE', 10000], ['30.20', 'AVERE', 10000]]); }, [['Data documento e di registrazione', '25/05/2027'], ['Riferimento', 'VCC-2027-01']]); },
       diagnosi: diagPN('2027-05-25', function () { return [['10', 'DARE', 10000], ['30.20', 'AVERE', 10000]]; }, 'Se hai usato 37.20 hai registrato un prestito: qui i soci NON vogliono indietro i soldi, quindi è patrimonio netto (30.20).'),
       fatto: function (h) { return pn(h, '2027-05-25', [['10', 'DARE', 10000], ['30.20', 'AVERE', 10000]]); }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '25/05/2027', titolo: 'I soci prestano 15.000 € alla società (finanziamento soci)', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Secondo modo: altri 15.000 € come prestito infruttifero, da restituire entro il 2029.',
       campi: [['Documento', 'Contratto di finanziamento soci del 25/05/2027: «finanziamento infruttifero di 15.000 €, rimborso entro il 31/12/2029» e contabile del bonifico']],
       attesa: 'D 10 Banca 15.000 / A 37.20 Debiti verso soci per finanziamenti 15.000.',
       perche: 'Qui i soci vogliono indietro i soldi: è un DEBITO (OIC 19), non patrimonio netto. Nelle S.r.l. il rimborso è postergato agli altri creditori quando la società è squilibrata (art. 2467 c.c.). Infruttifero: nessun interesse da registrare.',
       prepara: function () { aggiorna(this, '2027-05-25', 'finanziamento infruttifero dei soci, rimborso entro il 31/12/2029', 'FIN-SOCI-2027', [['10', 'DARE', 15000, '', 'la banca riceve il prestito.'], ['37.20', 'AVERE', 15000, '', 'debito verso i soci: andrà restituito.']], function (hh) { return pn(hh, '2027-05-25', [['10', 'DARE', 15000], ['37.20', 'AVERE', 15000]]); }, [['Data documento e di registrazione', '25/05/2027'], ['Riferimento', 'FIN-SOCI-2027']]); },
       diagnosi: diagPN('2027-05-25', function () { return [['10', 'DARE', 15000], ['37.20', 'AVERE', 15000]]; }, 'Il finanziamento va restituito: è un debito (37.20), non una riserva.'),
       fatto: function (h) { return pn(h, '2027-05-25', [['10', 'DARE', 15000], ['37.20', 'AVERE', 15000]]); }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '31/05/2027', titolo: 'Incassa il rimborso dell’assicurazione', contabile: true, dove: {ep: Ffi + 'sopravvenienze'}, percorso: 'FI → Contabilità → Sopravvenienze attive → Incasso',
       grande: 'Il bonifico di Omega arriva in banca.', campi: [['Rimborso', 'REG-2027-031 · 180'], ['Data', '31/05/2027']],
       attesa: 'D 10 Banca 180 / A 09 180. Il ricavo era già stato registrato il 24/05.',
       punti: [scelta('#ii-sopravvenienza', 'Indennizzo', 'REG-2027-031', 'Il rimborso da incassare.', 'Scegli REG-2027-031.', {fatto: function (h) { var x = rimborso(h); return !!x && !!x.incassato; }}),
         campo('#ii-data', 'Data dell’accredito', '2027-05-31', 'Il giorno del bonifico.', 'Usa il 25/06/2027.', {fatto: function (h) { var x = rimborso(h); return !!x && !!x.incassato; }}),
         tasto('ii', 'ii', 'Registra l’incasso', 'Chiude il credito verso la compagnia.', function (h) { var x = rimborso(h); return !!x && !!x.incassato; })],
       fatto: function (h) { var x = rimborso(h); return !!x && x.incassato === '2027-05-31'; }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '30/06/2027', titolo: 'Ri.Ba. di Edil Sigma: esito a buon fine', contabile: true, dove: {ep: Ftes + 'riba'}, percorso: 'Tesoreria → Ri.Ba. → Esito alla scadenza',
       grande: 'Scadenza del 30/06: la banca comunica che Edil Sigma ha pagato.', campi: [['Ri.Ba.', 'quella di Edil Sigma (2.440)'], ['Esito', 'pagata (buon fine)'], ['Data', '30/06/2027']],
       attesa: 'D 36 1.952 (si chiude l’anticipo) + D 10 488 / A 11 Edil Sigma 2.440. Il credito è incassato.',
       prepara: function (h) { var x = rb27(h, 'C400'), fatto = function (hh) { var y = rb27(hh, 'C400'); return !!y && y.stato === 'pagata'; };
         this.punti = [scelta('#re-riba', 'Ri.Ba. presentata', x ? x.numero : '', 'La Ri.Ba. ' + (x ? x.numero : '') + ' di Edil Sigma.', 'Scegli quella di Edil Sigma: l’altra avrà un esito diverso.', {fatto: fatto}),
           scelta('#re-risultato', 'Esito', 'pagata', 'Il cliente ha pagato.', 'Scegli «pagata»: chiude credito e anticipo insieme.', {fatto: fatto}),
           campo('#re-data', 'Data dell’esito', '2027-06-30', 'La scadenza.', 'Usa il 30/06/2027: l’esito non può arrivare prima della scadenza.', {fatto: fatto}),
           tasto('re', 're', 'Registra l’esito', 'Chiude il credito e l’anticipo SBF.', fatto)]; },
       fatto: function (h) { var x = rb27(h, 'C400'); return !!x && x.stato === 'pagata'; }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '30/06/2027', titolo: 'Ri.Ba. di Usato Epsilon: insoluta, con le spese della banca', contabile: true, dove: {ep: Ftes + 'riba'}, percorso: 'Tesoreria → Ri.Ba. → Esito alla scadenza',
       grande: 'Brutte notizie: Usato Epsilon non ha pagato. La banca si riprende l’anticipo e ti addebita 7,50 € di spese di insoluto.',
       campi: [['Documento', 'Avviso di insoluto della banca del 30/06/2027: Ri.Ba. Usato Epsilon 1.830, «effetto insoluto», spese 7,50'], ['Ri.Ba.', 'quella di Usato Epsilon (1.830)'], ['Esito', 'insoluta'], ['Spese di insoluto', '7,50'], ['Data', '30/06/2027']],
       attesa: 'D 36 1.464 / A 10 1.464 (l’anticipo torna alla banca) e D 58 7,50 / A 10 7,50. Il credito di 1.830 verso Usato Epsilon RESTA APERTO.',
       perche: 'Con il «salvo buon fine» il rischio resta tuo: l’insoluto non cancella il credito, lo lascia aperto da incassare o sollecitare.',
       prepara: function (h) { var x = rb27(h, 'C600'), fatto = function (hh) { var y = rb27(hh, 'C600'); return !!y && y.stato === 'insoluta'; };
         this.punti = [scelta('#re-riba', 'Ri.Ba. presentata', x ? x.numero : '', 'La Ri.Ba. ' + (x ? x.numero : '') + ' di Usato Epsilon.', 'Scegli quella di Usato Epsilon.', {fatto: fatto}),
           scelta('#re-risultato', 'Esito', 'insoluta', 'Il cliente non ha pagato.', 'Scegli «insoluta»: se scegli «pagata» chiudi un credito che invece è ancora da incassare.', {fatto: fatto}),
           campo('#re-spese', 'Spese di insoluto €', '7,50', 'Quello che la banca ti addebita per l’insoluto.', 'Scrivi 7,50: vanno a costo bancario (58).', {fatto: fatto}),
           campo('#re-data', 'Data dell’esito', '2027-06-30', 'La scadenza.', 'Usa il 30/06/2027.', {fatto: fatto}),
           tasto('re', 're', 'Registra l’esito', 'Restituisce l’anticipo e lascia aperto il credito.', fatto)]; },
       diagnosi: function (h) { var x = rb27(h, 'C600'); return [[!!x && x.stato === 'insoluta', x ? 'Ri.Ba. ' + x.numero + ': stato «' + x.stato + '». Deve diventare «insoluta».' : 'Manca la Ri.Ba. di Usato Epsilon.']]; },
       fatto: function (h) { var x = rb27(h, 'C600'); return !!x && x.stato === 'insoluta' && vivi(h).some(function (r) { return r.tipo === 'RIBA_INSOLUTO' && r.rif === x.numero && r.righe.some(function (y) { return y.conto === '58' && Math.abs(y.importo - 7.5) < 0.005; }); }); }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '30/06/2027', titolo: 'F24 del 30 giugno: saldo IRES 2026 e primo acconto IRES 2027', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Scadenza delle imposte: con l’F24 paghi il saldo dell’IRES 2026 (calcolata al passo «Calcola e registra IRES e IRAP») e il primo acconto 2027 col metodo storico. Attenzione: nell’F24 di oggi qualcuno dimentica la riga dell’IRAP. Lo scoprirai tra dieci giorni.',
       campi: [['Documento', 'F24 telematico del 30/06/2027, sezione Erario (importi dal tuo bilancio 2026)']],
       attesa: 'D 23 Erario c/IRES (si chiude il debito 2026) + D 17.10 Erario c/acconti IRES / A 10 Banca.',
       perche: 'Saldo = imposta 2026 meno gli acconti già versati: nessuno, perché il 2026 era il primo anno. L’acconto 2027 col metodo storico è il 100% dell’imposta 2026. Sopra 257,52 € si paga in due rate uguali del 50% (soggetti ISA, art. 58 DL 124/2019; ris. AdE 93/E/2019): la prima ora, la seconda il 30 novembre. Fino a 257,52 € si versa tutto a novembre, e sotto 20,66 € l’acconto non è dovuto. L’acconto non è un costo: è un credito verso l’Erario (17.10) che a fine 2027 si scala dall’IRES dell’anno. Termine ordinario del 30 giugno (art. 17 DPR 435/2001).',
       prepara: function (h) { var c = f24giugno(h), self = this;
         self.vedi = ['F24 sezione Erario: 2003 saldo IRES 2026 ' + eu(c.i.ires) + (c.a.prima ? ' · 2001 primo acconto IRES 2027 ' + eu(c.a.prima) : ' · acconto IRES 2027 tutto a novembre') + '. Manca la riga 3800 saldo IRAP ' + eu(c.i.irap) + ' (dimenticata: ravvedimento il 10/07).'];
         self.attesa = scrittura(c.righe) + '. ' + self.vedi[0];
         aggiorna(self, '2027-06-30', 'F24 30/06/2027 saldo IRES 2026 e primo acconto IRES 2027', 'F24-2027-06-30', c.righe.map(function (x) { return x.concat(['', {'23': 'si chiude il debito IRES 2026.', '17.10': 'l’acconto è un credito verso l’Erario, non un costo.', '17.20': 'acconto IRAP: credito verso l’Erario.', '10': 'il pagamento esce dalla banca.'}[x[0]]]); }),
           function (hh) { return pn(hh, '2027-06-30', f24giugno(hh).righe); }, [['Data documento e di registrazione', '30/06/2027'], ['Riferimento', 'F24-2027-06-30']]); },
       diagnosi: diagPN('2027-06-30', function (h) { return f24giugno(h).righe; }, 'Il saldo va sul debito 23 (lo chiude), l’acconto su 17.10 (credito). Se metti l’acconto su un costo, nel 2027 pagheresti le imposte due volte.'),
       fatto: function (h) { return pn(h, '2027-06-30', f24giugno(h).righe); }},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '05/07/2027', titolo: 'Sollecita Usato Epsilon: il credito è ancora aperto', dove: {ep: Ffi + 'partitari'}, percorso: 'FI → Contabilità → Partitari clienti',
       grande: 'Prima di tutto si sollecita: controlli nel partitario che il credito di 1.830 sia aperto e mandi la lettera di sollecito.',
       campi: [['Partitario', 'C600 Usato Epsilon: fattura del 03/05/2027 aperta per 1.830'], ['Sollecito', 'PEC del 05/07/2027: «vi invitiamo a saldare entro il 31/07/2027 la fattura ... di 1.830 €, rimasta insoluta il 30/06»']],
       attesa: 'Nessuna scrittura: il sollecito è una comunicazione. Le spese di insoluto restano un nostro costo (le potremo addebitare al cliente solo se il contratto lo prevede).', nota: 'Spunta a mano dopo aver letto il partitario.'},
      {g: '17 · Il 2027 dell’ufficio amministrativo: maggio–luglio', data: '10/07/2027', titolo: 'Ravvedimento operoso: versa in ritardo il saldo IRAP 2026 con sanzione ridotta e interessi', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Controllando il mastro del 35 Erario c/IRAP ti accorgi che il debito 2026 è ancora aperto: il 30/06 la riga IRAP non era nell’F24. Prima che arrivi un controllo ti «ravvedi»: imposta, sanzione molto ridotta e interessi.',
       campi: [['Documento', 'F24 del 10/07/2027 con ravvedimento, sezione Regioni: 3800 saldo IRAP 2026 · 8907 sanzione IRAP · 1993 interessi sul ravvedimento IRAP · anno 2026'], ['Ritardo', '10 giorni (scadenza 30/06, versamento 10/07/2027)']],
       attesa: 'D 35 Erario c/IRAP + D 85.10 Sanzioni + D 60.20 Interessi / A 10 Banca.',
       perche: 'Sanzione piena 25% (art. 13 D.Lgs. 471/97 come modificato dal D.Lgs. 87/2024), dimezzata al 12,5% se versi entro 90 giorni e ridotta a 1/15 per ogni giorno di ritardo entro i primi 15: con 10 giorni 12,5% × 10/15 = 8,33%. Col ravvedimento entro 30 giorni se ne paga 1/10 (art. 13 c. 1 lett. a D.Lgs. 472/97): 0,833%. Interessi al tasso legale 2027, 3,40% annuo (DM MEF 14/12/2026), giorno per giorno. Sanzione e interessi sono costi; la sanzione non è deducibile.',
       prepara: function (h) { var c = ravv(h);
         this.vedi = ['Saldo IRAP ' + eu(c.R) + ' · sanzione ' + eu(c.R) + ' × 25% × ½ × 10/15 × 1/10 = ' + eu(c.s) + ' (codice 8907) · interessi ' + eu(c.R) + ' × 3,40% × 10/365 = ' + eu(c.it) + ' (codice 1993) · totale F24 ' + eu(c.R + c.s + c.it) + '.'];
         this.attesa = scrittura(c.righe) + '. ' + this.vedi[0];
         aggiorna(this, '2027-07-10', 'ravvedimento operoso saldo IRAP 2026 versato con 10 giorni di ritardo', 'F24-2027-07-10', c.righe.map(function (x) { return x.concat(['', {'35': 'si chiude il debito IRAP 2026.', '85.10': 'sanzione ridotta: costo non deducibile.', '60.20': 'interessi del ritardo.', '10': 'il pagamento esce dalla banca.'}[x[0]]]); }),
           function (hh) { return pn(hh, '2027-07-10', ravv(hh).righe); }, [['Data documento e di registrazione', '10/07/2027'], ['Riferimento', 'F24-2027-07-10']]); },
       diagnosi: diagPN('2027-07-10', function (h) { return ravv(h).righe; }, 'Sanzione e interessi vanno su conti di costo separati (85.10 e 60.20), non dentro l’imposta: così si vede quanto è costato il ritardo.'),
       fatto: function (h) { return pn(h, '2027-07-10', ravv(h).righe); }},
      {g: '18 · Il 2027 dell’ufficio amministrativo: settembre–dicembre', data: '20/09/2027', titolo: 'Usato Epsilon in liquidazione giudiziale: nota di variazione IVA, fondo e perdita su crediti', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Il Tribunale di Firenze apre la liquidazione giudiziale di Usato Epsilon (sentenza del 20/09/2027). Il credito di 1.830 è perso: recuperi l’IVA con la nota di variazione, usi il fondo svalutazione e il resto è perdita.',
       campi: [['Documento', 'Sentenza del Tribunale di Firenze del 20/09/2027: apertura della liquidazione giudiziale di Usato Epsilon Srl. Nota di variazione in diminuzione (TD04) del 20/09/2027 sulla fattura di noleggio: imponibile 1.500, IVA 330']],
       attesa: 'D 21 IVA a debito 330 + D 11.90 Fondo svalutazione + D 62 Perdite su crediti / A 11 Usato Epsilon 1.830.',
       perche: 'Dal 26/05/2021 la nota di variazione IVA si può emettere già dalla data di apertura della procedura concorsuale, senza aspettarne la fine (art. 26 c. 3-bis DPR 633/72, DL 73/2021; circ. AdE 20/E/2021), al più tardi entro la dichiarazione IVA dell’anno. Il curatore non la registra. L’imponibile si copre prima con il fondo svalutazione accantonato a dicembre (art. 106 TUIR); quello che il fondo non copre è perdita su crediti, deducibile dalla data della sentenza (art. 101 c. 5 TUIR).',
       prepara: function (h) { var c = perdita(h), self = this;
         self.vedi = ['Fondo svalutazione disponibile prima della sentenza: ' + eu(c.fondo) + ' € (quello che hai accantonato a dicembre 2026). Perdita su crediti: ' + eu(1500 - c.fondo) + ' €.'];
         self.attesa = scrittura(c.righe) + '. ' + self.vedi[0];
         var spieg = {'21': 'l’IVA a debito diminuisce: la recuperi con la nota di variazione.', '11.90': 'usi il fondo svalutazione accantonato prima.', '62': 'la parte non coperta dal fondo è una perdita.', '11': 'il credito verso Usato Epsilon si chiude.'};
         aggiorna(self, '2027-09-20', 'Usato Epsilon in liquidazione giudiziale: nota di variazione IVA e stralcio del credito', 'NV-2027-01', c.righe.map(function (x) { return [x[0], x[1], x[2], x[3] || '', spieg[x[0]]]; }),
           function (hh) { return pn(hh, '2027-09-20', perdita(hh).righe); }, [['Data documento e di registrazione', '20/09/2027'], ['Riferimento', 'NV-2027-01']]); },
       diagnosi: diagPN('2027-09-20', function (h) { return perdita(h).righe; }, 'Prima il fondo, poi la perdita: se metti tutto a perdita (62) il fondo resta in bilancio senza più nessun credito da coprire.'),
       fatto: function (h) { return pn(h, '2027-09-20', perdita(h).righe); }},
      {g: '18 · Il 2027 dell’ufficio amministrativo: settembre–dicembre', data: '05/10/2027', titolo: 'Anticipo di cassa al magazziniere per la trasferta', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Il magazziniere va due giorni alla fiera di Bologna con un cliente. Prima di partire gli dai 150 € in contanti dalla cassa.',
       campi: [['Documento', 'Ricevuta di anticipo trasferta del 05/10/2027 firmata dal dipendente: «ricevo 150,00 € in contanti per la trasferta Bologna 06–07/10/2027»']],
       attesa: 'D 09.40 Anticipi a dipendenti per trasferte 150 / A 10.50 Cassa contanti 150. Non è un costo: è un credito verso il dipendente finché non porta i giustificativi.',
       prepara: function () { var r = [['09.40', 'DARE', 150, '', 'credito verso il dipendente: deve giustificare la spesa.'], ['10.50', 'AVERE', 150, '', 'i contanti escono dalla cassa.']];
         aggiorna(this, '2027-10-05', 'anticipo di cassa trasferta Bologna 06-07/10 al magazziniere', 'ANT-2027-10', r, function (hh) { return pn(hh, '2027-10-05', r); }, [['Data documento e di registrazione', '05/10/2027'], ['Riferimento', 'ANT-2027-10']]); },
       diagnosi: diagPN('2027-10-05', function () { return [['09.40', 'DARE', 150], ['10.50', 'AVERE', 150]]; }, 'L’anticipo non va a costo: il costo nasce solo con la nota spese e i giustificativi. I soldi escono dalla cassa contanti (10.50), non dalla banca.'),
       fatto: function (h) { return pn(h, '2027-10-05', [['09.40', 'DARE', 150], ['10.50', 'AVERE', 150]]); }},
      {g: '18 · Il 2027 dell’ufficio amministrativo: settembre–dicembre', data: '08/10/2027', titolo: 'Nota spese del magazziniere: IVA sì e no, rappresentanza, carburante e differenza da restituire', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Al ritorno il magazziniere consegna la nota spese con i giustificativi: ha speso 246,50 €, 96,50 più dell’anticipo. Registri i costi uno per uno, chiudi l’anticipo e gli bonifichi la differenza.',
       campi: [['Documento', 'Nota spese NS-2027-10 del 08/10/2027 con 4 giustificativi: (1) treno Firenze–Bologna A/R 62,00, biglietto · (2) Hotel Fiera Bologna, fattura n. 812 intestata a Ferro & Transenne: 100 + IVA 10% 10 = 110,00, pagata con carta · (3) cena con il cliente Bau Alpen, fattura n. 77 del Ristorante Il Portico intestata alla società: 40 + IVA 10% 4 = 44,00 · (4) carburante per l’auto aziendale a uso promiscuo, fattura elettronica del distributore: 25 + IVA 22% 5,50 = 30,50, pagata con carta'], ['Totale', '246,50 · anticipo 150,00 · da restituire al dipendente 96,50']],
       attesa: 'D 54.40 Viaggi 162 + D 54.50 Rappresentanza 44 + D 54.30 Carburanti 28,30 + D 14 IVA 12,20 / A 09.40 150 + A 10 Banca 96,50.',
       perche: 'Treno: biglietto, niente IVA da detrarre. Hotel: fattura intestata alla società, IVA 10% detraibile. Cena con il cliente: è rappresentanza, l’IVA non si detrae mai (art. 19-bis1 lett. h DPR 633/72) e diventa costo. Carburante di un’auto a uso promiscuo: IVA detraibile al 40% (art. 19-bis1 lett. c), cioè 2,20; i 3,30 restanti vanno a costo. Il rimborso a piè di lista di una trasferta fuori comune non è reddito del dipendente (art. 51 c. 5 TUIR); dal 2025 vitto, alloggio e taxi devono essere pagati con mezzi tracciabili, il treno no.',
       prepara: function () { var r = [['54.40', 'DARE', 162, '', 'treno 62 + hotel 100: costi della trasferta.'], ['54.50', 'DARE', 44, '', 'cena con il cliente: rappresentanza, IVA compresa nel costo.'], ['54.30', 'DARE', 28.30, '', 'carburante 25 + 60% dell’IVA non detraibile (3,30).'], ['14', 'DARE', 12.20, '', 'IVA detraibile: hotel 10 + 40% del carburante 2,20.'], ['09.40', 'AVERE', 150, '', 'l’anticipo è giustificato: il credito si chiude.'], ['10', 'AVERE', 96.50, '', 'bonifico della differenza al dipendente.']];
         aggiorna(this, '2027-10-08', 'nota spese NS-2027-10 trasferta Bologna magazziniere e restituzione della differenza', 'NS-2027-10', r, function (hh) { return pn(hh, '2027-10-08', r); }, [['Data documento e di registrazione', '08/10/2027'], ['Riferimento', 'NS-2027-10']]); },
       diagnosi: diagPN('2027-10-08', function () { return [['54.40', 'DARE', 162], ['54.50', 'DARE', 44], ['54.30', 'DARE', 28.30], ['14', 'DARE', 12.20], ['09.40', 'AVERE', 150], ['10', 'AVERE', 96.50]]; }, 'Controlla l’IVA: detrai l’IVA dell’hotel (10) e il 40% di quella del carburante (2,20). Quella della cena di rappresentanza va a costo.'),
       fatto: function (h) { return pn(h, '2027-10-08', [['54.40', 'DARE', 162], ['54.50', 'DARE', 44], ['54.30', 'DARE', 28.30], ['14', 'DARE', 12.20], ['09.40', 'AVERE', 150], ['10', 'AVERE', 96.50]]); }},
      {g: '18 · Il 2027 dell’ufficio amministrativo: settembre–dicembre', data: '20/10/2027', titolo: 'Carta di credito aziendale: registra le spese dell’estratto di ottobre', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Arriva l’estratto della carta di credito dell’amministratore: due spese di ottobre, tutte con fattura intestata alla società. La banca le addebiterà il 15/11.',
       campi: [['Documento', 'Estratto conto carta aziendale **** 4417 del 20/10/2027: 12/10 Hotel Fiera Bologna, fattura n. 845, 2 notti per la fiera Saie: 180 + IVA 10% 18 = 198,00 · 16/10 Magazzino Utensili Online, fattura n. A-3391, dischi e guanti: 40 + IVA 22% 8,80 = 48,80 · totale 246,80, addebito in c/c il 15/11/2027']],
       attesa: 'D 54.40 180 + D 54.60 Materiali di consumo 40 + D 14 IVA 26,80 / A 38.20 Carta di credito aziendale 246,80.',
       perche: 'Con la carta di credito il pagamento non esce subito dalla banca: fino all’addebito il debito è verso l’emittente della carta (38.20). Il costo si registra alla data della spesa, con la sua fattura.',
       prepara: function () { var r = [['54.40', 'DARE', 180, '', 'hotel per la fiera.'], ['54.60', 'DARE', 40, '', 'materiali di consumo.'], ['14', 'DARE', 26.80, '', 'IVA delle due fatture (18 + 8,80).'], ['38.20', 'AVERE', 246.80, '', 'debito verso la carta fino all’addebito in banca.']];
         aggiorna(this, '2027-10-20', 'estratto carta aziendale 4417 ottobre 2027: hotel Fiera Bologna e materiali', 'CC-4417-2027-10', r, function (hh) { return pn(hh, '2027-10-20', r); }, [['Data documento e di registrazione', '20/10/2027'], ['Riferimento', 'CC-4417-2027-10']]); },
       diagnosi: diagPN('2027-10-20', function () { return [['54.40', 'DARE', 180], ['54.60', 'DARE', 40], ['14', 'DARE', 26.80], ['38.20', 'AVERE', 246.80]]; }, 'L’Avere non è la banca (10): i soldi usciranno solo il 15/11. Oggi il debito è verso la carta (38.20).'),
       fatto: function (h) { return pn(h, '2027-10-20', [['54.40', 'DARE', 180], ['54.60', 'DARE', 40], ['14', 'DARE', 26.80], ['38.20', 'AVERE', 246.80]]); }},
      {g: '18 · Il 2027 dell’ufficio amministrativo: settembre–dicembre', data: '15/11/2027', titolo: 'La banca addebita l’estratto della carta: riconcilia', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Il 15/11 in estratto conto bancario trovi l’addebito di 246,80: chiudi il debito verso la carta e controlli che il conto 38.20 torni a zero.',
       campi: [['Documento', 'Estratto conto bancario del 15/11/2027: «addebito saldo carta **** 4417 ottobre 2027 — 246,80»'], ['Controllo', 'dopo la scrittura il conto 38.20 deve essere a zero: ogni spesa dell’estratto della carta è stata registrata una volta sola']],
       attesa: 'D 38.20 246,80 / A 10 Banca 246,80. Saldo del conto 38.20: 0,00.',
       prepara: function () { var r = [['38.20', 'DARE', 246.80, '', 'il debito verso la carta si chiude.'], ['10', 'AVERE', 246.80, '', 'l’addebito in banca.']];
         aggiorna(this, '2027-11-15', 'addebito in conto dell’estratto carta 4417 di ottobre', 'CC-4417-2027-10', r, function (hh) { return pn(hh, '2027-11-15', r); }, [['Data documento e di registrazione', '15/11/2027'], ['Riferimento', 'CC-4417-2027-10']]); },
       diagnosi: function (h) { var s = saldoAl(h, '38.20'); return [[pn(h, '2027-11-15', [['38.20', 'DARE', 246.80], ['10', 'AVERE', 246.80]]), 'Addebito del 15/11/2027 (D 38.20 / A 10 246,80).'], [Math.abs(s) < 0.005, 'Saldo del conto 38.20: ' + eu(s) + ' (deve essere 0: se non lo è, una spesa dell’estratto manca o è registrata due volte).']]; },
       fatto: function (h) { return pn(h, '2027-11-15', [['38.20', 'DARE', 246.80], ['10', 'AVERE', 246.80]]) && Math.abs(saldoAl(h, '38.20')) < 0.005; }},
      {g: '18 · Il 2027 dell’ufficio amministrativo: settembre–dicembre', data: '30/11/2027', titolo: 'F24 del 30 novembre: secondo acconto IRES e acconto IRAP 2027', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Il 30/11 scade la seconda (o unica) rata degli acconti 2027 di IRES e IRAP.',
       campi: [['Documento', 'F24 telematico del 30/11/2027: 2002 seconda rata acconto IRES 2027 · 3813 acconto IRAP 2027 (seconda rata o unica soluzione)']],
       attesa: 'D 17.10 Erario c/acconti IRES + D 17.20 Erario c/acconti IRAP / A 10 Banca.',
       perche: 'Seconda rata IRES: l’altro 50% del 100% dell’IRES 2026. IRAP: se l’IRAP 2026 non supera 257,52 € l’acconto (100%) si versa tutto adesso in unica soluzione (codice 3813). Sono crediti verso l’Erario: a fine anno si scalano dalle imposte 2027.',
       prepara: function (h) { var r = f24novembre(h); this.attesa = r.length ? scrittura(r) + ' (codici 2002 e 3813).' : 'Nessun acconto: le imposte 2026 non superano 20,66 €.';
         aggiorna(this, '2027-11-30', 'F24 30/11/2027 secondo acconto IRES e acconto IRAP 2027', 'F24-2027-11-30', r.map(function (x) { return x.concat(['', {'17.10': 'acconto IRES: credito verso l’Erario.', '17.20': 'acconto IRAP: credito verso l’Erario.', '10': 'il pagamento esce dalla banca.'}[x[0]]]); }), function (hh) { return pn(hh, '2027-11-30', f24novembre(hh)); }, [['Data documento e di registrazione', '30/11/2027'], ['Riferimento', 'F24-2027-11-30']]); },
       diagnosi: diagPN('2027-11-30', function (h) { return f24novembre(h); }, 'Gli importi vengono dalle tue imposte 2026 (metodo storico): la seconda metà dell’IRES e tutta l’IRAP.'),
       fatto: function (h) { var r = f24novembre(h); return r.length > 0 && pn(h, '2027-11-30', r); }},
      {g: '18 · Il 2027 dell’ufficio amministrativo: settembre–dicembre', data: '16/12/2027', titolo: 'TFR: come funziona il fondo e perché il 16 dicembre non c’è acconto dell’imposta sostitutiva', dove: {ep: Ffi + 'mastro'}, percorso: 'FI → Contabilità → Mastro → conti 82 e 31',
       grande: 'Il TFR lo calcolano le paghe a ogni cedolino. Leggi nel mastro che cosa è già registrato; il 31/12 farai la rivalutazione e a febbraio verserai l’imposta sostitutiva.',
       campi: [['Conto 82 Trattamento di fine rapporto', 'quota di ogni mese: retribuzione ÷ 13,5 (art. 2120 c.c.), registrata con ogni cedolino'], ['Conto 31 Fondo TFR', 'la quota meno lo 0,50% che va all’INPS (D 82 / A 31 + A 28)'], ['Rivalutazione al 31/12', 'il fondo dell’anno prima cresce dell’1,5% fisso + 75% dell’aumento dei prezzi ISTAT (FOI) da dicembre a dicembre'], ['Imposta sostitutiva 17%', 'sulla rivalutazione; è del dipendente e si toglie dal fondo. Acconto il 16/12 (codice 1712: 90% della rivalutazione dell’anno prima, metodo storico), saldo il 16/02 (codice 1713)']],
       attesa: 'Nessuna scrittura oggi. Il fondo è nato a dicembre 2026: nel 2026 non c’era niente da rivalutare, quindi l’acconto del 16/12/2027 col metodo storico è zero (i sostituti d’imposta che nell’anno prima non avevano fondo non versano acconto). Tutta l’imposta del 2027 si verserà a saldo il 16/02/2028.',
       prepara: function (h) { this.vedi = ['Fondo TFR al 31/12/2026 nel tuo lavoro: ' + eu(tfr(h).F) + ' €. Su questo importo si calcola la rivalutazione del 2027.']; },
       nota: 'Spunta a mano dopo aver letto i conti 82 e 31 nel mastro. Le quote mensili da febbraio a dicembre 2027 non sono nel caso: il percorso registra le paghe solo fino a gennaio.'},
      {g: '18 · Il 2027 dell’ufficio amministrativo: settembre–dicembre', data: '27/12/2027', titolo: 'Acconto IVA di dicembre 2027: scegli il metodo e scopri perché non si versa', dove: {ep: 'erp_chiusura.iva'}, percorso: 'FI → IVA, imposte, chiusura → Liquidazione IVA',
       grande: 'Entro il 27 dicembre chi liquida l’IVA ogni mese versa l’acconto dell’ultimo mese. Leggi le liquidazioni e scegli il metodo.',
       campi: [['Metodo storico', '88% di quanto versato per dicembre dell’anno prima (codice 6013 per i mensili, 6035 per i trimestrali)'], ['Metodo previsionale', '88% dell’IVA che prevedi di versare per dicembre'], ['Metodo analitico', '100% dell’IVA delle operazioni dal 1° al 20 dicembre'], ['Il nostro dicembre 2026', 'liquidazione a CREDITO (vedi la riga 2026-12): con il metodo storico la base è zero']],
       attesa: 'Nessun versamento: nel 2026 Ferro & Transenne era esonerata perché ha iniziato l’attività nel corso dell’anno; nel 2027 lo è perché l’ultima liquidazione del 2026 era a credito. Se ci fosse da versare: F24 con il codice 6013; l’acconto pagato dalla banca va sul conto Erario c/IVA e a fine dicembre si scala dal debito della liquidazione.',
       nota: 'Spunta a mano dopo aver letto la liquidazione di dicembre 2026. Il termine del 27/12 slitta al primo giorno lavorativo se cade di sabato o domenica (nel 2026 è stato lunedì 28/12).'},
      {g: '18 · Il 2027 dell’ufficio amministrativo: settembre–dicembre', data: '31/12/2027', titolo: 'TFR al 31 dicembre: rivalutazione del fondo e imposta sostitutiva del 17%', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'A fine anno il fondo TFR al 31/12/2026 si rivaluta. L’imposta sostitutiva del 17% è dei dipendenti: la trattieni dal fondo e la devi all’Erario.',
       campi: [['Documento', 'Prospetto TFR al 31/12/2027 dello studio paghe: fondo al 31/12/2026 × coefficiente di rivalutazione 2,311148% (ultimo coefficiente ufficiale ISTAT disponibile, dicembre 2025: quello di dicembre 2027 esce a gennaio 2028) · imposta sostitutiva 17%']],
       attesa: 'D 82 TFR (rivalutazione) / A 31 Fondo TFR (rivalutazione netta) + A 29.20 Erario c/imposta sostitutiva TFR.',
       perche: 'La rivalutazione (art. 2120 c. 4 c.c.) è un costo del personale come la quota dell’anno. L’imposta sostitutiva del 17% (D.Lgs. 47/2000) la paga il dipendente: la società la trattiene dal fondo (che quindi cresce solo della rivalutazione netta) e la versa come sostituto d’imposta.',
       prepara: function (h) { var c = tfr(h);
         this.vedi = ['Fondo al 31/12/2026 ' + eu(c.F) + ' × 2,311148% = rivalutazione ' + eu(c.riv) + ' · imposta sostitutiva 17% = ' + eu(c.imp) + ' · al fondo ' + eu(c.riv - c.imp) + '.'];
         this.attesa = scrittura(c.righe) + '. ' + this.vedi[0];
         aggiorna(this, '2027-12-31', 'rivalutazione TFR 2027 e imposta sostitutiva 17%', 'TFR-RIV-2027', c.righe.map(function (x) { return x.concat(['', {'82': 'rivalutazione: costo del personale.', '31': 'il fondo cresce della rivalutazione meno l’imposta.', '29.20': 'imposta trattenuta, da versare entro il 16/02/2028.'}[x[0]]]); }),
           function (hh) { return pn(hh, '2027-12-31', tfr(hh).righe); }, [['Data documento e di registrazione', '31/12/2027'], ['Riferimento', 'TFR-RIV-2027']]); },
       diagnosi: diagPN('2027-12-31', function (h) { return tfr(h).righe; }, 'L’imposta non è un costo della società: si toglie dal fondo (Avere 31 più basso) e diventa debito verso l’Erario (29.20).'),
       fatto: function (h) { var c = tfr(h); return c.riv > 0 && pn(h, '2027-12-31', c.righe); }},
      {g: '18 · Il 2027 dell’ufficio amministrativo: settembre–dicembre', data: '31/12/2027', titolo: 'Accantona il fondo garanzia sulle transenne vendute nel 2027', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Sulle transenne vendute nel 2027 dai una garanzia di 24 mesi. L’esperienza dice che le riparazioni costano circa il 2% del venduto: lo stanzi adesso, nell’anno delle vendite.',
       campi: [['Documento', 'Prospetto di calcolo del 31/12/2027 approvato dall’amministratore: 2% dei ricavi 2027 di vendita delle transenne (conto 40)']],
       attesa: 'D 89.20 Accantonamento garanzia prodotti / A 39.50 Fondo garanzia prodotti.',
       perche: 'Il costo delle riparazioni future nasce con la vendita: per la competenza va nell’anno delle vendite, stimato (fondo oneri, OIC 31, voce B13 del conto economico). Per il fisco l’accantonamento non è deducibile (art. 107 c. 4 TUIR): si riprende in aumento e si dedurrà quando la riparazione sarà sostenuta (imposte anticipate).',
       prepara: function (h) { var g = garanzia(h), r = [['89.20', 'DARE', g.quota, '', 'costo stimato delle riparazioni future.'], ['39.50', 'AVERE', g.quota, '', 'fondo oneri: passività stimata.']];
         this.vedi = ['Ricavi di vendita transenne 2027 (conto 40) nel tuo lavoro: ' + eu(g.ricavi) + ' € × 2% = ' + eu(g.quota) + ' €.']; this.attesa = scrittura(r) + '. ' + this.vedi[0];
         aggiorna(this, '2027-12-31', 'accantonamento fondo garanzia prodotti 2% sulle vendite 2027', 'GAR-2027', r, function (hh) { var q = garanzia(hh).quota; return pn(hh, '2027-12-31', [['89.20', 'DARE', q], ['39.50', 'AVERE', q]]); }, [['Data documento e di registrazione', '31/12/2027'], ['Riferimento', 'GAR-2027']]); },
       diagnosi: diagPN('2027-12-31', function (h) { var q = garanzia(h).quota; return [['89.20', 'DARE', q], ['39.50', 'AVERE', q]]; }, 'La base è il venduto 2027 del conto 40, non tutto il fatturato (i noleggi del conto 44 non hanno garanzia).'),
       fatto: function (h) { var q = garanzia(h).quota; return q > 0 && pn(h, '2027-12-31', [['89.20', 'DARE', q], ['39.50', 'AVERE', q]]); }},
      // ════ 19 · febbraio 2028 ════
      {g: '19 · Il 2027 dell’ufficio amministrativo: febbraio 2028 e consegna', data: '15/02/2028', titolo: 'Riparazione in garanzia: la paghi con il fondo', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Bau Alpen segnala due transenne con una saldatura ceduta: l’Officina Meccanica Tosi le ripara in garanzia e ti fattura il lavoro.',
       campi: [['Documento', 'Fattura n. 27/2028 del 15/02/2028 di Officina Meccanica Tosi Snc: «riparazione in garanzia di 2 transenne TR-STD, risaldatura piedi» 80 + IVA 22% 17,60 = 97,60']],
       attesa: 'D 39.50 Fondo garanzia prodotti 80 + D 14 IVA 17,60 / A 20 Officina Tosi 97,60. Nessun costo nel 2028: era già stato stanziato nel 2027.',
       perche: 'La riparazione era prevista: si usa il fondo invece di un nuovo costo. Se il fondo non bastasse, la differenza sarebbe costo del 2028; se avanzasse a garanzia scaduta, si rilascerebbe tra gli altri ricavi.',
       prepara: function () { var r = [['39.50', 'DARE', 80, '', 'usi il fondo stanziato nel 2027.'], ['14', 'DARE', 17.60, '', 'l’IVA della fattura dell’officina è detraibile.'], ['20', 'AVERE', 97.60, 'F498', 'debito verso l’officina.']];
         aggiorna(this, '2028-02-15', 'riparazione in garanzia 2 transenne Bau Alpen - fattura 27/2028 Officina Tosi', '27/2028', r, function (hh) { return pn(hh, '2028-02-15', r); }, [['Data documento e di registrazione', '15/02/2028'], ['Riferimento', '27/2028']]); },
       diagnosi: diagPN('2028-02-15', function () { return [['39.50', 'DARE', 80], ['14', 'DARE', 17.60], ['20', 'AVERE', 97.60, 'F498']]; }, 'In Dare va il fondo (39.50), non un costo di manutenzione: la spesa era già stata messa a costo nel 2027. Sulla riga 20 scegli il fornitore F498.'),
       fatto: function (h) { return pn(h, '2028-02-15', [['39.50', 'DARE', 80], ['14', 'DARE', 17.60], ['20', 'AVERE', 97.60, 'F498']]); }},
      {g: '19 · Il 2027 dell’ufficio amministrativo: febbraio 2028 e consegna', data: '16/02/2028', titolo: 'F24 del 16 febbraio: saldo dell’imposta sostitutiva sul TFR', contabile: true, dove: {ep: Ffi + 'prima_nota'}, percorso: 'FI → Contabilità → Prima nota libera (F0718 / FB50)',
       grande: 'Entro il 16/02/2028 versi il saldo dell’imposta sostitutiva 2027 (qui tutta, perché l’acconto di dicembre era zero).',
       campi: [['Documento', 'F24 del 16/02/2028, sezione Erario: 1713 saldo imposta sostitutiva sulla rivalutazione del TFR, anno 2027']],
       attesa: 'D 29.20 / A 10 Banca: il debito verso l’Erario per l’imposta sostitutiva si chiude.',
       prepara: function (h) { var c = tfr(h), r = [['29.20', 'DARE', c.imp, '', 'si chiude il debito per l’imposta sostitutiva.'], ['10', 'AVERE', c.imp, '', 'il pagamento esce dalla banca.']];
         this.attesa = scrittura(r) + ' (codice 1713).';
         aggiorna(this, '2028-02-16', 'F24 16/02/2028 saldo imposta sostitutiva TFR 2027 (1713)', 'F24-2028-02-16', r, function (hh) { var q = tfr(hh).imp; return pn(hh, '2028-02-16', [['29.20', 'DARE', q], ['10', 'AVERE', q]]); }, [['Data documento e di registrazione', '16/02/2028'], ['Riferimento', 'F24-2028-02-16']]); },
       diagnosi: diagPN('2028-02-16', function (h) { var q = tfr(h).imp; return [['29.20', 'DARE', q], ['10', 'AVERE', q]]; }, 'L’importo è l’imposta trattenuta il 31/12/2027 sul conto 29.20.'),
       fatto: function (h) { var q = tfr(h).imp; return q > 0 && pn(h, '2028-02-16', [['29.20', 'DARE', q], ['10', 'AVERE', q]]); }},
      {g: '19 · Il 2027 dell’ufficio amministrativo: febbraio 2028 e consegna', titolo: 'Consegna al docente il 2027 dell’ufficio amministrativo', dove: {ep: 'allievo.consegna'}, percorso: 'La mia area → Consegna il lavoro',
       campi: [['Lavoro', 'Sistema integrato'], ['Esercizio', 'Dicembre: dalla costituzione alla riapertura'], ['Nota', 'Spiega la differenza tra versamento in conto capitale e finanziamento soci, perché l’insoluto della Ri.Ba. non chiude il credito e perché l’acconto delle imposte è un credito e non un costo']],
       nota: 'Il bilancio 2026 consegnato prima resta identico: queste operazioni sono tutte del 2027 e del 2028.'}
    ];
    nuovi.forEach(function (p) { Object.keys(base).forEach(function (k) { p[k] = base[k]; }); passi.push(p); });
  })();
  window.MSA_ESERCIZIO = {annuncio:'😈 🚧 <b>UNDER CONSTRUCTION: STIAMO LAVORANDO PER VOI</b> (abbiamo appena introdotto argomenti nuovi: amministratore e scontrini, servizi con l’estero e ORA anche le merci vendute in Germania e negli USA con il magazzino). Se il tutor ti riporta indietro su un passo 🆕 è per la tua preparazione, non per un errore… muahahah 😈',codice:'dicembre-wms',titolo:'Dicembre: dalla costituzione alla riapertura',versione:'erp-ft',pannelloAutomatico:true,verificaRagioneria:true,passi:passi};
})();
