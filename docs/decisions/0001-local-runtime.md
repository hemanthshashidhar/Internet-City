# Local runtime and renderer

A single Python process owns collection, synchronization, and optional SQLite storage. psutil supplies unprivileged inventory across supported Linux kernels. An optional procfs join exposes TCP queue occupancy. Packet capture and eBPF would expand privileges and maintenance costs beyond what queue inspection needs.

The renderer projects 3D coordinates onto Canvas 2D. At the bounded scene size it can share its projected paths with hit testing, use no downloaded models, and run in headless Firefox. Projection and depth ordering are explicit. This choice trades GPU instancing and physically based lighting for a small distribution and a software-renderable fallback.

aiohttp handles WebSocket framing and asynchronous I/O. A newly connected browser gets a snapshot. It receives deltas until it falls behind by more than one revision, when the server sends a fresh snapshot. No per-client event backlog grows during a stall.
