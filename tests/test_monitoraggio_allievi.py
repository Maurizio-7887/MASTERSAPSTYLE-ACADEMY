"""📍 Monitoraggio allievi: stato, programma in uso, abbinamento degli account, filtri, CSV; il Check apre il programma in uso."""
import json
import os
import re
import sys
import threading
from datetime import timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tests._client import app, csrf, docente, entra
from app.db import AvanzamentoGuida, Impostazione, Sessione, Utente, adesso, db
from app.blueprints.monitoraggio_corsi import fonti
from app.blueprints.monitoraggio_corsi.servizi import leggi_pagina

K = "chiave-di-prova-monitoraggio-1"
ORA = adesso()
iso = lambda **k: (ORA - timedelta(**k)).isoformat(timespec="seconds")
fasi = [{"titolo": f"Fase {i}", "gruppo": "Lezione 1", "stato": "auto" if i < 3 else ""} for i in range(10)]
pay = [{"chiave": "7", "nome": "Bianchi Bea", "username": "bea.b", "email": "", "classe": "Firenze", "attivo": True, "ultima_attivita": iso(minutes=1), "secondi": 3600,
        "percorsi": [{"codice": "paga", "titolo": "Ciclo paghe", "posizione": 3, "totale": 10, "fatti": 3, "passo": "Fase 3", "fasi": fasi}],
        "azioni": [{"quando": iso(minutes=1), "testo": "Ha salvato in /cedolini"}], "apri": "/docente/allievo/7"},
       {"chiave": "8", "nome": "=Solo Payroll", "username": "solo", "email": "", "classe": "", "attivo": True, "ultima_attivita": None, "secondi": 0, "percorsi": [], "apri": "/x"}]
exe = [{"chiave": "3", "nome": "Ada Rossi", "username": "", "email": "ADA@prova.it", "classe": "", "attivo": True, "ultima_attivita": iso(days=2), "secondi": 60,
        "percorsi": [{"codice": "executive", "titolo": "Executive", "posizione": 1, "totale": 15, "fatti": 1, "percento": 12, "passo": "Comunicazione"}], "apri": "/admin/utente/3"}]
scm = [{"chiave": "5", "nome": "Nino Blu", "username": "", "email": "nino@scm.it", "classe": "", "attivo": True, "ultima_attivita": iso(days=1), "secondi": 120,
        "percorsi": [{"codice": "ciclo-acquisti", "titolo": "Ciclo acquisti", "posizione": 4, "totale": 10, "fatti": 4, "percento": 40, "passo": "Trasporto internazionale"}], "apri": "/admin/studente/5"}]
viste, giu = [], set()


class Finto(BaseHTTPRequestHandler):
    def do_GET(self):
        prog = self.path.split("/")[1]
        viste.append(self.path)
        ok = self.headers.get("X-Api-Key") == K
        righe = {"p": pay, "e": exe, "s": scm}.get(prog, [])
        uno = re.search(r"allievo=(\w+)", self.path)
        if uno:
            righe = [a for a in righe if a["chiave"] == uno.group(1)]
        self.send_response(500 if prog in giu else 200 if ok else 403)
        self.end_headers()
        self.wfile.write(json.dumps({"allievi": righe}).encode())

    def log_message(self, *a):
        pass


srv = HTTPServer(("127.0.0.1", 0), Finto)
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{srv.server_port}"
os.environ.update(MONITOR_API_KEY=K, PAYROLL_URL=base + "/p", EXECUTIVE_URL=base + "/e", HOSPITALITY_URL="http://127.0.0.1:9", SUPPLYCHAIN_URL=base + "/s")

with app.app_context():
    def nuovo(user, nome, email="", **k):
        u = Utente(username=user, nome=nome, email=email, ruolo="allievo", deve_cambiare_password=False, **k)
        u.imposta_password("password-test-locale")
        db.session.add(u)
        db.session.commit()
        return u.id
    ada, bea, ciro, dora = (nuovo("ada", "Ada Rossi", "ada@prova.it"), nuovo("bea", "Bea Bianchi"), nuovo("ciro", "Ciro Verdi", ultimo_accesso=ORA - timedelta(days=9)), nuovo("dora", "Dora Neri"))
    passi = {str(i): {"titolo": f"Passo vero {i + 1}", "gruppo": "Capitolo A", "stato": "auto"} for i in range(4)}
    passi["4"] = {"titolo": "Registra la fattura", "gruppo": "Capitolo B", "stato": ""}
    db.session.add(AvanzamentoGuida(utente_id=ada, esercizio="s4-integrato", versione="erp-ft", posizione=4, posizione_massima=4, totale=8, passi=passi, aggiornato=ORA - timedelta(hours=3)))
    db.session.add(AvanzamentoGuida(utente_id=ada, esercizio="casi-magazzino", versione="lab-mag", posizione=1, posizione_massima=1, totale=5, passi={}, aggiornato=ORA - timedelta(hours=1)))
    db.session.add(Sessione(utente_id=ada, inizio=ORA - timedelta(hours=1), ultimo=ORA, secondi_attivi=600, ultima_pagina="/vuoto/s4/acquisti/ordini"))
    db.session.add(AvanzamentoGuida(utente_id=ciro, esercizio="dicembre-magazzino", versione="erp-ft", posizione=1, posizione_massima=1, totale=2, passi={}, aggiornato=ORA - timedelta(days=9)))
    db.session.add(Impostazione(chiave=f"corsi-aula-{dora}", valore="ragioneria,magazzino-unico"))
    db.session.commit()

for p, atteso in {"/vuoto/s4/acquisti/ordini": ("erp", None), "/ragioneria-quiz/prova/3": ("quiz", None), "/ragioneria-internazionale/": ("ifrs", None),
                  "/vuoto/casi-magazzino/": ("erp", "casi-magazzino"), "int10-rfid": ("rfid", None), "int10-varco": ("varco", None), "/": (None, None),
                  "/vuoto/int10-rfid/varco": ("varco", None), "virgilio:corso": ("erp", "magazzino"), "/area": (None, None)}.items():
    assert leggi_pagina(p) == atteso, (p, leggi_pagina(p))

c = docente()
testo = lambda r: r.get_data(as_text=True)
h = testo(c.get("/docente/monitoraggio/"))
corpo = h[h.index('id="mo-corpo"'):]
riga = lambda nome, t=corpo: next(x for x in t.split("<tr") if f"<b>{nome}</b>" in x)
assert "Al lavoro adesso" in riga("Ada Rossi") and "Fase 5 di 8" in riga("Ada Rossi") and "Registra la fattura" in riga("Ada Rossi")   # la pagina aperta vince sulla guida più recente
assert "Executive: 12%" in riga("Ada Rossi")                 # stessa email, senza badare alle maiuscole
assert "Fermo da più di 7 giorni" in riga("Ciro Verdi") and "Mai entrato" in riga("Dora Neri") and "mai aperto" in riga("Dora Neri")
assert "Al lavoro adesso" in riga("Bianchi Bea")             # solo il nome è uguale: resta separata finché il docente non conferma
assert "Master Hospitality: non risponde" in h and "allievo del portale: 3." in h

r = c.get(f"/docente/allievo/{ada}/check")                   # Check = programma in uso
assert r.status_code == 200 and '"esercizio": "s4-integrato"' in testo(r) and "Adesso sta usando" in testo(r)
assert '"esercizio": "casi-magazzino"' in testo(c.get(f"/docente/allievo/{ada}/check?esercizio=casi-magazzino"))
assert "non ha ancora aperto nessun esercizio" in testo(c.get(f"/docente/allievo/{dora}/check"))

g = c.get("/docente/monitoraggio/collegamenti")
assert "Stesso nome: Bea Bianchi" in testo(g)
assert c.post("/docente/monitoraggio/collegamenti", data={"programma": "payroll", "chiave": "7", "utente": str(bea)}).status_code == 400   # serve il token
assert c.post("/docente/monitoraggio/collegamenti", data={"csrf": csrf(testo(g)), "programma": "payroll", "chiave": "7", "utente": str(bea)}).status_code == 302
h = testo(c.get("/docente/monitoraggio/?programma=payroll"))
assert "Master Payroll" in riga("Bea Bianchi", h) and "<b>Bianchi Bea</b>" not in h and "<b>Ciro Verdi</b>" not in h
r = c.get(f"/docente/allievo/{bea}/check")
assert r.status_code == 302 and r.headers["Location"].endswith("/docente/monitoraggio/programma/payroll/7")
h = testo(c.get(r.headers["Location"]))
assert "Adesso sta usando" in h and "Apri Master Payroll" in h and "Ha salvato in /cedolini" in h and "Fase 3 — è qui" in h and base + "/p/docente/allievo/7" in h
h = testo(c.get(f"/docente/monitoraggio/allievo/{bea}"))
assert "fatte 3 fasi su 10, ne mancano 7" in h and "Fase 9" in h
h = testo(c.get(f"/docente/monitoraggio/allievo/{ada}"))
assert "Capitolo B" in h and "5. Registra la fattura — è qui" in h

with app.app_context():                                      # quiz aperto adesso: il Check va alla pagina docente del quiz
    s = Sessione.query.filter_by(utente_id=ada).one()
    s.ultima_pagina, s.ultimo = "/ragioneria-quiz/", adesso()
    db.session.commit()
r = c.get(f"/docente/allievo/{ada}/check")
assert r.status_code == 302 and f"/ragioneria-quiz/docente/allievo/{ada}" in r.headers["Location"], r.headers
assert "adesso sta usando: Quiz di ragioneria" in testo(c.get(r.headers["Location"]))
assert c.get(f"/ragioneria-internazionale/docente/allievo/{ada}").status_code == 200

nomi = lambda url: re.findall(r"<td><a href=\"[^\"]+\"><b>([^<]+)</b>", testo(c.get(url)))
assert nomi("/docente/monitoraggio/?stato=fermo") == ["Ciro Verdi"] and nomi("/docente/monitoraggio/?q=dora") == ["Dora Neri"]
assert nomi("/docente/monitoraggio/?corso=ragioneria") == ["Dora Neri"] and nomi("/docente/monitoraggio/?classe=Firenze") == ["Bea Bianchi"]
csv = testo(c.get("/docente/monitoraggio/?formato=csv"))
assert "Bea Bianchi;bea;" in csv and "'=Solo Payroll" in csv and "\n=Solo" not in csv

h = testo(c.get("/docente/monitoraggio/?programma=supplychain"))        # Supply Chain: chi non ha un account qui compare lo stesso
assert "Nino Blu" in h and "Trasporto internazionale" in riga("Nino Blu", h) and "<b>Ada Rossi</b>" not in h
h = testo(c.get("/docente/monitoraggio/programma/supplychain/5"))
assert "Apri Supply Chain" in h and base + "/s/admin/studente/5" in h

giu.add("p")                                                 # programma fermo: restano gli ultimi dati, con l'avviso
for d in fonti._dati.values():
    d["t"] = 0
h = testo(c.get("/docente/monitoraggio/"))
assert "Mostro i dati ricevuti il" in h and "Master Payroll" in riga("Bea Bianchi", h)
del os.environ["MONITOR_API_KEY"]
fonti.svuota()
assert "manca la chiave MONITOR_API_KEY" in testo(c.get("/docente/monitoraggio/"))

a = entra("ada", "password-test-locale")
for p in ("/docente/monitoraggio/", f"/docente/monitoraggio/allievo/{bea}", "/docente/monitoraggio/programma/payroll/7", "/docente/monitoraggio/collegamenti"):
    assert a.get(p).status_code in (302, 403), p
assert all(K not in v for v in viste)                        # la chiave non passa mai nell'indirizzo
print("OK monitoraggio allievi: stati, programma in uso, abbinamenti, filtri, CSV, programmi fermi, solo docente")
