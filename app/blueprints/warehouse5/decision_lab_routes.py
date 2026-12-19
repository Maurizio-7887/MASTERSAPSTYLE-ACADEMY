"""PostgreSQL-backed Decision Lab API, separate from the active January guide.

Uses existing StatoLavoro row with a new version key. No schema migration,
no write to ERP stock and no modification to legacy magazziniere-5 progress.
"""
import json
import hmac
from hashlib import sha256

from flask import abort, jsonify, render_template, request, current_app
from sqlalchemy.exc import IntegrityError

from ...accesso import csrf_token, csrf_valido
from ...db import StatoLavoro, db, adesso
from ...pagine import VERSIONI
from . import bp, _autorizzato
from .decision_lab_engine import VERSION, create_state, answer, status, final_report


def _snapshot_dicembre(user_id):
    """Read-only baseline for narrative continuity; never creates/reposts stock."""
    old = StatoLavoro.query.filter_by(utente_id=user_id, versione="erp-ft").first()
    if old is None:
        return {"source": "not_available", "note": "Nessuno stato aziendale ERP salvato."}
    try:
        erp = json.loads(old.dati) if isinstance(old.dati, str) else old.dati
        if not isinstance(erp, dict):
            raise ValueError("ERP payload")
        stocks = erp.get("giacenze")
        if not isinstance(stocks, dict):
            stocks = {}
        compact = {}
        for key, quantity in list(stocks.items())[:80]:
            if isinstance(key, str) and len(key) <= 64 and isinstance(quantity, (int, float)):
                compact[key] = quantity
        wm = erp.get("wm") or {}
        return {"source": "erp-ft-read-only", "reference": "StatoLavoro esistente",
                "corso": str(erp.get("corsoMagazzino") or "")[:45],
                "giacenze": compact, "wms_attivo": bool(wm.get("attivo")) if isinstance(wm, dict) else False,
                "note": "Fotografia all'avvio del laboratorio: NON è un trasferimento ERP dicembre→gennaio."}
    except (ValueError,TypeError):
        return {"source": "not_available", "note": "Dati ERP non leggibili, nessuna modifica eseguita."}


def _row(user_id, lock=False):
    query = StatoLavoro.query.filter_by(utente_id=user_id, versione=VERSION)
    if lock:
        query = query.with_for_update()
    return query.first()


def _new_state(user_id):
    """Stable pre-save option IDs: GET and first POST must share the same nonce."""
    data=create_state(_snapshot_dicembre(user_id))
    signing_key=current_app.secret_key
    if isinstance(signing_key,str):
        signing_key=signing_key.encode("utf-8")
    data["nonce"]=hmac.new(signing_key, (VERSION+":"+str(user_id)).encode("utf-8"), sha256).hexdigest()[:32]
    return data


def _load(user_id):
    row = _row(user_id)
    if row is None:
        return _new_state(user_id), 0
    data = json.loads(row.dati)
    if data.get("schema") != VERSION:
        raise ValueError("Versione del laboratorio non compatibile")
    return data, row.rev or 1


@bp.get("/<versione>/magazzino-5-0/decision-lab")
def decision_lab_page(versione):
    if versione not in VERSIONI:
        abort(404)
    _autorizzato()
    return render_template("warehouse5/decision_lab.html", versione=versione, csrf=csrf_token())


@bp.get("/api/warehouse5/decision-lab")
def decision_lab_state():
    u = _autorizzato()
    try:
        data, rev = _load(u.id)
    except (ValueError, TypeError):
        return jsonify(error="Stato laboratorio non valido: contatta il docente"),409
    return jsonify(ok=True, rev=rev, **status(data))


@bp.post("/api/warehouse5/decision-lab/answer")
def decision_lab_answer():
    u = _autorizzato()
    if not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="Sessione scaduta: ricarica la pagina"),403
    payload=request.get_json(silent=True)
    if not isinstance(payload,dict):
        return jsonify(error="Richiesta JSON non valida"),400
    if not all(isinstance(payload.get(k),str) and len(payload[k])<=100
               for k in ("mission","choice")):
        return jsonify(error="Dati decisione non validi"),400
    if type(payload.get("rev")) is not int or payload["rev"] < 0:
        return jsonify(error="Revisione del salvataggio non valida"),400

    try:
        row=_row(u.id,lock=True)
        if row:
            rev=row.rev or 1
            if payload["rev"]!=rev:
                return jsonify(error="Stato aggiornato da un'altra scheda: ricarica",
                               conflict=True),409
            data=json.loads(row.dati)
        else:
            if payload["rev"]!=0:
                return jsonify(error="Stato già modificato: ricarica"),409
            data=_new_state(u.id)
        result=answer(data,payload["mission"],payload["choice"])
        if row is None:
            row=StatoLavoro(utente_id=u.id,versione=VERSION,
                            dati=json.dumps(data,ensure_ascii=False),rev=1)
            db.session.add(row)
        else:
            row.dati=json.dumps(data,ensure_ascii=False)
            row.rev=(row.rev or 1)+1
        row.aggiornato=adesso()
        db.session.commit()
    except (ValueError, KeyError, TypeError) as exc:
        db.session.rollback()
        return jsonify(error=str(exc)[:240]),400
    except IntegrityError:
        db.session.rollback()
        return jsonify(error="Salvataggio simultaneo: ricarica il laboratorio"),409
    return jsonify(ok=True,rev=row.rev, **result)


@bp.get("/api/warehouse5/decision-lab/report")
def decision_lab_report():
    u=_autorizzato()
    try:
        data,_=_load(u.id)
    except (ValueError, TypeError):
        return jsonify(error="Dati non validi"),409
    response=jsonify(ok=True,utente=u.username,**final_report(data))
    response.headers["Content-Disposition"]='attachment; filename="WAREHOUSE_5_DECISION_LAB_risultati.json"'
    response.headers["Cache-Control"]="no-store"
    return response
