"""0.8.0: Rechnen, Zurücknehmen, eigene Sätze, Fridays Lautstärke, Schutz vor dem Absenken. Alles nachgestellt."""
import asyncio
import json
import os
import sys

import pytest
from test_neu import Welt, claude, text, werkzeug

from friday.rechnen import RechenFehler, aufgabe, rechne, rechne_text, schoen

los = asyncio.run


# --- Rechnen -----------------------------------------------------------
@pytest.mark.parametrize("frage, soll", [
    ("Was ist 17 mal 23?", "Das sind 391."), ("Wie viel ist siebzehn mal dreiundzwanzig?", "Das sind 391."), ("Was sind 15 Prozent von 80 Euro?", "Das sind 12 Euro."),
    ("Was sind 200 Euro minus 19 Prozent?", "Das sind 162 Euro."), ("Was ist die Wurzel aus 144?", "Das sind 12."), ("Rechne 3,5 plus 2 hoch 3 aus", "Das sind 11,5."),
    ("Was ist 1.250 geteilt durch 3?", "Das sind rund 416,6667."), ("Was ist 5 durch 0?", "Durch null kann man nicht teilen."), ("Wie viel sind 3 Euro 50 mal 4?", "Das sind 14 Euro."),
    ("Was ist 0,1 plus 0,2?", "Das sind 0,3."), ("Was ist 7 minus 6?", "Das ist 1."), ("Was sind 3 Euro 50 mal 3?", "Das sind 10,50 Euro.")])
def test_rechnet_ohne_ki(frag, frage, soll):
    assert frag(frage).text == soll


@pytest.mark.parametrize("frage", ["Was ist 24/7?", "Was ist 9/11?", "Was ist der Unterschied zwischen 5 und 7?", "Was ist 112?", "Was ist eine 3 mal 4 Matrix?", "Was ist 14:30 Uhr in New York?", "Rechne mir das aus"])
def test_keine_rechenaufgabe(frage):
    assert aufgabe(frage) is None


@pytest.mark.parametrize("boese", ["__import__('os')", "(1).__class__", "9**9**9**9", "'a'*9", "[1]*9", "10**99999", "runde(1, 10**9)", "(" * 300 + "1" + ")" * 300, "1e400", "lambda: 1", "True", "datum('x', 1)"])
def test_rechner_fuehrt_nichts_anderes_aus(boese):
    with pytest.raises(RechenFehler):
        rechne(boese)


def test_rechner_kann_daten_und_schreibt_deutsch():
    assert rechne_text("tage('2026-12-25', '2027-03-01')") == "66" and rechne_text("wochentag('2027-03-01')") == "Montag" and rechne_text("datum('2026-12-25', 90)") == "25.03.2027"
    assert rechne_text("10**20 + 1") == "100000000000000000001" and rechne_text("1/3") == "rund 0,333333"
    assert schoen(rechne("1234567.5")) == ("1.234.567,5", False) and schoen(rechne("runde(-2.5)")) == ("-3", False)


def test_ki_bekommt_den_rechner_und_darf_danach_noch_handeln(db, monkeypatch):
    w = Welt(db, [claude(werkzeug("rechnen", ausdruck="1234*5678"), grund="tool_use"), claude(werkzeug("computer", befehl="Öffne Discord"), grund="tool_use"), claude(text("Fertig."))], monkeypatch)
    los(w.sag("Nimm mal die beiden Zahlen von vorhin und mach dann Discord auf"))
    assert w.anfragen[1]["messages"][-1]["content"][0]["content"] == "7006652" and w.sys.aktionen == [("starte", "Discord")]


# --- Zurücknehmen ------------------------------------------------------
def test_rueckgaengig_nimmt_schritt_fuer_schritt_zurueck(b, frag, db, sys_):
    frag("Notiz: Reifen wechseln")
    frag("Timer auf 20 Minuten")
    frag("Lautstärke auf 30")
    assert sys_.laut == 30 and "Lautstärke" in frag("Mach das rückgängig").text and sys_.laut == 50
    assert "Timer" in frag("Mach das wieder rückgängig").text and not db.timer()
    a = frag("Rückgängig")
    assert "Notiz" in a.text and not db.notizen() and a.ui == [{"aktion": "notizen_neu"}]
    assert "nichts" in frag("Mach das rückgängig").text


def test_rueckgaengig_bei_termin_aufgabe_und_erinnerung(b, frag):
    ein = frag("Trage einen Termin morgen um 15 Uhr Zahnarzt ein").ui[0]
    assert frag("Mach das rückgängig").ui == [{**ein, "aktion": "termin_weg"}]
    frag("Setze Milch und Brot auf die Einkaufsliste")
    assert frag("Mach das rückgängig").ui == [{"aktion": "aufgabe_weg", "txt": "Einkauf: Milch"}, {"aktion": "aufgabe_weg", "txt": "Einkauf: Brot"}]
    frag("Merke dir, dass ich Tee mag")
    frag("Merke dir, dass ich Tee mag")             # schon bekannt: kein zweiter Schritt
    frag("Mach das rückgängig")
    assert not b.gedaechtnis.alle() and not b.schritte


def test_altes_und_abgelaufenes_bleibt(b, frag, db):
    frag("Timer auf 20 Minuten")
    db.timer_weg()
    assert frag("Mach das rückgängig").stimmung == "fehler"
    frag("Notiz: Hallo")
    b.schritte[0] = (b.schritte[0][0] - 3600, *b.schritte[0][1:])
    assert "nichts" in frag("Mach das rückgängig").text and db.notizen()


# --- Eigene Sätze ------------------------------------------------------
def test_eigener_satz_nach_ja(frag, db, sys_):
    a = frag("Wenn ich Zockerzeit sage, öffne Discord")
    assert a.stimmung == "frage" and "Zockerzeit" in a.text and not db.eigene_saetze()
    frag("Ja")
    assert "Discord ist geöffnet" in frag("Zockerzeit!").text and ("starte", "Discord") in sys_.aktionen
    frag("Mach das rückgängig")
    assert not db.eigene_saetze()


def test_eigener_satz_macht_heikles_nie_ohne_rueckfrage(frag, sys_):
    frag("Wenn ich sage Schicht im Schacht, dann fahre den Computer herunter")
    frag("Ja")
    a = frag("Schicht im Schacht")
    assert a is None or a.stimmung == "frage"
    frag("Wenn ich Schichtende sage, fahre den Computer herunter")
    frag("Ja")
    assert frag("Schichtende").stimmung == "frage" and not sys_.aktionen


@pytest.mark.parametrize("satz", ["Wenn ich ja sage, öffne Discord", "Wenn ich Stopp sage, öffne Discord", "Wenn ich Öffne Steam sage, öffne Discord", "Wenn ich Feierabend sage, tanze im Kreis"])
def test_eigener_satz_verdeckt_nichts(frag, db, satz):
    assert frag(satz).stimmung == "fehler" and not db.eigene_saetze()


def test_programmnamen_gehen_weiter(frag, db):
    assert "Messenger" in frag("Wenn ich Messenger sage, meine ich WhatsApp").text
    frag("Ja")
    assert db.aliase() == {"messenger": "WhatsApp"} and not db.eigene_saetze()


# --- Fridays Stimme ----------------------------------------------------
@pytest.mark.parametrize("satz, jetzt, neu", [("Sprich leiser", 1.0, .85), ("Du bist viel zu laut", 1.0, .7), ("Sprich bitte etwas lauter", .5, .65), ("Stell deine Stimme auf 40 Prozent", 1.0, .4), ("Sprich leiser", .1, .05)])
def test_eigene_stimme_nicht_der_computer(frag, sys_, satz, jetzt, neu):
    a = frag(satz, stimmlaut=jetzt)
    assert a.ui == [{"aktion": "stimme_laut", "wert": pytest.approx(neu)}] and sys_.laut == 50
    assert frag("Mach das rückgängig").ui == [{"aktion": "stimme_laut", "wert": jetzt}]


def test_lauter_als_voll_geht_nicht(frag, sys_):
    a = frag("Sprich lauter", stimmlaut=1.0)
    assert "100 Prozent" in a.text and not a.ui
    frag("Mach den Computer leiser")
    assert sys_.laut == 40


def test_ton_wird_nach_dem_ersten_satz_geschuetzt(db, monkeypatch):
    w = Welt(db, [], monkeypatch)
    rufe = []
    w.sys.eigener_ton_bleibt = lambda: rufe.append(1) or 1

    async def ablauf():
        for an in (True, False, True):
            await w.a.nachricht({"type": "wiedergabe", "an": an, "lauf": w.a.lauf})
        await asyncio.sleep(.35)
        assert len(rufe) == 1                       # nicht bei jedem Satz
        w.sys.eigener_ton_bleibt = lambda: rufe.append(0) or 0
        w.a._ton_frei -= 100
        await w.a.nachricht({"type": "wiedergabe", "an": True, "lauf": w.a.lauf})
        await asyncio.sleep(.35)
        assert len(rufe) == 2 and w.a._ton_frei == 0    # keine Tonspur gefunden: beim nächsten Satz wieder
    los(ablauf())


def test_windows_einstellung_nur_per_schalter_und_zurueck(db, monkeypatch):
    w = Welt(db, [], monkeypatch)
    stand = [2]

    def absenken(wert=None):
        stand[0] = stand[0] if wert is None else wert
        return stand[0]
    w.sys.absenken = absenken

    async def ablauf():
        await w.a.nachricht({"type": "absenken", "aus": True})
        assert stand == [3] and w.gesendet[-1]["absenken"] == 3
        await w.a.nachricht({"type": "absenken", "aus": True})
        await w.a.nachricht({"type": "absenken", "aus": False})
        assert stand == [2]
    los(ablauf())


@pytest.mark.skipif(sys.platform != "win32", reason="fragt die echte Windows-Tonverwaltung")
def test_tonverwaltung_unter_windows():
    from friday.system import erkenne_system
    s = erkenne_system()
    assert s.eigener_ton_bleibt() == 0 and s.eigener_ton_bleibt({os.getpid()}) == 0      # hier spielt niemand Ton, es darf nur nichts abbrechen
    vorher = s.absenken()
    assert vorher in (0, 1, 2, 3)
    try:
        assert s.absenken(3) == 3
    finally:
        assert s.absenken(vorher) == vorher


# --- Gedächtnis --------------------------------------------------------
def test_neue_tatsache_ersetzt_die_alte(db, monkeypatch):
    w = Welt(db, [claude(werkzeug("merken", text="Der Benutzer hat eine RTX 5070.", ersetzt="Der Benutzer hat eine GTX 1080."), grund="tool_use"), claude(text("Schick!")),
                  claude(werkzeug("merken", text="Der Benutzer mag Tee.", ersetzt="Er wohnt am Meer."), grund="tool_use"), claude(text("Gut."))], monkeypatch)
    g = w.d.gedaechtnis
    g.merke("Der Benutzer hat eine GTX 1080")

    async def ablauf():
        await w.sag("Ich habe mir übrigens eine neue Karte eingebaut")
        assert [x["text"] for x in g.alle()] == ["Der Benutzer hat eine RTX 5070."]
        await w.sag("Mach das rückgängig")
        assert [x["text"] for x in g.alle()] == ["Der Benutzer hat eine GTX 1080"]
        await w.sag("Neuerdings trinke ich gern was Warmes")
        assert len(g.alle()) == 2 and "nicht gefunden" in json.dumps(w.anfragen[3], ensure_ascii=False)
    los(ablauf())


def test_passendes_wissen_kommt_auch_wenn_es_alt_ist(db, monkeypatch):
    w = Welt(db, [claude(text("Vanille."))], monkeypatch)
    w.d.gedaechtnis.merke("Lieblingskuchen ist Käsekuchen")
    for i in range(60):
        w.d.gedaechtnis.merke(f"Unwichtige Sache Nummer {i}")
    los(w.sag("Welchen Lieblingskuchen soll ich mir wünschen?"))
    s = w.anfragen[0]["system"]
    assert "Käsekuchen" in s and "Nummer 59" in s and s.count("Unwichtige Sache") == 39
