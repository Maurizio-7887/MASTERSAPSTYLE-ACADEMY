/* GENERATO da tests/genera-varianti-attesi.js: non modificare a mano. Le prove senza le soluzioni, che stanno solo sul server. */
window.VAR_PROVE=[
 {
  "n": 57,
  "gruppo": "casi",
  "prova": true,
  "titolo": "Prova · Due professionisti, profili diversi",
  "codice": "v57",
  "cliente": "Ferro & Transenne · documenti DID",
  "icona": "📝",
  "livello": "PROVA IN AUTONOMIA",
  "briefing": "Riconosci le due fatture, registra e paga, poi versa le ritenute dovute.",
  "partenza": [
   [
    "F-EX57A",
    "Grafico ordinario gestione separata, compenso 1.500, rivalsa facoltativa 4% esposta, IVA ordinaria."
   ],
   [
    "F-EX57B",
    "Grafica RF19 forfettaria 900, bollo 2 riaddebitato; nessuna cassa."
   ]
  ],
  "apertura": 50000,
  "aperturaRighe": [
   [
    "10",
    "DARE",
    50000,
    "Disponibilità iniziale"
   ],
   [
    "30",
    "AVERE",
    50000,
    "Capitale iniziale"
   ]
  ],
  "verifiche": [],
  "operazioni": [
   {
    "id": "v57-a",
    "titolo": "Caso 57 · Registra fattura A",
    "tcode": "FB60",
    "doc": "DID-V57-1/2027",
    "dati": [
     [
      "F-EX57A",
      "1.500; rivalsa INPS 4%; IVA 22%."
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-09-01",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "profilo",
      "Profilo",
      null,
      "",
      "text"
     ],
     [
      "base",
      "Base IVA",
      null,
      "",
      "num"
     ],
     [
      "iva",
      "IVA",
      null,
      "",
      "num"
     ],
     [
      "totale",
      "Totale",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v57-b",
    "titolo": "Caso 57 · Registra fattura B",
    "tcode": "FB60",
    "doc": "DID-V57-2/2027",
    "dati": [
     [
      "F-EX57B",
      "RF19; 900; bollo 2."
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-09-02",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "profilo",
      "Profilo",
      null,
      "",
      "text"
     ],
     [
      "natura",
      "Natura",
      null,
      "",
      "text"
     ],
     [
      "totale",
      "Totale",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v57-pag",
    "titolo": "Caso 57 · Paga entrambe le distinte",
    "tcode": "F-53",
    "doc": "DID-V57-3/2027",
    "dati": [
     [
      "Distinta",
      "Pagamenti A e B"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-09-20",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "ritA",
      "Ritenuta A",
      null,
      "",
      "num"
     ],
     [
      "ritB",
      "Ritenuta B",
      null,
      "",
      "num"
     ],
     [
      "netA",
      "Netto A",
      null,
      "",
      "num"
     ],
     [
      "netB",
      "Netto B",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v57-f24",
    "titolo": "Caso 57 · Versa la ritenuta dovuta",
    "tcode": "F24",
    "doc": "DID-V57-4/2027",
    "dati": [
     [
      "F24",
      "Solo ritenute realmente dovute"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-10-18",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "importo",
      "F24",
      null,
      "",
      "num"
     ]
    ]
   }
  ]
 },
 {
  "n": 58,
  "gruppo": "iva",
  "prova": true,
  "titolo": "Prova · Vendita, acquisto e liquidazione",
  "codice": "v58",
  "cliente": "Ferro & Transenne · documenti DID",
  "icona": "📝",
  "livello": "PROVA IN AUTONOMIA",
  "briefing": "Classifica i documenti del mese e riconcilia la liquidazione senza guida.",
  "partenza": [
   [
    "V-58",
    "Vendita 1.800 + IVA ordinaria, incasso immediato."
   ],
   [
    "A-58",
    "Acquisto 500 + IVA interamente detraibile, pagamento immediato."
   ]
  ],
  "apertura": 50000,
  "aperturaRighe": [
   [
    "10",
    "DARE",
    50000,
    "Disponibilità iniziale"
   ],
   [
    "30",
    "AVERE",
    50000,
    "Capitale iniziale"
   ]
  ],
  "verifiche": [],
  "operazioni": [
   {
    "id": "v58-v",
    "titolo": "Caso 58 · Registra vendita",
    "tcode": "VF01",
    "doc": "DID-V58-1/2027",
    "dati": [
     [
      "Vendita",
      "1.800 + IVA 22%"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-09-01",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "iva",
      "IVA vendite",
      null,
      "",
      "num"
     ],
     [
      "totale",
      "Incasso",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v58-a",
    "titolo": "Caso 58 · Registra acquisto",
    "tcode": "FB60",
    "doc": "DID-V58-2/2027",
    "dati": [
     [
      "Acquisto",
      "500 + IVA 22%"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-09-10",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "iva",
      "IVA acquisti",
      null,
      "",
      "num"
     ],
     [
      "pagamento",
      "Pagamento",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v58-liq",
    "titolo": "Caso 58 · Liquida il mese",
    "tcode": "F24",
    "doc": "DID-V58-3/2027",
    "dati": [
     [
      "Registri",
      "Documento V-58 e A-58"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-10-18",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "saldo",
      "Versamento netto",
      null,
      "",
      "num"
     ]
    ]
   }
  ]
 },
 {
  "n": 59,
  "gruppo": "banca",
  "prova": true,
  "titolo": "Prova · Estratto gestore e rimborso socio",
  "codice": "v59",
  "cliente": "Ferro & Transenne · documenti DID",
  "icona": "📝",
  "livello": "PROVA IN AUTONOMIA",
  "briefing": "Concilia incasso POS già registrato e rimborso di finanziamento infruttifero preesistente.",
  "partenza": [
   [
    "Saldo apertura",
    "Credito acquirer 980, debito soci 2.000."
   ],
   [
    "Estratto",
    "Accredito POS al netto di 1%; bonifico socio 2.000."
   ]
  ],
  "apertura": 50000,
  "aperturaRighe": [
   [
    "10",
    "DARE",
    50000,
    "Disponibilità iniziale"
   ],
   [
    "30",
    "AVERE",
    50000,
    "Capitale iniziale"
   ],
   [
    "11.40",
    "DARE",
    980,
    ""
   ],
   [
    "30",
    "DARE",
    1020,
    ""
   ],
   [
    "37.20",
    "AVERE",
    2000,
    ""
   ]
  ],
  "verifiche": [],
  "operazioni": [
   {
    "id": "v59-pos",
    "titolo": "Caso 59 · Riconcilia accredito POS",
    "tcode": "F-28",
    "doc": "DID-V59-1/2027",
    "dati": [
     [
      "Estratto",
      "980 lordo, commissione 1%"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-11-02",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "commissione",
      "Oneri",
      null,
      "",
      "num"
     ],
     [
      "netto",
      "Accredito",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v59-socio",
    "titolo": "Caso 59 · Rimborsa finanziamento",
    "tcode": "F-53",
    "doc": "DID-V59-2/2027",
    "dati": [
     [
      "Distinta",
      "2.000"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-11-15",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "importo",
      "Rimborso",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v59-riconcilia",
    "titolo": "Caso 59 · Riconcilia il credito acquirer e il debito socio",
    "tcode": "FB03 · verifica documento",
    "doc": "RIC-DID-59",
    "dati": [
     [
      "Fascicolo di verifica",
      "Confronta contabili e mastrini dopo i due movimenti."
     ]
    ],
    "evento": true,
    "cosa": "",
    "data": "2027-11-15",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "residuo",
      "Somma dei due residui",
      null,
      "",
      "num"
     ]
    ]
   }
  ]
 },
 {
  "n": 60,
  "gruppo": "personale",
  "prova": true,
  "titolo": "Prova · Nota spese e saldo TFR",
  "codice": "v60",
  "cliente": "Ferro & Transenne · documenti DID",
  "icona": "📝",
  "livello": "PROVA IN AUTONOMIA",
  "briefing": "Registra due documenti diversi del personale.",
  "partenza": [
   [
    "Nota spese",
    "Spese 280, anticipo da apertura 100."
   ],
   [
    "Prospetto TFR",
    "Fondo 2.000; liquidazione integrale, ritenuta determinata 400."
   ]
  ],
  "apertura": 50000,
  "aperturaRighe": [
   [
    "10",
    "DARE",
    50000,
    "Disponibilità iniziale"
   ],
   [
    "30",
    "AVERE",
    50000,
    "Capitale iniziale"
   ],
   [
    "09.40",
    "DARE",
    100,
    ""
   ],
   [
    "30",
    "DARE",
    1900,
    ""
   ],
   [
    "31",
    "AVERE",
    2000,
    ""
   ]
  ],
  "verifiche": [],
  "operazioni": [
   {
    "id": "v60-nota",
    "titolo": "Caso 60 · Registra nota e paga residuo",
    "tcode": "FB50",
    "doc": "DID-V60-1/2027",
    "dati": [
     [
      "Nota",
      "Spese 280, anticipo 100."
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-10-03",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "residuo",
      "Netto nota",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v60-tfr",
    "titolo": "Caso 60 · Rileva e paga netto TFR",
    "tcode": "FB50 · F-53",
    "doc": "DID-V60-2/2027",
    "dati": [
     [
      "Prospetto",
      "Lordo 2.000, ritenuta 400."
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-10-15",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "netto",
      "Netto TFR",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v60-f24",
    "titolo": "Caso 60 · Versa saldo Erario",
    "tcode": "F24",
    "doc": "DID-V60-3/2027",
    "dati": [
     [
      "F24",
      "Ritenuta da prospetto"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-11-16",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "vers",
      "Importo",
      null,
      "",
      "num"
     ]
    ]
   }
  ]
 },
 {
  "n": 61,
  "gruppo": "cespiti",
  "prova": true,
  "titolo": "Prova · Intervento e quota ammortamento",
  "codice": "v61",
  "cliente": "Ferro & Transenne · documenti DID",
  "icona": "📝",
  "livello": "PROVA IN AUTONOMIA",
  "briefing": "Leggi fattura di miglioramento e piano rivisto.",
  "partenza": [
   [
    "Scheda",
    "Costo 12.000, fondo 3.000; intervento incrementativo 3.000 + IVA, vita residua 3 anni."
   ]
  ],
  "apertura": 50000,
  "aperturaRighe": [
   [
    "10",
    "DARE",
    50000,
    "Disponibilità iniziale"
   ],
   [
    "30",
    "AVERE",
    50000,
    "Capitale iniziale"
   ],
   [
    "01",
    "DARE",
    12000,
    ""
   ],
   [
    "02",
    "AVERE",
    3000,
    ""
   ],
   [
    "30",
    "AVERE",
    9000,
    ""
   ]
  ],
  "verifiche": [],
  "operazioni": [
   {
    "id": "v61-cap",
    "titolo": "Caso 61 · Capitalizza il lavoro",
    "tcode": "F-90",
    "doc": "DID-V61-1/2027",
    "dati": [
     [
      "Fattura",
      "3.000 + IVA 22%"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-01-02",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "costo",
      "Nuovo costo storico",
      null,
      "",
      "num"
     ],
     [
      "iva",
      "IVA detraibile",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v61-pag",
    "titolo": "Caso 61 · Paga fattura",
    "tcode": "F-53",
    "doc": "DID-V61-2/2027",
    "dati": [
     [
      "Contabile",
      "Fattura intervento"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-02-01",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "pag",
      "Pagamento",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v61-amm",
    "titolo": "Caso 61 · Registra nuova quota",
    "tcode": "AFAB",
    "doc": "DID-V61-3/2027",
    "dati": [
     [
      "Perizia",
      "3 anni residui"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-12-31",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "quota",
      "Quota annua",
      null,
      "",
      "num"
     ]
    ]
   }
  ]
 },
 {
  "n": 62,
  "gruppo": "bilancio",
  "prova": true,
  "titolo": "Prova · Fondo rischi e fattura da ricevere",
  "codice": "v62",
  "cliente": "Ferro & Transenne · documenti DID",
  "icona": "📝",
  "livello": "PROVA IN AUTONOMIA",
  "briefing": "Registra due assestamenti e riconcilia i saldi.",
  "partenza": [
   [
    "Parere legale",
    "Rischio probabile stimato 2.500."
   ],
   [
    "Verbale servizio",
    "Servizio ricevuto 1.800, fattura non ancora pervenuta."
   ]
  ],
  "apertura": 50000,
  "aperturaRighe": [
   [
    "10",
    "DARE",
    50000,
    "Disponibilità iniziale"
   ],
   [
    "30",
    "AVERE",
    50000,
    "Capitale iniziale"
   ]
  ],
  "verifiche": [],
  "operazioni": [
   {
    "id": "v62-fondo",
    "titolo": "Caso 62 · Registra fondo rischi",
    "tcode": "FB50",
    "doc": "DID-V62-1/2027",
    "dati": [
     [
      "Parere",
      "Stima 2.500"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-12-31",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "fondo",
      "Accantonamento",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v62-ass",
    "titolo": "Caso 62 · Registra servizio maturato",
    "tcode": "FB50",
    "doc": "DID-V62-2/2027",
    "dati": [
     [
      "Verbale",
      "1.800"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2027-12-31",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "costo",
      "Competenza",
      null,
      "",
      "num"
     ]
    ]
   },
   {
    "id": "v62-fatt",
    "titolo": "Caso 62 · Registra fattura di gennaio",
    "tcode": "FB60",
    "doc": "DID-V62-3/2027",
    "dati": [
     [
      "Fattura",
      "1.800 + IVA 22%"
     ]
    ],
    "evento": false,
    "cosa": "",
    "data": "2028-01-08",
    "stato": [
     "Da registrare",
     "Registrato"
    ],
    "campi": [
     [
      "data",
      "Data",
      null,
      "",
      "date"
     ],
     [
      "iva",
      "IVA",
      null,
      "",
      "num"
     ],
     [
      "totale",
      "Debito fornitore",
      null,
      "",
      "num"
     ],
     [
      "nuovo",
      "Nuovo costo",
      null,
      "",
      "num"
     ]
    ]
   }
  ]
 }
];
