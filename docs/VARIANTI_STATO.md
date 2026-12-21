# Ragioneria avanzata Firenze – stato per Claude

Base 88b01fdf5591d229d21182a7a39b822d2c3da6e4, ramo feature/amministrazione5-varianti-chatgpt.
Data 21/12/2026. **Checkpoint non pronto per il rilascio**. Il pacchetto 0 ha il raccordo comune e la traduzione dei testi della guida, ma l'applicazione puntuale a tutti i testi dei moduli ERP va completata. Il pacchetto 1 dispone dei 18 casi, guida, motore, accessi e controlli; resta da completare prova finale senza tutor, documentazione operativa e collaudo. I pacchetti 2–7 non sono stati implementati. Tutti i parametri fiscali 2027 sono da approvare.

## Matrice delle 41 righe P/N

"Fatto" significa nucleo della casistica svolto e testato nello scenario 2027 **simulato**, non certificazione fiscale o autorizzazione al rilascio. "Non fatto" non annulla le funzioni preesistenti già individuate nell'audit. 5 fatto, 2 parziale, 34 non fatto.

| ID | Variante | Pacchetto | Stato | Motivo / prossimo intervento |
|---|---|---:|---|---|
| 1.2 | Professionista iscritto alla Gestione separata INPS con rivalsa 4% | 1 | fatto | Caso 4 + 5; rivalsa separata anche in FIN. Ritenuta 416 invece di 400. |
| 1.3 | Consulente forfettario senza cassa | 1 | fatto | Casi 6 e 18; RF19, N2.2, bollo addebitato o a carico del professionista, chiusura senza F24. |
| 1.4 | Consulente forfettario con rivalsa INPS o cassa | 1 | fatto | Casi 7 e 8; cassa e rivalsa distinte; netto identico nel documento, spiegazione fiscale. |
| 1.5 | Prestazione occasionale (senza partita IVA) | 1 | parziale | Casi 9 e 10, dichiarazione cumulativa, ricevuta, F24 e debiti chiusi. Documenti sintetici, comunicazione preventiva descritta ma non interattiva. |
| 1.6 | Agente di commercio: provvigioni, ritenuta, Enasarco, FIRR | 1 | parziale | Casi 11–13, provvigioni, ritenuta, Enasarco, FIRR e versamenti. Caso entro massimale, da estendere a scaglioni/limiti di mandato e documenti. |
| 1.7 | Parcella con spese anticipate in nome e per conto del cliente | 1 | fatto | Casi 15 e 16; anticipazioni documentate e spese generali distinte. |
| 1.9 | Compenso dell'amministratore con contributi in Gestione separata | 1 | fatto | Caso 17; 700,60 INPS, netto 1.360,18, F24 e mastrini chiusi. |
| 1.11 | Professionista UE (servizi generici, integrazione TD17) | 5 | non fatto | Da realizzare: Gestire paese UE anche EUR, integrazione vs autofattura, guida. |
| 2.8 | Vendita a esportatore abituale con dichiarazione d'intento | 2 | non fatto | Da realizzare: Anagrafica dichiarazione, validità, disponibilità e blocco superamento; fattura. |
| 2.9 | Vendita di rottami ferrosi in reverse charge (art. 74) | 2 | non fatto | Da realizzare: Vendita rottami con documento dedicato, senza duplicare scarico WMS. |
| 2.10 | Posa in subappalto in reverse charge edilizia (art. 17) | 2 | non fatto | Da realizzare: Caso edilizio autonomo solo dopo verifica requisiti, non presumere che la posa transenne vi rientri. |
| 2.11 | Omaggi a clienti (beni prodotti o acquistati) | 2 | non fatto | Da realizzare: Due casi con documento, trattamento fiscale, costo ed eventuale movimento merce. |
| 2.12 | Aliquote ridotte, operazioni esenti (art. 10) e fuori campo | 2 | non fatto | Da realizzare: Catalogo trattamenti espliciti, controllo registri e riepiloghi. |
| 3.4 | Importazione extra-UE con bolla doganale | 5 | non fatto | Da realizzare: Documenti collegati, IVA doganale, costo accessorio e riconciliazione; evitare duplice IVA. |
| 3.5 | Acquisto di rottami o beni in reverse charge interno | 2 | non fatto | Da realizzare: TD16 nello scenario approvato; registrazione fornitore più integrazione e registri. |
| 3.6 | Auto aziendale: IVA detraibile al 40%, costi deducibili al 20%, carburante | 2 | non fatto | Da realizzare: Completare acquisto auto cespite, costi e controllo limiti fiscali; riusare carburante. |
| 3.7 | Telefonia, spese di rappresentanza, omaggi ricevuti | 2 | non fatto | Da realizzare: Solo omaggi ricevuti e casistiche mancanti. |
| 3.9 | Fattura del fornitore con bollo e spese d'incasso addebitate | 2 | non fatto | Da realizzare: Voci distinte, basi IVA/natura e netto fornitore. |
| 4.4 | Ratei di tredicesima e quattordicesima, ferie non godute a fine anno | 4 | non fatto | Da realizzare: Assestamento a fine anno con prospetto e storno/consumo, contratto simulato con 14ª. |
| 4.5 | INAIL: autoliquidazione, acconto e regolazione | 4 | non fatto | Da realizzare: Prospetto imponibile/premio, debito e F24, riconciliazione. |
| 4.6 | Liquidazione o anticipo del TFR | 4 | non fatto | Da realizzare: Cessazione e anticipo con fondo, fiscalità approvata, netto e versamento. |
| 4.7 | Trasferte, rimborsi chilometrici, buoni pasto | 4 | non fatto | Da realizzare: Aggiungere prospetti e contabilizzazione delle due modalità mancanti. |
| 4.8 | Malattia e maternità anticipate per conto dell'INPS e conguaglio | 4 | non fatto | Da realizzare: Due cedolini con quote ditta/ente e credito compensato. |
| 4.9 | Fringe benefit dell'auto in uso promiscuo | 4 | non fatto | Da realizzare: Valore convenzionale configurabile, quota imponibile e raccordo netto/costi. |
| 5.8 | Interessi e commissioni trimestrali sul fido | 3 | non fatto | Da realizzare: Estratto con utilizzi, giorni/interessi, commissioni e riconciliazione. |
| 5.9 | Compensazione in F24 o rimborso del credito IVA | 3 | non fatto | Da realizzare: Credito disponibile, prenotato/usato o chiesto a rimborso, evitare doppio utilizzo. |
| 5.10 | Finanziamento soci infruttifero e rimborso | 3 | non fatto | Da realizzare: Rimborso totale e parziale in nuovo caso, non toccare il bilancio storico. |
| 5.11 | Incassi con POS o carta e relative commissioni | 3 | non fatto | Da realizzare: Vendita/credito acquirer, accredito netto, commissione, riconciliazione. |
| 6.3 | Cespite distrutto o rubato con indennizzo dell'assicurazione | 6 | non fatto | Da realizzare: Integrare nel percorso industriale dismissione senza vendita, indennizzo separato e registro, riusare regole legacy. |
| 6.4 | Credito d'imposta per investimenti (Transizione 4.0/5.0) con risconto | 6 | non fatto | Da realizzare: Caso ipotetico approvato, piano fruizione e gestione competenza; non promettere incentivi. |
| 6.5 | Contributo pubblico in conto impianti | 6 | non fatto | Da realizzare: Delibera, credito, incasso, piano e ammortamento. |
| 6.6 | Manutenzione straordinaria che aumenta il valore del cespite | 6 | non fatto | Da realizzare: Capitalizzare intervento sul bene esistente e aggiornare quote prospettiche. |
| 6.7 | Svalutazione per perdita durevole di valore | 6 | non fatto | Da realizzare: Caso OIC nel registro integrato, nuova base e quote; confronto IFRS già disponibile. |
| 7.1 | Ratei e risconti, fatture da ricevere e da emettere | 7 | non fatto | Da realizzare: Completo per molti assestamenti; portare nel percorso ERP fatture da emettere/ricevere servizi con collegamento fattura successiva e senza doppio costo/ricavo. |
| 7.7 | Fondo garanzia prodotti e fondo rischi | 7 | non fatto | Da realizzare: Fondo rischi contenzioso con stima, utilizzo/rilascio, senza rifare garanzia. |
| 7.9 | Distribuzione dei dividendi con ritenuta | 7 | non fatto | Da realizzare: Delibera dividendi, debito socio, pagamento e ritenuta per profilo approvato. |
| 7.10 | Imposte differite passive | 7 | non fatto | Da realizzare: Caso differenza temporanea imponibile, fondo e riversamento. |
| 7.11 | Copertura della perdita d'esercizio | 7 | non fatto | Da realizzare: Delibera copertura con riserve, rinvio o apporto, controllo patrimonio netto. |
| 8.3 | Registri IVA delle vendite e degli acquisti | 2 | non fatto | Da realizzare: Registri acquisti/vendite e integrazioni, natura, imponibile/IVA, riconciliazione a liquidazione. |
| 8.4 | Acconto IVA di dicembre | 2 | non fatto | Da realizzare: Nuovo esercizio a debito con calcolo, F24 e scomputo senza duplicazione. |
| 8.5 | Comunicazione delle liquidazioni e schema della dichiarazione annuale | 7 | non fatto | Da realizzare: Schemi esclusivamente didattici con riconciliazione periodi, crediti e versamenti. |

## Ripresa ordinata

1. Completare il pacchetto 0 e confrontare i metadati dei passi del corso con la base. Non cambiare titoli, ordine o controlli, né documenti salvati.
2. Completare il pacchetto 1: prova mista indipendente senza suggerimenti, documenti sintetici più verosimili, comunicazione occasionale, limiti Enasarco, questionario guidato del profilo, CU e correzione docente; verificare persistenza reale/errori di rete. Consolidare il collaudo desktop e telefono.
3. Proseguire con IVA/registri (pacchetto 2), poi banca, personale, estero, cespiti, bilancio; mantenere lo slot lab-var e riutilizzare il motore. I 6 laboratori interni richiesti dal mandato non sono ancora navigabili. Organizzazione proposta da allineare con Maurizio (pacchetti 2 e 5 possono condividere il laboratorio IVA/estero).
4. Non duplicare TD17 extra UE (1.10 e 3.3) e i 34 casi O. Eseguire regressioni per pacchetto e full suite al termine. Non unire a main né fare deploy.

Vedi anche VARIANTI_AMMINISTRAZIONE5_chatgpt.md e VARIANTI_DA_APPROVARE.md.
