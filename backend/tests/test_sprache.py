import re
from datetime import datetime

import numpy as np
import pytest

from friday.config import Einstellungen
from friday.hoeren import STOPP, glatt, nach_aktivierung
from friday.sprache_de import aussprache, dauer, dauer_text, gesprochen, ohne_belege, saetze, zeitpunkt

W = Einstellungen().wake_woerter
J = datetime(2026, 12, 24, 13, 0)  # ein Donnerstag


@pytest.mark.parametrize("gesagt, befehl", [
    ("Hey Friday, öffne Discord und Spotify.", "öffne Discord und Spotify"), ("Hallo Freitag, wie spät ist es?", "wie spät ist es"),
    ("Hey Friday.", ""), ("Friday, stopp.", "stopp"), ("Hi, Fridai, mach lauter", "mach lauter"), ("Äh, hey Friday, Timer auf 5 Minuten", "Timer auf 5 Minuten"),
    ("Freitag habe ich einen Termin.", None), ("Am Freitag fahren wir los.", None), ("Hallo Frida, wie geht's?", "wie geht's"), ("Heute ist ein schöner Tag", None), ("", None),
])
def test_aktivierungswort(gesagt, befehl):
    assert nach_aktivierung(gesagt, W) == befehl


@pytest.mark.parametrize("gesagt, befehl", [
    ("Hey Fide.", ""), ("Hal Friday.", ""), ("Hey Freide, wie spät ist es?", "wie spät ist es"), ("Hey Fry Dye.", ""), ("Hey Freyday, mach lauter", "mach lauter"),
    ("Free day.", ""), ("Fry die.", ""), ("Freyday", ""), ("Freidi", ""), ("Friede, bist du da?", "bist du da"), ("Fi Day, wie wird das Wetter?", "wie wird das Wetter"),
    ("Wie spät ist es, Friday?", "Wie spät ist es"), ("Bist du da Friday", "Bist du da"),
    # keine Ansprache
    ("Friede auf Erden und den Menschen ein Wohlgefallen", None), ("Freude am Fahren", None), ("Freitag, ja, das passt mir gut.", None), ("Heute ist Black Friday", None),
    ("Hey Freunde, was geht?", None), ("Hey Frank, komm mal her", None), ("Hallo Frau Meier", None), ("Hey Fritz, wo bist du?", None), ("Fahrrad fahren", None), ("Freiburg ist schön", None),
    ("Feiertag ist morgen", None), ("Fade out", None), ("Wir sehen uns am Freitag", None), ("Frida und ich gehen heute noch zusammen in die Stadt und dann essen", None), ("Hey, das ist ja toll", None), ("Hallo zusammen", None),
])
def test_ansprache_wie_sie_ankommt(gesagt, befehl):
    assert nach_aktivierung(gesagt, W) == befehl


def test_eigenes_aktivierungswort():
    assert nach_aktivierung("Computer, wie spät ist es?", ["computer"]) == "wie spät ist es"
    assert nach_aktivierung("Guten Abend Lina, Licht an", ["guten abend lina"]) == "Licht an"


@pytest.mark.parametrize("t, ist", [("Friday, stopp.", True), ("Sei kurz ruhig.", True), ("Abbrechen.", True), ("Warte kurz.", True),
                                    ("Stopp den Timer", False), ("Öffne Discord", False)])
def test_unterbrechung(t, ist):
    assert bool(STOPP.match(glatt(t))) == ist


@pytest.mark.parametrize("text, ziel, rest", [
    ("morgen um 15 Uhr an X", "2026-12-25 15:00", "an X"), ("um 3 Uhr X", "2026-12-24 15:00", "X"), ("in einer halben Stunde X", "2026-12-24 13:30", "X"),
    ("am Freitag um halb vier X", "2026-12-25 15:30", "X"), ("am Donnerstag um 9 Uhr X", "2026-12-31 09:00", "X"), ("am 3. Januar um 10:30 Uhr X", "2027-01-03 10:30", "X"),
    ("übermorgen viertel nach neun X", "2026-12-26 09:15", "X"), ("morgen früh um 7 Uhr X", "2026-12-25 07:00", "X"), ("heute Abend um 8 Uhr X", "2026-12-24 20:00", "X"),
    ("um 15 Uhr 30 an Tom", "2026-12-24 15:30", "an Tom"), ("heute um 12 Uhr X", None, None), ("um 25 Uhr X", None, None), ("am 31. Februar um 9 Uhr", None, None), ("irgendwann", None, None),
])
def test_zeitpunkt(text, ziel, rest):
    z, r = zeitpunkt(text, J)
    assert (z and f"{z:%Y-%m-%d %H:%M}") == ziel
    if ziel:
        assert r == rest


def test_dauer():
    assert [dauer(x) for x in ("20 Minuten", "zwanzig Minuten", "anderthalb Stunden", "einer Stunde und 5 Minuten", "Dreiviertelstunde", "bald")] == [1200, 1200, 5400, 3900, 2700, None]
    assert [dauer_text(x) for x in (1, 60, 3660, 5400)] == ["1 Sekunde", "1 Minute", "1 Stunde und 1 Minute", "1 Stunde und 30 Minuten"]


@pytest.mark.parametrize("roh, laut", [
    ("Es ist 08:04 Uhr.", "Es ist acht Uhr vier."), ("Heute ist der 24. Dezember 2026.", "Heute ist der vierundzwanzigste Dezember zweitausendsechsundzwanzig."),
    ("dem 3. Januar", "dem dritten Januar"), ("-5 °C und 23 %", "minus fünf Grad und dreiundzwanzig Prozent"), ("3,4 GB frei", "drei Komma vier Gigabyte frei"),
    ("12.500 €", "zwölftausendfünfhundert Euro"), ("1998", "neunzehnhundertachtundneunzig"), ("Ich bin F.R.I.D.A.Y.", "Ich bin Friday"),
    ("**Fett** https://x.de/a?b=1 Ende", "Fett Ende"),
])
def test_aussprache(roh, laut):
    assert aussprache(roh) == laut


def test_saetze():
    assert saetze("Das ist z. B. gut. Am 24. Dezember ist Fest. Ok!") == ["Das ist z. B. gut.", "Am 24. Dezember ist Fest.", "Ok!"]
    assert all(len(s) <= 260 for s in saetze("wort " * 200)) and saetze("…") == []


@pytest.mark.parametrize("roh, laut", [
    # Striche
    ("Das ist gut - wirklich gut – ganz ehrlich — ja.", "Das ist gut, wirklich gut, ganz ehrlich, ja."), ("Deine CPU-Auslastung und der 3D-Drucker.", "Deine CPU Auslastung und der 3D Drucker."),
    ("Geöffnet 10–12 Uhr, 9:00-17:30 Uhr und 3-4 Tage.", "Geöffnet 10 bis 12 Uhr, 9:00 bis 17:30 Uhr und 3 bis 4 Tage."), ("Es sind -5 °C.", "Es sind -5 °C."), ("Vor- und Nachteile, E-Mail, U-Bahn", "Vor und Nachteile, E-Mail, U-Bahn"),
    ("Am 2026-12-25 ist frei.", "Am 25. Dezember 2026 ist frei."), ("Mit 120 km/h und und/oder.", "Mit 120 km/h und und oder."), ("Ein Spiel endete 3:1, Stand 12/2026.", "Ein Spiel endete 3 zu 1, Stand Dezember 2026."),
    # Listen, Überschriften, Tabellen, Linien
    ("## Ergebnis\n\n- Erstens gut\n- Zweitens **schnell**\n\n---\nFertig.", "Ergebnis. Erstens gut. Zweitens **schnell. Fertig."), ("| A | B |\n|---|---|\n| 1 | 2 |", "A, B 1, 2"),
    ("Drei Tipps:\n1. Lüften\n2. Heizen auf 20-21 °C\n24. Dezember ist Fest", "Drei Tipps: Erstens: Lüften. Zweitens: Heizen auf 20 bis 21 °C. 24. Dezember ist Fest"),
    # Quellen
    ("Er kostet 699 € – siehe https://x.de/a-b. Mehr dazu unter https://y.de", "Er kostet 699 €."),
    ("Der Kanzler war da. ([tagesschau.de](https://www.tagesschau.de/x?utm_source=openai))", "Der Kanzler war da."), ("Es regnet ([dwd.de](https://dwd.de/a), [zdf.de](https://zdf.de/b)). Morgen nicht.", "Es regnet. Morgen nicht."),
    ("Das stimmt.[1][2] Und das auch 【3†Quelle】.", "Das stimmt. Und das auch."), ("Es kostet 20 Euro (heise.de). Fertig.", "Es kostet 20 Euro. Fertig."), ("Alles klar.\n\nQuellen:\n- https://a.de/x\n- [B](https://b.de)", "Alles klar."),
    ("Alles klar.\n\n**Quellen**\n1. Tagesschau, https://a.de\n2. Spiegel", "Alles klar."), ("Alles klar. Quelle: tagesschau.de", "Alles klar."), ("Alles klar (Quelle: Wikipedia, 2024).", "Alles klar."), ("Sieh dir [die Anleitung](https://x.de/a) an.", "Sieh dir die Anleitung an."),
    # bleibt unangetastet
    ("Die Quellen der Donau liegen im Schwarzwald.", "Die Quellen der Donau liegen im Schwarzwald."), ("Quellen\nDie Donau hat zwei.", "Quellen Die Donau hat zwei."), ("Ich habe (wie immer) recht.", "Ich habe (wie immer) recht."),
    ("Lautstärke 30 %.", "Lautstärke 30 %."), ("Guten Morgen, Dense. Na, gut geschlafen?", "Guten Morgen, Dense. Na, gut geschlafen?"),
])
def test_gesprochen(roh, laut):
    assert gesprochen(roh) == laut


def test_gesprochen_ohne_striche():
    """Egal was hereinkommt: Am Ende steht kein Strich und keine Adresse, die vorgelesen würde."""
    t = "- **Punkt** – GPT-6.2-sol (siehe https://a.de/b-c) → 10–12 % · WLAN-Name - Wi-Fi\n* [Mehr](https://x.de)\nQuelle: b.de"
    laut = aussprache(gesprochen(t))
    assert not re.search(r"[-–—*•→/\\\[\]]|https?|\.de", laut), laut
    assert ohne_belege("Gut ([a.de](https://a.de/x)).") == "Gut."


@pytest.mark.parametrize("gesagt,befehl", [("A Friday, wie wird das Wetter?", "wie wird das Wetter"), ("Okay Friday.", ""), ("Frede macht die Musik leiser.", "macht die Musik leiser")])
def test_halb_gehoerte_ansprache_zaehlt(gesagt, befehl):
    assert nach_aktivierung(gesagt, W) == befehl


@pytest.mark.parametrize("gesagt", ["Okay, Freitag passt mir gut.", "A Freitag geht auch.", "Okay, das machen wir so.", "Frieda macht die Musik leiser."])
def test_alltag_weckt_nicht(gesagt):
    assert nach_aktivierung(gesagt, W) is None


class _Vad:
    """Meldet einen Abschnitt von 1,5 bis 2,5 Sekunden, sobald er ganz da ist."""

    def __init__(self):
        self.reset()

    def reset(self):
        self.n, self.offen = 0, True

    def accept_waveform(self, x):
        self.n += len(x)

    def empty(self):
        return not (self.offen and self.n >= 3 * 16000)

    @property
    def front(self):
        return type("A", (), {"start": 24000, "samples": [0.0] * 16000})

    def pop(self):
        self.offen = False


def test_satzanfang_vor_dem_erkannten_beginn_geht_mit():
    from friday.hoeren import NACHLAUF, VORLAUF, Sprachabschnitte
    s = Sprachabschnitte.__new__(Sprachabschnitte)
    s._vad, s._rest = _Vad(), np.zeros(0, dtype=np.float32)
    s._leeren()
    ton = np.full(4 * 16000, .5, dtype=np.float32)
    ton[24000 - VORLAUF:24000] = .6
    for _ in range(2):                       # nach dem Leeren beginnt die Zählung von vorn
        stuecke = []
        pcm = (ton * 32767).astype("<i2").tobytes()
        for i in range(0, len(pcm), 2048):
            stuecke += s.fuettere(pcm[i:i + 2048])
        assert len(stuecke) == 1 and len(stuecke[0]) == VORLAUF + 16000 + NACHLAUF
        assert np.allclose(stuecke[0][:VORLAUF], .6, atol=1e-3) and abs(stuecke[0][VORLAUF] - .5) < 1e-3
        s.leere()


def test_leise_sprache_wird_angehoben_laute_nicht():
    from friday.hoeren import angehoben
    leise = np.sin(np.arange(16000) / 5).astype(np.float32) * .01
    assert .25 < np.abs(angehoben(leise)).max() < .4
    laut = leise * 60
    assert angehoben(laut) is laut
    assert np.abs(angehoben(np.zeros(100, dtype=np.float32))).max() == 0


@pytest.mark.parametrize("roh, laut", [
    ("Er ist 39,2 × 40,6 Zentimeter groß.", "Er ist neununddreißig Komma zwei mal vierzig Komma sechs Zentimeter groß."),
    ("Das 2×2-KALLAX misst 77 x 77 cm.", "Das zwei mal zwei KALLAX misst siebenundsiebzig mal siebenundsiebzig Zentimeter."),
    ("Druckraum 256 × 256 × 260 mm", "Druckraum zweihundertsechsundfünfzig mal zweihundertsechsundfünfzig mal zweihundertsechzig Millimeter"),
    ("50cm x 70cm", "fünfzig Zentimeter mal siebzig Zentimeter"), ("Nimm sie 3x täglich.", "Nimm sie drei mal täglich."), ("Nur 1x am Tag", "Nur einmal am Tag"),
    ("3*4 ist 12", "drei mal vier ist zwölf"), ("Der X2D und Xbox", "Der X2D und Xbox")])
def test_mal_statt_x(roh, laut):
    assert aussprache(gesprochen(roh)) == laut
