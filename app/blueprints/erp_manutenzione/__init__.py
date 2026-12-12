"""Blueprint «Manutenzione (PM)» del sistema integrato — una pagina HTML per ogni pezzo in templates/erp_manutenzione/."""
from flask import Blueprint

from ...laboratori import render_lab
from ...simulatore import collega_versione

bp = Blueprint("erp_manutenzione", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/s4/manutenzione")
collega_versione(bp)


@bp.route("/")
def impianti():
    return render_lab("erp_manutenzione", "impianti")


@bp.route("/piani")
def piani():
    return render_lab("erp_manutenzione", "piani")


@bp.route("/ordini")
def ordini():
    return render_lab("erp_manutenzione", "ordini")


@bp.route("/indicatori")
def indicatori():
    return render_lab("erp_manutenzione", "indicatori")
