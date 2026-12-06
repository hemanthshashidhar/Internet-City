# Measured performance

Environment: Fedora Linux x86-64, AMD A4-9125 (two logical CPUs reported), Python 3.14.10, psutil 7.2.2, aiohttp 3.14.5, Firefox 160 headless. Hardware acceleration was not established. This is a different processor from the target Intel system.

Run python -m benchmarks.engine for 101 synthetic steady-state revisions at each size. Median/p95 were 0.048/0.080 ms for 20 rows, 0.329/0.447 ms for 200 and 10.973/17.058 ms for 2000. The workload copies the fixture and normalizes it, checks lifecycle differences and the analytics baseline. It excludes OS reads, disk writes and rendering.

Run python -m benchmarks.transport for 30 sequential authenticated snapshot requests and 30 fresh WebSocket sessions against a real loopback demo server. Median/p95 were 2.72/14.96 ms for HTTP and 9.64/171.63 ms for the WebSocket open/authenticate/receive/close cycle. RSS after those 60 operations was 42.3 MiB. This short run does not establish long-session memory stability.

Run python tests/browser.py to exercise rendering and print measured draw cadence. The measurement is the application's canvas draws per second over a recent interval. It is not a GPU presentation timestamp. Idle and reduced-motion scenes intentionally draw less often. Record Auto and Low over a sustained session on Iris Xe before claiming either hardware target.

The Firefox harness runs headless at 1400 × 840 and enables the developer readout during a brief interaction sequence. Recent snapshots with 25 buildings and 18 routes ranged from **7–8 draws/s in Auto** and **4–14 in Low**, with substantial variation in the smoothed draw-cost readout. These snapshots are not controlled or sustained benchmarks, and they do not establish that lowering detail improves cadence. Sustained profiling on the target Iris Xe remains a release gate.
