/* Esercitazione «Pianificazione dei fabbisogni (MRP)» nel sistema integrato della Ferro & Transenne.
   L'allievo è il pianificatore: mette il piano di vendita (MD61), i parametri MRP (MM02), lancia la pianificazione (MD01N),
   legge la lista fabbisogni/scorte (MD04), trasforma un ordine pianificato in ordine di produzione (CO40),
   fa approvare e ordinare la richiesta d'acquisto del ferro nata dall'MRP (ME54N, ME21N) e rilancia la pianificazione.
   Si fa nella stessa azienda del percorso: nessuna data fissa, l'allievo usa un giorno del suo periodo aperto.
   La pianificazione non scrive in contabilità: nessuna ragioneria da ricostruire. */
(function () {
  'use strict';
  var PP = 'erp_produzione.', MM = 'erp_acquisti.';
  var mrp = function (h) { return h.S.mrp || {pir: [], param: {}, proposte: [], esecuzioni: []}; };
  var rdaMrp = function (h) { return (h.S.rda || []).filter(function (r) { return r.mrp; }); };
  var btn = function (pref, az) { return '[data-prefisso="' + pref + '"] [data-azione="' + (az || pref) + '"]'; };
  var campo = function (sel, etichetta, valore, serve) { return {auto: true, t: 'campo', sel: sel, etichetta: etichetta, nome: etichetta, valore: String(valore), serve: serve || 'Scrivi nel campo «' + etichetta + '».'}; };
  var scegli = function (sel, etichetta, valore, testo, serve) { return {auto: true, t: 'campo', sel: sel, etichetta: etichetta, nome: etichetta, valore: valore, testo: testo || valore, serve: serve || 'Scegli «' + (testo || valore) + '».'}; };
  var data = function (sel, serve) { return {auto: true, t: 'campo', sel: sel, etichetta: 'Data', nome: 'Data', valore: 'un giorno del tuo periodo aperto', serve: serve || 'Scrivi la data di oggi del tuo sistema (un giorno del mese aperto).', fatto: function (h, el) { return !!(el && el.value); }}; };
  var premi = function (sel, nome, serve) { return {auto: true, t: 'pulsante', sel: sel, bottone: nome, nome: nome, serve: serve || 'Premi il pulsante una volta sola.'}; };
  var leggi = function (testo, dove) { return {auto: true, t: 'leggi', nome: testo, dove: dove || '', serve: testo}; };

  var passi = [
    {id: 'mrp-intro', g: '1 · Prima di cominciare', titolo: 'Che cosa fa l’MRP', dove: {ep: PP + 'mrp'}, percorso: 'Produzione → Pianificazione fabbisogni (MRP)',
     campi: [['Il problema', 'quanto produrre e quanto ferro comprare, e quando, per servire ordini e previsioni'], ['Chi decide', 'l’MRP propone, il pianificatore conferma'],
             ['Ordine dei lavori', 'piano di vendita → parametri → pianificazione → MD04 → ordini veri']],
     nota: 'Leggi le cinque schede della pagina, poi spunta il passo. L’MRP non scrive in contabilità: propone soltanto.'},

    {id: 'mrp-md61', g: '2 · Il piano di vendita', titolo: 'MD61: il commerciale prevede 600 transenne standard', dove: {ep: PP + 'mrp'}, percorso: 'Pianificazione fabbisogni → 1 · Piano di vendita (MD61)',
     punti: [scegli('#pir-materiale', 'Prodotto', 'TR-STD', 'TR-STD — Transenna standard'), data('#pir-data', 'Scrivi un giorno del mese SUCCESSIVO a quello in cui lavori: il piano guarda avanti.'),
             campo('#pir-qta', 'Quantità prevista nel mese (pz)', '600', 'È la previsione di vendita del mese.'), premi(btn('pir'), 'Salva il fabbisogno primario')],
     campi: [['Prodotto', 'TR-STD'], ['Mese', 'il mese prossimo'], ['Quantità', '600 pz']],
     attesa: 'Nella tabella compare il mese con 600 pianificati. Se nel mese ci sono già ordini cliente, «Resta da pianificare» è più basso: gli ordini consumano il piano (strategia 40).',
     fatto: function (h) { return mrp(h).pir.some(function (p) { return p.materiale === 'TR-STD' && p.qta >= 600; }); }},

    {id: 'mrp-par-trstd', g: '3 · I parametri', titolo: 'MM02: scorta di sicurezza di 50 transenne', dove: {ep: PP + 'mrp'}, percorso: 'Pianificazione fabbisogni → 2 · Parametri MRP (MM02)',
     punti: [scegli('#par-materiale', 'Materiale', 'TR-STD', 'TR-STD — Transenna standard'), scegli('#par-lotto', 'Dimensione del lotto', 'EX', 'EX · lotto per lotto'),
             campo('#par-sicurezza', 'Scorta di sicurezza', '50', 'Sotto 50 pezzi il magazzino non deve mai scendere.'), campo('#par-gg', 'Giorni di produzione', '5'), premi(btn('par'), 'Salva la vista MRP')],
     campi: [['Materiale', 'TR-STD'], ['Lotto', 'EX lotto per lotto'], ['Scorta di sicurezza', '50 pz'], ['Giorni di produzione', '5']],
     attesa: 'Nella tabella dei parametri TR-STD ha procedura E (produzione), lotto EX, sicurezza 50, 5 giorni.',
     fatto: function (h) { var p = mrp(h).param['TR-STD']; return !!p && p.sicurezza >= 50; }},

    {id: 'mrp-par-ferro', g: '3 · I parametri', titolo: 'MM02: il ferro si compra a fasci da 1.000 kg', dove: {ep: PP + 'mrp'}, percorso: 'Pianificazione fabbisogni → 2 · Parametri MRP (MM02)',
     punti: [scegli('#par-materiale', 'Materiale', 'FERRO', 'FERRO — Tubo di ferro'), scegli('#par-lotto', 'Dimensione del lotto', 'FX', 'FX · lotto fisso'), campo('#par-fisso', 'Lotto fisso', '1000', 'Il fornitore consegna fasci da 1.000 kg.'),
             campo('#par-sicurezza', 'Scorta di sicurezza', '500'), campo('#par-gg', 'Giorni di consegna del fornitore', '10'), premi(btn('par'), 'Salva la vista MRP')],
     campi: [['Materiale', 'FERRO'], ['Lotto', 'FX 1.000 kg'], ['Scorta di sicurezza', '500 kg'], ['Giorni di consegna', '10']],
     attesa: 'FERRO: procedura F (acquisto), FX 1000, sicurezza 500, 10 giorni. Il livello del ferro è più basso dei prodotti: si pianifica dopo di loro.',
     fatto: function (h) { var p = mrp(h).param.FERRO; return !!p && p.lotto === 'FX' && p.fisso === 1000 && p.sicurezza >= 500; }},

    {id: 'mrp-run1', g: '4 · La pianificazione', titolo: 'MD01N: lancia l’MRP', dove: {ep: PP + 'mrp'}, percorso: 'Pianificazione fabbisogni → 3 · Lancia la pianificazione (MD01N)',
     punti: [data('#run-data', 'La data di OGGI del tuo sistema: da qui l’MRP guarda avanti.'), premi(btn('run'), 'Pianifica tutti i materiali')],
     campi: [['Data di pianificazione', 'oggi'], ['Pulsante', 'Pianifica tutti i materiali']],
     attesa: 'Il messaggio verde dice quanti ordini pianificati e quante richieste d’acquisto ha creato. La tabella mostra i materiali dal livello 0 (finiti) al ferro.',
     fatto: function (h) { return (mrp(h).esecuzioni || []).length >= 1 && ((mrp(h).proposte || []).length > 0 || rdaMrp(h).length > 0); }},

    {id: 'mrp-md04-tr', g: '5 · Leggere la situazione', titolo: 'MD04: la situazione delle transenne', dove: {ep: PP + 'mrp'}, percorso: 'Pianificazione fabbisogni → 5 · Lista fabbisogni/scorte (MD04)',
     punti: [scegli('#md-materiale', 'Materiale', 'TR-STD', 'TR-STD — Transenna standard'), premi(btn('md'), 'Mostra la situazione'),
             leggi('Riga per riga: giacenza, ordini cliente (OrdV), piano di vendita (FabPr), ordini pianificati (OrdPi). La colonna «Disponibile» non scende mai sotto 50.')],
     campi: [['Materiale', 'TR-STD'], ['Da guardare', 'la colonna Disponibile e le righe OrdPi']],
     attesa: 'Gli ordini pianificati arrivano proprio nei giorni in cui la disponibilità scenderebbe sotto la scorta di sicurezza.'},

    {id: 'mrp-md04-ferro', g: '5 · Leggere la situazione', titolo: 'MD04: la situazione del ferro', dove: {ep: PP + 'mrp'}, percorso: 'Pianificazione fabbisogni → 5 · Lista fabbisogni/scorte (MD04)',
     punti: [scegli('#md-materiale', 'Materiale', 'FERRO', 'FERRO — Tubo di ferro'), premi(btn('md'), 'Mostra la situazione'),
             leggi('Le righe FbDip sono il ferro che serve agli ordini pianificati delle transenne: 8 kg per pezzo. Le RdA sono le richieste d’acquisto proposte, tutte multipli di 1.000 kg.')],
     campi: [['Materiale', 'FERRO'], ['Da guardare', 'FbDip (fabbisogno dipendente) e RdA']],
     attesa: 'Il fabbisogno del ferro nasce dagli ordini pianificati delle transenne: è il «dipendente». Se trovi una riga rossa e l’eccezione 06, la copertura arriva in ritardo perché la data di inizio sarebbe già passata.'},

    {id: 'mrp-co40', g: '6 · Dalle proposte agli ordini', titolo: 'CO40: il primo ordine pianificato diventa ordine di produzione', dove: {ep: PP + 'mrp'}, percorso: 'Pianificazione fabbisogni → 4 · Proposte dell’MRP (CO40)',
     punti: [{auto: true, t: 'campo', sel: '#cv-pianificato', etichetta: 'Ordine pianificato', nome: 'Ordine pianificato', valore: 'il primo dell’elenco', serve: 'Scegli il primo ordine pianificato di TR-STD.', fatto: function (h, el) { return !!(el && el.value); }},
             premi(btn('cv'), 'Converti in ordine di produzione')],
     campi: [['Ordine pianificato', 'il primo di TR-STD'], ['Data di inizio', 'vuota = quella proposta']],
     attesa: 'Nasce l’ordine di produzione con la stessa quantità e le stesse date. Se compare un errore sul costo standard, prima va rilasciato il costo standard del prodotto (Controllo di gestione → CK11N e CK24).',
     fatto: function (h) { return (h.S.produzione || []).some(function (o) { return o.pianificato; }); }},

    {id: 'mrp-me54n', g: '6 · Dalle proposte agli ordini', titolo: 'ME54N: il responsabile acquisti approva la richiesta del ferro', dove: {ep: MM + 'richieste'}, percorso: 'Acquisti → Richieste d’acquisto e approvazione → Approvazione (ME54N)',
     punti: [{auto: true, t: 'campo', sel: '#ap-rda', etichetta: 'Richiesta da approvare', nome: 'Richiesta da approvare', valore: 'una richiesta con richiedente MRP', serve: 'Scegli una richiesta d’acquisto di FERRO creata dall’MRP.', fatto: function (h, el) { return !!(el && el.value); }},
             scegli('#ap-decisione', 'Decisione', 'approva', 'approva'), data('#ap-data'), premi(btn('ap'), 'Registra la decisione')],
     campi: [['Richiesta', 'una di FERRO con richiedente MRP'], ['Decisione', 'approva']],
     attesa: 'La richiesta passa ad «approvata». Da ora è un impegno fermo: la prossima pianificazione non la cancella più.',
     fatto: function (h) { return rdaMrp(h).some(function (r) { return r.stato === 'approvata' || r.stato === 'ordinata'; }); }},

    {id: 'mrp-me21n', g: '6 · Dalle proposte agli ordini', titolo: 'ME21N: l’ordine al fornitore dalla richiesta approvata', dove: {ep: MM + 'ordini'}, percorso: 'Acquisti → Ordini d’acquisto → Crea ordine d’acquisto (ME21N)',
     punti: [{auto: true, t: 'campo', sel: '#me-rda', etichetta: 'Con riferimento alla richiesta', nome: 'Con riferimento alla richiesta', valore: 'la richiesta che hai approvato', serve: 'Scegli la richiesta MRP appena approvata.', fatto: function (h, el) { return !!(el && el.value); }},
             scegli('#me-fornitore', 'Fornitore', 'F100', 'F100 — Acciaierie Umbre'), campo('#me-prezzo', 'Prezzo netto €/unità', '0.95', 'Il prezzo standard del ferro: niente differenza prezzo.'), data('#me-data'), premi(btn('me'), 'Salva ordine')],
     campi: [['Richiesta', 'quella approvata'], ['Fornitore', 'F100'], ['Prezzo', '0,95 €/kg'], ['Quantità', 'vuota = quella della richiesta']],
     attesa: 'Nasce l’ordine d’acquisto e la richiesta diventa «ordinata». Ora è un ordine al fornitore: entrerà nella MD04 come OrdAc.',
     fatto: function (h) { return rdaMrp(h).some(function (r) { return r.stato === 'ordinata'; }); }},

    {id: 'mrp-run2', g: '7 · Il giorno dopo', titolo: 'MD01N: rilancia l’MRP', dove: {ep: PP + 'mrp'}, percorso: 'Pianificazione fabbisogni → 3 · Lancia la pianificazione (MD01N)',
     punti: [data('#run-data'), premi(btn('run'), 'Pianifica tutti i materiali')],
     campi: [['Data', 'oggi (o il giorno dopo)'], ['Pulsante', 'Pianifica tutti i materiali']],
     attesa: 'Il messaggio dice che ha cancellato e ricalcolato le proposte non fissate. L’ordine di produzione, la richiesta approvata e l’ordine d’acquisto restano: sono impegni fermi. Nessun doppione.',
     fatto: function (h) { return (mrp(h).esecuzioni || []).length >= 2 && (h.S.produzione || []).some(function (o) { return o.pianificato; }); }},

    {id: 'mrp-fine', g: '7 · Il giorno dopo', titolo: 'MD04 del ferro: che cosa è cambiato', dove: {ep: PP + 'mrp'}, percorso: 'Pianificazione fabbisogni → 5 · Lista fabbisogni/scorte (MD04)',
     punti: [scegli('#md-materiale', 'Materiale', 'FERRO', 'FERRO — Tubo di ferro'), premi(btn('md'), 'Mostra la situazione'),
             leggi('Al posto di una RdA ora c’è l’OrdAc del fornitore; il fabbisogno dell’ordine di produzione è un FbDip «dell’ordine», non più «dell’ordine pianificato».')],
     campi: [['Da confrontare', 'la MD04 di prima con questa']],
     attesa: 'Hai fatto il ciclo del pianificatore: previsione → parametri → proposte → ordini veri → nuova pianificazione. È il lavoro di ogni mattina in una fabbrica con SAP.'}
  ];

  window.MSA_ESERCIZIO = {codice: 'mrp-pianificazione', titolo: 'Pianificazione dei fabbisogni (MRP) · il pianificatore', versione: 'erp-ft', pannelloAutomatico: true, verificaRagioneria: false, passi: passi};
})();
