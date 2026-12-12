"""Blueprint «Qualità (QM)» del sistema integrato — una pagina HTML per ogni pezzo in templates/erp_qualita/."""
from flask import Blueprint

from ...laboratori import render_lab
from ...simulatore import collega_versione

bp = Blueprint("erp_qualita", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/s4/qualita")
collega_versione(bp)


@bp.route("/")
def piani():
    return render_lab("erp_qualita", "piani")


@bp.route("/lotti")
def lotti():
    return render_lab("erp_qualita", "lotti")


@bp.route("/decisione")
def decisione():
    return render_lab("erp_qualita", "decisione")


@bp.route("/avvisi")
def avvisi():
    return render_lab("erp_qualita", "avvisi")


@bp.route("/report")
def report():
    return render_lab("erp_qualita", "report")
