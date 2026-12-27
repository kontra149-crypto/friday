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
    "papierkorb": Programm("Papierkorb", "shell:RecycleBinFolder", "uri"),
    "windows einstellungen": Programm("Windows-Einstellungen", "ms-settings:", "uri"),
    "systemeinstellungen": Programm("Windows-Einstellungen", "ms-settings:", "uri"),
}
# Meint immer die Seite, außer ein Programm heißt genauso.
WEBSEITEN = {
    "google": "https://www.google.de", "youtube": "https://www.youtube.com", "wikipedia": "https://de.wikipedia.org",
    "gmail": "https://mail.google.com", "google maps": "https://maps.google.de", "google drive": "https://drive.google.com", "google fotos": "https://photos.google.com",
    "google kalender": "https://calendar.google.com", "youtube music": "https://music.youtube.com", "youtube studio": "https://studio.youtube.com",
    # Filme, Serien, Streams
    "netflix": "https://www.netflix.com", "twitch": "https://www.twitch.tv", "kick": "https://kick.com",
    "disney plus": "https://www.disneyplus.com", "disney": "https://www.disneyplus.com",
    "prime video": "https://www.primevideo.com", "amazon prime": "https://www.primevideo.com", "amazon prime video": "https://www.primevideo.com", "prime": "https://www.primevideo.com",
    "wow": "https://www.wowtv.de", "wow tv": "https://www.wowtv.de", "sky": "https://www.sky.de", "sky go": "https://skygo.sky.de", "dazn": "https://www.dazn.com",
    "rtl plus": "https://plus.rtl.de", "rtl": "https://plus.rtl.de", "joyn": "https://www.joyn.de", "paramount plus": "https://www.paramountplus.com", "paramount": "https://www.paramountplus.com",
    "hbo max": "https://www.hbomax.com", "apple tv": "https://tv.apple.com", "apple tv plus": "https://tv.apple.com", "crunchyroll": "https://www.crunchyroll.com", "magenta tv": "https://www.magenta.tv",
    "ard mediathek": "https://www.ardmediathek.de", "ard": "https://www.ardmediathek.de", "zdf": "https://www.zdf.de", "zdf mediathek": "https://www.zdf.de", "arte": "https://www.arte.tv/de/",
    "soundcloud": "https://soundcloud.com",
    # Einkaufen und Bezahlen
    "amazon": "https://www.amazon.de", "ebay": "https://www.ebay.de", "kleinanzeigen": "https://www.kleinanzeigen.de", "ebay kleinanzeigen": "https://www.kleinanzeigen.de",
    "paypal": "https://www.paypal.com", "idealo": "https://www.idealo.de", "geizhals": "https://geizhals.de", "ikea": "https://www.ikea.com/de/de/", "otto": "https://www.otto.de", "zalando": "https://www.zalando.de",
    "media markt": "https://www.mediamarkt.de", "saturn": "https://www.saturn.de", "alternate": "https://www.alternate.de", "mindfactory": "https://www.mindfactory.de", "temu": "https://www.temu.com",
    # Netzwerke
    "facebook": "https://www.facebook.com", "instagram": "https://www.instagram.com", "insta": "https://www.instagram.com", "tiktok": "https://www.tiktok.com", "reddit": "https://www.reddit.com",
    "twitter": "https://x.com", "x": "https://x.com", "threads": "https://www.threads.com", "bluesky": "https://bsky.app", "pinterest": "https://www.pinterest.de", "linkedin": "https://www.linkedin.com",
    # Nachrichten und Auskunft
    "tagesschau": "https://www.tagesschau.de", "spiegel": "https://www.spiegel.de", "ntv": "https://www.n-tv.de", "heise": "https://www.heise.de", "kicker": "https://www.kicker.de", "chefkoch": "https://www.chefkoch.de",
    "web de": "https://web.de", "gmx": "https://www.gmx.net", "deepl": "https://www.deepl.com/de/translator",
    # Entwickeln, 3D-Druck, KI
    "github": "https://github.com", "google play console": "https://play.google.com/console", "play console": "https://play.google.com/console", "play store": "https://play.google.com/store",
    "firebase": "https://console.firebase.google.com", "stack overflow": "https://stackoverflow.com", "pub dev": "https://pub.dev", "figma": "https://www.figma.com",
    "makerworld": "https://makerworld.com", "printables": "https://www.printables.com", "thingiverse": "https://www.thingiverse.com",
    "gemini": "https://gemini.google.com", "elevenlabs": "https://elevenlabs.io",
}
# Hier geht das installierte Programm vor. Fehlt es, öffnet sich die Seite.
IM_BROWSER = {
    "spotify": "https://open.spotify.com", "discord": "https://discord.com/app", "whatsapp": "https://web.whatsapp.com", "telegram": "https://web.telegram.org",
    "chatgpt": "https://chatgpt.com", "claude": "https://claude.ai", "outlook": "https://outlook.live.com", "steam": "https://store.steampowered.com", "epic games": "https://store.epicgames.com/de/",
    "microsoft teams": "https://teams.microsoft.com", "onedrive": "https://onedrive.live.com", "canva": "https://www.canva.com",
}
SEITENSUCHE = {
    "https://www.youtube.com": "https://www.youtube.com/results?search_query=", "https://www.twitch.tv": "https://www.twitch.tv/search?term=",
    "https://www.netflix.com": "https://www.netflix.com/search?q=", "https://www.amazon.de": "https://www.amazon.de/s?k=", "https://www.ebay.de": "https://www.ebay.de/sch/i.html?_nkw=",
    "https://www.primevideo.com": "https://www.primevideo.com/search?phrase=", "https://www.reddit.com": "https://www.reddit.com/search/?q=", "https://github.com": "https://github.com/search?q=",
    "https://www.idealo.de": "https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=", "https://maps.google.de": "https://www.google.com/maps/search/",
    "https://makerworld.com": "https://makerworld.com/de/search/models?keyword=", "https://www.printables.com": "https://www.printables.com/search/models?q=",
    "https://music.youtube.com": "https://music.youtube.com/search?q=",
}
BROWSER = {
    "spotify": "https://open.spotify.com", "discord": "https://discord.com/app", "whatsapp": "https://web.whatsapp.com", "twitch": "https://www.twitch.tv",
    "amazon": "https://www.amazon.de", "ebay": "https://www.ebay.de", "kleinanzeigen": "https://www.kleinanzeigen.de", "paypal": "https://www.paypal.com",
    "facebook": "https://www.facebook.com", "instagram": "https://www.instagram.com", "tiktok": "https://www.tiktok.com", "reddit": "https://www.reddit.com",
    "github": "https://github.com", "chatgpt": "https://chatgpt.com", "claude": "https://claude.ai", "gemini": "https://gemini.google.com",
    "elevenlabs": "https://elevenlabs.io", "disney plus": "https://www.disneyplus.com", "prime video": "https://www.primevideo.com",
    "gmx": "https://www.gmx.net", "outlook": "https://outlook.live.com", "youtube music": "https://music.youtube.com", "makerworld": "https://makerworld.com",
}
BROWSER = {"chrome": "Google Chrome", "google chrome": "Google Chrome", "edge": "Microsoft Edge", "microsoft edge": "Microsoft Edge", "firefox": "Firefox",
           "mozilla firefox": "Firefox", "opera": "Opera", "opera gx": "Opera", "brave": "Brave", "vivaldi": "Vivaldi"}
DATEI = (".exe", ".pdf", ".txt", ".docx", ".doc", ".xlsx", ".zip", ".png", ".jpg", ".mp3", ".mp4", ".py", ".js", ".html", ".lnk", ".bat", ".cmd")


def webadresse(name: str, browser: bool = False) -> str | None:
    """Adresse zu einem gesprochenen Seitennamen. „You Tube“, „YouTube.com“ und „Disney+“ sind auch gemeint. browser: auch Seiten, bei denen sonst das Programm vorgeht, und ganze Adressen."""
    t = re.sub(r"\s+punkt\s+", ".", name.strip().lower())
    t = re.sub(r"(?<=\w)\s*\+$", " plus", t)
    kurz = norm(re.sub(r"\.(?:com|de|tv)$", "", t)).replace(" ", "")
    for k, url in (WEBSEITEN | (IM_BROWSER if browser else {})).items():
        if k.replace(" ", "") == kurz:
            return url
    return f"https://{t}" if browser and re.fullmatch(r"(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,12}", t) and not t.endswith(DATEI) else None


def verhoerte_seite(name: str) -> tuple[str, str] | None:
    """(Name, Adresse), wenn ein Seitenname nur leicht falsch ankam, etwa „Disnay Plus“ oder „Twitsch“."""
    kurz = norm(re.sub(r"\s*\+$", " plus", name.strip())).replace(" ", "")
    if len(kurz) < 5:
        return None
    alle = WEBSEITEN | IM_BROWSER
    wert, k = max((difflib.SequenceMatcher(None, kurz, k.replace(" ", "")).ratio(), k) for k in alle)
    return (" ".join(w.capitalize() for w in k.split()), alle[k]) if wert >= .85 else None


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
