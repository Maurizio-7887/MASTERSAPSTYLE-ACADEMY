/* «Dal piano alla porta del cliente» — bonus operativo dell'Executive Master COO (MASTER-ACADEMY).
   Le operazioni sono quelle di «Dicembre in magazzino · essenziale»: stessa azienda, stessi documenti, stessi controlli automatici.
   Cambia il punto di vista: alla fine di ogni fase una tappa «Da COO» fa leggere i numeri appena prodotti e rimanda alla
   domanda nel corso; prima della consegna si legge il libro giornale. Si carica DOPO dicembre-magazzino-30.js.
   Solo testi e ordine dei passi: nessuna operazione e nessuna modifica dello stato. */
(function () {
  'use strict';
  var E = window.MSA_ESERCIZIO;
  if (!E || E.codice !== 'dicembre-magazzino-30') return;
  var R = function (dove, fai, valore) { return {dove: dove, fai: fai, valore: valore}; };
  var APRI = R('Qui nel pannello, in alto', 'Premi il pulsante blu «Apri ➜»');
  var FATTO = R('Qui nel pannello, in basso', 'Premi «✓ Fatto»');

  var FASE = {
    '0': '1 · Il primo giorno: l’azienda e il magazzino', '1': '1 · Il primo giorno: l’azienda e il magazzino',
    '2': '2 · Domanda e fabbisogni', '3': '2 · Domanda e fabbisogni',
    '4': '3 · Acquisti (MM)', '5': '4 · Produzione (PP)', '6': '4 · Produzione (PP)',
    '7': '5 · Magazzino e spedizione (WMS)', '8': '6 · Inventario', '9': '8 · Verifica e consegna'
  };
  var VIRGILIO = {
    '1 · Il primo giorno: l’azienda e il magazzino': 'È il 1° dicembre 2026 e la Ferro & Transenne nasce oggi. Per qualche ora metterai le mani dove di solito le mettono gli altri: vendite, acquisti, reparto, magazzino. Un COO che ha fatto il giro una volta legge i numeri in modo diverso per sempre.',
    '2 · Domanda e fabbisogni': 'Adesso che l’azienda esiste e il magazzino ha i suoi indirizzi, arriva la domanda. Beta e Delta vogliono 300 transenne per il 14 dicembre. Prima di comprare un chilo di ferro devi sapere quanto ne serve, e se quella data la puoi promettere.',
    '3 · Acquisti (MM)': 'Ora che sai quanto ferro serve, lo ordini. Il camion arriverà con una sorpresa: 200 kg schiacciati. Qui la supply chain smette di essere teoria. Fai le operazioni come te le chiedono, ma tieni il conto dei chili buoni: alla fine della fase ti servirà.',
    '4 · Produzione (PP)': 'Adesso che il ferro del fornitore è entrato a magazzino e il magazziniere l’ha messo negli scaffali, puoi partire con l’ordine di produzione e con il lavoro dei reparti: taglio, piegatura, saldatura. Guarda le ore di ogni fase: una di loro decide il ritmo di tutte le altre.',
    '5 · Magazzino e spedizione (WMS)': 'Le 300 transenne sono finite e a scaffale il 12 dicembre, due giorni prima della data promessa. Sembra fatta. Adesso prelievo, imballo, carico e uscita: segna il giorno in cui il camion parte davvero.',
    '6 · Inventario': 'Il cliente ha la sua merce. Prima di fidarti dei numeri che porterai al consiglio, controlla che quello che dice il gestionale sia quello che c’è negli scaffali.',
    '7 · Amministrazione: che cosa è successo in euro': 'Mentre lavoravi, il programma ha scritto il libro giornale. Non devi registrare niente: leggi. Ogni scelta fatta in magazzino e in reparto ha lasciato un importo, e un COO deve saperlo ritrovare.',
    '8 · Verifica e consegna': 'Hai fatto tutto il giro, dal piano alla porta del cliente. Un ultimo controllo, la consegna, e poi il memo nel corso: tre decisioni per il prossimo trimestre, con i numeri che hai prodotto tu.'
  };

  function tappa(g, titolo, ep, percorso, grande, dati, leggi, reale) {
    return {g: g, titolo: 'Da COO: ' + titolo, coo: true, dove: {ep: ep}, percorso: percorso, grande: grande, campi: dati, reale: reale,
      attesa: 'Hai annotato i numeri: nel corso COO rispondi alla tappa e leggi la correzione spiegata.',
      nota: 'Lettura: il programma non registra niente. Spunta a mano.',
      fai: [APRI].concat(leggi, [FATTO]), vedi: dati.map(function (d) { return d[0] + ': ' + d[1]; })};
  }
  var TAPPE = {
    '2 · Domanda e fabbisogni': tappa('2 · Domanda e fabbisogni', 'che cosa posso promettere?', 'erp_vendite.ordini', 'SD → Ordini cliente',
      'FERMATI UN MOMENTO. Due clienti hanno chiesto il 14 dicembre e il semaforo è rosso. Prima di rispondere al telefono, metti in fila ferro, ore e giorni.',
      [['Ordini', 'Beta 180 + Delta 120 = 300 transenne'], ['Consegna richiesta', '14/12/2026'], ['Ferro per pezzo', '8 kg, più 20 kit da 8 kg']],
      [R('Riquadro degli ordini', 'Leggi quantità, data richiesta e semaforo')], 'Il commerciale vorrebbe dire subito di sì. Il COO dice una data solo quando sa da che cosa dipende.'),
    '3 · Acquisti (MM)': tappa('3 · Acquisti (MM)', 'il riordino urgente serviva davvero?', 'erp_acquisti.ordini', 'MM → Ordini d’acquisto',
      'ADESSO GIUDICA GLI ACQUISTI. Hai registrato un riordino urgente a 1,08 €/kg. Quanto ferro buono avevi già, e quanto te ne serviva?',
      [['Ricevuto con il primo ordine', '3.000 kg a 1,00 €/kg'], ['Rottamato', '200 kg'], ['Riordino urgente', '500 kg a 1,08 €/kg']],
      [R('Elenco degli ordini d’acquisto', 'Leggi quantità e prezzo dei due ordini')], 'In azienda le urgenze si pagano quasi sempre senza chiedersi se erano urgenze. Costa poco una volta, tanto in un anno.'),
    '4 · Produzione (PP)': tappa('4 · Produzione (PP)', 'chi decide il ritmo della fabbrica?', 'erp_produzione.ordini', 'PP → Ordini di produzione',
      'GUARDA LE ORE, NON LE MACCHINE. Taglio, piegatura e saldatura hanno lavorato sullo stesso ordine: una fase pesa più delle altre.',
      [['Taglio', '75 ore'], ['Piegatura', '60 ore'], ['Saldatura', '120 ore'], ['Tariffa', '28 € all’ora'], ['Ferro consumato', '2.400 kg a 0,95 €/kg']],
      [R('Ordine delle 300 transenne', 'Leggi le ore dichiarate per ogni fase e il costo dell’ordine')], 'Un’ora risparmiata dove non c’è la coda non fa uscire una transenna in più.'),
    '5 · Magazzino e spedizione (WMS)': tappa('5 · Magazzino e spedizione (WMS)', 'dove si è perso il giorno?', 'erp_spedizione.trasporti', 'WMS → Trasporti e carico',
      'CONFRONTA TRE DATE. Quando erano pronte le transenne, quando le voleva il cliente, quando è partito il camion.',
      [['Transenne a scaffale', '12/12/2026'], ['Consegna richiesta', '14/12/2026'], ['Partenza del camion', '15/12/2026'], ['Colli', '7, con posto per 50 transenne ciascuno']],
      [R('Trasporto partito', 'Leggi la data di partenza e i colli caricati')], 'Il cliente non vede i tuoi reparti: vede un camion che arriva il giorno dopo.'),
    '6 · Inventario': tappa('6 · Inventario', 'mi posso fidare di questi numeri?', 'erp_inventario.differenze', 'WMS → Inventari → Differenze inventariali',
      'PRIMA DI PORTARE I NUMERI AL CONSIGLIO, CHIEDITI QUANTO SONO GIUSTI. La conta ha trovato meno ferro e un kit in meno.',
      [['Ferro nel gestionale prima della conta', '740 kg'], ['Ferro contato', '728 kg'], ['Kit', '19 invece di 20']],
      [R('Elenco delle differenze', 'Leggi materiale, quantità e valore')], 'Un piano perfetto su giacenze sbagliate ferma la linea lo stesso.')
  };

  var passi = [], ultima = null;
  var aggiungi = function (g) { if (g && TAPPE[g]) passi.push(TAPPE[g]); };
  E.passi.forEach(function (p) {
    var g = FASE[String(p.g).split(' ')[0]] || p.g;
    if (ultima && g !== ultima) aggiungi(ultima);
    ultima = g;
    p = Object.assign({}, p, {g: g});
    if (p.titolo === 'Prima di cominciare: un sistema vuoto') {
      p.campi = (p.campi || []).map(function (c) { return [c[0], String(c[1]).replace(/«Dicembre in magazzino[^»]*»/, '«Dal piano alla porta del cliente»')]; });
      p.percorso = 'Executive Master COO → Bonus operativo → «Entra nel programma»';
    }
    // il riquadro di partenza qui ha un altro nome
    var nome = function (v) { return typeof v === 'string' ? v.replace(/«Dicembre in magazzino[^»]*»/g, '«Dal piano alla porta del cliente»') : Array.isArray(v) ? v.map(nome) : v && typeof v === 'object' ? Object.keys(v).reduce(function (o, k) { o[k] = nome(v[k]); return o; }, {}) : v; };
    ['percorso', 'nota', 'attesa', 'grande', 'fai', 'vedi', 'campi', 'punti'].forEach(function (k) { if (p[k] && JSON.stringify(p[k]).indexOf('Dicembre in magazzino') >= 0) p[k] = k === 'punti' ? p[k].map(function (d) { return Object.assign({}, d, {serve: nome(d.serve)}); }) : nome(p[k]); });
    if (p.titolo === 'ME21N: riordino urgente di 500 kg') {   // niente conti già fatti: il giudizio è la tappa da COO
      p.grande = 'L’UFFICIO ACQUISTI TI CHIEDE UN RIORDINO URGENTE. 200 kg sono stati buttati: ne ordini altri 500, a un prezzo più alto.';
      p.attesa = 'Ordine 4500000002 per 500 kg, in attesa di consegna.';
      p.vedi = ['Ordine 4500000002 per 500 kg'];
    }
    if (p.titolo === 'ME21N: riordino urgente di 500 kg') p.nota = 'Registra l’ordine come ti viene chiesto. Se serviva davvero lo giudichi alla fine di questa fase. ' + (p.nota || '');
    if (p.titolo === 'Consegna il lavoro al docente') {
      p.campi = [['Lavoro', 'Sistema integrato'], ['Esercizio', 'Dal piano alla porta del cliente (Executive Master COO, bonus operativo)'], ['Nota', 'La decisione che cambieresti, in due righe']];
      p.fai = [APRI, R('Menu «Esercizio»', 'Scegli «Dal piano alla porta del cliente»'), R('Sotto', 'Premi «Consegna»'), R('Nel corso COO', 'Scrivi il memo con le tre decisioni')];
    }
    passi.push(p);
  });

  // prima della verifica finale: il libro giornale, in sola lettura
  var GA = '7 · Amministrazione: che cosa è successo in euro';
  var giornale = [
    {g: GA, titolo: 'Libro giornale: dall’acquisto alla transenna finita', ragioneria: true, coo: true, dove: {ep: 'erp_magazzino.giornale'}, percorso: 'WMS → La ragioneria del magazzino',
     grande: 'LEGGI LE SCRITTURE DEGLI ACQUISTI E DELLA PRODUZIONE. Sinistra (Dare): dove va il valore. Destra (Avere): da dove viene. I due totali sono sempre uguali.',
     campi: [['04/12 · primo ferro', '2.850 € a magazzino e 150 € di differenza prezzo'], ['05/12 · rottamazione', '190 € persi'], ['06/12 · riordino urgente', '475 € a magazzino e 65 € di differenza prezzo'], ['12/12 · 300 transenne', '9.420 €, cioè ferro 2.280 e lavoro 7.140']],
     attesa: 'Hai ritrovato in euro le operazioni che hai fatto con la merce.', nota: 'Lettura: spunta con «Fatto».', reale: 'Il magazzino usa un costo standard di 0,95 €/kg: quello che paghi in più finisce in un conto a parte, così nessuno lo nasconde.',
     fai: [APRI, R('Bottoni delle fasi in alto', 'Premi «🚛 Gli acquisti» e poi «🏭 La produzione»'), R('Riquadro «💡 Perché»', 'Leggi la spiegazione di ogni scrittura'), R('Qui nel pannello, in basso', 'Premi «✓ Fatto»')],
     vedi: ['Differenze prezzo: 150 + 65', 'Rottamazione: 190', 'Transenne: 9.420']},
    {g: GA, titolo: 'Libro giornale: la spedizione e i saldi finali', ragioneria: true, coo: true, dove: {ep: 'erp_magazzino.giornale'}, percorso: 'WMS → La ragioneria del magazzino',
     grande: 'QUANDO IL CAMION PARTE, IL VALORE ESCE DAL MAGAZZINO E DIVENTA COSTO DEL VENDUTO. Quello che resta negli scaffali è cassa ferma.',
     campi: [['15/12 · uscita merci', '9.420 € di costo del venduto'], ['31/12 · inventario', '26 € di differenze'], ['Rimanenze finali', 'ferro 691,60 + kit 277,40 = 969,00 €']],
     attesa: 'Le rimanenze del gestionale valgono 969,00 €.', nota: 'Lettura: spunta con «Fatto».', reale: 'Il ricavo nasce con la fattura, che qui non emetti: per questo leggi i costi e non un utile.',
     fai: [APRI, R('Bottoni delle fasi in alto', 'Premi «🚚 La spedizione», «📝 L’inventario» e «📊 Saldi finali»'), R('Qui nel pannello, in basso', 'Premi «✓ Fatto»')],
     vedi: ['Costo del venduto: 9.420', 'Rimanenze: 969,00']},
    tappa(GA, 'quanto sono costati gli errori?', 'erp_magazzino.giornale', 'WMS → La ragioneria del magazzino',
      'SOMMA SOLO CIÒ CHE SI POTEVA EVITARE: il ferro buttato, il sovrapprezzo dell’urgenza, le differenze di inventario.',
      [['Ferro buttato', '190 €'], ['Sovrapprezzo dell’urgenza', '500 kg × 0,08 €'], ['Differenze di inventario', '26 €']],
      [R('Bottoni delle fasi', 'Premi «Tutte» e cerca le tre voci')], 'Nessuna di queste cifre fa paura da sola. Insieme, ogni mese, sono lo stipendio di qualcuno.')
  ];
  var k = passi.findIndex(function (p) { return p.g === '8 · Verifica e consegna'; });
  Array.prototype.splice.apply(passi, [k, 0].concat(giornale));
  var visti = {};
  passi.forEach(function (p) { if (!visti[p.g]) { visti[p.g] = true; p.virgilio = VIRGILIO[p.g]; } });

  window.MSA_ESERCIZIO = {codice: 'coo-operativo', titolo: 'Dal piano alla porta del cliente (Executive Master COO)', versione: 'erp-ft', pannelloAutomatico: true,
    verificaRagioneria: false, soloMagazzino: true, tappeMagazzino: E.tappeMagazzino, mancanti: E.mancanti, passi: passi};
})();
