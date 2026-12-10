"""Guida «Executive Assistant: il primo mese di un negozio di informatica»: launchpad, pagine della guida, indicatori,
consegna dell'allievo e corso per privati /corsi/executive."""
from pathlib import Path
import sys
import json
import re
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tests._client import app, docente, entra, csrf
from app.report import Lavoro
from app.esercizi import ESERCIZI, attesi_esercizio
from app.corsi_privati import CORSI
from app.db import db, Utente, Consegna


def config(html):
    return json.loads(re.search(r'window.MSA_GUIDA = (.*?);</script>', html).group(1))


c = docente()
h = c.get('/vuoto/').get_data(as_text=True)
assert 'Executive Assistant: quattro mesi di un negozio' in h and 'esercizio_guida=executive-assistant' in h
assert c.get('/static/guida/esercizi/executive-assistant.js').status_code == 200
assert config(c.get('/vuoto/s4/dati/?esercizio_guida=executive-assistant').get_data(as_text=True))['esercizio'] == 'executive-assistant'
g = config(c.get('/vuoto/m/wms').get_data(as_text=True))
assert g['esercizio'] == 'executive-assistant'   # la scelta resta nella sessione
src = c.get('/static/guida/esercizi/executive-assistant.js').get_data(as_text=True)
prefissi = dict(re.findall(r"([A-Z]) = '(erp_\w+\.)'", src))
endpoints = sorted(set(prefissi[p] + nome for p, nome in re.findall(r"ep: ([A-Z]) \+ '(\w+)'", src)) | {'allievo.consegna'})
assert len(endpoints) >= 15, endpoints
for ep in endpoints:
    assert ep in g['url'], ep
    r = c.get(g['url'][ep])
    assert r.status_code == 200, (ep, r.status_code)
    if ep != 'allievo.consegna':
        assert config(r.get_data(as_text=True))['esercizio'] == 'executive-assistant', ep

stato = (Path(__file__).parent / 'executive-finale.json').read_text()
ind = Lavoro(json.loads(stato)).indicatori()
for k, label, att, tol in attesi_esercizio('executive-assistant', json.loads(stato)):
    assert k in ind, k
    assert (ind[k] == att if tol is None else abs(ind[k] - att) <= tol), (k, ind[k], att)
assert all(r['ok'] for r in Lavoro(json.loads(stato)).confronto('executive-assistant'))

with app.app_context():
    u = Utente(username='prova.executive', nome='Prova Executive', deve_cambiare_password=False)
    u.imposta_password('password-test-locale')
    db.session.add(u)
    db.session.commit()
    uid = u.id
a = entra('prova.executive', 'password-test-locale')
sync = json.loads(re.search(r'window.MSA_SYNC = (.*?);</script>', a.get('/vuoto/').get_data(as_text=True)).group(1))
assert a.post('/api/stato/erp-ft', json={'csrf': sync['csrf'], 'stato': stato}).status_code == 200
h = a.get('/area/consegna').get_data(as_text=True)
assert 'value="executive-assistant"' in h
r = a.post('/area/consegna', data={'csrf': csrf(h), 'versione': 'erp-ft', 'esercizio': 'executive-assistant'})
assert r.status_code == 302
with app.app_context():
    x = Consegna.query.filter_by(utente_id=uid).one()
    assert x.esercizio == 'executive-assistant' and x.dati == stato

# la vendita online passa da MasterExecutive Academy: in MASTERSAPSTYLE l'esercizio resta per l'aula, senza corso a pagamento
assert 'executive' not in CORSI
assert app.test_client().get('/corsi/executive').status_code == 404
print(f'OK executive assistant: {len(endpoints)} pagine della guida, {len(ESERCIZI["executive-assistant"]["attesi"])} indicatori e consegna allievo')

# abilitazione dal pannello docente: l'allieva assegnata al solo corso Executive vede la sua esercitazione e la apre
from app.db import Impostazione
with app.app_context():
    v = Utente(username='aula.executive', nome='Aula Executive', deve_cambiare_password=False)
    v.imposta_password('password-test-locale')
    db.session.add(v)
    db.session.commit()
    vid = v.id
pd = c.get(f'/docente/allievo/{vid}').get_data(as_text=True)
assert 'value="executive"' in pd and 'Executive Assistant (segreteria)' in pd
assert c.post(f'/docente/allievo/{vid}/corsi', data={'csrf': csrf(pd), 'corsi': ['executive']}).status_code == 302
with app.app_context():
    assert db.session.get(Impostazione, f'corsi-aula-{vid}').valore == 'executive'
b = entra('aula.executive', 'password-test-locale')
lp = b.get('/vuoto/').get_data(as_text=True)
assert 'data-corso="executive-assistant"' in lp and 'Nessun corso assegnato' not in lp
assert 'data-corso="firenze-amministrazione"' not in lp
r = b.get('/vuoto/s4/dati/?esercizio_guida=executive-assistant')
assert r.status_code == 200 and config(r.get_data(as_text=True))['esercizio'] == 'executive-assistant'
assert b.get('/vuoto/s4/dati/?esercizio_guida=dicembre-wms').status_code == 403
print('OK abilitazione Executive dal pannello docente')
