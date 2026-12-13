"""Esame finale operativo per modulo del Master ERP Enterprise: riquadro per modulo nell'area dell'allievo e nell'esito,
regola di sempre senza la variabile, regola «ogni modulo almeno 80%» con ESAME_PER_MODULO attivo. Monte ore invariato."""
from pathlib import Path
import json
import re
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tests._client import app, entra, csrf
from app import esame_moduli
from app.corsi_privati import CORSI, DOMANDE
from app.db import db, Iscrizione, StatoLavoro, TentativoEsame, Utente

assert CORSI["erp"]["ore"] == 180, "il monte ore pubblicizzato non cambia"
finale = json.loads((Path(__file__).parent / "dicembre-wms-finale.json").read_text())
senza_copa = dict(finale, copa=[])          # stessi numeri, ma niente redditività per segmento: Vendite e CO scendono sotto l'80%


def allievo(nome, stato):
    with app.app_context():
        u = Utente(username=nome, nome=nome.title(), ruolo="allievo", deve_cambiare_password=False)
        u.imposta_password("password1")
        db.session.add(u)
        db.session.commit()
        db.session.add(Iscrizione(utente_id=u.id, corso="erp", stato="attivo"))
        db.session.add(StatoLavoro(utente_id=u.id, versione="erp-ft", dati=json.dumps(stato)))
        db.session.commit()
        uid = u.id
    return entra(nome, "password1"), uid


def esame(c, uid):
    t = csrf(c.get("/corsi/erp/esame").get_data(as_text=True))
    assert c.post("/corsi/erp/esame", data={"csrf": t, "azione": "inizia"}).status_code == 302
    h = c.get("/corsi/erp/esame").get_data(as_text=True)
    with app.app_context():
        scelte = json.loads(TentativoEsame.query.filter_by(utente_id=uid, chiuso=None).first().domande)
    dati = {"csrf": csrf(h), "azione": "consegna"}
    dati.update({f"d{i}": str(DOMANDE["erp"][i][2]) for i in scelte})
    return c.post("/corsi/erp/esame", data=dati).get_data(as_text=True)


# area dell'allievo: dieci moduli tutti superati con il lavoro completo di Dicembre
c1, u1 = allievo("modulo.uno", finale)
h = c1.get("/corsi/erp/area").get_data(as_text=True)
assert "Prova operativa per modulo" in h and "Moduli integrativi" in h
assert h.count("✅ superato") == 10, h.count("✅ superato")
assert "Qualità (QM)" in h and "Gestione dei talenti" in h

# senza la variabile: regola di sempre (80% dei numeri complessivi) → passa anche senza CO-PA
esame_moduli.ESAME_PER_MODULO = False
c2, u2 = allievo("modulo.due", senza_copa)
h = c2.get("/corsi/erp/area").get_data(as_text=True)
assert h.count("✅ superato") == 8 and "Redditività per segmento alimentata" in h
h = esame(c2, u2)
assert "ESAME SUPERATO" in h and "Prova operativa per modulo" in h, re.findall(r"<h1.*?</h1>", h)

# con la variabile: ogni modulo obbligatorio almeno all'80% → lo stesso lavoro non basta, quello completo sì
esame_moduli.ESAME_PER_MODULO = True
c3, u3 = allievo("modulo.tre", senza_copa)
h = esame(c3, u3)
assert "Esame non superato" in h and "○ da completare" in h, re.findall(r"<h1.*?</h1>", h)
h = esame(c1, u1)
assert "ESAME SUPERATO" in h
esame_moduli.ESAME_PER_MODULO = False
print("esame operativo per modulo: ok")
