import unittest
from unittest.mock import patch

from internet_city.collector import Demo
from internet_city.engine import Engine


class EngineTest(unittest.TestCase):
    def test_deterministic(self):
        self.assertEqual(Demo().sample(42), Demo().sample(42))

    def test_lifecycle(self):
        e = Engine(True)
        e.step()
        first = e.read(-1)
        self.assertTrue(first["snapshot"])
        e.step()
        self.assertEqual(len(e.read(1)["up"]), 1)
        self.assertFalse(e.read(2)["up"])
        for _ in range(11):
            e.step()
        self.assertEqual(len(e.read(12)["gone"]), 11)
        self.assertTrue(e.read(2)["snapshot"])

    def test_privacy(self):
        e = Engine(True, True)
        for _ in range(65):
            e.step()
        raw = str(e.read(-1))
        for name in ["192.0.2.", "203.0.113.", "Browser"]:
            self.assertNotIn(name, raw)
        self.assertLessEqual(len(e.events), 30)

    def test_failure(self):
        e = Engine(True)
        e.step()
        with patch.object(e.source, "sample", side_effect=PermissionError):
            e.step()
        self.assertIn("unavailable", e.meta["status"])
        self.assertFalse(e.read(1)["gone"])
        self.assertIsNone(e.meta["rates"])

    def test_warmup_and_deduplication(self):
        from internet_city.analytics import Activity

        a = Activity()
        for _ in range(15):
            self.assertIsNone(a.inspect({}, {}, 1))
        rows = {i: {"app": "Browser"} for i in range(9)}
        self.assertTrue(a.inspect(rows, {}, 2)["evidence"])
        self.assertIsNone(a.inspect(rows, {}, 3))
