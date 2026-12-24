"""Magazzino 5.0: simulatori droni e AMR/AGV serviti dal portale, isolati dal gestionale."""
from tests._client import app, docente

c = docente()
idx = c.get("/vuoto/magazzino-5-0")
assert idx.status_code == 200, idx.status_code
h = idx.get_data(as_text=True)
assert "/vuoto/magazzino-5-0/drone" in h and "/vuoto/magazzino-5-0/robot" in h
assert "Virgilio" in h
for nome, titolo, chiave in [("drone", "MASTER DRONE WMS", "MASTER_DRONE_WMS_v1_docente"), ("robot", "MASTER ROBOT WMS", "MASTER_ROBOT_WMS_v1_docente"), ("picking", "MASTER SMART PICKING", "MASTER_SMART_PICKING_v1_docente"), ("vision", "MASTER VISION CONTROL", "MASTER_VISION_CONTROL_v1_docente"), ("yard", "MASTER YARD MANAGEMENT", "MASTER_YARD_MANAGEMENT_v1_docente"), ("asrs", "MASTER AS/RS", "MASTER_ASRS_v1_docente")]:
    r = c.get(f"/vuoto/magazzino-5-0/{nome}")
    assert r.status_code == 200, (nome, r.status_code)
    t = r.get_data(as_text=True)
    assert titolo in t and "Virgilio" in t and "Cosa stiamo facendo" in t
    assert f"KEY='{chiave}'" in t, "salvataggio separato per utente"
    assert "← Magazzino 5.0" in t
for nome, frase in [("drone", "non può sapere"), ("robot", "AGV e AMR a confronto"), ("picking", "cifra di controllo"), ("vision", "corrispondenza dei colli ai DDT"), ("yard", "Accettazione con riserva"), ("asrs", "procedura LOTO")]:
    st = c.get(f"/vuoto/magazzino-5-0/{nome}/studio")
    assert st.status_code == 200, (nome, st.status_code)
    tx = st.get_data(as_text=True)
    assert frase in tx and "Verifica di comprensione" in tx and "Parole da sapere" in tx
    assert f"/vuoto/magazzino-5-0/{nome}/studio" in h and f"/vuoto/magazzino-5-0/{nome}/studio" in c.get(f"/vuoto/magazzino-5-0/{nome}").get_data(as_text=True)
assert c.get("/vuoto/magazzino-5-0/inesistente/studio").status_code == 404
assert c.get("/vuoto/magazzino-5-0/inesistente").status_code == 404
assert c.get("/non-esiste/magazzino-5-0").status_code == 404
lz = c.get("/vuoto/magazziniere?tappa=3").get_data(as_text=True)
for k in ("picking", "vision", "yard", "asrs", "drone", "robot"):
    assert f'href="/vuoto/magazziniere?lezione={k}#lezioni"' in lz
    assert f'href="/vuoto/magazziniere?lezione={k}#pratica"' in lz
    assert f'href="/vuoto/magazzino-5-0/{k}/studio"' in lz
    assert f'href="/vuoto/magazzino-5-0/{k}"' not in lz
for p in ("pistoia", "firenze"):
    assert c.get(f"/vuoto/lezioni-magazzino/{p}").status_code == 302, "i vecchi indirizzi portano al corso unico"
for k in ("picking", "vision", "yard", "asrs", "drone", "robot"):
    lz = c.get(f"/vuoto/magazziniere?lezione={k}").get_data(as_text=True)
    assert f'href="/vuoto/magazzino-5-0/{k}"' in lz and f'href="/vuoto/magazzino-5-0/{k}/studio"' in lz
    assert lz.index('Domande per controllare') < lz.index(f'href="/vuoto/magazzino-5-0/{k}"')
    # Stesso identico testo (compresi schemi e tabelle), non soltanto un link.
    studio = c.get(f"/vuoto/magazzino-5-0/{k}/studio").get_data(as_text=True)
    from pathlib import Path
    from flask import render_template
    with app.test_request_context():
        shared = render_template(f"warehouse5/testi/{k}.html").strip()
    assert shared in lz and shared in studio, k
anonimo = app.test_client()
assert anonimo.get("/vuoto/magazzino-5-0/drone").status_code in (302, 401)
print("OK Magazzino 5.0: indice, 2 testi da studiare con verifica, 2 simulatori, salvataggio per utente, link nelle lezioni, accesso protetto")

# allievi: solo chi ha un corso di magazzino vede i simulatori
from tests._client import entra
from app.db import db, Utente, Impostazione
with app.app_context():
    for nome, corso in (("w5.magazzino", "magazzino-pistoia"), ("w5.ragioneria", "ragioneria")):
        u = Utente(username=nome, nome=nome, ruolo="allievo", deve_cambiare_password=False)
        u.imposta_password("password-test-locale"); db.session.add(u); db.session.commit()
        db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}", valore=corso)); db.session.commit()
m = entra("w5.magazzino", "password-test-locale")
r = m.get("/vuoto/magazzino-5-0/robot")
assert r.status_code == 200 and "KEY='MASTER_ROBOT_WMS_v1_w5.magazzino'" in r.get_data(as_text=True)
assert entra("w5.ragioneria", "password-test-locale").get("/vuoto/magazzino-5-0").status_code == 403
print("OK Magazzino 5.0: visibile agli allievi di magazzino, negato agli altri corsi")

# la pagina iniziale e le schede dei corsi citano i simulatori
for url in ("/vuoto/magazziniere", "/"):
    assert "Smart Picking" in c.get(url).get_data(as_text=True) and "Vision Control" in c.get(url).get_data(as_text=True) and "Yard Management" in c.get(url).get_data(as_text=True) and "AS/RS" in c.get(url).get_data(as_text=True), url
print("OK Magazzino 5.0 citato nella pagina iniziale del corso e nelle schede")

# Catalogo illustrato condiviso: anteprime reali, link e contenuti per ogni tecnologia.
from html.parser import HTMLParser
from urllib.parse import urlsplit
class Catalogo(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.cards = []
        self.ids = []
        self.imgs = {}
        self.links = {}
        self.feed(html)
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "article" and "data-simulatore" in a:
            self.cards.append(a["data-simulatore"])
        if tag == "img" and "/img/warehouse5/" in a.get("src", ""):
            assert a.get("alt"), "anteprima senza descrizione accessibile"
            self.imgs[urlsplit(a["src"]).path.rsplit("/", 1)[-1]] = a["src"]
        if tag == "a" and "id" in a:
            self.links[a["id"]] = a.get("href")

attesi = ["picking", "vision", "yard", "asrs", "drone", "robot"]
for pagina, prefix in (("/vuoto/magazziniere?tappa=3", "w5-"), ("/vuoto/magazzino-5-0", "")):
    html = c.get(pagina).get_data(as_text=True)
    catalogo = Catalogo(html)
    assert catalogo.cards == attesi, (pagina, catalogo.cards)
    assert html.count("Cosa farai nel simulatore") == len(attesi)
    assert html.count("Anteprima reale") == len(attesi)
    for k in attesi:
        assert catalogo.links[prefix + "studio-" + k] == f"/vuoto/magazzino-5-0/{k}/studio"
        if prefix:
            assert catalogo.links["teoria-" + k] == f"/vuoto/magazziniere?lezione={k}#lezioni"
            assert catalogo.links["w5-mappa-apri-" + k] == f"/vuoto/magazziniere?lezione={k}#pratica"
        else:
            assert catalogo.links[prefix + "apri-" + k] == f"/vuoto/magazzino-5-0/{k}"
        assert catalogo.ids.count("w5-card-title-" + k) == 1
        img = c.get(catalogo.imgs[k + ".png"])
        assert img.status_code == 200 and img.mimetype == "image/png"
        assert img.data.startswith(b"\x89PNG\r\n\x1a\n")
print("OK: sei schede illustrate, anteprime accessibili, teoria e pratica collegate dal corso e dall'indice")

