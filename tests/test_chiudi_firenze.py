"""Chiusura del corso di Firenze: gli allievi passano al corso completo Magazzino 5.0 (ex Pistoia) e ripartono
da un'azienda nuova; il lavoro di Firenze resta in archivio. Gli allievi degli altri corsi non cambiano."""
import json
from tests._client import app, docente, csrf, entra
from app.db import db, Utente, Impostazione, StatoLavoro, ArchivioLavoro

VECCHIO = json.dumps({"lab": "erp", "corsoMagazzino": "dicembre-magazzino-30", "registrazioni": [{"id": 1}, {"id": 2}]})
ALTRO = json.dumps({"lab": "erp", "corsoMagazzino": "dicembre-magazzino", "registrazioni": [{"id": 1}]})
with app.app_context():
    ids = {}
    for nome, corso, dati in (("cf.firenze", "magazzino-firenze", VECCHIO), ("cf.firenze2", "magazzino-firenze,ragioneria", None),
                              ("cf.pistoia", "magazzino-pistoia", ALTRO)):
        u = Utente(username=nome, nome=nome, ruolo="allievo", deve_cambiare_password=False)
        u.imposta_password("password-test-locale"); db.session.add(u); db.session.flush()
        db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}", valore=corso))
        if dati:
            db.session.add(StatoLavoro(utente_id=u.id, versione="erp-ft", dati=dati, rev=5))
        ids[nome] = u.id
    db.session.commit()

d = docente()
pagina = d.get("/docente/chiudi-firenze").get_data(as_text=True)
assert "cf.firenze" in pagina and "cf.firenze2" in pagina and "cf.pistoia" not in pagina
r = d.post("/docente/chiudi-firenze", data={"csrf": csrf(pagina), "conferma": "no"})
with app.app_context():
    assert "magazzino-firenze" in db.session.get(Impostazione, f"corsi-aula-{ids['cf.firenze']}").valore, "senza conferma non cambia nulla"
r = d.post("/docente/chiudi-firenze", data={"csrf": csrf(pagina), "conferma": "SI"})
assert r.status_code == 302
with app.app_context():
    assert db.session.get(Impostazione, f"corsi-aula-{ids['cf.firenze']}").valore == "magazzino-pistoia"
    assert db.session.get(Impostazione, f"corsi-aula-{ids['cf.firenze2']}").valore == "magazzino-pistoia,ragioneria"
    assert db.session.get(Impostazione, f"corsi-aula-{ids['cf.pistoia']}").valore == "magazzino-pistoia"
    s = StatoLavoro.query.filter_by(utente_id=ids["cf.firenze"], versione="erp-ft").first()
    assert json.loads(s.dati)["lab"] != "erp" and s.rev == 6, "ripartenza da un'azienda nuova, revisione nuova"
    a = ArchivioLavoro.query.filter_by(utente_id=ids["cf.firenze"], versione="erp-ft").all()
    assert len(a) == 1 and a[0].dati == VECCHIO and "Firenze chiuso" in a[0].motivo, "il lavoro di Firenze resta in archivio"
    assert StatoLavoro.query.filter_by(utente_id=ids["cf.pistoia"], versione="erp-ft").first().dati == ALTRO, "Pistoia non cambia"
# ripetere non archivia di nuovo
d.post("/docente/chiudi-firenze", data={"csrf": csrf(pagina), "conferma": "SI"})
with app.app_context():
    assert ArchivioLavoro.query.filter_by(utente_id=ids["cf.firenze"]).count() == 1

# l'allievo ex Firenze entra nel corso Magazzino 5.0 con la guida completa
c = entra("cf.firenze", "password-test-locale")
h = c.get("/vuoto/magazziniere").get_data(as_text=True)
assert "esercizio_guida=dicembre-magazzino&amp;riprendi=1" in h and "pratica=essenziale" not in h
assert c.get("/vuoto/s4/dati/?esercizio_guida=dicembre-magazzino&riprendi=1").status_code == 200
assert c.get("/vuoto/magazzino-5-0/asrs").status_code == 200 and c.get("/vuoto/uf9-pistoia/laboratorio").status_code == 200
print("OK chiusura Firenze: allievi in Magazzino 5.0 con guida completa, ripartenza da zero, lavoro precedente in archivio")
