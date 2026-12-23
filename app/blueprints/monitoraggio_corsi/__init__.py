"""Blueprint «Monitoraggio allievi» — chi è al lavoro, su quale programma, a che fase è arrivato e che cosa gli manca.

Un allievo per riga; dentro, tutti i corsi del portale e gli altri programmi (Payroll, Hospitality, Executive Assistant).
Solo lettura del lavoro degli allievi: l'unica cosa che si scrive è il collegamento fra account decisa dal docente.
"""
import csv
import io

from flask import Blueprint, Response, abort, flash, redirect, render_template, request, url_for

from ...accesso import solo_docente
from ...db import Utente, db, ora_italiana
from ..docente import CORSI_AULA
from . import fonti, servizi
from .modelli import MonitorCollegamento

bp = Blueprint("monitoraggio_corsi", __name__, url_prefix="/docente/monitoraggio", template_folder="templates")
bp.before_request(solo_docente(lambda: None))


def _filtra(righe):
    f = {k: (request.args.get(k) or "").strip() for k in ("q", "programma", "corso", "classe", "stato", "disattivi")}
    out = []
    for r in righe:
        if not r["attivo"] and not f["disattivi"]:
            continue
        if f["q"] and f["q"].lower() not in f"{r['nome']} {r['username']} {r['email']}".lower():
            continue
        if f["programma"] and f["programma"] not in {v["prog"] for v in r["voci"]}:
            continue
        if f["corso"] and f["corso"] not in (r["corsi"] or ()):
            continue
        if f["classe"] and f["classe"] not in r["classi"]:
            continue
        if f["stato"] and r["stato"] != f["stato"]:
            continue
        out.append(r)
    ordine = {"adesso": 0, "corso": 1, "fermo": 2, "mai": 3, "finito": 4}
    return sorted(out, key=lambda r: (ordine[r["stato"]], r["nome"].lower())), f


@bp.get("/")
def elenco():
    tutte, liberi, dati = servizi.righe()
    righe, f = _filtra(tutte)
    if request.args.get("formato") == "csv":
        return _csv(righe)
    attive = [r for r in tutte if r["attivo"]]
    return render_template("monitoraggio_corsi/elenco.html", righe=righe, f=f, dati=dati, da_collegare=sum(1 for a in liberi if not a["separato"]),
                           conta={s: sum(r["stato"] == s for r in attive) for s in servizi.STATI}, STATI=servizi.STATI, NOMI=servizi.NOMI,
                           CORSI=CORSI_AULA, classi=sorted({c for r in tutte for c in r["classi"]}))


def _cella(v):
    """Excel non deve eseguire come formula un testo scritto da altri."""
    v = "" if v is None else str(v)
    return "'" + v if v[:1] in ("=", "+", "-", "@", "\t", "\r") else v


def _csv(righe):
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=";")
    w.writerow(["Allievo", "Nome utente", "Email", "Classe", "Stato", "Programma", "Corso", "Fase attuale", "Passo", "Fasi totali", "Fasi fatte",
                "Fasi mancanti", "Avanzamento %", "Ultima attività nel corso", "Ultima attività", "Ore totali dell'allievo", "In uso"])
    for r in righe:
        for v in r["voci"] or [None]:
            base = [r["nome"], r["username"], r["email"], ", ".join(r["classi"]), servizi.STATI[r["stato"]].lstrip("🟢✅ ")]
            corso = [v["nome"], v["titolo"], v["passo"], v["posizione"] + 1 if v["totale"] else "", v["totale"] or "", v["fatti"], v["mancanti"],
                     v["percento"], ora_italiana(v["ultima"]) if v["ultima"] else "mai"] if v else ["", "Nessun corso iniziato"] + [""] * 7
            uso = r["uso"] and v and r["uso"]["check"] == v["check"] and r["uso"]["titolo"] == v["titolo"]
            w.writerow([_cella(x) for x in base + corso] + [ora_italiana(r["ultima"]) if r["ultima"] else "mai", f"{r['secondi'] / 3600:.2f}".replace(".", ","),
                        ("adesso" if r["uso"]["adesso"] else "ultimo usato") if uso else ""])
    return Response("\ufeff" + buf.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": "attachment; filename=monitoraggio-allievi.csv", "Cache-Control": "no-store"})


@bp.get("/allievo/<int:uid>")
def scheda(uid):
    righe, _, dati = servizi.righe(solo=uid)
    if not righe:
        abort(404)
    r = righe[0]
    esterni = {}
    for v in r["voci"]:
        if v.get("chiave") and (v["prog"], v["chiave"]) not in esterni:
            esterni[(v["prog"], v["chiave"])] = fonti.dettaglio(v["prog"], v["chiave"])[0]
    for v in r["voci"]:
        a = esterni.get((v["prog"], v.get("chiave")))
        if a:
            v["fasi"] = next((p.get("fasi") for p in a.get("percorsi") or [] if p.get("codice") == v["codice"]), None)
        v["elenco"] = servizi.fasi(uid, v)
    return render_template("monitoraggio_corsi/scheda.html", r=r, dati=dati, STATI=servizi.STATI)


@bp.get("/programma/<prog>/<chiave>")
def programma(prog, chiave):
    """⚡ Check di un account di un altro programma: dov'è arrivato, fasi e ultime azioni."""
    if prog not in fonti.PROGRAMMI:
        abort(404)
    a, errore = fonti.dettaglio(prog, chiave)
    if a is None:
        flash(errore or "Account non trovato.", "warn")
        return redirect(url_for(".elenco"))
    utenti = Utente.query.filter_by(ruolo="allievo").order_by(Utente.nome).all()
    legati, _ = servizi.abbina(utenti, {prog: {"righe": (fonti.tutti()[prog]["righe"] or [a])}})
    uid = next((u for u, lista in legati.items() if any(x["chiave"] == a["chiave"] for x in lista)), None)
    voci = servizi.voci_esterne(a)
    for v in voci:
        v["elenco"] = servizi.fasi(None, v)
    return render_template("monitoraggio_corsi/programma.html", a=a, voci=voci, errore=errore, nome=servizi.NOMI[prog], icona=servizi.ICONE[prog],
                           uso=servizi.in_uso(uid, voci, None), u=db.session.get(Utente, uid) if uid else None)


@bp.route("/collegamenti", methods=["GET", "POST"])
def collegamenti():
    """Quale account degli altri programmi appartiene a quale allievo: propone, decide il docente."""
    if request.method == "POST":
        prog, chiave, scelta = request.form.get("programma"), (request.form.get("chiave") or "")[:60], request.form.get("utente") or ""
        if prog not in fonti.PROGRAMMI or not chiave:
            abort(400)
        c = MonitorCollegamento.query.filter_by(programma=prog, chiave=chiave).first()
        if scelta == "auto":
            if c:
                db.session.delete(c)
        else:
            uid = int(scelta) if scelta.isdigit() else None
            if scelta != "separato" and (uid is None or Utente.query.filter_by(id=uid, ruolo="allievo").first() is None):
                abort(400)
            if c is None:
                c = MonitorCollegamento(programma=prog, chiave=chiave)
                db.session.add(c)
            c.utente_id = uid
        db.session.commit()
        flash("Collegamento salvato. Il lavoro degli allievi non è stato toccato.", "ok")
        return redirect(url_for(".collegamenti"))
    utenti = Utente.query.filter_by(ruolo="allievo").order_by(Utente.nome).all()
    dati = fonti.tutti()
    legati, liberi = servizi.abbina(utenti, dati)
    per_id = {u.id: u for u in utenti}
    collegati = [{**a, "u": per_id[uid]} for uid, lista in legati.items() for a in lista]
    return render_template("monitoraggio_corsi/collegamenti.html", utenti=utenti, dati=dati, NOMI=servizi.NOMI,
                           liberi=sorted(liberi, key=lambda a: (a["separato"], a["proposta"] is None, a["nome"].lower())),
                           collegati=sorted(collegati, key=lambda a: a["u"].nome.lower()))
