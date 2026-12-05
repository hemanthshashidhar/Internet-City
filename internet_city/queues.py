"""Read kernel-reported TCP queue counters without packet capture."""

import socket
import sys
from pathlib import Path


def endpoint(value, family):
    addr, port = value.split(":")
    packed = b"".join(
        int(addr[i : i + 8], 16).to_bytes(4, sys.byteorder) for i in range(0, len(addr), 8)
    )
    return socket.inet_ntop(family, packed), int(port, 16)


def queues():
    result = {}
    available = False
    for name, family in [("tcp", socket.AF_INET), ("tcp6", socket.AF_INET6)]:
        try:
            with Path("/proc/net", name).open() as stream:
                next(stream, None)
                available = True
                for line in stream:
                    cols = line.split()
                    if len(cols) < 5 or cols[3] == "0A":
                        continue
                    try:
                        local, remote = (endpoint(s, family) for s in cols[1:3])
                        send, receive = (int(s, 16) for s in cols[4].split(":"))
                    except (ValueError, OSError, OverflowError):
                        continue
                    result[local, remote] = (send, receive)
        except OSError:
            continue
    return result, available
