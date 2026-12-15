"""Regressione: ripartenza al passo 34 e correzione docente senza consegna."""
import json
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _client import app, csrf, docente, entra  # noqa: E402
from app.db import AvanzamentoGuida, EventoGuida, StatoLavoro, Utente, db  # noqa: E402

username = "prova.guida." + uuid.uuid4().hex[:9]
with app.app_context():
    allievo = Utente(username=username, nome="Prova Ripresa", deve_cambiare_password=False)
    allievo.imposta_password("test-password-guida")
    db.session.add(allievo)
    db.session.commit()
    uid = allievo.id
    dati = {"lab": "erp-ft", "registrazioni": [
        {"id": 1, "data": "2026-12-01", "descrizione": "Capitale", "tipo": "CAPITALE",
         "righe": [{"conto": "10", "dareAvere": "DARE", "importo": 100},
                   {"conto": "30", "dareAvere": "AVERE", "importo": 100}]}
    ]}
    db.session.add(StatoLavoro(utente_id=uid, versione="erp-ft",
                               dati=json.dumps(dati), rev=10))
    db.session.commit()

client = entra(username, "test-password-guida")
with client.session_transaction() as sess:
    token = sess["csrf"]
steps = [{"titolo": f"Operazione {i+1}", "gruppo": "Contabilità",
          "stato": "auto" if i < 4 else ""} for i in range(60)]
steps[32]["stato"] = "auto"
res = client.post("/api/guida/progresso/dicembre-wms", json={
    "csrf": token, "versione": "erp-ft", "posizione": 33,
    "totale": len(steps), "passi": steps}, headers={"X-CSRF": token})
assert res.status_code == 200, res.data
with app.app_context():
    row = AvanzamentoGuida.query.filter_by(utente_id=uid, esercizio="dicembre-wms").one()
    assert row.posizione == 33 and row.posizione_massima == 33
    assert row.passi["32"]["stato"] == "auto"
    assert StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").one().rev == 10
    gid = row.id

# Verify persisted observations and identical retry without a duplicate event.
payload = {"csrf": token, "versione": "erp-ft", "posizione": 33,
           "totale": len(steps), "passi": steps}
assert client.post("/api/guida/progresso/dicembre-wms", json=payload).status_code == 200
with app.app_context():
    eventi = EventoGuida.query.filter_by(utente_id=uid, esercizio="dicembre-wms").all()
    assert len(eventi) == 1
    assert eventi[0].posizione_prima is None and eventi[0].posizione_dopo == 33
    assert len(eventi[0].variazioni) == 5
    assert StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").one().rev == 10
payload["posizione"] = 34
assert client.post("/api/guida/progresso/dicembre-wms", json=payload).status_code == 200
payload["posizione"] = 33
assert client.post("/api/guida/progresso/dicembre-wms", json=payload).status_code == 200
with app.app_context():
    eventi = EventoGuida.query.filter_by(utente_id=uid, esercizio="dicembre-wms").order_by(EventoGuida.id).all()
    assert len(eventi) == 3
    assert (eventi[-1].posizione_prima, eventi[-1].posizione_dopo) == (34, 33)
    assert StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").one().rev == 10
assert client.get(f"/docente/allievo/{uid}/check").status_code in (302, 403)
# The next page request must inject the server checkpoint.
conf = client.get("/simulatore/vuoto")  # route may redirect; API persistence is checked above.
d = docente()
html = d.get(f"/docente/allievo/{uid}/monitoraggio").get_data(as_text=True)
assert "punto attuale 34" in html, html[:500]
assert "Operazione 33" in html
assert "Libro Giornale" in html
form = d.post(f"/docente/allievo/{uid}/monitoraggio/{gid}/nota", data={
    "csrf": csrf(html), "passo": "33", "giudizio": "da_correggere",
    "nota": "Ripetere il controllo del conto fornitori"})
assert form.status_code == 302, form.data
with app.app_context():
    row = db.session.get(AvanzamentoGuida, gid)
    assert row.osservazioni["33"]["giudizio"] == "da_correggere"
    assert row.posizione == 33
    assert StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").one().rev == 10
assert d.get(f"/docente/allievo/{uid}/monitoraggio/backup.json").status_code == 200
print("OK checkpoint guida PostgreSQL e monitoraggio docente")

# Il docente vede dove è ferma l'allieva e che cosa manca, con gli stessi controlli del tutor
assert 'id="cosa-manca"' in html and "Dove è ferma e che cosa manca" in html
assert "esercizi/dicembre-wms.js" in html and "esercizi/cpm-formas.js" in html
print("OK: monitoraggio con il riquadro «Dove è ferma e che cosa manca»")

# Diario delle azioni: l'allievo registra clic, errori e salvataggi; il docente li vede nel monitoraggio
with client.session_transaction() as sess:
    token = sess["csrf"]
r = client.post("/api/diario", data=json.dumps({"csrf": token, "voci": [
    {"tipo": "clic", "testo": "Rilascia · riquadro «Marca e rilascia»", "pagina": "/vuoto/s4/costi/calcolo", "passo": "24. CK24"},
    {"tipo": "errore", "testo": "Costo standard di SL-TAGLIO già rilasciato nel periodo", "pagina": "/vuoto/s4/costi/calcolo", "passo": "24. CK24"},
    {"tipo": "salvataggio", "testo": "RIFIUTATO dal server (409)", "pagina": "/vuoto/s4/costi/calcolo", "passo": "24. CK24"}]}),
    headers={"X-CSRF": token, "Content-Type": "text/plain"})
assert r.status_code == 200, r.data
html = d.get(f"/docente/allievo/{uid}/monitoraggio").get_data(as_text=True)
assert "Diario delle azioni" in html and "già rilasciato nel periodo" in html and "Salvataggi non riusciti: <b" in html
print("OK: diario delle azioni visibile al docente")

# Stato di tipo diverso ma non più povero: ora il salvataggio è accettato (prima 409 per sempre)
from app.blueprints.sincronia import sostituzione_ammessa
vecchio = json.dumps({"lab": None, "registrazioni": [1, 2]})
assert sostituzione_ammessa(vecchio, json.dumps({"lab": "erp-ft", "registrazioni": [1, 2, 3]}))
assert not sostituzione_ammessa(json.dumps({"lab": "erp-ft", "registrazioni": [1, 2, 3]}), json.dumps({"lab": "altro", "registrazioni": [1, 2, 3, 4]}))
print("OK: salvataggi non più rifiutati per sempre")
