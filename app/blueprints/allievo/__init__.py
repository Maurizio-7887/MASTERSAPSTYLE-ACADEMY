"""Blueprint «Allievo» — la mia area: tempo di collegamento, lavoro salvato, consegne e risposte del docente."""
import json
from datetime import datetime, timedelta, timezone

from flask import Blueprint, abort, flash, redirect, render_template, request, url_for

from ...accesso import guida_autorizzata, utente_corrente
from ...db import ROMA, Consegna, Sessione, StatoLavoro, db
from ...esercizi import ESERCIZI, scelte
from ...pagine import LAB_SLOTS, VERSIONI

LAVORI = {**VERSIONI, **{k: 'Laboratorio ' + v for k, v in LAB_SLOTS.items()}}   # dove si può consegnare
from ...report import report

bp = Blueprint("allievo", __name__, url_prefix="/area", template_folder="templates")


def inizio_oggi_utc():
    oggi = datetime.now(ROMA).replace(hour=0, minute=0, second=0, microsecond=0)
    return oggi.astimezone(timezone.utc).replace(tzinfo=None)


def riepilogo_lavori(u):
    out = []
    for s in StatoLavoro.query.filter_by(utente_id=u.id).order_by(StatoLavoro.versione).all():
        try:
            ind = report(s.dati)["indicatori"]
        except Exception:  # noqa: BLE001 — uno stato rovinato non deve bloccare la pagina
            ind = {}
        out.append({"versione": s.versione, "aggiornato": s.aggiornato, "scritture": ind.get("scritture", 0),
                    "ultima_data": ind.get("ultima_data", "")})
    return out


@bp.route("/")
def area():
    u = utente_corrente()
    if u.docente:
        return redirect(url_for("docente.pannello"))
    oggi = int(db.session.query(db.func.coalesce(db.func.sum(Sessione.secondi_attivi), 0))
               .filter(Sessione.utente_id == u.id, Sessione.ultimo >= inizio_oggi_utc()).scalar() or 0)
    sessioni = u.sessioni.order_by(Sessione.inizio.desc()).limit(10).all()
    consegne = u.consegne.order_by(Consegna.consegnata.desc()).all()
    return render_template("allievo/area.html", u=u, totale=u.secondi_totali(), oggi=oggi, sessioni=sessioni,
                           consegne=consegne, lavori=riepilogo_lavori(u), versioni=VERSIONI, esercizi=ESERCIZI,
                           nuove=sum(1 for c in consegne if c.stato == "corretta" and not c.letta))


@bp.route("/consegna", methods=["GET", "POST"])
def consegna():
    u = utente_corrente()
    lavori = {s.versione: s for s in StatoLavoro.query.filter_by(utente_id=u.id).all()}
    if request.method == "POST":
        versione = request.form.get("versione")
        esercizio = request.form.get("esercizio") or "libero"
        nota = (request.form.get("nota") or "").strip()[:4000]
        if versione not in LAVORI or esercizio not in ESERCIZI:
            abort(400)
        dati = None
        f = request.files.get("backup")
        if f and f.filename and not u.docente:
            flash("Si consegna solo il lavoro fatto online: i file salvati sul computer non vengono accettati. Lavora nel simulatore del portale e poi consegna.", "errore")
            return redirect(url_for("allievo.consegna"))
        if f and f.filename:
            try:
                testo = f.read().decode("utf-8")
                obj = json.loads(testo)
                st = obj.get("stato", obj) if isinstance(obj, dict) else None
                if not isinstance(st, dict) or "registrazioni" not in st:
                    raise ValueError
                dati = json.dumps(st, ensure_ascii=False)
            except (ValueError, UnicodeDecodeError):
                flash("Il file caricato non è un backup JSON del simulatore.", "errore")
                return redirect(url_for("allievo.consegna"))
        elif versione in lavori:
            dati = lavori[versione].dati
        if not dati:
            flash(f"Nella versione {versione} non c'è ancora lavoro salvato: apri il simulatore, lavora e poi consegna.", "errore")
            return redirect(url_for("allievo.consegna"))
        c = Consegna(utente_id=u.id, versione=versione, esercizio=esercizio, nota=nota, dati=dati,
                     secondi_collegato=u.secondi_totali())
        db.session.add(c)
        db.session.commit()
        flash("Consegna inviata al docente. Riceverai qui la sua risposta.", "ok")
        return redirect(url_for("allievo.vedi", cid=c.id))
    # Nuove consegne sull'integrato; disponibili gli slot storici solo se già salvati.
    visibili = {"erp-ft": "Sistema integrato"}
    visibili.update({v: "Archivio storico · " + LAVORI[v] for v in lavori if v != "erp-ft" and v in LAVORI})
    return render_template("allievo/consegna.html", lavori=riepilogo_lavori(u), versioni=visibili,
                           scelte={v: [x for x in scelte(v) if not x[0].startswith("coo-") or guida_autorizzata(u, x[0])] for v in visibili})


@bp.route("/consegna/<int:cid>")
def vedi(cid):
    u = utente_corrente()
    c = db.session.get(Consegna, cid)
    if c is None or (c.utente_id != u.id and not u.docente):
        abort(404)
    if u.docente:
        return redirect(url_for("docente.consegna", cid=cid))
    if c.stato == "corretta" and not c.letta:
        c.letta = True
        db.session.commit()
    ind = report(c.dati, c.esercizio)["indicatori"]
    from ...report import carica
    s = carica(c.dati)
    wm = s.get("wm") or {}
    sped = s.get("sped") or {}
    tasks = wm.get("compiti") or []
    logistica = c.esercizio in ("dicembre-magazzino", "dicembre-wms")
    numeri = [
        ("Movimenti materiali registrati", len(s.get("movimenti") or [])),
        ("Compiti RF confermati", sum(t.get("stato") == "confermato" for t in tasks)),
        ("Compiti RF aperti", sum(t.get("stato") == "aperto" for t in tasks)),
        ("Compiti RF annullati", sum(t.get("stato") == "annullato" for t in tasks)),
        ("Colli registrati", len(sped.get("colli") or [])),
        ("Trasporti partiti", sum(bool(t.get("partenza")) for t in sped.get("trasporti") or [])),
        ("Inventari chiusi", sum(t.get("stato") == "chiuso" for t in wm.get("inventari") or [])),
        ("Consegne con uscita merci", sum(bool(t.get("pgi")) for t in s.get("consegne") or [])),
    ]
    return render_template("allievo/vedi.html", c=c, ind=ind, esercizio=ESERCIZI.get(c.esercizio, ESERCIZI["libero"]), logistica=logistica, numeri=numeri, giacenze=s.get("giacenze") or {})


@bp.get("/relazione")
def relazione():
    from ...report import carica
    u = utente_corrente()
    if not u or u.docente:
        abort(403)
    versione = request.args.get("versione", "erp-ft")
    cid = request.args.get("cid", type=int)
    if cid is not None:
        lavoro = Consegna.query.filter_by(id=cid, utente_id=u.id).first_or_404()
    else:
        lavoro = StatoLavoro.query.filter_by(utente_id=u.id, versione=versione).first_or_404()
    s = carica(lavoro.dati)
    wm = s.get("wm") or {}
    sped = s.get("sped") or {}
    sezioni = [
        ("Movimenti materiali", "Registrare entrate, consumi, uscite e rettifiche delle scorte.", s.get("movimenti") or [], ["data","tipo","mov","mat","qta","ordine","numero"]),
        ("Compiti di magazzino", "Tracciare la movimentazione fisica; solo i compiti confermati attestano l'esecuzione.", wm.get("compiti") or [], ["numero","id","tipo","mat","qta","da","a","udc","stato","confermato","motivo"]),
        ("Colli e imballaggio", "Identificare e rendere tracciabili le unità di spedizione.", sped.get("colli") or [], ["sscc","consegna","mat","qta","data","caricato"]),
        ("Trasporti", "Organizzare il carico e la partenza delle merci.", sped.get("trasporti") or [], ["numero","consegne","partenza"]),
        ("Inventari", "Confrontare le quantità fisiche con quelle contabili.", wm.get("inventari") or [], ["numero","data","stato","righe"]),
        ("Scritture contabili", "Documentare gli effetti economici e patrimoniali delle operazioni.", s.get("registrazioni") or [], ["data","tipo","descrizione","righe"]),
    ]
    return render_template("allievo/relazione.html", u=u, lavoro=lavoro, data_report=lavoro.consegnata if cid is not None else lavoro.aggiornato, sezioni=sezioni, giacenze=s.get("giacenze") or {})
