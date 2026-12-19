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
assert "/vuoto/servizi/" in d.get("/vuoto/").get_data(as_text=True), "tessera dei casi pratici nel Launchpad"

a = entra("srv.ragioneria", "password-test-locale")
lp = a.get("/vuoto/").get_data(as_text=True)
assert "AZIENDE DI SERVIZI: TRE CASI PRATICI" in lp and "/vuoto/servizi/" in lp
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
h = m.get("/vuoto/servizi/").get_data(as_text=True)
assert "servizi-amministrazione.js" not in h, "senza il corso di amministrazione la guida dei casi non parte"
h = m.get("/vuoto/s4/vendite/?esercizio_guida=dicembre-magazzino").get_data(as_text=True)
assert "cronologia.js" not in h, "i corsi di magazzino restano come sono"
print("✅ Amministrazione Firenze: laboratorio servizi, riquadro «Cosa è successo» e cronologia caricati solo dove servono")
