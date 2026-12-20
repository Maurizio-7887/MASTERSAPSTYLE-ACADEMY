"""Consulenti Warehouse 5.0: proiezioni in SOLA LETTURA dello stato ERP esistente.

La simulazione NON modifica StatoLavoro. Non esporta i valori contabili nelle
conte cieche; gli esiti consultivi vengono scritti esclusivamente nella nuova
W5ConsulenzaRisultato. Date e valori sono quelli dei motori reali WM4/SP4/IV4.
"""
import hashlib
import hmac
import json
import math
import re

from flask import abort, current_app, jsonify, request

from ...accesso import csrf_valido
from ...db import StatoLavoro, W5ConsulenzaRisultato, db
from . import bp, _autorizzato
from .january_v2_step_routes import _assegnata
from .consulente_piano import piano, verifica_piano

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
    except (ValueError, TypeError, OverflowError):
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


def _distanza_porta(b):
    # WM4.geometriaUbic + tragitto da GI-ZONE: stesso reticolo W100.
    m = re.fullmatch(r"0([1-3])-0([1-5])-([12])", str(b))
    return (int(m[1])-1)*8 + int(m[2])*3 if m else math.inf


def _finestra_baia(t, giorno, transports, colli, visite, proposte):
    """Proposta preliminare: regole SP4.suggerisciBaie, turno 06–22 e
    10 min + 3 min/collo arrotondati a 15; nessuna prenotazione."""
    b = _diz(t.get("baia"))
    if b and not b.get("annullata") and not b.get("rinuncia") and b.get("data") == giorno:
        return b.get("codice"), b.get("inizio"), b.get("fine"), "Prenotazione registrata"
    veicolo, targa = t.get("veicolo"), str(t.get("targa") or "").upper()
    cs = [x for x in colli if str(x.get("consegna")) in [str(y) for y in t.get("consegne", [])]]
    if (veicolo not in ("FURGONE", "MOTRICE", "BILICO") or not targa or not cs
            or any(x.get("caricato") for x in cs)
            or not all(any(str(x.get("consegna")) == str(y) for x in cs) for y in t.get("consegne", []))):
        return "Da prenotare", "Non fissato", "Non fissato", "Completa veicolo, targa e imballo"
    durata = math.ceil((10+3*len(cs))/15)*15
    def ora(n):
        return f"{n//60:02d}:{n%60:02d}"
    for j in range(360, 1320-durata+1, 15):
        da, fine = ora(j), ora(j+durata)
        partenza = str(_diz(_diz(t.get("tms")).get("parametri")).get("ora") or "")
        if partenza and fine > partenza:
            continue
        if b.get("uscita") and giorno+"T"+da < b["uscita"]:
            continue
        for codice in ("B01", "B02", "B03"):
            if codice == "B01" and veicolo == "BILICO":
                continue
            impedito = False
            for altro in transports:
                if altro is t:
                    continue
                z = _diz(altro.get("baia"))
                stessa = z.get("codice") == codice or str(altro.get("targa") or "").upper() == targa
                if stessa and z.get("arrivo") and not z.get("uscita") and str(z["arrivo"])[:10] <= giorno:
                    impedito = True
                if (stessa and z.get("data") == giorno and not z.get("annullata") and not z.get("rinuncia")
                        and da < str(z.get("fine") or "") and str(z.get("inizio") or "") < fine):
                    impedito = True
            if any(v.get("stato") not in ("uscito", "annullato") and
                   ((v.get("tipo") == "OUT" and str(v.get("doc")) == str(t.get("numero")))
                    or (str(v.get("targa") or "").upper() == targa and v.get("data") == giorno
                        and da < str(v.get("fine") or "") and str(v.get("inizio") or "") < fine))
                   for v in visite):
                impedito = True
            if any((v[0] == codice or v[1] == targa) and da < v[3] and v[2] < fine for v in proposte):
                impedito = True
            if not impedito:
                proposte.append((codice, targa, da, fine))
                return codice, da, fine, "Finestra proposta da verificare in ERP"
    return "Da prenotare", "Non fissato", "Non fissato", "Nessuna finestra libera compatibile"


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
             "quantita": _num(t.get("qta")), "pallet": str(t.get("udc") or "")}
            for t in tasks if isinstance(t, dict) and t.get("tipo") == "TRASF"
            and t.get("reintegro") and t.get("stato") == "aperto"
            and t.get("a") == "01-04-1" and t.get("creato") == giorno
        ]
        # WM4.requisitoCompito: peso della UdC intera + tara, profilo
        # alto per il livello 2, capacità dei tre mezzi esistenti.
        safety = _lista(_diz(wm.get("sicurezza")).get("checklist"))
        fermi = sorted({str(x.get("oggetto")) for x in safety if isinstance(x, dict)
                        and x.get("tipo") == "CARRELLO" and x.get("data") == giorno
                        and x.get("esito") == "non_idoneo"})
        mezzi = (("C01", 1200, False), ("C02", 1500, True), ("C03", 2500, False))
        for r in lines:
            m = _diz(_diz(s.get("materiali")).get(r["materiale"]))
            q = next((q for q in quants if isinstance(q, dict) and r["pallet"]
                      and str(q.get("udc")) == r["pallet"] and q.get("ubic") == r["origine"]), {})
            peso_unit = _num(m.get("peso"))
            peso = round(peso_unit*max(r["quantita"], _num(q.get("qta")))+25, 2) if peso_unit > 0 else None
            alto = any(str(r[k]).endswith("-2") for k in ("origine", "destinazione"))
            compatibili = [cod for cod, cap, elevato in mezzi if cod not in fermi and peso is not None
                           and peso <= cap and (not alto or elevato)]
            r.update(peso_carico=peso, mezzi_fermi=fermi,
                     mezzo=compatibili[0] if compatibili else "Ferma e verifica")
        azione = "Conferma la missione reale dalla sua origine al posto di prelievo solo dopo il preuso e il controllo del percorso. Non usare un mezzo con non conformità aperta; il suggerimento non certifica l’idoneità."
    elif nome == "asrs":
        # Prima del trasferimento: riutilizza le missioni realmente prodotte
        # dal motore di slotting; nessuna duplicazione della sua logica economica.
        attivi = [t for t in tasks if isinstance(t, dict) and t.get("stato") == "aperto"]
        slot = [t for t in attivi if t.get("tipo") == "TRASF" and t.get("creato") == giorno
                and "slotting" in str(t.get("motivo", "")).lower()
                and t.get("mat") in ("TR-STD", "TR-ALTA")]
        occupate = {str(q.get("ubic")) for q in quants if isinstance(q, dict) and _num(q.get("qta")) > 0}
        occupate |= {str(t.get("a")) for t in attivi if t.get("tipo") not in ("PICK", "STAGING")}
        regole = _diz(wm.get("regoleReintegro"))
        free = [b for b, v in sorted(bins.items()) if isinstance(v, dict) and v.get("tipo") == "001"
                and _num(v.get("cap")) > 0 and not v.get("blocco") and b not in occupate
                and b not in regole]
        if slot:
            lines = [{"id": str(t.get("numero")), "materiale": t.get("mat"),
                      "ubicazione": t.get("da"), "pallet": str(t.get("udc") or ""),
                      "quantita": _num(t.get("qta")), "ubicazione_consigliata": t.get("a"),
                      "modalita": "Missione di slotting ERP"} for t in slot
                     if not _diz(bins.get(t.get("da"))).get("blocco")
                     and not _diz(bins.get(t.get("a"))).get("blocco")]
        elif wm.get("slottingVerificato") != giorno:
            # Esercizio preliminare di disponibilità: non è il calcolo di
            # convenienza ERP. Non assegnare mai la stessa cella a più pallet.
            riservati = {t.get("quant") for t in attivi}
            free.sort(key=lambda b: (_distanza_porta(b), b))
            for q in sorted((q for q in quants if isinstance(q, dict)), key=lambda q: -_distanza_porta(q.get("ubic"))):
                if not isinstance(q, dict) or q.get("mat") not in ("TR-STD", "TR-ALTA"):
                    continue
                u = _diz(bins.get(q.get("ubic")))
                if (u.get("tipo") != "001" or u.get("blocco") or _num(q.get("qta")) <= 0
                        or q.get("id") in riservati or str(q.get("data") or "") > giorno):
                    continue
                if not q.get("udc"):
                    continue
                cella = next((b for b in free if _distanza_porta(b) < _distanza_porta(q.get("ubic"))), None)
                if cella:
                    free.remove(cella)
                else:
                    cella = "Mantieni ubicazione attuale"
                lines.append({"id": str(q.get("id")), "materiale": q.get("mat"),
                              "ubicazione": q.get("ubic"), "pallet": str(q.get("udc")),
                              "quantita": _num(q.get("qta")), "ubicazione_consigliata": cella,
                              "modalita": "Verifica preliminare di disponibilità"})
        azione = "Verifica compatibilità e portata. Se la proposta è preliminare, esegui prima Slotting nel gestionale e segui solo i compiti effettivamente generati; non trasferire un pallet sulla sola base della disponibilità."
    elif nome == "picking":
        lines = [
            {"id": str(t.get("numero")), "ondata": str(t.get("ondata") or ""),
             "consegna": str(t.get("consegna") or ""), "materiale": t.get("mat"),
             "origine": t.get("da"), "quantita": _num(t.get("qta")),
             "sequenza": t.get("seq") or 0, "pallet": str(t.get("udc") or "")}
            for t in tasks if isinstance(t, dict) and t.get("tipo") == "PICK"
            and t.get("stato") == "aperto" and t.get("creato") == giorno
            and t.get("ondata") and str(t.get("consegna")) in deliveries
            and deliveries[str(t.get("consegna"))].get("cliente") in ("C100", "C200")
        ]
        lines.sort(key=lambda r: (r["sequenza"] or 10**9, r["id"]))
        azione = "Preleva nell'ordine dell'ondata e conferma ogni missione con la pistola RF prima dell'imballo."
    elif nome == "yard":
        vettore = "V10" if giorno == "2027-01-15" else "V20"
        proposte = []
        for t in transports:
            if (not isinstance(t, dict) or t.get("data") != giorno
                    or t.get("vettore") != vettore or not _lista(t.get("consegne"))
                    or t.get("partenza")):
                continue
            baia, inizio, fine, modalita = _finestra_baia(t, giorno, transports, _lista(sped.get("colli")), _lista(wm.get("visiteYard")), proposte)
            tms = _diz(_diz(t.get("tms")).get("parametri"))
            lines.append({"id": str(t.get("numero")), "vettore": t.get("vettore"),
                          "baia": str(baia or "Da prenotare"),
                          "inizio": str(inizio or "Non fissato"),
                          "fine": str(fine or "Non fissato"), "modalita": modalita,
                          "consegne": [str(c) for c in _lista(t.get("consegne"))],
                          "ora": str(tms.get("ora") or ""),
                          "veicolo": str(t.get("veicolo") or "Da definire")})
        azione = "Distingui la partenza TMS dalla finestra di baia. Se non è prenotata, completa veicolo e prenotazione nel gestionale prima del carico; non inventare un orario."
    elif nome == "vision":
        bau = {str(c.get("numero")) for c in deliveries.values() if c.get("cliente") == "C510"}
        lines = [
            {"id": str(c.get("sscc")), "consegna": str(c.get("consegna")),
             "materiale": c.get("materiale"), "pezzi": _num(c.get("qta")),
             "peso_lordo": _num(c.get("pesoLordo"))}
            for c in _lista(sped.get("colli")) if isinstance(c, dict) and str(c.get("consegna")) in bau
            and c.get("data") == giorno and not c.get("caricato") and str(c.get("sscc") or "").isdigit()
            and len(str(c.get("sscc"))) == 18 and _num(c.get("pesoLordo")) > 0
        ]
        azione = "Confronta etichetta SSCC e peso lordo; in caso di differenza ferma il collo e chiedi il controllo umano."
    elif nome == "drone":
        invs = [
            d for d in _lista(wm.get("inventari")) if isinstance(d, dict)
            and d.get("data") == giorno and d.get("stato") in ("attivo", "riconta")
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
                and (doc.get("stato") != "riconta" or row.get("riconta"))
            ]
        lines.sort(key=lambda r: (r["ubicazione"], r["id"]))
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
    out["piano"] = piano(c)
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
        if nome == "asrs" and _diz(state.get("wm")).get("slottingVerificato") == giorno:
            return None, "Lo slotting è già stato verificato e non ci sono trasferimenti aperti da esaminare. Prosegui con il prossimo passo."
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
    if not re.fullmatch(r"[a-f0-9]{64}", firma) or not hmac.compare_digest(firma, _signature(u.id, c)):
        return jsonify(error="Il magazzino è cambiato: aggiorna la consulenza e controlla i nuovi dati."), 409
    result = data.get("risultato")
    expected = _expected(c)
    valid = (isinstance(result, dict) and set(result) == set(expected)
             and str(result.get("riferimento")) == expected["riferimento"])
    if valid:
        err_piano = verifica_piano(c, result.get("piano"))
        if err_piano:
            return jsonify(error=err_piano), 422
        for key in expected:
            if key in ("riferimento", "piano"):
                continue
            value = result.get(key)
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                valid = False
                break
            if key in ("numero_elementi", "consegne_totali"):
                if not isinstance(value, int) or value != expected[key]:
                    valid = False
                    break
            elif abs(value) > 10**12 or not math.isfinite(value) or abs(value - expected[key]) > 0.000001:
                valid = False
                break
    if not valid:
        labels = {"riferimento": "riferimento", "numero_elementi": "numero di elementi", "quantita_totale": "quantità totale", "peso_totale": "peso lordo totale a documento", "consegne_totali": "totale consegne"}
        detail = ", ".join(labels[k] + " " + str(v) for k,v in expected.items() if k in labels)
        return jsonify(error="Scrivi i dati reali del documento: " + detail +
                       ". Il consulente li ricalcola dai compiti e dai colli salvati nel gestionale; "
                       "un numero diverso non può essere approvato."), 422
    fermare = nome == "vision" and any(x["decisione"] == "ferma" for x in result["piano"])
    esito = "coerente: collo da fermare" if fermare else "coerente"
    db.session.add(W5ConsulenzaRisultato(
        utente_id=u.id, simulatore=nome, data_operativa=giorno,
        contesto=json.dumps(c, ensure_ascii=False, sort_keys=True),
        risultato=json.dumps({**expected, "piano": result["piano"]}, ensure_ascii=False, sort_keys=True),
        esito=esito))
    db.session.commit()
    return jsonify(ok=True, esito=esito, messaggio=("Controllo registrato: ferma il collo discordante e chiedi una verifica umana prima del carico." if fermare else "Consiglio registrato. Ora esegui tu l’operazione nel gestionale: nessuna giacenza è stata modificata."))
