"""Ponte con l'Executive Master COO: biglietto firmato, monouso e a scadenza, account dedicato, percorso limitato al bonus,
ritorno firmato con passi, tempo e numeri di controllo."""
import json
import os
import re
import sys
from pathlib import Path
from unittest import mock

from itsdangerous import URLSafeTimedSerializer

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
CHIAVE = "chiave-coo-di-prova-lunga-almeno-24"
os.environ["COO_ERP_KEY"] = CHIAVE
from tests._client import app, docente   # noqa: E402
from app.db import GruppoAllievo, StatoLavoro, Utente, db   # noqa: E402

CORSO = "https://corso.example/executive/operativo"
numero = iter(range(10 ** 6))


def biglietto(chiave=CHIAVE, salt="coo-operativo-andata-v1", **altro):
    return URLSafeTimedSerializer(chiave, salt=salt).dumps({"email": "Anna@example.it", "nome": "Anna Verdi", "ritorno": CORSO, "nonce": f"numero-usato-una-volta-{next(numero)}", **altro})


def entra(b, c=None):
    c = c or app.test_client()
    return c, c.post("/ponte-coo", data={"biglietto": b})


for falso in ("", "inventato", biglietto("un-altra-chiave-lunga-almeno-24"), biglietto(salt="coo-operativo-ritorno-v1"), biglietto(email="non valida"), biglietto(nonce="corto"),
              biglietto(ritorno="javascript:alert(1)"), biglietto(ritorno="http://altrove.example/"), biglietto(ritorno="")):
    assert entra(falso)[1].status_code == 410, falso
with app.app_context():
    assert Utente.query.filter(Utente.username.like("coo-%")).count() == 0       # un biglietto falso non crea account
b = biglietto()
a, r = entra(b)
assert r.status_code == 303 and "esercizio_guida=coo-operativo" in r.headers["Location"] and "nna" not in r.headers["Location"]
assert entra(b)[1].status_code == 410                                             # una volta sola
vecchio = biglietto()
import time   # noqa: E402
with mock.patch("itsdangerous.timed.time.time", return_value=time.time() + 121):
    assert entra(vecchio)[1].status_code == 410                                   # scade dopo due minuti
with app.app_context():
    u = Utente.query.filter_by(username="coo-anna").one()
    uid = u.id
    assert u.ruolo == "allievo" and u.email == "" and db.session.get(GruppoAllievo, uid).gruppo == "coo"
h = a.get(r.headers["Location"]).get_data(as_text=True)
g = json.loads(re.search(r"window.MSA_GUIDA = (.*?);</script>", h).group(1))
assert g["esercizio"] == "coo-operativo" and "Torna al corso e rispondi" in h and "/ponte-coo/torna" in h
s = re.findall(r"/static/guida/esercizi/([\w-]+)\.js", h)
assert s.index("dicembre-wms") < s.index("dicembre-magazzino") < s.index("dicembre-magazzino-30") < s.index("coo-operativo") < s.index("scena-magazzino"), s
assert "MAGAZZINIERE 5.0" not in h
assert a.get("/vuoto/s4/dati/?esercizio_guida=dicembre-wms").status_code == 403   # solo il bonus, non gli altri corsi
assert a.get("/docente/").status_code == 403
for ep in ("erp_vendite.ordini", "erp_acquisti.ordini", "erp_produzione.ordini", "erp_spedizione.trasporti", "erp_inventario.differenze", "erp_magazzino.giornale"):
    assert a.get(g["url"][ep]).status_code == 200, ep


def torna(c):
    x = c.get("/ponte-coo/torna")
    assert x.status_code == 302 and x.headers["Location"].startswith(CORSO + "#stato=")
    return URLSafeTimedSerializer(CHIAVE, salt="coo-operativo-ritorno-v1").loads(x.headers["Location"].split("#stato=", 1)[1])


# numeri di controllo sullo stato finale prodotto dal collaudo dell'esercizio
dati = (Path(__file__).parent / "fixtures" / "dicembre-magazzino-30-finale.json").read_text()
sync = json.loads(re.search(r"window.MSA_SYNC = (.*?);</script>", h).group(1))
assert a.post("/api/stato/erp-ft", json={"csrf": sync["csrf"], "stato": dati}).status_code == 200
passi = [{"titolo": "A", "gruppo": "1 · X", "stato": "auto"}, {"titolo": "B", "gruppo": "1 · X", "stato": ""}, {"titolo": "C", "gruppo": "2 · Y", "stato": "mano"}]
r = a.post("/api/guida/progresso/coo-operativo", json={"csrf": sync["csrf"], "posizione": 1, "totale": 3, "passi": passi, "versione": "erp-ft"})
assert r.status_code == 200, r.get_data(as_text=True)
e = torna(a)
assert (e["email"], e["fatti"], e["totale"], e["passo"]) == ("anna@example.it", 2, 3, "B") and e["fasi"][0] == {"nome": "1 · X", "fatti": 1, "totale": 2}
assert len(e["controlli"]) == 15 and all(x["ok"] for x in e["controlli"]), e["controlli"]
c2, r2 = entra(biglietto(vai="stato"))                                            # solo aggiornamento: subito indietro, stesso account
assert r2.headers["Location"].endswith("/ponte-coo/torna") and torna(c2)["username"] == "coo-anna"
with app.app_context():
    assert Utente.query.filter(Utente.username.like("coo-%")).count() == 1
    StatoLavoro.query.filter_by(utente_id=uid).one().dati = '{"registrazioni": 5}'
    db.session.commit()
assert torna(a)["controlli"] == []                                                # lavoro illeggibile: niente errore 500

# un allievo d'aula senza corsi assegnati vede tutto il resto, non il bonus a pagamento
from tests._client import entra as accedi   # noqa: E402
with app.app_context():
    x = Utente(username="aula.libera", nome="Aula Libera", deve_cambiare_password=False)
    x.imposta_password("password-test-locale")
    db.session.add(x)
    db.session.commit()
aula = accedi("aula.libera", "password-test-locale")
assert 'data-corso="coo-operativo"' not in aula.get("/vuoto/").get_data(as_text=True)
assert aula.get("/vuoto/s4/dati/?esercizio_guida=coo-operativo").status_code == 403
assert aula.get("/vuoto/s4/dati/?esercizio_guida=dicembre-wms").status_code == 200
for pagina in ("/riprendi/", "/area/consegna"):
    assert 'value="coo-operativo"' not in aula.get(pagina).get_data(as_text=True), pagina
assert 'value="coo-operativo"' in a.get("/area/consegna").get_data(as_text=True)
d = docente()
assert 'data-corso="coo-operativo"' in d.get("/vuoto/").get_data(as_text=True)
assert d.get("/ponte-coo/torna").status_code == 404
assert "Anna Verdi" in d.get("/docente/?gruppo=coo").get_data(as_text=True)
hd = d.get("/vuoto/s4/dati/?esercizio_guida=coo-operativo").get_data(as_text=True)
assert '"slot": "erp-ft-doc-dic-coo"' in hd                                       # il docente prova in un archivio suo
with app.app_context():
    db.session.get(Utente, uid).attivo = False
    db.session.commit()
assert entra(biglietto())[1].status_code == 403
b = biglietto()
os.environ["COO_ERP_KEY"] = ""
assert entra(b)[1].status_code == 410                                             # senza chiave il ponte è chiuso
print("✅ ponte COO: biglietto firmato e monouso, account dedicato, solo il bonus, 15 numeri di controllo")
