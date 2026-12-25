import os
import sys
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from friday.befehle import Kontext
from friday.befehle_klug import KlugeBefehle
from friday.cloud import Claude
from friday.extern import Extern
from friday.gedaechtnis import Gedaechtnis
from friday.gehirn import Gehirn
from friday.kosten import Kosten
from friday.routinen import Routinen  # noqa: E402
from friday.datenbank import Datenbank  # noqa: E402
from friday.sicherheit import Freigaben  # noqa: E402
from friday.system import Fenster, Programm, System  # noqa: E402
from friday.wissen import Wissen  # noqa: E402


class TestSystem(System):
    """Verhält sich wie ein kleiner Windows-PC, ohne etwas Echtes anzufassen."""
    __test__ = False
    name = "Test"

    def __init__(self, musik=Path("/gibtsnicht")):
        self.offen: list[Fenster] = []
        self.laut, self.aktionen, self.musik = 50, [], musik
        self.startet_nicht: set[str] = set()
        self.schliesst_nicht: set[str] = set()

    def programme(self):
        return [Programm(n, n) for n in ("Discord", "Spotify", "WhatsApp", "Google Chrome", "Steam", "Rechner", "Outlook",
                                         "Outlook (classic)", "Visual Studio Code", "Microsoft Edge", "Datei-Explorer",
                                         "Word", "Excel", "Claude", "ChatGPT", "Editor", "Uno Spiel")]

    def starte(self, p):
        self.aktionen.append(("starte", p.name))
        if p.name not in self.startet_nicht:
            proz = {"Google Chrome": "chrome", "Visual Studio Code": "Code"}.get(p.name, p.name)
            self.offen.append(Fenster(len(self.offen) + 1, f"Start - {p.name}", proz + ".exe"))

    def fenster(self): return list(self.offen)
    def nach_vorn(self, f): self.aktionen.append(("vorn", f.prozess)); return True
    def minimiere(self, f): self.aktionen.append(("mini", f.prozess)); return True
    def maximiere(self, f): self.aktionen.append(("maxi", f.prozess)); return True

    def schliesse(self, f):
        self.aktionen.append(("zu", f.prozess))
        if f.prozess not in self.schliesst_nicht:
            self.offen.remove(f)

    def monitore(self): return [(0, 0, 2560, 1400), (-1920, 0, 1920, 1040)]
    def verschiebe(self, f, n): self.aktionen.append(("monitor", f.prozess, n)); return True

    def lautstaerke(self, prozent=None):
        if prozent is not None:
            self.laut = max(0, min(100, prozent))
        return self.laut

    def stumm(self, an): self.aktionen.append(("stumm", an)); return True
    def medientaste(self, t): self.aktionen.append(("taste", t))
    def sperren(self): self.aktionen.append(("sperren",)); return True
    def herunterfahren(self, s, neustart=False): self.aktionen.append(("neustart" if neustart else "aus", s)); return True
    def herunterfahren_abbrechen(self): self.aktionen.append(("abbruch",)); return True
    def energiesparen(self): self.aktionen.append(("schlaf",)); return True

    def helligkeit(self, p=None):
        self.hell = getattr(self, "hell", 50) if p is None else max(0, min(100, p))
        return self.hell

    def audiogeraete(self): return [("Lautsprecher (Realtek)", "a"), ("Kopfhörer (HyperX Cloud)", "b")]
    def waehle_audiogeraet(self, k): self.aktionen.append(("audio", k)); return True
    async def medien_aktuell(self): return getattr(self, "titel", None)
    def _oeffne_uri(self, u): self.aktionen.append(("entwurf", u))
    def oeffne_url(self, u): self.aktionen.append(("url", u)); return True
    def oeffne_im_browser(self, b, u): self.aktionen.append((b, u)); return b != "Opera"
    def musikordner(self): return self.musik


def netz(anfrage: httpx.Request) -> httpx.Response:
    u = str(anfrage.url)
    if "geocoding" in u:
        if "Nirgendwo" in u:
            return httpx.Response(200, json={})
        return httpx.Response(200, json={"results": [{"name": "Köln", "latitude": 50.9, "longitude": 6.9}]})
    if "open-meteo" in u:
        return httpx.Response(200, json={"current": {"temperature_2m": -2.4, "weather_code": 71, "wind_speed_10m": 9},
                                         "daily": {"weather_code": [71, 3, 0], "temperature_2m_max": [1.2, 4.6, 6],
                                                   "temperature_2m_min": [-3.4, 0, 1], "precipitation_probability_max": [80, 20, None]}})
    if "list=search" in u:
        return httpx.Response(200, json={"query": {"search": [] if "xyzzy" in u else [{"title": "Python (Programmiersprache)"}]}})
    if "summary" in u:
        return httpx.Response(200, json={"title": "Python (Programmiersprache)", "extract": "Python ([ˈpʰaɪθn̩]) ist eine universelle Programmiersprache. Sie ist gut lesbar.",
                                         "content_urls": {"desktop": {"page": "https://de.wikipedia.org/wiki/Python_(Programmiersprache)"}}})
    if "tagesschau" in u:
        return httpx.Response(200, content="<rss><channel><item><title>Erste &amp; Meldung</title><link>https://x.de/1</link><description>Text &lt;b&gt;eins&lt;/b&gt;</description></item></channel></rss>".encode())
    return httpx.Response(404)


@pytest.fixture(autouse=True)
def daten(tmp_path, monkeypatch):
    monkeypatch.setenv("FRIDAY_DATA", str(tmp_path / "daten"))
    monkeypatch.setenv("PYTHON_KEYRING_BACKEND", "keyring.backends.null.Keyring")
    os.environ.setdefault("FRIDAY_MODELLE", str(tmp_path / "keine"))


@pytest.fixture
def sys_():
    return TestSystem()


@pytest.fixture
def db(tmp_path):
    d = Datenbank(tmp_path / "t.db")
    yield d
    d.schliessen()


@pytest.fixture
def b(sys_, db):
    http = httpx.AsyncClient(transport=httpx.MockTransport(netz))
    x = KlugeBefehle(sys_, db, Freigaben(db), Wissen(http), Gehirn(http, Claude(Kosten(db), http)), Gedaechtnis(db), Routinen(db), Extern(http))
    x.warte = .1
    return x


@pytest.fixture
def frag(b):
    import asyncio
    schleife = asyncio.new_event_loop()

    def f(text, **k):
        return schleife.run_until_complete(b.verarbeite(text, Kontext(**k)))
    yield f
    schleife.close()
