/* Esercitazione ragioneria: WMS attivo PRIMA di acquisti, produzione e vendite.
   Date e numeri appartengono all'azienda didattica; non è una migrazione del classico. */
(function () {
  'use strict';
  // guida punto per punto del passo «ordina il ferro» + conferma d'ordine del fornitore (vedi pannello.js: p.punti)
  function PME(data, qta, prezzo, trova) {
    var ord = function (h) { try { return trova(h); } catch (e) { return null; } }, conf = function (h) { var o = ord(h); return !!o && !!o.conferma && o.conferma.stato !== 'revocata'; }, esiste = function (h) { return !!ord(h); };
    var c = function (sel, nome, valore, serve, x) { return Object.assign({t: 'campo', sel: sel, nome: nome, valore: valore, serve: serve, fatto: esiste}, x || {}); };
    return [
      {t: 'scelta', sel: '#me-fornitore', nome: 'Fornitore', valore: 'F100', serve: 'F100 Acciaierie Umbre è il fornitore del ferro: l’ordine è un impegno verso di lui.', fatto: esiste, controlla: true},
      {t: 'scelta', sel: '#me-materiale', nome: 'Materiale', valore: 'FERRO', serve: 'Cosa stai comprando: il ferro è la materia prima di transenne e kit.', fatto: esiste, controlla: true},
      c('#me-qta', 'Quantità', String(qta), 'Quanti kg ordini. È una quantità d’ordine: la merce non è ancora arrivata e non scrivi nulla in contabilità.'),
      c('#me-prezzo', 'Prezzo netto €/unità', prezzo, 'Il prezzo pattuito al kg. Il ferro ha controllo prezzo standard: la differenza col prezzo standard andrà al conto 63, non al magazzino.'),
      c('#me-data', 'Data', data, 'La data dell’ordine: serve alla competenza e per stabilire gli eventi successivi (consegna, fattura).'),
      {t: 'pulsante', sel: '[data-prefisso="me"] [data-azione="me"]', nome: 'Salva ordine', serve: 'Crea l’ordine d’acquisto e gli dà il numero 4500000001.', fatto: esiste},
      {t: 'scelta', sel: '#cf-ordine', nome: 'Ordine inviato', valore: '4500000001', serve: 'Ora simula la risposta del fornitore: scegli l’ordine di cui ti è tornata la conferma.', fatto: conf},
      {t: 'campo', sel: '#cf-rif', nome: 'Riferimento della conferma', valore: 'CONF-001', serve: 'Il numero (o la data) del documento con cui il fornitore ti conferma che accetta ordine, prezzo e quantità.', fatto: conf},
      {t: 'pulsante', sel: '[data-prefisso="cf"] [data-azione="cf"]', nome: 'Registra la conferma tornata', serve: 'Da questo momento l’ordine non è più «⏳ in attesa»: il fornitore lo ha accettato. Se prezzo o quantità confermati fossero diversi, il programma te lo segnalerebbe prima che arrivi la merce.', fatto: conf, finale: true}
    ];
  }

  var D='erp_dati.', M='erp_magazzino.', A='erp_acquisti.', P='erp_produzione.', C='erp_costi.', V='erp_vendite.', X='erp_spedizione.', T='erp_tesoreria.', F='erp_fi.', K='erp_cespiti.', H='erp_chiusura.';
  var acquisto = function(h) { return (h.S.acquisti || []).find(function(o){return o.data==='2027-02-04' && o.materiale==='FERRO' && o.qta===3000;}); };
  var produzione = function(h) { return (h.S.produzione || []).find(function(o){return o.data==='2027-02-07' && o.materiale==='TR-STD' && o.qta===100;}); };
  var ordine = function(h) { return (h.S.ordini || []).find(function(o){return o.rif==='RAG-WMS-550' && o.qta===550;}); };
  var consegna = function(h) { var o=ordine(h); return o && (h.S.consegne || []).find(function(c){return c.ordine===o.numero && c.wm;}); };
  var compiti = function(h,tipo,rif) { return ((h.S.wm || {}).compiti || []).filter(function(t){return t.tipo===tipo && (!rif || t.rif===rif);}); };
  var fatti = function(ts,n) { return ts.length>=n && ts.every(function(t){return t.stato==='confermato' && Math.abs(t.qtaEff-t.qta)<1e-6;}); };
  var co = function(h) { var m=(h.S.costing || {}).cpm; return m && m.versione==='cpm-centri-v1' ? m : null; };
  var evento = function(h,tipo) { var p=produzione(h); return !!p && p.eventi.some(function(e){return e.tipo===tipo && !e.stornato;}); };
  var saldo = function(h,c,alla) { return Math.round((h.S.registrazioni || []).reduce(function(s,r){if(alla && r.data>alla)return s;return s+(r.righe || []).filter(function(x){return x.conto===c;}).reduce(function(t,x){return t+(x.dareAvere==='DARE'?x.importo:-x.importo);},0);},0)*100)/100; };
  var cesp = function(h,d) { return (h.S.cespiti || []).find(function(c){return String(c.descrizione||"").trim().toLowerCase()===String(d).toLowerCase() && c.acquisto==='2027-05-03';}); };
  var serv = function(h,c) { return (h.S.fattureServizi || []).find(function(f){return f.cliente===c && f.data==='2027-05-10';}); };
  var riba = function(h) { var f=serv(h,'C200');return !!f && ((h.S.tes || {}).riba || []).find(function(x){return x.fattura===f.numero;}); };
  var fact = function(h) { var f=serv(h,'C100');return !!f && ((h.S.tes || {}).factoring || []).find(function(x){return x.fattura===f.numero;}); };
  var liq = function(h,p) { return ((h.S.chiusura || {}).iva || []).find(function(x){return x.periodo===p;}); };
  var quadratura = function(h) { var w=h.S.wm;if(!w || !w.attivo)return false;return Object.keys(h.S.materiali || {}).every(function(m){var q=(w.quant || []).filter(function(x){return x.mat===m;}).reduce(function(t,x){return t+x.qta;},0);return Math.abs(q-(h.S.giacenze[m] || 0))<1e-6;}); };
  var rf = 'Per OGNI compito aperto: imposta la data di lavoro; copia nel campo 1 l’origine mostrata, nel 2 l’UdC mostrata (oppure il codice materiale), lascia la quantità intera, copia nel 4 la destinazione proposta e premi «Conferma il compito». Ripeti fino a coda vuota. Le destinazioni e le UdC vanno lette dalla schermata, non inventate. Senza lettore fisico si digitano gli stessi codici.';
  var passi = [
    {g:'0 · Preparazione sicura',titolo:'Prima di cominciare: scegli il lavoro giusto',dove:{ep:D+'avvio'},percorso:'Launchpad → Avvio e dati di base → Avvio del sistema',
     campi:[['Ambiente','Sistema integrato, esercizio «Ragioneria con WMS»'],['Condizione iniziale','Account di prova senza documenti: NON usare una situazione di fine gennaio/febbraio già caricata'],['Durata orientativa','4–5 ore; chiusura costi e banca come seconda parte']],
     nota:'Se c’è già lavoro: scarica il backup JSON e chiedi al docente un account di esercitazione separato. Non premere «Azzera» e non caricare situazioni pronte su un lavoro da conservare. Il percorso integrato gennaio–dicembre resta selezionabile dal launchpad, ma condivide gli stessi dati: cambiare guida NON crea un nuovo ambiente. Prima parte (gennaio–aprile): magazzino, costi, vendita e banca. Seconda parte (maggio–dicembre, dal capitolo 10): cespiti, fatture di servizi, Ri.Ba., factoring, liquidazioni IVA, IRES, chiusura dei conti e riapertura al 1° gennaio 2028.'},
    {g:'1 · Apertura e WMS',data:'02/01/2027',titolo:'Avvia l’azienda didattica',contabile:true,dove:{ep:D+'avvio'},percorso:'Avvio e dati di base → Avvio del sistema',campi:[['Data di avvio','02/01/2027']],
     attesa:'D 10 Banca 50.000 + D 13 Prodotti finiti 31.785 / A 30 Capitale 81.785. Scorte: 500 TR-STD, 200 TR-ALTA, 300 TR-PED; ferro zero. Questa è un’apertura di saldi, non un nuovo versamento di capitale.',
     fatto:function(h){return h.S.avviato==='2027-01-02';}},
    {g:'1 · Apertura e WMS',data:'02/01/2027',titolo:'Attiva subito il magazzino W100',dove:{ep:M+'struttura'},percorso:'WMS → Struttura e attivazione',campi:[['Data di attivazione','02/01/2027']],
     attesa:'41 ubicazioni e 20 pallet iniziali da 50 pezzi. IM = WMS per ogni materiale. Nessuna nuova scrittura: si attribuisce una posizione fisica alle scorte già contabilizzate.',
     nota:'Da questo momento NON si salta il WMS: ricevimento, staging produttivo e prelievo cliente devono passare dai compiti.',fatto:function(h){return (h.S.wm || {}).attivo==='2027-01-02';}},
    {g:'1 · Apertura e WMS',titolo:'Leggi la mappa e la quadratura iniziale',dove:{ep:M+'monitor'},percorso:'WMS → Monitor e quadratura IM–WMS',campi:[['Controllo','Per ogni materiale quantità IM uguale al totale WMS; zona differenze vuota']],
     nota:'La mappa si apre da WMS → Mappa delle ubicazioni. Spunta manualmente solo dopo aver letto entrambi i prospetti.'},
    {g:'2 · Costo standard',data:'03/02/2027',titolo:'Passo 1 del ciclo CO: apri il piano 2027 e leggi le anagrafiche',dove:{ep:'erp_controllo.centri'},percorso:'CO → Controllo di gestione → 1 · Centri, attività e classi di costo',
     campi:[['Leggi prima','Il riquadro «Passo 1 · Apri il piano CO»: che cosa crea (centri con i codici delle paghe, tipo attività ORE, ciclo TR-STD) e che cosa NON fa (nessuna scrittura FI, nessun ordine; le 500 transenne in magazzino non cambiano)'],['Per confermare scrivi ATTIVA','ATTIVA'],['Pulsante','Apri il piano CO'],
       ['Poi leggi','Gerarchia H-FT: 4100 Magazzino e 4200 Produzione (centri di servizio), 4210 Taglio, 4220 Piegatura, 4230 Saldatura (reparti), 4300 Amministrazione · attività ORE-TAG/ORE-PIE/ORE-SAL · tabella OKB9'],
       ['Barra in alto','Il ciclo: 1 anagrafiche → 2 KP06 → 3 KP26 → 4 ribaltamento → 5 KSPI → 6 CK11N/CK24 → 7 consuntivo. Il pallino giallo è la prossima cosa da fare']],
     attesa:'Piano CO 2027 aperto (versione 0). Nessuna scrittura. È lo stesso ciclo dell’esercizio di dicembre: il costo standard nasce dal piano dei centri, non da una tariffa scritta a mano.',
     fatto:function(h){return !!co(h) && co(h).anno===2027;}},
    {g:'2 · Costo standard',data:'03/02/2027',titolo:'KP06: pianifica i costi annui dei centri (versione 0)',dove:{ep:'erp_controllo.kp06'},percorso:'CO → Controllo di gestione → 2 · Pianificazione costi per centro',
     campi:[['Versione','0 · Piano/consuntivo (operativa)'],['Centri 4210 Taglio, 4220 Piegatura, 4230 Saldatura','Uno alla volta: 80 Salari e stipendi 36000; le altre classi 0 → Salva il piano del centro'],
       ['Centro 4200 Produzione','86 Fitti passivi 12000 · 54 Consulenze e servizi (energia e manutenzioni) 6000; le altre classi 0 → Salva il piano del centro'],['Centri 4100 e 4300','Lasciali a 0'],['Controlla la tabella','4210, 4220, 4230 36.000 ciascuno; 4200 18.000; totale 126.000']],
     attesa:'Piano annuo 126.000 € = 108.000 di personale dei reparti + 18.000 di costi comuni di stabilimento. Nessuna scrittura contabile.',nota:'Ogni centro si salva da solo: scegli il centro in alto, scrivi gli importi annui, premi «Salva il piano del centro».',
     fatto:function(h){var m=co(h);return !!m && ['Taglio','Piegatura','Saldatura'].every(function(k){return Math.abs(m.centri[k].personale-36000)<1e-6;}) && Math.abs(((m.piano['0']['4200'] || {})['86'] || 0)-12000)<1e-6 && Math.abs(((m.piano['0']['4200'] || {})['54'] || 0)-6000)<1e-6 && Math.abs(m.generale.produttivi-18000)<1e-6;}},
    {g:'2 · Costo standard',data:'03/02/2027',titolo:'KP26, LTP e KSU1: ore dei reparti, volume annuo e ribaltamento',dove:{ep:'erp_controllo.kp26'},percorso:'CO → Controllo di gestione → 3 · Pianificazione attività e volumi; poi 4 · Ribaltamento dei costi comuni',
     campi:[['KP26 · ore dei reparti','4210, 4220, 4230: capacità 1500 e ore pianificate 1500 ciascuno → Salva le attività pianificate'],['LTP · volumi annui','TR-STD 1200; gli altri prodotti 0 → Salva i volumi'],['KSU1 · regola del ciclo','Ore pianificate dei centri ricevitori → Salva il ciclo'],['Leggi il ribaltamento','18.000 × 1.500 / 4.500 = 6.000 a ciascun reparto']],
     attesa:'Ogni reparto: 36.000 + 6.000 ribaltati = 42.000 € su 1.500 ore. Solo CO: nessuna scrittura.',
     fatto:function(h){var f=(co(h) || {}).fatti || {};return !!(f.kp26 && f.ltp && f.ksu);}},
    {g:'2 · Costo standard',data:'03/02/2027',titolo:'Scheda di calcolo: sovraccosti 5% e 10%, lotto da 100',dove:{ep:C+'scheda'},percorso:'CO → Distinta, ciclo e scheda di calcolo → Scheda di calcolo ZFT01',campi:[['Sovraccosto materiale %','5'],['Sovraccosto di produzione %','10'],['Tariffa unica €/h','28 (vale solo senza piano CO: con il piano CO contano le tariffe KSPI dei reparti)'],['Lotto di calcolo pz','100'],['Pulsante','Salva la scheda']],
     attesa:'Nessuna scrittura. I sovraccosti della scheda (costing sheet) si aggiungono alle tariffe dei reparti: 5% sul materiale, 10% su lavorazione e attrezzaggio.',
     fatto:function(h){var s=(h.S.costing || {}).scheda || {};return s.confermata && s.lotto===100 && s.sovrMat===5 && s.sovrProd===10;}},
    {g:'2 · Costo standard',data:'03/02/2027',titolo:'Distinta e ciclo della transenna: 8 kg, tre fasi e 3 ore di attrezzaggio',dove:{ep:C+'scheda'},percorso:'CO → Distinta, ciclo e scheda di calcolo → Distinta e ciclo standard',
     campi:[['Prodotto da modificare','TR-STD'],['Componente / quantità per pezzo','FERRO / 8'],['Taglio h/pz','0,25'],['Piegatura h/pz','0,20'],['Saldatura h/pz','0,40'],['Setup h/lotto','3'],['Centro del setup','Taglio'],['Pulsante','Salva distinta/ciclo versionati']],
     attesa:'Per 100 TR-STD: 800 kg, 85 ore di lavorazione (25 + 20 + 40) e 3 ore di attrezzaggio sul Taglio. Le tre fasi stanno nello stesso ordine: NON sono tre ordini di semilavorati.',
     fatto:function(h){var m=co(h),x=m && m.standard['TR-STD'];return !!x && x.attrezzaggio===3 && x.componente.q===8 && Math.abs(x.ore.Taglio-.25)<1e-9 && Math.abs(x.ore.Piegatura-.2)<1e-9 && Math.abs(x.ore.Saldatura-.4)<1e-9;}},
    {g:'2 · Costo standard',data:'03/02/2027',titolo:'KSPI: calcola le tariffe orarie dei reparti',dove:{ep:'erp_controllo.kspi'},percorso:'CO → Controllo di gestione → 5 · Calcolo delle tariffe',campi:[['Data di esecuzione','03/02/2027'],['Pulsante','Esegui il calcolo delle tariffe'],['Leggi','4210, 4220, 4230: 42.000 € / 1.500 h = 28 €/h']],
     attesa:'Tariffe di piano 28 €/h per ORE-TAG, ORE-PIE, ORE-SAL. Senza KSPI il CK11N si ferma.',nota:'Ogni nuova revisione del piano (anche una distinta salvata di nuovo) richiede di rieseguire KSPI.',
     fatto:function(h){var m=co(h);return !!m && !!m.kspi && m.kspi.revisione===m.revisione && ['Taglio','Piegatura','Saldatura'].every(function(k){return Math.abs(m.kspi.tariffe[k]-28)<1e-6;});}},
    {g:'2 · Costo standard',data:'03/02/2027',titolo:'CK11N: calcola solo TR-STD',dove:{ep:C+'calcolo'},percorso:'CO → Calcolo del costo standard',campi:[['Materiale','TR-STD'],['Data di calcolo','03/02/2027']],
     attesa:'Ferro 760 + sovraccosto materiale 38 + attività 2.464 (Taglio 25 h + attrezzaggio 3 h + Piegatura 20 h + Saldatura 40 h, tutte a 28 €/h dal KSPI) + sovraccosto produzione 246,40 = 3.508,40 / 100. Standard arrotondato 35,08 €/pz.',
     fatto:function(h){var s=((h.S.costing || {}).stime || {})['TR-STD'];return !!s && s.data==='2027-02-03' && s.lotto===100;}},
    {g:'2 · Costo standard',data:'03/02/2027',titolo:'CK24: prima marca, poi rilascia',contabile:true,dove:{ep:C+'calcolo'},percorso:'CO → Calcolo del costo standard → Marca / Rilascia',campi:[['1','Marca tutte le stime calcolate (deve esserci solo TR-STD)'],['2','Rilascia con data 03/02/2027']],
     attesa:'500 pezzi iniziali × (35,08 − 31,40) = rivalutazione 1.840: D 13 / A 64. Quantità e ubicazioni non cambiano.',
     nota:'È febbraio perché il programma non consente un nuovo standard dopo movimenti dello stesso mese: l’apertura è a gennaio. Non cambiare le date per aggirare il controllo.',
     fatto:function(h){return ((h.S.costing || {}).rilasci || []).some(function(r){return r.materiale==='TR-STD' && r.data==='2027-02-03';});}},
    {g:'3 · Acquisto e ricevimento',data:'04/02/2027',titolo:'ME21N: compra 3.000 kg di ferro',dove:{ep:A+'ordini'},percorso:'MM → Ordini d’acquisto e rilascio',campi:[['Fornitore','F100 Acciaierie Umbre'],['Materiale','FERRO'],['Quantità','3000'],['Prezzo unitario','1,00'],['Data','04/02/2027']],attesa:'Ordine 4500000001 per 3.000 euro. Nessuna scrittura e nessuna merce a scaffale. Poi, nella stessa pagina, riquadro «Conferma d’ordine del fornitore»: il fornitore deve rispedirti la sua conferma. Scegli l’ordine, scrivi il riferimento (es. CONF-001) e premi «Registra la conferma tornata»: finché non torna, l’ordine resta «⏳ in attesa». Non cambia la contabilità, ma ti dice che il fornitore ha accettato prezzo e quantità.',punti:PME('2027-02-04',3000,'1,00',function(h){return acquisto(h);}),fatto:function(h){return !!acquisto(h);}},
    {g:'3 · Acquisto e ricevimento',data:'05/02/2027',titolo:'MIGO 101: ricevi il ferro in GR-ZONE',contabile:true,dove:{ep:A+'entrate'},percorso:'MM → Entrata merci (anche accessibile da WMS)',campi:[['Ordine','4500000001'],['Quantità','vuoto = tutto il residuo'],['Danni / quantità bloccata','0; lascia gli altri parametri predefiniti'],['Data','05/02/2027']],
     attesa:'D 12 Ferro 2.850 + D 63 Differenza prezzo 150 / A 22 WE/RE 3.000. In WMS: 3 fasci da 1.000 kg in GR-ZONE e 3 compiti PUTAWAY. Il ferro non è ancora nella catasta.',fatto:function(h){var o=acquisto(h);return !!o && o.entrato===3000 && compiti(h,'PUTAWAY').filter(function(t){return t.mat==='FERRO';}).length===3;}},
    {g:'3 · Acquisto e ricevimento',data:'05/02/2027',titolo:'RF: metti a dimora i 3 fasci di ferro',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','05/02/2027'],['Risorsa','MAG01 Marco'],['Compiti','Tutti e 3 i PUTAWAY del ferro']],attesa:'Ferro in catasta: F-01 ospita due fasci, F-02 uno. GR-ZONE vuota. Giacenza 3.000 kg invariata, nessuna seconda scrittura.',nota:rf,
     fatto:function(h){return fatti(compiti(h,'PUTAWAY').filter(function(t){return t.mat==='FERRO';}),3);}},
    {g:'3 · Acquisto e ricevimento',data:'06/02/2027',titolo:'MIRO: registra la fattura FT-RAG-001',contabile:true,dove:{ep:A+'fatture'},percorso:'MM → Fatture fornitore',campi:[['Ordine','4500000001'],['Numero fattura','FT-RAG-001'],['Prezzo','vuoto = prezzo dell’ordine'],['Data','06/02/2027']],
     attesa:'D 22 WE/RE 3.000 + D 14 IVA a credito 660 / A 20 Fornitore 3.660. WE/RE torna a zero. La fattura NON muove di nuovo la merce. Condizioni fornitore: 60 giorni, scadenza 07/04/2027.',
     fatto:function(h){return (h.S.fattureFornitore || []).some(function(f){return String(f.rif||'').trim().toUpperCase()==='FT-RAG-001';});}},
    {g:'4 · Produzione e WMS',data:'07/02/2027',titolo:'CO01: produci 100 TR-STD',dove:{ep:P+'ordini'},percorso:'PP → Ordini di produzione',campi:[['Materiale','TR-STD'],['Quantità','100'],['Data di inizio','07/02/2027'],['Prima di rilasciare','Mostra costi pianificati']],
     attesa:'Ordine 1000001, costo pianificato 3.508,40. Nessuna scrittura.',fatto:function(h){return !!produzione(h);}},
    {g:'4 · Produzione e WMS',data:'08/02/2027',titolo:'WMS: crea lo staging per l’ordine',dove:{ep:M+'compiti'},percorso:'WMS → Compiti di magazzino → Approvvigionamento della produzione',campi:[['Ordine','1000001'],['Ferro kg','800'],['Data','08/02/2027']],
     attesa:'Un compito STAGING per 800 kg dalla catasta alla PSA-L1. Nessun consumo e nessuna scrittura. Senza la successiva conferma, PP deve rifiutare il prelievo 261.',fatto:function(h){var o=produzione(h);return !!o && compiti(h,'STAGING',o.numero).length===1;}},
    {g:'4 · Produzione e WMS',data:'08/02/2027',titolo:'RF: porta il ferro alla linea PSA-L1',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','08/02/2027'],['Quantità','800 kg'],['Destinazione','PSA-L1']],attesa:'800 kg nella PSA e 2.200 kg in catasta. IM resta 3.000: è uno spostamento, non un consumo.',nota:rf,
     fatto:function(h){var o=produzione(h);return !!o && fatti(compiti(h,'STAGING',o.numero),1);}},
    {g:'4 · Produzione e WMS',data:'08/02/2027',titolo:'261: consuma gli 800 kg dalla PSA',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Prelievo per l’ordine',campi:[['Ordine','1000001'],['Ferro kg','800'],['Data','08/02/2027']],
     attesa:'D 70 Consumo ferro / A 12 Magazzino 760. PSA-L1 vuota; giacenza ferro IM = WMS = 2.200 kg. Questa è la registrazione del consumo: non ripetere il prelievo.',fatto:function(h){return evento(h,'261');}},
    {g:'4 · Produzione e WMS',data:'09/02/2027',titolo:'CO11N: conferma le tre fasi sullo stesso ordine',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Conferma delle ore',campi:[['Ordine','1000001'],['1 · Fase Taglio','Attrezzaggio 3 · Ore 25 · Data 09/02/2027 → Conferma'],['2 · Fase Piegatura','Attrezzaggio 0 · Ore 20 · Data 09/02/2027 → Conferma'],['3 · Fase Saldatura','Attrezzaggio 0 · Ore 40 · Data 09/02/2027 → Conferma']],attesa:'Taglio (3 + 25) × 28 = 784 · Piegatura 20 × 28 = 560 · Saldatura 40 × 28 = 1.120: tre documenti D 72 / A 75, in tutto 2.464. Sono attività imputate all’ordine, NON un pagamento di stipendi o una busta paga.',nota:'Ogni fase si dichiara a parte, sullo stesso ordine: come nell’esercizio di dicembre. Il consuntivo di ogni reparto (KSB1) riceve le sue ore.',fatto:function(h){var o=produzione(h);return !!o && ['Taglio','Piegatura','Saldatura'].every(function(f){return o.eventi.some(function(e){return e.tipo==='CO11N' && !e.stornato && e.fase===f;});});}},
    {g:'4 · Produzione e WMS',data:'10/02/2027',titolo:'101: ricevi i 100 prodotti finiti',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Entrata del prodotto finito',campi:[['Ordine','1000001'],['Pezzi','100'],['Data','10/02/2027']],attesa:'D 13 / A 73 3.508 (100 × 35,08). TR-STD sale da 500 a 600 pezzi. WMS: 2 pallet da 50 in GR-ZONE e 2 compiti PUTAWAY.',fatto:function(h){return evento(h,'101') && compiti(h,'PUTAWAY').filter(function(t){return t.mat==='TR-STD';}).length===2;}},
    {g:'4 · Produzione e WMS',data:'10/02/2027',titolo:'RF: metti a scaffale i prodotti appena fabbricati',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','10/02/2027'],['Compiti','I 2 PUTAWAY di TR-STD']],attesa:'600 TR-STD disponibili negli scaffali. GR-ZONE vuota. Non registrare un’altra entrata merci.',nota:rf,
     fatto:function(h){return fatti(compiti(h,'PUTAWAY').filter(function(t){return t.mat==='TR-STD';}),2);}},
    {g:'5 · Vendita e spedizione',data:'12/02/2027',titolo:'VA01: vendi 550 TR-STD a Beta',dove:{ep:V+'ordini'},percorso:'SD → Ordini cliente',campi:[['Committente','C100 Beta Costruzioni'],['Materiale','TR-STD'],['Quantità','550'],['Riferimento cliente','RAG-WMS-550'],['Data','12/02/2027'],['Prima di creare','Mostra condizioni']],
     attesa:'Lordo 33.000 − sconto quantità 4% 1.320 = netto 31.680; IVA 6.969,60; totale 38.649,60. Non creare lo sconto cliente del vecchio esercizio. ATP conferma 550 su 600; fido 60.000 sufficiente. Nessuna scrittura.',
     nota:'Vendiamo più dei 500 pezzi iniziali: la consegna dovrà utilizzare anche almeno 50 pezzi della nuova produzione.',fatto:function(h){return !!ordine(h);}},
    {g:'5 · Vendita e spedizione',data:'13/02/2027',titolo:'VL01N: apri la consegna, senza uscita merci',dove:{ep:V+'consegne'},percorso:'SD → Consegne e uscita merci',campi:[['Ordine','10000001'],['Data','13/02/2027']],
     attesa:'Consegna 80000001 con WMS: 11 compiti PICK per 550 pezzi verso GI-ZONE. Nessuna scrittura; IM resta 600. L’uscita 601 avverrà alla partenza, non qui.',fatto:function(h){return !!consegna(h);}},
    {g:'5 · Vendita e spedizione',data:'13/02/2027',titolo:'RF: completa gli 11 prelievi FIFO',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','13/02/2027'],['Compiti','Tutti gli 11 PICK; nessuna differenza di quantità']],
     attesa:'550 pezzi in GI-ZONE e 50 a scaffale; IM resta 600, ancora nessun COGS. Il FIFO preleva 500 pezzi iniziali più 50 della produzione di febbraio.',nota:rf,
     fatto:function(h){var c=consegna(h);return !!c && fatti(compiti(h,'PICK',c.numero),11);}},
    {g:'5 · Vendita e spedizione',data:'14/02/2027',titolo:'Imballa in 11 pallet identificati da SSCC',dove:{ep:X+'imballo'},percorso:'WMS → Imballo e SSCC',campi:[['Consegna','80000001'],['Materiale d’imballo','EUR'],['Pezzi per collo','50'],['Data','14/02/2027']],attesa:'11 colli con SSCC univoci. Nessuna scrittura contabile. Gli SSCC sono didattici, non identificativi GS1 aziendali reali.',
     fatto:function(h){var c=consegna(h);return !!c && ((h.S.sped || {}).colli || []).filter(function(x){return x.consegna===c.numero;}).length===11;}},
    {g:'5 · Vendita e spedizione',data:'15/02/2027',titolo:'Crea il trasporto',dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Crea il trasporto',campi:[['Consegne','80000001'],['Vettore','V10 Trasporti Toscani'],['Targa fittizia','AA000AA'],['Autista fittizio','Mario Esempio'],['Porto','franco'],['Data di carico','15/02/2027']],attesa:'Trasporto assegnato alla consegna; ancora nessuna uscita e nessuna scrittura.',
     fatto:function(h){var c=consegna(h);return !!c && ((h.S.sped || {}).trasporti || []).some(function(t){return t.consegne.indexOf(c.numero)>=0;});}},
    {g:'5 · Vendita e spedizione',data:'15/02/2027',titolo:'Carica tutti gli 11 SSCC',dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Carico da scrivania',campi:[['SSCC','Copia un codice alla volta dalla tabella di WMS → Imballo e SSCC'],['Data','15/02/2027'],['Ripetizioni','Una per ciascuno degli 11 colli']],attesa:'11/11 colli caricati. Nessuna scrittura. In alternativa RF → Carico: si leggono gli stessi SSCC.',
     nota:'Non premere Partenza finché il carico non è completo; un SSCC non va caricato due volte.',fatto:function(h){var c=consegna(h),cs=((h.S.sped || {}).colli || []).filter(function(x){return c && x.consegna===c.numero;});return cs.length===11 && cs.every(function(x){return !!x.caricato;});}},
    {g:'5 · Vendita e spedizione',data:'15/02/2027',titolo:'Partenza: registra UNA sola uscita 601 e il DDT',contabile:true,dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Fine carico e uscita merci',campi:[['Trasporto','Quello appena creato'],['Data di partenza','15/02/2027']],
     attesa:'D 41 Costo del venduto / A 13 Prodotti finiti 19.294 (550 × 35,08). Nasce il DDT. GI-ZONE vuota; IM = WMS = 50 TR-STD. Non ripetere il comando in SD.',
     fatto:function(h){var c=consegna(h);return !!c && c.pgi==='2027-02-15' && !!c.ddt;}},
    {g:'5 · Vendita e spedizione',titolo:'Controlla il DDT e il monitor logistico',dove:{ep:X+'ddt'},percorso:'WMS → DDT; poi Monitor della spedizione',campi:[['DDT','Cliente Beta; 550 TR-STD; 11 colli; ordine e consegna collegati'],['Monitor','Prelievo C, imballo C, carico C, uscita merci C; fattura ancora A']],nota:'Spunta manualmente solo dopo il controllo. I dati fiscali e gli indirizzi sono semplificati: il DDT è didattico.'},
    {g:'6 · Fattura e incassi',data:'16/02/2027',titolo:'VF01: fattura dopo l’uscita merci',contabile:true,dove:{ep:V+'fatture'},percorso:'SD → Fatturazione',campi:[['Consegna','80000001'],['Data fattura','16/02/2027']],
     attesa:'D 11 Cliente 38.649,60 + D 47 Sconti 1.320 / A 40 Ricavi 33.000 + A 21 IVA 6.969,60. Provvigione separata D 57 / A 26 950,40. Nessun secondo scarico di magazzino.',
     fatto:function(h){var c=consegna(h);return !!c && (h.S.fatture || []).some(function(f){return f.tipo==='F2' && f.consegna===c.numero;});}},
    {g:'6 · Fattura e incassi',data:'20/02/2027',titolo:'F-28: incassa 20.000, lasciando il residuo',contabile:true,dove:{ep:V+'incassi'},percorso:'SD → Incassi e partite',campi:[['Cliente','C100'],['Importo','20000'],['Riferimento','ACCONTO SU FATTURA RAG-WMS'],['Data valuta','20/02/2027']],
     attesa:'D 10 Banca / A 11 Cliente 20.000. Credito residuo 18.649,60; banca 70.000. È un pagamento parziale di fattura già emessa, NON un acconto ante fattura con nuova IVA.',
     fatto:function(h){return (h.S.registrazioni || []).some(function(r){return r.tipo==='INCASSO' && r.data==='2027-02-20';});}},
    {g:'6 · Fattura e incassi',data:'25/02/2027',titolo:'F-28: incassa il saldo di 18.649,60',contabile:true,dove:{ep:V+'incassi'},percorso:'SD → Incassi e partite',campi:[['Cliente','C100'],['Importo','18649,60'],['Riferimento','SALDO FATTURA RAG-WMS'],['Data valuta','25/02/2027']],attesa:'D 10 / A 11 18.649,60. Credito Beta zero; banca 88.649,60. Gli incassi sono anticipati rispetto alla scadenza della fattura.',
     nota:'Per gli importi con centesimi usa la virgola decimale, non il punto.',fatto:function(h){return !!consegna(h) && saldo(h,'11','2027-02-28')===0 && (h.S.registrazioni || []).some(function(r){return r.tipo==='INCASSO' && r.data==='2027-02-25';});}},
    {g:'7 · Chiusura costi del periodo',data:'28/02/2027',titolo:'KGI2: applica i sovraccosti effettivi',contabile:true,dove:{ep:C+'chiusura'},percorso:'CO → Chiusura degli ordini e varianze → Sovraccosti',campi:[['Data','28/02/2027']],attesa:'5% × 760 + 10% × 2.464 = 284,40: D 78 / A 76. Sono costi assorbiti nel modello, non un nuovo pagamento o una nuova fattura.',fatto:function(h){return evento(h,'KGI2');}},
    {g:'7 · Chiusura costi del periodo',data:'28/02/2027',titolo:'KO88: liquida la varianza dell’ordine',contabile:true,dove:{ep:C+'chiusura'},percorso:'CO → Chiusura degli ordini e varianze → Varianze e liquidazione',campi:[['Data','28/02/2027']],attesa:'Costo effettivo all’ordine 3.508,40 − accredito 3.508 = varianza 0,40: D 61 / A 73. Stato CLSD. La varianza è l’arrotondamento dello standard.',fatto:function(h){return !!(produzione(h) || {}).liquidazione;}},
    {g:'7 · Chiusura costi del periodo',data:'28/02/2027',titolo:'CKMLCP: ripartisci le differenze di prezzo',contabile:true,dove:{ep:C+'ml'},percorso:'CO → Material Ledger',campi:[['Periodo','2027-02'],['Data','28/02/2027']],
     attesa:'D 12 Ferro 110 + D 13 Prodotti finiti 3,37 + D 42 Rettifica COGS 37,03 / A 63 Differenze ferro 150 + A 61 Varianza 0,40. Conti 61 e 63 azzerati; ferro 2.200 euro; PF 17.842,37. Nessuna quantità o ubicazione cambia.',
     nota:'Ripartizione semplificata del simulatore: 150 sul ferro, di cui 40 trasferiti al prodotto; i 40,40 del prodotto si ripartiscono tra 550 venduti e 50 residui su 600 disponibili.',fatto:function(h){return ((h.S.costing || {}).ml || []).some(function(x){return x.periodo==='2027-02';});}},
    {g:'8 · Fornitore e banca',data:'08/04/2027',titolo:'F110: paga il fornitore dopo la scadenza',contabile:true,dove:{ep:T+'pagamenti'},percorso:'TES → Pagamenti automatici',campi:[['Data di esecuzione','08/04/2027'],['Prima di eseguire','Verifica la proposta: FT-RAG-001, F100, 3.660 euro']],attesa:'D 20 Fornitore / A 18 Banca in transito 3.660. Debito fornitore zero; banca c/c ancora 88.649,60. Il bonifico non è ancora addebitato dal conto corrente.',
     nota:'Il fornitore è a 60 giorni: scadenza 07/04/2027. A febbraio il pagamento automatico non propone questa fattura. Il salto di data è intenzionale.',fatto:function(h){return ((h.S.tes || {}).pagamenti || []).some(function(x){return x.data==='2027-04-08' && x.totale===3660;});}},
    {g:'8 · Fornitore e banca',data:'09/04/2027',titolo:'FF_5: carica il solo addebito bancario',dove:{ep:T+'estratti'},percorso:'TES → Estratto conto elettronico',campi:[['Data dell’estratto','09/04/2027'],['Movimenti: copia la riga','2027-04-09;-3660;SEPA SCT ADDEBITO DISTINTA F110-001 ACCIAIERIE UMBRE']],
     attesa:'La riga è caricata ma non ancora contabilizzata. Non usare l’estratto di esempio di giugno.',fatto:function(h){return ((h.S.tes || {}).estratti || []).some(function(e){return e.data==='2027-04-09';});}},
    {g:'8 · Fornitore e banca',data:'09/04/2027',titolo:'Abbina l’addebito e chiudi la banca in transito',contabile:true,dove:{ep:T+'estratti'},percorso:'TES → Estratto conto → Abbina e registra',campi:[['Comando','Abbina e registra l’estratto appena caricato']],
     attesa:'D 18 / A 10 Banca 3.660. Conti 18 e 20 zero; banca 84.989,60. Non registrare un secondo pagamento sul fornitore.',fatto:function(h){return saldo(h,'18','2027-04-09')===0 && saldo(h,'20','2027-04-09')===0 && saldo(h,'10','2027-04-09')===84989.6;}},
    {g:'9 · Verifica e consegna',titolo:'Verifica di aprile: quantità e valori non sono la stessa cosa',dove:{ep:M+'monitor'},percorso:'WMS → Monitor e quadratura; FI → Bilancio di verifica',campi:[['Quantità','FERRO 2.200 kg; TR-STD 50; TR-ALTA 200; TR-PED 300'],['Aree interim','GR-ZONE, PSA-L1, GI-ZONE e DIFF vuote; nessun compito aperto'],['Valori finali','Conto 12: 2.200; conto 13: 17.842,37; COGS 41+42: 19.331,03'],['Partite','Cliente, fornitore, WE/RE e banca transito a zero']],
     nota:'Quantità WMS e IM devono coincidere; il valore FI dopo Material Ledger non si verifica moltiplicando sempre per il vecchio standard. Il totale Dare deve coincidere con Avere. I valori si leggono con il bilancio di verifica al 30/04: la seconda parte li cambierà.',
     fatto:function(h){return quadratura(h) && h.S.giacenze.FERRO===2200 && h.S.giacenze['TR-STD']===50 && saldo(h,'13','2027-04-30')===17842.37 && saldo(h,'10','2027-04-30')===84989.6 && !(h.S.wm.compiti || []).some(function(t){return t.stato==='aperto';});}},
    {g:'9 · Verifica e consegna',titolo:'Consegna la prima parte al docente',dove:{ep:'allievo.consegna'},percorso:'La mia area → Consegna il lavoro',campi:[['Lavoro','Sistema integrato'],['Esercizio','Ragioneria con WMS — acquisto, produzione, vendita e banca'],['Nota','Spiega perché staging e picking non generano una seconda scrittura; indica quando nasce il COGS']],
     nota:'Scarica anche un backup JSON da Avvio e dati di base → Avvio del sistema. La consegna è una fotografia dei dati; la correzione automatica non sostituisce la valutazione del ragionamento.'},
    // ═══ SECONDA PARTE (maggio 2027 – gennaio 2028): cespiti, servizi, Ri.Ba., factoring, IVA, IRES, chiusura e riapertura ═══
    {g:'10 · Cespiti',data:'03/05/2027',titolo:'F-90: compra la saldatrice robotizzata',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Saldatrice robotizzata'],['Classe','Impianti e macchinari (10%)'],['Fornitore','F300 Macchine Alfa'],['Numero fattura','MA-101'],['Costo','12000'],['IVA %','22'],['Aliquota','vuoto = 10%'],['Entrata in funzione','03/05/2027'],['Data della fattura','03/05/2027']],
     attesa:'Cespite CE-0001. D 01 Impianti 12.000 + D 14 IVA a credito 2.640 / A 20 Macchine Alfa 14.640. Il bene entra nell’attivo al costo: NON è un costo dell’anno.',fatto:function(h){return !!cesp(h,'Saldatrice robotizzata');}},
    {g:'10 · Cespiti',data:'03/05/2027',titolo:'F-90: compra il carrello elevatore elettrico',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Carrello elevatore elettrico'],['Classe','Mezzi di movimentazione interna (20%)'],['Fornitore','F300'],['Numero fattura','MA-102'],['Costo','8000'],['IVA %','22'],['Entrata in funzione','03/05/2027'],['Data','03/05/2027']],
     attesa:'Cespite CE-0002. D 03 Mezzi 8.000 + D 14 1.760 / A 20 9.760. Debito verso Macchine Alfa in tutto 24.400, a 30 giorni.',fatto:function(h){return !!cesp(h,'Carrello elevatore elettrico');}},
    {g:'10 · Cespiti',titolo:'Leggi il registro dei cespiti',dove:{ep:K+'registro'},percorso:'FI → Cespiti → Registro dei cespiti',campi:[['CE-0001','costo 12.000, fondo 0, netto 12.000'],['CE-0002','costo 8.000, fondo 0, netto 8.000']],
     nota:'L’ammortamento si registra a fine anno (o alla cessione): per ora i fondi sono a zero. Spunta a mano.'},
    {g:'11 · Servizi, Ri.Ba. e factoring',data:'10/05/2027',titolo:'FB70: fattura il noleggio a Delta',contabile:true,dove:{ep:F+'fatture'},percorso:'FI → Contabilità → Fatture di servizi',
     campi:[['Cliente','C200 Delta Noleggi'],['Descrizione','noleggio transenne per evento'],['Imponibile','5000'],['IVA %','22'],['Scadenza','30/06/2027'],['Data','10/05/2027']],
     attesa:'D 11 Delta 6.100 / A 44 Ricavi per servizi 5.000 / A 21 IVA 1.100. Nessun movimento di magazzino: è un servizio.',fatto:function(h){return !!serv(h,'C200');}},
    {g:'11 · Servizi, Ri.Ba. e factoring',data:'10/05/2027',titolo:'FB70: fattura noleggio e posa a Beta',contabile:true,dove:{ep:F+'fatture'},percorso:'FI → Contabilità → Fatture di servizi',
     campi:[['Cliente','C100 Beta Costruzioni'],['Descrizione','noleggio e posa transenne cantiere'],['Imponibile','8000'],['IVA %','22'],['Scadenza','30/06/2027'],['Data','10/05/2027']],
     attesa:'D 11 Beta 9.760 / A 44 8.000 / A 21 1.760.',fatto:function(h){return !!serv(h,'C100');}},
    {g:'11 · Servizi, Ri.Ba. e factoring',data:'10/05/2027',titolo:'Trasmetti le due fatture allo SdI',dove:{ep:F+'sdi'},percorso:'FI → Contabilità → Fattura elettronica (SdI)',campi:[['Documenti','le due fatture del 10/05, una alla volta'],['Data','10/05/2027']],
     attesa:'TD01, ricevuta di consegna. Da ora queste fatture non si stornano più: si correggono con una nota di credito. Nessuna scrittura.',fatto:function(h){var a=serv(h,'C200'),b=serv(h,'C100');return !!a && !!b && !!a.sdi && !!b.sdi;}},
    {g:'11 · Servizi, Ri.Ba. e factoring',data:'12/05/2027',titolo:'Presenta la Ri.Ba. di Delta salvo buon fine',contabile:true,dove:{ep:T+'riba'},percorso:'TES → Ri.Ba. salvo buon fine',
     campi:[['Fattura','quella di Delta (6.100)'],['Scadenza','vuoto = 30/06/2027'],['Anticipo %','80'],['Commissione €','4'],['Data','12/05/2027']],
     attesa:'D 10 Banca / A 36 Banca c/anticipi SBF 4.880 e D 58 / A 10 4. Il credito verso Delta resta aperto: l’anticipo è un debito verso la banca finché Delta non paga.',fatto:function(h){return !!riba(h);}},
    {g:'11 · Servizi, Ri.Ba. e factoring',data:'14/05/2027',titolo:'Cedi la fattura di Beta al factor, pro soluto',contabile:true,dove:{ep:T+'factoring'},percorso:'TES → Factoring',
     campi:[['Fattura','quella di Beta (9.760)'],['Tipo','pro soluto'],['Società','Factor Italia SpA'],['Anticipo %','90'],['Commissione %','2'],['Data','14/05/2027']],
     attesa:'D 15 Crediti verso factor / A 11 Beta 9.760 (il credito esce dal cliente: il rischio è del factor); D 55 / A 15 commissione 195,20; D 10 / A 15 anticipo 8.784.',fatto:function(h){return !!fact(h);}},
    {g:'12 · IVA trimestrale',data:'31/03/2027',titolo:'Liquida l’IVA del primo trimestre',contabile:true,dove:{ep:H+'iva'},percorso:'FI → IVA, imposte, chiusura → Liquidazione IVA e F24',campi:[['Periodo','2027-T1'],['Data di registrazione','31/03/2027']],
     attesa:'IVA a debito 6.969,60 (fattura Beta di febbraio) − a credito 660 (acciaio) = 6.309,60 da versare entro il 17/05 (il 16 è domenica), più l’1% di interessi del regime trimestrale. D 21 6.969,60 / A 14 660 / A 25 Erario c/IVA 6.309,60.',
     nota:'L’azienda ha scelto la liquidazione trimestrale. La scrittura ha la data di fine trimestre anche se la fai a maggio: guarda solo l’IVA fino al 31/03.',fatto:function(h){return !!liq(h,'2027-T1');}},
    {g:'12 · IVA trimestrale',data:'17/05/2027',titolo:'F24: versa l’IVA del primo trimestre',contabile:true,dove:{ep:H+'iva'},percorso:'FI → IVA, imposte, chiusura → Versamento con F24',campi:[['Periodo','2027-T1'],['Data','17/05/2027']],
     attesa:'D 25 6.309,60 + D 53 Interessi 63,10 / A 10 Banca 6.372,70 (codice tributo 6031).',fatto:function(h){var x=liq(h,'2027-T1');return !!x && !!x.versato;}},
    {g:'13 · Scadenze di giugno',data:'03/06/2027',titolo:'F110: paga Macchine Alfa a scadenza',contabile:true,dove:{ep:T+'pagamenti'},percorso:'TES → Pagamenti automatici',campi:[['Data di esecuzione','03/06/2027'],['Proposta','MA-101 14.640 e MA-102 9.760 = 24.400']],
     attesa:'D 20 Macchine Alfa / A 18 Banca c/transito 24.400. File SEPA con l’IBAN del fornitore.',fatto:function(h){return ((h.S.tes || {}).pagamenti || []).some(function(x){return x.data==='2027-06-03' && x.totale===24400;});}},
    {g:'13 · Scadenze di giugno',data:'04/06/2027',titolo:'Estratto conto: addebito del bonifico',contabile:true,dove:{ep:T+'estratti'},percorso:'TES → Estratto conto elettronico, poi «Abbina e registra»',
     campi:[['Data dell’estratto','04/06/2027'],['Movimenti: copia la riga','2027-06-04;-24400;SEPA SCT ADDEBITO DISTINTA F110-002 MACCHINE ALFA'],['Poi','Abbina e registra']],
     attesa:'D 18 / A 10 24.400. Banca c/transito a zero.',fatto:function(h){return ((h.S.tes || {}).estratti || []).some(function(e){return e.data==='2027-06-04' && e.righe.every(function(x){return x.contabile;});});}},
    {g:'13 · Scadenze di giugno',data:'30/06/2027',titolo:'Ri.Ba. di Delta: esito a buon fine',contabile:true,dove:{ep:T+'riba'},percorso:'TES → Ri.Ba. → Esito alla scadenza',campi:[['Ri.Ba.','RB-001'],['Esito','pagata (buon fine)'],['Data','30/06/2027']],
     attesa:'D 36 4.880 (si chiude l’anticipo) + D 10 1.220 / A 11 Delta 6.100. La fattura di Delta è incassata.',fatto:function(h){var x=riba(h);return !!x && x.stato==='pagata';}},
    {g:'13 · Scadenze di giugno',data:'30/06/2027',titolo:'Factoring: Beta paga il factor, arriva il saldo',contabile:true,dove:{ep:T+'factoring'},percorso:'TES → Factoring → Il cliente paga il factor',campi:[['Contratto','FCT-001'],['Data','30/06/2027']],
     attesa:'9.760 − 8.784 − 195,20 = 780,80: D 10 / A 15. Crediti verso factor a zero.',fatto:function(h){var x=fact(h);return !!x && x.stato==='chiusa';}},
    {g:'13 · Scadenze di giugno',data:'30/06/2027',titolo:'Liquida l’IVA del secondo trimestre: è a credito',contabile:true,dove:{ep:H+'iva'},percorso:'FI → IVA, imposte, chiusura → Liquidazione IVA',campi:[['Periodo','2027-T2'],['Data','30/06/2027']],
     attesa:'A debito 2.860 (servizi) − a credito 4.400 (cespiti) = credito 1.540: D 21 / A 14 2.860. I 1.540 restano sul 14 e si riportano. Niente F24.',fatto:function(h){return !!liq(h,'2027-T2');}},
    {g:'14 · Cessione',data:'30/11/2027',titolo:'Vendi il carrello usato a Usato Epsilon',contabile:true,dove:{ep:K+'cessione'},percorso:'FI → Cespiti → Cessione di un cespite',
     campi:[['Cespite','CE-0002 Carrello elevatore elettrico'],['Acquirente','C600 Usato Epsilon'],['Prezzo','6500'],['IVA %','22'],['Data','30/11/2027']],
     attesa:'Prima la quota fino a novembre: 8.000 × 20% × 7/12 = 933,33 (D 50 / A 04). Poi la vendita: D 11 7.930 + D 04 933,33 + D 46 Minusvalenza 566,67 / A 03 8.000 + A 21 1.430. Valore netto 7.066,67 > prezzo 6.500.',
     nota:'Il mese di entrata e quello di uscita contano entrambi (maggio–novembre = 7 mesi).',fatto:function(h){var c=cesp(h,'Carrello elevatore elettrico');return !!c && !!c.cessione && !!c.cessione.contabile;}},
    {g:'14 · Cessione',data:'15/12/2027',titolo:'F-28: incassa la vendita del carrello',contabile:true,dove:{ep:V+'incassi'},percorso:'SD → Incassi e partite',campi:[['Cliente','C600'],['Importo','7930'],['Riferimento','CESSIONE CARRELLO'],['Data valuta','15/12/2027']],
     attesa:'D 10 / A 11 Usato Epsilon 7.930.',fatto:function(h){return (h.S.registrazioni || []).some(function(r){return r.tipo==='INCASSO' && r.data==='2027-12-15';});}},
    {g:'15 · Fine anno',data:'31/12/2027',titolo:'AFAB: ammortamenti dell’anno',contabile:true,dove:{ep:K+'ammortamenti'},percorso:'FI → Cespiti → Ammortamenti',campi:[['Anteprima fino al','31/12/2027'],['Data di registrazione','31/12/2027']],
     attesa:'Solo la saldatrice: 12.000 × 10% × 8/12 (maggio–dicembre) = 800 (D 50 / A 02). Il carrello è già stato ammortizzato fino alla cessione.',fatto:function(h){var c=cesp(h,'Saldatrice robotizzata');return !!c && c.ammortamenti.some(function(a){return a.data==='2027-12-31';});}},
    {g:'15 · Fine anno',data:'31/12/2027',titolo:'Liquida l’IVA del quarto trimestre',contabile:true,dove:{ep:H+'iva'},percorso:'FI → IVA, imposte, chiusura → Liquidazione IVA',campi:[['Periodo','2027-T4'],['Data','31/12/2027']],
     attesa:'A debito 1.430 (vendita del carrello) − credito riportato 1.540 = credito 110: si chiudono i conti IVA contro l’Erario (D 21 / A 14 / A 25 per l’IVA a debito del periodo); il credito di 1.540 già sull’Erario c/IVA si riduce a 110. Il terzo trimestre non ha IVA e non va liquidato qui.',fatto:function(h){return !!liq(h,'2027-T4');}},
    {g:'15 · Fine anno',titolo:'Leggi il doppio binario degli ammortamenti',dove:{ep:K+'ammortamenti'},percorso:'FI → Cespiti → Ammortamenti → Ammortamento civilistico e fiscale',
     campi:[['Saldatrice','in bilancio 800; il fisco ammette 12.000 × 10% a metà (primo anno) = 600 → 200 non deducibili quest’anno'],['Carrello','in bilancio 933,33; massimo fiscale 8.000 × 20% a metà = 800 → 133,33 in più, recuperati subito con la cessione']],
     nota:'Il bilancio segue l’uso del bene, il fisco i coefficienti del DM 31/12/1988 con il primo anno a metà (art. 102 TUIR). Spunta a mano.'},
    {g:'15 · Fine anno',data:'31/12/2027',titolo:'Calcola e registra IRES, IRAP e imposte anticipate',contabile:true,dove:{ep:H+'imposte'},percorso:'FI → IVA, imposte, chiusura → Imposte',
     campi:[['Esercizio','2027'],['Altre variazioni','0 e 0'],['Aliquote','IRES 24 · IRAP 3,9'],['Data','31/12/2027']],
     attesa:'IRES: 26.424,67 + 333,33 ammortamenti oltre il limite − 133,33 recuperati con la cessione = 26.624,67 × 24% = 6.389,92. IRAP: senza gli oneri finanziari (interessi IVA 63,10 e factoring 195,20) il valore della produzione è 26.682,97; le variazioni IRES sugli ammortamenti non si riportano in IRAP, che segue il bilancio: 26.682,97 × 3,9% = 1.040,64. Imposte anticipate sui 200 della saldatrice, solo IRES: 200 × 24% = 48,00. D 56 6.389,92 / A 23 · D 52 1.040,64 / A 35 · D 17 48,00 / A 51. Utile netto 19.042,11.',
     fatto:function(h){return ((h.S.chiusura || {}).imposte || []).some(function(x){return x.anno==='2027';});}},
    {g:'15 · Fine anno',data:'31/12/2027',titolo:'Chiudi l’esercizio 2027',contabile:true,dove:{ep:H+'chiusura'},percorso:'FI → IVA, imposte, chiusura → Chiusura dell’esercizio',campi:[['Prima','leggi i controlli: devono essere tutti verdi'],['Esercizio','2027'],['Chiudi anche con avvertenze','no']],
     attesa:'Tre documenti: epilogo dei costi e ricavi nel conto 90; risultato D 90 / A 32 Utile 19.042,11; chiusura delle attività e passività nel 91. Tutti i conti del 2027 vanno a zero e non si registra più con data 2027.',
     nota:'Il pannello chiede di ricostruire tutti e tre i documenti della chiusura: l’epilogo dei costi e dei ricavi, la rilevazione del risultato e la chiusura delle attività e passività nello stato patrimoniale finale. Per epilogo e chiusura puoi scrivere una riga per conto oppure una riga riepilogativa per lato (totale costi, totale ricavi; totale attività, totale passività): conta che la scrittura quadri con i saldi. Poi confronta con il libro giornale.',fatto:function(h){return !!(h.S.chiusure || {})['2027'];}},
    {g:'16 · Riapertura',data:'01/01/2028',titolo:'Riapri i conti al 1° gennaio 2028',contabile:true,dove:{ep:H+'riapertura'},percorso:'FI → IVA, imposte, chiusura → Riapertura',campi:[['Nuovo esercizio','2028'],['Data','01/01/2028']],
     attesa:'D attività / A 92 e D 92 / A passività: banca 77.807,70, ferro 2.200, prodotti 17.842,37, IVA a credito 110, imposte anticipate 48, saldatrice 12.000 con fondo 800; Erario IRES 6.389,92, Erario IRAP 1.040,64, agenti 950,40, capitale 81.785, utile 19.042,11. I costi e i ricavi ripartono da zero.',
     fatto:function(h){var c=(h.S.chiusure || {})['2027'];return !!c && !!c.riapertura;}},
    {g:'16 · Riapertura',titolo:'Verifica finale: bilancio di apertura 2028',dove:{ep:F+'bilancio'},percorso:'FI → Contabilità → Bilancio di verifica',
     campi:[['Dare','01 Saldatrice 12.000 + 10 Banca 77.807,70 + 12 Ferro 2.200 + 13 Prodotti 17.842,37 + 14 IVA 110 + 17 Imposte anticipate 48 = 110.008,07'],['Avere','02 Fondo 800 + 23 IRES 6.389,92 + 35 IRAP 1.040,64 + 26 Agenti 950,40 + 30 Capitale 81.785 + 32 Utile 19.042,11 = 110.008,07'],['Controllo','Dare = Avere; conti 90, 91 e 92 a zero']],
     nota:'Il fondo ammortamento è in Avere: rettifica il valore della saldatrice, che in bilancio vale 12.000 − 800 = 11.200. Spunta a mano dopo il controllo.'},
    {g:'16 · Riapertura',titolo:'Consegna la seconda parte al docente',dove:{ep:'allievo.consegna'},percorso:'La mia area → Consegna il lavoro',campi:[['Lavoro','Sistema integrato'],['Esercizio','Ragioneria con WMS — seconda parte: cespiti, Ri.Ba., factoring, IVA, IRES, chiusura e riapertura'],['Nota','Spiega perché la Ri.Ba. salvo buon fine non chiude il credito e il factoring pro soluto sì']]},
  ];

  // Unifica il suggeritore per TUTTI i passi, compresi quelli successivi al 4.
  // Non alterare i controlli p.fatto né le registrazioni del simulatore.
  var leggi = function(nome,serve,sel){return {t:'leggi',nome:nome,serve:serve,sel:sel||undefined};};
  function guidaCampi(p) {
    var out = [leggi('Dove andare / Apri ➜',
      'Premi il pulsante «Apri ➜» in alto e apri: '+String(p.percorso||'il modulo indicato')+
      '. Le attività seguenti sono in ordine: fai una cosa alla volta e premi «Ho letto, vai avanti» solo dopo averla eseguita.')];
    (p.campi||[]).forEach(function(c,i){
      out.push(leggi('Campo '+(i+1)+' · '+String(c[0]),'Nella schermata «'+
        String(p.percorso||'gestionale')+'», trova '+String(c[0])+
        '. Inserisci, seleziona o verifica: '+String(c[1])+'. Non inventare valori quando la schermata mostra documenti o ubicazioni reali.'));
    });
    if(p.nota)out.push(leggi('Attenzione prima di confermare',String(p.nota)));
    out.push(leggi(p.fatto?'Salva nel modulo e controlla l’esito':'Verifica il risultato',
      p.fatto?'Dopo aver compilato la schermata, premi il comando di salvataggio/registrazione previsto DAL MODULO. '+
       'Attendi il messaggio positivo, poi verifica «Cosa devi vedere». Il tutor controlla la registrazione reale: '+
       'una spunta di lettura non dimostra che il movimento esista.':
       'Confronta la schermata con il risultato richiesto e, se è corretto, segnala il passo come fatto nel tutor.'));
    return out;
  }
  // Budget 2027: la guida precedente presentava soltanto una tabella testuale.
  // Ora ogni centro/campo e ogni tasto ha un passaggio dedicato.
  function budgetPunti() {
    var out=[
      leggi('Apri Controllo di gestione → KP06',
        'Premi «Apri ➜» e apri CO → Controllo di gestione → 2 · Pianificazione costi per centro.'),
      {t:'scelta',sel:'#ver',nome:'Versione di piano',valore:'0',
       serve:'Scegli la versione 0 (piano operativo). La versione 1 serve soltanto per confrontare le paghe reali.'}
    ];
    [['4210','Taglio'],['4220','Piegatura'],['4230','Saldatura']].forEach(function(c){
      out.push({t:'scelta',sel:'#cdc',nome:'Centro di costo '+c[0]+' '+c[1],valore:c[0],
        serve:'Seleziona il reparto '+c[1]+'. Il costo pianificato è ANNUO, non mensile: ogni reparto prevede 36.000 € di stipendi.'});
      out.push({t:'campo',sel:'#kp06-k80',nome:'80 Salari e stipendi di '+c[1],valore:'36000',
        serve:'Inserisci 36000 €/anno nella classe 80. Lascia a 0 le altre classi. Non cambiare centro prima di salvare.'});
      out.push({t:'pulsante',sel:'[data-prefisso="kp06"] [data-azione="kp06"]',nome:'Salva il piano del centro '+c[1],
        serve:'Premi «Salva il piano del centro». Attendi il messaggio positivo e controlla il valore nella tabella KP06, poi passa al reparto successivo.'});
    });
    out.push({t:'scelta',sel:'#cdc',nome:'Centro di costo 4200 Produzione',valore:'4200',
      serve:'Il centro 4200 raccoglie le spese comuni dello stabilimento: 12.000 € di affitto e 6.000 € di servizi.'});
    out.push({t:'campo',sel:'#kp06-k86',nome:'86 Fitti passivi €/anno',valore:'12000',
      serve:'Inserisci 12000 € di affitto annuale nello stabilimento.'});
    out.push({t:'campo',sel:'#kp06-k54',nome:'54 Consulenze e servizi €/anno',valore:'6000',
      serve:'Inserisci 6000 € di energia e manutenzioni. Attenzione: NON 3100 €, che appartiene a un altro esercizio.'});
    out.push({t:'pulsante',sel:'[data-prefisso="kp06"] [data-azione="kp06"]',nome:'Salva il piano del centro 4200',
      serve:'Premi «Salva il piano del centro»: i numeri visibili nei campi NON sono ancora salvati finché non confermi.'});
    out.push(leggi('Controlla il totale 126.000',
      'Leggi la tabella della versione 0: tre reparti da 36.000 € e produzione 4200 da 18.000 €. Totale 126.000 €. Solo dopo prosegui.'));
    return out;
  }
  var ssccIntro='SSCC significa Serial Shipping Container Code: è un codice di 18 cifre che identifica UN COLLO/PALLET. '+
    'Non è il numero della consegna, né un codice da inventare: il programma lo GENERA con «Crea i colli (SSCC)». '+
    'Per l’esercitazione il prefisso GS1 è fittizio.';
  function crea11Sscc(){
    return [
      leggi('1 · Dove si creano i codici',
        'Vai su Sistema integrato → Spedizione → Imballo (VL02N /SCWM/PACK). '+ssccIntro),
      {t:'scelta',sel:'#im-consegna',nome:'Consegna già prelevata',valore:'80000001',
       serve:'Seleziona la consegna 80000001 di Beta. Prima devi aver completato gli 11 compiti PICK: se il prelievo non è completato, non puoi imballare.'},
      {t:'scelta',sel:'#im-imballo',nome:'Materiale di imballo',valore:'EUR',
       serve:'Scegli EUR (pallet europeo) che contiene fino a 50 transenne secondo la regola di confezionamento.'},
      {t:'campo',sel:'#im-perCollo',nome:'Pezzi per collo',valore:'50',
       serve:'Ogni pallet contiene 50 TR-STD: 550 ÷ 50 = 11 pallet. Non devi inserire manualmente gli SSCC.'},
      {t:'campo',sel:'#im-data',nome:'Data dell’imballaggio',valore:'2027-02-14',
       serve:'Scrivi 14/02/2027, data della preparazione degli undici pallet.'},
      {t:'pulsante',sel:'[data-prefisso="im"] [data-azione="im"]',nome:'Crea i colli (SSCC)',
       serve:'Premi una sola volta. Il software assegna AUTOMATICAMENTE 11 codici SSCC diversi: uno per pallet. Non ripetere se il risultato è già salvato.'},
      leggi('2 · Trova gli 11 codici',
       'Nella stessa pagina Spedizione → Imballo, sotto «Colli della consegna 80000001», leggi la colonna SSCC. Troverai 11 numeri distinti di 18 cifre. Conserva i codici visibili per il carico.'),
      leggi('3 · Stampa le etichette',
       'Sempre in Imballo, usa «Stampa le etichette». Ogni etichetta contiene il GS1-128 (00) del singolo collo. L’etichetta va sul pallet corrispondente.'),
      leggi('4 · Controlla il lavoro',
       'Verifica undici pallet da 50 transenne, con undici SSCC differenti: totale 550 pezzi. Poi vai a Spedizione → Trasporti e carico.')
    ];
  }
  function carica11Sscc(){
    return [
      leggi('1 · Recupera i codici reali',
       'Apri Spedizione → Imballo, scegli la consegna 80000001 e leggi gli 11 SSCC dalla tabella «Colli della consegna». Puoi stampare le etichette o tenere aperta questa pagina in un’altra scheda. '+ssccIntro),
      leggi('2 · Crea prima il trasporto',
       'Vai su Spedizione → Trasporti e carico. Il trasporto deve già contenere la consegna 80000001; se manca, completa prima «Crea il trasporto».'),
      leggi('3 · Apri Carico da scrivania',
       'Resta in Spedizione → Trasporti e carico. Nel riquadro «Carico (da scrivania) · VT02N» trovi la casella «SSCC letto sul collo». Puoi usare anche Magazzino → Pistola RF → 🚛 Carico.'),
      {t:'leggi',sel:'#ca-sscc',nome:'Inserisci il PRIMO SSCC',
       serve:'Incolla il PRIMO codice di 18 cifre generato nell’Imballo nella casella «SSCC letto sul collo», poi indica la data 15/02/2027 e premi «Carica il collo». NON scrivere 80000001: è il numero della consegna.'},
      {t:'leggi',sel:'#ca-sscc',nome:'Ripeti per tutti gli undici colli',
       serve:'Copia il SECONDO SSCC, premi «Carica il collo», poi il terzo e così via fino all’undicesimo. Ogni codice si usa UNA VOLTA: se lo ripeti il gestionale segnala un doppio carico.'},
      leggi('4 · Controlla prima dell’uscita merci',
       'Il monitor deve mostrare 11 colli su 11 caricati. Solo allora premi la Partenza/uscita merci 601: genera il DDT. Se uno manca, non registrare la partenza.')
    ];
  }
  passi.forEach(function(p) {
    if(!p.punti || !p.punti.length) p.punti=guidaCampi(p);
    if(p.titolo==='KP06: pianifica i costi annui dei centri (versione 0)') p.punti=budgetPunti();
    if(p.titolo==='Imballa in 11 pallet identificati da SSCC') {
      p.punti=crea11Sscc();
      p.grande='CREA 11 PALLET, POI LEGGI E STAMPA 11 CODICI SSCC DIFFERENTI. '+ssccIntro;
    }
    if(p.titolo==='Carica tutti gli 11 SSCC') {
      p.punti=carica11Sscc();
      p.grande='CARICA UNO ALLA VOLTA GLI 11 PALLET LEGGENDO I LORO SSCC REALI. '+ssccIntro;
    }
    if(!p.grande)p.grande='ORA DEVI: '+p.titolo+'. Il tutor indica ogni comando in ordine. Il salvataggio effettivo deve essere confermato dal gestionale.';
  });

  window.MSA_ESERCIZIO = {codice:'ragioneria-wms',titolo:'Ragioneria con WMS — dall’apertura alla chiusura e riapertura',versione:'erp-ft',pannelloAutomatico:true,verificaRagioneria:true,passi:passi};
})();
