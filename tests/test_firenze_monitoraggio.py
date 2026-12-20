"""Il docente deve leggere il libro dei servizi, non gli eventuali dati ERP della stessa persona."""
import json
from pathlib import Path
import subprocess

from tests._client import app, docente, entra
from app.db import AvanzamentoGuida, Impostazione, Sessione, StatoLavoro, Utente, db
from app.report import report


def test_monitoraggio_servizi_usa_archivio_proprio():
    fixture = Path(__file__).with_name("lab-srv-finale.json")
    if not fixture.exists():
        subprocess.run(["node", str(fixture.with_name("servizi.js"))], check=True)
    dati = fixture.read_text(encoding="utf-8")
    n = len(json.loads(dati)["registrazioni"])
    assert n > 0 and report(dati, "servizi-amministrazione")["esatti"] == 16

    with app.app_context():
        u = Utente(username="firenze.monitoraggio.prova", nome="Prova Monitoraggio Firenze",
                   ruolo="allievo", deve_cambiare_password=False)
        u.imposta_password("test-firenze-monitoraggio")
        db.session.add(u)
        db.session.flush()
        uid = u.id
        db.session.add(Impostazione(chiave=f"corsi-aula-{uid}", valore="ragioneria"))
        # Un altro archivio dell'allieva, completamente estraneo ai servizi.
        db.session.add(StatoLavoro(utente_id=uid, versione="erp-ft", dati='{"registrazioni":[]}', rev=99))
        db.session.add(StatoLavoro(utente_id=uid, versione="lab-srv", dati=dati, rev=7))
        db.session.add(AvanzamentoGuida(utente_id=uid, esercizio="servizi-amministrazione",
                                       versione="lab-srv", posizione=1, posizione_massima=1, totale=33,
                                       passi={"1": {"titolo":"Fattura di prova", "stato":"auto"}}))
        db.session.add(Sessione(utente_id=uid, secondi_attivi=180, ultima_pagina="/vuoto/servizi/"))
        db.session.commit()

    allieva = entra("firenze.monitoraggio.prova", "test-firenze-monitoraggio")
    url = f"/docente/allievo/{uid}/monitoraggio"
    assert allieva.get(url).status_code in (302, 403)
    html = docente().get(url).get_data(as_text=True)
    assert "Aziende di servizi" in html and "revisione 7" in html and "revisione 99" not in html
    assert f"Libro Giornale: <b>{n}</b>" in html and "<b>16 / 16</b>" in html
    assert "Tempo attivo complessivo" in html
    assert "Fattura di prova" in html and "srv-logica.js" in html
    check = docente().get(f"/docente/allievo/{uid}/check?esercizio=servizi-amministrazione").get_data(as_text=True)
    assert "revisione 7" in check and "srv-logica.js" in check
    with app.app_context():
        stati = {x.versione: (x.rev,x.dati) for x in StatoLavoro.query.filter_by(utente_id=uid)}
        assert stati == {"erp-ft": (99,'{"registrazioni":[]}'), "lab-srv": (7,dati)}
