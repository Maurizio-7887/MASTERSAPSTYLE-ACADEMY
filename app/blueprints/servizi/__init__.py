"""Blueprint «Aziende di servizi» — laboratorio del corso Amministrazione (Firenze).
Quattro casi pratici di un'azienda di servizi (acconto e saldo SAL, canone con risconti e ratei, parcella con ritenuta e F24,
noleggio e posa di transenne con split payment, risconto passivo e ammortamento),
con un proprio libro giornale (slot lab-srv): non tocca l'azienda del simulatore integrato né gli esercizi in corso.
Una pagina HTML per ogni pezzo in templates/servizi/."""
from flask import Blueprint

from ...laboratori import render_lab
from ...simulatore import collega_versione

bp = Blueprint("servizi", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/servizi")
collega_versione(bp)


@bp.route("/")
def casi():
    return render_lab("servizi", "casi")


@bp.route("/giornale")
def giornale():
    return render_lab("servizi", "giornale")
