"""Block 3: Flask opt-in UI must not alter ordinary Warehouse student pages."""
import unittest
from tests._client import docente

class OpsScreensTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client=docente()

    def test_safety_visibility_only_with_explicit_flag(self):
        normal=self.client.get("/vuoto/s4/magazzino/monitor")
        self.assertEqual(normal.status_code,200)
        self.assertNotIn(b'data-kind="safety"',normal.data)
        opt=self.client.get("/vuoto/s4/magazzino/monitor?w5_lab=safety")
        self.assertEqual(opt.status_code,200)
        self.assertIn(b'data-kind="safety"',opt.data)
        self.assertIn(b"w5-safety-logica.js",opt.data)

    def test_epal_visibility_only_with_explicit_flag(self):
        normal=self.client.get("/vuoto/s4/spedizione/imballi")
        self.assertEqual(normal.status_code,200)
        self.assertNotIn(b'data-kind="epal"',normal.data)
        opt=self.client.get("/vuoto/s4/spedizione/imballi?w5_lab=epal")
        self.assertEqual(opt.status_code,200)
        self.assertIn(b'data-kind="epal"',opt.data)
        self.assertIn(b"epal-logica.js",opt.data)

    def test_international_visibility_only_with_explicit_flag(self):
        normal=self.client.get("/vuoto/s4/spedizione/ddt")
        self.assertEqual(normal.status_code,200)
        self.assertNotIn(b'data-kind="international"',normal.data)
        opt=self.client.get("/vuoto/s4/spedizione/ddt?w5_lab=international")
        self.assertEqual(opt.status_code,200)
        self.assertIn(b'data-kind="international"',opt.data)
        self.assertIn(b"w5-international-logica.js",opt.data)

    def test_warehouse_index_shows_three_labs(self):
        response=self.client.get("/vuoto/magazzino-5-0")
        self.assertEqual(response.status_code,200)
        self.assertIn(b"w5_lab=safety",response.data)
        self.assertIn(b"w5_lab=epal",response.data)
        self.assertIn(b"w5_lab=international",response.data)

if __name__=="__main__":
    unittest.main(verbosity=2)
