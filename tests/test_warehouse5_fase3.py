"""Fase 3: consulenze vere ma in sola lettura (db di test temporaneo)."""
import copy
import json
import re
import unittest

from tests._client import app, docente
from tests.test_warehouse5_block7_exam import allieva
from tests.w5_giornata import dicembre
from app.db import Impostazione, StatoLavoro, W5ConsulenzaRisultato, db
from app.blueprints.warehouse5.january_v2_activation import version_key, NEW


def prepare(username, state):
    uid, c = allieva(username)
    with app.app_context():
        st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
        st.dati = json.dumps(state)
        a = db.session.get(Impostazione, version_key(uid))
        if a is None:
            db.session.add(Impostazione(chiave=version_key(uid), valore=json.dumps({"version": NEW})))
        else:
            a.valore = json.dumps({"version": NEW})
        db.session.commit()
    return uid, c


def scenario():
    s = copy.deepcopy(dicembre())
    w = s["wm"]
    w.setdefault("compiti", []).extend([
        {"numero": "9001", "tipo": "TRASF", "reintegro": True, "stato": "aperto",
         "creato": "2027-01-13", "mat": "TR-STD", "qta": 12,
         "da": "01-01-1", "a": "01-04-1"},
        {"numero": "9002", "tipo": "PICK", "stato": "aperto",
         "creato": "2027-01-14", "mat": "TR-STD", "qta": 20,
         "da": "01-01-1", "a": "GI-ZONE",
         "ondata": "ONDA-1", "consegna": "80000123"}
    ])
    w.setdefault("quant", []).append({"id": "Q990", "ubic": "01-01-1",
                                       "mat": "TR-STD", "qta": 20, "udc": "19999"})
    s.setdefault("consegne", []).append({"numero": "80000123", "cliente": "C100"})
    s.setdefault("sped", {}).setdefault("trasporti", []).append({
        "numero": "1005", "data": "2027-01-15", "vettore": "V10",
        "porta": "GI-ZONE", "consegne": ["80000123"]})
    s["consegne"].append({"numero": "80000124", "cliente": "C510"})
    s["sped"].setdefault("colli", []).append({
        "sscc": "380123450000000013", "consegna": "80000124",
        "data": "2027-01-21", "materiale": "TR-STD",
        "qta": 19, "pesoLordo": 253})
    w.setdefault("inventari", []).append({
        "numero": "C77", "data": "2027-01-21", "tipo": "rotazione",
        "selezione": "C", "stato": "attivo",
        "righe": [{"ubic": "03-05-2", "mat": "SL-TAGLIO",
                   "udc": "1928", "libro": 987654, "conta1": None}]})
    w["inventari"].append({
        "numero": "F88", "data": "2027-01-27", "tipo": "ubicazioni",
        "stato": "attivo", "righe": [{"ubic": "F-02", "mat": "FERRO",
                                    "udc": "1929", "libro": 888888}]})
    return s


class Fase3Test(unittest.TestCase):
    def test_denies_anonymous(self):
        c = app.test_client()
        self.assertIn(c.get("/api/warehouse5/consulente/robot/contesto").status_code, (401, 403))
        self.assertIn(c.post("/api/warehouse5/consulente/robot/risultato",
                             json={}).status_code, (401, 403))

    def test_missing_day_explains_what_and_why(self):
        uid, c = prepare("fase3-no-data", dicembre())
        r = c.get("/api/warehouse5/consulente/robot/contesto?data=2027-01-13")
        self.assertEqual(r.status_code, 409)
        self.assertIn("gestion", r.json["error"].lower())
        self.assertIn("senza una missione aperta", r.json["error"].lower())

    def test_all_six_get_real_context_and_blind_inventory(self):
        uid, c = prepare("fase3-six", scenario())
        for name, date in [
            ("robot", "2027-01-13"), ("asrs", "2027-01-13"),
            ("picking", "2027-01-14"), ("yard", "2027-01-15"),
            ("vision", "2027-01-21"), ("drone", "2027-01-21"),
            ("drone", "2027-01-27")]:
            with self.subTest(name=name, date=date):
                r = c.get(f"/api/warehouse5/consulente/{name}/contesto?data={date}")
                self.assertEqual(r.status_code, 200, r.get_json())
                self.assertTrue(r.json["firma"])
                self.assertTrue(r.json["contesto"]["righe"])
                self.assertEqual(len(r.json["firma"]), 64)
                if name == "drone":
                    source = json.dumps(r.json, ensure_ascii=False)
                    self.assertNotIn("987654", source)
                    self.assertNotIn("888888", source)
                    self.assertNotIn('"libro"', source)

    def test_scelte_per_missione_e_vision(self):
        uid, c = prepare("fase3-operativa", scenario())
        page = c.get("/vuoto/magazzino-5-0/robot?contesto=1")
        self.assertNotIn("Azzera esercizio", page.get_data(as_text=True))
        csrf = re.search(r'"csrf":\s*"([^"]+)"', page.get_data(as_text=True)).group(1)
        headers = {"X-CSRF": csrf}
        robot = c.get("/api/warehouse5/consulente/robot/contesto").json
        url = "/api/warehouse5/consulente/robot/risultato"
        data = {"data": robot["contesto"]["data"], "firma": robot["firma"],
                "risultato": copy.deepcopy(robot["proposta"])}
        data["risultato"]["piano"][0]["destinazione"] = "F-02"
        r = c.post(url, json=data, headers=headers)
        self.assertEqual(r.status_code, 422)
        self.assertIn("01-04-1", r.json["error"])
        data["risultato"] = copy.deepcopy(robot["proposta"])
        data["firma"] = "é" * 64
        self.assertEqual(c.post(url, json=data, headers=headers).status_code, 409)
        vision = c.get("/api/warehouse5/consulente/vision/contesto").json
        vdata = {"data": vision["contesto"]["data"], "firma": vision["firma"],
                 "risultato": copy.deepcopy(vision["proposta"])}
        vdata["risultato"]["piano"][0]["peso_lordo"] = 251
        vu = "/api/warehouse5/consulente/vision/risultato"
        self.assertEqual(c.post(vu, json=vdata, headers=headers).status_code, 422)
        vdata["risultato"]["piano"][0]["decisione"] = "ferma"
        self.assertEqual(c.post(vu, json=vdata, headers=headers).status_code, 200)
        with app.app_context():
            saved = W5ConsulenzaRisultato.query.filter_by(utente_id=uid).one()
            self.assertEqual(json.loads(saved.risultato)["piano"][0]["decisione"], "ferma")

    def test_signature_count_and_erp_are_protected(self):
        s = scenario()
        uid, c = prepare("fase3-signed", s)
        page = c.get("/vuoto/magazzino-5-0/robot?contesto=1")
        self.assertEqual(page.status_code, 200)
        csrf = re.search(r'"csrf":\s*"([^"]+)"', page.get_data(as_text=True)).group(1)
        url = "/api/warehouse5/consulente/robot/risultato"
        ctxt = c.get("/api/warehouse5/consulente/robot/contesto").json
        data = {"data": "2027-01-13", "firma": ctxt["firma"], "risultato": ctxt["proposta"]}
        with app.app_context():
            original = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first().dati
        self.assertEqual(c.post(url, json=data).status_code, 403)
        forged = dict(data, firma="0" * 64)
        self.assertEqual(c.post(url, json=forged, headers={"X-CSRF": csrf}).status_code, 409)
        bad = dict(data, risultato={**ctxt["proposta"], "quantita_totale": 999})
        self.assertEqual(c.post(url, json=bad, headers={"X-CSRF": csrf}).status_code, 422)
        self.assertEqual(c.post(url, json=data, headers={"X-CSRF": csrf}).status_code, 200)
        with app.app_context():
            self.assertEqual(StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first().dati, original)
            saved = W5ConsulenzaRisultato.query.filter_by(utente_id=uid).all()
            self.assertEqual(len(saved), 1)
            self.assertEqual(saved[0].esito, "coerente")
        report = docente().get("/vuoto/magazzino-5-0/docente")
        self.assertEqual(report.status_code, 200)
        self.assertIn(b"fase3-signed", report.data)


if __name__ == "__main__":
    unittest.main(verbosity=2)


class SalvataggioOnlineSimulatoriTest(unittest.TestCase):
    """Correzione di Claude: i sei simulatori liberi non perdono il lavoro (prima era nel browser, ora sul server)."""

    def test_salva_e_ricarica_dal_server_senza_memoria_del_browser(self):
        from app.blueprints.warehouse5 import SIMULATORI
        uid, c = allieva("sim_online_1")
        for nome in SIMULATORI:
            pagina = c.get(f"/vuoto/magazzino-5-0/{nome}").get_data(as_text=True)
            self.assertIn("window.__W5_SALVATO__=null", pagina, nome)
            self.assertNotIn("localStorage.setItem", pagina, nome)
            csrf = re.search(r'"csrf": "([^"]+)"', pagina)[1]
            stato = {"v": 9, "scen": 0, "nota": "</script><script>alert(1)</script>"}
            r = c.post(f"/api/warehouse5/simulatore/{nome}/stato", data=json.dumps(stato),
                       headers={"X-CSRF": csrf, "Content-Type": "application/json"})
            self.assertEqual(r.status_code, 200, nome)
            pagina = c.get(f"/vuoto/magazzino-5-0/{nome}").get_data(as_text=True)
            self.assertIn('"nota": "<\\/script><script>alert(1)<\\/script>"', pagina, nome)
            self.assertEqual(c.post(f"/api/warehouse5/simulatore/{nome}/stato", data="{}",
                                    headers={"X-CSRF": "sbagliato"}).status_code, 403)
        with app.app_context():
            self.assertEqual(StatoLavoro.query.filter(StatoLavoro.utente_id == uid,
                                                      StatoLavoro.versione.like("w5sim-%")).count(), len(SIMULATORI))
            self.assertIsNotNone(StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first(),
                                 "il gestionale dell'allieva resta separato")
