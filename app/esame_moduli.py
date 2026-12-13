"""Esame finale operativo per modulo del corso Master ERP Enterprise.

La parte pratica dell'esame confronta il lavoro salvato nel sistema integrato con i numeri attesi dell'esercizio
«Dicembre: dalla costituzione alla riapertura». Qui lo stesso confronto si divide per modulo del corso (MODULI_ERP) e
si completa con prove operative lette dai dati (che cosa l'allievo ha davvero fatto in ogni modulo), così il docente
vede modulo per modulo dove l'allievo è forte e dove no.

Regola dell'attestato: con ESAME_PER_MODULO=1 serve almeno l'80% in OGNI modulo obbligatorio; senza la variabile resta
la regola di sempre (80% dei numeri complessivi). I moduli integrativi (Qualità, Manutenzione, Progetti, Talenti)
sono prove facoltative: compaiono nell'esito, non contano per l'attestato e non cambiano il monte ore del corso.
"""
import json
import os

ESAME_PER_MODULO = os.environ.get("ESAME_PER_MODULO") == "1"
SOGLIA_MODULO = 0.8

# chiave dei numeri attesi → indice del modulo in MODULI_ERP (le chiavi non elencate vanno a «Cespiti, chiusura e riapertura»)
NUMERI = {
    0: ["dc_costituzione", "dc_capitale_versato"],
    1: ["dc_ritenuta", "dc_bollo", "dc_spese_generali", "dc_rappresentanza", "dc_carburante", "dc_credito_iva"],
    3: ["dc_scorte", "dc_rimanenze", "dc_rottamazione", "dc_differenza_inventario", "dc_ammanco_ferro"],
    4: ["dc_ordini_pp"],
    5: ["rw_compiti_aperti", "quadratura_im_wm", "dc_colli"],
    7: ["dc_banca_31_12", "dc_mutuo", "dc_interessi_mutuo", "dc_leasing", "dc_cauzione"],
}
ALTRO = 8


def _conta(s, *tipi):
    return sum(1 for r in s.get("registrazioni") or [] if r.get("tipo") in tipi and not r.get("stornata"))


def _quadrato(s):
    for r in s.get("registrazioni") or []:
        d = sum(float(x.get("importo") or 0) for x in r.get("righe") or [] if x.get("dareAvere") == "DARE")
        a = sum(float(x.get("importo") or 0) for x in r.get("righe") or [] if x.get("dareAvere") == "AVERE")
        if abs(d - a) > 0.01:
            return False
    return bool(s.get("registrazioni"))


# prove operative: (modulo, descrizione, funzione sullo stato)
OPERATIVE = [
    (0, "Anagrafiche di clienti, fornitori e materiali presenti", lambda s: bool(s.get("clienti")) and bool(s.get("fornitori")) and bool(s.get("materiali"))),
    (1, "Libro giornale quadrato in ogni registrazione", _quadrato),
    (1, "Fatture passive registrate e pagate", lambda s: _conta(s, "FATTURA_PASSIVA", "FATTURA_FORNITORE") > 0 and _conta(s, "PAGAMENTO_FORNITORE") > 0),
    (1, "Liquidazione IVA eseguita", lambda s: _conta(s, "LIQUIDAZIONE_IVA") > 0),
    (2, "Ordine cliente → consegna con uscita merci", lambda s: bool(s.get("ordini")) and any(c.get("pgi") for c in s.get("consegne") or [])),
    (2, "Fatture di vendita emesse", lambda s: _conta(s, "FATTURA") > 0),
    (2, "Incassi dai clienti registrati", lambda s: _conta(s, "INCASSO", "INCASSO_VALUTA") > 0),
    (2, "Redditività per segmento alimentata (CO-PA)", lambda s: bool(s.get("copa"))),
    (3, "Ordine d'acquisto con entrata merci", lambda s: bool(s.get("acquisti")) and _conta(s, "ENTRATA_ACQUISTO") > 0),
    (3, "Fattura del fornitore abbinata all'ordine", lambda s: _conta(s, "FATTURA_FORNITORE") > 0),
    (4, "Prelievi di materiale all'ordine (261)", lambda s: _conta(s, "PRELIEVO_261") > 0),
    (4, "Conferme di fase registrate", lambda s: _conta(s, "CONFERMA") > 0),
    (4, "Versamento del prodotto finito (101 da produzione)", lambda s: _conta(s, "ENTRATA_PRODUZIONE") > 0),
    (5, "Spedizioni con colli SSCC", lambda s: bool((s.get("sped") or {}).get("colli"))),
    (6, "Costo standard rilasciato", lambda s: bool(((s.get("costing") or {}).get("rilasci")))),
    (6, "Righe di redditività per cliente e materiale", lambda s: len(s.get("copa") or []) >= 2),
    (7, "Cedolini contabilizzati", lambda s: bool(((s.get("hr") or {}).get("registrati")))),
    (7, "Operazioni in valuta estera", lambda s: _conta(s, "FATTURA_VALUTA") > 0),
    (7, "F24 versato", lambda s: _conta(s, "F24") > 0),
    (8, "Ammortamenti calcolati", lambda s: _conta(s, "AMMORTAMENTO") > 0),
    (8, "Chiusura e riapertura dei conti", lambda s: _conta(s, "CHIUSURA_SP") > 0 and _conta(s, "RIAPERTURA") > 0),
]

INTEGRATIVI = [
    ("Qualità (QM)", [("Lotti di controllo con decisione d'impiego", lambda s: any(l.get("decisione") for l in (s.get("qm") or {}).get("lotti") or [])),
                      ("Avviso qualità chiuso con il metodo 8D", lambda s: any(a.get("stato") == "chiuso" for a in (s.get("qm") or {}).get("avvisi") or []))]),
    ("Manutenzione (PM)", [("Piano preventivo creato", lambda s: bool((s.get("pm") or {}).get("piani"))),
                           ("Ordine di manutenzione chiuso tecnicamente", lambda s: any(o.get("stato") == "chiuso" for o in (s.get("pm") or {}).get("ordini") or []))]),
    ("Progetti (PS)", [("Progetto rilasciato con WBS e budget", lambda s: any(p.get("rilascio") for p in (s.get("ps") or {}).get("progetti") or [])),
                       ("Investimento chiuso con nascita del cespite", lambda s: any(p.get("cespite") for p in (s.get("ps") or {}).get("progetti") or []))]),
    ("Gestione dei talenti", [("Competenze valutate e corso completato", lambda s: any(k.get("stato") == "completato" for k in (s.get("talenti") or {}).get("corsi") or [])),
                              ("Valutazione degli obiettivi chiusa", lambda s: bool((s.get("talenti") or {}).get("valutazioni")))]),
]


def prove_per_modulo(dati, moduli, confronto):
    """dati: lavoro salvato (JSON o dict); moduli: MODULI_ERP; confronto: righe del report (con «chiave»)."""
    s = json.loads(dati) if isinstance(dati, str) else (dati or {})
    dove = {k: i for i, chiavi in NUMERI.items() for k in chiavi}
    out = [{"titolo": m[0], "righe": []} for m in moduli]
    ultimo = len(moduli) - 1
    for r in confronto:
        out[dove.get(r.get("chiave"), ALTRO)]["righe"].append({"etichetta": r["etichetta"], "ok": bool(r["ok"]), "tipo": "numero"})
    for i, testo, f in OPERATIVE:
        try:
            esito = bool(f(s))
        except Exception:  # noqa: BLE001 — un lavoro incompleto non deve rompere l'esame
            esito = False
        out[i]["righe"].append({"etichetta": testo, "ok": esito, "tipo": "operazione"})
    # l'ultimo modulo (esercizio guidato e consegna) è l'insieme dei numeri: lo riassume
    tot = len(confronto)
    out[ultimo]["righe"] = [{"etichetta": f"Numeri attesi dell'esercizio esatti: {sum(1 for r in confronto if r['ok'])} su {tot}", "ok": tot > 0 and sum(1 for r in confronto if r["ok"]) / tot >= SOGLIA_MODULO, "tipo": "numero"}]
    for m in out:
        m["totale"] = len(m["righe"])
        m["esatti"] = sum(1 for r in m["righe"] if r["ok"])
        m["quota"] = m["esatti"] / m["totale"] if m["totale"] else 0.0
        m["superato"] = m["totale"] > 0 and m["quota"] >= SOGLIA_MODULO
    integrativi = []
    for titolo, prove in INTEGRATIVI:
        righe = []
        for testo, f in prove:
            try:
                esito = bool(f(s))
            except Exception:  # noqa: BLE001
                esito = False
            righe.append({"etichetta": testo, "ok": esito, "tipo": "operazione"})
        integrativi.append({"titolo": titolo, "righe": righe, "esatti": sum(1 for r in righe if r["ok"]), "totale": len(righe),
                            "superato": all(r["ok"] for r in righe)})
    return {"moduli": out, "integrativi": integrativi, "tutti_superati": all(m["superato"] for m in out),
            "regola_per_modulo": ESAME_PER_MODULO, "soglia": SOGLIA_MODULO}
