import asyncio
import subprocess
import sys
import unittest
from urllib.parse import urlsplit

import aiohttp


class StreamTest(unittest.TestCase):
    def test_stream(self):
        asyncio.run(self.session())

    async def session(self):
        proc = subprocess.Popen(
            [sys.executable, "-m", "internet_city", "--demo", "--no-browser", "--port", "0"],
            stdout=subprocess.PIPE,
            text=True,
        )
        try:
            url = urlsplit(proc.stdout.readline().split()[-1])
            origin = "http://" + url.netloc
            async with aiohttp.ClientSession() as client:
                with self.assertRaises(aiohttp.WSServerHandshakeError):
                    await client.ws_connect(origin + "/stream", origin="http://example.org")
                async with client.ws_connect(origin + "/stream", origin=origin) as ws:
                    await ws.send_str("invalid")
                    self.assertEqual((await ws.receive()).data, 1008)
                for _ in range(2):
                    async with client.ws_connect(origin + "/stream", origin=origin) as ws:
                        await ws.send_str(url.fragment)
                        snap = await ws.receive_json(timeout=3)
                        self.assertTrue(snap["snapshot"])
                        delta = await ws.receive_json(timeout=3)
                        self.assertNotIn("snapshot", delta)
                        self.assertEqual(delta["seq"], snap["seq"] + 1)
                        await ws.send_str("x" * 4000)
                        self.assertEqual((await ws.receive()).data, 1009)
        finally:
            proc.terminate()
            proc.wait(timeout=5)
            proc.stdout.close()
