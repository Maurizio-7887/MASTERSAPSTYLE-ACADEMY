"""Ragioneria avanzata lato server: prove finali, salvataggi rifiutati, più dispositivi, isolamento, pannello docente.
Database SQLite temporaneo, nessun dato reale. Esecuzione: python3 -m pytest -q tests/test_varianti_server.py"""
import json
import re

import pytest

from tests._client import app, docente, entra
from tests.test_varianti_complete import stato_completo
from app.db import AvanzamentoGuida, DiarioAzione, Impostazione, StatoLavoro, Utente, db
from app.varianti_attesi import CASI_NUOVI

PW = "password-test-srv"
PROVA = next(c for c in CASI_NUOVI if c["prova"])
OP = next(o for o in PROVA["operazioni"] if not o["evento"])


@pytest.fixture(scope="module")
def aula():
    with app.app_context():
        ids = {}
        for nome, corso in (("srv.anna", "ragioneria"), ("srv.bea", "ragioneria"), ("srv.mag", "magazzino-unico")):
            u = Utente(username=nome, nome=nome, ruolo="allievo", deve_cambiare_password=False)
            u.imposta_password(PW)
            db.session.add(u)
            db.session.flush()
            ids[nome] = u.id
            db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}", valore=corso))
        for slot in ("erp-ft", "lab-srv"):
            db.session.add(StatoLavoro(utente_id=ids["srv.anna"], versione=slot, dati='{"registrazioni":[]}', rev=7))
        db.session.commit()
    return ids


def gettone(c):
    return re.search(r'"csrf": "([^"]+)"', c.get("/vuoto/varianti/").get_data(as_text=True)).group(1)


def salva(c, stato, **altro):
    return c.post("/api/stato/lab-var", json={"csrf": gettone(c), "stato": json.dumps(stato), **altro})


def prova(c, valori, righe, operazione=None, csrf=None):
    return c.post("/api/varianti/prova", json={"csrf": csrf or gettone(c), "operazione": operazione or OP["id"], "valori": valori, "righe": righe})


def righe_giuste():
    return [{"conto": k, "lato": s, "importo": f"{i:.2f}".replace(".", ",")} for k, s, i in OP["righe"]]


def test_prova_giusta_sbagliata_e_diario(aula):
    c = entra("srv.anna", PW)
    r = prova(c, OP["valori"], righe_giuste())
    assert r.status_code == 200 and r.json["ok"] is True
    r = prova(c, {}, [])
    testo = json.dumps(r.json, ensure_ascii=False)
    assert r.json["ok"] is False and set(r.json) == {"ok", "messaggio"}
    for _, _, importo in OP["righe"]:      # la risposta sbagliata non rivela mai gli importi
        assert f"{importo:.2f}" not in testo and f"{importo:.2f}".replace(".", ",") not in testo
    sbilanciata = righe_giuste()
    sbilanciata[0]["importo"] = "1"
    assert "non quadra" in prova(c, OP["valori"], sbilanciata).json["messaggio"]
    scambiata = [dict(x, lato="AVERE" if x["lato"] == "DARE" else "DARE") for x in righe_giuste()]
    assert "parte sbagliata" in prova(c, OP["valori"], scambiata).json["messaggio"]
    assert prova(c, OP["valori"], righe_giuste(), operazione="inventata").json["ok"] is False
    with app.app_context():
        assert DiarioAzione.query.filter_by(utente_id=aula["srv.anna"], tipo="prova").count() == 5


@pytest.mark.parametrize("valori,righe", [(None, None), ([1], {"a": 1}), ({"data": {"x": 1}}, [None, 3, {"conto": [], "importo": {}}]),
                                          ({}, [{"conto": "10", "lato": "DARE", "importo": "nan"}]), ({}, [{"conto": "10", "lato": "DARE", "importo": "1e999"}])])
def test_prova_con_dati_strani_non_rompe(aula, valori, righe):
    r = prova(entra("srv.anna", PW), valori, righe)
    assert r.status_code == 200 and r.json["ok"] is False


def test_prova_solo_per_chi_puo(aula):
    c = entra("srv.anna", PW)
    assert prova(c, {}, [], csrf="falso").status_code == 403
    corpo = {"csrf": "x", "operazione": OP["id"], "valori": {}, "righe": []}
    assert entra("srv.mag", PW).post("/api/varianti/prova", json=corpo).status_code == 403
    assert app.test_client().post("/api/varianti/prova", json=corpo).status_code in (302, 401, 403)


def test_soluzioni_non_scaricabili(aula):
    c = entra("srv.anna", PW)
    for f in ("/static/varianti/var-prove.js", "/vuoto/varianti/"):
        r = c.get(f)
        assert "riservato" not in r.get_data(as_text=True)
    percorsi = [str(r) for r in app.url_map.iter_rules() if r.endpoint == "varianti.static"]
    assert percorsi
    for p in percorsi:
        base = p.replace("<versione>", "vuoto").replace("<path:filename>", "")
        for f in ("../riservato/var-prove.js", "..%2friservato/var-prove.js", "riservato/var-prove.js", "../attesi.json"):
            assert c.get(base + f).status_code in (302, 400, 403, 404), base + f


def test_salvataggi_protetti_e_isolati(aula):
    c, completo = entra("srv.anna", PW), stato_completo()
    assert salva(c, completo).status_code == 200
    # credito IVA usato due volte: stessa operazione registrata ancora
    doppio = json.loads(json.dumps(completo))
    credito = next(r for r in doppio["registrazioni"] if r.get("caso") == 32 and r.get("operazione"))
    doppio["registrazioni"].append(dict(credito, id=99999))
    r = salva(c, doppio)
    assert r.status_code == 409 and "due volte" in r.json["errore"]
    storto = json.loads(json.dumps(completo))
    storto["registrazioni"][0]["righe"][0]["importo"] += 1
    assert "non quadra" in salva(c, storto).json["errore"]
    # secondo dispositivo rimasto a una copia vecchia
    vecchio = json.loads(json.dumps(completo))
    via = vecchio["registrazioni"].pop()
    vecchio["var"]["fatte"].pop(via["operazione"])
    r = salva(c, vecchio)
    assert r.status_code == 409 and "altro dispositivo" in r.json["errore"] and json.loads(r.json["stato"]) == completo
    # rete persa a metà: corpo troncato, il lavoro resta quello di prima
    assert c.post("/api/stato/lab-var", data='{"csrf":"x","stato":"{\\"lab\\"', content_type="application/json").status_code >= 400
    assert c.post("/api/stato/lab-var", json={"csrf": gettone(c), "stato": json.dumps(completo)[:500]}).status_code == 400
    assert json.loads(c.get("/api/stato/lab-var").json["stato"]) == completo
    # ripetere lo stesso salvataggio dopo un errore di rete non crea doppioni
    rev = c.get("/api/stato/lab-var").json["rev"]
    assert salva(c, completo).json["rev"] == rev
    # un'altra allieva parte dal suo archivio vuoto e gli altri corsi non cambiano
    b = entra("srv.bea", PW)
    assert b.get("/api/stato/lab-var").json["stato"] is None
    assert entra("srv.mag", PW).get("/api/stato/lab-var").status_code == 403
    with app.app_context():
        for slot in ("erp-ft", "lab-srv"):
            x = StatoLavoro.query.filter_by(utente_id=aula["srv.anna"], versione=slot).one()
            assert x.dati == '{"registrazioni":[]}' and x.rev == 7
        assert StatoLavoro.query.filter_by(utente_id=aula["srv.anna"], versione="lab-var").count() == 1
        assert StatoLavoro.query.filter_by(utente_id=aula["srv.bea"], versione="lab-var").count() == 0


def test_pannello_docente(aula):
    s = stato_completo()
    s["var"]["errori"] = {"v30-accredito": {"n": 3, "ultimo": "«Commissione»: hai scritto 12,00 <b>x</b>"}}
    s["var"]["tentativi"] = {str(PROVA["n"]): 2}
    s["var"]["tempi"] = {"30": 600, "31": "rotto"}
    with app.app_context():
        x = StatoLavoro.query.filter_by(utente_id=aula["srv.anna"], versione="lab-var").one()
        x.dati = json.dumps(s)
        db.session.commit()
    d = docente()
    h = d.get(f"/docente/allievo/{aula['srv.anna']}/monitoraggio").get_data(as_text=True)
    assert 'id="ragioneria-avanzata"' in h and "superati 48 su 66" not in h
    assert re.search(r"Casi superati <b>48 su 66</b>", h) and "10 min" in h
    assert "3 errori. Ultimo: «Commissione»" in h and "&lt;b&gt;x" in h
    # il quadro resta anche se l'ultima guida usata è quella di Dicembre
    with app.app_context():
        db.session.add(AvanzamentoGuida(utente_id=aula["srv.anna"], esercizio="dicembre-wms", versione="erp-ft", posizione=0, posizione_massima=0, totale=1, passi={}))
        db.session.commit()
    assert 'id="ragioneria-avanzata"' in d.get(f"/docente/allievo/{aula['srv.anna']}/monitoraggio").get_data(as_text=True)
    assert 'id="ragioneria-avanzata"' not in d.get(f"/docente/allievo/{aula['srv.bea']}/monitoraggio").get_data(as_text=True)
    assert entra("srv.bea", PW).get(f"/docente/allievo/{aula['srv.anna']}/monitoraggio").status_code == 403
