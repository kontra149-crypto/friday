"""Wetter (Open-Meteo) und Wikipedia. Beides kostenlos und ohne Schlüssel."""
from __future__ import annotations

import re
import time
from datetime import date, timedelta
from urllib.parse import quote

import httpx

from . import __version__
from .sprache_de import TAGE

AGENT = {"User-Agent": f"FRIDAY-Desktop/{__version__} (persoenliche, private Assistentin)"}
WETTER = {0: "klar", 1: "überwiegend klar", 2: "teils bewölkt", 3: "bedeckt", 45: "neblig", 48: "neblig mit Reif",
          51: "leichter Niesel", 53: "Niesel", 55: "starker Niesel", 56: "gefrierender Niesel",
          57: "gefrierender Niesel", 61: "leichter Regen", 63: "Regen", 65: "starker Regen",
          66: "gefrierender Regen", 67: "gefrierender Regen", 71: "leichter Schneefall", 73: "Schneefall",
          75: "starker Schneefall", 77: "Schneegriesel", 80: "leichte Schauer", 81: "Schauer", 82: "heftige Schauer",
          85: "Schneeschauer", 86: "starke Schneeschauer", 95: "Gewitter", 96: "Gewitter mit Hagel",
          99: "schweres Gewitter mit Hagel"}


class Nichts(RuntimeError):
    """Kein Ergebnis. Der Text ist für den Benutzer gedacht."""


class Wissen:
    def __init__(self, http: httpx.AsyncClient | None = None):
        self._http = http or httpx.AsyncClient(timeout=10, headers=AGENT, follow_redirects=True)

        self.offline = False
        self._orte: dict[str, dict] = {}                 # Koordinaten ändern sich nicht
        self._lage: dict[tuple, tuple[float, dict]] = {}  # Vorhersagen, zehn Minuten gültig

    async def _json(self, url: str, **params) -> dict:
        if self.offline:
            raise Nichts("Der Offline-Modus ist an. Dafür brauche ich das Internet.")
        try:
            r = await self._http.get(url, params=params or None)
            r.raise_for_status()
            return r.json()
        except (httpx.HTTPError, ValueError) as f:
            raise Nichts("Ich bekomme gerade keine Verbindung zum Dienst.") from f

    async def wetter(self, ort: str, tag: int = 0) -> str:
        if not (p := self._orte.get(ort.lower())):
            geo = await self._json("https://geocoding-api.open-meteo.com/v1/search", count=1, language="de", name=ort)
            if not geo.get("results"):
                raise Nichts(f"Den Ort {ort} finde ich nicht.")
            p = self._orte[ort.lower()] = geo["results"][0]
        stelle = (p["latitude"], p["longitude"], date.today())
        seit, w = self._lage.get(stelle, (0.0, None))
        if self.offline or not w or time.monotonic() - seit > 600:
            w = await self._json("https://api.open-meteo.com/v1/forecast", latitude=p["latitude"], longitude=p["longitude"],
                                 current="temperature_2m,weather_code,wind_speed_10m", timezone="auto", forecast_days=10,
                                 daily="weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max")
            self._lage = {stelle: (time.monotonic(), w)}
        d = w["daily"]
        if tag >= len(d["weather_code"]):
            raise Nichts("So weit reicht die Wettervorhersage nicht.")
        hoch, tief, regen = (d[k][tag] for k in ("temperature_2m_max", "temperature_2m_min",
                                                 "precipitation_probability_max"))
        ende = f"{round(tief)} bis {round(hoch)} °C" + (f", Regenrisiko {round(regen)} %" if regen is not None else "")
        if tag:
            wann = ["", "Morgen", "Übermorgen"][tag] if tag < 3 else TAGE[(date.today() + timedelta(tag)).weekday()].capitalize()
            return f"{wann} in {p['name']}: {WETTER.get(d['weather_code'][tag], 'wechselhaft')}, {ende}."
        c = w["current"]
        return (f"In {p['name']} sind es {round(c['temperature_2m'])} °C, "
                f"{WETTER.get(c['weather_code'], 'wechselhaft')}. Heute {ende}.")

    async def wikipedia(self, begriff: str) -> dict:
        return (await self.wikipedia_mehrere(begriff, 1))[0]

    async def wikipedia_mehrere(self, begriff: str, anzahl: int) -> list[dict]:
        s = await self._json("https://de.wikipedia.org/w/api.php", action="query", list="search", srsearch=begriff,
                             srlimit=anzahl, format="json")
        treffer = s.get("query", {}).get("search", [])
        if not treffer:
            raise Nichts(f"Zu {begriff} finde ich auf Wikipedia nichts.")
        aus = []
        for t in treffer[:anzahl]:
            titel = t["title"]
            seite = quote(titel.replace(" ", "_"), safe="")
            z = await self._json("https://de.wikipedia.org/api/rest_v1/page/summary/" + seite)
            text = re.sub(r"\s*\([^()]*\)|\s*\[[^\]]*\]", "", z.get("extract") or "").strip()
            if text and z.get("type") != "disambiguation":
                aus.append({"titel": z.get("title", titel), "text": text,
                            "url": z.get("content_urls", {}).get("desktop", {}).get("page") or "https://de.wikipedia.org/wiki/" + seite})
        if not aus:
            raise Nichts(f"{treffer[0]['title']} ist auf Wikipedia mehrdeutig. Sag es etwas genauer.")
        return aus
