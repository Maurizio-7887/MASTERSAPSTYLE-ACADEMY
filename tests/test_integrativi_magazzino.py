from tests._client import app, docente, csrf
from app.db import db, Utente, Iscrizione
from app.corsi_privati import CORSI

assert CORSI["magazzino"]["ore"] == 106
base = "/corsi/magazzino/laboratori/"
anon = app.test_client()
d = docente()
for i in range(1, 10):
    url = base + f"int{i:02}"
    assert anon.get(url).status_code in (302, 401, 403), url
    r = d.get(url)
    assert r.status_code == 200 and b"<script" in r.data, url
assert d.get(base + "correttore").status_code == 200
assert d.get(base + "inesistente").status_code == 404
a = app.test_client()
token = csrf(a.get("/corsi/magazzino/iscriviti").get_data(as_text=True))
r = a.post("/corsi/magazzino/iscriviti", data={"csrf": token, "nome": "Test", "cognome": "Laboratori", "email": "integrativi@test.it", "password": "password1", "privacy": "1", "pubblicita": "1"})
assert r.status_code == 302
assert a.get(base + "int01").status_code == 403
assert a.get("/vuoto/magazzino-5-0/yard").status_code in (302, 403), "iscrizione non ancora attiva"
with app.app_context():
    u = Utente.query.filter_by(username="integrativi@test.it").first()
    i = Iscrizione.query.filter_by(utente_id=u.id, corso="magazzino").first()
    i.stato = "attivo"
    db.session.commit()
page = a.get("/corsi/magazzino/area")
assert page.status_code == 200
for i in range(1, 10):
    url = base + f"int{i:02}"
    assert url in page.get_data(as_text=True), url
    assert a.get(url).status_code == 200, url
assert a.get(base + "correttore").status_code == 403
assert 'href="/vuoto/magazzino-5-0"' in page.get_data(as_text=True)
assert a.get("/vuoto/magazzino-5-0").status_code == 200 and a.get("/vuoto/magazzino-5-0/yard").status_code == 200
print("INT01-09: accessi e collegamenti OK")
