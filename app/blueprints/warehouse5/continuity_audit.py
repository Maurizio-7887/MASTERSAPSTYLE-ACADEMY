"""Read-only December → January Warehouse 5.0 compatibility audit.

This module deliberately never mutates stock, WMS, ERP, progress, or sessions.
It provides concrete evidence before an instructor adapts the legacy January
scenario (which was written for 200 / 200 / 300 preloaded finished products).
"""
from copy import deepcopy
from math import isfinite

EXPECTED_LEGACY = {"TR-STD": 200.0, "TR-ALTA": 200.0, "TR-PED": 300.0}
REQUIRED = ("giacenze", "wm", "movimenti")


def review_december_erp(raw):
    """Pure diagnostic over the *existing* ERP snapshot, never a migration."""
    issues = []
    if not isinstance(raw, dict):
        return {"schema": "w5-bridge-audit-v1", "safe_to_switch": False,
                "issues": [{"code": "invalid_erp", "message": "Stato ERP assente o non leggibile"}]}
    missing = [k for k in REQUIRED if k not in raw]
    if missing:
        issues.append({"code": "missing_sections", "message": "Sezioni ERP mancanti: " + ", ".join(missing)})
    stock = raw.get("giacenze") if isinstance(raw.get("giacenze"), dict) else {}
    wm = raw.get("wm") if isinstance(raw.get("wm"), dict) else {}
    quant = wm.get("quant")
    if not wm.get("attivo"):
        issues.append({"code": "wms_inactive", "message": "WMS non risulta attivo alla fine di Dicembre"})
    if not isinstance(quant, list):
        issues.append({"code": "missing_quant", "message": "UdC e ubicazioni WMS non disponibili"})
        quant = []
    if not isinstance(wm.get("ubicazioni"), dict) or not wm.get("ubicazioni"):
        issues.append({"code": "missing_locations", "message": "Mappa delle ubicazioni assente"})
    if not isinstance(raw.get("movimenti"), list):
        issues.append({"code": "missing_movements", "message": "Storico movimenti assente"})
    if not isinstance(stock, dict) or not stock:
        issues.append({"code": "empty_stock", "message": "Giacenze ERP assenti"})
    if raw.get("corsoMagazzino") != "dicembre-magazzino":
        issues.append({"code": "different_course", "message": "Questo stato non identifica il corso Dicembre Magazzino"})

    deltas = []
    for mat, target in EXPECTED_LEGACY.items():
        qty = stock.get(mat)
        try:
            n = float(qty)
            valid = isfinite(n) and n >= 0
        except (ValueError, TypeError):
            n, valid = 0.0, False
        if not valid:
            issues.append({"code": "invalid_quantity", "message": f"Giacenza non valida per {mat}"})
        elif abs(n-target)>1e-9:
            deltas.append({"materiale": mat, "saldo_dicembre": n,
                           "gennaio_preset": target, "differenza": round(n-target, 4)})

    tasks = wm.get("compiti") if isinstance(wm.get("compiti"), list) else []
    pending = sum(1 for t in tasks if isinstance(t, dict) and t.get("stato") not in ("confermato", "annullato"))
    active_inv = sum(1 for d in (wm.get("inventari") if isinstance(wm.get("inventari"), list) else [])
                     if isinstance(d, dict) and d.get("stato") != "chiuso")
    if pending:
        issues.append({"code": "open_tasks", "message": f"{pending} compiti WMS ancora aperti"})
    if active_inv:
        issues.append({"code": "open_inventory", "message": f"{active_inv} inventari ancora aperti"})
    if deltas:
        issues.append({"code": "scenario_stock_mismatch",
                       "message": "Il Gennaio originale presuppone giacenze diverse dal saldo reale di Dicembre"})
    # Even if the three finished-stock figures happen to match, underlying
    # purchase/production orders, date and document numbering may not.
    issues.append({"code": "scenario_document_reconciliation_required",
                   "message": "Verificare ordini, lotti, date e progressivi prima di riutilizzare i 82 passi originali"})

    return {
        "schema": "w5-bridge-audit-v1", "safe_to_switch": False,
        "december_course": raw.get("corsoMagazzino") == "dicembre-magazzino",
        "wms_active": bool(wm.get("attivo")),
        "material_count": len(stock),
        "wms_quant_count": len(quant),
        "wms_open_tasks": pending,
        "open_inventory_count": active_inv,
        "movements_count": len(raw.get("movimenti")) if isinstance(raw.get("movimenti"), list) else 0,
        "scenario_legacy_stock_deltas": deltas,
        "issues": issues,
        "note": ("Sola diagnosi. Non modifica saldi, documenti o progressi. "
                 "Non autorizza automaticamente un nuovo corso o un preset.")
    }


def audit_of_state_row(row):
    """Read a SQLAlchemy row without mutating its JSON."""
    if row is None:
        return review_december_erp(None)
    import json
    try:
        erp = json.loads(row.dati) if isinstance(row.dati, str) else deepcopy(row.dati)
    except (ValueError, TypeError):
        erp = None
    return review_december_erp(erp)


# ---------------------------------------------------------------------------
# Piano di continuità Dicembre → Gennaio V2 (sola lettura, nessuna migrazione)
# ---------------------------------------------------------------------------

def _num(v):
    try:
        n = float(v)
        return n if isfinite(n) else 0.0
    except (TypeError, ValueError):
        return 0.0


def saldi_iniziali_gennaio(raw):
    """Legge lo stato ERP REALE di fine Dicembre e restituisce il punto di
    partenza di Gennaio: giacenze per materiale, lotti del ferro (dal più
    vecchio) e quantità per ubicazione. Non modifica nulla."""
    raw = raw if isinstance(raw, dict) else {}
    giac = {k: _num(v) for k, v in (raw.get("giacenze") or {}).items()}
    lotti_reg = (raw.get("lotti") or {}).get("FERRO") or {}
    quant = [q for q in ((raw.get("wm") or {}).get("quant") or [])
             if isinstance(q, dict) and _num(q.get("qta")) > 0]
    bloccate = {"Q-ZONE", "DIFF"}
    lotti_ferro = {}
    for q in quant:
        if q.get("mat") == "FERRO" and q.get("ubic") not in bloccate:
            lotti_ferro[q.get("lotto") or "-"] = lotti_ferro.get(q.get("lotto") or "-", 0.0) + _num(q.get("qta"))
    ordine = sorted(lotti_ferro, key=lambda l: ((lotti_reg.get(l) or {}).get("data") or "9999", l))
    return {
        "giacenze": giac,
        "lotti_ferro": [{"lotto": l, "qta": lotti_ferro[l],
                         "data": (lotti_reg.get(l) or {}).get("data")} for l in ordine],
        "ubicazioni": [{"ubic": q.get("ubic"), "mat": q.get("mat"), "qta": _num(q.get("qta")),
                        "lotto": q.get("lotto")} for q in quant],
        "bloccato": sum(_num(q.get("qta")) for q in quant if q.get("ubic") in bloccate),
    }


def piano_continuita(raw, config=None):
    """Verifica che il Gennaio V2 sia fattibile partendo dai saldi reali.

    Restituisce, ordine per ordine, da dove arriva la merce (giacenza,
    semilavorati, produzione) e il saldo del ferro passo dopo passo. Se manca
    qualcosa indica il passo esatto che resterebbe scoperto."""
    if config is None:
        from . import january_v2_config as config
    base = saldi_iniziali_gennaio(raw)
    g = dict(base["giacenze"])
    ferro_libero = sum(l["qta"] for l in base["lotti_ferro"])
    passi, scoperti = [], []

    acq = config.ACQUISTO_FERRO
    reso = config.RESO_QUALITA
    buono = acq["qta"] - reso["qta"]
    ferro = ferro_libero
    passi.append({"passo": "Saldo ferro di fine Dicembre", "ferro_kg": ferro})
    ferro += acq["qta"]
    passi.append({"passo": f"Entrata {acq['qta']:g} kg {acq['colata']} in controllo qualità", "ferro_kg": ferro})
    ferro -= reso["qta"]
    passi.append({"passo": f"Reso 122 di {reso['qta']:g} kg scartati", "ferro_kg": ferro})

    kit = g.get("SL-TAGLIO", 0.0)
    prodotti = {}
    for o in config.ORDINI_CLIENTI:
        mat, q = o["materiale"], float(o["qta"])
        da_magazzino = min(g.get(mat, 0.0), q)
        g[mat] = g.get(mat, 0.0) - da_magazzino
        resto = q - da_magazzino
        da_kit = 0.0
        sost = (config.SEMILAVORATI or {}).get("SL-TAGLIO") or {}
        if resto and sost.get("per") == mat and kit:
            da_kit = min(kit, resto)
            kit -= da_kit
            resto -= da_kit
        kg = resto * config.DISTINTA_FERRO_KG.get(mat, 0)
        ferro -= kg
        prodotti[mat] = prodotti.get(mat, 0.0) + resto + da_kit
        voce = {"passo": f"Ordine {o['rif']} ({o['nome']}) {q:g} {mat}",
                "da_giacenza": da_magazzino, "da_semilavorati": da_kit,
                "da_produrre": resto, "ferro_consumato_kg": kg, "ferro_kg": ferro}
        if ferro < config.SCORTA_MINIMA_FERRO - 1e-9:
            voce["scoperto"] = True
            scoperti.append({"ordine": o["rif"], "mancano_kg": round(config.SCORTA_MINIMA_FERRO - ferro, 3),
                             "messaggio": (f"Per l'ordine {o['rif']} mancano "
                                           f"{config.SCORTA_MINIMA_FERRO - ferro:g} kg di ferro: aumentare "
                                           "l'acquisto di Gennaio o ridurre le quantità.")})
        passi.append(voce)

    consumo = sum(v["ferro_consumato_kg"] for v in passi if "ferro_consumato_kg" in v)
    sequenza, residuo = [], consumo
    lotti = [dict(l) for l in base["lotti_ferro"]] + [{"lotto": acq["colata"], "qta": buono, "data": acq["arrivo"]}]
    pos = {l: i for i, l in enumerate(config.ORDINE_CONSUMO_LOTTI)}
    lotti.sort(key=lambda l: (pos.get(l["lotto"], 99), l.get("data") or ""))
    for l in lotti:
        if residuo <= 0:
            break
        usa = min(l["qta"], residuo)
        sequenza.append({"lotto": l["lotto"], "kg": usa})
        residuo -= usa

    return {
        "schema": "w5-january-v2-plan-v1",
        "saldi_dicembre": base,
        "passi": passi,
        "consumo_lotti": sequenza,
        "da_produrre": prodotti,
        "ferro_finale_kg": round(ferro, 3),
        "fattibile": not scoperti and base["bloccato"] == 0,
        "scoperti": scoperti,
        "avvisi": ([f"{base['bloccato']:g} unità ferme in zona bloccata o differenze: chiarirle prima di Gennaio"]
                   if base["bloccato"] else []),
        "safe_to_switch": False,
    }
