"""Block 5 preview: teacher-only 127-step composition, legacy students unchanged."""
import unittest
from tests._client import app, docente, entra
from app.db import Utente, Impostazione, db
from app.blueprints.guida import config_guida

TEST_USER="w5.block5.student"


class JanuaryV2PreviewTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.teacher=docente()
        with app.app_context():
            user=Utente.query.filter_by(username=TEST_USER).first()
            if user is None:
                user=Utente(username=TEST_USER,nome="Allieva test",ruolo="allievo",
                            deve_cambiare_password=False)
                user.imposta_password("test-only-password")
                db.session.add(user);db.session.flush()
            key=f"corsi-aula-{user.id}"
            setting=db.session.get(Impostazione,key)
            if setting is None:
                db.session.add(Impostazione(chiave=key,valore="magazzino-pistoia"))
            else:
                setting.valore="magazzino-pistoia"
            db.session.commit()
        cls.student=entra(TEST_USER,"test-only-password")

    def test_teacher_preview_shows_only_in_teacher_warehouse_index(self):
        r=self.teacher.get("/vuoto/magazzino-5-0")
        self.assertEqual(r.status_code,200)
        self.assertIn(b"magazziniere-5-v2",r.data)
        r=self.student.get("/vuoto/magazzino-5-0")
        self.assertEqual(r.status_code,200)
        self.assertNotIn(b"magazziniere-5-v2",r.data)

    def test_teacher_isolated_slot_and_scripts(self):
        r=self.teacher.get("/vuoto/s4/dati/avvio?esercizio_guida=magazziniere-5-v2")
        self.assertEqual(r.status_code,200)
        txt=r.get_data(as_text=True)
        self.assertIn('magazziniere-5-v2.js',txt)
        self.assertIn('magazziniere-5-v2-operazioni.js',txt)
        self.assertIn('erp-ft-doc-w5v2',txt)
        self.assertNotIn('erp-ft-doc-pistoia',txt)

    def test_student_cannot_request_preview_explicitly(self):
        r=self.student.get("/vuoto/s4/dati/avvio?esercizio_guida=magazziniere-5-v2")
        self.assertIn(r.status_code,(200,403))
        if r.status_code==200:
            content=r.get_data(as_text=True)
            self.assertNotIn('esercizi/magazziniere-5-v2.js',content)
            self.assertNotIn('erp-ft-doc-w5v2',content)

    def test_old_january_guide_is_still_available(self):
        r=self.student.get("/vuoto/s4/dati/avvio?esercizio_guida=magazziniere-5")
        self.assertEqual(r.status_code,200)
        text=r.get_data(as_text=True)
        self.assertIn('esercizi/magazziniere-5.js',text)
        self.assertNotIn('esercizi/magazziniere-5-v2.js',text)
        self.assertNotIn('erp-ft-doc-w5v2',text)

    def test_activation_still_hard_locked(self):
        r=self.student.get("/api/warehouse5/january-v2/eligibility")
        self.assertEqual(r.status_code,200)
        self.assertFalse(r.json["operational_guide_ready"])
        r=self.student.post("/api/warehouse5/january-v2/activate")
        self.assertIn(r.status_code,(403,409))

if __name__=="__main__":
    unittest.main(verbosity=2)
