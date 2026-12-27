"""Blueprint «Guida» — la finestra «Esercizio passo passo» sopra il simulatore.

- static/esercizi/<esercizio>.js  i passi dell'esercizio (testo della guida PDF + controllo automatico)
- static/pannello.js / .css       la finestra, uguale su tutte le pagine
- templates/guida/_pannello.html  da includere in fondo alle pagine del simulatore e del launchpad
"""
from flask import Blueprint, url_for, request, session, jsonify

from ...accesso import utente_corrente, csrf_valido, csrf_token, corsi_assegnati, guida_autorizzata, CORSI_GUIDE
from ...pagine import LABORATORI, tutte_le_pagine
from ...db import AvanzamentoGuida, EventoGuida, StatoLavoro, adesso, db

bp = Blueprint("guida", __name__, template_folder="templates", static_folder="static", static_url_path="/static/guida")

# esercizio guidato disponibile per ogni versione del simulatore
ESERCIZIO_PER_VERSIONE = {"vuoto": "guidato-dic-2026", "completo": "guidato-dic-2026"}   # nella completa dopo il preset «Azienda nuova»



def _avanzamento(utente, esercizio, versione):
    if not utente or not esercizio:
        return None
    return AvanzamentoGuida.query.filter_by(
        utente_id=utente.id, esercizio=esercizio, versione=versione).first()


@bp.route("/api/guida/progresso/<esercizio>", methods=["POST"])
def registra_progresso(esercizio):
    """Save the actual step cursor immediately, independently of simulator state.

    Step check marks are client observations, not official accounting validation.
    Teacher annotations are never accepted from a student request.
    """
    u = utente_corrente()
    if not u or u.docente or len(esercizio) > 80:
        return jsonify(errore="non autorizzato"), 403
    if not guida_autorizzata(u, esercizio):
        return jsonify(errore="esercizio non autorizzato"), 403
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return jsonify(errore="payload non valido"), 400
    if not csrf_valido(request.headers.get("X-CSRF") or payload.get("csrf")):
        return jsonify(errore="token non valido"), 403
    versione = "lab-var" if esercizio == "varianti-amministrazione" else str(payload.get("versione") or "erp-ft")[:25]
    try:
        pos = int(payload["posizione"])
        totale = int(payload["totale"])
    except (KeyError, ValueError, TypeError):
        return jsonify(errore="posizione non valida"), 400
    if totale < 1 or totale > 1200 or not 0 <= pos < totale:
        return jsonify(errore="posizione fuori intervallo"), 400
    dati = payload.get("passi")
    if not isinstance(dati, list) or len(dati) != totale:
        return jsonify(errore="lista passi non valida"), 400
    if esercizio == "magazziniere-5-v2":
        from ..warehouse5.january_v2_validators import PASSI as W5_PASSI
        from ...db import W5GennaioBase
        # Deriva l'identità dal dizionario di 44 passi esistenti sul SERVER,
        # non dall'ID inviato dal browser. Niente spunte falsificate.
        if totale != 126:
            return jsonify(errore="Il percorso Gennaio V2 deve avere 126 passi"), 400
        v2_attesi = {p.id: p for p in W5_PASSI}
        v2_titoli = {p.titolo for p in W5_PASSI}
        v2_ricevuti = []
        for s in dati:
            pid = str(s.get("id") or "")
            title = str(s.get("titolo") or "")
            if pid in v2_attesi:
                if title != v2_attesi[pid].titolo:
                    return jsonify(errore="Il titolo della prova non coincide col percorso"), 400
                v2_ricevuti.append(pid)
            elif title in v2_titoli or pid.startswith("w5v2-") and pid not in (
                    "w5v2-continuita-dicembre", "w5v2-wms-invariato"):
                return jsonify(errore="Identità del passo Gennaio V2 non valida"), 400
        if set(v2_ricevuti) != set(v2_attesi) or len(v2_ricevuti) != 44:
            return jsonify(errore="Il percorso dei 44 passi non è completo"), 400
        baseline_v2 = db.session.get(W5GennaioBase, u.id)
        now_v2 = StatoLavoro.query.filter_by(utente_id=u.id, versione="erp-ft").first()
        if baseline_v2 is None or now_v2 is None:
            return jsonify(errore="Fotografia Gennaio o stato ERP assenti"), 409
        import json
        try:
            before_v2 = json.loads(baseline_v2.base)
            after_v2 = json.loads(now_v2.dati)
            from ..warehouse5.continuity_audit import piano_continuita
            bridge_ok = bool(piano_continuita(before_v2).get("fattibile")
                             and (before_v2.get("wm") or {}).get("attivo"))
        except (ValueError, TypeError, KeyError):
            return jsonify(errore="Raccordo Dicembre non verificabile"), 409
    row = _avanzamento(u, esercizio, versione)
    approvati = (row.osservazioni or {}) if row else {}
    cleaned = {}
    for i, step in enumerate(dati):
        if not isinstance(step, dict):
            return jsonify(errore="passo non valido"), 400
        status = step.get("stato") or ""
        if status not in ("", "auto", "mano", "docente"):
            return jsonify(errore="esito non valido"), 400
        if status == "docente" and (approvati.get(str(i)) or {}).get("giudizio") != "ok":
            return jsonify(errore="verifica docente non presente"), 403
        # Il browser non può attribuire la spunta operativa del Gennaio V2:
        # la prova del passo deve essere valida sullo stato ERP salvato.
        if esercizio == "magazziniere-5-v2":
            step_id = str(step.get("id") or "")
            if step_id in ("w5v2-continuita-dicembre", "w5v2-wms-invariato"):
                if status in ("auto", "mano", "docente") and not bridge_ok:
                    return jsonify(errore="Non è ancora verificata la continuità con Dicembre"), 409
            elif step_id in v2_attesi and status in ("auto", "mano", "docente"):
                from ..warehouse5.january_v2_step_routes import _riferimento_passo
                p = v2_attesi[step_id]
                try:
                    before = _riferimento_passo(u.id, p.id, before_v2)
                    if not set(p.prova(after_v2)) - set(p.prova(before)):
                        return jsonify(errore="Il passo non è ancora verificato sul server."), 409
                except (ValueError, TypeError, KeyError):
                    return jsonify(errore="Controllo ERP non leggibile."), 409
        cleaned[str(i)] = {
            "titolo": str(step.get("titolo") or "")[:220],
            "gruppo": str(step.get("gruppo") or "")[:90],
            "stato": status
        }
    prima = row.posizione if row else None
    vecchi = (row.passi or {}) if row else {}
    per_titolo = {v.get("titolo"): v.get("stato", "") for v in vecchi.values() if isinstance(v, dict)}
    variazioni = [{"titolo": v["titolo"], "prima": per_titolo.get(v["titolo"], ""), "dopo": v["stato"]}
                  for v in cleaned.values() if per_titolo.get(v["titolo"], "") != v["stato"]]
    if prima != pos or variazioni:
        db.session.add(EventoGuida(utente_id=u.id, esercizio=esercizio, versione=versione,
                                  posizione_prima=prima, posizione_dopo=pos, variazioni=variazioni))
    if row is None:
        row = AvanzamentoGuida(utente_id=u.id, esercizio=esercizio, versione=versione)
        db.session.add(row)
    # L'identità del passo è il suo titolo, non il numero progressivo:
    # i nuovi punti CPM/WMS possono spostare la riapertura da 65 a oltre 100.
    row.posizione = pos
    row.posizione_massima = max(row.posizione_massima or 0, pos)
    row.totale = totale
    row.passi = cleaned
    row.aggiornato = adesso()
    db.session.commit()
    return jsonify(ok=True, posizione=row.posizione, massimo=row.posizione_massima)


# Corsi di magazzino: dal 12/11/2026 Firenze 30 ore usa «Dicembre in magazzino · essenziale» e Pistoia 80 ore
# «Dicembre in magazzino» completo. Chi aveva già avviato il vecchio percorso logistico di gennaio continua con
# la sua guida; viceversa un link vecchio su un'azienda di Dicembre apre la guida nuova. Nessun dato cambia.
GUIDA_CORSO_MAGAZZINO = {"dicembre-magazzino": "magazziniere-5", "dicembre-magazzino-30": "firenze-30"}


def guida_secondo_lavoro(esercizio, utente):
    if utente is None or utente.docente or esercizio not in set(GUIDA_CORSO_MAGAZZINO) | set(GUIDA_CORSO_MAGAZZINO.values()):
        return esercizio
    s = StatoLavoro.query.filter_by(utente_id=utente.id, versione="erp-ft").first()
    if s is None:
        return esercizio
    try:
        import json
        dati = json.loads(s.dati) if isinstance(s.dati, str) else (s.dati or {})
    except (ValueError, TypeError):
        return esercizio
    if esercizio in GUIDA_CORSO_MAGAZZINO and dati.get("percorso") == "logistica":
        return GUIDA_CORSO_MAGAZZINO[esercizio]
    if esercizio in GUIDA_CORSO_MAGAZZINO.values() and dati.get("corsoMagazzino") == "dicembre-magazzino":
        return {v: k for k, v in GUIDA_CORSO_MAGAZZINO.items()}[esercizio]
    return esercizio


def _profilo_gennaio_v2(u):
    """Numeri personali di Gennaio V2 dalla fotografia di inizio mese dell'allieva
    (per il docente in anteprima: dal suo gestionale). None = la guida usa i valori di riferimento."""
    import json
    from ...db import W5GennaioBase
    from ..warehouse5.continuity_audit import profilo_gennaio
    if u is None:
        return None
    base = db.session.get(W5GennaioBase, u.id)
    dati = base.base if base is not None else None
    if dati is None:
        st = StatoLavoro.query.filter_by(utente_id=u.id, versione="erp-ft").first()
        dati = st.dati if st is not None else None
    try:
        raw = json.loads(dati) if dati else None
    except (TypeError, ValueError):
        return None
    if not isinstance(raw, dict) or not (raw.get("wm") or {}).get("quant"):
        return None
    return profilo_gennaio(raw)


@bp.app_template_global()
def config_guida(versione, esercizio=None, chiave=None):
    esercizio = esercizio or ESERCIZIO_PER_VERSIONE.get(versione)
    if esercizio == "s4-integrato":
        scelte = {"ragioneria-wms", "dicembre-wms", "dicembre-magazzino", "dicembre-magazzino-30", "coo-operativo", "coo-standard", "s4-integrato", "completo-formas", "magazziniere-5", "magazziniere-5-v2", "firenze-30", "executive-assistant", "pianificazione-forecast", "mrp-pianificazione", "ewm-flusso", "qualita-manutenzione-progetti"}
        scelta = request.args.get("esercizio_guida")
        if scelta == "magazziniere-5-v2" and not guida_autorizzata(utente_corrente(), "magazziniere-5-v2"):
            scelta = None  # V2 riservato ai docenti oppure a un'allieva con assegnazione persistente
        if scelta in scelte:
            session["guida_integrata"] = scelta
        esercizio = session.get("guida_integrata", "dicembre-wms")   # uso libero: l’esercizio di dicembre 2026 con riapertura
        if esercizio == "magazziniere-5-v2" and not guida_autorizzata(utente_corrente(), "magazziniere-5-v2"):
            esercizio = "dicembre-wms"  # il cookie condiviso non sblocca il Gennaio V2
        if esercizio not in scelte:
            esercizio = "dicembre-wms"
        corsi = corsi_assegnati(utente_corrente())
        if corsi is not None and not guida_autorizzata(utente_corrente(), esercizio):
            preferite = ["coo-operativo", "coo-standard", "dicembre-magazzino-30", "dicembre-magazzino", "dicembre-wms", "pianificazione-forecast"]
            esercizio = next((e for e in preferite if guida_autorizzata(utente_corrente(), e)), None)
            if esercizio:
                session["guida_integrata"] = esercizio
    if esercizio == "magazziniere-5-v2" and not guida_autorizzata(utente_corrente(), "magazziniere-5-v2"):
        return None  # assegnazione V2 obbligatoria sul database
    if not esercizio or utente_corrente() is None or not guida_autorizzata(utente_corrente(), esercizio):
        return None
    esercizio = guida_secondo_lavoro(esercizio, utente_corrente())
    url = {f"{a['blueprint']}.{p['endpoint']}": url_for(f"{a['blueprint']}.{p['endpoint']}", versione=versione) for a, p in tutte_le_pagine()}
    for bp_lab, lab in LABORATORI.items():
        for p in lab["pagine"]:
            url[f"{bp_lab}.{p['endpoint']}"] = url_for(f"{bp_lab}.{p['endpoint']}", versione=versione)
    url["allievo.consegna"] = url_for("allievo.consegna")
    progresso = _avanzamento(utente_corrente(), esercizio, "lab-var" if esercizio == "varianti-amministrazione" else "erp-ft" if versione in ("vuoto", "completo") and esercizio in {"dicembre-wms", "dicembre-magazzino", "dicembre-magazzino-30", "coo-operativo", "coo-standard", "s4-integrato", "completo-formas", "magazziniere-5", "magazziniere-5-v2", "firenze-30", "executive-assistant", "pianificazione-forecast", "mrp-pianificazione", "ewm-flusso", "ragioneria-wms", "qualita-manutenzione-progetti"} else versione)
    w5v2_profilo = _profilo_gennaio_v2(utente_corrente()) if esercizio == "magazziniere-5-v2" else None
    return {"esercizio": esercizio, "versione": versione, "chiave": chiave or f"ferro-transenne-fi-2026-{versione}-civilistico", "url": url,
            "w5v2_profilo": w5v2_profilo,
            "progress_url": url_for("guida.registra_progresso", esercizio=esercizio),
            "progress_version": "lab-var" if esercizio == "varianti-amministrazione" else "erp-ft" if versione in ("vuoto", "completo") and esercizio in {"dicembre-wms", "dicembre-magazzino", "dicembre-magazzino-30", "coo-operativo", "coo-standard", "s4-integrato", "completo-formas", "magazziniere-5", "magazziniere-5-v2", "firenze-30", "executive-assistant", "pianificazione-forecast", "mrp-pianificazione", "ewm-flusso", "ragioneria-wms", "qualita-manutenzione-progetti"} else versione,
            "progress_csrf": csrf_token(), "progress_notes": progresso.osservazioni if progresso else {},
            # spunte già salvate sul server, per titolo: una lettura confermata non torna «da fare» se lo stato del browser si perde
            "progress_steps": {str(v.get("titolo") or ""): v.get("stato") or "" for v in (progresso.passi or {}).values() if isinstance(v, dict)} if progresso else {},
            "progress": {"posizione": progresso.posizione, "massimo": progresso.posizione_massima,
                         "totale": progresso.totale,
                         "titolo": ((progresso.passi or {}).get(str(progresso.posizione)) or {}).get("titolo", ""),
                         "gruppo": ((progresso.passi or {}).get(str(progresso.posizione)) or {}).get("gruppo", "")} if progresso else None}


@bp.app_template_global()
def config_guida_modulo(versione, codice):
    """Sulle mattonelle di un laboratorio la finestra mostra l'esercizio di quel laboratorio."""
    from ...pagine import MODULI
    if codice in {m["codice"] for m in MODULI}:
        return config_guida(versione, esercizio="s4-integrato", chiave="ferro-transenne-fi-2026-erp-ft-civilistico")
    for lab in LABORATORI.values():
        if lab.get("codice", lab["sigla"].lower()) == codice:
            return config_guida(versione, esercizio=lab["esercizio"], chiave=f"ferro-transenne-fi-2026-{lab['slot']}-civilistico")
    return config_guida(versione)


@bp.get("/api/guida/premi")
def premi_allievo():
    import json
    from ...db import Impostazione
    u = utente_corrente()
    if not u or u.docente:
        return jsonify(premi=[]), 403
    rows = Impostazione.query.filter(Impostazione.chiave.like("premio-%s-%%" % u.id)).all()
    response = jsonify(premi=[dict(json.loads(r.valore), id=r.chiave) for r in rows])
    response.headers["Cache-Control"] = "no-store"
    return response


@bp.post("/api/guida/premi/letto")
def premio_letto():
    import json
    from ...db import Impostazione
    u = utente_corrente()
    if not u or u.docente or not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(ok=False), 403
    key = str((request.get_json(silent=True) or {}).get("id", ""))
    if not key.startswith("premio-%s-" % u.id):
        return jsonify(ok=False), 403
    row = db.session.get(Impostazione, key)
    if not row:
        return jsonify(ok=False), 404
    data = json.loads(row.valore)
    data["letto"] = True
    row.valore = json.dumps(data, ensure_ascii=False)
    db.session.commit()
    return jsonify(ok=True)


@bp.route("/miei-premi", methods=["GET", "POST"])
def miei_premi():
    import json
    from flask import render_template_string, abort, redirect
    from ...db import Impostazione
    u = utente_corrente()
    if not u or u.docente:
        abort(403)
    rows = Impostazione.query.filter(Impostazione.chiave.like("premio-%s-%%" % u.id)).all()
    if request.method == "POST":
        if not csrf_valido(request.form.get("csrf")):
            abort(403)
        row = next((r for r in rows if r.chiave == request.form.get("id")), None)
        if not row:
            abort(404)
        data = json.loads(row.valore)
        data["letto"] = True
        row.valore = json.dumps(data, ensure_ascii=False)
        db.session.commit()
        return redirect(url_for("guida.miei_premi"))
    return render_template_string("""<!doctype html><html lang="it"><meta charset="utf-8"><title>Master Rewards</title>
    <body style="font:18px Arial;background:#fff9e6;color:#25344a;max-width:720px;margin:40px auto;padding:20px">
    <h1>🏆 I miei riconoscimenti</h1>
    {% for id,p in premi %}<section style="border:2px solid #c69b37;border-radius:16px;padding:24px;margin:16px 0">
    <div style="font-size:64px">{{ icons.get(p.tipo,'🏅') }}</div><h2>{{ p.titolo }}</h2><p>{{ p.messaggio }}</p>
    {% if not p.letto %}<form method="post"><input type="hidden" name="csrf" value="{{ csrf }}"><input type="hidden" name="id" value="{{ id }}"><button>Grazie, ho letto!</button></form>{% else %}<p>Ricezione confermata.</p>{% endif %}</section>
    {% else %}<p>Nessun riconoscimento registrato per questo account.</p>{% endfor %}
    <p>Puoi chiudere questa scheda e tornare al simulatore.</p></body></html>""",
    premi=[(r.chiave,json.loads(r.valore)) for r in rows], csrf=csrf_token(), icons={"angelo":"😇🏆","livello":"⭐🎮","coppa":"🏆","fenice":"🔥🪽"})
