"""Consulenti Warehouse 5.0: proiezioni in SOLA LETTURA dello stato ERP esistente.

La simulazione NON modifica StatoLavoro. Non esporta i valori contabili nelle
conte cieche; gli esiti consultivi vengono scritti esclusivamente nella nuova
W5ConsulenzaRisultato. Date e valori sono quelli dei motori reali WM4/SP4/IV4.
"""
import hashlib
import hmac
import json
import math

from flask import abort, current_app, jsonify, request

from ...accesso import csrf_valido
from ...db import StatoLavoro, W5ConsulenzaRisultato, db
from . import bp, _autorizzato
from .january_v2_step_routes import _assegnata

DATE = {
    "robot": ("2027-01-13",),
    "asrs": ("2027-01-13",),
    "picking": ("2027-01-14",),
    "yard": ("2027-01-15", "2027-01-22"),
    "vision": ("2027-01-21",),
    "drone": ("2027-01-21", "2027-01-27"),
}
TITOLI = {
    "robot": "Reintegro del posto di prelievo",
    "asrs": "Scelta delle ubicazioni dei pallet",
    "picking": "Ondate di prelievo dei clienti",
    "yard": "Preparazione dei camion alle baie",
    "vision": "Verifica del collo prima del carico",
    "drone": "Pianificazione della conta cieca",
}
PREPARAZIONE = {
    "robot": "Nel gestionale apri il reintegro del posto di prelievo 01-04-1 e genera la missione: senza una missione aperta non si può consigliare un trasporto.",
    "asrs": "Nel gestionale controlla i pallet di TR-STD e TR-ALTA nello scaffale e libera almeno una ubicazione: serve un'origine reale e una destinazione disponibile.",
    "picking": "Nel gestionale crea e rilascia l'ondata di Beta e Delta: prima del rilascio non esistono compiti di prelievo da organizzare.",
    "yard": "Nel gestionale crea il trasporto con il vettore previsto e le consegne del giorno: così puoi assegnare una baia a un camion vero.",
    "vision": "Nel gestionale imballa la consegna di Bau Alpen e crea i colli con etichetta SSCC prima della partenza: il controllo deve riferirsi a colli registrati.",
    "drone": "Nel gestionale crea e attiva il documento d'inventario del giorno: la conta deve seguire le sue ubicazioni reali, senza mostrare la quantità teorica.",
}


def _lista(value):
    return value if isinstance(value, list) else []


def _diz(value):
    return value if isinstance(value, dict) else {}


def _num(value):
    try:
        n = float(value)
        return n if math.isfinite(n) else 0
    except (ValueError, TypeError):
        return 0


def _giorno(nome):
    giorno = request.args.get("data") or DATE[nome][0]
    if giorno not in DATE[nome]:
        abort(400, description="La giornata richiesta non appartiene a questo consulente.")
    return giorno


def _stato(uid):
    row = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
    if row is None:
        return None
    try:
        data = json.loads(row.dati)
        return data if isinstance(data, dict) else None
    except (TypeError, ValueError):
        return None


def _contesto(nome, giorno, s):
    wm = _diz(s.get("wm"))
    sped = _diz(s.get("sped"))
    tasks = _lista(wm.get("compiti"))
    quants = _lista(wm.get("quant"))
    bins = _diz(wm.get("ubicazioni"))
    transports = _lista(sped.get("trasporti"))
    deliveries = {str(c.get("numero")): c for c in _lista(s.get("consegne")) if isinstance(c, dict)}
    lines = []
    azione = ""
    if nome == "robot":
        lines = [
            {"id": str(t.get("numero")), "materiale": t.get("mat"),
             "origine": t.get("da"), "destinazione": t.get("a"),
             "quantita": _num(t.get("qta"))}
            for t in tasks if isinstance(t, dict) and t.get("tipo") == "TRASF"
            and t.get("reintegro") and t.get("stato") == "aperto"
            and t.get("a") == "01-04-1" and t.get("creato") == giorno
        ]
        azione = "Conferma la missione reale dalla sua origine al posto di prelievo, dopo aver controllato corsie e carrello."
    elif nome == "asrs":
        lines = [
            {"id": str(q.get("id")), "materiale": q.get("mat"), "ubicazione": q.get("ubic"),
             "pallet": str(q.get("udc") or ""), "quantita": _num(q.get("qta"))}
            for q in quants if isinstance(q, dict) and q.get("mat") in ("TR-STD", "TR-ALTA")
            and _num(q.get("qta")) > 0 and _diz(bins.get(q.get("ubic"))).get("tipo") == "001"
        ]
        # Capienza come in WM4: una UdC per posizione, considerando anche gli arrivi aperti.
        occupate = {str(q.get("ubic")) for q in quants if isinstance(q, dict) and _num(q.get("qta")) > 0}
        occupate |= {str(t.get("a")) for t in tasks if isinstance(t, dict)
                     and t.get("stato") == "aperto" and t.get("tipo") in ("PUTAWAY", "TRASF", "BLOCCO")}
        free = [b for b, v in sorted(bins.items()) if isinstance(v, dict) and v.get("tipo") == "001"
                and not v.get("blocco") and b not in occupate]
        if free and lines:
            lines = [{**x, "ubicazione_consigliata": free[0]} for x in lines]
        else:
            lines = []
        azione = "Controlla peso, portata e compatibilità della destinazione; poi registra tu l'eventuale trasferimento."
    elif nome == "picking":
        lines = [
            {"id": str(t.get("numero")), "ondata": str(t.get("ondata") or ""),
             "consegna": str(t.get("consegna") or ""), "materiale": t.get("mat"),
             "origine": t.get("da"), "quantita": _num(t.get("qta"))}
            for t in tasks if isinstance(t, dict) and t.get("tipo") == "PICK"
            and t.get("stato") == "aperto" and t.get("creato") == giorno
            and t.get("ondata") and str(t.get("consegna")) in deliveries
            and deliveries[str(t.get("consegna"))].get("cliente") in ("C100", "C200")
        ]
        azione = "Preleva nell'ordine dell'ondata e conferma ogni missione con la pistola RF prima dell'imballo."
    elif nome == "yard":
        vettore = "V10" if giorno == "2027-01-15" else "V20"
        lines = [
            {"id": str(t.get("numero")), "vettore": t.get("vettore"),
             "baia": t.get("porta") or "GI-ZONE",
             "consegne": [str(c) for c in _lista(t.get("consegne"))],
             "ora": str(_diz(t.get("tms")).get("ora") or "")}
            for t in transports if isinstance(t, dict) and t.get("data") == giorno
            and t.get("vettore") == vettore and _lista(t.get("consegne"))
        ]
        azione = "Controlla appuntamento, baia e documenti; poi registra l'arrivo e il carico nel gestionale."
    elif nome == "vision":
        bau = {str(c.get("numero")) for c in deliveries.values() if c.get("cliente") == "C510"}
        lines = [
            {"id": str(c.get("sscc")), "consegna": str(c.get("consegna")),
             "materiale": c.get("materiale"), "pezzi": _num(c.get("qta")),
             "peso_lordo": _num(c.get("pesoLordo"))}
            for c in _lista(sped.get("colli")) if isinstance(c, dict) and str(c.get("consegna")) in bau
            and c.get("data") == giorno and str(c.get("sscc") or "").isdigit()
            and len(str(c.get("sscc"))) == 18 and _num(c.get("pesoLordo")) > 0
        ]
        azione = "Confronta etichetta SSCC e peso lordo; in caso di differenza ferma il collo e chiedi il controllo umano."
    elif nome == "drone":
        invs = [
            d for d in _lista(wm.get("inventari")) if isinstance(d, dict)
            and d.get("data") == giorno and d.get("stato") in ("creato", "attivo", "contato")
            and ((giorno == "2027-01-21" and d.get("tipo") == "rotazione"
                  and str(d.get("selezione")).upper() == "C")
                 or (giorno == "2027-01-27" and any(
                     isinstance(x, dict) and x.get("mat") == "FERRO" for x in _lista(d.get("righe")))))
        ]
        if invs:
            doc = invs[-1]
            # MAI includere libro, differenze o quant di inventario nel JSON.
            lines = [
                {"id": str(i + 1), "documento": str(doc.get("numero")),
                 "ubicazione": str(row.get("ubic") or ""), "materiale": str(row.get("mat") or ""),
                 "pallet": str(row.get("udc") or "")}
                for i, row in enumerate(_lista(doc.get("righe"))) if isinstance(row, dict)
                and (giorno != "2027-01-21" or row.get("mat") in ("SL-TAGLIO", ""))
                and (giorno != "2027-01-27" or row.get("mat") in ("FERRO", ""))
            ]
        azione = "Conta fisicamente ogni ubicazione senza vedere il dato a libro; registra la conta nel gestionale e lascia la riconta a un secondo operatore."
    return {"simulatore": nome, "data": giorno, "titolo": TITOLI[nome],
            "righe": lines, "azione": azione}


def _expected(c):
    rows = c["righe"]
    # Numeri dei documenti effettivamente presenti, mai stimati dal browser.
    out = {"riferimento": rows[0]["id"], "numero_elementi": len(rows)}
    nome = c["simulatore"]
    if nome in ("robot", "asrs", "picking"):
        out["quantita_totale"] = round(sum(_num(x.get("quantita")) for x in rows), 2)
    elif nome == "vision":
        out["peso_totale"] = round(sum(_num(x.get("peso_lordo")) for x in rows), 2)
    elif nome == "yard":
        out["consegne_totali"] = sum(len(x.get("consegne", [])) for x in rows)
    # DRONE: solo quante righe contare, MAI stock teorico o quantità di differenza.
    return out


def _signature(uid, c):
    raw = json.dumps({"utente": uid, "contesto": c},
                     ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
    secret = current_app.secret_key
    return hmac.new(secret.encode("utf-8") if isinstance(secret, str) else secret,
                    raw, hashlib.sha256).hexdigest()


def _accesso(nome):
    if nome not in DATE:
        abort(404)
    u = _autorizzato()
    if not u.docente and not _assegnata(u.id):
        return None
    return u


def _pronto(nome, giorno, uid):
    state = _stato(uid)
    if state is None:
        return None, "Non trovo un'azienda salvata: salva prima il lavoro nel gestionale."
    c = _contesto(nome, giorno, state)
    if not c["righe"]:
        return None, PREPARAZIONE[nome]
    return c, None


@bp.get("/api/warehouse5/consulente/<nome>/contesto")
def consulente_contesto(nome):
    u = _accesso(nome)
    if u is None:
        return jsonify(error="Il percorso Gennaio V2 non è assegnato."), 403
    giorno = _giorno(nome)
    c, error = _pronto(nome, giorno, u.id)
    if error:
        return jsonify(error=error, pronto=False, simulatore=nome, data=giorno), 409
    expected = _expected(c)
    primo = c["righe"][0]
    descrizione = (
        "Riferimento " + expected["riferimento"] + ": " +
        str(expected["numero_elementi"]) + " elementi. " +
        ("Quantità complessiva " + str(expected["quantita_totale"]) + ". "
         if "quantita_totale" in expected else "") +
        ("Peso lordo complessivo " + str(expected["peso_totale"]) + " kg. "
         if "peso_totale" in expected else "") +
        ("Consegne complessive " + str(expected["consegne_totali"]) + ". "
         if "consegne_totali" in expected else "")
    )
    consiglio = {
        "prima": "Sei nel controllo del " + giorno[8:10] + "/" + giorno[5:7] + ": " + c["titolo"] + ". Il consulente legge solo il lavoro già salvato.",
        "seconda": c["azione"] + " Nel gestionale verifica " + descrizione +
                   " Apri l'elenco sottostante per le ubicazioni, i colli e i riferimenti effettivi.",
        "terza": "Dopo l'operazione i documenti del gestionale dovranno corrispondere a quelli verificati; il consulente non registra movimenti."
    }
    return jsonify(ok=True, pronto=True, contesto=c, firma=_signature(u.id, c),
                   proposta=expected, consiglio=consiglio)


@bp.post("/api/warehouse5/consulente/<nome>/risultato")
def consulente_risultato(nome):
    u = _accesso(nome)
    if u is None:
        return jsonify(error="Il percorso Gennaio V2 non è assegnato."), 403
    if not csrf_valido(request.headers.get("X-CSRF")):
        return jsonify(error="La sessione di sicurezza è scaduta: riapri la pagina e riprova."), 403
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="Manca il risultato da verificare."), 400
    giorno = str(data.get("data") or "")
    if giorno not in DATE[nome]:
        return jsonify(error="Questa data non appartiene all'esercizio."), 400
    c, error = _pronto(nome, giorno, u.id)
    if error:
        return jsonify(error=error), 409
    firma = str(data.get("firma") or "")
    if not hmac.compare_digest(firma, _signature(u.id, c)):
        return jsonify(error="Il magazzino è cambiato: aggiorna la consulenza e controlla i nuovi dati."), 409
    result = data.get("risultato")
    expected = _expected(c)
    valid = (isinstance(result, dict) and set(result) == set(expected)
             and str(result.get("riferimento")) == expected["riferimento"])
    if valid:
        for key in expected:
            if key == "riferimento":
                continue
            value = result.get(key)
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                valid = False
                break
            if key in ("numero_elementi", "consegne_totali"):
                if not isinstance(value, int) or value != expected[key]:
                    valid = False
                    break
            elif not math.isfinite(value) or abs(value - expected[key]) > 0.000001:
                valid = False
                break
    if not valid:
        detail = ", ".join(str(k).replace("_", " ") + " " + str(v) for k,v in expected.items())
        return jsonify(error="Scrivi i dati reali del documento: " + detail +
                       ". Il consulente li ricalcola dai compiti e dai colli salvati nel gestionale; "
                       "un numero diverso non può essere approvato."), 422
    db.session.add(W5ConsulenzaRisultato(
        utente_id=u.id, simulatore=nome, data_operativa=giorno,
        contesto=json.dumps(c, ensure_ascii=False, sort_keys=True),
        risultato=json.dumps(expected, ensure_ascii=False, sort_keys=True),
        esito="coerente"))
    db.session.commit()
    return jsonify(ok=True, esito="coerente",
                   messaggio="Consiglio registrato. Ora esegui tu l'operazione nel gestionale: nessuna giacenza è stata modificata.")
