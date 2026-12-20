"""Verifica in Chromium reale, su database temporaneo (nessuna pubblicazione).
Esecuzione: PYTHONPATH=. python tests/browser_magazzino_navigazione.py
"""
import os
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server
from tests._client import app

out = Path(os.environ.get("MSA_NAV_SCREEN_DIR", tempfile.mkdtemp(prefix="msa-nav-screen-")))
out.mkdir(parents=True, exist_ok=True)
server = make_server("127.0.0.1", 0, app)
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
url = f"http://127.0.0.1:{server.server_port}"
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None, args=["--no-sandbox"])
        for name, size in (("pc", {"width": 1366, "height": 768}),
                           ("mobile", {"width": 390, "height": 844})):
            page = browser.new_page(viewport=size)
            errors = []
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            page.goto(url + "/accesso")
            page.locator('[name="username"]').fill(os.environ["DOCENTE_USERNAME"])
            page.locator('[name="password"]').fill(os.environ["DOCENTE_PASSWORD"])
            page.locator('button[type="submit"]').click()
            page.goto(url + "/vuoto/magazziniere")
            page.wait_for_selector("[data-tappa='4']")
            assert page.locator("[data-tappa]").count() == 4
            assert page.locator("[data-simulatore]").count() == 6
            assert page.locator("[data-laboratorio-integrativo]").count() == 4
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
            page.screenshot(path=str(out / f"magazzino-4-tappe-{name}.png"))
            page.locator("#tile-mappa").click()
            assert page.evaluate("location.hash") == "#mappa"
            page.locator("#mappa").screenshot(path=str(out / f"magazzino-laboratori-{name}.png"))
            page.locator("#tile-avanzato").click()
            assert page.evaluate("location.hash") == "#magazzino-avanzato"
            page.locator("#magazzino-avanzato").screenshot(path=str(out / f"magazzino-avanzato-{name}.png"))
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
    thread.join()
print(f"OK Chromium: quattro tappe, 12 laboratori, PC e mobile, nessun errore JS né overflow. Schermate: {out}")
