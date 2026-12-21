"""Prove in autonomia: il controllo sta sul server, perché le soluzioni non devono arrivare al browser.

La risposta dice QUANTI dati non tornano e se il problema è nei calcoli o nella scrittura, mai quale sia il valore giusto.
Ogni tentativo finisce nel diario dell'allieva, che il docente legge nel monitoraggio."""
import re
from collections import Counter

from ...varianti_attesi import CASI_NUOVI

PROVE = {o["id"]: (c, o) for c in CASI_NUOVI if c["prova"] for o in c["operazioni"]}
RIGHE_MAX = 12


def numero(testo):
    """«1.234,56», «1234,56», «1234.56» → 1234.56; None se non è un numero scritto bene."""
    t = str(testo if testo is not None else "").strip().replace(" ", "")
    if re.fullmatch(r"-?\d{1,3}(\.\d{3})+(,\d+)?", t) or re.fullmatch(r"-?\d+,\d+", t):
        t = t.replace(".", "").replace(",", ".")
    if not re.fullmatch(r"-?\d+(\.\d+)?", t):
        return None
    return round(float(t), 2)


def _centesimi(x):
    return round(float(x) * 100)


def controlla(operazione, valori, righe):
    """Esito della prova: (superata, risposta da mandare al browser)."""
    trovata = PROVE.get(str(operazione or ""))
    if trovata is None:
        return False, {"ok": False, "messaggio": "Operazione non prevista."}
    caso, op = trovata
    valori = valori if isinstance(valori, dict) else {}
    sbagliati = 0
    for nome, atteso in op["valori"].items():
        scritto = valori.get(nome)
        if isinstance(atteso, str):
            giusto = str(scritto or "").strip().upper() == atteso.upper()
        else:
            n = numero(scritto)
            giusto = n is not None and _centesimi(n) == _centesimi(atteso)
        sbagliati += not giusto
    motivi = []
    if sbagliati:
        motivi.append(f"{sbagliati} dat{'o' if sbagliati == 1 else 'i'} su {len(op['valori'])} non torn{'a' if sbagliati == 1 else 'ano'}: rileggi il documento e rifai i conti")
    if not op["evento"]:
        motivi += _scrittura(righe, op["righe"])
    if motivi:
        return False, {"ok": False, "messaggio": "Non è ancora giusto. " + ". ".join(motivi) + ". Non è stato registrato nulla."}
    return True, {"ok": True, "valori": op["valori"], "righe": op["righe"], "data": op["data"], "stato": op["stato"], "iva": op["iva"], "cespite": op["cespite"]}


def _scrittura(righe, attese):
    pulite = []
    for r in righe if isinstance(righe, list) else []:
        if not isinstance(r, dict) or not (r.get("conto") or r.get("importo")):
            continue
        n = numero(r.get("importo"))
        if not r.get("conto") or r.get("lato") not in ("DARE", "AVERE") or n is None or n <= 0:
            return ["Nella scrittura c’è una riga incompleta: servono conto, Dare o Avere e importo"]
        pulite.append((str(r["conto"]), r["lato"], _centesimi(n)))
    if not pulite or len(pulite) > RIGHE_MAX:
        return ["Componi la scrittura in partita doppia"]
    dare = sum(x[2] for x in pulite if x[1] == "DARE")
    avere = sum(x[2] for x in pulite if x[1] == "AVERE")
    if dare != avere:
        return ["La scrittura non quadra: il totale Dare è diverso dal totale Avere"]
    # righe dello stesso conto e lato si sommano: due righe da 50 valgono come una da 100
    def somma(rr):
        tot = Counter()
        for conto, lato, imp in rr:
            tot[(conto, lato)] += imp
        return tot
    mie, giuste = somma(pulite), somma((c, s, _centesimi(i)) for c, s, i in attese)
    if mie == giuste:
        return []
    if set(mie) == set(giuste):
        return ["I conti sono giusti, ma almeno un importo della scrittura no"]
    if {k[0] for k in mie} == {k[0] for k in giuste}:
        return ["I conti sono giusti, ma almeno uno è dalla parte sbagliata (Dare e Avere scambiati)"]
    return ["Nella scrittura manca un conto oppure ce n’è uno che non c’entra"]
