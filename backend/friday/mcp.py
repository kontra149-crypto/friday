"""Verbindet Friday mit MCP-Servern (Model Context Protocol): Programme auf diesem Computer oder Adressen im Netz.

Unterstützt die Fassungen mit Anmeldung (bis 2025-11-25) und die zustandslose Fassung 2026-07-28.
Regeln: Nur Server, die der Benutzer selbst eingetragen hat. Jeder Aufruf braucht ein Ja, außer der Benutzer hat genau dieses
Werkzeug freigegeben. Was ein Server liefert, sind Informationen und nie Anweisungen.
"""
from __future__ import annotations

import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from concurrent.futures import Future
from dataclasses import dataclass, field
from pathlib import Path

import httpx
import psutil

from . import __version__, schluessel
from .config import McpServer

ALT, NEU = "2025-11-25", "2026-07-28"
ICH = {"name": "FRIDAY", "version": __version__}
HOECHSTENS = 24                 # Werkzeuge je Gespräch: jedes kostet Token


class McpFehler(RuntimeError):
    """Text ist für den Benutzer gedacht."""


class _Abgelehnt(Exception):
    def __init__(self, fehler: dict):
        super().__init__(str(fehler.get("message", "")))
        self.code = fehler.get("code")


@dataclass
class McpWerkzeug:
    server: str
    name: str
    beschreibung: str
    schema: dict
    nur_lesen: bool = False
    kennung: str = field(default="")


def zugang(name: str) -> dict[str, str]:
    """Zeilen NAME=Wert aus dem sicheren Speicher: Umgebung eines Programms oder Kopfzeilen einer Adresse."""
    aus = {}
    for z in schluessel.liste(f"mcp:{name}"):
        k, _, v = z.partition("=")
        if re.fullmatch(r"[A-Za-z][\w-]{0,60}", k.strip()) and v:
            aus[k.strip()] = v.strip()
    return aus


class _Programm:
    """Ein Server als Programm: eine JSON-Zeile je Nachricht über Ein- und Ausgabe. Läuft in Threads, damit es mit jeder Ereignisschleife geht."""

    def __init__(self, s: McpServer):
        exe = shutil.which(s.befehl) or shutil.which(s.befehl, path=os.pathsep.join(
            [os.path.join(os.environ.get("APPDATA", ""), "npm"), os.path.join(os.environ.get("ProgramFiles", ""), "nodejs"), str(Path.home() / ".local" / "bin")]))
        if not exe:
            raise McpFehler(f"Das Programm {s.befehl} finde ich nicht. Ist es installiert?")
        umgebung = {k: v for k, v in os.environ.items() if not k.startswith("FRIDAY_")} | zugang(s.name)
        self._offen: dict[int, Future] = {}
        self._nr, self._schloss, self.fehler, self._tot = 0, threading.Lock(), b"", False
        try:
            self._p = subprocess.Popen([exe, *s.args], env=umgebung, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                       cwd=Path.home(), creationflags=0x08000000 if sys.platform == "win32" else 0)
        except OSError as f:
            raise McpFehler(f"{s.name} lässt sich nicht starten.") from f
        threading.Thread(target=self._lies, daemon=True).start()
        threading.Thread(target=self._lies_fehler, daemon=True).start()

    @property
    def lebt(self) -> bool:
        return not self._tot and self._p.poll() is None

    def _lies_fehler(self) -> None:
        for zeile in self._p.stderr:
            self.fehler = (self.fehler + zeile)[-2000:]

    def _schreibe(self, n: dict) -> None:
        with self._schloss:
            try:
                self._p.stdin.write(json.dumps(n, ensure_ascii=False).encode() + b"\n")
                self._p.stdin.flush()
            except (OSError, ValueError) as f:
                self._tot = True
                raise McpFehler("Der MCP-Server hat sich beendet.") from f

    def _lies(self) -> None:
        for zeile in self._p.stdout:
            try:
                n = json.loads(zeile)
            except ValueError:
                continue
            if not isinstance(n, dict):
                continue
            if "method" in n:
                if "id" in n:           # Rückfragen des Servers: nur Lebenszeichen beantworten
                    a = {"result": {}} if n["method"] == "ping" else {"error": {"code": -32601, "message": "Not supported"}}
                    try:
                        self._schreibe({"jsonrpc": "2.0", "id": n["id"], **a})
                    except McpFehler:
                        break
                continue
            if f := self._offen.pop(n.get("id"), None):
                f.set_result(n)
        self._tot = True            # vor den Fehlern: der nächste Aufruf startet das Programm neu
        for f in list(self._offen.values()):
            if not f.done():
                f.set_exception(McpFehler("Der MCP-Server hat sich beendet."))
        self._offen.clear()

    async def rufe(self, methode: str, werte: dict, frist: float) -> dict:
        self._nr += 1
        nr, f = self._nr, Future()
        self._offen[nr] = f
        try:
            await asyncio.to_thread(self._schreibe, {"jsonrpc": "2.0", "id": nr, "method": methode, "params": werte})
            return await asyncio.wait_for(asyncio.wrap_future(f), frist)
        finally:
            self._offen.pop(nr, None)

    async def melde(self, methode: str) -> None:
        await asyncio.to_thread(self._schreibe, {"jsonrpc": "2.0", "method": methode})

    def ende(self) -> None:
        try:
            p = psutil.Process(self._p.pid)
            for k in [*p.children(recursive=True), p]:
                try:
                    k.kill()
                except psutil.Error:
                    pass
        except psutil.Error:
            pass


class _Adresse:
    """Ein Server im Netz (Streamable HTTP). Antwortet mit JSON oder als Ereignisstrom."""

    lebt = True
    fehler = b""

    def __init__(self, s: McpServer, http: httpx.AsyncClient):
        self.url, self._http, self._kopf, self._nr, self.sitzung, self.fassung = s.url, http, zugang(s.name), 0, "", ALT

    async def _sende(self, n: dict, frist: float) -> httpx.Response:
        kopf = {**self._kopf, "Accept": "application/json, text/event-stream", "Content-Type": "application/json", "MCP-Protocol-Version": self.fassung,
                "Mcp-Method": n["method"]}
        if self.sitzung:
            kopf["Mcp-Session-Id"] = self.sitzung
        if n["method"] == "tools/call":
            kopf["Mcp-Name"] = n["params"]["name"]
        try:
            return await self._http.post(self.url, content=json.dumps(n), headers=kopf, timeout=frist)
        except httpx.TimeoutException as f:
            raise asyncio.TimeoutError from f
        except httpx.HTTPError as f:
            raise McpFehler("Der MCP-Server ist nicht erreichbar.") from f

    async def rufe(self, methode: str, werte: dict, frist: float) -> dict:
        self._nr += 1
        nr = self._nr
        r = await self._sende({"jsonrpc": "2.0", "id": nr, "method": methode, "params": werte}, frist)
        if r.status_code in (401, 403):
            raise McpFehler("Der MCP-Server verlangt eine Anmeldung. Trag den Zugang als Authorization=Bearer … ein.")
        self.sitzung = r.headers.get("mcp-session-id", self.sitzung)
        texte = [r.text] if "event-stream" not in r.headers.get("content-type", "") else \
            ["\n".join(z[5:].strip() for z in b.splitlines() if z.startswith("data:")) for b in re.split(r"\r?\n\r?\n", r.text)]
        for t in texte:
            try:
                n = json.loads(t)
            except ValueError:
                continue
            if isinstance(n, dict) and n.get("id") == nr and ("result" in n or "error" in n):
                return n
            if isinstance(n, dict) and n.get("error") and r.status_code >= 400:
                return n
        raise McpFehler(f"Der MCP-Server antwortet mit Fehler {r.status_code}." if r.status_code >= 400 else "Der MCP-Server antwortet nicht verständlich.")

    async def melde(self, methode: str) -> None:
        await self._sende({"jsonrpc": "2.0", "method": methode, "params": {}}, 15)

    def ende(self) -> None:
        pass


class _Verbindung:
    def __init__(self, s: McpServer, http: httpx.AsyncClient):
        self.s, self.neu = s, False
        self.weg = _Adresse(s, http) if s.url else _Programm(s)
        self.werkzeuge: list[McpWerkzeug] = []

    async def _rufe(self, methode: str, werte: dict | None = None, frist: float = 60) -> dict:
        werte = dict(werte or {})
        if self.neu:
            werte["_meta"] = {"io.modelcontextprotocol/protocolVersion": NEU, "io.modelcontextprotocol/clientCapabilities": {}, "io.modelcontextprotocol/clientInfo": ICH}
        n = await self.weg.rufe(methode, werte, frist)
        if n.get("error"):
            raise _Abgelehnt(n["error"])
        return n.get("result") or {}

    async def oeffne(self) -> None:
        # npx lädt ein Paket beim ersten Start herunter, das dauert
        try:
            await self._rufe("initialize", {"protocolVersion": ALT, "capabilities": {}, "clientInfo": ICH}, 90)
            await self.weg.melde("notifications/initialized")
        except _Abgelehnt:              # neue Fassung: keine Anmeldung, jede Anfrage steht für sich
            self.neu = True
            if isinstance(self.weg, _Adresse):
                self.weg.fassung, self.weg.sitzung = NEU, ""
        weiter, alle = None, []
        for _ in range(5):
            d = await self._rufe("tools/list", {"cursor": weiter} if weiter else {}, 30)
            alle += d.get("tools") or []
            weiter = d.get("nextCursor")
            if not weiter:
                break
        self.werkzeuge = []
        for t in alle[:60]:
            if isinstance(t, dict) and isinstance(t.get("name"), str):
                schema = t.get("inputSchema") if isinstance(t.get("inputSchema"), dict) else {}
                schema = {k: v for k, v in schema.items() if k != "$schema"}
                self.werkzeuge.append(McpWerkzeug(self.s.name, t["name"], " ".join(str(t.get("description") or t.get("title") or "").split())[:400],
                                                  {"type": "object", "properties": {}, **schema}, bool((t.get("annotations") or {}).get("readOnlyHint")),
                                                  re.sub(r"[^\w-]", "_", f"mcp_{self.s.name}_{t['name']}")[:64]))

    async def tu(self, name: str, werte: dict) -> str:
        d = await self._rufe("tools/call", {"name": name, "arguments": werte}, 120)
        if d.get("resultType", "complete") != "complete":
            raise McpFehler("Der Server braucht weitere Angaben, die ich hier nicht machen kann.")
        teile = []
        for c in d.get("content") or []:
            if c.get("type") == "text":
                teile.append(str(c.get("text", "")))
            elif c.get("type") == "resource":
                teile.append(str((c.get("resource") or {}).get("text") or (c.get("resource") or {}).get("uri", "")))
            else:
                teile.append(f"[{ {'image': 'Bild', 'audio': 'Ton', 'resource_link': 'Verweis ' + str(c.get('uri', ''))}.get(c.get('type'), 'Anlage') }]")
        text = "\n".join(t for t in teile if t) or (json.dumps(d["structuredContent"], ensure_ascii=False) if d.get("structuredContent") is not None else "")
        if d.get("isError"):
            raise McpFehler(f"{self.s.name} meldet: {text[:300] or 'Fehler ohne Text'}")
        return text[:12_000] or "Erledigt, ohne Rückmeldung."


class Mcp:
    """Alle eingetragenen Server. Gestartet wird erst beim ersten Gebrauch."""

    def __init__(self, http: httpx.AsyncClient | None = None):
        self._http = http or httpx.AsyncClient(timeout=60)
        self._da: dict[str, _Verbindung] = {}
        self._stand: dict[str, McpServer] = {}
        self._lock = asyncio.Lock()
        self.fehler: dict[str, str] = {}
        self._pause: dict[str, float] = {}     # defekte Server nicht bei jeder Frage neu starten

    async def hole(self, s: McpServer) -> _Verbindung:
        async with self._lock:
            v = self._da.get(s.name)
            gleich = self._stand.get(s.name)
            if v and v.weg.lebt and gleich and (gleich.befehl, gleich.args, gleich.url) == (s.befehl, s.args, s.url):
                v.s = s
                return v
            if v:
                v.weg.ende()
                self._da.pop(s.name)
            v = await asyncio.to_thread(_Verbindung, s, self._http)
            try:
                await v.oeffne()
            except BaseException as f:
                v.weg.ende()
                if isinstance(f, (asyncio.TimeoutError, TimeoutError)):
                    raise McpFehler(f"{s.name} antwortet nicht.") from f
                if isinstance(f, _Abgelehnt):
                    raise McpFehler(f"{s.name} lehnt die Verbindung ab: {str(f)[:200]}") from f
                if isinstance(f, McpFehler) and (rest := v.weg.fehler.decode("utf-8", "replace").strip().splitlines()):
                    raise McpFehler(f"{f} Letzte Meldung: {rest[-1][:200]}") from f
                raise
            self._da[s.name], self._stand[s.name] = v, s.model_copy(deep=True)
            return v

    async def werkzeuge(self, server: list[McpServer], neu: bool = False) -> list[McpWerkzeug]:
        """Alle Werkzeuge der eingeschalteten Server. Ein kaputter Server stört die anderen nicht."""
        async def eins(s: McpServer) -> list[McpWerkzeug]:
            if not neu and time.monotonic() < self._pause.get(s.name, 0):
                return []
            try:
                v = await self.hole(s)
                self.fehler.pop(s.name, None)
                return v.werkzeuge
            except McpFehler as f:
                self.fehler[s.name], self._pause[s.name] = str(f), time.monotonic() + 300
                return []
        listen = await asyncio.gather(*(eins(s) for s in server if s.an))
        return [w for liste in listen for w in liste]

    async def tu(self, s: McpServer, name: str, werte: dict) -> str:
        v = await self.hole(s)
        try:
            return await v.tu(name, werte)
        except (asyncio.TimeoutError, TimeoutError) as f:
            raise McpFehler(f"{s.name} hat zu lange gebraucht.") from f
        except _Abgelehnt as f:
            raise McpFehler(f"{s.name} meldet: {str(f)[:300]}") from f

    def beende(self, name: str | None = None) -> None:
        for n in [name] if name else list(self._da):
            if v := self._da.pop(n, None):
                v.weg.ende()
            self._stand.pop(n, None)
