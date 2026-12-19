"""Warehouse 5.0 Decision Lab: pure engine + protected Flask routes regression tests."""
import json
import unittest

from app.blueprints.warehouse5.decision_lab_engine import (
    SCENARIOS, INDEX, VERSION, create_state, answer, status, final_report
)

class EngineTest(unittest.TestCase):
    def test_all_22_missions_have_72_steps(self):
        self.assertEqual(len(SCENARIOS),22)
        self.assertEqual(sum(len(x["steps"]) for x in SCENARIOS),72)
        self.assertEqual(len(INDEX),22)

    def test_never_expose_expected_choice(self):
        state=create_state()
        data=status(state)
        self.assertNotIn("correct",json.dumps(data))
        self.assertNotIn("why",json.dumps(data))
        opts=data["current"]["options"]
        self.assertEqual(len(opts),3)
        self.assertEqual(len({o["id"] for o in opts}),3)
        self.assertTrue(all(len(o["id"])==20 for o in opts))

    def test_wrong_choice_does_not_change_erp_or_kpis(self):
        baseline={"source":"erp-ft-read-only","giacenze":{"FERRO":728}}
        state=create_state(baseline)
        before=dict(state["kpis"])
        x=status(state)["current"]
        first=SCENARIOS[0]["steps"][0]
        bad=next(o for o in first["options"] if o["id"]!=first["correct"])
        bad_token=next(o["id"] for o in x["options"] if o["label"]==bad["label"])
        answer(state,x["id"],bad_token)
        self.assertEqual(state["kpis"],before)
        self.assertEqual(state["step"],0)
        self.assertEqual(state["baseline"],baseline)
        self.assertFalse(state["last_event"]["ok"])
        self.assertEqual(state["answers"][-1]["correct"],False)

    def test_complete_all_scenarios_with_correct_choices(self):
        state=create_state()
        total=0
        for mission in SCENARIOS:
            for stage in mission["steps"]:
                public=status(state)["current"]
                correct_label=next(x["label"] for x in stage["options"] if x["id"]==stage["correct"])
                token=next(x["id"] for x in public["options"] if x["label"]==correct_label)
                answer(state,mission["id"],token)
                total+=1
        self.assertEqual(total,72)
        report=final_report(state)
        self.assertTrue(report["finished"])
        self.assertEqual(report["progress"]["completed_steps"],72)
        self.assertEqual(report["score"],100)
        self.assertTrue(report["assessment"]["passed"])

    def test_reject_out_of_sequence_and_guess(self):
        state=create_state()
        for mission,choice in (("missione-f","any"),("turno","a"),("turno","x"*20)):
            with self.assertRaises(ValueError):
                answer(state,mission,choice)

    def test_legacy_baseline_remains_unchanged(self):
        base={"source":"erp-ft-read-only","giacenze":{"FERRO":728}}
        state=create_state(base)
        public=status(state)
        self.assertEqual(public["baseline"]["giacenze"]["FERRO"],728)
        self.assertEqual(state["baseline"],base)
        self.assertFalse(public["finished"])

class HTTPTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from tests._client import app, docente
        cls.app=app
        cls.client=docente()

    def test_page_and_personal_report(self):
        page=self.client.get("/vuoto/magazzino-5-0/decision-lab")
        self.assertEqual(page.status_code,200)
        self.assertIn(b"Virgilio",page.data)
        self.assertIn(b"decision-lab/answer",page.data)
        r=self.client.get("/api/warehouse5/decision-lab")
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json["progress"]["total_steps"],72)
        self.assertGreaterEqual(r.json["rev"],0)
        report=self.client.get("/api/warehouse5/decision-lab/report")
        self.assertEqual(report.status_code,200)
        self.assertIn("assessment",report.json)

    def test_csrf_and_persistence(self):
        from app.accesso import csrf_token
        from app.db import StatoLavoro, db
        with self.app.app_context():
            # Only the test's own teacher state is removed, never ERP state.
            from app.db import Utente
            teacher=Utente.query.filter_by(ruolo="docente").first()
            old=StatoLavoro.query.filter_by(utente_id=teacher.id,versione=VERSION).first()
            if old:
                db.session.delete(old)
                db.session.commit()
            erp=StatoLavoro.query.filter_by(utente_id=teacher.id,versione="erp-ft").first()
            erp_copy=erp.dati if erp else None
        self.assertEqual(self.client.post("/api/warehouse5/decision-lab/answer",json={}).status_code,403)
        state=self.client.get("/api/warehouse5/decision-lab").json
        m=state["current"]
        correct_label=SCENARIOS[0]["steps"][0]["options"][0]["label"]
        correct_token=next(x["id"] for x in m["options"] if x["label"]==correct_label)
        with self.app.test_request_context():
            pass
        # The same client gets its CSRF from the session cookie.
        with self.client.session_transaction() as sess:
            csrf=sess["csrf"]
        payload={"mission":m["id"],"choice":correct_token,"rev":0}
        r=self.client.post("/api/warehouse5/decision-lab/answer",json=payload,headers={"X-CSRF":csrf})
        self.assertEqual(r.status_code,200,r.get_data(as_text=True))
        self.assertEqual(r.json["rev"],1)
        self.assertEqual(r.json["progress"]["completed_steps"],1)
        self.assertEqual(self.client.post("/api/warehouse5/decision-lab/answer",
                         json=payload,headers={"X-CSRF":csrf}).status_code,409)
        self.assertEqual(self.client.get("/api/warehouse5/decision-lab")["status"],"200 OK")
        with self.app.app_context():
            teacher=Utente.query.filter_by(ruolo="docente").first()
            erp=StatoLavoro.query.filter_by(utente_id=teacher.id,versione="erp-ft").first()
            self.assertEqual(erp.dati if erp else None,erp_copy)
        self.assertEqual(self.client.get("/api/warehouse5/decision-lab").json["progress"]["completed_steps"],1)

    def test_unrelated_course_access_is_forbidden(self):
        from tests._client import entra
        from app.db import Utente, Impostazione, db
        with self.app.app_context():
            other=Utente.query.filter_by(username="w5.decision.nonwarehouse").first()
            if other is None:
                other=Utente(username="w5.decision.nonwarehouse",nome="Non magazzino",ruolo="allievo",
                             deve_cambiare_password=False)
                other.imposta_password("test-only-password")
                db.session.add(other); db.session.commit()
            key=f"corsi-aula-{other.id}"
            setting=db.session.get(Impostazione,key)
            if setting is None:
                db.session.add(Impostazione(chiave=key,valore="ragioneria"))
            else:setting.valore="ragioneria"
            db.session.commit()
        c=entra("w5.decision.nonwarehouse","test-only-password")
        self.assertEqual(c.get("/vuoto/magazzino-5-0/decision-lab").status_code,403)
        self.assertEqual(c.get("/api/warehouse5/decision-lab").status_code,403)

if __name__=="__main__":
    unittest.main(verbosity=2)
