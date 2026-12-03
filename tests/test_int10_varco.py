"""Varco RFID operativo (INT10): accesso, solo online, salvataggio/invio, pannello docente, Firenze semplice e Pistoia completo.
Uso: python tests/test_int10_varco.py"""
import json as J
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tests._client import app, csrf, docente, entra  # noqa: E402

errori = []
def ok(c, m):
    if not c:
        errori.append(m); print("✗", m)

V = "/vuoto/int10-rfid/varco"
an = app.test_client()
r = an.get(V)
ok(r.status_code == 302 and "/accesso" in r.headers["Location"], "varco senza accesso → login")
ok(an.post("/api/int10-varco/stato", json={"stato": "{}"}).status_code in (302, 401, 403), "API anonima rifiutata")
d = docente()
sim = d.get(V + "?percorso=pistoia").get_data(as_text=True)
ok("SOLO ONLINE" in sim and "file:" in sim, "il varco ha il blocco file://")
for m in ("Taratura del varco", "Arrivo DDT 1203", "Inventario con lettore portatile", "Prova finale", "Soluzione (solo docente)", "msa-bolla", "msa-glow", "F4 CONFERMA", "F1 CONTA", "SSCC (Serial Shipping Container Code)", "MIGO", "LX02", "Q.RILEVATA"):
    ok(m in sim, f"varco contiene: {m}")
fir = d.get(V + "?percorso=firenze").get_data(as_text=True)
ok('"percorso": "firenze"' in fir, "percorso Firenze passato al varco")
ok("Apri il varco operativo" in d.get("/vuoto/int10-rfid?percorso=firenze").get_data(as_text=True), "pagina RFID: pulsante del varco operativo")

t = csrf(d.get("/docente/allievi/nuovo").get_data(as_text=True))
html = d.post("/docente/allievi/nuovo", data={"csrf": t, "username": "varco.prova", "nome": "Prova Varco"}).get_data(as_text=True)
pw = re.search(r'<code style="font-size:16px">([^<]+)</code>', html).group(1)
a = entra("varco.prova", pw)
a.post("/password", data={"csrf": csrf(a.get("/password").get_data(as_text=True)), "attuale": pw, "nuova": "varcoprova2026", "conferma": "varcoprova2026"})
sa = a.get(V).get_data(as_text=True)
ok('"docente": false' in sa, "allievo: nessuna soluzione")
ts = re.search(r'"csrf": "([^"]+)"', sa).group(1)
lavoro = J.dumps({"module": "INT10V", "n_fatti": 3, "n_tot": 8, "err": 2, "warn": 1, "lez": [True, True, True, False], "mov": [{"t": "101"}], "ev": ["OK taratura ok", "ANOMALIA uscita non quadra"]})
ok(a.post("/api/int10-varco/stato", json={"stato": lavoro}).status_code == 403, "salvataggio senza token rifiutato")
r = a.post("/api/int10-varco/stato", json={"stato": lavoro, "invia": True}, headers={"X-CSRF": ts})
ok(r.status_code == 200 and r.get_json()["inviato"], "invio al docente")
ok(a.post("/api/int10-varco/stato", json={"stato": "non json"}, headers={"X-CSRF": ts}).status_code == 400, "stato non valido rifiutato")
ok('"n_fatti": 3' in a.get(V).get_data(as_text=True).replace('\\"', '"'), "il lavoro salvato torna all'allievo")
ok("/api/battito" in sa, "il varco conta il tempo di collegamento")
pan = d.get("/docente/varco").get_data(as_text=True)
ok("Prova Varco" in pan and "3/8" in pan and "uscita non quadra" in pan, "pannello docente varco: allievo, passi e registro")
ok(a.get("/docente/varco").status_code == 403, "pannello varco vietato all'allievo")
print("OK VARCO" if not errori else f"{len(errori)} errori")
sys.exit(1 if errori else 0)
