"""Blocco 7: esame pratico misurato sullo stato ERP reale + rotte protette."""
import copy
import json
import os
import re
import unittest
from unittest.mock import patch

from tests._client import app, docente, entra
from app.db import StatoLavoro, Utente, W5EsamePratico, db
from app.blueprints.warehouse5.final_exam import PESI, valuta_esame
from tests.w5_giornata import dicembre, giornata_completa


class PunteggioTest(unittest.TestCase):
    def test_pesi_su_100(self):
        self.assertEqual(sum(PESI.values()), 100)

    def test_allieva_brava_supera(self):
        v = valuta_esame(dicembre(), giornata_completa(), aiuti_usati=1)
        self.assertTrue(v["superato"], v["giudizio"])
        self.assertGreaterEqual(v["totale"], 75)
        self.assertEqual(v["violazioni_sicurezza"], [])
        self.assertEqual(v["punteggi"]["Sicurezza e autorizzazioni"]["livello"], "Avanzato")

    def test_nessun_lavoro_zero_punti_tranne_autonomia(self):
        s = dicembre()
        v = valuta_esame(s, s)
        self.assertFalse(v["superato"])
        self.assertEqual(v["totale"], 7)
        self.assertTrue(v["essenziali_mancanti"])

    def test_merce_rifiutata_a_scaffale_boccia_anche_a_100(self):
        g = giornata_completa()
        g["wm"]["quant"].append({"id": "Q901", "ubic": "F-03", "mat": "FERRO", "qta": 50, "qm": "QM-1"})
        v = valuta_esame(dicembre(), g)
        self.assertFalse(v["superato"])
        self.assertTrue(v["violazioni_sicurezza"])
        self.assertIn("sicurezza", v["giudizio"])

    def test_lavoro_senza_dpi_boccia(self):
        g = giornata_completa()
        g["wm"]["sicurezza"]["checklist"] = [x for x in g["wm"]["sicurezza"]["checklist"] if x["tipo"] != "DPI"]
        v = valuta_esame(dicembre(), g)
        self.assertFalse(v["superato"])
        self.assertTrue(any("DPI" in x for x in v["violazioni_sicurezza"]))

    def test_approvatore_uguale_al_contatore_boccia(self):
        g = giornata_completa()
        g["wm"]["inventari"][-1]["w5Cycle"]["approved"] = {"da": "Anna"}
        self.assertFalse(valuta_esame(dicembre(), g)["superato"])

    def test_manca_essenziale_boccia(self):
        g = giornata_completa()
        g["resiFornitore"][0]["stato"] = "ddt"
        v = valuta_esame(dicembre(), g)
        self.assertFalse(v["superato"])
        self.assertIn("Registra movimento 122 e quadratura", v["essenziali_mancanti"])

    def test_troppi_aiuti_abbassano_autonomia(self):
        a = valuta_esame(dicembre(), giornata_completa(), aiuti_usati=0)
        b = valuta_esame(dicembre(), giornata_completa(), aiuti_usati=4, aiuti_soluzione=2)
        self.assertEqual(a["totale"] - b["totale"], 7)

    def test_spiegazioni_formative_per_ogni_errore(self):
        v = valuta_esame(dicembre(), dicembre())
        for d in v["dettaglio"]:
            if not d["ok"]:
                self.assertTrue(d["spiegazione"])


def allieva(username):
    with app.app_context():
        u = Utente.query.filter_by(username=username).first()
        if u is None:
            u = Utente(username=username, nome=username.title(), ruolo="allievo", deve_cambiare_password=False)
            u.imposta_password("password-di-prova")
            db.session.add(u)
            db.session.commit()
        uid = u.id
        st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
        if st is None:
            db.session.add(StatoLavoro(utente_id=uid, versione="erp-ft", dati=json.dumps(dicembre())))
            db.session.commit()
    return uid, entra(username, "password-di-prova")


def token(c):
    html = c.get("/vuoto/magazzino-5-0/esame").get_data(as_text=True)
    return re.search(r'var csrf="([^"]+)"', html).group(1)


class RotteTest(unittest.TestCase):
    def test_docente_vede_briefing_e_verbali(self):
        r = docente().get("/vuoto/magazzino-5-0/esame")
        self.assertEqual(r.status_code, 200)
        html = r.get_data(as_text=True)
        self.assertIn("Verbali delle allieve", html)
        self.assertIn("MASTER_WAREHOUSE_JAN_V2_ENABLE", html)

    def test_esame_chiuso_alle_allieve_finche_v2_disattivo(self):
        uid, c = allieva("esame-chiuso")
        with patch.dict(os.environ, {"MASTER_WAREHOUSE_JAN_V2_ENABLE": "0"}):
            r = c.post("/api/warehouse5/esame/inizia", headers={"X-CSRF": token(c)})
        self.assertEqual(r.status_code, 409)
        with app.app_context():
            self.assertIsNone(W5EsamePratico.query.filter_by(utente_id=uid).first())

    def test_esame_precedente_gia_iniziato_aiuto_consegna(self):
        uid, c = allieva("esame-completo")
        with patch.dict(os.environ, {"MASTER_WAREHOUSE_JAN_V2_ENABLE": "1"}):
            t = token(c)
            # Una riga già iniziata prima della Fase 4 conserva il formato originale.
            with app.app_context():
                db.session.add(W5EsamePratico(utente_id=uid, base=json.dumps(dicembre())))
                db.session.commit()
            self.assertEqual(c.post("/api/warehouse5/esame/inizia", headers={"X-CSRF": t}).status_code, 409)
            r = c.post("/api/warehouse5/esame/aiuto", headers={"X-CSRF": t}, json={"passo": "w5-ret-04", "livello": 1})
            self.assertEqual(r.status_code, 200)
            self.assertNotIn("S[", r.get_json()["aiuto"])
            with app.app_context():   # l'allieva lavora nel gestionale
                st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
                erp_prima = st.dati
                st.dati = json.dumps(giornata_completa())
                db.session.commit()
            v = docente().get(f"/api/warehouse5/esame/{uid}").get_json()
            self.assertTrue(v["superato"])
            r = c.post("/api/warehouse5/esame/consegna", headers={"X-CSRF": t})
            self.assertEqual(r.status_code, 200)
            ver = r.get_json()["verbale"]
            self.assertTrue(ver["superato"], ver["giudizio"])
            self.assertEqual(ver["aiuti_usati"], 1)
            self.assertEqual(c.post("/api/warehouse5/esame/consegna", headers={"X-CSRF": t}).status_code, 409)
        with app.app_context():
            st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
            self.assertEqual(json.loads(st.dati), giornata_completa(), "l'esame non deve scrivere sul gestionale")
            self.assertNotEqual(st.dati, erp_prima)

    def test_piano_e_verbale_solo_docente(self):
        uid, c = allieva("esame-curiosa")
        self.assertEqual(c.get(f"/api/warehouse5/january-v2/piano/{uid}").status_code, 403)
        self.assertEqual(c.get(f"/api/warehouse5/esame/{uid}").status_code, 403)
        p = docente().get(f"/api/warehouse5/january-v2/piano/{uid}").get_json()
        self.assertTrue(p["fattibile"])

    def test_senza_csrf_rifiutato(self):
        _, c = allieva("esame-csrf")
        with patch.dict(os.environ, {"MASTER_WAREHOUSE_JAN_V2_ENABLE": "1"}):
            self.assertEqual(c.post("/api/warehouse5/esame/inizia").status_code, 403)


if __name__ == "__main__":
    unittest.main(verbosity=2)
