"""Latest revision and a bounded window of immutable deltas."""

import secrets
import time
from collections import deque
from hashlib import blake2s

import psutil

from .analytics import Activity
from .collector import Demo, Live
from .contracts import Provider


class Engine:
    def __init__(self, demo=False, privacy=False, enhanced=False):
        self.source: Provider = Demo() if demo else Live(enhanced)
        self.mode = "demo" if demo else "live"
        self.privacy = privacy
        self.key = secrets.token_bytes(16)
        self.seq = 0
        self.rows = {}
        self.events = deque(maxlen=30)
        self.previous = None
        self.meta = {}
        self.activity = Activity()
        self.recent_alert = None

    def alias(self, value):
        return blake2s(str(value).encode(), key=self.key, digest_size=6).hexdigest()

    def step(self) -> None:
        now = time.time()
        clock = time.monotonic()
        rates = None
        try:
            raw, counters = self.source.sample(self.seq)
        except (OSError, RuntimeError, psutil.Error):
            self.previous = None
            self.publish(
                self.rows, now, None, "Collector unavailable · last observation retained", False
            )
            return
        rows = {}
        for r in sorted(raw, key=lambda r: r["id"])[:2048]:
            if self.privacy:
                r = dict(
                    r,
                    id=self.alias(r["id"]),
                    app="App " + self.alias(r["app"]),
                    category="Masked",
                    pid=None,
                    destination=self.alias(r["remote"][0]) if r["remote"] else None,
                    local=None,
                    remote=None,
                )
            old = self.rows.get(r["id"])
            r["first"] = old["first"] if old else now
            rows[r["id"]] = r
        if counters and self.previous:
            prev, then = self.previous
            if all(a >= b for a, b in zip(counters, prev)):
                rates = [round((a - b) / max(0.001, clock - then)) for a, b in zip(counters, prev)]
        self.previous = (counters, clock) if counters else None
        self.publish(rows, now, rates, "Sampling", len(raw) > 2048)

    def publish(self, rows, now, rates, status, capped):
        self.seq += 1
        up = [v for k, v in rows.items() if self.rows.get(k) != v]
        gone = sorted(self.rows.keys() - rows.keys())
        alert = (
            self.activity.inspect(rows, self.rows, now)
            if status == "Sampling" and not capped
            else None
        )
        if alert:
            self.recent_alert = alert
        caps = dict(
            fields=["socket endpoints", "transport", "state", "host counters"],
            quality={
                "scope": "derived from address range",
                "rates": "derived from counter deltas",
                "lifecycle": "sampled",
            },
            source="synthetic" if self.mode == "demo" else "psutil",
            interval=1,
            tcp_queues=getattr(self.source, "queues_available", False),
            restricted=["process ownership"],
            unavailable=[
                "per-flow throughput",
                "packets",
                "DNS",
                "encryption",
                "firewall decisions",
            ],
        )
        self.meta = dict(
            capabilities=caps,
            alert=self.recent_alert,
            version=1,
            seq=self.seq,
            time=now,
            rates=rates,
            status=status,
            capped=capped,
            mode=self.mode,
            privacy=self.privacy,
            changes=len(up) + len(gone),
        )
        changes = []
        new_apps = {v["app"] for v in rows.values()} - {v["app"] for v in self.rows.values()}
        if new_apps:
            changes.append({"type": "process.discovered", "names": sorted(new_apps)})
        for kind, keys in (
            ("connection.opened", [v["id"] for v in up if v["id"] not in self.rows]),
            ("connection.updated", [v["id"] for v in up if v["id"] in self.rows]),
            ("connection.closed", gone),
        ):
            if keys:
                changes.append({"type": kind, "ids": keys})
        if rates is not None:
            changes.append({"type": "interface.statistics", "scope": "host aggregate"})
        if alert:
            changes.append({"type": "alert.generated"})
        self.events.append(dict(**self.meta, events=changes, up=up, gone=gone))
        self.rows = rows

    def read(self, since: int) -> dict:
        if self.seq - 1 == since and self.events:
            return self.events[-1]
        if since == self.seq:
            return dict(**self.meta, up=[], gone=[])
        return dict(**self.meta, snapshot=True, up=list(self.rows.values()), gone=[])
