"""One loopback listener. The collector publishes immutable sample revisions."""

import asyncio
import os
import secrets
import socket
import sqlite3
import time
import webbrowser
from pathlib import Path

from aiohttp import WSMsgType, web

from .archive import Archive
from .engine import Engine

STATIC = Path(__file__).parent / "static"
HEADERS = {
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'self'; connect-src 'self' ws://127.0.0.1:PORT; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
}


async def serve(args):
    engine = Engine(args.demo, args.privacy, args.enhanced)
    state_dir = Path(os.getenv("XDG_STATE_HOME", ""))
    if not state_dir.is_absolute():
        state_dir = Path.home() / ".local" / "state"
    archive = (
        Archive(
            state_dir / "internet-city",
            engine.mode,
            args.privacy,
            args.history,
        )
        if args.history
        else None
    )
    token = secrets.token_urlsafe(32)
    changed = asyncio.Condition()
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", args.port))
        listener.listen(32)
        port = listener.getsockname()[1]
        authority = f"127.0.0.1:{port}"
        origin = "http://" + authority
        headers = dict(HEADERS)
        headers["Content-Security-Policy"] = headers["Content-Security-Policy"].replace(
            "PORT", str(port)
        )

        def collect():
            engine.step()
            snap = dict(engine.read(-1), archive=bool(archive))
            if archive:
                try:
                    archive.append(snap)
                except (sqlite3.Error, OSError, ValueError):
                    snap["status"] += " · history write failed"
            delta = dict(engine.events[-1], archive=bool(archive), status=snap["status"])
            return snap, delta

        snapshot, delta = await asyncio.to_thread(collect)

        async def sample_loop():
            nonlocal snapshot, delta
            while True:
                await asyncio.sleep(1)
                revision = await asyncio.to_thread(collect)
                async with changed:
                    snapshot, delta = revision
                    changed.notify_all()

        def revision(since):
            if since == snapshot["seq"]:
                return dict(delta, up=[], gone=[])
            return delta if since == snapshot["seq"] - 1 else snapshot

        reads = []

        @web.middleware
        async def validate(request, handler):
            if (
                request.headers.get("Host") != authority
                or request.headers.get("Origin", origin) != origin
            ):
                raise web.HTTPForbidden()
            if request.path in ("/state", "/archive", "/archive/clear"):
                if request.headers.get("Authorization") != "Bearer " + token:
                    raise web.HTTPForbidden()
            if request.can_read_body:
                raise web.HTTPBadRequest()
            if request.path.startswith("/archive"):
                now = time.monotonic()
                reads[:] = [stamp for stamp in reads if now - stamp < 1]
                if len(reads) >= 8:
                    raise web.HTTPTooManyRequests()
                reads.append(now)
            return await handler(request)

        async def asset(request):
            file = STATIC / (request.match_info.get("name") or "index.html")
            return web.Response(
                body=file.read_bytes(),
                content_type={
                    ".svg": "image/svg+xml",
                    ".html": "text/html",
                    ".js": "text/javascript",
                    ".css": "text/css",
                }[file.suffix],
                headers=headers,
            )

        async def state(request):
            try:
                since = int(request.query.get("since", "-1"))
            except ValueError:
                raise web.HTTPBadRequest()
            return web.json_response(revision(since), headers=headers)

        clients = set()

        async def stream(request):
            if request.headers.get("Origin") != origin:
                raise web.HTTPForbidden()
            if len(clients) >= 16:
                raise web.HTTPServiceUnavailable()
            ws = web.WebSocketResponse(max_msg_size=256, compress=False)
            clients.add(ws)
            try:
                await ws.prepare(request)
                msg = await ws.receive(timeout=3)
                if msg.type != WSMsgType.TEXT or msg.data != token:
                    await ws.close(code=1008)
                    return ws

                async def send_revisions():
                    since = -1
                    while not ws.closed:
                        frame = revision(since)
                        await asyncio.wait_for(ws.send_json(frame), 3)
                        since = frame["seq"]
                        async with changed:
                            await changed.wait_for(lambda: snapshot["seq"] != since)

                sender = asyncio.create_task(send_revisions())
                reader = asyncio.create_task(ws.receive())
                try:
                    await asyncio.wait((sender, reader), return_when=asyncio.FIRST_COMPLETED)
                    if reader.done() and reader.result().type in (WSMsgType.TEXT, WSMsgType.BINARY):
                        await ws.close(code=1008)
                finally:
                    for task in (sender, reader):
                        task.cancel()
                    await asyncio.gather(sender, reader, return_exceptions=True)
            except (TimeoutError, ConnectionError):
                pass
            finally:
                clients.discard(ws)
            return ws

        async def disk(request):
            if not archive:
                raise web.HTTPNotFound()
            if request.method == "POST":
                if request.headers.get("Origin") != origin or request.can_read_body:
                    raise web.HTTPForbidden()
                await asyncio.to_thread(archive.clear)
                return web.Response(status=204)
            try:
                key = int(request.query.get("id", "0"))
            except ValueError:
                raise web.HTTPBadRequest()
            if not 0 <= key < 2**63:
                raise web.HTTPBadRequest()
            result = (
                await asyncio.to_thread(archive.read, key)
                if key
                else await asyncio.to_thread(archive.catalog)
            )
            if result is None:
                raise web.HTTPNotFound()
            return web.json_response(result, headers=headers)

        app = web.Application(middlewares=[validate], client_max_size=1024)
        app.router.add_get("/", asset)
        app.router.add_get(r"/{name:app\.js|inventory\.js|city\.js|style\.css|mark\.svg}", asset)
        app.router.add_get("/state", state)
        app.router.add_get("/stream", stream)
        app.router.add_get("/archive", disk)
        app.router.add_post("/archive/clear", disk)
        runner = web.AppRunner(app, access_log=None, shutdown_timeout=1)
        await runner.setup()
        await web.SockSite(runner, listener).start()
        link = origin + "/#" + token
        print("Open this private session link locally:", link, flush=True)
        if not args.no_browser:
            await asyncio.to_thread(webbrowser.open, link)
        try:
            await sample_loop()
        finally:
            for ws in tuple(clients):
                await ws.close()
            await runner.cleanup()
