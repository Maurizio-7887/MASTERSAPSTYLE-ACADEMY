/* MASTERSAPSTYLE Academy — SISTEMA INTEGRATO ERP: nucleo comune a tutti i moduli (SD, CO-PA e i successivi).
   Una sola società (1000 Ferro & Transenne S.r.l.), un solo libro giornale, documenti numerati per tipo come nei grandi ERP,
   flusso documenti (VA03 → VL03N → VF03 → FB03). I moduli aggiungono funzioni a window.S4.
   Stato salvato nello slot «erp-ft» del portale (stessa sincronia del simulatore). */
(function () {
  'use strict';
  var L = window.LabMotore;          // formattazione e componenti di interfaccia comuni
  var r2 = L.r2;

  var CONTI = [
    ['10', 'Banca c/c', 'ATTIVO'], ['10.02', 'Banca c/c secondaria (simulata)', 'ATTIVO'], ['11', 'Crediti verso clienti', 'ATTIVO'], ['13', 'Magazzino prodotti finiti', 'ATTIVO'],
    ['19', 'Acconti da clienti (CoGe speciale A)', 'PASSIVO'], ['21', 'IVA a debito', 'PASSIVO'], ['26', 'Debiti verso agenti (provvigioni maturate)', 'PASSIVO'],
    ['30', 'Capitale e riserve', 'PASSIVO'],
    ['40', 'Ricavi di vendita (prezzo lordo PR00)', 'RICAVO'], ['47', 'Sconti su vendite (K007, ZSCA)', 'RICAVO'], ['48', 'Ricavi per trasporti addebitati (KF00)', 'RICAVO'],
    ['49', 'Resi e abbuoni su vendite', 'RICAVO'], ['41', 'Costo del venduto a standard (VPRS)', 'COSTO'], ['57', 'Provvigioni passive', 'COSTO'],
    // dalla tappa CO-PC: acquisti, produzione, costi del prodotto, Material Ledger
    ['12', 'Magazzino ferro (materie prime)', 'ATTIVO'], ['14', 'IVA a credito', 'ATTIVO'], ['20', 'Debiti verso fornitori', 'PASSIVO'],
    ['22', 'Fatture da ricevere (conto WE/RE)', 'PASSIVO'], ['42', 'Differenze di prezzo sul venduto (Material Ledger)', 'COSTO'],
    ['61', 'Varianze di produzione (liquidazione ordini)', 'COSTO'], ['63', 'Differenze prezzo materiali (PRD)', 'COSTO'],
    ['64', 'Rivalutazione magazzino per nuovo costo standard', 'RICAVO'], ['70', 'Consumi di materie prime', 'COSTO'],
    ['72', 'Attività addebitate agli ordini (costi secondari)', 'COSTO'], ['78', 'Sovraccosti addebitati agli ordini', 'COSTO'],
    ['73', 'Output di produzione (accredito ordini)', 'RICAVO'], ['75', 'Attività accreditate dai centri di costo', 'RICAVO'],
    ['76', 'Sovraccosti accreditati ai centri di costo', 'RICAVO'],
    // dalla tappa WMS
    ['65', 'Differenze inventariali di magazzino', 'COSTO'],
    // tesoreria, valute, paghe
    ['18', 'Banca c/transito pagamenti (F110)', 'ATTIVO'], ['16', 'Rettifiche di valutazione su partite in valuta', 'ATTIVO'],
    ['24', 'Debiti verso INAIL', 'PASSIVO'], ['27', 'Debiti verso dipendenti (retribuzioni nette)', 'PASSIVO'], ['28', 'Debiti verso INPS', 'PASSIVO'],
    ['29', 'Erario c/ritenute (IRPEF e addizionali)', 'PASSIVO'], ['31', 'Fondo TFR', 'PASSIVO'],
    ['44', 'Ricavi per servizi', 'RICAVO'], ['54', 'Consulenze e servizi', 'COSTO'], ['58', 'Commissioni e spese bancarie', 'COSTO'], ['59', 'Interessi attivi bancari', 'RICAVO'],
    ['66', 'Utili su cambi', 'RICAVO'], ['67', 'Perdite su cambi', 'COSTO'], ['68', 'Differenze cambio da valutazione', 'COSTO'],
    // cespiti, RiBa, factoring, IVA, imposte, chiusura e riapertura
    ['01', 'Impianti e macchinari', 'ATTIVO'], ['02', 'Fondo ammortamento impianti e macchinari', 'ATTIVO'],
    ['03', 'Mezzi di movimentazione interna', 'ATTIVO'], ['04', 'Fondo ammortamento mezzi di movimentazione', 'ATTIVO'],
    ['15', 'Crediti verso factor', 'ATTIVO'], ['23', 'Erario c/IRES', 'PASSIVO'], ['25', 'Erario c/IVA', 'PASSIVO'],
    ['32', 'Utile (perdita) d\'esercizio', 'PASSIVO'], ['17', 'Crediti per imposte anticipate', 'ATTIVO'], ['35', 'Erario c/IRAP', 'PASSIVO'], ['52', 'IRAP corrente', 'COSTO'], ['51', 'Imposte anticipate (−) e differite (+)', 'COSTO'], ['33', 'Riserva legale', 'PASSIVO'],
    ['36', 'Banca c/anticipi salvo buon fine (RiBa)', 'PASSIVO'], ['37', 'Debiti verso factor (pro solvendo)', 'PASSIVO'],
    ['45', 'Plusvalenze da cessione cespiti', 'RICAVO'], ['46', 'Minusvalenze da cessione cespiti', 'COSTO'], ['50', 'Ammortamenti', 'COSTO'],
    ['53', 'Interessi su IVA trimestrale', 'COSTO'], ['55', 'Oneri su cessione crediti (factoring)', 'COSTO'], ['56', 'IRES corrente', 'COSTO'],
    ['90', 'Conto economico (epilogo)', 'CHIUSURA'], ['91', 'Stato patrimoniale finale', 'CHIUSURA'], ['92', 'Stato patrimoniale iniziale', 'CHIUSURA'],
    // azienda nuova (costituzione), produzione a tre stadi, anticipo fatture, assestamenti di fine anno
    ['08', 'Crediti verso soci per versamenti ancora dovuti', 'ATTIVO'], ['07', 'Magazzino semilavorati', 'ATTIVO'], ['71', 'Consumi di semilavorati', 'COSTO'],
    ['38', 'Banca c/anticipi su fatture', 'PASSIVO'], ['60', 'Interessi passivi bancari', 'COSTO'],
    ['83', 'Assicurazioni', 'COSTO'], ['86', 'Fitti passivi', 'COSTO'], ['09', 'Crediti verso compagnie di assicurazione', 'ATTIVO'], ['09.20', 'Depositi cauzionali attivi', 'ATTIVO'], ['09.30', 'Crediti verso il locatore (imposta di registro da rimborsare)', 'ATTIVO'], ['84', 'Sopravvenienze attive', 'RICAVO'],
    ['05', 'Ratei attivi', 'ATTIVO'], ['06', 'Risconti attivi', 'ATTIVO'], ['39', 'Ratei passivi', 'PASSIVO'], ['34', 'Risconti passivi', 'PASSIVO'],
    ['69', 'Rottamazioni e merce danneggiata', 'COSTO'], ['80', 'Salari e stipendi', 'COSTO'], ['81', 'Oneri sociali', 'COSTO'], ['82', 'Trattamento di fine rapporto', 'COSTO'],
    // finanza: cambiali, assegni, mutui, leasing, ritenute d'acconto, bolli, crediti dubbi
    ['11.10', 'Cambiali attive (effetti in portafoglio)', 'ATTIVO'], ['11.20', 'Crediti insoluti (cambiali protestate)', 'ATTIVO'], ['11.30', 'Assegni ricevuti da versare', 'ATTIVO'],
    ['11.90', 'Fondo svalutazione crediti', 'ATTIVO'], ['18.10', 'Assegni emessi in circolazione', 'ATTIVO'], ['20.10', 'Cambiali passive', 'PASSIVO'],
    ['29.10', 'Erario c/ritenute lavoro autonomo (cod. 1040)', 'PASSIVO'], ['37.10', 'Mutui passivi (debiti verso banche)', 'PASSIVO'],
    ['62', 'Perdite su crediti', 'COSTO'],
    // spese generali con regole fiscali proprie (IVA detraibile in parte, IRES deducibile in parte): non entrano nei centri di costo CO
    // progetti d'investimento (PS): immobilizzazioni in corso e lavori interni capitalizzati (art. 2425 c.c., voce A4)
    ['01.90', 'Immobilizzazioni in corso e acconti', 'ATTIVO'], ['43', 'Incrementi di immobilizzazioni per lavori interni', 'RICAVO'],
    ['54.10', 'Spese telefoniche', 'COSTO'], ['54.20', 'Manutenzioni e riparazioni', 'COSTO'], ['54.30', 'Carburanti e lubrificanti (auto a uso promiscuo)', 'COSTO'],
    ['54.40', 'Viaggi e soggiorni (alberghi)', 'COSTO'], ['54.50', 'Spese di rappresentanza', 'COSTO'], ['57.10', 'Trasporti su vendite (corrieri)', 'COSTO'], ['87.10', 'Imposta di registro', 'COSTO'], ['10.50', 'Cassa contanti', 'ATTIVO'], ['54.60', 'Materiali di consumo', 'COSTO'], ['80.40', 'Compensi amministratori', 'COSTO'], ['81.40', 'Contributi INPS su compensi amministratori', 'COSTO'], ['27.10', 'Debiti verso amministratori (compensi netti e rimborsi spese)', 'PASSIVO'], ['74', 'Interessi passivi su mutui', 'COSTO'], ['87', 'Imposta di bollo', 'COSTO'], ['88', 'Canoni di leasing', 'COSTO'], ['89', 'Svalutazione crediti', 'COSTO'],
    // operazioni 2027 dopo il bilancio (dic 2026): sopravvenienze passive, ravvedimento, soci, garanzia prodotti, note spese e carta.
    // Solo conti in più: chi ha già un lavoro salvato se li trova aggiunti a saldo zero, nessuna scrittura cambia.
    ['85', 'Sopravvenienze passive', 'COSTO'], ['85.10', 'Sanzioni tributarie (ravvedimento operoso, indeducibili)', 'COSTO'],
    ['60.20', 'Interessi passivi su ravvedimento operoso', 'COSTO'], ['89.20', 'Accantonamento al fondo garanzia prodotti', 'COSTO'],
    ['09.40', 'Anticipi a dipendenti per trasferte', 'ATTIVO'], ['30.20', 'Riserva per versamenti dei soci in conto capitale', 'PASSIVO'],
    ['37.20', 'Debiti verso soci per finanziamenti', 'PASSIVO'], ['38.20', 'Carta di credito aziendale (debito verso la banca emittente)', 'PASSIVO'],
    ['39.50', 'Fondo garanzia prodotti', 'PASSIVO'],
    ['17.10', 'Erario c/acconti IRES', 'ATTIVO'], ['17.20', 'Erario c/acconti IRAP', 'ATTIVO'], ['29.20', 'Erario c/imposta sostitutiva TFR (17%)', 'PASSIVO'],
  ];
  // distinta (kg di ferro per pezzo, semilavorati come fantasma) e ciclo (ore per pezzo per centro; attrezzaggio fisso per lotto)
  var MATERIALI = {
    'TR-STD': {nome: 'Transenna standard', tipo: 'FERT', um: 'pz', std: 31.40, peso: 12, ferro: 8, ore: {Taglio: 0.25, Piegatura: 0.20, Saldatura: 0.40}, attrezzaggio: 3},
    'TR-ALTA': {nome: 'Transenna alta (prolunga)', tipo: 'FERT', um: 'pz', std: 36.10, peso: 15, ferro: 10, ore: {Taglio: 0.25, Piegatura: 0.20, Saldatura: 0.50}, attrezzaggio: 3, seriale: 'Z001'},
    'TR-PED': {nome: 'Transenna pedonale (base)', tipo: 'FERT', um: 'pz', std: 29.55, peso: 9, ferro: 9, ore: {Taglio: 0.25, Piegatura: 0.20, Saldatura: 0.30}, attrezzaggio: 3},
    'FERRO': {nome: 'Tubo di ferro', tipo: 'ROH', um: 'kg', std: 0.95, peso: 1},
  };
  // ferro: true = fornitore di tubolare, interpellato nelle richieste di offerta (ME41)
  var FORNITORI = {'F100': {nome: 'Acciaierie Umbre Spa', regione: 'Umbria', pagamento: '60 gg', iban: 'IT60X0542811101000000123456', ferro: true},
                   'F200': {nome: 'Gamma Steel Engineering LLC', regione: 'USA', pagamento: '30 gg', valuta: 'USD', iban: 'US-ABA 026009593 / 4417 2210'},
                   'F500': {nome: 'Siderurgica Toscana Spa', regione: 'Toscana', pagamento: '60 gg', iban: 'IT22K0306902887100000011223', ferro: true},
                   'F600': {nome: 'Ferro Lombardo Srl', regione: 'Lombardia', pagamento: '90 gg', iban: 'IT71M0503411701000000044556', ferro: true},
                   'F700': {nome: 'Acciai del Tevere Srl', regione: 'Umbria', pagamento: '30 gg', iban: 'IT05P0200803284000000077889', ferro: true},
                   'F300': {nome: 'Macchine Alfa Srl', regione: 'Emilia-Romagna', pagamento: '30 gg', iban: 'IT40S0306902480100000004567'},
                   'F400': {nome: 'Assicurazioni Omega Spa', regione: 'Toscana', pagamento: '30 gg', iban: 'IT12A0503402801000000007788'},
                   // contratto di locazione del capannone: canone trimestrale anticipato, fattura esente IVA (art. 10 n. 8 DPR 633/72)
                   'F450': {nome: 'Immobiliare Arno Srl', regione: 'Toscana', pagamento: 'anticipato', iban: 'IT48D0306902887100000033445'},
                   // spese generali di dicembre: corriere, telefono, trasferta, carburante, rappresentanza, manutenzione
                   'F460': {nome: 'Trasporti Toscani Srl (corriere V10)', regione: 'Toscana', pagamento: '30 gg', iban: 'IT17E0306902887100000055667'},
                   'F470': {nome: 'Telecomunicazioni Etruria Spa', regione: 'Toscana', pagamento: 'RID', iban: 'IT29F0503402801000000066778'},
                   'F480': {nome: 'Hotel Fiera Bologna Srl', regione: 'Emilia-Romagna', pagamento: 'carta aziendale', iban: 'IT63G0538702400000000077889'},
                   'F490': {nome: 'Carburanti Valdarno Srl', regione: 'Toscana', pagamento: 'carta carburante', iban: 'IT85H0306902887100000088990'},
                   'F495': {nome: 'Enoteca Il Ceppo Srl', regione: 'Toscana', pagamento: 'carta aziendale', iban: 'IT07I0503402801000000099001'},
                   'F498': {nome: 'Officina Meccanica Tosi Snc', regione: 'Toscana', pagamento: 'a vista', iban: 'IT52L0306902887100000010112'},
                   'F510': {nome: 'Farben Müller GmbH', regione: 'Germania (UE)', pagamento: '30 gg', iban: 'DE89370400440532013000', ue: true, partitaIva: 'DE811234567'},
                   // finanza: professionista con ritenuta d'acconto, società di leasing, fornitore di un altro Paese UE
                   'F800': {nome: 'Studio Rossi Commercialisti Associati', regione: 'Umbria', pagamento: 'a vista', iban: 'IT33B0306903010100000012345', professionista: true},
                   'F810': {nome: 'Leasing Umbria Spa', regione: 'Umbria', pagamento: 'SDD', iban: 'IT91C0538703000000000099887'},
                   'F900': {nome: 'Stahl Handel GmbH', regione: 'Germania', paese: 'DE', ue: true, partitaIvaUe: 'DE811234567', pagamento: '30 gg', iban: 'DE89370400440532013000'}};
  // azienda nuova: i tre stadi della transenna standard diventano materiali veri, con scorta e ordine propri (taglio → piega → saldatura)
  var SEMILAVORATI = {
    'SL-TAGLIO': {nome: 'Tubi tagliati (kit per una TR-STD)', tipo: 'HALB', um: 'pz', std: 14.60, peso: 8, comp: {mat: 'FERRO', q: 8}, ore: {Taglio: 0.25}, attrezzaggio: 0},
    'SL-PIEGA': {nome: 'Telaio piegato (per una TR-STD)', tipo: 'HALB', um: 'pz', std: 20.20, peso: 8, comp: {mat: 'SL-TAGLIO', q: 1}, ore: {Piegatura: 0.20}, attrezzaggio: 0}};
  var CLIENTI = {
    'C100': {nome: 'Beta Costruzioni Srl', regione: 'Umbria', canale: '10 Imprese edili', gruppo: 'Imprese', pagamento: '30 gg', fido: 60000, rischio: 'B'},
    'C200': {nome: 'Delta Noleggi Srl', regione: 'Toscana', canale: '20 Noleggio', gruppo: 'Noleggiatori', pagamento: '30 gg', fido: 30000, rischio: 'B'},
    'C300': {nome: 'Comune di Gamma', regione: 'Umbria', canale: '30 Enti pubblici', gruppo: 'Enti pubblici', pagamento: '60 gg', fido: 50000, rischio: 'A'},
    'C400': {nome: 'Edil Sigma Srl', regione: 'Lazio', canale: '10 Imprese edili', gruppo: 'Imprese', pagamento: 'acconto + 30 gg', fido: 15000, rischio: 'C'},
    'C510': {nome: 'Bau Alpen GmbH', regione: 'Austria (UE)', canale: '40 Export', gruppo: 'Estero', pagamento: '30 gg', fido: 20000, rischio: 'A', ue: true, partitaIva: 'ATU12345678'},
    'C520': {nome: 'Kraus Bau GmbH', regione: 'Germania (UE)', canale: '40 Export', gruppo: 'Estero', pagamento: '30 gg', fido: 30000, rischio: 'A', ue: true, partitaIva: 'DE298765432', regimeIva: 'art41', incoterms: 'DAP Monaco di Baviera'},
    'C530': {nome: 'Liberty Barriers Corp.', regione: 'USA', canale: '40 Export', gruppo: 'Estero', pagamento: '30 gg', fido: 30000, rischio: 'A', regimeIva: 'art8', incoterms: 'FCA Livorno (porto)'},
    'C600': {nome: 'Usato Epsilon Srl', regione: 'Toscana', canale: '50 Cessioni di beni strumentali', gruppo: 'Diversi', pagamento: '15 gg', fido: 20000, rischio: 'B'},
    'C500': {nome: 'Zeta Barriers Inc.', regione: 'USA', canale: '40 Export', gruppo: 'Estero', pagamento: '30 gg', valuta: 'USD', iban: '', fido: 50000, rischio: 'B'},
    'C700': {nome: 'Barrières Lyon SARL', regione: 'Francia', paese: 'FR', ue: true, partitaIvaUe: 'FR40303265045', canale: '40 Export', gruppo: 'Estero', pagamento: '60 gg', fido: 30000, rischio: 'B'},
  };
  // «Executive Assistant»: negozio di informatica che apre il 01/09/2026 — compra e rivende merci (HAWA), niente produzione.
  // Prezzo d'acquisto = valore a magazzino (std): l'entrata merci non crea differenze prezzo. Nomi di fantasia.
  var NEGOZIO = {
    societa: '1000 Pixel & Bit S.r.l.',
    materiali: {
      'PC-UFF': {nome: 'PC desktop da ufficio', tipo: 'HAWA', um: 'pz', std: 450, peso: 9, prezzo: 750},
      'STAMP-LAS': {nome: 'Stampante laser', tipo: 'HAWA', um: 'pz', std: 120, peso: 7, prezzo: 189},
      'MON-24': {nome: 'Monitor 24 pollici', tipo: 'HAWA', um: 'pz', std: 95, peso: 5, prezzo: 149},
      'MOUSE': {nome: 'Mouse ottico USB', tipo: 'HAWA', um: 'pz', std: 6, peso: 0.1, prezzo: 14},
      'CAVO-HDMI': {nome: 'Cavo HDMI 2 m', tipo: 'HAWA', um: 'pz', std: 3, peso: 0.1, prezzo: 9}},
    fornitori: {
      'F100': {nome: 'Distribuzione PC Italia Spa', regione: 'Lombardia', pagamento: '30 gg', iban: 'IT48D0306901600100000061001', merce: 'PC desktop'},
      'F200': {nome: 'Stampa Facile Srl', regione: 'Emilia-Romagna', pagamento: '30 gg', iban: 'IT73F0538712900000000062002', merce: 'stampanti'},
      'F300': {nome: 'Video Schermi Srl', regione: 'Veneto', pagamento: '30 gg', iban: 'IT09G0200811770000000063003', merce: 'monitor'},
      'F400': {nome: 'Accessori Digitali Srl', regione: 'Umbria', pagamento: '30 gg', iban: 'IT64H0306903020100000064004', merce: 'mouse e cavi'},
      // fornitori di servizi e di beni strumentali (non di merce): proprietario del locale, assicurazione, arredamento
      'F500': {nome: 'Immobiliare Corso Srl', regione: 'Umbria', pagamento: 'trimestre posticipato', iban: 'IT21J0538738480000000065005', merce: 'affitto del negozio'},
      'F600': {nome: 'Assicurazioni Delfino Spa', regione: 'Toscana', pagamento: 'anticipato', iban: 'IT36K0306902117100000066006', merce: 'polizza del negozio'},
      'F700': {nome: 'Arredo Negozi Srl', regione: 'Marche', pagamento: '30 gg', iban: 'IT52L0200802435000000067007', merce: 'banco, scaffali e vetrine'}},
    clienti: {
      'C100': {nome: 'Studio Commerciale Aurora', regione: 'Umbria', canale: '10 Studi professionali', gruppo: 'Professionisti', pagamento: 'fine mese', fido: 30000, rischio: 'A'},
      'C200': {nome: 'Agenzia Viaggi Girasole Srl', regione: 'Umbria', canale: '20 Piccole imprese', gruppo: 'Imprese', pagamento: 'fine mese', fido: 30000, rischio: 'B'}},
    conti: {'13': 'Magazzino merci', '40': 'Ricavi di vendita merci', '41': 'Costo del venduto (merci vendute)', '01': 'Mobili e arredi del negozio', '02': 'Fondo ammortamento mobili e arredi',
      '03': 'Macchine d’ufficio elettroniche', '04': 'Fondo ammortamento macchine d’ufficio elettroniche'}};
  // intervalli di numerazione come nei grandi ERP
  var NUMERI = {ordine: 10000000, consegna: 80000000, fattura: 90000000, contabile: 100000000, reso: 60000000, richiesta: 70000000,
    acquisto: 4500000000, materiale: 5000000000, fatturaFornitore: 5105600000, produzione: 1000000,
    compito: 100000, udc: 1000000, inventario: 0, sscc: 0, trasporto: 1000, ddt: 0,
    estratto: 0, pagamento: 0, cedolino: 0, rda: 10000000, rfq: 6000000000, seriale: 0, cespite: 0, riba: 0, factoring: 0, fatturaServizi: 0,
    cambiale: 0, assegno: 0, mutuo: 0, leasing: 0};

  function statoNuovo() {
    return {lab: 'erp', versioneErp: 1, societa: '1000 Ferro & Transenne S.r.l.', areaVendite: '1000 / 10 / 00',
      pianoDeiConti: CONTI.map(function (c) { return {codice: c[0], nome: c[1], tipo: c[2]}; }),
      registrazioni: [], prossimoIdRegistrazione: 1, numeri: JSON.parse(JSON.stringify(NUMERI)),
      materiali: JSON.parse(JSON.stringify(MATERIALI)), clienti: JSON.parse(JSON.stringify(CLIENTI)),
      giacenze: {'TR-STD': 0, 'TR-ALTA': 0, 'TR-PED': 0, 'FERRO': 0}, movimenti: [],
      condizioni: [], ordini: [], consegne: [], fatture: [], acconti: [], copa: [], partite: [], avviato: false,
      fornitori: JSON.parse(JSON.stringify(FORNITORI)), acquisti: [], fattureFornitore: [], produzione: [], mlPD: [],
      costing: {scheda: {sovrMat: 5, sovrProd: 10, tariffa: 28, lotto: 300, confermata: false}, stime: {}, rilasci: [], ml: []}};
  }
  // stati salvati prima di una nuova tappa: si completano senza perdere il lavoro
  function completa(S) {
    var n = statoNuovo();
    CONTI.forEach(function (c) { if (!S.pianoDeiConti.some(function (x) { return x.codice === c[0]; })) S.pianoDeiConti.push({codice: c[0], nome: c[1], tipo: c[2]}); });
    Object.keys(n.numeri).forEach(function (k) { if (S.numeri[k] == null) S.numeri[k] = n.numeri[k]; });
    if (!S.negozio) Object.keys(MATERIALI).forEach(function (m) {
      if (!S.materiali[m]) S.materiali[m] = JSON.parse(JSON.stringify(MATERIALI[m]));
      ['tipo', 'um', 'ferro', 'ore', 'attrezzaggio', 'peso', 'seriale'].forEach(function (k) { if (S.materiali[m][k] == null && MATERIALI[m][k] != null) S.materiali[m][k] = JSON.parse(JSON.stringify(MATERIALI[m][k])); });
      if (S.giacenze[m] == null) S.giacenze[m] = 0;
    });
    ['fornitori', 'acquisti', 'fattureFornitore', 'produzione', 'mlPD', 'costing'].forEach(function (k) { if (!S[k]) S[k] = n[k]; });
    // partner aggiunti dopo (estero): si inseriscono senza toccare quelli già usati
    if (!S.negozio) { ['F510'].forEach(function (k) { if (S.fornitori && !S.fornitori[k] && FORNITORI[k]) S.fornitori[k] = JSON.parse(JSON.stringify(FORNITORI[k])); });
      ['C510', 'C520', 'C530'].forEach(function (k) { if (S.clienti && !S.clienti[k] && CLIENTI[k]) S.clienti[k] = JSON.parse(JSON.stringify(CLIENTI[k])); }); }
    if (!S.seriali) { S.seriali = {}; Object.keys(S.materiali).filter(function (m) { return S.materiali[m].seriale; }).forEach(function (m) {   // numeri di serie attivati su uno stato esistente
      S.seriali[m] = {}; Object.keys((S.lotti || {})[m] || {}).forEach(function (l) { for (var i = 0; i < Math.round(S.lotti[m][l].qta); i++) { var sn = 'SN' + String(++S.numeri.seriale).padStart(6, '0'); S.seriali[m][sn] = {stato: 'magazzino', lotto: l, cliente: '', storia: [{data: S.avviato || '', tipo: '561', rif: 'seriali attivati su uno stato esistente'}]}; } }); }); }
    if (!S.lotti) { S.lotti = {}; Object.keys(S.giacenze).forEach(function (m) { if (S.giacenze[m] > 1e-9) S.lotti[m] = {APERTURA: {qta: S.giacenze[m], data: S.avviato || '', tipo: '561', rif: 'lotti attivati su uno stato esistente', fornitore: '', colata: ''}}; }); }
    if (!S.negozio) Object.keys(n.clienti).forEach(function (k) { if (!S.clienti[k]) S.clienti[k] = n.clienti[k]; else if (S.clienti[k].fido == null) { S.clienti[k].fido = n.clienti[k].fido; S.clienti[k].rischio = n.clienti[k].rischio; } });
    if (!S.negozio) Object.keys(n.fornitori).forEach(function (k) { if (!S.fornitori[k]) S.fornitori[k] = n.fornitori[k]; else { if (!S.fornitori[k].iban) S.fornitori[k].iban = n.fornitori[k].iban; if (n.fornitori[k].ferro && S.fornitori[k].ferro == null) S.fornitori[k].ferro = true; } });
    return S;
  }

  // Il quiz fotografa solo documenti realmente salvati. Le vecchie scritture
  // diventano la base iniziale, non una raffica di domande retroattive.
  function chiaveRagioneria(r) {
    return JSON.stringify([r.id, r.numero, r.data, r.tipo, r.descrizione,
      (r.righe || []).map(function (x) { return [x.conto, x.dareAvere, x.importo, x.partner || '']; })]);
  }
  function baseRagioneria(S) {
    if (!S.msaRagioneria || S.msaRagioneria.versione !== 1)
      S.msaRagioneria = {versione: 1, visti: (S.registrazioni || []).map(chiaveRagioneria), coda: [], esiti: []};
    return S.msaRagioneria;
  }

  function crea(chiave) {
    var S = null;
    try { S = JSON.parse(localStorage.getItem(chiave) || 'null'); } catch (e) { S = null; }
    if (!S || S.lab !== 'erp') {
      // niente stato valido nel browser: prima di ripartire da zero si prova con il lavoro salvato sul server
      var srv = null;
      try { srv = window.MSA_SYNC && window.MSA_SYNC.stato ? JSON.parse(window.MSA_SYNC.stato) : null; } catch (e) { srv = null; }
      if (srv && srv.lab === 'erp') { S = srv; completa(S); } else S = statoNuovo();
    } else completa(S);
    baseRagioneria(S);
    // Le classi magazzinieri non devono produrre quiz di partita doppia,
    // nemmeno quando riprendono un archivio avviato in una versione vecchia.
    // Non cancelliamo documenti, scritture, esiti o tentativi storici.
    var corso = new URLSearchParams(location.search).get('esercizio_guida');
    var slot = ((window.LAB_PAGINA || {}).slot || '');
    var soloMagazzino = corso === 'magazziniere-5' || corso === 'firenze-30' || corso === 'dicembre-magazzino' || corso === 'dicembre-magazzino-30' || corso === 'coo-operativo' || /^erp-ft-doc-dic-/.test(slot) ||
      slot === 'erp-ft-doc-pistoia' || slot === 'erp-ft-doc-firenze';
    if (soloMagazzino) S.quizContabile = false;
    var N = {
      get S() { return S; },
      // Conti di dettaglio distinti: 10 resta il conto operativo storico, NON
      // un totale gerarchico. L'aggregato si calcola senza duplicare saldi.
      contiBancari: function () { return S.pianoDeiConti.filter(function (c) { return c.tipo === 'ATTIVO' && ['10', '10.02'].indexOf(c.codice) >= 0; }); },
      contoBancario: function (codice) { var c = String(codice == null || codice === '' ? '10' : codice).trim(); if (!N.contiBancari().some(function (x) { return x.codice === c; })) throw Error('Scegli un conto bancario valido (10 o 10.02).'); return c; },
      saldoBanche: function () { return r2(N.contiBancari().reduce(function (t, c) { return t + N.saldo(c.codice); }, 0)); },
      salva: function () {
        var prima = JSON.parse(JSON.stringify(baseRagioneria(S))), q = S.msaRagioneria;
        var visti = new Set(q.visti), aggiunti = 0;
        (S.registrazioni || []).forEach(function (r) {
          var k = chiaveRagioneria(r);
          if (!visti.has(k)) {
            visti.add(k); q.visti.push(k);
            if (r.quiz === false) return;   // solo documenti salvati prima con quiz:false; epilogo, chiusura e riapertura ora si ricostruiscono come le altre
            if (S.quizContabile === false || soloMagazzino) return;   // percorso logistico: le scritture restano nel giornale, senza domanda bloccante
            q.coda.push({chiave: k, documento: JSON.parse(JSON.stringify(r)), risposte: [], tentativi: 0});
            aggiunti++;
          }
        });
        try { localStorage.setItem(chiave, JSON.stringify(S)); }
        catch (e) { S.msaRagioneria = prima; throw Error('Memoria del browser piena.'); }
        if (aggiunti) window.dispatchEvent(new CustomEvent('msa:registrazioni-salvate'));
      },
      azzera: function () { S = statoNuovo(); baseRagioneria(S); try { localStorage.setItem('msa-azzera-' + ((window.MSA_SYNC || {}).versione || ''), '1'); } catch (e) { /* ok */ } N.salva(); return S; },
      fornitore: function (f) { var x = S.fornitori[f]; if (!x) throw Error('Fornitore ' + f + ' inesistente.'); return x; },
      numero: function (tipo) { return String(++S.numeri[tipo]); },
      data: function (d) { L.dataOk(d); if (!S.avviato) throw Error('Prima avvia il sistema (Dati di base → Avvia).'); if (d < S.avviato) throw Error('Data anteriore all\'avvio del sistema (' + L.fd(S.avviato) + ').'); if ((S.monthlyClosings || {})[String(d).slice(0,7)]) throw Error('Il mese ' + String(d).slice(0,7) + ' è chiuso. Riapri prima dal cockpit di chiusura mensile.'); return d; },
      cliente: function (c) { var x = S.clienti[c]; if (!x) throw Error('Cliente ' + c + ' inesistente.'); return x; },
      materiale: function (m) { var x = S.materiali[m]; if (!x) throw Error('Materiale ' + m + ' inesistente.'); return x; },
      // registrazione contabile (FB03): righe Dare/Avere, quadratura obbligatoria
      validaPost: function (reg) {
        if ((S.monthlyClosings || {})[String(reg.data || '').slice(0,7)]) throw Error('Registrazione bloccata: il mese è chiuso. Riaprilo nel cockpit mensile.');
        var d = 0, a = 0;
        var righe = reg.righe.filter(function (x) { return Math.abs(x.importo) >= 0.005; }).map(function (x) {
          var imp = r2(x.importo), segno = x.dareAvere;
          if (imp < 0) { imp = -imp; segno = segno === 'DARE' ? 'AVERE' : 'DARE'; }
          if (segno === 'DARE') d += imp; else a += imp;
          var y = {conto: x.conto, dareAvere: segno, importo: imp, partner: x.partner || '', testo: x.testo || ''};
          if (x.pareggio) y.pareggio = x.pareggio; if (x.valuta) { y.valuta = x.valuta; y.importoValuta = x.importoValuta; } if (x.scadenza) y.scadenza = x.scadenza; if (x.cdc) y.cdc = x.cdc;
          return y;
        });
        if (!righe.length) return null;
        if (Math.abs(r2(d) - r2(a)) > 0.001) throw Error('Documento non quadrato: Dare ' + L.eur(d) + ' ≠ Avere ' + L.eur(a));
        var anno = String(reg.data || '').slice(0, 4);   // esercizio chiuso: niente più scritture con data in quell'anno
        if (S.chiusure && S.chiusure[anno] && !reg.chiusura) throw Error('L\'esercizio ' + anno + ' è chiuso (chiusura del ' + L.fd(S.chiusure[anno].data) + '): non si registra più con data ' + L.fd(reg.data) + '.');
        // Una liquidazione già registrata non può restare valida se si inserisce dopo una fattura
        // con IVA riferita allo stesso periodo: blocco preventivo, prima di assegnare numeri o mutare il giornale.
        if (!reg.chiusura && reg.tipo !== 'LIQUIDAZIONE_IVA' && reg.tipo !== 'F24_IVA') {
          var toccaIva = righe.some(function (x) { return x.conto === '14' || x.conto === '21'; });
          var liq = S.chiusura && S.chiusura.iva || [];
          if (toccaIva && liq.some(function (x) { return x.dal <= reg.data && x.al >= reg.data; }))
            throw Error('Registrazione IVA bloccata: il periodo ' + reg.data.slice(0,7) + ' è già stato liquidato. Per correggere, storna la liquidazione e rifai in ordine liquidazione e versamento prima di registrare altri documenti IVA.');
        }
        // Dopo la determinazione delle imposte non si possono aggiungere costi/ricavi dell'anno:
        // altrimenti la chiusura userebbe imposte calcolate su una base ormai superata.
        if (!reg.chiusura && reg.tipo !== 'IMPOSTE' && S.chiusura && (S.chiusura.imposte || []).some(function (x) { return String(x.anno) === anno; })) {
          var toccaEconomici = righe.some(function (x) {
            var pc = S.pianoDeiConti.find(function (c) { return c.codice === x.conto; });
            return pc && (pc.tipo === 'COSTO' || pc.tipo === 'RICAVO');
          });
          if (toccaEconomici) throw Error('Registrazione bloccata: le imposte ' + anno + ' sono già state determinate. Storna prima la registrazione delle imposte, aggiorna le scritture e ricalcola IRES e IRAP.');
        }
        // esercizio chiuso: niente più scritture con data in quell'anno
        if (S.chiusure && S.chiusure[anno] && !reg.chiusura) throw Error('L\'esercizio ' + anno + ' è chiuso (chiusura del ' + L.fd(S.chiusure[anno].data) + '): non si registra più con data ' + L.fd(reg.data) + '.');
        return righe;
      },
      post: function (reg) {
        var righe = N.validaPost(reg);
        if (!righe) return null;
        var r = {id: S.prossimoIdRegistrazione++, numero: N.numero('contabile'), data: reg.data, tipo: reg.tipo, descrizione: reg.descrizione, righe: righe, rif: reg.rif || ''};
        if (reg.quiz === false) r.quiz = false; if (reg.chiusura) r.chiusura = reg.chiusura;
        S.registrazioni.push(r);
        return r;
      },
      // movimento di magazzino, con la gestione dei lotti: in entrata nasce (o si ricarica) un lotto, in uscita si consumano i lotti FIFO
      // (o quelli indicati in opz.lotti, per esempio negli storni). Restituisce il movimento, con i lotti toccati.
      pressoTerzi: function (mat, forn) { var st = ((S.contoLavoro || {}).stock) || {}; return r2(Object.keys(st).filter(function (f) { return !forn || f === forn; }).reduce(function (t, f) { return t + ((st[f] || {})[mat] || 0); }, 0)); },
      movimento: function (mat, qta, data, tipo, rif, opz) {
        if ((S.monthlyClosings || {})[String(data || '').slice(0,7)]) throw Error('Movimento MM bloccato: il mese è chiuso. Riaprilo nel cockpit mensile.');
        opz = opz || {};
        if ((S.giacenze[mat] || 0) + qta < -1e-9) throw Error('Giacenza insufficiente di ' + mat + ': disponibili ' + L.n0(S.giacenze[mat]) + ' pz.');
        // conto lavoro: la merce presso il terzista è nostra e valorizzata (resta nella giacenza), ma si consuma solo con il 543
        var terzi = N.pressoTerzi ? N.pressoTerzi(mat) : 0;
        if (qta < 0 && tipo !== '543' && terzi > 1e-9 && (S.giacenze[mat] || 0) - terzi + qta < -1e-9) throw Error('Giacenza insufficiente di ' + mat + ' nello stabilimento: ' + L.n0(r2((S.giacenze[mat] || 0) - terzi)) + ' disponibili, ' + L.n0(terzi) + ' sono presso il terzista in conto lavoro e non si prelevano da qui.');
        // secondo stabilimento: la merce a Firenze (1100) o in transito non si preleva dallo stabilimento 1000 (con il W100 attivo lo garantiscono le ubicazioni)
        var altrove = window.STB4 && !(window.WM4 && window.WM4.attivo(data)) ? window.STB4.altrove(mat) : 0;
        if (qta < 0 && !opz.stabilimento && altrove > 1e-9 && (S.giacenze[mat] || 0) - terzi - altrove + qta < -1e-9) throw Error('Giacenza insufficiente di ' + mat + ' nello stabilimento 1000: ' + L.n0(r2((S.giacenze[mat] || 0) - terzi - altrove)) + ' disponibili, ' + L.n0(altrove) + ' sono nello stabilimento 1100 di Firenze o in transito.');
        // I lotti di controllo operativi sono patrimonio IM, non scorta liberamente consumabile.
        // Il vincolo segue la quantità bloccata per lotto, anche nei consumi che non passano dal picking SD.
        var riservaQM={},totQM=0;
        var resoSQ=null;
        if(opz.sq){
          resoSQ=(S.resiFornitore||[]).find(a=>a.sq===opz.sq&&a.riferimento===rif&&a.stato==='ddt'&&a.movimento===tipo&&a.materiale===mat&&a.qta===-qta);
          var qsSQ=((S.wm||{}).quant||[]).filter(q=>q.sq===opz.sq&&q.qmInEsame&&q.rif===rif&&q.mat===mat&&q.ubic==='GI-ZONE'&&q.lotto===resoSQ?.lotto&&q.qta>0);
          if(!resoSQ||!['122','161'].includes(tipo)||Math.abs(qsSQ.reduce((z,q)=>z+q.qta,0)+qta)>1e-9)throw Error('Uscita Supplier Quality non autorizzata.');
        }
        if(qta<0){
          ((S.wm||{}).quant||[]).filter(q=>q.mat===mat&&q.qmInEsame&&q.qta>0).forEach(q=>{
            var n=q.qta;if(resoSQ&&q.sq===opz.sq&&q.ubic==='GI-ZONE'&&q.rif===rif&&q.lotto===resoSQ.lotto)n=0;if(tipo==='555'&&opz.qm&&opz.qm.id===q.qm&&opz.qm.udc===q.udc&&opz.qm.lotto===q.lotto)n=r2(Math.max(0,n+qta));
            riservaQM[q.lotto]=r2((riservaQM[q.lotto]||0)+n);totQM=r2(totQM+n);
          });
          if((S.giacenze[mat]||0)+qta+1e-9<totQM)throw Error('Quantità riservata al controllo qualità QM: non consumabile.');
          if(resoSQ&&((((S.lotti||{})[mat]||{})[resoSQ.lotto]?.qta||0)+qta+1e-9<(riservaQM[resoSQ.lotto]||0)))throw Error('Lotto IM del reso Supplier Quality non disponibile.');
          if(opz.qm&&tipo==='555'&&(!((S.lotti||{})[mat]||{})[opz.qm.lotto]||((S.lotti||{})[mat]||{})[opz.qm.lotto].qta+qta+1e-9<(riservaQM[opz.qm.lotto]||0)))throw Error('Lotto IM della rottamazione QM non disponibile.');
        }
        // FEFO and recall apply to productive/distribution issues, not documented
        // scrap, supplier returns or reversals. Validate a complete lot plan before IM changes.
        var tr=window.QM4, trStrict=false, trLotti=null;
        if(qta<0&&tr?.trBlocked&&['601','261','543','641','351','541'].includes(tipo)){
          var h=tr.trHoldSet(),ls=((S.lotti||{})[mat]||{});
          trStrict=tr.trFefo(mat)||[...h.values()].some(x=>x.mat===mat);
          if(trStrict){
            var richiesto=-qta,plan=[],used={};
            var add=(l,q)=>{var d=Math.min(q,richiesto,Math.max(0,(ls[l]?.qta||0)-(riservaQM[l]||0)-(used[l]||0)));
              if(d>1e-9){plan.push({lotto:l,qta:r2(d)});used[l]=r2((used[l]||0)+d);richiesto=r2(richiesto-d);}
              return d;};
            var exp=opz.lotti||[];
            if(exp.length){exp.forEach(x=>{
              if(ls[x.lotto]?.data>data||tr.trBlocked(mat,x.lotto,data,h)||!Number.isFinite(x.qta)||x.qta<=0||Math.abs(add(x.lotto,x.qta)-x.qta)>1e-9)
                throw Error('Tracciabilità: lotto '+x.lotto+' non utilizzabile o quantità non disponibile.');
            });}
            else Object.keys(ls).filter(l=>ls[l].data<=data&&!tr.trBlocked(mat,l,data,h)).sort((a,b)=>tr.trCompare(mat,a,b)||ls[a].data.localeCompare(ls[b].data)||a.localeCompare(b)).forEach(l=>add(l,richiesto));
            if(richiesto>1e-9)throw Error('Tracciabilità: quantità insufficiente in lotti utilizzabili (FEFO / richiamo).');
            trLotti=plan;
          }
        }
        S.giacenze[mat] = r2((S.giacenze[mat] || 0) + qta);
        var lm = (S.lotti = S.lotti || {})[mat] = S.lotti[mat] || {}, tocc = [];
        var carica = function (l, q) { if (!lm[l]) lm[l] = {qta: 0, data: data, tipo: tipo, rif: rif || '', fornitore: opz.fornitore || '', colata: opz.colata || ''}; lm[l].qta = r2(lm[l].qta + q); tocc.push({lotto: l, qta: r2(q)}); };
        if (qta > 0) {
          if (opz.lotti && opz.lotti.length) { var resto = qta; opz.lotti.forEach(function (x) { var q = Math.min(x.qta, resto); if (q > 1e-9) { carica(x.lotto, q); resto = r2(resto - q); } }); if (resto > 1e-9) carica(opz.lotti[0].lotto, resto); }
          else {
            var tipoMat = (S.materiali[mat] || {}).tipo, l = opz.lotto;
            if (!l) l = tipo === '561' ? 'APERTURA' : tipo === '101' && tipoMat === 'ROH' ? 'C' + String(data).replace(/-/g, '').slice(2) + '-' + (Object.keys(lm).length + 1) : tipo === '101' ? 'L' + rif : tipo === '651' ? 'RESO-' + rif : tipo === '712' ? 'INV-' + String(data).replace(/-/g, '') : 'RIENTRO-' + (rif || data);
            carica(String(l).trim().toUpperCase(), qta);
          }
        } else if (qta < 0) {
          var serve = -qta, prendi = function (l, q) { var d = Math.min(q, lm[l] ? Math.max(0,r2(lm[l].qta-(riservaQM[l]||0))) : 0); if (d > 1e-9) { lm[l].qta = r2(lm[l].qta - d); tocc.push({lotto: l, qta: r2(d)}); serve = r2(serve - d); } };
          (trLotti || opz.lotti || []).forEach(function (x) { prendi(x.lotto, Math.min(x.qta, serve)); });
          Object.keys(lm).filter(function (l) { return lm[l].qta > 1e-9; }).sort(function (a, b) { return lm[a].data < lm[b].data ? -1 : lm[a].data > lm[b].data ? 1 : a < b ? -1 : 1; }).forEach(function (l) { if (serve > 1e-9) prendi(l, serve); });
          if (serve > 1e-9) tocc.push({lotto: 'SENZA LOTTO', qta: r2(serve)});
        }
        var mv = {data: data, mat: mat, qta: qta, tipo: tipo, rif: rif, lotti: tocc};
        if ((S.materiali[mat] || {}).seriale) { mv.seriali = N.seriali(mat, qta, data, tipo, rif, tocc, opz); mv.serialiLotto = Object.fromEntries(mv.seriali.map(sn=>[sn,S.seriali[mat][sn].lotto])); }
        S.movimenti.push(mv); return mv;
      },
      // numeri di serie (profilo Z001, IQ03): un numero per pezzo, nasce all'entrata e segue il pezzo fino al cliente.
      // In uscita si prendono i numeri dei lotti consumati, dal più vecchio; negli storni e nei resi tornano in magazzino gli stessi numeri.
      seriali: function (mat, qta, data, tipo, rif, tocc, opz) {
        var sm = (S.seriali = S.seriali || {})[mat] = S.seriali[mat] || {}, presi = [];
        var ordine = (S.ordini || []).find(function (o) { return o.numero === rif; }) || {};
        var STATO = {'601': 'cliente', '261': 'consumato', '102': 'annullato', '711': 'perso'};
        tocc.forEach(function (t) {
          var n = Math.round(t.qta);
          if (qta > 0) {
            var torna = (opz.seriali || []).filter(function (sn) { return sm[sn] && sm[sn].stato !== 'magazzino'; });
            if (!torna.length && (tipo === '602' || tipo === '651' || tipo === '262' || tipo === '712'))
              torna = Object.keys(sm).filter(function (sn) { var x = sm[sn], u = x.storia[x.storia.length - 1];
                return x.stato !== 'magazzino' && (tipo === '602' ? u.rif === rif && x.stato === 'cliente' : tipo === '651' ? x.stato === 'cliente' && x.cliente === ordine.cliente : tipo === '712' ? x.stato === 'perso' : u.rif === rif); }).reverse();
            torna = torna.filter(function (sn) { return presi.indexOf(sn) < 0; }).slice(0, n);
            torna.forEach(function (sn) { sm[sn].stato = 'magazzino'; sm[sn].lotto = t.lotto; sm[sn].storia.push({data: data, tipo: tipo, rif: rif || ''}); presi.push(sn); });
            for (var i = torna.length; i < n; i++) { var sn = 'SN' + String(++S.numeri.seriale).padStart(6, '0'); sm[sn] = {stato: 'magazzino', lotto: t.lotto, cliente: '', storia: [{data: data, tipo: tipo, rif: rif || ''}]}; presi.push(sn); }
          } else {
            var disp = Object.keys(sm).filter(function (sn) { return sm[sn].stato === 'magazzino' && (sm[sn].lotto === t.lotto || t.lotto === 'SENZA LOTTO') && presi.indexOf(sn) < 0; }).sort();
            if (tipo === '102') disp.reverse();
            disp.slice(0, n).forEach(function (sn) { var x = sm[sn]; x.stato = STATO[tipo] || 'uscito'; x.cliente = tipo === '601' ? (ordine.cliente || '') : x.cliente; x.storia.push({data: data, tipo: tipo, rif: rif || ''}); presi.push(sn); });
          }
        });
        return presi;
      },
      saldo: function (conto, partner, allaData) {
        return r2(S.registrazioni.reduce(function (t, r) { if (allaData && r.data > allaData) return t; return t + r.righe.filter(function (x) { return x.conto === conto && (!partner || x.partner === partner); })
          .reduce(function (u, x) { return u + (x.dareAvere === 'DARE' ? x.importo : -x.importo); }, 0); }, 0));
      },
      // conto di magazzino del materiale: materie prime 12, semilavorati 07, prodotti finiti 13 (nel negozio: merci HAWA, sempre 13 «Magazzino merci»)
      contoMag: function (mat) { var t = (S.materiali[mat] || {}).tipo; return t === 'ROH' ? '12' : t === 'HALB' ? '07' : '13'; },
      // versamento del capitale sottoscritto alla costituzione: D 10 Banca / A 08 Crediti verso soci
      versaCapitale: function (i) {
        if (!S.costituzione) throw Error('Il versamento dei soci vale per l\'azienda nuova (avvio «Costituzione»).');
        var data = N.data(i.data), dovuto = N.saldo('08'), imp = i.importo == null || i.importo === '' ? dovuto : L.num(i.importo, 'Importo versato', 0.01);
        if (dovuto <= 0.004) throw Error('Il capitale sottoscritto è già tutto versato.');
        if (imp > dovuto + 0.005) throw Error('I soci devono ancora versare ' + L.eur(dovuto) + ' €: non si versa di più.');
        var r = N.post({data: data, tipo: 'VERSAMENTO_SOCI', rif: String(i.rif || 'VERSAMENTO CAPITALE').trim(), descrizione: 'Versamento dei soci sul conto corrente della società: ' + L.eur(imp) + ' € del capitale sottoscritto',
          righe: [{conto: '10', dareAvere: 'DARE', importo: imp}, {conto: '08', dareAvere: 'AVERE', importo: imp}]});
        N.salva(); return r;
      },
      // avvio: saldi di apertura (banca e magazzino prodotti finiti a costo standard)
      // oppure «costituzione»: azienda nuova senza scorte, capitale sottoscritto dai soci, produzione a tre stadi con semilavorati
      avvia: function (i) {
        if (S.avviato) throw Error('Sistema già avviato il ' + L.fd(S.avviato) + '. Per ripartire usa «Azzera».');
        var data = L.dataOk(i.data);
        // Nuovi esercizi: un solo ordine della transenna, tre operazioni senza scorte intermedie.
        // Non si modifica alcuna azienda salvata: vale solo per la costituzione e per il percorso logistico.
        var modelloFasi = function () {
          Object.keys(SEMILAVORATI).forEach(function (m) { S.materiali[m] = JSON.parse(JSON.stringify(SEMILAVORATI[m])); S.giacenze[m] = 0; });
          delete S.materiali['SL-PIEGA']; delete S.giacenze['SL-PIEGA'];
          S.produzioneModello = 'wip-fasi-v1';
          var tr = S.materiali['TR-STD']; tr.comp = {mat: 'FERRO', q: 8};
          tr.ore = {Taglio: 0.25, Piegatura: 0.20, Saldatura: 0.40}; tr.attrezzaggio = 0;
          tr.fasi = ['Taglio', 'Piegatura', 'Saldatura'];
        };
        if (i.modo === 'logistica') {
          // Percorso logistico (corsi di magazzino): azienda già avviata con prodotti finiti a scaffale, produzione a tre fasi.
          // Ricostruzione delle scritture come sempre (ragioneria di magazzino); con quiz «no» la classe solo operativa non la vede.
          S.avviato = data; S.percorso = 'logistica'; if (i.quiz === 'no' || soloMagazzino) S.quizContabile = false;
          modelloFasi();
          if (window.S4 && window.S4.dopoAvvio) window.S4.dopoAvvio.forEach(function (f) { f(N, i); });
          var scorte = {'TR-STD': 200, 'TR-ALTA': 200, 'TR-PED': 300}, valore = 0;
          Object.keys(scorte).forEach(function (m) { N.movimento(m, scorte[m], data, '561', 'APERTURA'); valore += scorte[m] * S.materiali[m].std; });
          valore = Math.round(valore * 100) / 100;
          var ra = N.post({data: data, tipo: 'APERTURA', descrizione: 'Saldi di apertura del percorso logistico: banca e prodotti finiti a scaffale (561)',
            righe: [{conto: '10', dareAvere: 'DARE', importo: 50000}, {conto: '13', dareAvere: 'DARE', importo: valore}, {conto: '30', dareAvere: 'AVERE', importo: 50000 + valore}]});
          N.salva(); return ra;
        }
        if (i.modo === 'negozio') {
          // Executive Assistant: società nuova che compra e rivende (niente produzione), un dipendente, quattro fornitori e due clienti
          var capN = L.num(i.capitale == null || i.capitale === '' ? 30000 : i.capitale, 'Capitale sociale', 1);
          S.negozio = true; S.societa = NEGOZIO.societa;
          S.materiali = JSON.parse(JSON.stringify(NEGOZIO.materiali)); S.giacenze = {}; Object.keys(S.materiali).forEach(function (m) { S.giacenze[m] = 0; });
          S.fornitori = JSON.parse(JSON.stringify(NEGOZIO.fornitori)); S.clienti = JSON.parse(JSON.stringify(NEGOZIO.clienti));
          S.pianoDeiConti.forEach(function (c) { if (NEGOZIO.conti[c.codice]) c.nome = NEGOZIO.conti[c.codice]; });
          S.avviato = data; S.costituzione = {data: data, capitale: capN};
          var rn = N.post({data: data, tipo: 'COSTITUZIONE', rif: 'COSTITUZIONE', descrizione: 'Costituzione di ' + S.societa + ': i soci sottoscrivono il capitale sociale di ' + L.eur(capN) + ' €',
            righe: [{conto: '08', dareAvere: 'DARE', importo: capN, testo: 'capitale sottoscritto e non ancora versato'}, {conto: '30', dareAvere: 'AVERE', importo: capN, testo: 'capitale sociale'}]});
          if (window.S4 && window.S4.dopoAvvio) window.S4.dopoAvvio.forEach(function (f) { f(N, i); });
          N.salva(); return rn;
        }
        if (i.modo === 'pianificazione') {
          // «Pianificazione e forecast 2027»: l'allievo è il controller. La società esiste dal 02/01/2027; la contabilità generale
          // (fatture, paghe, ammortamenti) la tiene l'amministrazione: a ogni fine mese «Chiudi il mese» registra i costi del mese
          // con il loro centro di costo. Niente quiz di ragioneria: il controller legge i consuntivi, non li registra.
          if (data !== PIANIFICAZIONE.avvio) throw Error('Questa esercitazione parte il ' + L.fd(PIANIFICAZIONE.avvio) + ': lascia la data proposta.');
          S.avviato = data; S.corsoPianificazione = true; S.quizContabile = false; S.pianificazione = {chiusi: 0};
          S.costituzione = {data: data, capitale: 80000};
          var rp = N.post({data: data, tipo: 'APERTURA', rif: 'APERTURA', descrizione: 'Saldi di apertura della Ferro & Transenne 2027: capitale versato in banca',
            righe: [{conto: '10', dareAvere: 'DARE', importo: 80000}, {conto: '30', dareAvere: 'AVERE', importo: 80000}]});
          if (window.S4 && window.S4.dopoAvvio) window.S4.dopoAvvio.forEach(function (f) { f(N, i); });
          N.salva(); return rp;
        }
        if (i.modo === 'costituzione') {
          var cap = L.num(i.capitale == null || i.capitale === '' ? 80000 : i.capitale, 'Capitale sociale', 1);
          S.avviato = data; S.costituzione = {data: data, capitale: cap};
          // «Dicembre in magazzino»: stessa azienda, ma l'allievo non ricostruisce le scritture (restano nel giornale per il docente)
          if (i.quiz === 'no') { S.quizContabile = false; S.corsoMagazzino = 'dicembre-magazzino'; }
          modelloFasi();
          var rc = N.post({data: data, tipo: 'COSTITUZIONE', rif: 'COSTITUZIONE', descrizione: 'Costituzione di ' + S.societa + ': i soci sottoscrivono il capitale sociale di ' + L.eur(cap) + ' €',
            righe: [{conto: '08', dareAvere: 'DARE', importo: cap, testo: 'capitale sottoscritto e non ancora versato'}, {conto: '30', dareAvere: 'AVERE', importo: cap, testo: 'capitale sociale'}]});
          if (window.S4 && window.S4.dopoAvvio) window.S4.dopoAvvio.forEach(function (f) { f(N, i); });
          N.salva(); return rc;
        }
        var stock = {'TR-STD': 500, 'TR-ALTA': 200, 'TR-PED': 300};
        S.avviato = data;
        var val = 0;
        Object.keys(stock).forEach(function (m) { N.movimento(m, stock[m], data, '561', 'APERTURA'); val += stock[m] * S.materiali[m].std; });
        var r = N.post({data: data, tipo: 'APERTURA', descrizione: 'Saldi di apertura: banca e magazzino prodotti finiti (561)',
          righe: [{conto: '10', dareAvere: 'DARE', importo: 50000}, {conto: '13', dareAvere: 'DARE', importo: val}, {conto: '30', dareAvere: 'AVERE', importo: 50000 + val}]});
        if (window.S4 && window.S4.dopoAvvio) window.S4.dopoAvvio.forEach(function (f) { f(N, i); });
        N.salva(); return r;
      },
    };
    window.MSA_STATO_CORRENTE = function () { return S; };
    window.MSA_SALVA_STATO_CORRENTE = function () { N.salva(); };
    return N;
  }
  // «Pianificazione e forecast 2027»: costi effettivi mese per mese (gennaio–settembre), importi al netto di IVA.
  // Energia 4200 cara nel primo semestre (+20% nel 1° trimestre, +10% nel 2°), straordinari in Saldatura da aprile,
  // un addetto del Taglio a part-time da luglio. Tutto il resto come da budget.
  var PIANIFICAZIONE = (function () {
    var energia = [480, 420, 360, 220, 165, 165, 200, 100, 200];
    var mesi = [];
    for (var k = 0; k < 9; k++) mesi.push([
      ['4100', '80', 2500], ['4200', '86', 1000], ['4200', '50', 241.67], ['4200', '54', energia[k]],
      ['4210', '80', k < 6 ? 3000 : 2800], ['4220', '80', 3000], ['4230', '80', k < 3 ? 3000 : 3300],
      ['4300', '80', 3333.33], ['4300', '83', 100]]);
    return {avvio: '2027-01-02', anno: 2027, mesi: mesi,
      contropartita: {'80': '27', '54': '20', '86': '20', '83': '20', '50': '02'},
      testo: {'80': 'retribuzioni del mese', '54': 'energia e manutenzioni', '86': 'fitto del capannone (competenza)', '83': 'assicurazione (competenza)', '50': 'ammortamenti del mese'}};
  })();
  var NOMI_MESE = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  // Chiusura contabile del mese (la fa l'amministrazione): registra i costi del mese successivo all'ultimo chiuso, con il centro su ogni riga
  function chiudiMesePianificazione(N) {
    var S = N.S, P = PIANIFICAZIONE;
    if (!S.corsoPianificazione) throw Error('La chiusura del mese esiste solo nell’esercitazione «Pianificazione e forecast 2027».');
    var k = (S.pianificazione || {}).chiusi || 0;
    if (k >= P.mesi.length) throw Error('Settembre è già chiuso: l’esercitazione si ferma al forecast 9+3.');
    var data = P.anno + '-' + String(k + 1).padStart(2, '0') + '-' + String(new Date(Date.UTC(P.anno, k + 1, 0)).getUTCDate()).padStart(2, '0');
    var dare = {}, righe = [];
    P.mesi[k].forEach(function (x) {
      righe.push({conto: x[1], dareAvere: 'DARE', importo: x[2], cdc: x[0], testo: P.testo[x[1]] + ' · centro ' + x[0]});
      var c = P.contropartita[x[1]]; dare[c] = Math.round(((dare[c] || 0) + x[2]) * 100) / 100;
    });
    Object.keys(dare).sort().forEach(function (c) { righe.push({conto: c, dareAvere: 'AVERE', importo: dare[c]}); });
    var r = N.post({data: data, tipo: 'COSTI_MESE', rif: 'CHIUSURA ' + NOMI_MESE[k].toUpperCase(), quiz: false,
      descrizione: 'Chiusura contabile di ' + NOMI_MESE[k] + ' ' + P.anno + ': retribuzioni, energia, fitto, assicurazione e ammortamenti con il centro di costo', righe: righe});
    S.pianificazione = {chiusi: k + 1}; N.salva();
    return r;
  }
  window.S4 = window.S4 || {};
  window.S4.PIANIFICAZIONE = PIANIFICAZIONE;
  window.S4.chiudiMesePianificazione = chiudiMesePianificazione;
  window.S4.NOMI_MESE = NOMI_MESE;
  window.S4.dopoAvvio = window.S4.dopoAvvio || [];
  window.S4.crea = crea;
  window.S4.statoNuovo = statoNuovo;
  window.S4.NEGOZIO = NEGOZIO;
})();
