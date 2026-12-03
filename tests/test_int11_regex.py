"""Blocco REGEX INT11: laboratorio con accesso, solo online, salvataggio/invio, pannello docente, Firenze semplice e Pistoia completo.
Uso: python tests/test_int11_regex.py"""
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

V = "/vuoto/int11-regex"
an = app.test_client()
ok(an.get(f"{V}/materiali/simulatore").status_code == 302 and "/accesso" in an.get(f"{V}/materiali/simulatore").headers["Location"], "laboratorio senza accesso → login")
ok(an.post("/api/int11-regex/stato", json={"stato": "{}"}).status_code in (302, 401, 403), "API stato anonima rifiutata")

d = docente()
pagina = d.get(V + "?percorso=firenze").get_data(as_text=True)
ok("6 lezioni" in pagina and "percorso=firenze" in pagina, "pagina Firenze: versione semplice")
ok("8 lezioni" in d.get(V + "?percorso=pistoia").get_data(as_text=True), "pagina Pistoia: versione completa")
sim = d.get(f"{V}/materiali/simulatore").get_data(as_text=True)
ok("SOLO ONLINE" in sim and "file:" in sim, "il laboratorio ha il blocco file://")
ok('"docente": true' in sim and "msa-bolla" in sim and "msa-glow" in sim, "docente: soluzioni attive e guida a nuvoletta presente")
for m in ("Soluzione (solo docente)", "Che cos\\'è una REGEX", "Invia al docente"):
    ok(m in sim, f"laboratorio contiene: {m}")
for lez in ("La cassetta documenti", "Elabora la cassetta", "Leggere i campi", "I controlli", "Quando la REGEX non basta", "Prova finale"):
    ok(lez in sim, f"lezione presente: {lez}")

t = csrf(d.get("/docente/allievi/nuovo").get_data(as_text=True))
html = d.post("/docente/allievi/nuovo", data={"csrf": t, "username": "regex.prova", "nome": "Prova Regex"}).get_data(as_text=True)
pw = re.search(r'<code style="font-size:16px">([^<]+)</code>', html).group(1)
a = entra("regex.prova", pw)
a.post("/password", data={"csrf": csrf(a.get("/password").get_data(as_text=True)), "attuale": pw, "nuova": "regexprova2026", "conferma": "regexprova2026"})
sa = a.get(f"{V}/materiali/simulatore?percorso=firenze").get_data(as_text=True)
ok('"docente": false' in sa, "allievo: nessuna soluzione")
ok('"percorso": "firenze"' in sa, "percorso Firenze passato al laboratorio")
ts = re.search(r'"csrf": "([^"]+)"', sa).group(1)
lavoro = J.dumps({"module": "INT11", "step": 2, "n_ok": 3, "n_tot": 7, "err": 4, "lez": [True, False], "ex": {"e1": {"ok": True, "n": 1, "rx": "DDT (\\d+)"}}})
ok(a.post("/api/int11-regex/stato", json={"stato": lavoro}).status_code == 403, "salvataggio senza token rifiutato")
r = a.post("/api/int11-regex/stato", json={"stato": lavoro, "invia": True}, headers={"X-CSRF": ts})
ok(r.status_code == 200 and r.get_json()["inviato"], "invio al docente")
ok(a.post("/api/int11-regex/stato", json={"stato": "non json"}, headers={"X-CSRF": ts}).status_code == 400, "stato non valido rifiutato")
ok('"n_ok": 3' in a.get(f"{V}/materiali/simulatore").get_data(as_text=True).replace('\\"', '"'), "il lavoro salvato torna all'allievo")
ok("/api/battito" in a.get(f"{V}/materiali/simulatore").get_data(as_text=True), "il laboratorio conta il tempo di collegamento")
pan = d.get("/docente/regex")
ok(pan.status_code == 200 and "Prova Regex" in pan.get_data(as_text=True) and "3/7" in pan.get_data(as_text=True), "pannello docente REGEX elenca l'allievo con 3/7")
ok("DDT (\\d+)" in pan.get_data(as_text=True).replace("&#34;", '"').replace("\\\\", "\\") or "DDT (" in pan.get_data(as_text=True), "il pannello mostra la regola scritta")
ok(a.get("/docente/regex").status_code == 403, "pannello REGEX vietato all'allievo")
ok("INT11" in d.get("/vuoto/lezioni-magazzino/firenze").get_data(as_text=True) or "int11-regex" in d.get("/vuoto/lezioni-magazzino/firenze").get_data(as_text=True), "link REGEX nelle lezioni di Firenze") if d.get("/vuoto/lezioni-magazzino/firenze").status_code == 200 else None
print("OK INT11" if not errori else f"{len(errori)} errori")
sys.exit(1 if errori else 0)
