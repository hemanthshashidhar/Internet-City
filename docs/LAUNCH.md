# Local launch drafts

## X

Internet City maps live, locally sampled application-to-endpoint relationships, lets you sort and inspect the underlying sockets, and offers an explorable city view. Pause and replay recent observations. Demo mode provides synthetic data for a safe walkthrough.

## Reddit

**I built a local network monitor that you can explore as an isometric city**

I wanted to see which programs were talking to which destinations without starting with a table of endpoints. Internet City maps process groups to teal towers and remote addresses to copper towers. Select a tower or route for the underlying socket inventory. The moving lights trace relationships. Traffic rates are host-wide.

The Linux collector uses psutil without root, with optional procfs queue counters. The browser receives a snapshot and then deltas over a loopback WebSocket. There is a deterministic demo, privacy masking, and optional bounded local history. I would especially welcome feedback on dense layouts and restricted-process visibility across Linux distributions.

## Technical description

A Python/aiohttp service normalizes sampled socket inventory, derives lifecycle changes, applies privacy transformations and synchronizes an application-to-endpoint graph, sortable socket ledger and isometric city. The browser shares search and scope filters across the views; SQLite stores optional compressed snapshots.

## Resume description

Built a local-first Linux network observability application with unprivileged collection, authenticated WebSocket synchronization, interactive isometric visualization, bounded replay and automated Firefox interaction tests.

## Capture and recording

Install the package, Firefox and ffmpeg. From the checkout run the following commands. The harness starts a private demo, checks interactions and records actual browser frames. The clip is a time-lapse of captured frames.

```sh
python tests/browser.py --capture docs/assets/flow-map.png --frames /tmp/internet-city-frames
ffmpeg -framerate 4 -i /tmp/internet-city-frames/%03d.png -vf scale=960:-2 -pix_fmt yuv420p docs/assets/flow-map.mp4
```

The checked-in demo clip and social preview are under docs/assets. No live observations are used.
