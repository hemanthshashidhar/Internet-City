# Investigation-first views

The application now opens on an app-to-endpoint graph. It gives the user immediate handles on the connection inventory and supports an explicit path from a group to its sampled socket rows. The isometric city remains a separate view for spatial exploration.

The graph groups by observed process name and remote endpoint. Its line width encodes socket count because host-wide counters cannot establish a per-flow rate. Click an app to isolate it, a destination to filter it, or an edge to inspect one representative socket. The sortable ledger remains the precise per-socket view and exports the current filter locally.

This design borrows useful interaction patterns from X's interactive network features, where users click marks to inspect relationships and change encodings, and from network trace tools that synchronize topology, playback, metrics and event details. Sources: [X guide to the 2014 election influence network](https://blog.x.com/en_us/a/2014/interactive-guide-the-midterms-web-of-influence-on-twitter), [X explainer for interactive follower networks](https://blog.x.com/en/insights/game-of-thrones-viz), [Netviz network trace visualizer](https://github.com/ethp2p/netviz).
