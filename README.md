# Internet City

**See the internet you live in.** Explore your Linux computer's visible network connections as an interactive city. Start from an application-to-destination map, inspect the sampled sockets in a sortable ledger, or switch to the city to explore the same observations spatially.

![Internet City showing a searchable synthetic application-to-destination flow map](docs/assets/flow-map.png)

## Run locally

From this checkout, use Python 3.11 or newer. A package installer needs network access for dependencies on first installation. No account, root access, Docker, frontend build or cloud service is required.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install .
internet-city --demo
```

```sh
internet-city doctor
internet-city --live --privacy
internet-city --live --enhanced --history 300
internet-city --demo --no-browser --port 0
```

The default command starts live collection. Demo opens the same interface with a repeatable synthetic browsing, development and media workload, including a periodic connection burst. Restart to change modes. The terminal prints a private session link. Port zero selects an available loopback port. Ctrl-C stops collection.

## Investigate a connection

The app opens on the **Flow map**. App nodes connect to remote endpoints, and line width shows the number of sampled sockets in that group. It does not show transferred bytes. Click an app to isolate its endpoints. Click a destination to filter by it. Hover a line to read its socket count, protocols and states. Search, protocol and address-scope filters apply across every view.

The **Connections** view is a sortable socket ledger with a filtered CSV export. Select a row to inspect its observed state, endpoints, name-based app category and first-seen time. The mini chart tracks the visible socket count over the recent in-memory samples. The host interface rate is shown separately because it is not attributable to individual sockets.

The **City** view remains available for exploration. Its towers group applications and remote addresses, and selecting them narrows the same inventory. The moving lights are illustrative relationships.

## Read the city

| Feature | Meaning |
|---|---|
| Gold headquarters | Local host |
| Teal tower | Group of sockets attributed to an application name |
| Copper tower | Group sharing one remote address |
| Tower height | Log-scaled socket count within the current filter |
| Route | Observed application/destination relationship |
| Moving light | Illustrative path from application to destination |
| Ground grid, windows | Decorative scenery |

Drag to orbit, Shift-drag to pan, scroll to zoom. Click a tower or route, or choose a socket in the keyboard-accessible inventory. Use **Focus selection** in the inspector. Search with **/**, toggle pause with **Space**, and reset the camera with **R**. Map layers and diagnostics provides label, route, building and renderer controls.

## Telemetry capabilities

| Measurement | Standard Linux | Enhanced Linux | Demo |
|---|---|---|---|
| TCP/UDP endpoints and socket state | Sampled inventory | Same | Synthetic |
| PID and application | When accessible | Same | Synthetic |
| Overall receive/send rate | Derived from host counters | Same | Derived from synthetic counters |
| TCP send/receive queue bytes | Unavailable | Matching non-listening procfs rows where accessible | Unavailable |
| Packet counts per flow, encryption, DNS queries, firewall blocks, geolocation | Unavailable | Unavailable | Unavailable |

Enhanced mode reads accessible /proc/net/tcp and tcp6. It requests no additional privileges. The informational alert compares newly observed identities with the median of prior eligible samples. Inspect the evidence and limitations in the observation deck.

## History and privacy

Pause or scrub through the latest 60 received samples. The default activity chart summarizes these samples. Replay at 1×, 2× or 4×. Field guide lets you disable browser retention, clear old samples and export the displayed sample locally. With --history N, the guide also lists saved disk samples, storage consumption and a clear action. History files may contain sensitive metadata. **--privacy masks process names, PIDs and addresses before transmission, storage and export.** The browser retains visual relationships and timing.

## Architecture

```mermaid
flowchart LR
  L[psutil / procfs] --> E[Python lifecycle engine]
  D[Synthetic provider] --> E
  E --> A[Activity analysis]
  A --> W[aiohttp WebSocket]
  A --> H[Optional SQLite history]
  W --> C[Canvas city / inspector / replay]
```

The repository contains the Python service and packaged browser modules in internet_city/, protocol and integration checks in tests/, synthetic workloads in benchmarks/, and engineering records in docs/.

## Verification

```sh
python -m unittest discover -s tests
python tests/browser.py --capture docs/assets/flow-map.png
python -m benchmarks.engine
```

Firefox is required for the browser suite. The tests launch the real application and open local sockets. On Fedora x86-64 with Python 3.14.10, one synthetic steady-state normalization benchmark recorded the following elapsed times per revision, excluding collection, storage, serialization and rendering.

| Socket rows | Median | p95 |
|---:|---:|---:|
| 20 | 0.048 ms | 0.080 ms |
| 200 | 0.329 ms | 0.447 ms |
| 2000 | 10.973 ms | 17.058 ms |

These are development measurements. Hardware targets are 60 FPS for a modest city and 30 FPS in low detail. Iris Xe performance and extended-session memory stability need hardware validation.

## Project records

- [Architecture and contracts](docs/ARCHITECTURE.md)
- [Implementation roadmap](docs/IMPLEMENTATION_PLAN.md) and [current progress](docs/PROGRESS.md)
- [Platform support and limitations](docs/KNOWN_LIMITATIONS.md)
- [Threat model and reporting](SECURITY.md)
- [Contribution instructions](CONTRIBUTING.md) and [release checklist](docs/RELEASE.md)

The proposed distribution license is MIT, pending maintainer review before publication.

[Watch the captured demo](docs/assets/flow-map.mp4) · [Benchmark details](docs/BENCHMARKS.md) · [Launch materials](docs/LAUNCH.md)

Brief headless Firefox diagnostics on the available AMD A4-9125 varied between 7–8 draws/s in Auto and 4–14 in Low with 25 buildings and 18 routes. These runs are too short and variable to qualify performance. The latest browser test verified live masked collection and recorded no console errors. See the benchmark notes for scope and reproduction.
