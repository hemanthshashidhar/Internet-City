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

The initial local commits group the completed implementation, verification suite, and release materials. They use the authenticated maintainer’s GitHub noreply identity. Four follow-up commits checkpoint this iteration:
- 62f2865 adds the flow explorer and ledger.
- 847550c covers the new interactions in Firefox.
- d1582c2 stabilizes the city view transition check.
- 702e718 updates the docs and synthetic launch assets.

The branch is four commits ahead of origin/master. These commits have not been pushed. No app server is intentionally left running. Resume with `.venv/bin/internet-city --live`. The next engineering priority is to inspect the live flow map with the maintainer and refine based on that feedback, then perform sustained rendering and memory measurements on Iris Xe. Run the release checklist before publishing.

Interactive investigation update: all 12 Python tests passed outside the source tree in 14.034 seconds. The final Firefox BiDi run passed demo-to-flow navigation, canvas hit testing after an explicit view transition, application isolation, keyboard activation of a flow, ledger selection and sorting, filters, the 420 px viewport, and live masked collection. It recorded no browser console errors. Twelve Python integration tests, the Node state-contract check, Ruff and JS syntax checks passed. The latest headless canvas diagnostic reported 7 draws/s in Auto and 14 in Low with 25 buildings. Earlier snapshots varied, so a sustained target-hardware run is still needed.
