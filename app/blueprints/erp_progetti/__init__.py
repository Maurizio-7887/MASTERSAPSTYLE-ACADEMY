"""Blueprint «Progetti (PS)» del sistema integrato — una pagina HTML per ogni pezzo in templates/erp_progetti/."""
from flask import Blueprint

from ...laboratori import render_lab
from ...simulatore import collega_versione

bp = Blueprint("erp_progetti", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/s4/progetti")
collega_versione(bp)


@bp.route("/")
def struttura():
    return render_lab("erp_progetti", "struttura")


@bp.route("/costi")
def costi():
    return render_lab("erp_progetti", "costi")


@bp.route("/avanzamento")
def avanzamento():
    return render_lab("erp_progetti", "avanzamento")
