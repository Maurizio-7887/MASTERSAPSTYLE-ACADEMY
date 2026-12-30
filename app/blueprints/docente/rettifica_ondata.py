"""Rettifica docente della data simulata di ONDA-1 nella guida Magazziniere 5.0.

Non è uno storno: solo per il caso didattico 14/02 anziché 14/01, prima del
trasporto, conferme complete e giacenze già corrette. La funzione è pura;
archiviazione, verifica revisione e marcatura sono responsabilità della route.
"""
from copy import deepcopy


DATA_CORRETTA = "2027-01-14"
DATA_ERRATA = "2027-02-14"
CASI = {
    "80000001": ("BETA-350", "TR-STD", 350, 7),
    "80000002": ("DELTA-150", "TR-ALTA", 150, 3),
}


class RettificaRifiutata(ValueError):
    pass


def _richiedi(cond, msg):
    if not cond:
        raise RettificaRifiutata(msg)


def prepara_rettifica(stato):
    """Restituisce una copia rettificata e le sole modifiche da mostrare.

    Nessun aggiornamento dello stato ricevuto, dei quantitativi, SSCC,
    contabilità, numeratori, date di creazione o avanzamento tutor.
    """
    _richiedi(isinstance(stato, dict) and stato.get("lab") == "erp"
               and stato.get("percorso") == "logistica",
               "Non è il lavoro del percorso logistico.")
    nuovo = deepcopy(stato)
    wm, sped = nuovo.get("wm") or {}, nuovo.get("sped") or {}
    consegne = nuovo.get("consegne") or []
    ordini = nuovo.get("ordini") or []
    compiti = wm.get("compiti") or []
    colli = sped.get("colli") or []
    _richiedi(len(consegne) == 2 and {c.get("numero") for c in consegne} == set(CASI),
               "Sono attese solo le due consegne Beta e Delta, prima delle spedizioni successive.")
    _richiedi(not sped.get("trasporti") and not sped.get("trasportiAnnullati")
               and not sped.get("movimentiColli") and not sped.get("colliAnnullati"),
               "Esistono trasporti o movimenti dei colli: occorre una rettifica coordinata.")
    _richiedi(not wm.get("inventari") and not wm.get("pianiRisorse"),
               "Esistono inventari o piani risorse: rettifica automatica non consentita.")
    _richiedi(not any(DATA_CORRETTA < str(t.get("data") or "") <= DATA_ERRATA
                      for t in (wm.get("tariffeLogistica") or [])),
               "Tariffe logistiche cambiate tra le due date: occorre una verifica dei costi.")
    _richiedi(not any(str(r.get("data") or "") > DATA_CORRETTA
                      for r in nuovo.get("registrazioni") or []),
               "Esistono scritture contabili successive: rettifica automatica non consentita.")
    _richiedi(not nuovo.get("fatture"), "Sono presenti fatture: rettifica non consentita.")
    ondate = wm.get("ondateRilasciate") or []
    _richiedi(len(ondate) == 1 and ondate[0].get("nome") == "ONDA-1"
               and ondate[0].get("data") == DATA_CORRETTA
               and set(ondate[0].get("consegne") or []) == set(CASI)
               and not ondate[0].get("pianificata"),
               "Ondata diversa dal caso didattico atteso.")
    pick = [t for t in compiti if t.get("tipo") == "PICK"]
    _richiedi(len(pick) == 10 and len({t.get("numero") for t in pick}) == 10
               and set(ondate[0].get("compiti") or []) == {t.get("numero") for t in pick},
               "I dieci prelievi dell'ondata non coincidono con il caso atteso.")
    _richiedi(not any(t.get("stato") == "aperto" or
                      (t.get("tipo") != "PICK" and str(t.get("confermato") or "") > DATA_CORRETTA)
                      for t in compiti),
               "Esistono altri compiti aperti o successivi: verificare prima il magazzino.")
    _richiedi(len({c.get("sscc") for c in colli}) == len(colli)
               and all(c.get("consegna") in CASI and isinstance(c.get("sscc"), str)
                       and c["sscc"].isdigit() and len(c["sscc"]) == 18 for c in colli),
               "Codici SSCC non coerenti.")
    modifiche = []
    for c in sorted(consegne, key=lambda x: x["numero"]):
        num = c["numero"]
        rif, mat, qta, n = CASI[num]
        ord_c = [o for o in ordini if o.get("numero") == c.get("ordine")]
        _richiedi(len(ord_c) == 1 and ord_c[0].get("rif") == rif
                   and c.get("materiale") == mat and c.get("qta") == qta
                   and c.get("tipo") == "LF" and c.get("wm") is True
                   and c.get("ondata") == "ONDA-1" and c.get("data") == DATA_CORRETTA
                   and c.get("pgi") is False and not c.get("fatturata")
                   and not c.get("trasporto") and not c.get("ddt"),
                   f"Consegna {num} non nello stato atteso.")
        ts = [t for t in pick if t.get("consegna") == num]
        _richiedi(len(ts) == n and all(t.get("mat") == mat and t.get("qta") == 50
                   and t.get("qtaEff") == 50 and t.get("diff") == 0
                   and t.get("stato") == "confermato" and t.get("a") == "GI-ZONE"
                   and t.get("rif") == num and t.get("ondata") == "ONDA-1"
                   and t.get("creato") == DATA_CORRETTA
                   and t.get("confermato") in (DATA_CORRETTA, DATA_ERRATA)
                   and not t.get("carrello") and not t.get("origine")
                   for t in ts), f"Prelievi {num} diversi dai pallet completi attesi.")
        qs = [q for q in wm.get("quant") or [] if q.get("rif") == num and q.get("qta", 0) > 0]
        _richiedi(len(qs) == n and all(q.get("ubic") == "GI-ZONE" and q.get("mat") == mat
                   and q.get("qta") == 50 and isinstance(q.get("data"), str)
                   and "2027-01-01" <= q["data"] <= DATA_CORRETTA
                   for q in qs), f"Giacenze di spedizione {num} non coerenti.")
        ss = [x for x in colli if x.get("consegna") == num]
        # Beta già imballata, Delta non ancora o appena corretta a febbraio.
        _richiedi(len(ss) in ((7,) if num == "80000001" else (0, 3))
                   and all(x.get("materiale") == mat and x.get("qta") == 50
                   and x.get("imballo") == "EUR" and not x.get("caricato")
                   and not x.get("trasporto") and x.get("data") in (DATA_CORRETTA, DATA_ERRATA)
                   for x in ss), f"Colli {num} non nello stato atteso.")
        for t in ts:
            if t["confermato"] == DATA_ERRATA:
                # Nessuna pianificazione reale; i costi della percorrenza sono già
                # stati verificati con l'assenza di tariffe intermedie.
                modifiche.append(dict(tipo="Conferma PICK", riferimento=t["numero"], consegna=num,
                                      da=DATA_ERRATA, a=DATA_CORRETTA))
                t["confermato"] = DATA_CORRETTA
        for x in ss:
            if x["data"] == DATA_ERRATA:
                modifiche.append(dict(tipo="Imballo SSCC", riferimento=x["sscc"], consegna=num,
                                      da=DATA_ERRATA, a=DATA_CORRETTA))
                x["data"] = DATA_CORRETTA
    return nuovo, modifiche
