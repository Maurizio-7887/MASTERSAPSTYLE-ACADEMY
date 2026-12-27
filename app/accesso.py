"""Controllo degli accessi: chi è collegato, quali pagine sono pubbliche, protezione dei moduli (CSRF)."""
import secrets
from functools import wraps

from flask import abort, g, jsonify, redirect, request, session, url_for

from .db import Utente, Impostazione, db

# pagine visibili senza accesso
PUBBLICHE = {"accessi.accesso", "integrazioni.iscrizione_executive", "portale.home", "portale.health", "portale.materiale", "static",
             # corsi online per privati: programma, iscrizione, acquisto e verifica degli attestati
             "privati.corso_pubblico", "privati.prova", "privati.iscriviti", "privati.acquista", "privati.verifica", "privati.verifica_form",
             "privati.static", "executive_api.iscrivi_executive", "coo_ponte.entra", "public_stats.allievi_count"}


def utente_corrente():
    if "utente" not in g:
        uid = session.get("uid")
        u = db.session.get(Utente, uid) if uid else None
        if u is not None and (not u.attivo or session.get("ver") != _impronta(u)):
            session.clear()
            u = None
        g.utente = u
    return g.utente


def _impronta(u):
    """Cambia quando cambia la password: le sessioni vecchie decadono."""
    return u.password_hash[-16:]


def apri_sessione(u):
    session.clear()
    session.permanent = True
    session["uid"] = u.id
    session["ver"] = _impronta(u)
    session["csrf"] = secrets.token_urlsafe(24)


def csrf_token():
    if "csrf" not in session:
        session["csrf"] = secrets.token_urlsafe(24)
    return session["csrf"]


def csrf_valido(token):
    atteso = session.get("csrf")
    return bool(atteso) and bool(token) and secrets.compare_digest(str(atteso), str(token))


CORSI_MAGAZZINO = {"magazzino-firenze", "magazzino-pistoia", "magazzino-unico"}

ESERCIZI_COO = ("coo-operativo", "coo-standard")

CORSI_GUIDE = {
    "magazzino-unico": {"dicembre-magazzino", "magazziniere-5", "casi-magazzino"},
    # Corso di Firenze chiuso il 17/12/2026: chi era abilitato a Firenze segue il corso completo Magazzino 5.0 (ex Pistoia).
    "magazzino-firenze": {"dicembre-magazzino", "magazziniere-5", "casi-magazzino"},
    "magazzino-pistoia": {"dicembre-magazzino", "magazziniere-5", "casi-magazzino"},
    "executive": {"executive-assistant"},
    "coo": set(ESERCIZI_COO),   # bonus dell'Executive Master COO (MASTER-ACADEMY): account creato da coo_ponte
    "controllo-gestione": {"pianificazione-forecast"},
    "ragioneria": {"dicembre-wms", "ragioneria-wms", "ragioneria-wms-chiusura", "guidato-dic-2026", "s4-integrato", "completo-formas", "riconciliazione-mastrini", "servizi-amministrazione", "varianti-amministrazione"},
}


def corsi_assegnati(u):
    if not u or u.docente:
        return None
    record = db.session.get(Impostazione, f"corsi-aula-{u.id}")
    return None if record is None else set(record.valore.split(",")) & set(CORSI_GUIDE)


def guida_autorizzata(u, esercizio):
    if esercizio == "magazziniere-5-v2":
        if u is None:
            return False
        if u.docente:
            return True
        import json
        record = db.session.get(Impostazione, f"w5-january-v2-{u.id}")
        if record is None:
            return False
        try:
            return json.loads(record.valore).get("version") == "magazziniere-5-v2"
        except (ValueError, TypeError, AttributeError):
            return False
    corsi = corsi_assegnati(u)
    if esercizio in ESERCIZI_COO:             # bonus a pagamento: mai aperto a chi non ha corsi assegnati (corsi is None)
        return bool(u) and (u.docente or "coo" in (corsi or ()))
    return corsi is None or any(esercizio in CORSI_GUIDE[c] for c in corsi)


def controlla_accesso():
    """before_request: login obbligatorio fuori dalle pagine pubbliche; POST protetti da CSRF."""
    ep = request.endpoint or ""
    if ep in PUBBLICHE or ep.endswith(".static"):
        return None
    u = utente_corrente()
    api = request.path.startswith("/api/")
    if u is None:
        if api:
            return jsonify(errore="accesso scaduto"), 401
        return redirect(url_for("accessi.accesso", prossima=request.full_path.rstrip("?") if request.method == "GET" else None))
    if request.method == "POST" and not api:
        if not csrf_valido(request.form.get("csrf")):
            abort(400, "Modulo scaduto: ricarica la pagina e riprova.")
    if u.deve_cambiare_password and ep not in {"accessi.password", "accessi.esci"} and not api:
        return redirect(url_for("accessi.password"))
    corsi = corsi_assegnati(u)
    chiesti = {request.args.get("esercizio_guida"), request.form.get("esercizio") if request.method == "POST" and not api else None, (request.view_args or {}).get("esercizio")}
    if corsi is None and chiesti & set(ESERCIZI_COO) and not guida_autorizzata(u, "coo-operativo"):
        abort(403, "Questo esercizio è riservato agli iscritti dell'Executive Master COO.")
    if corsi is not None:
        if ep.startswith(("ragioneria_quiz.", "ragioneria_internazionale.")) and "ragioneria" not in corsi:
            abort(403, "Corso non autorizzato dal docente.")
        scelta = request.args.get("esercizio_guida") or request.form.get("esercizio") if not api else request.args.get("esercizio_guida")
        if scelta and not guida_autorizzata(u, scelta):
            abort(403, "Corso non autorizzato dal docente.")
        if ep == "guida.registra_progresso" and not guida_autorizzata(u, (request.view_args or {}).get("esercizio")):
            return jsonify(errore="Corso non autorizzato"), 403
        # La teoria, le tecnologie e gli inventari sono comuni alle tre
        # abilitazioni; le guide ERP mantengono le autorizzazioni storiche.
        if (ep == "portale.lezioni_magazzino" or
                ep.startswith(("portale.uf9_", "portale.int10", "portale.int11"))) and not corsi & CORSI_MAGAZZINO:
            abort(403)
    from .blueprints.privati import controlla_prova     # corsi per privati: in prova solo programma e prime lezioni
    return controlla_prova(u)


def solo_docente(f):
    @wraps(f)
    def wrapper(*a, **k):
        u = utente_corrente()
        if u is None or not u.docente:
            abort(403)
        return f(*a, **k)
    return wrapper


def durata(secondi):
    secondi = int(secondi or 0)
    h, m = divmod(secondi // 60, 60)
    return f"{h} h {m:02d} min" if h else f"{m} min"
