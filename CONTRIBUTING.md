# Contributing

Install the checkout in a virtual environment with pip install -e . and run python -m unittest discover -s tests. Firefox is required for python tests/browser.py. Both integration suites open temporary loopback sockets. Run python -m benchmarks.engine to compare lifecycle costs.

Keep telemetry provenance visible. Add synthetic regression tests for collector changes. Run the packaged application for UI changes and inspect the actual scene. Include verification commands and platform details in the pull request. Follow AGENTS.md for repository and privacy practices.

Run node --test tests/inventory.mjs for browser-state ordering checks (Node 22 was exercised). Ruff settings are in pyproject.toml. Use ruff check and ruff format --check on internet_city, tests and benchmarks. The frontend has no third-party runtime libraries or build step.
