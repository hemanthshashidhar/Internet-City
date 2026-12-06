# Known limitations

Tested on Fedora Linux x86-64 and Firefox headless. Other operating systems, mobile devices and Iris Xe hardware rendering are unverified. A narrow desktop browser viewport was exercised.

Inventory is sampled approximately once per second plus collection time. Transient sockets may be missed. Restricted processes can appear unattributed or absent. A PID can be reused. Shared sockets with the same identity can collapse. A disappeared row means no longer observed. Truncating at 2048 visible sockets can also remove rows. A sampled TCP state cannot prove that a connection attempt failed.

Rates sum host interfaces and can double count traffic crossing virtual interfaces. The TCP queue join is best effort across two successive kernel reads. Private address space alone does not identify a physical LAN. A port number does not establish encryption, VPN use, DNS requests or geographic location.

Buildings group application names, including a shared unattributed group. Routes aggregate endpoint relationships and select one represented socket. Dense cities omit low-count groups and routes beyond the display limits. Streets do not encode packet direction. First-seen timestamps apply to the current observation session.

No packet capture, eBPF, geographic lookup, firewall control or external intelligence integration. The statistical rule describes an increase in observed socket identities after 15 eligible samples. It cannot determine malicious intent. The demo currently has one repeating mixed-application workload.

Orbit, pan and zoom are implemented. Guided tours, continuous selection tracking, protocol coloration, automatically narrated stories, full accessibility auditing and dedicated GPU benchmarks remain open. Disk samples can be inspected individually; continuous speed-controlled playback uses the recent browser timeline. Privacy is selected at launch. Switching data sources requires a restart.

A normal Linux user can see only the sockets exposed by its network namespace and security policy. Running doctor inside the restricted development sandbox returned zero visible sockets. Loopback integration tests exercised actual local sockets in an authorized environment outside that restriction.

Hosted CI and a clone from committed history remain unverified.

Firefox headless city diagnostics on this development host varied between about 6 and 10 draws/s in Auto/Low during acceptance runs. These short measurements use a software-rendered headless browser and are below the 30 FPS low-quality target; they do not predict performance on the intended Iris Xe laptop. A sustained, target-hardware benchmark remains required before making performance claims.
