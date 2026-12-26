"""Version 0.4.0: Kalenderziele, Smartphone, Warnungen, Downloads, Temperaturen, Anrufe, Live-Recherche, MCP, Copilot. Alles simuliert."""
import asyncio
import imaplib
import io
import json
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
import keyring
import numpy as np
import pytest
from conftest import TestSystem, netz
from keyring.backend import KeyringBackend

from friday import kalenderziel, schluessel, telefon
from friday.assistent import Assistent, Dienste
from friday.befehle import Kontext
from friday.cloud import Claude, CloudFehler
from friday.cloud_mehr import Gemini, Gpt
from friday.config import McpServer
from friday.extern import lies_mails
from friday.fremdagenten import AGENTEN, lies_ereignis
from friday.gehirn import Gehirn
from friday.kalenderziel import KalenderFehler, KalenderZiel, formular
from friday.kosten import Kosten
from friday.mcp import Mcp, McpFehler
from friday.system import aus_lhm
from friday.telefon import Telefon, international, lies_vcf, nummer
from friday.warnungen import Downloads, hole, satz
from friday.wissen import Wissen

TOKEN = "123456789:AAabcdefghijklmnopqrstuvwxyz_0123456789"
SERVER = str(Path(__file__).with_name("mcp_attrappe.py"))


def http(f):
    return httpx.AsyncClient(transport=httpx.MockTransport(f), follow_redirects=True)


@pytest.fixture
def tresor(monkeypatch):
    t = {}
    monkeypatch.setattr(schluessel, "lies", t.get)
    monkeypatch.setattr(schluessel, "setze", lambda k, v: (t.update({k: v}) if v else t.pop(k, None), True)[1])
    return t


# --- Sicherer Speicher ------------------------------------------------
def test_lange_schluessel_werden_geteilt():
    class K(KeyringBackend):
        priority, d = 1, {}
        def get_password(self, s, n): return self.d.get(n)
        def set_password(self, s, n, p): assert len(p) <= 1000; self.d[n] = p
        def delete_password(self, s, n): del self.d[n]
    alt = keyring.get_keyring()
    keyring.set_keyring(K())
    try:
        for lang in ("x" * 2500, "y" * 1000, "z" * 2000, "kurz"):
            assert schluessel.setze("outlook", lang) and schluessel.lies("outlook") == lang
        assert list(K.d) == ["outlook"]
        assert schluessel.setze("outlook", "") and not K.d and schluessel.lies("outlook") is None
        assert schluessel.setze("mcp:git-hub", "A=b")
        for x in ("mcp:../x", "irgendwas"):
            with pytest.raises(ValueError):
                schluessel.setze(x, "a")
    finally:
        keyring.set_keyring(alt)


# --- Termine ----------------------------------------------------------
def test_termin_mit_dauer_und_formular(b, frag, sys_):
    a = frag("Trage einen Termin morgen von 15 bis 16:30 Uhr beim Zahnarzt in Google Kalender ein")
    morgen = datetime.now() + timedelta(days=1)
    assert a.ui[0] == {"aktion": "termin", "txt": "Beim Zahnarzt", "at": f"{morgen:%Y-%m-%d}T15:00"} or a.ui[0]["txt"] == "Zahnarzt"
    url = sys_.aktionen[-1][1]
    assert url.startswith("https://calendar.google.com/calendar/render?action=TEMPLATE") and "Speichern" in a.text
    von = datetime(morgen.year, morgen.month, morgen.day, 15).astimezone(timezone.utc)
    assert f"{von:%Y%m%dT%H%M%SZ}%2F{von + timedelta(minutes=90):%Y%m%dT%H%M%SZ}" in url


@pytest.mark.parametrize("satz_,uhr,was", [
    ("Trage einen Termin am Freitag um 10 Uhr Friseur ein", "10:00", "Friseur"), ("Neuer Termin morgen um 9 Uhr Werkstatt", "09:00", "Werkstatt"),
    ("Termin übermorgen um 18 Uhr Kino mit Lisa", "18:00", "Kino mit Lisa"), ("Erstelle einen Termin für morgen um 14 Uhr für zwei Stunden Meeting", "14:00", "Meeting"),
    ("Trage einen Termin morgen ganztägig Urlaub ein", "09:00", "Urlaub")])
def test_termin_ohne_ziel(frag, sys_, satz_, uhr, was):
    a = frag(satz_)
    assert a.ui[0]["at"].endswith(uhr) and a.ui[0]["txt"] == was and not sys_.aktionen, a


def test_erinnerung_bleibt_lokal(b, frag, sys_):
    b.db.speichere_einstellungen({"kalender_ziel": "google_link"})
    frag("Erinnere mich morgen um 15 Uhr an den Zahnarzt")
    assert not sys_.aktionen


class Google:
    """Verhält sich wie das Apps-Skript samt Weiterleitung."""
    def __init__(self): self.termine, self.kaputt = {}, False

    def __call__(self, r):
        if r.url.host == "script.googleusercontent.com":
            return httpx.Response(200, json=self.antwort)
        d = json.loads(r.content)
        if self.kaputt:
            return httpx.Response(200, text="<html>Anmelden</html>")
        self.antwort = {"ok": True}
        if d["schluessel"] != self.schluessel:
            self.antwort = {"fehler": "schluessel"}
        elif d["art"] == "test":
            self.antwort = {"ok": True, "name": "Privat"}
        elif d["art"] == "neu":
            self.termine["g1"] = d
            self.antwort = {"ok": True, "id": "g1"}
        elif d["id"] not in self.termine:
            self.antwort = {"fehler": "weg"}
        elif d["art"] == "loeschen":
            del self.termine[d["id"]]
        else:
            self.termine[d["id"]] |= d
        return httpx.Response(302, headers={"location": "https://script.googleusercontent.com/macros/echo?x=1"})


def test_google_eintragen_verschieben_loeschen(b, frag, tresor, sys_):
    g = Google()
    b.kalenderziel = z = KalenderZiel(http(g))
    lauf = asyncio.new_event_loop().run_until_complete
    with pytest.raises(KalenderFehler, match="Web-App"):
        lauf(z.google_verbinden("https://boese.de/exec"))
    url = "https://script.google.com/macros/s/AKfycbx0123456789abcdefghij/exec"
    with pytest.raises(KalenderFehler, match="Kopiere zuerst"):
        lauf(z.google_verbinden(url))
    g.schluessel = z.google_skript().split("SCHLUESSEL = '")[1].split("'")[0]
    assert len(g.schluessel) > 40 and lauf(z.google_verbinden(url)) == "Privat" and json.loads(tresor["google_kalender"])["url"] == url
    b.db.speichere_einstellungen({"kalender_ziel": "google"})
    a = frag("Trage einen Termin morgen um 15 Uhr Zahnarzt ein")
    assert "steht auch in Google Kalender" in a.text and g.termine["g1"]["ende"] - g.termine["g1"]["start"] == 3_600_000
    t = {"txt": "Zahnarzt", "at": a.ui[0]["at"]}
    a = frag("Verschiebe den Termin Zahnarzt auf 17 Uhr", termine=[t])
    assert "17:00" in a.text and "auch in Google" in a.text and a.ui[0]["at"] == t["at"][:11] + "17:00" and a.ui[0]["alt"] == t["at"]
    assert datetime.fromtimestamp(g.termine["g1"]["start"] / 1000).hour == 17
    t["at"] = a.ui[0]["at"]
    a = frag("Lösche den Termin Zahnarzt", termine=[t])
    assert a.stimmung == "frage" and "Auch in Google Kalender" in a.text and g.termine
    a = frag("ja", termine=[t])
    assert not g.termine and a.ui[0]["aktion"] == "termin_weg" and not b.db.extern("Zahnarzt", t["at"])
    g.kaputt = True
    a = frag("Trage einen Termin morgen um 15 Uhr Friseur ein")
    assert a.ui[0]["txt"] == "Friseur" and "hat es nicht geklappt" in a.text and "Jeder" in a.text


def test_fremder_termin_bleibt(frag):
    t = {"txt": "Teamrunde", "at": f"{datetime.now() + timedelta(days=1):%Y-%m-%dT%H:%M}", "extern": True}
    assert "habe nicht ich eingetragen" in frag("Lösche den Termin Teamrunde", termine=[t]).text
    assert frag("Lösche den Termin Zahnarzt", termine=[t]).stimmung == "fehler"


def test_verschiebe_fenster_geht_weiter(frag, sys_):
    frag("Öffne Discord")
    assert "verschoben" in frag("Verschiebe Discord auf den zweiten Monitor").text


def test_outlook_anmeldung_und_termin(tresor, monkeypatch):
    rufe, fertig = [], []

    def ms(r):
        rufe.append(r)
        if r.url.path.endswith("/token"):
            return httpx.Response(200, json={"access_token": "z", "refresh_token": "r" * 1800, "expires_in": 3600})
        return httpx.Response(201, json={"id": "o/1"}) if r.method == "POST" else httpx.Response(204)

    async def los():
        z = KalenderZiel(http(ms))
        monkeypatch.setattr(kalenderziel, "PORT", 43991)

        async def melde(f): fertig.append(f)
        with pytest.raises(KalenderFehler):
            await z.outlook_verbinden("", melde)
        url = await z.outlook_verbinden("11111111-2222-3333-4444-555555555555", melde)
        q = dict(httpx.URL(url).params)
        assert q["redirect_uri"] == "http://localhost:43880" and q["code_challenge_method"] == "S256" and "Calendars.ReadWrite" in q["scope"]
        async with httpx.AsyncClient(trust_env=False) as c:
            assert (await c.get("http://127.0.0.1:43991/?code=x&state=falsch")).status_code == 404 and not fertig
            assert "verbunden" in (await c.get(f"http://127.0.0.1:43991/?code=x&state={q['state']}")).text
        assert fertig == [None] and "code_verifier" in rufe[0].content.decode()
        k = await z.neu("outlook", "Arzt", datetime(2027, 1, 5, 9), 30, False)
        d = json.loads(rufe[-1].content)
        assert k == "o/1" and d["subject"] == "Arzt" and d["start"]["timeZone"] == "UTC"
        await z.loesche("outlook", k)
        assert rufe[-1].method == "DELETE" and rufe[-1].url.raw_path.endswith(b"/me/events/o%2F1")
    asyncio.run(los())


def test_formular_ganztaegig():
    s = datetime(2027, 3, 4, 9)
    assert "dates=20270304%2F20270305" in formular("google_link", "A & B", s, 60, True) and "text=A%20%26%20B" in formular("google_link", "A & B", s, 60, True)
    assert "allday=true" in formular("outlook_link", "x", s, 60, True) and formular("outlook_link", "x", s, 60, False).startswith("https://outlook.live.com/calendar/0/deeplink/compose?")


# --- Warnungen --------------------------------------------------------
def alarm(**k):
    j = datetime.now(timezone.utc)
    return {"id": 1, "alert_id": "a1", "status": "actual", "severity": "severe", "event_de": "SCHWERES GEWITTER", "headline_de": "Amtliche UNWETTERWARNUNG", "description_de": "Text",
            "instruction_de": "Bleib drinnen", "onset": (j - timedelta(minutes=5)).isoformat(), "expires": (j + timedelta(hours=2)).isoformat(), **k}


def wetternetz(liste):
    return Wissen(http(lambda r: httpx.Response(200, json={"alerts": liste}) if "brightsky" in r.url.host else netz(r)))


def test_warnungen(b, frag):
    b.wissen = wetternetz([alarm(alert_id="k", severity="minor", event_de="FROST"), alarm(), alarm(alert_id="t", status="test"), alarm(alert_id="w", response_type="allclear"),
                           alarm(alert_id="alt", expires="2020-01-01T00:00:00+00:00"), {"id": 9}])
    a = frag("Gibt es Unwetterwarnungen?", stadt="Köln")
    assert a.text.startswith("Achtung, Unwetterwarnung für Köln: Schweres Gewitter, ab sofort bis") and "Dazu eine weitere" in a.text and "Bleib drinnen" in a.ui[0]["text"]
    b.wissen = wetternetz([])
    assert "keine amtlichen Warnungen" in frag("Gibt es eine Wetterwarnung für Köln?").text
    assert frag("Wetterwarnungen").stimmung == "frage"


def test_warnung_nur_einmal(assistent):
    a, _, raus = assistent
    a.d.wissen, a.kontext = wetternetz([alarm(), alarm(alert_id="k", severity="minor")]), Kontext("Köln")

    async def los():
        await a._warne()
        await a._warne()
    asyncio.run(los())
    assert len(a.ansagen) == 1 and "Gewitter" in a.ansagen[0].text


# --- Downloads --------------------------------------------------------
def test_downloads(tmp_path):
    (tmp_path / "alt.pdf").write_bytes(b"x")
    d = Downloads(tmp_path)
    assert d.pruefe() == []
    (tmp_path / "Unconfirmed 1.crdownload").write_bytes(b"xx")
    assert d.pruefe() == []
    (tmp_path / "Unconfirmed 1.crdownload").rename(tmp_path / "Spiel_Setup-2.exe")
    assert d.pruefe() == []                             # erst wenn die Größe gleich bleibt
    f = d.pruefe()
    assert [x.pfad.name for x in f] == ["Spiel_Setup-2.exe"] and d.pruefe() == []
    (tmp_path / "film.mkv").write_bytes(b"")            # Firefox legt eine leere Datei neben die .part
    (tmp_path / "film.mkv.part").write_bytes(b"1")
    assert d.pruefe() == d.pruefe() == []
    (tmp_path / "film.mkv").write_bytes(b"12")
    assert d.pruefe() == d.pruefe() == []
    (tmp_path / "film.mkv.part").unlink()
    assert [x.pfad.name for x in d.pruefe()] == ["film.mkv"]
    assert Downloads(tmp_path / "gibtsnicht").pruefe() == []


# --- Stopp und dauerhaftes Zuhören ------------------------------------
class Horcher:
    """Spracherkennung, die der Reihe nach vorgegebene Texte liefert."""
    bereit = True

    def __init__(self): self.sagt, self.gefragt = "", 0
    def lade(self): pass
    def text(self, ton):
        self.gefragt += 1
        return self.sagt


LAUT = (np.sin(np.arange(1024) / 5) * 9000).astype("<i2").tobytes()


@pytest.fixture
def hoert(assistent, monkeypatch):
    a, sy, raus = assistent
    a.d.erkenner = Horcher()

    class Ohne:                              # Abschnitte liefert der Test selbst
        spricht = False
        def __init__(self, *_): pass
        def fuettere(self, _): return []
        def leere(self): pass
    monkeypatch.setattr("friday.assistent.Sprachabschnitte", Ohne)

    async def rufe(text, n=12):
        a.d.erkenner.sagt, a._horch_ab = text, 0
        raus.clear()
        for _ in range(n):
            await a.ton(LAUT)
            await asyncio.sleep(.02)
        await asyncio.sleep(.1)
        return [x for x in raus if x["type"] == "stopp"]
    return a, rufe, raus


def test_stopp_mitten_im_satz(hoert):
    a, rufe, _ = hoert

    async def los():
        a.wach, a.rede = True, "morgen wird es sonnig und warm"
        for text, soll in (("Morgen wird es stopp und", True), ("sonnig Friday halt", True), ("sei bitte still", True), ("Morgen wird es sonnig", False), ("das ist halt so", False)):
            a.spielt = True
            assert bool(await rufe(text)) == soll, text
            assert a.spielt != soll
        # Sie sagt das Wort selbst: dann nur mit Namen
        a.spielt, a.rede = True, "sag einfach stopp wenn es reicht"
        assert not await rufe("sag einfach stopp wenn") and await rufe("einfach Friday stopp")
        # Es läuft nichts: kein Dauerlauschen, kein Rechnen
        a.spielt, vorher = False, a.d.erkenner.gefragt
        assert not await rufe("stopp") and a.d.erkenner.gefragt == vorher
    asyncio.run(los())


def test_stopp_beim_nachdenken_und_nach_mikrofonklick(hoert):
    a, rufe, raus = hoert

    async def los():
        a.wach = False
        await a._gehoert("Erzähl mir etwas")
        assert [x["modus"] for x in raus if x["type"] == "mikrofon"][-1] == "einmal"      # das Mikrofon bleibt für „Stopp“ offen
        a._aufgabe = asyncio.create_task(asyncio.sleep(30))
        assert await rufe("Stopp") == [{"type": "stopp", "leer": False}]
        await asyncio.sleep(0)
        assert a._aufgabe.cancelled() and [x["modus"] for x in raus if x["type"] == "mikrofon"][-1] == "aus"
        assert not await rufe("Stopp")       # danach ist das Mikrofon zu
        await a.befehl("Stopp")              # nichts läuft: das Dashboard hält die Musik an
        assert raus[-1] == {"type": "stopp", "leer": True}
    asyncio.run(los())


def test_stopp_als_eigener_abschnitt(hoert):
    a, _, raus = hoert

    async def los():
        a.wach, a.d.erkenner.sagt = True, "Stopp."
        a._aufgabe = asyncio.create_task(asyncio.sleep(30))
        await a._verstehe(np.zeros(8000), False, time.monotonic())
        assert raus[-1]["type"] == "stopp"
        raus.clear()
        await asyncio.sleep(0)
        await a._verstehe(np.zeros(8000), False, time.monotonic())      # fremdes Gespräch, Friday tut gerade nichts
        assert raus == []
    asyncio.run(los())


def test_hoerprobe_zeigt_nur(hoert):
    a, _, raus = hoert

    async def los():
        a.wach = False
        await a.nachricht({"type": "hoerprobe", "an": True})
        for text, treffer in (("Hey Friday, fahre den Computer herunter", True), ("Hallo Welt", False)):
            raus.clear()
            a.d.erkenner.sagt = text
            await a._verstehe(np.zeros(8000), False, time.monotonic())
            assert raus == [{"type": "verstanden", "text": text, "treffer": treffer}]     # nichts wird ausgeführt
        await a.nachricht({"type": "hoerprobe", "an": False})
        raus.clear()
        await a._verstehe(np.zeros(8000), False, time.monotonic())
        assert raus == []
    asyncio.run(los())


def test_notaus_bleibt_still(hoert):
    a, _, raus = hoert

    async def los():
        a.wach = True
        await a.notaus()
        arten = [x["type"] for x in raus]
        assert arten.index("notaus") < arten.index("mikrofon") and not a.wach
    asyncio.run(los())


def test_kacheln(assistent, tresor):
    a, sy, raus = assistent

    async def hole(was, **mehr):
        raus.clear()
        await a._kachel(was, mehr)
        assert len(raus) == 1 and raus[0]["type"] == "kachel" and raus[0]["was"] == was      # still: keine Antwort, keine Stimme
        return raus[0]["daten"]

    async def los():
        assert await hole("notizen") == []
        n = await hole("notizen", neu="  Reifen wechseln ")
        assert [x["text"] for x in n] == ["Reifen wechseln"] and await hole("notizen", weg=n[0]["id"]) == []
        t = await hole("timer", neu=10)
        assert t[0]["name"] == "10 Minuten" and 595 < t[0]["faellig"] - time.time() <= 600
        assert (await hole("timer", neu=99999))[-1]["name"] == "1440 Minuten"
        for x in await hole("timer"):
            await a._kachel("timer", {"weg": x["id"]})
        assert await hole("timer") == []
        a.d.routinen.speichere(None, "Morgen", ["Wie wird das Wetter?"])
        assert "Morgen" in [r["name"] for r in await hole("routinen")]
        assert all(0 <= p["voll"] <= 100 and p["frei"] >= 0 for p in await hole("laufwerke"))
        assert await hole("mail") == {"fehlt": True}

        async def feeds(*_): return [{"titel": "Schlagzeile", "url": "https://x.de/a", "text": "lang"}]
        a.d.extern.nachrichten = feeds
        assert await hole("nachrichten") == [{"titel": "Schlagzeile", "url": "https://x.de/a"}]
        a.e = a.d.db.speichere_einstellungen({"ki_modus": "offline"})
        assert "Offline" in (await hole("nachrichten"))["fehler"]
        raus.clear()
        await a._kachel("quatsch", {})
        await a._kachel("timer", {"neu": "x"})
        assert raus == []
    asyncio.run(los())


# --- Temperaturen -----------------------------------------------------
LHM = {"Children": [{"Text": "PC", "ImageURL": "images_icon/computer.png", "Children": [
    {"Text": "AMD Ryzen", "ImageURL": "images_icon/cpu.png", "Children": [{"Text": "Temperatures", "ImageURL": "images_icon/temperature.png", "Children": [
        {"Text": "CCD1 (Tdie)", "Value": "70,1 °C"}, {"Text": "Core (Tctl/Tdie)", "Value": "61,5 °C"}]}]},
    {"Text": "RTX", "ImageURL": "images_icon/nvidia.png", "Children": [{"Text": "GPU Hot Spot", "Value": "80.0 °C"}, {"Text": "GPU Core", "Value": "71.0 °C"}]},
    {"Text": "SSD", "ImageURL": "images_icon/hdd.png", "Children": [{"Text": "Temperature", "Value": "0,0 °C"}]}]}]}


def test_temperaturen(frag, sys_):
    voll = json.loads((Path(__file__).parents[2] / "tests/lhm.json").read_text(encoding="utf-8"))
    assert aus_lhm(voll) == [("Prozessor", 61.5), ("Grafikkarte", 71.0), ("Arbeitsspeicher", 45.8), ("Mainboard", 44.0), ("Festplatte", 41.0)]
    sys_.temperaturen = lambda: aus_lhm(voll)
    assert frag("Wie warm ist der Arbeitsspeicher?").text == frag("RAM-Temperatur").text == "Arbeitsspeicher 46 °C."
    assert frag("Wie warm ist die Festplatte?").text == "Festplatte 41 °C."
    assert aus_lhm(LHM) == [("Prozessor", 61.5), ("Grafikkarte", 71.0)] and aus_lhm({}) == [] and aus_lhm([]) == []
    sys_.temperaturen = lambda: [("Prozessor", 92.4), ("Grafikkarte", 55.0)]
    assert "Prozessor 92 °C und Grafikkarte 55 °C. Prozessor ist ziemlich heiß." in frag("Wie warm ist mein PC?").text
    assert frag("Wie heiß ist die Grafikkarte?").text == "Grafikkarte 55 °C."
    assert "92" in frag("CPU-Temperatur").text and "55" in frag("Wie ist die Temperatur der Grafikkarte?").text
    sys_.temperaturen = lambda: [("Grafikkarte", 55.0)]
    assert "LibreHardwareMonitor" in frag("Wie warm ist der Prozessor?").text and "LibreHardwareMonitor" in frag("Temperaturen").text
    assert "°C" in frag("Wie warm ist es heute?", stadt="Köln").text        # bleibt das Wetter


@pytest.fixture
def gesund(monkeypatch, sys_):
    from types import SimpleNamespace as N

    from friday import befehle_neu as x
    monkeypatch.setattr(x.psutil, "cpu_percent", lambda s=None: 12.0)
    monkeypatch.setattr(x.psutil, "virtual_memory", lambda: N(percent=45.0, available=18 * 2**30, total=32 * 2**30))
    monkeypatch.setattr(x.psutil, "boot_time", lambda: time.time() - 7200)
    monkeypatch.setattr(x, "laufwerke", lambda: [("C", 400 * 2**30, 1000 * 2**30)])
    monkeypatch.setattr(x, "speicherfresser", lambda: [("chrome", 4 * 2**30)])
    sys_.temperaturen = lambda: [("Grafikkarte", 55.0)]
    sys_.virenschutz = lambda: dict(name="Microsoft Defender", an=True, alter=0, scan=int(time.time()) - 3600, defender=True, funde=[])
    sys_.windows_updates = lambda: dict(liste=[("Vorschau", True)], neustart=False, geprueft=int(time.time()))
    sys_.festplatten = lambda: [dict(name="SSD Eins", art="SSD", gb=1000, zustand="gut"), dict(name="Platte Zwei", art="Festplatte", gb=4000, zustand="gut")]
    return monkeypatch, x, N


@pytest.mark.parametrize("satz", ["Systemcheckup", "System Check-up", "Mach einen Systemcheck", "Mach mal bitte einen System-Check", "Systemcheck starten", "Führe einen Systemcheckup durch",
                                  "Kannst du einen Systemcheck machen?", "PC-Check", "Prüfe meinen Computer", "Check mal mein System", "Ist mein PC in Ordnung?", "Starte die Systemdiagnose",
                                  "Mache ein System Checkup", "Ist mit meinem PC alles in Ordnung?"])
def test_systemcheck_saetze(frag, gesund, satz):
    a = frag(satz)
    assert a.text == "Dein Computer ist in Ordnung. Alle 2 Laufwerke sind gesund, der Virenschutz ist aktiv und Windows ist aktuell. Prozessor 12 %, Arbeitsspeicher 45 % und Grafikkarte 55 °C."
    assert "400 von 1000 GB frei" in a.ui[0]["text"] and "Grafikkarte: nicht messbar" in a.ui[0]["text"] and "Vorschau (wahlweise)" in a.ui[0]["text"] and "SSD Eins (SSD, 1000 GB): gesund" in a.ui[0]["text"]


def test_systemcheck_findet_probleme(frag, gesund, sys_):
    mp, x, N = gesund
    mp.setattr(x.psutil, "virtual_memory", lambda: N(percent=93.0, available=2**30, total=16 * 2**30))
    mp.setattr(x, "laufwerke", lambda: [("C", 9 * 2**30, 500 * 2**30), ("D", 300 * 2**30, 4000 * 2**30)])
    sys_.temperaturen = lambda: [("Prozessor", 95.0)]
    t = frag("Systemcheck").text
    assert "zu 93 % voll. Am meisten braucht chrome." in t and "Laufwerk C ist fast voll, nur noch 9 GB frei." in t and "Prozessor ist mit 95 °C ziemlich heiß." in t
    assert "Laufwerk D" not in t and "in Ordnung" not in t


def test_systemcheck_echt_und_fuer_die_ki(frag):
    from friday.befehle_denken import HARMLOS
    from friday.befehle_neu import laufwerke, speicherfresser
    assert "systemcheck" not in HARMLOS and speicherfresser() and isinstance(laufwerke(), list) and frag("Systemcheck").text


def test_systemcheck_sicherheit(b, frag, gesund, sys_):
    gerufen, gemeldet = [], []
    b.melde = lambda a: gemeldet.append(a.text)
    sys_.virenscan = lambda: gerufen.append(1) or "sauber"
    alt = dict(name="Microsoft Defender", an=False, alter=20, scan=0, defender=True, funde=[])
    sys_.virenschutz = lambda: alt
    sys_.windows_updates = lambda: dict(liste=[("KB1", False), ("KB2", False), ("X", True)], neustart=False, geprueft=0)
    sys_.festplatten = lambda: [dict(name="Alte Platte", art="Festplatte", gb=500, zustand="warnung")]
    t = frag("Systemcheck").text
    assert t.startswith("Windows meldet ein Problem mit Alte Platte.") and "Virenschutz ist ausgeschaltet" in t and "2 Windows-Updates warten." in t and "Virenscan habe ich gestartet" in t
    frag("Wie spät ist es?")
    time.sleep(.1)
    frag("Wie spät ist es?")
    assert gerufen == [1] and gemeldet == ["Der Virenscan ist fertig. Es wurde nichts gefunden."]
    sys_.beschaeftigt = lambda: True                                  # im Spiel kein Scan
    assert "gestartet" not in frag("Systemcheck").text and gerufen == [1]
    sys_.virenschutz = sys_.windows_updates = sys_.festplatten = lambda: None
    t = frag("Systemcheck").text
    assert t.endswith("Nicht prüfen konnte ich den Zustand der Festplatten, den Virenschutz und die Windows-Updates.") and "aktiv" not in t


def test_einzelne_pruefungen(b, frag, gesund, sys_):
    sys_.virenscan = lambda: "fehler"
    for x in ("Virenscan", "Starte einen Virenscan", "Prüfe meinen Computer auf Viren", "Habe ich Viren?"):
        assert frag(x).text.startswith("Microsoft Defender ist aktiv.") and "Virenscan" in frag(x).text, x
    sys_.virenschutz = lambda: dict(name="Fremdschutz", an=True, alter=0, scan=0, defender=False, funde=[])
    assert frag("Virenscan").text == "Fremdschutz ist aktiv. Einen Scan startest du direkt in Fremdschutz."
    for x in ("Gibt es Windows-Updates?", "Prüfe Windows-Updates", "Ist mein Windows aktuell?"):
        assert frag(x).text == "Windows ist aktuell, es wartet kein Update.", x
    for x in ("Wie gesund sind meine Festplatten?", "Prüfe meine Festplatten", "Festplattenzustand"):
        assert frag(x).text == "Alle 2 Laufwerke sind gesund.", x


def test_windows_antworten_lesen():
    from friday.system import lies_platten, lies_schutz, lies_updates
    d = {"defender": {"an": True, "echtzeit": True, "alter": 1, "modus": "Normal", "scan": 5}, "produkte": [{"name": "Windows Defender", "stand": 397568}], "funde": []}
    assert lies_schutz(d) == {"name": "Microsoft Defender", "an": True, "alter": 1, "scan": 5, "defender": True, "funde": []}
    fremd = lies_schutz({"defender": {"an": False, "echtzeit": False, "alter": 1, "modus": "Not running", "scan": 0}, "produkte": [{"name": "Anderer", "stand": 266240}]})
    assert fremd["name"] == "Anderer" and fremd["an"] and not fremd["defender"]
    assert lies_schutz({}) is None and lies_schutz(None) is None and lies_updates({}) is None and lies_platten({"liste": []}) is None
    assert lies_updates({"liste": [{"titel": "Security Intelligence KB2267602", "wahl": False}, {"titel": "KB5", "wahl": False}]})["liste"] == [("KB5", False)]
    assert [p["zustand"] for p in lies_platten({"liste": [{"name": "A", "art": 4, "stand": s, "bytes": 1} for s in (0, 1, 2, 5)]})] == ["gut", "warnung", "defekt", "unbekannt"]


@pytest.mark.skipif(sys.platform != "win32", reason="fragt das echte Windows")
def test_pruefungen_unter_windows(capsys):
    from friday.system import erkenne_system
    s = erkenne_system()
    schutz, neu, platten = s.virenschutz(), s.windows_updates(), s.festplatten()
    with capsys.disabled():
        print("\nPRUEFUNG", schutz, neu and (len(neu["liste"]), neu["neustart"], neu["geprueft"]), platten)
    assert platten and all(p["name"] and p["gb"] for p in platten)
    assert neu is not None and isinstance(neu["liste"], list)


@pytest.mark.parametrize("satz,ziele", [
    ("Öffne Twitch", ["https://www.twitch.tv"]), ("Öffne Disney Plus", ["https://www.disneyplus.com"]), ("Öffne Disney+", ["https://www.disneyplus.com"]),
    ("Öffne Disnay Plus", ["https://www.disneyplus.com"]), ("Geh auf TikTok", ["https://www.tiktok.com"]), ("Ich will Netflix schauen", ["https://www.netflix.com"]),
    ("Öffne Twitch und YouTube", ["https://www.twitch.tv", "https://www.youtube.com"]), ("Öffne beispiel.de", ["https://beispiel.de"]),
    ("Öffne die Webseite Prime Video", ["https://www.primevideo.com"]), ("Suche auf YouTube nach Katzen & Hunden", ["https://www.youtube.com/results?search_query=Katzen+%26+Hunden"]),
    ("Zeig mir Minecraft auf Twitch", ["https://www.twitch.tv/search?term=Minecraft"])])
def test_seiten(frag, sys_, satz, ziele):
    assert frag(satz).stimmung == "fertig" and sys_.aktionen == [("url", z) for z in ziele]


def test_seiten_grenzen(frag, sys_):
    from friday.programme import IM_BROWSER, SEITENSUCHE, WEBSEITEN, verhoerte_seite, webadresse
    assert "weder als Programm" in frag("Öffne Quatschprogramm").text and "weder" in frag("Öffne rechnung.pdf").text and not sys_.aktionen
    assert frag("Öffne Discord").text == "Discord ist geöffnet." and sys_.aktionen == [("starte", "Discord")]      # das Programm geht vor
    assert not verhoerte_seite("Mini") and not verhoerte_seite("Kalender") and webadresse("Discord") is None
    assert all(u.startswith("https://") for u in [*WEBSEITEN.values(), *IM_BROWSER.values(), *SEITENSUCHE.values()])
    assert set(SEITENSUCHE) <= set(WEBSEITEN.values())


# --- Kontakte und Anrufe ----------------------------------------------
def test_anrufe(b, frag, sys_):
    assert "kenne ich nicht" in frag("Ruf Lisa an").text
    assert "Gespeichert: Lisa, 01712345678." == frag("Speichere die Nummer von Lisa: 0171 234 56 78").text
    a = frag("Ruf Lisa an")
    assert a.stimmung == "frage" and "Lisa, 01712345678" in a.text and not sys_.aktionen
    assert "Klicke dort auf Anrufen" in frag("ja").text and sys_.aktionen[-1] == ("entwurf", "tel:01712345678")
    frag("Ruf Lisa über WhatsApp an")
    frag("ja")
    assert sys_.aktionen[-1] == ("entwurf", "whatsapp://send?phone=491712345678")
    n = len(sys_.aktionen)
    assert "Notfall" in frag("Ruf 112 an").text and frag("Ruf Lisa an").stimmung == "frage" and "lasse es" in frag("nein").text and len(sys_.aktionen) == n
    assert "0171" in frag("Wie ist die Nummer von Lisa?").text
    frag("Lösche den Kontakt Lisa")
    frag("ja")
    assert not b.db.kontakte()


def test_nummern_und_vcf():
    assert nummer("+49 (171) 23-45") == "+491712345" and nummer("0049 171 5") == "+491715" and nummer("tel;x") is None and nummer("12") is None
    assert international("0171") == "+49171" and international("+43") == "+43"
    vcf = "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Lisa Müller\r\nTEL;TYPE=HOME:0221 1234\r\nTEL;TYPE=CELL:+49 171\r\n 2345\r\nEND:VCARD\nBEGIN:VCARD\nFN:Ohne\nEND:VCARD\nBEGIN:VCARD\nitem1.FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:J=C3=B6rg\nitem1.TEL:0301234\nEND:VCARD"
    assert lies_vcf(vcf) == [("Lisa Müller", "+491712345"), ("Jörg", "0301234")]


def test_system_oeffnet_nur_nummern():
    for x in ("0171&calc", "abc", "", "tel:1"):
        with pytest.raises(ValueError):
            TestSystem().oeffne_anruf(x)


# --- Smartphone -------------------------------------------------------
class Tg:
    """Ein kleiner Telegram-Server."""
    def __init__(self): self.raus, self.neu = [], []

    def __call__(self, r):
        if "telegram" not in r.url.host:
            return netz(r)
        art = r.url.path.rsplit("/", 1)[-1]
        d = json.loads(r.content) if r.headers.get("content-type", "").startswith("application/json") else {}
        if "/file/" in r.url.path:
            return httpx.Response(200, content=self.ton)
        assert f"/bot{TOKEN}/" in str(r.url)
        self.raus.append((art, d))
        if art == "getMe":
            return httpx.Response(200, json={"ok": True, "result": {"username": "meinfriday_bot"}})
        if art == "getFile":
            return httpx.Response(200, json={"ok": True, "result": {"file_path": "voice/1.oga"}})
        if art == "getUpdates":
            n, self.neu = self.neu, []
            return httpx.Response(200, json={"ok": True, "result": n})
        return httpx.Response(200, json={"ok": True, "result": {}})

    def texte(self): return [d["text"] for a, d in self.raus if a == "sendMessage"]


def post(text=None, chat=42, **k):
    return {"update_id": 1, "message": {"chat": {"id": chat, "type": "private"}, "from": {"id": chat, "first_name": "Max"}, "date": int(time.time()), **({"text": text} if text else {}), **k}}


@pytest.fixture
def assistent(db, tresor):
    tresor["telegram"] = TOKEN
    tg, raus, sy = Tg(), [], TestSystem()

    async def sende(n): raus.append(n)

    async def ton(*_): pass
    keine = http(lambda r: httpx.Response(404))
    d = Dienste(sy, db, Wissen(http(netz)), Gehirn(keine, Claude(Kosten(db), keine)))
    d.befehle.warte = d.handy.warte = .1
    for b in (d.befehle, d.handy):
        b.telefon = d.befehle.telefon
    d.befehle.telefon._http = http(tg)
    a = Assistent(d, sende, ton)
    a.tg = tg
    return a, sy, raus


def test_handy_koppeln_und_befehle(assistent):
    a, sy, raus = assistent
    t = a.telefon

    async def los():
        await t._verarbeite(post("Öffne Discord"))              # niemand gekoppelt: nichts passiert
        assert not sy.aktionen and not a.tg.texte()
        await a.nachricht({"type": "telefon", "op": "koppeln"})
        code = next(n for n in raus if n["type"] == "telefon_code")
        assert code["bot"] == "meinfriday_bot" and len(code["code"]) == 6
        falsch = "000000" if code["code"] != "000000" else "111111"
        await t._verarbeite(post(falsch, chat=7))
        assert not t.chat
        await t._verarbeite(post("/start " + code["code"]))
        assert t.chat == 42 and a.e.telefon_chat == 42 and a.e.telefon_name == "Max" and "Verbunden" in a.tg.texte()[-1]
        await t._verarbeite(post("Öffne Discord", chat=7))      # fremdes Konto
        assert not sy.aktionen
        await t._verarbeite(post("Öffne Discord"))
        assert sy.aktionen == [("starte", "Discord")] and "geöffnet" in a.tg.texte()[-1]
        await t._verarbeite(post("Öffne Steam", forward_origin={"type": "user"}))
        assert "Weitergeleitete" in a.tg.texte()[-1] and len(sy.aktionen) == 1
        alt = post("Öffne Steam")
        alt["message"]["date"] -= 900
        await t._verarbeite(alt)
        assert "nicht ausgeführt" in a.tg.texte()[-1] and len(sy.aktionen) == 1
        # Termin landet im Dashboard, die Antwort auf dem Handy
        await t._verarbeite(post("Trage einen Termin morgen um 15 Uhr Zahnarzt ein"))
        assert any(n["type"] == "ui" and n["ui"][0]["aktion"] == "termin" for n in raus) and "Eingetragen" in a.tg.texte()[-1]
        assert not any(n["type"] == "antwort" for n in raus)     # der Computer bleibt still
    asyncio.run(los())


def test_handy_fragen_per_knopf(assistent):
    a, sy, raus = assistent
    t = a.telefon
    t.chat = 42

    def knopf(daten, wer=42):
        return {"update_id": 1, "callback_query": {"id": "1", "from": {"id": wer}, "data": daten, "message": {"message_id": 5}}}

    async def los():
        await t._verarbeite(post("Fahre den Computer herunter"))
        art, d = a.tg.raus[-1]
        ja = d["reply_markup"]["inline_keyboard"][0][0]["callback_data"]
        assert ja.startswith("ja:") and not sy.aktionen
        await a.d.befehle.verarbeite("ja", Kontext())             # ein Ja am Computer beantwortet die Frage vom Handy nicht
        assert not sy.aktionen
        await t._verarbeite(knopf(ja, wer=7))
        await t._verarbeite(knopf("ja:999"))
        assert not sy.aktionen
        await t._verarbeite(knopf(ja))
        assert sy.aktionen == [("aus", 15)]
        await t._verarbeite(knopf(ja))
        assert "nicht mehr offen" in a.tg.texte()[-1] and len(sy.aktionen) == 1
        await t._verarbeite(post("Mach einen Screenshot"))
        assert "Telegram" in a.tg.texte()[-1] and not any(n["type"] == "ui" for n in raus)
        await t._verarbeite(post("ja"))
        assert raus[-1]["ui"] == [{"aktion": "bildschirmfoto", "telefon": True}] or any(n["type"] == "ui" and n["ui"][0].get("telefon") for n in raus)
        await a._telefon_bild("/etc/passwd")
        assert "nicht geklappt" in a.tg.texte()[-1]
    asyncio.run(los())


def test_handy_sprachnachricht(assistent):
    import soundfile

    a, sy, _ = assistent
    x = np.sin(np.arange(48000) * 2 * np.pi * 440 / 48000).astype("float32") * .3
    puffer = io.BytesIO()
    soundfile.write(puffer, x, 48000, format="OGG", subtype="OPUS")
    a.tg.ton = puffer.getvalue()

    class Ohr:
        bereit = True
        def text(self, ton):
            f = np.abs(np.fft.rfft(ton))
            assert abs(len(ton) - 16000) < 600 and abs(np.argmax(f) * 16000 / len(ton) - 440) < 5
            return "Öffne Spotify."
    a.d.erkenner = Ohr()
    a.telefon.chat = 42

    async def los():
        await a.telefon._verarbeite(post(voice={"file_id": "x", "duration": 1, "file_size": 999}))
        assert sy.aktionen == [("starte", "Spotify")] and a.tg.texte()[-2] == "„Öffne Spotify.“"
        await a.telefon._verarbeite(post(voice={"file_id": "x", "duration": 500}))
        assert "zu lang" in a.tg.texte()[-1]
    asyncio.run(los())


def test_hinweise_aufs_handy(assistent):
    a, sy, _ = assistent
    a.telefon.chat = 42

    async def hinweis(untaetig, wann):
        a.tg.raus.clear()
        sy.untaetig = lambda: untaetig
        a.e = a.d.db.speichere_einstellungen({"telefon_hinweise": wann})
        a._aufs_handy("Timer fertig")
        await asyncio.sleep(.1)
        return a.tg.texte()

    async def los():
        assert await hinweis(10, "abwesend") == [] and await hinweis(900, "abwesend") == ["🔔 Timer fertig"]
        assert await hinweis(10, "immer") == ["🔔 Timer fertig"] and await hinweis(900, "aus") == []
    asyncio.run(los())


def test_aufs_handy_schicken(assistent):
    a, _, _ = assistent
    a.telefon.chat = 42

    async def los():
        k = Kontext(aufgaben=[{"txt": "Einkauf: Milch"}, {"txt": "Steuer"}, {"txt": "Einkauf: Brot", "done": True}])
        assert (await a.d.befehle.verarbeite("Schick mir die Einkaufsliste aufs Handy", k)).text == "Ist auf deinem Handy."
        assert a.tg.texte()[-1] == "• Milch"
        await a.d.befehle.verarbeite("Schicke aufs Handy: Tor-Code 4711", k)
        assert a.tg.texte()[-1] == "Tor-Code 4711"
        a.telefon.chat = 0
        assert (await a.d.befehle.verarbeite("Schick mir die Termine aufs Handy", k)).stimmung == "fehler"
    asyncio.run(los())


def test_telegram_fehler_verraten_den_schluessel_nicht(tresor):
    tresor["telegram"] = TOKEN

    def weg(r):
        raise httpx.ConnectError(f"cannot reach {r.url}")

    async def los():
        with pytest.raises(telefon.TelefonFehler) as f:
            await Telefon(http(weg)).koppeln()
        assert TOKEN not in str(f.value) and f.value.__cause__ is None
    asyncio.run(los())


# --- Live-Recherche ---------------------------------------------------
def strom(*e):
    return httpx.Response(200, headers={"content-type": "text/event-stream"}, text="".join(f"event: x\ndata: {json.dumps(x)}\n\n" for x in e))


FRAGE = [{"role": "user", "content": "Test"}]


def test_claude_strom(db, tresor):
    tresor["anthropic"] = "k"
    text = "Kurz: Es ist so. " + "wort " * 60
    ereignisse = [{"type": "message_start", "message": {"usage": {"input_tokens": 1000, "output_tokens": 1}}},
                  {"type": "content_block_start", "index": 0, "content_block": {"type": "server_tool_use", "id": "s", "name": "web_search", "input": {}}},
                  {"type": "content_block_delta", "index": 0, "delta": {"type": "input_json_delta", "partial_json": '{"query": "3D-'}},
                  {"type": "content_block_delta", "index": 0, "delta": {"type": "input_json_delta", "partial_json": 'Drucker"}'}}, {"type": "content_block_stop", "index": 0},
                  {"type": "content_block_start", "index": 1, "content_block": {"type": "web_search_tool_result", "content": [{"url": "https://a.de/x", "title": "A"}]}}, {"type": "content_block_stop", "index": 1},
                  {"type": "content_block_start", "index": 2, "content_block": {"type": "text", "text": ""}},
                  {"type": "content_block_delta", "index": 2, "delta": {"type": "text_delta", "text": text}},
                  {"type": "content_block_delta", "index": 2, "delta": {"type": "citations_delta", "citation": {"url": "https://a.de/x", "title": "A"}}}, {"type": "content_block_stop", "index": 2},
                  {"type": "message_delta", "delta": {"stop_reason": "end_turn"}, "usage": {"output_tokens": 200, "server_tool_use": {"web_search_requests": 1}}}, {"type": "message_stop"}]
    meldungen, k = [], Kosten(db)
    r = asyncio.run(Claude(k, http(lambda r: strom(*ereignisse))).frage(FRAGE, "s", "claude-haiku-5-5", 5, "t", suchen=3, fortschritt=lambda *x: x[0] in ("text", "runde") or meldungen.append(x)))
    assert r.text == text.strip() and r.quellen == [{"titel": "A", "url": "https://a.de/x"}]
    assert meldungen[:2] == [("suche", "3D-Drucker"), ("liest", "https://a.de/x")] and meldungen[-1][0] == "schreibt"
    assert k.uebersicht()["suchen"] == 1 and k.monat() > .01
    with pytest.raises(CloudFehler, match="abgebrochen"):
        asyncio.run(Claude(k, http(lambda r: strom(*ereignisse[:-1]))).frage(FRAGE, "s", "claude-haiku-5-5", 5, "t", fortschritt=lambda *x: None))


def test_gpt_strom(db, tresor):
    tresor["openai"] = "k"
    ende = {"output": [{"type": "web_search_call"}, {"type": "message", "content": [{"type": "output_text", "text": "Fertig."}]}], "usage": {"input_tokens": 10, "output_tokens": 5}}

    def api(r):
        assert json.loads(r.content)["stream"] is True
        return strom({"type": "response.output_item.done", "item": {"type": "web_search_call", "action": {"type": "search", "query": "Wetter"}}},
                     {"type": "response.output_item.done", "item": {"type": "web_search_call", "action": {"type": "open_page", "url": "https://b.de"}}},
                     {"type": "response.output_text.delta", "delta": "Fertig und gut."}, {"type": "response.completed", "response": ende})
    m = []
    r = asyncio.run(Gpt(Kosten(db), http(api)).frage(FRAGE, "s", "gpt-6-luna", 5, "t", suchen=2, fortschritt=lambda *x: x[0] in ("text", "runde") or m.append(x)))
    assert r.text == "Fertig." and m[:2] == [("suche", "Wetter"), ("liest", "https://b.de")]
    with pytest.raises(CloudFehler, match="ungültig"):
        asyncio.run(Gpt(Kosten(db), http(lambda r: httpx.Response(401, text="x"))).frage(FRAGE, "s", "gpt-6-luna", 5, "t", fortschritt=lambda *x: None))


def test_gemini_strom(db, tresor):
    tresor["google"] = "k"

    def api(r):
        assert "streamGenerateContent" in r.url.path and r.url.params["alt"] == "sse"
        return strom({"candidates": [{"content": {"role": "model", "parts": [{"text": "Hallo "}]}}]},
                     {"candidates": [{"content": {"parts": [{"text": "Welt."}]}, "finishReason": "STOP", "groundingMetadata": {
                         "webSearchQueries": ["Welt"], "groundingChunks": [{"web": {"uri": "https://c.de", "title": "c.de"}}]}}], "usageMetadata": {"promptTokenCount": 9, "candidatesTokenCount": 3}})
    m = []
    r = asyncio.run(Gemini(Kosten(db), http(api)).frage(FRAGE, "s", "gemini-3.5-flash-lite", 5, "t", suchen=2, fortschritt=lambda *x: x[0] in ("text", "runde") or m.append(x)))
    assert r.text == "Hallo Welt." and r.quellen[0]["url"] == "https://c.de" and ("suche", "Welt") in m and ("liest", "c.de") in m


# --- MCP --------------------------------------------------------------
def srv(*args, **k):
    return McpServer(name="test", befehl=sys.executable, args=[SERVER, *args], **k)


@pytest.mark.parametrize("fassung", ["alt", "neu"])
def test_mcp_programm(tresor, fassung):
    tresor["mcp:test"] = "GEHEIM=xyz\nkaputt"

    async def los():
        m = Mcp()
        try:
            w = await m.werkzeuge([srv(fassung)])
            assert not m.fehler and [x.name for x in w] == ["echo", "umgebung", "fehler", "stirb"] and w[0].kennung == "mcp_test_echo" and w[0].nur_lesen
            assert await m.tu(srv(fassung), "echo", {"text": "Grüße"}) == "Grüße" and await m.tu(srv(fassung), "umgebung", {}) == "xyz"
            with pytest.raises(McpFehler, match="meldet: Kaputt"):
                await m.tu(srv(fassung), "fehler", {})
            with pytest.raises(McpFehler, match="beendet"):
                await m.tu(srv(fassung), "stirb", {})
            assert await m.tu(srv(fassung), "echo", {"text": "wieder da"}) == "wieder da"
        finally:
            m.beende()
    asyncio.run(los())


def test_mcp_fehlendes_programm_stoert_nicht(tresor):
    async def los():
        m = Mcp()
        gut, weg = srv("alt"), McpServer(name="weg", befehl="gibtsnicht-xyz")
        try:
            assert len(await m.werkzeuge([weg, gut])) == 4 and "finde ich nicht" in m.fehler["weg"]
        finally:
            m.beende()
    asyncio.run(los())


@pytest.mark.parametrize("neu", [False, True])
def test_mcp_adresse(tresor, neu):
    tresor["mcp:netz"] = "Authorization=Bearer abc"

    def api(r):
        n = json.loads(r.content)
        assert r.headers["authorization"] == "Bearer abc"
        if n["method"] == "initialize":
            if neu:
                return httpx.Response(400, json={"jsonrpc": "2.0", "id": n["id"], "error": {"code": -32601, "message": "Method not found"}})
            return httpx.Response(200, json={"jsonrpc": "2.0", "id": n["id"], "result": {"protocolVersion": "2025-11-25"}}, headers={"mcp-session-id": "s1"})
        if n["method"].startswith("notifications"):
            return httpx.Response(202)
        assert r.headers.get("mcp-session-id") == (None if neu else "s1") and r.headers["mcp-method"] == n["method"]
        assert ("_meta" in n["params"]) == neu
        e = {"tools": [{"name": "zeit", "inputSchema": {"type": "object"}}]} if n["method"] == "tools/list" else {"content": [{"type": "text", "text": "12:00"}], "resultType": "complete"}
        return httpx.Response(200, headers={"content-type": "text/event-stream"}, text=f"event: message\ndata: {json.dumps({'jsonrpc': '2.0', 'method': 'notifications/progress'})}\n\ndata: {json.dumps({'jsonrpc': '2.0', 'id': n['id'], 'result': e})}\n\n")

    async def los():
        s = McpServer(name="netz", url="https://mcp.beispiel.de/mcp")
        m = Mcp(http(api))
        assert [w.name for w in await m.werkzeuge([s])] == ["zeit"], m.fehler
        assert await m.tu(s, "zeit", {}) == "12:00"
    asyncio.run(los())


@pytest.mark.parametrize("werte", [{"name": "Groß", "befehl": "x"}, {"name": "a"}, {"name": "a", "befehl": "x", "url": "https://a.de"}, {"name": "a", "url": "http://a.de"}, {"name": "a", "url": "file:///c"}])
def test_mcp_eintrag_wird_geprueft(werte):
    with pytest.raises(ValueError):
        McpServer(**werte)


def test_mcp_nur_mit_ja(assistent):
    a, _, _ = assistent
    a.warte_mcp = 20

    async def los():
        try:
            await a._mcp("speichern", {"name": "test", "befehl": sys.executable, "args": [SERVER, "alt"], "an": True})
            w = {x.name: x for x in await a._mcp_werkzeuge(a.d.befehle, "Sag Hallo")}
            e = w["mcp_test_echo"]
            assert e.wirkt and e.fremd and e.parameter["required"] == ["text"]
            f = await e.rufe({"text": "Hallo"})
            assert f.stimmung == "frage" and "Hallo" in f.text and f.ui[0]["aktion"] == "bestaetigen"
            r = await a.d.befehle.verarbeite("ja", Kontext())
            assert r.text == "Hallo" and r.ui[0]["text"] == "Hallo"
            await a._mcp("speichern", {"name": "test", "frei": ["echo"]})
            e = next(x for x in await a._mcp_werkzeuge(a.d.befehle, "x") if x.name == "mcp_test_echo")
            assert not e.wirkt and await e.rufe({"text": "ohne Frage"}) == "ohne Frage"
            await a._mcp("loeschen", {"name": "test"})
            assert not a.e.mcp_server and await a._mcp_werkzeuge(a.d.befehle, "x") == []
        finally:
            a.d.befehle.mcp.beende()
    asyncio.run(los())


# --- Copilot ----------------------------------------------------------
def test_copilot_ereignisse_und_rechte():
    assert lies_ereignis({"type": "assistant.message", "data": {"content": "Fertig."}}) == (None, "Fertig.", None)
    assert lies_ereignis({"type": "tool.execution_start", "data": {"toolName": "view", "arguments": {"path": "C:\\x\\main.dart"}}})[0] == "Liest main.dart"
    assert lies_ereignis({"type": "session.error", "data": {"message": "no auth"}})[2] == "no auth"
    c = AGENTEN["copilot"]
    assert "--deny-tool=shell" in c.lesen and "--deny-tool=write" in c.lesen and "--deny-tool=shell" in c.schreiben and "--allow-tool=write" in c.schreiben


def test_copilot_befehl(b, frag, tmp_path, monkeypatch):
    monkeypatch.setattr("friday.befehle_dienste.finde", lambda k: "x")
    b.db.speichere_einstellungen({"agent_ordner": str(tmp_path)})
    for x in ("Copilot, erkläre mir dieses Projekt", "Lass GitHub Copilot die Tests erklären"):
        assert "Soll Copilot" in frag(x).text


def test_warnsatz_spaeter():
    v = datetime.now().astimezone() + timedelta(days=1)
    assert satz({"stufe": 2, "was": "STURMBÖEN", "von": v, "bis": None}, "Köln").startswith("Wetterwarnung für Köln: Sturmböen, ab morgen um")


def test_hole_ohne_netz():
    w = Wissen(http(lambda r: httpx.Response(500)))
    with pytest.raises(RuntimeError):
        asyncio.run(hole(w, 50, 7))


# --- Postfach ---------------------------------------------------------
class Imap:
    """Ein Postfach mit drei neuen Mails. Das richtige Passwort ist „geheim“."""
    anmeldungen: list = []

    def __init__(self, host, timeout=0): self.host = host
    def __enter__(self): return self
    def __exit__(self, *_): return False
    def select(self, _, readonly): assert readonly
    def search(self, *_): return "OK", [b"1 2 3"]
    def fetch(self, n, was): assert "PEEK" in was; return "OK", [(b"", b"From: A <a@x.de>\r\nSubject: Nr " + n + b"\r\n\r\nHallo")]

    def login(self, name, pw):
        pw.encode("ascii")
        self.anmeldungen.append((self.host, name, pw))
        if pw != "geheim":
            raise imaplib.IMAP4.error("authentication failed")


def test_postfach_wird_erst_geprueft_dann_gespeichert(assistent, tresor, monkeypatch):
    a, _, raus = assistent
    monkeypatch.setattr(imaplib, "IMAP4_SSL", Imap)
    gmx = {"type": "mail", "op": "verbinden", "name": "ich@gmx.de", "server": "imap.gmx.net"}

    async def antwort(**k):
        await a.nachricht({**gmx, **k})
        return next(x["text"] for x in reversed(raus) if x["type"] == "mail")

    async def los():
        text = await antwort(wert="falsch")
        assert text.startswith("GMX lehnt") and "POP3/IMAP Abruf" in text and "mail" not in tresor and not a.e.mail_name
        assert "Umlauten" in await antwort(wert="fälsch") and "mail" not in tresor
        assert "fehlt" in await antwort(wert="geheim", name="ich") and "fehlt" in await antwort(wert="geheim", server="a b")
        assert await antwort(wert="geheim") == "Verbunden. 3 neue Mails."
        assert tresor["mail"] == "geheim" and (a.e.mail_server, a.e.mail_name) == ("imap.gmx.net", "ich@gmx.de")
        assert not any("geheim" in str(x) for x in raus)
        assert [m["betreff"] for m in lies_mails("imap.gmx.net", "ich@gmx.de", "geheim", 2)[1]] == ["Nr 3", "Nr 2"]
        assert "App-Passwort" in await antwort(server="imap.gmail.com", wert="ab cd") and Imap.anmeldungen[-1][2] == "abcd"
        assert tresor["mail"] == "geheim"           # ein Fehlversuch löscht nichts
        await a.nachricht({"type": "mail", "op": "trennen"})
        assert "mail" not in tresor and not a.e.mail_name
    asyncio.run(los())
