"""Controllo del lavoro di «Ragioneria avanzata» prima di salvarlo sul server.

Il browser manda l'intero stato. Qui si rifiuta uno stato che romperebbe la contabilità o che cancellerebbe lavoro già salvato
da un altro dispositivo. Il salvataggio è una sola riga di database: o passa tutto o resta quello di prima."""
import json


def _leggi(dati):
    try:
        o = json.loads(dati)
    except (TypeError, ValueError):
        return None
    return o if isinstance(o, dict) else None


def difetto(dati):
    """Prima anomalia dello stato, o None se è coerente."""
    s = _leggi(dati)
    if s is None or s.get("lab") != "var":
        return "non è un lavoro di Ragioneria avanzata"
    regs, var = s.get("registrazioni"), s.get("var")
    if not isinstance(regs, list) or not isinstance(var, dict) or not isinstance(var.get("fatte"), dict):
        return "il lavoro è incompleto"
    eventi = var.get("eventi") if isinstance(var.get("eventi"), dict) else {}
    identificativi, operazioni, aperture = set(), {}, set()
    for r in regs:
        if not isinstance(r, dict) or not isinstance(r.get("righe"), list) or not r["righe"]:
            return "c’è una scrittura vuota"
        if r.get("id") in identificativi:
            return "due scritture hanno lo stesso numero"
        identificativi.add(r.get("id"))
        saldo = 0
        for x in r["righe"]:
            try:
                centesimi = round(float(x["importo"]) * 100)
            except (KeyError, TypeError, ValueError, OverflowError):
                return "c’è un importo non valido"
            if centesimi <= 0 or x.get("dareAvere") not in ("DARE", "AVERE"):
                return "c’è una riga non valida"
            saldo += centesimi if x["dareAvere"] == "DARE" else -centesimi
        if saldo:
            return "una scrittura non quadra"
        op = r.get("operazione")
        if op:
            if op in operazioni:      # impedisce anche di usare due volte lo stesso credito
                return f"l’operazione {op} è registrata due volte"
            operazioni[op] = r.get("id")
        elif r.get("tipo") == "VAR_APERTURA":
            if r.get("caso") in aperture:
                return "lo stesso caso ha due aperture"
            aperture.add(r.get("caso"))
    for op, ident in var["fatte"].items():
        if operazioni.get(op) != ident and (eventi.get(op) or {}).get("id") != ident:
            return f"l’operazione {op} risulta fatta ma non ha una scrittura"
    if set(operazioni) - set(var["fatte"]):
        return "c’è una scrittura che non risulta tra le operazioni fatte"
    return None


def cancella_lavoro(vecchio, nuovo):
    """True se nel nuovo stato mancano operazioni già salvate: succede quando un secondo dispositivo parte da una copia vecchia."""
    a, b = _leggi(vecchio) or {}, _leggi(nuovo) or {}
    fatte = lambda s: set(((s.get("var") or {}).get("fatte") or {}))
    return bool(fatte(a) - fatte(b))
