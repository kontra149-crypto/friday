"""Lokaler Server für das Dashboard. Nur 127.0.0.1, zufälliger Port, Einmal-Schlüssel pro Start.

Start durch Electron: Schlüssel kommt über FRIDAY_TOKEN, die Portnummer geht als eine JSON-Zeile auf
stdout zurück. Schließt Electron die Standardeingabe (auch bei einem Absturz), beendet sich der Server.
"""
from __future__ import annotations

import asyncio
import hmac
import json
import os
import secrets
import socket
import sys
import threading
from contextlib import suppress

import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect

from . import __version__
from .assistent import Assistent, Dienste

MAX_TON = 64_000


def baue_app(token: str, dienste: Dienste | None = None) -> FastAPI:
    app = FastAPI(title="F.R.I.D.A.Y.", version=__version__, docs_url=None, redoc_url=None, openapi_url=None)
    d = dienste or Dienste()
    app.state.dienste = d
    app.state.aktiv = None

    @app.websocket("/ws")
    async def ws(sock: WebSocket):
        # Webseiten im Browser dürfen nicht mitreden: nur die lokale App (file://) hat keinen echten Ursprung.
        if sock.headers.get("origin") not in (None, "null", "file://"):
            return await sock.close(1008)
        await sock.accept()
        try:
            hallo = json.loads(await asyncio.wait_for(sock.receive_text(), 5))
            echt = hmac.compare_digest(str(hallo.get("token", "")).encode(), token.encode())
        except (ValueError, AttributeError, KeyError, asyncio.TimeoutError, WebSocketDisconnect, RuntimeError):
            echt = False
        if not echt:
            with suppress(RuntimeError):
                await sock.close(1008)
            return
        if app.state.aktiv:                      # es gibt genau ein Dashboard, das neueste gewinnt
            with suppress(Exception):
                await app.state.aktiv.close(1000)
        app.state.aktiv = sock

        schloss = asyncio.Lock()

        async def sende(n: dict) -> None:
            async with schloss:
                with suppress(RuntimeError, WebSocketDisconnect):
                    await sock.send_text(json.dumps(n, ensure_ascii=False))

        async def sende_ton(kopf: dict, daten: bytes) -> None:
            async with schloss:                  # Kopf und Ton gehören zusammen
                with suppress(RuntimeError, WebSocketDisconnect):
                    await sock.send_text(json.dumps(kopf, ensure_ascii=False))
                    await sock.send_bytes(daten)

        a = Assistent(d, sende, sende_ton)
        try:
            await sende(await a.status())        # immer die erste Nachricht
            a.starte()
            while True:
                n = await sock.receive()
                if n["type"] == "websocket.disconnect":
                    break
                if (ton := n.get("bytes")) is not None:
                    if len(ton) <= MAX_TON:
                        await a.ton(ton)
                elif text := n.get("text"):
                    try:
                        daten = json.loads(text)
                    except ValueError:
                        continue
                    if isinstance(daten, dict):
                        try:
                            await a.nachricht(daten)
                        except (ValueError, TypeError) as f:
                            d.db.protokolliere("fehler:nachricht", 1, str(f))
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            await a.ende()
            if app.state.aktiv is sock:
                app.state.aktiv = None

    return app


def main() -> None:
    token = os.environ.pop("FRIDAY_TOKEN", "") or secrets.token_urlsafe(32)
    s = socket.socket()
    s.bind(("127.0.0.1", int(os.environ.get("FRIDAY_PORT", "0"))))
    server = uvicorn.Server(uvicorn.Config(baue_app(token), log_level="warning", access_log=False, ws_max_size=2**20))

    if os.environ.get("FRIDAY_KIND"):            # von Electron gestartet
        def warte_auf_ende():
            with suppress(Exception):
                while sys.stdin.buffer.read(1):
                    pass
            server.should_exit = True
            threading.Timer(4, lambda: os._exit(0)).start()
        threading.Thread(target=warte_auf_ende, daemon=True).start()
    print(json.dumps({"port": s.getsockname()[1]}), flush=True)
    server.run(sockets=[s])


if __name__ == "__main__":
    main()
