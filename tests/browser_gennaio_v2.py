"""Prova di Gennaio V2 in un browser VERO (Chromium/Chrome headless, Playwright): PC e cellulare.

Non fa parte della suite automatica: richiede Playwright e un Chrome installato.
  1. MSA_FOTO_DIR=/tmp/foto node tests/esercizio-gennaio-v2.js   (fotografie dello stato prima dei passi nuovi)
  2. MSA_FOTO_DIR=/tmp/foto MSA_SCHERMATE=/tmp/schermate python3 tests/browser_gennaio_v2.py
Database SQLite temporaneo, utenti di prova, interruttore V2 acceso SOLO in questo processo.
Per ogni passo: apre la guida, preme «Apri ➜», fotografa la schermata e controlla che la casella indicata esista e
si veda, che la nuvoletta non copra la casella né i messaggi, che non ci siano errori nella console del browser.
"""
import json
import os
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)

from tests._client import app  # noqa: E402  (database temporaneo)
from tests.test_warehouse5_block7_exam import allieva, token  # noqa: E402
from tests.test_warehouse5_block8_activate import completed_december  # noqa: E402
from app.blueprints.warehouse5.january_v2_activation import FLAG  # noqa: E402
from app.db import AvanzamentoGuida, StatoLavoro, db  # noqa: E402

FOTO = Path(os.environ.get("MSA_FOTO_DIR", "/tmp/foto"))
OUT = Path(os.environ.get("MSA_SCHERMATE", "/tmp/schermate"))
OUT.mkdir(parents=True, exist_ok=True)
CHROME = os.environ.get("MSA_CHROME", "/usr/bin/google-chrome")
PASSI = ["w5v2-safe01", "w5v2-sub01", "w5v2-safe04", "w5v2-rep01", "w5v2-pod01", "w5v2-pod05",
         "w5v2-cyc01", "w5v2-cross01", "w5v2-fefo01", "w5v2-epal04"]
SCHERMI = {"pc": {"width": 1366, "height": 768}, "cellulare": {"width": 390, "height": 844}}


def indice(pid):
    from subprocess import check_output
    out = check_output(["node", "-e", "const T=require('./tests/esercizio-gennaio-v2.js');T.apri('erp_dati','avvio');"
                        "console.log('@@'+JSON.stringify(T.passi().map(p=>p.id||'')))"], text=True)
    ids = json.loads(out.split("@@", 1)[1].splitlines()[0])
    return ids.index(pid)


def prepara():
    os.environ[FLAG] = "1"
    uid, c = allieva("allieva_browser")
    completed_december(uid)
    r = c.post("/api/warehouse5/january-v2/activate", headers={"X-CSRF": token(c)})
    assert r.status_code == 200, r.get_data(as_text=True)
    return uid


def posiziona(uid, pid, pos):
    stato = FOTO / (pid + ".json")
    if not stato.exists():   # inizio di Gennaio: lo stato di fine Dicembre del collaudo
        stato = ROOT / "tests/fixtures/dicembre-magazzino-finale.json"
    with app.app_context():
        if stato.exists():
            st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
            st.dati = stato.read_text()
        row = AvanzamentoGuida.query.filter_by(utente_id=uid, esercizio="magazziniere-5-v2", versione="erp-ft").first()
        if row is None:
            row = AvanzamentoGuida(utente_id=uid, esercizio="magazziniere-5-v2", versione="erp-ft")
            db.session.add(row)
        row.posizione, row.posizione_massima, row.totale, row.passi = pos, pos, 126, {}
        db.session.commit()


MISURA = """() => {
  const vis = e => { if (!e) return null; const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    return (r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none') ? {x: r.x, y: r.y, w: r.width, h: r.height} : null; };
  const over = (a, b) => a && b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const bolla = vis(document.getElementById('msa-g-bolla'));
  const brilla = [...document.querySelectorAll('.msa-g-brilla')].map(vis).filter(Boolean);
  const messaggi = [...document.querySelectorAll('.lab-esito, .w5-status, .w5-cycle-msg, .msa-g-esito')].filter(e => e.textContent.trim()).map(vis).filter(Boolean);
  const ora = document.querySelector('.msa-g-ora-serve');
  const vw = innerWidth, vh = innerHeight;
  return {titolo: (document.querySelector('.msa-g-tit, .msa-g-titolo') || {}).textContent || '', bolla, brilla: brilla.length,
          brillaInVista: brilla.some(r => r.y < vh && r.y + r.h > 0 && r.x < vw && r.x + r.w > 0),
          bollaCopreCasella: brilla.some(r => over(bolla, r)), bollaCopreMessaggi: messaggi.some(r => over(bolla, r)),
          bollaFuori: !!bolla && (bolla.x < 0 || bolla.y < 0 || bolla.x + bolla.w > vw + 1 || bolla.y + bolla.h > vh + 1),
          scrollOrizzontale: document.documentElement.scrollWidth > vw + 2,
          oraTocca: ora ? ora.textContent.trim().slice(0, 160) : ''};
}"""


def main():
    from playwright.sync_api import sync_playwright
    from werkzeug.serving import make_server
    uid = prepara()
    srv = make_server("127.0.0.1", 5077, app, threaded=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:5077"
    risultati = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        for nome, vp in SCHERMI.items():
            ctx = b.new_context(viewport=vp, is_mobile=nome == "cellulare", has_touch=nome == "cellulare")
            pg = ctx.new_page()
            errori = []
            pg.on("console", lambda m: errori.append(m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errori.append(str(e)))
            pg.goto(base + "/accesso")
            pg.fill("input[name=username]", "allieva_browser")
            pg.fill("input[name=password]", "password-di-prova")
            pg.click("button[type=submit], input[type=submit]")
            pg.wait_for_load_state("networkidle")
            for pid in PASSI:
                pos = indice(pid)
                posiziona(uid, pid, pos)
                errori.clear()
                pg.goto(base + "/vuoto/s4/dati/?esercizio_guida=magazziniere-5-v2")
                pg.wait_for_load_state("networkidle")
                vai = pg.locator(".msa-g-vai").first
                if vai.count() and "qui" not in (vai.get_attribute("class") or ""):
                    vai.click()
                    pg.wait_for_load_state("networkidle")
                pg.wait_for_timeout(1200)
                m = pg.evaluate(MISURA)
                m.update(passo=pid, schermo=nome, url=pg.url.replace(base, ""), errori=list(errori))
                pg.screenshot(path=str(OUT / f"{nome}-{pos:03d}-{pid}.png"))
                risultati.append(m)
                print(json.dumps(m, ensure_ascii=False)[:600], flush=True)
            ctx.close()
        b.close()
    srv.shutdown()
    (OUT / "risultati.json").write_text(json.dumps(risultati, ensure_ascii=False, indent=1))
    problemi = [r for r in risultati if r["errori"] or not r["brilla"] or not r["brillaInVista"] or r["bollaCopreCasella"]
                or r["bollaCopreMessaggi"] or r["bollaFuori"] or r["scrollOrizzontale"]]
    print(("OK" if not problemi else "KO") + f" browser Gennaio V2: {len(risultati)} schermate, {len(problemi)} con problemi")
    return 1 if problemi else 0


if __name__ == "__main__":
    sys.exit(main())
