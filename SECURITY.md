# Security and privacy

Internet City listens on IPv4 loopback only. Each launch generates a bearer secret carried in a URL fragment. The browser clears the fragment, keeps the secret in session storage and authenticates the WebSocket after an exact Origin check. HTTP reads require the same secret and validate Host and any supplied Origin. Archive clearing requires an authenticated same-origin POST. There is no CORS opt-in. Frontend resources are local. Process names and endpoints are rendered through text nodes.

Share demo captures only. Terminal scrollback, browser session storage and exported inventory can disclose metadata or a session secret. Local malware, a compromised browser extension and other processes running as your account are outside the protection boundary. Stop the server to invalidate the session. No packet payloads are collected. Public screenshots are generated with synthetic addresses.

History defaults to memory. Opt-in archives live under ~/.local/state/internet-city in a private directory. The live/demo and masked/full databases are separate. Clearing one does not erase the others, exported files, backups or filesystem snapshots. Masked runs hide addresses and names from the browser and disk and retain relationship, port-independent timing and socket-count patterns.

Report a suspected issue privately to the repository maintainer. Include a synthetic reproduction using demo data. Avoid publishing private traces or terminal session links.

The server caps concurrent WebSocket sessions at 16, incoming messages at 256 bytes and first-message authentication time at three seconds. A slow send times out. Archive operations accept eight authenticated requests per second. The XDG_STATE_HOME setting is supported for a custom local state directory.
