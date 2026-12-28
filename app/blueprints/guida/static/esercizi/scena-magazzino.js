/* «Dicembre in magazzino» (Pistoia 80 ore e Firenze 30 ore): per OGNI passo
   1) p.scena / p.scenaBreve: «SEI IN … — ORA STAI FACENDO …», con da dove arrivi e che cosa viene dopo.
      Il pannello la mostra in testa al passo, la nuvoletta accanto alla casella ne mostra la versione breve.
   2) i passi della pistola RF che svuotano una coda di compiti hanno punti legati al compito mostrato:
      data, origine, UdC e destinazione si leggono dalla pistola (cambiano da un compito all'altro),
      «Conferma il compito» si ripete finché la coda è vuota. Niente «✓ Fatto» da premere nel pannello:
      prima l'allieva confermava nella pistola e poi doveva confermare ANCHE nella guida («doppia conferma»).
   Si carica dopo l'esercizio e prima di luce-automatica.js. Solo testi e luce: nessuna modifica dei dati. */
(function () {
  'use strict';
  var E = window.MSA_ESERCIZIO;
  if (!E || !E.passi || ['dicembre-magazzino', 'dicembre-magazzino-30', 'coo-operativo'].indexOf(E.codice) < 0) return;

  var LUOGO = [
    [/^erp_magazzino\.rf$/, 'SEI IN MAGAZZINO, tra gli scaffali, con la pistola RF in mano'],
    [/^erp_magazzino\.giornale$/, 'SEI IN AMMINISTRAZIONE, davanti al libro giornale'],
    [/^erp_magazzino\./, 'SEI NELL’UFFICIO DEL MAGAZZINO, al computer del capo magazzino'],
    [/^erp_vendite\./, 'SEI ALL’UFFICIO VENDITE, al computer'],
    [/^erp_acquisti\.entrate$/, 'SEI ALLA BAIA DI RICEVIMENTO: il camion del fornitore è appena arrivato'],
    [/^erp_acquisti\./, 'SEI ALL’UFFICIO ACQUISTI, al computer'],
    [/^erp_produzione\.avanzamento$/, 'SEI IN REPARTO PRODUZIONE, alla linea'],
    [/^erp_produzione\./, 'SEI ALL’UFFICIO PROGRAMMAZIONE DELLA PRODUZIONE'],
    [/^erp_spedizione\./, 'SEI ALLA BAIA DI SPEDIZIONE, dove si preparano i camion'],
    [/^erp_inventario\./, 'SEI IN MAGAZZINO PER L’INVENTARIO DI FINE ANNO'],
    [/^erp_innovazione\.rfid$/, 'SEI ALLA BAIA DI SPEDIZIONE, davanti al varco RFID'],
    [/^erp_innovazione\./, 'SEI NELL’UFFICIO DEL MAGAZZINO, sugli strumenti per organizzarlo meglio'],
    [/^erp_dati\./, 'SEI IN UFFICIO, al computer dell’azienda'],
    [/^allievo\./, 'HAI FINITO IL MESE DI LAVORO']
  ];
  var luogo = function (p) {
    var ep = (p.dove || {}).ep || '';
    if (/^RF Carico/.test(p.titolo)) return 'SEI ALLA BAIA DI SPEDIZIONE, accanto al camion, con la pistola RF in mano';
    if (/^RF Inventario/.test(p.titolo)) return 'SEI IN MAGAZZINO PER L’INVENTARIO, davanti allo scaffale, con la pistola RF in mano';
    for (var i = 0; i < LUOGO.length; i++) if (LUOGO[i][0].test(ep)) return LUOGO[i][1];
    return 'SEI IN AZIENDA';
  };
  var prima = function (t) { t = String(t || '').trim(); var m = /^[^.!?]*[.!?]/.exec(t); return (m ? m[0] : t).trim(); };
  var corto = function (t) { return String(t || '').replace(/^(RF|WMS|ME21N|MIGO 101|CO01|CO09|CO11N|VA01|VA05|VL01N|VL06O|LT10|LI\d+N?|261|101):\s*/, ''); };

  // i passi della pistola che svuotano una coda di compiti (non Interroga, Carico, Inventario)
  var RF_CODA = function (p) { return (p.dove || {}).ep === 'erp_magazzino.rf' && /^RF: /.test(p.titolo); };
  var fine = function () { var c = document.querySelector('.rf-corpo'); return !!c && !document.querySelector('#rf-ok') && /Nessun compito aperto/.test(c.textContent); };
  var maiusc = function (v) { return String(v || '').trim().toUpperCase(); };
  function puntiRF(p) {
    var singolo = p.titolo === 'RF: porta il pallet in quarantena';
    var fine = function () { try { return !!(window.MSA_STATO_CORRENTE && p.fatto({S: window.MSA_STATO_CORRENTE()})); } catch (e) { return false; } };
    return [tabRF('compiti', '📦 Compiti'),
      {t: 'campo', sel: '#rf-data', nome: 'Data di lavoro (in alto)', valoreDa: ['#rf-data', 'data-creato'],
       serve: 'Il giorno in cui fai il lavoro: è quello del compito. Se in alto c’è rimasta un’altra data, cambiala: i passi dopo partono da questo giorno.',
       fatto: function (h, el) { return fine() || (!!el && !!el.value && (singolo ? el.value === '2026-12-13' : (!el.getAttribute('data-creato') || el.value === el.getAttribute('data-creato')))); }},
      {t: 'campo', sel: '#rf-da', nome: '1 · Ubicazione di ORIGINE', valoreDa: ['#rf-da', 'data-atteso'],
       serve: 'Sei davanti allo scaffale da cui prendi la merce: «spari» la sua etichetta. Se sbagli scaffale la pistola te lo dice.',
       fatto: function (h, el) { return fine() || (!!el && maiusc(el.value) === maiusc(el.getAttribute('data-atteso'))); }},
      {t: 'campo', sel: '#rf-udc', nome: '2 · Unità di carico (il fascio / pallet)', valoreDa: ['#rf-udc', 'data-atteso'],
       serve: 'Spari l’etichetta del fascio o del pallet che prendi. È il codice dell’UdC, NON il numero dell’ordine anche se gli somiglia.',
       fatto: function (h, el) { var v = el && maiusc(el.value); return fine() || (!!v && (v === maiusc(el.getAttribute('data-atteso')) || v === maiusc(el.getAttribute('data-alt')))); }},
      {t: 'campo', sel: '#rf-a', nome: '4 · Ubicazione di DESTINAZIONE', valoreDa: ['#rf-a', 'data-atteso'],
       serve: 'Sei arrivato dove lasci la merce: spari l’etichetta del posto di arrivo. La quantità (casella 3) non si tocca.',
       fatto: function (h, el) { return fine() || (!!el && maiusc(el.value) === maiusc(el.getAttribute('data-atteso'))); }},
      {t: 'pulsante', sel: '#rf-ok', nome: '✔ Conferma il compito', solo: 'stato',
       serve: singolo ? 'Conferma soltanto il BLOCCO di 50 TR-STD verso Q-ZONE. Non eseguire altri compiti: il passo termina quando questo movimento è registrato.' : 'Conferma i compiti richiesti dal passo, non quelli estranei. Una conferma per ciascun compito.',
       fatto: function () { return fine(); }}
    ].map(function (d) { d.ripeti = true; return d; });
  }

  // ── controllo del docente (check rapido): che cosa c'è DAVVERO nei suoi dati sui passi della produzione ──
  // Ogni riga è [giusto?, testo]. Le righe sbagliate dicono di chi è l'errore: «ALLIEVA:» o «PROGRAMMA:».
  var kg = function (x) { return (Math.round(x * 100) / 100).toLocaleString('it-IT'); };
  var gg = function (d) { d = String(d || ''); return d.length === 10 ? d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : d || '—'; };
  function diagnosiStaging(mat, pezzi, nCompiti, rf) {
    return function (h) {
      var S = h.S || {}, out = [], cp = mat === 'TR-STD' ? 8 : 8;
      var ordini = (S.produzione || []).filter(function (o) { return o.materiale === mat; });
      var ts = ((S.wm || {}).compiti || []).filter(function (t) { return t.tipo === 'STAGING'; });
      var di = function (o, st) { return ts.filter(function (t) { return t.ordine === o.numero && (!st || st.indexOf(t.stato) >= 0); }); };
      var somma = function (a) { return a.reduce(function (s, t) { return s + (t.qta || 0); }, 0); };
      if (!ordini.length) return [[false, 'ALLIEVA: non c’è nessun ordine di produzione ' + mat + ' (passo CO01 non fatto).']];
      ordini.forEach(function (o) {
        var vivi = di(o, ['aperto', 'confermato']), conf = di(o, ['confermato']), ann = di(o, ['annullato']);
        out.push([Number(o.qta) === pezzi || !vivi.length, 'Ordine ' + o.numero + ': ' + o.qta + ' pz ' + mat + ' dal ' + gg(o.data) + ' al ' + gg(o.fine) +
          ' → compiti di approvvigionamento: ' + vivi.length + ' (' + kg(somma(vivi)) + ' kg; confermati ' + conf.length + ')' + (ann.length ? ', annullati ' + ann.length : '') + '.']);
      });
      var giusti = ordini.filter(function (o) { return Number(o.qta) === pezzi; });
      var sbagliati = ordini.filter(function (o) { return Number(o.qta) !== pezzi && di(o, ['aperto', 'confermato']).length; });
      if (!giusti.length) out.push([false, 'ALLIEVA: nessun ordine da ' + pezzi + ' pz. Il CO01 va rifatto con ' + pezzi + ' pezzi.']);
      sbagliati.forEach(function (o) {
        out.push([false, 'ALLIEVA: ha creato i compiti sull’ordine ' + o.numero + ' che è da ' + o.qta + ' pz, non da ' + pezzi + '. Rimedio: WMS → Compiti → «Annulla un compito creato per errore» su ' +
          di(o, ['aperto']).map(function (t) { return t.numero; }).join(', ') + ' e poi «Crea compiti (FIFO)» scegliendo l’ordine da ' + pezzi + ' pz.' +
          (di(o, ['confermato']).length ? ' Attenzione: ' + di(o, ['confermato']).length + ' sono già confermati con la pistola (ferro già alla linea): scrivimi, quelli non si annullano.' : '')]);
      });
      var usati = giusti.filter(function (o) { return di(o, ['aperto', 'confermato']).length; });
      if (giusti.length && !usati.length) out.push([false, 'ALLIEVA: nessun compito sull’ordine da ' + pezzi + ' pz (' + giusti.map(function (o) { return o.numero; }).join(', ') + '). Deve premere «Crea compiti (FIFO)» scegliendo uno di questi, quantità vuota.']);
      if (usati.length > 1) out.push([false, 'ALLIEVA: compiti divisi su più ordini da ' + pezzi + ' pz (' + usati.map(function (o) { return o.numero; }).join(', ') + '): ne deve usare uno solo, gli altri si annullano.']);
      if (usati.length === 1) {
        var o = usati[0], vivi = di(o, ['aperto', 'confermato']), serve = cp * pezzi, tot = somma(vivi);
        if (Math.abs(tot - serve) > 0.01) out.push([false, 'ALLIEVA: sull’ordine ' + o.numero + ' ha preparato ' + kg(tot) + ' kg, ne servono ' + kg(serve) + (tot < serve ? ': manca ' + kg(serve - tot) + ' kg (crea un altro compito con quella quantità).' : ': ne ha in più (annulla quello di troppo).')]);
        else out.push([true, 'Sull’ordine ' + o.numero + ' ci sono ' + kg(tot) + ' kg in ' + vivi.length + ' compiti: quantità giusta.']);
        if (vivi.length < nCompiti && Math.abs(tot - serve) <= 0.01) out.push([false, 'PROGRAMMA: la quantità è giusta ma la guida vuole almeno ' + nCompiti + ' compiti e ne trova ' + vivi.length + ' (il FIFO li ha divisi diversamente). Va corretta la guida: scrivi a Claude.']);
        if (rf) {
          var aperti = di(o, ['aperto']), storti = di(o, ['confermato']).filter(function (t) { return Math.abs((t.qtaEff || 0) - t.qta) > 1e-6; });
          if (aperti.length) out.push([false, 'ALLIEVA: ' + aperti.length + ' compiti ancora da confermare con la pistola RF: ' + aperti.map(function (t) { return t.numero + ' (' + t.da + ', UdC ' + (t.udc || '—') + ', ' + kg(t.qta) + ' kg → ' + t.a + ')'; }).join('; ') + '.']);
          storti.forEach(function (t) { out.push([false, 'ALLIEVA: il compito ' + t.numero + ' è confermato con ' + kg(t.qtaEff) + ' kg invece di ' + kg(t.qta) + ': la quantità nella pistola non andava cambiata.']); });
        }
      }
      return out;
    };
  }
  var DIAG = {
    'WMS: porta il ferro delle transenne alla linea': diagnosiStaging('TR-STD', 300, 3, false),
    'RF: conferma l’approvvigionamento del ferro delle transenne': diagnosiStaging('TR-STD', 300, 3, true)
  };

  var SERVE = {
"Prima di cominciare": "Si parte da un gestionale vuoto, come un’azienda il primo giorno: tutto quello che vedrai dopo lo crei tu.",
"Crea l’azienda": "Senza l’azienda non esistono né magazzino né documenti: è come aprire la partita IVA prima di comprare il primo chilo di ferro.",
"Attiva il magazzino W100": "Accende la gestione per ubicazioni: da qui ogni pezzo avrà uno scaffale preciso, come in un magazzino vero con le etichette.",
"Leggi la distinta base": "La distinta dice QUANTO ferro serve per una transenna (8 kg), il ciclo QUALI reparti la lavorano: sono i due «ricettari» della produzione.",
"VA01: Beta ordina": "L’ordine del cliente è il motivo per cui tutto il magazzino si muove: senza ordini non si compra e non si produce.",
"VA01: Delta ordina": "Secondo cliente, stesso articolo: vedrai che il magazzino deve servire più ordini con la stessa merce.",
"VA05: leggi il semaforo": "Il commerciale guarda il semaforo prima di promettere una data al cliente: rosso vuol dire «la merce non c’è ancora».",
"Dalla domanda ai fabbisogni": "Dagli ordini si calcola quanto ferro comprare: 300 transenne × 8 kg + i kit a scorta. È il conto che fa l’ufficio acquisti.",
"ME21N: ordina 3.000 kg": "L’ordine al fornitore è un impegno scritto: il ferro arriverà e il magazzino sa già cosa aspettarsi.",
"MIGO 101: ricevi il ferro": "Quando il camion scarica, si registra cosa è arrivato davvero (anche i pezzi rovinati): da quel momento la merce è nostra e in giacenza.",
"Merce da mettere a posto": "La merce scaricata sta in banchina: prima di lavorare bisogna sapere cosa aspetta di essere portato a scaffale.",
"RF: metti a dimora i 3 fasci": "Il magazziniere porta i fasci agli scaffali e conferma con la pistola: così il sistema sa ESATTAMENTE dove trovarli domani.",
"Quarantena: decidi": "La merce rovinata non si usa e non si vende: si decide se buttarla (rottamare) o ripararla. È il controllo qualità all’arrivo.",
"ME21N: riordino urgente": "L’ufficio acquisti ricostituisce la scorta dopo i 200 kg buttati. Con la consegna urgente il ferro costa di più.",
"MIGO 101: ricevi i 500 kg": "Arriva il ferro urgente: si registra l’entrata così la produzione può contarci.",
"RF: metti a dimora il fascio urgente": "Anche il fascio urgente va a scaffale con la pistola: niente merce «parcheggiata» senza posto.",
"CO01: un ordine per 300": "L’ordine di produzione è il «foglio di lavoro» della fabbrica: dice quante transenne fare, entro quando e quanto ferro serve.",
"CO09: le 300 transenne": "Con la produzione pianificata, il commerciale può confermare le date ai clienti: la merce non c’è ancora, ma è in arrivo.",
"WMS: porta il ferro delle transenne alla linea": "Il capo magazzino stampa i «biglietti di lavoro» (compiti): il ferro deve andare dallo scaffale alla macchina prima che il reparto cominci.",
"RF: conferma l’approvvigionamento del ferro delle transenne": "Il carrellista porta davvero il ferro alla linea e lo certifica con la pistola: se non conferma, il sistema crede che sia ancora sullo scaffale.",
"261: consuma 2.400 kg": "Il reparto prende il ferro e lo mette in lavorazione: da magazzino diventa costo dell’ordine di produzione. Senza 261 il costo delle transenne sarebbe sbagliato.",
"CO11N: dichiara 75 ore di Taglio": "Ogni reparto dichiara quante ore ha lavorato: così si sa quanto costa davvero una transenna e a che punto è l’ordine.",
"CO11N: dichiara 60 ore di Piegatura": "Seconda fase sullo STESSO ordine: i pezzi tagliati passano alla piegatura, non entrano in magazzino a metà lavoro.",
"CO11N: dichiara 120 ore di Saldatura": "Ultima fase: con la saldatura la transenna è finita. Le ore servono al calcolo del costo.",
"101: carica a magazzino le 300": "Le transenne finite escono dalla fabbrica ed entrano in magazzino: solo adesso si possono vendere e spedire.",
"RF: metti a scaffale i 6 pallet": "I pallet finiti vanno a scaffale con la pistola: al momento della spedizione il carrellista saprà dove prenderli.",
"CO01: ordine autonomo per 20 kit": "Un secondo ordine separato: i kit si fanno per tenerli a scorta, non per i clienti di oggi. Non va confuso con quello delle transenne.",
"WMS: approvvigiona il ferro dei 20 kit": "Anche il secondo ordine ha bisogno del suo ferro alla linea: compiti separati per l’ordine dei kit.",
"RF: porta alla linea il ferro dei kit": "Il carrellista porta il ferro dei kit alla macchina e conferma con la pistola.",
"261: consuma 160 kg": "Il ferro dei kit entra in lavorazione sull’ordine dei kit: ogni ordine paga il suo ferro.",
"CO11N: dichiara 5 ore di Taglio dei kit": "Il taglio dichiara le ore dei kit: servono a calcolare quanto costa un kit a scorta.",
"101: versa a magazzino i 20 kit": "I kit finiti entrano in magazzino come scorta, pronti per quando serviranno.",
"RF: metti a scaffale il cassone": "Il cassone dei kit va a scaffale con la pistola: ogni cosa al suo posto.",
"Leggi la mappa delle ubicazioni": "La mappa è la fotografia del magazzino: prima di spostare qualcosa si guarda dove sta e cosa c’è intorno.",
"Dove si trova? Cerca il ferro": "Quando il reparto chiede «quanto ferro abbiamo e dove?», la risposta si trova qui in pochi secondi, senza girare per gli scaffali.",
"LT10: sposta il cassone": "Le cose che si usano poco vanno lontano dalla porta: lo spazio vicino all’uscita è per la merce che gira di più.",
"RF: conferma lo spostamento del cassone": "Lo spostamento esiste solo quando il magazziniere lo conferma con la pistola sul posto.",
"Stampa le etichette": "Senza etichette la pistola non legge niente: cassone e scaffale devono avere il loro codice a barre.",
"Controlla le scorte": "Ogni tanto si controlla che il gestionale e gli scaffali dicano la stessa cosa: se non tornano, c’è un errore da trovare subito.",
"RF Interroga": "Quando un’etichetta o uno scaffale non tornano, si chiede alla pistola cosa c’è davvero: non cambia nulla, serve solo a controllare.",
"Blocca un pallet": "Un pallet urtato potrebbe essere rovinato: si blocca, così nessuno lo spedisce per sbaglio a un cliente prima del controllo.",
"RF: porta il pallet in quarantena": "Il pallet bloccato si sposta fisicamente in quarantena: così anche a vista si capisce che non va toccato.",
"Controllo superato: sblocca": "Il controllo qualità dice che le transenne sono buone: tornano vendibili.",
"RF: rimetti a scaffale il pallet sbloccato": "Il pallet buono torna a scaffale con la pistola, pronto per la spedizione.",
"LT10: lavori al pavimento": "Succede anche nella realtà: per lavori bisogna liberare una zona e spostare la merce, senza perderla di vista.",
"RF: conferma lo spostamento in fondo": "Il carrellista sposta il pallet e lo conferma: il sistema aggiorna la posizione.",
"Slotting: avvicina le transenne": "La merce che esce di più va vicino alla porta: meno strada per il carrellista, spedizioni più veloci.",
"RF: conferma i trasferimenti dello slotting": "Gli spostamenti proposti diventano veri solo quando il carrellista li conferma con la pistola.",
"Arretrato e scadenze": "Ogni mattina il capo magazzino guarda chi aspetta la merce e chi è in ritardo: decide cosa preparare per primo.",
"Attiva il prelievo a ondate": "Con le ondate il carrellista prepara più clienti in un solo giro: meno viaggi avanti e indietro.",
"VL01N: consegna per Beta": "La consegna è l’ordine al magazzino di preparare la merce di Beta: da qui parte il lavoro della spedizione.",
"VL01N: consegna per Delta": "Stessa cosa per Delta: due consegne che verranno preparate insieme.",
"Rilascia l’ondata": "Il capo magazzino «dà il via»: nascono i compiti di prelievo di tutte e due le consegne, in ordine di percorso.",
"Stampa la lista di prelievo": "La lista è il foglio che il carrellista porta con sé: scaffale per scaffale, cosa prendere.",
"RF: preleva i 7 pallet": "Il carrellista preleva i pallet più vecchi per primi (FIFO) e li porta in zona spedizione, confermando con la pistola.",
"Misure del pallet EUR": "Per sapere quanti pallet stanno sul camion servono misure e peso di ogni collo.",
"Imballa Beta": "Ogni collo riceve il suo SSCC, il codice unico che lo segue fino al cliente: se qualcosa si perde, si ritrova.",
"Imballa Delta": "Anche i colli di Delta ricevono il loro SSCC: nessun codice ripetuto.",
"Crea un trasporto": "Prenotare un solo camion per due clienti costa meno: il trasporto raggruppa le consegne.",
"Piano di carico": "Si decide il camion e dove mettere ogni collo: chi scende per primo va vicino alle porte.",
"RF Carico": "Il carrellista spara l’SSCC di ogni collo mentre carica: così nessun collo resta a terra e nessuno sale sul camion sbagliato.",
"Varco RFID": "Con l’RFID i colli si leggono tutti insieme passando dal varco: più veloce della pistola, stesso controllo.",
"Partenza: uscita merci 601": "Il camion parte: la merce esce dal magazzino (601) e nascono i DDT che viaggiano con lei.",
"VL06O: controlla il monitor": "Il monitor conferma che le consegne sono partite: nessuna resta «dimenticata» in banchina.",
"Stampa i DDT": "Il DDT accompagna la merce: senza, il camion non può viaggiare e il cliente non può controllare cosa riceve.",
"Reclamo simulato": "Se un cliente reclama, i lotti dicono da quale colata di ferro vengono le sue transenne: si risponde in un minuto.",
"Classificazione ABC": "Non tutto vale uguale: i materiali di classe A si controllano e si contano più spesso.",
"Prepara l’inventario periodico": "Prima di contare si decide COSA contare, DOVE e fino a QUANDO registrare i movimenti (cut-off): così la conta è affidabile.",
"LI01N: crea il documento": "Il documento d’inventario è l’elenco degli scaffali da contare: anche quelli vuoti, per essere sicuri che siano vuoti davvero.",
"Attiva l’inventario": "Durante la conta gli scaffali sono fermi: nessuno preleva o mette merce, altrimenti i numeri non tornano.",
"RF Inventario": "Si conta con la pistola senza vedere la quantità attesa (conta cieca): si scrive quello che si trova, non quello che ci si aspetta.",
"LI11N: registra alla scrivania": "Quello che si è contato a mano si scrive al computer: anche lo zero è una conta.",
"LI14: riconta": "Prima di registrare una differenza si conta una seconda volta: un errore di conta non deve diventare un ammanco.",
"Ammanco di ferro": "Prima di correggere la giacenza si cerca la causa (es. uno scarto non registrato) e si chiede l’autorizzazione al responsabile.",
"LI20: chiudi l’inventario": "Chiudendo l’inventario gli scaffali prendono le quantità contate e si sbloccano.",
"LI21: allinea la giacenza": "Anche il gestionale (e quindi la contabilità) deve dire quello che c’è davvero: il 711 registra la differenza.",
"Valorizza la rimanenza": "A fine anno il ferro rimasto va valutato in euro per il bilancio: il metodo scelto cambia il valore.",
"Scorta minima del ferro": "La scorta minima evita di fermare la produzione: sotto il limite il programma propone quanto riordinare.",
"Trasferimento: 10 kit": "Si manda merce a un altro deposito dell’azienda: non si vende, cambia solo posto.",
"RF: preleva i 10 kit": "Il carrellista prende i kit dal cassone e li porta in banchina, confermando con la pistola.",
"Uscita 351": "Il camion parte verso il deposito: la merce è «in viaggio», ancora nostra ma in nessun magazzino.",
"Dove si trova? I kit sul camion": "A fine anno anche la merce in viaggio va contata: è nostra anche se è sulla strada.",
"KPI di magazzino": "I numeri del mese dicono quanto il magazzino è preciso e veloce: servono a migliorare.",
"Entrata 101 al deposito": "Il deposito riceve i kit e registra l’arrivo: il viaggio è finito e la merce torna «in magazzino», ma nell’altro.",
"Il libro giornale": "Ogni operazione di magazzino che cambia il valore della merce diventa una scrittura contabile: qui le vedi tutte.",
"Ragioneria · la nascita": "La prima scrittura dell’azienda: il capitale dei soci.",
"Ragioneria · gli acquisti": "Il ferro comprato entra nel conto del magazzino al suo costo.",
"Ragioneria · il ferro schiacciato": "Il ferro buttato è una perdita: esce dal magazzino e diventa un costo.",
"Ragioneria · la produzione": "Ferro consumato e ore lavorate diventano il costo delle transenne finite.",
"Ragioneria · la spedizione": "Quando la merce esce, il suo costo diventa «costo del venduto».",
"Ragioneria · l’inventario": "L’ammanco trovato alla conta diventa una perdita in contabilità.",
"Ragioneria · che cosa NON scrive": "Spostare la merce non cambia il suo valore: per questo molte operazioni non scrivono niente.",
"Verifica finale": "Prima di consegnare si controlla che tutto torni: è quello che fa il responsabile a fine mese.",
"Consegna il lavoro": "Il docente riceve il tuo lavoro con tempi e numeri di controllo, come un responsabile riceve il rendiconto del mese."
};
  var ATTESA_MANCANTE = {
"Leggi la mappa delle ubicazioni": "Sai dove sono i due fasci di ferro in F-02 e il cassone dei 20 kit: hai annotato UdC e scaffale.",
"LT10: sposta il cassone": "Nasce un compito TRASF che porta il cassone dei kit in fondo al magazzino: lo confermi al passo dopo con la pistola.",
"Stampa le etichette": "Hai le etichette con il codice a barre del cassone e dello scaffale (o il PDF).",
"Stampa la lista di prelievo": "Hai la lista con scaffale, UdC e quantità di ogni pallet da prelevare, nell’ordine del percorso.",
"VL06O: controlla il monitor": "Le consegne 80000001 e 80000002 risultano partite: nessuna resta in banchina.",
"Stampa i DDT": "Due DDT (Beta e Delta) con mittente, destinatario, vettore e colli.",
"Reclamo simulato": "Sai da quale colata di ferro vengono le transenne di Beta: il lotto porta alla colata del fornitore.",
"Classificazione ABC": "Ogni materiale ha la sua classe: le transenne (che valgono di più) sono in classe A.",
"Prepara l’inventario periodico": "Sai cosa contare (tutto), dove (ferro, kit, scaffali vuoti) e la data di cut-off: 31/12/2026.",
"Ammanco di ferro": "Causa trovata e rettifica autorizzata: puoi chiudere l’inventario.",
"Dove si trova? I kit sul camion": "9 kit liberi in magazzino e 10 «in viaggio» sul camion: in tutto 19.",
"KPI di magazzino": "Hai letto accuratezza dell’inventario e velocità delle spedizioni del mese.",
"Consegna il lavoro": "Lavoro consegnato: il docente lo vede nel suo pannello."
};
  var GRANDE_CHIARO = {
"Prepara l’inventario periodico": "PREPARA LA CONTA DI FINE ANNO: decidi cosa contare, dove e fino a quando valgono i movimenti (cut-off).",
"Ammanco di ferro": "MANCANO 12 KG DI FERRO: PRIMA DI CORREGGERE CERCA LA CAUSA e fatti autorizzare la rettifica dal responsabile."
};
  var cerca = function (tab, t) { var k = Object.keys(tab).filter(function (x) { return t.indexOf(x) >= 0; }).sort(function (a, b) { return b.length - a.length; })[0]; return k ? tab[k] : ''; };

  // pistola RF, scheda Inventario e scheda Carico: la luce parte dalla scheda giusta e segue le caselle vere
  var tabRF = function (s, nome) { return {t: 'pulsante', sel: '.rf-schede button[data-s="' + s + '"]', nome: 'Scheda «' + nome + '» della pistola', ripeti: true, solo: 'stato',
    serve: 'La pistola ha quattro schede: per questo passo serve «' + nome + '».', fatto: function () { var b = document.querySelector('.rf-schede button[data-s="' + s + '"]'); return !b || /attiv|on|sel/.test(b.className) || !!document.querySelector(s === 'inventario' ? '#rf-inv' : '#rf-sscc'); }}; };
  function puntiInventario(p) {
    var fine = function () { try { return !!(window.MSA_STATO_CORRENTE && p.fatto({S: window.MSA_STATO_CORRENTE()})); } catch (e) { return false; } };
    var righe = function () { return document.querySelectorAll('#rf-inv-righe input[id^="rf-c"]'); };
    return [tabRF('inventario', '📝 Inventario'),
      {t: 'campo', sel: '#rf-inv', nome: 'Leggi l’ubicazione da contare', valore: 'F-02', ripeti: true, serve: 'Scrivi F-02 e premi Invio: compaiono le righe dei fasci da contare.',
       fatto: function () { return fine() || righe().length > 0; }},
      {t: 'campo', sel: '#rf-inv-righe input[id^="rf-c"]', nome: 'Quantità contata del primo fascio (colata COL-1204)', valore: '240', ripeti: true, serve: 'Scrivi il peso che leggi sulla bilancia della gru, non quello che ti aspetti.',
       fatto: function () { var r = righe(); return fine() || (r[0] && r[0].value !== ''); }},
      {t: 'campo', sel: '#rf-inv-righe .rf-campo:nth-of-type(2) input[id^="rf-c"]', nome: 'Quantità contata del secondo fascio (colata COL-1206)', valore: '488', ripeti: true, serve: 'Il secondo fascio: anche qui il peso letto sulla bilancia.',
       fatto: function () { var r = righe(); return fine() || (r.length < 2) || r[1].value !== ''; }},
      {t: 'pulsante', sel: '#rf-conta', nome: 'Registra la conta', ripeti: true, solo: 'stato', serve: 'Salva la conta cieca di F-02.', fatto: fine}];
  }
  function puntiCarico(p) {
    var fine = function () { try { return !!(window.MSA_STATO_CORRENTE && p.fatto({S: window.MSA_STATO_CORRENTE()})); } catch (e) { return false; } };
    return [tabRF('carico', '🚛 Carico'),
      {t: 'campo', sel: '#rf-sscc', nome: 'Leggi l’SSCC del collo da caricare', ripeti: true, serve: 'Copia un SSCC di Beta (Spedizione → Imballo, colonna SSCC) e premi Invio. Ripeti per i 4 colli: ogni codice una volta sola.',
       fatto: fine}];
  }

  E.passi.forEach(function (p, i) {
    if (DIAG[p.titolo] && !p.diagnosi) p.diagnosi = DIAG[p.titolo];
    p.serve = p.serve || cerca(SERVE, p.titolo);
    if (!p.attesa) p.attesa = cerca(ATTESA_MANCANTE, p.titolo) || p.attesa;
    if (/^ESEGUI:/.test(p.grande || '') || !p.grande) p.grande = cerca(GRANDE_CHIARO, p.titolo) || p.grande;
    if (/^RF Inventario/.test(p.titolo) && (p.dove || {}).ep === 'erp_magazzino.rf') { p.punti = puntiInventario(p); p.puntiRF = true; }
    if (/^RF Carico/.test(p.titolo) && (p.dove || {}).ep === 'erp_magazzino.rf') { p.punti = puntiCarico(p); p.puntiRF = true; }
    var dove = luogo(p), cosa = p.grande || p.titolo, prec = E.passi[i - 1], succ = E.passi[i + 1];
    p.scenaBreve = dove + ' — ORA: ' + prima(cosa);
    var s = dove + '. ORA STAI FACENDO: ' + cosa + (p.serve ? ' A CHE COSA SERVE: ' + p.serve : '');
    if (RF_CODA(p)) s += ' Il computer (il capo magazzino) ha già scritto i compiti; tu li esegui fisicamente e li certifichi con la pistola: scaffale di partenza, fascio/pallet, posto di arrivo, «Conferma». Un compito = una conferma.';
    if (prec) s += ' Arrivi da: «' + corto(prec.titolo) + '».';
    if (succ) s += ' Dopo: «' + corto(succ.titolo) + '».';
    p.scena = s;
    if (RF_CODA(p)) { p.punti = puntiRF(p); p.puntiRF = true; }
  });
  E.scenaMagazzino = true;

  // ── numeri d'ordine veri dell'allieva ──
  // I testi della guida nascono dall'esercizio fatto senza errori: ordine delle transenne 1000001, ordine dei kit 1000002.
  // Se l'allieva ha creato ordini in più (es. un CO01 da 100 pz e poi due da 300), i suoi numeri sono diversi e
  // «Scegli 1000001» la mandava sull'ordine sbagliato (caso Eriselda). Qui la guida legge i suoi ordini e scrive i suoi numeri.
  // Non tocca le UdC (anche loro 1000001…) né i lotti (L1000001).
  function ordineDi(S, mat, pezzi) {
    var ord = (S.produzione || []).filter(function (o) { return o.materiale === mat && String(o.data || '').slice(0, 7) === '2026-12' && Number(o.qta) === pezzi; });
    var ts = ((S.wm || {}).compiti || []);
    var usati = ord.filter(function (o) { return ts.some(function (t) { return t.ordine === o.numero && t.stato !== 'annullato'; }) || (o.eventi || []).length; });
    return (usati.length === 1 ? usati[0] : ord[0] || {}).numero;
  }
  var RE = {'1000001': /(^|[^0-9A-Za-z])(?<!UdC )(?<!UdC: )(?<!UdC\s)1000001(?![0-9])/g, '1000002': /(^|[^0-9A-Za-z])(?<!UdC )(?<!UdC\s)1000002(?![0-9])/g};
  var CAMPI_UDC = /udc|unità di carico|fascio|pallet|sscc/i;
  function sost(t, mappa) {
    if (typeof t !== 'string') return t;
    Object.keys(mappa).forEach(function (k) { if (mappa[k] && mappa[k] !== k) t = t.replace(RE[k], function (m, pre) { return pre + mappa[k]; }); });
    return t;
  }
  var firmaOrdini = '';
  function adatta(S) {
    if (!S) return false;
    var mappa = {'1000001': ordineDi(S, 'TR-STD', 300), '1000002': ordineDi(S, 'SL-TAGLIO', 20)};
    var firma = mappa['1000001'] + '|' + mappa['1000002'];
    if (firma === firmaOrdini) return false;
    firmaOrdini = firma;
    E.passi.forEach(function (p) {
      if (!p.__orig) p.__orig = {attesa: p.attesa, grande: p.grande, percorso: p.percorso, scena: p.scena, scenaBreve: p.scenaBreve,
        campi: (p.campi || []).map(function (c) { return c.slice(); }),
        fai: (p.fai || []).map(function (x) { return Array.isArray(x) ? x.slice() : x && typeof x === 'object' ? {fai: x.fai, valore: x.valore, dove: x.dove} : x; }),
        punti: (p.punti || []).map(function (d) { return {valore: d.valore, nome: d.nome, serve: d.serve}; })};
      var o = p.__orig;
      ['attesa', 'grande', 'percorso', 'scena', 'scenaBreve'].forEach(function (k) { if (typeof o[k] === 'string') p[k] = sost(o[k], mappa); });
      (p.campi || []).forEach(function (c, i) { if (o.campi[i] && !CAMPI_UDC.test(c[0])) c[1] = sost(o.campi[i][1], mappa); });
      (p.fai || []).forEach(function (x, i) {
        var y = o.fai[i]; if (!y) return;
        if (Array.isArray(x)) { if (!CAMPI_UDC.test(x[0])) x[1] = sost(y[1], mappa); }
        else if (x && typeof x === 'object' && !CAMPI_UDC.test((y.dove || '') + ' ' + (y.fai || ''))) { x.fai = sost(y.fai, mappa); x.valore = sost(y.valore, mappa); }
      });
      (p.punti || []).forEach(function (d, i) {
        var y = o.punti[i]; if (!y || d.valoreDa || CAMPI_UDC.test(y.nome || '')) return;
        if (typeof y.valore === 'string') d.valore = sost(y.valore, mappa);
        if (typeof y.serve === 'string') d.serve = sost(y.serve, mappa);
      });
    });
    return true;
  }
  window.MSA_ADATTA_ORDINI = adatta;    // anche il check del docente lo usa, con i dati salvati dell'allieva
  var stato = function () { try { return window.SD4 && window.SD4.N && window.SD4.N.S; } catch (e) { return null; } };
  var giro = function () { if (adatta(stato())) try { window.dispatchEvent(new CustomEvent('msa:vista')); } catch (e) { /* vecchio browser */ } };
  if (typeof window.setInterval === 'function' && !window.CK) { window.setTimeout(giro, 0); window.setInterval(giro, 1500); }   // dopo luce-automatica, che aggiunge i punti
})();
