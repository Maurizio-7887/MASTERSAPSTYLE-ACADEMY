"""Regressione del corso unico Magazziniere 5.0 e della sua teoria propedeutica."""
import re
from html import unescape
from tests._client import app, docente, entra, csrf
from app.db import db, Utente, Impostazione
from app.blueprints.portale.lezioni_magazzino_contenuti import LEZIONI, PERCORSI, PISTOIA_APPROFONDIMENTI
from app.blueprints.portale.lezioni_magazzino_professionali import TEORIA_PROFESSIONALE
from app.blueprints.portale.lezioni_magazzino_5 import LEZIONI_5, TEORIA_5, PROGRAMMA_UNICO

ordine = PROGRAMMA_UNICO["ordine"]
lezioni = {**LEZIONI, **LEZIONI_5}
teoria = {**TEORIA_PROFESSIONALE, **TEORIA_5}
assert len(ordine) == len(set(ordine)) == 23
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
    assert lezioni[slug]["titolo"] in unescape(html), slug
    assert "Esempio concreto" in html and "Domande per controllare" in html
    assert "Approfondimento professionale" in html and "Competenza da acquisire" in html
    assert teoria[slug]["sections"][-1][0] in html
    assert "Indicatori per misurare il processo" in html and "Errore da prevenire" in html
    assert "Approfondimento Pistoia" not in html
    assert "esercizio_guida=dicembre-magazzino" in html
    assert 'id="apri-simulatore-erp"' in html and 'target="_blank"' in html
    assert 'id="pratica"' in html and html.index("Domande per controllare") < html.index('id="pratica"')
    assert html.count('id="apri-simulatore-erp"') == 1
    assert 'id="lezioni"' in html and 'id="torna-al-corso"' in html
    assert f'id="torna-al-corso" href="{url}"' in html
    assert 'id="mappa"' not in html and 'data-simulatore=' not in html
    assert 'data-laboratorio-integrativo=' not in html and 'id="tile-lezioni"' not in html
    assert html.count('aria-current="page"') >= 1
for slug, target in {
    "rfid": "/vuoto/int10-rfid/varco",
    "regex": "/vuoto/int11-regex/materiali/simulatore",
    "picking": "/vuoto/magazzino-5-0/picking",
    "vision": "/vuoto/magazzino-5-0/vision",
    "yard": "/vuoto/magazzino-5-0/yard",
    "asrs": "/vuoto/magazzino-5-0/asrs",
    "robot": "/vuoto/magazzino-5-0/robot",
    "drone": "/vuoto/magazzino-5-0/drone",
    "inventario": "/vuoto/uf9-pistoia/laboratorio",
}.items():
    html = c.get(f"{url}?lezione={slug}").get_data(as_text=True)
    assert f'href="{target}"' in html and html.index('id="pratica"') < html.index(f'href="{target}"')
    assert c.get(target).status_code == 200, target
base = c.get(url).get_data(as_text=True)
assert 'id="tile-lezioni"' in base and 'id="tile-mappa"' in base
assert 'id="tile-lezioni" href="' + url + '?lezione=' + ordine[0] + '#lezioni"' in base
assert 'id="mappa"' not in base and 'id="lezioni"' not in base and 'data-simulatore=' not in base
assert 'id="manuale-tecnico"' not in base and 'id="pratica"' not in base
assert "Indice delle lezioni" not in base and "Domande per controllare" not in base
assert base.count('id="apri-simulatore-erp"') == 1
mappa = c.get(url + "?tappa=3").get_data(as_text=True)
assert 'id="mappa"' in mappa
avanzato = c.get(url + "?tappa=4").get_data(as_text=True)
assert 'href="/vuoto/s4/dati/?esercizio_guida=dicembre-magazzino' not in mappa, "il primo simulatore non va duplicato nella mappa"
assert 'id="magazzino-avanzato"' in avanzato and 'esercizio_guida=magazziniere-5-v2' in avanzato, "il secondo simulatore ha un accesso distinto"
# La tile apre la prima lezione in una pagina distinta, non scorre sotto il catalogo.
first = c.get(f"{url}?lezione={ordine[0]}").get_data(as_text=True)
assert 'id="lezioni"' in first and 'id="mappa"' not in first
assert "semilavorati in corso (WIP)" in first and "Ordini clienti (SD)" in first
assert 'id="torna-al-corso"' in first and 'id="pratica"' in first
for target in ("/vuoto/int10-rfid/varco", "/vuoto/int11-regex/materiali/simulatore",
               "/vuoto/magazzino-5-0/robot", "/vuoto/magazzino-5-0/drone",
               "/vuoto/magazzino-5-0/picking", "/vuoto/magazzino-5-0/vision",
               "/vuoto/magazzino-5-0/yard", "/vuoto/magazzino-5-0/asrs"):
    assert f'href="{target}"' not in base and f'href="{target}"' not in mappa  # dalla mappa si arriva prima alla teoria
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
    home = client.get(url).get_data(as_text=True)
    assert 'id="tile-lezioni"' in home and 'id="mappa"' not in home and 'id="lezioni"' not in home
    assert client.get(url + "?tappa=3").status_code == 200 and client.get(url + "?tappa=4").status_code == 200
    for slug in ordine:
        page = client.get(f"{url}?lezione={slug}")
        assert page.status_code == 200 and lezioni[slug]["titolo"] in unescape(page.get_data(as_text=True))
        assert f'esercizio_guida={guida}&amp;riprendi=1' in page.get_data(as_text=True)
        assert 'id="torna-al-corso"' in page.get_data(as_text=True) and 'id="mappa"' not in page.get_data(as_text=True)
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
print("OK: corso unico, 23 lezioni, teoria prima dei simulatori, accessi e guide storiche conservati")

# Laboratori integrativi illustrati e accesso alla Control Tower nel medesimo archivio ERP.
from html.parser import HTMLParser
from urllib.parse import urlsplit
class SchedeIntegrative(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.cards = []
        self.links = {}
        self.images = {}
        self.feed(html)
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "article" and "data-laboratorio-integrativo" in a:
            self.cards.append(a["data-laboratorio-integrativo"])
        if tag == "a" and "id" in a:
            self.links[a["id"]] = a.get("href")
        src_path = urlsplit(a.get("src", "")).path
        if tag == "img" and src_path.endswith(".webp") and "/img/warehouse5/" in src_path:
            assert a.get("alt")
            self.images[src_path.rsplit("/", 1)[-1]] = a["src"]
catalogo = SchedeIntegrative(c.get(url + "?tappa=3").get_data(as_text=True))
assert catalogo.cards == ["rfid", "regex", "control-tower", "sop"]
for k in catalogo.cards:
    assert catalogo.links["teoria-" + k] == f"{url}?lezione={k}#lezioni"
    img = c.get(catalogo.images[("control-tower" if k == "sop" else k) + ".webp"])
    assert img.status_code == 200 and img.mimetype == "image/webp"
    assert img.data[:4] == b"RIFF" and img.data[8:12] == b"WEBP"
for k in ("rfid", "regex"):
    assert catalogo.links["w5-mappa-apri-" + k] == f"{url}?lezione={k}#pratica"
tower = catalogo.links["w5-mappa-apri-control-tower"]
assert tower.startswith("/vuoto/s4/magazzino/monitor?")
assert "vista=tower" in tower and "esercizio_guida=dicembre-magazzino" in tower
sop = catalogo.links["w5-mappa-apri-sop"]
assert "vista=sop" in sop and "esercizio_guida=dicembre-magazzino" in sop
assert SchedeIntegrative(c.get(f"{url}?lezione=sop").get_data(as_text=True)).links["apri-sop"] == sop
assert c.get(sop).status_code == 200 and "erp-ft-doc-dic-pistoia" in c.get(sop).get_data(as_text=True)
# Il laboratorio conclusivo deve rimanere autonomo anche se il checkpoint
# dell'esercizio ERP è arrivato alla consegna. Non caricare il tutor generico
# (che può mostrare «Consegna il lavoro») né il reset generale.
for client in (c,):
    h = client.get(sop + "&riprendi=1").get_data(as_text=True)
    assert 'Torna alla lezione S&amp;OP' in h
    assert 'Riprendi l’esercizio ERP separato' in h
    assert 'window.MSA_GUIDA = ' not in h
    assert '/pannello.js' not in h and 'id="msa-reset-totale"' not in h
    assert 'tutor-laterale.js?v=sop-virgilio-1' in h
    assert 'window.MSA_SYNC = ' in h
    normale = client.get(tower).get_data(as_text=True)
    assert 'window.MSA_GUIDA = ' in normale and '/pannello.js' in normale

lezione_tower = SchedeIntegrative(c.get(f"{url}?lezione=control-tower").get_data(as_text=True))
assert lezione_tower.links["apri-control-tower"] == tower
r = c.get(tower)
assert r.status_code == 200 and "erp-ft-doc-dic-pistoia" in r.get_data(as_text=True)
print("OK: RFID, REGEX e Control Tower illustrate; monitor sullo slot del corso, senza reset")


# Il materiale teorico deve essere presente nell'articolo, prima delle domande.
for slug, phrase in {
    "picking": "cifra di controllo", "vision": "corrispondenza dei colli ai DDT",
    "yard": "Accettazione con riserva", "asrs": "procedura LOTO",
    "drone": "non può sapere", "robot": "AGV e AMR a confronto",
    "rfid": "Q.RILEVATA", "regex": "Elabora la cassetta",
    "control-tower": "Giorni-documento",
}.items():
    html = c.get(f"{url}?lezione={slug}").get_data(as_text=True)
    start = html.index(f'data-manuale="{slug}"')
    end = html.index("Domande per controllare")
    assert start < end < html.index('id="pratica"'), slug
    body = html[start:end]
    assert phrase in body and "Parole da sapere" in body, slug
    assert body.count('<section id="c') >= 8, slug
    assert body.count("<p>") >= 8, slug
print("OK: nove manuali completi integrati nelle lezioni prima della pratica")


# Virgilio: un vero rientro dopo 48 ore, escluso docente e primo accesso.
from datetime import timedelta
from app.db import adesso
from app.virgilio import oltre_48_ore, MESSAGGIO
with app.app_context():
    u = Utente.query.filter_by(username="unico.firenze").one()
    ora = adesso()
    u.ultimo_accesso = ora - timedelta(hours=48)
    assert not oltre_48_ore(u, ora)
    u.ultimo_accesso -= timedelta(seconds=1)
    assert oltre_48_ore(u, ora)
    u.ultimo_accesso = None
    assert not oltre_48_ore(u, ora)
    u.ultimo_accesso = ora - timedelta(hours=49)
    db.session.commit()
virg = entra("unico.firenze", "password-test-locale")
assert MESSAGGIO in virg.get(url).get_data(as_text=True)
assert MESSAGGIO not in virg.get(url).get_data(as_text=True)
assert MESSAGGIO not in c.get(url).get_data(as_text=True)
assert virg.get("/static/img/virgilio-ritratto.webp").mimetype == "image/webp"
for nome in ("picking", "vision", "yard", "asrs", "drone", "robot"):
    h = virg.get("/vuoto/magazzino-5-0/" + nome).get_data(as_text=True)
    assert "virgilio-magazzino.js" in h and "window.VirgilioGuide.spento()" in h, nome
for target in ("/vuoto/int10-rfid/materiali/simulatore", "/vuoto/int10-rfid/varco",
               "/vuoto/int11-regex/materiali/simulatore", "/vuoto/uf9-pistoia/laboratorio",
               "/vuoto/uf9-pistoia/materiali/laboratorio-2", tower):
    r = virg.get(target)
    assert r.status_code == 200 and "virgilio-magazzino.js" in r.get_data(as_text=True), target
    h = r.get_data(as_text=True)
    # Virgilio mai dentro uno script: nella guardia «Solo online» c'e' un '</head>' dentro una stringa
    # JavaScript; inserirlo li' dava alla pagina sfondo blu e testo bianco (tutto illeggibile).
    for blocco in re.findall(r"<script\b[^>]*>(.*?)</script\s*>", h, flags=re.S | re.I):
        assert "virgilio-magazzino.css" not in blocco, target
        assert "MSA_VIRGILIO" not in blocco or blocco.startswith("window.MSA_VIRGILIO="), target
    if "innerHTML='<head>" in h:
        assert "background:#1c2b3d;color:#fff;margin:0;display:grid" in h.split("</script>", 1)[0], target
# Rientro con la stessa sessione autenticata già aperta.
with app.app_context():
    u = Utente.query.filter_by(username="unico.firenze").one()
    u.ultimo_accesso = adesso() - timedelta(hours=49)
    db.session.commit()
assert MESSAGGIO in virg.get("/vuoto/magazzino-5-0/picking").get_data(as_text=True)
assert MESSAGGIO not in virg.get(url).get_data(as_text=True)
print("OK: Virgilio, rientro >48 ore una sola volta e tutti i simulatori del corso")
