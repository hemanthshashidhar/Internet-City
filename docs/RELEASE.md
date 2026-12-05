# Release checklist

- Confirm maintainer Git identity and review proposed MIT licensing before publication.
- Verify installation from a fresh checkout and virtual environment.
- Run backend, transport and Firefox tests. Inspect the screenshot with demo mode visible.
- Verify live sampling as an ordinary user. Confirm privacy aliases survive replay and export.
- Measure render cadence on Iris Xe hardware in Low and Auto with multiple workloads.
- Review dependencies, security assumptions, CI results and known limitations.
- Inspect staged files for runtime metadata, private session URLs and local history.
- Obtain explicit authorization before pushing, tagging or publishing.
