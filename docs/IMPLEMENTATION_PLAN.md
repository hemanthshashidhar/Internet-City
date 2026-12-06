# Implementation roadmap

| Milestone | Acceptance check | State |
|---|---|---|
| Local vertical slice | A real unprivileged socket appears in a normalized revision; the browser renders that contract | Implemented; collector integration and demo browser tests |
| Inspectable city | Stable slots, projected geometry, road/tower hit testing, orbit/pan/zoom, filters and accessible inventory | Implemented; further keyboard and accessibility audit open |
| Investigation views | Clickable app-to-endpoint graph with socket-count edge weight, sortable socket ledger, shared search/filter, app isolation, activity trend and filtered CSV export | Implemented; Firefox tests exercise graph, keyboard edge activation and ledger |
| Privacy and replay | Mask before sending or persisting; retain bounded samples; inspect, clear and export | Implemented; backend archive and masking tests |
| Stream resilience | Reject wrong origins and credentials, limit incoming frames, resnapshot after reconnect | Implemented and integration tested |
| Release materials | Package local assets, capture the running demo, document provenance, limitations and measured performance | Local artifacts prepared |
| Hardware qualification | Measure Auto and Low on Iris Xe, profile sustained high-churn scenes and memory, resolve any frame-budget regression | Open |
| Maintainer release review | Confirm Git identity, licensing and public release scope, run hosted CI and clean-clone acceptance | Open |

Next research candidates are protocol-specific color layers, a guided tour, broader analytic rules with false-positive tests and alternative Linux telemetry sources. Each depends on evidence from the core workload and a clear accuracy model.
