"""Lettura degli altri programmi (Master Payroll, Master Hospitality, Executive Assistant, Supply Chain).

Solo lettura, da server a server, con la chiave MONITOR_API_KEY. Se un programma non risponde si mostrano gli ultimi
dati ricevuti e un avviso chiaro: il pannello docente non si blocca mai.
"""
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

PROGRAMMI = {
    "executive": {"nome": "Executive Assistant", "icona": "🗂️", "var": "EXECUTIVE_URL", "url": "https://web-production-d641f.up.railway.app"},
    "payroll": {"nome": "Master Payroll", "icona": "💶", "var": "PAYROLL_URL", "url": "https://masterpayroll-academy-production.up.railway.app"},
    "hospitality": {"nome": "Master Hospitality", "icona": "🏨", "var": "HOSPITALITY_URL", "url": "https://web-production-c8d41.up.railway.app"},
    "supplychain": {"nome": "Supply Chain", "icona": "🚚", "var": "SUPPLYCHAIN_URL", "url": "https://web-production-15943.up.railway.app"},
}
VALIDITA = 30          # secondi: oltre, si richiedono i dati nuovi
ATTESA = (3, 8)        # secondi per collegarsi / per avere la risposta
_dati, _blocco = {}, threading.Lock()


def indirizzo(prog):
    p = PROGRAMMI[prog]
    return (os.environ.get(p["var"]) or p["url"]).rstrip("/")


def _chiave(prog):
    k = os.environ.get("MONITOR_API_KEY", "").strip()
    if not k and prog == "executive":
        k = os.environ.get("EXECUTIVE_API_KEY", "").strip()      # già condivisa fra i due siti
    return k if len(k) >= 24 else ""


def _data(s):
    try:
        return datetime.fromisoformat(s) if s else None
    except (TypeError, ValueError):
        return None


def _chiedi(prog, allievo=None):
    """(lista allievi, errore)"""
    import requests
    nome, k = PROGRAMMI[prog]["nome"], _chiave(prog)
    if not k:
        return None, f"{nome}: collegamento da attivare (manca la chiave MONITOR_API_KEY)."
    try:
        r = requests.get(indirizzo(prog) + "/api/monitoraggio-docente", params={"allievo": allievo} if allievo else None,
                         headers={"X-Api-Key": k}, timeout=ATTESA, allow_redirects=False)
        if r.status_code == 403:
            return None, f"{nome}: chiave non accettata (MONITOR_API_KEY deve essere uguale sui due siti)."
        if r.status_code == 404 and allievo:
            return None, f"{nome}: account non trovato."
        if r.status_code != 200:
            return None, f"{nome}: la versione pubblicata non invia ancora l'avanzamento."
        righe = r.json()["allievi"]
        for a in righe:
            a["ultima"], a["prog"], a["chiave"] = _data(a.get("ultima_attivita")), prog, str(a["chiave"])
            for p in a.get("percorsi") or []:
                p["aggiornato"] = _data(p.get("aggiornato"))
            for x in a.get("azioni") or []:
                x["quando"] = _data(x.get("quando"))
        return righe, None
    except requests.RequestException:
        return None, f"{nome}: non risponde in questo momento."
    except (ValueError, KeyError, TypeError):
        return None, f"{nome}: risposta non leggibile."


def _aggiorna(prog):
    v = _dati.get(prog)
    if v and time.time() - v["t"] < VALIDITA:
        return
    righe, errore = _chiedi(prog)
    with _blocco:
        vecchio = _dati.get(prog) or {}
        ricevuto = datetime.utcnow() if errore is None else vecchio.get("ricevuto")
        _dati[prog] = {"t": time.time(), "righe": righe if errore is None else vecchio.get("righe") or [], "errore": errore, "ricevuto": ricevuto}


def tutti():
    """{programma: {righe, errore, ricevuto}} chiedendo ai programmi nello stesso momento."""
    with ThreadPoolExecutor(len(PROGRAMMI)) as ex:
        list(ex.map(_aggiorna, PROGRAMMI))
    return {p: dict(_dati[p]) for p in PROGRAMMI}


def dettaglio(prog, chiave):
    righe, errore = _chiedi(prog, chiave)
    if righe:
        return righe[0], None
    vecchio = next((a for a in (_dati.get(prog) or {}).get("righe") or [] if a["chiave"] == str(chiave)), None)
    return vecchio, errore


def svuota():
    _dati.clear()
