"""Stage 6: only new learners with complete December and feasible stock."""
import json
import os
import unittest
from unittest.mock import patch

from tests._client import app
from tests.test_warehouse5_block7_exam import allieva, token
from tests.w5_giornata import dicembre
from app.db import (AvanzamentoGuida, Impostazione, StatoLavoro,
                    W5GennaioBase, db)
from app.blueprints.warehouse5.january_v2_activation import NEW, FLAG, version_key


def completed_december(uid):
    with app.app_context():
        row=AvanzamentoGuida.query.filter_by(
            utente_id=uid, esercizio="dicembre-magazzino", versione="erp-ft").first()
        steps={str(i):{"stato":"auto","titolo":f"passo {i}"} for i in range(40)}
        if row is None:
            db.session.add(AvanzamentoGuida(utente_id=uid,esercizio="dicembre-magazzino",
                 versione="erp-ft",posizione=39,posizione_massima=39,totale=40,passi=steps))
        else:
            row.posizione=39;row.posizione_massima=39;row.totale=40;row.passi=steps
        db.session.commit()


class ActivationTest(unittest.TestCase):
    def test_flag_disabled_does_not_assign(self):
        uid,c=allieva("w5-block8-flag-off")
        completed_december(uid)
        with patch.dict(os.environ,{FLAG:"0"}):
            resp=c.post("/api/warehouse5/january-v2/activate",headers={"X-CSRF":token(c)})
        self.assertEqual(resp.status_code,409)
        with app.app_context():
            self.assertIsNone(db.session.get(Impostazione,version_key(uid)))
            self.assertIsNone(db.session.get(W5GennaioBase,uid))

    def test_complete_december_attaches_same_erp_and_sticky_base(self):
        uid,c=allieva("w5-block8-new-student")
        completed_december(uid)
        with app.app_context():
            before=StatoLavoro.query.filter_by(utente_id=uid,versione="erp-ft").first().dati
        with patch.dict(os.environ,{FLAG:"1"}):
            resp=c.post("/api/warehouse5/january-v2/activate",headers={"X-CSRF":token(c)})
            self.assertEqual(resp.status_code,200,resp.get_data(as_text=True))
            self.assertEqual(resp.json["assigned"],NEW)
            again=c.post("/api/warehouse5/january-v2/activate",headers={"X-CSRF":token(c)})
            self.assertEqual(again.status_code,200)
            self.assertTrue(again.json["already_assigned"])
        with app.app_context():
            state=StatoLavoro.query.filter_by(utente_id=uid,versione="erp-ft").first()
            self.assertEqual(state.dati,before)
            foto=db.session.get(W5GennaioBase,uid)
            self.assertEqual(foto.base,before)
            self.assertEqual(json.loads(db.session.get(Impostazione,version_key(uid)).valore)["version"],NEW)
        # Entitlement is now the immutable DB assignment, not a browser cookie.
        self.assertEqual(c.get("/vuoto/s4/dati/?esercizio_guida=magazziniere-5-v2").status_code,200)
        result=c.get("/api/warehouse5/january-v2/stato")
        self.assertEqual(result.status_code,200)
        self.assertEqual(result.json["totale"],44)
        self.assertTrue(result.json["bridge_verificato"])

    def test_guida_riceve_il_profilo_personale(self):
        uid,c=allieva("w5-fase1-profilo")
        completed_december(uid)
        with app.app_context():   # quest'allieva ha chiuso Dicembre con 600 kg di ferro
            st=StatoLavoro.query.filter_by(utente_id=uid,versione="erp-ft").first()
            d=json.loads(st.dati)
            next(q for q in d["wm"]["quant"] if q.get("lotto")=="COL-1206" and q["mat"]=="FERRO")["qta"]=360
            d["giacenze"]["FERRO"]=600
            st.dati=json.dumps(d); db.session.commit()
        with patch.dict(os.environ,{FLAG:"1"}):
            self.assertEqual(c.post("/api/warehouse5/january-v2/activate",headers={"X-CSRF":token(c)}).status_code,200)
        html=c.get("/vuoto/s4/dati/?esercizio_guida=magazziniere-5-v2").get_data(as_text=True)
        self.assertIn("MSA_W5V2_PROFILO",html)
        self.assertIn('"ferro": 600',html.replace('"ferro":600','"ferro": 600'))
        self.assertLess(html.index("MSA_W5V2_PROFILO"),html.index("magazziniere-5-v2-gennaio.js"))

    def test_attivazione_negata_con_il_motivo(self):
        uid,c=allieva("w5-fase1-negata")
        completed_december(uid)
        with app.app_context():   # due TR-STD rimaste a magazzino a fine Dicembre
            st=StatoLavoro.query.filter_by(utente_id=uid,versione="erp-ft").first()
            d=json.loads(st.dati); d["giacenze"]["TR-STD"]=2
            st.dati=json.dumps(d); db.session.commit()
        with patch.dict(os.environ,{FLAG:"1"}):
            r=c.post("/api/warehouse5/january-v2/activate",headers={"X-CSRF":token(c)})
        self.assertEqual(r.status_code,409)
        self.assertIn("restano 2 TR-STD",r.json["error"])
        self.assertTrue(r.json["requisiti"])
        with app.app_context():
            self.assertIsNone(db.session.get(W5GennaioBase,uid))

    def test_started_legacy_never_moves(self):
        uid,c=allieva("w5-block8-v1")
        completed_december(uid)
        with app.app_context():
            db.session.add(AvanzamentoGuida(utente_id=uid,esercizio="magazziniere-5",
                versione="erp-ft",posizione=0,posizione_massima=0,totale=82,passi={}))
            db.session.commit()
        with patch.dict(os.environ,{FLAG:"1"}):
            resp=c.post("/api/warehouse5/january-v2/activate",headers={"X-CSRF":token(c)})
            self.assertEqual(resp.status_code,409)
        with app.app_context():
            self.assertIsNone(db.session.get(W5GennaioBase,uid))

    def test_progress_api_cannot_forge_new_step_by_omitting_id(self):
        uid,c=allieva("w5-block8-progress-guard")
        completed_december(uid)
        with patch.dict(os.environ,{FLAG:"1"}):
            self.assertEqual(c.post("/api/warehouse5/january-v2/activate",
                 headers={"X-CSRF":token(c)}).status_code,200)
        # 44 operational titles come from the server; deliberately omitting
        # every ID must be rejected even if a browser claims 'auto'.
        from app.blueprints.warehouse5.january_v2_validators import PASSI
        items=[{"id":"","titolo":p.titolo,"gruppo":p.fase,"stato":"auto"} for p in PASSI]
        items += [{"id":"legacy-"+str(i),"titolo":"Legacy "+str(i),"gruppo":"test","stato":""}
                  for i in range(82)]
        r=c.post("/api/guida/progresso/magazziniere-5-v2",
                 json={"versione":"erp-ft","posizione":0,"totale":126,"passi":items},
                 headers={"X-CSRF":token(c)})
        self.assertEqual(r.status_code,400, r.get_data(as_text=True))


if __name__=="__main__":
    unittest.main(verbosity=2)
