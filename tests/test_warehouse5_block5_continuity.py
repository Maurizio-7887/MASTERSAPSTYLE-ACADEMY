"""December→January: never copy or silently normalize real ERP stock."""
import copy
import unittest
from types import SimpleNamespace
from app.blueprints.warehouse5.continuity_audit import review_december_erp, audit_of_state_row


def december():
    return {"corsoMagazzino": "dicembre-magazzino",
            "giacenze": {"TR-STD": 182, "TR-ALTA": 200, "TR-PED": 289, "FERRO": 3020},
            "wm": {"attivo": "2026-12-01",
                   "ubicazioni": {"01-01-1": {"tipo": "001", "cap": 1}},
                   "quant": [{"id": 1, "mat": "TR-STD", "qta": 50, "ubic": "01-01-1"}],
                   "compiti": [{"numero": 7, "stato": "aperto"}],
                   "inventari": [{"numero": 12, "stato": "attivo"}]},
            "movimenti": [{"tipo": "101", "qta": 100}]}


class DecemberBridgeAuditTest(unittest.TestCase):
    def test_pure_audit_does_not_change_stock(self):
        state=december()
        before=copy.deepcopy(state)
        result=review_december_erp(state)
        self.assertEqual(state,before)
        self.assertFalse(result["safe_to_switch"])
        self.assertEqual(result["material_count"],4)
        self.assertEqual(result["wms_open_tasks"],1)
        self.assertEqual(result["open_inventory_count"],1)
        self.assertEqual({x["materiale"] for x in result["scenario_legacy_stock_deltas"]},
                         {"TR-STD","TR-PED"})
        self.assertIn("scenario_document_reconciliation_required",
                      {i["code"] for i in result["issues"]})
    def test_even_matching_preset_is_not_approval(self):
        d=december()
        d["giacenze"].update({"TR-STD":200,"TR-PED":300})
        d["wm"]["compiti"]=[]
        d["wm"]["inventari"]=[]
        r=review_december_erp(d)
        self.assertFalse(r["safe_to_switch"])
        self.assertEqual(r["scenario_legacy_stock_deltas"],[])
    def test_missing_erp_is_a_blocker(self):
        self.assertFalse(review_december_erp(None)["safe_to_switch"])
        self.assertFalse(review_december_erp({})["safe_to_switch"])
    def test_saved_row_read_only(self):
        import json
        d=december()
        row=SimpleNamespace(dati=json.dumps(d))
        before=row.dati
        x=audit_of_state_row(row)
        self.assertEqual(row.dati,before)
        self.assertEqual(x["wms_quant_count"],1)
    def test_student_cannot_activate_with_read_only_audit(self):
        from tests._client import app, entra
        from app.db import Utente
        with app.app_context():
            u=Utente.query.filter_by(username="w5.block5.student").first()
        if u:
            c=entra("w5.block5.student","test-only-password")
            r=c.get("/api/warehouse5/january-v2/continuity-review")
            self.assertEqual(r.status_code,200)
            self.assertFalse(r.json["activation_allowed"])
            self.assertFalse(r.json["audit"]["safe_to_switch"])

if __name__=="__main__":
    unittest.main(verbosity=2)
