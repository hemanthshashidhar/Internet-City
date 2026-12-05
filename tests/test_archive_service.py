import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


class ArchiveServiceTest(unittest.TestCase):
    def test_masked_disk_session(self):
        with tempfile.TemporaryDirectory() as root:
            proc = subprocess.Popen(
                [
                    sys.executable,
                    "-m",
                    "internet_city",
                    "--demo",
                    "--privacy",
                    "--history",
                    "2",
                    "--port",
                    "0",
                    "--no-browser",
                ],
                env=dict(os.environ, XDG_STATE_HOME=root),
                stdout=subprocess.PIPE,
                text=True,
            )
            try:
                url = urlsplit(proc.stdout.readline().split()[-1])
                origin = "http://" + url.netloc
                headers = {"Origin": origin, "Authorization": "Bearer " + url.fragment}

                def get(path):
                    with urlopen(Request(origin + path, headers=headers), timeout=4) as resp:
                        return json.load(resp)

                time.sleep(2.2)
                catalog = get("/archive")
                self.assertEqual(len(catalog["samples"]), 2)
                frame = get("/archive?id=" + str(catalog["samples"][0][0]))
                self.assertTrue(frame["snapshot"] and frame["privacy"])
                self.assertNotIn("203.0.113.", str(frame))
                with urlopen(
                    Request(origin + "/archive/clear", headers=headers, method="POST")
                ) as response:
                    self.assertEqual(response.status, 204)
                self.assertLessEqual(len(get("/archive")["samples"]), 1)
            finally:
                proc.terminate()
                proc.wait(timeout=3)
                proc.stdout.close()
