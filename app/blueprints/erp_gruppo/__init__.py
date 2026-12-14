"""Blueprint «Gruppo e consolidato» del sistema integrato: seconda società (2000), vendita intercompany, consolidato."""
from flask import Blueprint

from ...laboratori import render_lab
from ...simulatore import collega_versione

bp = Blueprint("erp_gruppo", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/s4/gruppo")
collega_versione(bp)


@bp.route("/")
def societa():
    return render_lab("erp_gruppo", "societa")


@bp.route("/intercompany")
def intercompany():
    return render_lab("erp_gruppo", "intercompany")


@bp.route("/consolidato")
def consolidato():
    return render_lab("erp_gruppo", "consolidato")
