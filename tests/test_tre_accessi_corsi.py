"""Distinct visible course-access tiles (the teacher also sees the COO bonus), sharing one existing ERP engine."""
from html.parser import HTMLParser
from tests._client import docente
from app.pagine import VERSIONI

class Tiles(HTMLParser):
    def __init__(self):
        super().__init__()
        self.found = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "a" and "data-corso" in a:
            self.found.append((a["data-corso"], a.get("href", "")))

c = docente()
expected = {
    "magazziniere-5": "/vuoto/magazziniere",
    "firenze-amministrazione": "/vuoto/amministrazione-5-0",
    "controllo-gestione-5": "/vuoto/controllo-gestione-5-0",
    "executive-assistant": "/vuoto/s4/dati/?esercizio_guida=executive-assistant",
}
for url in ("/", "/vuoto/"):
    response = c.get(url)
    assert response.status_code == 200
    landing = response.get_data(as_text=True)
    parser = Tiles()
    parser.feed(landing)
    actual = dict(parser.found)
    attesi = {**expected, "coo-operativo": "/vuoto/s4/dati/?esercizio_guida=coo-operativo",
              "coo-standard": "/vuoto/s4/dati/?esercizio_guida=coo-standard"} if url == "/vuoto/" else expected   # il bonus COO solo nel Launchpad del docente
    assert len(parser.found) == len(attesi), (url, parser.found)
    assert actual == attesi, (url, actual)
    for _, target in parser.found:
        assert c.get(target).status_code == 200, target
    course_page = c.get("/vuoto/magazziniere").get_data(as_text=True)
    assert 'id="tile-lezioni"' in course_page and "Indice delle lezioni" not in course_page
    assert 'id="mappa"' not in course_page and 'id="apri-simulatore-erp"' in course_page
    assert 'id="mappa"' in c.get("/vuoto/magazziniere?tappa=3").get_data(as_text=True)
    theory_page = c.get("/vuoto/magazziniere?lezione=fondamenti").get_data(as_text=True)
    assert "Indice delle lezioni" in theory_page and 'id="mappa"' not in theory_page
    assert 'id="torna-al-corso"' in theory_page and 'id="apri-simulatore-erp"' in theory_page
    assert landing.index('data-corso="magazziniere-5"') < landing.index('data-corso="firenze-amministrazione"')
    assert landing.index('data-corso="firenze-amministrazione"') < landing.index('data-corso="executive-assistant"')
    assert "EXECUTIVE ASSISTANT · SEGRETERIA" in landing
    assert "MAGAZZINO 5.0" in landing
    assert "FIRENZE · MAGAZZINO 30 ORE" not in landing and "PISTOIA · MAGAZZINO 80 ORE" not in landing
    assert "AMMINISTRAZIONE 5.0" in landing
    admin_page = c.get("/vuoto/amministrazione-5-0").get_data(as_text=True)
    assert admin_page.count('data-tappa-amministrazione=') == 5
    assert "/vuoto/s4/dati/?esercizio_guida=dicembre-wms" in admin_page
    assert "Cambiare pulsante" in landing or "Cambiare guida" in landing
    if url == "/":
        for obsolete in ("Entra nel sistema integrato", "Avvio e ripresa del lavoro", "Corso FORMAS Pistoia"):
            assert obsolete not in landing, obsolete
        assert landing.count('data-corso="') == 4
print("OK: four separate course tiles with correct guided access on Home and Launchpad")
