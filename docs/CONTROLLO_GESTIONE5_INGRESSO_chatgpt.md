# Controllo di Gestione 5.0 — Corporate & PMI

Base: main `214952a7a9fdab611af9345abd94706aaa8e37d7` (21/12/2026). Ramo dedicato `feature/controllo-gestione-5-ingresso-chatgpt`.

- Nuova mattonella nella Home e nel Launchpad, mantenuti i tre accessi preesistenti. La vecchia mattonella secondaria Pianificazione e forecast 2027 non è più duplicata nel Launchpad; il suo URL rimane valido.
- Nuova rotta `/<versione>/controllo-gestione-5-0`, in sola lettura, con la locandina approvata dal docente (WebP 1672×941, qualità 90). Su PC l'area del pulsante disegnato è un unico collegamento HTML accessibile; sul cellulare le sei immagini della locandina vengono riutilizzate in una griglia con testi leggibili e un unico pulsante.
- Il pulsante apre la guida esistente `pianificazione-forecast`; nel simulatore compare il ritorno esplicito al corso. I sei ambiti illustrati sono obiettivi formativi, non sei nuove esercitazioni implementate da questo intervento.
- Nuova opzione di assegnazione docente `controllo-gestione`, autorizza esclusivamente la guida già presente attraverso il controllo ordinario. Nessuna assegnazione o dato preesistente modificati; nessuna tabella, migrazione, reset, modifica ai motori ERP, agli esercizi o ai validatori. Rimane necessario usare un account dedicato alla pianificazione.
- Collaudo locale con DB temporaneo: `test_controllo5_ingresso.py` e `test_amministrazione5_ingresso.py` (4 test), quattro mattonelle, 204 controlli WMS/Launchpad, 429 rotte, 866 controlli della guida pianificazione e forecast; Chromium PC 1366×768 e telefono 390×844, senza overflow, un solo accesso e ritorno effettivo in entrambi i casi. Verificata visivamente la locandina su entrambe le risoluzioni.

Non è un rilascio del sito di produzione. Non effettuare merge senza il consueto controllo di Claude.
