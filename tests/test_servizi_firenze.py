"""Amministrazione Firenze: laboratorio «Aziende di servizi», «Cosa è successo nel sistema?» e «Cronologia passaggi».
Controlla accessi per corso, caricamento degli script e che i corsi di magazzino restino senza queste aggiunte."""
from tests._client import app, docente, entra
from app.db import db, Utente, Impostazione

with app.app_context():
    for nome, corso in (("srv.ragioneria", "ragioneria"), ("srv.magazzino", "magazzino-unico")):
        u = Utente(username=nome, nome=nome, ruolo="allievo", deve_cambiare_password=False)
        u.imposta_password("password-test-locale"); db.session.add(u); db.session.flush()
        db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}", valore=corso))
    db.session.commit()

d = docente()
assert "/vuoto/amministrazione-5-0" in d.get("/vuoto/").get_data(as_text=True), "ingresso unico di Amministrazione 5.0"
assert "/vuoto/servizi/" in d.get("/vuoto/amministrazione-5-0").get_data(as_text=True), "terza tappa dei casi pratici"

a = entra("srv.ragioneria", "password-test-locale")
lp = a.get("/vuoto/").get_data(as_text=True)
assert "/vuoto/amministrazione-5-0" in lp and "/vuoto/servizi/" not in lp
corso = a.get("/vuoto/amministrazione-5-0").get_data(as_text=True)
assert "4 casi aziendali" in corso and "/vuoto/servizi/" in corso
assert 'data-tappa-amministrazione="3"' in corso
for url in ("/vuoto/servizi/", "/vuoto/servizi/giornale"):
    r = a.get(url)
    assert r.status_code == 200, (url, r.status_code)
    h = r.get_data(as_text=True)
    for js in ("srv-logica.js", "srv-pagine.js", "cosa-successo.js", "esercizi/servizi-amministrazione.js", "pannello.js", "cronologia.js"):
        assert js in h, (url, js)
    assert h.index("pannello.js") < h.index("cronologia.js"), "la cronologia si aggancia al pannello già pronto"
    assert "lab-srv-civilistico" in h, "libro giornale proprio: non tocca l'azienda erp-ft"
# nel simulatore integrato la guida di ragioneria riceve le due aggiunte
h = a.get("/vuoto/s4/vendite/?esercizio_guida=ragioneria-wms").get_data(as_text=True)
assert "cosa-successo.js" in h and "cronologia.js" in h, "ERP integrato: riquadro e cronologia per la ragioneria"

m = entra("srv.magazzino", "password-test-locale")
assert "/vuoto/servizi/" not in m.get("/vuoto/").get_data(as_text=True), "la tessera è solo del corso di amministrazione"
assert m.get("/vuoto/amministrazione-5-0").status_code == 403
h = m.get("/vuoto/servizi/").get_data(as_text=True)
assert "servizi-amministrazione.js" not in h, "senza il corso di amministrazione la guida dei casi non parte"
# dal 19/12/2026 le migliorie valgono anche per il magazzino: casi pratici, riquadro, cronologia e Virgilio tra le fasi
lp = m.get("/vuoto/").get_data(as_text=True)
assert "/vuoto/casi-magazzino/" in lp and "TRE CASI PRATICI" in lp
h = m.get("/vuoto/casi-magazzino/").get_data(as_text=True)
for js in ("mag-logica.js", "mag-pagine.js", "cosa-successo.js", "esercizi/casi-magazzino.js", "cronologia.js", "fasi-virgilio.js"):
    assert js in h, js
assert "lab-mag-civilistico" in h
h = m.get("/vuoto/s4/vendite/?esercizio_guida=dicembre-magazzino").get_data(as_text=True)
assert "cronologia.js" in h and "fasi-virgilio.js" in h, "corso di magazzino: riquadro, cronologia e Virgilio tra le fasi"
assert "/vuoto/casi-magazzino/" not in a.get("/vuoto/").get_data(as_text=True), "i casi di magazzino sono del corso di magazzino"
print("✅ Amministrazione Firenze: laboratorio servizi, riquadro «Cosa è successo» e cronologia caricati solo dove servono")


def test_catalogo_quattro_casi():
    """Il catalogo dei moduli e i titoli degli archivi riflettono il corso reale."""
    from app.pagine import LABORATORI, LAB_SLOTS, MODULI_ARCHIVIO
    titolo = "Aziende di servizi — quattro casi pratici"
    assert LABORATORI["servizi"]["titolo"] == titolo
    assert LAB_SLOTS["lab-srv"] == titolo
    # Il catalogo ordinario integrato esclude intenzionalmente i laboratori storici.
    assert next(m for m in MODULI_ARCHIVIO if m["codice"] == "srv")["titolo"] == titolo
    assert "fasi-virgilio.js" in a.get("/vuoto/servizi/").get_data(as_text=True)
