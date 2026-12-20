"""Simulatori didattici e consulenti read-only per Gennaio V2.

Solo la tabella delle consulenze registra gli esiti; i motori ERP non vengono modificati.
"""
from pathlib import Path

from flask import Blueprint, abort, render_template, url_for, make_response, request

from ... import accesso
from ...pagine import VERSIONI

bp = Blueprint("warehouse5", __name__, template_folder="templates")
CARTELLA = Path(__file__).resolve().parent / "simulatori"
CORSI_MAGAZZINO = accesso.CORSI_MAGAZZINO
SIMULATORI = {
    "drone": {"file": "master_drone_wms.html", "chiave": "MASTER_DRONE_WMS_v1", "icona": "🛸",
              "titolo": "MASTER DRONE WMS — Inventario con droni indoor", "ore": 6,
              "descrizione": "Pianifichi la missione, fai i controlli prima del volo, sorvegli il drone che legge le etichette, gestisci operatori, ostacoli e perdita di segnale, poi confronti quello che c'è sullo scaffale con il gestionale e fai approvare le differenze."},
    "robot": {"file": "master_robot_wms.html", "chiave": "MASTER_ROBOT_WMS_v1", "icona": "🤖",
              "titolo": "MASTER ROBOT WMS — Flotta AMR e AGV", "ore": 5,
              "descrizione": "Assegni le missioni di trasporto al robot giusto (peso, altezza, percorso), gestisci batterie e ricariche, persone in corsia, congestioni, ostacoli, un guasto con robot di riserva e un'urgenza di linea ferma."},
    "picking": {"file": "master_smart_picking.html", "chiave": "MASTER_SMART_PICKING_v1", "icona": "💡",
                "titolo": "MASTER SMART PICKING — Pick-to-Light, Put-to-Light, Voice", "ore": 4,
                "descrizione": "Prelevi un ordine seguendo le luci, smisti la merce di 4 clienti sulla parete put-to-light, prelevi con la voce in cuffia e la cifra di controllo; gestisci mancanze e merce danneggiata e confronti le tecnologie."},    "vision": {"file": "master_vision_control.html", "chiave": "MASTER_VISION_CONTROL_v1", "icona": "📷",
               "titolo": "MASTER VISION CONTROL — Controllo automatico dei colli", "ore": 4,
               "descrizione": "Alla linea di controllo prima del carico verifichi codice SSCC, peso, dimensioni e foto di ogni collo; chiedi il controllo umano quando la telecamera è incerta, registri le non conformità e fai partire DDT che corrispondono ai colli caricati."},
    "yard": {"file": "master_yard_management.html", "chiave": "MASTER_YARD_MANAGEMENT_v1", "icona": "🚛",
             "titolo": "MASTER YARD MANAGEMENT — Piazzale, baie e camion", "ore": 4,
             "descrizione": "Prenoti le baie in agenda, registri gli arrivi e controlli i documenti al gate, chiami i camion in baia, gestisci ritardi, corrieri non prenotati e documenti mancanti, accetti con riserva e misuri permanenze e saturazione delle baie."},
    "asrs": {"file": "master_asrs.html", "chiave": "MASTER_ASRS_v1", "icona": "🏗",
             "titolo": "MASTER AS/RS — Magazzino automatico a traslo", "ore": 4,
             "descrizione": "Controlli la sagoma dei pallet in ingresso (altezza, sbordo, peso, etichetta SSCC, quantità confermata), scegli la cella secondo altezza, portata, classe ABC e rischio guasto, prelevi in FIFO e gestisci in sicurezza il guasto di un traslo con la procedura LOTO."},
}


def _autorizzato():
    u = accesso.utente_corrente()
    if u is None:
        abort(403)
    corsi = accesso.corsi_assegnati(u)
    if corsi is not None and not (corsi & CORSI_MAGAZZINO):
        abort(403, "Corso non autorizzato dal docente.")
    return u


@bp.route("/<versione>/magazzino-5-0")
def indice(versione):
    if versione not in VERSIONI:
        abort(404)
    _autorizzato()
    u = _autorizzato()
    return render_template("warehouse5/indice.html", versione=versione, simulatori=SIMULATORI,
                           preview_teacher=bool(u.docente))


@bp.route("/<versione>/magazzino-5-0/<nome>")
def simulatore(versione, nome):
    if versione not in VERSIONI or nome not in SIMULATORI:
        abort(404)
    u = _autorizzato()
    s = SIMULATORI[nome]
    if request.args.get("contesto") == "1":
        from ...accesso import csrf_token
        from .january_v2_step_routes import _assegnata
        if not u.docente and not _assegnata(u.id):
            abort(403, "Il percorso Gennaio V2 non è assegnato.")
        r = make_response(render_template("warehouse5/consulente.html", simulatore=s,
            cfg={"nome": nome, "csrf": csrf_token()},
            torna=url_for("warehouse5.indice", versione=versione)))
        r.headers["Cache-Control"] = "no-store"
        return r
    html = (CARTELLA / s["file"]).read_text(encoding="utf-8")
    # Compatibilità dei vecchi test: KEY mantiene il suffisso account, ma
    # salva()/carica() nei sei HTML non usano più alcuna memoria locale.
    utente = "".join(ch for ch in str(getattr(u, "username", "")) if ch.isalnum() or ch in "._-")[:60]
    html = html.replace(f"KEY='{s['chiave']}'", f"KEY='{s['chiave']}_{utente}'", 1)
    torna = url_for("warehouse5.indice", versione=versione)
    studio = url_for("warehouse5.studio", versione=versione, nome=nome)
    html = html.replace('<div class="info">', f'<div class="info"><a href="{torna}" style="color:#ffd277;font-weight:700">← Magazzino 5.0</a>'
                        f'<a href="{studio}" target="_blank" rel="noopener" style="color:#ffd277;font-weight:700">📖 Testo da studiare</a>', 1)
    r = make_response(html)
    r.headers["Content-Type"] = "text/html; charset=utf-8"
    r.headers["Cache-Control"] = "no-store"
    return r


@bp.route("/<versione>/magazzino-5-0/<nome>/studio")
def studio(versione, nome):
    """Testo da studiare prima del simulatore: come funziona la tecnologia, con esempi e verifica."""
    if versione not in VERSIONI or nome not in SIMULATORI:
        abort(404)
    _autorizzato()
    return render_template(f"warehouse5/studio_{nome}.html", versione=versione, nome=nome, s=SIMULATORI[nome])


# Modulo sperimentale indipendente: rotte nuove, nessuna modifica al WMS ERP.
from . import decision_lab_routes  # noqa: E402,F401

# Read-only eligibility for the future January V2: activation stays hard-locked.
from . import january_v2_activation  # noqa: E402,F401

# Esame pratico finale e piano di continuità (l'esame resta chiuso alle allieve finché V2 è disattivato).
from . import final_exam_routes  # noqa: E402,F401

# Validazione dei 44 passi sul server, soltanto dopo assegnazione V2.
from . import january_v2_step_routes  # noqa: E402,F401

# Pannello docente V2 e riapertura delle prove, separato dal progresso storico.
from . import january_v2_teacher  # noqa: E402,F401

# Lettura dei contesti reali e registrazione isolata delle consulenze.
from . import consulente_routes  # noqa: E402,F401
