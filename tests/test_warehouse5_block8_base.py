"""Test tappa 1: fotografia unica, testuale e separata dalle scorte live."""
import json
import unittest
from tests._client import app
from tests.test_warehouse5_block7_exam import allieva
from tests.w5_giornata import dicembre
from app.db import StatoLavoro, W5GennaioBase, db
from app.blueprints.warehouse5.january_v2_base import fotografia_o_crea


class FotoGennaioTest(unittest.TestCase):
    def test_creata_una_volta_e_non_sovrascritta(self):
        uid, _ = allieva("w5-base-block8")
        with app.app_context():
            stato = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
            start = stato.dati
            foto = fotografia_o_crea(uid, stato)
            db.session.commit()
            self.assertEqual(foto.base, start)
            stato.dati = json.dumps({"giacenze": {"TR-STD": 999}, "wm": {"attivo": "2027-01-04"}})
            db.session.commit()
            second = fotografia_o_crea(uid, stato)
            db.session.commit()
            self.assertEqual(second.base, start)
            self.assertNotEqual(second.base, stato.dati)
            self.assertEqual(W5GennaioBase.query.filter_by(utente_id=uid).count(), 1)

    def test_non_concede_baseline_senza_wms(self):
        uid, _ = allieva("w5-base-invalid")
        with app.app_context():
            row = StatoLavoro.query.filter_by(utente_id=uid, versione="erp-ft").first()
            row.dati = json.dumps({"giacenze": {"X": 1}, "wm": {}})
            db.session.commit()
            with self.assertRaisesRegex(ValueError, "WMS"):
                fotografia_o_crea(uid, row)
            db.session.rollback()
            self.assertIsNone(db.session.get(W5GennaioBase, uid))


if __name__ == "__main__":
    unittest.main(verbosity=2)
