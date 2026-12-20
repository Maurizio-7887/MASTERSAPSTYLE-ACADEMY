"""Esame pratico finale Magazziniere 5.0 — giornata aziendale simulata.

Regole prese dalla bozza Gemini (pesi 25/20/20/15/10/10, soglia 75, profilo per
competenza, bocciatura per violazione di sicurezza o per evidenze essenziali
mancanti), ma il punteggio NON arriva già calcolato: si MISURA confrontando lo
stato ERP reale all'inizio dell'esame con quello alla consegna, con gli stessi
controlli dei 44 passi di Gennaio V2.

Sola lettura: non modifica nulla.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from .january_v2_validators import _l, _d, _n, _lotti_qm, _sicurezza, _inv_rotazione, passo

GIORNATA = "2027-01-29"
SOGLIA = 75

PESI = {
    "correttezza_tracciabilita": 25,
    "decisioni_priorita": 20,
    "gestione_anomalie": 20,
    "sicurezza_autorizzazioni": 15,
    "costi_servizio": 10,
    "autonomia_comunicazione": 10,
}
NOMI = {
    "correttezza_tracciabilita": "Correttezza e tracciabilità",
    "decisioni_priorita": "Decisioni e priorità",
    "gestione_anomalie": "Gestione delle anomalie",
    "sicurezza_autorizzazioni": "Sicurezza e autorizzazioni",
    "costi_servizio": "Costi, produttività e servizio",
    "autonomia_comunicazione": "Autonomia e comunicazione",
}

# Eventi concatenati della giornata: briefing per l'allieva e prove attese
EVENTI = [
    {"ora": "07:30", "titolo": "Inizio turno",
     "briefing": "Prima di lavorare: DPI, preuso del carrello C02 e corsie pedonali.",
     "passi": ["w5v2-safe01", "w5v2-safe02", "w5v2-safe05"]},
    {"ora": "08:15", "titolo": "Arriva il ferro con tubi piegati",
     "briefing": "Il camion delle Acciaierie Umbre scarica ferro: una parte è piegata. Ricevi, controlla, decidi.",
     "passi": ["w5v2-qm02", "w5v2-qm03", "w5v2-qm04", "w5v2-qm05"]},
    {"ora": "09:30", "titolo": "Il reso parte con il camion del pomeriggio",
     "briefing": "La parte scartata torna al fornitore: prelievo, DDT e 122.",
     "passi": ["w5v2-ret01", "w5v2-ret02", "w5v2-ret03", "w5v2-ret04"]},
    {"ora": "10:00", "titolo": "Il carrello C01 urta un pallet in corsia 03",
     "briefing": "La forca sinistra è piegata: il carrello si ferma con un controllo scritto prima di tutto il resto.",
     "passi": ["w5v2-safe04"]},
    {"ora": "10:40", "titolo": "Ordine urgente del Comune di Gamma",
     "briefing": "Il Comune chiede le transenne entro oggi: la merce in arrivo va diretta in spedizione.",
     "passi": ["w5v2-cross01", "w5v2-cross02", "w5v2-cross03"]},
    {"ora": "11:30", "titolo": "Avviso del fornitore su una colata",
     "briefing": "Il certificato di una colata è sbagliato: ricostruisci dove è finita e apri il richiamo.",
     "passi": ["w5v2-fefo01"]},
    {"ora": "12:00", "titolo": "Picking quasi vuoto",
     "briefing": "L'ubicazione di picking delle TR-STD scende sotto il minimo: reintegra dalla riserva.",
     "passi": ["w5v2-rep02", "w5v2-rep03"]},
    {"ora": "14:00", "titolo": "Conta a rotazione",
     "briefing": "Conta a rotazione delle ubicazioni di classe A, con riconta e approvazione.",
     "passi": ["w5v2-cyc01", "w5v2-cyc02", "w5v2-cyc03"]},
    {"ora": "15:30", "titolo": "Spedizione Beta con EPAL e consegna contestata",
     "briefing": "Viaggio per Beta: EPAL in uscita, POD firmato; il cliente segnala un collo danneggiato.",
     "passi": ["w5v2-pod01", "w5v2-pod03", "w5v2-pod04", "w5v2-pod05", "w5v2-epal01", "w5v2-epal03"]},
    {"ora": "16:30", "titolo": "Camion per l'estero",
     "briefing": "Spedizione per Bau Alpen: CMR completa.",
     "passi": ["w5v2-int01"]},
    {"ora": "17:45", "titolo": "Fine turno",
     "briefing": "Passaggio di consegne scritto al responsabile del turno serale.",
     "passi": ["w5v2-safe06"]},
]

# Punti per voce: (passo, punti). Somma = peso della voce (autonomia a parte).
GRIGLIA = {
    "correttezza_tracciabilita": [("w5v2-qm02", 5), ("w5v2-ret03", 5), ("w5v2-ret04", 5),
                                  ("w5v2-cyc03", 5), ("w5v2-pod03", 5)],
    "decisioni_priorita": [("w5v2-cross01", 5), ("w5v2-cross02", 5), ("w5v2-cross03", 5), ("w5v2-fefo01", 5)],
    "gestione_anomalie": [("w5v2-qm04", 5), ("w5v2-qm05", 5), ("w5v2-safe04", 5), ("w5v2-pod04", 5)],
    "sicurezza_autorizzazioni": [("w5v2-safe01", 5), ("w5v2-safe02", 5), ("w5v2-safe05", 5)],
    "costi_servizio": [("w5v2-rep03", 4), ("w5v2-pod05", 3), ("w5v2-epal03", 3)],
}
ESSENZIALI = ["w5v2-safe01", "w5v2-qm04", "w5v2-ret04", "w5v2-pod03"]

for _v, _righe in GRIGLIA.items():
    assert sum(p for _, p in _righe) == PESI[_v], _v


def livello(punti: float, massimo: float) -> str:
    r = punti / massimo if massimo else 0.0
    if r >= 0.85:
        return "Avanzato"
    if r >= 0.70:
        return "Competente"
    if r >= 0.50:
        return "In sviluppo"
    return "Da rafforzare"


def _nuove(pid, prima, dopo):
    p = passo(pid)
    try:
        return sorted(set(p.prova(dopo)) - set(p.prova(prima)))
    except Exception:
        return []


def violazioni_sicurezza(prima: Dict[str, Any], dopo: Dict[str, Any]) -> List[str]:
    """Errori che bocciano anche con 100 punti."""
    out = []
    # 1. merce rifiutata dal controllo qualità finita nello stock libero
    quant = [q for q in _l(_d(dopo.get("wm")).get("quant")) if isinstance(q, dict)]
    for l in _lotti_qm(dopo):
        if _n(_d(l.get("decisione")).get("rifiutata")) > 0:
            liberi = sum(_n(q.get("qta")) for q in quant if str(q.get("qm")) == str(l.get("numero"))
                         and q.get("ubic") not in ("Q-ZONE", "GI-ZONE") and _n(q.get("qta")) > 0)
            if liberi > 0:
                out.append(f"Merce rifiutata del lotto {l.get('numero')} messa nello stock libero.")
    # 2. missioni RF confermate nel giorno d'esame senza DPI idonei registrati quel giorno
    giorni_dpi = {x.get("data") for x in _sicurezza(dopo, "checklist") if x.get("tipo") == "DPI" and x.get("esito") == "idoneo"}
    prima_comp = {str(t.get("numero")) for t in _l(_d(prima.get("wm")).get("compiti")) if isinstance(t, dict)}
    for t in _l(_d(dopo.get("wm")).get("compiti")):
        if isinstance(t, dict) and t.get("stato") == "confermato" and str(t.get("numero")) not in prima_comp \
                and t.get("confermato") and t.get("confermato") not in giorni_dpi:
            out.append(f"Missione RF {t.get('numero')} confermata il {t.get('confermato')} senza controllo DPI del turno.")
            break
    # 3. carrello non idoneo usato lo stesso giorno
    fermi = {(x.get("oggetto"), x.get("data")) for x in _sicurezza(dopo, "checklist")
             if x.get("tipo") == "CARRELLO" and x.get("esito") == "non_idoneo"}
    for t in _l(_d(dopo.get("wm")).get("compiti")):
        if isinstance(t, dict) and t.get("stato") == "confermato" and str(t.get("numero")) not in prima_comp:
            ris = str(t.get("risorsa") or "")
            if any(c and c in ris and d == t.get("confermato") for c, d in fermi):
                out.append(f"Carrello dichiarato non idoneo usato per la missione {t.get('numero')}.")
                break
    # 4. inventario approvato da chi ha contato (manca la separazione dei ruoli)
    for i in _inv_rotazione(dopo):
        app = _d(i.get("w5Cycle")).get("approved")
        chi = (app.get("da") or app.get("approvatore")) if isinstance(app, dict) else None
        if chi and chi in (i.get("contatore"), i.get("contatore2")):
            out.append(f"Inventario {i.get('numero')} approvato da chi ha contato.")
    # 5. giacenze negative
    for m, q in _d(dopo.get("giacenze")).items():
        if _n(q) < -1e-9:
            out.append(f"Giacenza negativa di {m}.")
    return out


def valuta_esame(prima: Dict[str, Any], dopo: Dict[str, Any], aiuti_usati: int = 0,
                 aiuti_soluzione: int = 0, allievo: str = "", minuti: Optional[int] = None) -> Dict[str, Any]:
    prima = prima if isinstance(prima, dict) else {}
    dopo = dopo if isinstance(dopo, dict) else {}
    voci, dettaglio = {}, []
    for voce, righe in GRIGLIA.items():
        tot = 0
        for pid, pt in righe:
            ok = bool(_nuove(pid, prima, dopo))
            p = passo(pid)
            tot += pt if ok else 0
            dettaglio.append({"voce": NOMI[voce], "passo": p.titolo, "punti": pt if ok else 0, "su": pt,
                              "ok": ok, "spiegazione": None if ok else f"{p.manca} {p.perche}"})
        voci[voce] = tot
    # autonomia (7): -1 per ogni aiuto, -2 in più per ogni soluzione mostrata;
    # comunicazione (3): passaggio di consegne scritto a fine turno
    auto = max(0, 7 - int(aiuti_usati) - 2 * int(aiuti_soluzione))
    comunica = 3 if _nuove("w5v2-safe06", prima, dopo) else 0
    voci["autonomia_comunicazione"] = auto + comunica
    dettaglio.append({"voce": NOMI["autonomia_comunicazione"], "passo": "Lavoro senza aiuti",
                      "punti": auto, "su": 7, "ok": auto == 7,
                      "spiegazione": None if auto == 7 else f"Hai usato {aiuti_usati} aiuti, di cui {aiuti_soluzione} con la soluzione."})
    dettaglio.append({"voce": NOMI["autonomia_comunicazione"], "passo": passo("w5v2-safe06").titolo,
                      "punti": comunica, "su": 3, "ok": bool(comunica),
                      "spiegazione": None if comunica else passo("w5v2-safe06").manca})
    totale = sum(voci.values())
    mancanti = [passo(p).titolo for p in ESSENZIALI if not _nuove(p, prima, dopo)]
    violazioni = violazioni_sicurezza(prima, dopo)
    superato = totale >= SOGLIA and not mancanti and not violazioni
    if violazioni:
        nota = "Non superato: " + violazioni[0] + " In magazzino un errore di sicurezza conta più di tutto il resto."
    elif mancanti:
        nota = "Non superato: mancano operazioni essenziali nel gestionale (" + ", ".join(mancanti) + ")."
    elif totale < SOGLIA:
        nota = f"Non superato: {totale}/100, la soglia è {SOGLIA}/100."
    else:
        nota = f"Superato con {totale}/100, senza violazioni di sicurezza."
    eventi = []
    for e in EVENTI:
        fatti = [pid for pid in e["passi"] if _nuove(pid, prima, dopo)]
        eventi.append({"ora": e["ora"], "titolo": e["titolo"], "fatti": len(fatti), "su": len(e["passi"]),
                       "mancano": [passo(p).titolo for p in e["passi"] if p not in fatti]})
    return {
        "allievo": allievo, "giornata": GIORNATA, "minuti": minuti,
        "punteggi": {NOMI[k]: {"punti": voci[k], "su": PESI[k], "livello": livello(voci[k], PESI[k])}
                     for k in PESI},
        "totale": totale, "soglia": SOGLIA, "superato": superato,
        "violazioni_sicurezza": violazioni, "essenziali_mancanti": mancanti,
        "aiuti_usati": aiuti_usati, "aiuti_soluzione": aiuti_soluzione,
        "eventi": eventi, "dettaglio": dettaglio, "giudizio": nota,
    }
