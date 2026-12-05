import socket
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import psutil

from internet_city.collector import Live
from internet_city.queues import endpoint


class CollectorTest(unittest.TestCase):
    def test_missing_owner(self):
        conn = SimpleNamespace(
            pid=111, type=socket.SOCK_STREAM, laddr=("127.0.0.1", 1111), raddr=(), status="LISTEN"
        )
        with (
            patch("psutil.net_connections", return_value=[conn]),
            patch("psutil.Process", side_effect=psutil.AccessDenied),
        ):
            rows, _ = Live().sample(0)
        self.assertEqual(rows[0]["app"], "Unattributed")
        self.assertEqual(rows[0]["scope"], "Listening / unconnected")

    def test_proc_endpoint(self):
        import sys

        word = int.from_bytes(socket.inet_aton("127.0.0.1"), sys.byteorder)
        self.assertEqual(endpoint(f"{word:08X}:01BB", socket.AF_INET), ("127.0.0.1", 443))
        with self.assertRaises(ValueError):
            endpoint("malformed", socket.AF_INET)
