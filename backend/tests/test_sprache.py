from datetime import datetime

import pytest

from friday.config import Einstellungen
from friday.hoeren import STOPP, glatt, nach_aktivierung
from friday.sprache_de import aussprache, dauer, dauer_text, saetze, zeitpunkt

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
