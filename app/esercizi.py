"""Esercizi che l'allievo può consegnare e i numeri di controllo con cui confrontare il suo lavoro.

Per aggiungere un compito (es. «l'azienda nasce il 1° novembre») basta una nuova voce in ESERCIZI:
gli indicatori disponibili sono quelli di report.indicatori().
"""

from .varianti_attesi import CASI_NUOVI

ESERCIZI = {
    "magazziniere-5": {
        "titolo": "Magazziniere 5.0: un mese di magazzino — percorso logistico (UF 8-11)",
        "versione": "erp-ft",
        "attesi": [
            ("mg_percorso", "Percorso logistico avviato", "logistica", None),
            ("mg_scorte", "Scorte finali: ferro kg / TR-STD / TR-ALTA / TR-PED", "438/0/50/300", None),
            ("mg_valore_magazzino", "Valore del magazzino a costo standard (conti 12 + 13)", 11380.10, 0.005),
            ("mg_differenze_prezzo", "Differenze prezzo del ferro (MIGO + MIRO, conto 63)", 210.00, 0.005),
            ("mg_rottamazioni", "Rottamazioni (ferro piegato e reso difettoso, conto 69)", 456.50, 0.005),
            ("mg_differenza_inventario", "Differenza inventariale (12 kg di ferro, conto 65)", 11.40, 0.005),
            ("mg_costo_venduto", "Costo del venduto al netto del reso (conto 41)", 20927.00, 0.005),
            ("mg_colli", "Colli con SSCC spediti", 13, 0),
            ("mg_ondate", "Ondate di prelievo rilasciate", 1, 0),
            ("mg_inventari_chiusi", "Documenti d'inventario chiusi", 1, 0),
            ("rw_compiti_aperti", "Compiti WMS ancora aperti", 0, 0),
            ("quadratura_im_wm", "Quantità IM e WMS riconciliate", "sì", None),
        ],
    },
    "dicembre-magazzino": {
        "titolo": "Dicembre in magazzino: vendite, acquisti, produzione e WMS (Pistoia 80 ore, alla fine il libro giornale spiegato)",
        "versione": "erp-ft",
        # solo quantità, documenti e compiti: nessun indicatore preso da conti o da Dare/Avere
        "attesi": [
            ("dm_corso", "Azienda del corso magazzino (senza quiz Dare/Avere)", "sì", None),
            ("dc_costituzione", "Data di nascita dell'azienda", "2026-12-01", None),
            ("dm_ferro_ricevuto", "Ferro ricevuto con le due MIGO (kg)", 3500, 0.001),
            ("dm_rottamato_kg", "Ferro schiacciato rottamato con il 555 (kg)", 200, 0.001),
            ("dc_ordini_pp", "Ordini di produzione: transenne a fasi + kit a scorta", 2, 0),
            ("dc_scorte", "Scorte finali: ferro kg / SL-TAGLIO / TR-STD", "740/19/0", None),
            ("dm_consegne_spedite", "Consegne partite con l'uscita merci 601", 2, 0),
            ("dc_colli", "Colli con SSCC spediti", 7, 0),
            ("mg_ondate", "Ondate di prelievo rilasciate", 1, 0),
            ("mg_inventari_chiusi", "Documenti d'inventario chiusi", 1, 0),
            ("dm_differenza_kit", "Differenza inventariale registrata con il 711 (kit)", -1, 0),
            ("dm_kit_deposito", "Kit arrivati al deposito esterno D200", 10, 0),
            ("rw_compiti_confermati", "Compiti RF confermati", 28, 0),
            ("rw_compiti_aperti", "Compiti WMS ancora aperti", 0, 0),
            ("quadratura_im_wm", "Quantità IM e WMS riconciliate", "sì", None),
        ],
    },
    "executive-assistant": {
        "titolo": "Executive Assistant: quattro mesi di un negozio di informatica (settembre-dicembre 2026, chiusura e riapertura)",
        "versione": "erp-ft",
        "attesi": [
            ("ea_negozio", "Negozio Pixel & Bit aperto", "sì", None),
            ("ea_costituzione", "Data di costituzione", "2026-09-01", None),
            ("ea_capitale_versato", "Capitale sociale versato", 30000.00, 0.005),
            ("ea_scorte", "Rimanenze finali: PC / stampanti / monitor / mouse / cavi", "9/5/6/31/25", None),
            ("ea_magazzino", "Magazzino merci al 31/12 (conto 13)", 5481.00, 0.005),
            ("ea_ricavi", "Ricavi dell'anno (conto 40)", 64312.00, 0.005),
            ("ea_costo_venduto", "Costo del venduto (conto 41)", 38619.00, 0.005),
            ("ea_fatture_sdi", "Fatture trasmesse allo SdI", 17, 0),
            ("ea_iva_liquidazioni", "Liquidazioni IVA mensili", 4, 0),
            ("ea_costo_personale", "Costo del personale con la tredicesima (80 + 81 + 82)", 10802.01, 0.005),
            ("ea_ammortamenti", "Ammortamenti 2026", 400.00, 0.005),
            ("ea_risconto", "Risconto attivo della polizza", 718.03, 0.005),
            ("ea_rateo", "Rateo passivo dell'affitto di dicembre", 930.00, 0.005),
            ("ea_ires", "IRES 2026", 2548.56, 0.005),
            ("ea_irap", "IRAP 2026", 414.14, 0.005),
            ("ea_utile", "Utile netto 2026 (chiusura)", 7656.32, 0.005),
            ("ea_banca_31_12", "Banca al 31/12/2026", 32535.23, 0.005),
            ("ea_riapertura", "Conti riaperti il 01/01/2027", "sì", None),
            ("ea_banca_finale", "Banca dopo gli F24 di gennaio", 28905.76, 0.005),
            ("rw_compiti_aperti", "Compiti WMS ancora aperti", 0, 0),
            ("quadratura_im_wm", "Quantità IM e WMS riconciliate", "sì", None),
        ],
    },
    "pianificazione-forecast": {
        "titolo": "Pianificazione e forecast 2027: il controller (budget V1, forecast 3+9, 6+6, 9+3)",
        "versione": "erp-ft",
        "attesi": [
            ("pf_v1", "Budget V1 dei sei centri di costo", 197200.00, 0.05),
            ("pf_v1_approvato", "Budget V1 approvato e ritrasferito nel sistema integrato", "sì", None),
            ("pf_energia_v1", "Energia 4200 mese per mese nel V1", "400/350/300/200/150/150/200/100/200/300/350/400", None),
            ("pf_mesi_chiusi", "Mesi chiusi dall'amministrazione", 9, 0),
            ("pf_actual_fino", "Consuntivo caricato in BPC fino al mese", 9, 0),
            ("pf_f3", "Forecast F3 (3+9)", 200315.00, 0.05),
            ("pf_f6", "Forecast F6 (6+6)", 198960.00, 0.05),
            ("pf_f9", "Forecast F9 (9+3)", 198960.00, 0.05),
        ],
    },
    "dicembre-wms": {
        "titolo": "Dicembre: dalla costituzione alla riapertura — azienda nuova con WMS e produzione",
        "versione": "erp-ft",
        "attesi": [
            ("dc_costituzione", "Data di costituzione", "2026-12-01", None),
            ("dc_capitale_versato", "Capitale sociale versato", 80000.00, 0.005),
            ("dc_ordini_pp", "Ordini di produzione (taglio, piega, saldatura)", 3, 0),
            ("dc_scorte", "Scorte finali: ferro kg / SL-TAGLIO / SL-PIEGA / TR-STD", "740/9/10/0", None),
            ("dc_rimanenze", "Rimanenze al 31/12 (ferro + semilavorati + finiti)", 1036.40, 0.005),
            ("rw_compiti_aperti", "Compiti WMS ancora aperti", 0, 0),
            ("quadratura_im_wm", "Quantità IM e WMS riconciliate", "sì", None),
            ("dc_colli", "Colli con SSCC spediti", 7, 0),
            ("dc_rottamazione", "Ferro schiacciato rottamato (555)", 190.00, 0.005),
            ("dc_differenza_inventario", "Differenza inventariale (1 kit tagliato)", 14.60, 0.005),
            ("dc_plusvalenza", "Plusvalenza (sega circolare)", 816.67, 0.005),
            ("dc_minusvalenza", "Minusvalenza (carrello elevatore)", 1300.00, 0.005),
            ("dc_sopravvenienza", "Sopravvenienza attiva (indennizzo)", 500.00, 0.005),
            ("dc_risconto", "Risconto attivo sull'assicurazione", 1098.08, 0.005),
            ("dc_rateo", "Rateo passivo sul fitto", 1033.33, 0.005),
            ("dc_ammortamenti", "Ammortamenti di dicembre (comprese le cessioni)", 458.34, 0.005),
            ("dc_credito_iva", "Credito IVA riportato al 2027", 3432.00, 0.005),
            ("dc_ires", "IRES 2026", 617.60, 0.005),
            ("dc_irap", "IRAP 2026", 100.36, 0.005),
            ("dc_utile", "Utile d'esercizio 2026", 1855.36, 0.005),
            ("dc_chiuso", "Esercizio 2026 chiuso", "sì", None),
            ("dc_riaperto", "Conti riaperti al 1° gennaio 2027", "sì", None),
            ("dc_banca_31_12", "Banca al 31/12/2026", 51886.42, 0.005),
        ],
    },
    "ragioneria-wms-chiusura": {
        "titolo": "Ragioneria con WMS — seconda parte: cespiti, Ri.Ba., factoring, IVA, IRES, chiusura e riapertura",
        "versione": "erp-ft",
        "attesi": [
            ("rc_cespiti_netto", "Cespiti netti al 31/12 (saldatrice 12.000 − fondo 800)", 11200.00, 0.005),
            ("rc_ammortamenti", "Ammortamenti 2027", 1733.33, 0.005),
            ("rc_minusvalenza", "Minusvalenza sulla cessione del carrello", 566.67, 0.005),
            ("rc_ricavi_servizi", "Ricavi per servizi (noleggi)", 13000.00, 0.005),
            ("rc_oneri_factoring", "Commissione di factoring", 195.20, 0.005),
            ("rc_iva_t1_versata", "IVA del 1° trimestre versata (senza interessi)", 6309.60, 0.005),
            ("rc_credito_iva", "Credito IVA riportato al 2028", 110.00, 0.005),
            ("rc_ires", "IRES 2027 (con gli ammortamenti oltre il limite fiscale)", 6389.92, 0.005),
            ("rc_irap", "IRAP 2027 (3,9% sul valore della produzione)", 1040.64, 0.005),
            ("rc_anticipate", "Crediti per imposte anticipate", 48.00, 0.005),
            ("rc_utile", "Utile d'esercizio 2027", 19042.11, 0.005),
            ("rc_chiuso", "Esercizio 2027 chiuso", "sì", None),
            ("rc_riaperto", "Conti riaperti al 1° gennaio 2028", "sì", None),
            ("rc_banca_2028", "Banca all'apertura del 2028", 77807.70, 0.005),
        ],
    },
    "ragioneria-wms": {
        "titolo": "Ragioneria con WMS — acquisto, produzione, vendita e banca",
        "versione": "erp-ft",
        "attesi": [
            ("wm_attivo", "Magazzino W100 attivo", "sì", None),
            ("quadratura_im_wm", "Quantità IM e WMS riconciliate", "sì", None),
            ("rw_compiti_aperti", "Compiti WMS ancora aperti", 0, 0),
            ("rw_compiti_confermati", "Compiti WMS confermati", 17, 0),
            ("rw_ferro", "Ferro finale kg", 2200, 0.001),
            ("rw_std", "TR-STD finale pz", 50, 0),
            ("rw_alta", "TR-ALTA finale pz", 200, 0),
            ("rw_ped", "TR-PED finale pz", 300, 0),
            ("rw_ferro_valore", "Valore contabile ferro dopo ML", 2200, 0.005),
            ("rw_pf_valore", "Valore contabile PF dopo ML", 17842.37, 0.005),
            ("rw_cogs", "Costo del venduto dopo ML", 19331.03, 0.005),
            ("rw_banca", "Banca dopo riconciliazione", 84989.60, 0.005),
            ("rw_clienti", "Residuo clienti", 0, 0.005),
            ("rw_fornitori", "Residuo fornitori", 0, 0.005),
            ("rw_were", "Transitorio WE/RE", 0, 0.005),
            ("rw_transito", "Banca in transito", 0, 0.005),
            ("rw_colli", "Colli con SSCC", 11, 0),
            ("rw_ddt", "DDT emessi", 1, 0),
        ],
    },
    "guidato-dic-2026": {
        "titolo": "Esercizio guidato — costituzione 01/12/2026 (guida PDF)",
        "versione": "vuoto",
        "attesi": [
            # (indicatore, etichetta, valore atteso, tolleranza)
            ("costituzione", "Data di costituzione", "2026-12-01", None),
            ("costo_std", "Costo standard transenna €/pz", 31.40, 0.005),
            ("capitale", "Capitale sociale versato", 80000.00, 0.005),
            ("ordini_pp", "Ordini di produzione (tre fasi)", 3, 0),
            ("varianze_61", "Varianze di efficienza CO88 (conto 61)", 476.00, 0.005),
            ("plusvalenze", "Plusvalenza cessione Sega (conto 45)", 3100.00, 0.005),
            ("minusvalenze", "Minusvalenza cessione Saldatrice (conto 46)", 1933.33, 0.005),
            ("iva_liquidata", "IVA a debito liquidata a dicembre (conto 28)", 765.60, 0.005),
            ("ante_imposte", "Risultato prima delle imposte 2026", 2120.30, 0.005),
            ("ires", "IRES di competenza 2026 (conto 56)", 508.87, 0.005),
            ("utile", "Utile d'esercizio 2026", 1611.43, 0.005),
            ("banca_fine_anno", "Banca al 31/12/2026", 57988.40, 0.005),
            ("chiusura", "Esercizio 2026 chiuso e riaperto", "sì", None),
            ("banca_finale", "Banca all'ultima data registrata (30/06/2027)", 74095.13, 0.005),
            ("contratti_aperti", "Contratti RiBa / factoring ancora aperti", 0, 0),
        ],
    },
    "hmlv-disaccoppiamento": {
        "titolo": "Laboratorio Alta varietà — semilavorati a scorta e disaccoppiamento",
        "versione": "lab-hmlv",
        "attesi": [
            ("strategie", "Strategie: SL-PIEGA 70, transenne 50", "sì", None),
            ("wip_novembre", "WIP a fine novembre (telaio in lavorazione)", 3900.00, 0.005),
            ("costo_venduto", "Costo del venduto delle tre consegne", 17790.00, 0.005),
            ("lead_time", "Lead time verso il cliente (giorni)", 5, 0),
            ("wip_finale", "WIP dopo la chiusura di dicembre", 0.00, 0.005),
            ("varianze_61", "Varianze di produzione totali (conto 61)", 252.00, 0.005),
            ("ferro_finale", "Ferro rimasto (kg)", 300, 0.005),
            ("buffer_rifornito", "Buffer DDMRP del telaio rifornito (675 pz)", "sì", None),
        ],
    },
    "rem-trattore": {
        "titolo": "Laboratorio Produzione ripetitiva — modello trattore (4.000 transenne)",
        "versione": "lab-rem",
        "attesi": [
            ("budget_totale", "Budget annuo", 4000, 0),
            ("piano", "Piano mensile TR-STD/TR-ALTA/TR-PED", "167/100/67", None),
            ("collettori", "Collettori costi aperti", 3, 0),
            ("wip_gennaio", "WIP al target a fine gennaio", 404.00, 0.005),
            ("varianze_gennaio", "Varianze di periodo di gennaio", 132.20, 0.005),
            ("output_gennaio", "Output di gennaio a costo standard", 10698.65, 0.005),
            ("varianze_febbraio", "Varianze di periodo di febbraio", 0.00, 0.005),
            ("ferro_finale", "Ferro rimasto (kg)", 733, 0.005),
        ],
    },
    "casi-magazzino": {
        "titolo": "Magazzino 5.0 — tre casi pratici: difformità, picking e sotto-scorta, trasferimento alla linea",
        "versione": "lab-mag",
        "attesi": [
            ("mag_caso1", "Caso 1 · Ricevimento con difformità: controllo superato", "sì", None),
            ("mag_tubo_libero", "Caso 1 · Tubo Ø30 libero a magazzino (kg)", 1800, 0.001),
            ("mag_tubo_bloccato", "Caso 1 · Tubo Ø30 in quarantena (kg)", 100, 0.001),
            ("mag_caso2", "Caso 2 · Picking e spedizione: controllo superato", "sì", None),
            ("mag_trstd", "Caso 2 · Transenne TR-STD rimaste (pz)", 30, 0.001),
            ("mag_cogs", "Caso 2 · Costo del venduto", 3768.00, 0.005),
            ("mag_caso3", "Caso 3 · Trasferimento alla linea: controllo superato", "sì", None),
            ("mag_ferro", "Caso 3 · Ferro rimasto (kg)", 450, 0.001),
            ("mag_wip", "Caso 3 · WIP dell'ordine 1000101", 380.00, 0.005),
        ],
    },
    "varianti-amministrazione": {
        "titolo": "Ragioneria avanzata — sei laboratori e prove finali",
        "versione": "lab-var",
        "attesi": [(f"var_caso{i}", f"Caso {i} · controllo finale superato", "sì", None) for i in range(1, 19)] + [
            (f"var_banca{i}", f"Caso {i} · uscite bancarie del caso", valore, 0.005)
            for i, valore in enumerate(
                (2537.60, 2488.80, 2562.00, 2537.60, 2440.00, 2002.00, 2082.00, 2082.00, 2000.00,
                 2337.20, 2690.00, 2690.00, 2252.00, 2440.00, 2635.60, 2918.24, 2467.07, 2000.00), 1)] + [
            campo for c in CASI_NUOVI for campo in (
                (f"var_caso{c['n']}", f"Caso {c['n']} · {c['titolo']} — controllo", "sì", None),
                (f"var_saldo{c['n']}", f"Caso {c['n']} · saldo conto {c['principale']} (Dare + / Avere −)", c["saldi"][c["principale"]], 0.005))],
    },
    "servizi-amministrazione": {
        "titolo": "Aziende di servizi — acconto e saldo (SAL), canone con risconti e ratei, parcella con ritenuta e F24, noleggio di transenne con split payment",
        "versione": "lab-srv",
        "attesi": [
            ("srv_caso1", "Caso 1 · SAL: controllo finale superato", "sì", None),
            ("srv_ricavi_sal", "Caso 1 · Ricavi per servizi (SAL 100%)", 12000.00, 0.005),
            ("srv_acconti", "Caso 1 · Conto 19 Acconti da clienti dopo la fattura finale", 0.00, 0.005),
            ("srv_crediti", "Caso 1 · Crediti verso il cliente dopo il saldo", 0.00, 0.005),
            ("srv_caso2", "Caso 2 · Canone: controllo finale superato", "sì", None),
            ("srv_risconto", "Caso 2 · Risconto attivo al 31/12/2027", 1800.00, 0.005),
            ("srv_rateo", "Caso 2 · Rateo attivo al 31/12/2027", 1000.00, 0.005),
            ("srv_costo_canone", "Caso 2 · Costo del canone di competenza 2027", 600.00, 0.005),
            ("srv_caso3", "Caso 3 · Parcella: controllo finale superato", "sì", None),
            ("srv_ritenute", "Caso 3 · Erario c/ritenute dopo l'F24", 0.00, 0.005),
            ("srv_uscite_parcella", "Caso 3 · Uscite di banca (netto + F24)", 2537.60, 0.005),
            ("srv_caso4", "Caso 4 · Noleggio: controllo finale superato", "sì", None),
            ("srv_ricavi_noleggio", "Caso 4 · Ricavi da noleggio e posa di competenza 2027", 1800.00, 0.005),
            ("srv_risconto_passivo", "Caso 4 · Risconto passivo del canone al 31/12/2027", 900.00, 0.005),
            ("srv_fondo_amm", "Caso 4 · Fondo ammortamento delle transenne", 735.00, 0.005),
            ("srv_iva_noleggio", "Caso 4 · IVA a debito (senza l'IVA in split payment)", 484.00, 0.005),
        ],
    },
    "riconciliazione-mastrini": {
        "titolo": "Laboratorio Riconciliazione mastrini — quadratura dei saldi e pratica di chiusura (6 mastri)",
        "versione": "lab-ric",
        "attesi": [
            ("ric_normalizza", "Normalizzatore superato", "sì", None),
            ("ric_scaricati", "Mastri scaricati con il loro riscontro", 6, 0),
            ("ric_quadrati", "Mastri con quadratura del saldo verificata", 6, 0),
            ("ric_abbinati", "Mastri abbinati riga per riga (L1-L4)", 6, 0),
            ("ric_scostamento", "Scostamento di saldo trovato sul mastro 06 Transitori", -1000.00, 0.005),
            ("ric_azioni", "Azione corretta su ogni anomalia", "sì", None),
            ("ric_pratica", "Pratica di chiusura", "chiusa", None),
        ],
    },
    "s4-vendite-copa": {
        "titolo": "Sistema integrato — vendite, resi, acconti e redditività (gennaio)",
        "versione": "erp-ft",
        "attesi": [
            ("ordini_or", "Ordini cliente (VA01)", 4, 0),
            ("acconti_chiusi", "Conto 19 Acconti da clienti dopo la fattura", 0.00, 0.005),
            ("note_credito", "Note di credito emesse (reso RE + abbuono G2)", 2, 0),
            ("ricavi_netti_copa", "Ricavi netti dopo rettifiche (KE30)", 44773.00, 0.005),
            ("mdc1", "Margine di contribuzione I (KE30)", 19946.00, 0.005),
            ("mdc2", "Margine di contribuzione II (KE30)", 18593.81, 0.005),
            ("crediti_clienti", "Crediti verso clienti aperti (conto 11)", 35969.26, 0.005),
            ("banca_finale", "Banca a fine gennaio", 68653.80, 0.005),
        ],
    },
    "s4-costi-ml": {
        "titolo": "Sistema integrato — costi del prodotto e Material Ledger (febbraio)",
        "versione": "erp-ft",
        "attesi": [
            ("std_tr_std", "Nuovo costo standard TR-STD con i sovraccosti (CK24)", 34.47, 0.005),
            ("rivalutazione", "Rivalutazione del magazzino al rilascio (conto 64)", 670.90, 0.005),
            ("pd_acquisti", "Differenze prezzo sull'acquisto del ferro di febbraio", 450.00, 0.005),
            ("varianza_lotto", "Varianza di lotto dell'ordine TR-ALTA (100 pz)", 61.60, 0.005),
            ("varianze_ordini", "Varianze liquidate sugli ordini (KO88)", 611.73, 0.005),
            ("ml_venduto", "Differenze prezzo al venduto (conto 42)", 186.33, 0.005),
            ("prezzo_effettivo_ped", "Prezzo effettivo periodico TR-PED (Material Ledger)", 34.11, 0.005),
            ("mdc1_febbraio", "MdC I di febbraio a costo effettivo (KE30)", 9339.87, 0.005),
        ],
    },
    "s4-magazzino": {
        "titolo": "Sistema integrato — magazzino WMS e inventario (marzo, UF 9)",
        "versione": "erp-ft",
        "attesi": [
            ("wm_attivo", "Magazzino W100 attivo", "sì", None),
            ("compiti_confermati", "Compiti di magazzino confermati a marzo (messe a posto)", 5, 0),
            ("udc_ferro", "Fasci di ferro in catasta", 8, 0),
            ("inventari_chiusi", "Documenti d'inventario chiusi", 1, 0),
            ("riconte", "Posizioni ricontate (oltre tolleranza)", 2, 0),
            ("differenze_65_marzo", "Differenze inventariali registrate a marzo (conto 65)", 68.94, 0.005),
            ("giacenza_tr_std", "Giacenza TR-STD a fine marzo, dopo l'inventario", 68, 0),
            ("quadratura_im_wm", "Quadratura contabilità di magazzino – WMS", "sì", None),
        ],
    },
    "s4-spedizione": {
        "titolo": "Sistema integrato — spedizione: prelievo, imballo, trasporto, DDT (aprile, UF 10)",
        "versione": "erp-ft",
        "attesi": [
            ("consegne_wm_uscite", "Consegne uscite dal magazzino a ubicazioni", 2, 0),
            ("compiti_prelievo", "Compiti di prelievo confermati (con la differenza)", 8, 0),
            ("colli", "Colli imballati con SSCC", 7, 0),
            ("peso_lordo", "Peso lordo spedito (kg)", 3145, 0.005),
            ("trasporti_partiti", "Trasporti partiti", 1, 0),
            ("ddt", "DDT emessi", 2, 0),
            ("differenze_65", "Differenze inventariali (inventario + prelievo)", 133.72, 0.005),
            ("giacenza_tr_ped", "Giacenza TR-PED dopo la spedizione", 148, 0),
        ],
    },
    "s4-innovazione": {
        "titolo": "Sistema integrato — innovazione del magazzino: slotting, ondate, RFID (maggio, UF 11)",
        "versione": "erp-ft",
        "attesi": [
            ("slotting", "Trasferimenti di slotting confermati (orizzonte 90 giorni)", 1, 0),
            ("ondata_compiti", "Compiti dell'ondata", 4, 0),
            ("ondata_metri", "Metri teorici del giro a ondata", 52, 0.005),
            ("ondata_metri_ordine", "Metri teorici con un giro per consegna", 64, 0.005),
            ("rfid_letture", "Colli letti dal varco RFID", 4, 0),
            ("colli_maggio", "Colli imballati a maggio", 4, 0),
            ("consegne_maggio", "Consegne di maggio uscite", 2, 0),
            ("giacenza_tr_ped_maggio", "Giacenza TR-PED a fine maggio", 28, 0),
        ],
    },
    "s4-tesoreria-paghe": {
        "titolo": "Sistema integrato — tesoreria e paghe (giugno)",
        "versione": "erp-ft",
        "attesi": [
            ("f110_totale", "Pagamenti F110 eseguiti", 10980.00, 0.005),
            ("righe_automatiche", "Righe dell'estratto abbinate in automatico", 6, 0),
            ("estratto_completo", "Estratto conto registrato per intero", "sì", None),
            ("banca_15_06", "Saldo della banca al 15/06", 103535.81, 0.005),
            ("crediti_30_06", "Crediti verso clienti al 30/06", 49752.91, 0.005),
            ("netti_giugno", "Netti in busta di giugno", 5594.55, 0.005),
            ("irpef_giugno", "IRPEF trattenuta a giugno", 730.97, 0.005),
            ("costo_personale_giugno", "Costo del personale di giugno (80 + 81 + 82)", 9792.99, 0.005),
        ],
    },
    "s4-valute": {
        "titolo": "Sistema integrato — valute estere e F24 (luglio)",
        "versione": "erp-ft",
        "attesi": [
            ("fatture_valuta", "Fatture in valuta registrate", 3, 0),
            ("ricavi_servizi", "Ricavi per servizi in euro (conto 44)", 30000.00, 0.005),
            ("iva_reverse_charge", "IVA in reverse charge sulla fattura estera", 1100.00, 0.005),
            ("utili_cambi", "Utili su cambi realizzati", 370.37, 0.005),
            ("perdite_cambi", "Perdite su cambi realizzate", 45.87, 0.005),
            ("perdita_valutazione", "Perdita su cambi non realizzata al 31/07", 178.57, 0.005),
            ("credito_usd_aperto", "Credito in USD ancora aperto", 11000.00, 0.005),
            ("f24_versato", "F24 versato a luglio", 3603.92, 0.005),
        ],
    },
    "s4-controlli": {
        "titolo": "Sistema integrato — ruoli, crediti, storni e SdI, acquisti approvati, lotti e seriali, tredicesima (agosto – dicembre)",
        "versione": "erp-ft",
        "attesi": [
            ("ordini_rilasciati_vkm1", "Ordini rilasciati dal responsabile crediti (VKM1)", 1, 0),
            ("fatture_stornate_ago", "Fatture stornate prima dell'invio allo SdI (VF11)", 1, 0),
            ("documenti_sdi", "Documenti trasmessi allo SdI", 3, 0),
            ("nota_credito_td04", "Nota di credito TD04 a Delta (IVA compresa)", 244.00, 0.005),
            ("rda_ordinate", "Richieste d'acquisto approvate e ordinate", 1, 0),
            ("ferro_colata_0816", "Ferro della colata COL-0816 in giacenza dopo la rottamazione (kg)", 3000, 0.005),
            ("seriali_presso_clienti", "Transenne alte con numero di serie presso i clienti", 320, 0),
            ("tredicesima_dicembre", "Tredicesime pagate a dicembre", 6950.00, 0.005),
        ],
    },
    "libero": {"titolo": "Lavoro libero (senza numeri di controllo)", "versione": None, "attesi": []},
}


# Firenze 30 ore dal 12/11/2026: «Dicembre in magazzino · essenziale», stessa azienda senza deposito esterno
# né letture di approfondimento. Solo quantità, documenti e compiti.
_ESSENZIALE = {"dm_corso", "dc_costituzione", "dm_ferro_ricevuto", "dm_rottamato_kg", "dc_ordini_pp", "dc_scorte",
               "dm_consegne_spedite", "dc_colli", "mg_ondate", "mg_inventari_chiusi", "dm_differenza_kit",
               "rw_compiti_confermati", "rw_compiti_aperti", "quadratura_im_wm"}
ESERCIZI["dicembre-magazzino-30"] = {
    "titolo": "Dicembre in magazzino · essenziale (Firenze 30 ore, magazzinieri, senza ragioneria)",
    "versione": "erp-ft",
    "attesi": [(k, label, 23 if k == "rw_compiti_confermati" else v, tol)
               for k, label, v, tol in ESERCIZI["dicembre-magazzino"]["attesi"] if k in _ESSENZIALE],
}


# Bonus dell'Executive Master COO: stesse operazioni di «Dicembre · essenziale», più le tappe di decisione e di lettura del giornale.
ESERCIZI["coo-operativo"] = {
    "titolo": "Dal piano alla porta del cliente (Executive Master COO, bonus operativo)",
    "versione": "erp-ft",
    "attesi": list(ESERCIZI["dicembre-magazzino-30"]["attesi"]),
}


# Secondo bonus dell'Executive Master COO: il ciclo CO del corso Amministrazione, con un ordine che non va come il piano.
ESERCIZI["coo-standard"] = {
    "titolo": "Dal piano alle varianze (Executive Master COO)",
    "versione": "erp-ft",
    "attesi": [
        ("cs_avvio", "Azienda 2027 avviata", "sì", None),
        ("cs_budget", "Budget dei centri di produzione (KP06)", 126000.00, 0.05),
        ("cs_ltp", "Volume del piano di lungo periodo (LTP)", 3000, 0),
        ("cs_tariffa", "Tariffe dei tre reparti (KSPI)", "28.00/28.00/28.00", None),
        ("cs_std", "Costo standard della TR-STD (CK11N, CK24)", 35.08, 0.005),
        ("cs_prezzo", "Varianza di prezzo del ferro", 70.00, 0.005),
        ("cs_quantita", "Varianza di quantità del ferro", 38.00, 0.005),
        ("cs_ore", "Varianza delle ore di lavorazione", 112.00, 0.005),
        ("cs_lotto", "Varianza di lotto", 18.48, 0.005),
        ("cs_totale", "Varianza totale dell'ordine (KO88)", 181.90, 0.005),
        ("cs_ml", "Material Ledger di febbraio chiuso (CKMLCP)", "sì", None),
    ],
}


# Firenze (30 ore) condivide i documenti logistici del Magazziniere 5.0,
# ma il voto riguarda SOLO scorte, WMS, picking, SSCC, inventario e quadratura.
# Nessun indicatore ricavato da Dare/Avere o da conti di contabilità generale.
_INDICATORI_FIRENZE = {
    "mg_percorso", "mg_scorte", "mg_colli", "mg_ondate",
    "mg_inventari_chiusi", "rw_compiti_aperti", "quadratura_im_wm",
}
ESERCIZI["firenze-30"] = {
    "titolo": "Firenze · Innovazione digitale nel magazzino (30 ore, senza ragioneria)",
    "versione": "erp-ft",
    "attesi": [
        indicatore for indicatore in ESERCIZI["magazziniere-5"]["attesi"]
        if indicatore[0] in _INDICATORI_FIRENZE
    ],
}


def scelte(versione=None):
    return [(k, e["titolo"]) for k, e in ESERCIZI.items() if not versione or e["versione"] in (None, versione)]


# Dicembre: il vecchio schema resta valido per fotografie e aziende già salvate.
# Il modello nuovo elimina 56 euro di attività (7.336 -> 7.280) e conserva lo
# stesso ferro consumato e COGS; ante imposte 2.573,32 - 56 = 2.517,32.
_DICEMBRE_WIP_ATTESI = {
    "dc_ordini_pp": ("Ordini indipendenti: TR-STD a fasi + HALB a scorta", 2),
    "dc_scorte": ("Scorte finali: ferro kg / SL-TAGLIO / TR-STD", "740/19/0"),
    "dc_rimanenze": ("Rimanenze al 31/12 (ferro 703 + HALB 277,40)", 980.40),
    "dc_ires": ("IRES 2026", 604.16),
    "dc_irap": ("IRAP 2026", 98.18),
    "dc_utile": ("Utile d'esercizio 2026", 1814.98),
}
ESERCIZI["dicembre-wms"]["attesi_per_modello"] = {
    "wip-fasi-v1": [
        (k, *_DICEMBRE_WIP_ATTESI[k], tol) if k in _DICEMBRE_WIP_ATTESI else (k, label, valore, tol)
        for k, label, valore, tol in ESERCIZI["dicembre-wms"]["attesi"]
    ],
}


# Dicembre con la finanza (dal 5/11/2026): mutuo, parcella con ritenuta, noleggio pagato con una tratta scontata,
# leasing del carrello, rateo sugli interessi, risconto del maxicanone, svalutazione crediti. I lavori senza mutuo
# restano corretti con i numeri di prima; quelli con il mutuo hanno questi.
_DICEMBRE_FIN_ATTESI = {
    "dc_risconto": ("Risconti attivi (assicurazione 1.098,08 + maxicanone 1.785,22)", 2883.30),
    "dc_rateo": ("Ratei passivi (fitto 1.033,33 + interessi del mutuo 54,19)", 1087.52),
    "dc_credito_iva": ("Credito IVA riportato al 2027", 3836.80),
    "dc_ires": ("IRES 2026", 507.68),
    "dc_irap": ("IRAP 2026 (interessi e svalutazione non deducibili)", 87.55),
    "dc_utile": ("Utile d'esercizio 2026", 1520.09),
}
_DICEMBRE_FIN_NUOVI = [
    ("dc_mutuo", "Debito per mutuo al 31/12", 30000.00, 0.005),
    ("dc_interessi_mutuo", "Rateo di interessi sul mutuo", 54.19, 0.005),
    ("dc_ritenuta", "Ritenuta d'acconto da versare (1040)", 200.00, 0.005),
    ("dc_bollo", "Bollo sulla tratta (12‰)", 14.64, 0.005),
    ("dc_leasing", "Canoni di leasing di competenza 2026", 14.78, 0.005),
    ("dc_svalutazione", "Svalutazione crediti (0,5%)", 64.56, 0.005),
]
_DICEMBRE_FIN_BANCA = 27726.73   # mutuo 30.000 − spese 200 − bollo − maxicanone − assegno + sconto


# Affitto del capannone (dal 16/11/2026): contratto firmato il 01/12 con cauzione di 3.000 € (09.20) e canone
# trimestrale ANTICIPATO di 3.000 € pagato il 01/12. Al 31/12 non c'è più il rateo passivo di 1.033,33 sul fitto
# posticipato ma un risconto attivo di 1.966,67 (59/90 giorni): il costo del 2026 (1.033,33), l'utile e le imposte
# non cambiano; la banca scende di 6.000. I lavori salvati senza cauzione restano corretti con i numeri di prima.
_DICEMBRE_AFFITTO_RISCONTO = 1966.67
_DICEMBRE_AFFITTO_RATEO = 1033.33
_DICEMBRE_AFFITTO_BANCA = -6000.00
_DICEMBRE_AFFITTO_NUOVI = [
    ("dc_cauzione", "Deposito cauzionale del capannone (09.20)", 3000.00, 0.005),
    ("dc_fitto", "Fitti passivi di competenza 2026 (3.000 − risconto 1.966,67)", 1033.33, 0.005),
]


def _dicembre_con_affitto(stato):
    return any((x or {}).get("conto") == "09.20"
               for r in ((stato or {}).get("registrazioni") or []) for x in ((r or {}).get("righe") or []))


# Spese generali di dicembre (dal 16/11/2026): corriere, telefono, hotel, carburante (IVA 40%), rappresentanza (IVA
# indetraibile) e manutenzione pagati il 18/12, imposta di registro del contratto d'affitto (metà nostra) il 01/12.
# Costi 1.189,20; variazioni IRES automatiche 188,96; IRAP senza limiti (società di capitali). Numeri con finanza e affitto.
_DICEMBRE_SPESE_ATTESI = {
    "dc_credito_iva": ("Credito IVA riportato al 2027 (+ 133,80 delle spese generali)", 3970.60),
    "dc_ires": ("IRES 2026 (con le variazioni di carburante, telefono e rappresentanza)", 267.62),
    "dc_irap": ("IRAP 2026 (spese generali deducibili per intero)", 41.17),
    "dc_utile": ("Utile d'esercizio 2026", 617.33),
}
_DICEMBRE_SPESE_BANCA = -1383.00
_DICEMBRE_SPESE_NUOVI = [
    ("dc_spese_generali", "Spese generali 2026 (corriere, telefono, hotel, carburante, rappresentanza, manutenzione, registro)", 1189.20, 0.005),
    ("dc_rappresentanza", "Spese di rappresentanza con l'IVA indetraibile", 366.00, 0.005),
    ("dc_carburante", "Carburante con il 60% di IVA indetraibile", 113.20, 0.005),
]


def _dicembre_con_spese(stato):
    # solo le spese generali di DICEMBRE 2026: la nota spese del 2027 (cena di rappresentanza, 54.50) non le deve accendere
    return any((x or {}).get("conto") in ("54.50", "57.10")
               for r in ((stato or {}).get("registrazioni") or []) if ((r or {}).get("data") or "") <= "2026-12-31"
               for x in ((r or {}).get("righe") or []))


def _dicembre_con_finanza(stato):
    return any(abs((m or {}).get("importo") or 0) > 0 for m in (((stato or {}).get("fin") or {}).get("mutui") or []))


_S4_SLOTTING_STORICO = {
    "slotting": ("Trasferimenti di slotting confermati (lavoro salvato con la regola precedente)", 3),
    "ondata_metri": ("Metri del giro a ondata (regola precedente)", 22),
    "ondata_metri_ordine": ("Metri con un giro per consegna (regola precedente)", 34),
}


def _s4_slotting_storico(stato):
    """Lavoro S4 di maggio fatto con lo slotting a 3 trasferimenti (prima dell'orizzonte economico a 90 giorni)."""
    wm = (stato or {}).get("wm") or {}
    return sum(1 for t in wm.get("compiti") or [] if t.get("tipo") == "TRASF" and "slotting" in (t.get("motivo") or "")) >= 3


def attesi_esercizio(codice, stato=None):
    """Numeri di controllo secondo il modello salvato, senza migrare l'archivio."""
    esercizio = ESERCIZI.get(codice) or ESERCIZI["libero"]
    modello = (stato or {}).get("produzioneModello")
    attesi = esercizio.get("attesi_per_modello", {}).get(modello, esercizio["attesi"])
    finanza = codice == "dicembre-wms" and stato is not None and _dicembre_con_finanza(stato)
    if codice == "dicembre-wms" and stato is not None and not _addizionali_trattenute_a_dicembre(stato):
        # paghe come nella realtà: a dicembre 2026 nessuna rata di addizionali (si trattengono a rate nel 2027),
        # quindi in busta e in banca escono 96 € in più rispetto ai lavori salvati prima della correzione
        attesi = [(k, label, 51790.42 if k == "dc_banca_31_12" else v, tol) for k, label, v, tol in attesi]
    if finanza:
        attesi = [(k, *_DICEMBRE_FIN_ATTESI[k], tol) if k in _DICEMBRE_FIN_ATTESI
                  else (k, label, round(v + _DICEMBRE_FIN_BANCA, 2), tol) if k == "dc_banca_31_12"
                  else (k, label, v, tol) for k, label, v, tol in attesi] + _DICEMBRE_FIN_NUOVI
    if codice == "dicembre-wms" and stato is not None and _dicembre_con_affitto(stato):
        def _affitto(k, label, v, tol):
            if k == "dc_risconto":
                return (k, label.replace("Risconti attivi (", "Risconti attivi (fitto 1.966,67 + ").replace(
                    "Risconto attivo sull'assicurazione", "Risconti attivi (assicurazione 1.098,08 + fitto 1.966,67)"),
                        round(v + _DICEMBRE_AFFITTO_RISCONTO, 2), tol)
            if k == "dc_rateo":
                resto = round(v - _DICEMBRE_AFFITTO_RATEO, 2)
                return (k, "Ratei passivi (solo interessi del mutuo: il fitto è anticipato)" if resto else
                        "Ratei passivi (nessuno: il fitto è pagato in anticipo)", resto, tol)
            if k == "dc_banca_31_12":
                return (k, label, round(v + _DICEMBRE_AFFITTO_BANCA, 2), tol)
            return (k, label, v, tol)
        attesi = [_affitto(*a) for a in attesi] + _DICEMBRE_AFFITTO_NUOVI
    if codice == "dicembre-wms" and stato is not None and _dicembre_con_spese(stato):
        attesi = [(k, *_DICEMBRE_SPESE_ATTESI[k], tol) if k in _DICEMBRE_SPESE_ATTESI
                  else (k, label, round(v + _DICEMBRE_SPESE_BANCA, 2), tol) if k == "dc_banca_31_12"
                  else (k, label, v, tol) for k, label, v, tol in attesi] + _DICEMBRE_SPESE_NUOVI
    if codice == "dicembre-wms" and stato is not None and _dicembre_con_ammanco_ferro(stato):
        attesi = [_ammanco_ferro(*a) for a in attesi] + _DICEMBRE_AMMANCO_NUOVI
    if codice == "dicembre-wms" and stato is not None:
        # operazioni 2027-2028 dopo il bilancio: controlli in più SOLO se nel lavoro c'è l'operazione (nessun numero 2026 cambia)
        nuovi_2027 = _dicembre_2027_attesi(stato)
        if nuovi_2027:   # senza le operazioni 2027 resta la stessa lista di prima, non una copia
            attesi = attesi + nuovi_2027
    if codice == "s4-innovazione" and stato is not None and _s4_slotting_storico(stato):
        # lavori salvati prima del 20/12/2026: lo slotting proponeva 3 trasferimenti e l'ondata misurava 22 m contro 34 m.
        # Quei lavori erano corretti con le regole di allora: li confrontiamo con i numeri di allora (nessuna migrazione).
        attesi = [(k, _S4_SLOTTING_STORICO[k][0], _S4_SLOTTING_STORICO[k][1], tol) if k in _S4_SLOTTING_STORICO
                  else (k, label, v, tol) for k, label, v, tol in attesi]
    if codice in ("dicembre-magazzino", "dicembre-magazzino-30", "coo-operativo") and stato is not None and _dicembre_con_ammanco_ferro(stato):
        # stessi 12 kg nel corso magazzino: cambia solo la giacenza del ferro (niente imposte né utile)
        attesi = [(k, label.replace("ferro kg", "ferro kg (dopo l'ammanco di 12)"), "728/" + v[4:], tol)
                  if k == "dc_scorte" and isinstance(v, str) and v.startswith("740/") else (k, label, v, tol)
                  for k, label, v, tol in attesi] + _DICEMBRE_AMMANCO_NUOVI
    return attesi


# Inventario periodico di fine anno (dal 20/11/2026): si contano ferro, semilavorati e prodotti finiti in tutte le
# loro ubicazioni. Nel fascio della colata COL-1206 mancano 12 kg (buono di prelievo BP-2912 mai registrato):
# rettifica 711 D 65 / A 12 per 12 × 0,95 = 11,40. Ferro 740 → 728 kg; costo in più 11,40, quindi IRES −2,74
# (24%), IRAP −0,44 (3,9%), utile −8,22. Banca e IVA non cambiano. I lavori salvati senza l'ammanco restano corretti.
_DICEMBRE_AMMANCO_KG = 12
_DICEMBRE_AMMANCO_VALORE = 11.40
_DICEMBRE_AMMANCO_DELTA = {"dc_rimanenze": -11.40, "dc_differenza_inventario": 11.40,
                           "dc_ires": -2.74, "dc_irap": -0.44, "dc_utile": -8.22}
_DICEMBRE_AMMANCO_NUOVI = [
    ("dc_ammanco_ferro", "Ammanco di ferro all'inventario (kg, colata COL-1206)", 12, 0),
]


# Operazioni 2027-2028 aggiunte in coda a «Dicembre» (dic 2026, capitoli 17-19): tutte con data da maggio 2027, quindi
# i numeri del 2026 (s26) non cambiano. Ogni controllo compare solo se nel lavoro c'è il conto dell'operazione; un lavoro
# salvato prima non ha nessuno di questi conti e il suo report resta identico.
_DICEMBRE_2027 = [
    ("36", "d7_anticipi_sbf", "Anticipi Ri.Ba. salvo buon fine chiusi (buon fine e insoluto)", 0.00),
    ("62", "d7_perdita_crediti", None, None),
    ("85", "d7_sopravvenienza_passiva", "Sopravvenienza passiva (trasporto 2026 fatturato nel 2027)", 150.00),
    ("30.20", "d7_capitale_soci", "Versamenti dei soci in conto capitale (patrimonio netto)", 10000.00),
    ("37.20", "d7_finanziamento_soci", "Finanziamento soci (debito)", 15000.00),
    ("09.40", "d7_anticipi_dipendenti", "Anticipi trasferta giustificati con la nota spese", 0.00),
    ("38.20", "d7_carta", "Carta di credito aziendale riconciliata", 0.00),
    ("39.50", "d7_fondo_garanzia", "Fondo garanzia prodotti dopo la riparazione (2% delle vendite 2027 − 80)", None),
    # F24 2027: debiti IRES e IRAP 2026 chiusi (saldo il 30/06, IRAP col ravvedimento il 10/07), acconti 2027 = 100% delle imposte 2026
    ("17.10", "d7_acconti_ires", None, None),
    ("17.20", "d7_acconti_irap", None, None),
    ("17.10", "d7_erario_ires", "Debito IRES 2026 chiuso con l'F24 del 30/06/2027", 0.00),
    ("85.10", "d7_erario_irap", "Debito IRAP 2026 chiuso con il ravvedimento del 10/07/2027", 0.00),
    ("29.20", "d7_sostitutiva_tfr", "Imposta sostitutiva sul TFR versata a saldo il 16/02/2028", 0.00),
]


def _acconto_storico(imposta):
    """Acconto 2027 col metodo storico: 100% dell'imposta 2026, non dovuto fino a 20,66 € (art. 17 DPR 435/2001)."""
    return round(imposta, 2) if imposta > 20.66 else 0.0


def _dicembre_2027_attesi(stato):
    regs = [r for r in ((stato or {}).get("registrazioni") or []) if (r or {}).get("data", "") >= "2027-05-01"]
    conti = {(x or {}).get("conto") for r in regs for x in ((r or {}).get("righe") or [])}
    out = []
    for conto, chiave, label, valore in _DICEMBRE_2027:
        if conto not in conti:
            continue
        if chiave == "d7_perdita_crediti":
            # imponibile 1.500 meno il fondo svalutazione accantonato a dicembre 2026 (0,5%, se c'è)
            fondo = -round(sum((1 if x.get("dareAvere") == "DARE" else -1) * (x.get("importo") or 0)
                               for r in ((stato or {}).get("registrazioni") or []) if (r.get("data") or "") <= "2026-12-31"
                               and r.get("chiusura") not in ("epilogo", "stato patrimoniale", "riapertura")
                               for x in r.get("righe") or [] if x.get("conto") == "11.90"), 2)
            out.append((chiave, "Perdita su crediti Usato Epsilon (1.500 − fondo svalutazione %s)" % f"{fondo:.2f}".replace(".", ","),
                        round(1500 - min(max(fondo, 0), 1500), 2), 0.005))
        elif chiave in ("d7_acconti_ires", "d7_acconti_irap"):
            imp = next((x for x in (((stato or {}).get("chiusura") or {}).get("imposte") or []) if str(x.get("anno")) == "2026"), {})
            quale = "ires" if chiave == "d7_acconti_ires" else "irap"
            out.append((chiave, "Acconti %s 2027 versati (metodo storico: 100%% del %s 2026)" % (quale.upper(), quale.upper()),
                        _acconto_storico(imp.get(quale) or 0), 0.005))
        elif chiave == "d7_fondo_garanzia":
            ricavi = -round(sum((1 if x.get("dareAvere") == "DARE" else -1) * (x.get("importo") or 0) for r in regs + [
                r for r in ((stato or {}).get("registrazioni") or []) if "2027-01-01" <= (r.get("data") or "") < "2027-05-01"]
                if (r.get("data") or "") <= "2027-12-31" and not r.get("chiusura") for x in r.get("righe") or [] if x.get("conto") == "40"), 2)
            riparato = any(x.get("conto") == "39.50" and x.get("dareAvere") == "DARE" for r in regs for x in r.get("righe") or [])
            out.append((chiave, label, round(ricavi * 0.02 - (80 if riparato else 0), 2), 0.005))
        else:
            out.append((chiave, label, valore, 0.005))
    return out


def _dicembre_con_ammanco_ferro(stato):
    return any((r or {}).get("tipo") == "DIFFERENZA_INVENTARIO"
               and any((x or {}).get("conto") == "12" for x in ((r or {}).get("righe") or []))
               for r in ((stato or {}).get("registrazioni") or []))


def _ammanco_ferro(k, label, v, tol):
    if k == "dc_scorte" and isinstance(v, str) and v.startswith("740/"):
        return (k, label.replace("ferro kg", "ferro kg (dopo l'ammanco di 12)"), "728/" + v[4:], tol)
    if k == "dc_differenza_inventario":
        return (k, "Differenze inventariali (1 kit SL-TAGLIO 14,60 + 12 kg di ferro 11,40)",
                round(v + _DICEMBRE_AMMANCO_VALORE, 2), tol)
    if k == "dc_rimanenze":
        return (k, label.replace("ferro 703", "ferro 691,60"), round(v + _DICEMBRE_AMMANCO_DELTA[k], 2), tol)
    if k in _DICEMBRE_AMMANCO_DELTA:
        return (k, label, round(v + _DICEMBRE_AMMANCO_DELTA[k], 2), tol)
    return (k, label, v, tol)


def _addizionali_trattenute_a_dicembre(stato):
    cedolini = (((stato or {}).get("hr") or {}).get("cedolini")) or []
    return any(c.get("periodo") == "2026-12" and (c.get("addizionali") or 0) > 0 for c in cedolini)
