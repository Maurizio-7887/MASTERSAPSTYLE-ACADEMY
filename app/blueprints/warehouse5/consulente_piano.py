"""Verifica delle scelte consultive, senza eseguire operazioni ERP.

I campi sono quelli delle missioni WM4, dei colli e delle prenotazioni SP4
o della lista cieca IV4. Non si presume la presenza di sensori fisici.
"""
import math
import re


def piano(c):
    """Una prova per ciascun elemento, nell'ordine operativo del contesto."""
    nome = c["simulatore"]
    out = []
    for r in c["righe"]:
        x = {"id": r["id"]}
        if nome == "robot":
            x.update(origine=r["origine"], destinazione=r["destinazione"],
                     quantita=r["quantita"], mezzo=r["mezzo"])
        elif nome == "asrs":
            x.update(ubicazione=r["ubicazione"],
                     destinazione=r["ubicazione_consigliata"], quantita=r["quantita"])
        elif nome == "picking":
            x.update(origine=r["origine"], consegna=r["consegna"],
                     quantita=r["quantita"])
        elif nome == "yard":
            x.update(baia=r["baia"], inizio=r["inizio"], fine=r["fine"],
                     numero_consegne=len(r["consegne"]))
        elif nome == "vision":
            x.update(sscc=r["id"], peso_lordo=r["peso_lordo"], decisione="conforme")
        elif nome == "drone":
            x.update(documento=r["documento"], ubicazione=r["ubicazione"])
        out.append(x)
    return out


LABELS = {
    "origine": "ubicazione di partenza", "destinazione": "ubicazione di destinazione",
    "ubicazione": "ubicazione", "quantita": "quantità", "consegna": "numero di consegna",
    "baia": "baia", "inizio": "ora di inizio", "fine": "ora di fine",
    "numero_consegne": "numero di consegne", "sscc": "SSCC letto",
    "peso_lordo": "peso lordo", "decisione": "esito del confronto",
    "documento": "numero del documento d’inventario", "mezzo": "mezzo da verificare",
}


def _numero(v):
    return not isinstance(v, bool) and isinstance(v, (int, float)) and abs(v) <= 1000000000 and math.isfinite(v)


def verifica_piano(c, ricevuto):
    """Ricalcola valori e sequenza; per Vision verifica la decisione, non la
    veridicità di una misurazione dichiarata dall'allieva."""
    atteso = piano(c)
    if not isinstance(ricevuto, list) or len(ricevuto) != len(atteso):
        return "Completa tutte le operazioni nell'ordine richiesto: nessun elemento può essere saltato."
    for i, (x, y) in enumerate(zip(ricevuto, atteso), 1):
        if not isinstance(x, dict) or set(x) != set(y) or x.get("id") != y["id"]:
            return f"Operazione {i}: scegli il riferimento {y['id']} rispettando l'ordine della lista."
        if c["simulatore"] == "vision":
            sscc, peso = x["sscc"], x["peso_lordo"]
            if not isinstance(sscc, str) or not re.fullmatch(r"[0-9]{18}", sscc):
                return f"Collo {i}: leggi tutte le 18 cifre dell'etichetta SSCC."
            if not _numero(peso) or peso <= 0 or peso > 100000:
                return f"Collo {i}: inserisci il peso lordo osservato in kg, maggiore di zero."
            decisione = "conforme" if sscc == y["sscc"] and abs(peso-y["peso_lordo"]) < 0.000001 else "ferma"
            if x["decisione"] != decisione:
                return f"Collo {i}: scegli {'Conforme' if decisione == 'conforme' else 'Ferma e verifica'}. Il collo può proseguire solo se codice e peso coincidono con il documento."
            continue
        for k, v in y.items():
            if k == "id":
                continue
            actual = x[k]
            if isinstance(v, (int, float)):
                ok = _numero(actual) and abs(actual-v) < 0.000001
            else:
                ok = isinstance(actual, str) and actual == v
            if not ok:
                return f"Operazione {i} ({y['id']}): per {LABELS[k]} indica {v}. Il valore deve corrispondere al documento o alla proposta compatibile ricostruita dal gestionale."
    return None
