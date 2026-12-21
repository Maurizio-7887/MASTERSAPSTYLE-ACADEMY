# Ragioneria avanzata: parametri usati nei calcoli

Generato da `tests/genera-varianti-docs.js`. Per cambiare un valore si modifica solo `app/blueprints/varianti/static/var-parametri.js`; poi `node tests/genera-varianti-attesi.js` riallinea gli importi attesi del pannello docente e delle prove. I collegamenti a una home page indicano l’ente, non l’articolo esatto.

## Regole in vigore, non legate all’anno (33)

| Parametro | Valore | Che cos’è | Fonte |
|---|---:|---|---|
| ivaRidotta4 | 4 | Solo per il bene agevolato indicato nel documento. | [apri](https://www.gazzettaufficiale.it/atto/vediMenuHTML?atto.codiceRedazionale=26G00022&atto.dataPubblicazioneGazzetta=2026-01-30&tipoSerie=serie_generale&tipoVigenza=originario) |
| ivaRidotta10 | 10 | Solo servizio agevolato indicato nel documento. | [apri](https://www.gazzettaufficiale.it/atto/vediMenuHTML?atto.codiceRedazionale=26G00022&atto.dataPubblicazioneGazzetta=2026-01-30&tipoSerie=serie_generale&tipoVigenza=originario) |
| accontoIVA | 88 | Metodo storico e previsionale; analitico 100% del debito al 20 dicembre. | [apri](https://www.gazzettaufficiale.it/) |
| accontoIVAGiorno | 27 | 27 dicembre; codice tributo 6013 per i contribuenti mensili. | [apri](https://www.agenziaentrate.gov.it/) |
| detAuto | 40 | Autovettura ordinaria aziendale a uso promiscuo; non assegnata al dipendente. | [apri](https://www.gazzettaufficiale.it/atto/vediMenuHTML?atto.codiceRedazionale=26G00022&atto.dataPubblicazioneGazzetta=2026-01-30&tipoSerie=serie_generale&tipoVigenza=originario) |
| dedAuto | 20 | Caso ordinario, tetto costo fiscalmente riconosciuto. | [apri](https://www.normattiva.it/) |
| tettoAuto | 18075,99 | Tetto per le imprese diverse dagli agenti di commercio (art. 168 TU redditi). Il ddl di bilancio 2027 propone di alzare quello degli agenti: non riguarda questo caso. | [apri](https://www.normattiva.it/) |
| omaggiSoglia | 50 | Costo unitario dei beni che l’azienda non produce né vende. | [apri](https://www.gazzettaufficiale.it/atto/vediMenuHTML?atto.codiceRedazionale=26G00022&atto.dataPubblicazioneGazzetta=2026-01-30&tipoSerie=serie_generale&tipoVigenza=originario) |
| sogliaCreditoIVA | 5000 | Oltre questa cifra servono dichiarazione presentata e visto di conformità; soglie più alte per chi ha un buon punteggio ISA. | [apri](https://www.agenziaentrate.gov.it/) |
| sogliaRimborsoIVA | 30000 | Oltre questa cifra serve il visto di conformità e, nei casi a rischio, la garanzia. | [apri](https://www.agenziaentrate.gov.it/) |
| commissioneFidoMax | 0,5 | Tetto per trimestre sull’importo dell’affidamento (art. 117-bis TUB, DM 644/2012). | [apri](https://www.bancaditalia.it/) |
| dividendi | 26 | Persona fisica residente, fuori impresa, caso ordinario. | [apri](https://www.normattiva.it/) |
| riservaLegale | 5 | Art. 2430 c.c.; fino a un quinto del capitale, caso ordinario. | [apri](https://www.normattiva.it/) |
| limiteRiserva | 20 | Un quinto del capitale. | [apri](https://www.normattiva.it/) |
| ires | 24 | Aliquota ordinaria del caso; nessun beneficio ipotizzato. | [apri](https://www.normattiva.it/) |
| buonoElettronico | 10 | Soglia giornaliera esente dal 2026. | [apri](https://www.normattiva.it/) |
| buonoCartaceo | 4 | Soglia giornaliera esente. | [apri](https://www.normattiva.it/) |
| fringeTermico | 50 | Contratti dal 2025: 50% del costo ACI di 15.000 km. | [apri](https://www.normattiva.it/) |
| fringeIbrido | 20 | Ibrido plug-in, caso nuovo contratto. | [apri](https://www.normattiva.it/) |
| fringeElettrico | 10 | Elettrico a batteria, caso nuovo contratto. | [apri](https://www.normattiva.it/) |
| fringeKm | 15000 | Percorrenza convenzionale annua. | [apri](https://www.aci.it/) |
| ivaOrdinaria | 22 | Operazioni ordinarie nazionali nello scenario. | [apri](https://www.gazzettaufficiale.it/atto/vediMenuHTML?atto.codiceRedazionale=26G00022&atto.dataPubblicazioneGazzetta=2026-01-30&tipoSerie=serie_generale&tipoVigenza=originario) |
| rivalsa | 4 | Legge 662/1996 art. 1 comma 212; facoltativa, non contributo aziendale. | [apri](https://www.normattiva.it/) |
| ritenuta | 20 | Autonomi residenti, caso ordinario. | [apri](https://def.finanze.it/DocTribFrontend/getAttoNormativoDetail.do?ACTION=getArticolo&codiceOrdinamento=0000000000000380000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B656DFD1E-F9EF-4BDA-B1F3-60EDE4E903B7%7D) |
| agenteAliquota | 23 | Aliquota del primo scaglione IRPEF. | [apri](https://def.finanze.it/DocTribFrontend/getAttoNormativoDetail.do?ACTION=getArticolo&codiceOrdinamento=0000000000000380000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B656DFD1E-F9EF-4BDA-B1F3-60EDE4E903B7%7D) |
| agenteBase | 50 | Provvigioni senza dichiarazione collaboratori. | [apri](https://def.finanze.it/DocTribFrontend/getAttoNormativoDetail.do?ACTION=getArticolo&codiceOrdinamento=0000000000000380000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B656DFD1E-F9EF-4BDA-B1F3-60EDE4E903B7%7D) |
| agenteBaseRidotta | 20 | Dichiarazione continuativa di collaboratori. | [apri](https://def.finanze.it/DocTribFrontend/getAttoNormativoDetail.do?ACTION=getArticolo&codiceOrdinamento=0000000000000380000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B656DFD1E-F9EF-4BDA-B1F3-60EDE4E903B7%7D) |
| bollo | 2 | Per fatture/ricevute del caso, non qualunque IVA zero. | [apri](https://agenziaentrate.gov.it/portale/documents/20143/4629422/Risposta%2Ball%27interpello%2Bn.%2B428%2Bdel%2B12%2Bagosto%2B2022.pdf/e15564db-6ef3-132f-f6e0-a425e55cb576) |
| sogliaBollo | 77,47 | Solo importi strettamente superiori. | [apri](https://www.agenziaentrate.gov.it/) |
| sogliaOccasionale | 5000 | Cumulo dichiarato da tutti i committenti. | [apri](https://www.inps.it/it/it/dettaglio-approfondimento.schede-informative.49893.i-contributi-dei-lavoratori-autonomi-occasionali.html) |
| versamentoRitenutaGiorno | 16 | Mese successivo; calendario caso febbraio 2027. | [apri](https://def.finanze.it/DocTribFrontend/getAttoNormativoDetail.do?ACTION=getArticolo&codiceOrdinamento=0000000000000380000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B656DFD1E-F9EF-4BDA-B1F3-60EDE4E903B7%7D) |
| versamentoEnasarcoGiorno | 20 | Giorno 20 del secondo mese dopo il trimestre. | [apri](https://www.enasarco.it/guida/come-si-calcola-il-contributo-previdenziale/) |
| versamentoFirrGiorno | 31 | Marzo anno successivo. | [apri](https://www.enasarco.it/faq-2/firr/) |

## Valori 2026 da aggiornare per il 2027 (ipotesi) (14)

| Parametro | Valore | Che cos’è | Fonte |
|---|---:|---|---|
| inpsDip | 9,19 | Aliquota didattica esposta dal prospetto paga, non applicabile a tutti. | [apri](https://www.inps.it/) |
| inpsOccasionale | 33,72 | Aliquota scenario non pensionato/non assicurato altrove, senza DIS-COLL. | [apri](https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2026/02/Circolare_15153/Allegati/16573_Circolare-numero-8-del-03-02-2026.pdf) |
| inpsAmministratore | 35,03 | Profilo del caso guidato Dicembre. | [apri](https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2026/02/Circolare_15153/Allegati/16573_Circolare-numero-8-del-03-02-2026.pdf) |
| inpsProfessionista | 26,07 | Solo informativo: versato dal professionista, non dall’azienda. | [apri](https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2026/02/Circolare_15153/Allegati/16573_Circolare-numero-8-del-03-02-2026.pdf) |
| enaMassPluri | 30478 | Massimale provvigionale annuo 2026 per rapporto plurimandatario. | [apri](https://www.enasarco.it/2026/02/minimali-e-massimali-2026/) |
| enaMinPluri | 515 | Minimale annuo per mandato, dovuto se nell’anno c’è almeno una provvigione, frazionabile per trimestri. | [apri](https://www.enasarco.it/2026/02/minimali-e-massimali-2026/) |
| enaMassMono | 45717 | Massimale annuo monomandatario. | [apri](https://www.enasarco.it/2026/02/minimali-e-massimali-2026/) |
| enaMinMono | 1026 | Minimale annuo monomandatario. | [apri](https://www.enasarco.it/2026/02/minimali-e-massimali-2026/) |
| enasarco | 17 | Agente persona fisica, metà preponente e metà agente, entro limiti; altri trimestri fuori caso. | [apri](https://www.enasarco.it/guida/come-si-calcola-il-contributo-previdenziale/) |
| firrPrima | 4 | Prima fascia AEC commercio 2025, mandato plurimandatario annuale. | [apri](https://www.enasarco.it/faq-2/firr/) |
| firrSogliaPrima | 12000 | Prima fascia annua commercio plurimandatario. | [apri](https://www.enasarco.it/faq-2/firr/) |
| firrSeconda | 2 | Seconda fascia. | [apri](https://www.enasarco.it/faq-2/firr/) |
| firrSogliaSeconda | 18000 | Seconda fascia annua. | [apri](https://www.enasarco.it/faq-2/firr/) |
| firrTerza | 1 | Quota eccedente. | [apri](https://www.enasarco.it/faq-2/firr/) |

## Dati inventati per l’esercizio (non sono norme) (14)

| Parametro | Valore | Che cos’è | Fonte |
|---|---:|---|---|
| commissionePOS | 1 | Contratto didattico, non tariffa di legge. | [apri](https://www.bancaditalia.it/) |
| tassoFido | 6 | Tasso convenzionale annuo del contratto simulato. | [apri](https://www.bancaditalia.it/) |
| baseGiorniFido | 365 | Convenzione ACT/365 del contratto didattico. | [apri](https://www.bancaditalia.it/) |
| dazio | 5 | Aliquota fittizia da bolletta simulata, non tariffa TARIC reale. | [apri](https://www.adm.gov.it/) |
| tfrRitenutaConvenzionale | 20 | Ritenuta ipotetica già calcolata in prospetto paghe; non aliquota TFR legale universale. | [apri](https://www.agenziaentrate.gov.it/) |
| inailTariffa | 10 | Tariffa didattica per mille, voce di rischio fittizia. | [apri](https://www.inail.it/portale/assicurazione/it/Datore-di-Lavoro/Impresa-con-dipendenti-industria-artigianato-terziario-altre-attivita/pagamento-premio-assicurativo-e-regolarita-impresa-con-dipendenti/autoliquidazione-impresa-con-dipendenti.html) |
| chilometrico | 0,45 | Costo km esposto in nota spese simulata; non tabella ACI reale. | [apri](https://www.aci.it/) |
| creditoInvestimenti | 20 | SOLO IPOTESI DIDATTICA, non un incentivo vigente o disponibile. | [apri](https://www.agenziaentrate.gov.it/) |
| ammortamentoAuto | 20 | Vita utile contabile convenzionale cinque anni, non aliquota fiscale. | [apri](https://www.fondazioneoic.eu/) |
| cassa2 | 2 | Percentuale esposta nel documento didattico, da verificare per la singola cassa. | [apri](https://def.finanze.it/DocTribFrontend/getAttoNormativoDetail.do?ACTION=getArticolo&codiceOrdinamento=0000000000000380000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B656DFD1E-F9EF-4BDA-B1F3-60EDE4E903B7%7D) |
| cassa4 | 4 | Percentuale esposta nel documento didattico, da verificare per la singola cassa. | [apri](https://def.finanze.it/DocTribFrontend/getAttoNormativoDetail.do?ACTION=getArticolo&codiceOrdinamento=0000000000000380000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B656DFD1E-F9EF-4BDA-B1F3-60EDE4E903B7%7D) |
| cassa5 | 5 | Percentuale esposta nel documento didattico, da verificare per la singola cassa. | [apri](https://def.finanze.it/DocTribFrontend/getAttoNormativoDetail.do?ACTION=getArticolo&codiceOrdinamento=0000000000000380000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B656DFD1E-F9EF-4BDA-B1F3-60EDE4E903B7%7D) |
| speseGenerali | 15 | Importo forfettario esposto nel documento di esempio. | [apri](https://www.gazzettaufficiale.it/) |
| pagaAmministratoreRitenuta | 406,29 | Importo da prospetto del caso Dicembre, non calcolo IRPEF annuale. | [apri](https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2026/02/Circolare_15153/Allegati/16573_Circolare-numero-8-del-03-02-2026.pdf) |
