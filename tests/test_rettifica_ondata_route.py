"""Flask/SQLite isolato: anteprima, revisione, archivio e autorizzazione."""
import hashlib
import json

from tests._client import app, csrf, docente, entra
from app.db import ArchivioLavoro, AvanzamentoGuida, StatoLavoro, Utente, db
from tests.test_rettifica_ondata import stato


def test_rettifica_docente():
    dati = json.dumps(stato())
    with app.app_context():
        ids = []
        for username in ("data-rf-uno", "data-rf-due"):
            u = Utente(username=username, nome=username, email="",
                       ruolo="allievo", attivo=True, deve_cambiare_password=False)
            u.imposta_password("test-data-rf")
            db.session.add(u)
            db.session.flush()
            ids.append(u.id)
            db.session.add(StatoLavoro(utente_id=u.id, versione="erp-ft", dati=dati, rev=3))
            db.session.add(AvanzamentoGuida(utente_id=u.id, esercizio="magazziniere-5",
                versione="erp-ft", posizione=44, posizione_massima=44, totale=80,
                passi={"44": {"titolo": "Imballa Delta in colli SSCC", "stato": ""}}))
        db.session.commit()
    uid, altro = ids
    c = docente()
    url = f"/docente/allievo/{uid}/rettifica-ondata"
    r = c.get(url)
    assert r.status_code == 200 and "17 date da rettificare" in r.get_data(as_text=True)
    token = csrf(r.get_data(as_text=True))
    assert token
    form = dict(csrf=token, rev=3, firma=hashlib.sha256(dati.encode()).hexdigest(),
                allievo_fermo="si")
    with app.app_context():
        assert StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first().dati == dati
        assert not ArchivioLavoro.query.filter_by(utente_id=uid).count()
    r = c.post(url, data={**form, "rev": 2})
    assert "Stato cambiato" in r.get_data(as_text=True)
    r = c.post(url, data={**form, "allievo_fermo": ""})
    assert "conferma mancante" in r.get_data(as_text=True)
    with app.app_context():
        assert StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first().rev == 3
    studente = entra("data-rf-due", "test-data-rf")
    assert studente.get(url).status_code in (302, 403)
    r = c.post(url, data=form)
    assert r.status_code == 302
    with app.app_context():
        st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
        assert st.rev == 4 and json.loads(st.dati)["_docente"]["id"]
        assert all(t["confermato"] == "2027-01-14"
                   for t in json.loads(st.dati)["wm"]["compiti"])
        assert ArchivioLavoro.query.filter_by(utente_id=uid).one().dati == dati
        assert StatoLavoro.query.filter_by(utente_id=altro, versione="erp-ft").one().dati == dati
        assert AvanzamentoGuida.query.filter_by(utente_id=uid).one().posizione == 44
    assert "Nessuna data da correggere" in c.get(url).get_data(as_text=True)
    c.post(url, data=form)
    with app.app_context():
        assert ArchivioLavoro.query.filter_by(utente_id=uid).count() == 1
