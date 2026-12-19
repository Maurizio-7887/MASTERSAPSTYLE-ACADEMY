"""Safety regression: January V2 preview never resets an existing learner."""
import json
import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from app.blueprints.warehouse5.january_v2_activation import (
    NEW, OLD, _december_done, _progress_started, decision_for_student, _erp_snapshot
)

def dummy(**kwargs):
    return SimpleNamespace(**kwargs)

def progress(total=40,pos=39,complete=True,exercise="dicembre-magazzino"):
    steps={str(i):{"titolo":"Operazione "+str(i),"stato":"auto" if complete else ""}
           for i in range(total)}
    return dummy(esercizio=exercise,totale=total,posizione=pos,
                 posizione_massima=pos,passi=steps)

def state():
    return dummy(rev=7,dati=json.dumps({"giacenze":{"FERRO":728,"TR-STD":200},
                                      "wm":{"attivo":"2026-12-02"},
                                      "percorso":"logistica"}))

class SafetyGateTest(unittest.TestCase):
    def test_completed_december_qualified_when_old_january_untouched(self):
        verdict=decision_for_student(None,progress(),state(),None)
        self.assertTrue(verdict["eligible"])
        self.assertIsNone(verdict["assigned"])
        self.assertEqual(verdict["continuity"]["state_rev"],7)
        self.assertEqual(verdict["continuity"]["material_count"],2)
        self.assertEqual(verdict["reason"],"qualified_new_learner")

    def test_existing_january_never_migrated(self):
        legacy=progress(total=83,pos=5,exercise="magazziniere-5")
        verdict=decision_for_student(legacy,progress(),state(),None)
        self.assertFalse(verdict["eligible"])
        self.assertEqual(verdict["assigned"],OLD)
        self.assertEqual(verdict["reason"],"legacy_january_started")

    def test_even_first_mark_on_legacy_blocks_transfer(self):
        p=progress(total=83,pos=0,exercise="magazziniere-5")
        p.passi["0"]["stato"]="auto"
        self.assertTrue(_progress_started(p))
        self.assertEqual(decision_for_student(p,progress(),state(),None)["assigned"],OLD)

    def test_no_december_completion_means_no_upgrade(self):
        self.assertFalse(_december_done(progress(complete=False)))
        self.assertFalse(decision_for_student(None,progress(complete=False),state(),None)["eligible"])

    def test_missing_erp_state_blocks_upgrade(self):
        self.assertEqual(decision_for_student(None,progress(),None,None)["reason"],"erp_state_not_available")

    def test_unavailable_wms_blocks_upgrade(self):
        s=dummy(rev=1,dati=json.dumps({"giacenze":{"FERRO":700},"wm":{}}))
        self.assertEqual(decision_for_student(None,progress(),s,None)["reason"],"wms_not_active")

    def test_existing_assignment_remains_sticky(self):
        pinned=dummy(valore=json.dumps({"version":NEW,"continuity":{"state_rev":2}}))
        result=decision_for_student(None,None,None,pinned)
        self.assertEqual(result["assigned"],NEW)
        self.assertEqual(result["reason"],"already_assigned")

    def test_state_snapshot_never_contains_actual_material_quantities(self):
        snap=_erp_snapshot(state())
        self.assertNotIn("FERRO",str(snap))
        self.assertNotIn("TR-STD",str(snap))
        self.assertEqual(len(snap["sha256"]),64)

    def test_http_activation_is_locked_even_if_feature_flag_is_set(self):
        from tests._client import docente
        c=docente()
        with patch.dict(os.environ,{"MASTER_WAREHOUSE_JAN_V2_ENABLE":"1"}):
            self.assertEqual(c.get("/api/warehouse5/january-v2/eligibility").status_code,403)
            self.assertEqual(c.post("/api/warehouse5/january-v2/activate").status_code,403)

if __name__=="__main__":
    unittest.main(verbosity=2)
