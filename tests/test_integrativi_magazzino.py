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
for x in ("/vuoto/int11-regex", "/vuoto/int11-regex/materiali/simulatore", "/vuoto/magazzino-5-0/drone/studio"):
    assert a.get(x).status_code == 200, x
for k in ("drone", "robot", "picking", "vision", "yard", "asrs"):
    assert f'href="/vuoto/magazzino-5-0/{k}"' in page.get_data(as_text=True), k
assert a.get("/vuoto/magazzino-5-0").status_code == 200 and a.get("/vuoto/magazzino-5-0/yard").status_code == 200
# salvataggio online, per allievo, e pannello docente
import re as _re
import json as _json
h = a.get(base + "int01").get_data(as_text=True)
assert not _re.search(r"[^\w]localStorage\.setItem", h) and "MCSalva.setItem" in h and "Virgilio" in h
tk = _json.loads('"' + _re.search(r'"csrf": "([^"]+)"', h).group(1) + '"')
st = _json.dumps({"done": {str(i): True for i in range(3)}, "attempts": {"0": 2}, "relation": "Prova </script> relazione"})
api = "/api/laboratori-magazzino/"
u1 = api + "int01/stato"
assert a.post(u1, json={"stato": st}).status_code in (400, 403)
assert a.post(u1, json={"stato": "[]"}, headers={"X-CSRF": tk}).status_code == 400
assert a.post(api + "int99/stato", json={"stato": st}, headers={"X-CSRF": tk}).status_code == 404
assert a.post(u1, json={"stato": st}, headers={"X-CSRF": tk}).get_json() == {"ok": True}
h2 = a.get(base + "int01").get_data(as_text=True)
assert "Prova <" in h2 and "Prova </script>" not in h2
assert "Prova <" not in d.get(base + "int01").get_data(as_text=True)          # al docente si apre vuoto
assert anon.post(u1, json={"stato": st}).status_code in (302, 401, 403)
p = d.get("/docente/laboratori-magazzino").get_data(as_text=True)
assert "3/8 passi" in p and "Prova &lt;/script&gt; relazione" in p
assert a.get("/docente/laboratori-magazzino").status_code in (302, 403)
pub = anon.get("/corsi/magazzino").get_data(as_text=True)
assert "106 ore" in pub and "REGEX" in pub and "marchio degli" not in pub
print("INT01-09: accessi, salvataggio online e pannello docente OK")
