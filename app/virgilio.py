"""Virgilio nel corso Magazziniere 5.0: presenza, rientro e preferenze UI.
Non modifica i dati dell'esercizio, i punteggi o le sessioni di lavoro.
"""
from datetime import timedelta
import json
import re

from flask import has_request_context, request, session, url_for
from markupsafe import escape

from . import accesso
from .db import adesso, db

GUIDE = {"dicembre-magazzino", "magazziniere-5", "firenze-30", "dicembre-magazzino-30"}
PENDING = "virgilio_rientro_magazzino"
MESSAGGIO = ("Allieva o allievo mio, sono trascorse più di 48 ore dal tuo ultimo accesso. "
             "Smettere di formarsi non è la strada che conduce al Paradiso! "
             "Riprendiamo insieme il cammino, un passo alla volta.")


def oltre_48_ore(u, ora):
    return bool(u and not u.docente and u.ultimo_accesso and
                ora - u.ultimo_accesso > timedelta(hours=48))


def marca_rientro(u, ora):
    # Prima che login o battito sovrascrivano ultimo_accesso.
    if has_request_context() and oltre_48_ore(u, ora):
        corsi = accesso.corsi_assegnati(u)
        if corsi is None or corsi & accesso.CORSI_MAGAZZINO:
            session[PENDING] = True


def tipo_pagina(ep, args, html=""):
    if ep == "portale.lezioni_magazzino":
        return "corso"
    if ep == "warehouse5.simulatore":
        return "avanzato"
    if ep == "warehouse5.indice" or ep == "warehouse5.studio":
        return "corso"
    if ep == "portale.int10_materiale" and args.get("nome") == "simulatore":
        return "rfid"
    if ep == "portale.int10_varco":
        return "varco"
    if ep == "portale.int11_materiale":
        return "regex"
    if ep == "portale.uf9_laboratorio":
        return "inventario"
    if ep == "portale.uf9_materiale" and args.get("nome") == "laboratorio-2":
        return "inventario2"
    if not ep.startswith(("docente.", "accessi.", "allievo.", "privati.")):
        # Il contesto di esercizio effettivo, non la sola abilitazione allievo.
        m = re.search(r'window.MSA_GUIDA\s*=\s*(\{[^<]*\});', html)
        if m:
            try:
                if json.loads(m.group(1)).get("esercizio") in GUIDE:
                    return "erp"
            except ValueError:
                pass
    return None


def _punto_inserimento(html):
    """Dove inserire Virgilio: prima del vero </head>, mai dentro uno <script>.
    I materiali con la guardia «Solo online» hanno un '</head>' dentro una stringa JavaScript (la pagina
    d'avviso con sfondo blu e testo bianco): inserire li' spezzava lo script e il browser dava alla pagina vera
    sfondo blu e testo bianco, rendendo illeggibile tutto il testo. Senza </head> vero: prima del primo
    <style>, <link> o <body> fuori dagli script."""
    script = [(m.start(), m.end()) for m in re.finditer(r"<script\b.*?</script\s*>", html, flags=re.I | re.S)]
    fuori = lambda k: not any(a <= k < b for a, b in script)
    for pattern in (r"</head\s*>", r"<style\b", r"<link\b", r"<body\b"):
        for m in re.finditer(pattern, html, flags=re.I):
            if fuori(m.start()):
                return m.start()
    return None


def arricchisci(resp):
    """Solo pagine HTML autorizzate del corso. Nessun download o pagina docente."""
    if request.method != "GET" or resp.status_code != 200 or resp.mimetype != "text/html":
        return resp
    ep, args = request.endpoint or "", request.view_args or {}
    if ep.startswith(("docente.", "accessi.", "allievo.", "privati.")) or ep == "static":
        return resp
    if resp.direct_passthrough:
        return resp
    html = resp.get_data(as_text=True)
    tipo = tipo_pagina(ep, args, html)
    if not tipo or _punto_inserimento(html) is None:
        return resp
    u = accesso.utente_corrente()
    if not u:
        return resp
    corsi = accesso.corsi_assegnati(u)
    if corsi is not None and not corsi & accesso.CORSI_MAGAZZINO:
        return resp
    richiamo = False
    if not u.docente:
        ora = adesso()
        marca_rientro(u, ora)
        richiamo = bool(session.pop(PENDING, False))
        # Un accesso effettivo al corso vale come accesso, anche nei simulatori
        # autonomi. Non si aggiungono minuti retroattivi alle presenze.
        u.ultimo_accesso = ora
        db.session.commit()
    scope = f"{u.id}:{tipo}:{args.get('nome', '')}"
    cfg = {"tipo": tipo, "scope": scope, "richiamo": MESSAGGIO if richiamo else "",
           "ritratto": url_for("static", filename="img/virgilio-ritratto.webp"),
           "csrf": accesso.csrf_token(), "battito": not u.docente and tipo in
           ("corso", "avanzato", "inventario", "inventario2")}
    if tipo == "avanzato":
        # Arresta i suggerimenti automatici mentre si lavora in autonomia.
        html = html.replace("function renderVirgilio(){", """function renderVirgilio(){
 if(window.VirgilioGuide && window.VirgilioGuide.spento()){
   window.__vgOp=tutor(S).op;
   document.querySelectorAll('.vg-target').forEach(e=>e.classList.remove('vg-target'));
   return;
 }""", 1)
        html = html.replace("🧭 Virgilio · tutor digitale", "Virgilio — Il tuo maestro")
    elif tipo in ("rfid", "varco", "regex"):
        # Riusa gli interruttori nativi: fermano nuvolette, luci e autoscroll.
        html = html.replace("Guida: ACCESA", "Nascondi Virgilio").replace("Guida: spenta", "Mostra Virgilio")
        for key in ("MC_INT10_guida", "MC_INT10V_guida", "MC_INT11_guida"):
            html = html.replace("'" + key + "'", "'" + key + "_" + str(u.id) + "'")
    elif tipo == "inventario2":
        html = html.replace("Spegni la guida luminosa", "Nascondi Virgilio").replace("Accendi la guida luminosa", "Mostra Virgilio")
        html = html.replace("function renderPilBtn(){", "function renderPilBtn(){document.documentElement.classList.toggle('msa-vg-off',PIL.off);", 1)
    js_cfg = json.dumps(cfg, ensure_ascii=False).replace("</", "<\\/")
    style = escape(url_for("static", filename="css/virgilio-magazzino.css"))
    js = escape(url_for("static", filename="js/virgilio-magazzino.js"))
    aggiunta = f'<link rel="stylesheet" href="{style}"><script>window.MSA_VIRGILIO={js_cfg};</script><script src="{js}"></script>'
    i = _punto_inserimento(html)
    html = html[:i] + aggiunta + html[i:]
    resp.set_data(html)
    return resp
