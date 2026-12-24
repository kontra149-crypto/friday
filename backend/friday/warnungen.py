"""Amtliche Warnungen des Deutschen Wetterdienstes und fertige Downloads. Beides kostenlos und ohne Anmeldung.

Warnungen kommen über Bright Sky (api.brightsky.dev), einen freien Zugang zu den offenen Daten des DWD. Nur für Deutschland.
"""
from __future__ import annotations

import os
import re
import sys
import time
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from .sprache_de import tag_text
from .wissen import Nichts, Wissen

STUFE = {"minor": 1, "moderate": 2, "severe": 3, "extreme": 4}
UNFERTIG = (".crdownload", ".part", ".partial", ".tmp", ".download", ".opdownload", ".!ut", ".aria2")


async def ort(wissen: Wissen, name: str) -> tuple[str, float, float]:
    geo = await wissen._json("https://geocoding-api.open-meteo.com/v1/search", count=1, language="de", name=name)
    if not geo.get("results"):
        raise Nichts(f"Den Ort {name} finde ich nicht.")
    p = geo["results"][0]
    return p["name"], p["latitude"], p["longitude"]


async def hole(wissen: Wissen, breite: float, laenge: float) -> list[dict]:
    """Gültige Warnungen, die schwerste zuerst."""
    d = await wissen._json("https://api.brightsky.dev/alerts", lat=breite, lon=laenge, tz="Europe/Berlin")
    jetzt, aus = datetime.now().astimezone(), []
    for a in d.get("alerts") or []:
        if a.get("status") == "test" or a.get("response_type") == "allclear":
            continue
        try:
            von = datetime.fromisoformat(a.get("onset") or a["effective"])
            bis = datetime.fromisoformat(a["expires"]) if a.get("expires") else None
        except (KeyError, ValueError):
            continue
        if bis and bis < jetzt:
            continue
        aus.append({"id": str(a.get("alert_id") or a.get("id")), "stufe": STUFE.get(a.get("severity") or "", 1), "was": str(a.get("event_de") or "Wetterwarnung"),
                    "von": von, "bis": bis, "titel": str(a.get("headline_de") or ""), "text": str(a.get("description_de") or ""), "rat": str(a.get("instruction_de") or "")})
    return sorted(aus, key=lambda x: (-x["stufe"], x["von"]))


def _schoen(was: str) -> str:
    """„SCHWERES GEWITTER“ → „Schweres Gewitter“."""
    return " ".join(w.capitalize() if w.isupper() and len(w) > 1 else w for w in was.split()) if was.isupper() else was


def satz(w: dict, name: str) -> str:
    jetzt = datetime.now()
    von = w["von"].astimezone().replace(tzinfo=None)
    bis = w["bis"].astimezone().replace(tzinfo=None) if w["bis"] else None
    wann = "ab sofort" if von <= jetzt else f"ab {tag_text(von, jetzt)} um {von:%H:%M} Uhr"
    ende = f" bis {tag_text(bis, jetzt)} um {bis:%H:%M} Uhr" if bis else ""
    kopf = "Achtung, Unwetterwarnung" if w["stufe"] >= 3 else "Wetterwarnung"
    return f"{kopf} für {name}: {_schoen(w['was'])}, {wann}{ende}."


# --- Downloads ------------------------------------------------------------
def download_ordner() -> Path:
    if sys.platform == "win32":
        import winreg

        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders") as k:
                return Path(os.path.expandvars(winreg.QueryValueEx(k, "{374DE290-123F-4565-9164-39C4925E467B}")[0]))
        except OSError:
            pass
    return Path.home() / "Downloads"


@dataclass
class Fertig:
    pfad: Path
    groesse: int
    lange: bool             # hat spürbar gedauert


class Downloads:
    """Vergleicht alle paar Sekunden den Ordner. Ein Download gilt als fertig, wenn seine Größe gleich bleibt."""

    GROSS = 20 * 2**20

    def __init__(self, ordner: Path | None = None):
        self.ordner = ordner or download_ordner()
        self._bekannt: set[str] | None = None
        self._wartet: dict[str, tuple[int, float]] = {}
        self._laeuft: dict[str, float] = {}         # unfertige Datei → seit wann

    def _lies(self) -> dict[str, int]:
        aus = {}
        try:
            with os.scandir(self.ordner) as liste:
                for x in liste:
                    try:
                        if x.is_file() and not x.name.startswith((".", "~")) and x.name.lower() != "desktop.ini":
                            aus[x.name] = x.stat().st_size
                    except OSError:
                        continue
        except OSError:
            pass
        return aus

    def pruefe(self) -> list[Fertig]:
        jetzt, da = time.monotonic(), self._lies()
        fertige = {n: g for n, g in da.items() if not n.lower().endswith(UNFERTIG)}
        for n in da:
            if n.lower().endswith(UNFERTIG):
                self._laeuft.setdefault(n, jetzt)
        if self._bekannt is None:                   # erster Blick: was schon da liegt, ist nicht neu
            self._bekannt = set(fertige)
            return []
        aus = []
        for n, g in fertige.items():
            if n in self._bekannt:
                continue
            alt = self._wartet.get(n)
            if g and alt and alt[0] == g and not any(l.startswith(n) for l in da if l.lower().endswith(UNFERTIG)):
                beginn = min([alt[1], *[s for l, s in self._laeuft.items() if l not in da]])
                aus.append(Fertig(self.ordner / n, g, jetzt - beginn > 20))
                self._bekannt.add(n)
                self._wartet.pop(n)
            else:
                self._wartet[n] = (g, alt[1] if alt else jetzt)
        if aus:
            self._laeuft = {l: s for l, s in self._laeuft.items() if l in da}
        self._bekannt &= set(fertige)               # gelöscht und neu geladen zählt wieder als neu
        self._wartet = {n: w for n, w in self._wartet.items() if n in fertige}
        return aus

    def letzte(self, anzahl: int = 5) -> list[Path]:
        dateien = []
        for n in self._lies():
            p = self.ordner / n
            try:
                if not n.lower().endswith(UNFERTIG):
                    dateien.append((p.stat().st_mtime, p))
            except OSError:
                continue
        return [p for _, p in sorted(dateien, reverse=True)[:anzahl]]


def sprechname(p: Path) -> str:
    return " ".join(re.sub(r"[_\-.+]+", " ", p.stem).split())[:60] or p.name[:60]
