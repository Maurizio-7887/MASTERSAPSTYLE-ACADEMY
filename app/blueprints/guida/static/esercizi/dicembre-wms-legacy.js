/* Esercitazione «Dicembre: dalla costituzione alla riapertura» sul sistema integrato S/4 con il WMS attivo.
   L'azienda nasce il 01/12/2026 da zero: capitale, macchinari, assicurazione, ferro, produzione in tre stadi
   (taglio → piega → saldatura) con le scorte dei semilavorati a magazzino, consegna con picking WMS, fatture,
   anticipo su fatture, pagamenti, sopravvenienza, cessioni con plus e minusvalenza, stipendi, ratei e risconti,
   ammortamenti, IVA, imposte, chiusura, riapertura e primi giorni di gennaio 2027.
   Date e numeri appartengono all'azienda didattica. */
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

  var D='erp_dati.', M='erp_magazzino.', A='erp_acquisti.', P='erp_produzione.', C='erp_costi.', V='erp_vendite.', X='erp_spedizione.', T='erp_tesoreria.', F='erp_fi.', K='erp_cespiti.', H='erp_chiusura.', Y='erp_paghe.', I='erp_inventario.', Z='erp_innovazione.';
  var regs = function(h) { return h.S.registrazioni || []; };
  var reg = function(h,tipo,data) { return regs(h).some(function(r){return r.tipo===tipo && (!data || r.data===data);}); };
  var saldo = function(h,c,alla,partner) { return Math.round(regs(h).reduce(function(s,r){if(alla && r.data>alla)return s;if(r.chiusura==='stato patrimoniale'||r.chiusura==='epilogo'||r.chiusura==='riapertura')return s;return s+(r.righe || []).filter(function(x){return x.conto===c && (!partner || x.partner===partner);}).reduce(function(t,x){return t+(x.dareAvere==='DARE'?x.importo:-x.importo);},0);},0)*100)/100; };
  var cesp = function(h,d) { return (h.S.cespiti || []).find(function(c){return String(c.descrizione||"").trim().toLowerCase()===String(d).toLowerCase();}); };
  // l'ordine si riconosce dal riferimento cliente (senza badare a maiuscole, spazi e trattini) oppure, se l'allievo lo ha scritto diverso o vuoto,
  // da cliente + materiale + quantità: un riferimento scritto a modo suo non deve fermare l'esercizio
  var ORDINI_ATTESI = {'BETA-180': ['C100', 'TR-STD', 180], 'DELTA-120': ['C200', 'TR-STD', 120]};
  var norm = function(t) { return String(t == null ? '' : t).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var ordine = function(h,rif) {
    var lista = h.S.ordini || [], a = ORDINI_ATTESI[rif];
    return lista.find(function(o){return norm(o.rif)===norm(rif);}) ||
      (a && lista.find(function(o){return o.cliente===a[0] && o.materiale===a[1] && Number(o.qta)===a[2];}));
  };
  var consegna = function(h,rif) { var o=ordine(h,rif); return o && (h.S.consegne || []).find(function(c){return c.ordine===o.numero && c.wm;}); };
  var fattura = function(h,rif) { var c=consegna(h,rif); return c && (h.S.fatture || []).find(function(f){return f.tipo==='F2' && f.consegna===c.numero;}); };
  var prod = function(h,mat) { return (h.S.produzione || []).find(function(o){return o.materiale===mat && o.data.slice(0,7)==='2026-12';}); };
  var evento = function(h,mat,tipo) { var o=prod(h,mat); return !!o && o.eventi.some(function(e){return e.tipo===tipo && !e.stornato;}); };
  var compiti = function(h,tipo,f) { return ((h.S.wm || {}).compiti || []).filter(function(t){return t.tipo===tipo && t.stato!=='annullato' && (!f || f(t));}); };
  var fatti = function(ts,n) { return ts.length>=n && ts.every(function(t){return t.stato==='confermato' && Math.abs(t.qtaEff-t.qta)<1e-6;}); };
  // Staging: contano i compiti confermati per intero. Un compito in più creato per errore (per esempio sull'ordine
  // sbagliato, più avanti nell'esercizio) non deve togliere la spunta ai passi già fatti.
  var confermati = function(ts) { return ts.filter(function(t){return t.stato==='confermato' && Math.abs(t.qtaEff-t.qta)<1e-6;}); };
  var stagingOk = function(h,mat,n) { var ts=compiti(h,'STAGING',diOrdine(h,mat)); return ts.length>=n || confermati(ts).length>=n; };
  var stagingFatto = function(h,mat,n) { return confermati(compiti(h,'STAGING',diOrdine(h,mat))).length>=n; };
  var diOrdine = function(h,mat) { var o=prod(h,mat); return function(t){return !!o && t.ordine===o.numero;}; };
  var entrataDi = function(h,mat) { var o=prod(h,mat), docs=o?o.eventi.filter(function(e){return e.tipo==='101';}).map(function(e){return e.doc;}):[]; return function(t){return t.mat===mat && docs.indexOf(t.rif)>=0;}; };
  var acquisto = function(h) { return (h.S.acquisti || []).find(function(o){return o.materiale==='FERRO' && o.qta===3000 && o.data==='2026-12-03';}); };
  var riordino = function(h) { return (h.S.acquisti || []).find(function(o){return o.materiale==='FERRO' && o.qta===500 && o.data==='2026-12-05';}); };
  var entrataAcq = function(o) { var docs=o?(o.entrate || []).map(function(e){return e.doc;}):[]; return function(t){return t.mat==='FERRO' && docs.indexOf(t.rif)>=0;}; };
  var inv = function(h) { return (((h.S.wm || {}).inventari) || []).find(function(d){return d.data==='2026-12-31';}); };
  var paga = function(h,f,data) { return regs(h).some(function(r){return r.tipo==='PAGAMENTO_FORNITORE' && r.data===data && r.righe.some(function(x){return x.conto==='20' && x.partner===f;});}); };
  var ass = function(h,tipo) { return ((h.S.chiusura || {}).assestamenti || []).find(function(x){return x.tipo===tipo && x.data==='2026-12-31';}); };
  var rf = 'Per OGNI compito aperto: imposta la data di lavoro; copia nel campo 1 l’origine mostrata, nel 2 l’UdC mostrata (oppure il codice materiale), lascia la quantità intera, copia nel 4 la destinazione proposta e premi «Conferma il compito». Ripeti fino a coda vuota. Le destinazioni e le UdC si leggono dalla schermata, non si inventano.';
  var passi = [
    {g:'0 · Preparazione',titolo:'Prima di cominciare: un sistema vuoto',dove:{ep:D+'avvio'},percorso:'Launchpad → Avvio e dati di base → Avvio del sistema',
     campi:[['Ambiente','Sistema integrato, guida «Dicembre: dalla costituzione alla riapertura»'],['Condizione iniziale','Nessun documento: se c’è lavoro vecchio, in fondo alla pagina premi «Azzera il sistema integrato» e conferma'],['Durata orientativa','5–6 ore, in due o tre lezioni: il lavoro resta salvato']],
     nota:'Azzerare cancella i documenti del sistema integrato: se servono, prima scarica il backup. L’esercizio si può rifare da capo quante volte si vuole: «Azzera» e si riparte dal passo 1. Le altre guide (Ragioneria con WMS, percorso gennaio–dicembre) usano gli stessi dati: cambiare guida non crea una nuova azienda.',
     fatto:function(h){return !h.S.avviato || !!h.S.costituzione;}},
    // ── 1 · costituzione ──
    {g:'1 · Costituzione',data:'01/12/2026',titolo:'Costituisci la società con 80.000 € di capitale',contabile:true,dove:{ep:D+'avvio'},percorso:'Avvio e dati di base → Avvio del sistema → riquadro «Oppure: azienda nuova (costituzione)»',
     campi:[['Data di costituzione','01/12/2026'],['Capitale sociale sottoscritto','80000'],['Pulsante','Costituisci la società (NON «Avvia il sistema», che caricherebbe scorte e banca già pronte)']],
     attesa:'D 08 Crediti verso soci per versamenti ancora dovuti / A 30 Capitale sociale 80.000. Banca a zero, magazzino vuoto. Il sistema prepara anche i semilavorati SL-TAGLIO e SL-PIEGA, i costi standard e i tre dipendenti assunti oggi.',
     nota:'Con l’atto costitutivo i soci si impegnano a versare: nasce un credito della società verso i soci. Il denaro arriva con il passo dopo.',fatto:function(h){return !!h.S.costituzione && h.S.costituzione.data==='2026-12-01';}},
    {g:'1 · Costituzione',data:'01/12/2026',titolo:'I soci versano il capitale in banca',contabile:true,dove:{ep:D+'avvio'},percorso:'Avvio e dati di base → Avvio del sistema → riquadro dell’azienda nuova',campi:[['Importo versato','vuoto = tutto il sottoscritto (80.000)'],['Data del versamento','01/12/2026']],
     attesa:'D 10 Banca / A 08 Crediti verso soci 80.000. Il credito verso i soci va a zero; banca 80.000.',fatto:function(h){return reg(h,'VERSAMENTO_SOCI') && saldo(h,'08')===0;}},
    {g:'1 · Costituzione',data:'01/12/2026',titolo:'Attiva il magazzino W100 (vuoto)',dove:{ep:M+'struttura'},percorso:'WMS → Struttura e attivazione',campi:[['Data di attivazione','01/12/2026']],
     attesa:'41 ubicazioni create, nessuna unità di carico: il magazzino è vuoto come la contabilità. Nessuna scrittura.',
     nota:'Da qui in poi ogni merce che entra, si sposta o esce passa da un compito di magazzino confermato con la pistola RF.',fatto:function(h){return (h.S.wm || {}).attivo==='2026-12-01';}},
    {g:'1 · Costituzione',titolo:'Leggi la distinta a tre stadi e i costi standard',dove:{ep:P+'ordini'},percorso:'PP → Ordini di produzione → riquadro «Distinta e ciclo»; poi CO → Calcolo del costo standard',
     campi:[['Stadio 1 — Taglio','SL-TAGLIO: 8 kg di ferro × 0,95 = 7,60 + 0,25 h × 28 €/h = 7,00 → 14,60 €/pz'],['Stadio 2 — Piega','SL-PIEGA: 1 SL-TAGLIO 14,60 + 0,20 h × 28 = 5,60 → 20,20 €/pz'],['Stadio 3 — Saldatura','TR-STD: 1 SL-PIEGA 20,20 + 0,40 h × 28 = 11,20 → 31,40 €/pz'],['Scheda di calcolo','sovraccosti 0%, tariffa 28 €/h, lotto 100']],
     nota:'Ogni stadio è un materiale con il suo ordine e la sua scorta. Il costo del livello sotto entra in quello sopra (calcolo «a più livelli»). Spunta a mano dopo aver letto.'},
    // ── 2 · macchinari ──
    {g:'2 · Macchinari',data:'01/12/2026',titolo:'F-90: compra la taglierina a nastro',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Taglierina a nastro'],['Classe','IMP Impianti e macchinari (10%)'],['Fornitore','F300 Macchine Alfa'],['Imponibile','15000'],['IVA %','22'],['Numero fattura','MA-101'],['Entrata in funzione','01/12/2026'],['Data','01/12/2026']],
     attesa:'Cespite CE-0001. D 01 Impianti e macchinari 15.000 + D 14 IVA a credito 3.300 / A 20 Fornitore 18.300.',fatto:function(h){return !!cesp(h,'Taglierina a nastro');}},
    {g:'2 · Macchinari',data:'01/12/2026',titolo:'F-90: compra la piegatubi idraulica',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Piegatubi idraulica'],['Classe','IMP'],['Fornitore','F300'],['Imponibile','8000'],['IVA %','22'],['Numero fattura','MA-102'],['Entrata in funzione','01/12/2026'],['Data','01/12/2026']],
     attesa:'CE-0002. D 01 8.000 + D 14 1.760 / A 20 9.760.',fatto:function(h){return !!cesp(h,'Piegatubi idraulica');}},
    {g:'2 · Macchinari',data:'01/12/2026',titolo:'F-90: compra la saldatrice a filo',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Saldatrice a filo'],['Classe','IMP'],['Fornitore','F300'],['Imponibile','6000'],['IVA %','22'],['Numero fattura','MA-103'],['Entrata in funzione','01/12/2026'],['Data','01/12/2026']],
     attesa:'CE-0003. D 01 6.000 + D 14 1.320 / A 20 7.320. Ora ogni stadio ha la sua macchina.',fatto:function(h){return !!cesp(h,'Saldatrice a filo');}},
    {g:'2 · Macchinari',data:'01/12/2026',titolo:'F-90: compra il carrello elevatore del magazzino',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Carrello elevatore elettrico'],['Classe','MEZ Mezzi di movimentazione interna (20%)'],['Fornitore','F300'],['Imponibile','12000'],['IVA %','22'],['Numero fattura','MA-104'],['Entrata in funzione','01/12/2026'],['Data','01/12/2026']],
     attesa:'CE-0004. D 03 Mezzi di movimentazione 12.000 + D 14 2.640 / A 20 14.640.',fatto:function(h){return !!cesp(h,'Carrello elevatore elettrico');}},
    {g:'2 · Macchinari',data:'01/12/2026',titolo:'F-90: compra una sega circolare d’occasione',contabile:true,dove:{ep:K+'acquisto'},percorso:'FI → Cespiti → Acquisto di un cespite',
     campi:[['Descrizione','Sega circolare'],['Classe','IMP'],['Fornitore','F300'],['Imponibile','2000'],['IVA %','22'],['Numero fattura','MA-105'],['Entrata in funzione','01/12/2026'],['Data','01/12/2026']],
     attesa:'CE-0005. D 01 2.000 + D 14 440 / A 20 2.440. Debito verso Macchine Alfa: 52.460.',
     nota:'È un acquisto a buon prezzo: a fine mese la rivenderemo con una plusvalenza.',fatto:function(h){return !!cesp(h,'Sega circolare');}},
    // ── 3 · assicurazione ──
    {g:'3 · Assicurazione',data:'01/12/2026',titolo:'FB60: registra la polizza annuale',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive di servizi e pagamenti',
     campi:[['Fornitore','F400 Assicurazioni Omega'],['Numero','POL-2026-118'],['Conto di costo','83 Assicurazioni'],['Descrizione','premio annuo polizza incendio e furto'],['Imponibile','1200'],['IVA %','0 (assicurazioni esenti)'],['Competenza','dal 01/12/2026 al 30/11/2027'],['Scadenza','02/12/2026'],['Data','01/12/2026']],
     attesa:'D 83 Assicurazioni / A 20 Fornitore 1.200, senza IVA. Il premio copre 12 mesi, ma solo dicembre è del 2026: lo sistemeremo a fine anno con il risconto.',
     fatto:function(h){return (h.S.fatturePassive || []).some(function(f){return String(f.rif||'').trim().toUpperCase()==='POL-2026-118';});}},
    {g:'3 · Assicurazione',data:'02/12/2026',titolo:'F-53: paga la polizza',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Contabilità → Fatture passive e pagamenti → Pagamento a un fornitore',
     campi:[['Fornitore','F400 Assicurazioni Omega: cambialo, il modulo propone il primo fornitore con debiti aperti'],['Fattura','POL-2026-118'],['Importo','vuoto = tutto il debito'],['Data','02/12/2026']],attesa:'D 20 / A 10 Banca 1.200. Banca 78.800.',fatto:function(h){return paga(h,'F400','2026-12-02');}},
    // ── 4 · ordini cliente ──
    {g:'4 · Ordini dei clienti',data:'02/12/2026',titolo:'VA01: Beta ordina 180 TR-STD',dove:{ep:V+'ordini'},percorso:'SD → Ordini cliente',
     campi:[['Committente','C100 Beta Costruzioni'],['Materiale','TR-STD'],['Quantità','180'],['Riferimento cliente','BETA-180'],['Data','02/12/2026']],
     attesa:'Lordo 10.800 − sconto quantità 2% 216 = netto 10.584; IVA 2.328,48; totale 12.912,48. ATP: giacenza 0 → confermati 0 su 180, l’ordine aspetta la produzione. Nessuna scrittura.',fatto:function(h){return !!ordine(h,'BETA-180');}},
    {g:'4 · Ordini dei clienti',data:'02/12/2026',titolo:'VA01: Delta ordina 120 TR-STD',dove:{ep:V+'ordini'},percorso:'SD → Ordini cliente',
     campi:[['Committente','C200 Delta Noleggi'],['Materiale','TR-STD'],['Quantità','120'],['Riferimento cliente','DELTA-120'],['Data','02/12/2026']],
     attesa:'Netto 7.056 (7.200 − 2%); IVA 1.552,32; totale 8.608,32. Confermati 0 su 120. Totale da produrre: 300 transenne.',fatto:function(h){return !!ordine(h,'DELTA-120');}},
    // ── 5 · ferro ──
    {g:'5 · Acquisto del ferro',data:'03/12/2026',titolo:'ME21N: ordina 3.000 kg di ferro',dove:{ep:A+'ordini'},percorso:'MM → Ordini d’acquisto e rilascio',campi:[['Fornitore','F100 Acciaierie Umbre'],['Materiale','FERRO'],['Quantità','3000'],['Prezzo','1,00'],['Data','03/12/2026']],
     attesa:'Ordine 4500000001 da 3.000 €. Ne servono 2.560 kg (320 kit × 8 kg): il resto è scorta. Nessuna scrittura. Poi, nella stessa pagina, riquadro «Conferma d’ordine del fornitore»: il fornitore deve rispedirti la sua conferma. Scegli l’ordine, scrivi il riferimento (es. CONF-001) e premi «Registra la conferma tornata»: finché non torna, l’ordine resta «⏳ in attesa». Non cambia la contabilità, ma ti dice che il fornitore ha accettato prezzo e quantità.',punti:PME('2026-12-03',3000,'1,00',function(h){return acquisto(h);}),fatto:function(h){return !!acquisto(h);}},
    {g:'5 · Acquisto del ferro',data:'04/12/2026',titolo:'MIGO 101: ricevi il ferro, 200 kg sono schiacciati',contabile:true,dove:{ep:A+'entrate'},percorso:'MM → Entrata merci (anche da WMS)',
     campi:[['Ordine','4500000001'],['Quantità contata','vuoto = 3.000 come sul DDT'],['Numero DDT','DDT-AU-5512'],['Lotto (colata dal certificato)','COL-1204'],['Di cui danneggiati','200'],['Descrizione del danno','tubi schiacciati nel trasporto'],['Data','04/12/2026']],
     attesa:'D 12 Ferro 2.850 (a standard 0,95) + D 63 Differenza prezzo 150 / A 22 Fatture da ricevere 3.000: la merce è arrivata tutta ed è nostra. WMS: 2.800 kg buoni in 3 fasci (1.000 + 1.000 + 800) in GR-ZONE con 3 compiti di messa a posto; i 200 kg danneggiati vanno in stock BLOCCATO nella quarantena Q-ZONE.',
     nota:'Al ricevimento il magazziniere conta, confronta con il DDT e controlla lo stato della merce prima di firmare.',fatto:function(h){var o=acquisto(h);return !!o && o.entrato===3000 && ((h.S.wm || {}).blocchi || []).length>0;}},
    {g:'5 · Acquisto del ferro',data:'04/12/2026',titolo:'RF: metti a dimora i 3 fasci buoni in catasta',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','04/12/2026'],['Risorsa','MAG01 Marco'],['Compiti','i 3 PUTAWAY del ferro']],
     attesa:'F-01 con due fasci, F-02 con quello da 800. GR-ZONE vuota; i 200 kg restano in Q-ZONE. Nessuna scrittura: il ferro era già in contabilità.',nota:rf,fatto:function(h){return fatti(compiti(h,'PUTAWAY',entrataAcq(acquisto(h))),3);}},
    {g:'5 · Acquisto del ferro',data:'05/12/2026',titolo:'Quarantena: decidi sui 200 kg schiacciati',contabile:true,dove:{ep:M+'bloccato'},percorso:'WMS → Merce bloccata e danneggiata → Decisione sulla merce in quarantena',
     campi:[['UdC in quarantena','quella da 200 kg di FERRO'],['Esito del controllo','tubi schiacciati, non riparabili'],['Pulsante','Rottama: da buttare (555)'],['Data','05/12/2026']],
     attesa:'D 69 Rottamazioni e merce danneggiata / A 12 Ferro 190 (200 × 0,95). Il ferro esce dal magazzino e diventa un costo. Se il controllo avesse detto «buona», si sbloccava (343) e tornava a scaffale.',
     nota:'Il trasporto era a nostro rischio (franco partenza): il fornitore fattura tutti i 3.000 kg.',fatto:function(h){return reg(h,'ROTTAMAZIONE','2026-12-05');}},
    {g:'5 · Acquisto del ferro',data:'05/12/2026',titolo:'MIRO: registra la fattura del ferro',contabile:true,dove:{ep:A+'fatture'},percorso:'MM → Fatture fornitore',campi:[['Ordine','4500000001'],['Numero fattura','FR-2026-871'],['Prezzo','vuoto = quello dell’ordine'],['Data','05/12/2026']],
     attesa:'D 22 3.000 + D 14 IVA 660 / A 20 Acciaierie Umbre 3.660. Il conto 22 torna a zero.',fatto:function(h){return (h.S.fattureFornitore || []).some(function(f){return String(f.rif||'').trim().toUpperCase()==='FR-2026-871';});}},
    {g:'5 · Acquisto del ferro',data:'05/12/2026',titolo:'ME21N: riordino urgente di 500 kg',dove:{ep:A+'ordini'},percorso:'MM → Ordini d’acquisto e rilascio',campi:[['Fornitore','F100'],['Materiale','FERRO'],['Quantità','500'],['Prezzo','1,08 (consegna urgente)'],['Data','05/12/2026']],
     attesa:'Ordine 4500000002 da 540 €. Con 2.800 kg buoni ne restano solo 240 dopo il taglio: si ricostituisce la scorta di sicurezza. Nessuna scrittura.',fatto:function(h){return !!riordino(h);}},
    {g:'5 · Acquisto del ferro',data:'06/12/2026',titolo:'MIGO 101: ricevi i 500 kg urgenti',contabile:true,dove:{ep:A+'entrate'},percorso:'MM → Entrata merci',campi:[['Ordine','4500000002'],['Numero DDT','DDT-AU-5530'],['Lotto (colata)','COL-1206'],['Danneggiati','0'],['Data','06/12/2026']],
     attesa:'D 12 475 + D 63 65 / A 22 540. Un fascio da 500 kg in GR-ZONE.',fatto:function(h){var o=riordino(h);return !!o && o.entrato===500;}},
    {g:'5 · Acquisto del ferro',data:'06/12/2026',titolo:'RF: metti a dimora il fascio urgente',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','06/12/2026'],['Compiti','il PUTAWAY del ferro']],
     attesa:'Strategia «aggiunta a scorta esistente»: il fascio va in F-02, accanto a quello da 800. Le due colate restano distinte.',nota:rf,fatto:function(h){return fatti(compiti(h,'PUTAWAY',entrataAcq(riordino(h))),1);}},
    {g:'5 · Acquisto del ferro',data:'06/12/2026',titolo:'MIRO: fattura del riordino',contabile:true,dove:{ep:A+'fatture'},percorso:'MM → Fatture fornitore',campi:[['Ordine','4500000002'],['Numero fattura','FR-2026-902'],['Data','06/12/2026']],
     attesa:'D 22 540 + D 14 118,80 / A 20 658,80.',fatto:function(h){return (h.S.fattureFornitore || []).some(function(f){return String(f.rif||'').trim().toUpperCase()==='FR-2026-902';});}},
    // ── 6 · taglio ──
    {g:'6 · Stadio 1: taglio',data:'07/12/2026',titolo:'CO01: ordine di taglio per 320 kit',dove:{ep:P+'ordini'},percorso:'PP → Ordini di produzione',campi:[['Materiale','SL-TAGLIO'],['Quantità','320'],['Data','07/12/2026']],
     attesa:'Ordine 1000001: componente 2.560 kg di ferro; costo pianificato 4.672 (320 × 14,60). Ne tagliamo 20 in più delle 300 transenne: resteranno a scorta. Nessuna scrittura.',fatto:function(h){var o=prod(h,'SL-TAGLIO');return !!o && o.qta===320;}},
    {g:'6 · Stadio 1: taglio',data:'07/12/2026',titolo:'WMS: porta il ferro alla linea',dove:{ep:M+'compiti'},percorso:'WMS → Compiti di magazzino → Approvvigionamento della produzione',campi:[['Ordine','1000001 SL-TAGLIO'],['Quantità','vuoto = 2.560 kg da distinta'],['Data','07/12/2026']],
     attesa:'3 compiti STAGING dalla catasta (FIFO): F-01 1.000, F-01 1.000, F-02 560 → PSA-L1.',fatto:function(h){return compiti(h,'STAGING',diOrdine(h,'SL-TAGLIO')).length===3;}},
    {g:'6 · Stadio 1: taglio',data:'07/12/2026',titolo:'RF: conferma l’approvvigionamento del ferro',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','07/12/2026'],['Compiti','i 3 STAGING']],
     attesa:'2.560 kg nella PSA-L1; in F-02 restano 240 kg della colata COL-1204 e i 500 della COL-1206 (FIFO: si usa prima il ferro più vecchio). Giacenza contabile ancora 3.300: è uno spostamento.',nota:rf,fatto:function(h){return fatti(compiti(h,'STAGING',diOrdine(h,'SL-TAGLIO')),3);}},
    {g:'6 · Stadio 1: taglio',data:'07/12/2026',titolo:'261: consuma il ferro',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Prelievo per l’ordine',campi:[['Ordine','1000001'],['Quantità','2560'],['Data','07/12/2026']],
     attesa:'D 70 Consumi di materie prime / A 12 Ferro 2.432 (2.560 × 0,95). PSA-L1 vuota.',fatto:function(h){return evento(h,'SL-TAGLIO','261');}},
    {g:'6 · Stadio 1: taglio',data:'07/12/2026',titolo:'CO11N: conferma 80 ore di taglio',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Conferma delle ore',campi:[['Ordine','1000001'],['Attrezzaggio','0'],['Ore di lavorazione','80 (320 × 0,25)'],['Data','07/12/2026']],
     attesa:'80 h × 28 = 2.240: D 72 / A 75. È il lavoro del centro Taglio caricato sull’ordine, non la busta paga.',fatto:function(h){return evento(h,'SL-TAGLIO','CO11N');}},
    {g:'6 · Stadio 1: taglio',data:'08/12/2026',titolo:'101: versa a magazzino i 320 kit tagliati',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Entrata del prodotto',campi:[['Ordine','1000001'],['Pezzi','vuoto = 320'],['Data','08/12/2026']],
     attesa:'D 07 Magazzino semilavorati / A 73 4.672. WMS: 4 cassoni (100+100+100+20) in GR-ZONE con 4 compiti di messa a posto.',fatto:function(h){return evento(h,'SL-TAGLIO','101');}},
    {g:'6 · Stadio 1: taglio',data:'08/12/2026',titolo:'RF: metti a scaffale i cassoni di SL-TAGLIO',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','08/12/2026'],['Compiti','i 4 PUTAWAY di SL-TAGLIO']],
     attesa:'320 SL-TAGLIO negli scaffali (01-01-1 … 01-02-2). Prima scorta di semilavorato.',nota:rf,fatto:function(h){return fatti(compiti(h,'PUTAWAY',entrataDi(h,'SL-TAGLIO')),4);}},
    {g:'6 · Stadio 1: taglio',titolo:'Leggi la mappa delle ubicazioni',dove:{ep:M+'mappa'},percorso:'WMS → Mappa delle ubicazioni',campi:[['Catasta','F-01 vuota, F-02 con 240 + 500 kg di ferro'],['Scaffali','01-01-1, 01-01-2, 01-02-1 con 100 SL-TAGLIO; 01-02-2 con il cassone da 20'],['Clic su un’ubicazione','mostra UdC, quantità e data di entrata']],
     nota:'Spunta a mano dopo aver trovato il cassone da 20: nel passo dopo lo sposterai.'},
    {g:'6 · Stadio 1: taglio',data:'08/12/2026',titolo:'LT10: sposta il cassone da 20 in fondo al magazzino',dove:{ep:M+'compiti'},percorso:'WMS → Compiti di magazzino → Trasferimento tra ubicazioni',campi:[['Unità di carico','quella del cassone da 20 SL-TAGLIO in 01-02-2 (copiala dalla mappa)'],['Destinazione','03-05-2'],['Motivo','resti in fondo al magazzino'],['Data','08/12/2026']],
     attesa:'Un compito TRASF da 01-02-2 a 03-05-2. Nessuna scrittura: cambia il posto, non la quantità né il valore.',fatto:function(h){return compiti(h,'TRASF',function(t){return t.mat==='SL-TAGLIO';}).length>=1;}},
    {g:'6 · Stadio 1: taglio',data:'08/12/2026',titolo:'RF: conferma lo spostamento',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','08/12/2026'],['Compito','il TRASF del cassone']],
     attesa:'Il cassone è in 03-05-2; 01-02-2 è libera per lo stadio dopo.',nota:rf,fatto:function(h){return fatti(compiti(h,'TRASF',function(t){return t.mat==='SL-TAGLIO';}),1);}},
    {g:'6 · Stadio 1: taglio',titolo:'Stampa le etichette del cassone e dell’ubicazione',dove:{ep:M+'etichette'},percorso:'WMS → Etichette barcode e QR',campi:[['Etichette','unità di carico: trova quella del cassone spostato'],['Poi','ubicazioni: trova 03-05-2'],['Stampa','🖨️ (o salva in PDF)']],
     nota:'Con le etichette sul cassone e sullo scaffale la pistola legge i codici invece di farli digitare. Spunta a mano.'},
    // ── 7 · piega ──
    {g:'7 · Stadio 2: piega',data:'09/12/2026',titolo:'CO01: ordine di piega per 310 telai',dove:{ep:P+'ordini'},percorso:'PP → Ordini di produzione',campi:[['Materiale','SL-PIEGA'],['Quantità','310'],['Data','09/12/2026']],
     attesa:'Ordine 1000002: componente 310 SL-TAGLIO; costo pianificato 6.262 (310 × 20,20). Nessuna scrittura.',fatto:function(h){var o=prod(h,'SL-PIEGA');return !!o && o.qta===310;}},
    {g:'7 · Stadio 2: piega',data:'09/12/2026',titolo:'WMS: porta i kit tagliati alla linea',dove:{ep:M+'compiti'},percorso:'WMS → Compiti di magazzino → Approvvigionamento della produzione',campi:[['Ordine','1000002 SL-PIEGA'],['Quantità','vuoto = 310 pz'],['Data','09/12/2026']],
     attesa:'4 compiti STAGING dagli scaffali: 100 + 100 + 100 e 10 dal cassone in 03-05-2. Nel cassone ne restano 10.',fatto:function(h){return compiti(h,'STAGING',diOrdine(h,'SL-PIEGA')).length===4;}},
    {g:'7 · Stadio 2: piega',data:'09/12/2026',titolo:'RF: conferma l’approvvigionamento dei kit',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','09/12/2026'],['Compiti','i 4 STAGING'],['Attenzione','sull’ultimo compito si prelevano solo 10 pezzi dal cassone: la quantità del compito è già 10']],
     attesa:'310 SL-TAGLIO nella PSA-L1; 10 restano a scaffale.',nota:rf,fatto:function(h){return fatti(compiti(h,'STAGING',diOrdine(h,'SL-PIEGA')),4);}},
    {g:'7 · Stadio 2: piega',data:'09/12/2026',titolo:'261: consuma i 310 kit tagliati',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Prelievo per l’ordine',campi:[['Ordine','1000002'],['Quantità','310'],['Data','09/12/2026']],
     attesa:'D 71 Consumi di semilavorati / A 07 Magazzino semilavorati 4.526 (310 × 14,60). Scorta SL-TAGLIO: 10 pz.',fatto:function(h){return evento(h,'SL-PIEGA','261');}},
    {g:'7 · Stadio 2: piega',data:'09/12/2026',titolo:'CO11N: conferma 62 ore di piega',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Conferma delle ore',campi:[['Ordine','1000002'],['Attrezzaggio','0'],['Ore di lavorazione','62 (310 × 0,20)'],['Data','09/12/2026']],
     attesa:'62 h × 28 = 1.736: D 72 / A 75.',fatto:function(h){return evento(h,'SL-PIEGA','CO11N');}},
    {g:'7 · Stadio 2: piega',data:'10/12/2026',titolo:'101: versa a magazzino i 310 telai piegati',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Entrata del prodotto',campi:[['Ordine','1000002'],['Pezzi','vuoto = 310'],['Data','10/12/2026']],
     attesa:'D 07 / A 73 6.262. WMS: 4 cassoni (100+100+100+10) e 4 compiti di messa a posto.',fatto:function(h){return evento(h,'SL-PIEGA','101');}},
    {g:'7 · Stadio 2: piega',data:'10/12/2026',titolo:'RF: metti a scaffale i cassoni di SL-PIEGA',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','10/12/2026'],['Compiti','i 4 PUTAWAY di SL-PIEGA']],
     attesa:'310 SL-PIEGA a scaffale, accanto ai 10 SL-TAGLIO rimasti.',nota:rf,fatto:function(h){return fatti(compiti(h,'PUTAWAY',entrataDi(h,'SL-PIEGA')),4);}},
    // ── 8 · saldatura ──
    {g:'8 · Stadio 3: saldatura',data:'11/12/2026',titolo:'CO01: ordine di saldatura per 300 transenne',dove:{ep:P+'ordini'},percorso:'PP → Ordini di produzione',campi:[['Materiale','TR-STD'],['Quantità','300'],['Data','11/12/2026']],
     attesa:'Ordine 1000003: componente 300 SL-PIEGA; costo pianificato 9.420 (300 × 31,40). Nessuna scrittura.',fatto:function(h){var o=prod(h,'TR-STD');return !!o && o.qta===300;}},
    {g:'8 · Stadio 3: saldatura',data:'11/12/2026',titolo:'WMS: porta i telai alla linea di saldatura',dove:{ep:M+'compiti'},percorso:'WMS → Compiti di magazzino → Approvvigionamento della produzione',campi:[['Ordine','1000003 TR-STD'],['Quantità','vuoto = 300 pz'],['Data','11/12/2026']],
     attesa:'3 compiti STAGING da 100 telai ciascuno.',fatto:function(h){return stagingOk(h,'TR-STD',3);}},
    {g:'8 · Stadio 3: saldatura',data:'11/12/2026',titolo:'RF: conferma l’approvvigionamento dei telai',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','11/12/2026'],['Compiti','i 3 STAGING']],attesa:'300 SL-PIEGA nella PSA-L1; 10 restano a scaffale.',nota:rf,
     fatto:function(h){return stagingFatto(h,'TR-STD',3);}},
    {g:'8 · Stadio 3: saldatura',data:'11/12/2026',titolo:'261: consuma i 300 telai',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Prelievo per l’ordine',campi:[['Ordine','1000003'],['Quantità','300'],['Data','11/12/2026']],
     attesa:'D 71 / A 07 6.060 (300 × 20,20). Scorta SL-PIEGA: 10 pz.',fatto:function(h){return evento(h,'TR-STD','261');}},
    {g:'8 · Stadio 3: saldatura',data:'11/12/2026',titolo:'CO11N: conferma 120 ore di saldatura',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Conferma delle ore',campi:[['Ordine','1000003'],['Attrezzaggio','0'],['Ore di lavorazione','120 (300 × 0,40)'],['Data','11/12/2026']],
     attesa:'120 h × 28 = 3.360: D 72 / A 75.',fatto:function(h){return evento(h,'TR-STD','CO11N');}},
    {g:'8 · Stadio 3: saldatura',data:'12/12/2026',titolo:'101: carica a magazzino le 300 transenne',contabile:true,dove:{ep:P+'avanzamento'},percorso:'PP → Prelievi, conferme, entrate → Entrata del prodotto',campi:[['Ordine','1000003'],['Pezzi','vuoto = 300'],['Data','12/12/2026']],
     attesa:'D 13 Prodotti finiti / A 73 9.420. WMS: 6 pallet da 50 in GR-ZONE. Gli ordini di Beta e Delta ora sono confermati per intero (180 e 120).',fatto:function(h){return evento(h,'TR-STD','101');}},
    {g:'8 · Stadio 3: saldatura',data:'12/12/2026',titolo:'RF: metti a scaffale i 6 pallet di transenne',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','12/12/2026'],['Compiti','i 6 PUTAWAY di TR-STD']],
     attesa:'300 TR-STD a scaffale, pronte per il prelievo. Nessuna scrittura.',nota:rf,fatto:function(h){return fatti(compiti(h,'PUTAWAY',entrataDi(h,'TR-STD')),6);}},
    {g:'8 · Stadio 3: saldatura',titolo:'Controlla le scorte nei tre stadi',dove:{ep:M+'monitor'},percorso:'WMS → Monitor del magazzino; poi FI → Bilancio di verifica',
     campi:[['Ferro','740 kg in catasta F-02 (due colate) → conto 12: 703'],['SL-TAGLIO','10 pz → 146'],['SL-PIEGA','10 pz → 202 (conto 07: 348)'],['TR-STD','300 pz → conto 13: 9.420'],['Quadratura','quantità IM = WMS per ogni materiale; aree interim vuote']],
     nota:'Le scorte intermedie servono a non fermare lo stadio dopo se quello prima si blocca. Spunta a mano dopo il controllo.'},
    // ── 9 · consegna ──
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'VL01N: consegna per Beta',dove:{ep:V+'consegne'},percorso:'SD → Consegne',campi:[['Ordine','10000001 Beta 180 TR-STD'],['Data','14/12/2026']],
     attesa:'Consegna 80000001: 4 compiti PICK (50+50+50+30) verso GI-ZONE. Nessuna uscita merci e nessuna scrittura.',fatto:function(h){return !!consegna(h,'BETA-180');}},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'VL01N: consegna per Delta',dove:{ep:V+'consegne'},percorso:'SD → Consegne',campi:[['Ordine','10000002 Delta 120 TR-STD'],['Data','14/12/2026']],
     attesa:'Consegna 80000002: 3 compiti PICK (20 dal pallet già toccato da Beta, poi 50 + 50).',fatto:function(h){return !!consegna(h,'DELTA-120');}},
    {g:'9 · Consegna con picking',titolo:'Stampa la lista di prelievo',dove:{ep:X+'prelievo'},percorso:'WMS → Spedizione → Lista di prelievo',campi:[['Consegne','80000001 Beta e 80000002 Delta'],['Leggi','ubicazione, UdC e quantità di ogni riga, nell’ordine del percorso'],['Stampa','🖨️ (il carrellista la porta con sé)']],
     nota:'Spunta a mano. Con la lista o con la pistola il risultato è lo stesso: ogni riga è un compito PICK da confermare.'},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'RF: preleva i 7 pallet (FIFO)',dove:{ep:M+'rf'},percorso:'WMS → Pistola RF → Compiti',campi:[['Data di lavoro','14/12/2026'],['Compiti','i 7 PICK, nessuna differenza di quantità']],
     attesa:'300 TR-STD in GI-ZONE, scaffali vuoti di transenne. Giacenza contabile ancora 300: nessun costo del venduto finché la merce non parte.',nota:rf,
     fatto:function(h){var b=consegna(h,'BETA-180'),d=consegna(h,'DELTA-120');return !!b && !!d && fatti(compiti(h,'PICK',function(t){return t.consegna===b.numero || t.consegna===d.numero;}),7);}},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'Imballa Beta in 4 colli SSCC',dove:{ep:X+'imballo'},percorso:'WMS → Imballo e etichette SSCC',campi:[['Consegna','80000001'],['Imballo','EUR'],['Pezzi per collo','50'],['Data','14/12/2026']],
     attesa:'4 colli (50+50+50+30) con SSCC univoci. Nessuna scrittura.',fatto:function(h){var c=consegna(h,'BETA-180');return !!c && ((h.S.sped || {}).colli || []).filter(function(x){return x.consegna===c.numero;}).length===4;}},
    {g:'9 · Consegna con picking',data:'14/12/2026',titolo:'Imballa Delta in 3 colli SSCC',dove:{ep:X+'imballo'},percorso:'WMS → Imballo e etichette SSCC',campi:[['Consegna','80000002'],['Imballo','EUR'],['Pezzi per collo','40'],['Data','14/12/2026']],
     attesa:'3 colli da 40.',fatto:function(h){var c=consegna(h,'DELTA-120');return !!c && ((h.S.sped || {}).colli || []).filter(function(x){return x.consegna===c.numero;}).length===3;}},
    {g:'9 · Consegna con picking',data:'15/12/2026',titolo:'Crea un trasporto per le due consegne',dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Crea il trasporto',campi:[['Consegne','80000001, 80000002'],['Vettore','V10 Trasporti Toscani'],['Targa fittizia','AA000AA'],['Autista fittizio','Mario Esempio'],['Data di carico','15/12/2026']],
     attesa:'Un camion, due clienti. Nessuna scrittura.',fatto:function(h){var b=consegna(h,'BETA-180');return !!b && ((h.S.sped || {}).trasporti || []).some(function(t){return t.consegne.indexOf(b.numero)>=0;});}},
    {g:'9 · Consegna con picking',data:'15/12/2026',titolo:'Carica i 7 colli leggendo gli SSCC',dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Carico (oppure Pistola RF → Carico)',campi:[['SSCC','copia un codice alla volta dalla tabella Imballo e SSCC'],['Data','15/12/2026'],['Ripetizioni','7, una per collo']],
     attesa:'7/7 colli caricati. Un collo letto due volte viene rifiutato.',fatto:function(h){var cs=((h.S.sped || {}).colli || []);return cs.length>=7 && cs.every(function(x){return !!x.caricato;});}},
    {g:'9 · Consegna con picking',data:'15/12/2026',titolo:'Partenza: uscita merci 601 e DDT',contabile:true,dove:{ep:X+'trasporti'},percorso:'WMS → Trasporti e carico → Fine carico e uscita merci',campi:[['Trasporto','quello appena creato'],['Data di partenza','15/12/2026']],
     attesa:'Due scritture: D 41 Costo del venduto / A 13 Prodotti finiti 5.652 (Beta, 180 × 31,40) e 3.768 (Delta, 120 × 31,40). Nascono i DDT. Transenne a magazzino: 0.',
     fatto:function(h){var b=consegna(h,'BETA-180'),d=consegna(h,'DELTA-120');return !!b && !!d && b.pgi==='2026-12-15' && d.pgi==='2026-12-15';}},
    {g:'9 · Consegna con picking',titolo:'Reclamo simulato: da quale ferro vengono le transenne di Beta?',dove:{ep:M+'lotti'},percorso:'WMS → Lotti, numeri di serie e tracciabilità → Reclamo di un cliente',
     campi:[['Consegna','80000001 Beta'],['Risali','TR-STD lotto L1000003 → SL-PIEGA L1000002 → SL-TAGLIO L1000001 → ferro colata COL-1204, Acciaierie Umbre'],['Poi a valle','premi «Traccia» sulla colata COL-1204: arriva a Beta e a Delta']],
     nota:'Se la colata fosse difettosa, sapremmo subito quali clienti avvisare. La colata COL-1206 non è nelle transenne: è ancora in catasta. Spunta a mano.'},
    // ── 10 · fatture e banca ──
    {g:'10 · Fatture e anticipo',data:'15/12/2026',titolo:'VF01: fattura Beta',contabile:true,dove:{ep:V+'fatture'},percorso:'SD → Fatturazione',campi:[['Consegna','80000001'],['Data','15/12/2026']],
     attesa:'D 11 Beta 12.912,48 + D 47 Sconti 216 / A 40 Ricavi 10.800 + A 21 IVA 2.328,48. Provvigione all’agente 3%: D 57 / A 26 317,52.',fatto:function(h){return !!fattura(h,'BETA-180');}},
    {g:'10 · Fatture e anticipo',data:'15/12/2026',titolo:'VF01: fattura Delta',contabile:true,dove:{ep:V+'fatture'},percorso:'SD → Fatturazione',campi:[['Consegna','80000002'],['Data','15/12/2026']],
     attesa:'D 11 Delta 8.608,32 + D 47 144 / A 40 7.200 + A 21 1.552,32. Provvigione D 57 / A 26 211,68.',fatto:function(h){return !!fattura(h,'DELTA-120');}},
    {g:'10 · Fatture e anticipo',data:'15/12/2026',titolo:'Trasmetti le due fatture allo SdI',dove:{ep:F+'sdi'},percorso:'FI → Fattura elettronica (SdI)',campi:[['Documento','prima la fattura Beta, poi quella Delta'],['Data di invio','15/12/2026']],
     attesa:'Due ricevute di consegna. Da ora una fattura sbagliata non si storna più: serve la nota di credito.',fatto:function(h){var b=fattura(h,'BETA-180'),d=fattura(h,'DELTA-120');return !!b && !!d && !!b.sdi && !!d.sdi;}},
    {g:'10 · Fatture e anticipo',data:'16/12/2026',titolo:'Anticipo su fattura: la banca anticipa l’80% di Beta',contabile:true,dove:{ep:T+'anticipi'},percorso:'Tesoreria → Anticipo su fatture',campi:[['Fattura','quella di Beta (12.912,48, scade il 14/01/2027)'],['Percentuale','80'],['Commissione','30'],['Data','16/12/2026']],
     attesa:'Anticipo 10.329,98: D 10 Banca 10.299,98 + D 58 Commissione 30 / A 38 Banca c/anticipi su fatture 10.329,98. Il credito verso Beta resta aperto: la fattura è la garanzia del prestito.',
     fatto:function(h){return (((h.S.tes || {}).anticipi) || []).some(function(x){return x.data==='2026-12-16';});}},
    {g:'10 · Fatture e anticipo',data:'17/12/2026',titolo:'F-53: paga il ferro',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Fatture passive e pagamenti → Pagamento a un fornitore',campi:[['Fornitore','F100 Acciaierie Umbre'],['Importo','vuoto = 4.318,80 (le due fatture del ferro)'],['Data','17/12/2026']],
     attesa:'D 20 / A 10 4.318,80 (3.660 + 658,80). Si paga prima della scadenza (60 giorni) grazie all’anticipo.',fatto:function(h){return paga(h,'F100','2026-12-17');}},
    {g:'10 · Fatture e anticipo',data:'18/12/2026',titolo:'F-53: paga i macchinari',contabile:true,dove:{ep:F+'passive'},percorso:'FI → Fatture passive e pagamenti → Pagamento a un fornitore',campi:[['Fornitore','F300 Macchine Alfa'],['Importo','vuoto = 52.460'],['Data','18/12/2026']],
     attesa:'D 20 / A 10 52.460. Debiti verso fornitori a zero; banca 32.321,18.',fatto:function(h){return paga(h,'F300','2026-12-18');}},
    // ── 11 · sopravvenienza ──
    {g:'11 · Sopravvenienza',data:'21/12/2026',titolo:'L’assicurazione riconosce un indennizzo',contabile:true,dove:{ep:F+'sopravvenienze'},percorso:'FI → Sopravvenienze attive',
     campi:[['Compagnia','F400 Assicurazioni Omega'],['Riferimento','LIQ-4471'],['Evento','indennizzo per il sinistro del furgone del 10/12'],['Importo','500'],['Data','21/12/2026']],
     attesa:'D 09 Crediti verso compagnie di assicurazione / A 84 Sopravvenienze attive 500. Fuori campo IVA: nessuna fattura.',
     nota:'È un provento che non nasce dalla gestione caratteristica e non era previsto: per questo è una sopravvenienza attiva (nel bilancio, «altri ricavi e proventi» A5).',fatto:function(h){return (h.S.sopravvenienze || []).some(function(x){return x.rif==='LIQ-4471';});}},
    {g:'11 · Sopravvenienza',data:'28/12/2026',titolo:'Incassa l’indennizzo',contabile:true,dove:{ep:F+'sopravvenienze'},percorso:'FI → Sopravvenienze attive → Incasso dell’indennizzo',campi:[['Indennizzo','LIQ-4471'],['Data','28/12/2026']],
     attesa:'D 10 / A 09 500. Il ricavo era già nel conto 84: l’incasso non lo raddoppia.',fatto:function(h){return (h.S.sopravvenienze || []).some(function(x){return x.rif==='LIQ-4471' && x.incassato;});}},
    // ── 12 · cessioni ──
    {g:'12 · Rivendita dei macchinari',data:'22/12/2026',titolo:'Vendi il carrello elevatore: minusvalenza',contabile:true,dove:{ep:K+'cessione'},percorso:'FI → Cespiti → Cessione di un cespite',campi:[['Cespite','CE-0004 Carrello elevatore elettrico'],['Acquirente','C600 Usato Epsilon'],['Prezzo','10500'],['IVA %','22'],['Data','22/12/2026']],
     attesa:'Prima la quota di dicembre: 12.000 × 20% × 1/12 = 200 (D 50 / A 04). Poi la vendita: D 11 12.810 + D 04 200 + D 46 Minusvalenza 1.300 / A 03 12.000 + A 21 2.310. Valore netto 11.800 > prezzo 10.500.',
     fatto:function(h){var c=cesp(h,'Carrello elevatore elettrico');return !!c && !!c.cessione && !!c.cessione.contabile;}},
    {g:'12 · Rivendita dei macchinari',data:'22/12/2026',titolo:'Vendi la sega circolare: plusvalenza',contabile:true,dove:{ep:K+'cessione'},percorso:'FI → Cespiti → Cessione di un cespite',campi:[['Cespite','CE-0005 Sega circolare'],['Acquirente','C600'],['Prezzo','2800'],['IVA %','22'],['Data','22/12/2026']],
     attesa:'Quota di dicembre 2.000 × 10% × 1/12 = 16,67 (D 50 / A 02). Vendita: D 11 3.416 + D 02 16,67 / A 01 2.000 + A 21 616 + A 45 Plusvalenza 816,67. Prezzo 2.800 > valore netto 1.983,33.',
     fatto:function(h){var c=cesp(h,'Sega circolare');return !!c && !!c.cessione && !!c.cessione.contabile;}},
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
     attesa:'1.200 × 334 / 365 giorni = 1.098,08 di competenza del 2027: D 06 Risconti attivi / A 83 Assicurazioni 1.098,08. Nel 2026 resta un costo di 101,92 (31 giorni).',fatto:function(h){var x=ass(h,'risconto-attivo');return !!x && x.conto==='83';}},
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'Rateo passivo sul fitto del capannone',contabile:true,dove:{ep:H+'assestamenti'},percorso:'FI → IVA, imposte, chiusura → Ratei e risconti',
     campi:[['Tipo','Rateo passivo'],['Conto','86 Fitti passivi'],['Descrizione','fitto capannone, trimestre posticipato'],['Importo','3000'],['Periodo','dal 01/12/2026 al 28/02/2027'],['Data','31/12/2026']],
     attesa:'Il fitto del trimestre dicembre–febbraio si paga a fine febbraio, ma dicembre è del 2026: 3.000 × 31 / 90 = 1.033,33. D 86 Fitti passivi / A 39 Ratei passivi.',fatto:function(h){var x=ass(h,'rateo-passivo');return !!x && x.conto==='86';}},
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'AFAB: ammortamenti di dicembre',contabile:true,dove:{ep:K+'ammortamenti'},percorso:'FI → Cespiti → Ammortamenti',campi:[['Data di registrazione','31/12/2026']],
     attesa:'Una mensilità per le tre macchine rimaste: taglierina 15.000 × 10% / 12 = 125 · piegatubi 66,67 · saldatrice 50 = 241,67 (D 50 / A 02). Carrello e sega sono già ammortizzati fino alla cessione.',
     nota:'Il fisco ammette nel primo anno metà del coefficiente: 750, 400, 300. La quota di bilancio è più bassa: nessuna variazione fiscale.',dopo:'Nel giornale il programma scrive una coppia di righe per cespite (D 50 125 / A 02 125, poi 66,67 e 50); nel laboratorio di ragioneria puoi ricostruirla così oppure con un’unica riga D 50 241,67 / A 02 241,67. Se trovi 20% invece di 10% hai scritto un’aliquota diversa all’acquisto.',fatto:function(h){var c=cesp(h,'Taglierina a nastro');return !!c && c.ammortamenti.some(function(a){return a.data==='2026-12-31';});}},
    {g:'14 · Inventario di fine anno',titolo:'Classificazione ABC dei materiali',dove:{ep:I+'abc'},percorso:'WMS → Inventari → Classificazione ABC',campi:[['Criterio','valore dei consumi e delle vendite di dicembre a costo standard'],['Risultato','TR-STD in classe A; leggi la classe dei semilavorati e del ferro e quante conte l’anno prevede']],
     nota:'Si contano più spesso i materiali di classe A. Spunta a mano.'},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'LI01N: documento d’inventario delle ubicazioni occupate',dove:{ep:I+'documenti'},percorso:'WMS → Inventari → Documenti d’inventario → Crea',
     campi:[['Tipo','Inventario per ubicazioni scelte'],['Ubicazioni','F-02, 01-02-2, 03-05-2 (le tre occupate: controllale sulla mappa)'],['Tolleranza','20'],['Data','31/12/2026']],
     attesa:'Documento con 4 posizioni: F-02 due fasci (colate COL-1204 e COL-1206), 01-02-2 SL-PIEGA, 03-05-2 SL-TAGLIO. Nessuna scrittura.',fatto:function(h){return !!inv(h);}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'Attiva l’inventario e stampa la lista di conta',dove:{ep:I+'documenti'},percorso:'WMS → Inventari → Documenti → Attiva; poi Lista di conta da stampare',campi:[['Data di riferimento','31/12/2026'],['Lista','conta cieca: le quantità a sistema non si vedono']],
     attesa:'Le tre ubicazioni sono bloccate: niente prelievi né messe a posto finché non si chiude.',fatto:function(h){var d=inv(h);return !!d && d.stato!=='creato';}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'LI11N: registra la conta (manca un kit tagliato)',dove:{ep:I+'documenti'},percorso:'WMS → Inventari → Documenti → Registra la conta',
     campi:[['F-02 colata COL-1204','240'],['F-02 colata COL-1206','500'],['01-02-2 SL-PIEGA','10'],['03-05-2 SL-TAGLIO','9 (ne trovi uno in meno)'],['Contato da','il tuo nome']],
     attesa:'Differenza −1 SL-TAGLIO × 14,60 = 14,60 €: sotto la tolleranza di 20, nessuna riconta.',fatto:function(h){var d=inv(h);return !!d && ['contato','chiuso'].indexOf(d.stato)>=0;}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'LI20: chiudi l’inventario nel WMS',dove:{ep:I+'documenti'},percorso:'WMS → Inventari → Documenti → Chiudi nel WMS',campi:[['Data','31/12/2026']],
     attesa:'03-05-2 ora riporta 9 pezzi; il pezzo mancante va nella zona differenze 999. Ubicazioni sbloccate. Ancora nessuna scrittura.',fatto:function(h){var d=inv(h);return !!d && d.stato==='chiuso';}},
    {g:'14 · Inventario di fine anno',data:'31/12/2026',titolo:'LI21: registra la differenza in contabilità',contabile:true,dove:{ep:I+'differenze'},percorso:'WMS → Inventari → Differenze inventariali → Registra',campi:[['Data','31/12/2026']],
     attesa:'Movimento 711: D 65 Differenze inventariali / A 07 Magazzino semilavorati 14,60. Ora la contabilità dice quello che c’è davvero: 9 SL-TAGLIO.',fatto:function(h){return reg(h,'DIFFERENZA_INVENTARIO','2026-12-31');}},
    {g:'14 · Inventario di fine anno',titolo:'Valorizza la rimanenza di ferro con i quattro metodi',dove:{ep:I+'valorizzazione'},percorso:'WMS → Inventari → Valorizzazione delle rimanenze',
     campi:[['Materiale','FERRO, 740 kg'],['FIFO','restano gli acquisti più recenti: 240 × 1,00 + 500 × 1,08 = 780'],['LIFO','restano i più vecchi: 740 × 1,00 = 740'],['Costo medio ponderato','748,97 (prezzo medio (2.800 × 1,00 + 500 × 1,08) ÷ 3.300 kg = 1,0121 €/kg)'],['Costo standard (in bilancio)','740 × 0,95 = 703']],
     nota:'Il bilancio di questo sistema tiene il magazzino a costo standard: le differenze verso il prezzo pagato sono nel conto 63. Spunta a mano.'},
    {g:'14 · Inventario di fine anno',titolo:'KPI di magazzino di dicembre',dove:{ep:Z+'kpi'},percorso:'WMS → Innovazione → KPI di magazzino',campi:[['Leggi','accuratezza dell’inventario, ordini perfetti, tempo dal ricevimento allo scaffale, compiti per risorsa']],
     nota:'Facoltativo: spunta a mano dopo la lettura.'},
    {g:'14 · Ratei, risconti, ammortamenti',data:'31/12/2026',titolo:'KO88: chiudi i tre ordini di produzione',dove:{ep:C+'chiusura'},percorso:'CO → Chiusura degli ordini e varianze → Varianze e liquidazione',campi:[['Data','31/12/2026']],
     attesa:'Varianza zero sui tre ordini: ferro, kit e ore effettivi uguali allo standard. Gli ordini passano a CLSD. Nessuna scrittura.',
     nota:'Se avessimo confermato ore in più, la differenza andrebbe sul conto 61 Varianze di produzione.',fatto:function(h){return ['SL-TAGLIO','SL-PIEGA','TR-STD'].every(function(m){var o=prod(h,m);return !!o && !!o.liquidazione;});}},
    // ── 15 · IVA, imposte, chiusura ──
    {g:'15 · IVA, imposte e chiusura',data:'31/12/2026',titolo:'Liquida l’IVA di dicembre',contabile:true,dove:{ep:H+'iva'},percorso:'FI → IVA, imposte, chiusura → Liquidazione IVA',campi:[['Periodo','2026-12'],['Data','31/12/2026']],
     attesa:'A debito 6.806,80 (vendite 3.880,80 + cessioni 2.926) − a credito 10.238,80 (macchine 9.460 + ferro 660 + riordino 118,80) = credito 3.432 riportato al 2027. Si chiudono i due conti IVA contro l’Erario: D 21 6.806,80 / A 14 10.238,80 / D 25 Erario c/IVA 3.432 (il credito sta sull’Erario, non resta sul 14).',fatto:function(h){return ((h.S.chiusura || {}).iva || []).some(function(x){return x.periodo==='2026-12';});}},
    {g:'15 · IVA, imposte e chiusura',data:'31/12/2026',titolo:'Calcola e registra IRES e IRAP',contabile:true,dove:{ep:H+'imposte'},percorso:'FI → IVA, imposte, chiusura → Imposte',campi:[['Esercizio','2026'],['Altre variazioni','0 e 0'],['Aliquote','IRES 24 · IRAP 3,9'],['Data','31/12/2026']],
     attesa:'Risultato prima delle imposte 2.573,32. IRES 24% = 617,60 (D 56 / A 23). IRAP 3,9% sul valore della produzione 2.573,32 = 100,36 (D 52 / A 35). Utile netto 1.855,36.',
     fatto:function(h){return ((h.S.chiusura || {}).imposte || []).some(function(x){return x.anno==='2026';});}},
    {g:'15 · IVA, imposte e chiusura',titolo:'Leggi il conto economico di dicembre',dove:{ep:H+'chiusura'},percorso:'FI → IVA, imposte, chiusura → Chiusura dell’esercizio (prospetti)',
     campi:[['Vendite','ricavi 18.000 − sconti 360 = 17.640; costo del venduto 9.420'],['Produzione','i tre ordini consumano ferro 2.432 + semilavorati 10.586 + ore 7.336 = 20.354, pareggiati dall’output 20.354 (varianza zero); le ore accreditate ai centri (75: 7.336) compensano il costo vero del personale'],['Magazzino','rottamazione del ferro schiacciato 190 · differenza inventariale 14,60 · differenze prezzo del ferro 215 (150 + 65)'],['Altro','paghe 10.426,96 · ammortamenti 458,34 · minusvalenza 1.300 · plusvalenza 816,67 · sopravvenienza 500 · fitto 1.033,33 · assicurazione 101,92 · provvigioni 529,20 · commissione 30'],['Risultato','prima delle imposte 2.573,32 − IRES 617,60 − IRAP 100,36 = utile 1.855,36']],
     nota:'Spunta a mano dopo aver letto. I controlli prima della chiusura devono essere tutti verdi.'},
    {g:'15 · IVA, imposte e chiusura',data:'31/12/2026',titolo:'Chiudi l’esercizio 2026',contabile:true,dove:{ep:H+'chiusura'},percorso:'FI → IVA, imposte, chiusura → Chiusura dell’esercizio',campi:[['Esercizio','2026'],['Chiudi anche con avvertenze','no']],
     attesa:'Epilogo dei costi e dei ricavi nel conto 90; utile: D 90 / A 32 Utile d’esercizio 1.855,36; chiusura delle attività e passività nel 91. Dopo, nessuna scrittura con data 2026.',
     nota:'Il pannello chiede di ricostruire tutti e tre i documenti della chiusura: l’epilogo dei costi e dei ricavi, la rilevazione dell’utile e la chiusura delle attività e passività nello stato patrimoniale finale. Per epilogo e chiusura puoi scrivere una riga per conto oppure una riga riepilogativa per lato (totale costi, totale ricavi; totale attività, totale passività): conta che la scrittura quadri con i saldi. Poi confronta con il libro giornale.',fatto:function(h){return !!(h.S.chiusure || {})['2026'];}},
    // ── 16 · riapertura e gennaio ──
    {g:'16 · Riapertura e gennaio',data:'01/01/2027',titolo:'Riapri i conti al 1° gennaio 2027',contabile:true,dove:{ep:H+'riapertura'},percorso:'FI → IVA, imposte, chiusura → Riapertura',campi:[['Nuovo esercizio','2027'],['Data','01/01/2027']],
     attesa:'D attività / A 92 e D 92 / A passività per 99.269,38: macchine 29.000 (fondo 241,67), risconto 1.098,08, semilavorati 333,40, ferro 703, banca 51.790,42, credito Beta 12.912,48, IVA a credito 3.432; capitale 80.000, utile 1.855,36, anticipo bancario 10.329,98, rateo 1.033,33, debiti verso INPS, Erario, INAIL, agenti, TFR e imposte.',
     fatto:function(h){var c=(h.S.chiusure || {})['2026'];return !!c && !!c.riapertura;}},
    {g:'16 · Riapertura e gennaio',data:'01/01/2027',titolo:'Storna il risconto e il rateo',contabile:true,dove:{ep:H+'assestamenti'},percorso:'FI → IVA, imposte, chiusura → Ratei e risconti → Storno al 1° gennaio',campi:[['Data dello storno','01/01/2027']],
     attesa:'D 83 Assicurazioni / A 06 Risconti attivi 1.098,08 · D 39 Ratei passivi / A 86 Fitti passivi 1.033,33. Il 2027 ha così 11 mesi di polizza; quando a febbraio arriverà la fattura del fitto (3.000), al 2027 resteranno 1.966,67.',
     fatto:function(h){return reg(h,'STORNO_ASSESTAMENTI','2027-01-01');}},
    {g:'16 · Riapertura e gennaio',data:'14/01/2027',titolo:'F-28: Beta paga la fattura alla scadenza',contabile:true,dove:{ep:V+'incassi'},percorso:'SD → Incassi e partite',campi:[['Cliente','C100 Beta Costruzioni'],['Importo','12912,48'],['Riferimento','SALDO FATTURA BETA'],['Data valuta','14/01/2027']],
     attesa:'D 10 / A 11 12.912,48. Il credito verso Beta va a zero.',fatto:function(h){return reg(h,'INCASSO','2027-01-14');}},
    {g:'16 · Riapertura e gennaio',data:'14/01/2027',titolo:'La banca si ripaga l’anticipo con gli interessi',contabile:true,dove:{ep:T+'anticipi'},percorso:'Tesoreria → Anticipo su fatture → Estingui l’anticipo',campi:[['Anticipo','ANT-001 Beta'],['Interessi','25'],['Data','14/01/2027']],
     attesa:'D 38 Banca c/anticipi 10.329,98 + D 60 Interessi passivi 25 / A 10 10.354,98. Il debito verso la banca è chiuso.',fatto:function(h){return (((h.S.tes || {}).anticipi) || []).some(function(x){return !!x.estinto;});}},
    {g:'16 · Riapertura e gennaio',data:'18/01/2027',titolo:'F24: versa ritenute e contributi di dicembre',contabile:true,dove:{ep:Y+'contabilita'},percorso:'Paghe → Registrazione, stipendi e F24 → F24',campi:[['Periodo','2026-12'],['Data di versamento','18/01/2027']],
     attesa:'D 29 Erario 972,16 + D 28 INPS 2.956,71 / A 10 3.928,87. Banca 50.419,05.',nota:'Il 16 gennaio 2027 è sabato: la scadenza slitta al lunedì 18. Nell’F24 c’è solo il codice 1001 (IRPEF): le addizionali regionali (3802) e comunali (3848, acconto 3847) compariranno negli F24 del 2027, dopo ogni rata trattenuta in busta.',fatto:function(h){return reg(h,'F24');}},
    {g:'16 · Riapertura e gennaio',data:'30/04/2027',titolo:'L’assemblea approva il bilancio e destina l’utile',contabile:true,dove:{ep:H+'riapertura'},percorso:'FI → IVA, imposte, chiusura → Riapertura → Destinazione dell’utile',campi:[['A riserva legale %','5'],['Data della delibera','30/04/2027']],
     attesa:'D 32 Utile 1.855,36 / A 33 Riserva legale 92,77 + A 30 Riserve 1.762,59.',fatto:function(h){return reg(h,'DESTINAZIONE_UTILE');}},
    {g:'16 · Riapertura e gennaio',titolo:'Verifica finale',dove:{ep:F+'bilancio'},percorso:'FI → Contabilità → Bilancio di verifica; WMS → Monitor',
     campi:[['Banca','31/12/2026: 51.790,42 · dopo il 18/01/2027: 50.419,05'],['Scorte','FERRO 740 kg · SL-TAGLIO 9 · SL-PIEGA 10 · TR-STD 0; IM = WMS; nessun compito aperto'],['Cespiti','01 29.000 − fondo 02 241,67'],['Controllo','Dare = Avere; conti 90, 91 e 92 a zero']],
     nota:'Spunta a mano dopo il controllo.'},
    {g:'16 · Riapertura e gennaio',titolo:'Consegna il lavoro al docente',dove:{ep:'allievo.consegna'},percorso:'La mia area → Consegna il lavoro',campi:[['Lavoro','Sistema integrato'],['Esercizio','Dicembre: dalla costituzione alla riapertura'],['Nota','Spiega la differenza tra la minusvalenza del carrello e la plusvalenza della sega']]},
  ];
  window.MSA_ESERCIZIO_DICEMBRE_LEGACY = {codice:'dicembre-wms',titolo:'Dicembre: dalla costituzione alla riapertura',versione:'erp-ft',pannelloAutomatico:true,verificaRagioneria:true,passi:passi};
})();
