"""Verifica dell'esame nuovo con stato prodotto dai motori, non fixture inventate."""
import copy
import json
import os
from pathlib import Path
import subprocess
from unittest.mock import patch

import pytest

from app.blueprints.warehouse5.final_exam_v2 import VERSIONE, valuta
from app.blueprints.warehouse5.january_v2_activation import version_key, NEW
from app.db import Impostazione, StatoLavoro, W5EsamePratico, W5GennaioBase, W5EsameRisposta, db
from tests._client import app, docente
from tests.test_warehouse5_block7_exam import allieva, token

ROOT = Path(__file__).resolve().parents[1]
API = "/api/warehouse5/esame/"


@pytest.fixture(scope="module")
def scenario(tmp_path_factory):
    tmp = tmp_path_factory.mktemp("w5-29")
    jan, exam = tmp / "jan.json", tmp / "exam.json"
    # Se il collaudo appena eseguito fornisce i file, riusali; altrimenti generali.
    if os.environ.get("MSA_FASE4_TEST_DIR"):
        p = Path(os.environ["MSA_FASE4_TEST_DIR"])
        jan, exam = p / "jan-fixture.json", p / "exam-fixture.json"
    else:
        env = dict(os.environ, MSA_DICEMBRE_VARIANTE="fixture", MSA_GENNAIO_V2_FINALE=str(jan))
        subprocess.run(["node", "tests/esercizio-gennaio-v2.js"], cwd=ROOT, env=env, check=True)
        subprocess.run(["node", "tests/esame-29-gennaio-scenario.js"], cwd=ROOT,
                       env=dict(env, MSA_ESAME_29_FINALE=str(exam)), check=True)
    return json.loads(jan.read_text()), json.loads(exam.read_text())


def test_perfetta_e_inattiva(scenario):
    _, x = scenario
    v = valuta(x["foto"], x["dopo"], x["risposte"])
    assert v["totale"] == 100 and v["superato"]
    assert sum(i["su"] for i in v["punteggi"].values()) == 100
    v = valuta(x["foto"], x["prima"], x["risposte"])
    assert v["totale"] == 0 and not v["superato"]
    assert v["essenziali_mancanti"]
    assert all(r["spiegazione"] for r in v["dettaglio"] if not r["ok"])


def test_sicurezza_e_credito(scenario):
    _, x = scenario
    d = copy.deepcopy(x["dopo"])
    d["wm"]["sicurezza"]["checklist"] = [c for c in d["wm"]["sicurezza"]["checklist"]
                                          if not (c["tipo"] == "DPI" and c["data"] == "2027-01-29")]
    v = valuta(x["foto"], d, x["risposte"])
    assert v["totale"] >= 75 and not v["superato"] and v["violazioni_sicurezza"]
    d = copy.deepcopy(x["dopo"])
    sigma = next(o for o in d["ordini"] if o.get("rif") == "SIGMA-ESAME-0129")
    sigma["consegnato"] = 300
    v = valuta(x["foto"], d, x["risposte"])
    assert not v["superato"] and any("Sigma" in s for s in v["violazioni_sicurezza"])
    d = copy.deepcopy(x["dopo"])
    d["sped"]["colli"][-1]["caricato"] = True
    assert not valuta(x["foto"], d, x["risposte"])["superato"]


def test_seimila_e_documenti_precedenti(scenario):
    _, x = scenario
    d, r = copy.deepcopy(x["dopo"]), copy.deepcopy(x["risposte"])
    d["acquisti"][-1]["qta"] = 6000
    r["riordino"] = {"quantita": 6000, "motivo": "ai"}
    v = valuta(x["foto"], d, r)
    assert not v["superato"]
    assert any("6000" in (r["spiegazione"] or "") and "massimo" in r["spiegazione"] for r in v["dettaglio"])
    d = copy.deepcopy(x["dopo"])
    d["qm"]["lotti"][-1]["data"] = "2027-01-28"
    assert not valuta(x["foto"], d, x["risposte"])["superato"]
    assert valuta(x["foto"], x["dopo"], x["risposte"], 3, 1)["totale"] == 95


def test_nuovo_esame_rotte_e_persistenza(scenario):
    jan, x = scenario
    uid, c = allieva("fase4-nuova")
    with app.app_context():
        st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").one()
        st.dati = json.dumps(x["prima"])
        db.session.add(W5GennaioBase(utente_id=uid, base=json.dumps(jan["prima"])))
        db.session.add(Impostazione(chiave=version_key(uid), valore=json.dumps({"version": NEW})))
        db.session.commit()
    with patch.dict(os.environ, {"MASTER_WAREHOUSE_JAN_V2_ENABLE": "1"}):
        t = token(c)
        h = {"X-CSRF": t}
        assert c.post(API + "inizia", headers=h).status_code == 200
        assert c.post(API + "inizia", headers=h).status_code == 409
        html = c.get("/vuoto/magazzino-5-0/esame").get_data(as_text=True)
        assert "2776 kg" in html and "Dove sei e cosa farai" in html
        assert c.post(API + "risposta", json={"evento": "riordino"}).status_code == 403
        # Aggiornamento effettuato dall'ERP, non dalle rotte d'esame.
        with app.app_context():
            e = W5EsamePratico.query.filter_by(utente_id=uid).one()
            assert json.loads(e.base)["versione"] == VERSIONE
            base_persistita = e.base
            st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").one()
            st.dati = json.dumps(x["dopo"])
            stato_salvato = st.dati
            db.session.commit()
        for evento, r in x["risposte"].items():
            assert c.post(API + "risposta", headers=h, json=dict(r, evento=evento)).status_code == 200
        for livello in (1, 2, 3):
            r = c.post(API + "aiuto", headers=h, json={"passo": "turno", "livello": 3})
            assert r.status_code == 200 and r.json["livello"] == livello
        assert c.post(API + "aiuto", headers=h, json={"passo": "turno"}).status_code == 409
        assert docente().get(API + str(uid)).json["totale"] == 95
        res = c.post(API + "consegna", headers=h)
        assert res.status_code == 200 and res.json["verbale"]["superato"]
        assert res.json["verbale"]["versione"] == VERSIONE
        assert c.post(API + "risposta", headers=h, json={"evento": "riordino"}).status_code == 409
        with app.app_context():
            st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").one()
            assert st.dati == stato_salvato
            e = W5EsamePratico.query.filter_by(utente_id=uid).one()
            assert e.base == base_persistita and W5EsameRisposta.query.filter_by(esame_id=e.id).count() == 6
            esito = e.esito
            st.dati = json.dumps(x["prima"])
            db.session.commit()
        assert docente().get(API + str(uid)).json == json.loads(esito)
        html = docente().get("/vuoto/magazzino-5-0/esame").get_data(as_text=True)
        assert "95/100" in html and "Eventi e prove" in html


def test_non_apre_prima_di_gennaio():
    _, c = allieva("fase4-prima-di-gennaio")
    with patch.dict(os.environ, {"MASTER_WAREHOUSE_JAN_V2_ENABLE": "1"}):
        assert c.post(API + "inizia", headers={"X-CSRF": token(c)}).status_code == 409


def test_vecchio_consegnato_non_ricalcolato():
    from app.db import adesso
    uid, c = allieva("fase4-storico")
    with app.app_context():
        st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").one()
        base = st.dati
        storico = json.dumps({"totale": 82, "superato": True, "giudizio": "Verbale precedente",
                              "punteggi": {}, "dettaglio": [], "eventi": []})
        db.session.add(W5EsamePratico(utente_id=uid, base=base, esito=storico, consegnato=adesso()))
        db.session.commit()
    assert docente().get(API + str(uid)).json == json.loads(storico)
    assert c.post(API + "consegna", headers={"X-CSRF": token(c)}).status_code == 409
    with app.app_context():
        e = W5EsamePratico.query.filter_by(utente_id=uid).one()
        assert e.base == base and e.esito == storico
        assert StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").one().dati == base
        assert W5EsameRisposta.query.filter_by(esame_id=e.id).count() == 0
