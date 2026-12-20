# WAREHOUSE 5.0 — STATO BLOCCO 8

- **Ramo esclusivo**: `feature/warehouse-5-block8-chatgpt`; da commit Claude `55835d6`.
- **Tappa in corso**: 7 — isolamento della regressione storica S4 e completamento degli altri test.
- **Tappe completate**: 1–6 con test incrementali verdi (`50597858102`).
- **File di questa tappa**: `.github/workflows/warehouse5-block8-full.yml`, questo stato.
- **Risultato verificato**: `50597858155` esegue correttamente i generatori originali per il file unico (48 passi), laboratorio HMLV, REM, riconciliazione, servizi e Magazzino (tre casi). Il generatore storico `node tests/s4.js` **non passa**: non trova il compito RF dopo una serie di anomalie del carico e della spedizione, `tests/s4.js:367`, proprietà `da` di valore undefined. Non riscrivere il test o i dati reali.
- **Intervento**: la pipeline ora esegue INDIPENDENTEMENTE gli altri test di rotte, Dicembre, Magazzino, accessi, tutti i test Warehouse Python e JavaScript; segnala come rosso il risultato finale finché tutte le suite non sono verdi. La fixture di Dicembre è sempre ripristinata.
- **Problemi aperti**: possibile guasto preesistente del test S4 su flusso di carico SSCC; da attribuire con confronto sul commit Claude `55835d6`. L'attivazione V2 in produzione va tenuta disabilitata fino al collaudo operativo completo dei 82 passi storici.
- **Prossima azione esatta**: leggere l'ultima CI indipendente e raccogliere TUTTE le anomalie, confrontare con il commit di partenza, quindi sistemare solo le regressioni causate dal blocco 8.
- **Nessun merge/deploy su main/Railway.**
