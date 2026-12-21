"""Ragioneria avanzata Firenze: laboratorio separato, solo per il corso autorizzato."""
from flask import Blueprint, abort, jsonify, request
from ...accesso import csrf_valido, guida_autorizzata, utente_corrente
from ...db import DiarioAzione, db
from ...laboratori import render_lab
from ...simulatore import collega_versione

from .prove import controlla

bp = Blueprint("varianti", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/varianti")
collega_versione(bp)
# fuori dal prefisso delle pagine: gli indirizzi /api/ controllano da soli il gettone inviato in JSON
api = Blueprint("varianti_api", __name__, url_prefix="/api/varianti")

def pagina(nome):
    if not utente_corrente() or not guida_autorizzata(utente_corrente(), "varianti-amministrazione"):
        abort(403)
    return render_lab("varianti", nome)

@bp.route("/")
def casi():
    return pagina("casi")

@bp.route("/giornale")
def giornale():
    return pagina("giornale")

@bp.route("/iva")
def iva():
    return pagina("iva")

@bp.route("/banca")
def banca():
    return pagina("banca")

@bp.route("/personale")
def personale():
    return pagina("personale")

@bp.route("/cespiti")
def cespiti():
    return pagina("cespiti")

@bp.route("/bilancio")
def bilancio():
    return pagina("bilancio")

@bp.route("/prova")
def prova():
    return pagina("prova")


@api.route("/prova", methods=["POST"])
def api_prova():
    """Controlla una operazione delle prove finali. Non salva il lavoro: annota solo il tentativo nel diario."""
    u = utente_corrente()
    if not u or not guida_autorizzata(u, "varianti-amministrazione"):
        return jsonify(ok=False, messaggio="Accesso non consentito: rientra nel portale."), 403
    corpo = request.get_json(silent=True)
    corpo = corpo if isinstance(corpo, dict) else {}
    if not csrf_valido(request.headers.get("X-CSRF") or corpo.get("csrf")):
        return jsonify(ok=False, messaggio="La pagina è scaduta: ricaricala e riprova."), 403
    superata, risposta = controlla(corpo.get("operazione"), corpo.get("valori"), corpo.get("righe"))
    if not u.docente:
        testo = f"{str(corpo.get('operazione') or '')[:20]} · " + ("superata" if superata else risposta["messaggio"])
        db.session.add(DiarioAzione(utente_id=u.id, pagina="prova in autonomia", tipo="prova", testo=testo[:400]))
        db.session.commit()
    return jsonify(risposta)
