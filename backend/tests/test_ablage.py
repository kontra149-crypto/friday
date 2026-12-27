"""Laufwerke, Ordner und Dateien: verstehen, finden, öffnen, nach vorn holen."""
import asyncio
import sys
import time
from pathlib import Path

import pytest

from friday.befehle import Kontext, saeubere
from friday.dateien import bewerte, suche, verstehe
from friday.system import Fenster, Laufwerk, NichtVerfuegbar, System


@pytest.mark.parametrize("satz, laufwerk, teile", [
    ("Öffne Laufwerk D: und suche den Ordner 3d.", "D", ["3d"]), ("Öffne Laufwerk D", "D", []), ("Öffne D:", "D", []), ("Öffne mir mal bitte die Festplatte D", "D", []),
    ("Öffne das D-Laufwerk", "D", []), ("Öffne Laufwerk Zeh", "C", []), ("Öffne den Ordner 3D auf Laufwerk D", "D", ["3D"]), ("Öffne 3D auf D", "D", ["3D"]),
    ("Suche auf Laufwerk D nach dem Ordner 3D", "D", ["3D"]), ("Öffne Modelle im Ordner 3D auf Laufwerk D", "D", ["3D", "Modelle"]),
    ("Öffne Laufwerk D, dann den Ordner 3D und darin den Unterordner Modelle", "D", ["3D", "Modelle"]), ("Geh auf Laufwerk E und öffne den Ordner Fotos nach Datum", "E", ["Fotos nach Datum"]),
    ("Öffne den Projekte-Ordner", "", ["Projekte"]), ("Kannst du den Ordner Urlaub öffnen?", "", ["Urlaub"]), ("Öffne den Ordner Die Siedler", "", ["Die Siedler"]),
    ("Öffne den Ordner 3D und hole ihn in den Vordergrund", "", ["3D"]), ("Suche die Datei Rechnung 2026.pdf", "", ["Rechnung 2026.pdf"]), ("Zeig mir was auf D ist", "D", [])])
def test_versteht(satz, laufwerk, teile):
    w = verstehe(saeubere(satz))
    assert (w.laufwerk, [x.name for x in w.teile]) == (laufwerk, teile)


@pytest.mark.parametrize("satz", ["Öffne Discord", "Öffne den Datei-Explorer", "Such in meinen Dateien nach Miete", "Wie voll ist Laufwerk D", "Suche auf Amazon nach Festplatte",
                                  "Starte den Virenscan auf Laufwerk D", "Öffne die Einstellungen", "Öffne den Ordner", "Öffne den Papierkorb"])
def test_anderes_bleibt_anderes(satz):
    assert verstehe(saeubere(satz)) is None


def test_pfad():
    assert verstehe(r"Öffne C:\Program Files\Friday").pfad == r"C:\Program Files\Friday"


def test_bewertung():
    assert bewerte(["3D"], "3 d") == bewerte(["drei D", "3 D"], "3D") == bewerte(["rechnung"], "Rechnung.pdf", True) == 1
    assert .8 <= bewerte(["3D"], "Meine 3D-Modelle") < 1 and .8 <= bewerte(["Bambu"], "Bambu Studio") < 1
    assert bewerte(["3D"], "Dokumente") < .8 and bewerte(["Musik"], "Bilder") < .8


@pytest.fixture
def platten(b, sys_, tmp_path):
    """Zwei nachgestellte Laufwerke mit einem Explorer, der Fenster öffnet."""
    for p in ("C/Users/ich/Desktop", "C/Windows/3D", "C/Projekte/Alt/Modelle", "D/3D/Modelle/Halter", "D/Spiele/Rennen", "D/node_modules/Spiele", "E/Sicherung/3D"):
        (tmp_path / p).mkdir(parents=True)
    for p in ("D/3D/halter.stl", "D/Spiele/setup.exe", "C/Users/ich/Rechnung 2026.pdf"):
        (tmp_path / p).write_text("x")
    offen = []
    sys_.laufwerke = lambda: [Laufwerk("C", "System", "fest", str(tmp_path / "C")), Laufwerk("D", "Daten", "fest", str(tmp_path / "D")), Laufwerk("E", "STICK", "wechsel", str(tmp_path / "E"))]
    sys_.bekannte_ordner = lambda: {"Schreibtisch": tmp_path / "C/Users/ich/Desktop", "Desktop": tmp_path / "C/Users/ich/Desktop"}

    def oeffne(p):
        if not p.exists():
            raise NichtVerfuegbar("Diesen Ort gibt es nicht.")
        offen.append(p.relative_to(tmp_path).as_posix())
        sys_.offen.append(Fenster(900 + len(offen), f"{p.name} – Datei-Explorer" if p.is_dir() else p.name, "explorer.exe" if p.is_dir() else "app.exe"))
    sys_.oeffne_pfad = oeffne
    sys_.zeige_im_ordner = lambda p: (oeffne(p.parent), offen.append("markiert " + p.name))
    b.warte, b.geduld = 1.0, 5
    return offen


def test_ordner_auf_laufwerk(frag, sys_, platten):
    a = frag("Öffne Laufwerk D: und suche den Ordner 3d.")
    assert platten == ["D/3D"] and a.stimmung == "fertig" and "Der Ordner 3D" in a.text and "ist offen" in a.text
    assert sys_.aktionen[-1] == ("vorn", "explorer.exe")


@pytest.mark.parametrize("satz, ziel", [
    ("Öffne Laufwerk D", "D"), ("Öffne die Festplatte Daten", "D"), ("Öffne den USB-Stick", "E"), ("Öffne den Ordner Modelle im Ordner 3D auf D", "D/3D/Modelle"), ("Öffne den Ordner Halter", "D/3D/Modelle/Halter"),
    ("Öffne den Ordner Desktop", "C/Users/ich/Desktop"), ("Öffne den Ordner Spiele", "D/Spiele"), ("Öffne die Datei Rechnung 2026", "C/Users/ich/Rechnung 2026.pdf"), ("Öffne den Ordner Benutzer auf Laufwerk C", "C/Users"),
    ("Öffne Rennen", "D/Spiele/Rennen")])
def test_findet_ueberall(frag, platten, satz, ziel):
    assert frag(satz).stimmung == "fertig" and platten == [ziel]


def test_name_wie_im_explorer(frag, platten):
    assert "Der Ordner Schreibtisch" in frag("Öffne den Ordner Schreibtisch").text and platten == ["C/Users/ich/Desktop"]


def test_stopp_beendet_die_suche_im_hintergrund(b, platten):
    async def los():
        import threading
        import types
        s = types.SimpleNamespace(fertig=threading.Event(), stopp=threading.Event(), genau=lambda: False, beste=list)
        b._weitersuchen(s, verstehe("Öffne den Ordner Halter"), "einen Ordner namens Halter", "Auf deinen Laufwerken")
        await asyncio.sleep(.05)
        b.suche_stopp()
        await asyncio.sleep(.05)
        return s.stopp.is_set() and b._suche.cancelled()
    assert asyncio.run(los()) and platten == []


def test_darin_und_naechster(frag, platten):
    frag("Öffne Laufwerk E")
    frag("Suche den Ordner 3D")                             # zuerst dort, wo er gerade ist
    assert platten == ["E", "E/Sicherung/3D"]


def test_mehrere_treffer(frag, platten):
    a = frag("Öffne den Ordner 3D")
    assert platten == ["D/3D"] and "einen weiteren Treffer" in a.text and "Windows" not in a.ui[0]["text"]
    assert "3D" in frag("Öffne den nächsten").text and platten[-1] == "E/Sicherung/3D"


def test_ehrlich_wenn_nichts_da_ist(frag, platten):
    a = frag("Öffne den Ordner Quatschkram auf Laufwerk D")
    assert a.stimmung == "fehler" and "keinen Ordner namens Quatschkram" in a.text and platten == ["D"]
    assert "Laufwerk X finde ich nicht. Vorhanden sind C, D und E." in frag("Öffne Laufwerk X").text
    assert frag("Öffne den Ordner Quatschkram").stimmung == "fehler" and len(platten) == 1


def test_programme_starten_nur_nach_ja(frag, platten):
    assert frag("Öffne die Datei setup auf Laufwerk D").stimmung == "frage" and platten == []
    assert "gestartet" in frag("Ja").text and platten == ["D/Spiele/setup.exe"]


def test_datei_suchen_zeigt_sie_nur(frag, platten):
    assert "markiert" in frag("Suche die Datei setup auf Laufwerk D").text and platten == ["D/Spiele", "markiert setup.exe"]


def test_suche_bricht_ab_und_folgt_keinen_kreisen(tmp_path):
    p = tmp_path
    for i in range(30):
        p = p / f"o{i}"
    p.mkdir(parents=True)
    (tmp_path / "kreis").symlink_to(tmp_path, target_is_directory=True) if sys.platform != "win32" else None
    t, s = suche([tmp_path], "gibt es nicht", 5)
    assert not t and s.fertig.is_set() and s.gesehen == 30
    t0 = time.monotonic()
    t, _ = suche([tmp_path], "o3", 5)
    assert [x.pfad.name for x in t] == ["o3"] and time.monotonic() - t0 < 2


def test_kein_netzwerk_und_keine_erfundenen_orte(tmp_path):
    for p in (Path("//server/freigabe"), tmp_path / "fehlt", Path("relativ")):
        with pytest.raises(NichtVerfuegbar):
            System().oeffne_pfad(p)


def test_lange_suche_meldet_sich(b, platten):
    gemeldet, b.geduld = [], 0
    b.melde = gemeldet.append

    async def los():
        import friday.dateien as d
        alt = d.Suche._ordner
        d.Suche._ordner = lambda self, *a: (time.sleep(.05), alt(self, *a))
        try:
            a = await b.verarbeite("Öffne den Ordner Halter", Kontext())
            for _ in range(80):
                await asyncio.sleep(.1)
                if gemeldet:
                    break
        finally:
            d.Suche._ordner = alt
        return a
    assert "Ich suche weiter" in asyncio.run(los()).text and "Halter" in gemeldet[0].text and platten == ["D/3D/Modelle/Halter"]
