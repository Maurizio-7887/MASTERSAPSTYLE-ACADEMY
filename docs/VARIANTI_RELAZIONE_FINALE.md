# Ragioneria avanzata Firenze: relazione conclusiva

21/12/2026. Ramo `feature/amministrazione5-varianti-claude`, partito dal lavoro di ChatGPT (`872bc80`).
Codice collaudato: commit `eb1159f`. **Nessun merge su main e nessun deploy**: si aspetta l'approvazione di Maurizio.

## 1. In breve

- Le 41 casistiche sono tutte operative nel simulatore: 36 lo erano già, le 5 parziali (1.6, 2.8, 3.6, 7.1, 8.5) sono state chiuse.
- Il laboratorio ha 66 casi: 60 guidati e 6 prove finali. Nel gestionale ci sono tre pagine nuove.
- `npm test` passa per intero, su un database di prova e senza contatti con la produzione.
- Prima dell'aula servono quattro decisioni di Maurizio: sono in `VARIANTI_DA_APPROVARE.md`.

## 2. Stato delle 41 casistiche

«Fatto» vuol dire che l'allieva può svolgere l'operazione e che scritture e saldi sono controllati. Non è una certificazione fiscale.

| ID | Casistica | Stato | Dove |
|---|---|---|---|
| 1.2 | Professionista iscritto alla Gestione separata INPS con rivalsa 4% | fatto | Caso 4 + 5; rivalsa separata anche in FIN. Ritenuta 416 invece di 400. |
| 1.3 | Consulente forfettario senza cassa | fatto | Casi 6 e 18; RF19, N2.2, bollo addebitato o a carico del professionista, chiusura senza F24. |
| 1.4 | Consulente forfettario con rivalsa INPS o cassa | fatto | Casi 7 e 8; cassa e rivalsa distinte; netto identico nel documento, spiegazione fiscale. |
| 1.5 | Prestazione occasionale (senza partita IVA) | fatto | Caso 63: Occasionale: lettera e comunicazione preventiva. |
| 1.6 | Agente di commercio: provvigioni, ritenuta, Enasarco, FIRR | fatto | Casi 11–13, 64 e 65: ritenuta 50%/20%, massimale, minimale con conguaglio per trimestri, monomandatario e plurimandatario, scaglioni FIRR. |
| 1.7 | Parcella con spese anticipate in nome e per conto del cliente | fatto | Casi 15 e 16; anticipazioni documentate e spese generali distinte. |
| 1.9 | Compenso dell'amministratore con contributi in Gestione separata | fatto | Caso 17; 700,60 INPS, netto 1.360,18, F24 e mastrini chiusi. |
| 1.11 | Professionista UE (servizi generici, integrazione TD17) | fatto | Caso 43: Professionista UE in euro: TD17. |
| 2.8 | Vendita a esportatore abituale con dichiarazione d'intento | fatto | Caso 20 e, nell'ERP, Tesoreria e finanza → Dichiarazioni d'intento: protocollo, anno, revoca, capienza, blocco, fattura N3.5 con XML e bollo. |
| 2.9 | Vendita di rottami ferrosi in reverse charge (art. 74) | fatto | Caso 21: Vendita di rottami ferrosi N6.1. |
| 2.10 | Posa in subappalto in reverse charge edilizia (art. 17) | fatto | Caso 23: Subappalto edile qualificato N6.3. |
| 2.11 | Omaggi a clienti (beni prodotti o acquistati) | fatto | Caso 24: Omaggio di beni prodotti – autofattura senza rivalsa; Caso 25: Omaggi acquistati, beni estranei all’attività. |
| 2.12 | Aliquote ridotte, operazioni esenti (art. 10) e fuori campo | fatto | Caso 19: Registri IVA e trattamenti: vendita multi-aliquota. |
| 3.4 | Importazione extra-UE con bolla doganale | fatto | Caso 44: Importazione extra-UE: dogana e spedizioniere. |
| 3.5 | Acquisto di rottami o beni in reverse charge interno | fatto | Caso 22: Acquisto rottami e integrazione TD16. |
| 3.6 | Auto aziendale: IVA detraibile al 40%, costi deducibili al 20%, carburante | fatto | Caso 28 e, nell'ERP, Cespiti → Fascicolo dell'auto: acquisto, carburante, officina, assicurazione, ammortamento, quota deducibile, effetto sull'IRES. |
| 3.7 | Telefonia, spese di rappresentanza, omaggi ricevuti | fatto | Caso 26: Omaggio ricevuto da fornitore. |
| 3.9 | Fattura del fornitore con bollo e spese d'incasso addebitate | fatto | Caso 27: Fattura fornitore con bollo e spese d’incasso. |
| 4.4 | Ratei di tredicesima e quattordicesima, ferie non godute a fine anno | fatto | Caso 35: Ratei 13ª, 14ª e ferie residue. |
| 4.5 | INAIL: autoliquidazione, acconto e regolazione | fatto | Caso 36: INAIL: regolazione e rata anticipata. |
| 4.6 | Liquidazione o anticipo del TFR | fatto | Caso 37: Liquidazione TFR alla cessazione; Caso 38: Anticipo TFR autorizzato. |
| 4.7 | Trasferte, rimborsi chilometrici, buoni pasto | fatto | Caso 39: Trasferte, chilometri e buoni pasto. |
| 4.8 | Malattia e maternità anticipate per conto dell'INPS e conguaglio | fatto | Caso 40: Malattia anticipata per INPS e conguaglio; Caso 41: Maternità anticipata per INPS e conguaglio. |
| 4.9 | Fringe benefit dell'auto in uso promiscuo | fatto | Caso 42: Auto in uso promiscuo al dipendente: fringe benefit. |
| 5.8 | Interessi e commissioni trimestrali sul fido | fatto | Caso 31: Fido bancario: estratto trimestrale. |
| 5.9 | Compensazione in F24 o rimborso del credito IVA | fatto | Caso 32: Credito IVA annuale destinato a compensazione; Caso 33: Credito IVA chiesto a rimborso. |
| 5.10 | Finanziamento soci infruttifero e rimborso | fatto | Caso 34: Finanziamento soci infruttifero e rimborso. |
| 5.11 | Incassi con POS o carta e relative commissioni | fatto | Caso 30: Incasso POS e accredito netto. |
| 6.3 | Cespite distrutto o rubato con indennizzo dell'assicurazione | fatto | Caso 45: Macchinario distrutto e indennizzo assicurativo. |
| 6.4 | Credito d'imposta per investimenti (Transizione 4.0/5.0) con risconto | fatto | Caso 46: Credito imposta investimenti: caso ipotetico. |
| 6.5 | Contributo pubblico in conto impianti | fatto | Caso 47: Contributo pubblico in conto impianti. |
| 6.6 | Manutenzione straordinaria che aumenta il valore del cespite | fatto | Caso 48: Manutenzione straordinaria capitalizzata su bene esistente. |
| 6.7 | Svalutazione per perdita durevole di valore | fatto | Caso 49: Svalutazione durevole OIC 9 e nuova quota. |
| 7.1 | Ratei e risconti, fatture da ricevere e da emettere | fatto | Casi 50 e 51 e, nell'ERP, Chiusura → Fatture da emettere e da ricevere: stanziamento, fattura collegata una sola volta, solo la differenza nel nuovo anno, storno. |
| 7.7 | Fondo garanzia prodotti e fondo rischi | fatto | Caso 52: Fondo rischi causa legale: utilizzo e rilascio. |
| 7.9 | Distribuzione dei dividendi con ritenuta | fatto | Caso 53: Distribuzione dividendi: riserva e ritenuta. |
| 7.10 | Imposte differite passive | fatto | Caso 54: Imposte differite passive e riversamento. |
| 7.11 | Copertura della perdita d'esercizio | fatto | Caso 55: Copertura perdita: riserva, rinvio e apporto soci. |
| 8.3 | Registri IVA delle vendite e degli acquisti | fatto | Caso 19: Registri IVA e trattamenti: vendita multi-aliquota. |
| 8.4 | Acconto IVA di dicembre | fatto | Caso 29: Acconto IVA a debito: tre metodi e scomputo. |
| 8.5 | Comunicazione delle liquidazioni e schema della dichiarazione annuale | fatto | Casi 56 (due LIPE trimestrali con i righi del quadro VP) e 66 (dichiarazione annuale, giroconto, soglia, uso del credito), riconciliati con i conti. Non sono file per l'invio. |

## 3. Che cosa ha fatto Claude

**Casistiche parziali**
- 1.6: caso 65, minimale Enasarco per trimestri con integrazione a carico dell'azienda.
- 2.8: pagina «Dichiarazioni d'intento» (Tesoreria e finanza). Controlla protocollo, anno, revoca e capienza, blocca la fattura irregolare, scrive il protocollo nell'XML.
- 3.6: caso 28 riscritto come anno intero e pagina «Fascicolo dell'auto» (Cespiti). Collegare un costo non crea una seconda scrittura; la parte non deducibile entra da sola nel calcolo dell'IRES.
- 7.1: pagina «Fatture da emettere e da ricevere» (Chiusura). La fattura chiude lo stanziamento una sola volta; solo la differenza va nel nuovo anno.
- 8.5: caso 56 con due LIPE lette rigo per rigo e caso 66 con la dichiarazione annuale.

**Errori fiscali corretti nel lavoro ricevuto**
- Causale INPS CXX al posto di C10 per chi non ha altra copertura.
- Bollo riaddebitato tolto dalla base IVA; bollo dovuto anche sulle fatture N3.5.
- Interessi del fido contati al 31 dicembre e pagati dal 1° marzo, non addebitati ogni trimestre.
- Alcune date di versamento e compensazione.
- Nel gestionale, le esportazioni (N3.1) non entrano più nel conteggio del bollo virtuale.

**Didattica**
- Per ogni operazione: che cosa è successo, quale pulsante, quale casella, da dove si prende il dato, come si calcola, perché, che cosa cambia nei conti, come riconoscere un errore.
- Documenti disegnati come fac-simile (fatture, F24, contabili, cedolini).
- La nuvoletta non copre più i documenti. Il collegamento «I miei premi» non sta più sopra la guida in questo laboratorio.

**Prove finali**
- L'allieva compone da sola la scrittura. Le soluzioni stanno solo sul server; la risposta dice se il problema è nei calcoli o nella scrittura, mai il valore giusto.

**Pannello docente**
- Per laboratorio e per caso: operazioni, importo atteso e ottenuto, errori con l'ultimo messaggio, tentativi delle prove, tempo, consegne e valutazioni. Resta visibile anche se l'allieva sta lavorando su un altro percorso.

**Salvataggio**
- Il server rifiuta scritture che non quadrano, operazioni o crediti usati due volte e copie vecchie arrivate da un altro dispositivo. Il lavoro già salvato resta com'era.
- Da Ragioneria avanzata è stato tolto «Ricomincia esercitazione da zero»: portava ad azzerare il gestionale di Dicembre.

## 4. Collaudi eseguiti

| Prova | Esito |
|---|---|
| `npm test` completo, copia pulita del ramo, SQLite temporaneo, jsdom 24.1.3 | **superato**: 26 blocchi, uscita 0 |
| Dicembre, dalla costituzione alla riapertura | superato, 18.571 controlli |
| Casi di Ragioneria avanzata | 66 casi, 276 passi, 283 scritture quadrate |
| Nuove pagine del gestionale (`tests/erp-varianti.js`) | 103 controlli |
| Server: prove, accessi, più dispositivi, isolamento, pannello docente | 10 test |
| Chromium, PC 1366×768 e telefono 390×844 | 76 posizioni della guida, nessuna casella o pulsante coperto; prova finale svolta dalla pagina; nessun errore |

Interventi sui test già esistenti:
- `test:accessi` cercava file che nessun comando di `npm test` creava: ora vengono creati prima.
- `studio-app.js` falliva ogni tanto per un'estrazione casuale: ora è stabile.
- I test non chiamano più l'indirizzo pubblicato di MasterExecutive.

Serve la versione di jsdom scritta in `package.json` (24.1.3): con la 31 il test multipagina fallisce anche su main.

## 5. Percorsi e dati preesistenti

- I file degli esercizi di Dicembre, Magazziniere 5.0 e Aziende di servizi sono identici a main: passi, ordine, titoli e importi non cambiano.
- La struttura del database non cambia e non c'è nessuna migrazione.
- Il lavoro nuovo sta solo nell'archivio `lab-var`. Le tre pagine del gestionale scrivono in `erp-ft` soltanto se vengono usate, e avvisano chi sta ancora facendo Dicembre.
- Nessun dato delle allieve è stato letto, modificato o cancellato: i collaudi hanno usato solo utenti inventati.

## 6. Limiti

- I casi sono nel 2027 ma usano i valori 2026 di INPS ed Enasarco. La legge di bilancio 2027 non è ancora approvata e non è applicata.
- LIPE e dichiarazione IVA sono schemi didattici, non file da inviare.
- Il controllo sul server protegge le prove finali. Nei casi guidati i valori sono nel browser, perché li mostra la guida.
- La guida è stata seguita in Chromium sui primi due casi; gli altri sono controllati per intero dai test automatici, ma non a occhio uno per uno.
- Non sono stati provati Safari, Firefox o un telefono vero.
- I passi «una alla volta» della guida non accompagnano le tre pagine nuove del gestionale: lì ci sono le spiegazioni nella pagina.
- Il pulsante «Ricomincia» che azzera Dicembre c'è ancora in Aziende di servizi, non toccato per il vincolo.
