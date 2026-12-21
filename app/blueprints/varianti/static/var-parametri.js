/* Parametri didattici 2027, valori 2026 in attesa di approvazione docente.
   Ogni voce porta anno, fonte, verifica e stato; nessuna previsione di legge. */
(function () {
  'use strict';
  var fonteIVA = 'https://www.gazzettaufficiale.it/atto/vediMenuHTML?atto.codiceRedazionale=26G00022&atto.dataPubblicazioneGazzetta=2026-01-30&tipoSerie=serie_generale&tipoVigenza=originario';
  var fonteRit = 'https://def.finanze.it/DocTribFrontend/getAttoNormativoDetail.do?ACTION=getArticolo&codiceOrdinamento=0000000000000380000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B656DFD1E-F9EF-4BDA-B1F3-60EDE4E903B7%7D';
  var inps = 'https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2026/02/Circolare_15153/Allegati/16573_Circolare-numero-8-del-03-02-2026.pdf';
  var ena = 'https://www.enasarco.it/guida/come-si-calcola-il-contributo-previdenziale/';
  var firr = 'https://www.enasarco.it/faq-2/firr/';
  function p(v, fonte, nota) { return Object.freeze({valore:v, anno:2026, fonte:fonte, dataVerifica:'2026-12-21', stato:'da_approvare', nota:nota}); }
  var dati = Object.freeze({
    ivaOrdinaria:p(22,fonteIVA,'Operazioni ordinarie nazionali nello scenario.'),
    cassa2:p(2,fonteRit,'Percentuale esposta nel documento didattico, da verificare per la singola cassa.'),
    cassa4:p(4,fonteRit,'Percentuale esposta nel documento didattico, da verificare per la singola cassa.'),
    cassa5:p(5,fonteRit,'Percentuale esposta nel documento didattico, da verificare per la singola cassa.'),
    rivalsa:p(4,'https://www.normattiva.it/','Legge 662/1996 art. 1 comma 212; facoltativa, non contributo aziendale.'),
    ritenuta:p(20,fonteRit,'Autonomi residenti, caso ordinario.'),
    agenteAliquota:p(23,fonteRit,'Primo scaglione, da validare per 2027.'),
    agenteBase:p(50,fonteRit,'Provvigioni senza dichiarazione collaboratori.'),
    agenteBaseRidotta:p(20,fonteRit,'Dichiarazione continuativa di collaboratori.'),
    bollo:p(2,'https://agenziaentrate.gov.it/portale/documents/20143/4629422/Risposta%2Ball%27interpello%2Bn.%2B428%2Bdel%2B12%2Bagosto%2B2022.pdf/e15564db-6ef3-132f-f6e0-a425e55cb576','Per fatture/ricevute del caso, non qualunque IVA zero.'),
    sogliaBollo:p(77.47,'https://www.agenziaentrate.gov.it/','Solo importi strettamente superiori.'),
    sogliaOccasionale:p(5000,'https://www.inps.it/it/it/dettaglio-approfondimento.schede-informative.49893.i-contributi-dei-lavoratori-autonomi-occasionali.html','Cumulo dichiarato da tutti i committenti.'),
    inpsOccasionale:p(33.72,inps,'Aliquota scenario non pensionato/non assicurato altrove, senza DIS-COLL.'),
    inpsAmministratore:p(35.03,inps,'Profilo del caso guidato Dicembre.'),
    inpsProfessionista:p(26.07,inps,'Solo informativo: versato dal professionista, non dall’azienda.'),
    enasarco:p(17,ena,'Agente persona fisica, metà preponente e metà agente, entro limiti; altri trimestri fuori caso.'),
    firrPrima:p(4,firr,'Prima fascia AEC commercio 2025, mandato plurimandatario annuale.'),
    firrSogliaPrima:p(12000,firr,'Prima fascia annua commercio plurimandatario.'),
    firrSeconda:p(2,firr,'Seconda fascia.'),
    firrSogliaSeconda:p(18000,firr,'Seconda fascia annua.'),
    firrTerza:p(1,firr,'Quota eccedente.'),
    speseGenerali:p(15,'https://www.gazzettaufficiale.it/','Importo forfettario esposto nel documento di esempio.'),
    versamentoRitenutaGiorno:p(16,fonteRit,'Mese successivo; calendario caso febbraio 2027.'),
    versamentoEnasarcoGiorno:p(20,ena,'Secondo mese successivo al trimestre, da confermare calendario.'),
    versamentoFirrGiorno:p(31,firr,'Marzo anno successivo.'),
    pagaAmministratoreRitenuta:p(406.29,inps,'Importo da prospetto del caso Dicembre, non calcolo IRPEF annuale.'),
  });
  window.VAR_PARAMETRI = {dati:dati, valore:function(k){if (!dati[k]) throw Error('Parametro non definito: '+k); return dati[k].valore;}};
})();
