"""Kalender-Abos (ICS), Postfach (IMAP, nur lesen) und Nachrichten (RSS). Alles kostenlos, nichts wird verändert."""
from __future__ import annotations

import email
import email.policy
import html
import imaplib
import re
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta

import httpx

from .wissen import AGENT, Nichts


class Extern:
    def __init__(self, http: httpx.AsyncClient | None = None):
        self._http = http or httpx.AsyncClient(timeout=15, headers=AGENT, follow_redirects=True)

    async def _hole(self, url: str) -> bytes:
        r = await self._http.get(url)
        r.raise_for_status()
        if len(r.content) > 8_000_000:
            raise ValueError("zu groß")
        return r.content

    # Kalender ----------------------------------------------------------
    async def termine(self, adressen: list[str], tage: int = 14) -> tuple[list[dict], int]:
        """Termine der nächsten Tage in Ortszeit und die Zahl der Kalender, die nicht lesbar waren."""
        import asyncio

        alle, kaputt = [], 0
        for a in adressen:
            url = a.strip().replace("webcal://", "https://")
            if not url.startswith("https://"):
                kaputt += 1
                continue
            try:
                alle += await asyncio.to_thread(lies_ics, await self._hole(url), tage)
            except Exception:       # fremde Dateien: jeder Lesefehler betrifft nur diesen Kalender
                kaputt += 1
        return sorted(alle, key=lambda t: t["at"])[:200], kaputt

    # Nachrichten -------------------------------------------------------
    async def nachrichten(self, feeds: list[str], anzahl: int = 5) -> list[dict]:
        liste = []
        for f in feeds[:6]:
            try:
                wurzel = ET.fromstring(await self._hole(f))
            except (httpx.HTTPError, ValueError, ET.ParseError):
                continue
            for i in wurzel.iter("item"):
                titel, link = (i.findtext("title") or "").strip(), (i.findtext("link") or "").strip()
                if titel and link.startswith("http"):
                    text = html.unescape(re.sub(r"<[^>]+>", " ", i.findtext("description") or ""))
                    liste.append({"titel": html.unescape(titel), "url": link, "text": " ".join(text.split())[:300]})
                if len(liste) >= anzahl:
                    break
        if not liste:
            raise Nichts("Ich bekomme gerade keine Nachrichten.")
        return liste[:anzahl]


def lies_ics(daten: bytes, tage: int, jetzt: datetime | None = None) -> list[dict]:
    import icalendar
    import recurring_ical_events

    jetzt = jetzt or datetime.now()
    aus = []
    for t in recurring_ical_events.of(icalendar.Calendar.from_ical(daten)).between(min(jetzt - timedelta(hours=1), jetzt.replace(hour=0, minute=0, second=0, microsecond=0)), jetzt + timedelta(days=tage)):
        start = t["DTSTART"].dt
        ganz = isinstance(start, date) and not isinstance(start, datetime)
        if ganz:
            start = datetime.combine(start, datetime.min.time())
        elif start.tzinfo:
            start = start.astimezone().replace(tzinfo=None)
        if str(t.get("STATUS", "")).upper() != "CANCELLED":
            aus.append({"txt": str(t.get("SUMMARY", "Termin"))[:120], "at": start.strftime("%Y-%m-%dT%H:%M"), "ganz": ganz, "extern": True})
    return aus


# Postfach ----------------------------------------------------------------
GMX_HILFE = ("{0} lehnt die Anmeldung ab. Meistens ist dort der Zugriff über POP3 und IMAP noch aus. Das änderst du bei {0} in den E-Mail-Einstellungen "
             "unter POP3/IMAP Abruf. Mit Zwei-Faktor-Anmeldung brauchst du ein anwendungsspezifisches Passwort.")


def abgelehnt(host: str) -> str:
    for endung, name in ((".gmx.net", "GMX"), (".gmx.com", "GMX"), (".web.de", "WEB.DE")):
        if host.lower().endswith(endung):
            return GMX_HILFE.format(name)
    return "Das Postfach lehnt die Anmeldung ab. Meistens braucht es ein App-Passwort."


def lies_mails(host: str, benutzer: str, passwort: str, anzahl: int = 10) -> tuple[int, list[dict]]:
    """Ungelesene Mails. BODY.PEEK und readonly: nichts wird als gelesen markiert."""
    try:
        with imaplib.IMAP4_SSL(host, timeout=15) as m:
            m.login(benutzer, passwort)
            m.select("INBOX", readonly=True)
            _, d = m.search(None, "UNSEEN")
            nummern = d[0].split()
            mails = []
            for n in reversed(nummern[-anzahl:] if anzahl else []):
                _, teil = m.fetch(n, "(BODY.PEEK[]<0.60000>)")
                roh = next((x[1] for x in teil if isinstance(x, tuple)), b"")
                mails.append(lies_mail(roh))
            return len(nummern), mails
    except imaplib.IMAP4.abort as f:
        raise Nichts("Das Postfach hat die Verbindung abgebrochen. Versuch es gleich noch einmal.") from f
    except imaplib.IMAP4.error as f:
        raise Nichts(abgelehnt(host)) from f
    except UnicodeError as f:
        raise Nichts("Das Postfach nimmt auf diesem Weg kein Passwort mit Umlauten oder Sonderzeichen wie ß an.") from f
    except OSError as f:
        raise Nichts("Das Postfach ist nicht erreichbar.") from f


def lies_mail(roh: bytes) -> dict:
    n = email.message_from_bytes(roh, policy=email.policy.default)
    von = str(n.get("From", ""))
    m = re.match(r'\s*"?([^"<]+?)"?\s*<', von)
    text = ""
    try:
        teil = n.get_body(preferencelist=("plain", "html"))
        text = teil.get_content() if teil else ""
        if teil is not None and teil.get_content_type() == "text/html":
            text = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"(?is)<(style|script).*?</\1>", " ", text)))
    except (LookupError, ValueError, KeyError, AttributeError):
        pass
    return {"von": (m[1] if m else von)[:60].strip(), "betreff": str(n.get("Subject", "ohne Betreff"))[:150], "text": " ".join(text.split())[:1500]}
