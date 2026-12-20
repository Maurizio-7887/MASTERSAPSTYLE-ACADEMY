"""Stage 5: teacher report, enforced access and immutable proof reopening."""
import json
import re
import unittest
from tests._client import app, docente
from tests.test_warehouse5_block7_exam import allieva
from tests.w5_giornata import dicembre, giornata_completa
from app.db import (Impostazione, StatoLavoro, W5GennaioBase,
                    W5GennaioRiapertura, db)
from app.blueprints.warehouse5.january_v2_activation import NEW, version_key


class TeacherReportTest(unittest.TestCase):
    def _assigned(self):
        uid, client = allieva("w5-block8-teacher")
        with app.app_context():
            row=StatoLavoro.query.filter_by(utente_id=uid,versione="erp-ft").first()
            row.dati=json.dumps(giornata_completa())
            key=version_key(uid)
            item=db.session.get(Impostazione,key)
            if item is None:
                db.session.add(Impostazione(chiave=key,valore=json.dumps({"version":NEW})))
            else:item.valore=json.dumps({"version":NEW})
            if db.session.get(W5GennaioBase,uid) is None:
                db.session.add(W5GennaioBase(utente_id=uid,base=json.dumps(dicembre())))
            db.session.commit()
        return uid,client

    def test_staff_page_only_teacher(self):
        uid,student=self._assigned()
        self.assertEqual(student.get("/vuoto/magazzino-5-0/docente").status_code,403)
        t=docente()
        r=t.get("/vuoto/magazzino-5-0/docente")
        self.assertEqual(r.status_code,200)
        self.assertIn(b"w5-block8-teacher",r.data)
        self.assertIn(b"riapri",r.data.lower())

    def test_reopen_preserves_erp_and_requires_new_proof(self):
        uid,student=self._assigned()
        d=docente()
        html=d.get("/vuoto/magazzino-5-0/docente").get_data(as_text=True)
        token=re.search(r'name="csrf" value="([^"]+)"',html).group(1)
        with app.app_context():
            before=StatoLavoro.query.filter_by(utente_id=uid,versione="erp-ft").first().dati
        url=f"/api/warehouse5/january-v2/riapri/{uid}"
        self.assertEqual(student.post(url,data={"csrf":token,"passo":"w5-safe-01","motivo":"Ripeti"}).status_code,403)
        self.assertEqual(d.post(url,data={"passo":"w5-safe-01","motivo":"Ripeti"}).status_code,403)
        r=d.post(url,data={"csrf":token,"passo":"w5-safe-01","motivo":"Nuova prova pratica"})
        self.assertEqual(r.status_code,302,r.get_data(as_text=True))
        with app.app_context():
            after=StatoLavoro.query.filter_by(utente_id=uid,versione="erp-ft").first().dati
            self.assertEqual(before,after)
            rev=W5GennaioRiapertura.query.filter_by(utente_id=uid).first()
            self.assertIsNotNone(rev)
            self.assertEqual(rev.motivo,"Nuova prova pratica")
            self.assertEqual(rev.base,before)


if __name__=="__main__":
    unittest.main(verbosity=2)
