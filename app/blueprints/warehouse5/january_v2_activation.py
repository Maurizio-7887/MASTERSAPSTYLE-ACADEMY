"""January Warehouse 5.0 V2 opt-in gate: protects all legacy learners.

This is *not* activated by default. Routes are registered for verification and
future Claude integration. POST activation is refused until:
- operator explicitly enables the feature;
- all real ERP validators and required guide integrations are tested;
- December guide is complete, old January was never started and ERP state exists.

Never modifies existing December / January guide or ERP state.
"""
import json
import os
from hashlib import sha256

from flask import jsonify, request, session

from ...accesso import csrf_valido
from ...db import AvanzamentoGuida, Impostazione, StatoLavoro, Utente, db
from . import bp, _autorizzato

NEW = "magazziniere-5-v2"
OLD = "magazziniere-5"
DECEMBER = "dicembre-magazzino"
FLAG = "MASTER_WAREHOUSE_JAN_V2_ENABLE"


def version_key(user_id):
    return "w5-january-v2-" + str(int(user_id))


def _progress_started(row):
    """Treat any actual historic learner progress as started; never convert it."""
    if row is None:
        return False
    if row.posizione > 0 or row.posizione_massima > 0:
        return True
    return any(isinstance(v,dict) and v.get("stato") in ("auto","mano","docente")
               for v in (row.passi or {}).values())


def _december_done(row):
    """Conservative completion: all guided steps, last cursor and enough steps."""
    if row is None or row.totale < 30:
        return False
    if row.posizione < row.totale - 1:
        return False
    if not isinstance(row.passi,dict) or len(row.passi) < row.totale:
        return False
    return all(isinstance(row.passi.get(str(i)),dict) and
               row.passi[str(i)].get("stato") in ("auto","mano","docente")
               for i in range(row.totale))


def _erp_snapshot(state):
    if state is None:
        return None
    try:
        erp=json.loads(state.dati)
        if not isinstance(erp,dict) or not isinstance(erp.get("giacenze"),dict):
            return None
        # The hash binds the original ERP to this assignment; do not copy it,
        # create another company or reset WMS. No real data are exposed.
        canonical=json.dumps(erp,sort_keys=True,ensure_ascii=False).encode("utf-8")
        return {"sha256":sha256(canonical).hexdigest(),
                "state_rev":state.rev or 1,
                "material_count":len(erp["giacenze"]),
                "wms_active":bool((erp.get("wm") or {}).get("attivo"))}
    except (ValueError,TypeError):
        return None


def decision_for_student(legacy, december, state, assignment):
    if assignment:
        try:
            v=json.loads(assignment.valore)
            if v.get("version")==NEW:
                return {"eligible":True,"assigned":NEW,"reason":"already_assigned",
                        "continuity":v.get("continuity")}
        except (ValueError,TypeError):
            pass
    if _progress_started(legacy):
        return {"eligible":False,"assigned":OLD,"reason":"legacy_january_started"}
    if not _december_done(december):
        return {"eligible":False,"assigned":None,"reason":"december_not_completed"}
    continuity=_erp_snapshot(state)
    if not continuity:
        return {"eligible":False,"assigned":None,"reason":"erp_state_not_available"}
    if not continuity["wms_active"]:
        return {"eligible":False,"assigned":None,"reason":"wms_not_active"}
    return {"eligible":True,"assigned":None,"reason":"qualified_new_learner","continuity":continuity}


def _status(user_id):
    legacy=AvanzamentoGuida.query.filter_by(utente_id=user_id,esercizio=OLD,versione="erp-ft").first()
    december=AvanzamentoGuida.query.filter_by(utente_id=user_id,esercizio=DECEMBER,versione="erp-ft").first()
    state=StatoLavoro.query.filter_by(utente_id=user_id,versione="erp-ft").first()
    assignment=db.session.get(Impostazione,version_key(user_id))
    return decision_for_student(legacy,december,state,assignment)


@bp.get("/api/warehouse5/january-v2/eligibility")
def january_v2_eligibility():
    u=_autorizzato()
    if u.docente:
        return jsonify(error="Stato disponibile soltanto per l'allievo"),403
    result=_status(u.id)
    return jsonify(**result,feature_enabled=os.environ.get(FLAG)=="1",
                   operational_guide_ready=False,
                   note="Attivazione sospesa: attendere integrazione e collaudo dei 44 passi ERP.")


@bp.get("/api/warehouse5/january-v2/continuity-review")
def january_v2_continuity_review():
    """Provide own-stock discrepancies and WMS warnings; no migration."""
    from .continuity_audit import audit_of_state_row
    u=_autorizzato()
    if u.docente:
        return jsonify(error="La diagnosi dei saldi è personale; per il docente usare l'ambiente di prova"),403
    row=StatoLavoro.query.filter_by(utente_id=u.id,versione="erp-ft").first()
    verdict=_status(u.id)
    return jsonify(eligibility=verdict, audit=audit_of_state_row(row),
                   activation_allowed=False)


@bp.post("/api/warehouse5/january-v2/activate")
def january_v2_activate():
    u=_autorizzato()
    if u.docente:
        return jsonify(error="Attivazione consentita solo alle allieve"),403
    if not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="CSRF non valido"),403
    if os.environ.get(FLAG) != "1":
        return jsonify(error="Il Gennaio V2 non è ancora abilitato."), 409
    from sqlalchemy.exc import IntegrityError
    from .continuity_audit import piano_continuita
    from .january_v2_base import fotografia_o_crea
    try:
        # Serializza due richieste concorrenti della stessa allieva su PostgreSQL.
        locked = Utente.query.filter_by(id=u.id).with_for_update().first()
        if locked is None:
            return jsonify(error="Allieva non trovata."), 404
        key = version_key(u.id)
        assignment = db.session.get(Impostazione, key)
        if assignment is not None:
            try:
                previous = json.loads(assignment.valore)
            except (TypeError, ValueError):
                return jsonify(error="Assegnazione preesistente non leggibile: contatta il docente."), 409
            if previous.get("version") == NEW:
                session["guida_integrata"] = NEW
                return jsonify(ok=True, assigned=NEW, already_assigned=True), 200
            return jsonify(error="Assegnazione preesistente diversa: non verrà modificata."), 409
        legacy = AvanzamentoGuida.query.filter_by(
            utente_id=u.id, esercizio=OLD, versione="erp-ft").first()
        # Anche solo aprire il V1 genera un percorso storico da rispettare.
        if legacy is not None:
            return jsonify(error="Hai già aperto Gennaio V1: il tuo percorso rimane invariato."), 409
        december = AvanzamentoGuida.query.filter_by(
            utente_id=u.id, esercizio=DECEMBER, versione="erp-ft").first()
        state = (StatoLavoro.query.filter_by(utente_id=u.id, versione="erp-ft")
                 .with_for_update().first())
        verdict = decision_for_student(legacy, december, state, assignment)
        if not verdict["eligible"]:
            return jsonify(error="Requisiti di Gennaio V2 non soddisfatti.",
                           reason=verdict["reason"]), 409
        try:
            raw = json.loads(state.dati)
            plan = piano_continuita(raw)
        except (ValueError, TypeError, KeyError) as exc:
            return jsonify(error="Non riesco a verificare la continuità del magazzino.",
                           detail=str(exc)[:180]), 409
        if not plan.get("fattibile"):
            return jsonify(error=(plan.get("requisiti") or ["I saldi di Dicembre non coprono gli ordini di Gennaio."])[0],
                           requisiti=plan.get("requisiti", []),
                           scoperti=plan.get("scoperti", []),
                           avvisi=plan.get("avvisi", [])), 409
        fotografia_o_crea(u.id, state)
        assignment = Impostazione(chiave=key, valore=json.dumps({
            "version": NEW, "continuity": verdict["continuity"]}, ensure_ascii=False))
        db.session.add(assignment)
        db.session.commit()
        session["guida_integrata"] = NEW
        return jsonify(ok=True, assigned=NEW, already_assigned=False,
                       continuity=verdict["continuity"]), 200
    except IntegrityError:
        db.session.rollback()
        return jsonify(error="Assegnazione simultanea: ricarica e verifica lo stato."), 409
    except Exception:
        db.session.rollback()
        raise
