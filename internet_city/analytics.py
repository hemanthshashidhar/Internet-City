"""Session-local, descriptive observations over successful uncapped samples."""

from collections import deque
from statistics import median


class Activity:
    def __init__(self):
        self.counts = deque(maxlen=60)
        self.cooldown = 0

    def inspect(self, rows, previous, timestamp):
        fresh = rows.keys() - previous.keys()
        baseline = median(self.counts) if self.counts else 0
        alert = None
        if len(self.counts) >= 15 and len(fresh) >= max(8, 4 * baseline) and not self.cooldown:
            apps = sorted({rows[key]["app"] for key in fresh})
            alert = dict(
                severity="Informational",
                time=timestamp,
                applications=apps[:8],
                reason="Increase in newly observed socket identities",
                evidence=f"{len(fresh)} new identities. Prior sample median {baseline:g}.",
                limitation="Sampling misses short-lived sockets. This observation does not establish intent.",
                investigate="Filter the inventory by application and review the remote endpoints.",
            )
            self.cooldown = 30
        elif self.cooldown:
            self.cooldown -= 1
        self.counts.append(len(fresh))
        return alert
