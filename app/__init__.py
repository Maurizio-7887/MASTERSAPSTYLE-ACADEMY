"""MASTERSAPSTYLE ACADEMY — applicazione Flask a blueprint, una cartella per attività."""
import os
import secrets
import time
from datetime import timedelta

from flask import Flask

from . import accesso
from .blueprints.accessi import bp as accessi
from .blueprints.warehouse5 import bp as warehouse5
from .blueprints.monitoraggio_corsi import bp as monitoraggio_corsi
from .blueprints.allievo import bp as allievo
from .blueprints.alta_varieta import bp as alta_varieta
from .blueprints.contabilita import bp as contabilita
from .blueprints.controllo import bp as controllo
from .blueprints.docente import bp as docente
from .blueprints.executive_api import bp as executive_api
from .blueprints.erp_acquisti import bp as erp_acquisti
from .blueprints.erp_copa import bp as erp_copa
from .blueprints.erp_bpc import bp as erp_bpc
from .blueprints.erp_controllo import bp as erp_controllo
from .blueprints.erp_costi import bp as erp_costi
from .blueprints.erp_dati import bp as erp_dati
from .blueprints.erp_fi import bp as erp_fi
from .blueprints.erp_innovazione import bp as erp_innovazione
from .blueprints.erp_inventario import bp as erp_inventario
from .blueprints.erp_magazzino import bp as erp_magazzino
from .blueprints.erp_cespiti import bp as erp_cespiti
from .blueprints.erp_chiusura import bp as erp_chiusura
from .blueprints.erp_paghe import bp as erp_paghe
from .blueprints.erp_produzione import bp as erp_produzione
from .blueprints.erp_spedizione import bp as erp_spedizione
from .blueprints.erp_tesoreria import bp as erp_tesoreria
from .blueprints.erp_finanza import bp as erp_finanza
from .blueprints.erp_valute import bp as erp_valute
from .blueprints.erp_qualita import bp as erp_qualita
from .blueprints.erp_manutenzione import bp as erp_manutenzione
from .blueprints.erp_progetti import bp as erp_progetti
from .blueprints.erp_talenti import bp as erp_talenti
from .blueprints.erp_gruppo import bp as erp_gruppo
from .blueprints.studio import bp as studio
from .blueprints.erp_vendite import bp as erp_vendite
from .blueprints.formazione import bp as formazione
from .blueprints.fico_ponte import bp as fico_ponte
from .blueprints.coo_ponte import bp as coo_ponte
from .blueprints.guida import bp as guida
from .blueprints.impostazioni import bp as impostazioni
from .blueprints.personale import bp as personale
from .blueprints.pianificazione import bp as pianificazione
from .blueprints.portale import bp as portale
from .blueprints.public_stats import bp as public_stats
from .blueprints.privati import bp as privati
from .blueprints.produzione import bp as produzione
from .blueprints.ragioneria_quiz import bp as ragioneria_quiz
from .blueprints.ragioneria_internazionale import bp as ragioneria_internazionale
from .blueprints.reportistica import bp as reportistica
from .blueprints.ripetitiva import bp as ripetitiva
from .blueprints.riconciliazione import bp as riconciliazione
from .blueprints.servizi import bp as servizi
from .blueprints.varianti import api as varianti_api, bp as varianti
from .blueprints.casi_magazzino import bp as casi_magazzino   # Magazzino 5.0: tre casi pratici (dic. 2026)   # laboratorio Aziende di servizi (corso Amministrazione Firenze)
from .blueprints.riprendi import bp as riprendi
from .blueprints.sincronia import bp as sincronia
from .blueprints.vendite_acquisti import bp as vendite_acquisti
from .db import inizializza, ora_italiana

BLUEPRINT = [executive_api, portale, privati, public_stats, accessi, sincronia, guida, allievo, docente, riprendi,
             impostazioni, pianificazione, contabilita, controllo, personale,
             vendite_acquisti, produzione, reportistica, alta_varieta, ripetitiva, riconciliazione, servizi, varianti, varianti_api, casi_magazzino, formazione,
             erp_dati, erp_vendite, erp_acquisti, erp_produzione, erp_controllo, erp_costi, erp_bpc, erp_magazzino, erp_inventario, erp_spedizione, erp_innovazione, erp_tesoreria, erp_finanza, erp_valute, erp_paghe, erp_copa, erp_fi, erp_cespiti, erp_chiusura,
             erp_qualita, erp_manutenzione, erp_progetti, erp_talenti, erp_gruppo, studio,
             ragioneria_quiz, ragioneria_internazionale, fico_ponte, coo_ponte, warehouse5, monitoraggio_corsi]


def create_app():
    app = Flask(__name__)
    chiave = os.environ.get("SECRET_KEY")
    if not chiave:
        chiave = secrets.token_hex(32)
        app.logger.warning("SECRET_KEY non impostata: chiave temporanea (gli accessi decadono al riavvio)")
    produzione = bool(os.environ.get("RAILWAY_ENVIRONMENT") or os.environ.get("FORZA_HTTPS"))
    app.config.update(
        SECRET_KEY=chiave,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=produzione,
        PERMANENT_SESSION_LIFETIME=timedelta(hours=12),
        MAX_CONTENT_LENGTH=8 * 1024 * 1024,
        DOCENTE_TITOLARE=os.environ.get("DOCENTE_USERNAME", "maurizio").strip().lower(),
    )
    inizializza(app)
    for bp in BLUEPRINT:
        app.register_blueprint(bp)
    app.before_request(accesso.controlla_accesso)

    @app.context_processor
    def comuni():
        from .blueprints.fico_ponte import fico_attivo
        return {"utente_corrente": accesso.utente_corrente, "csrf_token": accesso.csrf_token, "fico_attivo": fico_attivo(),
                "durata": accesso.durata, "ora_italiana": ora_italiana}

    @app.template_filter("ore")
    def ore(x):
        return f"{float(x):g}".replace(".", ",")

    @app.template_global()
    def caso_titolo(slug):
        from .blueprints.formazione import CASO
        return CASO[slug][1] if slug in CASO else slug

    @app.template_filter("euro")
    def euro(x):
        try:
            v = float(x)
        except (TypeError, ValueError):
            return x if x not in (None, "") else "—"
        s = f"{abs(v):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
        return ("−" if v < 0 else "") + s

    # ogni pubblicazione cambia l'indirizzo dei file .js/.css: il browser degli allievi non tiene la versione vecchia
    versione_file = (os.environ.get("RAILWAY_GIT_COMMIT_SHA") or os.environ.get("RAILWAY_DEPLOYMENT_ID") or "")[:10] or str(int(time.time()))

    @app.url_defaults
    def versione_statici(endpoint, values):
        if endpoint and (endpoint == "static" or endpoint.endswith(".static")) and "filename" in values:
            values.setdefault("v", versione_file)

    from .virgilio import arricchisci

    @app.after_request
    def intestazioni(resp):
        resp = arricchisci(resp)
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "same-origin")
        resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        if resp.mimetype == "text/html":
            resp.headers.setdefault("Cache-Control", "no-store")
        return resp

    return app

