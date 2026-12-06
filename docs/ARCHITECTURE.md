# Architecture

```mermaid
flowchart LR
  P[psutil and optional procfs] --> E[Lifecycle engine]
  D[Deterministic demo] --> E
  E --> A[Median activity baseline]
  A --> F[Versioned revision]
  F --> S[Optional bounded SQLite archive]
  F --> W[Authenticated WebSocket]
  W --> I[Browser socket index]
  I --> F[Grouped application to endpoint graph]
  I --> L[Sortable connection ledger]
  I --> C[Isometric city and inspector]
  I --> T[Recent timeline]
```

Collection runs off the event loop. A complete successful observation replaces the inventory. The identity digest combines PID, transport and endpoints. Matching rows keep their first-seen time. A collecting error publishes status and retains the preceding inventory. The sequence number orders samples despite wall-clock changes. Rates use monotonic elapsed time. Kernel counter resets invalidate that interval.

The v1 JSON frame has seq, time, mode, capabilities, status, rates, changes, alert, up and gone. Snapshot frames also have snapshot=true. An upsert carries first-seen time, app, PID, transport, endpoints, scope and socket state. Time is Unix seconds. Rates are host receive/send bytes per second. Optional queues are send/receive bytes. First appearance and replacement use the same upsert contract. Frames with empty changes act as heartbeats.

The browser retains 60 samples by default. The disk archive is opt-in, limits compressed content to 24 MiB and at most 3600 records per mode/privacy combination. SQLite page and transient journal overhead are additional. Archive IDs order replay across clock changes. Clear disk history under Field guide. A held replay frame can outlive rolling retention until the viewer resumes.

The city groups sockets by observed process name and remote address. Up to 60 buildings, 180 representative routes, and 100 inventory buttons are displayed. Filter first to inspect smaller groups. Layout uses a deterministic hash and linear probing. Active buildings retain their slots while visible. Window bands and the base grid are scenery.

Ground and skyline geometry are cached on separate local canvas surfaces. Animation redraws the light layer between these surfaces. Geometry rerenders when the view, selection, filters, size or observations change. Software rendering remains available without WebGL.

Delta frames also carry a compact events array grouping process discoveries, opened/updated/closed socket IDs, host aggregate interface statistics, and newly generated alerts. Activity summaries and collector status accompany every revision. A discovery identifies a newly visible application name in the inventory. It does not establish a process start time. The category is an exact, case-insensitive process-name lookup with an Unclassified fallback. Masked mode suppresses this category.

The UI uses hash-probed stable plots with application and destination halves as preferred starting locations. Ground, traffic and skyline surfaces are stacked in the browser. A short compute budget, lower internal resolution and reduced detail keep Low mode inexpensive. Renderer cadence depends on the browser compositor and available CPU/GPU.

The default view groups sampled sockets by application name and remote endpoint including port. Edge width is logarithmic in observed socket count. It does not encode bytes or packet rate. The ledger retains one row per observed socket up to the 2048 collector limit. Both views share the same protocol, scope, search and app isolation filters. The 60-sample SVG sparkline counts rows visible under the current filters.

The browser derives a connection change feed from adjacent retained samples. It reports newly visible identities, sampled state transitions, and identities absent from the next successful sample. Disappearances are labeled “no longer observed” because sampling cannot identify their cause. Selecting a change opens its retained sample and selects the representative socket. The feed examines at most 20 recent intervals on demand and renders the newest 12 changes, without a separate unbounded event store.
