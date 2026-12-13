"""Blueprint «Gestione dei talenti» del sistema integrato: competenze e formazione, obiettivi e valutazione (premio alle Paghe)."""
from flask import Blueprint

from ...laboratori import render_lab
from ...simulatore import collega_versione

bp = Blueprint("erp_talenti", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/s4/talenti")
collega_versione(bp)


@bp.route("/")
def competenze():
    return render_lab("erp_talenti", "competenze")


@bp.route("/obiettivi")
def obiettivi():
    return render_lab("erp_talenti", "obiettivi")
