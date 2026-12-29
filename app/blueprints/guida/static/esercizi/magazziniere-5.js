/* Esercitazione «Magazziniere 5.0: un mese di magazzino» (gennaio 2027) sul sistema integrato con il WMS.
   Corso Magazzino e Magazziniere 5.0 (60 ore di esercizio guidato originale; il corso in vendita è di 66 ore con il laboratorio RFID) con la struttura FORMAS in quattro unità:
   UF 8 contabilità di magazzino (MIGO, MIRO, differenze prezzo, consumi, WIP, rottamazioni, resi, valorizzazione),
   UF 9 inventari fisici e contabili, UF 10 sistemi informativi (WMS con SD, MM e PP), UF 11 innovazione (slotting, ondate, RFID, KPI).
   Si parte dal «Percorso logistico»: azienda già avviata con prodotti finiti a scaffale, nessuna costituzione né cespiti.
   Date e numeri appartengono all'azienda didattica Ferro & Transenne S.r.l. */
(function () {
  'use strict';
  var D = 'erp_dati.', M = 'erp_magazzino.', A = 'erp_acquisti.', P = 'erp_produzione.', V = 'erp_vendite.', X = 'erp_spedizione.',
      I = 'erp_inventario.', Z = 'erp_innovazione.', F = 'erp_fi.';
  var regs = function (h) { return h.S.registrazioni || []; };
  var nReg = function (h, tipo, f) { return regs(h).filter(function (r) { return r.tipo === tipo && (!f || f(r)); }).length; };
  var wm = function (h) { return h.S.wm || {}; };
  var compiti = function (h, tipo) { return (wm(h).compiti || []).filter(function (t) { return t.tipo === tipo && t.stato !== 'annullato'; }); };
  var blocchiMissione = function(h, mat, qta, data) {
    return compiti(h,'BLOCCO').filter(function(t){return t.mat===mat && Number(t.qta)===qta && t.a==='Q-ZONE' && t.creato===data;});
  };
  var rientroQuarantena = function(h, confermato) {
    return blocchiMissione(h,'TR-ALTA',50,'2027-01-13').some(function(b){
      return b.stato==='confermato' && !!b.udc && compiti(h,'PUTAWAY').some(function(t){
        return t.udc===b.udc && t.mat===b.mat && Number(t.qta)===50 && t.da==='Q-ZONE' && t.creato==='2027-01-13' && (!confermato || t.stato==='confermato');
      });
    });
  };
  var confermati = function (h, tipo, n) { return compiti(h, tipo).filter(function (t) { return t.stato === 'confermato'; }).length >= n; };
  var ordine = function (h, rif) { return (h.S.ordini || []).find(function (o) { return typeof o.rif === 'string' && typeof rif === 'string' && o.rif.trim().toUpperCase() === rif.trim().toUpperCase(); }); };
  var consegna = function (h, rif) { var o = ordine(h, rif); return o && (h.S.consegne || []).find(function (c) { return c.ordine === o.numero; }); };
  var colli = function (h, rif) { var c = consegna(h, rif); return c ? ((h.S.sped || {}).colli || []).filter(function (x) { return x.consegna === c.numero; }) : []; };
  var trasporti = function (h) { return (h.S.sped || {}).trasporti || []; };
  var acquisto = function (h) { return (h.S.acquisti || []).find(function (o) { return o.materiale === 'FERRO' && o.qta === 3000; }); };
  var prod = function (h) { return (h.S.produzione || []).find(function (o) { return o.materiale === 'TR-STD'; }); };
  var fase = function (h, nome) { return nReg(h, 'CONFERMA', function (r) { return r.descrizione.indexOf('fase ' + nome) >= 0; }) > 0; };
  var reso = function (h) { return (h.S.ordini || []).find(function (o) { return o.tipo === 'RE'; }); };
  var inv = function (h) { return (wm(h).inventari || [])[0]; };
  var ubic = function (h, mat, u) { return (wm(h).quant || []).some(function (q) { return q.mat === mat && q.ubic === u && q.qta > 0; }); };
  var rf = 'Per OGNI compito aperto: imposta la data di lavoro; copia nel campo 1 l’origine mostrata, nel 2 l’UdC mostrata (oppure il codice materiale), lascia la quantità intera, copia nel 4 la destinazione proposta e premi «Conferma il compito». Ripeti fino a coda vuota. Destinazioni e UdC si leggono dalla schermata, non si inventano.';
  var passi = [
    // ══════════ UF 10 · avvio: il magazzino e il sistema ══════════
    {id: 'mag5-avvio', g: 'UF 10 · 0 · Avvio', data: '04/01/2027', titolo: 'Avvia il percorso logistico', contabile: true, dove: {ep: D + 'avvio'},
     percorso: 'Pistoia · Magazzino 80 ore → Apri / riprendi esercizio → avvio del percorso logistico',
     campi: [['Ambiente', 'Sistema integrato in uno spazio vuoto dedicato a questo esercizio (se trovi documenti di altri esercizi chiedi al docente)'], ['Data di avvio', '04/01/2027'],
       ['Modalità esercitazione', 'Solo operazioni di magazzino, senza scritture Dare/Avere'], ['Pulsante', 'Avvia il percorso logistico']],
     attesa: 'Giacenze iniziali: 200 TR-STD × 31,40 € = 6.280 €, 200 TR-ALTA × 36,94 € = 7.388 €, 300 TR-PED × 30,39 € = 9.117 €. Valore complessivo delle scorte: 22.785 €. Ferro: zero.',
     nota: 'Il magazzino ha un valore: quantità × costo unitario. Impara a confrontare giacenze, valore delle scorte e criteri di valutazione.',
     fatto: function (h) { return h.S.percorso === 'logistica'; }},
    {id: 'mag5-attiva', g: 'UF 10 · 0 · Avvio', data: '04/01/2027', titolo: 'Attiva il magazzino a ubicazioni W100', dove: {ep: M + 'struttura'}, percorso: 'WMS → Struttura e attivazione',
     campi: [['1 · Apri la schermata', 'Premi Apri ➜ nel tutor: WMS → Struttura e attivazione'], ['2 · Campo Data di attivazione', 'Nel riquadro di attivazione WMS clicca sul campo data. Giorno 04, mese 01 (gennaio), anno 2027. Non lasciare la data di oggi.'], ['3 · Verifica prima di salvare', '04/01/2027 = 4 gennaio 2027 (non 1 aprile). Se usi il calendario, scegli gennaio 2027 e il giorno 4.'], ['4 · Pulsante', 'Premi Attiva il WMS una sola volta, dopo aver controllato la data.']],
     attesa: '41 ubicazioni; le giacenze esistenti diventano 14 unità di carico (UdC) da 50 pezzi: 4 pallet TR-STD, 4 TR-ALTA, 6 TR-PED negli scaffali delle corsie 01 e 02. Nessuna scrittura: cambia solo il «dove», non il «quanto».',
     nota: 'Gestione delle scorte (IM): quanti pezzi e quanti euro. WMS: in quale ubicazione e su quale UdC. Le due viste devono sempre quadrare.',
     fatto: function (h) { return wm(h).attivo === '2027-01-04'; }},
    {g: 'UF 10 · 0 · Avvio', titolo: 'Leggi la mappa: corsie, ubicazioni, aree di servizio', dove: {ep: M + 'mappa'}, percorso: 'WMS → Mappa delle ubicazioni',
     campi: [['Corsie', '01 e 02: scaffali a due livelli (es. 01-03-2 = corsia 01, campata 03, livello 2); 03 in fondo'], ['Aree', 'GR-ZONE ricevimento, GI-ZONE spedizione, Q-ZONE quarantena, PSA-L1 bordo linea, F-01/F-02 cataste del ferro'],
       ['Tocca', 'l’ubicazione 01-03-1: sopra la mappa compaiono materiale, quantità e UdC']],
     nota: 'Lettura: spunta a mano con «Fatto». Il codice dell’ubicazione è un indirizzo: chi lo legge sa dove andare senza chiedere.'},
    {g: 'UF 10 · 0 · Avvio', titolo: 'Dove si trova? Cerca le TR-ALTA', dove: {ep: M + 'mappa'}, percorso: 'WMS → Mappa delle ubicazioni → menu «🔎 Dove si trova?» in alto',
     campi: [['Articolo', 'TR-ALTA'], ['Guarda la mappa', 'le ubicazioni con le TR-ALTA hanno il bordo arancione, le altre si sbiadiscono'],
       ['Leggi la tabella', 'per ogni pallet: ubicazione, UdC, quantità, data di entrata e «Che cosa significa» (✅ libera a scaffale oppure ⛔ ferma)'], ['Copia', 'le 4 UdC delle TR-ALTA: ti servono più avanti']],
     attesa: '4 pallet da 50 TR-ALTA, tutti ✅ «LIBERA a scaffale». In alto: 200 libere da prelevare = 200 nelle ubicazioni = 200 in contabilità; 0 bloccate.',
     nota: 'Lettura: spunta a mano. È la domanda che il magazziniere si fa ogni giorno: «dove prendo questo articolo?». Il sistema mette prima le ubicazioni da cui si può prelevare.'},
    {g: 'UF 10 · 0 · Avvio', titolo: 'Stampa le etichette di un’ubicazione e di una UdC', dove: {ep: M + 'etichette'}, percorso: 'WMS → Etichette barcode e QR',
     campi: [['Primo foglio', 'Ubicazioni (scaffale) → 01-03-1 → Stampa / salva PDF'], ['Secondo foglio', 'Unità di carico (pallet) → una UdC di TR-ALTA → Stampa / salva PDF'], ['Differenza', 'ubicazione = indirizzo dello scaffale, UdC = singolo pallet']],
     nota: 'Prova pratica di identificazione: stampa o salva due PDF; etichetta scaffale ≠ etichetta pallet. Non crea movimenti, né registrazioni contabili.'},
    {g: 'UF 10 · 0 · Avvio', titolo: 'RF Interroga: che cosa c’è in 01-03-1?', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → scheda 🔎 Interroga',
     campi: [['Risorsa', 'MAG01 Marco'], ['Leggi', '01-03-1 e premi Invio'], ['Poi', 'leggi una UdC copiata dalla mappa'], ['Infine', 'leggi il codice articolo TR-PED e premi Invio']],
     attesa: 'Materiale, quantità e UdC dell’ubicazione. Con il codice articolo la pistola elenca tutte le ubicazioni delle TR-PED (6 pallet). Interrogare non cambia nulla.', nota: 'Lettura: spunta a mano.'},
    // ══════════ UF 10 · vendite: ordini e disponibilità ══════════
    {g: 'UF 10 · 1 · Ordini dei clienti', data: '05/01/2027', titolo: 'VA01: Beta ordina 350 TR-STD', dove: {ep: V + 'ordini'}, percorso: 'SD → Ordini cliente',
     campi: [['Committente', 'C100 Beta Costruzioni'], ['Materiale', 'TR-STD'], ['Quantità', '350'], ['Riferimento cliente', 'BETA-350'], ['Data', '05/01/2027'], ['Data di consegna richiesta', '15/01/2027']],
     attesa: 'Ordine 10000001. Disponibilità (ATP): a scaffale ci sono solo 200 TR-STD → confermabili 200 su 350 (semaforo giallo). Nessuna scrittura: un ordine non muove merce.',
     fatto: function (h) { return !!ordine(h, 'BETA-350'); }},
    {g: 'UF 10 · 1 · Ordini dei clienti', data: '05/01/2027', titolo: 'VA01: Delta ordina 150 TR-ALTA', dove: {ep: V + 'ordini'}, percorso: 'SD → Ordini cliente',
     campi: [['Committente', 'C200 Delta Noleggi'], ['Materiale', 'TR-ALTA'], ['Quantità', '150'], ['Riferimento cliente', 'DELTA-150'], ['Data', '05/01/2027'], ['Data di consegna richiesta', '15/01/2027']],
     attesa: 'Ordine 10000002: 150 su 200 disponibili, semaforo verde.', fatto: function (h) { return !!ordine(h, 'DELTA-150'); }},
    {g: 'UF 10 · 1 · Ordini dei clienti', data: '05/01/2027', titolo: 'VA01: il Comune di Gamma ordina 150 TR-STD', dove: {ep: V + 'ordini'}, percorso: 'SD → Ordini cliente',
     campi: [['Committente', 'C300 Comune di Gamma'], ['Materiale', 'TR-STD'], ['Quantità', '150'], ['Riferimento cliente', 'GAMMA-150'], ['Data', '05/01/2027'], ['Data di consegna richiesta', '22/01/2027']],
     attesa: 'Ordine 10000003. I 200 TR-STD sono già promessi a Beta (chi ordina prima è servito prima): Gamma aspetta la produzione.',
     fatto: function (h) { return !!ordine(h, 'GAMMA-150'); }},
    {g: 'UF 10 · 1 · Ordini dei clienti', titolo: 'VA05 e CO09: quanto manca? Il fabbisogno', dove: {ep: V + 'crediti'}, percorso: 'SD → Ordini cliente (VA05, colonna Disponibilità); SD → Gestione crediti e disponibilità → CO09',
     campi: [['Domanda TR-STD', 'Beta 350 + Gamma 150 = 500; a scaffale 200 → mancano 300 transenne da produrre'], ['Fabbisogno di ferro', '300 × 8 kg = 2.400 kg; a magazzino 0'],
       ['Decisione', 'ordinare 3.000 kg di ferro (2.400 per l’ordine, il resto è scorta) e un ordine di produzione da 300']],
     nota: 'Lettura e calcolo: spunta a mano. È il ragionamento dell’MRP: domanda − disponibile = fabbisogno netto, poi distinta base × quantità.'},
    // ══════════ UF 8 + UF 10 · acquisti, ricevimento, MIGO e MIRO ══════════
    {g: 'UF 10 · 2 · Acquisto e ricevimento', data: '05/01/2027', titolo: 'Scorta minima del ferro: 500 kg', dove: {ep: M + 'scorte'}, percorso: 'WMS → Scorta minima e riordino → Imposta la scorta minima',
     campi: [['Materiale', 'FERRO'], ['Scorta minima (punto di riordino)', '500'], ['Scorta massima', '3000'], ['Pulsante', 'Salva la scorta minima']],
     attesa: 'Riga FERRO: libera 0 + in arrivo 0 = 0 kg, sotto il minimo di 500 → 🔴 SOTTO SCORTA, proposta di riordino 3.000 kg (massima 3.000 − 0). È proprio la quantità che ordini nel passo dopo. Nessun movimento e nessuna scrittura: la scorta minima è un parametro del materiale.',
     nota: 'Il sistema PROPONE, non ordina: la richiesta d’acquisto o l’ordine li fa una persona. Dopo l’ordine la riga diventa 🟡 (sotto il minimo ma in arrivo); dopo l’entrata merci 🟢.',
     fatto: function (h) { return !!(h.S.scorte && h.S.scorte.FERRO && h.S.scorte.FERRO.min === 500); }},
    {g: 'UF 8 · 2 · Acquisto e ricevimento', data: '05/01/2027', titolo: 'ME21N: ordina 3.000 kg di ferro a 1,00 €/kg', dove: {ep: A + 'ordini'}, percorso: 'MM → Ordini d’acquisto e rilascio',
     campi: [['Fornitore', 'F100 Acciaierie Umbre'], ['Materiale', 'FERRO'], ['Quantità', '3000'], ['Prezzo', '1,00'], ['Data', '05/01/2027'], ['Data di consegna prevista', '07/01/2027']],
     attesa: 'Ordine 4500000001 da 3.000 €, consegna prevista il 07/01. Nessuna scrittura: l’ordine è un impegno, non un costo. Attenzione al prezzo: il costo standard del ferro è 0,95 €/kg, l’ordine è a 1,00. Poi, nella stessa pagina, riquadro «Conferma d’ordine del fornitore»: il fornitore deve rispedirti la sua conferma. Scegli l’ordine, scrivi il riferimento (es. CONF-001) e premi «Registra la conferma tornata»: finché non torna, l’ordine resta «⏳ in attesa». Non cambia la contabilità, ma ti dice che il fornitore ha accettato prezzo e quantità.',
     fatto: function (h) { return !!acquisto(h); }},
    {g: 'UF 8 · 2 · Acquisto e ricevimento', data: '07/01/2027', titolo: 'MIGO 101: ricevi il ferro, 150 kg sono piegati', contabile: true, dove: {ep: A + 'entrate'}, percorso: 'MM → Entrata merci',
     campi: [['Ordine', '4500000001'], ['Quantità contata', 'vuoto = 3.000 come sul DDT'], ['Numero DDT', 'DDT-AU-0107'], ['Lotto (colata dal certificato)', 'COL-0107'], ['Di cui danneggiati', '150'], ['Descrizione del danno', 'fasci piegati nel trasporto'], ['Data', '07/01/2027']],
     attesa: 'Movimento 101 a costo standard: D 12 Materie prime 2.850 (3.000 × 0,95) + D 63 Differenze prezzo 150 (3.000 × 0,05) / A 22 Fatture da ricevere 3.000 (al prezzo dell’ordine). WMS: 2.850 kg buoni in tre fasci (1.000 + 1.000 + 850) in GR-ZONE con 3 compiti di messa a posto; i 150 kg piegati entrano BLOCCATI in Q-ZONE.',
     nota: 'Ragioneria di magazzino: la merce entra al prezzo standard, la differenza con il prezzo d’acquisto va subito in un conto a parte (63). Il conto 22 è il «ponte» tra merce arrivata e fattura non ancora ricevuta.',
     fatto: function (h) { var o = acquisto(h); return !!o && (o.entrate || []).length > 0; }},
    {g: 'UF 10 · 2 · Acquisto e ricevimento', data: '07/01/2027', titolo: 'Merce da mettere a posto: che cosa aspetta in ricevimento?', dove: {ep: M + 'allocare'}, percorso: 'WMS → Merce da mettere a posto',
     campi: [['Data di oggi', '07/01/2027'], ['Leggi', 'le righe della tabella: articolo, quantità, UdC, «Da dove arriva» e «Va in (proposta)»'], ['Pulsante', '«▶ Metti a posto» sulla prima riga: si apre la pistola RF con quel compito (continua nel passo dopo)']],
     attesa: '3 UdC di FERRO da mettere a posto, 2.850 kg arrivati oggi in ricevimento: 1.000 e 1.000 kg verso F-01, 850 kg verso F-02. I 150 kg piegati NON sono qui: sono bloccati in quarantena.',
     nota: 'Lettura: spunta a mano. Merce in ricevimento = già nostra e già in contabilità, ma non ancora prelevabile: finché non è a scaffale intasa la zona di scarico.'},
    {g: 'UF 10 · 2 · Acquisto e ricevimento', data: '07/01/2027', titolo: 'RF: metti a dimora i 3 fasci buoni', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data di lavoro', '07/01/2027'], ['Risorsa', 'MAG01 Marco'], ['Compiti', 'i 3 PUTAWAY del ferro (GR-ZONE → F-01, F-01, F-02)']],
     attesa: 'F-01 con due fasci da 1.000, F-02 con quello da 850. Nessuna scrittura: il ferro era già in contabilità con la MIGO.', nota: rf,
     fatto: function (h) { return confermati(h, 'PUTAWAY', 3); }},
    {g: 'UF 8 · 2 · Acquisto e ricevimento', data: '07/01/2027', titolo: 'Quarantena: rottama i 150 kg piegati (555)', contabile: true, dove: {ep: M + 'bloccato'}, percorso: 'WMS → Merce bloccata e danneggiata → Decidi sulla merce in quarantena',
     campi: [['UdC in quarantena', 'quella da 150 kg di FERRO'], ['Esito del controllo', 'fasci piegati, non recuperabili'], ['Pulsante', 'Rottama: da buttare (555)'], ['Data', '07/01/2027']],
     attesa: 'D 69 Rottamazioni / A 12 Materie prime 142,50 (150 × 0,95). Il ferro esce dal magazzino e diventa un costo.',
     nota: 'In alternativa si poteva rendere al fornitore o sbloccare (343) se il controllo fosse stato positivo: la decisione la prende la qualità, il magazziniere la esegue.',
     fatto: function (h) { return nReg(h, 'ROTTAMAZIONE', function (r) { return /FERRO/.test(r.descrizione); }) > 0; }},
    {g: 'UF 8 · 2 · Acquisto e ricevimento', data: '08/01/2027', titolo: 'MIRO: la fattura arriva a 1,02 €/kg', contabile: true, dove: {ep: A + 'fatture'}, percorso: 'MM → Fatture fornitore',
     campi: [['Ordine', '4500000001'], ['Numero fattura', 'FR-2027-014 (F come Fattura, R come Roma: NON RF-2027-014)'], ['Quantità', '3000 (scrivi tremila senza punti, virgole o spazi; NON 0 e non lasciare vuoto)'], ['Prezzo', '1,02 €/kg (digita 1.02 se il campo usa il punto decimale; non 102)'], ['Accetto la differenza di prezzo', 'SPUNTA la casella: è proprio la differenza di 0,02 €/kg che stai studiando'], ['Data', '08/01/2027']],
     attesa: 'D 22 Fatture da ricevere 3.000 + D 63 Differenze prezzo 60 + D 14 IVA a credito 673,20 / A 20 Acciaierie Umbre 3.733,20. Il conto 22 torna a zero; la nuova differenza (0,02 × 3.000 = 60) si somma ai 150 della MIGO: 210 € pagati sopra lo standard.',
     nota: 'Premi Apri nel tutor, seleziona l’ordine 4500000001, copia FR-2027-014 nel numero fattura, digita 3000 nel campo Quantità e 1,02 nel prezzo (1.02 se richiesto dal campo). Spunta Accetto la differenza di prezzo, imposta 8 gennaio 2027 e registra la fattura una sola volta. I 150 kg rottamati erano già ricevuti: la fattura riguarda tutti i 3000 kg, non 2850. Atteso: imponibile 3060,00 €, IVA 673,20 €, totale 3733,20 €. Se la registrazione è rifiutata, correggi i campi senza stornare; se è già registrata, non duplicarla.',
     fatto: function (h) { return nReg(h, 'FATTURA_FORNITORE') > 0; }},
    // ══════════ UF 8 + UF 10 · produzione ══════════
    {g: 'UF 10 · 3 · Produzione', data: '08/01/2027', titolo: 'CO01: ordine di produzione per 300 TR-STD', dove: {ep: P + 'ordini'}, percorso: 'PP → Ordini di produzione',
     campi: [['Materiale', 'TR-STD'], ['Quantità', '300'], ['Data', '08/01/2027'], ['Data di fine pianificata', '13/01/2027']],
     attesa: 'Ordine 1000001: 2.400 kg di ferro, Taglio 75 h, Piegatura 60 h, Saldatura 120 h, tutte sullo stesso ordine. Beta e Gamma diventano confermabili alla data di fine.',
     fatto: function (h) { return !!prod(h); }},
    {g: 'UF 10 · 3 · Produzione', data: '08/01/2027', titolo: 'WMS: approvvigiona la linea (staging) con 2.400 kg', dove: {ep: M + 'compiti'}, percorso: 'WMS → Compiti → Approvvigionamento della produzione',
     campi: [['Ordine', '1000001 TR-STD'], ['Quantità', 'vuoto = 2.400 kg'], ['Data', '08/01/2027']],
     attesa: '3 compiti STAGING in ordine FIFO: F-01 1.000 + 1.000, F-02 400 → PSA-L1 (bordo linea).',
     fatto: function (h) { return compiti(h, 'STAGING').length >= 3; }},
    {g: 'UF 10 · 3 · Produzione', data: '08/01/2027', titolo: 'RF: porta il ferro a bordo linea', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data di lavoro', '08/01/2027'], ['Compiti', 'i 3 STAGING']], attesa: '2.400 kg in PSA-L1; F-02 conserva 450 kg. Nessun consumo e nessuna scrittura: il ferro ha solo cambiato posto.', nota: rf,
     fatto: function (h) { return confermati(h, 'STAGING', 3); }},
    {g: 'UF 8 · 3 · Produzione', data: '08/01/2027', titolo: '261: preleva 2.400 kg per l’ordine', contabile: true, dove: {ep: P + 'avanzamento'}, percorso: 'PP → Prelievi, conferme, entrate → Prelievo',
     campi: [['Ordine', '1000001'], ['Quantità', '2400'], ['Data', '08/01/2027']],
     attesa: 'D 70 Consumi di materie / A 12 Materie prime 2.280 (2.400 × 0,95). Il ferro passa dal magazzino all’ordine: è un costo di produzione (WIP).',
     nota: 'Senza staging il programma rifiuta il prelievo: il ferro deve essere davvero a bordo linea.',
     fatto: function (h) { return nReg(h, 'PRELIEVO_261') > 0; }},
    {g: 'UF 8 · 3 · Produzione', data: '09/01/2027', titolo: 'CO11N: conferma il Taglio (75 ore)', contabile: true, dove: {ep: P + 'avanzamento'}, percorso: 'PP → Conferma delle ore',
     campi: [['Ordine', '1000001'], ['Fase', 'Taglio'], ['Attrezzaggio', '0'], ['Ore', '75'], ['Quantità fase', '300'], ['Data', '09/01/2027']],
     attesa: '75 × 28 €/h = 2.100: D 72 / A 75. Nessun pezzo entra a magazzino tra una fase e l’altra.', fatto: function (h) { return fase(h, 'Taglio'); }},
    {g: 'UF 8 · 3 · Produzione', data: '11/01/2027', titolo: 'CO11N: conferma la Piegatura (60 ore)', contabile: true, dove: {ep: P + 'avanzamento'}, percorso: 'PP → Conferma delle ore',
     campi: [['Ordine', '1000001'], ['Fase', 'Piegatura'], ['Attrezzaggio', '0'], ['Ore', '60'], ['Quantità fase', '300'], ['Data', '11/01/2027']],
     attesa: '60 × 28 = 1.680: D 72 / A 75.', fatto: function (h) { return fase(h, 'Piegatura'); }},
    {g: 'UF 8 · 3 · Produzione', data: '12/01/2027', titolo: 'CO11N: conferma la Saldatura (120 ore)', contabile: true, dove: {ep: P + 'avanzamento'}, percorso: 'PP → Conferma delle ore',
     campi: [['Ordine', '1000001'], ['Fase', 'Saldatura'], ['Attrezzaggio', '0'], ['Ore', '120'], ['Quantità fase', '300'], ['Data', '12/01/2027']],
     attesa: '120 × 28 = 3.360: D 72 / A 75. WIP dell’ordine: 2.280 + 2.100 + 1.680 + 3.360 = 9.420.', fatto: function (h) { return fase(h, 'Saldatura'); }},
    {g: 'UF 8 · 3 · Produzione', data: '13/01/2027', titolo: '101: versa a magazzino le 300 transenne', contabile: true, dove: {ep: P + 'avanzamento'}, percorso: 'PP → Entrata del prodotto',
     campi: [['Ordine', '1000001'], ['Pezzi', 'vuoto = 300'], ['Data', '13/01/2027']],
     attesa: 'D 13 Prodotti finiti / A 73 Variazione per produzione interna 9.420 (300 × 31,40). Il WIP va a zero; 6 pallet da 50 in GR-ZONE.',
     fatto: function (h) { return nReg(h, 'ENTRATA_PRODUZIONE') > 0; }},
    {g: 'UF 10 · 3 · Produzione', data: '13/01/2027', titolo: 'RF: metti a scaffale i 6 pallet', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data di lavoro', '13/01/2027'], ['Compiti', 'i 6 PUTAWAY di TR-STD']], attesa: '500 TR-STD a scaffale (200 + 300).', nota: rf,
     fatto: function (h) { return confermati(h, 'PUTAWAY', 9); }},
    {g: 'UF 10 · 3 · Produzione', titolo: 'Tracciabilità: da quale colata vengono le transenne?', dove: {ep: M + 'lotti'}, percorso: 'WMS → Lotti, numeri di serie e tracciabilità',
     campi: [['A monte', 'lotto delle TR-STD dell’ordine 1000001 → ferro colata COL-0107, Acciaierie Umbre, DDT-AU-0107'], ['A valle', '«Traccia» sulla colata COL-0107: ordine 1000001, poi le consegne quando partiranno']],
     nota: 'Lettura: spunta a mano. Se la colata fosse difettosa sapremmo in un minuto quali transenne e quali clienti coinvolge.'},
    // ══════════ UF 10 · movimenti interni e quarantena ══════════
    {g: 'UF 10 · 4 · Movimenti interni', data: '13/01/2027', titolo: 'Blocca un pallet di TR-ALTA urtato dal carrello (344)', dove: {ep: M + 'bloccato'}, percorso: 'WMS → Merce bloccata e danneggiata → Metti in quarantena',
     campi: [['Unità di carico', 'una UdC da 50 pz TR-ALTA (NON TR-STD): leggi il materiale prima di selezionare'], ['Quantità', 'vuoto = tutto il pallet (50)'], ['Motivo', 'pallet urtato dal carrello, da controllare'], ['Data', '13/01/2027'], ['Pulsante', 'Metti in quarantena e crea il compito RF']],
     attesa: 'Movimento 344: 50 TR-ALTA da liberi a bloccati, non vendibili. Compito BLOCCO verso Q-ZONE. Nessuna scrittura: la merce resta nostra e a bilancio.',
     nota: 'Se hai bloccato TR-STD per errore, annulla solo il compito BLOCCO ancora aperto in FI → Storni e annullamenti (LT15): movimento 343. Non azzerare e non confermare il materiale errato in RF.', fatto: function (h) { return blocchiMissione(h,'TR-ALTA',50,'2027-01-13').length > 0; }},
    {g: 'UF 10 · 4 · Movimenti interni', data: '13/01/2027', titolo: 'RF: porta il pallet in quarantena', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data', '13/01/2027'], ['Compito', 'il BLOCCO di 50 TR-ALTA verso Q-ZONE (non TR-STD)']], attesa: 'Il pallet è in Q-ZONE; il suo scaffale è libero.', nota: rf,
     fatto: function (h) { return blocchiMissione(h,'TR-ALTA',50,'2027-01-13').some(function(t){return t.stato==='confermato';}); }},
    {g: 'UF 10 · 4 · Movimenti interni', data: '13/01/2027', titolo: 'Controllo superato: sblocca il pallet (343)', dove: {ep: M + 'bloccato'}, percorso: 'WMS → Merce bloccata e danneggiata → Decidi sulla merce in quarantena',
     campi: [['UdC in quarantena', 'il pallet TR-ALTA'], ['Esito del controllo', 'imballo integro, merce buona'], ['Pulsante', 'Sblocca: è buona (343)'], ['Data', '13/01/2027']],
     attesa: 'Movimento 343: i 50 TR-ALTA tornano liberi; nasce un PUTAWAY da Q-ZONE.',
     fatto: function (h) { return rientroQuarantena(h,false); }},
    {g: 'UF 10 · 4 · Movimenti interni', data: '13/01/2027', titolo: 'RF: rimetti a scaffale il pallet sbloccato', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data', '13/01/2027'], ['Compito', 'il PUTAWAY da Q-ZONE']], attesa: 'Q-ZONE vuota; 200 TR-ALTA disponibili.', nota: rf,
     fatto: function (h) { return rientroQuarantena(h,true); }},
    {g: 'UF 10 · 4 · Movimenti interni', data: '13/01/2027', titolo: 'LT10: sposta un pallet di TR-PED in fondo al magazzino', dove: {ep: M + 'compiti'}, percorso: 'WMS → Compiti → Trasferimento',
     campi: [['Unità di carico da spostare', 'dal menu, la riga «… · 50 pz TR-PED · in 01-05-1»: il numero all’inizio è l’unità di carico, non si scrive a mano'], ['Destinazione', '03-04-1'], ['Motivo', 'riordino della corsia 01'], ['Data', '13/01/2027']],
     attesa: 'Un compito TRASF verso 03-04-1. Nessuna scrittura.', fatto: function (h) { return compiti(h, 'TRASF').some(function (t) { return t.a === '03-04-1'; }); }},
    {g: 'UF 10 · 4 · Movimenti interni', data: '13/01/2027', titolo: 'RF: conferma lo spostamento', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data', '13/01/2027'], ['Compito', 'il TRASF verso 03-04-1']], attesa: 'Il pallet TR-PED è in 03-04-1.', nota: rf,
     fatto: function (h) { return compiti(h, 'TRASF').some(function (t) { return t.a === '03-04-1' && t.stato === 'confermato'; }); }},
    // ══════════ UF 11 · slotting e ondate ══════════
    {g: 'UF 11 · 5 · Innovazione: slotting', data: '13/01/2027', titolo: 'Slotting: ogni pallet al posto giusto', dove: {ep: Z + 'slotting'}, percorso: 'WMS → Innovazione → Slotting',
     campi: [['Leggi', 'classe ABC per righe di prelievo e proposta: quali pallet, da dove, a dove, quanti metri risparmiati'], ['Data', '13/01/2027'], ['Pulsante', 'Crea i compiti di trasferimento proposti']],
     attesa: '3 compiti TRASF: il TR-PED rientra vicino alla porta, due pallet TR-STD di scorta vanno nella corsia 03. Nessuna scrittura: cambia solo il posto.',
     nota: 'Lo slotting si fa prima dei prelievi: ciò che esce più spesso vicino alla spedizione, la scorta lenta in fondo. Meno metri = meno tempo e meno rischi.',
     fatto: function (h) { return compiti(h, 'TRASF').some(function (t) { return /slotting/.test(t.motivo || ''); }) || !!(h.S.wm || {}).slottingVerificato; }},
    {g: 'UF 11 · 5 · Innovazione: slotting', data: '13/01/2027', titolo: 'RF: conferma i trasferimenti dello slotting', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data', '13/01/2027'], ['Compiti', 'tutti i TRASF dello slotting']], attesa: 'Guarda la mappa: TR-PED di nuovo in 01-05-1.', nota: rf,
     fatto: function (h) { var s = compiti(h, 'TRASF').filter(function (t) { return /slotting/.test(t.motivo || ''); }); if (!s.length && (h.S.wm || {}).slottingVerificato) return true; return s.length > 0 && s.every(function (t) { return t.stato === 'confermato'; }); }},
    {g: 'UF 11 · 6 · Spedizione a ondate', titolo: 'Attiva il prelievo a ondate', dove: {ep: Z + 'ondate'}, percorso: 'WMS → Innovazione → Prelievo a ondate → Impostazioni',
     campi: [['Prelievo a ondate', 'sì: le consegne aspettano l’ondata'], ['Cross-docking', 'no'], ['Pulsante', 'Salva']],
     attesa: 'Da ora le consegne non creano subito i compiti: il capo magazzino le raggruppa in un unico giro.', fatto: function (h) { return wm(h).ondate === true || !!consegna(h, 'BETA-350'); }},
    {g: 'UF 10 · 6 · Spedizione a ondate', data: '14/01/2027', titolo: 'Arretrato e scadenze: chi aspetta la merce?', dove: {ep: M + 'arretrato'}, percorso: 'WMS → Arretrato e scadenze',
     campi: [['Data di oggi', '14/01/2027'], ['1 · Clienti', 'Beta 350 TR-STD e Delta 150 TR-ALTA: 🟡 «scade fra 1 giorno» (promessi il 15/01); Gamma 150 TR-STD: 🟢 in tempo (22/01)'],
       ['2, 3, 4', 'fornitori, produzione e compiti di magazzino: nessuna riga rossa (ferro arrivato, ordine 1000001 versato, compiti confermati)'],
       ['Prova', 'scrivi 16/01/2027 come data di oggi: Beta e Delta diventano 🔴 IN RITARDO di 1 giorno. Poi rimetti 14/01/2027']],
     attesa: 'In alto 0 consegne in ritardo con la data di oggi: Beta e Delta vanno spedite entro domani. Per questo oggi si fanno consegne, ondata e prelievo.',
     nota: 'Lettura: spunta a mano. L’arretrato si guarda ogni mattina: prima le righe rosse, poi arancio e gialle.'},
    {g: 'UF 10 · 6 · Spedizione a ondate', data: '14/01/2027', titolo: 'VL01N: consegna per Beta', dove: {ep: V + 'consegne'}, percorso: 'SD → Consegne',
     campi: [['Ordine', '10000001 Beta 350 TR-STD'], ['Data', '14/01/2027']], attesa: 'Consegna 80000001 in attesa dell’ondata. Nessuna uscita merci e nessuna scrittura.',
     fatto: function (h) { return !!consegna(h, 'BETA-350'); }},
    {g: 'UF 10 · 6 · Spedizione a ondate', data: '14/01/2027', titolo: 'VL01N: consegna per Delta', dove: {ep: V + 'consegne'}, percorso: 'SD → Consegne',
     campi: [['Ordine', '10000002 Delta 150 TR-ALTA'], ['Data', '14/01/2027']], attesa: 'Consegna 80000002, anche lei in attesa.', fatto: function (h) { return !!consegna(h, 'DELTA-150'); }},
    {g: 'UF 11 · 6 · Spedizione a ondate', data: '14/01/2027', titolo: 'Rilascia l’ondata ONDA-1', dove: {ep: Z + 'ondate'}, percorso: 'WMS → Innovazione → Prelievo a ondate → Rilascia l’ondata',
     campi: [['Data', '14/01/2027'], ['Pulsante', 'Rilascia l’ondata']],
     attesa: 'ONDA-1: 2 consegne, 10 compiti PICK (7 pallet TR-STD e 3 TR-ALTA) in un solo giro a serpentina: 56 m invece di 80 m con un giro per ordine (−30%).',
     fatto: function (h) { return (wm(h).ondateRilasciate || []).length > 0; }},
    {g: 'UF 10 · 6 · Spedizione a ondate', titolo: 'Stampa la lista di prelievo', dove: {ep: X + 'prelievo'}, percorso: 'WMS → Spedizione → Lista di prelievo',
     campi: [['Leggi', 'ubicazione, UdC e quantità di ogni riga, nell’ordine del percorso'], ['Stampa', '🖨️ per chi lavora senza pistola']], nota: 'Lettura: spunta a mano.'},
    {g: 'UF 10 · 6 · Spedizione a ondate', data: '14/01/2027', titolo: 'RF: preleva i 10 pallet (FIFO)', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data di lavoro', '14/01/2027'], ['Compiti', 'i 10 PICK, senza differenze di quantità']],
     attesa: '500 pezzi in GI-ZONE. Giacenza contabile invariata: nessun costo del venduto finché la merce non parte.', nota: rf,
     fatto: function (h) { return confermati(h, 'PICK', 10); }},
    {g: 'UF 10 · 6 · Spedizione a ondate', data: '14/01/2027', titolo: 'Misure del pallet EUR e regole: quante transenne per collo', dove: {ep: X + 'imballi'}, percorso: 'WMS → Spedizione → Imballi, regole e veicoli',
     campi: [['1 · Imballo EUR', '120 × 80 × 15 cm, tara 25 kg, portata 1000 kg, impilabile sì, regge sopra 700 kg → Salva l’imballo'],
       ['Prova l’errore', 'regola TR-STD su EUR con 90 pezzi: il programma la rifiuta, 90 × 12 kg + 25 = 1.105 kg supera i 1.000 kg del pallet'],
       ['2 · Regola TR-STD', 'su pallet EUR: 50 pezzi, collo alto 125 cm → Salva la regola'], ['2 · Regola TR-ALTA', 'su pallet EUR: 50 pezzi, collo alto 140 cm → Salva la regola']],
     attesa: 'Collo TR-STD: 50 × 12 kg + 25 = 625 kg; collo TR-ALTA: 50 × 15 kg + 25 = 775 kg. Nella tabella delle regole le due righe hanno «✏️ tu». Nessuna scrittura.',
     nota: 'Senza misure non si può progettare il carico: il camion si riempie per spazio (cm) e per peso (kg). La regola dice anche all’imballo quanti pezzi proporre.',
     fatto: function (h) { var r = (h.S.sped || {}).regole || {}; return !!(r['TR-STD|EUR'] && r['TR-ALTA|EUR']); }},
    {g: 'UF 10 · 6 · Spedizione a ondate', data: '14/01/2027', titolo: 'Imballa Beta in colli SSCC', dove: {ep: X + 'imballo'}, percorso: 'WMS → Imballo e etichette SSCC',
     campi: [['Consegna', '80000001'], ['Imballo', 'EUR'], ['Pezzi per collo', '50'], ['Data', '14/01/2027']],
     attesa: '7 colli da 50 con SSCC univoco (codice GS1 a 18 cifre). Nessuna scrittura.', fatto: function (h) { return colli(h, 'BETA-350').length === 7; }},
    {g: 'UF 10 · 6 · Spedizione a ondate', data: '14/01/2027', titolo: 'Imballa Delta in colli SSCC', dove: {ep: X + 'imballo'}, percorso: 'WMS → Imballo e etichette SSCC',
     campi: [['Consegna', '80000002'], ['Imballo', 'EUR'], ['Pezzi per collo', '50'], ['Data', '14/01/2027']], attesa: '3 colli da 50.', fatto: function (h) { return colli(h, 'DELTA-150').length === 3; }},
    {g: 'UF 10 · 6 · Spedizione a ondate', data: '15/01/2027', titolo: 'VT01N: un camion per le due consegne', dove: {ep: X + 'trasporti'}, percorso: 'WMS → Trasporti e carico → Crea il trasporto',
     campi: [['Consegne', '80000001, 80000002'], ['Vettore', 'V10'], ['Targa fittizia', 'AB123CD'], ['Autista fittizio', 'Mario Esempio'], ['Porto', 'franco'], ['Data di carico', '15/01/2027']],
     attesa: 'Un trasporto, due clienti, 10 colli da caricare.', fatto: function (h) { return trasporti(h).length > 0; }},
    {g: 'UF 10 · 6 · Spedizione a ondate', data: '15/01/2027', titolo: 'Piano di carico: quale camion per Beta e Delta?', dove: {ep: X + 'piano'}, percorso: 'WMS → Spedizione → Piano di carico del camion',
     campi: [['Trasporto', 'quello appena creato (consegne Beta e Delta)'], ['Prova il furgone', 'Veicolo «Furgone 3,5 t»: ci sta 1 collo su 10, porta solo 1.200 kg'],
       ['Scegli la motrice', 'Veicolo «Motrice 10 t», criterio «per fermate»'], ['Guarda il disegno', 'Delta (scende per ultima) vicino alla CABINA nei posti 1-3, Beta verso le PORTE con 3 pile da due'],
       ['Camion in 3D', 'premi «🧊 Camion in 3D»: gira il camion con il mouse, prova «dalle porte» e passa sopra un collo per leggere posto, articolo e peso'],
       ['Prova di nuovo il furgone in 3D', 'i colli che non ci stanno compaiono rossi dietro al camion con la scritta NON ALLOCATI; poi rimetti la motrice'],
       ['Pulsante', 'Salva il piano sul trasporto']],
     attesa: '10 colli su 10 in 7 posti a terra (3 pile da due colli di TR-STD), 6.700 kg = 84% della portata. Le TR-ALTA non si impilano: 775 kg pesano più dei 700 che il pallet regge sopra. Nessuna scrittura.',
     nota: 'Si carica dal posto 1 (cabina) verso le porte: chi scende per primo deve essere vicino alle porte. Con la pistola RF → Carico ogni collo ti dice il suo posto.',
     fatto: function (h) { var t = trasporti(h)[0]; return !!(t && t.piano && t.piano.veicolo === 'MOTRICE'); }},
    {g: 'UF 10 · 6 · Spedizione a ondate', data: '15/01/2027', titolo: 'RF Carico: carica i 7 colli di Beta con la pistola', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → scheda 🚛 Carico',
     campi: [['Data', '15/01/2027'], ['SSCC', 'leggi uno alla volta i 7 SSCC della consegna 80000001 (copiali da Imballo) e premi Invio']],
     attesa: '7 colli di Beta caricati. Un collo letto due volte viene rifiutato.', fatto: function (h) { var c = colli(h, 'BETA-350'); return c.length === 7 && c.every(function (x) { return x.caricato; }); }},
    {g: 'UF 11 · 6 · Spedizione a ondate', data: '15/01/2027', titolo: 'Varco RFID: carica i 3 colli di Delta in un passaggio', dove: {ep: Z + 'rfid'}, percorso: 'WMS → Innovazione → Varco RFID',
     campi: [['Trasporto', 'quello appena creato'], ['Data', '15/01/2027'], ['Pulsante', 'Fai passare il carrello dal varco']],
     attesa: '3 tag letti in un solo passaggio: 10/10 colli caricati. La pagina mostra il codice EPC derivato da ogni SSCC.', fatto: function (h) { var c = colli(h, 'DELTA-150'); return c.length === 3 && c.every(function (x) { return x.caricato; }); }},
    {g: 'UF 8 · 6 · Spedizione a ondate', data: '15/01/2027', titolo: 'Partenza: uscita merci 601 e DDT', contabile: true, dove: {ep: X + 'trasporti'}, percorso: 'WMS → Trasporti e carico → Fine carico e uscita merci',
     campi: [['Trasporto', 'quello appena creato'], ['Data di partenza', '15/01/2027']],
     attesa: 'Due scritture 601: D 41 Costo del venduto / A 13 Prodotti finiti 10.990 (350 × 31,40, Beta) e 5.541 (150 × 36,94, Delta). Nascono i DDT. Solo adesso la merce esce dalla contabilità.',
     fatto: function (h) { return nReg(h, 'USCITA_MERCI') >= 2; }},
    {g: 'UF 10 · 6 · Spedizione a ondate', titolo: 'Monitor delle consegne e DDT', dove: {ep: X + 'ddt'}, percorso: 'WMS → Spedizione → Monitor delle consegne (VL06O); poi DDT',
     campi: [['Monitor', 'prelievo, imballo, trasporto, carico e uscita merci completati'], ['DDT', 'mittente, destinatario, causale, vettore, colli e SSCC'], ['Stampa', '🖨️ oppure salva in PDF']],
     nota: 'Lettura: spunta a mano. Il DDT accompagna la merce sul camion.'},
    {g: 'UF 8 · 6 · Spedizione a ondate', data: '15/01/2027', titolo: 'VF01: l’ufficio fattura Beta', contabile: true, dove: {ep: V + 'fatture'}, percorso: 'SD → Fatturazione',
     campi: [['Consegna', '80000001'], ['Data', '15/01/2027']],
     attesa: 'D 11 Beta 24.595,20 + D 47 Sconti 840 / A 40 Ricavi 21.000 + A 21 IVA 4.435,20; provvigione dell’agente D 57 / A 26 604,80. Il magazzino ha generato il ricavo con la consegna: la fattura parte dal DDT.',
     fatto: function (h) { return nReg(h, 'FATTURA') > 0; }},
    // ══════════ UF 8 + UF 10 · resi ══════════
    {g: 'UF 10 · 7 · Resi', data: '18/01/2027', titolo: 'Beta rende 10 transenne difettose', dove: {ep: V + 'resi'}, percorso: 'SD → Resi e note di credito → Ordine di reso',
     campi: [['Con riferimento alla fattura', '90000001 Beta'], ['Quantità', '10'], ['Motivo', 'transenne con saldatura difettosa'], ['Data', '18/01/2027']],
     attesa: 'Ordine di reso 60000001: la merce deve ancora tornare. Nessuna scrittura.', fatto: function (h) { return !!reso(h); }},
    {g: 'UF 8 · 7 · Resi', data: '19/01/2027', titolo: 'Entrata del reso (651)', contabile: true, dove: {ep: V + 'resi'}, percorso: 'SD → Resi e note di credito → Entrata merci del reso',
     campi: [['Ordine di reso', '60000001'], ['Data', '19/01/2027']],
     attesa: 'D 13 Prodotti finiti / A 41 Costo del venduto 314 (10 × 31,40): la merce torna nostra. WMS: una UdC da 10 in GR-ZONE con un PUTAWAY.',
     fatto: function (h) { return nReg(h, 'ENTRATA_RESO') > 0; }},
    {g: 'UF 10 · 7 · Resi', data: '19/01/2027', titolo: 'RF: metti a posto il reso', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data', '19/01/2027'], ['Compito', 'il PUTAWAY da 10 TR-STD']], nota: rf, fatto: function (h) { return confermati(h, 'PUTAWAY', 11); }},
    {g: 'UF 10 · 7 · Resi', data: '19/01/2027', titolo: 'Blocca il reso: va controllato', dove: {ep: M + 'bloccato'}, percorso: 'WMS → Merce bloccata e danneggiata → Metti in quarantena',
     campi: [['Unità di carico', 'la UdC da 10 TR-STD del reso'], ['Quantità', 'vuoto = tutta'], ['Motivo', 'reso cliente: saldature difettose'], ['Data', '19/01/2027']],
     attesa: '344 e compito BLOCCO verso Q-ZONE: un reso difettoso non deve finire in una nuova spedizione.', fatto: function (h) { return blocchiMissione(h,'TR-STD',10,'2027-01-19').length > 0; }},
    {g: 'UF 10 · 7 · Resi', data: '19/01/2027', titolo: 'RF: porta il reso in quarantena', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data', '19/01/2027'], ['Compito', 'il BLOCCO del reso']], nota: rf,
     fatto: function (h) { return blocchiMissione(h,'TR-STD',10,'2027-01-19').some(function(t){return t.stato==='confermato';}); }},
    {g: 'UF 8 · 7 · Resi', data: '19/01/2027', titolo: 'Rottama il reso non riparabile (555)', contabile: true, dove: {ep: M + 'bloccato'}, percorso: 'WMS → Merce bloccata e danneggiata → Decidi sulla merce in quarantena',
     campi: [['UdC in quarantena', 'il reso da 10 TR-STD'], ['Esito del controllo', 'saldature non riparabili'], ['Pulsante', 'Rottama: da buttare (555)'], ['Data', '19/01/2027']],
     attesa: 'D 69 Rottamazioni / A 13 Prodotti finiti 314.', fatto: function (h) { return nReg(h, 'ROTTAMAZIONE', function (r) { return /TR-STD/.test(r.descrizione); }) > 0; }},
    // ══════════ UF 10 · seconda spedizione senza ondate ══════════
    {g: 'UF 10 · 8 · Spedizione standard', data: '20/01/2027', titolo: 'Spegni le ondate: consegna per Gamma', dove: {ep: Z + 'ondate'}, percorso: 'WMS → Innovazione → Prelievo a ondate (no); poi SD → Consegne',
     campi: [['Prelievo a ondate', 'no'], ['Poi VL01N', 'ordine 10000003 Comune di Gamma, data 20/01/2027']],
     attesa: 'Senza ondate la consegna crea subito i suoi compiti: 3 PICK di TR-STD verso GI-ZONE.', fatto: function (h) { return !!consegna(h, 'GAMMA-150'); }},
    {g: 'UF 10 · 8 · Spedizione standard', data: '20/01/2027', titolo: 'RF: preleva i 3 pallet di Gamma', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data di lavoro', '20/01/2027'], ['Compiti', 'i 3 PICK']], nota: rf, fatto: function (h) { return confermati(h, 'PICK', 13); }},
    {g: 'UF 10 · 8 · Spedizione standard', data: '20/01/2027', titolo: 'Imballa Gamma in 3 colli', dove: {ep: X + 'imballo'}, percorso: 'WMS → Imballo e etichette SSCC',
     campi: [['Consegna', 'quella di Gamma'], ['Imballo', 'EUR'], ['Pezzi per collo', '50'], ['Data', '20/01/2027']], fatto: function (h) { return colli(h, 'GAMMA-150').length === 3; }},
    {g: 'UF 10 · 8 · Spedizione standard', data: '21/01/2027', titolo: 'Trasporto e carico da scrivania', dove: {ep: X + 'trasporti'}, percorso: 'WMS → Trasporti e carico',
     campi: [['1 · Trasporto', 'Se quello di Gamma esiste già, NON ricrearlo. Altrimenti usa il numero reale della consegna Gamma, V20, CD456EF, Luca Esempio, porto assegnato, 21/01/2027'],
       ['2 · Fonte dei codici SSCC', 'Nel passo precedente, Imballo e etichette SSCC, hai premuto Crea i colli (SSCC). Il sistema ha assegnato un codice di 18 cifre diverso a ogni pallet. Li trovi nella colonna SSCC della tabella Colli della consegna, selezionando Gamma. Il tutor legge gli stessi codici dai tuoi dati salvati.'],
       ['3 · Carico (da scrivania)', 'Scrivi il codice SSCC completo di un solo collo nella casella SSCC letto sul collo, imposta 21/01/2027 e premi Carica il collo. Ripeti SOLO per gli SSCC non ancora caricati. Non usare il numero della consegna.']],
     nota: 'Il numero consegna identifica il documento con 150 transenne; i tre SSCC identificano i tre pallet fisici da 50. Non sono intercambiabili. Non ripetere l’imballaggio o la creazione del trasporto.',
     diagnosi: diagnosiCaricoGamma,
     attesa: 'Trasporto con 3 colli caricati senza pistola: stesso risultato, più lento e con più rischio di errore di battitura.',
     fatto: function (h) { var c = colli(h, 'GAMMA-150'); return c.length === 3 && c.every(function (x) { return x.caricato; }); }},
    {g: 'UF 8 · 8 · Spedizione standard', data: '21/01/2027', titolo: 'Partenza di Gamma (601)', contabile: true, dove: {ep: X + 'trasporti'}, percorso: 'WMS → Trasporti e carico → Fine carico e uscita merci',
     campi: [['Trasporto', 'quello di Gamma'], ['Data di partenza', '21/01/2027']], attesa: 'D 41 / A 13 4.710 (150 × 31,40). TR-STD a magazzino: zero.',
     fatto: function (h) { return nReg(h, 'USCITA_MERCI') >= 3; }},
    // ══════════ UF 9 · inventario ══════════
    {g: 'UF 9 · 9 · Inventario', titolo: 'Classificazione ABC: che cosa contare più spesso', dove: {ep: I + 'abc'}, percorso: 'WMS → Inventari → Classificazione ABC',
     campi: [['Criterio', 'valore dei consumi e delle vendite del mese a costo standard'], ['Leggi', 'classe di TR-STD, TR-ALTA, TR-PED e FERRO e quante conte all’anno prevede l’inventario a rotazione']],
     nota: 'Lettura: spunta a mano. Classe A = pochi codici, molto valore: si contano spesso.'},
    {g: 'UF 9 · 9 · Inventario', data: '29/01/2027', titolo: 'LI01N: documento d’inventario per F-01, F-02 e 01-05-1', dove: {ep: I + 'documenti'}, percorso: 'WMS → Inventari → Documenti d’inventario → Crea',
     campi: [['Tipo', 'ubicazioni scelte'], ['Ubicazioni', 'F-01, F-02, 01-05-1'], ['Tolleranza', '10 (euro)'], ['Data', '29/01/2027']],
     attesa: 'Documento con 3 posizioni: F-01 vuota, F-02 450 kg di FERRO, 01-05-1 50 TR-PED. Nessuna scrittura.', fatto: function (h) { return !!inv(h); }},
    {g: 'UF 9 · 9 · Inventario', data: '29/01/2027', titolo: 'Attiva l’inventario e stampa la lista di conta cieca', dove: {ep: I + 'documenti'}, percorso: 'WMS → Inventari → Documenti → Attiva; poi Lista di conta',
     campi: [['Data di riferimento', '29/01/2027'], ['Lista', 'conta cieca: le quantità a sistema non si vedono']],
     attesa: 'Ubicazioni bloccate: niente prelievi né messe a posto fino alla chiusura (cut-off).', fatto: function (h) { var d = inv(h); return !!d && d.stato !== 'creato' && d.stato !== 'nuovo'; }},
    {g: 'UF 9 · 9 · Inventario', data: '29/01/2027', titolo: 'RF Inventario: conta F-01 con la pistola', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → scheda 📝 Inventario',
     campi: [['Leggi l’ubicazione', 'F-01 (Invio)'], ['Conta', '0'], ['Pulsante', 'Registra la conta']],
     attesa: 'Conta salvata per F-01: anche un’ubicazione vuota si conta, per essere sicuri che lo sia davvero.',
     fatto: function (h) { var d = inv(h); return !!d && d.righe.filter(function (r) { return r.ubic === 'F-01'; }).every(function (r) { return r.conta1 != null; }); }},
    {g: 'UF 9 · 9 · Inventario', data: '29/01/2027', titolo: 'LI11N: alla catasta F-02 mancano 12 kg', dove: {ep: I + 'documenti'}, percorso: 'WMS → Inventari → Documenti → Registra la conta',
     campi: [['F-02 · Quantità effettivamente contata', '438'], ['01-05-1 · Quantità effettivamente contata', '50'], ['Contato da', 'il tuo nome']],
     nota: 'F-02: conta 438 kg. In 01-05-1 conta 50 TR-PED soltanto sulla riga del pallet TR-PED già presente nel documento. Se la riga è vuota o manca il pallet, NON inserire materiale trovato: verifica la mappa e i trasferimenti precedenti con il docente. F-01 resta a zero. Inserisci il nome e registra LI11N.',
     attesa: 'Differenza −12 kg × 0,95 = 11,40 €: supera la tolleranza di 10 €, il documento chiede la riconta.', fatto: function (h) { var d = inv(h); return !!d && d.righe.every(function (r) { return r.conta1 != null; }) && d.righe.some(function(r){return r.ubic==='01-05-1' && r.mat==='TR-PED' && Number(r.libro)===50 && Number(r.conta1)===50;}) && d.righe.filter(function(r){return r.ubic==='01-05-1';}).every(function(r){return Number(r.conta1)===Number(r.libro);}); }},
    {g: 'UF 9 · 9 · Inventario', data: '29/01/2027', titolo: 'LI14: riconta F-02', dove: {ep: I + 'documenti'}, percorso: 'WMS → Inventari → Documenti → Registra la riconta',
     campi: [['F-02 FERRO · Quantità ricontata', '438'], ['Contato da', 'nome del secondo contatore'], ['Pulsante', 'Registra la riconta (LI14)']], attesa: 'Stato «contato» dopo la riconta di tutte le posizioni oltre tolleranza.',
     nota: 'Riconta F-02: 438 kg. La sola differenza prevista è il ferro. Se compare anche 01-05-1, non confermare una nuova eccedenza: chiedi al docente di verificare il pallet e il documento prima di LI20. Inserisci il nome del secondo contatore e registra LI14.', fatto: function (h) { var d = inv(h); return !!d && (d.stato === 'contato' || d.stato === 'chiuso'); }},
    {g: 'UF 9 · 9 · Inventario', data: '29/01/2027', titolo: 'LI20: chiudi l’inventario nel WMS', dove: {ep: I + 'documenti'}, percorso: 'WMS → Inventari → Documenti → Chiudi nel WMS',
     campi: [['Data', '29/01/2027']], attesa: 'F-02 ora riporta 438 kg; i 12 kg mancanti vanno nella zona differenze 999. Ubicazioni sbloccate. Ancora nessuna scrittura.',
     fatto: function (h) { var d = inv(h); return !!d && d.stato === 'chiuso'; }},
    {g: 'UF 8 · 9 · Inventario', data: '29/01/2027', titolo: 'LI21: registra la differenza in contabilità (711)', contabile: true, dove: {ep: I + 'differenze'}, percorso: 'WMS → Inventari → Differenze inventariali → Registra',
     campi: [['Data', '29/01/2027']], attesa: 'Movimento 711: D 65 Differenze inventariali / A 12 Materie prime 11,40. Contabilità e scaffale dicono la stessa cosa: 438 kg.',
     fatto: function (h) { return nReg(h, 'DIFFERENZA_INVENTARIO') > 0; }},
    // ══════════ UF 10 · deposito esterno: la merce sul camion non è né qua né là ══════════
    {g: 'UF 10 · 10 · Deposito esterno', data: '30/01/2027', titolo: 'Trasferimento: 100 TR-PED al deposito esterno D200', dove: {ep: M + 'depositi'}, percorso: 'WMS → Deposito esterno e merce in viaggio → 1 · Crea il trasferimento',
     campi: [['Da dove parte', 'dal magazzino W100 al deposito esterno D200'], ['Materiale', 'TR-PED'], ['Quantità da trasferire', '100'], ['Data', '30/01/2027'], ['Arrivo previsto', '31/01/2027'], ['Pulsante', 'Crea il trasferimento']],
     attesa: 'Trasferimento UB001 e 2 compiti di prelievo per il deposito (2 pallet da 50, i più vecchi) verso la banchina GI-ZONE. Nessuna scrittura: la merce resta nostra.',
     nota: 'La filiale vicino ai cantieri vuole avere le transenne pedonali a portata di mano. Negli ERP enterprise è un ordine di trasferimento (tipo UB) tra due depositi della stessa azienda.',
     fatto: function (h) { return ((wm(h).trasferimenti) || []).some(function (t) { return t.mat === 'TR-PED' && t.a === 'D200'; }); }},
    {g: 'UF 10 · 10 · Deposito esterno', data: '30/01/2027', titolo: 'RF: preleva i 2 pallet per il deposito', dove: {ep: M + 'rf'}, percorso: 'WMS → Pistola RF → Compiti',
     campi: [['Data di lavoro', '30/01/2027'], ['Compiti', 'i 2 «Prelievo per il deposito esterno» verso GI-ZONE']], attesa: '100 TR-PED in banchina GI-ZONE: stato del trasferimento «prelevato, pronto da spedire».', nota: rf,
     fatto: function (h) { return confermati(h, 'DEPOSITO', 2); }},
    {g: 'UF 10 · 10 · Deposito esterno', data: '30/01/2027', titolo: 'Uscita 351: il camion parte, la merce è in viaggio', dove: {ep: M + 'depositi'}, percorso: 'WMS → Deposito esterno e merce in viaggio → 2 · Carica il camion',
     campi: [['Trasferimento', 'UB001 · W100 → D200 · 100 TR-PED'], ['Data di partenza', '30/01/2027'], ['Pulsante', 'Registra l’uscita 351 (merce in viaggio)']],
     attesa: 'Stato 🚚 «IN VIAGGIO: non è né qua né là». Tabella per luogo, TR-PED: W100 200 + in viaggio 100 + D200 0 = 300 contabili. Nessuna scrittura.',
     nota: 'La merce sul camion è nostra e a bilancio, ma non si può vendere da W100 e non è ancora nel deposito: per questo il sistema la mette in un posto a parte.',
     fatto: function (h) { return ((wm(h).trasferimenti) || []).some(function (t) { return t.mat === 'TR-PED' && !!t.partito; }); }},
    {g: 'UF 10 · 10 · Deposito esterno', data: '30/01/2027', titolo: 'Dove si trova? Le TR-PED sul camion', dove: {ep: M + 'mappa'}, percorso: 'WMS → Mappa delle ubicazioni → «🔎 Dove si trova?» TR-PED; poi WMS → Arretrato e scadenze',
     campi: [['Dove si trova', 'TR-PED: 200 ✅ libere a scaffale; 100 ⛔ «SUL CAMION tra due depositi»'], ['Mappa', 'in fondo il riquadro «Fuori dal magazzino W100»: IN-VIAGGIO con 100 TR-PED'],
       ['Arretrato', 'data di oggi 30/01/2027: riquadro «5 · Merce in viaggio tra depositi», UB001 🟡 scade fra 1 giorno; con 01/02/2027 diventa 🔴 in ritardo']],
     attesa: '300 TR-PED in contabilità, ma solo 200 prelevabili da W100: le altre 100 non sono né qua né là.',
     nota: 'Lettura: spunta a mano. È lo «stock in transito» della rete dei depositi che si studia nella MasterSupplyChain Academy.'},
    {g: 'UF 10 · 10 · Deposito esterno', data: '31/01/2027', titolo: 'Entrata 101 al deposito: il viaggio è finito', dove: {ep: M + 'depositi'}, percorso: 'WMS → Deposito esterno e merce in viaggio → 3 · Ricevi all’arrivo',
     campi: [['Trasferimento', 'UB001 in viaggio'], ['Quantità contata all’arrivo', 'vuoto = tutte le 100'], ['Data di arrivo', '31/01/2027'], ['Pulsante', 'Registra l’entrata 101']],
     attesa: 'Stato «arrivato il 31/01/2027». TR-PED: W100 200 + in viaggio 0 + D200 100 = 300. Nessuna scrittura.',
     nota: 'Se all’arrivo ne mancassero, la differenza andrebbe nella zona 999 e si registrerebbe con l’inventario (LI21).',
     fatto: function (h) { return ((wm(h).trasferimenti) || []).some(function (t) { return t.mat === 'TR-PED' && !!t.arrivato; }); }},
    // ══════════ UF 8 · valori di magazzino; UF 11 · KPI ══════════
    {g: 'UF 8 · 10 · Valori e controlli', titolo: 'Valorizza la rimanenza di ferro: FIFO, LIFO, costo medio, standard', dove: {ep: I + 'valorizzazione'}, percorso: 'WMS → Inventari → Valorizzazione delle rimanenze',
     campi: [['Materiale', 'FERRO, 438 kg (un solo acquisto: 3.000 kg a 1,00 €/kg, fattura a 1,02)'], ['Costo standard (in bilancio)', '438 × 0,95 = 416,10'],
       ['Domanda', 'perché FIFO, LIFO e costo medio coincidono qui? (un solo prezzo d’acquisto). Che cosa cambierebbe con un secondo acquisto a un prezzo diverso?']],
     nota: 'Lettura e ragionamento: spunta a mano. In questo sistema il magazzino è a costo standard; le differenze verso il prezzo pagato sono nel conto 63 (150 alla MIGO + 60 alla MIRO).'},
    {g: 'UF 8 · 10 · Valori e controlli', titolo: 'Monitor: quadratura scorte contabili (IM) e WMS', dove: {ep: M + 'monitor'}, percorso: 'WMS → Monitor del magazzino',
     campi: [['Confronto', 'per ogni materiale quantità IM = somma delle UdC nel WMS'], ['Aree di passaggio', 'GR-ZONE, GI-ZONE, Q-ZONE e PSA vuote; differenze 999 registrate']],
     attesa: 'Tutte le righe «quadra»: TR-STD 0, TR-ALTA 50, TR-PED 300 (200 in W100 e 100 nel deposito D200), FERRO 438.', nota: 'Lettura: spunta a mano.'},
    {g: 'UF 10 · 10 · Valori e controlli', titolo: 'Scorta minima: il ferro è sotto il minimo', dove: {ep: M + 'scorte'}, percorso: 'WMS → Scorta minima e riordino (l’avviso rosso compare anche nel Monitor)',
     campi: [['Riga FERRO', 'libera 438 + in arrivo 0 = 438 kg, minima 500, massima 3.000'], ['Stato', '🔴 SOTTO SCORTA: riordina'], ['Proposta', '3.000 − 438 = 2.562 kg'],
       ['Decisione', 'la richiesta d’acquisto si farà a febbraio: in questo esercizio NON crearla']],
     attesa: 'Avviso rosso in alto: «1 materiale sotto la scorta minima: FERRO → riordina 2.562 kg». Le transenne non hanno un minimo impostato: riga grigia.',
     nota: 'Lettura: spunta a mano. Il ferro è sceso sotto il minimo dopo il prelievo per la produzione e i 12 kg mancanti all’inventario.'},
    {g: 'UF 8 · 10 · Valori e controlli', titolo: 'Controlla il valore delle scorte e le differenze inventariali', dove: {ep: I + 'valorizzazione'}, percorso: 'Inventario → Valorizzazione delle rimanenze',
     campi: [['Ferro residuo', '438 kg × 0,95 €/kg = 416,10 € a costo standard'],
       ['Prodotti finiti residui', '50 TR-ALTA + 300 TR-PED a costo standard, totale 10.964 €'],
       ['Controllo', 'Confronta quantità reali, valore delle scorte e differenze d’inventario senza compilare Dare/Avere']],
     nota: 'Esercizio di contabilità DI MAGAZZINO: controlla giacenze, prezzi e valorizzazione. Nessuna partita doppia; conferma la lettura dopo la verifica.'},
    {g: 'UF 11 · 10 · Valori e controlli', titolo: 'KPI di magazzino del mese', dove: {ep: Z + 'kpi'}, percorso: 'WMS → Innovazione → KPI di magazzino',
     campi: [['Leggi', 'accuratezza dell’inventario, ordini perfetti, tempo dal ricevimento allo scaffale, compiti per risorsa'], ['Commenta', 'quale KPI miglioreresti per primo e con quale tecnologia (RFID, ondate, slotting)?']],
     nota: 'Lettura: spunta a mano. Un KPI vale se dichiari perimetro, unità e denominatore.'},
    {id: 'mag5-consegna', g: 'Consegna', titolo: 'Consegna l’esercitazione al docente', dove: {ep: 'allievo.consegna'}, percorso: 'La mia area → Consegna il lavoro',
     campi: [['Esercizio', 'Magazziniere 5.0: un mese di magazzino'], ['Nota', 'eventuali dubbi, errori corretti e la tua risposta sui KPI']],
     nota: 'Il docente vede tutti i documenti, i compiti RF e le scritture. Spunta a mano dopo la consegna.'}
  ];

  // Guida didattica uniforme per tutti gli 82 passaggi.
  // Distingue le azioni reali del gestionale dalle semplici conferme di lettura.
  // La spunta finale di un'operazione rimane sempre legata a p.fatto(h),
  // non al clic su "Ho letto" o alla pressione di un pulsante.
  function leggi(nome, serve, sel) {
    var p = {t:'leggi',nome:nome,serve:serve};
    if(sel)p.sel=sel;
    return p;
  }
  function istruzioni(p) {
    var out=[leggi('Apri la schermata del passo',
      'Rimani nell’esercitazione già aperta. Premi «Apri ➜» nella guida per raggiungere direttamente la schermata operativa di questo passo. '+
      'Se compare «Sei qui ✓» sei già nella schermata giusta: non tornare al Launchpad e non cambiare corso.')];
    (p.campi||[]).forEach(function(c,i) {
      var nome=String(c[0]||'Campo '+(i+1)), valore=String(c[1] == null ? '' : c[1]);
      var comando=/^(pulsante|comando|azione|salva|conferma|stampa)$/i.test(nome);
      var osserva=/^(leggi|guarda|controlla|verifica|risultato|copia|poi|infine)$/i.test(nome);
      var modo=comando?'COMANDO DA PREMERE':osserva?'CONTROLLO DA FARE':'DATO DA INSERIRE O SELEZIONARE';
      var come=comando?'Dopo avere verificato tutti i campi, trova il pulsante con il testo indicato e premilo UNA sola volta.':
        osserva?'Cerca il riquadro o la tabella indicati e leggili con attenzione.':
        'Trova l’etichetta esatta del campo nella pagina, clicca nella casella (oppure apri il menu a tendina) e inserisci il valore qui sotto.';
      out.push(leggi((i+1)+' · '+nome,
        modo+'. PERCORSO: '+String(p.percorso||p.titolo)+'. '+
        'CERCA: «'+nome+'». VALORE / OPERAZIONE: '+valore+'. '+
        'COME: '+come+' PERCHÉ: questo dato serve alla transazione «'+p.titolo+'»; le informazioni salvate saranno usate dal processo successivo. '+
        'VERIFICA: assicurati che il dato inserito o la selezione corrispondano al valore richiesto, prima di confermare. '+
        'Se il sistema propone codici di pallet, lotti, UdC, consegne o SSCC, COPIA quelli che compaiono nel tuo account, non inventarli. '+
        'Se non trovi il comando, controlla la pagina aperta e usa «Apri ➜» nel tutor; NON azzerare nulla.'));
    });
    if(p.nota)out.push(leggi('Attenzione / perché lo fai',String(p.nota)));
    // Non anticipare la soluzione della partita doppia: il tutor mostra
    // Dare/Avere solo dopo la ricostruzione dell'allievo, come da regole Academy.
    if(p.attesa)out.push(leggi('Verifica il risultato',
      'Dopo il salvataggio, confronta la schermata con questo risultato atteso: '+String(p.attesa)));

    out.push(leggi(p.fatto?'Attendi la spunta automatica ✓':'Conferma la lettura ✓',
      p.fatto?'Non basta confermare questo testo: il tutor deve leggere il movimento, il documento o il parametro realmente SALVATO. '+
        'Se non compare ✓, torna nella schermata, verifica il messaggio di esito e NON ripetere automaticamente un movimento già contabilizzato. Chiedi al docente di controllare i dati.' :
        'Questo è un controllo di lettura senza movimento contabile. Dopo averlo realmente svolto, premi «✓ Fatto» nel pannello. Solo allora il pulsante «Avanti» sarà disponibile.'));
    return out;
  }
  function avvioDettagli() {
    return [
      {t:'campo',sel:'#lg-data',nome:'Data di avvio',valore:'2027-01-04',
       serve:'Inserisci 04/01/2027: è la data dello SCENARIO SIMULATO, anche se il corso viene svolto in un altro giorno o anno.'},
      {t:'scelta',sel:'#lg-quiz',nome:'Esercizio solo magazzino',valore:'no',
       serve:'Il corso Pistoia è operativo: i documenti logistici sono registrati automaticamente. Non si compilano scritture Dare/Avere.'},
      {t:'pulsante',sel:'[data-prefisso="lg"] [data-azione="lg"]',
       nome:'Avvia il percorso logistico',
       serve:'Premi UNA volta «Avvia il percorso logistico». Attendi «Percorso logistico avviato». NON premere di nuovo e NON selezionare un secondo scenario.'},
      leggi('2 · Controlla le giacenze iniziali',
        'Devi trovare banca 50.000 €, 200 TR-STD, 200 TR-ALTA, 300 TR-PED (totale prodotti 22.785 €); ferro ZERO. '+
        'Non devi ricostruire alcuna scrittura di apertura. '+
        'La spunta arriva dai dati salvati: non la metti manualmente.')
    ];
  }
  function attivazioneWms() {
    return [
      leggi('1 · Vai in WMS → Struttura e attivazione',
        'Premi «Apri ➜» nel tutor per entrare direttamente in Struttura e attivazione WMS. Non tornare al Launchpad. Il WMS serve a conoscere DOVE si trova ogni unità di carico, '+
        'non solo quanti pezzi ci sono in contabilità.'),
      {t:'campo',sel:'#at-data',nome:'Data di attivazione',valore:'2027-01-04',
       serve:'Clicca sul campo data evidenziato dal tutor nel riquadro di attivazione WMS. Sostituisci la data proposta: giorno 04, mese 01 (gennaio), anno 2027. Puoi usare anche l’icona del calendario: seleziona gennaio 2027 e poi il giorno 4. Controlla che sia il 4 gennaio 2027, NON il 1 aprile e NON la data di oggi. Non premere ancora il pulsante di attivazione finché la data non è corretta.'},
      {t:'pulsante',sel:'[data-prefisso="at"] [data-azione="at"]',
       nome:'Attiva il magazzino W100',
       serve:'Solo dopo aver verificato la data 04/01/2027 (4 gennaio 2027), premi il pulsante Attiva il WMS UNA sola volta e attendi il messaggio verde. '+
       'Il sistema crea le ubicazioni e distribuisce i pallet già presenti: non è un acquisto e non crea una seconda giacenza.'},
      leggi('2 · Controlla il risultato',
       'Il magazzino deve mostrare 41 ubicazioni e 14 UdC: 4 pallet TR-STD, 4 TR-ALTA e 6 TR-PED, da 50 pezzi ciascuno. '+
       'Quantità contabili e fisiche devono coincidere. La spunta arriva automaticamente solo se W100 è attivo.')
    ];
  }
  function introduzionePratica(p) {
    if(p.titolo.indexOf('Leggi la mappa:')===0)return [
      leggi('1 · Apri la mappa del WMS','Vai su Magazzino → Mappa delle ubicazioni. Osserva la legenda e le corsie 01, 02 e 03.'),
      leggi('2 · Decifra 01-03-1','01 = corsia, 03 = campata, 1 = livello. Premi la relativa ubicazione nella mappa: leggi materiale, quantità e UdC.'),
      leggi('3 · Conosci le aree di servizio','GR-ZONE = ricevimento, GI-ZONE = spedizione, Q-ZONE = quarantena, PSA-L1 = bordo linea, F-01/F-02 = cataste ferro.'),
      leggi('4 · Completa il controllo','Confronta la mappa con il testo del tutor, poi premi il pulsante «✓ Fatto» della guida per abilitare il passo successivo.')
    ];
    if(p.titolo.indexOf('Dove si trova? Cerca')===0)return [
      leggi('1 · Apri il campo Dove si trova?','In Magazzino → Mappa delle ubicazioni, nella parte superiore usa la ricerca «🔎 Dove si trova?».'),
      {t:'scelta',sel:'#dove-mat',nome:'Articolo da cercare',valore:'TR-ALTA',
       serve:'Scegli TR-ALTA dal menu. Le ubicazioni trovate si evidenziano sulla mappa.'},
      leggi('2 · Leggi le quattro UdC','Nella tabella sotto la mappa devono apparire 4 pallet TR-ALTA da 50 pezzi, tutti liberi, totale 200 pezzi. Non confondere UdC e codice articolo.'),
      leggi('3 · Ricordati gli identificativi','Per le esercitazioni RF userai i veri codici UdC esposti dal tuo account. Non copiarli da esempi di altri allievi. Premi «✓ Fatto» dopo la verifica.')
    ];
    if(p.titolo.indexOf('Stampa le etichette')===0)return [
      leggi('Che cosa devi fare in questo esercizio',
        'Devi preparare DUE etichette diverse. La prima identifica l’indirizzo dello scaffale 01-03-1. La seconda identifica un pallet reale TR-ALTA (UdC): serve alla pistola RF per riconoscere esattamente quel pallet. Nessun movimento e nessuna partita doppia. Premi «Ho letto» per iniziare.'),
      {t:'scelta',sel:'#cosa',nome:'Tipo etichetta: scaffale',valore:'ubicazioni',mostra:'Ubicazioni (scaffale)',
        serve:'Nella zona a SINISTRA, sopra i codici, scegli «Ubicazioni (scaffale)». Un’ubicazione è un indirizzo fisso, non è un pallet.'},
      {t:'scelta',sel:'#et-codice',nome:'Ubicazione da stampare',valore:'01-03-1',
        serve:'Nel menu «Codice da stampare» scegli 01-03-1. Significa corsia 01, campata 03, livello 1. Sotto deve apparire UNA sola etichetta con scritto UBICAZIONE e 01-03-1.'},
      leggi('Controlla il primo codice',
        'Verifica con gli occhi che l’etichetta mostri 01-03-1, il barcode nero a righe e il QR quadrato. Questo foglio sarebbe applicato allo scaffale. Premi «Ho letto» solo dopo averlo trovato.'),
      {t:'pulsante',sel:'#stampa',nome:'Stampa / salva PDF della posizione',
        serve:'Premi «Stampa / salva PDF». Se non hai una stampante, nella finestra di stampa del browser scegli «Salva come PDF» e salva il documento. Non devi necessariamente stampare su carta: questa è una prova.'},
      {t:'scelta',sel:'#cosa',nome:'Tipo etichetta: pallet',valore:'udc',mostra:'Unità di carico (pallet)',
        serve:'Adesso cambia il menu «Tipo di etichetta» in «Unità di carico (pallet)». Il codice cambia: una UdC identifica il pallet e non l’indirizzo dello scaffale.'},
      leggi('Scegli un pallet reale TR-ALTA',
        'Nel menu «Codice da stampare» scegli una riga che contenga TR-ALTA. I codici UdC sono generati dal TUO magazzino: non inventarne uno. Se il primo codice proposto è già TR-ALTA, lascialo selezionato e premi «Ho letto».'),
      leggi('Confronta le due etichette',
        'Verifica che quella attuale riporti UNITÀ DI CARICO, articolo TR-ALTA, quantità del pallet e ubicazione. Il codice UdC deve essere diverso da 01-03-1, perché identifica una cosa diversa. Poi premi «Ho letto».'),
      {t:'pulsante',sel:'#stampa',nome:'Stampa / salva PDF del pallet',
        serve:'Premi «Stampa / salva PDF» per la seconda etichetta. Anche qui puoi scegliere «Salva come PDF». Alla fine apri «Tutti i punti di questo passo» per ricontrollare e conferma «✓ Fatto» nella guida: questa prova di sola lettura non modifica le scorte.'}
    ];
    if(p.titolo.indexOf('RF Interroga:')===0)return [
      leggi('1 · Che cosa stai imparando?',
        'Una pistola RF legge un barcode e chiede al WMS dove si trova la merce. Ora SIMULI la lettura digitando il codice e premendo Invio. La scheda «Interroga» serve solo a consultare: non carica, non scarica e non sposta pallet. La risorsa MAG01 Marco va bene. Premi «Ho letto» per iniziare.'),
      {t:'leggi',sel:'#rf-q',nome:'2 · Digita 01-03-1 e premi INVIO',
       serve:'GUARDA LA CASELLA A SINISTRA, evidenziata in giallo. Scrivi esattamente 01-03-1 (corsia 01, campata 03, livello 1: attenzione, NON 01-03-01). Poi premi il tasto Invio della tastiera. Leggi il risultato sotto la casella: articolo, quantità e codice UdC. Solo DOPO premi «Ho letto, vai avanti».'},
      {t:'leggi',sel:'#rf-q',nome:'3 · Interroga un pallet (UdC)',
       serve:'Nel risultato della prova precedente trova «UdC» e il suo codice reale. Copialo, scrivilo nella stessa casella e premi INVIO: ora il WMS ti dice dove si trova quel pallet. La casella si svuota automaticamente dopo la lettura, non è un errore. Leggi la risposta e premi «Ho letto».'},
      {t:'leggi',sel:'#rf-q',nome:'4 · Cerca tutti i pallet TR-PED',
       serve:'Nella stessa casella digita TR-PED e premi INVIO: il WMS elenca le sue ubicazioni. Controlla che le quantità complessive siano 300 pezzi su sei pallet da 50. Premi «Ho letto» e poi «✓ Fatto, avanti» per continuare il corso.'}
    ];
    return null;
  }
  // Dati ricavati esclusivamente dallo stato dell'esercizio corrente.
  // Non si suppone che i progressivi della consegna o dei pallet siano uguali per tutti.
  function datiCaricoGamma(h) {
    var c = consegna(h, 'GAMMA-150');
    var tr = c && trasporti(h).find(function(t) {
      return (t.consegne || []).some(function(n) { return String(n) === String(c.numero); });
    });
    return {consegna:c, trasporto:tr, colli:colli(h, 'GAMMA-150')};
  }
  function diagnosiCaricoGamma(h) {
    var d = datiCaricoGamma(h), righe = [];
    righe.push([!!d.consegna, d.consegna ? 'Documento di consegna Gamma: ' + d.consegna.numero + ' (non è un SSCC).' : 'Consegna Gamma non trovata: controlla SD → Consegne. Non inventare documenti.']);
    righe.push([!!d.trasporto, d.trasporto ? 'Trasporto ' + d.trasporto.numero + ' già creato: NON ricrearlo.' : 'Trasporto di Gamma da creare, una sola volta.']);
    righe.push([d.colli.length === 3, 'Fonte: passo precedente «Imballa Gamma in 3 colli» → tabella «Colli della consegna» → colonna SSCC. Il tuo imballaggio contiene ' + d.colli.length + ' colli.']);
    d.colli.forEach(function(x, i) {
      righe.push([!!x.caricato, 'Collo ' + (i + 1) + ' · SSCC ' + x.sscc + ' · ' + x.qta + ' pz · ' + (x.caricato ? 'GIÀ CARICATO: non ripetere' : 'DA CARICARE')]);
    });
    if (d.colli.length !== 3) righe.push([false, 'Controlla i colli già registrati nella pagina Imballo, selezionando Gamma. Non imballare due volte una consegna già imballata.']);
    return righe;
  }
  function istruzioniCaricoGamma() {
    var punti = [];
    function controllato(t, sel, nome, valore, serve, verifica, fonte) {
      var d = {t:t, sel:sel, nome:nome, serve:serve, ripeti:true, statoObbligatorio:true, fatto:verifica};
      if (valore !== undefined) d.valore = valore;
      if (fonte) d.valoreDaStato = fonte;
      return d;
    }
    function haTrasporto(h) { return !!datiCaricoGamma(h).trasporto; }
    function campoTrasporto(id, nome, valore, serve, t, fonte) {
      return controllato(t || 'campo', '#vt-' + id, nome, valore, serve, function(h, el) {
        if (haTrasporto(h)) return true;
        var v = fonte ? fonte(h) : valore;
        return v !== undefined && !!el && String(el.value).trim() === String(v);
      }, fonte);
    }
    punti.push(campoTrasporto('consegne','Numero della consegna Gamma',undefined,
      'Questo numero identifica la consegna, NON il collo. Se il trasporto esiste già, Virgilio salta automaticamente tutta la creazione.', 'campo',
      function(h){var c=datiCaricoGamma(h).consegna;return c ? String(c.numero) : undefined;}));
    punti.push(campoTrasporto('vettore','Vettore','V20','Scegli V20 — Corriere Centro Italia Spa.','scelta'));
    punti.push(campoTrasporto('targa','Targa','CD456EF','Scrivi la targa del camion.'));
    punti.push(campoTrasporto('autista','Autista','Luca Esempio','Scrivi il nome dell’autista.'));
    punti.push(campoTrasporto('porto','Porto','assegnato','Il trasporto è pagato dal destinatario.','scelta'));
    punti.push(campoTrasporto('data','Data di carico','2027-01-21','Imposta 21 gennaio 2027, data della simulazione.'));
    punti.push(controllato('pulsante','[data-prefisso="vt"] [data-azione="vt"]','Crea trasporto',undefined,
      'Premi UNA volta solo se il trasporto Gamma non esiste ancora. Il tutor controlla il documento realmente salvato.',haTrasporto));
    // Tre coppie di istruzioni con lo stesso ordine del reale imballaggio.
    // Verifica esatta come stringa: un SSCC di 18 cifre non è un numero aritmetico.
    for (var k=0;k<3;k++) (function(i) {
      function collo(h){return datiCaricoGamma(h).colli[i];}
      function codice(h) {var x=collo(h);return x && /^\d{18}$/.test(String(x.sscc)) ? String(x.sscc) : undefined;}
      function caricato(h){var x=collo(h);return !!(x && x.caricato);}
      punti.push(controllato('campo','#ca-sscc','Collo ' + (i+1) + ' · SSCC letto sul collo',undefined,
        'Questo codice di 18 cifre è stato generato dal TUO imballaggio di Gamma: passo precedente, WMS → Imballo e etichette SSCC → Colli della consegna → colonna SSCC. Copialo o digitalo per intero. Non scrivere il numero della consegna. Se è già caricato, il tutor lo salta.',
        function(h,el){return caricato(h) || (!!codice(h) && !!el && String(el.value).trim() === codice(h));},codice));
      punti.push(controllato('campo','#ca-data','Data del collo ' + (i+1),'2027-01-21',
        'Imposta 21 gennaio 2027 anche per questo collo. La data non è quella del giorno reale.',
        function(h,el){return caricato(h) || (!!el && el.value === '2027-01-21');}));
      punti.push(controllato('pulsante','[data-prefisso="ca"] [data-azione="ca"]','Carica il collo ' + (i+1),undefined,
        'Premi «Carica il collo» una sola volta, dopo aver scritto il codice SSCC e la data. Il tutor passa al collo successivo solo quando quello attuale risulta davvero caricato.',caricato));
    })(k);
    return punti;
  }
  function istruzioniSscc(p) {
    var titolo=p.titolo||'';
    var imballo=/^Imballa (Beta|Delta|Gamma)/.test(titolo);
    var carico=/RF Carico/.test(titolo);
    if(!imballo&&!carico)return null;
    var beta=/Beta/.test(titolo),delta=/Delta/.test(titolo);
    var d=beta?'80000001':delta?'80000002':null;
    var count=beta?7:delta?3:3;
    var help='SSCC = codice univoco a 18 cifre per UN collo/pallet. Il numero consegna non è l’SSCC; '+
      'questi codici vengono generati dal software dopo il prelievo e l’imballo (prefisso GS1 fittizio).';
    if(imballo)return [
      leggi('1 · Da dove vengono i codici?','Vai su Sistema integrato → Spedizione → Imballo. '+help),
      ...(d?[{t:'scelta',sel:'#im-consegna',nome:'Consegna da imballare',valore:d,
        serve:'Seleziona la consegna '+d+'. Deve essere già prelevata e presente nella lista; altrimenti completa prima i compiti RF di prelievo.'}]:
        [leggi('Seleziona Gamma','Seleziona la consegna Gamma già prelevata: leggi il numero ESATTO nella schermata delle consegne, non riusare il numero di Beta.')]),
      {t:'scelta',sel:'#im-imballo',nome:'Tipo di pallet',valore:'EUR',
       serve:'Scegli EUR: pallet europeo con regola di confezionamento da 50 transenne per collo.'},
      {t:'campo',sel:'#im-perCollo',nome:'Pezzi per collo',valore:'50',
       serve:'Scrivi 50 pezzi per pallet. Numero atteso di colli: '+count+'. Il totale deve quadrare con la consegna.'},
      {t:'pulsante',sel:'[data-prefisso="im"] [data-azione="im"]',
       nome:'Crea i colli (SSCC)',serve:'Inserisci la data di gennaio 2027 prevista nel passaggio, poi premi UNA sola volta. Il sistema genera '+count+' SSCC differenti.'},
      leggi('2 · Dove si vedono gli SSCC?','Resta nella pagina Imballo; dopo il salvataggio scorri fino alla tabella «Colli della consegna», colonna SSCC: leggi '+count+' codici di 18 cifre.'),
      leggi('3 · Stampa le etichette','Usa «Stampa le etichette»: ogni pallet ha il suo barcode GS1-128 (00). Le userai nel carico RF o nel trasporto. La spunta arriva solo quando risultano creati '+count+' colli.')
    ];
    return [
      leggi('1 · Recupera i codici SSCC','Prima apri Spedizione → Imballo, scegli la consegna '+(d||'di Beta')+' e leggi gli SSCC REALI dei pallet nella colonna SSCC. '+help),
      leggi('2 · Dove caricare','Vai in Magazzino → Pistola RF → scheda «🚛 Carico»; il trasporto deve essere già creato e deve contenere quella consegna.'),
      {t:'leggi',sel:'#rf-sscc',nome:'Leggi un SSCC alla volta',
       serve:'Nella casella «Leggi l’SSCC del collo da caricare» digita/scansiona il PRIMO codice reale di 18 cifre e premi Invio. Poi passa al secondo e continua. NON usare il codice ordine o consegna.'},
      leggi('3 · Controlla la quantità','Sono attesi '+count+' pallet caricati. Lo stesso SSCC non deve essere usato due volte. Se il codice viene rifiutato, torna all’Imballo e controlla trasporto e numero.'),
      leggi('4 · Verifica il risultato','La spunta avviene quando tutti i pallet previsti risultano caricati nel trasporto. Non registrare l’uscita merci se il carico è incompleto.')
    ];
  }
  passi.forEach(function(p) {
    p.principiante = true; // tutor "prima volta": accesso, una sola azione, controllo, recupero
    p.punti = p.titolo === 'Trasporto e carico da scrivania' ? istruzioniCaricoGamma() : (introduzionePratica(p) || istruzioniSscc(p) || istruzioni(p));
    if(p.id==='mag5-avvio')p.punti=avvioDettagli();
    if(p.id==='mag5-attiva')p.punti=attivazioneWms();
    if(p.titolo.indexOf('MIRO: la fattura arriva')===0) {
      p.punti = [
        leggi('1 · Apri Fatture fornitore','Premi Apri ➜. Cerca il modulo MM → Fatture fornitore. Non aprire le fatture clienti.'),
        leggi('2 · Seleziona ordine 4500000001','Nel menu Con riferimento all’ordine seleziona 4500000001 · Acciaierie Umbre Spa.'),
        leggi('3 · Numero fattura: FR-2027-014','Clicca nella casella Numero fattura del fornitore, seleziona il testo con CTRL+A e scrivi FR-2027-014. Prima F, poi R.'),
        leggi('4 · QUANTITÀ OBBLIGATORIA: 3000','FERMATI sulla casella chiamata «Quantità (vuoto = tutto l’entrato)». Clicca DENTRO la casella, premi CTRL+A per selezionare lo zero o il valore presente, poi digita le quattro cifre 3, 0, 0, 0. Il campo deve mostrare 3000. Non scrivere 0, 3.000, 3,000, 2850 o kg. Non lasciare vuoto. Premi TAB per uscire dalla casella e verifica che sia rimasto 3000. I 150 kg rottamati fanno parte dei 3000 kg ricevuti e fatturati.'),
        leggi('5 · Prezzo unitario: 1.02','Clicca nella casella Prezzo fatturato (vuoto = prezzo d’ordine). Premi CTRL+A e digita 1.02 (oppure 1,02 se il browser richiede la virgola). Verifica che il valore sia un euro e due centesimi.'),
        leggi('6 · Accetta la differenza di prezzo','Spunta la casella Accetto la differenza di prezzo.'),
        leggi('7 · Data: 8 gennaio 2027','Nel campo Data imposta giorno 08, mese 01, anno 2027.'),
        leggi('8 · Controlla PRIMA di registrare','Ordine 4500000001; fattura FR-2027-014; QUANTITÀ 3000; prezzo 1,02; differenza accettata; data 08/01/2027. Solo ora premi il comando di registrazione della fattura una volta.'),
        leggi('9 · Verifica il risultato','Imponibile 3060,00 euro; IVA 673,20 euro; totale 3733,20 euro. Se compare un errore sulla quantità, torna alla casella Quantità e sostituisci 0 con 3000. Se la fattura è già registrata, non duplicarla. Attendi la spunta automatica.')
      ];
    }
    if(!p.grande)p.grande='COSA IMPARI: '+p.titolo+'. '+(p.fatto?
      'Esegui un comando reale nel gestionale: il tutor conferma soltanto quando trova l’operazione salvata.':
      'Osserva e interpreta la schermata, poi spunta «✓ Fatto» quando hai davvero completato la verifica.');
  });

  // Percorso magazzinieri: nessuna prova di partita doppia, neppure
  // nelle istruzioni dei movimenti contabili generati automaticamente.
  // FIFO, LIFO, costo medio, giacenze e costi standard restano formativi.
  passi.forEach(function(p) {
    p.contabile = false;
    if (p.attesa && /\b[Dd] \d|\b[Aa] \d|Dare\/Avere|partita doppia/.test(p.attesa)) {
      p.attesa = 'Verifica nel modulo operativo il documento registrato, le quantità, il costo unitario e il valore delle scorte. Il sistema aggiorna la contabilità generale automaticamente, senza alcuna compilazione dell’allievo.';
    }
    if (p.nota && /\b[Dd] \d|\b[Aa] \d/.test(p.nota)) {
      p.nota = 'Verifica movimenti e valore delle scorte nel modulo di magazzino. Non è richiesto alcun esercizio di partita doppia.';
    }
    if (p.punti) p.punti = p.punti.filter(function (d) {
      return !/ricostruisci Dare|ricostruzione contabile|libro giornale|scrittura di apertura/i.test(String(d.serve || '') + ' ' + String(d.nome || ''));
    });
  });
  window.MSA_ESERCIZIO = {codice: 'magazziniere-5', titolo: 'Magazziniere 5.0: un mese di magazzino (gennaio 2027)', versione: 'erp-ft', pannelloAutomatico: true, verificaRagioneria: false, passi: passi};
})();
