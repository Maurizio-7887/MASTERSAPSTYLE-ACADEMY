"""Ragioneria avanzata Firenze: laboratorio separato, solo per il corso autorizzato."""
from flask import Blueprint, abort
from ...accesso import guida_autorizzata, utente_corrente
from ...laboratori import render_lab
from ...simulatore import collega_versione

bp = Blueprint("varianti", __name__, template_folder="templates", static_folder="static", url_prefix="/<versione>/varianti")
collega_versione(bp)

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
