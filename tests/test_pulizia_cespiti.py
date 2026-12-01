"""🧹 Pulizia cespiti del docente: toglie le copie comprate per errore, copia di sicurezza prima, rifiuta se una fattura è già usata;
una pagina dell'allievo rimasta aperta con i dati vecchi non risovrascrive la correzione (409)."""
from pathlib import Path
import json, re, subprocess, sys, tempfile
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tests._client import app, csrf, docente, entra
from app.db import db, Utente, StatoLavoro, ArchivioLavoro

root = Path(__file__).resolve().parent.parent
f = Path(tempfile.mkdtemp()) / 'stato.json'
subprocess.run(['node', 'tests/pulizia-cespiti-stato.js', 'crea', str(f)], cwd=root, check=True)
stato = f.read_text()
with app.app_context():
    u = Utente(username='prova.pulizia', nome='Prova Pulizia', ruolo='allievo', deve_cambiare_password=False)
    u.imposta_password('password-test-locale'); db.session.add(u); db.session.commit(); uid = u.id
    db.session.add(StatoLavoro(utente_id=uid, versione='erp-ft', dati=stato, rev=5)); db.session.commit()

c = docente()
h = c.get(f'/docente/allievo/{uid}/pulizia-cespiti').get_data(as_text=True)
assert h.count('⚠️ copia') == 3, 'le tre copie sono suggerite'
assert 'value="CE-0001" checked' not in h and 'value="CE-0003" checked' in h
t = csrf(h)

# una fattura già usata da un altro documento blocca tutto
o = json.loads(stato); o['registrazioni'].append({'numero': '999', 'tipo': 'INCASSO', 'data': '2026-12-28', 'rif': 'CS-1', 'descrizione': 'Incasso', 'righe': []})
with app.app_context():
    s = StatoLavoro.query.filter_by(utente_id=uid).first(); s.dati = json.dumps(o); db.session.commit()
r = c.post(f'/docente/allievo/{uid}/pulizia-cespiti', data={'csrf': t, 'versione': 'erp-ft', 'elimina': ['CE-0003', 'CE-0004', 'CE-0005']}, follow_redirects=True)
assert 'Pulizia NON fatta' in r.get_data(as_text=True)
with app.app_context():
    s = StatoLavoro.query.filter_by(utente_id=uid).first(); assert json.loads(s.dati)['registrazioni'][-1]['numero'] == '999'
    s.dati = stato; db.session.commit()

r = c.post(f'/docente/allievo/{uid}/pulizia-cespiti', data={'csrf': t, 'versione': 'erp-ft', 'elimina': ['CE-0003', 'CE-0004', 'CE-0005']}, follow_redirects=True)
assert 'Pulizia fatta' in r.get_data(as_text=True), r.get_data(as_text=True)[:3000]
with app.app_context():
    s = StatoLavoro.query.filter_by(utente_id=uid).first(); pulito = s.dati; assert s.rev == 6
    assert ArchivioLavoro.query.filter_by(utente_id=uid, motivo='prima della pulizia dei cespiti (docente)').first().dati == stato
f.write_text(pulito)
subprocess.run(['node', 'tests/pulizia-cespiti-stato.js', 'verifica', str(f)], cwd=root, check=True)

# la pagina dell'allieva rimasta aperta con il lavoro vecchio non lo risalva; quello nuovo (con la marca) sì
a = entra('prova.pulizia', 'password-test-locale')
h2 = a.get('/').get_data(as_text=True)
m = re.search(r'"csrf": ?"([^"]+)"', h2) or re.search(r'name="csrf" value="([^"]+)"', h2) or re.search(r'csrf-token" content="([^"]+)"', h2)
assert m, 'csrf allievo'
k = m.group(1)
vecchio = json.loads(stato); vecchio['registrazioni'].append({'numero': 'x', 'data': '2026-12-23', 'tipo': 'X', 'righe': []})
r = a.post('/api/stato/erp-ft', json={'csrf': k, 'stato': json.dumps(vecchio)}, headers={'X-CSRF': k})
assert r.status_code == 409, r.status_code
nuovo = json.loads(pulito); nuovo['registrazioni'].append({'numero': 'y', 'data': '2026-12-23', 'tipo': 'X', 'righe': []})
r = a.post('/api/stato/erp-ft', json={'csrf': k, 'stato': json.dumps(nuovo)}, headers={'X-CSRF': k})
assert r.status_code == 200, r.status_code
assert entra('prova.pulizia', 'password-test-locale').get(f'/docente/allievo/{uid}/pulizia-cespiti').status_code in (302, 403)
print('OK pulizia cespiti: copie tolte, archivio, rifiuto se usate, motore riparte, pagina vecchia non sovrascrive')
