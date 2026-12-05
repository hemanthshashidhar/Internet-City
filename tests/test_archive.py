import tempfile
import unittest
from pathlib import Path

from internet_city.archive import Archive
from internet_city.engine import Engine


class HistoryTest(unittest.TestCase):
    def test_archive(self):
        with tempfile.TemporaryDirectory() as root:
            arc = Archive(Path(root), "demo", True, 3)
            engine = Engine(True, True)
            for _ in range(5):
                engine.step()
                arc.append(engine.read(-1))
            catalog = arc.catalog()
            self.assertEqual(len(catalog["samples"]), 3)
            self.assertIsNone(arc.read(1))
            self.assertEqual(arc.read(5)["seq"], 5)
            self.assertTrue(arc.read(5)["privacy"])
            arc.clear()
            self.assertFalse(arc.catalog()["samples"])
