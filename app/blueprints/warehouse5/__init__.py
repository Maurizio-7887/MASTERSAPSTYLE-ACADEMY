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


def _versione_sim(nome):
    return ("w5sim-" + nome)[:20]


def _salvataggio_online(html, u, nome):
    """Il lavoro del simulatore libero si salva sul server, per utente: niente memoria del browser, niente file."""
    import json
    from ...db import StatoLavoro
    row = StatoLavoro.query.filter_by(utente_id=u.id, versione=_versione_sim(nome)).first()
    salvato = row.dati if row is not None else "null"
    try:
        json.loads(salvato)
    except (TypeError, ValueError):
        salvato = "null"
    cfg = json.dumps({"url": url_for("warehouse5.simulatore_salva", nome=nome), "csrf": accesso.csrf_token()})
    # «</» non può chiudere lo script: il JSON salvato è scritto dall'allievo
    dati = salvato.replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    script = ("<script>window.__W5_SALVATO__=" + dati + ";window.__W5_SALVA__=" + cfg + ";</script>")
    html = html.replace("<script>", script + "<script>", 1)
    html = html.replace("function carica(){return null;}", _CARICA, 1)
    html = html.replace("function salva(sil){lastSave=Date.now();}", _SALVA, 1)
    return html


# carica(): prima il server; se il server è vuoto, una sola volta il lavoro rimasto nel browser (prima del 20/12/2026),
# che da quel momento passa al server e sparisce dal browser.
_CARICA = ("function carica(){var ok=function(j){return j&&j.v===VERSIONE&&SCEN[j.scen]?j:null;};"
           "var j=ok(window.__W5_SALVATO__);if(j)return j;"
           "try{var v=localStorage.getItem(KEY);if(v){j=ok(JSON.parse(v));localStorage.removeItem(KEY);"
           "if(j){window.__W5_RECUPERATO__=true;return j;}}}catch(e){}return null;}")
_SALVA = ("function salva(sil){lastSave=Date.now();var c=window.__W5_SALVA__;if(!c||!S)return;"
          "clearTimeout(window.__W5_T__);var invia=function(){try{fetch(c.url,{method:'POST',keepalive:true,"
          "credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF':c.csrf},body:JSON.stringify(S)})"
          ".then(function(r){if(!sil&&typeof toast==='function')toast(r.ok?'Lavoro salvato online.':'Salvataggio non riuscito: controlla la connessione e riprova.',r.ok);})"
          ".catch(function(){if(!sil&&typeof toast==='function')toast('Salvataggio non riuscito: controlla la connessione e riprova.',false);});}catch(e){}};"
          "if(sil)window.__W5_T__=setTimeout(invia,1500);else invia();}"
          "window.addEventListener('pagehide',function(){if(window.__W5_SALVA__&&typeof S!=='undefined'&&S)salva(false);});"
          "setInterval(function(){if(typeof S!=='undefined'&&S)salva(true);},30000);"
          "setTimeout(function(){if(window.__W5_RECUPERATO__)salva(true);},500);")


@bp.post("/api/warehouse5/simulatore/<nome>/stato")
def simulatore_salva(nome):
    import json
    from flask import jsonify
    from ...db import StatoLavoro, db
    if nome not in SIMULATORI:
        abort(404)
    u = _autorizzato()
    if not accesso.csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="La sessione è scaduta: ricarica la pagina."), 403
    raw = request.get_data(cache=False, as_text=True) or ""
    if len(raw) > 2_000_000:
        return jsonify(error="Lavoro troppo grande da salvare."), 413
    try:
        dati = json.loads(raw)
    except ValueError:
        return jsonify(error="Dati non validi."), 400
    if not isinstance(dati, dict):
        return jsonify(error="Dati non validi."), 400
    row = StatoLavoro.query.filter_by(utente_id=u.id, versione=_versione_sim(nome)).first()
    testo = json.dumps(dati, ensure_ascii=False)
    if row is None:
        db.session.add(StatoLavoro(utente_id=u.id, versione=_versione_sim(nome), dati=testo))
    else:
        row.dati, row.rev = testo, (row.rev or 0) + 1
    db.session.commit()
    return jsonify(ok=True)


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
    # KEY con il suffisso account serve solo a RECUPERARE una volta il lavoro fatto prima del 20/12/2026, quando
    # i simulatori salvavano nel browser: da allora il lavoro si salva solo sul server (StatoLavoro «w5sim-<nome>»).
    utente = "".join(ch for ch in str(getattr(u, "username", "")) if ch.isalnum() or ch in "._-")[:60]
    html = html.replace(f"KEY='{s['chiave']}'", f"KEY='{s['chiave']}_{utente}'", 1)
    html = _salvataggio_online(html, u, nome)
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
