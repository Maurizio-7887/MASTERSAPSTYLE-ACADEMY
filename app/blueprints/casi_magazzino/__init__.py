"""Blueprint «Magazzino 5.0 · tre casi pratici» — laboratorio dei corsi di magazzino (Firenze e Pistoia).
Ricevimento con difformità, picking e spedizione con sotto-scorta, trasferimento magazzino → produzione con lotti.
Libro giornale e magazzino propri (slot lab-mag): non tocca l'azienda dei corsi né gli esercizi in corso.
Una pagina HTML per ogni pezzo in templates/casi_magazzino/."""
from flask import Blueprint

from ...laboratori import render_lab
from ...simulatore import collega_versione

bp = Blueprint("casi_magazzino", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/casi-magazzino")
collega_versione(bp)


@bp.route("/")
def casi():
    return render_lab("casi_magazzino", "casi")


@bp.route("/giacenze")
def giacenze():
    return render_lab("casi_magazzino", "giacenze")
