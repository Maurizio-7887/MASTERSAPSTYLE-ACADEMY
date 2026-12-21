"""Chromium reale: ingresso, immagini e cinque ritorni, SQLite temporaneo."""
import os, secrets, sys, tempfile, threading
from pathlib import Path
from urllib.parse import urlparse
ROOT=Path(__file__).resolve().parents[1]; sys.path.insert(0,str(ROOT)); os.chdir(ROOT)
os.environ.pop('DATABASE_URL',None)
os.environ['ACADEMY_DATI']=tempfile.mkdtemp(prefix='msa-am5-browser-')
os.environ['DOCENTE_USERNAME']='maurizio'; os.environ['DOCENTE_PASSWORD']=secrets.token_urlsafe(24); os.environ['SECRET_KEY']=secrets.token_urlsafe(32)
from tests._client import app
from app.db import Utente, Impostazione, db
from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server
OUT=Path(os.environ.get('MSA_AM5_SCHERMATE',ROOT/'tests/browser-firenze-screens/amministrazione5')); OUT.mkdir(exist_ok=True,parents=True)
URL='/vuoto/amministrazione-5-0'
DEST=['/ragioneria-quiz/','/vuoto/s4/dati/','/vuoto/servizi/','/ragioneria-internazionale/','/vuoto/varianti/']
PASSWORD=secrets.token_urlsafe(20)

def naviga(browser,base,nome,w,h):
    user='am5.browser.'+nome
    with app.app_context():
        u=Utente(username=user,nome='Allieva dimostrativa',ruolo='allievo',deve_cambiare_password=False)
        u.imposta_password(PASSWORD); db.session.add(u); db.session.flush(); db.session.add(Impostazione(chiave=f'corsi-aula-{u.id}',valore='ragioneria')); db.session.commit()
    ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500); pg=ctx.new_page(); errori=[]
    pg.on('pageerror',lambda e:errori.append(str(e))); pg.on('console',lambda m:errori.append(m.text) if m.type=='error' else None)
    try:
        pg.goto(base+'/accesso'); pg.locator('input[name=username]').fill(user); pg.locator('input[name=password]').fill(PASSWORD)
        pg.locator('button[type=submit], input[type=submit]').first.click(); pg.wait_for_load_state('networkidle'); pg.goto(base+'/vuoto/')
        pg.locator('a[data-corso="firenze-amministrazione"]').click(); pg.wait_for_url(base+URL); pg.wait_for_load_state('networkidle')
        tiles=pg.locator('[data-tappa-amministrazione]'); assert tiles.count()==5
        pg.wait_for_function("() => [...document.querySelectorAll('.am5-arte')].every(x=>x.complete && x.naturalWidth>0)")
        assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), 'scroll orizzontale ingresso'
        rects=tiles.evaluate_all('(xs)=>xs.map(x=>{const r=x.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width}})')
        assert all(r['x']>=0 and r['x']+r['w']<=w+2 for r in rects),rects
        if w>=1000: assert abs(rects[0]['y']-rects[1]['y'])<2 and abs(rects[2]['y']-rects[3]['y'])<2,rects
        else: assert all(rects[i]['y']<rects[i+1]['y'] for i in range(4)),rects
        pg.screenshot(path=str(OUT/f'amministrazione5-{nome}.png'),full_page=True)
        for n,dest in enumerate(DEST,1):
            pg.locator(f'[data-tappa-amministrazione="{n}"]').click(); pg.wait_for_load_state('networkidle'); assert urlparse(pg.url).path==dest,(n,pg.url)
            if n==2: assert urlparse(pg.url).query=='esercizio_guida=dicembre-wms'
            if n==3:
                pg.wait_for_function('() => window.SRV && SRV.CASI.length===4'); assert pg.locator('[data-caso]').count()==4
            if n==4: assert 'Quarta tappa' in pg.locator('.ri-banner').inner_text()
            if pg.locator('.msa-fv-ok').count() and pg.locator('.msa-fv-ok').first.is_visible(): pg.locator('.msa-fv-ok').first.click()
            back=pg.locator('[data-ritorno-amministrazione="1"]'); assert back.count()==1 and back.is_visible(),(n,pg.url)
            pg.screenshot(path=str(OUT/f'tappa-{n}-{nome}.png')); back.click(); pg.wait_for_url(base+URL); assert pg.locator('[data-tappa-amministrazione]').count()==5
        assert not errori,errori
        print(f'OK {nome}: cinque immagini, cinque tappe e cinque ritorni, ingresso senza scroll orizzontale',flush=True)
    except Exception:
        pg.screenshot(path=str(OUT/f'errore-{nome}.png'),full_page=True); raise
    finally:ctx.close()

def main():
    srv=make_server('127.0.0.1',0,app,threaded=True); threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            exe=os.environ.get('MSA_CHROME'); browser=p.chromium.launch(**({'executable_path':exe} if exe else {}))
            try:
                for nome,w,h in [('pc',1366,768),('cellulare',390,844)]: naviga(browser,f'http://127.0.0.1:{srv.server_port}',nome,w,h)
            finally:browser.close()
    finally:srv.shutdown()
    print('OK Amministrazione 5.0: Chromium PC e cellulare, 10 accessi e 10 ritorni')
if __name__=='__main__':main()
