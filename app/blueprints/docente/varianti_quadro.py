"""Quadro del docente per «Ragioneria avanzata»: che cosa ha fatto l'allieva, laboratorio per laboratorio e caso per caso.
Sola lettura: legge lo stato salvato e il controllo indipendente del server (app/report.py)."""
import json
from pathlib import Path

ELENCO = json.loads((Path(__file__).parent.parent / "varianti" / "elenco.json").read_text(encoding="utf-8"))
LABORATORI = [("casi", "Professionisti e collaboratori"), ("iva", "IVA, registri ed estero"), ("banca", "Banca e crediti fiscali"),
              ("personale", "Personale e paghe"), ("cespiti", "Cespiti e investimenti"), ("bilancio", "Bilancio e adempimenti"),
              ("prova", "Prove finali in autonomia")]


def _dizionario(x):
    return x if isinstance(x, dict) else {}


def _intero(x):
    try:
        return max(0, int(float(x)))
    except (TypeError, ValueError, OverflowError):
        return 0


def quadro(dati, verifica=None):
    """Elenco di laboratori con casi, importi attesi e ottenuti, errori, tentativi e tempi. None se il lavoro non è leggibile."""
    try:
        s = json.loads(dati) if isinstance(dati, str) else dati
        v = _dizionario(s["var"])
    except (TypeError, ValueError, KeyError):
        return None
    fatte, errori, tempi, tentativi = (_dizionario(v.get(k)) for k in ("fatte", "errori", "tempi", "tentativi"))
    esiti = _dizionario((verifica or {}).get("indicatori"))
    importi = {}
    for c in (verifica or {}).get("confronto") or []:
        importi[c.get("id") or c.get("chiave")] = c
    laboratori = []
    for codice, nome in LABORATORI:
        casi = []
        for c in ELENCO:
            if ("prova" if c["prova"] else c["gruppo"]) != codice:
                continue
            n, operazioni = c["n"], []
            for o in c["operazioni"]:
                e = _dizionario(errori.get(o["id"]))
                operazioni.append(dict(titolo=o["titolo"], fatta=o["id"] in fatte, errori=_intero(e.get("n")), ultimo=str(e.get("ultimo") or "")))
            fatte_n = sum(o["fatta"] for o in operazioni)
            confronto = importi.get(f"var_banca{n}") or importi.get(f"var_saldo{n}") or {}
            superato = esiti.get(f"var_caso{n}") == "sì"
            casi.append(dict(n=n, titolo=c["titolo"], operazioni=operazioni, fatte=fatte_n, totale=len(operazioni), superato=superato,
                             errori=sum(o["errori"] for o in operazioni), tentativi=_intero(tentativi.get(str(n))),
                             secondi=_intero(tempi.get(str(n))), voce=confronto.get("etichetta") or confronto.get("nome") or "",
                             atteso=confronto.get("atteso"), ottenuto=confronto.get("reale") if fatte_n else None, ok=confronto.get("ok"),
                             stato="Superato" if superato else "Mai aperto" if not fatte_n and not _intero(tempi.get(str(n))) else
                             "Da controllare" if fatte_n == len(operazioni) else "In corso"))
        laboratori.append(dict(codice=codice, nome=nome, casi=casi, superati=sum(c["superato"] for c in casi), errori=sum(c["errori"] for c in casi),
                               fatte=sum(c["fatte"] for c in casi), totale=sum(c["totale"] for c in casi), secondi=sum(c["secondi"] for c in casi)))
    difficili = sorted((c for lab in laboratori for c in lab["casi"] if c["errori"]), key=lambda c: -c["errori"])[:5]
    return dict(laboratori=laboratori, difficili=difficili, secondi=sum(x["secondi"] for x in laboratori),
                superati=sum(x["superati"] for x in laboratori), casi=len(ELENCO), errori=sum(x["errori"] for x in laboratori))
