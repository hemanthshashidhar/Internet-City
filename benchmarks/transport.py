"""Measure actual loopback snapshot and reconnect latencies with synthetic data."""

import asyncio
import statistics
import sys
import time
from urllib.parse import urlsplit

import aiohttp
import psutil


async def main():
    app = await asyncio.create_subprocess_exec(
        sys.executable,
        "-m",
        "internet_city",
        "--demo",
        "--port",
        "0",
        "--no-browser",
        stdout=asyncio.subprocess.PIPE,
    )
    try:
        url = urlsplit((await app.stdout.readline()).decode().split()[-1])
        origin = "http://" + url.netloc
        async with aiohttp.ClientSession() as client:
            for kind in ["HTTP snapshot", "WebSocket reconnect"]:
                times = []
                for _ in range(30):
                    start = time.perf_counter()
                    if kind.startswith("HTTP"):
                        async with client.get(
                            origin + "/state", headers={"Authorization": "Bearer " + url.fragment}
                        ) as response:
                            frame = await response.json()
                    else:
                        async with client.ws_connect(origin + "/stream", origin=origin) as ws:
                            await ws.send_str(url.fragment)
                            frame = await ws.receive_json()
                    assert frame["snapshot"]
                    times.append(1000 * (time.perf_counter() - start))
                print(
                    f"{kind}, median {statistics.median(times):.2f} ms, p95 {sorted(times)[28]:.2f} ms"
                )
        print(
            f"Service RSS after 60 operations: {psutil.Process(app.pid).memory_info().rss / 2**20:.1f} MiB"
        )
    finally:
        app.terminate()
        await app.wait()


if __name__ == "__main__":
    asyncio.run(main())
