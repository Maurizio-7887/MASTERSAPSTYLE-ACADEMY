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
            assert page.locator("[data-simulatore]").count() == 0
            assert page.locator("[data-laboratorio-integrativo]").count() == 0
            assert page.locator("#magazzino-avanzato").count() == 0
            assert "Launchpad" not in page.locator(".msa-home").inner_text()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
            assert page.locator(".msa-course-tile").evaluate_all(
                "(cards) => cards.every(c => getComputedStyle(c, '::before').backgroundImage.startsWith('url('))"
            )
            for card in page.locator(".msa-course-tile").all():
                art = card.evaluate("c => getComputedStyle(c, '::before').backgroundImage.slice(5,-2)")
                assert page.request.get(art).ok, art
            page.screenshot(path=str(out / f"magazzino-4-tappe-{name}.png"), full_page=True)
            page.locator("#tile-mappa").click()
            page.wait_for_url("**?tappa=3")
            assert page.locator("[data-simulatore]").count() == 6
            assert page.locator("[data-laboratorio-integrativo]").count() == 4
            assert page.locator("[data-tappa]").count() == 0
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
            page.locator("#mappa").screenshot(path=str(out / f"magazzino-laboratori-{name}.png"))
            page.locator("#torna-alle-tappe").click()
            page.wait_for_url("**/vuoto/magazziniere")
            page.locator("#tile-avanzato").click()
            page.wait_for_url("**?tappa=4")
            assert page.locator("[data-tappa]").count() == 0
            assert page.locator("#apri-avanzato").is_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), name
            page.locator("#magazzino-avanzato").screenshot(path=str(out / f"magazzino-avanzato-{name}.png"))
            page.goto(url + "/vuoto/magazziniere#mappa")
            page.wait_for_url("**?tappa=3")
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
    thread.join()
print(f"OK Chromium: quattro tappe, 12 laboratori, PC e mobile, nessun errore JS né overflow. Schermate: {out}")
