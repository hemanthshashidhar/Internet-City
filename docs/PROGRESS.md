# Project state

## Current milestone

A packaged Linux observability application with demo and live acquisition, inspectable city geometry, secure synchronization, optional archive and local launch assets. Release qualification remains open.

## Completed

- Linux psutil collector with optional passive procfs TCP queue metadata. Missing owners and collection failures are represented explicitly.
- Versioned snapshot/delta engine with first-observed timestamps, sequence ordering, masked session aliases, explanatory activity alerts and bounded state.
- Loopback aiohttp service with exact Host/Origin handling, authenticated WebSockets, reconnect snapshots and connection/message bounds.
- Deterministic synthetic workload, including a periodic burst. The city supports orbit, pan, zoom, focus, representative route selection, application isolation, protocol/scope filters, layers, inventory search, replay and masked exports.
- Optional private SQLite history with retention, disk-size inspection, historical selection and authenticated clearing. In-memory history works with disk retention disabled.
- Firefox interaction harness, backend and frontend tests, two reproducible benchmark programs, packaging, CI configuration, release checklist and launch drafts.

## Verification

The documented local package build succeeded in a clean virtual environment from an isolated copy of the source. CLI version and doctor ran from outside the repository. pip check found no broken requirements. Twelve Python tests and the Node inventory test passed. The browser harness exercises desktop and narrow layouts. See BENCHMARKS.md for measured performance and KNOWN_LIMITATIONS.md for remaining validation.

## Git and continuation

The initial local commits group the completed implementation, verification suite, and release materials. They use the authenticated maintainer’s GitHub noreply identity. The next technical priority is a sustained renderer and memory benchmark on the target Iris Xe machine. Run the release checklist before publishing.

Final installed-wheel acceptance: all 12 Python tests passed outside the source tree in 14.034 seconds. The Firefox BiDi test passed demo selection, socket search, protocol filtering, pause, field guide, 420 px layout and live masked collection. No browser console errors were recorded. Release images and the three-second demo time-lapse contain only demo-mode frames. Renderer measurements missed target cadence on the available headless system.
