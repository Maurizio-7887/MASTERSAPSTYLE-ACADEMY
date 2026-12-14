/* Esercitazione «EWM in S/4HANA: dall'entrata del ferro alla spedizione» nel sistema integrato della Ferro & Transenne.
   L'allievo è il capo magazzino: attiva il magazzino W100, riceve il ferro (consegna in entrata), raggruppa il lavoro negli
   ordini di magazzino, lo assegna a un magazziniere e lo conferma (/SCWM/TO_CONF); poi spedisce una consegna di vendita:
   prelievo con l'ordine di magazzino OUTBOUND e uscita merci della consegna (in EWM dalla /SCWM/PRDO, qui VL02N). Il monitor /SCWM/MON accompagna ogni passo.
   Si fa nella stessa azienda del percorso: nessuna data fissa, l'allievo usa un giorno del suo periodo aperto. */
(function () {
  'use strict';
  var M = 'erp_magazzino.', A = 'erp_acquisti.', V = 'erp_vendite.';
  var wm = function (h) { return h.S.wm || {}; };
  var attivo = function (h) { return !!wm(h).attivo; };
  var compiti = function (h) { return wm(h).compiti || []; };
  var wo = function (h) { return ((wm(h).ewm || {}).ordini) || []; };
  var del = function (h, o) { return o.compiti.map(function (n) { return compiti(h).find(function (t) { return t.numero === n; }); }).filter(Boolean); };
  var finito = function (h, o) { var c = del(h, o); return c.length && c.every(function (t) { return t.stato !== 'aperto'; }); };
  var ferroDopo = function (h) { return (h.S.acquisti || []).filter(function (a) { return a.materiale === 'FERRO' && a.qta >= 2000 && attivo(h) && a.data >= wm(h).attivo; }); };
  var putFerro = function (h) { return compiti(h).filter(function (t) { return t.tipo === 'PUTAWAY' && t.mat === 'FERRO' && attivo(h) && t.creato >= wm(h).attivo; }); };
  var ordiniTR = function (h) { return (h.S.ordini || []).filter(function (o) { return o.tipo === 'OR' && o.materiale === 'TR-STD' && o.qta >= 100 && attivo(h) && o.data >= wm(h).attivo; }); };
  var consegneWM = function (h) { return (h.S.consegne || []).filter(function (c) { return c.wm && ordiniTR(h).some(function (o) { return o.numero === c.ordine; }); }); };
  var scegliWO = function (sel, serve) { return {auto: true, t: 'campo', sel: sel, etichetta: 'Ordine di magazzino', nome: 'Ordine di magazzino', valore: 'quello della coda indicata', serve: serve, fatto: function (h, el) { return !!(el && el.value); }}; };
  var btn = function (pref, az) { return '[data-prefisso="' + pref + '"] [data-azione="' + (az || pref) + '"]'; };
  var campo = function (sel, etichetta, valore, serve) { return {auto: true, t: 'campo', sel: sel, etichetta: etichetta, nome: etichetta, valore: String(valore), serve: serve || 'Scrivi nel campo «' + etichetta + '».'}; };
  var scegli = function (sel, etichetta, valore, testo, serve) { return {auto: true, t: 'campo', sel: sel, etichetta: etichetta, nome: etichetta, valore: valore, testo: testo || valore, serve: serve || 'Scegli «' + (testo || valore) + '».'}; };
  var data = function (sel, serve) { return {auto: true, t: 'campo', sel: sel, etichetta: 'Data', nome: 'Data', valore: 'un giorno del tuo periodo aperto', serve: serve || 'Scrivi la data di oggi del tuo sistema (un giorno del mese aperto).', fatto: function (h, el) { return !!(el && el.value); }}; };
  var premi = function (sel, nome, serve) { return {auto: true, t: 'pulsante', sel: sel, bottone: nome, nome: nome, serve: serve || 'Premi il pulsante una volta sola.'}; };
  var leggi = function (testo, dove) { return {auto: true, t: 'leggi', nome: testo, dove: dove || '', serve: testo}; };


  var passi = [
    {id: 'ewm-intro', g: '1 · Prima di cominciare', titolo: 'Che cosa cambia con EWM', dove: {ep: M + 'scwm'}, percorso: 'Magazzino → Monitor EWM e ordini di magazzino (/SCWM/MON)',
     campi: [['Richiesta di magazzino', 'che cosa chiede di muovere merce: la consegna in entrata (/SCWM/PRDI) o in uscita (/SCWM/PRDO)'], ['Compito di magazzino', 'un movimento fisico: un pallet o un fascio da un\'ubicazione a un\'altra'],
             ['Ordine di magazzino', 'il pacchetto di compiti da dare a un magazziniere: un giro, non un pallet alla volta'], ['Uscita merci', 'si registra sulla consegna in uscita (/SCWM/PRDO → Registra uscita merci; qui VL02N): è il momento in cui cambia la contabilità']],
     nota: 'Si lavora nell\'azienda del percorso: se il sistema non è ancora avviato, prima vai in Dati di base → Avvio del sistema. Se il magazzino non è ancora attivo, la pagina te lo dice: lo attiviamo al passo successivo.'},

    {id: 'ewm-attiva', g: '2 · Il magazzino', titolo: 'Attiva il magazzino W100', dove: {ep: M + 'struttura'}, percorso: 'Magazzino → Struttura e attivazione',
     punti: [data('#at-data', 'Un giorno del tuo periodo aperto: da qui ogni entrata e ogni uscita passa dalle ubicazioni.'), premi(btn('at'), 'Attiva il magazzino W100 e carica le giacenze nelle ubicazioni')],
     campi: [['Data di attivazione', 'oggi'], ['Che cosa succede', 'le giacenze di oggi vanno sugli scaffali (001) e sulla catasta del ferro (002)']],
     attesa: 'Il messaggio verde dice quante unità di carico (pallet e fasci) ha creato. Contabilità invariata: si sposta solo la conoscenza di DOVE sta la merce.',
     fatto: function (h) { return attivo(h); }},

    {id: 'ewm-me21n', g: '3 · Il ricevimento', titolo: 'ME21N: ordina 2.000 kg di ferro', dove: {ep: A + 'ordini'}, percorso: 'Acquisti → Ordini d\'acquisto (ME21N)',
     punti: [scegli('#me-fornitore', 'Fornitore', 'F100', 'F100 — Acciaierie Umbre'), scegli('#me-materiale', 'Materiale', 'FERRO', 'FERRO — Tubo di ferro'), campo('#me-qta', 'Quantità', '2000'),
             campo('#me-prezzo', 'Prezzo netto €/unità', '0.95', 'Il prezzo standard del ferro: niente differenza prezzo.'), data('#me-data'), premi(btn('me'), 'Salva ordine')],
     campi: [['Fornitore', 'F100'], ['Materiale', 'FERRO'], ['Quantità', '2.000 kg'], ['Prezzo', '0,95 €/kg']],
     attesa: 'Nasce l\'ordine d\'acquisto. In EWM, quando il fornitore avvisa la spedizione, l\'ordine genera la consegna in entrata.',
     fatto: function (h) { return ferroDopo(h).length > 0; }},

    {id: 'ewm-migo', g: '3 · Il ricevimento', titolo: 'MIGO 101: il camion del ferro arriva', dove: {ep: A + 'entrate'}, percorso: 'Acquisti → Entrate merci (MIGO 101)',
     punti: [{auto: true, t: 'campo', sel: '#mi-ordine', etichetta: 'Ordine d\'acquisto', nome: 'Ordine d\'acquisto', valore: 'l\'ordine del ferro da 2.000 kg', serve: 'Scegli l\'ordine appena creato.', fatto: function (h, el) { return !!(el && el.value); }}, data('#mi-data'), premi(btn('mi'), 'Registra entrata')],
     campi: [['Ordine', 'il ferro da 2.000 kg'], ['Quantità', 'vuota = tutto l\'ordinato']],
     attesa: 'Il ferro entra in contabilità (Dare magazzino materie prime, Avere fatture da ricevere) e fisicamente è nella zona di ricevimento GR-ZONE: nascono 2 compiti di messa a posto, uno per fascio da 1.000 kg.',
     fatto: function (h) { return putFerro(h).length >= 2; }},

    {id: 'ewm-prdi', g: '4 · Il monitor', titolo: '/SCWM/MON: la consegna in entrata e i suoi ordini di magazzino', dove: {ep: M + 'scwm'}, percorso: 'Monitor EWM → Documenti › Consegne in entrata, poi Esecuzione › Ordini di magazzino',
     punti: [leggi('Apri il nodo «Consegne in entrata»: il documento della tua entrata è «in ricevimento, da mettere a posto».'), leggi('Apri il nodo «Ordini di magazzino»: i 2 compiti del ferro sono in un ordine della coda INBOUND, area catasta 002.')],
     campi: [['Nodo 1', 'Documenti › Consegne in entrata'], ['Nodo 2', 'Esecuzione › Ordini di magazzino']],
     attesa: 'La regola di creazione ha messo insieme i compiti dello stesso processo (1010 messa a posto), dello stesso documento e della stessa area: un solo giro per il carrellista.'},

    {id: 'ewm-ris-in', g: '5 · La messa a posto', titolo: 'Dai l\'ordine INBOUND a Sara', dove: {ep: M + 'scwm'}, percorso: 'Monitor EWM → Assegna l\'ordine a una risorsa',
     punti: [scegliWO('#wr-ordine', 'Scegli l\'ordine con «INBOUND · catasta 002»: è quello del ferro.'), scegli('#wr-risorsa', 'Magazziniere', 'MAG02 Sara', 'MAG02 Sara'), premi(btn('wr'), 'Assegna')],
     campi: [['Ordine di magazzino', 'INBOUND · catasta 002'], ['Magazziniere', 'MAG02 Sara']],
     attesa: 'Lo stato dell\'ordine diventa «A assegnato» e nel nodo Risorse Sara ha un ordine aperto. Nessuna scrittura: è organizzazione del lavoro.',
     fatto: function (h) { return wo(h).some(function (o) { return o.coda === 'INBOUND' && o.risorsa && del(h, o).some(function (t) { return t.mat === 'FERRO' && t.creato >= wm(h).attivo; }); }); }},

    {id: 'ewm-conf-in', g: '5 · La messa a posto', titolo: '/SCWM/TO_CONF: Sara ha messo a posto il ferro', dove: {ep: M + 'scwm'}, percorso: 'Monitor EWM → Conferma l\'ordine intero (/SCWM/TO_CONF)',
     punti: [scegliWO('#wc-ordine', 'Lo stesso ordine INBOUND assegnato a Sara.'), data('#wc-data'), premi(btn('wc'), 'Conferma tutti i compiti')],
     campi: [['Ordine di magazzino', 'quello INBOUND di Sara'], ['Data', 'oggi']],
     attesa: 'I 2 fasci passano da GR-ZONE alla catasta F-0x. Lo stato diventa «C confermato» e la consegna in entrata «messa a posto completata». La contabilità non cambia.',
     fatto: function (h) { return wo(h).some(function (o) { return o.coda === 'INBOUND' && o.risorsa && finito(h, o) && del(h, o).some(function (t) { return t.mat === 'FERRO' && t.creato >= wm(h).attivo; }); }); }},

    {id: 'ewm-va01', g: '6 · La spedizione', titolo: 'VA01: Beta ordina 100 transenne standard', dove: {ep: V + 'ordini'}, percorso: 'Vendite → Ordini cliente (VA01)',
     punti: [scegli('#va-cliente', 'Committente', 'C100', 'C100 — Beta'), scegli('#va-materiale', 'Materiale', 'TR-STD', 'TR-STD — Transenna standard'), campo('#va-qta', 'Quantità', '100'), data('#va-data'), data('#va-consegna', 'La data di consegna che chiede il cliente: anche oggi o fra qualche giorno.'), premi(btn('va'), 'Salva ordine')],
     campi: [['Cliente', 'C100 Beta'], ['Materiale', 'TR-STD'], ['Quantità', '100 pz']],
     attesa: 'L\'ordine cliente è confermato dalla disponibilità. Ancora niente in magazzino: il prelievo nasce con la consegna.',
     fatto: function (h) { return ordiniTR(h).length > 0; }},

    {id: 'ewm-vl01n', g: '6 · La spedizione', titolo: 'VL01N: la consegna in uscita', dove: {ep: V + 'consegne'}, percorso: 'Vendite → Consegne (VL01N)',
     punti: [{auto: true, t: 'campo', sel: '#vl-ordine', etichetta: 'Ordine cliente', nome: 'Ordine cliente', valore: 'l\'ordine di Beta da 100 TR-STD', serve: 'Scegli l\'ordine appena creato.', fatto: function (h, el) { return !!(el && el.value); }}, data('#vl-data'), premi(btn('vl'), 'Crea consegna')],
     campi: [['Ordine', 'Beta 100 TR-STD'], ['Data', 'oggi']],
     attesa: 'Con il magazzino attivo la consegna non esce subito: nascono i compiti di prelievo FIFO dagli scaffali verso la zona di spedizione GI-ZONE (2 pallet da 50).',
     fatto: function (h) { return consegneWM(h).some(function (c) { return compiti(h).some(function (t) { return t.tipo === 'PICK' && t.rif === c.numero; }); }); }},

    {id: 'ewm-conf-out', g: '7 · Il prelievo', titolo: 'Ordine OUTBOUND: assegna a Marco e conferma', dove: {ep: M + 'scwm'}, percorso: 'Monitor EWM → Assegna, poi Conferma l\'ordine intero',
     punti: [scegliWO('#wr-ordine', 'Scegli l\'ordine «OUTBOUND» della consegna di Beta.'), scegli('#wr-risorsa', 'Magazziniere', 'MAG01 Marco', 'MAG01 Marco'), premi(btn('wr'), 'Assegna'),
             scegliWO('#wc-ordine', 'Lo stesso ordine OUTBOUND.'), data('#wc-data'), premi(btn('wc'), 'Conferma tutti i compiti')],
     campi: [['Ordine di magazzino', 'OUTBOUND della consegna di Beta'], ['Magazziniere', 'MAG01 Marco']],
     attesa: 'I pallet sono nella zona di spedizione. Nel nodo «Consegne in uscita» la consegna è «prelevata: pronta per l\'uscita merci», e negli Avvisi compare il promemoria di registrarla.',
     fatto: function (h) { return consegneWM(h).some(function (c) { return wo(h).some(function (o) { return o.coda === 'OUTBOUND' && o.rif === c.numero && o.risorsa && finito(h, o); }); }); }},

    {id: 'ewm-adgi', g: '8 · L\'uscita merci', titolo: 'Uscita merci della consegna (/SCWM/PRDO · VL02N)', dove: {ep: V + 'consegne'}, percorso: 'Vendite → Consegne → Uscita merci di una consegna prelevata (VL02N · 601)',
     punti: [{auto: true, t: 'campo', sel: '#pg-consegna', etichetta: 'Consegna', nome: 'Consegna', valore: 'la consegna di Beta', serve: 'Scegli la consegna con prelievo completato.', fatto: function (h, el) { return !!(el && el.value); }}, data('#pg-data'), premi(btn('pg'), 'Registra uscita merci')],
     campi: [['Consegna', 'quella di Beta, prelievo completato']],
     attesa: 'Ora cambia la contabilità: movimento 601, Dare costo del venduto, Avere magazzino prodotti finiti, a costo standard. La merce lascia la zona di spedizione.',
     fatto: function (h) { return consegneWM(h).some(function (c) { return !!c.pgi; }); }},

    {id: 'ewm-fine', g: '8 · L\'uscita merci', titolo: '/SCWM/MON: il controllo di fine giornata', dove: {ep: M + 'scwm'}, percorso: 'Monitor EWM → Avvisi, poi Risorse',
     punti: [leggi('Apri «Avvisi»: nessun compito fermo, nessuna differenza, IM e EWM quadrano.'), leggi('Apri «Risorse»: Sara e Marco hanno i loro compiti confermati; le code INBOUND e OUTBOUND sono vuote.')],
     campi: [['Nodo 1', 'Avvisi'], ['Nodo 2', 'Risorse › Code e magazzinieri']],
     attesa: 'Hai fatto il ciclo del capo magazzino in EWM: richiesta di magazzino → ordini di magazzino → risorse → conferma → uscita merci. La contabilità è cambiata solo due volte: all\'entrata (101) e all\'uscita (601).'}
  ];

  window.MSA_ESERCIZIO = {codice: 'ewm-flusso', titolo: 'EWM in S/4HANA · dall\'entrata del ferro alla spedizione', versione: 'erp-ft', pannelloAutomatico: true, verificaRagioneria: false, passi: passi};
})();
