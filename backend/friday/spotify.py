"""Spotify über die offizielle Web-API. Anmeldung mit PKCE im eigenen Browser, ohne Client Secret.

Nötig sind Spotify Premium und eine eigene, kostenlose Client-ID (Regeln für persönliche Apps seit Februar 2026).
Was gerade läuft samt Cover kommt dagegen aus Windows und braucht keine Anmeldung.
"""
from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import secrets
import time
from urllib.parse import parse_qs, urlencode, urlsplit

import httpx

from . import schluessel

PORT = 43879
RUECK = f"http://127.0.0.1:{PORT}/callback"
KONTO, API = "https://accounts.spotify.com", "https://api.spotify.com/v1"
RECHTE = "user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative"


class SpotifyFehler(RuntimeError):
    """Text ist für den Benutzer gedacht."""


class Spotify:
    def __init__(self, http: httpx.AsyncClient | None = None):
        self._http = http or httpx.AsyncClient(timeout=12)
        self._zugriff, self._bis = "", 0.0
        self._server: asyncio.Server | None = None
        self._lock = asyncio.Lock()

    async def verbunden(self) -> bool:
        return bool(await asyncio.to_thread(schluessel.lies, "spotify"))

    # --- Anmeldung ----------------------------------------------------
    async def verbinde(self, client: str, fertig) -> str:
        """Startet den Empfang auf 127.0.0.1 und gibt die Anmeldeadresse zurück. `fertig(fehler | None)` kommt danach."""
        if not client:
            raise SpotifyFehler("Bitte zuerst die Client-ID eintragen.")
        await self.schliesse()
        pruefer, zustand = secrets.token_urlsafe(64), secrets.token_urlsafe(24)
        aufgabe = base64.urlsafe_b64encode(hashlib.sha256(pruefer.encode()).digest()).rstrip(b"=").decode()

        async def empfange(leser: asyncio.StreamReader, schreiber: asyncio.StreamWriter) -> None:
            fehler, zeigen = None, True
            try:
                zeile = (await asyncio.wait_for(leser.readline(), 5)).decode("latin-1").split(" ")
                teil = urlsplit(zeile[1] if len(zeile) > 1 else "")
                w = {k: v[0] for k, v in parse_qs(teil.query).items()}
                if teil.path != "/callback" or not secrets.compare_digest(w.get("state", ""), zustand):
                    zeigen = False
                    schreiber.write(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                    return
                if "code" not in w:
                    fehler = "Die Spotify-Anmeldung wurde abgebrochen."
                else:
                    try:
                        await self._hole_token({"grant_type": "authorization_code", "code": w["code"], "redirect_uri": RUECK,
                                                "client_id": client, "code_verifier": pruefer}, client)
                    except SpotifyFehler as f:
                        fehler = str(f)
                text = (fehler or "Spotify ist verbunden.") + " Du kannst dieses Fenster schließen."
                seite = f"<!doctype html><meta charset=utf-8><title>F.R.I.D.A.Y.</title><body style='background:#0a1226;color:#dbe9ff;font:20px system-ui;padding:15vh 10vw'>{text}".encode()
                schreiber.write(b"HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: %d\r\nConnection: close\r\n\r\n" % len(seite) + seite)
            except (asyncio.TimeoutError, ConnectionError, ValueError, IndexError):
                zeigen = False
            finally:
                try:
                    await schreiber.drain()
                    schreiber.close()
                except ConnectionError:
                    pass
                if zeigen:
                    if self._server:
                        self._server.close()
                        self._server = None
                    await fertig(fehler)
        try:
            self._server = await asyncio.start_server(empfange, "127.0.0.1", PORT)
        except OSError as f:
            raise SpotifyFehler(f"Der Anschluss {PORT} ist belegt. Schließe das andere Programm und versuche es noch einmal.") from f
        asyncio.get_running_loop().call_later(300, lambda s=self._server: s.close())
        return f"{KONTO}/authorize?" + urlencode({"client_id": client, "response_type": "code", "redirect_uri": RUECK, "state": zustand,
                                                  "scope": RECHTE, "code_challenge_method": "S256", "code_challenge": aufgabe})

    async def schliesse(self) -> None:
        if self._server:
            self._server.close()
            self._server = None

    async def _hole_token(self, felder: dict, client: str) -> None:
        try:
            r = await self._http.post(f"{KONTO}/api/token", data=felder)
        except httpx.HTTPError as f:
            raise SpotifyFehler("Spotify ist gerade nicht erreichbar.") from f
        if r.status_code != 200:
            if felder["grant_type"] == "refresh_token" and r.status_code in (400, 401):
                await asyncio.to_thread(schluessel.setze, "spotify", "")
                raise SpotifyFehler("Die Spotify-Anmeldung ist abgelaufen. Bitte im Zahnrad neu verbinden.")
            raise SpotifyFehler("Spotify hat die Anmeldung abgelehnt. Bitte Client-ID und Redirect-URI prüfen.")
        d = r.json()
        self._zugriff, self._bis = d["access_token"], time.time() + int(d.get("expires_in", 3600)) - 60
        if neu := d.get("refresh_token"):
            if not await asyncio.to_thread(schluessel.setze, "spotify", json.dumps({"client": client, "refresh": neu})):
                raise SpotifyFehler("Der sichere Speicher von Windows ist nicht verfügbar.")

    async def _ruf(self, art: str, pfad: str, **k) -> dict:
        roh = await asyncio.to_thread(schluessel.lies, "spotify")
        if not roh:
            raise SpotifyFehler("Spotify ist noch nicht verbunden. Das geht im Zahnrad unter Konten und Geräte.")
        async with self._lock:
            if time.time() > self._bis:
                z = json.loads(roh)
                await self._hole_token({"grant_type": "refresh_token", "refresh_token": z["refresh"], "client_id": z["client"]}, z["client"])
        try:
            r = await self._http.request(art, API + pfad, headers={"Authorization": f"Bearer {self._zugriff}"}, **k)
        except httpx.HTTPError as f:
            raise SpotifyFehler("Spotify ist gerade nicht erreichbar.") from f
        if r.status_code >= 400:
            grund = ""
            try:
                grund = str((r.json().get("error") or {}).get("reason", ""))
            except (ValueError, AttributeError):
                pass
            if r.status_code == 401:
                self._bis = 0
            raise SpotifyFehler("Kein Gerät spielt Spotify. Öffne zuerst die Spotify-App." if grund == "NO_ACTIVE_DEVICE" or r.status_code == 404 and "/player" in pfad else
                                "Dafür verlangt Spotify Premium." if grund == "PREMIUM_REQUIRED" else
                                "Spotify erlaubt das mit deiner App nicht. Premium und die Nutzerliste der App prüfen." if r.status_code == 403 else
                                "Spotify bremst gerade. Versuch es gleich noch einmal." if r.status_code == 429 else f"Spotify meldet Fehler {r.status_code}.")
        return r.json() if r.content and "json" in r.headers.get("content-type", "") else {}

    # --- Abspielen ----------------------------------------------------
    async def _geraet(self) -> str:
        g = (await self._ruf("GET", "/me/player/devices")).get("devices") or []
        g = [x for x in g if x.get("id") and not x.get("is_restricted")]
        if not g:
            raise SpotifyFehler("Kein Gerät spielt Spotify. Öffne zuerst die Spotify-App.")
        return next((x for x in g if x.get("is_active")), next((x for x in g if x.get("type") == "Computer"), g[0]))["id"]

    async def suche(self, text: str, art: str = "track") -> dict | None:
        d = await self._ruf("GET", "/search", params={"q": text, "type": art, "limit": 5})
        return next((x for x in (d.get(art + "s") or {}).get("items") or [] if x), None)

    async def eigene_playlist(self, name: str) -> dict | None:
        from .programme import aehnlich
        liste = (await self._ruf("GET", "/me/playlists", params={"limit": 50})).get("items") or []
        beste = max((x for x in liste if x), key=lambda x: aehnlich(name, x.get("name", "")), default=None)
        return beste if beste and aehnlich(name, beste.get("name", "")) >= .6 else None

    async def spiele(self, x: dict) -> None:
        koerper = {"uris": [x["uri"]]} if x["uri"].startswith("spotify:track:") else {"context_uri": x["uri"]}
        await self._ruf("PUT", "/me/player/play", params={"device_id": await self._geraet()}, json=koerper)
