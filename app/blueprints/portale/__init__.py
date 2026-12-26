"""Blueprint «Portale» — pagina iniziale, materiali e pagina unica di verifica."""
import json

from flask import Blueprint, Response, abort, g, jsonify, redirect, render_template, request, send_from_directory, url_for, session

from ...accesso import corsi_assegnati, guida_autorizzata, utente_corrente
from ...pagine import ATTIVITA, MODULI, VERSIONI, app_modulo, modulo
from ...simulatore import STATIC, mappa_url, meta

bp = Blueprint("portale", __name__, template_folder="templates", static_folder="static", static_url_path="/static/portale")

MATERIALI = [
    {"file": "Esercitazione_Completa_FORMAS.pdf", "titolo": "Esercitazione completa — Firenze e FORMAS Pistoia (PDF)",
     "testo": "Caso principale, UF 8–11 e laboratori dei comandi: dati simulati, verifiche e mappa di copertura."},
    {"file": "Esercitazione_Completa_FORMAS.md", "titolo": "Esercitazione completa — sorgente modificabile",
     "testo": "Testo modificabile della stessa esercitazione, generato dalle guide del programma."},
    {"file": "Esercitazione_Dicembre_2026.docx", "titolo": "Dicembre 2026: dalla costituzione alla riapertura (Word)",
     "testo": "Gli stessi 199 passi della finestra «Esercizio passo passo»: ciclo CO, BPC, semaforo di disponibilità, chiusura e riapertura di gennaio, partitari, amministratore e scontrini, estero. I 21 passi nuovi sono segnati «NUOVO»."},
    {"file": "Esercitazione_Dicembre_2026.pdf", "titolo": "Dicembre 2026: dalla costituzione alla riapertura (PDF)",
     "testo": "Versione stampabile del testo Word."},
    {"file": "Esercitazione_Dicembre_Magazzino.docx", "titolo": "Dicembre in magazzino — per magazzinieri, senza ragioneria (Word)",
     "testo": "Gli stessi passi della finestra «Esercizio passo passo» della versione magazzino: vendite, acquisti, produzione e WMS."},
    {"file": "Esercitazione_Dicembre_Magazzino.pdf", "titolo": "Dicembre in magazzino — per magazzinieri (PDF)",
     "testo": "Versione stampabile del testo Word."},
    {"file": "Esercitazione_Dicembre_Magazzino_30.docx", "titolo": "Dicembre in magazzino · essenziale — Firenze 30 ore (Word)",
     "testo": "La versione semplice per il corso breve: 54 passi dall'ordine del cliente al camion e all'inventario."},
    {"file": "Esercitazione_Dicembre_Magazzino_30.pdf", "titolo": "Dicembre in magazzino · essenziale — Firenze 30 ore (PDF)",
     "testo": "Versione stampabile del testo Word."},
    {"file": "Esercitazione_Ragioneria_con_WMS.docx", "titolo": "Ragioneria con WMS — guida passo passo (Word)",
     "testo": "Gli stessi passi della finestra, con il costo standard dal ciclo CO."},
    {"file": "Esercitazione_Ragioneria_con_WMS.pdf", "titolo": "Ragioneria con WMS — guida passo passo (PDF)",
     "testo": "Acquisto, produzione, vendita, chiusura costi e banca: percorso integrato con magazzino attivo dall'apertura."},
    {"file": "Guida-esercizio-integrato.pdf", "titolo": "Esercizio guidato passo passo (PDF)",
     "testo": "Dalla costituzione al saldo IRES: tre ordini di produzione, RiBa, anticipo su fattura, factoring, chiusura e riapertura."},
]
SCHEDE_TUTTO = [("impostazioni", "impostazioni"), ("pianificazione", "budget"), ("pianificazione", "previsionale"),
                ("contabilita", "fi"), ("contabilita", "registrazione"), ("vendite_acquisti", "sdmm"), ("produzione", "pp"),
                ("reportistica", "giornale"), ("reportistica", "mastro"), ("reportistica", "bilancio"),
                ("controllo", "centri-costo"), ("controllo", "commesse-report"), ("controllo", "mensile")]


@bp.route("/")
def home():
    return render_template("portale/home.html", versioni=VERSIONI, attivita=ATTIVITA, materiali=[],
                           corsi_visibili=corsi_assegnati(utente_corrente()))


def _lp(versione, **extra):
    return render_template(extra.pop("template"), versione=versione, versioni=VERSIONI, attivita_tutte=ATTIVITA, attivita=None,
                           moduli=MODULI, materiali=[], corsi_visibili=corsi_assegnati(utente_corrente()), chiave_storage="ferro-transenne-fi-2026-erp-ft-civilistico", **extra)


@bp.route("/<versione>/")
def ingresso(versione):
    """Launchpad in stile launchpad a mattonelle, primo livello: si sceglie il modulo (FI, CO, SD, MM, PP, HR…)."""
    if versione not in VERSIONI:
        abort(404)
    return _lp(versione, template="portale/launchpad.html", modulo_attivo=None, endpoint_corrente="portale.ingresso")


@bp.route("/<versione>/amministrazione-5-0")
def amministrazione_5(versione):
    """Ingresso in sola lettura: non sceglie una guida né inizializza un'azienda."""
    if versione not in VERSIONI:
        abort(404)
    corsi = corsi_assegnati(utente_corrente())
    if corsi is not None and "ragioneria" not in corsi:
        abort(403, "Corso non autorizzato dal docente.")
    return render_template("portale/amministrazione_5.html", versione=versione,
                           navigazione_corso_amministrazione=True)


@bp.route("/<versione>/controllo-gestione-5-0")
def controllo_gestione_5(versione):
    """Ingresso illustrato in sola lettura: usa la guida controller esistente."""
    if versione not in VERSIONI:
        abort(404)
    if not guida_autorizzata(utente_corrente(), "pianificazione-forecast"):
        abort(403, "Corso non autorizzato dal docente.")
    return render_template("portale/controllo_gestione_5.html", versione=versione,
                           navigazione_corso_controllo=True)


@bp.route("/<versione>/m/<codice>")
def modulo_lp(versione, codice):
    """Secondo livello: le app (transazioni) del modulo scelto, a mattonelle compatte."""
    m = modulo(codice)
    if versione not in VERSIONI or m is None:
        abort(404)
    g.versione = versione
    return _lp(versione, template="portale/modulo.html", modulo_attivo=m, app=app_modulo(m), endpoint_corrente="portale.modulo_lp",
               parametri_correnti={"codice": codice})


def _accesso_magazzino_avanzato(u):
    """Stato di sola lettura per la pagina del corso; l'attivazione resta nell'API esistente."""
    import os
    from ...accesso import guida_autorizzata
    from ...db import AvanzamentoGuida
    from ..warehouse5.january_v2_activation import FLAG, NEW, OLD, _status

    if u.docente:
        return {"stato": "anteprima", "guida": NEW}
    if guida_autorizzata(u, NEW):
        return {"stato": "assegnato", "guida": NEW}
    # L'API protegge anche una guida V1 solo aperta (posizione zero).
    storico = AvanzamentoGuida.query.filter_by(
        utente_id=u.id, esercizio=OLD, versione="erp-ft").first()
    if storico is not None and guida_autorizzata(u, OLD):
        return {"stato": "storico", "guida": OLD}
    if os.environ.get(FLAG) != "1":
        return {"stato": "chiuso"}
    esito = _status(u.id)
    return {"stato": "attivabile" if esito["eligible"] else "prerequisiti",
            "motivo": esito["reason"]}


@bp.route("/<versione>/lezioni-magazzino/<percorso>")
@bp.route("/<versione>/magazziniere", defaults={"percorso": "unico"})
def lezioni_magazzino(versione, percorso):
    """Un solo corso teorico; ogni allievo riprende la guida ERP assegnata."""
    if versione not in VERSIONI or percorso not in {"unico", "firenze", "pistoia"}:
        abort(404)
    from ...accesso import csrf_token, guida_autorizzata
    from .lezioni_magazzino_contenuti import LEZIONI, PERCORSI, PISTOIA_APPROFONDIMENTI
    from .lezioni_magazzino_professionali import TEORIA_PROFESSIONALE
    from .lezioni_magazzino_5 import LEZIONI_5, TEORIA_5, PROGRAMMA_UNICO
    lezioni = {**LEZIONI, **LEZIONI_5}
    teoria = {**TEORIA_PROFESSIONALE, **TEORIA_5}
    u = utente_corrente()
    area_studio = bool(request.args.get("lezione"))
    tappa = request.args.get("tappa", "")
    if tappa not in ("", "3", "4") or (tappa and area_studio):
        abort(404)
    slug = request.args.get("lezione") or PROGRAMMA_UNICO["ordine"][0]
    if slug not in PROGRAMMA_UNICO["ordine"]:
        abort(404)
    # Dal 17/12/2026 il corso di Firenze è chiuso: un solo corso Magazzino 5.0 con la guida completa (ex Pistoia).
    pratiche = {"completa": PERCORSI["pistoia"]["esercizio"]}
    disponibili = {k: v for k, v in pratiche.items() if guida_autorizzata(u, v)}
    richiesto = request.args.get("pratica")
    if richiesto and richiesto not in disponibili:
        abort(403)
    if percorso != "unico":
        parametri = {"lezione": slug} if area_studio else ({"tappa": tappa} if tappa else {})
        return redirect(url_for("portale.lezioni_magazzino", versione=versione, **parametri))
    if not disponibili:
        abort(403)
    profilo = "completa"
    programma = {**PROGRAMMA_UNICO, "esercizio": disponibili[profilo]}
    # Consultare la teoria o il catalogo non deve cambiare una guida di Gennaio già attiva.
    guida_corrente = session.get("guida_integrata")
    if guida_corrente not in ("magazziniere-5", "magazziniere-5-v2") or not guida_autorizzata(u, guida_corrente):
        session["guida_integrata"] = programma["esercizio"]
    avanzato = _accesso_magazzino_avanzato(u) if tappa == "4" else None
    idx = programma["ordine"].index(slug)
    return render_template("portale/lezioni_magazzino.html",
                           versione=versione, moduli=MODULI, modulo_attivo=None,
                           programma=programma, lezioni=lezioni, ordine=programma["ordine"], lezione=lezioni[slug],
                           approfondimenti=PISTOIA_APPROFONDIMENTI.get(slug, []),
                           professionale=teoria[slug], sezioni_professionali=teoria[slug]["sections"],
                           profilo=profilo, pratiche=disponibili,
                           indice=idx, totale=len(programma["ordine"]), area_studio=area_studio, tappa=tappa, navigazione_corso_magazzino=True,
                           avanzato=avanzato, csrf=csrf_token() if avanzato and avanzato["stato"] == "attivabile" else None)


@bp.route("/<versione>/uf9-pistoia")
def uf9_pistoia(versione):
    """Programma ufficiale UF9 da 40 ore e griglia docente della prova pratica.

    Pagina didattica indipendente dal salvataggio dei movimenti ERP: le
    evidenze vengono prodotte nell'esercitazione Magazziniere 5.0 esistente.
    """
    if versione not in VERSIONI:
        abort(404)
    from .uf9_esame import (TITOLO, OBIETTIVI_ENTE, CONTENUTI_ENTE,
                           PROGRAMMA_ORE, PROVA, FASI_ESAME,
                           VALUTAZIONE, LIVELLI)
    return render_template(
        "portale/uf9_esame.html", versione=versione, moduli=MODULI,
        modulo_attivo=None, titolo=TITOLO, obiettivi=OBIETTIVI_ENTE,
        contenuti=CONTENUTI_ENTE, programma=PROGRAMMA_ORE,
        totale_ore=sum(m["ore"] for m in PROGRAMMA_ORE),
        prova=PROVA, fasi=FASI_ESAME, valutazione=VALUTAZIONE,
        livelli=LIVELLI)


@bp.route("/<versione>/uf9-pistoia/laboratorio")
def uf9_laboratorio(versione):
    """Prova inventariale multiarticolo separata e senza scritture sul database.

    La prova contiene una simulazione autocorrettiva a fini didattici.
    Il docente assegna il voto sui quattro indicatori previsti dall'ente.
    """
    if versione not in VERSIONI:
        abort(404)
    from .uf9_esame import VALUTAZIONE
    from .uf9_laboratorio import POSIZIONI, DISTINTE, CALCOLI, TRASFERIMENTO
    return render_template(
        "portale/uf9_laboratorio.html", versione=versione, moduli=MODULI,
        modulo_attivo=None, posizioni=POSIZIONI, distinte=DISTINTE,
        calcoli=CALCOLI, trasferimento=TRASFERIMENTO, valutazione=VALUTAZIONE,
        scenario={"posizioni": POSIZIONI, "distinte": DISTINTE,
                  "calcoli": CALCOLI, "trasferimento": TRASFERIMENTO})


# Laboratorio 2 Inventari (UF 9): allenamento per la prova, stesso inventario dell'esercizio di dicembre.
# nome → (file, solo docente, da scaricare)
MATERIALI_UF9 = {
    "laboratorio-2": ("Laboratorio_2_Inventari_UF9_Firenze.html", False, False),
    "teoria-slide": ("Teoria_Laboratorio_2_Inventari_UF9.pptx", False, True),
    "teoria-manualetto": ("Manualetto_Teoria_Laboratorio_2_Inventari_UF9.docx", False, True),
    "correttore": ("Correttore_Lab2_Inventari_UF9_Firenze.html", True, False),
}


@bp.route("/<versione>/uf9-pistoia/materiali/<nome>")
def uf9_materiale(versione, nome):
    """File del Laboratorio 2; il correttore contiene le soluzioni ed è riservato al docente."""
    from pathlib import Path
    from ...accesso import utente_corrente
    voce = MATERIALI_UF9.get(nome)
    if versione not in VERSIONI or voce is None:
        abort(404)
    file, riservato, scarica = voce
    if riservato:
        u = utente_corrente()
        if u is None or not u.docente:
            abort(403)
    if nome == "laboratorio-2":
        return Response((Path(__file__).resolve().parent / "materiali_uf9" / file).read_text(encoding="utf-8"), mimetype="text/html")
    return send_from_directory(Path(__file__).resolve().parent / "materiali_uf9", file, as_attachment=scarica)


# INT10 RFID & Smart Warehouse: nome → (file, solo docente, da scaricare, descrizione)
MATERIALI_INT10 = {
    "simulatore": ("INT10_RFID_REV5_Allievi.html", False, False, "Simulatore RFID REV. 5 animato (si usa online)"),
    "manuale": ("Manuale_RFID_Allievi.pdf", False, True, "Manuale RFID per gli allievi (PDF)"),
    "slide": ("Slide_RFID_Smart_Warehouse_INT10.pptx", False, True, "Slide RFID Smart Warehouse (PowerPoint)"),
    "correttore": ("Correttore_Docente_INT10_REV5.html", True, False, "Correttore REV. 5 (solo docente)"),
    "manuale-docente": ("Manuale_Scolastico_RFID_Illustrato.pdf", True, True, "Manuale scolastico illustrato (solo docente)"),
}


@bp.route("/<versione>/int10-rfid")
def int10_rfid(versione):
    """Pagina del blocco RFID & Smart Warehouse (INT10) del corso Magazziniere 5.0."""
    from ...accesso import utente_corrente
    if versione not in VERSIONI:
        abort(404)
    u = utente_corrente()
    voci = [(n, v[3]) for n, v in MATERIALI_INT10.items() if not v[1] or (u is not None and u.docente)]
    return render_template("portale/int10_rfid.html", versione=versione, moduli=MODULI, modulo_attivo=None, percorso=_int11_percorso(),
                           login_url=url_for("accessi.accesso", prossima=request.path), voci=voci, collegato=u is not None, docente=bool(u is not None and u.docente))


INT10_SLOT = "int10-rfid"   # chiave in StatoLavoro: il lavoro RFID segue l'allievo, non il browser
_FINE_GUARDIA = "})();\n</script>\n"


def _int10_leggi(u):
    from ...db import StatoLavoro
    r = StatoLavoro.query.filter_by(utente_id=u.id, versione=INT10_SLOT).first()
    if r is None:
        return None, None, None
    try:
        o = json.loads(r.dati)
    except ValueError:
        return None, None, r
    return o.get("stato"), o.get("inviato"), r


def _int10_pagina(nome, u):
    """Il file HTML con la guardia online e il collegamento al database: salvataggio automatico e invio al docente."""
    from pathlib import Path
    from ...accesso import csrf_token
    voce = MATERIALI_INT10[nome]
    html = (Path(__file__).resolve().parent / "materiali_int10" / voce[0]).read_text(encoding="utf-8")
    i = html.index(_FINE_GUARDIA) + len(_FINE_GUARDIA)
    if nome == "simulatore":
        stato = inviato = None
        if not u.docente:
            stato, inviato, _ = _int10_leggi(u)
        cfg = {"csrf": csrf_token(), "attivo": not u.docente, "stato": stato, "inviato": inviato}
        cfg["url"] = "/api/int10-rfid/stato"
        js = ("<script>(function(){var C=" + json.dumps(cfg).replace("</", "<\\/") + ";var K='MC_INT10_v5';"
              "if(!C.attivo)return;try{if(C.stato)localStorage.setItem(K,typeof C.stato==='string'?C.stato:JSON.stringify(C.stato));else localStorage.removeItem(K)}catch(e){}"
              "var t=null,o=Storage.prototype.setItem;function manda(inv){var d;try{d=localStorage.getItem(K)}catch(e){}if(!d)return Promise.resolve();"
              "return fetch(C.url,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':C.csrf},body:JSON.stringify({stato:d,invia:!!inv})}).then(function(r){return r.json()})}"
              "Storage.prototype.setItem=function(k,v){o.apply(this,arguments);if(k===K){clearTimeout(t);t=setTimeout(function(){manda(false)},1500)}};"
              "window.INT10_invia=function(){if(!confirm('Inviare il lavoro al docente? Potrai continuare e inviare di nuovo.'))return;"
              "manda(true).then(function(r){alert(r&&r.ok?'Lavoro inviato al docente.':'Invio non riuscito: riprova.')}).catch(function(){alert('Invio non riuscito: sei online?')})};"
              "var ult=Date.now();['click','keydown','mousemove','touchstart'].forEach(function(e){document.addEventListener(e,function(){ult=Date.now()},{passive:true})});"
              "function batti(){if(document.visibilityState==='hidden'||Date.now()-ult>600000)return;fetch('/api/battito',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':C.csrf},body:JSON.stringify({pagina:'int10-rfid'})}).catch(function(){})}"
              "batti();setInterval(batti,60000);"
              "if(C.inviato){document.addEventListener('DOMContentLoaded',function(){var b=document.createElement('div');b.style.cssText='background:#e3f4e1;color:#1d5a1b;padding:8px 14px;font:14px system-ui';"
              "b.textContent='Ultimo invio al docente: '+C.inviato;document.body.insertBefore(b,document.body.firstChild)})}})();</script>\n")
        html = html[:i] + js + html[i:]
        html = html.replace('onclick="download()">Esporta JSON<', 'onclick="INT10_invia()">Invia al docente<')
        guida = (Path(__file__).resolve().parent / "materiali_int10" / "guida_int10.js").read_text(encoding="utf-8")
        html = html.replace("</html>", "<script>" + guida + "</script></html>")
    elif nome == "correttore":
        url = request.path.rsplit("/materiali/", 1)[0] + "/lavori"
        js = ("<script>(function(){var U=" + json.dumps(url) + ";document.addEventListener('DOMContentLoaded',function(){var c=document.querySelector('.controls');if(!c)return;"
              "fetch(U+'.json',{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(L){var s=document.createElement('select');s.innerHTML='<option value=\"\">— lavori inviati dagli allievi ('+L.length+') —</option>'+"
              "L.map(function(x){return '<option value=\"'+x.id+'\">'+x.nome.replace(/</g,'')+' · '+(x.inviato||'non inviato, salvato '+x.aggiornato)+'</option>'}).join('');"
              "var l=document.createElement('label');l.textContent='Lavoro online ';l.appendChild(s);c.insertBefore(l,c.children[1]);"
              "var qs=new URLSearchParams(location.search).get('utente');if(qs){s.value=qs;setTimeout(function(){s.onchange()},0)}"
              "s.onchange=function(){if(!s.value)return;var x=L.filter(function(y){return String(y.id)===s.value})[0];document.getElementById('student').value=x.nome;"
              "fetch(U+'/'+x.id+'.json',{credentials:'same-origin'}).then(function(r){return r.text()}).then(function(t){var dt=new DataTransfer();dt.items.add(new File([t],'consegna.json'));"
              "var f=document.getElementById('file');f.files=dt.files;f.onchange({target:f})})}})})})();</script>\n")
        html = html[:i] + js + html[i:]
    html = html.replace("Nessun dato viene inviato online.", "Scegli un lavoro inviato dagli allievi nell'elenco online, oppure carica un file JSON.")
    return html


@bp.route("/<versione>/int10-rfid/materiali/<nome>")
def int10_materiale(versione, nome):
    """Materiali INT10: allievi con accesso; correttore e manuale illustrato solo docente."""
    from pathlib import Path
    voce = MATERIALI_INT10.get(nome)
    if versione not in VERSIONI or voce is None:
        abort(404)
    u = utente_corrente()
    if u is None:
        return redirect(url_for("accessi.accesso", prossima=request.path))
    if voce[1] and not u.docente:
        abort(403)
    if nome in ("simulatore", "correttore"):
        r = Response(_int10_pagina(nome, u), mimetype="text/html")
        r.headers["Cache-Control"] = "no-store"
        return r
    return send_from_directory(Path(__file__).resolve().parent / "materiali_int10", voce[0], as_attachment=voce[2])


@bp.route("/api/int10-rfid/stato", methods=["POST"])
def int10_stato():
    """Salva il lavoro RFID dell'allievo (automatico) e, con invia=true, lo segna come consegnato al docente."""
    from ...accesso import csrf_valido
    from ...db import StatoLavoro, adesso, db, ora_italiana
    u = utente_corrente()
    if u is None or u.docente:
        return {"ok": False}, 403
    corpo = request.get_json(silent=True) or {}
    if not csrf_valido(request.headers.get("X-CSRF") or corpo.get("csrf")):
        return {"ok": False}, 403
    dati = corpo.get("stato")
    if not isinstance(dati, str) or len(dati) > 2_000_000:
        return {"ok": False}, 400
    try:
        if not isinstance(json.loads(dati), dict):
            raise ValueError
    except ValueError:
        return {"ok": False}, 400
    _, inviato, r = _int10_leggi(u)
    if corpo.get("invia"):
        inviato = ora_italiana(adesso())
    blob = json.dumps({"stato": dati, "inviato": inviato})
    if r is None:
        db.session.add(StatoLavoro(utente_id=u.id, versione=INT10_SLOT, dati=blob))
    else:
        r.dati, r.rev, r.aggiornato = blob, r.rev + 1, adesso()
    db.session.commit()
    return {"ok": True, "inviato": inviato}


@bp.route("/<versione>/int10-rfid/lavori.json")
@bp.route("/<versione>/int10-rfid/lavori/<int:uid>.json")
def int10_lavori(versione, uid=None):
    """Solo docente: elenco dei lavori RFID degli allievi e contenuto di uno di essi."""
    from ...db import StatoLavoro, Utente
    u = utente_corrente()
    if u is None or not u.docente:
        abort(403)
    if uid is not None:
        r = StatoLavoro.query.filter_by(utente_id=uid, versione=INT10_SLOT).first_or_404()
        return Response(json.loads(r.dati).get("stato") or "{}", mimetype="application/json")
    righe = []
    for r in StatoLavoro.query.filter_by(versione=INT10_SLOT).order_by(StatoLavoro.aggiornato.desc()).all():
        ut = Utente.query.get(r.utente_id)
        try:
            inv = json.loads(r.dati).get("inviato")
        except ValueError:
            inv = None
        righe.append({"id": r.utente_id, "nome": (getattr(ut, "nome", None) or getattr(ut, "username", "?")),
                      "inviato": inv, "aggiornato": r.aggiornato.strftime("%d/%m/%Y %H:%M")})
    return jsonify(righe)


# INT11 Riconoscimento documenti con REGEX (Firenze 30 ore: versione semplice · Pistoia: completa)
INT11_SLOT = "int11-regex"   # chiave in StatoLavoro: il lavoro segue l'allievo, non il browser


def _int11_percorso():
    return "firenze" if request.args.get("percorso") == "firenze" else "pistoia"


@bp.route("/<versione>/int11-regex")
def int11_regex(versione):
    """Pagina del blocco INT11 (REGEX): un solo laboratorio online, con esercizi corretti da soli."""
    from ...accesso import utente_corrente
    if versione not in VERSIONI:
        abort(404)
    u = utente_corrente()
    return render_template("portale/int11_regex.html", versione=versione, moduli=MODULI, modulo_attivo=None,
                           login_url=url_for("accessi.accesso", prossima=request.path), collegato=u is not None,
                           docente=bool(u is not None and u.docente), percorso=_int11_percorso())


def _int11_leggi(u):
    from ...db import StatoLavoro
    r = StatoLavoro.query.filter_by(utente_id=u.id, versione=INT11_SLOT).first()
    if r is None:
        return None, None, None
    try:
        o = json.loads(r.dati)
    except ValueError:
        return None, None, r
    return o.get("stato"), o.get("inviato"), r


def _lab_pagina(cartella, file, cfgnome, chiave, url_api, pagina, slot_leggi, u, extra=None):
    """Pagina di un laboratorio online: guardia file://, collegamento al database (salvataggio automatico e invio al docente), tempo di collegamento."""
    from pathlib import Path
    from ...accesso import csrf_token
    html = (Path(__file__).resolve().parent / cartella / file).read_text(encoding="utf-8")
    i = html.index(_FINE_GUARDIA) + len(_FINE_GUARDIA)
    stato = inviato = None
    if not u.docente:
        stato, inviato, _ = slot_leggi(u)
    cfg = {"csrf": csrf_token(), "attivo": not u.docente, "docente": bool(u.docente), "stato": stato, "inviato": inviato, "url": url_api}
    cfg.update(extra or {})
    cj = json.dumps(cfg).replace("</", "<\\/")
    nome = cfgnome[:-4] if cfgnome.endswith("_CFG") else cfgnome
    if not cfg["attivo"]:
        js = "<script>window." + cfgnome + "=" + cj + ";</script>\n"
    else:
        js = ("<script>(function(){var C=" + cj + ";window." + cfgnome + "=C;var K='" + chiave + "';"
              "try{if(C.stato)localStorage.setItem(K,typeof C.stato==='string'?C.stato:JSON.stringify(C.stato));else localStorage.removeItem(K)}catch(e){}"
              "var t=null,o=Storage.prototype.setItem;function manda(inv){var d;try{d=localStorage.getItem(K)}catch(e){}if(!d)return Promise.resolve();"
              "return fetch(C.url,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':C.csrf},body:JSON.stringify({stato:d,invia:!!inv})}).then(function(r){return r.json()})}"
              "Storage.prototype.setItem=function(k,v){o.apply(this,arguments);if(k===K){clearTimeout(t);t=setTimeout(function(){manda(false)},1500)}};"
              "window." + nome + "_invia=function(){if(!confirm('Inviare il lavoro al docente? Potrai continuare e inviare di nuovo.'))return;"
              "manda(true).then(function(r){alert(r&&r.ok?'Lavoro inviato al docente.':'Invio non riuscito: riprova.')}).catch(function(){alert('Invio non riuscito: sei online?')})};"
              "var ult=Date.now();['click','keydown','mousemove','touchstart'].forEach(function(e){document.addEventListener(e,function(){ult=Date.now()},{passive:true})});"
              "function batti(){if(document.visibilityState==='hidden'||Date.now()-ult>600000)return;fetch('/api/battito',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':C.csrf},body:JSON.stringify({pagina:'" + pagina + "'})}).catch(function(){})}"
              "batti();setInterval(batti,60000);"
              "if(C.inviato){document.addEventListener('DOMContentLoaded',function(){var b=document.createElement('div');b.style.cssText='background:#e3f4e1;color:#1d5a1b;padding:8px 14px;font:14px system-ui';"
              "b.textContent='Ultimo invio al docente: '+C.inviato;document.body.insertBefore(b,document.body.firstChild)})}})();</script>\n")
    r = Response(html[:i] + js + html[i:], mimetype="text/html")
    r.headers["Cache-Control"] = "no-store"
    return r


@bp.route("/<versione>/int11-regex/materiali/simulatore")
def int11_materiale(versione):
    """Il laboratorio REGEX: solo online, con accesso. Al docente mostra anche le soluzioni."""
    if versione not in VERSIONI:
        abort(404)
    u = utente_corrente()
    if u is None:
        return redirect(url_for("accessi.accesso", prossima=request.path))
    return _lab_pagina("materiali_int11", "INT11_REGEX_Allievi.html", "INT11_CFG", "MC_INT11_v1", "/api/int11-regex/stato",
                       "int11-regex", _int11_leggi, u, {"percorso": _int11_percorso()})


# INT10 varco operativo: lettura automatica del pallet e carico in tempo reale
INT10V_SLOT = "int10-varco"


def _int10v_leggi(u):
    from ...db import StatoLavoro
    r = StatoLavoro.query.filter_by(utente_id=u.id, versione=INT10V_SLOT).first()
    if r is None:
        return None, None, None
    try:
        o = json.loads(r.dati)
    except ValueError:
        return None, None, r
    return o.get("stato"), o.get("inviato"), r


@bp.route("/<versione>/int10-rfid/varco")
def int10_varco(versione):
    """Varco RFID operativo (ricevimento, stoccaggio, inventario, spedizione): solo online, con accesso."""
    if versione not in VERSIONI:
        abort(404)
    u = utente_corrente()
    if u is None:
        return redirect(url_for("accessi.accesso", prossima=request.path))
    return _lab_pagina("materiali_int10", "INT10_Varco_Operativo.html", "INT10V_CFG", "MC_INT10V_v1", "/api/int10-varco/stato",
                       "int10-varco", _int10v_leggi, u, {"percorso": _int11_percorso()})


def _salva_stato_lab(slot, leggi, maxlen):
    from ...accesso import csrf_valido
    from ...db import StatoLavoro, adesso, db, ora_italiana
    u = utente_corrente()
    if u is None or u.docente:
        return {"ok": False}, 403
    corpo = request.get_json(silent=True) or {}
    if not csrf_valido(request.headers.get("X-CSRF") or corpo.get("csrf")):
        return {"ok": False}, 403
    dati = corpo.get("stato")
    if not isinstance(dati, str) or len(dati) > maxlen:
        return {"ok": False}, 400
    try:
        if not isinstance(json.loads(dati), dict):
            raise ValueError
    except ValueError:
        return {"ok": False}, 400
    _, inviato, r = leggi(u)
    if corpo.get("invia"):
        inviato = ora_italiana(adesso())
    blob = json.dumps({"stato": dati, "inviato": inviato})
    if r is None:
        db.session.add(StatoLavoro(utente_id=u.id, versione=slot, dati=blob))
    else:
        r.dati, r.rev, r.aggiornato = blob, r.rev + 1, adesso()
    db.session.commit()
    return {"ok": True, "inviato": inviato}


@bp.route("/api/laboratori-magazzino/<nome>/stato", methods=["POST"])
def laboratorio_breve_stato(nome):
    """Salvataggio automatico dei laboratori brevi INT01-INT09 (corso privato Magazziniere 5.0), per allievo."""
    from ...accesso import csrf_valido
    from ..privati import _attiva, laboratori as lab
    u = utente_corrente()
    if u is None or u.docente or not _attiva(u, "magazzino") or not csrf_valido(request.headers.get("X-CSRF")):
        return {"ok": False}, 403
    if nome not in lab.LAB:
        abort(404)
    ok, http = lab.salva(nome, u, (request.get_json(silent=True) or {}).get("stato"))
    return {"ok": ok}, http


@bp.route("/api/int10-varco/stato", methods=["POST"])
def int10v_stato():
    """Salva il lavoro del varco operativo (automatico) e, con invia=true, lo consegna al docente."""
    return _salva_stato_lab(INT10V_SLOT, _int10v_leggi, 500_000)


@bp.route("/api/int11-regex/stato", methods=["POST"])
def int11_stato():
    """Salva il lavoro REGEX dell'allievo (automatico) e, con invia=true, lo segna come consegnato al docente."""
    return _salva_stato_lab(INT11_SLOT, _int11_leggi, 500_000)


@bp.route("/<versione>/tutto")
def tutto(versione):
    """Tutte le schede in una pagina, come il file originale: serve ai test e a chi preferisce le linguette."""
    if versione not in VERSIONI:
        abort(404)
    g.versione = versione
    url_vista, url_modulo = mappa_url(versione)
    m = meta(versione)
    config = {"versione": versione, "pagina": "portale.tutto", "vista": "impostazioni", "modulo": None, "sd": None, "pp": None,
              "urlVista": url_vista, "urlModulo": url_modulo, "idStatici": m["id_statici"]}
    attivita = {"blueprint": "portale", "titolo": "Tutto in una pagina", "pagine": []}
    pagina = {"endpoint": "tutto", "titolo": "Tutte le schede"}
    return render_template("portale/tutto.html", attivita=attivita, pagina=pagina, attivita_tutte=ATTIVITA,
                           moduli=MODULI, modulo_attivo=None, app_attiva="Tutte le schede in una pagina",
                           versioni=VERSIONI, meta=m, config=config, schede=SCHEDE_TUTTO)


@bp.route("/materiali/<path:file>")
def materiale(file):
    if file not in {x["file"] for x in MATERIALI} | {"ferro-transenne-vuoto-file-unico.html", "ferro-transenne-completo-file-unico.html"}:
        abort(404)
    if file.endswith(".html"):
        # le copie offline non si danno agli allievi: si lavora solo online, dove il docente vede e corregge tutto
        from ...accesso import utente_corrente
        u = utente_corrente()
        if u is None or not u.docente:
            abort(403)
    return send_from_directory(STATIC / "docs", file, as_attachment=file.endswith((".html", ".docx")))


# Indirizzi della prima versione del portale
@bp.route("/simulatori/ferro-transenne-<versione>")
def vecchio_indirizzo(versione):
    return redirect(url_for("portale.ingresso", versione=versione), code=301)


@bp.route("/health")
def health():
    return {"status": "ok"}

