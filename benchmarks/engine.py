"""Run from the repository root with python3 -m benchmarks.engine."""

from statistics import median
from time import perf_counter

from internet_city.collector import row
from internet_city.engine import Engine

for n in (20, 200, 2000):
    engine = Engine(True)
    fixture = [
        row(1, "Fixture", "TCP", ("192.0.2.1", 20000 + i), ("203.0.113.1", 443), "ESTABLISHED")
        for i in range(n)
    ]
    engine.source.sample = lambda tick: ([r.copy() for r in fixture], None)
    times = []
    for _ in range(101):
        start = perf_counter()
        engine.step()
        times.append((perf_counter() - start) * 1000)
    print(f"{n} sockets, median {median(times):.3f} ms, p95 {sorted(times)[95]:.3f} ms")
