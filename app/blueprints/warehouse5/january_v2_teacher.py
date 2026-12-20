"""Pannello docente Warehouse 5.0: report V2, piano ed esame collegati."""
import json

from flask import abort, jsonify, redirect, render_template, request, url_for

from ...accesso import csrf_token, csrf_valido
from ...db import (Impostazione, StatoLavoro, Utente, W5GennaioBase,
                   W5GennaioRiapertura, W5ConsulenzaRisultato, db)
from ...pagine import VERSIONI
from ...report import report_w5_gennaio
from . import bp, _autorizzato
from .january_v2_activation import NEW, version_key
from .january_v2_validators import passo


def _teacher():
    user = _autorizzato()
    if not user.docente:
        abort(403)
    return user


def _is_assigned(uid):
    row = db.session.get(Impostazione, version_key(uid))
    if row is None:
        return False
    try:
        return json.loads(row.valore).get("version") == NEW
    except (TypeError, ValueError, AttributeError):
        return False


@bp.get("/<versione>/magazzino-5-0/docente")
def january_v2_docente(versione):
    if versione not in VERSIONI:
        abort(404)
    _teacher()
    assegnazioni = Impostazione.query.filter(Impostazione.chiave.like("w5-january-v2-%")).all()
    allieve = []
    for row in assegnazioni:
        try:
            uid = int(row.chiave.rsplit("-", 1)[-1])
        except ValueError:
            continue
        if not _is_assigned(uid):
            continue
        u = db.session.get(Utente, uid)
        if u is not None:
            allieve.append({"u": u, "risultati": report_w5_gennaio(uid)})
    consulenze = (db.session.query(W5ConsulenzaRisultato, Utente)
                 .join(Utente, Utente.id == W5ConsulenzaRisultato.utente_id)
                 .order_by(W5ConsulenzaRisultato.creato.desc(),
                           W5ConsulenzaRisultato.id.desc()).limit(200).all())
    return render_template("warehouse5/gennaio_docente.html", versione=versione,
                           allieve=allieve, consulenze=consulenze, csrf=csrf_token())


@bp.post("/api/warehouse5/january-v2/riapri/<int:uid>")
def january_v2_riapri(uid):
    teacher = _teacher()
    if not csrf_valido(request.form.get("csrf") or request.headers.get("X-CSRF")):
        return jsonify(error="Token di sicurezza scaduto."), 403
    if not _is_assigned(uid):
        return jsonify(error="Gennaio V2 non assegnato a questa allieva."), 409
    step = passo(request.form.get("passo") or "")
    motivo = (request.form.get("motivo") or "").strip()
    if step is None or not motivo or len(motivo) > 500:
        return jsonify(error="Passo e motivazione sono obbligatori."), 400
    st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
    base = db.session.get(W5GennaioBase, uid)
    if st is None or base is None:
        return jsonify(error="Fotografia iniziale o stato ERP assenti."), 409
    try:
        current = json.loads(st.dati)
        if not isinstance(current, dict):
            raise ValueError("invalid")
    except (TypeError, ValueError):
        return jsonify(error="Stato ERP non leggibile."), 409
    db.session.add(W5GennaioRiapertura(
        utente_id=uid, docente_id=teacher.id, passo=step.id, base=st.dati, motivo=motivo))
    db.session.commit()
    # Nessun azzeramento ERP o cancellazione delle prove storiche.
    return redirect(url_for("warehouse5.january_v2_docente", versione="vuoto") + "#allieva-" + str(uid))
