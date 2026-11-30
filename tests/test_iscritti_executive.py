import os
from unittest import mock

from tests._client import app, csrf, entra  # noqa: F401
from app.blueprints import docente as dm
from app.db import Utente, db

FINTI = [{"email": "michela@example.it", "nome": "Michela", "cognome": "Sborzacchi", "piano": "completo",
          "iscritto_il": "2026-11-20T10:00:00", "attivato": True, "percent": 40}]


def _risposta():
    r = mock.Mock(status_code=200)
    r.json.return_value = {"iscritti": FINTI}
    return r


def test_elenco_e_crea_account():
    os.environ["EXECUTIVE_API_KEY"] = "k" * 30
    dm._CACHE_EXA.update(t=0, dati=None)
    c = entra()
    with mock.patch("requests.get", return_value=_risposta()):
        html = c.get("/docente/iscritti").get_data(as_text=True)
        assert "Sborzacchi" in html and "Crea account" in html
        pann = c.get("/docente/").get_data(as_text=True)
        assert "senza account" in pann and "michela@example.it" in pann
        r = c.post("/docente/iscritti/crea-account", data={"csrf": csrf(html), "email": "michela@example.it", "nome": "Michela Sborzacchi"}, follow_redirects=True)
        assert "password provvisoria" in r.get_data(as_text=True)
        with app.app_context():
            u = Utente.query.filter_by(email="michela@example.it").first()
            assert u and u.username.startswith("exa-michela")
        dm._CACHE_EXA.update(t=0, dati=None)
        assert "Crea account" not in c.get("/docente/iscritti").get_data(as_text=True)


def test_errore_rete_non_rompe():
    os.environ["EXECUTIVE_API_KEY"] = "k" * 30
    dm._CACHE_EXA.update(t=0, dati=None)
    c = entra()
    with mock.patch("requests.get", side_effect=OSError("x")):
        assert c.get("/docente/iscritti").status_code == 200
        assert c.get("/docente/").status_code == 200
