"""Blocco RFID INT10: materiali allievi con accesso, correttore solo docente, nessun accesso anonimo.
Uso: python tests/test_int10_rfid.py"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tests._client import app, csrf, docente, entra  # noqa: E402

errori = []
def ok(c, m):
    if not c:
        errori.append(m); print("✗", m)

V = "/vuoto/int10-rfid"
an = app.test_client()
ok(an.get(V).status_code == 302 and "/accesso" in an.get(V).headers["Location"], "pagina RFID senza accesso → login")
for n in ("simulatore", "manuale", "slide", "correttore", "manuale-docente"):
    r = an.get(f"{V}/materiali/{n}")
    ok(r.status_code == 302 and "/accesso" in r.headers["Location"], f"{n}: anonimo → login")

d = docente()
ok(d.get(f"{V}/materiali/inesistente").status_code == 404, "nome sconosciuto → 404")
page = d.get(V).get_data(as_text=True)
ok("Correttore" in page and "Manuale scolastico" in page, "il docente vede correttore e manuale illustrato")
for n in ("simulatore", "manuale", "slide", "correttore", "manuale-docente"):
    r = d.get(f"{V}/materiali/{n}")
    ok(r.status_code == 200 and len(r.data) > 1000, f"{n}: docente ok")
sim = d.get(f"{V}/materiali/simulatore").get_data(as_text=True)
ok("SOLO ONLINE" in sim and "file:" in sim, "il simulatore ha il blocco file://")
ok(d.get(f"{V}/materiali/manuale").headers.get("Content-Disposition", "").startswith("attachment"), "PDF in download")

t = csrf(d.get("/docente/allievi/nuovo").get_data(as_text=True))
html = d.post("/docente/allievi/nuovo", data={"csrf": t, "username": "rfid.prova", "nome": "Prova Rfid"}).get_data(as_text=True)
pw = re.search(r'<code style="font-size:16px">([^<]+)</code>', html).group(1)
a = entra("rfid.prova", pw)
r = a.post("/password", data={"csrf": csrf(a.get("/password").get_data(as_text=True)), "attuale": pw, "nuova": "rfidprova2026", "conferma": "rfidprova2026"})
for n in ("simulatore", "manuale", "slide"):
    ok(a.get(f"{V}/materiali/{n}").status_code == 200, f"{n}: allievo ok")
for n in ("correttore", "manuale-docente"):
    ok(a.get(f"{V}/materiali/{n}").status_code == 403, f"{n}: allievo vietato")
ok("Correttore" not in a.get(V).get_data(as_text=True), "l'allievo non vede il correttore nell'elenco")
# collegamento al database: salvataggio, invio, lettura docente
import json as J
ts = re.search(r'"csrf": "([^"]+)"', a.get(f"{V}/materiali/simulatore").get_data(as_text=True)).group(1)
ok("INT10_invia" in a.get(f"{V}/materiali/simulatore").get_data(as_text=True), "pulsante Invia al docente nel simulatore")
ok("Esporta JSON" not in a.get(f"{V}/materiali/simulatore").get_data(as_text=True), "niente più esportazione JSON")
lavoro = J.dumps({"module": "INT10", "step": 3, "log": ["x"]})
ok(a.post("/api/int10-rfid/stato", json={"stato": lavoro}).status_code == 403, "salvataggio senza token rifiutato")
r = a.post("/api/int10-rfid/stato", json={"stato": lavoro, "invia": True}, headers={"X-CSRF": ts})
ok(r.status_code == 200 and r.get_json()["inviato"], "invio al docente")
ok(a.post("/api/int10-rfid/stato", json={"stato": "non json"}, headers={"X-CSRF": ts}).status_code == 400, "stato non valido rifiutato")
ok('"step": 3' in a.get(f"{V}/materiali/simulatore").get_data(as_text=True).replace('\\"', '"'), "il lavoro salvato torna all'allievo")
ok(a.get(f"{V}/lavori.json").status_code == 403, "elenco lavori vietato all'allievo")
L = d.get(f"{V}/lavori.json").get_json()
ok(len(L) == 1 and L[0]["inviato"], "il docente vede il lavoro inviato")
ok(d.get(f"{V}/lavori/{L[0]['id']}.json").get_json()["step"] == 3, "il docente legge il lavoro dell'allievo")
ok("lavori" in d.get(f"{V}/materiali/correttore").get_data(as_text=True), "il correttore elenca i lavori online")
sim2 = a.get(f"{V}/materiali/simulatore").get_data(as_text=True)
ok("msa-bolla" in sim2 and "msa-glow" in sim2 and "Guida" in sim2, "guida a nuvoletta presente nel simulatore")
pan = d.get("/docente/rfid")
ok(pan.status_code == 200 and "Prova Rfid" in pan.get_data(as_text=True) and "Correggi" in pan.get_data(as_text=True), "pannello docente RFID elenca l'allievo")
ok(a.get("/docente/rfid").status_code == 403, "pannello RFID vietato all'allievo")
ok("/api/battito" in a.get(f"{V}/materiali/simulatore").get_data(as_text=True), "il simulatore conta il tempo di collegamento")
print("OK INT10" if not errori else f"{len(errori)} errori")
sys.exit(1 if errori else 0)
