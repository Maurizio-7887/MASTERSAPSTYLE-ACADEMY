# Ragioneria avanzata: scritture attese dei casi 19–66

Generato da `tests/genera-varianti-docs.js` a partire dai casi in uso. Importi in euro. I casi 57–62 sono le prove finali: questo file contiene le soluzioni, non va dato alle allieve.

## 19 — Registri IVA e trattamenti: vendita multi-aliquota
Laboratorio: iva; casistica: 2.12,8.3.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/03/2027 | F-019 | Emetti fattura con sei trattamenti | D 11 4.660,00; A 40 3.500,00; A 44 500,00; A 09.70 100,00; A 21 560,00 |
| 10/03/2027 | F-019 | Incassa la vendita | D 10 4.660,00; A 11 4.660,00 |
| 12/03/2027 | A-019 | Registra fattura di acquisto | D 54 1.000,00; D 14 220,00; A 20 1.220,00 |
| 18/03/2027 | A-019 | Paga il fornitore | D 20 1.220,00; A 10 1.220,00 |
| 16/04/2027 | F24-019 | Liquida il mese e versa l’IVA | D 21 560,00; A 14 220,00; A 10 340,00 |
| 31/05/2027 | BOLLO-019 | Versa il bollo virtuale della fattura | D 87 2,00; A 10 2,00 |

## 20 — Dichiarazione d’intento: plafond residuo
Laboratorio: iva; casistica: 2.8.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/05/2027 | 27010112345678901-000001 | Controlla dichiarazione e disponibilità | Controllo sui documenti, nessuna scrittura |
| 03/05/2027 | F-020 | Emetti la fattura senza IVA | D 11 4.000,00; A 40 4.000,00 |
| 04/05/2027 | 27010112345678901-000001 | Blocca il secondo ordine fuori plafond | Controllo sui documenti, nessuna scrittura |
| 15/05/2027 | F-020 | Incassa la prima fattura | D 10 4.000,00; A 11 4.000,00 |
| 30/09/2027 | BOLLO-020 | Versa il bollo virtuale | D 87 2,00; A 10 2,00 |

## 21 — Vendita di rottami ferrosi N6.1
Laboratorio: iva; casistica: 2.9.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/06/2027 | F-21 | Emetti documento reverse charge | D 11 2.400,00; A 40 2.400,00 |
| 15/06/2027 | F-21 | Incassa la sola base | D 10 2.400,00; A 11 2.400,00 |
| 15/06/2027 | RIC-DID-21 | Verifica imposta esposta nel registro | Controllo sui documenti, nessuna scrittura |

## 22 — Acquisto rottami e integrazione TD16
Laboratorio: iva; casistica: 3.5.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 07/06/2027 | R-22 | Registra documento originale | D 12 3.000,00; A 20 3.000,00 |
| 07/06/2027 | TD16-R-22 | Integra con TD16 | D 14 660,00; A 21 660,00 |
| 18/06/2027 | R-22 | Paga il fornitore | D 20 3.000,00; A 10 3.000,00 |
| 16/07/2027 | LIQ-22 | Compensa IVA della stessa liquidazione | D 21 660,00; A 14 660,00 |

## 23 — Subappalto edile qualificato N6.3
Laboratorio: iva; casistica: 2.10.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/06/2027 | F-23 | Emetti documento reverse charge | D 11 6.000,00; A 40 6.000,00 |
| 15/06/2027 | F-23 | Incassa la sola base | D 10 6.000,00; A 11 6.000,00 |
| 15/06/2027 | RIC-DID-23 | Verifica qualificazione del contratto | Controllo sui documenti, nessuna scrittura |

## 24 — Omaggio di beni prodotti – autofattura senza rivalsa
Laboratorio: iva; casistica: 2.11.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/07/2027 | DDT-24 | Rileva uscita contabile dei beni | D 54.50 200,00; A 13 200,00 |
| 02/07/2027 | TD27-24 | Registra autofattura TD27 | D 54.50 44,00; A 21 44,00 |
| 16/08/2027 | F24-24 | Versa IVA risultante | D 21 44,00; A 10 44,00 |

## 25 — Omaggi acquistati, beni estranei all’attività
Laboratorio: iva; casistica: 2.11.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 03/07/2027 | A-25 | Registra acquisto omaggi | D 54.50 120,00; D 14 26,40; A 20 146,40 |
| 07/07/2027 | DDT-25 | Consegna gratuita documentata | Controllo sui documenti, nessuna scrittura |
| 15/07/2027 | A-25 | Paga le confezioni | D 20 146,40; A 10 146,40 |

## 26 — Omaggio ricevuto da fornitore
Laboratorio: iva; casistica: 3.7.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 10/07/2027 | OM-26 | Rileva il bene ricevuto | D 12 150,00; A 84 150,00 |
| 20/07/2027 | BU-26 | Registra consumo interno | D 54.60 150,00; A 12 150,00 |
| 20/07/2027 | RIC-DID-26 | Riconcilia materiale gratuito | Controllo sui documenti, nessuna scrittura |

## 27 — Fattura fornitore con bollo e spese d’incasso
Laboratorio: iva; casistica: 3.9.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/08/2027 | F-27 | Registra voci della fattura | D 54 1.000,00; D 58 20,00; D 87 2,00; D 54.60 100,00; D 14 224,40; A 20 1.346,40 |
| 16/08/2027 | F-27 | Paga la fattura | D 20 1.346,40; A 10 1.346,40 |
| 16/08/2027 | RIC-DID-27 | Riconcilia gli importi fuori IVA | Controllo sui documenti, nessuna scrittura |

## 28 — Fascicolo dell’auto aziendale: un anno di costi
Laboratorio: iva; casistica: 3.6.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/01/2027 | F-AUTO | Acquisisci auto e IVA indetraibile | D 01.20 22.640,00; D 14 1.760,00; A 20 24.400,00 |
| 20/01/2027 | F-AUTO | Paga concessionaria | D 20 24.400,00; A 10 24.400,00 |
| 30/06/2027 | AUTO-GEST | Registra carburante e officina | D 54.30 566,00; D 54.20 339,60; D 14 70,40; A 10 976,00 |
| 01/07/2027 | AUTO-FISSI | Registra assicurazione e bollo auto | D 83 900,00; D 87.30 250,00; A 10 1.150,00 |
| 31/12/2027 | AMM-AUTO | Registra la quota di ammortamento | D 50 4.528,00; A 02.20 4.528,00 |
| 31/12/2027 | PROSPETTO-AUTO | Chiudi il fascicolo: quanto è deducibile | Controllo sui documenti, nessuna scrittura |

## 29 — Acconto IVA a debito: tre metodi e scomputo
Laboratorio: iva; casistica: 8.4.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 10/12/2027 | F-29 | Registrazione vendita dicembre | D 10 30.500,00; A 40 25.000,00; A 21 5.500,00 |
| 21/12/2027 | A-29 | Registrazione acquisto dicembre | D 54 5.000,00; D 14 1.100,00; A 10 6.100,00 |
| 27/12/2027 | F24-ACC-29 | Confronta i tre metodi e versa solo lo storico | D 25.10 3.520,00; A 10 3.520,00 |
| 17/01/2028 | F24-LIQ-29 | Scomputa acconto dalla liquidazione | D 21 5.500,00; A 14 1.100,00; A 25.10 3.520,00; A 10 880,00 |

## 30 — Incasso POS e accredito netto
Laboratorio: banca; casistica: 5.11.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 05/03/2027 | POS-30 | Registra vendita con carta | D 11.40 610,00; A 40 500,00; A 21 110,00 |
| 07/03/2027 | POS-30 | Riconcilia accredito bancario | D 10 603,90; D 58 6,10; A 11.40 610,00 |
| 07/03/2027 | RIC-DID-30 | Verifica il credito residuo verso il gestore | Controllo sui documenti, nessuna scrittura |

## 31 — Fido bancario: interessi e commissione
Laboratorio: banca; casistica: 5.8.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/01/2027 | DID-V31-1/2027 | Preleva utilizzo fido | D 10 10.000,00; A 36.10 10.000,00 |
| 01/02/2027 | DID-V31-2/2027 | Rimborsa prima parte | D 36.10 5.000,00; A 10 5.000,00 |
| 31/03/2027 | DID-V31-3/2027 | Registra la commissione del trimestre | D 58 25,00; A 10 25,00 |
| 02/04/2027 | DID-V31-4/2027 | Chiudi il fido utilizzato | D 36.10 5.000,00; A 10 5.000,00 |
| 31/12/2027 | INT-31 | Rileva gli interessi maturati | D 60 98,63; A 39.80 98,63 |
| 01/03/2028 | INT-31 | Paga gli interessi | D 39.80 98,63; A 10 98,63 |

## 32 — Credito IVA annuale destinato a compensazione
Laboratorio: banca; casistica: 5.9.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 01/04/2027 | CREDITO-32 | Vincola credito alla compensazione | D 14.10 4.500,00; A 25.20 4.500,00 |
| 30/06/2027 | CREDITO-32 | Compensa F24 a saldo zero | D 23 4.500,00; A 14.10 4.500,00 |
| 01/07/2027 | CREDITO-32 | Rifiuta riutilizzo della quota consumata | Controllo sui documenti, nessuna scrittura |

## 33 — Credito IVA chiesto a rimborso
Laboratorio: banca; casistica: 5.9.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 01/04/2027 | CREDITO-33 | Destina credito al rimborso | D 25.30 6.000,00; A 25.20 6.000,00 |
| 10/09/2027 | CREDITO-33 | Rileva accredito rimborso | D 10 6.000,00; A 25.30 6.000,00 |
| 10/09/2027 | RIC-DID-33 | Riconcilia il credito IVA ancora disponibile | Controllo sui documenti, nessuna scrittura |

## 34 — Finanziamento soci infruttifero e rimborso
Laboratorio: banca; casistica: 5.10.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/02/2027 | SOC-34 | Registra erogazione socio | D 10 12.000,00; A 37.20 12.000,00 |
| 02/06/2027 | SOC-34 | Rimborso parziale | D 37.20 5.000,00; A 10 5.000,00 |
| 02/10/2027 | SOC-34 | Rimborso totale residuo | D 37.20 7.000,00; A 10 7.000,00 |

## 35 — Ratei 13ª, 14ª e ferie residue
Laboratorio: personale; casistica: 4.4.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 31/12/2027 | ASS-35 | Registra assestamento fine esercizio | D 80 2.260,00; D 81 678,00; A 27.20 2.260,00; A 28 678,00 |
| 30/06/2028 | ASS-35 | Storna il maturato all’utilizzo | D 27.20 2.260,00; A 27 1.582,00; A 29 452,00; A 28 226,00 |
| 30/06/2028 | DID-V35-3/2027 | Paga i saldi netti | D 27 1.582,00; A 10 1.582,00 |
| 17/07/2028 | DID-V35-4/2027 | Versa ritenute e contributi | D 29 452,00; D 28 904,00; A 10 1.356,00 |

## 36 — INAIL: regolazione e rata anticipata
Laboratorio: personale; casistica: 4.5.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 10/02/2027 | REG-36 | Verifica regolazione anno precedente | Controllo sui documenti, nessuna scrittura |
| 16/02/2027 | F24-36 | Paga autoliquidazione in una rata | D 24 200,00; D 24.10 1.100,00; A 10 1.300,00 |
| 31/12/2027 | ASS-36 | Imputa rata a competenza dell’anno | D 81 1.100,00; A 24.10 1.100,00 |

## 37 — Liquidazione TFR alla cessazione
Laboratorio: personale; casistica: 4.6.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 10/09/2027 | TFR-37 | Rileva debito TFR da liquidare | D 31 9.000,00; A 27 7.200,00; A 29 1.800,00 |
| 15/09/2027 | TFR-37 | Paga netto al dipendente | D 27 7.200,00; A 10 7.200,00 |
| 18/10/2027 | DID-V37-3/2027 | Versa ritenuta del prospetto | D 29 1.800,00; A 10 1.800,00 |

## 38 — Anticipo TFR autorizzato
Laboratorio: personale; casistica: 4.6.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 10/09/2027 | TFR-38 | Rileva debito TFR da liquidare | D 31 3.000,00; A 27 2.400,00; A 29 600,00 |
| 15/09/2027 | TFR-38 | Paga netto al dipendente | D 27 2.400,00; A 10 2.400,00 |
| 18/10/2027 | DID-V38-3/2027 | Versa ritenuta del prospetto | D 29 600,00; A 10 600,00 |

## 39 — Trasferte, chilometri e buoni pasto
Laboratorio: personale; casistica: 4.7.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 04/04/2027 | DID-V39-1/2027 | Eroga anticipo trasferta | D 09.40 150,00; A 10 150,00 |
| 15/04/2027 | NOTA-39 | Registra nota spese e rimborso chilometrico | D 54.40 268,00; A 09.40 150,00; A 27 118,00 |
| 20/04/2027 | NOTA-39 | Paga saldo nota spese | D 27 118,00; A 10 118,00 |
| 30/04/2027 | DID-V39-4/2027 | Contabilizza buoni pasto del mese | D 80.20 100,00; A 10 100,00 |

## 40 — Malattia anticipata per INPS e conguaglio
Laboratorio: personale; casistica: 4.8.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 30/06/2027 | CED-40 | Registra il cedolino con anticipazione | D 80 1.600,00; D 09.50 240,00; D 81 500,00; A 27 1.540,00; A 29 200,00; A 28 600,00 |
| 02/07/2027 | CED-40 | Paga il dipendente | D 27 1.540,00; A 10 1.540,00 |
| 16/07/2027 | F24-40 | Conguaglia credito INPS e versa saldo | D 28 600,00; D 29 200,00; A 09.50 240,00; A 10 560,00 |

## 41 — Maternità anticipata per INPS e conguaglio
Laboratorio: personale; casistica: 4.8.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 30/06/2027 | CED-41 | Registra il cedolino con anticipazione | D 80 1.300,00; D 09.50 500,00; D 81 500,00; A 27 1.500,00; A 29 200,00; A 28 600,00 |
| 02/07/2027 | CED-41 | Paga il dipendente | D 27 1.500,00; A 10 1.500,00 |
| 16/07/2027 | F24-41 | Conguaglia credito INPS e versa saldo | D 28 600,00; D 29 200,00; A 09.50 500,00; A 10 300,00 |

## 42 — Auto in uso promiscuo al dipendente: fringe benefit
Laboratorio: personale; casistica: 4.9.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 30/11/2027 | CED-42 | Calcola fringe e registra cedolino | D 80 2.000,00; D 81 600,00; A 27 1.437,48; A 29 350,00; A 28 812,52 |
| 02/12/2027 | CED-42 | Paga netto in denaro | D 27 1.437,48; A 10 1.437,48 |
| 16/12/2027 | DID-V42-3/2027 | Versa debiti paga | D 28 812,52; D 29 350,00; A 10 1.162,52 |

## 43 — Professionista UE in euro: TD17
Laboratorio: iva; casistica: 1.11.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 04/05/2027 | FR-43 | Riconosci Paese e registra fattura UE | D 54 2.000,00; A 20 2.000,00 |
| 04/05/2027 | TD17-FR-43 | Registra integrazione TD17 UE | D 14 440,00; A 21 440,00 |
| 20/05/2027 | FR-43 | Paga il professionista UE | D 20 2.000,00; A 10 2.000,00 |
| 16/06/2027 | DID-V43-4/2027 | Liquida IVA del periodo | D 21 440,00; A 14 440,00 |

## 44 — Importazione extra-UE: dogana e spedizioniere
Laboratorio: iva; casistica: 3.4.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 01/06/2027 | IMP-44 | Registra fattura del fornitore estero | D 12 10.000,00; A 20 10.000,00 |
| 05/06/2027 | MRN-DID-44 | Registra prospetto doganale | D 12 500,00; D 14 2.420,00; A 20.30 2.920,00 |
| 08/06/2027 | SPD-44 | Riconcilia fattura spedizioniere | D 20.30 2.920,00; D 12 500,00; A 20 3.420,00 |
| 18/06/2027 | IMP-44 | Paga fornitore extra-UE | D 20 10.000,00; A 10 10.000,00 |
| 20/06/2027 | SPD-44 | Paga lo spedizioniere e verifica costo pieno | D 20 3.420,00; A 10 3.420,00 |

## 45 — Macchinario distrutto e indennizzo assicurativo
Laboratorio: cespiti; casistica: 6.3.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 15/03/2027 | DID-V45-1/2027 | Ammortizza fino all’evento | D 50 500,00; A 02 500,00 |
| 15/03/2027 | DID-V45-2/2027 | Radia cespite senza vendita | D 02 4.500,00; D 85 5.500,00; A 01 10.000,00 |
| 04/04/2027 | DID-V45-3/2027 | Registra indennizzo riconosciuto | D 09 4.000,00; A 84 4.000,00 |
| 20/04/2027 | DID-V45-4/2027 | Incassa indennizzo | D 10 4.000,00; A 09 4.000,00 |

## 46 — Credito imposta investimenti: caso ipotetico
Laboratorio: cespiti; casistica: 6.4.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/01/2027 | DID-V46-1/2027 | Acquista il macchinario | D 01 20.000,00; D 14 4.400,00; A 20 24.400,00 |
| 15/01/2027 | DID-V46-2/2027 | Paga fornitore | D 20 24.400,00; A 10 24.400,00 |
| 01/02/2027 | DID-V46-3/2027 | Rileva solo il credito ipotetico riconosciuto | D 17.30 4.000,00; A 34 4.000,00 |
| 30/06/2027 | DID-V46-4/2027 | Usa la prima quota ammessa | D 23 1.000,00; A 17.30 1.000,00 |
| 31/12/2027 | DID-V46-5/2027 | Ammortizza e rilascia quota di competenza | D 50 5.000,00; A 02 5.000,00; D 34 1.000,00; A 84.10 1.000,00 |

## 47 — Contributo pubblico in conto impianti
Laboratorio: cespiti; casistica: 6.5.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 01/02/2027 | DID-V47-1/2027 | Rileva diritto definitivo al contributo | D 09.60 12.000,00; A 34 12.000,00 |
| 10/03/2027 | DID-V47-2/2027 | Incassa contributo | D 10 12.000,00; A 09.60 12.000,00 |
| 31/12/2027 | DID-V47-3/2027 | Calcola ammortamento e quota contributo | D 50 6.000,00; A 02 6.000,00; D 34 2.400,00; A 84.10 2.400,00 |

## 48 — Manutenzione straordinaria capitalizzata su bene esistente
Laboratorio: cespiti; casistica: 6.6.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/01/2027 | DID-V48-1/2027 | Capitalizza intervento sul cespite | D 01 6.000,00; D 14 1.320,00; A 20 7.320,00 |
| 20/01/2027 | DID-V48-2/2027 | Paga intervento | D 20 7.320,00; A 10 7.320,00 |
| 31/12/2027 | DID-V48-3/2027 | Ricalcola quota futura | D 50 4.500,00; A 02 4.500,00 |

## 49 — Svalutazione durevole OIC 9 e nuova quota
Laboratorio: cespiti; casistica: 6.7.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 31/12/2027 | DID-V49-1/2027 | Registra quota prima del test | D 50 2.000,00; A 02 2.000,00 |
| 31/12/2027 | DID-V49-2/2027 | Registra svalutazione durevole | D 89.30 3.000,00; A 02.90 3.000,00 |
| 31/12/2028 | DID-V49-3/2027 | Registra quota dell’anno successivo | D 50 1.750,00; A 02 1.750,00 |

## 50 — Fatture da emettere per servizi di competenza
Laboratorio: bilancio; casistica: 7.1.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 31/12/2027 | SERV-50 | Rileva ricavo di competenza | D 11.50 3.000,00; A 44 3.000,00 |
| 08/01/2028 | SERV-50 | Emetti fattura successiva collegata | D 11 3.660,00; A 11.50 3.000,00; A 21 660,00 |
| 20/01/2028 | SERV-50 | Incassa fattura | D 10 3.660,00; A 11 3.660,00 |

## 51 — Fatture da ricevere per servizi di competenza
Laboratorio: bilancio; casistica: 7.1.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 31/12/2027 | CONS-51 | Rileva costo di dicembre | D 54 2.400,00; A 22 2.400,00 |
| 08/01/2028 | CONS-51 | Registra fattura ricevuta collegata | D 22 2.400,00; D 14 528,00; A 20 2.928,00 |
| 20/01/2028 | CONS-51 | Paga fornitore | D 20 2.928,00; A 10 2.928,00 |

## 52 — Fondo rischi causa legale: utilizzo e rilascio
Laboratorio: bilancio; casistica: 7.7.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 31/12/2027 | DID-V52-1/2027 | Accantona fondo rischi | D 89.40 8.000,00; A 39.60 8.000,00 |
| 10/06/2028 | DID-V52-2/2027 | Utilizza fondo alla liquidazione | D 39.60 6.000,00; A 20 6.000,00 |
| 20/06/2028 | DID-V52-3/2027 | Paga la transazione | D 20 6.000,00; A 10 6.000,00 |
| 30/06/2028 | DID-V52-4/2027 | Rilascia fondo eccedente | D 39.60 2.000,00; A 84 2.000,00 |

## 53 — Distribuzione dividendi: riserva e ritenuta
Laboratorio: bilancio; casistica: 7.9.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 20/04/2027 | DEL-53 | Registra delibera e riserva legale | D 32 13.000,00; A 33 650,00; A 27.30 10.000,00; A 30.10 2.350,00 |
| 10/05/2027 | DEL-53 | Paga dividendo al netto della ritenuta | D 27.30 10.000,00; A 10 7.400,00; A 29.30 2.600,00 |
| 16/07/2027 | DID-V53-3/2027 | Versa ritenuta dividendi | D 29.30 2.600,00; A 10 2.600,00 |

## 54 — Imposte differite passive e riversamento
Laboratorio: bilancio; casistica: 7.10.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 31/12/2027 | DID-V54-1/2027 | Rileva fondo imposte differite | D 51 1.200,00; A 39.70 1.200,00 |
| 31/12/2028 | DID-V54-2/2027 | Riversa prima quota | D 39.70 480,00; A 51 480,00 |
| 31/12/2029 | DID-V54-3/2027 | Riversa quota finale | D 39.70 720,00; A 51 720,00 |

## 55 — Copertura perdita: riserva, rinvio e apporto soci
Laboratorio: bilancio; casistica: 7.11.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 20/04/2027 | DID-V55-1/2027 | Usa la riserva disponibile e rinvia residuo | D 30.10 2.000,00; D 32.10 4.000,00; A 32 6.000,00 |
| 15/06/2027 | DID-V55-2/2027 | Registra apporto in conto capitale | D 10 4.000,00; A 30.20 4.000,00 |
| 30/06/2027 | DID-V55-3/2027 | Destina apporto alla copertura residua | D 30.20 4.000,00; A 32.10 4.000,00 |

## 56 — LIPE: la comunicazione delle liquidazioni IVA
Laboratorio: bilancio; casistica: 8.5.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 31/03/2027 | DID-V56-1/2027 | Registra i documenti di marzo | D 10 7.320,00; A 40 6.000,00; A 21 1.320,00; D 54 2.000,00; D 14 440,00; A 10 2.440,00 |
| 16/04/2027 | DID-V56-2/2027 | Liquida marzo e versa il debito | D 21 1.320,00; A 14 440,00; A 10 880,00 |
| 31/05/2027 | LIPE-1T | Compila la LIPE di marzo | Controllo sui documenti, nessuna scrittura |
| 30/06/2027 | DID-V56-4/2027 | Registra i documenti di giugno | D 10 1.220,00; A 40 1.000,00; A 21 220,00; D 54 3.000,00; D 14 660,00; A 10 3.660,00 |
| 16/07/2027 | DID-V56-5/2027 | Liquida giugno a credito | D 21 220,00; D 25 440,00; A 14 660,00 |
| 30/09/2027 | LIPE-2T | Compila la LIPE di giugno | Controllo sui documenti, nessuna scrittura |

## 57 — Prova · Due professionisti, profili diversi
Laboratorio: casi; prova finale.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 01/09/2027 | DID-V57-1/2027 | Registra fattura A | D 54 1.560,00; D 14 343,20; A 20 1.903,20 |
| 02/09/2027 | DID-V57-2/2027 | Registra fattura B | D 54 900,00; D 87 2,00; A 20 902,00 |
| 20/09/2027 | DID-V57-3/2027 | Paga entrambe le distinte | D 20 2.805,20; A 29.10 312,00; A 10 2.493,20 |
| 18/10/2027 | DID-V57-4/2027 | Versa la ritenuta dovuta | D 29.10 312,00; A 10 312,00 |

## 58 — Prova · Vendita, acquisto e liquidazione
Laboratorio: iva; prova finale.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 01/09/2027 | DID-V58-1/2027 | Registra vendita | D 10 2.196,00; A 40 1.800,00; A 21 396,00 |
| 10/09/2027 | DID-V58-2/2027 | Registra acquisto | D 54 500,00; D 14 110,00; A 10 610,00 |
| 18/10/2027 | DID-V58-3/2027 | Liquida il mese | D 21 396,00; A 14 110,00; A 10 286,00 |

## 59 — Prova · Estratto gestore e rimborso socio
Laboratorio: banca; prova finale.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/11/2027 | DID-V59-1/2027 | Riconcilia accredito POS | D 10 970,20; D 58 9,80; A 11.40 980,00 |
| 15/11/2027 | DID-V59-2/2027 | Rimborsa finanziamento | D 37.20 2.000,00; A 10 2.000,00 |
| 15/11/2027 | RIC-DID-59 | Riconcilia il credito acquirer e il debito socio | Controllo sui documenti, nessuna scrittura |

## 60 — Prova · Nota spese e saldo TFR
Laboratorio: personale; prova finale.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 03/10/2027 | DID-V60-1/2027 | Registra nota e paga residuo | D 54.40 280,00; A 09.40 100,00; A 10 180,00 |
| 15/10/2027 | DID-V60-2/2027 | Rileva e paga netto TFR | D 31 2.000,00; A 10 1.600,00; A 29 400,00 |
| 16/11/2027 | DID-V60-3/2027 | Versa saldo Erario | D 29 400,00; A 10 400,00 |

## 61 — Prova · Intervento e quota ammortamento
Laboratorio: cespiti; prova finale.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 02/01/2027 | DID-V61-1/2027 | Capitalizza il lavoro | D 01 3.000,00; D 14 660,00; A 20 3.660,00 |
| 01/02/2027 | DID-V61-2/2027 | Paga fattura | D 20 3.660,00; A 10 3.660,00 |
| 31/12/2027 | DID-V61-3/2027 | Registra nuova quota | D 50 4.000,00; A 02 4.000,00 |

## 62 — Prova · Fondo rischi e fattura da ricevere
Laboratorio: bilancio; prova finale.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 31/12/2027 | DID-V62-1/2027 | Registra fondo rischi | D 89.40 2.500,00; A 39.60 2.500,00 |
| 31/12/2027 | DID-V62-2/2027 | Registra servizio maturato | D 54 1.800,00; A 22 1.800,00 |
| 08/01/2028 | DID-V62-3/2027 | Registra fattura di gennaio | D 22 1.800,00; D 14 396,00; A 20 2.196,00 |

## 63 — Occasionale: lettera e comunicazione preventiva
Laboratorio: casi; casistica: 1.5.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 09/03/2027 | OCC-63 | Registra controllo comunicazione prima di iniziare | Controllo sui documenti, nessuna scrittura |
| 12/03/2027 | OCC-63 | Registra ricevuta e verifica superamento soglia | D 54 2.000,00; A 20 2.000,00 |
| 20/03/2027 | OCC-63 | Paga ricevuta netta | D 20 2.000,00; D 81 337,20; A 29.10 400,00; A 28 505,80; A 10 1.431,40 |
| 16/04/2027 | DID-V63-4/2027 | Versa INPS e ritenuta | D 29.10 400,00; D 28 505,80; A 10 905,80 |

## 64 — Agente plurimandatario: massimale e scaglioni FIRR
Laboratorio: casi; casistica: 1.6.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 01/12/2027 | AG-64 | Registra ultima fattura provvigioni | D 57 3.000,00; D 14 660,00; A 26 3.660,00 |
| 10/12/2027 | AG-64 | Paga al netto di ritenuta e Enasarco limitato | D 26 3.660,00; D 81.10 125,63; A 28.10 251,26; A 29.10 345,00; A 10 3.189,37 |
| 31/12/2027 | DID-V64-3/2027 | Accantona FIRR a scaglioni | D 81.20 740,00; A 28.20 740,00 |
| 17/01/2028 | DID-V64-4/2027 | Versa ritenuta | D 29.10 345,00; A 10 345,00 |
| 21/02/2028 | DID-V64-5/2027 | Versa Enasarco IV trimestre | D 28.10 251,26; A 10 251,26 |
| 31/03/2028 | DID-V64-6/2027 | Versa FIRR annuale | D 28.20 740,00; A 10 740,00 |

## 65 — Agente con poche provvigioni: conguaglio al minimale
Laboratorio: casi; casistica: 1.6.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 30/09/2027 | AG-65 | Registra la fattura provvigioni | D 57 1.000,00; D 14 220,00; A 26 1.220,00 |
| 08/10/2027 | AG-65 | Paga al netto di ritenuta ed Enasarco | D 26 1.220,00; D 81.10 85,00; A 28.10 170,00; A 29.10 115,00; A 10 1.020,00 |
| 16/11/2027 | DID-V65-3/2027 | Versa la ritenuta | D 29.10 115,00; A 10 115,00 |
| 22/11/2027 | DID-V65-4/2027 | Versa Enasarco del terzo trimestre | D 28.10 170,00; A 10 170,00 |
| 31/12/2027 | MIN-65 | Calcola il conguaglio al minimale | D 81.10 87,50; A 28.10 87,50 |
| 21/02/2028 | MIN-65 | Versa il conguaglio | D 28.10 87,50; A 10 87,50 |

## 66 — Dichiarazione IVA annuale e uso del credito
Laboratorio: bilancio; casistica: 8.5.

| Data | Documento | Operazione | Scrittura attesa |
|---|---|---|---|
| 31/03/2028 | IVA-ANNUA-2027 | Compila il riepilogo annuale | Controllo sui documenti, nessuna scrittura |
| 20/04/2028 | IVA-ANNUA-2027 | Trasferisci il credito annuale | D 25.20 440,00; A 25 440,00 |
| 20/04/2028 | IVA-ANNUA-2027 | Controlla se serve il visto | Controllo sui documenti, nessuna scrittura |
| 16/05/2028 | F24-66 | Paga le ritenute con il credito | D 29 300,00; A 25.20 300,00 |
