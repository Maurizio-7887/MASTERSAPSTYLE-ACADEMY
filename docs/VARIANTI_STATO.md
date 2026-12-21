# Ragioneria avanzata Firenze – stato per Claude

Base 88b01fdf5591d229d21182a7a39b822d2c3da6e4, ramo feature/amministrazione5-varianti-chatgpt.
Data 21/12/2026. **Implementazione didattica estesa, da validare prima del rilascio**. Sei laboratori, 58 casi guidati e sei prove in autonomia. Il percorso di Dicembre e il laboratorio servizi restano separati. Parametri 2027 da approvare.

## Matrice delle 41 righe P/N

"Fatto" significa casistica operativa nello scenario simulato, non certificazione fiscale. Le casistiche sono volutamente autonome, non nuove funzioni universali del gestionale centrale.

36 fatto, 5 parziale, 0 non fatto.

| ID | Variante | Pacchetto | Stato | Realizzazione / limiti |
|---|---|---:|---|---|
| 1.2 | Professionista iscritto alla Gestione separata INPS con rivalsa 4% | 1 | fatto | Caso 4 + 5; rivalsa separata anche in FIN. Ritenuta 416 invece di 400. |
| 1.3 | Consulente forfettario senza cassa | 1 | fatto | Casi 6 e 18; RF19, N2.2, bollo addebitato o a carico del professionista, chiusura senza F24. |
| 1.4 | Consulente forfettario con rivalsa INPS o cassa | 1 | fatto | Casi 7 e 8; cassa e rivalsa distinte; netto identico nel documento, spiegazione fiscale. |
| 1.5 | Prestazione occasionale (senza partita IVA) | 1 | fatto | Caso 63: Occasionale: lettera e comunicazione preventiva. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 1.6 | Agente di commercio: provvigioni, ritenuta, Enasarco, FIRR | 1 | parziale | Caso 64: Agente plurimandatario: massimale e scaglioni FIRR. Massimale e scaglioni FIRR esercitati; minimale indicato ma manca scenario di conguaglio sotto minimo e variazione durata/mandato. |
| 1.7 | Parcella con spese anticipate in nome e per conto del cliente | 1 | fatto | Casi 15 e 16; anticipazioni documentate e spese generali distinte. |
| 1.9 | Compenso dell'amministratore con contributi in Gestione separata | 1 | fatto | Caso 17; 700,60 INPS, netto 1.360,18, F24 e mastrini chiusi. |
| 1.11 | Professionista UE (servizi generici, integrazione TD17) | 5 | fatto | Caso 43: Professionista UE in euro: TD17. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 2.8 | Vendita a esportatore abituale con dichiarazione d'intento | 2 | parziale | Caso 20: Dichiarazione d’intento: plafond residuo. Validazione, plafond e blocco nel fascicolo autonomo: non è una anagrafica generalista utilizzabile in tutte le fatture ERP. |
| 2.9 | Vendita di rottami ferrosi in reverse charge (art. 74) | 2 | fatto | Caso 21: Vendita di rottami ferrosi N6.1. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 2.10 | Posa in subappalto in reverse charge edilizia (art. 17) | 2 | fatto | Caso 23: Subappalto edile qualificato N6.3. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 2.11 | Omaggi a clienti (beni prodotti o acquistati) | 2 | fatto | Caso 24: Omaggio di beni prodotti – autofattura senza rivalsa; Caso 25: Omaggi acquistati, beni estranei all’attività. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 2.12 | Aliquote ridotte, operazioni esenti (art. 10) e fuori campo | 2 | fatto | Caso 19: Registri IVA e trattamenti: vendita multi-aliquota. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 3.4 | Importazione extra-UE con bolla doganale | 5 | fatto | Caso 44: Importazione extra-UE: dogana e spedizioniere. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 3.5 | Acquisto di rottami o beni in reverse charge interno | 2 | fatto | Caso 22: Acquisto rottami e integrazione TD16. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 3.6 | Auto aziendale: IVA detraibile al 40%, costi deducibili al 20%, carburante | 2 | parziale | Caso 28: Autovettura aziendale: IVA parziale e costo cespite. Auto e deducibilità in scenario semplificato, il carburante rimane nel percorso originale: manca unico fascicolo collegato con tutti i costi. |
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
| 7.1 | Ratei e risconti, fatture da ricevere e da emettere | 7 | parziale | Caso 50: Fatture da emettere per servizi di competenza; Caso 51: Fatture da ricevere per servizi di competenza. Fatture da ricevere/emettere, competenza e ricollegamento eseguiti nei due casi autonomi; non modificato il ciclo ERP storico. |
| 7.7 | Fondo garanzia prodotti e fondo rischi | 7 | fatto | Caso 52: Fondo rischi causa legale: utilizzo e rilascio. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 7.9 | Distribuzione dei dividendi con ritenuta | 7 | fatto | Caso 53: Distribuzione dividendi: riserva e ritenuta. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 7.10 | Imposte differite passive | 7 | fatto | Caso 54: Imposte differite passive e riversamento. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 7.11 | Copertura della perdita d'esercizio | 7 | fatto | Caso 55: Copertura perdita: riserva, rinvio e apporto soci. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 8.3 | Registri IVA delle vendite e degli acquisti | 2 | fatto | Caso 19: Registri IVA e trattamenti: vendita multi-aliquota. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 8.4 | Acconto IVA di dicembre | 2 | fatto | Caso 29: Acconto IVA a debito: tre metodi e scomputo. Eseguito in laboratorio autonomo, verifica di scritture e saldi. |
| 8.5 | Comunicazione delle liquidazioni e schema della dichiarazione annuale | 7 | parziale | Caso 56: LIPE e dichiarazione IVA annuale: schemi dai registri. LIPE e dichiarazione come schema didattico riconciliato, non facsimile completo per invio. |

## Prima della pubblicazione

- Validare riferimenti normativi, scadenze, regole particolari e aliquote 2027. Raccordo storico del pacchetto 0 esteso alla guida e alle schede FIN/FI/chiusura; non certificazione esaustiva di ogni stringa del portale.
- Riprendere le cinque righe parziali e verificare la qualità didattica del documento/nuvoletta su dispositivi effettivi. Le prove sono senza guida visibile, ma le soluzioni risiedono nel codice client: non sono esami ad alta sicurezza.
- Consolidare offline/errore di rete: transazione locale, sincronia esistente del portale, test di ripresa server. Non introdotta atomicità end-to-end aggiuntiva lato server.
- Conservare le regole e i 34 casi O già presenti. Extra UE TD17 resta nel percorso preesistente, non duplicato.
- Nessun merge, rilascio o modifica dati allievi. Verificare anche la suite generale in ambiente isolato.

Vedi VARIANTI_AMMINISTRAZIONE5_chatgpt.md, VARIANTI_DA_APPROVARE.md e VARIANTI_CASI_19_64.md.
