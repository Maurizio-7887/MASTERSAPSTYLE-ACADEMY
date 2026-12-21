# Ragioneria avanzata Firenze: stato

Ramo `feature/amministrazione5-varianti-claude`, partito da `872bc80` (lavoro di ChatGPT). 21/12/2026.
Sei laboratori, 60 casi guidati e 6 prove finali, più tre pagine nuove nel gestionale. Dicembre, Magazziniere 5.0 e Aziende di servizi restano come prima.
**Non pubblicato**: servono l'approvazione di Maurizio e il merge.

## Matrice delle 41 righe P/N

"Fatto" significa casistica operativa nello scenario simulato, non certificazione fiscale. Le casistiche sono volutamente autonome, non nuove funzioni universali del gestionale centrale.

41 fatto, 0 parziale, 0 non fatto.

| ID | Variante | Pacchetto | Stato | Realizzazione / limiti |
|---|---|---:|---|---|
| 1.2 | Professionista iscritto alla Gestione separata INPS con rivalsa 4% | 1 | fatto | Caso 4 + 5; rivalsa separata anche in FIN. Ritenuta 416 invece di 400. |
| 1.3 | Consulente forfettario senza cassa | 1 | fatto | Casi 6 e 18; RF19, N2.2, bollo addebitato o a carico del professionista, chiusura senza F24. |
| 1.4 | Consulente forfettario con rivalsa INPS o cassa | 1 | fatto | Casi 7 e 8; cassa e rivalsa distinte; netto identico nel documento, spiegazione fiscale. |
| 1.5 | Prestazione occasionale (senza partita IVA) | 1 | fatto | Caso 63: Occasionale: lettera e comunicazione preventiva. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 1.6 | Agente di commercio: provvigioni, ritenuta, Enasarco, FIRR | 1 | fatto | Casi 11–13, 64 e 65: ritenuta 50%/20%, massimale, minimale con conguaglio per trimestri, monomandatario e plurimandatario, scaglioni FIRR. |
| 1.7 | Parcella con spese anticipate in nome e per conto del cliente | 1 | fatto | Casi 15 e 16; anticipazioni documentate e spese generali distinte. |
| 1.9 | Compenso dell'amministratore con contributi in Gestione separata | 1 | fatto | Caso 17; 700,60 INPS, netto 1.360,18, F24 e mastrini chiusi. |
| 1.11 | Professionista UE (servizi generici, integrazione TD17) | 5 | fatto | Caso 43: Professionista UE in euro: TD17. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 2.8 | Vendita a esportatore abituale con dichiarazione d'intento | 2 | fatto | Caso 20 e, nell'ERP, Tesoreria e finanza → Dichiarazioni d'intento: protocollo, anno, revoca, capienza, blocco, fattura N3.5 con XML e bollo. |
| 2.9 | Vendita di rottami ferrosi in reverse charge (art. 74) | 2 | fatto | Caso 21: Vendita di rottami ferrosi N6.1. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 2.10 | Posa in subappalto in reverse charge edilizia (art. 17) | 2 | fatto | Caso 23: Subappalto edile qualificato N6.3. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 2.11 | Omaggi a clienti (beni prodotti o acquistati) | 2 | fatto | Caso 24: Omaggio di beni prodotti – autofattura senza rivalsa; Caso 25: Omaggi acquistati, beni estranei all’attività. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 2.12 | Aliquote ridotte, operazioni esenti (art. 10) e fuori campo | 2 | fatto | Caso 19: Registri IVA e trattamenti: vendita multi-aliquota. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 3.4 | Importazione extra-UE con bolla doganale | 5 | fatto | Caso 44: Importazione extra-UE: dogana e spedizioniere. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 3.5 | Acquisto di rottami o beni in reverse charge interno | 2 | fatto | Caso 22: Acquisto rottami e integrazione TD16. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 3.6 | Auto aziendale: IVA detraibile al 40%, costi deducibili al 20%, carburante | 2 | fatto | Caso 28 e, nell'ERP, Cespiti → Fascicolo dell'auto: acquisto, carburante, officina, assicurazione, ammortamento, quota deducibile, effetto sull'IRES. |
| 3.7 | Telefonia, spese di rappresentanza, omaggi ricevuti | 2 | fatto | Caso 26: Omaggio ricevuto da fornitore. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 3.9 | Fattura del fornitore con bollo e spese d'incasso addebitate | 2 | fatto | Caso 27: Fattura fornitore con bollo e spese d’incasso. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 4.4 | Ratei di tredicesima e quattordicesima, ferie non godute a fine anno | 4 | fatto | Caso 35: Ratei 13ª, 14ª e ferie residue. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 4.5 | INAIL: autoliquidazione, acconto e regolazione | 4 | fatto | Caso 36: INAIL: regolazione e rata anticipata. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 4.6 | Liquidazione o anticipo del TFR | 4 | fatto | Caso 37: Liquidazione TFR alla cessazione; Caso 38: Anticipo TFR autorizzato. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 4.7 | Trasferte, rimborsi chilometrici, buoni pasto | 4 | fatto | Caso 39: Trasferte, chilometri e buoni pasto. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 4.8 | Malattia e maternità anticipate per conto dell'INPS e conguaglio | 4 | fatto | Caso 40: Malattia anticipata per INPS e conguaglio; Caso 41: Maternità anticipata per INPS e conguaglio. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 4.9 | Fringe benefit dell'auto in uso promiscuo | 4 | fatto | Caso 42: Auto in uso promiscuo al dipendente: fringe benefit. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 5.8 | Interessi e commissioni trimestrali sul fido | 3 | fatto | Caso 31: Fido bancario: estratto trimestrale. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 5.9 | Compensazione in F24 o rimborso del credito IVA | 3 | fatto | Caso 32: Credito IVA annuale destinato a compensazione; Caso 33: Credito IVA chiesto a rimborso. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 5.10 | Finanziamento soci infruttifero e rimborso | 3 | fatto | Caso 34: Finanziamento soci infruttifero e rimborso. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 5.11 | Incassi con POS o carta e relative commissioni | 3 | fatto | Caso 30: Incasso POS e accredito netto. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 6.3 | Cespite distrutto o rubato con indennizzo dell'assicurazione | 6 | fatto | Caso 45: Macchinario distrutto e indennizzo assicurativo. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 6.4 | Credito d'imposta per investimenti (Transizione 4.0/5.0) con risconto | 6 | fatto | Caso 46: Credito imposta investimenti: caso ipotetico. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 6.5 | Contributo pubblico in conto impianti | 6 | fatto | Caso 47: Contributo pubblico in conto impianti. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 6.6 | Manutenzione straordinaria che aumenta il valore del cespite | 6 | fatto | Caso 48: Manutenzione straordinaria capitalizzata su bene esistente. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 6.7 | Svalutazione per perdita durevole di valore | 6 | fatto | Caso 49: Svalutazione durevole OIC 9 e nuova quota. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 7.1 | Ratei e risconti, fatture da ricevere e da emettere | 7 | fatto | Casi 50 e 51 e, nell'ERP, Chiusura → Fatture da emettere e da ricevere: stanziamento, fattura collegata una sola volta, solo la differenza nel nuovo anno, storno. |
| 7.7 | Fondo garanzia prodotti e fondo rischi | 7 | fatto | Caso 52: Fondo rischi causa legale: utilizzo e rilascio. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 7.9 | Distribuzione dei dividendi con ritenuta | 7 | fatto | Caso 53: Distribuzione dividendi: riserva e ritenuta. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 7.10 | Imposte differite passive | 7 | fatto | Caso 54: Imposte differite passive e riversamento. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 7.11 | Copertura della perdita d'esercizio | 7 | fatto | Caso 55: Copertura perdita: riserva, rinvio e apporto soci. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 8.3 | Registri IVA delle vendite e degli acquisti | 2 | fatto | Caso 19: Registri IVA e trattamenti: vendita multi-aliquota. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 8.4 | Acconto IVA di dicembre | 2 | fatto | Caso 29: Acconto IVA a debito: tre metodi e scomputo. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 8.5 | Comunicazione delle liquidazioni e schema della dichiarazione annuale | 7 | fatto | Casi 56 (due LIPE trimestrali con i righi del quadro VP) e 66 (dichiarazione annuale, giroconto, soglia, uso del credito), riconciliati con i conti. Non sono file per l'invio. |

## Documenti collegati

- `VARIANTI_RELAZIONE_FINALE.md`: che cosa è stato fatto, collaudi, limiti.
- `VARIANTI_DA_APPROVARE.md`: decisioni fiscali da prendere prima di usarlo in aula.
- `VARIANTI_PARAMETRI.md`: ogni percentuale e soglia, con la fonte.
- `VARIANTI_CASI_19_66.md`: scritture attese, soluzioni delle prove comprese.
- `VARIANTI_AMMINISTRAZIONE5_chatgpt.md`: relazione originale di ChatGPT, superata dove non coincide.
