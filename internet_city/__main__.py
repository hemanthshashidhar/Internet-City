import argparse
import asyncio
import platform
import sqlite3

import psutil

from .engine import Engine


def main():
    p = argparse.ArgumentParser(prog="internet-city")
    p.add_argument("command", nargs="?", choices=["doctor", "version"])
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--demo", action="store_true")
    mode.add_argument("--live", action="store_true")
    p.add_argument(
        "--enhanced", action="store_true", help="Also read accessible Linux TCP socket queues"
    )
    p.add_argument(
        "--history",
        type=int,
        default=0,
        choices=range(3601),
        metavar="SAMPLES",
        help="Record up to 3600 samples locally (default off)",
    )
    p.add_argument("--privacy", action="store_true")
    p.add_argument("--no-browser", action="store_true")
    p.add_argument("--port", type=int, default=8765, choices=range(65536), metavar="PORT")
    a = p.parse_args()
    if a.demo and a.enhanced:
        p.error("--enhanced requires live collection")
    if a.command == "version":
        print("0.1.0")
    elif a.command == "doctor":
        e = Engine()
        e.step()
        print(
            platform.system(),
            platform.release(),
            "psutil",
            psutil.__version__,
            e.meta["status"],
            len(e.rows),
            "visible sockets. Ownership depends on permissions.",
        )
    else:
        try:
            from .server import serve

            asyncio.run(serve(a))
        except KeyboardInterrupt:
            pass
        except (ValueError, sqlite3.Error) as exc:
            p.exit(1, f"Startup failed: {exc}\n")
        except OSError as exc:
            p.exit(1, f"Startup failed ({exc.strerror}). Try --port 0 for an available port.\n")


if __name__ == "__main__":
    main()
