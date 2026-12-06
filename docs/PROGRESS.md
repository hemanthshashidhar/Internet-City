# Project state

## Current milestone

A packaged Linux observability application with demo and live acquisition, inspectable city geometry, secure synchronization, optional archive and local launch assets. Release qualification remains open.

## Completed

- Linux psutil collector with optional passive procfs TCP queue metadata. Missing owners and collection failures are represented explicitly.
- Versioned snapshot/delta engine with first-observed timestamps, sequence ordering, masked session aliases, explanatory activity alerts and bounded state.
- Loopback aiohttp service with exact Host/Origin handling, authenticated WebSockets, reconnect snapshots and connection/message bounds.
- Deterministic synthetic workload, including a periodic burst. The app opens on a clickable app-to-endpoint flow map with socket-count weighted edges. A sortable socket ledger, filtered CSV export, selected-app summaries and 60-sample socket trend make observations directly inspectable. The city remains available alongside these views.
- Optional private SQLite history with retention, disk-size inspection, historical selection and authenticated clearing. In-memory history works with disk retention disabled.
- Firefox interaction harness, backend and frontend tests, two reproducible benchmark programs, packaging, CI configuration, release checklist and launch drafts.

## Verification

The documented local package build succeeded in a clean virtual environment from an isolated copy of the source. CLI version and doctor ran from outside the repository. pip check found no broken requirements. Twelve Python tests and the Node inventory test passed. The browser harness exercises desktop and narrow layouts. See BENCHMARKS.md for measured performance and KNOWN_LIMITATIONS.md for remaining validation.

## Git and continuation

Eight local follow-up commits are unpushed. Latest feature checkpoint `6767e20` adds a retained-sample change feed with click-through replay for observed socket opens, state changes and disappearances. The Python suite passed 12 tests. The final Firefox headless run passed demo and masked live paths, desktop and 420 px layouts, with no console errors. Its city diagnostic varied between 6 and 10 draws/s across runs, far below the Low target and measured in software-rendered headless Firefox, not on Iris Xe.

No app server is intentionally left running. Launch `.venv/bin/internet-city --live` for passive live collection or `.venv/bin/internet-city --demo` for synthetic data. Next priorities: improve deterministic demo scenarios for investigation, then measure sustained rendering and memory on Iris Xe and complete release qualification. Public launch assets must continue using demo data.
