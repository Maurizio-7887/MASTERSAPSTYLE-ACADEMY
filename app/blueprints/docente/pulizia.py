"""Pulizia docente dei cespiti di un allievo (solo dati salvati sul server, con copia di sicurezza prima).

Caso tipico: l'allievo non riesce a vendere il cespite della guida, ne ricompra altri «uguali» e vende quelli.
Il docente può:
- ELIMINARE un cespite comprato per errore: spariscono acquisto, ammortamenti propri e cessione, come se non fossero mai stati fatti;
- ANNULLARE SOLO LA VENDITA di un cespite: il bene torna «in uso», sparisce la quota fino alla cessione e la vendita.

Non si tocca niente se le scritture sono già state usate da altro (pagamenti, incassi, liquidazione IVA, mese o esercizio chiuso,
imposte, ammortamento cumulativo AFAB con altri cespiti): in quel caso la pulizia è rifiutata con il motivo.
"""
import json
import re
import secrets

from ...db import adesso

MARCA = "_docente"   # segno nello stato: un browser rimasto aperto con il lavoro vecchio non lo sovrascrive (vedi sincronia)


def segna(stato, cosa):
    stato[MARCA] = {"id": secrets.token_hex(6), "quando": adesso().isoformat(timespec="seconds"), "cosa": cosa}
    return stato


def marca(dati):
    try:
        o = json.loads(dati)
    except (TypeError, ValueError):
        return None
    m = o.get(MARCA) if isinstance(o, dict) else None
    return m.get("id") if isinstance(m, dict) else None


def _regs(stato):
    return stato.get("registrazioni") or []


def _per_numero(stato, numero):
    if not numero:
        return None
    return next((r for r in _regs(stato) if str(r.get("numero")) == str(numero)), None)


def _norm(s):
    return re.sub(r"\s+", " ", str(s or "")).strip().lower()


def analizza(stato):
    """Elenco dei cespiti con le scritture collegate e il suggerimento «copia» (stessa descrizione di un cespite precedente)."""
    visti, out = set(), []
    for c in stato.get("cespiti") or []:
        d = _norm(c.get("descrizione"))
        copia = d in visti
        visti.add(d)
        ces = c.get("cessione") or {}
        docs = []
        acq = _per_numero(stato, c.get("contabile"))
        if acq:
            docs.append(acq)
        for a in c.get("ammortamenti") or []:
            r = _per_numero(stato, a.get("doc"))
            if r and r not in docs:
                docs.append(r)
        cr = _per_numero(stato, ces.get("contabile"))
        if cr:
            docs.append(cr)
        out.append({"codice": c.get("codice"), "descrizione": c.get("descrizione"), "costo": c.get("costo"), "acquisto": c.get("acquisto"),
                    "fattura": c.get("fattura"), "ceduto": bool(ces.get("contabile")), "cessione": ces, "copia": copia,
                    "scritture": [{"numero": r.get("numero"), "data": r.get("data"), "tipo": r.get("tipo"), "descrizione": r.get("descrizione")} for r in docs]})
    return out


class PuliziaRifiutata(ValueError):
    pass


def _controlla_blocchi(stato, rimosse):
    """Rifiuta se le scritture da togliere cadono in periodi già chiusi o liquidati."""
    chiusi = stato.get("monthlyClosings") or {}
    chiusura = stato.get("chiusura") or {}
    liq = chiusura.get("iva") or []
    imposte = {str(x.get("anno")) for x in (chiusura.get("imposte") or [])}
    esercizi = stato.get("chiusure") or {}
    for r in rimosse:
        d = str(r.get("data") or "")
        if chiusi.get(d[:7]):
            raise PuliziaRifiutata(f"Il mese {d[:7]} è chiuso (documento {r.get('numero')}): riapri prima il mese dal cockpit di chiusura.")
        if esercizi.get(d[:4]):
            raise PuliziaRifiutata(f"L'esercizio {d[:4]} è chiuso: non si tolgono più scritture di quell'anno.")
        if d[:4] in imposte:
            raise PuliziaRifiutata(f"Le imposte {d[:4]} sono già determinate: stornale prima, poi ripeti la pulizia.")
        if any(x.get("conto") in ("14", "21") for x in r.get("righe") or []) and any(str(p.get("dal", "")) <= d <= str(p.get("al", "")) for p in liq):
            raise PuliziaRifiutata(f"L'IVA del periodo {d[:7]} è già liquidata (documento {r.get('numero')}): storna prima la liquidazione.")


def _controlla_riferimenti(stato, rimosse, riferimenti):
    """Rifiuta se un altro documento (pagamento, incasso, abbinamento) usa la fattura che si vuole togliere."""
    ids = {id(r) for r in rimosse}
    rif = {str(x) for x in riferimenti if x}
    for r in _regs(stato):
        if id(r) in ids:
            continue
        testo = str(r.get("descrizione") or "")
        for t in rif:
            usato = str(r.get("rif") or "") == t or any(str(x.get("pareggio") or "") == t for x in r.get("righe") or []) \
                or re.search(r"(?<![\w-])" + re.escape(t) + r"(?![\w-])", testo)
            if usato:
                raise PuliziaRifiutata(f"La fattura {t} è usata dal documento {r.get('numero')} ({r.get('tipo')}: {testo[:90]}): "
                                       f"storna prima quel documento.")


def _scritture_cessione(stato, c):
    ces = c.get("cessione") or {}
    out = []
    cr = _per_numero(stato, ces.get("contabile"))
    if cr:
        out.append(cr)
    ra = _per_numero(stato, ces.get("ammortamento"))
    if ra:
        out.append(ra)
    return out


def _solo_suo(r, codice):
    """La scrittura di ammortamento riguarda solo questo cespite (non è un AFAB cumulativo)."""
    return all(str(x.get("testo") or "").split(" ")[0] == codice for x in r.get("righe") or [])


def pulisci(stato, elimina=(), annulla_vendita=()):
    """Applica la pulizia allo stato (dict) e ritorna il riepilogo. Tutto o niente: in caso di rifiuto lo stato non cambia."""
    elimina, annulla_vendita = [str(x) for x in elimina], [str(x) for x in annulla_vendita if str(x) not in elimina]
    if not elimina and not annulla_vendita:
        raise PuliziaRifiutata("Non hai scelto nessun cespite.")
    cesp = {str(c.get("codice")): c for c in stato.get("cespiti") or []}
    rimosse, riferimenti, riepilogo, fs = [], [], [], set()
    for cod in elimina + annulla_vendita:
        if cod not in cesp:
            raise PuliziaRifiutata(f"Cespite {cod} inesistente nei dati dell'allievo.")
    for cod in elimina:
        c = cesp[cod]
        mie = []
        acq = _per_numero(stato, c.get("contabile"))
        if acq:
            mie.append(acq)
        for a in c.get("ammortamenti") or []:
            r = _per_numero(stato, a.get("doc"))
            if r is None or r in mie:
                continue
            if not _solo_suo(r, cod):
                raise PuliziaRifiutata(f"Il cespite {cod} è dentro l'ammortamento cumulativo {r.get('numero')} insieme ad altri beni: storna prima quell'AFAB.")
            mie.append(r)
        mie += [r for r in _scritture_cessione(stato, c) if r not in mie]
        rimosse += mie
        riferimenti += [c.get("fattura"), (c.get("cessione") or {}).get("fattura")]
        if (c.get("cessione") or {}).get("fattura"):
            fs.add(c["cessione"]["fattura"])
        riepilogo.append(f"{cod} «{c.get('descrizione')}» eliminato: tolti i documenti {', '.join(str(r.get('numero')) for r in mie) or '—'}")
    for cod in annulla_vendita:
        c = cesp[cod]
        if not (c.get("cessione") or {}).get("contabile"):
            raise PuliziaRifiutata(f"Il cespite {cod} non risulta venduto: non c'è una vendita da annullare.")
        mie = _scritture_cessione(stato, c)
        rimosse += mie
        riferimenti.append(c["cessione"].get("fattura"))
        fs.add(c["cessione"].get("fattura"))
        riepilogo.append(f"{cod} «{c.get('descrizione')}»: annullata la vendita (tolti i documenti {', '.join(str(r.get('numero')) for r in mie)}), il bene torna in uso")
    for f in [x for x in (stato.get("fattureServizi") or []) if x.get("numero") in fs]:
        if f.get("sdi"):
            raise PuliziaRifiutata(f"La fattura di vendita {f.get('numero')} è già trasmessa allo SdI: per legge si corregge con una nota di credito.")
    _controlla_blocchi(stato, rimosse)
    # una fattura con lo stesso numero di un cespite che resta (copia fatta riscrivendo il numero dell'originale) non è un riferimento:
    # i pagamenti di quel numero appartengono all'originale
    tenuti = {str(c.get("fattura")) for k, c in cesp.items() if k not in elimina}
    _controlla_riferimenti(stato, rimosse, [t for t in riferimenti if str(t) not in tenuti])

    # tutto controllato: si applica
    ids = {id(r) for r in rimosse}
    stato["registrazioni"] = [r for r in _regs(stato) if id(r) not in ids]
    stato["fattureServizi"] = [x for x in (stato.get("fattureServizi") or []) if x.get("numero") not in fs]
    for cod in annulla_vendita:
        c = cesp[cod]
        quota = c["cessione"].get("ammortamento")
        c["ammortamenti"] = [a for a in c.get("ammortamenti") or [] if not quota or str(a.get("doc")) != str(quota)]
        c["cessione"] = None
    stato["cespiti"] = [c for c in stato.get("cespiti") or [] if str(c.get("codice")) not in elimina]
    segna(stato, "pulizia cespiti: " + "; ".join(riepilogo))
    return riepilogo
