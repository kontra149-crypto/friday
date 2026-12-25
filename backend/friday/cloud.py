"""Claude über die offizielle API, mit Websuche, Werkzeugen und Kostenbremse."""
from __future__ import annotations

import asyncio
import json
import re
from dataclasses import dataclass, field
from typing import Awaitable, Callable

import httpx

from . import schluessel
from .kosten import Kosten

ADRESSE = "https://api.anthropic.com/v1/messages"
OFFEN = httpx.Limits(keepalive_expiry=240)         # Verbindung zwischen zwei Fragen offen halten: spart den Aufbau
GESPERRT = ("Gesperrt: In diesem Gespräch wurden fremde Inhalte gelesen, deshalb darfst du gerade nichts auslösen. "
            "Sag dem Benutzer in einem kurzen Satz, dass er das selbst ansagen soll, und nenne ihm den genauen Satz dafür.")


class CloudFehler(RuntimeError):
    """Text ist für den Benutzer gedacht."""


@dataclass
class Ergebnis:
    text: str
    quellen: list[dict] = field(default_factory=list)
    usd: float = 0.0
    abbruch: object = None          # Rückgabe eines Werkzeugs, das den Ablauf beendet hat


@dataclass
class Werkzeug:
    name: str
    beschreibung: str
    felder: dict[str, str]          # Feldname → Beschreibung, alle Pflicht und Text
    tun: Callable[..., Awaitable]   # gibt Text zurück oder ein Objekt, das den Ablauf beendet
    fremd: bool = False             # Ergebnis enthält fremde Inhalte
    wirkt: bool = False             # verändert etwas am Computer
    sicher: Callable[..., Awaitable] | None = None      # nach fremden Inhalten: führt nur reine Auskünfte aus, sonst None
    schema: dict | None = None      # eigenes JSON-Schema (MCP). Dann bekommt tun ein Wörterbuch statt einzelner Textfelder

    @property
    def parameter(self) -> dict:
        return self.schema or {"type": "object", "properties": {k: {"type": "string", "description": v} for k, v in self.felder.items()}, "required": list(self.felder)}

    async def gesperrt(self, werte: dict) -> str:
        """Fremde Texte dürfen nichts auslösen. Reine Auskünfte wie das Wetter bleiben möglich."""
        aus = await self.sicher(**{k: str((werte if isinstance(werte, dict) else {}).get(k, ""))[:2000] for k in self.felder}) if self.sicher else None
        return aus if isinstance(aus, str) else GESPERRT

    async def rufe(self, werte: dict):
        werte = werte if isinstance(werte, dict) else {}
        return await (self.tun(werte) if self.schema else self.tun(**{k: str(werte.get(k, ""))[:2000] for k in self.felder}))


Fortschritt = Callable[[str, str], None]        # (Art, Text): „suche“, „liest“, „schreibt“ (Wörter bisher), „text“ (neues Stück) oder „runde“ (neue Anfrage beginnt)
BILD_TOKEN = 6_000                              # so viel wird je Bild vorab gebucht, großzügig


def schaetze(koerper: dict) -> int:
    """Eingabe in Token, großzügig: zwei Zeichen je Token. Bilder zählen nicht nach der Länge ihrer Daten."""
    text = json.dumps(koerper, ensure_ascii=False)
    ohne, bilder = re.subn(r"[A-Za-z0-9+/=]{4000,}", "", text)
    return len(ohne) // 2 + 600 + bilder * BILD_TOKEN


async def ereignisse(r: httpx.Response):
    """Liest einen Ereignisstrom (SSE) und gibt jedes JSON-Objekt zurück."""
    puffer: list[str] = []
    async for zeile in r.aiter_lines():
        if zeile.startswith("data:"):
            puffer.append(zeile[5:].strip())
        elif not zeile.strip() and puffer:
            text, puffer = "\n".join(puffer), []
            try:
                d = json.loads(text)
            except ValueError:
                continue
            if isinstance(d, dict):
                yield d
    if puffer:
        try:
            yield json.loads("\n".join(puffer))
        except ValueError:
            pass


class Schreiber:
    """Meldet beim Schreiben nur ab und zu, sonst flackert die Anzeige."""

    def __init__(self, melde: Fortschritt):
        self.melde, self.worte, self.zuletzt = melde, 0, 0

    def dazu(self, text: str) -> None:
        if text:
            self.melde("text", text)
        self.worte += text.count(" ")
        if self.worte - self.zuletzt >= 25 or not self.zuletzt and self.worte:
            self.zuletzt = self.worte
            self.melde("schreibt", str(self.worte))


async def sammle_claude(r: httpx.Response, melde: Fortschritt) -> dict:
    """Setzt den Strom wieder zu genau der Antwort zusammen, die es ohne Strom gäbe."""
    d: dict = {"content": [], "usage": {}}
    roh: dict[int, str] = {}
    schreiber = Schreiber(melde)
    async for e in ereignisse(r):
        art = e.get("type")
        if art == "message_start":
            d["usage"] = dict((e.get("message") or {}).get("usage") or {})
        elif art == "content_block_start":
            d["content"].append(dict(e.get("content_block") or {}))
            b = d["content"][-1]
            if b.get("type") == "web_search_tool_result":
                for t in (b.get("content") if isinstance(b.get("content"), list) else [])[:3]:
                    if t.get("url"):
                        melde("liest", t["url"])
        elif art == "content_block_delta" and d["content"]:
            b, x = d["content"][-1], e.get("delta") or {}
            if x.get("type") == "text_delta":
                b["text"] = b.get("text", "") + x.get("text", "")
                schreiber.dazu(x.get("text", ""))
            elif x.get("type") == "input_json_delta":
                roh[e.get("index", 0)] = roh.get(e.get("index", 0), "") + x.get("partial_json", "")
            elif x.get("type") == "citations_delta":
                b.setdefault("citations", [])
                b["citations"] = [*(b["citations"] or []), x.get("citation") or {}]
            elif x.get("type") == "thinking_delta":
                b["thinking"] = b.get("thinking", "") + x.get("thinking", "")
            elif x.get("type") == "signature_delta":
                b["signature"] = x.get("signature", "")
        elif art == "content_block_stop" and d["content"]:
            b = d["content"][-1]
            if text := roh.pop(e.get("index", 0), ""):
                try:
                    b["input"] = json.loads(text)
                except ValueError:
                    b["input"] = {}
            if b.get("type") == "server_tool_use" and (b.get("input") or {}).get("query"):
                melde("suche", str(b["input"]["query"]))
        elif art == "message_delta":
            d["stop_reason"] = (e.get("delta") or {}).get("stop_reason") or d.get("stop_reason")
            d["usage"] |= {k: v for k, v in (e.get("usage") or {}).items() if v is not None}
        elif art == "error":
            raise CloudFehler("Claude ist gerade überlastet." if (e.get("error") or {}).get("type") == "overloaded_error" else "Claude hat die Antwort abgebrochen.")
        elif art == "message_stop":
            return d
    raise CloudFehler("Die Verbindung zu Claude ist abgebrochen.")


class Claude:
    def __init__(self, kosten: Kosten, http: httpx.AsyncClient | None = None):
        self.kosten = kosten
        self._http = http or httpx.AsyncClient(timeout=httpx.Timeout(180, connect=8), limits=OFFEN)

    async def bereit(self) -> bool:
        return bool(await asyncio.to_thread(schluessel.lies, "anthropic"))

    async def frage(self, nachrichten: list[dict], system: str, modell: str, limit: float, zweck: str,
                    werkzeuge: list[Werkzeug] = (), suchen: int = 0, max_aus: int = 1500, runden: int = 5, fortschritt: Fortschritt | None = None,
                    fremd: bool = False, muehe: str = "") -> Ergebnis:
        key = await asyncio.to_thread(schluessel.lies, "anthropic")
        if not key:
            raise CloudFehler("Für Claude ist kein Schlüssel hinterlegt.")
        verlauf, quellen, usd, rest = [dict(n) for n in nachrichten], {}, 0.0, suchen
        for n in verlauf:
            if bild := n.pop("bild", None):
                n["content"] = [{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": bild}}, {"type": "text", "text": n["content"]}]
        tools: list[dict] = [{"name": w.name, "description": w.beschreibung, "input_schema": w.parameter} for w in werkzeuge]
        nach_name = {w.name: w for w in werkzeuge}
        text = ""
        for runde in range(runden):
            if fortschritt:
                fortschritt("runde", "")
            t = list(tools)
            if rest > 0:
                t.append({"type": "web_search_20250305", "name": "web_search", "max_uses": rest,
                          "user_location": {"type": "approximate", "country": "DE", "timezone": "Europe/Berlin"}})
            koerper = {"model": modell, "max_tokens": max_aus, "system": system, "messages": verlauf,
                       "output_config": {"effort": muehe or ("low" if modell.startswith("claude-haiku") else "medium")}}
            if t:
                koerper["tools"] = t
            nr = self.kosten.reserviere(modell, schaetze(koerper), max_aus, max(0, rest), limit, zweck)
            try:
                d, kopf = None, {"x-api-key": key, "anthropic-version": "2023-06-01"}
                if fortschritt:
                    async with self._http.stream("POST", ADRESSE, json={**koerper, "stream": True}, headers=kopf) as r:
                        if r.status_code == 200:
                            d = await sammle_claude(r, fortschritt) if "event-stream" in r.headers.get("content-type", "") else json.loads(await r.aread())
                else:
                    r = await self._http.post(ADRESSE, json=koerper, headers=kopf)
            except (httpx.ConnectError, httpx.ConnectTimeout) as f:
                self.kosten.verwerfe(nr)
                raise CloudFehler("Claude ist gerade nicht erreichbar.") from f
            except httpx.HTTPError as f:      # Antwort verloren: Reservierung bleibt vorsichtshalber stehen
                raise CloudFehler("Die Verbindung zu Claude ist abgebrochen.") from f
            if r.status_code != 200:
                self.kosten.verwerfe(nr)
                raise CloudFehler({401: "Der Claude-Schlüssel ist ungültig.", 403: "Der Claude-Schlüssel hat keine Berechtigung.",
                                   429: "Claude hat gerade zu viele Anfragen. Versuch es gleich noch einmal.",
                                   529: "Claude ist gerade überlastet."}.get(r.status_code, f"Claude meldet Fehler {r.status_code}."))
            d = d or r.json()
            u = d.get("usage", {})
            ein = sum(int(u.get(k) or 0) for k in ("input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"))
            gesucht = int((u.get("server_tool_use") or {}).get("web_search_requests") or 0)
            usd += self.kosten.buche(nr, modell, ein, int(u.get("output_tokens") or 0), gesucht)
            rest -= gesucht
            inhalt = d.get("content", [])
            for b in inhalt:
                if b.get("type") == "web_search_tool_result":
                    fremd = True
                for c in b.get("citations") or []:
                    if c.get("url", "").startswith("https://"):
                        quellen.setdefault(c["url"], c.get("title") or c["url"])
            neu = "".join(b.get("text", "") for b in inhalt if b.get("type") == "text").strip()
            text = neu or text
            grund = d.get("stop_reason")
            if grund == "refusal":
                raise CloudFehler("Dabei kann ich nicht helfen.")
            if grund == "pause_turn":
                verlauf.append({"role": "assistant", "content": inhalt})
                continue
            if grund != "tool_use":
                break
            verlauf.append({"role": "assistant", "content": inhalt})
            ergebnisse = []
            for b in inhalt:
                if b.get("type") != "tool_use":
                    continue
                w = nach_name.get(b["name"])
                if not w:
                    aus = "Dieses Werkzeug gibt es nicht."
                elif w.wirkt and fremd:       # Fremde Texte dürfen nie eine Aktion auslösen
                    aus = await w.gesperrt(b.get("input") or {})
                else:
                    aus = await w.rufe(b.get("input") or {})
                    fremd = fremd or w.fremd
                if not isinstance(aus, str):
                    return Ergebnis(text, _liste(quellen), usd, aus)
                ergebnisse.append({"type": "tool_result", "tool_use_id": b["id"], "content": aus[:12_000]})
            verlauf.append({"role": "user", "content": ergebnisse})
        if not text:
            raise CloudFehler("Claude hat keine Antwort geliefert.")
        return Ergebnis(text, _liste(quellen), usd)


def _liste(q: dict[str, str]) -> list[dict]:
    return [{"titel": t[:120], "url": u} for u, t in list(q.items())[:20]]
