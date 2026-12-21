import os,sys,threading,tempfile,secrets,time,json
from pathlib import Path
os.environ.pop("DATABASE_URL",None);os.environ["ACADEMY_DATI"]=tempfile.mkdtemp(prefix="var-browser-");os.environ["DOCENTE_USERNAME"]="docente";os.environ["DOCENTE_PASSWORD"]=secrets.token_urlsafe(24);os.environ["SECRET_KEY"]=secrets.token_urlsafe(32)
sys.path.insert(0,str(Path.cwd()))
from tests._client import app
from app.db import db,Utente,Impostazione,StatoLavoro
from werkzeug.serving import make_server
from playwright.sync_api import sync_playwright
pwd=secrets.token_urlsafe(20)
with app.app_context():
 u=Utente(username="var.browser",nome="Allieva dimostrativa",ruolo="allievo",deve_cambiare_password=False);u.imposta_password(pwd);db.session.add(u);db.session.flush();uid=u.id
 db.session.add(Impostazione(chiave=f"corsi-aula-{uid}",valore="ragioneria"));db.session.commit()
server=make_server("127.0.0.1",0,app,threaded=True)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}";out=Path(os.getenv("VAR_SCREENSHOTS","docs/screenshots/varianti"));out.mkdir(exist_ok=True,parents=True)
def login(p,user,password):
 p.goto(base+"/accesso");p.locator('input[name=username]').fill(user);p.locator('input[name=password]').fill(password);p.locator('button[type=submit],input[type=submit]').first.click();p.wait_for_load_state("networkidle")
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("VAR_CHROMIUM") or None,args=json.loads(os.getenv("VAR_CHROMIUM_ARGS","[]")))
 for viewport,suffix in [({"width":1366,"height":768},"pc"),({"width":390,"height":844},"telefono")]:
  c=b.new_context(viewport=viewport);p=c.new_page();p.on("pageerror",lambda e: errors.append(str(e)))
  login(p,"var.browser",pwd)
  p.goto(base+"/vuoto/amministrazione-5-0");p.wait_for_load_state("networkidle");p.screenshot(path=str(out/f"ingresso-{suffix}.png"),full_page=True)
  p.goto(base+"/vuoto/varianti/");p.wait_for_function("window.MSA_ESERCIZIO && window.VAR && document.querySelector('[data-caso]')")
  assert p.evaluate("document.documentElement.scrollWidth <= innerWidth+2"),"scroll orizzontale "+suffix
  # Chiudi soltanto la guida nel test per fotografare il documento e compilare i comandi effettivi.
  p.evaluate("if(window.MSA_GUIDA_API && window.MSA_GUIDA_API.chiudi)window.MSA_GUIDA_API.chiudi()")
  p.locator('[data-caso="4"]').click(force=True);p.get_by_role("heading",name="Chi ho davanti?").scroll_into_view_if_needed()
  p.screenshot(path=str(out/f"profilo-{suffix}.png"))
  if suffix=="pc":
   pts=p.evaluate("window.MSA_ESERCIZIO.passi.find(p=>p.titolo.startsWith('Caso 4 · Riconosci')).punti")
   for d in pts:
    if d["t"]!="pulsante":p.locator(d["sel"]).fill(str(d["valore"]),force=True)
   p.locator('#c4o0-profilo').fill("CASSA",force=True)
   p.locator('[data-prefisso="c4o0"] [data-azione="pr4-doc"]').click(force=True)
   p.locator('#c4o0-esito').scroll_into_view_if_needed();assert "va scritto" in p.locator('#c4o0-esito').inner_text();p.screenshot(path=str(out/"errore-pc.png"))
   for d in pts:
    if d["t"]!="pulsante":p.locator(d["sel"]).fill(str(d["valore"]),force=True)
   p.locator('#c4o0-profilo').fill("GS-R",force=True);p.locator('[data-prefisso="c4o0"] [data-azione="pr4-doc"]').evaluate("el=>el.click()")
   assert p.evaluate("window.VAR.X().fatte['pr4-doc']"),p.locator('#var-pr4-doc').inner_text()
   p.wait_for_function("window.VAR.X().fatte['pr4-doc']",timeout=7000)
   p.locator('#var-pr4-doc').scroll_into_view_if_needed();p.screenshot(path=str(out/"registrazione-pc.png"))
   p.wait_for_timeout(2400)
   with app.app_context():
    s=StatoLavoro.query.filter_by(utente_id=uid,versione="lab-var").first();assert s and json.loads(s.dati)["var"]["fatte"]["pr4-doc"]
  else:
   assert p.evaluate("Boolean(window.VAR.X().fatte['pr4-doc'])"),"ripresa server su telefono"
  c.close()
 c=b.new_context(viewport={"width":1366,"height":768});p=c.new_page();p.on("pageerror",lambda e:errors.append(str(e)));login(p,"docente",os.environ["DOCENTE_PASSWORD"])
 p.goto(base+f"/docente/allievo/{uid}/monitoraggio");p.wait_for_load_state("networkidle");p.screenshot(path=str(out/"docente.png"),full_page=True);assert 'Ragioneria avanzata' in p.content()
 c.close();b.close()
server.shutdown()
assert not errors,errors
print("OK Chromium: PC/telefono, nessun errore JS, registrazione/rifiuto, ripresa server e docente; schermate",out)
