"""Regressione del corso unico Magazziniere 5.0 e della sua teoria propedeutica."""
from tests._client import app, docente, entra, csrf
from app.db import db, Utente, Impostazione
from app.blueprints.portale.lezioni_magazzino_contenuti import LEZIONI, PERCORSI, PISTOIA_APPROFONDIMENTI
from app.blueprints.portale.lezioni_magazzino_professionali import TEORIA_PROFESSIONALE
from app.blueprints.portale.lezioni_magazzino_5 import LEZIONI_5, TEORIA_5, PROGRAMMA_UNICO

ordine = PROGRAMMA_UNICO["ordine"]
lezioni = {**LEZIONI, **LEZIONI_5}
teoria = {**TEORIA_PROFESSIONALE, **TEORIA_5}
assert len(ordine) == len(set(ordine)) == 18
assert set(ordine) == set(LEZIONI_5) | set(PERCORSI["firenze"]["ordine"]) | set(PERCORSI["pistoia"]["ordine"])
assert set(PISTOIA_APPROFONDIMENTI) == set(PERCORSI["pistoia"]["ordine"])
assert PERCORSI["firenze"]["esercizio"] == "dicembre-magazzino-30"
assert PERCORSI["pistoia"]["esercizio"] == "dicembre-magazzino"
assert all(len(teoria[k]["sections"]) >= 3 and
           all(len(item[1]) >= 250 for item in teoria[k]["sections"]) for k in ordine)
assert all(len(lezioni[k]["teoria"]) > 250 and lezioni[k]["esempio"] and lezioni[k]["quiz"] for k in ordine)
url = "/vuoto/magazziniere"
c = docente()
launch = c.get("/vuoto/")
assert launch.status_code == 200 and url in launch.get_data(as_text=True)
# Il corso si apre dal Launchpad; il pannello docente dà priorità agli allievi.
dashboard = c.get("/docente/")
assert dashboard.status_code == 200
dash = dashboard.get_data(as_text=True)
assert "APRI IL CORSO MAGAZZINO 5.0" not in dash
assert f'href="{url}"' not in dash
assert 'href="/vuoto/"' in dash  # accesso al simulatore nel menu, non una CTA al corso
assert "<h2>Allievi</h2>" in dash and "<h2>Consegne da correggere</h2>" in dash
assert dash.index("<h2>Allievi</h2>") < dash.index("<h2>Consegne da correggere</h2>")
for slug in ordine:
    page = c.get(f"{url}?lezione={slug}&pratica=completa")
    assert page.status_code == 200, (slug, page.status_code)
    html = page.get_data(as_text=True)
    assert lezioni[slug]["titolo"] in html
    assert "Esempio concreto" in html and "Domande per controllare" in html
    assert "Approfondimento professionale" in html and "Competenza da acquisire" in html
    assert teoria[slug]["sections"][-1][0] in html
    assert "Indicatori per misurare il processo" in html and "Errore da prevenire" in html
    assert "Approfondimento Pistoia" not in html
    assert "esercizio_guida=dicembre-magazzino" in html
    assert 'id="apri-simulatore-erp"' in html and 'target="_blank"' in html
    assert 'id="pratica"' in html and html.index("Domande per controllare") < html.index('id="pratica"')
    assert "semilavorati in corso (WIP)" in html and "Ordini clienti (SD)" in html
    assert "ESERCITAZIONE — SEMPRE DISPONIBILE" in html
for slug, target in {
    "rfid": "/vuoto/int10-rfid/varco",
    "regex": "/vuoto/int11-regex/materiali/simulatore",
    "robot": "/vuoto/magazzino-5-0/robot",
    "drone": "/vuoto/magazzino-5-0/drone",
    "inventario": "/vuoto/uf9-pistoia/laboratorio",
}.items():
    html = c.get(f"{url}?lezione={slug}").get_data(as_text=True)
    assert f'href="{target}"' in html and html.index('id="pratica"') < html.index(f'href="{target}"')
    assert c.get(target).status_code == 200, target
base = c.get(url).get_data(as_text=True)
for target in ("/vuoto/int10-rfid/varco", "/vuoto/int11-regex/materiali/simulatore",
               "/vuoto/magazzino-5-0/robot", "/vuoto/magazzino-5-0/drone"):
    assert f'href="{target}"' not in base  # dalla mappa si arriva prima alla teoria
for old in ("firenze", "pistoia"):   # corso di Firenze chiuso: i vecchi indirizzi portano al corso unico, guida completa
    redirect = c.get(f"/vuoto/lezioni-magazzino/{old}?lezione=regex")
    assert redirect.status_code == 302 and url in redirect.location and "lezione=regex" in redirect.location
    assert "pratica=essenziale" not in redirect.location
assert c.get(f"{url}?pratica=essenziale").status_code == 403, "la guida essenziale di Firenze non è più proposta"
assert c.get("/vuoto/lezioni-magazzino/inesistente").status_code == 404
assert c.get(f"{url}?lezione=inesistente").status_code == 404
assert app.test_client().get(url).status_code == 302

# Iscrizioni storiche, nuova iscrizione e separazione dagli altri corsi.
accounts = {
    "unico.firenze": "magazzino-firenze",
    "unico.pistoia": "magazzino-pistoia",
    "unico.nuovo": "magazzino-unico",
    "unico.contabile": "ragioneria",
}
with app.app_context():
    for nome, corso in accounts.items():
        u = Utente(username=nome, nome=nome, ruolo="allievo", deve_cambiare_password=False)
        u.imposta_password("password-test-locale")
        db.session.add(u)
        db.session.flush()
        db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}", valore=corso))
    db.session.commit()
for nome, guida in (("unico.firenze", "dicembre-magazzino"),   # ex Firenze: segue la guida completa
                    ("unico.pistoia", "dicembre-magazzino"),
                    ("unico.nuovo", "dicembre-magazzino")):
    client = app.test_client()
    token = csrf(client.get("/accesso").get_data(as_text=True))
    login = client.post("/accesso", data={"username": nome, "password": "password-test-locale", "csrf": token})
    assert login.status_code == 302 and login.location.endswith(url), login.location
    for slug in ordine:
        page = client.get(f"{url}?lezione={slug}")
        assert page.status_code == 200 and lezioni[slug]["titolo"] in page.get_data(as_text=True)
        assert f'esercizio_guida={guida}&amp;riprendi=1' in page.get_data(as_text=True)
    for old in ("firenze", "pistoia"):
        assert client.get(f"/vuoto/lezioni-magazzino/{old}?lezione=qualita", follow_redirects=True).status_code == 200
    assert client.get("/vuoto/uf9-pistoia/laboratorio").status_code == 200
    assert client.get("/vuoto/magazzino-5-0/robot").status_code == 200
    assert client.get("/vuoto/int10-rfid/varco").status_code == 200
    assert client.get("/vuoto/int11-regex/materiali/simulatore").status_code == 200
    assert client.get(f"{url}?pratica=essenziale").status_code == 403
    assert client.get("/vuoto/s4/dati/?esercizio_guida=firenze-30").status_code in (200, 403)
    assert client.get("/vuoto/s4/dati/?esercizio_guida=dicembre-wms").status_code == 403
contabile = entra("unico.contabile", "password-test-locale")
for path in (url, "/vuoto/lezioni-magazzino/firenze", "/vuoto/uf9-pistoia/laboratorio",
             "/vuoto/magazzino-5-0/drone", "/vuoto/int10-rfid/varco", "/vuoto/int11-regex/materiali/simulatore"):
    assert contabile.get(path).status_code == 403, path
print("OK: corso unico, 18 lezioni, teoria prima dei simulatori, accessi e guide storiche conservati")
