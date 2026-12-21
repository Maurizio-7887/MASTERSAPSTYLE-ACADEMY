# Casistica implementata 19–64 · scritture e controlli

Riferimenti attesi del simulatore, non documenti fiscali reali. I casi iniziali 1–18 sono nella relazione precedente. Dare e Avere indicati esplicitamente; ogni caso è un’azienda autonoma. Importi in euro.

## 19 — Registri IVA e trattamenti: vendita multi-aliquota
Laboratorio: iva; matrice: 2.12,8.3.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 09.70 100.00; AVERE 30 100.00 |
| 2027-03-02 | F-019 | DARE 11 4660.00; AVERE 40 3500.00; AVERE 44 500.00; AVERE 09.70 100.00; AVERE 21 560.00 |
| 2027-03-10 | F-019 | DARE 10 4660.00; AVERE 11 4660.00 |
| 2027-03-12 | A-019 | DARE 54 1000.00; DARE 14 220.00; AVERE 20 1220.00 |
| 2027-03-18 | A-019 | DARE 20 1220.00; AVERE 10 1220.00 |
| 2027-04-16 | F24-019 | DARE 21 560.00; AVERE 14 220.00; AVERE 10 340.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 53100.00, 11: 0.00, 14: 0.00, 20: 0.00, 21: 0.00, 30: -50100.00, 40: -3500.00, 44: -500.00, 54: 1000.00, 09.70: 0.00.

## 20 — Dichiarazione d’intento: plafond residuo
Laboratorio: iva; matrice: 2.8.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-05-02 | DI-DID-20 | Controllo documentale; nessuna scrittura |
| 2027-05-03 | F-020 | DARE 11 4000.00; AVERE 40 4000.00 |
| 2027-05-04 | DI-DID-20 | Controllo documentale; nessuna scrittura |
| 2027-05-15 | F-020 | DARE 10 4000.00; AVERE 11 4000.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 54000.00, 11: 0.00, 30: -50000.00, 40: -4000.00.

## 21 — Vendita di rottami ferrosi N6.1
Laboratorio: iva; matrice: 2.9.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-06-02 | F-21 | DARE 11 2400.00; AVERE 40 2400.00 |
| 2027-06-15 | F-21 | DARE 10 2400.00; AVERE 11 2400.00 |
| 2027-06-15 | RIC-DID-21 | Controllo documentale; nessuna scrittura |

Saldi finali (Dare positivo, Avere negativo): 10: 52400.00, 11: 0.00, 30: -50000.00, 40: -2400.00.

## 22 — Acquisto rottami e integrazione TD16
Laboratorio: iva; matrice: 3.5.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-06-07 | R-22 | DARE 12 3000.00; AVERE 20 3000.00 |
| 2027-06-07 | TD16-R-22 | DARE 14 660.00; AVERE 21 660.00 |
| 2027-06-18 | R-22 | DARE 20 3000.00; AVERE 10 3000.00 |
| 2027-07-16 | LIQ-22 | DARE 21 660.00; AVERE 14 660.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 47000.00, 12: 3000.00, 14: 0.00, 20: 0.00, 21: 0.00, 30: -50000.00.

## 23 — Subappalto edile qualificato N6.3
Laboratorio: iva; matrice: 2.10.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-06-02 | F-23 | DARE 11 6000.00; AVERE 40 6000.00 |
| 2027-06-15 | F-23 | DARE 10 6000.00; AVERE 11 6000.00 |
| 2027-06-15 | RIC-DID-23 | Controllo documentale; nessuna scrittura |

Saldi finali (Dare positivo, Avere negativo): 10: 56000.00, 11: 0.00, 30: -50000.00, 40: -6000.00.

## 24 — Omaggio di beni prodotti – autofattura senza rivalsa
Laboratorio: iva; matrice: 2.11.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 13 200.00; AVERE 30 200.00 |
| 2027-07-02 | DDT-24 | DARE 54.50 200.00; AVERE 13 200.00 |
| 2027-07-02 | TD27-24 | DARE 54.50 44.00; AVERE 21 44.00 |
| 2027-08-16 | F24-24 | DARE 21 44.00; AVERE 10 44.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 49956.00, 13: 0.00, 21: 0.00, 30: -50200.00, 54.50: 244.00.

## 25 — Omaggi acquistati, beni estranei all’attività
Laboratorio: iva; matrice: 2.11.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-07-03 | A-25 | DARE 54.50 120.00; DARE 14 26.40; AVERE 20 146.40 |
| 2027-07-07 | DDT-25 | Controllo documentale; nessuna scrittura |
| 2027-07-15 | A-25 | DARE 20 146.40; AVERE 10 146.40 |

Saldi finali (Dare positivo, Avere negativo): 10: 49853.60, 14: 26.40, 20: 0.00, 30: -50000.00, 54.50: 120.00.

## 26 — Omaggio ricevuto da fornitore
Laboratorio: iva; matrice: 3.7.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-07-10 | OM-26 | DARE 12 150.00; AVERE 84 150.00 |
| 2027-07-20 | BU-26 | DARE 54.60 150.00; AVERE 12 150.00 |
| 2027-07-20 | RIC-DID-26 | Controllo documentale; nessuna scrittura |

Saldi finali (Dare positivo, Avere negativo): 10: 50000.00, 12: 0.00, 30: -50000.00, 84: -150.00, 54.60: 150.00.

## 27 — Fattura fornitore con bollo e spese d’incasso
Laboratorio: iva; matrice: 3.9.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-08-02 | F-27 | DARE 54 1000.00; DARE 58 20.00; DARE 87 2.00; DARE 54.60 100.00; DARE 14 224.84; AVERE 20 1346.84 |
| 2027-08-16 | F-27 | DARE 20 1346.84; AVERE 10 1346.84 |
| 2027-08-16 | RIC-DID-27 | Controllo documentale; nessuna scrittura |

Saldi finali (Dare positivo, Avere negativo): 10: 48653.16, 14: 224.84, 20: 0.00, 30: -50000.00, 54: 1000.00, 58: 20.00, 87: 2.00, 54.60: 100.00.

## 28 — Autovettura aziendale: IVA parziale e costo cespite
Laboratorio: iva; matrice: 3.6.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-01-02 | F-AUTO | DARE 01.20 22640.00; DARE 14 1760.00; AVERE 20 24400.00 |
| 2027-01-20 | F-AUTO | DARE 20 24400.00; AVERE 10 24400.00 |
| 2027-12-31 | AMM-AUTO | DARE 50 4528.00; AVERE 02.20 4528.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 25600.00, 14: 1760.00, 20: 0.00, 30: -50000.00, 50: 4528.00, 01.20: 22640.00, 02.20: -4528.00.

## 29 — Acconto IVA a debito: tre metodi e scomputo
Laboratorio: iva; matrice: 8.4.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-12-10 | F-29 | DARE 10 30500.00; AVERE 40 25000.00; AVERE 21 5500.00 |
| 2027-12-21 | A-29 | DARE 54 5000.00; DARE 14 1100.00; AVERE 10 6100.00 |
| 2027-12-27 | F24-ACC-29 | DARE 25.10 3520.00; AVERE 10 3520.00 |
| 2028-01-17 | F24-LIQ-29 | DARE 21 5500.00; AVERE 14 1100.00; AVERE 25.10 3520.00; AVERE 10 880.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 70000.00, 14: 0.00, 21: 0.00, 30: -50000.00, 40: -25000.00, 54: 5000.00, 25.10: 0.00.

## 30 — Incasso POS e accredito netto
Laboratorio: banca; matrice: 5.11.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-03-05 | POS-30 | DARE 11.40 610.00; AVERE 40 500.00; AVERE 21 110.00 |
| 2027-03-07 | POS-30 | DARE 10 603.90; DARE 58 6.10; AVERE 11.40 610.00 |
| 2027-03-07 | RIC-DID-30 | Controllo documentale; nessuna scrittura |

Saldi finali (Dare positivo, Avere negativo): 10: 50603.90, 21: -110.00, 30: -50000.00, 40: -500.00, 58: 6.10, 11.40: 0.00.

## 31 — Fido bancario: estratto trimestrale
Laboratorio: banca; matrice: 5.8.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-01-02 | DID-V31-1/2027 | DARE 10 10000.00; AVERE 36.10 10000.00 |
| 2027-02-01 | DID-V31-2/2027 | DARE 36.10 5000.00; AVERE 10 5000.00 |
| 2027-04-02 | DID-V31-3/2027 | DARE 60 98.63; DARE 58 25.00; AVERE 10 123.63 |
| 2027-04-02 | DID-V31-4/2027 | DARE 36.10 5000.00; AVERE 10 5000.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 49876.37, 30: -50000.00, 58: 25.00, 60: 98.63, 36.10: 0.00.

## 32 — Credito IVA annuale destinato a compensazione
Laboratorio: banca; matrice: 5.9.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 25.20 6000.00; AVERE 23 4500.00; AVERE 30 1500.00 |
| 2027-04-01 | CREDITO-32 | DARE 14.10 4500.00; AVERE 25.20 4500.00 |
| 2027-04-16 | CREDITO-32 | DARE 23 4500.00; AVERE 14.10 4500.00 |
| 2027-04-17 | CREDITO-32 | Controllo documentale; nessuna scrittura |

Saldi finali (Dare positivo, Avere negativo): 10: 50000.00, 23: 0.00, 30: -51500.00, 25.20: 1500.00, 14.10: 0.00.

## 33 — Credito IVA chiesto a rimborso
Laboratorio: banca; matrice: 5.9.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 25.20 8000.00; AVERE 30 8000.00 |
| 2027-04-01 | CREDITO-33 | DARE 25.30 6000.00; AVERE 25.20 6000.00 |
| 2027-09-10 | CREDITO-33 | DARE 10 6000.00; AVERE 25.30 6000.00 |
| 2027-09-10 | RIC-DID-33 | Controllo documentale; nessuna scrittura |

Saldi finali (Dare positivo, Avere negativo): 10: 56000.00, 30: -58000.00, 25.20: 2000.00, 25.30: 0.00.

## 34 — Finanziamento soci infruttifero e rimborso
Laboratorio: banca; matrice: 5.10.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-02-02 | SOC-34 | DARE 10 12000.00; AVERE 37.20 12000.00 |
| 2027-06-02 | SOC-34 | DARE 37.20 5000.00; AVERE 10 5000.00 |
| 2027-10-02 | SOC-34 | DARE 37.20 7000.00; AVERE 10 7000.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 50000.00, 30: -50000.00, 37.20: 0.00.

## 35 — Ratei 13ª, 14ª e ferie residue
Laboratorio: personale; matrice: 4.4.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-12-31 | ASS-35 | DARE 80 2260.00; DARE 81 678.00; AVERE 27.20 2260.00; AVERE 28 678.00 |
| 2028-06-30 | ASS-35 | DARE 27.20 2260.00; AVERE 27 1582.00; AVERE 29 452.00; AVERE 28 226.00 |
| 2028-06-30 | DID-V35-3/2027 | DARE 27 1582.00; AVERE 10 1582.00 |
| 2028-07-17 | DID-V35-4/2027 | DARE 29 452.00; DARE 28 904.00; AVERE 10 1356.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 47062.00, 27: 0.00, 28: 0.00, 29: 0.00, 30: -50000.00, 80: 2260.00, 81: 678.00, 27.20: 0.00.

## 36 — INAIL: regolazione e rata anticipata
Laboratorio: personale; matrice: 4.5.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 30 200.00; AVERE 24 200.00 |
| 2027-02-10 | REG-36 | Controllo documentale; nessuna scrittura |
| 2027-02-16 | F24-36 | DARE 24 200.00; DARE 24.10 1100.00; AVERE 10 1300.00 |
| 2027-12-31 | ASS-36 | DARE 81 1100.00; AVERE 24.10 1100.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 48700.00, 24: 0.00, 30: -49800.00, 81: 1100.00, 24.10: 0.00.

## 37 — Liquidazione TFR alla cessazione
Laboratorio: personale; matrice: 4.6.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 30 9000.00; AVERE 31 9000.00 |
| 2027-09-10 | TFR-37 | DARE 31 9000.00; AVERE 27 7200.00; AVERE 29 1800.00 |
| 2027-09-15 | TFR-37 | DARE 27 7200.00; AVERE 10 7200.00 |
| 2027-10-18 | DID-V37-3/2027 | DARE 29 1800.00; AVERE 10 1800.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 41000.00, 27: 0.00, 29: 0.00, 30: -41000.00, 31: 0.00.

## 38 — Anticipo TFR autorizzato
Laboratorio: personale; matrice: 4.6.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 30 10000.00; AVERE 31 10000.00 |
| 2027-09-10 | TFR-38 | DARE 31 3000.00; AVERE 27 2400.00; AVERE 29 600.00 |
| 2027-09-15 | TFR-38 | DARE 27 2400.00; AVERE 10 2400.00 |
| 2027-10-18 | DID-V38-3/2027 | DARE 29 600.00; AVERE 10 600.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 47000.00, 27: 0.00, 29: 0.00, 30: -40000.00, 31: -7000.00.

## 39 — Trasferte, chilometri e buoni pasto
Laboratorio: personale; matrice: 4.7.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-04-04 | DID-V39-1/2027 | DARE 09.40 150.00; AVERE 10 150.00 |
| 2027-04-15 | NOTA-39 | DARE 54.40 268.00; AVERE 09.40 150.00; AVERE 27 118.00 |
| 2027-04-20 | NOTA-39 | DARE 27 118.00; AVERE 10 118.00 |
| 2027-04-30 | DID-V39-4/2027 | DARE 80.20 100.00; AVERE 10 100.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 49632.00, 27: 0.00, 30: -50000.00, 09.40: 0.00, 54.40: 268.00, 80.20: 100.00.

## 40 — Malattia anticipata per INPS e conguaglio
Laboratorio: personale; matrice: 4.8.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-06-30 | CED-40 | DARE 80 1600.00; DARE 09.50 240.00; DARE 81 500.00; AVERE 27 1540.00; AVERE 29 200.00; AVERE 28 600.00 |
| 2027-07-02 | CED-40 | DARE 27 1540.00; AVERE 10 1540.00 |
| 2027-07-16 | F24-40 | DARE 28 600.00; DARE 29 200.00; AVERE 09.50 240.00; AVERE 10 560.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 47900.00, 27: 0.00, 28: 0.00, 29: 0.00, 30: -50000.00, 80: 1600.00, 81: 500.00, 09.50: 0.00.

## 41 — Maternità anticipata per INPS e conguaglio
Laboratorio: personale; matrice: 4.8.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-06-30 | CED-41 | DARE 80 1300.00; DARE 09.50 500.00; DARE 81 500.00; AVERE 27 1500.00; AVERE 29 200.00; AVERE 28 600.00 |
| 2027-07-02 | CED-41 | DARE 27 1500.00; AVERE 10 1500.00 |
| 2027-07-16 | F24-41 | DARE 28 600.00; DARE 29 200.00; AVERE 09.50 500.00; AVERE 10 300.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 48200.00, 27: 0.00, 28: 0.00, 29: 0.00, 30: -50000.00, 80: 1300.00, 81: 500.00, 09.50: 0.00.

## 42 — Auto in uso promiscuo al dipendente: fringe benefit
Laboratorio: personale; matrice: 4.9.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-11-30 | CED-42 | DARE 80 2000.00; DARE 81 600.00; AVERE 27 1437.48; AVERE 29 350.00; AVERE 28 812.52 |
| 2027-12-02 | CED-42 | DARE 27 1437.48; AVERE 10 1437.48 |
| 2027-12-16 | DID-V42-3/2027 | DARE 28 812.52; DARE 29 350.00; AVERE 10 1162.52 |

Saldi finali (Dare positivo, Avere negativo): 10: 47400.00, 27: 0.00, 28: 0.00, 29: 0.00, 30: -50000.00, 80: 2000.00, 81: 600.00.

## 43 — Professionista UE in euro: TD17
Laboratorio: iva; matrice: 1.11.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-05-04 | FR-43 | DARE 54 2000.00; AVERE 20 2000.00 |
| 2027-05-04 | TD17-FR-43 | DARE 14 440.00; AVERE 21 440.00 |
| 2027-05-20 | FR-43 | DARE 20 2000.00; AVERE 10 2000.00 |
| 2027-06-16 | DID-V43-4/2027 | DARE 21 440.00; AVERE 14 440.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 48000.00, 14: 0.00, 20: 0.00, 21: 0.00, 30: -50000.00, 54: 2000.00.

## 44 — Importazione extra-UE: dogana e spedizioniere
Laboratorio: iva; matrice: 3.4.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-06-01 | IMP-44 | DARE 12 10000.00; AVERE 20 10000.00 |
| 2027-06-05 | MRN-DID-44 | DARE 12 500.00; DARE 14 2420.00; AVERE 20.30 2920.00 |
| 2027-06-08 | SPD-44 | DARE 20.30 2920.00; DARE 12 500.00; AVERE 20 3420.00 |
| 2027-06-18 | IMP-44 | DARE 20 10000.00; AVERE 10 10000.00 |
| 2027-06-20 | SPD-44 | DARE 20 3420.00; AVERE 10 3420.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 36580.00, 12: 11000.00, 14: 2420.00, 20: 0.00, 30: -50000.00, 20.30: 0.00.

## 45 — Macchinario distrutto e indennizzo assicurativo
Laboratorio: cespiti; matrice: 6.3.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 01 10000.00; AVERE 02 4000.00; AVERE 30 6000.00 |
| 2027-03-15 | DID-V45-1/2027 | DARE 50 500.00; AVERE 02 500.00 |
| 2027-03-15 | DID-V45-2/2027 | DARE 02 4500.00; DARE 85 5500.00; AVERE 01 10000.00 |
| 2027-04-04 | DID-V45-3/2027 | DARE 09 4000.00; AVERE 84 4000.00 |
| 2027-04-20 | DID-V45-4/2027 | DARE 10 4000.00; AVERE 09 4000.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 54000.00, 30: -56000.00, 50: 500.00, 84: -4000.00, 85: 5500.00, 01: 0.00, 02: 0.00, 09: 0.00.

## 46 — Credito imposta investimenti: caso ipotetico
Laboratorio: cespiti; matrice: 6.4.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 30 1000.00; AVERE 23 1000.00 |
| 2027-01-02 | DID-V46-1/2027 | DARE 01 20000.00; DARE 14 4400.00; AVERE 20 24400.00 |
| 2027-01-15 | DID-V46-2/2027 | DARE 20 24400.00; AVERE 10 24400.00 |
| 2027-02-01 | DID-V46-3/2027 | DARE 17.30 4000.00; AVERE 34 4000.00 |
| 2027-12-16 | DID-V46-4/2027 | DARE 23 1000.00; AVERE 17.30 1000.00 |
| 2027-12-31 | DID-V46-5/2027 | DARE 50 5000.00; AVERE 02 5000.00; DARE 34 1000.00; AVERE 84.10 1000.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 25600.00, 14: 4400.00, 20: 0.00, 23: 0.00, 30: -49000.00, 34: -3000.00, 50: 5000.00, 01: 20000.00, 17.30: 3000.00, 02: -5000.00, 84.10: -1000.00.

## 47 — Contributo pubblico in conto impianti
Laboratorio: cespiti; matrice: 6.5.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 01 30000.00; AVERE 30 30000.00 |
| 2027-02-01 | DID-V47-1/2027 | DARE 09.60 12000.00; AVERE 34 12000.00 |
| 2027-03-10 | DID-V47-2/2027 | DARE 10 12000.00; AVERE 09.60 12000.00 |
| 2027-12-31 | DID-V47-3/2027 | DARE 50 6000.00; AVERE 02 6000.00; DARE 34 2400.00; AVERE 84.10 2400.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 62000.00, 30: -80000.00, 34: -9600.00, 50: 6000.00, 01: 30000.00, 09.60: 0.00, 02: -6000.00, 84.10: -2400.00.

## 48 — Manutenzione straordinaria capitalizzata su bene esistente
Laboratorio: cespiti; matrice: 6.6.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 01 18000.00; AVERE 02 6000.00; AVERE 30 12000.00 |
| 2027-01-02 | DID-V48-1/2027 | DARE 01 6000.00; DARE 14 1320.00; AVERE 20 7320.00 |
| 2027-01-20 | DID-V48-2/2027 | DARE 20 7320.00; AVERE 10 7320.00 |
| 2027-12-31 | DID-V48-3/2027 | DARE 50 4500.00; AVERE 02 4500.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 42680.00, 14: 1320.00, 20: 0.00, 30: -62000.00, 50: 4500.00, 01: 24000.00, 02: -10500.00.

## 49 — Svalutazione durevole OIC 9 e nuova quota
Laboratorio: cespiti; matrice: 6.7.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 01 20000.00; AVERE 02 8000.00; AVERE 30 12000.00 |
| 2027-12-31 | DID-V49-1/2027 | DARE 50 2000.00; AVERE 02 2000.00 |
| 2027-12-31 | DID-V49-2/2027 | DARE 89.30 3000.00; AVERE 02.90 3000.00 |
| 2028-12-31 | DID-V49-3/2027 | DARE 50 1750.00; AVERE 02 1750.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 50000.00, 30: -62000.00, 50: 3750.00, 01: 20000.00, 02: -11750.00, 89.30: 3000.00, 02.90: -3000.00.

## 50 — Fatture da emettere per servizi di competenza
Laboratorio: bilancio; matrice: 7.1.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-12-31 | SERV-50 | DARE 11.50 3000.00; AVERE 44 3000.00 |
| 2028-01-08 | SERV-50 | DARE 11 3660.00; AVERE 11.50 3000.00; AVERE 21 660.00 |
| 2028-01-20 | SERV-50 | DARE 10 3660.00; AVERE 11 3660.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 53660.00, 11: 0.00, 21: -660.00, 30: -50000.00, 44: -3000.00, 11.50: 0.00.

## 51 — Fatture da ricevere per servizi di competenza
Laboratorio: bilancio; matrice: 7.1.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-12-31 | CONS-51 | DARE 54 2400.00; AVERE 22 2400.00 |
| 2028-01-08 | CONS-51 | DARE 22 2400.00; DARE 14 528.00; AVERE 20 2928.00 |
| 2028-01-20 | CONS-51 | DARE 20 2928.00; AVERE 10 2928.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 47072.00, 14: 528.00, 20: 0.00, 22: 0.00, 30: -50000.00, 54: 2400.00.

## 52 — Fondo rischi causa legale: utilizzo e rilascio
Laboratorio: bilancio; matrice: 7.7.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-12-31 | DID-V52-1/2027 | DARE 89.40 8000.00; AVERE 39.60 8000.00 |
| 2028-06-10 | DID-V52-2/2027 | DARE 39.60 6000.00; AVERE 20 6000.00 |
| 2028-06-20 | DID-V52-3/2027 | DARE 20 6000.00; AVERE 10 6000.00 |
| 2028-06-30 | DID-V52-4/2027 | DARE 39.60 2000.00; AVERE 84 2000.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 44000.00, 20: 0.00, 30: -50000.00, 84: -2000.00, 89.40: 8000.00, 39.60: 0.00.

## 53 — Distribuzione dividendi: riserva e ritenuta
Laboratorio: bilancio; matrice: 7.9.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 30 13000.00; AVERE 32 13000.00 |
| 2027-04-20 | DEL-53 | DARE 32 13000.00; AVERE 33 650.00; AVERE 27.30 10000.00; AVERE 30.10 2350.00 |
| 2027-05-10 | DEL-53 | DARE 27.30 10000.00; AVERE 10 7400.00; AVERE 29.30 2600.00 |
| 2027-07-16 | DID-V53-3/2027 | DARE 29.30 2600.00; AVERE 10 2600.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 40000.00, 30: -37000.00, 32: 0.00, 33: -650.00, 27.30: 0.00, 30.10: -2350.00, 29.30: 0.00.

## 54 — Imposte differite passive e riversamento
Laboratorio: bilancio; matrice: 7.10.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-12-31 | DID-V54-1/2027 | DARE 51 1200.00; AVERE 39.70 1200.00 |
| 2028-12-31 | DID-V54-2/2027 | DARE 39.70 480.00; AVERE 51 480.00 |
| 2029-12-31 | DID-V54-3/2027 | DARE 39.70 720.00; AVERE 51 720.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 50000.00, 30: -50000.00, 51: 0.00, 39.70: 0.00.

## 55 — Copertura perdita: riserva, rinvio e apporto soci
Laboratorio: bilancio; matrice: 7.11.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 32 6000.00; AVERE 30.10 2000.00; AVERE 30 4000.00 |
| 2027-04-20 | DID-V55-1/2027 | DARE 30.10 2000.00; DARE 32.10 4000.00; AVERE 32 6000.00 |
| 2027-06-15 | DID-V55-2/2027 | DARE 10 4000.00; AVERE 30.20 4000.00 |
| 2027-06-30 | DID-V55-3/2027 | DARE 30.20 4000.00; AVERE 32.10 4000.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 54000.00, 30: -54000.00, 32: 0.00, 30.10: 0.00, 32.10: 0.00, 30.20: 0.00.

## 56 — LIPE e dichiarazione IVA annuale: schemi dai registri
Laboratorio: bilancio; matrice: 8.5.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-03-31 | DID-V56-1/2027 | DARE 10 7320.00; AVERE 40 6000.00; AVERE 21 1320.00; DARE 54 2000.00; DARE 14 440.00; AVERE 10 2440.00 |
| 2027-04-16 | DID-V56-2/2027 | DARE 21 1320.00; AVERE 14 440.00; AVERE 10 880.00 |
| 2027-06-30 | DID-V56-3/2027 | DARE 10 1220.00; AVERE 40 1000.00; AVERE 21 220.00; DARE 54 3000.00; DARE 14 660.00; AVERE 10 3660.00 |
| 2027-07-16 | DID-V56-4/2027 | DARE 21 220.00; DARE 25 440.00; AVERE 14 660.00 |
| 2027-12-31 | DID-V56-5/2027 | DARE 25.20 440.00; AVERE 25 440.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 51560.00, 14: 0.00, 21: 0.00, 25: 0.00, 30: -50000.00, 40: -7000.00, 54: 5000.00, 25.20: 440.00.

## 57 — Prova · Due professionisti, profili diversi
Laboratorio: casi; matrice: prova in autonomia.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-09-01 | DID-V57-1/2027 | DARE 54 1560.00; DARE 14 343.20; AVERE 20 1903.20 |
| 2027-09-02 | DID-V57-2/2027 | DARE 54 900.00; DARE 87 2.00; AVERE 20 902.00 |
| 2027-09-20 | DID-V57-3/2027 | DARE 20 2805.20; AVERE 29.10 312.00; AVERE 10 2493.20 |
| 2027-10-18 | DID-V57-4/2027 | DARE 29.10 312.00; AVERE 10 312.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 47194.80, 14: 343.20, 20: 0.00, 30: -50000.00, 54: 2460.00, 87: 2.00, 29.10: 0.00.

## 58 — Prova · Vendita, acquisto e liquidazione
Laboratorio: iva; matrice: prova in autonomia.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-09-01 | DID-V58-1/2027 | DARE 10 2196.00; AVERE 40 1800.00; AVERE 21 396.00 |
| 2027-09-10 | DID-V58-2/2027 | DARE 54 500.00; DARE 14 110.00; AVERE 10 610.00 |
| 2027-10-18 | DID-V58-3/2027 | DARE 21 396.00; AVERE 14 110.00; AVERE 10 286.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 51300.00, 14: 0.00, 21: 0.00, 30: -50000.00, 40: -1800.00, 54: 500.00.

## 59 — Prova · Estratto gestore e rimborso socio
Laboratorio: banca; matrice: prova in autonomia.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 11.40 980.00; DARE 30 1020.00; AVERE 37.20 2000.00 |
| 2027-11-02 | DID-V59-1/2027 | DARE 10 970.20; DARE 58 9.80; AVERE 11.40 980.00 |
| 2027-11-15 | DID-V59-2/2027 | DARE 37.20 2000.00; AVERE 10 2000.00 |
| 2027-11-15 | RIC-DID-59 | Controllo documentale; nessuna scrittura |

Saldi finali (Dare positivo, Avere negativo): 10: 48970.20, 30: -48980.00, 58: 9.80, 11.40: 0.00, 37.20: 0.00.

## 60 — Prova · Nota spese e saldo TFR
Laboratorio: personale; matrice: prova in autonomia.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 09.40 100.00; DARE 30 1900.00; AVERE 31 2000.00 |
| 2027-10-03 | DID-V60-1/2027 | DARE 54.40 280.00; AVERE 09.40 100.00; AVERE 10 180.00 |
| 2027-10-15 | DID-V60-2/2027 | DARE 31 2000.00; AVERE 10 1600.00; AVERE 29 400.00 |
| 2027-11-16 | DID-V60-3/2027 | DARE 29 400.00; AVERE 10 400.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 47820.00, 29: 0.00, 30: -48100.00, 31: 0.00, 09.40: 0.00, 54.40: 280.00.

## 61 — Prova · Intervento e quota ammortamento
Laboratorio: cespiti; matrice: prova in autonomia.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00; DARE 01 12000.00; AVERE 02 3000.00; AVERE 30 9000.00 |
| 2027-01-02 | DID-V61-1/2027 | DARE 01 3000.00; DARE 14 660.00; AVERE 20 3660.00 |
| 2027-02-01 | DID-V61-2/2027 | DARE 20 3660.00; AVERE 10 3660.00 |
| 2027-12-31 | DID-V61-3/2027 | DARE 50 4000.00; AVERE 02 4000.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 46340.00, 14: 660.00, 20: 0.00, 30: -59000.00, 50: 4000.00, 01: 15000.00, 02: -7000.00.

## 62 — Prova · Fondo rischi e fattura da ricevere
Laboratorio: bilancio; matrice: prova in autonomia.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-12-31 | DID-V62-1/2027 | DARE 89.40 2500.00; AVERE 39.60 2500.00 |
| 2027-12-31 | DID-V62-2/2027 | DARE 54 1800.00; AVERE 22 1800.00 |
| 2028-01-08 | DID-V62-3/2027 | DARE 22 1800.00; DARE 14 396.00; AVERE 20 2196.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 50000.00, 14: 396.00, 20: -2196.00, 22: 0.00, 30: -50000.00, 54: 1800.00, 89.40: 2500.00, 39.60: -2500.00.

## 63 — Occasionale: lettera e comunicazione preventiva
Laboratorio: casi; matrice: 1.5.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-03-09 | OCC-63 | Controllo documentale; nessuna scrittura |
| 2027-03-12 | OCC-63 | DARE 54 2000.00; AVERE 20 2000.00 |
| 2027-03-20 | OCC-63 | DARE 20 2000.00; DARE 81 337.20; AVERE 29.10 400.00; AVERE 28 505.80; AVERE 10 1431.40 |
| 2027-04-16 | DID-V63-4/2027 | DARE 29.10 400.00; DARE 28 505.80; AVERE 10 905.80 |

Saldi finali (Dare positivo, Avere negativo): 10: 47662.80, 20: 0.00, 28: 0.00, 30: -50000.00, 54: 2000.00, 81: 337.20, 29.10: 0.00.

## 64 — Agente plurimandatario: massimale e scaglioni FIRR
Laboratorio: casi; matrice: 1.6.

| Data | Documento | Scrittura attesa |
|---|---|---|
| 2027-01-01 | Apertura | DARE 10 50000.00; AVERE 30 50000.00 |
| 2027-12-01 | AG-64 | DARE 57 3000.00; DARE 14 660.00; AVERE 26 3660.00 |
| 2027-12-10 | AG-64 | DARE 26 3660.00; DARE 81.10 125.63; AVERE 28.10 251.26; AVERE 29.10 345.00; AVERE 10 3189.37 |
| 2027-12-31 | DID-V64-3/2027 | DARE 81.20 740.00; AVERE 28.20 740.00 |
| 2028-01-17 | DID-V64-4/2027 | DARE 29.10 345.00; AVERE 10 345.00 |
| 2028-02-21 | DID-V64-5/2027 | DARE 28.10 251.26; AVERE 10 251.26 |
| 2028-03-31 | DID-V64-6/2027 | DARE 28.20 740.00; AVERE 10 740.00 |

Saldi finali (Dare positivo, Avere negativo): 10: 45474.37, 14: 660.00, 26: 0.00, 30: -50000.00, 57: 3000.00, 81.10: 125.63, 28.10: 0.00, 29.10: 0.00, 81.20: 740.00, 28.20: 0.00.
