/* Percentuali, soglie e giorni usati nei casi 2027. Ogni voce dice da dove viene e quanto è sicura:
   - 'regola'      norma in vigore nel 2026 e non legata all'anno: nel 2027 vale finché una legge non la cambia;
   - 'annuale'     valore 2026 che ente o ministero aggiorna ogni anno: nel 2027 è un'IPOTESI da sostituire;
   - 'contratto'   dato inventato per l'esercizio (tasso, tariffa, prospetto): non è una norma.
   Nessuna misura della legge di bilancio 2027 è applicata: al 21/12/2026 non era ancora approvata. */
(function () {
  'use strict';
  var fonteIVA = 'https://www.gazzettaufficiale.it/atto/vediMenuHTML?atto.codiceRedazionale=26G00022&atto.dataPubblicazioneGazzetta=2026-01-30&tipoSerie=serie_generale&tipoVigenza=originario';
  var fonteRit = 'https://def.finanze.it/DocTribFrontend/getAttoNormativoDetail.do?ACTION=getArticolo&codiceOrdinamento=0000000000000380000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B656DFD1E-F9EF-4BDA-B1F3-60EDE4E903B7%7D';
  var inps = 'https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2026/02/Circolare_15153/Allegati/16573_Circolare-numero-8-del-03-02-2026.pdf';
  var ena = 'https://www.enasarco.it/guida/come-si-calcola-il-contributo-previdenziale/';
  var firr = 'https://www.enasarco.it/faq-2/firr/';
  function p(v, fonte, nota) { return Object.freeze({valore:v, anno:2026, fonte:fonte, dataVerifica:'2026-12-21', stato:'regola', nota:nota}); }
  var dati = ({
    ivaRidotta4:p(4,fonteIVA,'Solo per il bene agevolato indicato nel documento.'),
    ivaRidotta10:p(10,fonteIVA,'Solo servizio agevolato indicato nel documento.'),
    accontoIVA:p(88,'https://www.gazzettaufficiale.it/','Metodo storico e previsionale; analitico 100% del debito al 20 dicembre.'),
    accontoIVAGiorno:p(27,'https://www.agenziaentrate.gov.it/','27 dicembre; codice tributo 6013 per i contribuenti mensili.'),
    detAuto:p(40,fonteIVA,'Autovettura ordinaria aziendale a uso promiscuo; non assegnata al dipendente.'),
    dedAuto:p(20,'https://www.normattiva.it/','Caso ordinario, tetto costo fiscalmente riconosciuto.'),
    tettoAuto:p(18075.99,'https://www.normattiva.it/','Tetto per le imprese diverse dagli agenti di commercio (art. 168 TU redditi). Il ddl di bilancio 2027 propone di alzare quello degli agenti: non riguarda questo caso.'),
    omaggiSoglia:p(50,fonteIVA,'Costo unitario dei beni che l’azienda non produce né vende.'),
    sogliaCreditoIVA:p(5000,'https://www.agenziaentrate.gov.it/','Oltre questa cifra servono dichiarazione presentata e visto di conformità; soglie più alte per chi ha un buon punteggio ISA.'),
    sogliaRimborsoIVA:p(30000,'https://www.agenziaentrate.gov.it/','Oltre questa cifra serve il visto di conformità e, nei casi a rischio, la garanzia.'),
    commissionePOS:p(1,'https://www.bancaditalia.it/','Contratto didattico, non tariffa di legge.'),
    tassoFido:p(6,'https://www.bancaditalia.it/','Tasso convenzionale annuo del contratto simulato.'),
    commissioneFidoMax:p(0.5,'https://www.bancaditalia.it/','Tetto per trimestre sull’importo dell’affidamento (art. 117-bis TUB, DM 644/2012).'),
    baseGiorniFido:p(365,'https://www.bancaditalia.it/','Convenzione ACT/365 del contratto didattico.'),
    dividendi:p(26,'https://www.normattiva.it/','Persona fisica residente, fuori impresa, caso ordinario.'),
    riservaLegale:p(5,'https://www.normattiva.it/','Art. 2430 c.c.; fino a un quinto del capitale, caso ordinario.'),
    limiteRiserva:p(20,'https://www.normattiva.it/','Un quinto del capitale.'),
    ires:p(24,'https://www.normattiva.it/','Aliquota ordinaria del caso; nessun beneficio ipotizzato.'),
    dazio:p(5,'https://www.adm.gov.it/','Aliquota fittizia da bolletta simulata, non tariffa TARIC reale.'),
    tfrRitenutaConvenzionale:p(20,'https://www.agenziaentrate.gov.it/','Ritenuta ipotetica già calcolata in prospetto paghe; non aliquota TFR legale universale.'),
    inailTariffa:p(10,'https://www.inail.it/portale/assicurazione/it/Datore-di-Lavoro/Impresa-con-dipendenti-industria-artigianato-terziario-altre-attivita/pagamento-premio-assicurativo-e-regolarita-impresa-con-dipendenti/autoliquidazione-impresa-con-dipendenti.html','Tariffa didattica per mille, voce di rischio fittizia.'),
    chilometrico:p(0.45,'https://www.aci.it/','Costo km esposto in nota spese simulata; non tabella ACI reale.'),
    buonoElettronico:p(10,'https://www.normattiva.it/','Soglia giornaliera esente dal 2026.'),
    buonoCartaceo:p(4,'https://www.normattiva.it/','Soglia giornaliera esente.'),
    fringeTermico:p(50,'https://www.normattiva.it/','Contratti dal 2025: 50% del costo ACI di 15.000 km.'),
    fringeIbrido:p(20,'https://www.normattiva.it/','Ibrido plug-in, caso nuovo contratto.'),
    fringeElettrico:p(10,'https://www.normattiva.it/','Elettrico a batteria, caso nuovo contratto.'),
    fringeKm:p(15000,'https://www.aci.it/','Percorrenza convenzionale annua.'),
    inpsDip:p(9.19,'https://www.inps.it/','Aliquota didattica esposta dal prospetto paga, non applicabile a tutti.'),
    creditoInvestimenti:p(20,'https://www.agenziaentrate.gov.it/','SOLO IPOTESI DIDATTICA, non un incentivo vigente o disponibile.'),
    ammortamentoAuto:p(20,'https://www.fondazioneoic.eu/','Vita utile contabile convenzionale cinque anni, non aliquota fiscale.'),
    ivaOrdinaria:p(22,fonteIVA,'Operazioni ordinarie nazionali nello scenario.'),
    cassa2:p(2,fonteRit,'Percentuale esposta nel documento didattico, da verificare per la singola cassa.'),
    cassa4:p(4,fonteRit,'Percentuale esposta nel documento didattico, da verificare per la singola cassa.'),
    cassa5:p(5,fonteRit,'Percentuale esposta nel documento didattico, da verificare per la singola cassa.'),
    rivalsa:p(4,'https://www.normattiva.it/','Legge 662/1996 art. 1 comma 212; facoltativa, non contributo aziendale.'),
    ritenuta:p(20,fonteRit,'Autonomi residenti, caso ordinario.'),
    agenteAliquota:p(23,fonteRit,'Aliquota del primo scaglione IRPEF.'),
    agenteBase:p(50,fonteRit,'Provvigioni senza dichiarazione collaboratori.'),
    agenteBaseRidotta:p(20,fonteRit,'Dichiarazione continuativa di collaboratori.'),
    bollo:p(2,'https://agenziaentrate.gov.it/portale/documents/20143/4629422/Risposta%2Ball%27interpello%2Bn.%2B428%2Bdel%2B12%2Bagosto%2B2022.pdf/e15564db-6ef3-132f-f6e0-a425e55cb576','Per fatture/ricevute del caso, non qualunque IVA zero.'),
    sogliaBollo:p(77.47,'https://www.agenziaentrate.gov.it/','Solo importi strettamente superiori.'),
    sogliaOccasionale:p(5000,'https://www.inps.it/it/it/dettaglio-approfondimento.schede-informative.49893.i-contributi-dei-lavoratori-autonomi-occasionali.html','Cumulo dichiarato da tutti i committenti.'),
    inpsOccasionale:p(33.72,inps,'Aliquota scenario non pensionato/non assicurato altrove, senza DIS-COLL.'),
    inpsAmministratore:p(35.03,inps,'Profilo del caso guidato Dicembre.'),
    inpsProfessionista:p(26.07,inps,'Solo informativo: versato dal professionista, non dall’azienda.'),
    enaMassPluri:p(30478,'https://www.enasarco.it/2026/02/minimali-e-massimali-2026/','Massimale provvigionale annuo 2026 per rapporto plurimandatario.'),
    enaMinPluri:p(515,'https://www.enasarco.it/2026/02/minimali-e-massimali-2026/','Minimale annuo per mandato, dovuto se nell’anno c’è almeno una provvigione, frazionabile per trimestri.'),
    enaMassMono:p(45717,'https://www.enasarco.it/2026/02/minimali-e-massimali-2026/','Massimale annuo monomandatario.'),
    enaMinMono:p(1026,'https://www.enasarco.it/2026/02/minimali-e-massimali-2026/','Minimale annuo monomandatario.'),
    enasarco:p(17,ena,'Agente persona fisica, metà preponente e metà agente, entro limiti; altri trimestri fuori caso.'),
    firrPrima:p(4,firr,'Prima fascia AEC commercio 2025, mandato plurimandatario annuale.'),
    firrSogliaPrima:p(12000,firr,'Prima fascia annua commercio plurimandatario.'),
    firrSeconda:p(2,firr,'Seconda fascia.'),
    firrSogliaSeconda:p(18000,firr,'Seconda fascia annua.'),
    firrTerza:p(1,firr,'Quota eccedente.'),
    speseGenerali:p(15,'https://www.gazzettaufficiale.it/','Importo forfettario esposto nel documento di esempio.'),
    versamentoRitenutaGiorno:p(16,fonteRit,'Mese successivo; calendario caso febbraio 2027.'),
    versamentoEnasarcoGiorno:p(20,ena,'Giorno 20 del secondo mese dopo il trimestre.'),
    versamentoFirrGiorno:p(31,firr,'Marzo anno successivo.'),
    pagaAmministratoreRitenuta:p(406.29,inps,'Importo da prospetto del caso Dicembre, non calcolo IRPEF annuale.'),
  });
  var annuali='inpsDip inpsOccasionale inpsAmministratore inpsProfessionista enaMassPluri enaMinPluri enaMassMono enaMinMono enasarco firrPrima firrSogliaPrima firrSeconda firrSogliaSeconda firrTerza'.split(' ');
  var contratto='commissionePOS tassoFido baseGiorniFido dazio tfrRitenutaConvenzionale inailTariffa chilometrico creditoInvestimenti ammortamentoAuto speseGenerali pagaAmministratoreRitenuta cassa2 cassa4 cassa5'.split(' ');
  var con=function(k,stato){dati[k]=Object.freeze(Object.assign({},dati[k],{stato:stato}));};
  annuali.forEach(function(k){con(k,'annuale');});contratto.forEach(function(k){con(k,'contratto');});Object.freeze(dati);
  window.VAR_PARAMETRI = {dati:dati, valore:function(k){if (!dati[k]) throw Error('Parametro non definito: '+k); return dati[k].valore;}};
})();
