from datetime import datetime, timedelta

import pytest

from friday.system import Fenster


# Alle Beispielbefehle aus dem Master-Prompt und dem Notizzettel, dazu übliche Varianten.
@pytest.mark.parametrize("satz, erwartet", [
    ("Öffne Discord und Spotify.", [("starte", "Discord"), ("starte", "Spotify")]),
    ("Öffne WhatsApp", [("starte", "WhatsApp")]),
    ("öffne whats app", [("starte", "WhatsApp")]),
    ("Kannst du bitte Discord öffnen?", [("starte", "Discord")]),
    ("Starte Chrome", [("starte", "Google Chrome")]),
    ("Mach den Taschenrechner auf", [("starte", "Rechner")]),
    ("Öffne VS Code", [("starte", "Visual Studio Code")]),
    ("Google öffnen", [("url", "https://www.google.de")]),
    ("Öffne YouTube", [("url", "https://www.youtube.com")]),
    ("Öffne die Windows-Einstellungen", [("starte", "Windows-Einstellungen")]),
    ("Suche nach günstigen Monitoren", [("url", "https://www.google.com/search?q=g%C3%BCnstigen+Monitoren")]),
    ("Google mal nach Pizza & Pasta", [("url", "https://www.google.com/search?q=Pizza+%26+Pasta")]),
    ("Sperre den Computer", [("sperren",)]),
    ("Brich das Herunterfahren ab", [("abbruch",)]),
    ("Ton aus", [("stumm", True)]),
])
def test_wirkung(frag, sys_, satz, erwartet):
    a = frag(satz)
    assert a and a.stimmung == "fertig", a
    assert sys_.aktionen == erwartet


@pytest.mark.parametrize("satz, methode_text", [
    ("Wie spät ist es?", "Uhr"), ("Welcher Tag ist heute?", "Heute ist"), ("Wie viele Tage sind es noch bis Weihnachten?", "Weihnachten"),
    ("Erzähl mir einen Witz", "."), ("Motiviere mich", "."), ("Wer bist du?", "Friday"), ("Was kannst du alles?", "Programme"),
    ("Wie hoch ist meine CPU-Auslastung?", "Prozessor"), ("Wie geht es meinem PC?", "Prozessor"), ("Danke!", "."),
    ("Wie viel Speicherplatz habe ich noch?", "aufwerk"),
])
def test_auskunft(frag, satz, methode_text):
    a = frag(satz)
    assert a and methode_text in a.text, a


def test_unbekanntes_geht_ans_gehirn(frag, sys_):
    for s in ("Was hältst du von Pizza Hawaii?", "Wie geht es dir?", "Erkläre mir Quantenphysik", "Freitag gehe ich ins Kino",
              "Ich überlege, ob ich einen neuen Computer kaufe", "Schreibe mir ein Gedicht über den Winter"):
        assert frag(s) is None, s
    assert sys_.aktionen == []


def test_programm_ohne_fenster_wird_nicht_als_offen_gemeldet(frag, sys_):
    sys_.startet_nicht.add("Steam")
    a = frag("Öffne Steam")
    assert "gestartet" in a.text and "noch kein Fenster" in a.text


def test_unbekanntes_programm(frag, sys_):
    a = frag("Öffne Photoshop")
    assert a.stimmung == "fehler" and "Photoshop" in a.text and not sys_.aktionen


def test_offenes_programm_kommt_nach_vorn(frag, sys_):
    sys_.offen = [Fenster(1, "Freunde - Discord", "Discord.exe")]
    assert frag("Öffne Discord").text == "Discord ist geöffnet."
    assert sys_.aktionen == [("vorn", "Discord.exe")]


def test_schliessen_prueft_ergebnis(frag, sys_):
    sys_.offen = [Fenster(1, "Musik", "Spotify.exe"), Fenster(2, "Text - Word", "WINWORD.EXE")]
    assert frag("Schließe Spotify").text == "Spotify ist geschlossen."
    sys_.schliesst_nicht.add("WINWORD.EXE")
    a = frag("Beende Word")
    assert a.stimmung == "fehler" and "noch offen" in a.text
    assert "nicht offen" in frag("Schließe Steam").text


def test_monitore(frag, sys_):
    sys_.offen = [Fenster(1, "Freunde - Discord", "Discord.exe")]
    assert frag("Schiebe Discord auf meinen zweiten Monitor").text == "Discord ist verschoben."
    frag("Verschiebe Discord auf den linken Bildschirm")
    assert [a[2] for a in sys_.aktionen] == [1, 1]
    assert "nur 2 Monitore" in frag("Schiebe Discord auf den dritten Monitor").text
    assert frag("Minimiere Discord").text == "Discord ist minimiert."


def test_lautstaerke(frag, sys_):
    assert frag("Mach den Computer etwas leiser").text == "Lautstärke 40 %."
    assert frag("Lauter").text == "Lautstärke 50 %."
    assert frag("Stelle die Lautstärke auf 30 Prozent").text == "Lautstärke 30 %."
    assert frag("Lautstärke auf zwanzig").text == "Lautstärke 20 %."


@pytest.mark.parametrize("satz, aktion", [
    ("Fahre meinen Computer in 30 Minuten herunter", ("aus", 1800)), ("Fahr den Computer herunter", ("aus", 15)),
    ("Herunterfahren", ("aus", 15)), ("Computer ausschalten", ("aus", 15)), ("Starte den Computer neu", ("neustart", 15)),
    ("Neustart in 10 Minuten", ("neustart", 600)),
])
def test_herunterfahren_nur_nach_ja(frag, sys_, satz, aktion):
    a = frag(satz)
    assert a.stimmung == "frage" and sys_.aktionen == []
    frag("Ja, mach das")
    assert sys_.aktionen == [aktion]
    frag("Ja")                              # ein zweites Ja darf nichts mehr auslösen
    assert sys_.aktionen == [aktion]


def test_nein_und_neuer_befehl_verwerfen_rueckfrage(frag, sys_, b):
    frag("Herunterfahren")
    assert "lasse es" in frag("Nein").text
    frag("Herunterfahren")
    frag("Wie spät ist es?")
    frag("Ja")
    assert sys_.aktionen == []
    frag("Herunterfahren")
    b.freigaben._offen.seit -= 60           # Rückfrage ist verfallen
    frag("Ja")
    assert sys_.aktionen == []


def test_messenger_beispiel(frag, sys_, db):
    a = frag("Mit Messenger meine ich immer WhatsApp.")
    assert a.stimmung == "frage" and db.aliase() == {}
    frag("Ja")
    assert db.aliase() == {"messenger": "WhatsApp"}
    frag("Öffne meinen Messenger")
    assert sys_.aktionen == [("starte", "WhatsApp")]


def test_mehrdeutig_fragt_nach(b, sys_, frag):
    from friday.system import Programm
    sys_.programme = lambda: [Programm("Anno 1800", "a"), Programm("Anno 2070", "b")]
    a = frag("Öffne Anno")
    assert a.stimmung == "frage" and "Anno 1800 oder Anno 2070" in a.text


def test_timer(frag, db):
    assert frag("Stelle einen Timer auf 20 Minuten").text == "Timer läuft: 20 Minuten."
    assert "Noch" in frag("Wie lange noch?").text and len(db.timer()) == 1
    assert frag("Timer abbrechen").text == "Timer gestoppt."
    assert frag("Ich stelle ein Thema auf 20 Minuten.").text == "Timer läuft: 20 Minuten."
    assert frag("Timer auf zwei Stunden").text == "Timer läuft: 2 Stunden."


def test_erinnerung_landet_im_dashboard(frag):
    a = frag("Erinnere mich morgen um 15 Uhr an meinen Termin")
    morgen = datetime.now() + timedelta(days=1)
    assert a.ui == [{"aktion": "termin", "txt": "Termin", "at": f"{morgen:%Y-%m-%d}T15:00"}]
    assert "morgen um 15:00 Uhr" in a.text
    assert frag("Erinnere mich an die Wäsche").stimmung == "fehler"


def test_termine_kommen_nur_aus_echten_daten(frag):
    assert "nichts mehr" in frag("Was steht heute noch an?").text
    in2h = datetime.now() + timedelta(minutes=2)
    if in2h.date() == datetime.now().date():
        a = frag("Was steht heute noch an?", termine=[{"txt": "Zahnarzt", "at": f"{in2h:%Y-%m-%dT%H:%M}"},
                                                      {"txt": "Alt", "at": "2020-01-01T10:00"}, {"txt": "kaputt"}])
        assert "ein Termin" in a.text and "Zahnarzt" in a.text and "Alt" not in a.text


def test_aufgaben_und_einkaufsliste(frag):
    a = frag("Setze Milch und Brot auf die Einkaufsliste")
    assert [u["txt"] for u in a.ui] == ["Einkauf: Milch", "Einkauf: Brot"] and "Milch und Brot stehen" in a.text
    assert "2 Aufgaben" in frag("Was muss ich noch erledigen?", aufgaben=[{"txt": "A"}, {"txt": "B"}, {"txt": "C", "done": True}]).text


def test_notizen(frag, db):
    assert frag("Notizen erstellen").stimmung == "frage"
    assert frag("Der Router steht im Keller, Regal 3.").text == "Notiert."
    frag("Notiz: Passwort ändern bei der Bank")
    assert [n["text"] for n in db.notizen()] == ["Passwort ändern bei der Bank", "Der Router steht im Keller, Regal 3."]
    assert "2 Notizen" in frag("Notizen vorlesen").text
    assert "Router" in frag("Suche in meinen Notizen nach Router").text
    frag("Lösche die letzte Notiz")
    assert len(db.notizen()) == 2
    frag("Ja")
    assert len(db.notizen()) == 1


def test_wetter(frag):
    a = frag("Wie wird das Wetter?", stadt="Köln")
    assert a.text == "In Köln sind es -2 °C, leichter Schneefall. Heute -3 bis 1 °C, Regenrisiko 80 %." and a.quellen
    assert frag("Wetter morgen in Köln").text.startswith("Morgen in Köln: bedeckt")
    assert frag("Wie ist das Wetter?").ui == [{"aktion": "ort"}]
    assert "finde ich nicht" in frag("Wetter in Nirgendwo").text


def test_wikipedia_mit_quelle(frag):
    for s in ("Wikipedia-Suche nach Python-Programmierung", "Suche auf Wikipedia nach Python", "Was ist Python?"):
        a = frag(s)
        assert a.text == "Python ist eine universelle Programmiersprache. Sie ist gut lesbar.", s
        assert a.quellen[0]["url"].startswith("https://de.wikipedia.org/")
    assert "nichts" in frag("Recherchiere xyzzy").text


def test_musik(tmp_path, sys_, frag):
    assert frag("Musik abspielen").stimmung == "fehler"
    (tmp_path / "A - Lied.mp3").write_bytes(b"x")
    sys_.musik = tmp_path
    a = frag("Musik abspielen")
    assert a.ui[0]["titel"][0]["url"].startswith("file://") and a.text == "Ich spiele A - Lied."
    assert frag("Nächster Titel").ui == [{"aktion": "medien", "taste": "weiter"}]


def test_defekte_faehigkeit_reisst_nichts_mit(frag, sys_, db):
    sys_.lautstaerke = lambda *_: 1 / 0
    assert frag("Lauter").stimmung == "fehler"
    assert db.protokoll()[0]["aktion"].startswith("fehler:laut_schritt")
    assert frag("Wie spät ist es?").stimmung == "fertig"
