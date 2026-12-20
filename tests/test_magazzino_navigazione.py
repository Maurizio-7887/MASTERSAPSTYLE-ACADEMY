"""Navigazione a quattro tappe: controllo reale delle pagine e delle autorizzazioni."""
import os
from html.parser import HTMLParser
from unittest.mock import patch
from tests._client import app, docente
from tests.test_warehouse5_block7_exam import allieva
from tests.test_warehouse5_block8_activate import completed_december
from app.db import AvanzamentoGuida, Impostazione, StatoLavoro, W5GennaioBase, db
from app.blueprints.warehouse5.january_v2_activation import FLAG, version_key

URL = "/vuoto/magazziniere"


class Blocchi(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.tappe = []
        self.simulatori = []
        self.integrativi = []
        self.links = {}
        self.ids = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "data-tappa" in a:
            self.tappe.append(a["data-tappa"])
        if "data-simulatore" in a:
            self.simulatori.append(a["data-simulatore"])
        if "data-laboratorio-integrativo" in a:
            self.integrativi.append(a["data-laboratorio-integrativo"])
        if "id" in a:
            self.ids.append(a["id"])
            if tag == "a":
                self.links[a["id"]] = a.get("href", "")


def home(c, tappa=""):
    r = c.get(URL + ("?tappa=" + tappa if tappa else ""))
    assert r.status_code == 200
    return Blocchi(r.get_data(as_text=True))


def test_quattro_tappe_e_catalogo_completo():
    b = home(docente())
    assert b.tappe == ["1", "2", "3", "4"]
    assert b.links["tile-lezioni"].endswith("?lezione=fondamenti#lezioni")
    assert "esercizio_guida=dicembre-magazzino" in b.links["apri-simulatore-erp"]
    assert b.links["tile-mappa"] == URL + "?tappa=3"
    assert b.links["tile-avanzato"] == URL + "?tappa=4"
    assert not b.simulatori and not b.integrativi
    c = home(docente(), "3")
    a = home(docente(), "4")
    assert set(c.simulatori) == {"picking", "vision", "yard", "asrs", "drone", "robot"}
    assert set(c.integrativi) == {"rfid", "regex", "control-tower", "sop"}
    assert "uf9-pistoia" in c.links["laboratorio-inventario"]
    assert "decision-lab" in c.links["laboratorio-decisioni"]
    assert "esercizio_guida=magazziniere-5-v2" in a.links["apri-avanzato"]
    assert a.links["apri-esame-finale"].endswith("/magazzino-5-0/esame")
    for blocco in (b, c, a):
        assert len(blocco.ids) == len(set(blocco.ids)), "ID duplicati nella pagina del corso"
    for blocco, keys in ((c, ("laboratorio-inventario", "laboratorio-decisioni")), (a, ("apri-avanzato", "apri-esame-finale"))):
        for key in keys:
            assert docente().get(blocco.links[key]).status_code == 200


def test_allieva_nuova_e_attivazione_protetta():
    uid, c = allieva("nav-nuova")
    with patch.dict(os.environ, {FLAG: "0"}):
        b = home(c, "4")
        assert "apri-avanzato" not in b.links and "attiva-avanzato" not in b.ids
        completed_december(uid)
        b = home(c, "4")
        assert "attiva-avanzato" not in b.ids
    with patch.dict(os.environ, {FLAG: "1"}):
        b = home(c, "4")
        assert "attiva-avanzato" in b.ids and "apri-avanzato" not in b.links
        with app.app_context():
            assert db.session.get(Impostazione, version_key(uid)) is None
            assert db.session.get(W5GennaioBase, uid) is None
            before = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first().dati
        with c.session_transaction() as s:
            csrf = s["csrf"]
        assert c.post("/api/warehouse5/january-v2/activate", headers={"X-CSRF": csrf}).status_code == 200
        b = home(c, "4")
        assert "esercizio_guida=magazziniere-5-v2" in b.links["apri-avanzato"]
        with c.session_transaction() as s:
            assert s["guida_integrata"] == "magazziniere-5-v2"
        with app.app_context():
            assert StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first().dati == before


def test_allieva_storica_riprende_v1_senza_conversione():
    uid, c = allieva("nav-storica")
    with app.app_context():
        db.session.add(AvanzamentoGuida(utente_id=uid, esercizio="magazziniere-5", versione="erp-ft",
                                      posizione=0, posizione_massima=0, totale=82, passi={}))
        db.session.commit()
    with patch.dict(os.environ, {FLAG: "1"}):
        b = home(c, "4")
        assert b.links["apri-avanzato"].endswith("esercizio_guida=magazziniere-5&riprendi=1")
        assert "attiva-avanzato" not in b.ids
        with app.app_context():
            assert db.session.get(Impostazione, version_key(uid)) is None
            assert db.session.get(W5GennaioBase, uid) is None
