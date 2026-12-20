"""Costruisce, a partire dallo stato REALE di fine Dicembre, lo stato di
un'allieva che ha svolto bene la giornata d'esame (con i campi che scrivono i
motori ERP veri: mm-logica, W5_SAFETY, W5_EPAL, W5_INTERNATIONAL, W5_CYCLE)."""
import copy
import json
from pathlib import Path

FIXTURE = Path(__file__).resolve().parent / "fixtures" / "dicembre-magazzino-finale.json"
G = "2027-01-29"


def dicembre():
    d = json.loads(FIXTURE.read_text(encoding="utf-8"))
    return d.get("S", d)


def giornata_completa(base=None):
    s = copy.deepcopy(base or dicembre())
    wm = s["wm"]
    comp = wm["compiti"]
    sic = wm.setdefault("sicurezza", {"checklist": [], "handover": []})
    for i, (tipo, ogg) in enumerate([("DPI", "Zona A"), ("CARRELLO", "C02"), ("PEDONI", "Corsia 03")], 1):
        sic["checklist"].append({"id": f"SAFE-{i:06d}", "tipo": tipo, "data": G, "turno": "1",
                                 "oggetto": ogg, "operatore": "Anna", "esito": "idoneo",
                                 "dettagli": "ok", "difetti": []})
    sic["checklist"].append({"id": "SAFE-000004", "tipo": "CARRELLO", "data": G, "turno": "1", "oggetto": "C01",
                             "operatore": "Anna", "esito": "non_idoneo", "dettagli": "dopo l'urto",
                             "difetti": ["forca sinistra piegata"], "bloccante": True})
    sic["handover"].append({"id": "HAND-000001", "data": G, "turno": "1", "autore": "Anna",
                            "ricevente": "Marco", "note": "Pallet bloccato in 03-05-2", "stato": "consegnato"})

    def task(n, **kw):
        t = {"numero": n, "stato": "confermato", "confermato": G, "risorsa": "MAG01 Anna"}
        t.update(kw)
        comp.append(t)
        return t

    # qualità: entrata 101 con lotto QM, risultati, decisione, rifiutato in Q-ZONE
    s["qm"] = {"operativi": {"FERRO": {"origine": "01"}}, "lotti": [{
        "numero": "QM-1", "operativo": True, "origine": "01", "doc": "5000000020",
        "risultati": {"valori": [{"car": "piegatura", "esito": "KO", "qta": 100}]},
        "decisione": {"codice": "RP", "rifiutata": 100}, "stato": "chiuso"}]}
    s["movimenti"].append({"data": G, "mat": "FERRO", "qta": 2500, "tipo": "101", "rif": "4500000005",
                           "qm": "QM-1", "lotti": [{"lotto": "COL-0107", "qta": 2500}]})
    wm["quant"].append({"id": "Q900", "ubic": "Q-ZONE", "mat": "FERRO", "qta": 100, "qm": "QM-1", "lotto": "COL-0107"})
    # reso 122 completo
    task("R-1", tipo="PICK", mat="FERRO", qta=100, da="Q-ZONE", a="GI-ZONE")
    s["resiFornitore"] = [{"riferimento": "RS-1", "movimento": "122", "ordine": "4500000005",
                           "documento": "5000000020", "lotto": "COL-0107", "motivo": "tubi piegati",
                           "qta": 100, "compiti": ["R-1"], "ddt": "DR-1", "stato": "spedito",
                           "docUscita": "5000000021"}]
    s["movimenti"].append({"data": G, "mat": "FERRO", "qta": -100, "tipo": "122", "rif": "RS-1",
                           "lotti": [{"lotto": "COL-0107", "qta": 100}]})
    s["giacenze"]["FERRO"] += 2400
    # pallet danneggiato
    task("B-1", tipo="BLOCCO", motivo="montante rotto", mat="SL-TAGLIO", da="03-05-2", a="Q-ZONE")
    # richiamo della colata di Dicembre con i riscontri confermati dei due clienti
    s.setdefault("tracciabilita", {}).setdefault("richiami", []).append({
        "id": "REC-0001", "radici": [{"mat": "FERRO", "lotto": "COL-1206"}], "data": G, "stato": "aperto",
        "motivo": "certificato della colata fuori tolleranza", "storia": [],
        "risposte": {"80000001": {"data": G, "esito": "confermato", "nota": "isolate"},
                     "80000009": {"data": G, "esito": "confermato", "nota": "isolate"}}})
    # ordine urgente in cross-dock
    task("X-1", tipo="PICK", crossDock=True, mat="TR-STD", qta=80, da="GR-ZONE", a="GI-ZONE", consegna="80000009")
    s["consegne"].append({"numero": "80000009", "cliente": "C300", "materiale": "TR-STD", "qta": 80,
                          "ddt": "9", "pgi": G})
    # reintegro
    task("RI-1", tipo="REINTEGRO", reintegro=True, mat="TR-STD", qta=40, da="02-01-1", a="01-01-1")
    # inventario a rotazione
    wm["inventari"].append({"numero": "7", "tipo": "rotazione", "stato": "chiuso", "contatore": "Anna",
                            "contatore2": "Luca", "righe": [{"riconta": True, "conta1": 10, "conta2": 9,
                                                             "contatore1": "Anna", "contatore2": "Luca"}],
                            "w5Cycle": {"planner": "Resp. magazzino", "approved": {"da": "Sara"},
                                        "posted": {"documenti": ["LI21-1"]}}})
    # trasporto, POD, reclamo, consuntivo, EPAL, CMR
    s["sped"].setdefault("trasporti", []).append({"numero": "T-1", "vettore": "V01", "consegne": ["80000001"],
        "tms": {"fermate": [{"cliente": "C100", "arrivoEff": G,
                             "pod": [{"ddt": "1", "consegna": "80000001", "esito": "con riserva"}]}],
                "consuntivo": {"otif": 1}}})
    # reso cliente della consegna con POD (fattura → consegna 80000001)
    s.setdefault("fatture", []).append({"numero": "90000099", "consegna": "80000001", "cliente": "C100"})
    s["ordini"].append({"numero": "60000099", "tipo": "RE", "data": G, "fattura": "90000099", "cliente": "C100",
                        "materiale": "TR-STD", "qta": 10})
    s["sped"]["scambioPallet"] = [{"id": "EPAL-00001", "tipo": "uscita", "vettore": "V01", "trasporto": "T-1",
                                   "ddt": "1", "consegna": "80000001", "qta": 4, "data": G, "rif": "E1"}]
    s["sped"]["saldoPallet"] = [{"vettore": "V01", "data": G, "verificatore": "Sara", "usciti": 4,
                                 "rientrati": 0, "daRientrare": 4, "confermato": True}]
    s["sped"]["cmr"] = [{"numero": "CMR-1", "mittente": "Ferro & Transenne", "vettore": "V02",
                         "destinatario": "Bau Alpen GmbH", "ddt": "10"}]
    return s
