"""Blueprint «Riconciliazione mastrini» — laboratorio: quadratura dei saldi e abbinamento dei mastri con i riscontri.
Una pagina HTML per ogni pezzo in templates/riconciliazione/."""
from flask import Blueprint

from ...laboratori import render_lab
from ...simulatore import collega_versione

bp = Blueprint("riconciliazione", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/riconciliazione")
collega_versione(bp)


@bp.route("/")
def normalizza():
    return render_lab("riconciliazione", "normalizza")


@bp.route("/mastrini")
def mastrini():
    return render_lab("riconciliazione", "mastrini")


@bp.route("/abbinamento")
def abbinamento():
    return render_lab("riconciliazione", "abbinamento")


@bp.route("/pratica")
def pratica():
    return render_lab("riconciliazione", "pratica")
