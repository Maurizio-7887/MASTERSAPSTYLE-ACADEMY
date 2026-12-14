"""Blueprint «Studio privato SAP» — l'ingresso riservato a Maurizio per studiare SAP a memoria.

Ripasso a domande (processo → transazione, transazione → tabelle, movimento → scrittura, da ECC a S/4HANA) con ripetizione
dilazionata: le domande sbagliate tornano subito, quelle giuste a intervalli crescenti, finché non sono giuste tre volte di fila.
Schede di riepilogo per modulo e cronologia personale. Le esercitazioni pratiche si fanno nel sistema integrato con il proprio
utente: ogni perfezionamento del simulatore è lo stesso che usano i corsisti. Lo stato del ripasso sta in StatoLavoro (versione «studio-sap»).
"""
import json
import os

from flask import Blueprint, abort, current_app, jsonify, render_template, request

from ...accesso import csrf_valido, utente_corrente
from ...db import StatoLavoro, adesso, db

bp = Blueprint("studio", __name__, template_folder="templates", static_folder="static", static_url_path="/studio/static")
VERSIONE = "studio-sap"


def _proprietario():
    """Solo il docente titolare (l'utente delle variabili DOCENTE_USERNAME, di solito «maurizio»)."""
    u = utente_corrente()
    titolare = current_app.config.get("DOCENTE_TITOLARE") or os.environ.get("DOCENTE_USERNAME", "maurizio").strip().lower()
    if u is None or not u.docente or u.username.lower() != titolare:
        abort(403)
    return u


@bp.route("/studio/")
def pagina():
    _proprietario()
    return render_template("studio/studio.html")


@bp.route("/api/studio/stato", methods=["GET", "POST"])   # sotto /api/: il CSRF si controlla qui, dall'intestazione X-CSRF
def stato():
    u = _proprietario()
    riga = StatoLavoro.query.filter_by(utente_id=u.id, versione=VERSIONE).first()
    if request.method == "GET":
        return jsonify(dati=json.loads(riga.dati) if riga else None, rev=riga.rev if riga else 0)
    try:
        corpo = json.loads(request.get_data(as_text=True) or "{}")
    except ValueError:
        return jsonify(errore="JSON non valido"), 400
    if not csrf_valido(request.headers.get("X-CSRF") or corpo.get("csrf")):
        return jsonify(errore="sessione scaduta: ricarica la pagina"), 403
    dati = corpo.get("dati")
    if not isinstance(dati, dict):
        return jsonify(errore="dati mancanti"), 400
    testo = json.dumps(dati, ensure_ascii=False)
    if len(testo) > 2_000_000:
        return jsonify(errore="stato troppo grande"), 413
    if riga is None:
        riga = StatoLavoro(utente_id=u.id, versione=VERSIONE, dati=testo, rev=1, aggiornato=adesso())
        db.session.add(riga)
    else:
        riga.dati, riga.rev, riga.aggiornato = testo, riga.rev + 1, adesso()
    db.session.commit()
    return jsonify(ok=True, rev=riga.rev)
