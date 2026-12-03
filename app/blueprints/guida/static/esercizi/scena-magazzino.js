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
  if (!E || !E.passi || ['dicembre-magazzino', 'dicembre-magazzino-30'].indexOf(E.codice) < 0) return;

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
  function puntiRF() {
    return [
      {t: 'campo', sel: '#rf-data', nome: 'Data di lavoro (in alto)', valoreDa: ['#rf-data', 'data-creato'],
       serve: 'Il giorno in cui fai il lavoro: è quello del compito. La pistola lo propone da sola; se è diverso sceglilo dal calendario.',
       fatto: function (h, el) { return fine() || (!!el && !!el.value && el.value >= (el.getAttribute('data-creato') || '')); }},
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
       serve: 'UNA conferma per ogni compito. Se in coda ce n’è un altro, la pistola lo mostra subito e la luce torna alla casella 1: ripeti finché la pistola dice «Nessun compito aperto».',
       fatto: function () { return fine(); }}
    ].map(function (d) { d.ripeti = true; return d; });
  }

  E.passi.forEach(function (p, i) {
    var dove = luogo(p), cosa = p.grande || p.titolo, prec = E.passi[i - 1], succ = E.passi[i + 1];
    p.scenaBreve = dove + ' — ORA: ' + prima(cosa);
    var s = dove + '. ORA STAI FACENDO: ' + cosa;
    if (RF_CODA(p)) s += ' Il computer (il capo magazzino) ha già scritto i compiti; tu li esegui fisicamente e li certifichi con la pistola: scaffale di partenza, fascio/pallet, posto di arrivo, «Conferma». Un compito = una conferma.';
    if (prec) s += ' Arrivi da: «' + corto(prec.titolo) + '».';
    if (succ) s += ' Dopo: «' + corto(succ.titolo) + '».';
    p.scena = s;
    if (RF_CODA(p)) { p.punti = puntiRF(); p.puntiRF = true; }
  });
  E.scenaMagazzino = true;
})();
