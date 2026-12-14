"""Blueprint «Magazzino a ubicazioni (WMS)» del sistema integrato — una pagina HTML per ogni pezzo in templates/erp_magazzino/."""
from flask import Blueprint

from ...laboratori import render_lab
from ...simulatore import collega_versione

bp = Blueprint("erp_magazzino", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/s4/magazzino")
collega_versione(bp)


@bp.route("/")
def struttura():
    return render_lab("erp_magazzino", "struttura")


@bp.route("/mappa")
def mappa():
    return render_lab("erp_magazzino", "mappa")


@bp.route("/rf")
def rf():
    return render_lab("erp_magazzino", "rf")


@bp.route("/compiti")
def compiti():
    return render_lab("erp_magazzino", "compiti")


@bp.route("/monitor")
def monitor():
    return render_lab("erp_magazzino", "monitor")


@bp.route("/etichette")
def etichette():
    return render_lab("erp_magazzino", "etichette")


@bp.route("/bloccato")
def bloccato():
    return render_lab("erp_magazzino", "bloccato")


@bp.route("/lotti")
def lotti():
    return render_lab("erp_magazzino", "lotti")


@bp.route("/allocare")
def allocare():
    return render_lab("erp_magazzino", "allocare")


@bp.route("/arretrato")
def arretrato():
    return render_lab("erp_magazzino", "arretrato")


@bp.route("/scorte")
def scorte():
    return render_lab("erp_magazzino", "scorte")


@bp.route("/depositi")
def depositi():
    return render_lab("erp_magazzino", "depositi")


@bp.route("/giornale")
def giornale():
    """La ragioneria del magazzino: il libro giornale dell'allievo spiegato scrittura per scrittura (sola lettura)."""
    return render_lab("erp_magazzino", "giornale")


@bp.route("/wm-ewm")
def ewm():
    return render_lab("erp_magazzino", "ewm")


@bp.route("/scwm")
def scwm():
    return render_lab("erp_magazzino", "scwm")
