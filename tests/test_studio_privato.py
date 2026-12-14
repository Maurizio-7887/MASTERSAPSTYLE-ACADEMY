"""Studio privato SAP: solo il docente titolare entra; lo stato del ripasso si salva per utente con CSRF."""
import json
import os

import pytest


@pytest.fixture()
def app(tmp_path, monkeypatch):
    monkeypatch.setenv("ACADEMY_DATI", str(tmp_path))
    monkeypatch.setenv("DOCENTE_USERNAME", "maurizio")
    monkeypatch.setenv("DOCENTE_PASSWORD", "prova-segreta-123")
    monkeypatch.setenv("SECRET_KEY", "x")
    from app import create_app
    from app.db import Utente, db
    a = create_app()
    a.config["TESTING"] = True
    with a.app_context():
        for nome, ruolo in (("filippo", "docente"), ("anna", "allievo")):
            if not Utente.query.filter_by(username=nome).first():
                u = Utente(username=nome, nome=nome.title(), ruolo=ruolo, deve_cambiare_password=False)
                u.imposta_password("prova-segreta-123")
                db.session.add(u)
        m = Utente.query.filter_by(username="maurizio").first()
        m.deve_cambiare_password = False
        db.session.commit()
    return a


def entra(client, nome):
    client.get("/accesso")
    with client.session_transaction() as s:
        tok = s.get("csrf")
    r = client.post("/accesso", data={"username": nome, "password": "prova-segreta-123", "csrf": tok})
    assert r.status_code in (302, 303), r.data[:300]
    with client.session_transaction() as s:
        return s.get("csrf")


def test_solo_il_titolare(app):
    for nome, atteso in (("anna", 403), ("filippo", 403), ("maurizio", 200)):
        c = app.test_client()
        entra(c, nome)
        assert c.get("/studio/").status_code == atteso, nome
        assert c.get("/api/studio/stato").status_code == atteso, nome


def test_salva_e_rilegge(app):
    c = app.test_client()
    tok = entra(c, "maurizio")
    pagina = c.get("/studio/").get_data(as_text=True)
    assert "studio-domande.js" in pagina and "Studio privato SAP" in pagina
    assert c.get("/api/studio/stato").get_json() == {"dati": None, "rev": 0}
    corpo = {"dati": {"voci": {"SD-abc": {"box": 1, "streak": 1}}, "sessioni": []}}
    assert c.post("/api/studio/stato", data=json.dumps(corpo), headers={"X-CSRF": "sbagliato"}).status_code == 403
    r = c.post("/api/studio/stato", data=json.dumps(corpo), headers={"X-CSRF": tok})
    assert r.get_json() == {"ok": True, "rev": 1}
    assert c.get("/api/studio/stato").get_json()["dati"]["voci"]["SD-abc"]["streak"] == 1
    assert c.post("/api/studio/stato", data=json.dumps({"dati": "x"}), headers={"X-CSRF": tok}).status_code == 400


def test_menu_docente(app):
    c = app.test_client()
    entra(c, "maurizio")
    assert "Studio privato SAP" in c.get("/docente/").get_data(as_text=True)
    c2 = app.test_client()
    entra(c2, "filippo")
    assert "Studio privato SAP" not in c2.get("/docente/").get_data(as_text=True)


def test_collegamenti_al_simulatore(app):
    """Ogni «Provalo nel simulatore» della banca domande porta a una pagina vera."""
    import re
    testo = open(os.path.join(os.path.dirname(__file__), "..", "app/blueprints/studio/static/studio-domande.js"), encoding="utf-8").read()
    percorsi = sorted(set(re.findall(r"p: '([^']+)'", testo)))
    assert len(percorsi) > 10
    adapter = app.url_map.bind("localhost")
    for p in percorsi:
        ep, _ = adapter.match("/vuoto/s4/" + p, method="GET")
        assert ep, p


def test_standalone_generato(tmp_path):
    """La versione standalone si genera dal codice online e contiene tutte le pagine del sistema integrato e lo studio."""
    import subprocess
    import sys
    uscita = tmp_path / "standalone.html"
    root = os.path.join(os.path.dirname(__file__), "..")
    subprocess.run([sys.executable, os.path.join(root, "tools/standalone_erp.py"), str(uscita)], check=True, cwd=root, capture_output=True)
    testo = uscita.read_text(encoding="utf-8")
    assert len(testo) > 500_000
    for pezzo in ("window.SA =", "STUDIO_DOMANDE", "erp_gruppo.consolidato", "erp_produzione.capacita", "erp_magazzino.scwm", "Esporta il lavoro"):
        assert pezzo in testo, pezzo
    assert "&amp;amp;" not in testo
