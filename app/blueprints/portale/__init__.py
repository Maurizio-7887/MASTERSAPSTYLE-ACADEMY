"""Blueprint «Portale» — pagina iniziale, materiali e pagina unica di verifica."""
import json

from flask import Blueprint, abort, g, redirect, render_template, request, send_from_directory, url_for, session

from ...accesso import corsi_assegnati, utente_corrente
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
    return render_template("portale/home.html", versioni=VERSIONI, attivita=ATTIVITA, materiali=[])


def _lp(versione, **extra):
    return render_template(extra.pop("template"), versione=versione, versioni=VERSIONI, attivita_tutte=ATTIVITA, attivita=None,
                           moduli=MODULI, materiali=[], corsi_visibili=corsi_assegnati(utente_corrente()), chiave_storage="ferro-transenne-fi-2026-erp-ft-civilistico", **extra)


@bp.route("/<versione>/")
def ingresso(versione):
    """Launchpad in stile SAP Fiori, primo livello: si sceglie il modulo (FI, CO, SD, MM, PP, HR…)."""
    if versione not in VERSIONI:
        abort(404)
    return _lp(versione, template="portale/launchpad.html", modulo_attivo=None, endpoint_corrente="portale.ingresso")


@bp.route("/<versione>/m/<codice>")
def modulo_lp(versione, codice):
    """Secondo livello: le app (transazioni) del modulo scelto, a mattonelle compatte."""
    m = modulo(codice)
    if versione not in VERSIONI or m is None:
        abort(404)
    g.versione = versione
    return _lp(versione, template="portale/modulo.html", modulo_attivo=m, app=app_modulo(m), endpoint_corrente="portale.modulo_lp",
               parametri_correnti={"codice": codice})


@bp.route("/<versione>/lezioni-magazzino/<percorso>")
def lezioni_magazzino(versione, percorso):
    """Lezioni vere, distinte per Firenze e Pistoia; nessun movimento ERP qui."""
    if versione not in VERSIONI:
        abort(404)
    from .lezioni_magazzino_contenuti import LEZIONI, PERCORSI, PISTOIA_APPROFONDIMENTI
    from .lezioni_magazzino_professionali import TEORIA_PROFESSIONALE
    programma = PERCORSI.get(percorso)
    if programma is None:
        abort(404)
    slug = request.args.get("lezione", "")
    if slug and slug not in programma["ordine"]:
        abort(404)
    if not slug:
        slug = programma["ordine"][0]
    idx = programma["ordine"].index(slug)
    # aprire il corso sceglie la sua guida: dopo Pistoia, Firenze non deve ritrovarsi il tutor di Pistoia
    session["guida_integrata"] = programma["esercizio"]
    return render_template("portale/lezioni_magazzino.html",
                           versione=versione, moduli=MODULI, modulo_attivo=None,
                           percorso=percorso, programma=programma,
                           lezioni=LEZIONI, ordine=programma["ordine"], lezione=LEZIONI[slug],
                           approfondimenti=PISTOIA_APPROFONDIMENTI.get(slug, []) if percorso == "pistoia" else [],
                           professionale=TEORIA_PROFESSIONALE[slug],
                           sezioni_professionali=TEORIA_PROFESSIONALE[slug]["sections"] if percorso == "pistoia" else TEORIA_PROFESSIONALE[slug]["sections"][:2],
                           indice=idx, totale=len(programma["ordine"]))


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
    return render_template("portale/int10_rfid.html", versione=versione, moduli=MODULI, modulo_attivo=None,
                           login_url=url_for("accessi.accesso", prossima=request.path), voci=voci, collegato=u is not None, docente=bool(u is not None and u.docente))


@bp.route("/<versione>/int10-rfid/materiali/<nome>")
def int10_materiale(versione, nome):
    """Materiali INT10: allievi con accesso; correttore e manuale illustrato solo docente."""
    from pathlib import Path
    from ...accesso import utente_corrente
    voce = MATERIALI_INT10.get(nome)
    if versione not in VERSIONI or voce is None:
        abort(404)
    u = utente_corrente()
    if u is None:
        return redirect(url_for("accessi.accesso", prossima=request.path))
    if voce[1] and not u.docente:
        abort(403)
    return send_from_directory(Path(__file__).resolve().parent / "materiali_int10", voce[0], as_attachment=voce[2])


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
