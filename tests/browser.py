"""End-to-end test using Firefox WebDriver BiDi on loopback."""

import argparse
import asyncio
import base64
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import aiohttp


def run(capture, frames):
    with tempfile.TemporaryDirectory() as profile:
        with socket.socket() as reserved:
            reserved.bind(("127.0.0.1", 0))
            port = reserved.getsockname()[1]
        app = subprocess.Popen(
            [sys.executable, "-m", "internet_city", "--demo", "--no-browser", "--port", "0"],
            stdout=subprocess.PIPE,
            text=True,
        )
        live = None
        browser = None
        errors = []
        try:
            link = app.stdout.readline().strip().split()[-1]
            browser = subprocess.Popen(
                [
                    "firefox",
                    "-headless",
                    "-no-remote",
                    "-profile",
                    profile,
                    "--remote-debugging-port",
                    str(port),
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            with asyncio.Runner() as loop:

                async def open_session():
                    client = aiohttp.ClientSession()
                    for _ in range(300):
                        try:
                            return client, await client.ws_connect(
                                f"http://127.0.0.1:{port}/session", max_msg_size=8 * 1024 * 1024
                            )
                        except aiohttp.ClientConnectionError:
                            await asyncio.sleep(0.1)
                    await client.close()
                    raise RuntimeError("Firefox remote endpoint unavailable")

                client, ws = loop.run(open_session())
                number = 0

                async def request(method, params):
                    nonlocal number
                    number += 1
                    await ws.send_json({"id": number, "method": method, "params": params})
                    while True:
                        reply = await ws.receive_json(timeout=60)
                        if (
                            reply.get("method") == "log.entryAdded"
                            and reply["params"].get("level") == "error"
                        ):
                            errors.append(reply["params"].get("type", "error"))
                        if reply.get("id") == number:
                            if reply["type"] == "error":
                                raise RuntimeError(
                                    (method, reply.get("error"), reply.get("message"))
                                )
                            return reply["result"]

                def call(method, params):
                    return loop.run(request(method, params))

                call("session.new", {"capabilities": {}})
                call("session.subscribe", {"events": ["log.entryAdded"]})
                tab = call("browsingContext.getTree", {})["contexts"][0]["context"]

                def viewport(width, height):
                    call(
                        "browsingContext.setViewport",
                        {"context": tab, "viewport": {"width": width, "height": height}},
                    )

                def js(script):
                    result = call(
                        "script.callFunction",
                        {
                            "functionDeclaration": "()=>{" + script + "}",
                            "target": {"context": tab},
                            "awaitPromise": True,
                        },
                    )
                    if result["type"] == "exception":
                        raise RuntimeError(result["exceptionDetails"]["text"])
                    return result["result"].get("value")

                def screenshot():
                    return call("browsingContext.captureScreenshot", {"context": tab})["data"]

                viewport(1400, 840)
                call("browsingContext.navigate", {"context": tab, "url": link, "wait": "complete"})
                for _ in range(50):
                    if js("return document.querySelector('#mode').textContent").startswith("DEMO"):
                        break
                    time.sleep(0.1)
                assert js("return document.querySelectorAll('#list button').length") >= 36
                for _ in range(30):
                    if js("return document.querySelectorAll('#eventFeed .event-entry').length"):
                        break
                    time.sleep(0.1)
                assert js("return document.querySelectorAll('#eventFeed .event-entry').length") > 0
                assert "NO LONGER OBSERVED" in js(
                    "return document.querySelector('#eventFeed').textContent"
                ) or "OPEN" in js("return document.querySelector('#eventFeed').textContent")
                js("document.querySelector('#eventFeed .event-entry').click()")
                assert "REPLAY" in js("return document.querySelector('#mode').textContent")
                js("document.querySelector('#pause').click()")
                assert (
                    js("return document.querySelector('#flowTab').getAttribute('aria-selected')")
                    == "true"
                )
                js(
                    "document.querySelector('#list button').click();document.querySelector('#pause').click()"
                )
                assert "REPLAY" in js("return document.querySelector('#mode').textContent")
                assert "First seen" in js("return document.querySelector('#inspect').textContent")
                js(
                    "const s=document.querySelector('#search');s.value='absent';s.dispatchEvent(new Event('input'))"
                )
                assert js("return document.querySelector('#count').textContent") == "0"
                js(
                    "const s=document.querySelector('#search');s.value='';s.dispatchEvent(new Event('input'));document.querySelector('#pause').click()"
                )
                js("document.querySelector('#cityTab').click()")
                time.sleep(0.3)
                assert js(
                    "return !document.querySelector('#cityViewport').hidden && document.querySelector('#cityViewport').clientWidth>0"
                )
                js("""const c=document.querySelector('canvas'),rect=c.getBoundingClientRect();
                  outer:for(let y=rect.height*.35;y<rect.height*.75;y+=8)
                    for(let x=rect.width*.25;x<rect.width*.75;x+=8){
                      c.dispatchEvent(new PointerEvent('pointerup',{clientX:x+rect.left,clientY:y+rect.top}));
                      if(document.querySelector('#inspect').textContent.includes('matching sockets'))break outer;
                    }""")
                assert "matching sockets" in js(
                    "return document.querySelector('#inspect').textContent"
                )
                js("document.querySelector('#dev').checked=true")
                for preset in ["Auto", "Low"]:
                    js(
                        f"const q=document.querySelector('#quality');q.value='{preset}';q.dispatchEvent(new Event('change'))"
                    )
                    time.sleep(3)
                    print(preset, js("return document.querySelector('#diagnostics').textContent"))
                js(
                    "const q=document.querySelector('#quality');q.value='Balanced';q.dispatchEvent(new Event('change'))"
                )
                js(
                    "const p=document.querySelector('#proto');p.value='UDP';p.dispatchEvent(new Event('change'))"
                )
                assert js(
                    "return [...document.querySelectorAll('#list button')].every(b=>b.textContent.includes('UDP'))"
                )
                js(
                    "const p=document.querySelector('#proto');p.value='All';p.dispatchEvent(new Event('change'))"
                )
                js("document.querySelector('#flowTab').click()")
                assert js("return document.querySelectorAll('#flowMap .flow-edge').length") > 0
                assert "Connection pathways" in js(
                    "return document.querySelector('#viewTitle').textContent"
                )
                js(
                    "document.querySelector('#flowMap .app-node').dispatchEvent(new MouseEvent('click',{bubbles:true}))"
                )
                assert js("return document.querySelector('#count').textContent") != "0"
                js(
                    "const e=document.querySelector('#flowMap .flow-edge');e.focus();e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))"
                )
                assert "First seen" in js("return document.querySelector('#inspect').textContent")
                js("document.querySelector('#ledgerTab').click()")
                assert js("return document.querySelectorAll('#connectionRows tr').length") > 0
                js("document.querySelector('[data-sort=remote]').click()")
                js("document.querySelector('#flowTab').click()")
                if js("return document.querySelector('#isolate').textContent.includes('Show all')"):
                    js("document.querySelector('#isolate').click()")
                js(
                    "document.querySelector('#search').value='';document.querySelector('#search').dispatchEvent(new Event('input'))"
                )
                js("document.querySelector('#cityTab').click()")
                js("document.querySelector('#help').click()")
                assert js("return document.querySelector('dialog').open")
                js("document.querySelector('#close').click()")
                js("document.querySelector('#flowTab').click()")
                if frames:
                    frames.mkdir(parents=True, exist_ok=True)
                    for i in range(12):
                        (frames / f"{i:03}.png").write_bytes(base64.b64decode(screenshot()))
                        time.sleep(0.12)
                if capture:
                    time.sleep(0.3)
                    Path(capture).write_bytes(base64.b64decode(screenshot()))
                viewport(420, 740)
                assert js("return document.documentElement.scrollWidth<=innerWidth")
                # Exercise the real collector after all public demo captures.
                with socket.socket() as listener:
                    listener.bind(("127.0.0.1", 0))
                    listener.listen()
                    live = subprocess.Popen(
                        [
                            sys.executable,
                            "-m",
                            "internet_city",
                            "--live",
                            "--privacy",
                            "--no-browser",
                            "--port",
                            "0",
                        ],
                        stdout=subprocess.PIPE,
                        text=True,
                    )
                    private_link = live.stdout.readline().strip().split()[-1]
                    call(
                        "browsingContext.navigate",
                        {"context": tab, "url": private_link, "wait": "complete"},
                    )
                    for _ in range(40):
                        if js(
                            "return document.querySelector('#mode').textContent.includes('MASKED')"
                        ):
                            break
                        time.sleep(0.15)
                    assert (
                        js("return document.querySelector('#mode').textContent")
                        == "LIVE SOURCE · MASKED"
                    )
                    assert js("return Number(document.querySelector('#count').textContent)>0")
                    assert js(
                        "return [...document.querySelectorAll('#list button')].every(b=>b.textContent.startsWith('App '))"
                    )
                loop.run(ws.close())
                loop.run(client.close())
                assert not errors, f"Firefox logged {len(errors)} errors"
                print(
                    "PASS Firefox desktop and narrow layout, demo ingestion, search, selection, pause, protocol filtering, masked live view and console"
                )
        finally:
            for proc in (browser, app, live):
                if proc:
                    proc.terminate()
                    proc.wait(timeout=10)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--capture")
    parser.add_argument("--frames", type=Path)
    args = parser.parse_args()
    run(args.capture, args.frames)
