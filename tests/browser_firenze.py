"""QA in Chromium reale, solo su SQLite temporaneo e allievi sintetici.

Esecuzione: python -m playwright install --with-deps chromium
            python tests/browser_firenze.py
Le operazioni usano i punti della guida e i pulsanti effettivi, non scritture API
o fixture precompilate. Un contesto nuovo verifica la persistenza sul server.
"""
import json
import os
import secrets
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)

# Non utilizzare eventuali credenziali o database di produzione.
os.environ.pop("DATABASE_URL", None)
os.environ["ACADEMY_DATI"] = tempfile.mkdtemp(prefix="msa-firenze-browser-")
os.environ["DOCENTE_USERNAME"] = "maurizio"
os.environ["DOCENTE_PASSWORD"] = os.environ.get("MSA_TEST_DOCENTE_PASSWORD") or secrets.token_urlsafe(24)
os.environ["SECRET_KEY"] = secrets.token_urlsafe(32)

from tests._client import app
from app.db import AvanzamentoGuida, Impostazione, StatoLavoro, Utente, db
from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server

OUT = Path(os.environ.get("MSA_FIRENZE_SCHERMATE", ROOT / "tests/browser-firenze-screens"))
OUT.mkdir(parents=True, exist_ok=True)
URL = "/vuoto/servizi/?esercizio_guida=servizi-amministrazione"
PASSWORD = secrets.token_urlsafe(20)
SCREENS = {"pc": {"width": 1366, "height": 768}, "cellulare": {"width": 390, "height": 844}}

MISURA = """() => {
  const box = e => {
    if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return null;
    const r = e.getBoundingClientRect();
    return r.width && r.height ? {x:r.x,y:r.y,w:r.width,h:r.height} : null;
  };
  const inVista = r => r && r.x < innerWidth && r.x+r.w > 0 && r.y < innerHeight && r.y+r.h > 0;
  const over = (a,b) => a && b && a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h;
  const b = box(document.querySelector('#msa-g-bolla:not([hidden])'));
  const targets = [...document.querySelectorAll('.msa-g-brilla')].map(box).filter(inVista);
  // Testo da leggere = messaggi del tutor/esiti + il testo della scheda su cui si sta lavorando.
  // Le schede già fatte o ancora chiuse possono stare sotto la nuvoletta (sono contate a parte).
  const scheda = document.querySelector('#lab .msa-g-brilla')?.closest('.lab-card');
  const msg = [...document.querySelectorAll('.lab-esito, .msa-g-esito, .msa-cs-box, #lab label, #lab p, #lab h2, #lab h3, #lab table')]
       .filter(e=>e.textContent.trim() && (e.matches('.lab-esito, .msa-g-esito, .msa-cs-box') || (scheda && scheda.contains(e))))
       .map(box).filter(inVista);
  const pan = box(document.querySelector('.msa-g-pannello')), ora = box(document.querySelector('.msa-g-ora'));
  // cellulare: senza spazio libero sopra il foglio della guida, il «🎯 ORA TOCCA A TE» deve essere in vista in cima al pannello
  const oraInVista = !!(pan && ora && ora.y >= pan.y && ora.y + 60 <= Math.min(pan.y + pan.h, innerHeight));
  return {luce:targets.length, bolla:b, oraInVista, copreCampo:targets.some(r=>over(b,r)),
          copreTesto:msg.some(r=>over(b,r)),
          fuori:!!b && (b.x<0 || b.y<0 || b.x+b.w>innerWidth+1 || b.y+b.h>innerHeight+1),
          scrollOrizzontale:document.documentElement.scrollWidth>innerWidth+2};
}"""


def allievo(nome):
    with app.app_context():
        u = Utente(username=nome, nome=nome, ruolo="allievo", deve_cambiare_password=False)
        u.imposta_password(PASSWORD)
        db.session.add(u)
        db.session.flush()
        db.session.add(Impostazione(chiave=f"corsi-aula-{u.id}", valore="ragioneria"))
        uid = u.id
        db.session.commit()
        return uid


def login(pg, base, user, password):
    pg.goto(base + "/accesso")
    pg.locator('input[name=username]').fill(user)
    pg.locator('input[name=password]').fill(password)
    pg.locator('button[type=submit], input[type=submit]').first.click()
    pg.wait_for_load_state("networkidle")
    assert "/accesso" not in pg.url, "Autenticazione non riuscita"


def state(uid):
    with app.app_context():
        r = StatoLavoro.query.filter_by(utente_id=uid, versione="lab-srv").first()
        a = AvanzamentoGuida.query.filter_by(utente_id=uid, esercizio="servizi-amministrazione").first()
        return (json.loads(r.dati) if r else {}, a.totale if a else 0)


def attendi_server(uid, n):
    for _ in range(60):
        s, passi = state(uid)
        if len(s.get("registrazioni", [])) == n and passi == 33 and len(s.get("srv", {}).get("verificati", {})) == 4:
            return s
        time.sleep(0.25)
    raise AssertionError("Il server non ha ricevuto le operazioni, i quattro controlli e il checkpoint")


def apri_guida(pg):
    pg.wait_for_function("() => window.MSA_GUIDA_API && window.MSA_FASI_VIRGILIO_API && window.MSA_SALVA")
    pg.evaluate("MSA_GUIDA_API.apri(true)")


def caso_browser(browser, base, nome, vp, risultati):
    user = "firenze.browser." + nome
    uid = allievo(user)
    ctx = browser.new_context(viewport=vp, is_mobile=nome == "cellulare", has_touch=nome == "cellulare")
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    try:
        login(pg, base, user, PASSWORD)
        pg.goto(base + URL)
        pg.wait_for_load_state("networkidle")
        apri_guida(pg)
        meta = pg.evaluate("""() => ({
            passi: MSA_ESERCIZIO.passi.map(p=>({titolo:p.titolo,g:p.g,automatico:!!p.fatto,punti:p.punti?.map(d=>({t:d.t,sel:d.sel,valore:d.valore})) || []})),
            blocchi: MSA_FASI_VIRGILIO_API.blocchi.map(b=>b.inizio)
        })""")
        assert len(meta["passi"]) == 33 and len(meta["blocchi"]) == 5
        for i, p in enumerate(meta["passi"]):
            assert pg.evaluate("(i) => MSA_GUIDA_API.vaiA(i)", i), ("Passo bloccato", i, p["titolo"])
            if i in meta["blocchi"]:
                pg.evaluate("MSA_FASI_VIRGILIO_API.controlla()")
                pg.locator(".msa-fv-modale").wait_for(state="visible")
                pg.screenshot(path=str(OUT / f"{nome}-{i:02d}-virgilio.png"))
                pg.locator(".msa-fv-ok").click()
            if not p["automatico"]:
                # luce-automatica aggiunge anche punti di sola lettura
                # all'introduzione: non hanno un selettore DOM da compilare.
                assert all(d["t"] == "leggi" for d in p["punti"]), p["titolo"]
                pg.locator(".msa-g-mano").first.click()
                pg.wait_for_function("(i) => !!MSA_GUIDA_API.stati()[i]", arg=i)
                continue
            assert p["punti"], p["titolo"]
            for k, d in enumerate(p["punti"]):
                el = pg.locator(d["sel"])
                assert el.count() == 1, (p["titolo"], d["sel"], el.count())
                el.wait_for(state="visible")
                # Verifica che il vero suggeritore trovi i campi; non forzare
                # i clic occultati. I tab già selezionati sono già completati.
                if d["t"] == "campo" and k == 1 and i in meta["blocchi"]:
                    pg.wait_for_function("(s) => document.querySelector(s)?.classList.contains('msa-g-brilla')", arg=d["sel"])
                    pg.wait_for_timeout(2000)   # la guida porta in vista la casella (anche al secondo tentativo) e posa la nuvoletta
                    m = pg.evaluate(MISURA)
                    risultati.append(dict(m, schermo=nome, passo=i, titolo=p["titolo"]))
                    pg.screenshot(path=str(OUT / f"{nome}-{i:02d}-guida.png"))
                if d["t"] == "pulsante":
                    el.click()
                elif d["t"] == "campo":
                    el.fill(str(d["valore"]))
                    el.press("Tab")  # change naturale come per l'allievo
                else:
                    raise AssertionError(("Punto non gestito", d))
            pg.wait_for_function("(i) => !!MSA_GUIDA_API.stati()[i]", arg=i)
            if i in meta["blocchi"] and i:
                pg.locator(".lab-esito.ok").first.wait_for(state="visible")
                pg.locator(".lab-esito.ok").first.scroll_into_view_if_needed()
                pg.wait_for_timeout(900)
                risultati.append(dict(pg.evaluate(MISURA), schermo=nome, passo=i, titolo="Esito: " + p["titolo"]))
                pg.screenshot(path=str(OUT / f"{nome}-{i:02d}-esito.png"))
        assert pg.evaluate("MSA_GUIDA_API.stati().every(Boolean)")
        n = pg.evaluate("MSA_STATO_CORRENTE().registrazioni.length")
        assert n == sum(p["automatico"] and not p["titolo"].startswith("Controllo finale") for p in meta["passi"])
        pg.evaluate("async () => { await MSA_SALVA(); }")
        dati = attendi_server(uid, n)
        assert len(dati["msaFasi"]["servizi-amministrazione"]) == 5
        assert not errors, errors
    except Exception:
        pg.screenshot(path=str(OUT / f"{nome}-ERRORE.png"))
        raise
    finally:
        if errors:
            (OUT / f"{nome}-console.json").write_text(json.dumps(errors, ensure_ascii=False))
        ctx.close()

    # Ripresa da un browser senza alcun dato locale precedente.
    ctx = browser.new_context(viewport=vp)
    try:
        pg = ctx.new_page()
        login(pg, base, user, PASSWORD)
        pg.goto(base + URL)
        apri_guida(pg)
        pg.wait_for_function("(n) => MSA_STATO_CORRENTE().registrazioni.length === n", arg=n)
        assert pg.evaluate("Object.keys(MSA_STATO_CORRENTE().srv.verificati).length") == 4
        pg.screenshot(path=str(OUT / f"{nome}-ripresa.png"))
    finally:
        ctx.close()

    ctx = browser.new_context(viewport=vp)
    try:
        pg = ctx.new_page()
        login(pg, base, "maurizio", os.environ["DOCENTE_PASSWORD"])
        pg.goto(base + f"/docente/allievo/{uid}/monitoraggio")
        html = pg.content()
        assert user in html and "Tempo attivo complessivo" in html and f"Libro Giornale: <b>{n}</b>" in html
        pg.screenshot(path=str(OUT / f"{nome}-docente.png"), full_page=True)
    finally:
        ctx.close()


def main():
    srv = make_server("127.0.0.1", 0, app, threaded=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    risultati = []
    try:
        with sync_playwright() as p:
            executable = os.environ.get("MSA_CHROME")
            browser = p.chromium.launch(**({"executable_path": executable} if executable else {}))
            try:
                for nome, vp in SCREENS.items():
                    if os.environ.get("MSA_SOLO") and nome != os.environ["MSA_SOLO"]:
                        continue
                    caso_browser(browser, f"http://127.0.0.1:{srv.server_port}", nome, vp, risultati)
            finally:
                browser.close()
        problemi = [r for r in risultati if r["copreCampo"] or r["copreTesto"] or r["fuori"] or r["scrollOrizzontale"]
                    or (not r["titolo"].startswith("Esito: ") and (not r["luce"] or not (r["bolla"] or (r["schermo"] == "cellulare" and r["oraInVista"]))))]
        assert not problemi, problemi
        print(f"OK browser Firenze: 33 passi x 2 schermi, 4 casi per allievo, salvataggi e monitoraggio verificati, {len(risultati)} misure layout")
    finally:
        srv.shutdown()
        (OUT / "risultati.json").write_text(json.dumps(risultati, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
