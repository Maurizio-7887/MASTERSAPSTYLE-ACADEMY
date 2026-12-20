"""Rotte dell'esame pratico finale e del piano di continuità di Gennaio V2.

- Il docente vede sempre: briefing, verbali di tutte le allieve, anteprima
  del piano di continuità sui dati reali.
- L'allieva può iniziare l'esame SOLO quando il docente abilita Gennaio V2
  (variabile MASTER_WAREHOUSE_JAN_V2_ENABLE=1 su Railway). Fino ad allora la
  pagina mostra il briefing e basta.
- Nessuna rotta scrive sullo stato ERP: l'esame fotografa e confronta.
"""
import json
import os

from flask import abort, jsonify, render_template, request

from ...accesso import csrf_token, csrf_valido
from ...db import StatoLavoro, Utente, W5EsamePratico, adesso, db
from ...pagine import VERSIONI
from . import bp, _autorizzato
from .continuity_audit import piano_continuita
from .final_exam import EVENTI, PESI, NOMI, SOGLIA, GIORNATA, valuta_esame
from .january_v2_activation import FLAG
from .january_v2_validators import PASSI, passo

MAX_AIUTI_PER_PASSO = 3


def _erp(user_id):
    row = StatoLavoro.query.filter_by(utente_id=user_id, versione="erp-ft").first()
    if row is None:
        return None
    try:
        d = json.loads(row.dati)
        return d if isinstance(d, dict) else None
    except (TypeError, ValueError):
        return None


def _abilitato():
    return os.environ.get(FLAG) == "1"


def _minuti(e):
    fine = e.consegnato or adesso()
    return int((fine - e.iniziato).total_seconds() // 60)


@bp.route("/<versione>/magazzino-5-0/esame")
def esame_pagina(versione):
    if versione not in VERSIONI:
        abort(404)
    u = _autorizzato()
    verbali = []
    if u.docente:
        for e, a in (db.session.query(W5EsamePratico, Utente).join(Utente, Utente.id == W5EsamePratico.utente_id)
                     .order_by(W5EsamePratico.iniziato.desc()).all()):
            try:
                v = json.loads(e.esito) if e.esito else None
            except ValueError:
                v = None
            verbali.append({"id": a.id, "nome": a.nome, "username": a.username,
                            "iniziato": e.iniziato, "consegnato": e.consegnato,
                            "minuti": _minuti(e), "aiuti": e.aiuti, "verbale": v})
    mio = None if u.docente else W5EsamePratico.query.filter_by(utente_id=u.id).first()
    mio_verbale = json.loads(mio.esito) if mio and mio.esito else None
    return render_template("warehouse5/esame.html", versione=versione, docente=bool(u.docente),
                           eventi=EVENTI, pesi=PESI, nomi=NOMI, soglia=SOGLIA, giornata=GIORNATA,
                           titoli={p.id: p.titolo for p in PASSI},
                           abilitato=_abilitato(), verbali=verbali, mio=mio, mio_verbale=mio_verbale,
                           csrf=csrf_token())


@bp.post("/api/warehouse5/esame/inizia")
def esame_inizia():
    u = _autorizzato()
    if u.docente:
        return jsonify(error="L'esame si svolge con un utente allievo"), 403
    if not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="CSRF non valido"), 403
    if not _abilitato():
        return jsonify(error="L'esame pratico non è ancora aperto dal docente"), 409
    if W5EsamePratico.query.filter_by(utente_id=u.id).first():
        return jsonify(error="Esame già iniziato: puoi solo continuarlo e consegnarlo"), 409
    erp = _erp(u.id)
    if erp is None or not (erp.get("wm") or {}).get("attivo"):
        return jsonify(error="Serve il gestionale con il magazzino WMS attivo"), 409
    db.session.add(W5EsamePratico(utente_id=u.id, base=json.dumps(erp, ensure_ascii=False)))
    db.session.commit()
    return jsonify(ok=True, eventi=EVENTI)


@bp.post("/api/warehouse5/esame/aiuto")
def esame_aiuto():
    """Gli aiuti passano dal server: così il conteggio per l'autonomia è affidabile."""
    u = _autorizzato()
    if not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="CSRF non valido"), 403
    e = W5EsamePratico.query.filter_by(utente_id=u.id).first()
    if e is None or e.consegnato:
        return jsonify(error="Nessun esame in corso"), 409
    dati = request.get_json(silent=True) or {}
    p = passo(str(dati.get("passo", "")))
    if p is None:
        return jsonify(error="Passo sconosciuto"), 400
    try:
        livello = max(1, min(MAX_AIUTI_PER_PASSO, int(dati.get("livello", 1))))
    except (TypeError, ValueError):
        livello = 1
    e.aiuti += 1
    if livello == 3:
        e.aiuti_soluzione += 1
    db.session.commit()
    return jsonify(passo=p.id, livello=livello, aiuto=p.aiuti()[livello - 1])


@bp.post("/api/warehouse5/esame/consegna")
def esame_consegna():
    u = _autorizzato()
    if not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="CSRF non valido"), 403
    e = W5EsamePratico.query.filter_by(utente_id=u.id).first()
    if e is None:
        return jsonify(error="Esame non iniziato"), 409
    if e.consegnato:
        return jsonify(error="Esame già consegnato", verbale=json.loads(e.esito or "{}")), 409
    try:
        base = json.loads(e.base)
    except ValueError:
        return jsonify(error="Fotografia iniziale non leggibile: avvisa il docente"), 500
    e.consegnato = adesso()
    verbale = valuta_esame(base, _erp(u.id) or {}, e.aiuti, e.aiuti_soluzione, u.nome, _minuti(e))
    e.esito = json.dumps(verbale, ensure_ascii=False)
    db.session.commit()
    return jsonify(ok=True, verbale=verbale)


@bp.get("/api/warehouse5/esame/<int:uid>")
def esame_verbale(uid):
    """Il docente ricalcola in diretta il verbale di un'allieva (anche prima della consegna)."""
    u = _autorizzato()
    if not u.docente:
        abort(403)
    e = W5EsamePratico.query.filter_by(utente_id=uid).first()
    if e is None:
        return jsonify(error="Esame non iniziato"), 404
    a = db.session.get(Utente, uid)
    if e.consegnato and e.esito:
        return jsonify(json.loads(e.esito))
    return jsonify(valuta_esame(json.loads(e.base), _erp(uid) or {}, e.aiuti, e.aiuti_soluzione,
                                a.nome if a else "", _minuti(e)))


@bp.get("/api/warehouse5/january-v2/piano/<int:uid>")
def january_v2_piano(uid):
    """Docente: il Gennaio V2 di questa allieva è fattibile partendo dai suoi saldi reali?"""
    u = _autorizzato()
    if not u.docente:
        abort(403)
    erp = _erp(uid)
    if erp is None:
        return jsonify(error="Nessun gestionale salvato per questa allieva"), 404
    return jsonify(piano_continuita(erp))
