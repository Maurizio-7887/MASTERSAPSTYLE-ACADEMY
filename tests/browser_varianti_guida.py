"""Chromium: la guida non copre le caselle e i pulsanti (PC e telefono), prova finale vera col server, rete assente, nuove pagine ERP."""
import json, os, re, secrets, sys, tempfile, threading
from pathlib import Path
os.environ.pop("DATABASE_URL", None); os.environ["ACADEMY_DATI"] = tempfile.mkdtemp(prefix="var-guida-"); os.environ["DOCENTE_USERNAME"] = "docente"
os.environ["DOCENTE_PASSWORD"] = secrets.token_urlsafe(24); os.environ["SECRET_KEY"] = secrets.token_urlsafe(32)
sys.path.insert(0, str(Path.cwd()))
import logging; logging.getLogger("werkzeug").setLevel(logging.ERROR)
from tests._client import app
from app.db import DiarioAzione, Impostazione, StatoLavoro, Utente, db
from app.varianti_attesi import CASI_NUOVI
from werkzeug.serving import make_server
from playwright.sync_api import sync_playwright
pwd = secrets.token_urlsafe(20)
with app.app_context():
    ids = {}
    for nome in ("guida.pc", "guida.telefono"):
        u = Utente(username=nome, nome="Allieva dimostrativa", ruolo="allievo", deve_cambiare_password=False); u.imposta_password(pwd); db.session.add(u); db.session.flush(); ids[nome] = u.id
        db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}", valore="ragioneria"))
    db.session.commit()
server = make_server("127.0.0.1", 0, app, threaded=True); threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"; out = Path(os.getenv("VAR_SCREENSHOTS", "docs/screenshots/varianti")); out.mkdir(exist_ok=True, parents=True)
errori, coperti, visti, VERBOSO = [], [], 0, os.getenv("VERBOSO")
# ciò che brilla deve ricevere davvero il clic nel suo centro
COPERTO = """()=>{const el=[...document.querySelectorAll('.msa-g-brilla')].find(e=>e.offsetParent);if(!el)return null;const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+Math.min(r.height/2,20);
 const b=document.getElementById('msa-g-bolla'),t=document.elementFromPoint(x,y);let punto=null;for(const q of (window.MSA_ESERCIZIO.passi||[]).flatMap(z=>z.punti||[])){try{if(q.sel&&el.matches(q.sel)){punto=q;break;}}catch(e){}}
 return {fuori:y<0||y>innerHeight||x<0||x>innerWidth,coperto:!(t&&(t===el||el.contains(t)||t.contains(el))),sopra:t?(t.id||t.className||t.tagName)+'':'',cosa:el.id||el.textContent.trim().slice(0,40),tag:el.tagName,bolla:!!b&&!b.hidden,valore:punto&&punto.valore,tipo:punto&&punto.t,pannello:!!el.closest('#msa-guida')};}"""
SOPRA_DOC = """()=>{const b=document.getElementById('msa-g-bolla').getBoundingClientRect(),el=[...document.querySelectorAll('.msa-g-brilla')].find(e=>e.offsetParent),s=el&&el.closest('.lab-card');
 return !!s&&[...s.querySelectorAll('.var-doc')].some(d=>{const q=d.getBoundingClientRect();return Math.min(b.right,q.right)-Math.max(b.left,q.left)>1&&Math.min(b.bottom,q.bottom)-Math.max(b.top,q.top)>1;});}"""
prova = next(c for c in CASI_NUOVI if c["prova"]); op = next(o for o in prova["operazioni"] if not o["evento"])
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("VAR_CHROMIUM") or None, args=json.loads(os.getenv("VAR_CHROMIUM_ARGS", "[]")))
    for vista, nome in (({"width": 1366, "height": 768}, "pc"), ({"width": 390, "height": 844}, "telefono")):
        c = b.new_context(viewport=vista, has_touch=nome == "telefono"); c.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort()); p = c.new_page(); p.on("pageerror", lambda e: errori.append(str(e)))
        p.goto(base + "/accesso"); p.locator("input[name=username]").fill("guida." + nome); p.locator("input[name=password]").fill(pwd); p.locator("button[type=submit],input[type=submit]").first.click(); p.wait_for_load_state("networkidle")
        p.goto(base + "/vuoto/varianti/"); p.wait_for_function("window.MSA_ESERCIZIO&&window.VAR&&document.querySelector('[data-caso]')"); p.wait_for_timeout(1500)
        fermo, prima = 0, None
        for giro in range(45):
            capito = p.get_by_role("button", name=re.compile("Ho capito"))
            if capito.count() and capito.first.is_visible():
                capito.first.click(); p.wait_for_timeout(500)
            x = p.evaluate(COPERTO)
            if x and (x['coperto'] or x['fuori']):   # la pagina sta ancora scorrendo verso la casella: si giudica a scorrimento finito
                p.wait_for_timeout(1500); x = p.evaluate(COPERTO)
            if VERBOSO: print(nome, giro, x)
            if x is None:
                avanti = p.locator('#msa-guida button', has_text=re.compile('Prossimo'))
                if avanti.count() and avanti.last.is_visible(): avanti.last.click(); p.wait_for_timeout(700); continue
                if giro in (4, 5): p.screenshot(path=str(out / f"guida-{nome}-{giro}.png"))
                pill = p.get_by_text("Esercizio", exact=True)
                aperto = p.locator('.msa-g-pannello').first.is_visible()
                if pill.count() and not aperto: pill.last.click(timeout=2000)
                p.wait_for_timeout(700); fermo += 1
                if fermo > 6: break
                continue
            visti += 1
            if x['bolla'] and p.evaluate(SOPRA_DOC): coperti.append((nome, x['cosa'], 'la nuvoletta copre il documento'))
            if (x["coperto"] or x["fuori"]) and not x["pannello"]: coperti.append((nome, x["cosa"], x["sopra"]))
            if giro in (1, 2, 4, 5, 9): p.screenshot(path=str(out / f"guida-{nome}-{giro}.png"))
            el = p.locator(".msa-g-brilla:visible").first
            if x["cosa"] == prima: fermo += 1
            else: fermo, prima = 0, x["cosa"]
            if fermo > 4: break
            try:
                if x["tag"] in ("INPUT", "TEXTAREA") and x["valore"] is not None: el.fill(str(x["valore"])); p.keyboard.press("Tab")   # Tab dalla casella appena scritta, come farebbe l'allieva
                elif x["tag"] == "SELECT": el.select_option(str(x["valore"]))
                else:
                    try: el.click(timeout=2500)
                    except Exception:
                        if p.locator('.msa-fv-modale:visible').count(): continue   # si è aperta la spiegazione di Virgilio: si legge e si chiude al giro dopo
                        p.wait_for_timeout(800); p.locator(".msa-g-brilla:visible").first.click(timeout=4000)
            except Exception as err: coperti.append((nome, x["cosa"], "clic non riuscito: " + ' / '.join(z.strip() for z in str(err).splitlines() if 'intercepts' in z or 'viewport' in z or 'Timeout' in z)[:400]))
            p.wait_for_timeout(600)
        print(nome, "operazioni fatte seguendo la luce:", p.evaluate("Object.keys(window.VAR.X().fatte).length"))
        # prova finale: compilata a mano nella pagina, controllata dal server vero
        p.goto(base + "/vuoto/varianti/prova"); p.wait_for_function("window.VAR&&document.querySelector('[data-caso]')"); p.wait_for_timeout(800)
        p.locator(f'[data-caso="{prova["n"]}"]').first.click(); p.wait_for_timeout(300)
        for passo in prova["operazioni"]:
            blocco = p.locator(f'#var-{passo["id"]}')
            def scrivi(giusta):
                for nome_campo, valore in passo["valori"].items():
                    casella = blocco.locator(f'[id$="-{nome_campo}"]').first
                    casella.fill(str(valore) if giusta or not isinstance(valore, (int, float)) else "1")
                if not passo["evento"]:
                    righe = blocco.locator("[data-prova-righe] tr:has([data-pn])")
                    for k, (conto, lato, importo) in enumerate(passo["righe"]):
                        q = righe.nth(k).locator("[data-pn]")
                        q.nth(0).select_option(conto) if q.nth(0).evaluate("e=>e.tagName") == "SELECT" else q.nth(0).fill(conto)
                        q.nth(1).select_option(lato); q.nth(2).fill(f"{importo:.2f}".replace(".", ",") if giusta else "1")
            pulsante = blocco.locator(f'[data-azione="{passo["id"]}"]')
            if passo is prova["operazioni"][0]:
                scrivi(False)
                try: pulsante.click(timeout=3000)
                except Exception: p.screenshot(path=str(out / 'intralcio.png')); raise
                p.wait_for_timeout(700)
                assert "Non è ancora giusto" in blocco.inner_text(), blocco.inner_text()[-400:]
                p.screenshot(path=str(out / f"prova-errore-{nome}.png"))
                c.route('**/api/varianti/prova', lambda r: r.abort()); scrivi(True);   # rete caduta mentre invia
                pulsante.click(); p.wait_for_timeout(700)
                assert "Connessione assente" in blocco.inner_text(), blocco.inner_text()[-400:]
                assert not p.evaluate(f"Boolean(window.VAR.X().fatte['{passo['id']}'])"); c.unroute('**/api/varianti/prova')
            scrivi(True); pulsante.click(); p.wait_for_function(f"Boolean(window.VAR.X().fatte['{passo['id']}'])", timeout=6000); p.wait_for_timeout(300)
        p.locator("[data-azione=vf]").last.click(); p.wait_for_timeout(400)
        assert p.evaluate(f"Boolean(window.VAR.X().verificati[{prova['n']}])"); p.screenshot(path=str(out / f"prova-superata-{nome}.png"))
        p.wait_for_timeout(2500)
        for pagina in ("finanza/intento", "chiusura/competenza", "cespiti/auto"):
            r = p.goto(base + "/vuoto/s4/" + pagina); assert r.status == 200, pagina
            p.wait_for_timeout(700); assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+2"), "scorrimento orizzontale " + pagina
            p.screenshot(path=str(out / f"erp-{pagina.split('/')[1]}-{nome}.png"))
        c.close()
    c = b.new_context(viewport={"width": 1366, "height": 768}); p = c.new_page(); p.goto(base + "/accesso"); p.locator("input[name=username]").fill("docente"); p.locator("input[name=password]").fill(os.environ["DOCENTE_PASSWORD"]); p.locator("button[type=submit],input[type=submit]").first.click(); p.wait_for_load_state("networkidle")
    p.goto(base + f"/docente/allievo/{ids['guida.pc']}/monitoraggio"); q = p.locator("#ragioneria-avanzata"); assert "1 su 66" in q.inner_text() or "2 su 66" in q.inner_text() or "3 su 66" in q.inner_text(), q.inner_text()[:300]
    q.screenshot(path=str(out / "docente-quadro.png"))
    b.close()
server.shutdown()
print(visti, 'posizioni;', 'coperti:', coperti)
assert not errori, errori
assert not coperti, coperti
with app.app_context():
    assert DiarioAzione.query.filter_by(tipo='prova').count() >= 2 and StatoLavoro.query.filter_by(versione='lab-var').count() == 2
print('OK guida: niente coperto, prova finale dal server, pagine ERP e quadro docente')
