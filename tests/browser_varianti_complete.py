"""Collaudo locale delle sei sezioni e delle prove, con database temporaneo."""
import os,sys,threading,tempfile,secrets,json
from pathlib import Path
os.environ.pop("DATABASE_URL",None);os.environ["ACADEMY_DATI"]=tempfile.mkdtemp(prefix="var-completo-");os.environ["DOCENTE_USERNAME"]="docente";os.environ["DOCENTE_PASSWORD"]=secrets.token_urlsafe(24);os.environ["SECRET_KEY"]=secrets.token_urlsafe(32)
sys.path.insert(0,str(Path.cwd()))
from tests._client import app
from app.db import db,Utente,Impostazione
from werkzeug.serving import make_server
from playwright.sync_api import sync_playwright
pwd=secrets.token_urlsafe(20)
with app.app_context():
 u=Utente(username="var.complete",nome="Allieva dimostrativa",ruolo="allievo",deve_cambiare_password=False);u.imposta_password(pwd);db.session.add(u);db.session.flush();uid=u.id
 db.session.add(Impostazione(chiave=f"corsi-aula-{uid}",valore="ragioneria"));db.session.commit()
server=make_server("127.0.0.1",0,app,threaded=True)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}";out=Path(os.getenv("VAR_SCREENSHOTS","docs/screenshots/varianti"));out.mkdir(exist_ok=True,parents=True)
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("VAR_CHROMIUM") or None,args=json.loads(os.getenv("VAR_CHROMIUM_ARGS","[]")))
 for viewport,suffix in [({"width":1366,"height":768},"pc"),({"width":390,"height":844},"telefono")]:
  c=b.new_context(viewport=viewport);p=c.new_page();p.on("pageerror",lambda e: errors.append(str(e)))
  p.goto(base+"/accesso");p.locator('input[name=username]').fill("var.complete");p.locator('input[name=password]').fill(pwd);p.locator('button[type=submit],input[type=submit]').first.click();p.wait_for_load_state("networkidle")
  for slug,count in [("",20),("iva",13),("banca",5),("personale",8),("cespiti",5),("bilancio",7),("prova",6)]:
   r=p.goto(base+"/vuoto/varianti/"+slug);assert r.status==200
   p.wait_for_function("window.VAR && document.querySelector('[data-caso]')")
   assert p.locator('[data-caso]').count()==count,(slug,p.locator('[data-caso]').count())
   assert p.evaluate("document.documentElement.scrollWidth <= innerWidth+2"),"scroll orizzontale "+suffix+" "+slug
   if slug in ("iva","prova"):
    p.screenshot(path=str(out/f"completo-{slug}-{suffix}.png"))
   if slug=="prova":
    assert not p.locator("#var-verifica").inner_text().find("Atteso")>=0
    assert not p.locator("#var-verifica").inner_text().find("La soluzione compare solo")<0
  c.close()
 b.close()
server.shutdown()
assert not errors,errors
print("OK: 14 viste Chromium PC/telefono, 6 laboratori, prova senza suggerimenti, nessun errore JS o overflow orizzontale.")
