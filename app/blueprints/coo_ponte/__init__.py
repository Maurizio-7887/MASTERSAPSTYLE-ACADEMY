"""Ponte con l'Executive Master COO di MASTER-ACADEMY: bonus operativo «Dal piano alla porta del cliente».

MASTER-ACADEMY blocca per scelta ogni connessione in uscita, quindi i due servizi non si chiamano: si scambiano messaggi
firmati con la chiave condivisa COO_ERP_KEY, portati dal browser dell'allievo.

1. Il corso firma un biglietto (2 minuti, una volta sola) e il browser lo consegna qui in POST, mai nell'indirizzo.
   Se l'account non c'è nasce adesso, dedicato al bonus: chi segue anche altri corsi non mescola due aziende.
2. «Torna al corso» riporta passi, tempo e numeri di controllo, firmati, nel frammento dell'indirizzo (#stato=…):
   il frammento non arriva ai server e non finisce nei registri.
Mai un accesso da docente attraverso il ponte: il docente entra con il suo utente.
"""
import hashlib
import json
import os
import re
import secrets
from datetime import timedelta
from urllib.parse import urlsplit

from flask import Blueprint, abort, redirect, request, session, url_for
from itsdangerous import BadData, URLSafeTimedSerializer
from sqlalchemy.exc import IntegrityError

from ...accesso import apri_sessione, utente_corrente
from ...db import AvanzamentoGuida, Consegna, GruppoAllievo, Impostazione, StatoLavoro, Utente, adesso, db
from ...report import Lavoro, carica

bp = Blueprint("coo_ponte", __name__)
ESERCIZIO, SLOT, DURATA = "coo-operativo", "erp-ft", 120
ANDATA, RITORNO = "coo-operativo-andata-v1", "coo-operativo-ritorno-v1"      # gli stessi in executive/lab_operativo.py


def _firma(scopo):
    chiave = os.environ.get("COO_ERP_KEY", "").strip()
    return URLSafeTimedSerializer(chiave, salt=scopo) if len(chiave) >= 24 else None


def _impronta(testo, n=32):
    return hashlib.sha256(testo.encode()).hexdigest()[:n]


def _utente(email):
    r = db.session.get(Impostazione, "coo-email-" + _impronta(email))
    u = db.session.get(Utente, int(r.valore)) if r else None
    return u if u is not None and not u.docente else None


def _crea(email, nome):
    base = "coo-" + (re.sub(r"[^a-z0-9.-]", "-", email.split("@", 1)[0]).strip(".-")[:40] or "allievo")
    username = base if not Utente.query.filter_by(username=base).first() else f"{base}-{secrets.token_hex(3)}"
    # Si entra solo dal corso: la password è casuale e nessuno la conosce. L'email sta nell'origine, non nell'account,
    # così l'iscrizione della stessa persona a un altro corso non viene confusa con questa.
    u = Utente(username=username, nome=(nome or email)[:120], email="", ruolo="allievo", attivo=True, deve_cambiare_password=False)
    u.imposta_password(secrets.token_urlsafe(32))
    db.session.add(u)
    db.session.flush()
    db.session.add(GruppoAllievo(utente_id=u.id, gruppo="coo", origine=f"Executive Master COO · {email}"[:160]))
    db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}", valore="coo"))
    db.session.add(Impostazione(chiave="coo-email-" + _impronta(email), valore=str(u.id)))
    return u


def _errore(titolo, testo, codice):
    return ("<!doctype html><html lang='it'><meta charset='utf-8'><meta name='viewport' content='width=device-width'>"
            f"<title>{titolo}</title><body style='font:18px/1.5 system-ui;max-width:560px;margin:60px auto;padding:0 20px'><h1>{titolo}</h1><p>{testo}</p>"), codice


def _leggi_biglietto():
    """Dati del biglietto se è firmato, fresco, ben fatto e mai usato; altrimenti None."""
    firma = _firma(ANDATA)
    try:
        d = firma.loads(request.form.get("biglietto") or "", max_age=DURATA) if firma else None
    except BadData:
        return None
    if not isinstance(d, dict):
        return None
    email, ritorno, uno = (str(d.get(k) or "") for k in ("email", "ritorno", "nonce"))
    p = urlsplit(ritorno)
    sicuro = p.scheme == "https" and p.netloc or p.scheme == "http" and p.hostname in ("localhost", "127.0.0.1")
    if not re.fullmatch(r"[^@\s]{1,64}@[^@\s]+\.[^@\s]+", email) or len(email) > 100 or not sicuro or len(uno) < 16:
        return None
    limite = (adesso() - timedelta(seconds=DURATA * 2)).isoformat()
    for vecchio in Impostazione.query.filter(Impostazione.chiave.like("coo-usato-%")).all():      # scaduti: la firma non vale più
        if vecchio.valore < limite:
            db.session.delete(vecchio)
    db.session.add(Impostazione(chiave="coo-usato-" + _impronta(uno), valore=adesso().isoformat()))
    try:
        db.session.commit()                                             # chiave primaria: la seconda volta fallisce, anche in contemporanea
    except IntegrityError:
        db.session.rollback()
        return None
    return {**d, "email": email.lower(), "ritorno": ritorno}


@bp.post("/ponte-coo")
def entra():
    d = _leggi_biglietto()
    if d is None:
        return _errore("Il collegamento è scaduto", "Per sicurezza vale due minuti e una volta sola. Torna alla pagina del corso COO e premi di nuovo "
                       "«Entra nel programma»: il lavoro salvato non si perde.", 410)
    try:
        u = _utente(d["email"]) or _crea(d["email"], str(d.get("nome") or "").strip())
        db.session.commit()
    except IntegrityError:                                              # due prime entrate insieme: l'account ormai c'è
        db.session.rollback()
        u = _utente(d["email"])
    if u is None or not u.attivo:
        return _errore("Accesso sospeso", "Il docente ha sospeso questo account. Scrivigli per riattivarlo.", 403)
    apri_sessione(u)
    u.ultimo_accesso = adesso()
    db.session.commit()
    session["guida_integrata"] = ESERCIZIO
    session["coo_ritorno"], session["coo_email"] = d["ritorno"], d["email"]
    if d.get("vai") == "stato":
        return redirect(url_for("coo_ponte.torna"), 303)
    return redirect(url_for("erp_dati.avvio", versione="vuoto", esercizio_guida=ESERCIZIO, riprendi=1), 303)


@bp.get("/ponte-coo/torna")
def torna():
    firma, u = _firma(RITORNO), utente_corrente()
    if firma is None or not session.get("coo_ritorno") or not session.get("coo_email"):
        abort(404)
    return redirect(session["coo_ritorno"] + "#stato=" + firma.dumps({"email": session["coo_email"], **stato(u)}))


def stato(u):
    g = AvanzamentoGuida.query.filter_by(utente_id=u.id, esercizio=ESERCIZIO, versione=SLOT).first()
    passi = [p for _, p in sorted((g.passi or {}).items(), key=lambda x: int(x[0]))] if g else []
    s = StatoLavoro.query.filter_by(utente_id=u.id, versione=SLOT).first()
    controlli = []
    if s is not None:
        try:
            controlli = [{"nome": r["etichetta"], "atteso": str(r["atteso"]), "trovato": "—" if r["reale"] is None else str(r["reale"]), "ok": bool(r["ok"])}
                         for r in Lavoro(carica(s.dati)).confronto(ESERCIZIO)]
        except (ValueError, TypeError, KeyError, AttributeError):
            controlli = []                                             # lavoro appena nato o illeggibile: nessun numero da mostrare
    gruppi = {}
    for p in passi:
        x = gruppi.setdefault(p.get("gruppo") or "", [0, 0])
        x[1] += 1
        x[0] += bool(p.get("stato"))
    c = Consegna.query.filter_by(utente_id=u.id, esercizio=ESERCIZIO).order_by(Consegna.consegnata.desc()).first()
    return dict(iniziato=bool(g or s), username=u.username, fatti=sum(bool(p.get("stato")) for p in passi), totale=g.totale if g else 0,
                   passo=passi[g.posizione].get("titolo", "") if g and g.posizione < len(passi) else "", fasi=[{"nome": k, "fatti": v[0], "totale": v[1]} for k, v in gruppi.items()],
                   secondi=u.secondi_totali(), controlli=controlli, consegnato=c.consegnata.isoformat() if c else "")
