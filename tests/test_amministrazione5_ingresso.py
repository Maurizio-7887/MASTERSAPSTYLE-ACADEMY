"""Cinque accessi reali, nessun doppione, diritti e progressi immutati."""
from html.parser import HTMLParser
from tests._client import app, docente, entra
from app.db import AvanzamentoGuida, Impostazione, StatoLavoro, Utente, db

URL = '/vuoto/amministrazione-5-0'
DEST = ['/ragioneria-quiz/', '/vuoto/s4/dati/?esercizio_guida=dicembre-wms', '/vuoto/servizi/', '/ragioneria-internazionale/', '/vuoto/varianti/']

class Links(HTMLParser):
    def __init__(self, html):
        super().__init__(); self.links = []; self.feed(html)
    def handle_starttag(self, tag, attrs):
        if tag == 'a': self.links.append(dict(attrs))

def html(c, url):
    r = c.get(url)
    assert r.status_code == 200, (url, r.status_code)
    return r.get_data(as_text=True)

def test_cinque_tappe():
    c = docente()
    for page in ('/', '/vuoto/'):
        links = Links(html(c,page)).links
        assert [x['href'] for x in links if x.get('data-corso') == 'firenze-amministrazione'] == [URL]
        assert not any(x.get('data-modulo','').startswith('firenze-amministrazione-') for x in links)
    page = html(c,URL)
    assert '<h1>Amministrazione 5.0</h1>' in page and 'Tutti i corsi' in page and '🏠 Launchpad' not in page
    assert 'aria-label="Moduli"' not in page
    assert [(x['data-tappa-amministrazione'],x['href']) for x in Links(page).links if 'data-tappa-amministrazione' in x] == [(str(n),u) for n,u in enumerate(DEST,1)]
    for href in DEST:
        assert any(x['href']==URL and x.get('data-ritorno-amministrazione')=='1' for x in Links(html(c,href)).links), href
    assert 'servizi-amministrazione.js' in html(c,DEST[2]) and 'Quarta tappa' in html(c,DEST[3])
    assert html(c,'/completo/amministrazione-5-0').count('data-tappa-amministrazione=') == 5
    assert c.get('/inesistente/amministrazione-5-0').status_code == 404

def test_accessi_e_stato_invariati():
    with app.app_context():
        ids={}
        for nome,corso in [('am5.ragioneria','ragioneria'),('am5.magazzino','magazzino-unico'),('am5.executive','executive')]:
            u=Utente(username=nome,nome=nome,ruolo='allievo',deve_cambiare_password=False)
            u.imposta_password('am5-password-prova'); db.session.add(u); db.session.flush(); ids[corso]=u.id
            db.session.add(Impostazione(chiave=f'corsi-aula-{u.id}',valore=corso))
        uid=ids['ragioneria']
        for slot,rev in [('erp-ft',7),('lab-srv',9)]: db.session.add(StatoLavoro(utente_id=uid,versione=slot,dati='{"registrazioni":[]}',rev=rev))
        db.session.add(AvanzamentoGuida(utente_id=uid,esercizio='dicembre-wms',versione='erp-ft',posizione=2,posizione_massima=3,totale=10,passi={'1':{'stato':'auto'}})); db.session.commit()
    c=entra('am5.ragioneria','am5-password-prova')
    with c.session_transaction() as s: s['guida_integrata']='ragioneria-wms'
    assert html(c,URL).count('data-tappa-amministrazione=')==5
    with c.session_transaction() as s: assert s['guida_integrata']=='ragioneria-wms'
    with app.app_context():
        assert {x.versione:(x.rev,x.dati) for x in StatoLavoro.query.filter_by(utente_id=uid)}=={'erp-ft':(7,'{"registrazioni":[]}'),'lab-srv':(9,'{"registrazioni":[]}')}
        p=AvanzamentoGuida.query.filter_by(utente_id=uid).one(); assert (p.posizione,p.posizione_massima,p.totale,p.passi)==(2,3,10,{'1':{'stato':'auto'}})
    for nome in ('am5.magazzino','am5.executive'):
        altro=entra(nome,'am5-password-prova')
        assert altro.get(URL).status_code==403
        assert not any(x.get('data-corso')=='firenze-amministrazione' for x in Links(html(altro,'/vuoto/')).links)
        assert altro.get('/ragioneria-quiz/').status_code==403 and altro.get('/ragioneria-internazionale/').status_code==403
    assert app.test_client().get(URL).status_code==302
