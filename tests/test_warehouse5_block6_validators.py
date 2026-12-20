"""Blocco 6: controlli server dei 44 passi e continuità Dicembre → Gennaio sui dati reali."""
import copy
import json
import unittest
from pathlib import Path

from app.blueprints.warehouse5.continuity_audit import piano_continuita, saldi_iniziali_gennaio, profilo_gennaio, requisiti_gennaio
from app.blueprints.warehouse5 import january_v2_config as cfg
from app.blueprints.warehouse5.january_v2_validators import PASSI, passo, stato_gennaio, valuta_passo
from tests.w5_giornata import dicembre, giornata_completa

MANIFEST = Path(__file__).resolve().parent.parent / "app/blueprints/warehouse5/january_v2_44_steps_manifest.json"


class ContinuitaTest(unittest.TestCase):
    def test_saldi_letti_dai_dati_reali(self):
        b = saldi_iniziali_gennaio(dicembre())
        self.assertEqual(b["giacenze"]["FERRO"], 728)
        self.assertEqual([l["lotto"] for l in b["lotti_ferro"]], ["COL-1204", "COL-1206"])

    def test_gennaio_fattibile_e_lotti_vecchi_per_primi(self):
        s = dicembre()
        prima = copy.deepcopy(s)
        p = piano_continuita(s)
        self.assertEqual(s, prima, "il piano non deve modificare lo stato")
        self.assertTrue(p["fattibile"], p["scoperti"])
        self.assertFalse(p["safe_to_switch"])
        self.assertEqual(p["ferro_finale_kg"], 388)  # prima della conta di fine mese (−12 kg)
        self.assertEqual([x["lotto"] for x in p["consumo_lotti"]], ["COL-1204", "COL-1206", "COL-0107"])
        beta = next(x for x in p["passi"] if "BETA" in x["passo"])
        self.assertEqual(beta["da_semilavorati"], 0)  # i kit non entrano nella distinta TR-STD

    def test_segnala_il_passo_scoperto(self):
        s = dicembre()
        s["giacenze"]["FERRO"] = 0
        for q in s["wm"]["quant"]:
            if q["mat"] == "FERRO":
                q["qta"] = 0
        p = piano_continuita(s)
        self.assertFalse(p["fattibile"])
        self.assertEqual(p["scoperti"][0]["ordine"], "GAMMA-GEN")  # 2900 - 1600 - 1000 = 300 < 640

    def test_numeri_solo_in_configurazione(self):
        self.assertEqual(sum(o["qta"] for o in cfg.ORDINI_CLIENTI), 380)
        self.assertEqual(set(cfg.FASI_VIRGILIO), {p.fase for p in PASSI})


class ProfiloPersonaleTest(unittest.TestCase):
    """Fase 1: i numeri della guida vengono dai saldi della singola allieva."""
    def test_profilo_della_fixture(self):
        p = profilo_gennaio(dicembre())
        self.assertEqual((p["ferro"], p["dopoReso"], p["dopoProd"], p["conta"], p["proposta"]), (728, 3628, 388, 224, 2776))
        self.assertEqual((p["dopoTerzista"], p["kitDep"]), (236, 8))
        self.assertEqual([l["lotto"] for l in p["lotti"]], ["COL-1204", "COL-1206"])
        self.assertEqual((p["kitW100"], p["kitD200"], p["ubicKit"], p["ubic"]), (9, 10, "03-05-2", "F-02"))
        self.assertEqual(requisiti_gennaio(dicembre()), [])

    def test_profilo_con_meno_ferro(self):
        s = dicembre()
        next(q for q in s["wm"]["quant"] if q.get("lotto") == "COL-1206")["qta"] = 360
        s["giacenze"]["FERRO"] = 600
        p = profilo_gennaio(s)
        self.assertEqual((p["ferro"], p["dopoProd"], p["conta"], p["proposta"]), (600, 260, 96, 2904))
        self.assertEqual(requisiti_gennaio(s), [])

    def _motivi(self, cambia):
        s = dicembre()
        cambia(s)
        return " | ".join(requisiti_gennaio(s))

    def test_attivazione_negata_con_il_motivo(self):
        def poco_ferro(s):
            for q in s["wm"]["quant"]:
                if q.get("mat") == "FERRO" and q.get("qta", 0) > 0:
                    q["qta"] = 100
            s["giacenze"]["FERRO"] = 200
        self.assertIn("Ferro a fine Dicembre 200 kg", self._motivi(poco_ferro))
        self.assertIn("restano 5 TR-STD", self._motivi(lambda s: s["giacenze"].__setitem__("TR-STD", 5)))
        self.assertIn("compiti di magazzino ancora aperti", self._motivi(lambda s: s["wm"]["compiti"].append({"numero": "X", "stato": "aperto", "tipo": "PICK"})))
        self.assertIn("non quadrano", self._motivi(lambda s: s["giacenze"].__setitem__("FERRO", 700)))
        self.assertIn("Q-ZONE", self._motivi(lambda s: s["wm"]["quant"].append({"ubic": "Q-ZONE", "mat": "FERRO", "qta": 5})))
        p = piano_continuita(dict(dicembre(), giacenze=dict(dicembre()["giacenze"], **{"TR-ALTA": 3})))
        self.assertFalse(p["fattibile"])
        self.assertTrue(p["requisiti"])


class ValidatoriTest(unittest.TestCase):
    def test_44_passi_con_id_guida_e_manifest(self):
        self.assertEqual(len(PASSI), 44)
        ids = [s["id"] for s in json.loads(MANIFEST.read_text())["steps"]]
        # Fase 2: PASSI è in ordine di calendario, il manifest nell'ordine storico delle aree
        self.assertEqual(sorted(p.id_manifest for p in PASSI), sorted(ids))
        for i in ids:
            self.assertIsNotNone(passo(i))
            self.assertIsNotNone(passo(i.replace("w5-", "w5v2-").replace("-", "", 2).replace("w5v2", "w5v2-")))

    def test_aiuti_formativi_senza_codice(self):
        for p in PASSI:
            a = p.aiuti()
            self.assertEqual(len(a), 3)
            self.assertTrue(a[2].startswith("Soluzione:"))
            self.assertNotIn("S[", "".join(a), p.id)
            self.assertNotIn("['", "".join(a), p.id)

    def test_dicembre_da_solo_non_supera_nulla(self):
        s = dicembre()
        self.assertEqual(stato_gennaio(s, s)["superati"], 0)

    def test_prova_gia_presente_prima_non_vale(self):
        g = giornata_completa()
        self.assertFalse(valuta_passo("w5v2-ret04", g, g).superato)
        self.assertTrue(valuta_passo("w5v2-ret04", dicembre(), g).superato)

    def test_122_con_quantita_sbagliata_non_passa(self):
        g = giornata_completa()
        next(m for m in g["movimenti"] if m["tipo"] == "122")["qta"] = -90
        e = valuta_passo("w5-ret-04", dicembre(), g, tentativo=3)
        self.assertFalse(e.superato)
        self.assertTrue(e.aiuto.startswith("Soluzione:"))
        self.assertIn("stesso lotto", e.aiuto)

    def test_122_doppio_non_passa(self):
        g = giornata_completa()
        g["movimenti"].append(dict(next(m for m in g["movimenti"] if m["tipo"] == "122")))
        self.assertFalse(valuta_passo("w5v2-ret04", dicembre(), g).superato)

    def test_cosa_e_successo_mostra_le_giacenze(self):
        e = valuta_passo("w5v2-ret04", dicembre(), giornata_completa())
        self.assertEqual(e.cosa_e_successo["giacenze"][0]["materiale"], "FERRO")
        self.assertEqual(e.cosa_e_successo["giacenze"][0]["differenza"], 2400)

    def test_passo_sconosciuto_non_penalizza(self):
        e = valuta_passo("w5v2-zzz", {}, {})
        self.assertTrue(e.errore_tecnico)
        self.assertFalse(e.superato)

    def test_giornata_completa_supera_i_passi_attesi(self):
        st = stato_gennaio(dicembre(), giornata_completa())
        fatti = {r["id"] for r in st["passi"] if r["superato"]}
        for pid in ["w5v2-safe01", "w5v2-safe02", "w5v2-safe04", "w5v2-safe05", "w5v2-safe06",
                    "w5v2-qm02", "w5v2-qm03", "w5v2-qm04", "w5v2-qm05", "w5v2-ret01", "w5v2-ret02",
                    "w5v2-ret03", "w5v2-ret04", "w5v2-fefo01", "w5v2-fefo02", "w5v2-fefo03", "w5v2-fefo04", "w5v2-cross01",
                    "w5v2-cross02", "w5v2-cross03", "w5v2-rep02", "w5v2-rep03", "w5v2-cyc01",
                    "w5v2-cyc02", "w5v2-cyc03", "w5v2-pod01", "w5v2-pod02", "w5v2-pod03", "w5v2-pod04",
                    "w5v2-pod05", "w5v2-epal01", "w5v2-epal03", "w5v2-int01"]:
            self.assertIn(pid, fatti, pid)


class GiocatoSuiMotoriVeriTest(unittest.TestCase):
    """Gennaio V2 giocato dalle pagine vere (node) sullo stato reale di Dicembre:
    i controlli del server devono riconoscere qualità e reso 122 fatti davvero."""
    def test_tutti_i_44_passi_riconosciuti_dal_server_su_tre_finali_di_dicembre(self):
        # Fase 2: tutto il mese (sicurezza, qualità, conto lavoro, reintegro, TMS, EPAL, inventario a rotazione,
        # cross-docking, CMR/ADR, richiamo) è giocato sui motori veri: il server deve riconoscere ogni passo.
        import os, subprocess, tempfile
        for variante, ferro_finale in (("fixture", 224), ("ferro600", 96), ("kit18", 224)):
            with self.subTest(variante=variante):
                out = os.path.join(tempfile.mkdtemp(), "g2.json")
                r = subprocess.run(["node", "tests/esercizio-gennaio-v2.js"], cwd=Path(__file__).resolve().parent.parent,
                                   env=dict(os.environ, MSA_GENNAIO_V2_FINALE=out, MSA_DICEMBRE_VARIANTE=variante),
                                   capture_output=True, text=True, timeout=900)
                self.assertEqual(r.returncode, 0, r.stdout[-2000:] + r.stderr[-2000:])
                d = json.loads(Path(out).read_text())
                quadro = stato_gennaio(d["prima"], d["dopo"])
                mancano = [x["id"] for x in quadro["passi"] if not x["superato"]]
                self.assertEqual(mancano, [], "passi non riconosciuti dal server")
                self.assertEqual(quadro["superati"], 44)
                self.assertEqual(d["dopo"]["giacenze"]["FERRO"], ferro_finale)

    def test_pannello_carica_il_gennaio_riscritto_prima_del_compositore(self):
        t = (Path(__file__).resolve().parent.parent / "app/blueprints/guida/templates/guida/_pannello.html").read_text()
        a, b, c = (t.index("esercizi/magazziniere-5-v2-gennaio.js"), t.index("esercizi/magazziniere-5-v2-operazioni.js"),
                   t.index("esercizi/magazziniere-5-v2.js"))
        self.assertTrue(t.index("esercizi/magazziniere-5.js") < a < b < c)


if __name__ == "__main__":
    unittest.main(verbosity=2)


class TitoliIdenticiAllaGuidaTest(unittest.TestCase):
    """Il server accetta il progresso solo se i titoli dei 44 passi coincidono carattere per carattere con la guida
    (anche l'apostrofo): con un titolo diverso il salvataggio della posizione veniva rifiutato per tutte le allieve."""

    def test_titoli_python_uguali_ai_titoli_js(self):
        import json, subprocess
        out = subprocess.check_output(["node", "-e", "require('./app/blueprints/guida/static/esercizi/magazziniere-5-v2-operazioni.js');"
                                       "console.log(JSON.stringify(globalThis.MSA_WAREHOUSE_JAN_V2.steps.map(s=>[s.id,s.titolo])))"],
                                      cwd=str(Path(__file__).resolve().parent.parent), text=True)
        js = dict(json.loads(out))
        self.assertEqual({p.id: p.titolo for p in PASSI}, js)
