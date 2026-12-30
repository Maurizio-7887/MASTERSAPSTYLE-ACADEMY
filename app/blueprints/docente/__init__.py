"""Blueprint «Docente» — allievi, tempo di collegamento e costo, consegne da correggere, report stampabile, risposta."""
import csv
import io
import re
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

from flask import Blueprint, Response, abort, flash, redirect, render_template, request, url_for

from ...accesso import solo_docente, utente_corrente
from ...db import GRUPPI, ROMA, Iscrizione, AvanzamentoGuida, EventoGuida, ArchivioLavoro, DiarioAzione, Consegna, GruppoAllievo, Impostazione, Sessione, StatoLavoro, Utente, adesso, costo_orario_generale, db, ora_italiana
from ...pagine import LAB_SLOTS, VERSIONI

LAVORI = {'erp-ft': 'Sistema integrato', **{v: 'Archivio storico · ' + v for v in VERSIONI}, **{k: 'Archivio laboratorio · ' + v for k, v in LAB_SLOTS.items() if k != 'erp-ft'}}
from ...report import report as report_lavoro
from ...esercizi import ESERCIZI
from ...report import esito_automatico, report
from .varianti_quadro import quadro as quadro_varianti

bp = Blueprint("docente", __name__, url_prefix="/docente", template_folder="templates")
bp.before_request(solo_docente(lambda: None))

USERNAME = re.compile(r"^[a-z0-9._-]{3,60}$")


def costo(secondi, tariffa):
    return round(secondi / 3600 * (tariffa or 0), 2)


def _data(s, fine=False):
    """Data italiana del filtro (AAAA-MM-GG) → istante UTC di inizio (o fine) giornata."""
    try:
        d = datetime.strptime(s, "%Y-%m-%d").replace(tzinfo=ROMA)
    except (TypeError, ValueError):
        return None
    if fine:
        d += timedelta(days=1)
    return d.astimezone(timezone.utc).replace(tzinfo=None)


def tempi(dal=None, al=None):
    """Secondi di collegamento per allievo nel periodo (sessioni iniziate nel periodo)."""
    q = db.session.query(Sessione.utente_id, db.func.coalesce(db.func.sum(Sessione.secondi_attivi), 0),
                         db.func.count(Sessione.id), db.func.max(Sessione.ultimo))
    if dal:
        q = q.filter(Sessione.inizio >= dal)
    if al:
        q = q.filter(Sessione.inizio < al)
    return {uid: {"secondi": int(s or 0), "sessioni": n, "ultimo": ult} for uid, s, n, ult in q.group_by(Sessione.utente_id).all()}


def righe_allievi(dal=None, al=None, anche_disattivi=True, gruppo=None):
    t = tempi(dal, al)
    gruppi = dict(db.session.query(GruppoAllievo.utente_id, GruppoAllievo.gruppo).all())
    da_corr = dict(db.session.query(Consegna.utente_id, db.func.count(Consegna.id)).filter(Consegna.stato == "da_correggere")
                   .group_by(Consegna.utente_id).all())
    checkpoints = {}
    for item in AvanzamentoGuida.query.order_by(AvanzamentoGuida.aggiornato.desc()).all():
        checkpoints.setdefault(item.utente_id, item)
    q = Utente.query.filter_by(ruolo="allievo")
    if not anche_disattivi:
        q = q.filter_by(attivo=True)
    out = []
    for u in q.order_by(Utente.nome).all():
        gr = gruppi.get(u.id, "aula")
        if gruppo and gr != gruppo:
            continue
        x = t.get(u.id, {"secondi": 0, "sessioni": 0, "ultimo": None})
        tar = u.tariffa()
        out.append({"u": u, "secondi": x["secondi"], "sessioni": x["sessioni"], "tariffa": tar,
                    "costo": costo(x["secondi"], tar), "da_correggere": da_corr.get(u.id, 0),
                    "guida": checkpoints.get(u.id), "gruppo": gr})
    return out


EXECUTIVE_URL_DEFAULT = "https://web-production-d641f.up.railway.app"


_CACHE_EXA = {"t": 0, "dati": None}


def iscritti_executive():
    """Iscritti a MasterExecutive Academy letti dal loro sito (server-to-server, cache 30 s). Ritorna (lista, errore)."""
    import os
    import time
    if _CACHE_EXA["dati"] is not None and time.time() - _CACHE_EXA["t"] < 30:
        return [dict(o) for o in _CACHE_EXA["dati"]], None
    import requests
    chiave = os.environ.get("EXECUTIVE_API_KEY", "")
    if len(chiave) < 24:
        return [], "EXECUTIVE_API_KEY non impostata su questo servizio."
    base = (os.environ.get("EXECUTIVE_URL") or EXECUTIVE_URL_DEFAULT).rstrip("/")
    try:
        r = requests.get(base + "/api/iscritti", headers={"X-Api-Key": chiave}, timeout=8)
        if r.status_code != 200:
            return [], "MasterExecutive ha risposto %s (aggiornare e ridistribuire anche MasterExecutive)." % r.status_code
        dati = r.json().get("iscritti", [])
        _CACHE_EXA.update(t=time.time(), dati=dati)
        return [dict(o) for o in dati], None
    except Exception as e:  # rete o JSON
        return [], "MasterExecutive non raggiungibile: %s" % e.__class__.__name__


@bp.route("/iscritti")
def iscritti():
    """Elenco di tutti gli iscritti con account (aula ed Executive online): chi esiste, chi non e' mai entrato,
    chi ha ancora la password provvisoria. ?formato=csv per Excel."""
    gruppi = dict(db.session.query(GruppoAllievo.utente_id, GruppoAllievo.gruppo).all())
    isc = {}
    for i in Iscrizione.query.all():
        isc.setdefault(i.utente_id, []).append("%s (%s)" % (i.corso, i.stato))
    righe = []
    for u in Utente.query.filter_by(ruolo="allievo").order_by(Utente.creato.desc()).all():
        righe.append({"u": u, "gruppo": GRUPPI.get(gruppi.get(u.id, "aula"), "Aula"), "corsi": ", ".join(isc.get(u.id, [])),
                      "mai_entrato": u.ultimo_accesso is None, "provvisoria": bool(u.deve_cambiare_password),
                      "sessioni": u.sessioni.count()})
    online, errore_online = iscritti_executive()
    per_email = {(r["u"].email or "").lower(): r for r in righe}
    for o in online:
        r = per_email.get((o.get("email") or "").lower())
        o["account"] = r["u"] if r else None
        o["nome_completo"] = (o.get("nome", "") + " " + o.get("cognome", "")).strip()
    senza_account = [o for o in online if not o["account"]]
    if request.args.get("formato") == "csv":
        buf = io.StringIO()
        w = csv.writer(buf, delimiter=";")
        w.writerow(["Nome", "Nome utente", "Email", "Gruppo", "Attivo", "Creato", "Ultimo accesso", "Sessioni", "Password provvisoria da cambiare", "Corsi online"])
        for r in righe:
            u = r["u"]
            w.writerow([u.nome, u.username, u.email, r["gruppo"], "si" if u.attivo else "no", ora_italiana(u.creato),
                        ora_italiana(u.ultimo_accesso) if u.ultimo_accesso else "mai", r["sessioni"], "si" if r["provvisoria"] else "no", r["corsi"]])
        for o in senza_account:
            w.writerow([o["nome_completo"], "(nessun account)", o.get("email"), "Executive Assistant (online)", "si", o.get("iscritto_il") or "", "mai", 0, "", "MasterExecutive %s%%" % (o.get("percent") or 0)])
        return Response("\ufeff" + buf.getvalue(), mimetype="text/csv", headers={"Content-Disposition": "attachment; filename=iscritti.csv"})
    return render_template("docente/iscritti.html", righe=righe, online=online, senza_account=senza_account, errore_online=errore_online)


@bp.post("/iscritti/crea-account")
def crea_account_executive():
    """Crea l'account del gestionale per un iscritto MasterExecutive (nome utente + password provvisoria mostrati una sola volta)."""
    email = (request.form.get("email") or "").strip().lower()
    nome = (request.form.get("nome") or "").strip()[:120]
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email) or not nome:
        flash("Dati dell'iscritto non validi.", "warn")
        return redirect(url_for("docente.iscritti"))
    if Utente.query.filter_by(email=email).first():
        flash("Esiste già un account con %s." % email, "warn")
        return redirect(url_for("docente.iscritti"))
    base = "exa-" + (re.sub(r"[^a-z0-9.-]", "-", email.split("@", 1)[0])[:34].strip(".-") or "allievo")
    username = base
    for n in range(1, 100):
        if not Utente.query.filter_by(username=username).first():
            break
        username = "%s-%d" % (base[:54], n)
    pw = _password_temporanea()
    u = Utente(username=username, nome=nome, email=email, ruolo="allievo", attivo=True, deve_cambiare_password=True)
    u.imposta_password(pw)
    db.session.add(u)
    db.session.flush()
    db.session.add(GruppoAllievo(utente_id=u.id, gruppo="executive", origine="MasterExecutive Academy"))
    db.session.commit()
    flash("Account creato per %s — nome utente: %s · password provvisoria: %s (annotala ora, non verrà più mostrata)." % (nome, username, pw), "ok")
    return redirect(url_for("docente.iscritti"))


@bp.route("/")
def pannello():
    gruppo = request.args.get("gruppo") if request.args.get("gruppo") in GRUPPI else None
    righe = righe_allievi(gruppo=gruppo)
    consegne = Consegna.query.filter_by(stato="da_correggere").order_by(Consegna.consegnata).all()
    if gruppo:
        ids = {r["u"].id for r in righe}
        consegne = [c for c in consegne if c.utente_id in ids]
    recenti = Consegna.query.filter_by(stato="corretta").order_by(Consegna.corretta_il.desc()).limit(10).all()
    oggi = _data(datetime.now(ROMA).strftime("%Y-%m-%d"))
    collegati = Utente.query.filter(Utente.ruolo == "allievo", Utente.ultimo_accesso >= adesso() - timedelta(minutes=5)).count()
    _online, _err = iscritti_executive()
    _emails = {(e or "").lower() for (e,) in db.session.query(Utente.email).filter_by(ruolo="allievo").all()}
    senza_account = [o for o in _online if (o.get("email") or "").lower() not in _emails]
    return render_template("docente/pannello.html", senza_account=senza_account, righe=righe, consegne=consegne, recenti=recenti, esercizi=ESERCIZI,
                           tot_secondi=sum(r["secondi"] for r in righe), tot_costo=round(sum(r["costo"] for r in righe), 2),
                           oggi=sum(x["secondi"] for x in tempi(oggi).values()), collegati=collegati,
                           tariffa=costo_orario_generale(), gruppo=gruppo, gruppi=GRUPPI)


def _password_temporanea():
    alfabeto = "abcdefghjkmnpqrstuvwxyz23456789"
    return "".join(secrets.choice(alfabeto) for _ in range(10))


def _costo_form(v):
    v = (v or "").strip().replace(",", ".")
    if not v:
        return None
    try:
        x = round(float(v), 2)
    except ValueError:
        raise ValueError("Costo orario non valido.")
    if x < 0:
        raise ValueError("Il costo orario non può essere negativo.")
    return x


@bp.route("/allievi/nuovo", methods=["GET", "POST"])
def nuovo_allievo():
    dati = {"username": "", "nome": "", "email": "", "costo_orario": ""}
    if request.method == "POST":
        dati = {k: (request.form.get(k) or "").strip() for k in dati}
        dati["username"] = dati["username"].lower()
        errore = None
        try:
            tariffa = _costo_form(dati["costo_orario"])
        except ValueError as e:
            errore = str(e)
        if not USERNAME.match(dati["username"]):
            errore = "Nome utente: 3-60 caratteri fra lettere minuscole, numeri, punto, trattino."
        elif Utente.query.filter_by(username=dati["username"]).first():
            errore = "Questo nome utente esiste già."
        elif not dati["nome"]:
            errore = "Scrivi nome e cognome dell'allievo."
        if errore:
            flash(errore, "errore")
        else:
            pw = (request.form.get("password") or "").strip() or _password_temporanea()
            u = Utente(username=dati["username"], nome=dati["nome"][:120], email=dati["email"][:160], ruolo="allievo",
                       costo_orario=tariffa, deve_cambiare_password=True)
            u.imposta_password(pw)
            db.session.add(u)
            db.session.commit()
            return render_template("docente/credenziali.html", u=u, password=pw, nuovo=True)
    return render_template("docente/nuovo_allievo.html", dati=dati, tariffa=costo_orario_generale())


def _allievo(uid):
    u = db.session.get(Utente, uid)
    if u is None or u.ruolo != "allievo":
        abort(404)
    return u



@bp.route("/allievo/<int:uid>/monitoraggio")
def monitoraggio(uid):
    """Legge il lavoro incompleto: passi raggiunti e contabilità vera già salvata."""
    u = _allievo(uid)
    guide = AvanzamentoGuida.query.filter_by(utente_id=uid).order_by(
        AvanzamentoGuida.aggiornato.desc()).all()
    # I casi di servizi hanno un giornale autonomo: non attribuire loro i dati ERP.
    servizi = bool(guide and guide[0].esercizio == "servizi-amministrazione")
    varianti = bool(guide and guide[0].esercizio == "varianti-amministrazione")
    lavoro = StatoLavoro.query.filter_by(utente_id=uid, versione="lab-var" if varianti else "lab-srv" if servizi else "erp-ft").first()
    tempo_servizi = tempi().get(uid, {}).get("secondi", 0) if servizi or varianti else None
    verifica = None
    if lavoro:
        try:
            codice = guide[0].esercizio if guide and guide[0].esercizio in ESERCIZI else "libero"
            verifica = report(lavoro.dati, codice)
        except (ValueError, KeyError, TypeError, AttributeError):
            verifica = None
    dettagli = []
    for item in guide:
        passi = item.passi or {}
        note = item.osservazioni or {}
        righe = []
        for k in range(item.totale or 0):
            v, n = passi.get(str(k)) or {}, note.get(str(k)) or {}
            righe.append(dict(numero=k+1, posizione=k,
                              titolo=v.get("titolo") or f"Passo {k+1}",
                              gruppo=v.get("gruppo") or "",
                              stato=v.get("stato") or "",
                              giudizio=n.get("giudizio") or "",
                              nota=n.get("nota") or "",
                              corrente=k == item.posizione))
        dettagli.append(dict(item=item, righe=righe,
                             automatici=sum(x["stato"] == "auto" for x in righe),
                             manuali=sum(x["stato"] == "mano" for x in righe),
                             da_fare=sum(not x["stato"] for x in righe)))
    diario = (DiarioAzione.query.filter_by(utente_id=uid)
              .order_by(DiarioAzione.quando.desc(), DiarioAzione.id.desc()).limit(400).all())
    # Ragioneria avanzata: il quadro resta visibile anche quando l'allieva sta lavorando su un altro percorso.
    avanzata = lavoro if varianti else StatoLavoro.query.filter_by(utente_id=uid, versione="lab-var").first()
    quadro = None
    if avanzata:
        try:
            quadro = quadro_varianti(avanzata.dati, verifica if varianti else report(avanzata.dati, "varianti-amministrazione"))
        except (ValueError, KeyError, TypeError, AttributeError):
            quadro = None
    consegne_varianti = Consegna.query.filter_by(utente_id=uid, esercizio="varianti-amministrazione").order_by(Consegna.id.desc()).all()
    return render_template("docente/monitoraggio.html", u=u, dettagli=dettagli,
                           lavoro=lavoro, verifica=verifica, diario=diario, quadro=quadro, consegne_varianti=consegne_varianti,
                           servizi=servizi, varianti=varianti, tempo_servizi=tempo_servizi)


@bp.route("/allievo/<int:uid>/check")
def check(uid):
    """⚡ Check rapido: perché l'allievo è fermo a quel passo (stessi controlli del tutor sui dati salvati + diario). Solo lettura.

    Senza ?esercizio= apre il programma che l'allievo sta usando adesso (o l'ultimo che ha usato), anche se è un altro sito."""
    u = _allievo(uid)
    uso, altri = None, []
    if not request.args.get("esercizio"):
        from ..monitoraggio_corsi.servizi import righe as righe_monitoraggio
        r = righe_monitoraggio(solo=uid)[0][0]
        uso, altri = r["uso"], r["voci"]
        if uso and not uso.get("esercizio"):
            if not uso.get("chiave"):
                flash("%s %s: %s · %s" % (u.nome, "adesso sta usando" if uso["adesso"] else "ha usato per ultimo", uso["nome"], uso["passo"]), "ok")
            return redirect(uso["check"])
    guide = AvanzamentoGuida.query.filter_by(utente_id=uid).order_by(AvanzamentoGuida.aggiornato.desc()).all()
    scelta = request.args.get("esercizio") or (uso or {}).get("esercizio")
    g = next((x for x in guide if x.esercizio == scelta), guide[0] if guide else None)
    if g and g.esercizio == "varianti-amministrazione":
        lavoro = StatoLavoro.query.filter_by(utente_id=uid, versione="lab-var").first()
    elif g and g.esercizio == "servizi-amministrazione":
        lavoro = StatoLavoro.query.filter_by(utente_id=uid, versione="lab-srv").first()
    else:
        lavoro = StatoLavoro.query.filter_by(utente_id=uid, versione=(g.versione if g and g.versione else "erp-ft")).first() \
            or StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
    diario = (DiarioAzione.query.filter_by(utente_id=uid)
              .order_by(DiarioAzione.quando.desc(), DiarioAzione.id.desc()).limit(300).all())
    ck = {"esercizio": g.esercizio if g else None, "pos": g.posizione if g else 0, "massimo": g.posizione_massima if g else 0,
          "totale": g.totale if g else 0, "passiServer": (g.passi or {}) if g else {},
          "diario": [{"quando": ora_italiana(v.quando, "%d/%m %H:%M:%S"), "tipo": v.tipo, "testo": v.testo, "passo": v.passo, "pagina": v.pagina}
                     for v in diario]}
    eventi_guida = (EventoGuida.query.filter_by(utente_id=uid, esercizio=g.esercizio, versione=g.versione)
                    .order_by(EventoGuida.ricevuto.desc(), EventoGuida.id.desc()).limit(200).all()) if g else []
    return_guida = [{"quando": ora_italiana(e.ricevuto, "%d/%m/%Y %H:%M:%S"),
                     "prima": e.posizione_prima, "dopo": e.posizione_dopo, "variazioni": e.variazioni}
                    for e in eventi_guida]
    executive, executive_error = monitoraggio_executive(u.email)
    return render_template("docente/check.html", u=u, g=g, guide=guide, lavoro=lavoro, ck=ck, es=ck["esercizio"],
                           executive=executive, executive_error=executive_error, eventi_guida=return_guida, uso=uso, altri=altri)


def monitoraggio_executive(email):
    import os
    import requests
    if not email:
        return None, "Email non associata."
    key = os.environ.get("EXECUTIVE_API_KEY", "")
    if len(key) < 24:
        return None, "EXECUTIVE_API_KEY non configurata."
    base = (os.environ.get("EXECUTIVE_URL") or EXECUTIVE_URL_DEFAULT).rstrip("/")
    try:
        r = requests.get(base + "/api/monitoraggio", params={"email": email.strip().lower()},
                         headers={"X-Api-Key": key}, timeout=8)
        if r.status_code == 404:
            return None, "Account Executive non trovato oppure endpoint non ancora pubblicato."
        if r.status_code != 200:
            return None, "Executive Assistant: risposta HTTP %s." % r.status_code
        return r.json(), None
    except (requests.RequestException, ValueError):
        return None, "Executive Assistant non raggiungibile."


@bp.route("/allievo/<int:uid>/rettifica-ondata", methods=["GET", "POST"])
def rettifica_ondata(uid):
    """Corregge solo l'incidente di data ONDA-1, senza toccare guida e movimenti."""
    import hashlib
    import hmac
    import json
    from .pulizia import segna
    from .rettifica_ondata import RettificaRifiutata, prepara_rettifica

    u = _allievo(uid)
    st = StatoLavoro.query.filter_by(utente_id=u.id, versione="erp-ft").first()
    g = AvanzamentoGuida.query.filter_by(utente_id=u.id, esercizio="magazziniere-5",
                                         versione="erp-ft").first()
    errore, modifiche, firma = None, [], ""
    try:
        if not st or not g:
            raise RettificaRifiutata("Non esiste un lavoro della guida Magazziniere 5.0.")
        titolo = (g.passi or {}).get(str(g.posizione), {}).get("titolo")
        if titolo not in {"Imballa Beta in colli SSCC", "Imballa Delta in colli SSCC",
                          "VT01N: un camion per le due consegne"}:
            raise RettificaRifiutata("L'allievo non risulta nella fase di imballo anteriore alla spedizione.")
        originale, rev = st.dati, st.rev
        nuovo, modifiche = prepara_rettifica(json.loads(originale))
        firma = hashlib.sha256(originale.encode("utf-8")).hexdigest()
        if request.method == "POST":
            if not modifiche:
                raise RettificaRifiutata("Nessuna data da rettificare.")
            if (request.form.get("rev", type=int) != rev or
                not hmac.compare_digest(request.form.get("firma", ""), firma) or
                request.form.get("allievo_fermo") != "si"):
                raise RettificaRifiutata("Stato cambiato o conferma mancante: rivedi l'anteprima.")
            motivo = "Rettifica docente ONDA-1: 14/02/2027 → 14/01/2027"
            payload = json.dumps(segna(nuovo, motivo), ensure_ascii=False, separators=(",", ":"))
            # Compare-and-swap: nessuna scrittura se nel frattempo lo stato è cambiato.
            aggiornate = StatoLavoro.query.filter_by(id=st.id, utente_id=u.id,
                       versione="erp-ft", rev=rev, dati=originale).update(
                       {StatoLavoro.dati: payload, StatoLavoro.rev: rev + 1,
                        StatoLavoro.aggiornato: adesso()}, synchronize_session=False)
            if aggiornate != 1:
                db.session.rollback()
                raise RettificaRifiutata("Il lavoro è cambiato: nessuna rettifica eseguita.")
            db.session.add(ArchivioLavoro(utente_id=u.id, versione="erp-ft", dati=originale,
                                         motivo="Prima della " + motivo))
            db.session.commit()
            flash(f"Rettifica eseguita: {len(modifiche)} date, copia precedente in archivio. "
                  f"{u.nome} può riaprire il programma e riprendere la guida. "
                  "Non ripetere il prelievo o l'imballo già registrato.", "ok")
            return redirect(url_for("docente.check", uid=u.id, esercizio="magazziniere-5"))
    except (RettificaRifiutata, ValueError, TypeError, KeyError, AttributeError) as e:
        errore = str(e) if isinstance(e, RettificaRifiutata) else "Dati non leggibili: rettifica non eseguita."
        modifiche = []
    return render_template("docente/rettifica_ondata.html", u=u, st=st,
                           modifiche=modifiche, errore=errore, firma=firma)



@bp.route("/allievo/<int:uid>/pulizia-cespiti", methods=["GET", "POST"])
def pulizia_cespiti(uid):
    """🧹 Toglie i cespiti comprati per errore (o annulla una vendita sbagliata) nel lavoro salvato dell'allievo. Copia di sicurezza prima."""
    import json
    from .pulizia import PuliziaRifiutata, analizza, pulisci
    u = _allievo(uid)
    lavori = StatoLavoro.query.filter_by(utente_id=uid).order_by(StatoLavoro.aggiornato.desc()).all()
    con_cespiti = [x for x in lavori if '"cespiti"' in (x.dati or "")]
    versione = request.values.get("versione") or (con_cespiti[0].versione if con_cespiti else (lavori[0].versione if lavori else ""))
    st = next((x for x in lavori if x.versione == versione), None)
    if request.method == "POST":
        if st is None:
            flash("Lavoro non trovato.", "errore")
            return redirect(url_for("docente.pulizia_cespiti", uid=uid))
        o = json.loads(st.dati)
        try:
            riepilogo = pulisci(o, request.form.getlist("elimina"), request.form.getlist("annulla"))
        except PuliziaRifiutata as e:
            flash(f"Pulizia NON fatta: {e}", "errore")
            return redirect(url_for("docente.pulizia_cespiti", uid=uid, versione=versione))
        db.session.add(ArchivioLavoro(utente_id=u.id, versione=versione, dati=st.dati, motivo="prima della pulizia dei cespiti (docente)"))
        st.dati, st.rev, st.aggiornato = json.dumps(o, ensure_ascii=False, separators=(",", ":")), st.rev + 1, adesso()
        db.session.commit()
        flash("Pulizia fatta. " + " · ".join(riepilogo) + f". {u.nome} deve chiudere il programma e riaprirlo (o premere F5). "
              "La copia di prima è nell'archivio: si ripristina da «Passa il lavoro».", "ok")
        return redirect(url_for("docente.pulizia_cespiti", uid=uid, versione=versione))
    righe = analizza(json.loads(st.dati)) if st else []
    return render_template("docente/pulizia_cespiti.html", u=u, st=st, lavori=lavori, versione=versione, righe=righe, nomi=LAVORI)


@bp.route("/allievo/<int:uid>/monitoraggio/<int:gid>/nota", methods=["POST"])
def annota_passo(uid, gid):
    """La nota docente non modifica le scritture e non sposta l'allievo."""
    u = _allievo(uid)
    g = db.session.get(AvanzamentoGuida, gid)
    if g is None or g.utente_id != u.id:
        abort(404)
    numero = request.form.get("passo", type=int)
    if numero is None or not 0 <= numero < g.totale:
        abort(400)
    giudizio = request.form.get("giudizio") or ""
    if giudizio not in ("", "ok", "da_correggere"):
        abort(400)
    nota = (request.form.get("nota") or "").strip()[:2000]
    nuovo = dict(g.osservazioni or {})
    if giudizio or nota:
        nuovo[str(numero)] = {"giudizio": giudizio, "nota": nota,
                              "aggiornato": adesso().isoformat()}
    else:
        nuovo.pop(str(numero), None)
    g.osservazioni = nuovo
    db.session.commit()
    flash("Osservazione salvata. L'allievo la vedrà nella guida al prossimo accesso.", "ok")
    return redirect(url_for("docente.monitoraggio", uid=uid) + f"#passo-{gid}-{numero}")



@bp.route("/corsisti/export.json")
def esporta_corsisti():
    """Esportazione didattica in sola lettura, riservata al docente."""
    import json
    utenti = Utente.query.filter_by(ruolo="allievo").order_by(Utente.nome).all()
    corsisti = {u.id: dict(id=u.id, nome=u.nome, attivo=u.attivo,
                          guide=[], diario=[]) for u in utenti}
    for g in AvanzamentoGuida.query.order_by(AvanzamentoGuida.id).all():
        if g.utente_id not in corsisti:
            continue
        passi = g.passi or {}
        corsisti[g.utente_id]["guide"].append(dict(
            esercizio=g.esercizio, versione=g.versione, totale=g.totale,
            posizione=g.posizione, posizione_massima=g.posizione_massima,
            completati=sum(1 for k, v in passi.items()
                           if str(k).isdigit() and 0 <= int(k) < (g.totale or 0)
                           and isinstance(v, dict) and v.get("stato") in ("auto", "mano")),
            passi=passi, osservazioni=g.osservazioni or {},
            aggiornato=g.aggiornato.isoformat() if g.aggiornato else None))
    for d in DiarioAzione.query.order_by(DiarioAzione.quando, DiarioAzione.id).yield_per(500):
        if d.utente_id in corsisti:
            corsisti[d.utente_id]["diario"].append(dict(
                id=d.id, quando=d.quando.isoformat() if d.quando else None,
                pagina=d.pagina, tipo=d.tipo, testo=d.testo, passo=d.passo))
    payload = dict(formato="academy-corsisti-v1", esportato_utc=adesso().isoformat(),
                   totale_corsisti=len(corsisti), corsisti=list(corsisti.values()))
    return Response(json.dumps(payload, ensure_ascii=False), mimetype="application/json",
                    headers={"Content-Disposition": "attachment; filename=corsisti-academy.json",
                             "Cache-Control": "no-store, private"})


@bp.route("/allievo/<int:uid>/monitoraggio/backup.json")
def monitoraggio_backup(uid):
    u = _allievo(uid)
    st = StatoLavoro.query.filter_by(utente_id=u.id, versione="erp-ft").first()
    if st is None:
        abort(404)
    return Response(st.dati, mimetype="application/json",
                    headers={"Content-Disposition": f"attachment; filename=allievo-{uid}-erp-ft.json",
                             "Cache-Control": "no-store"})


CORSI_AULA = {"magazzino-unico": "Magazzino 5.0 · corso unico (guida completa ex Pistoia)", "magazzino-pistoia": "Magazzino 5.0 · Pistoia (guida completa)", "ragioneria": "Ragioneria e bilancio", "executive": "Executive Assistant (segreteria)", "coo": "Executive Master COO · bonus operativo", "controllo-gestione": "Controllo di Gestione 5.0 · Corporate & PMI"}
NUOVO_INIZIO = '{"lab":"nuovo-inizio-magazzino-5"}'   # lab diverso da «erp»: il simulatore riparte da un'azienda vuota


def allievi_firenze():
    righe = Impostazione.query.filter(Impostazione.chiave.like("corsi-aula-%")).all()
    out = []
    for r in righe:
        if "magazzino-firenze" in set((r.valore or "").split(",")):
            u = db.session.get(Utente, int(r.chiave.rsplit("-", 1)[1]))
            if u is not None and not u.docente:
                out.append((u, r))
    return out


def _riparti(u, motivo):
    """Il lavoro ERP dell'allievo va in archivio e l'allievo riparte da un'azienda nuova. Ritorna True se c'era lavoro."""
    s = StatoLavoro.query.filter_by(utente_id=u.id, versione="erp-ft").first()
    if s is None or s.dati == NUOVO_INIZIO:
        return False
    db.session.add(ArchivioLavoro(utente_id=u.id, versione="erp-ft", dati=s.dati, motivo=motivo[:200]))
    s.dati, s.rev, s.aggiornato = NUOVO_INIZIO, s.rev + 1, adesso()
    return True


def _scritture(dati):
    import json
    try:
        o = json.loads(dati)
    except (TypeError, ValueError):
        return 0
    return len(o.get("registrazioni") or []) if isinstance(o, dict) else 0


def ex_firenze():
    """Allievi già spostati da Firenze, con lo stato del loro lavoro ERP attuale."""
    righe = []
    archivi = ArchivioLavoro.query.filter(ArchivioLavoro.motivo.like("corso Firenze chiuso%")).order_by(ArchivioLavoro.creato).all()
    visti = set()
    for a in archivi:
        if a.utente_id in visti:
            continue
        visti.add(a.utente_id)
        u = db.session.get(Utente, a.utente_id)
        s = StatoLavoro.query.filter_by(utente_id=a.utente_id, versione="erp-ft").first()
        if u is None:
            continue
        if s is None or s.dati == NUOVO_INIZIO:
            stato, allarme = "riparte da zero: l'azienda nuova non è ancora stata creata", False
        else:
            n, vecchie = _scritture(s.dati), _scritture(a.dati)
            allarme = n >= vecchie and vecchie > 2
            stato = (f"⚠ ha ancora l'azienda di Firenze ({n} scritture): una pagina rimasta aperta l'ha rimessa" if allarme
                     else f"azienda nuova in corso ({n} scritture, aggiornata {ora_italiana(s.aggiornato)})")
        righe.append({"u": u, "stato": stato, "allarme": allarme})
    return righe


def allievi_magazzino():
    from ...accesso import CORSI_MAGAZZINO
    out = []
    for r in Impostazione.query.filter(Impostazione.chiave.like("corsi-aula-%")).all():
        if set((r.valore or "").split(",")) & CORSI_MAGAZZINO:
            u = db.session.get(Utente, int(r.chiave.rsplit("-", 1)[1]))
            if u is not None and not u.docente:
                out.append(u)
    return out


@bp.route("/ricomincia-tutti", methods=["POST"])
def ricomincia_tutti():
    """Fa ripartire da zero un gruppo: «ex-firenze» (gli allievi spostati da Firenze) oppure «magazzino» (tutti gli allievi di Magazzino 5.0)."""
    gruppo = request.form.get("gruppo")
    if request.form.get("conferma") != "SI":
        flash("Scrivi SI per confermare.", "errore")
        return redirect(url_for("docente.chiudi_firenze"))
    if gruppo == "ex-firenze":
        allievi = [r["u"] for r in ex_firenze()]
    elif gruppo == "magazzino":
        allievi = allievi_magazzino()
    else:
        abort(400)
    etichetta = ora_italiana(adesso())
    n = sum(1 for u in allievi if _riparti(u, f"ripartenza da zero in Magazzino 5.0 decisa dal docente · {etichetta}"))
    db.session.commit()
    flash(f"Ripartono da zero {n} allievi su {len(allievi)}: alla prossima pagina trovano «Crea l'azienda». Il lavoro di prima è in archivio.", "ok")
    return redirect(url_for("docente.chiudi_firenze"))


@bp.route("/allievo/<int:uid>/ricomincia-magazzino", methods=["POST"])
def ricomincia_magazzino(uid):
    u = _allievo(uid)
    if request.form.get("conferma") != "SI":
        flash("Scrivi SI per confermare.", "errore")
    elif _riparti(u, f"ripartenza da zero in Magazzino 5.0 decisa dal docente · {ora_italiana(adesso())}"):
        db.session.commit()
        flash(f"{u.nome} riparte da zero: alla prossima pagina trova «Crea l'azienda». Il lavoro di prima è in archivio.", "ok")
    else:
        flash(f"{u.nome} non ha lavoro da archiviare: riparte già da zero.", "ok")
    return redirect(request.form.get("torna") or url_for("docente.chiudi_firenze"))


@bp.route("/chiudi-firenze", methods=["GET", "POST"])
def chiudi_firenze():
    """Chiude il corso di Firenze: gli allievi passano al corso completo Magazzino 5.0 (ex Pistoia) e ripartono da zero.
    Il lavoro precedente non si cancella: va in archivio e si può ripristinare da «Passa il comando»."""
    elenco = allievi_firenze()
    if request.method == "POST":
        if request.form.get("conferma") != "SI":
            flash("Scrivi SI per confermare.", "errore")
            return redirect(url_for("docente.chiudi_firenze"))
        etichetta = ora_italiana(adesso())
        for u, r in elenco:
            corsi = set(r.valore.split(",")) - {"magazzino-firenze"}
            corsi.add("magazzino-pistoia")
            r.valore = ",".join(sorted(c for c in corsi if c))
            _riparti(u, f"corso Firenze chiuso: lavoro conservato prima della ripartenza in Magazzino 5.0 · {etichetta}")
        db.session.commit()
        flash(f"Corso di Firenze chiuso: {len(elenco)} allievi spostati in Magazzino 5.0 (guida completa). "
              "Alla prossima pagina ripartono da un'azienda nuova; il lavoro precedente è in archivio.", "ok")
        return redirect(url_for("docente.chiudi_firenze"))
    return render_template("docente/chiudi_firenze.html", elenco=elenco, spostati=ex_firenze(), n_magazzino=len(allievi_magazzino()))


def abilitazioni_aula(uid):
    record = db.session.get(Impostazione, f"corsi-aula-{uid}")
    return None if record is None else set(record.valore.split(",")) & set(CORSI_AULA)


@bp.route("/allievo/<int:uid>/corsi", methods=["POST"])
def salva_corsi(uid):
    _allievo(uid)
    scelti = set(request.form.getlist("corsi")) & set(CORSI_AULA)
    chiave = f"corsi-aula-{uid}"
    record = db.session.get(Impostazione, chiave)
    if record is None:
        record = Impostazione(chiave=chiave, valore="")
        db.session.add(record)
    record.valore = ",".join(sorted(scelti))
    db.session.commit()
    flash("Assegnazioni dei corsi salvate.", "ok")
    return redirect(url_for("docente.allievo", uid=uid))


@bp.route("/allievo/<int:uid>", methods=["GET", "POST"])
def allievo(uid):
    u = _allievo(uid)
    if request.method == "POST":
        try:
            u.costo_orario = _costo_form(request.form.get("costo_orario"))
        except ValueError as e:
            flash(str(e), "errore")
            return redirect(url_for("docente.allievo", uid=uid))
        u.nome = (request.form.get("nome") or u.nome).strip()[:120] or u.nome
        u.email = (request.form.get("email") or "").strip()[:160]
        u.attivo = request.form.get("attivo") == "1"
        db.session.commit()
        flash("Dati dell'allievo salvati.", "ok")
        return redirect(url_for("docente.allievo", uid=uid))
    sessioni = u.sessioni.order_by(Sessione.inizio.desc()).limit(100).all()
    lavori = _lavori_con_domande(u)
    consegne = u.consegne.order_by(Consegna.consegnata.desc()).all()
    sec = u.secondi_totali()
    return render_template("docente/allievo.html", u=u, sessioni=sessioni, consegne=consegne, secondi=sec,
                           costo=costo(sec, u.tariffa()), tariffa_generale=costo_orario_generale(), esercizi=ESERCIZI, costo_f=costo, lavori=lavori, corsi_aula=CORSI_AULA, abilitazioni=abilitazioni_aula(uid))


def _quiz_aperti(dati):
    """Le domande di ragioneria ancora aperte nel lavoro salvato: [(documento, data, tentativi non acquisiti)]."""
    import json
    try:
        o = json.loads(dati)
    except ValueError:
        return None, []
    coda = ((o.get("msaRagioneria") or {}).get("coda") or []) if isinstance(o, dict) else []
    return o, [((q.get("documento") or {}).get("numero") or (q.get("documento") or {}).get("id"), (q.get("documento") or {}).get("data", ""), q.get("rifiuti", 0)) for q in coda]


def _lavori_con_domande(u):
    """I lavori salvati dell'allievo con le domande di ragioneria rimaste aperte (per sbloccarle dal portale del docente)."""
    out = []
    for st in StatoLavoro.query.filter_by(utente_id=u.id).order_by(StatoLavoro.aggiornato.desc()).all():
        o, aperte = _quiz_aperti(st.dati)
        if o is None:
            continue
        out.append({"versione": st.versione, "nome": LAVORI.get(st.versione, st.versione), "aggiornato": st.aggiornato, "rev": st.rev,
                    "scritture": len(o.get("registrazioni") or []) if isinstance(o, dict) else 0, "aperte": aperte})
    return out


@bp.route("/allievo/<int:uid>/sblocca-quiz", methods=["POST"])
def sblocca_quiz(uid):
    """Chiude sul server le domande di ragioneria aperte: l'allievo, al prossimo accesso, riceve il lavoro già sbloccato.
    Copia di sicurezza prima; le domande restano negli esiti come «sbloccate dal docente» (non contano come risposte corrette)."""
    import json
    u = _allievo(uid)
    versione = request.form.get("versione", "")
    st = StatoLavoro.query.filter_by(utente_id=u.id, versione=versione).first()
    if st is None:
        flash("Lavoro non trovato.", "errore")
        return redirect(url_for("docente.allievo", uid=uid))
    o, aperte = _quiz_aperti(st.dati)
    if not aperte:
        flash("Nessuna domanda aperta in questo lavoro.", "ok")
        return redirect(url_for("docente.allievo", uid=uid))
    db.session.add(ArchivioLavoro(utente_id=u.id, versione=versione, dati=st.dati, motivo="prima di sbloccare le domande di ragioneria"))
    q = o["msaRagioneria"]
    q.setdefault("esiti", [])
    for d in q.get("coda", []):
        doc = d.get("documento") or {}
        q["esiti"].append({"chiave": d.get("chiave"), "documento": doc.get("numero") or doc.get("id"), "data": doc.get("data"), "tipo": doc.get("tipo"),
                           "tentativi": d.get("tentativi", 0), "tentato": True, "corretto": False, "conAiuto": True, "sbloccatoDalDocente": True,
                           "risposte": d.get("risposte", []), "cronologiaTentativi": d.get("cronologiaTentativi", []), "completatoIl": adesso().isoformat()})
    q["coda"] = []
    st.dati, st.rev, st.aggiornato = json.dumps(o, ensure_ascii=False, separators=(",", ":")), st.rev + 1, adesso()
    db.session.commit()
    flash(f"Sbloccate {len(aperte)} domande di ragioneria di {u.nome}. Deve ricaricare la pagina (F5) per ripartire.", "ok")
    return redirect(url_for("docente.allievo", uid=uid))


@bp.route("/allievo/<int:uid>/password", methods=["POST"])
def reimposta_password(uid):
    u = _allievo(uid)
    pw = _password_temporanea()
    u.imposta_password(pw)
    u.deve_cambiare_password, u.tentativi_falliti, u.bloccato_fino = True, 0, None
    db.session.commit()
    return render_template("docente/credenziali.html", u=u, password=pw, nuovo=False)


def _consegna(cid):
    c = db.session.get(Consegna, cid)
    if c is None:
        abort(404)
    return c


def _mailto(c):
    if not c.utente.email:
        return None
    oggetto = f"Correzione esercizio del {ora_italiana(c.consegnata, '%d/%m/%Y')} — MASTERSAPSTYLE Academy"
    corpo = f"Ciao {c.utente.nome},\n\n{c.risposta or ''}\n"
    if c.voto:
        corpo += f"\nValutazione: {c.voto}\n"
    corpo += f"\nTrovi la correzione anche nella tua area: {url_for('allievo.vedi', cid=c.id, _external=True)}\n"
    return f"mailto:{quote(c.utente.email)}?subject={quote(oggetto)}&body={quote(corpo[:1800])}"


@bp.route("/consegna/<int:cid>", methods=["GET", "POST"])
def consegna(cid):
    c = _consegna(cid)
    if request.method == "POST":
        c.risposta = (request.form.get("risposta") or "").strip()[:20000]
        c.voto = (request.form.get("voto") or "").strip()[:30]
        if request.form.get("azione") == "genera":
            # correttore digitale: bozza di correzione dai numeri di controllo; non invia nulla all'allievo
            testo, voto = esito_automatico(report(c.dati, c.esercizio), c.utente.nome)
            if c.risposta and "CORREZIONE AUTOMATICA" not in c.risposta:
                testo += "\n" + c.risposta
            elif c.risposta:
                testo = c.risposta   # già generata: non la duplico, resta quella (con le modifiche del docente)
            c.risposta = testo[:20000]
            if voto and not c.voto:
                c.voto = voto
            db.session.commit()
            flash("Correzione automatica generata come BOZZA: leggila, scrivi il tuo commento in fondo e premi «Invia la correzione». L'allievo non la vede ancora.", "ok")
            return redirect(url_for("docente.consegna", cid=cid))
        if request.form.get("azione") == "invia":
            if c.stato != "corretta" or request.form.get("rinvia"):
                c.letta = False
            c.stato, c.corretta_il = "corretta", adesso()
            flash("Correzione inviata: l'allievo la trova nella sua area.", "ok")
        else:
            flash("Bozza salvata (l'allievo non la vede ancora).", "ok")
        db.session.commit()
        return redirect(url_for("docente.consegna", cid=cid))
    r = report(c.dati, c.esercizio)
    return render_template("docente/consegna.html", c=c, r=r, mailto=_mailto(c), esercizio=ESERCIZI.get(c.esercizio, ESERCIZI["libero"]),
                           costo=costo(c.secondi_collegato, c.utente.tariffa()))


@bp.route("/consegna/<int:cid>/stampa")
def stampa(cid):
    c = _consegna(cid)
    r = report(c.dati, c.esercizio)
    return render_template("docente/stampa.html", c=c, r=r, esercizio=ESERCIZI.get(c.esercizio, ESERCIZI["libero"]),
                           costo=costo(c.secondi_collegato, c.utente.tariffa()), stampato=adesso())


@bp.route("/consegna/<int:cid>/backup.json")
def backup(cid):
    c = _consegna(cid)
    nome = f"consegna-{c.id}-{c.utente.username}-{c.versione}.json"
    return Response(c.dati, mimetype="application/json", headers={"Content-Disposition": f'attachment; filename="{nome}"'})


@bp.route("/rfid")
def rfid_pannello():
    """Lavori del blocco RFID (INT10): chi ha lavorato, a che punto è, quanto tempo, anomalie, invio al docente."""
    import json as _j
    from ...db import Sessione, StatoLavoro
    from ..portale import INT10_SLOT
    passi = [("configured", "Antenne"), ("linked", "Associazioni"), ("received", "101 entrata"), ("stored", "Stoccaggio"),
             ("inventory", "Inventario"), ("shipped", "601 uscita"), ("final", "Prova")]
    righe = []
    for r in StatoLavoro.query.filter_by(versione=INT10_SLOT).order_by(StatoLavoro.aggiornato.desc()).all():
        u = Utente.query.get(r.utente_id)
        try:
            blob = _j.loads(r.dati)
            st = _j.loads(blob.get("stato") or "{}")
        except ValueError:
            continue
        log = st.get("log") or []
        fatti = [bool(st.get(k)) for k, _ in passi]
        sec = sum(x.secondi_attivi for x in Sessione.query.filter_by(utente_id=r.utente_id, ultima_pagina="int10-rfid").all())
        righe.append({"u": u, "fatti": fatti, "n": sum(fatti), "anomalie": sum(1 for x in log if "ANOMALIA" in x or "BLOCCATO" in x),
                      "risposte": len(st.get("answers") or {}), "secondi": sec, "aggiornato": r.aggiornato, "inviato": blob.get("inviato")})
    inizio = {x.id for x in Utente.query.filter_by(ruolo="allievo").all()} - {x["u"].id for x in righe if x["u"]}
    mai = Utente.query.filter(Utente.id.in_(inizio)).order_by(Utente.nome).all() if inizio else []
    return render_template("docente/rfid.html", righe=righe, passi=[n for _, n in passi], mai=mai)


@bp.route("/regex")
def regex_pannello():
    """Lavori del blocco REGEX (INT11): per ogni allievo lezioni fatte, esercizi giusti, tentativi sbagliati, tempo, invio; dettaglio con le regole scritte."""
    import json as _j
    from ...db import Sessione, StatoLavoro
    from ..portale import INT11_SLOT
    righe = []
    for r in StatoLavoro.query.filter_by(versione=INT11_SLOT).order_by(StatoLavoro.aggiornato.desc()).all():
        u = Utente.query.get(r.utente_id)
        try:
            blob = _j.loads(r.dati)
            st = _j.loads(blob.get("stato") or "{}")
        except ValueError:
            continue
        ex = st.get("ex") or {}
        sec = sum(x.secondi_attivi for x in Sessione.query.filter_by(utente_id=r.utente_id, ultima_pagina="int11-regex").all())
        righe.append({"u": u, "lez": st.get("lez") or [], "ok": st.get("n_ok", 0), "tot": st.get("n_tot", 0), "err": st.get("err", 0),
                      "aiuti": st.get("aiuti", 0), "secondi": sec, "aggiornato": r.aggiornato, "inviato": blob.get("inviato"),
                      "dettaglio": sorted((k, v) for k, v in ex.items() if isinstance(v, dict))})
    inizio = {x.id for x in Utente.query.filter_by(ruolo="allievo").all()} - {x["u"].id for x in righe if x["u"]}
    mai = Utente.query.filter(Utente.id.in_(inizio)).order_by(Utente.nome).all() if inizio else []
    return render_template("docente/regex.html", righe=righe, mai=mai)


@bp.route("/laboratori-magazzino")
def laboratori_brevi():
    """Laboratori brevi INT01-INT09: per ogni allievo passi fatti, tentativi, tempo, risposte e relazione da leggere."""
    from ..privati import laboratori as lab
    righe = {}
    for r in StatoLavoro.query.filter(StatoLavoro.versione.like("w5int-%")).order_by(StatoLavoro.aggiornato.desc()).all():
        nome = r.versione[6:]
        x = lab.riepilogo(nome, r.dati) if nome in lab.LAB else None
        u = Utente.query.get(r.utente_id)
        if x is None or u is None:
            continue
        x.update(aggiornato=r.aggiornato, secondi=lab.secondi(u.id, nome))
        righe.setdefault(u.id, {"u": u, "lab": {}})["lab"][nome] = x
    return render_template("docente/laboratori_brevi.html", righe=list(righe.values()), elenco=lab.LAB)


@bp.route("/varco")
def varco_pannello():
    """Lavori del varco RFID operativo (INT10): passi completati, anomalie, tempo, invio; dettaglio con il registro degli eventi."""
    import json as _j
    from ...db import Sessione, StatoLavoro
    from ..portale import INT10V_SLOT
    righe = []
    for r in StatoLavoro.query.filter_by(versione=INT10V_SLOT).order_by(StatoLavoro.aggiornato.desc()).all():
        u = Utente.query.get(r.utente_id)
        try:
            blob = _j.loads(r.dati)
            st = _j.loads(blob.get("stato") or "{}")
        except ValueError:
            continue
        sec = sum(x.secondi_attivi for x in Sessione.query.filter_by(utente_id=r.utente_id, ultima_pagina="int10-varco").all())
        righe.append({"u": u, "lez": st.get("lez") or [], "ok": st.get("n_fatti", 0), "tot": st.get("n_tot", 0), "err": st.get("err", 0),
                      "warn": st.get("warn", 0), "mov": len(st.get("mov") or []), "secondi": sec, "aggiornato": r.aggiornato,
                      "inviato": blob.get("inviato"), "eventi": (st.get("ev") or [])[-40:]})
    inizio = {x.id for x in Utente.query.filter_by(ruolo="allievo").all()} - {x["u"].id for x in righe if x["u"]}
    mai = Utente.query.filter(Utente.id.in_(inizio)).order_by(Utente.nome).all() if inizio else []
    return render_template("docente/varco.html", righe=righe, mai=mai)


@bp.route("/tempi")
def tempi_pagina():
    dal_s, al_s = request.args.get("dal") or "", request.args.get("al") or ""
    righe = righe_allievi(_data(dal_s), _data(al_s, fine=True))
    if request.args.get("formato") == "csv":
        buf = io.StringIO()
        w = csv.writer(buf, delimiter=";")
        w.writerow(["Allievo", "Nome utente", "Sessioni", "Ore", "Minuti totali", "Costo orario €", "Costo €", "Ultimo accesso"])
        for x in righe:
            w.writerow([x["u"].nome, x["u"].username, x["sessioni"], f"{x['secondi'] / 3600:.2f}".replace(".", ","),
                        x["secondi"] // 60, f"{x['tariffa']:.2f}".replace(".", ","), f"{x['costo']:.2f}".replace(".", ","),
                        ora_italiana(x["u"].ultimo_accesso)])
        nome = f"tempi-collegamento{('-dal-' + dal_s) if dal_s else ''}{('-al-' + al_s) if al_s else ''}.csv"
        return Response("﻿" + buf.getvalue(), mimetype="text/csv", headers={"Content-Disposition": f'attachment; filename="{nome}"'})
    return render_template("docente/tempi.html", righe=righe, dal=dal_s, al=al_s,
                           tot_secondi=sum(x["secondi"] for x in righe), tot_costo=round(sum(x["costo"] for x in righe), 2))


@bp.route("/impostazioni", methods=["GET", "POST"])
def impostazioni():
    if request.method == "POST":
        try:
            v = _costo_form(request.form.get("costo_orario")) or 0.0
        except ValueError as e:
            flash(str(e), "errore")
            return redirect(url_for("docente.impostazioni"))
        imp = db.session.get(Impostazione, "costo_orario") or Impostazione(chiave="costo_orario", valore="0")
        imp.valore = f"{v:.2f}"
        db.session.add(imp)
        db.session.commit()
        flash("Costo orario generale salvato.", "ok")
        return redirect(url_for("docente.pannello"))
    return render_template("docente/impostazioni.html", tariffa=costo_orario_generale(), u=utente_corrente())


def _riassunto(stato):
    if stato is None:
        return None
    try:
        ind = report_lavoro(stato.dati)["indicatori"]
    except Exception:  # noqa: BLE001
        ind = {}
    return {"scritture": ind.get("scritture", 0), "ultima": ind.get("ultima_data", ""), "aggiornato": stato.aggiornato}


def copia_lavoro(da, a, versione, motivo):
    """Il lavoro di «da» diventa il lavoro di «a» (il precedente di «a» va in archivio). Ritorna False se «da» non ha lavoro."""
    sorgente = StatoLavoro.query.filter_by(utente_id=da.id, versione=versione).first()
    if sorgente is None:
        return False
    dest = StatoLavoro.query.filter_by(utente_id=a.id, versione=versione).first()
    if dest is None:
        db.session.add(StatoLavoro(utente_id=a.id, versione=versione, dati=sorgente.dati, rev=1))
    elif dest.dati != sorgente.dati:
        db.session.add(ArchivioLavoro(utente_id=a.id, versione=versione, dati=dest.dati, motivo=motivo[:200]))
        dest.dati, dest.rev, dest.aggiornato = sorgente.dati, dest.rev + 1, adesso()
    return True


@bp.route("/passa", methods=["GET", "POST"])
def passa():
    """Passa il comando: il lavoro del docente va a uno o più allievi (o quello di un allievo al docente)."""
    io = utente_corrente()
    allievi = Utente.query.filter_by(ruolo="allievo", attivo=True).order_by(Utente.nome).all()
    versione = request.values.get("versione") if request.values.get("versione") in LAVORI else "erp-ft"
    if request.method == "POST":
        verso = request.form.get("verso")
        if verso == "a_allievi":
            scelti = [u for u in allievi if str(u.id) in request.form.getlist("allievi")]
            if not scelti:
                flash("Scegli almeno un allievo.", "errore")
            elif not StatoLavoro.query.filter_by(utente_id=io.id, versione=versione).first():
                flash(f"Non hai ancora lavoro salvato nella versione {versione}.", "errore")
            else:
                for u in scelti:
                    copia_lavoro(io, u, versione, f"sostituito dal lavoro del docente {ora_italiana(adesso())}")
                db.session.commit()
                flash(f"Lavoro passato a {', '.join(u.nome for u in scelti)}: alla prossima pagina che aprono riprendono da qui, "
                      "e la finestra «Esercizio passo passo» riparte dal passo giusto.", "ok")
                return redirect(url_for("docente.passa", versione=versione))
        elif verso == "da_allievo":
            u = next((x for x in allievi if str(x.id) == request.form.get("allievo")), None)
            if u is None:
                flash("Scegli l'allievo.", "errore")
            elif not copia_lavoro(u, io, versione, f"sostituito dal lavoro di {u.nome} {ora_italiana(adesso())}"):
                flash(f"{u.nome} non ha ancora lavoro salvato nella versione {versione}.", "errore")
            else:
                db.session.commit()
                flash(f"Ora il tuo simulatore ha il lavoro di {u.nome}. Il tuo precedente è in archivio.", "ok")
                return redirect(url_for("docente.passa", versione=versione))
    mio = _riassunto(StatoLavoro.query.filter_by(utente_id=io.id, versione=versione).first())
    righe = [{"u": u, "lavoro": _riassunto(StatoLavoro.query.filter_by(utente_id=u.id, versione=versione).first())} for u in allievi]
    uid_archivio = request.args.get("allievo", type=int)
    if uid_archivio:      # tutte le copie di un allievo, comprese quelle automatiche
        archivio = ArchivioLavoro.query.filter_by(utente_id=uid_archivio).order_by(ArchivioLavoro.creato.desc(), ArchivioLavoro.id.desc()).limit(60).all()
    else:                 # le copie automatiche non affollano l'elenco generale
        archivio = (ArchivioLavoro.query.filter(~ArchivioLavoro.motivo.like("copia automatica%"))
                    .order_by(ArchivioLavoro.creato.desc(), ArchivioLavoro.id.desc()).limit(20).all())
    nomi = {u.id: u.nome for u in Utente.query.all()}
    return render_template("docente/passa.html", versione=versione, versioni=LAVORI, mio=mio, righe=righe, archivio=archivio, nomi=nomi,
                           allievi=allievi, uid_archivio=uid_archivio)


@bp.route("/archivio/<int:aid>/ripristina", methods=["POST"])
def ripristina(aid):
    a = db.session.get(ArchivioLavoro, aid)
    if a is None:
        abort(404)
    u = db.session.get(Utente, a.utente_id)
    dest = StatoLavoro.query.filter_by(utente_id=a.utente_id, versione=a.versione).first()
    if dest is None:
        db.session.add(StatoLavoro(utente_id=a.utente_id, versione=a.versione, dati=a.dati, rev=1))
    else:
        db.session.add(ArchivioLavoro(utente_id=a.utente_id, versione=a.versione, dati=dest.dati, motivo=f"prima del ripristino {ora_italiana(adesso())}"))
        import json
        from .pulizia import segna
        try:
            dati = json.dumps(segna(json.loads(a.dati), "ripristino dall'archivio"), ensure_ascii=False, separators=(",", ":"))
        except (ValueError, TypeError, AttributeError):
            dati = a.dati
        dest.dati, dest.rev, dest.aggiornato = dati, dest.rev + 1, adesso()
    db.session.commit()
    flash(f"Ripristinato il lavoro di {u.nome} del {ora_italiana(a.creato)}.", "ok")
    return redirect(url_for("docente.passa", versione=a.versione))


@bp.route("/allievo/<int:uid>/premi", methods=["GET", "POST"])
def premi(uid):
    import json
    from ...accesso import csrf_token
    u = Utente.query.filter_by(id=uid, ruolo="allievo").first_or_404()
    tipi = {"angelo": "Angelo della perseveranza", "livello": "Livello superato", "coppa": "Campione di professionalità", "fenice": "Premio Fenice"}
    if request.method == "POST":
        tipo = request.form.get("tipo")
        messaggio = request.form.get("messaggio", "").strip()
        if tipo not in tipi or not messaggio or len(messaggio) > 240:
            abort(400)
        key = "premio-%s-%s" % (uid, secrets.token_hex(10))
        db.session.add(Impostazione(chiave=key, valore=json.dumps(dict(tipo=tipo, titolo=tipi[tipo], messaggio=messaggio, letto=False, data=adesso().isoformat()), ensure_ascii=False)))
        db.session.commit()
        flash("Riconoscimento salvato per l'allievo.")
        return redirect(url_for("docente.premi", uid=uid))
    from collections import Counter
    eventi = DiarioAzione.query.filter_by(utente_id=uid).order_by(DiarioAzione.quando.desc()).limit(5000).all()
    gruppi = {}
    for e in eventi:
        if e.passo:
            gruppi.setdefault(e.passo, Counter())[e.tipo] += 1
    righe = sorted(gruppi.items(), key=lambda x: (-x[1]["errore"], -x[1]["clic"], x[0]))
    storico = [(p.chiave, json.loads(p.valore)) for p in Impostazione.query.filter(Impostazione.chiave.like("premio-%s-%%" % uid)).all()]
    return render_template("docente/premi.html", u=u, tipi=tipi, righe=righe, storico=storico, csrf=csrf_token(), n_eventi=len(eventi))


@bp.route("/master-talent")
@bp.route("/master-talent/<int:uid>")
def master_talent(uid=None):
    """Orientamento didattico riservato: evidenze, non giudizi di idoneità."""
    utenti = Utente.query.filter_by(ruolo="allievo").order_by(Utente.nome).all()
    u = _allievo(uid) if uid is not None else None
    aree = [
        ("Marketing", r"marketing|campagna|lead|prospect"),
        ("Commerciale", r"va0[123]|ordine cliente|ordini clienti|commerciale|vendit"),
        ("Acquisti", r"me2[123]n|acquist|approvvigion|fornitor"),
        ("Magazzino", r"magazzin|ubicazion|inventar|picking|lt10|rf\b|unità di carico"),
        ("Logistica", r"spedizion|trasport|camion|consegn|vl0[123]|ddt"),
        ("Produzione", r"co0[123]|co11n|produzion|lavorazion|semilavorat"),
        ("Pianificazione", r"budget|bpc|fabbisogn|pianific|mrp"),
        ("Amministrazione", r"fattur|miro|document|protocol"),
        ("Ragioneria", r"contabil|bilancio|cespit|riscont|ratei|iva|mastrin|assestament"),
        ("Finanza", r"banc|incass|pagament|mutu|finanzi|tesorer"),
        ("Controllo di gestione", r"ck11n|ck24|costo standard|controllo di gestione|scostament|margine"),
        ("Estero", r"estero|internazional|dogan|export|importazion"),
    ]
    def area(t):
        return next((n for n, pat in aree if re.search(pat, t, re.I)), "Non classificato")
    righe = {n: dict(auto=0, mano=0, errori=[], altri=0) for n, _ in aree}
    righe["Non classificato"] = dict(auto=0, mano=0, errori=[], altri=0)
    guide = []
    if u:
        guide = AvanzamentoGuida.query.filter_by(utente_id=u.id).all()
        visti = set()
        for g in guide:
            for k, v in (g.passi or {}).items():
                if not isinstance(v, dict) or v.get("stato") not in ("auto", "mano"):
                    continue
                titolo = str(v.get("titolo") or "")
                gruppo = str(v.get("gruppo") or "")
                chiave = (g.esercizio, titolo or k, gruppo)
                if chiave in visti:
                    continue
                visti.add(chiave)
                righe[area(titolo + " " + gruppo)][v["stato"]] += 1
        for e in DiarioAzione.query.filter_by(utente_id=u.id, tipo="errore").order_by(DiarioAzione.id).yield_per(500):
            t = str(e.testo or "")
            a = area(t + " " + str(e.pagina or ""))
            # Non attribuire automaticamente colpe: anche i rifiuti possono dipendere dal software.
            if re.search(r"non valid|insufficien|obbligator|non trov|non consent|supera|mancante|selezion|inserire|impossibile", t, re.I) and not re.search(r"successo|correttamente|riuscit|registrat[oa] con|trasmess[oa] con", t, re.I):
                righe[a]["errori"].append(t)
            else:
                righe[a]["altri"] += 1
    for n, d in righe.items():
        d["distinti"] = len(set(d["errori"]))
        d["esempi"] = list(dict.fromkeys(d["errori"]))[:12]
        d["stato"] = ("Da verificare con il docente" if d["errori"] else
                      "Segnale favorevole preliminare" if d["auto"] >= 3 else
                      "Evidenza limitata" if d["auto"] or d["mano"] else "Non valutabile")
    risposta = Response(render_template("docente/master_talent.html", utenti=utenti, u=u, righe=righe, guide=guide))
    risposta.headers["Cache-Control"] = "private, no-store"
    return risposta
