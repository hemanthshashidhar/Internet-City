import http.client
import json
import socket
import subprocess
import sys
import time
import unittest
from urllib.parse import urlsplit

from internet_city.collector import Live


class LocalIntegration(unittest.TestCase):
    def test_live_loopback(self):
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            listener.listen()
            with socket.create_connection(listener.getsockname()) as client:
                rows, _ = Live(enhanced=True).sample(0)
                self.assertTrue(
                    any(
                        r["local"] == client.getsockname()
                        and r["remote"] == listener.getsockname()
                        and r.get("queues") is not None
                        for r in rows
                    )
                )

    def test_http(self):
        proc = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "internet_city",
                "--demo",
                "--privacy",
                "--no-browser",
                "--port",
                "0",
            ],
            stdout=subprocess.PIPE,
            text=True,
        )
        try:
            url = urlsplit(proc.stdout.readline().split()[-1])

            def get(path, headers):
                with_conn = http.client.HTTPConnection(url.hostname, url.port, timeout=3)
                try:
                    with_conn.request("GET", path, headers=headers)
                    resp = with_conn.getresponse()
                    return resp.status, resp.read()
                finally:
                    with_conn.close()

            auth = {"Authorization": "Bearer " + url.fragment}
            self.assertEqual(get("/state", {})[0], 403)
            for headers in [{"Host": "localhost.invalid"}, {"Origin": "https://example.org"}]:
                self.assertEqual(get("/state", auth | headers)[0], 403)
            self.assertEqual(get("/state?since=invalid", auth)[0], 400)
            status, data = get("/state", auth)
            self.assertEqual(status, 200)
            self.assertNotIn(b"203.0.113", data)
            snap = json.loads(data)
            self.assertTrue(snap["snapshot"])
            time.sleep(1.1)
            delta = json.loads(get("/state?since=" + str(snap["seq"]), auth)[1])
            self.assertFalse(delta.get("snapshot"))
            self.assertEqual(len(delta["up"]), 1)
            self.assertTrue(json.loads(get("/state?since=-20", auth)[1])["snapshot"])
        finally:
            proc.terminate()
            proc.wait(timeout=3)
            proc.stdout.close()
