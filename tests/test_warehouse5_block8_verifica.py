"""Tappa 2: CSRF, assegnazione e verifica immutabile con audit tentativi."""
import json
import re
import unittest

from tests._client import app, docente
from tests.test_warehouse5_block7_exam import allieva
from tests.w5_giornata import dicembre, giornata_completa
from app.db import (Impostazione, StatoLavoro, W5GennaioBase,
                    W5GennaioTentativo, db)
from app.blueprints.warehouse5.january_v2_activation import NEW, version_key


class VerificaTappa2Test(unittest.TestCase):
    def _client(self, name, assign=True):
        uid, client = allieva(name)
        with app.app_context():
            st = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
            st.dati = json.dumps(giornata_completa())
            if assign:
                k=version_key(uid)
                x=db.session.get(Impostazione,k)
                if x is None:
                    db.session.add(Impostazione(chiave=k, valore=json.dumps({"version":NEW})))
                else:
                    x.valore=json.dumps({"version":NEW})
                if db.session.get(W5GennaioBase, uid) is None:
                    db.session.add(W5GennaioBase(utente_id=uid, base=json.dumps(dicembre())))
            db.session.commit()
        token=re.search(r'name="csrf" value="([^"]+)"',
                        client.get("/vuoto/magazzino-5-0/esame").get_data(as_text=True))
        self.assertIsNotNone(token)
        return uid,client,token.group(1)

    def test_denied_if_not_assigned(self):
        uid,c,t=self._client("w5-not-assigned-8",False)
        r=c.post("/api/warehouse5/january-v2/verifica",
                 headers={"X-CSRF":t},json={"passo":"w5-safe-01","tentativo":1,"aiuto":False})
        self.assertEqual(r.status_code,403)
        with app.app_context():
            self.assertEqual(W5GennaioTentativo.query.filter_by(utente_id=uid).count(),0)

    def test_csrf_and_attempt_log(self):
        uid,c,t=self._client("w5-assigned-verifica8")
        url="/api/warehouse5/january-v2/verifica"
        body={"passo":"w5-safe-01","tentativo":1,"aiuto":False}
        self.assertEqual(c.post(url,json=body).status_code,403)
        r=c.post(url,json=body,headers={"X-CSRF":t})
        self.assertEqual(r.status_code,200,r.get_data(as_text=True))
        result=r.json
        self.assertIn("cosa_e_successo",result)
        self.assertIn("superato",result)
        self.assertEqual(result["tentativo"],1)
        body["aiuto"]=True
        r=c.post(url,json=body,headers={"X-CSRF":t})
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json["tentativo"],2)
        with app.app_context():
            attempts=W5GennaioTentativo.query.filter_by(utente_id=uid).order_by(W5GennaioTentativo.id).all()
            self.assertEqual(len(attempts),2)
            self.assertEqual([x.tentativo for x in attempts],[1,2])
            self.assertEqual(attempts[1].passo,attempts[0].passo)

    def test_docente_cannot_post_as_student(self):
        html=docente().get("/vuoto/magazzino-5-0/esame").get_data(as_text=True)
        token=re.search(r'var csrf="([^"]+)"',html).group(1)
        r=docente().post("/api/warehouse5/january-v2/verifica",
                         headers={"X-CSRF":token},json={"passo":"w5-safe-01","tentativo":1,"aiuto":False})
        self.assertEqual(r.status_code,403)


if __name__=="__main__":
    unittest.main(verbosity=2)
