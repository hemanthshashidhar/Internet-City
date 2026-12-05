"""Socket inventory adapters. No DNS or outbound requests."""

import hashlib
import ipaddress
import socket

import psutil

from .contracts import SocketRow
from .queues import queues

CATEGORIES = {
    "Browser": {"browser", "firefox", "chromium", "chrome"},
    "Development": {"editor", "code", "node", "python", "python3", "terminal", "package manager"},
    "Media": {"media player", "vlc", "mpv"},
    "System service": {"systemd-resolved", "networkmanager", "sync service"},
}


def row(pid, name, protocol, local, remote, state) -> SocketRow:
    identity = repr((pid, protocol, local, remote)).encode()
    address = ipaddress.ip_address(remote[0]) if remote else None
    scope = (
        "Listening / unconnected"
        if not address
        else (
            "Loopback"
            if address.is_loopback
            else "Link-local"
            if address.is_link_local
            else "Private range"
            if any(address in net for net in PRIVATE)
            else "Other network"
        )
    )
    return dict(
        id=hashlib.blake2s(identity, digest_size=12).hexdigest(),
        pid=pid,
        app=name or "Unattributed",
        category=next(
            (
                category
                for category, names in CATEGORIES.items()
                if (name or "").casefold() in names
            ),
            "Unclassified",
        ),
        protocol=protocol,
        local=local,
        remote=remote,
        state=state,
        scope=scope,
    )


PRIVATE = tuple(
    map(ipaddress.ip_network, ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "fc00::/7"])
)


class Live:
    def __init__(self, enhanced=False):
        self.enhanced = enhanced
        self.queues_available = False

    def sample(self, tick: int) -> tuple[list[SocketRow], tuple[int, int] | None]:
        names = {}
        rows = []
        for conn in psutil.net_connections(kind="inet"):
            if conn.pid not in names:
                try:
                    names[conn.pid] = psutil.Process(conn.pid).name()[:128] if conn.pid else None
                except psutil.Error:
                    names[conn.pid] = None
            rows.append(
                row(
                    conn.pid,
                    names[conn.pid],
                    "TCP" if conn.type == socket.SOCK_STREAM else "UDP",
                    tuple(conn.laddr[:2]),
                    tuple(conn.raddr[:2]),
                    conn.status,
                )
            )
        if self.enhanced:
            observed, self.queues_available = queues()
            for item in rows:
                if item["protocol"] == "TCP":
                    item["queues"] = observed.get((item["local"], item["remote"]))
        counters = psutil.net_io_counters()
        return rows, (counters.bytes_recv, counters.bytes_sent) if counters else None


class Demo:
    apps = ["Browser", "Editor", "Package manager", "Media player", "Sync service", "Terminal"]

    def sample(self, tick: int) -> tuple[list[SocketRow], tuple[int, int] | None]:
        rows = []
        burst = 18 if 40 <= tick % 60 < 46 else 0
        for i in range(36 + tick % 12 + burst):
            app = i % len(self.apps)
            udp = app == 3
            rows.append(
                row(
                    100 + app,
                    self.apps[app],
                    "UDP" if udp else "TCP",
                    ("192.0.2.1", 40000 + i),
                    (f"203.0.113.{1 + i % 18}", 443),
                    "NONE" if udp else "ESTABLISHED",
                )
            )
        return rows, (tick * 842700, tick * 42160)
