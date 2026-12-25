"""Findet Programme und Fenster auch bei ungenauen oder gesprochenen Namen."""
from __future__ import annotations

import difflib
import re
import time

from .datenbank import Datenbank
from .system import Fenster, Programm, System

# Gesprochener Name → üblicher Programmname. Keine festen Pfade.
SYNONYME = {
    "chrome": "google chrome", "edge": "microsoft edge", "browser": "microsoft edge", "vs code": "visual studio code",
    "code": "visual studio code", "explorer": "datei-explorer", "dateien": "datei-explorer",
    "taschenrechner": "rechner", "calculator": "rechner", "whats app": "whatsapp", "chat gpt": "chatgpt",
    "chatgpt": "chatgpt", "teams": "microsoft teams", "codex": "codex", "notepad": "editor",
}
EINGEBAUT = {
    "windows einstellungen": Programm("Windows-Einstellungen", "ms-settings:", "uri"),
    "systemeinstellungen": Programm("Windows-Einstellungen", "ms-settings:", "uri"),
}
WEBSEITEN = {
    "google": "https://www.google.de", "youtube": "https://www.youtube.com", "wikipedia": "https://de.wikipedia.org",
    "gmail": "https://mail.google.com", "google maps": "https://maps.google.de", "netflix": "https://www.netflix.com",
}
# Nur wenn ausdrücklich ein Browser genannt ist. Sonst geht das installierte Programm vor.
IM_BROWSER = {
    "spotify": "https://open.spotify.com", "discord": "https://discord.com/app", "whatsapp": "https://web.whatsapp.com", "twitch": "https://www.twitch.tv",
    "amazon": "https://www.amazon.de", "ebay": "https://www.ebay.de", "kleinanzeigen": "https://www.kleinanzeigen.de", "paypal": "https://www.paypal.com",
    "facebook": "https://www.facebook.com", "instagram": "https://www.instagram.com", "tiktok": "https://www.tiktok.com", "reddit": "https://www.reddit.com",
    "github": "https://github.com", "chatgpt": "https://chatgpt.com", "claude": "https://claude.ai", "gemini": "https://gemini.google.com",
    "elevenlabs": "https://elevenlabs.io", "disney plus": "https://www.disneyplus.com", "prime video": "https://www.primevideo.com",
    "gmx": "https://www.gmx.net", "outlook": "https://outlook.live.com", "youtube music": "https://music.youtube.com", "makerworld": "https://makerworld.com",
}
BROWSER = {"chrome": "Google Chrome", "google chrome": "Google Chrome", "edge": "Microsoft Edge", "microsoft edge": "Microsoft Edge", "firefox": "Firefox",
           "mozilla firefox": "Firefox", "opera": "Opera", "opera gx": "Opera", "brave": "Brave", "vivaldi": "Vivaldi"}


def webadresse(name: str, browser: bool = False) -> str | None:
    """Adresse zu einem gesprochenen Seitennamen. „You Tube“ und „YouTube.com“ meinen dasselbe wie „YouTube“."""
    kurz = re.sub(r"(?:com|de)$", "", norm(name).replace(" ", "")) if re.search(r"\.(?:com|de)$", name.strip(), re.I) else norm(name).replace(" ", "")
    for k, url in (WEBSEITEN | (IM_BROWSER if browser else {})).items():
        if k.replace(" ", "") == kurz:
            return url
    t = re.sub(r"\s+punkt\s+", ".", name.strip().lower())
    return f"https://{t}" if browser and re.fullmatch(r"(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,12}", t) else None
# Prozessnamen, die nicht dem Programmnamen entsprechen
PROZESSE = {"visual studio code": "code", "google chrome": "chrome", "microsoft edge": "msedge", "word": "winword",
            "powerpoint": "powerpnt", "datei explorer": "explorer", "microsoft teams": "ms teams"}


def norm(text: str) -> str:
    t = text.lower().replace("ß", "ss")
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue")):
        t = t.replace(a, b)
    return " ".join(re.sub(r"[^a-z0-9]+", " ", t).split())


def aehnlich(gesucht: str, name: str) -> float:
    a, b = norm(gesucht), norm(name)
    if not a or not b:
        return 0
    if a == b:
        return 1
    ae, be = a.replace(" ", ""), b.replace(" ", "")
    if ae == be:
        return .98
    if b.startswith(a + " ") or (len(ae) >= 4 and be.startswith(ae)):
        return .93 - min(.05, .001 * len(b))
    if f" {a} " in f" {b} ":
        return .88 - min(.05, .001 * len(b))
    r = difflib.SequenceMatcher(None, ae, be).ratio()
    return r * .9 if len(ae) >= 4 else 0


class Programme:
    def __init__(self, system: System, db: Datenbank):
        self.system, self.db = system, db
        self._liste: list[Programm] = []
        self._stand = 0.0

    def liste(self, neu: bool = False) -> list[Programm]:
        if neu or not self._liste or time.monotonic() - self._stand > 600:
            self._liste, self._stand = self.system.programme(), time.monotonic()
        return self._liste

    def aufloesen(self, name: str) -> str:
        n = name.strip().lower()
        n = re.sub(r"^(?:mein(?:e[nmr]?)?|de[nrm]|die|das|app|programm)\s+", "", n)
        n = re.sub(r"\s+(?:app|programm)$", "", n)
        n = self.db.aliase().get(n, n)
        return SYNONYME.get(n, n)

    def finde(self, name: str) -> tuple[Programm | None, list[Programm]]:
        """Bestes Programm, sonst Kandidaten für eine Rückfrage."""
        n = self.aufloesen(name)
        if p := EINGEBAUT.get(norm(n)):
            return p, []
        for versuch in (False, True):
            wertung = sorted(((aehnlich(n, p.name), p) for p in self.liste(neu=versuch)),
                             key=lambda x: (-x[0], len(x[1].name)))
            gut = [(w, p) for w, p in wertung if w >= .74]
            if gut:
                # Nur nachfragen, wenn wirklich mehrere gleich gut passen
                gleich = [p for w, p in gut if gut[0][0] - w < .004 and gut[0][0] < .97]
                return (None, gleich[:4]) if len(gleich) > 1 else (gut[0][1], [])
        return None, []

    def fenster(self, name: str) -> list[Fenster]:
        n = self.aufloesen(name)
        exe = PROZESSE.get(norm(n), norm(n))
        treffer = []
        for f in self.system.fenster():
            proz = norm(re.sub(r"\.exe$", "", f.prozess, flags=re.I))
            wert = max(aehnlich(exe, proz), aehnlich(n, f.titel.split(" - ")[-1]), aehnlich(n, f.titel) * .95)
            if wert >= .8:
                treffer.append((wert, f))
        if not treffer:
            return []
        beste = max(w for w, _ in treffer)
        return [f for w, f in treffer if beste - w < .1]
