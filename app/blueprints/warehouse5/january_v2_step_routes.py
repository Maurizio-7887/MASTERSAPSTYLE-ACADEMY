"""Verifica dei 44 passi, sempre su StatoLavoro di utente autenticato."""
import json

from flask import abort, jsonify, request

from ...accesso import csrf_valido
from ...db import (StatoLavoro, W5GennaioBase, W5GennaioTentativo, W5GennaioRiapertura,
                   Impostazione, db)
from . import bp, _autorizzato
from .january_v2_activation import NEW, version_key
from .january_v2_validators import passo, valuta_passo, stato_gennaio


def _assegnata(uid):
    item = db.session.get(Impostazione, version_key(uid))
    if item is None:
        return False
    try:
        return json.loads(item.valore).get("version") == NEW
    except (ValueError, TypeError, AttributeError):
        return False


def _state(uid):
    row = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
    if row is None:
        return None
    try:
        data = json.loads(row.dati)
        return data if isinstance(data, dict) else None
    except (ValueError, TypeError):
        return None


def _riferimento_passo(uid, id_passo, base_originale):
    """Se il docente ha riaperto il passo, richiedi una prova NUOVA da allora."""
    reopen = (W5GennaioRiapertura.query.filter_by(utente_id=uid, passo=id_passo)
              .order_by(W5GennaioRiapertura.id.desc()).first())
    if reopen is None:
        return base_originale
    try:
        snap = json.loads(reopen.base)
        return snap if isinstance(snap, dict) else base_originale
    except (TypeError, ValueError):
        return base_originale


@bp.get("/api/warehouse5/january-v2/fasi")
def january_v2_fasi():
    """Presentazioni delle undici fasi; nessuna operazione o dato personale."""
    from .january_v2_config import FASI_VIRGILIO
    u = _autorizzato()
    if not u.docente and not _assegnata(u.id):
        return jsonify(error="Gennaio V2 non assegnato."), 403
    return jsonify(fasi=FASI_VIRGILIO)


@bp.get("/api/warehouse5/january-v2/stato")
def january_v2_stato():
    """Stato verificato dei 44 passi, riletto dal database dopo ogni riavvio."""
    u = _autorizzato()
    if u.docente or not _assegnata(u.id):
        return jsonify(error="Il percorso Gennaio V2 non risulta assegnato."), 403
    base = db.session.get(W5GennaioBase, u.id)
    dopo = _state(u.id)
    if base is None or dopo is None:
        return jsonify(error="Manca la fotografia o lo stato ERP iniziale."), 409
    try:
        prima = json.loads(base.base)
        if not isinstance(prima, dict):
            raise ValueError("invalid base")
    except (ValueError, TypeError):
        return jsonify(error="Fotografia iniziale non leggibile."), 409
    quadro = stato_gennaio(prima, dopo)
    for item in quadro["passi"]:
        p = passo(item["id"])
        before = _riferimento_passo(u.id, p.id, prima)
        try:
            item["superato"] = bool(set(p.prova(dopo)) - set(p.prova(before)))
        except Exception:
            item["superato"] = False
    quadro["superati"] = sum(1 for item in quadro["passi"] if item["superato"])
    tentativi = W5GennaioTentativo.query.filter_by(utente_id=u.id).order_by(W5GennaioTentativo.id).all()
    ultimi = {}
    for item in tentativi:
        ultimi[item.passo] = {
            "tentativo": item.tentativo,
            "superato": bool(item.superato),
            "livello_aiuto": item.livello_aiuto
        }
    from .continuity_audit import piano_continuita
    try:
        plan = piano_continuita(prima)
        bridge = bool(plan.get("fattibile") and (prima.get("wm") or {}).get("attivo"))
    except (ValueError, TypeError, KeyError):
        bridge = False
    return jsonify(ok=True, **quadro, ultimi=ultimi, bridge_verificato=bridge)


@bp.post("/api/warehouse5/january-v2/verifica")
def january_v2_verifica():
    u = _autorizzato()
    if u.docente or not _assegnata(u.id):
        return jsonify(error="Il percorso Gennaio V2 non risulta assegnato."), 403
    if not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="Token di sicurezza scaduto o mancante."), 403
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="Richiesta non valida."), 400
    p = passo(str(data.get("passo", "")))
    if p is None:
        return jsonify(error="Il passo richiesto non esiste."), 400
    try:
        requested = int(data.get("tentativo", 1))
    except (TypeError, ValueError):
        return jsonify(error="Numero del tentativo non valido."), 400
    if requested < 1 or requested > 10000 or type(data.get("aiuto", False)) is not bool:
        return jsonify(error="Numero tentativo o richiesta di aiuto non validi."), 400
    base = db.session.get(W5GennaioBase, u.id)
    dopo = _state(u.id)
    if base is None or dopo is None:
        return jsonify(error="Manca la fotografia di inizio Gennaio o lo stato ERP. Rivolgiti al docente."), 409
    try:
        prima = json.loads(base.base)
        if not isinstance(prima, dict):
            raise ValueError("invalid base")
    except (TypeError, ValueError):
        return jsonify(error="La fotografia iniziale non è leggibile: contatta il docente."), 409

    # L'ordine effettivo viene conteggiato sul database; il browser non può
    # azzerare il livello dell'aiuto inviando sempre tentativo=1.
    tentativi = W5GennaioTentativo.query.filter_by(utente_id=u.id, passo=p.id).count()
    numero = tentativi + 1
    prima_passo = _riferimento_passo(u.id, p.id, prima)
    esito = valuta_passo(p.id, prima_passo, dopo, numero, data.get("aiuto", False))
    db.session.add(W5GennaioTentativo(
        utente_id=u.id, passo=p.id, tentativo=numero,
        superato=bool(esito.superato), livello_aiuto=esito.livello_aiuto
        if data.get("aiuto", False) else 0))
    db.session.commit()
    risultato = esito.as_dict()
    risultato["tentativo"] = numero
    return jsonify(risultato)
