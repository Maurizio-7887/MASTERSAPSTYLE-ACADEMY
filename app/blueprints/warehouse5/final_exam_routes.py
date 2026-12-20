"""Rotte dell'esame pratico finale e del piano di continuità di Gennaio V2.

- Il docente vede sempre: briefing, verbali di tutte le allieve, anteprima
  del piano di continuità sui dati reali.
- L'allieva può iniziare l'esame SOLO quando il docente abilita Gennaio V2
  (variabile MASTER_WAREHOUSE_JAN_V2_ENABLE=1 su Railway). Fino ad allora la
  pagina mostra il briefing e basta.
- Nessuna rotta scrive sullo stato ERP: l'esame fotografa e confronta.
"""
import json
import os

from flask import abort, jsonify, render_template, request

from ...accesso import csrf_token, csrf_valido
from ...db import StatoLavoro, Utente, W5EsamePratico, W5EsameRisposta, W5GennaioBase, adesso, db
from ...pagine import VERSIONI
from . import bp, _autorizzato
from .continuity_audit import piano_continuita, profilo_gennaio
from . import final_exam_v2 as v2
from .january_v2_step_routes import _assegnata
from .final_exam import EVENTI, PESI, NOMI, SOGLIA, GIORNATA, valuta_esame
from .january_v2_activation import FLAG
from .january_v2_validators import PASSI, passo, stato_gennaio

MAX_AIUTI_PER_PASSO = 3


def _erp(user_id):
    row = StatoLavoro.query.filter_by(utente_id=user_id, versione="erp-ft").first()
    if row is None:
        return None
    try:
        d = json.loads(row.dati)
        return d if isinstance(d, dict) else None
    except (TypeError, ValueError):
        return None


def _abilitato():
    return os.environ.get(FLAG) == "1"


def _minuti(e):
    fine = e.consegnato or adesso()
    return int((fine - e.iniziato).total_seconds() // 60)


def _foto(e):
    return json.loads(e.base) if e else {}


def _nuovo(foto):
    return foto.get("versione") == v2.VERSIONE


def _risposte(e):
    rows = W5EsameRisposta.query.filter_by(esame_id=e.id, tipo="risposta").order_by(W5EsameRisposta.id).all()
    return {r.evento: json.loads(r.dati) for r in rows}


def _livelli(e):
    rows = W5EsameRisposta.query.filter_by(esame_id=e.id, tipo="aiuto").order_by(W5EsameRisposta.id).all()
    return {r.evento: json.loads(r.dati)["livello"] for r in rows}


def _valuta(e, nome):
    foto = _foto(e)
    erp = _erp(e.utente_id) or {}
    if _nuovo(foto):
        return v2.valuta(foto, erp, _risposte(e), e.aiuti, e.aiuti_soluzione, nome, _minuti(e))
    return valuta_esame(foto, erp, e.aiuti, e.aiuti_soluzione, nome, _minuti(e))


@bp.route("/<versione>/magazzino-5-0/esame")
def esame_pagina(versione):
    if versione not in VERSIONI:
        abort(404)
    u = _autorizzato()
    verbali = []
    if u.docente:
        for e, a in (db.session.query(W5EsamePratico, Utente).join(Utente, Utente.id == W5EsamePratico.utente_id)
                     .order_by(W5EsamePratico.iniziato.desc()).all()):
            try:
                v = json.loads(e.esito) if e.esito else (_valuta(e, a.nome) if _nuovo(_foto(e)) else None)
            except ValueError:
                v = None
            verbali.append({"id": a.id, "nome": a.nome, "username": a.username,
                            "iniziato": e.iniziato, "consegnato": e.consegnato,
                            "minuti": _minuti(e), "aiuti": e.aiuti, "soluzioni": e.aiuti_soluzione, "versione": "29/01 v2" if _nuovo(_foto(e)) else "Precedente", "verbale": v})
    mio = None if u.docente else W5EsamePratico.query.filter_by(utente_id=u.id).first()
    mio_verbale = json.loads(mio.esito) if mio and mio.esito else None
    foto = _foto(mio)
    nuovo = not mio or _nuovo(foto)
    # Dopo la consegna non deriva altri numeri dal gestionale in evoluzione.
    eventi = v2.briefing(foto, _erp(u.id)) if mio and nuovo and not mio.consegnato else (v2.briefing() if nuovo else EVENTI)
    return render_template("warehouse5/esame.html", versione=versione, docente=bool(u.docente),
                           eventi=eventi, nuovo=nuovo, risposte=_risposte(mio) if mio and _nuovo(foto) and not mio.consegnato else {},
                           livelli=_livelli(mio) if mio and _nuovo(foto) and not mio.consegnato else {}, pesi=PESI, nomi=NOMI, soglia=SOGLIA, giornata=GIORNATA,
                           titoli={p.id: p.titolo for p in PASSI},
                           abilitato=_abilitato(), verbali=verbali, mio=mio, mio_verbale=mio_verbale,
                           csrf=csrf_token())


@bp.post("/api/warehouse5/esame/inizia")
def esame_inizia():
    u = _autorizzato()
    if u.docente:
        return jsonify(error="L'esame si svolge con un utente allievo"), 403
    if not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="CSRF non valido"), 403
    if not _abilitato():
        return jsonify(error="L'esame pratico non è ancora aperto dal docente"), 409
    if W5EsamePratico.query.filter_by(utente_id=u.id).first():
        return jsonify(error="Esame già iniziato: puoi solo continuarlo e consegnarlo"), 409
    erp = _erp(u.id)
    if erp is None or not (erp.get("wm") or {}).get("attivo"):
        return jsonify(error="Serve il gestionale con il magazzino WMS attivo"), 409
    gennaio = db.session.get(W5GennaioBase, u.id)
    if not gennaio or not _assegnata(u.id):
        return jsonify(error="Completa prima Gennaio V2 assegnato dal docente."), 409
    try:
        apertura = json.loads(gennaio.base)
        stato = stato_gennaio(apertura, erp)  # prerequisito, mai prova d'esame
        profilo = profilo_gennaio(apertura)
        foto = v2.fotografia(erp, profilo)
        if not foto["parametri"]["proposta"]:
            return jsonify(error="Il ferro non è sotto la scorta minima: l'esame del 29/01 parte dal riordino. "
                                 "Controlla con il docente la chiusura di Gennaio (inventario del 27/01)."), 409
        p = foto["parametri"]
        g = erp.get("giacenze", {})
        motivi = []
        if stato["superati"] != stato["totale"]:
            motivi.append(f"in Gennaio V2 risultano {stato['superati']} passi verificati su {stato['totale']}")
        if p["conta"] != g.get("FERRO") or p["proposta"] != p["max"] - p["conta"]:
            motivi.append("il ferro ha merce bloccata, fuori sede o ordini aperti: il riordino non sarebbe pulito")
        if not p["prezzo"] or not p["piano"]:
            motivi.append("manca l'ordine di Gennaio alle Acciaierie Umbre o il piano qualità del ferro")
        if not p["beta"]:
            motivi.append("manca il richiamo aperto con il riscontro di Beta")
        if p["stock_sigma"] != 0 or any(g.get(m) != 0 for m in ("TR-ALTA", "TR-PED")):
            motivi.append("a magazzino restano transenne finite che dovevano essere spedite")
        if any(r.get("data", "") >= v2.D for path in (("ordini",), ("acquisti",), ("produzione",),
               ("consegne",), ("qm", "lotti"), ("wm", "sicurezza", "checklist"),
               ("wm", "sicurezza", "handover"), ("sped", "colli")) for r in v2.lista(erp, *path)):
            motivi.append("ci sono già documenti con data 29/01: la giornata d'esame deve partire vuota")
        if any(t.get("stato") not in ("confermato", "annullato") for t in erp["wm"].get("compiti", [])):
            motivi.append("ci sono missioni RF ancora aperte")
        if motivi:
            return jsonify(error="L'esame non può partire perché " + "; ".join(motivi) +
                           ". Avvisa il docente: lo vede anche nel pannello di Gennaio V2.", motivi=motivi), 409
    except (ValueError, KeyError, TypeError):
        return jsonify(error="Fotografia di Gennaio non compatibile. Avvisa il docente."), 409
    db.session.add(W5EsamePratico(utente_id=u.id, base=json.dumps(foto, ensure_ascii=False)))
    db.session.commit()
    return jsonify(ok=True, versione=v2.VERSIONE, eventi=v2.briefing(foto, erp))


@bp.post("/api/warehouse5/esame/aiuto")
def esame_aiuto():
    """Gli aiuti passano dal server: così il conteggio per l'autonomia è affidabile."""
    u = _autorizzato()
    if not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="CSRF non valido"), 403
    e = W5EsamePratico.query.filter_by(utente_id=u.id).first()
    if e is None or e.consegnato:
        return jsonify(error="Nessun esame in corso"), 409
    dati = request.get_json(silent=True) or {}
    foto = _foto(e)
    if _nuovo(foto):
        evento = str(dati.get("passo", ""))
        trovato = next((x for x in v2.briefing(foto, _erp(u.id)) if x["id"] == evento), None)
        if not trovato:
            return jsonify(error="Evento sconosciuto"), 400
        livello = _livelli(e).get(evento, 0) + 1
        if livello > 3:
            return jsonify(error="Hai già ricevuto tutti gli aiuti per questo evento"), 409
        db.session.add(W5EsameRisposta(esame_id=e.id, evento=evento, tipo="aiuto",
                                       dati=json.dumps({"livello": livello})))
        e.aiuti += 1
        if livello == 3:
            e.aiuti_soluzione += 1
        db.session.commit()
        return jsonify(passo=evento, livello=livello, aiuto=trovato["aiuti"][livello-1])
    p = passo(str(dati.get("passo", "")))
    if p is None:
        return jsonify(error="Passo sconosciuto"), 400
    try:
        livello = max(1, min(MAX_AIUTI_PER_PASSO, int(dati.get("livello", 1))))
    except (TypeError, ValueError):
        livello = 1
    e.aiuti += 1
    if livello == 3:
        e.aiuti_soluzione += 1
    db.session.commit()
    return jsonify(passo=p.id, livello=livello, aiuto=p.aiuti()[livello - 1])


@bp.post("/api/warehouse5/esame/risposta")
def esame_risposta():
    u = _autorizzato()
    if u.docente or not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="Accesso non autorizzato"), 403
    e = W5EsamePratico.query.filter_by(utente_id=u.id).first()
    if not e or e.consegnato or not _nuovo(_foto(e)):
        return jsonify(error="Nessun nuovo esame in corso"), 409
    dati = request.get_json(silent=True)
    if not isinstance(dati, dict):
        return jsonify(error="Risposta non valida"), 400
    evento = dati.get("evento")
    try:
        if evento == "riordino":
            q = int(dati.get("quantita"))
            if not 0 <= q <= 1000000 or dati.get("motivo") not in ("massimo", "ai", "minimo"):
                raise ValueError()
            risposta = {"quantita": q, "motivo": dati["motivo"]}
        elif evento in ("credito", "collo"):
            riferimento = ("ordine",) if evento == "credito" else ("sscc", "letto")
            if dati.get("decisione") not in ("ferma", "procedi"):
                raise ValueError()
            risposta = {"decisione": dati["decisione"]}
            for k in riferimento:
                val = dati.get(k, "")
                if not isinstance(val, str) or not val.isdigit() or len(val) > 40:
                    raise ValueError()
                risposta[k] = val
        else:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify(error="Compila tutti i campi della decisione"), 400
    db.session.add(W5EsameRisposta(esame_id=e.id, evento=evento, tipo="risposta",
                                   dati=json.dumps(risposta, ensure_ascii=False)))
    db.session.commit()
    return jsonify(ok=True, messaggio="Decisione registrata nel verbale dell'esame.")


@bp.post("/api/warehouse5/esame/consegna")
def esame_consegna():
    u = _autorizzato()
    if not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="CSRF non valido"), 403
    e = W5EsamePratico.query.filter_by(utente_id=u.id).first()
    if e is None:
        return jsonify(error="Esame non iniziato"), 409
    if e.consegnato:
        return jsonify(error="Esame già consegnato", verbale=json.loads(e.esito or "{}")), 409
    try:
        base = json.loads(e.base)
    except ValueError:
        return jsonify(error="Fotografia iniziale non leggibile: avvisa il docente"), 500
    e.consegnato = adesso()
    verbale = _valuta(e, u.nome)
    e.esito = json.dumps(verbale, ensure_ascii=False)
    db.session.commit()
    return jsonify(ok=True, verbale=verbale)


@bp.get("/api/warehouse5/esame/<int:uid>")
def esame_verbale(uid):
    """Il docente ricalcola in diretta il verbale di un'allieva (anche prima della consegna)."""
    u = _autorizzato()
    if not u.docente:
        abort(403)
    e = W5EsamePratico.query.filter_by(utente_id=uid).first()
    if e is None:
        return jsonify(error="Esame non iniziato"), 404
    a = db.session.get(Utente, uid)
    if e.consegnato and e.esito:
        return jsonify(json.loads(e.esito))
    return jsonify(_valuta(e, a.nome if a else ""))


@bp.get("/api/warehouse5/january-v2/piano/<int:uid>")
def january_v2_piano(uid):
    """Docente: il Gennaio V2 di questa allieva è fattibile partendo dai suoi saldi reali?"""
    u = _autorizzato()
    if not u.docente:
        abort(403)
    erp = _erp(uid)
    if erp is None:
        return jsonify(error="Nessun gestionale salvato per questa allieva"), 404
    return jsonify(piano_continuita(erp))
