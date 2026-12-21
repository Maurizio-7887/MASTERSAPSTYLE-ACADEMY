"""Ingresso del controller: immagine, unico accesso, permessi e archivi intatti."""
from html.parser import HTMLParser
from tests._client import app, docente, entra
from app.db import AvanzamentoGuida, Impostazione, StatoLavoro, Utente, db
from app.blueprints.docente import CORSI_AULA

URL = "/vuoto/controllo-gestione-5-0"
DEST = "/vuoto/s4/dati/?esercizio_guida=pianificazione-forecast"
TILE = "controllo-gestione-5"


class Elements(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.links, self.images = [], []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.links.append(dict(attrs))
        elif tag == "img":
            self.images.append(dict(attrs))


def html(c, url):
    r = c.get(url)
    assert r.status_code == 200, (url, r.status_code)
    return r.get_data(as_text=True)


def test_ingresso_controller():
    c = docente()
    for path in ("/", "/vuoto/"):
        links = Elements(html(c, path)).links
        assert [x["href"] for x in links if x.get("data-corso") == TILE] == [URL]
        assert not any(x.get("data-esercizio") == "pianificazione-forecast" for x in links)
    for versione in ("vuoto", "completo"):
        url = f"/{versione}/controllo-gestione-5-0"
        dest = f"/{versione}/s4/dati/?esercizio_guida=pianificazione-forecast"
        page = html(c, url)
        e = Elements(page)
        assert [x["href"] for x in e.links if x.get("data-ingresso-controllo") == "1"] == [dest]
        assert len([x for x in e.links if "esercizio_guida=" in x["href"]]) == 1
        assert "Tutti i corsi" in page and 'aria-label="Moduli"' not in page
        assert len(e.images) == 1
        img = c.get(e.images[0]["src"])
        assert img.status_code == 200 and img.mimetype == "image/webp" and img.data.startswith(b"RIFF")
        target = html(c, dest)
        assert 'window.MSA_CORSO_GUIDA = "pianificazione-forecast"' in target
        assert [x["href"] for x in Elements(target).links if x.get("data-ritorno-controllo") == "1"] == [url]
    assert c.get("/errata/controllo-gestione-5-0").status_code == 404
    assert app.test_client().get(URL).status_code == 302


def test_accessi_e_stato_invariati():
    assert "controllo-gestione" in CORSI_AULA
    with app.app_context():
        ids = {}
        for corso in ("controllo-gestione", "ragioneria", "magazzino-unico", "executive"):
            u = Utente(username="cg5." + corso, nome=corso, ruolo="allievo", deve_cambiare_password=False)
            u.imposta_password("cg5-password-prova")
            db.session.add(u)
            db.session.flush()
            ids[corso] = u.id
            db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}", valore=corso))
        uid = ids["controllo-gestione"]
        db.session.add(StatoLavoro(utente_id=uid, versione="erp-ft", dati='{"registrazioni":[]}', rev=7))
        db.session.add(AvanzamentoGuida(utente_id=uid, esercizio="pianificazione-forecast", versione="erp-ft",
                                       posizione=2, posizione_massima=3, totale=32, passi={"1":{"stato":"auto"}}))
        db.session.commit()
    c = entra("cg5.controllo-gestione", "cg5-password-prova")
    with c.session_transaction() as s:
        s["guida_integrata"] = "dicembre-wms"
    assert [x["data-corso"] for x in Elements(html(c, "/vuoto/")).links if "data-corso" in x] == [TILE]
    assert html(c, URL).count('data-ingresso-controllo="1"') == 1
    with c.session_transaction() as s:
        assert s["guida_integrata"] == "dicembre-wms"
    with app.app_context():
        r = StatoLavoro.query.filter_by(utente_id=uid).one()
        assert (r.rev, r.dati) == (7, '{"registrazioni":[]}')
        p = AvanzamentoGuida.query.filter_by(utente_id=uid).one()
        assert (p.posizione, p.posizione_massima, p.totale, p.passi) == (2, 3, 32, {"1":{"stato":"auto"}})
    assert 'window.MSA_CORSO_GUIDA = "pianificazione-forecast"' in html(c, DEST)
    for corso in ("ragioneria", "magazzino-unico", "executive"):
        altro = entra("cg5." + corso, "cg5-password-prova")
        for path in ("/", "/vuoto/"):
            assert not any(x.get("data-corso") == TILE for x in Elements(html(altro, path)).links)
        assert altro.get(URL).status_code == 403
        assert altro.get(DEST).status_code == 403
