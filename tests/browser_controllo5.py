"""Collaudo con Chromium della pagina d'ingresso, senza dati di produzione."""
import os
import secrets
import sys
import tempfile
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ.pop("DATABASE_URL", None)
os.environ["ACADEMY_DATI"] = tempfile.mkdtemp(prefix="msa-cg5-browser-")
os.environ["DOCENTE_USERNAME"] = "docente"
os.environ["DOCENTE_PASSWORD"] = secrets.token_urlsafe(24)
os.environ["SECRET_KEY"] = secrets.token_urlsafe(32)
from tests._client import app
from app.db import Utente, Impostazione, db
from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server

URL = "/vuoto/controllo-gestione-5-0"
DEST = "/vuoto/s4/dati/?esercizio_guida=pianificazione-forecast"
OUT = Path(os.environ.get("MSA_CG5_SCHERMATE", ROOT / "tests/browser-firenze-screens/controllo5"))
OUT.mkdir(parents=True, exist_ok=True)
PASSWORD = secrets.token_urlsafe(20)


def naviga(browser, base, nome, w, h):
    user = "cg5.browser." + nome
    with app.app_context():
        u = Utente(username=user, nome="Allieva dimostrativa", ruolo="allievo", deve_cambiare_password=False)
        u.imposta_password(PASSWORD)
        db.session.add(u)
        db.session.flush()
        db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}", valore="controllo-gestione"))
        db.session.commit()
    ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=w < 500, has_touch=w < 500)
    pg = ctx.new_page()
    errori = []
    pg.on("pageerror", lambda e: errori.append(str(e)))
    try:
        pg.goto(base + "/accesso")
        pg.locator("input[name=username]").fill(user)
        pg.locator("input[name=password]").fill(PASSWORD)
        pg.locator("button[type=submit], input[type=submit]").first.click()
        pg.wait_for_load_state("networkidle")
        pg.goto(base + "/vuoto/")
        pg.locator('a[data-corso="controllo-gestione-5"]').click()
        pg.wait_for_url(base + URL)
        pg.wait_for_function("() => document.querySelector('.cg5-locandina').naturalWidth === 1672")
        pg.wait_for_load_state("networkidle")
        assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth+2")
        cta = pg.locator("#cg5-entra")
        assert cta.count() == 1 and cta.is_visible()
        assert cta.get_attribute("href") == DEST
        if w < 500:
            assert pg.locator(".cg5-tappa:visible").count() == 6
            assert cta.bounding_box()["height"] >= 48
        else:
            assert pg.locator(".cg5-tappa:visible").count() == 0
            box = cta.bounding_box()
            assert box["y"] + box["height"] <= h, box
        pg.screenshot(path=str(OUT / f"controllo5-{nome}.png"), full_page=True)
        cta.click()
        pg.wait_for_url(base + DEST)
        pg.wait_for_function("() => window.MSA_CORSO_GUIDA === 'pianificazione-forecast'")
        back = pg.locator('[data-ritorno-controllo="1"]')
        assert back.count() == 1 and back.is_visible()
        back.click()
        pg.wait_for_url(base + URL)
        assert not errori, errori
        print(f"OK {nome}: locandina, ingresso e ritorno", flush=True)
    finally:
        ctx.close()


def main():
    srv = make_server("127.0.0.1", 0, app, threaded=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            exe = os.environ.get("MSA_CHROME")
            args = {"executable_path": exe} if exe else {}
            browser = p.chromium.launch(**args)
            try:
                for nome, w, h in (("pc", 1366, 768), ("cellulare", 390, 844)):
                    naviga(browser, f"http://127.0.0.1:{srv.server_port}", nome, w, h)
            finally:
                browser.close()
    finally:
        srv.shutdown()


if __name__ == "__main__":
    main()
