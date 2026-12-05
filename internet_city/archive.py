"""Bounded opt-in snapshot archive in a private per-user directory."""

import json
import os
import sqlite3
import zlib
from contextlib import closing
from pathlib import Path


class Archive:
    def __init__(self, base: Path, mode: str, privacy: bool, retention: int):
        base.mkdir(parents=True, exist_ok=True, mode=0o700)
        if base.is_symlink() or base.stat().st_uid != os.getuid() or base.stat().st_mode & 0o077:
            raise ValueError("History directory must be owned by you and have mode 0700.")
        self.file = base / f"{mode}-{'masked' if privacy else 'full'}.sqlite"
        self.retention = retention
        with closing(self.connect()) as db:
            db.execute(
                "CREATE TABLE IF NOT EXISTS samples (id INTEGER PRIMARY KEY AUTOINCREMENT, time REAL, data BLOB)"
            )
            db.commit()

    def connect(self):
        db = sqlite3.connect(self.file, timeout=1)
        db.execute("PRAGMA max_page_count=8192")
        return db

    def append(self, frame):
        blob = zlib.compress(json.dumps(frame, separators=(",", ":")).encode(), 1)
        if len(blob) > 24 * 1024 * 1024:
            raise ValueError("Sample exceeds archive budget")
        with closing(self.connect()) as db, db:
            db.execute(
                "DELETE FROM samples WHERE id <= (SELECT max(id) FROM samples) - ? + 1",
                (self.retention,),
            )
            while (
                db.execute("SELECT coalesce(sum(length(data)),0) FROM samples").fetchone()[0]
                + len(blob)
                > 24 * 1024 * 1024
            ):
                db.execute("DELETE FROM samples WHERE id=(SELECT min(id) FROM samples)")
            db.execute("INSERT INTO samples(time,data) VALUES (?,?)", (frame["time"], blob))

    def catalog(self):
        with closing(self.connect()) as db:
            return dict(
                samples=db.execute(
                    "SELECT id,time FROM samples ORDER BY id DESC LIMIT 3600"
                ).fetchall(),
                bytes=self.file.stat().st_size,
            )

    def read(self, key):
        with closing(self.connect()) as db:
            value = db.execute("SELECT data FROM samples WHERE id=?", (key,)).fetchone()
            return json.loads(zlib.decompress(value[0])) if value else None

    def clear(self):
        with closing(self.connect()) as db, db:
            db.execute("PRAGMA secure_delete=ON")
            db.execute("DELETE FROM samples")
