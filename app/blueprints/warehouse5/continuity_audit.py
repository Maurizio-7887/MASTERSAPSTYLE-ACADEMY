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
