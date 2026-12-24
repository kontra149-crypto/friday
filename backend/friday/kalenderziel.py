"""Trägt Termine in Google Kalender und Outlook ein.

Google: ein kleines Skript im eigenen Google-Konto des Benutzers (Apps Script). Dafür braucht es kein Google-Cloud-Projekt, und die
Anmeldung läuft nicht nach sieben Tagen ab, wie es bei privaten Testprojekten der Fall ist.
Outlook: Microsoft Graph mit Anmeldung im Browser (PKCE, ohne Geheimnis).
Ohne Einrichtung öffnen beide Kalender ein ausgefülltes Formular, das der Benutzer selbst speichert.
Geändert und gelöscht wird nur, was Friday selbst eingetragen hat.
"""
from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import re
import secrets
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, quote, urlencode, urlsplit

import httpx

from . import schluessel

NAMEN = {"google": "Google Kalender", "outlook": "Outlook", "google_link": "Google Kalender", "outlook_link": "Outlook"}
GOOGLE_URL = re.compile(r"https://script\.google\.com/(?:a/macros/[\w.-]+/|macros/)s/[\w-]{20,}/exec")
PORT = 43880
RUECK = f"http://localhost:{PORT}"
KONTO, GRAPH = "https://login.microsoftonline.com/common/oauth2/v2.0", "https://graph.microsoft.com/v1.0"
RECHTE = "offline_access Calendars.ReadWrite"

SKRIPT = """// F.R.I.D.A.Y. - traegt Termine in deinen Google Kalender ein.
// Der Schluessel ist geheim: Wer ihn und die Web-App-Adresse kennt, kann Termine eintragen.
const SCHLUESSEL = '%s';

function doPost(e) {
  const aus = x => ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.schluessel !== SCHLUESSEL) return aus({fehler: 'schluessel'});
    const kalender = CalendarApp.getDefaultCalendar();
    if (d.art === 'test') return aus({ok: true, name: kalender.getName()});
    if (d.art === 'neu') {
      const t = d.ganz ? kalender.createAllDayEvent(d.titel, new Date(d.jahr, d.monat - 1, d.tag))
                       : kalender.createEvent(d.titel, new Date(d.start), new Date(d.ende));
      t.setTag('friday', '1');
      return aus({ok: true, id: t.getId()});
    }
    const t = kalender.getEventById(d.id);
    if (!t) return aus({fehler: 'weg'});
    if (t.getTag('friday') !== '1') return aus({fehler: 'fremd'});
    if (d.art === 'loeschen') t.deleteEvent();
    else if (d.art === 'aendern') t.setTime(new Date(d.start), new Date(d.ende));
    else return aus({fehler: 'art'});
    return aus({ok: true});
  } catch (f) {
    return aus({fehler: String(f)});
  }
}

// Einmal ausfuehren, damit Google nach der Erlaubnis fragt.
function erlauben() { CalendarApp.getDefaultCalendar().getName(); }
"""


class KalenderFehler(RuntimeError):
    """Text ist für den Benutzer gedacht."""


def _utc(ziel: datetime) -> datetime:
    return ziel.astimezone(timezone.utc)


def formular(ziel: str, titel: str, start: datetime, minuten: int, ganz: bool) -> str:
    """Adresse eines ausgefüllten Termin-Formulars. Gespeichert wird erst, wenn der Benutzer dort klickt."""
    ende = start + timedelta(minutes=minuten)
    if ziel == "google_link":
        if ganz:
            zeit = f"{start:%Y%m%d}/{start + timedelta(days=1):%Y%m%d}"
        else:
            zeit = f"{_utc(start):%Y%m%dT%H%M%SZ}/{_utc(ende):%Y%m%dT%H%M%SZ}"
        return "https://calendar.google.com/calendar/render?" + urlencode({"action": "TEMPLATE", "text": titel, "dates": zeit}, quote_via=quote)
    w = {"path": "/calendar/action/compose", "rru": "addevent", "subject": titel}
    if ganz:
        w |= {"startdt": f"{start:%Y-%m-%d}", "enddt": f"{start + timedelta(days=1):%Y-%m-%d}", "allday": "true"}
    else:
        w |= {"startdt": f"{_utc(start):%Y-%m-%dT%H:%M:%SZ}", "enddt": f"{_utc(ende):%Y-%m-%dT%H:%M:%SZ}"}
    return "https://outlook.live.com/calendar/0/deeplink/compose?" + urlencode(w, quote_via=quote)


class KalenderZiel:
    def __init__(self, http: httpx.AsyncClient | None = None):
        self._http = http or httpx.AsyncClient(timeout=30, follow_redirects=True)
        self._zugriff, self._bis = "", 0.0
        self._lock = asyncio.Lock()
        self._server: list[asyncio.Server] = []
        self._neu_geheim = ""

    async def verbunden(self, ziel: str) -> bool:
        return bool(await asyncio.to_thread(schluessel.lies, {"google": "google_kalender", "outlook": "outlook"}[ziel]))

    # --- Gemeinsame Aufrufe -------------------------------------------
    async def neu(self, ziel: str, titel: str, start: datetime, minuten: int, ganz: bool) -> str:
        """Gibt die Kennung des Termins zurück. Erfolg heißt: der Kalender hat ihn bestätigt."""
        if ziel == "google":
            d = await self._google({"art": "neu", "titel": titel, "ganz": ganz, "jahr": start.year, "monat": start.month, "tag": start.day,
                                    **self._ms(start, minuten)})
            if not d.get("id"):
                raise KalenderFehler("Google hat den Termin nicht bestätigt.")
            return str(d["id"])
        d = await self._graph("POST", "/me/events", {"subject": titel, "isAllDay": ganz, **self._zeiten(start, minuten, ganz)})
        if not d.get("id"):
            raise KalenderFehler("Outlook hat den Termin nicht bestätigt.")
        return str(d["id"])

    async def aendere(self, ziel: str, kennung: str, start: datetime, minuten: int) -> None:
        if ziel == "google":
            await self._google({"art": "aendern", "id": kennung, **self._ms(start, minuten)})
        else:
            await self._graph("PATCH", "/me/events/" + quote(kennung, safe=""), {"isAllDay": False, **self._zeiten(start, minuten, False)})

    async def loesche(self, ziel: str, kennung: str) -> None:
        if ziel == "google":
            await self._google({"art": "loeschen", "id": kennung})
        else:
            await self._graph("DELETE", "/me/events/" + quote(kennung, safe=""))

    @staticmethod
    def _ms(start: datetime, minuten: int) -> dict:
        s = int(_utc(start).timestamp() * 1000)
        return {"start": s, "ende": s + minuten * 60_000}

    @staticmethod
    def _zeiten(start: datetime, minuten: int, ganz: bool) -> dict:
        if ganz:
            a = start.replace(hour=0, minute=0, second=0, microsecond=0)
            b = a + timedelta(days=1)
        else:
            a, b = _utc(start), _utc(start + timedelta(minutes=minuten))
        return {"start": {"dateTime": f"{a:%Y-%m-%dT%H:%M:%S}", "timeZone": "UTC"}, "end": {"dateTime": f"{b:%Y-%m-%dT%H:%M:%S}", "timeZone": "UTC"}}

    # --- Google -------------------------------------------------------
    def google_skript(self) -> str:
        """Neues Skript mit frischem Schlüssel. Gültig wird es erst, wenn die Adresse eingetragen und geprüft ist."""
        self._neu_geheim = secrets.token_urlsafe(32)
        return SKRIPT % self._neu_geheim

    async def google_verbinden(self, url: str) -> str:
        """Prüft die Adresse und speichert sie. Gibt den Namen des Kalenders zurück."""
        url = url.strip()
        if not GOOGLE_URL.fullmatch(url):
            raise KalenderFehler("Das ist nicht die Adresse der Web-App. Sie beginnt mit https://script.google.com und endet mit /exec.")
        if not self._neu_geheim:
            raise KalenderFehler("Kopiere zuerst das Skript, damit der Schlüssel dazu passt.")
        zugang = {"url": url, "schluessel": self._neu_geheim}
        d = await self._google({"art": "test"}, zugang)
        if not await asyncio.to_thread(schluessel.setze, "google_kalender", json.dumps(zugang)):
            raise KalenderFehler("Der sichere Speicher von Windows ist nicht verfügbar.")
        self._neu_geheim = ""
        return str(d.get("name") or "Google Kalender")

    async def _google(self, koerper: dict, zugang: dict | None = None) -> dict:
        if zugang is None:
            roh = await asyncio.to_thread(schluessel.lies, "google_kalender")
            if not roh:
                raise KalenderFehler("Google Kalender ist noch nicht verbunden. Das geht im Zahnrad unter Konten und Geräte.")
            zugang = json.loads(roh)
        try:
            r = await self._http.post(zugang["url"], content=json.dumps({**koerper, "schluessel": zugang["schluessel"]}), headers={"Content-Type": "application/json"})
        except httpx.HTTPError as f:
            raise KalenderFehler("Google Kalender ist gerade nicht erreichbar.") from f
        try:
            d = r.json()
        except ValueError as f:         # Anmeldeseite statt Antwort
            raise KalenderFehler("Google lässt mich nicht an das Skript. Stelle beim Bereitstellen „Zugriff: Jeder“ ein.") from f
        fehler = d.get("fehler") if isinstance(d, dict) else "unbekannt"
        if fehler or not d.get("ok"):
            raise KalenderFehler({"schluessel": "Der Schlüssel im Google-Skript passt nicht. Bitte das Skript neu kopieren und neu bereitstellen.",
                                  "weg": "Den Termin gibt es in Google Kalender nicht mehr.",
                                  "fremd": "Diesen Termin habe nicht ich eingetragen."}.get(str(fehler), "Google Kalender meldet einen Fehler."))
        return d

    # --- Outlook ------------------------------------------------------
    async def outlook_verbinden(self, client: str, fertig) -> str:
        """Startet den Empfang auf diesem Computer und gibt die Anmeldeadresse zurück. `fertig(fehler | None)` kommt danach."""
        if not client:
            raise KalenderFehler("Bitte zuerst die Anwendungs-ID eintragen.")
        await self.schliesse()
        pruefer, zustand = secrets.token_urlsafe(64), secrets.token_urlsafe(24)
        aufgabe = base64.urlsafe_b64encode(hashlib.sha256(pruefer.encode()).digest()).rstrip(b"=").decode()

        async def empfange(leser: asyncio.StreamReader, schreiber: asyncio.StreamWriter) -> None:
            fehler, zeigen = None, False
            try:
                zeile = (await asyncio.wait_for(leser.readline(), 5)).decode("latin-1").split(" ")
                teil = urlsplit(zeile[1] if len(zeile) > 1 else "")
                w = {k: v[0] for k, v in parse_qs(teil.query).items()}
                if teil.path != "/" or not secrets.compare_digest(w.get("state", ""), zustand):
                    schreiber.write(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                    return
                zeigen = True
                if "code" not in w:
                    fehler = "Die Outlook-Anmeldung wurde abgebrochen."
                else:
                    try:
                        await self._token({"grant_type": "authorization_code", "code": w["code"], "redirect_uri": RUECK, "code_verifier": pruefer}, client)
                    except KalenderFehler as f:
                        fehler = str(f)
                text = (fehler or "Outlook ist verbunden.") + " Du kannst dieses Fenster schließen."
                seite = f"<!doctype html><meta charset=utf-8><title>F.R.I.D.A.Y.</title><body style='background:#0a1226;color:#dbe9ff;font:20px system-ui;padding:15vh 10vw'>{text}".encode()
                schreiber.write(b"HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: %d\r\nConnection: close\r\n\r\n" % len(seite) + seite)
            except (asyncio.TimeoutError, ConnectionError, ValueError, IndexError):
                pass
            finally:
                try:
                    await schreiber.drain()
                    schreiber.close()
                except ConnectionError:
                    pass
                if zeigen:
                    await self.schliesse()
                    await fertig(fehler)
        try:
            self._server.append(await asyncio.start_server(empfange, "127.0.0.1", PORT))
        except OSError as f:
            raise KalenderFehler(f"Der Anschluss {PORT} ist belegt. Schließe das andere Programm und versuche es noch einmal.") from f
        try:                            # „localhost“ meint in manchen Browsern zuerst ::1
            self._server.append(await asyncio.start_server(empfange, "::1", PORT))
        except OSError:
            pass
        meine = list(self._server)
        asyncio.get_running_loop().call_later(300, lambda: [s.close() for s in meine])
        return f"{KONTO}/authorize?" + urlencode({"client_id": client, "response_type": "code", "redirect_uri": RUECK, "state": zustand, "scope": RECHTE,
                                                  "response_mode": "query", "code_challenge_method": "S256", "code_challenge": aufgabe})

    async def schliesse(self) -> None:
        for s in self._server:
            s.close()
        self._server.clear()

    async def _token(self, felder: dict, client: str) -> None:
        try:
            r = await self._http.post(f"{KONTO}/token", data={**felder, "client_id": client, "scope": RECHTE})
        except httpx.HTTPError as f:
            raise KalenderFehler("Microsoft ist gerade nicht erreichbar.") from f
        if r.status_code != 200:
            if felder["grant_type"] == "refresh_token" and r.status_code in (400, 401):
                await asyncio.to_thread(schluessel.setze, "outlook", "")
                raise KalenderFehler("Die Outlook-Anmeldung ist abgelaufen. Bitte im Zahnrad neu verbinden.")
            raise KalenderFehler("Microsoft hat die Anmeldung abgelehnt. Bitte Anwendungs-ID und Umleitungs-URI prüfen.")
        d = r.json()
        self._zugriff, self._bis = d["access_token"], time.time() + int(d.get("expires_in", 3600)) - 60
        if neu := d.get("refresh_token"):
            if not await asyncio.to_thread(schluessel.setze, "outlook", json.dumps({"client": client, "refresh": neu})):
                raise KalenderFehler("Der sichere Speicher von Windows ist nicht verfügbar.")

    async def _graph(self, art: str, pfad: str, koerper: dict | None = None) -> dict:
        roh = await asyncio.to_thread(schluessel.lies, "outlook")
        if not roh:
            raise KalenderFehler("Outlook ist noch nicht verbunden. Das geht im Zahnrad unter Konten und Geräte.")
        async with self._lock:
            if time.time() > self._bis:
                z = json.loads(roh)
                await self._token({"grant_type": "refresh_token", "refresh_token": z["refresh"]}, z["client"])
        try:
            r = await self._http.request(art, GRAPH + pfad, headers={"Authorization": f"Bearer {self._zugriff}"}, json=koerper)
        except httpx.HTTPError as f:
            raise KalenderFehler("Outlook ist gerade nicht erreichbar.") from f
        if r.status_code >= 400:
            if r.status_code == 401:
                self._bis = 0
            raise KalenderFehler("Den Termin gibt es in Outlook nicht mehr." if r.status_code == 404 else
                                 "Outlook erlaubt das nicht. Bitte neu verbinden." if r.status_code in (401, 403) else
                                 "Outlook bremst gerade. Versuch es gleich noch einmal." if r.status_code == 429 else f"Outlook meldet Fehler {r.status_code}.")
        return r.json() if r.content else {}
