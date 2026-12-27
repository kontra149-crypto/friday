"""Laufwerke, Ordner und Dateien finden: versteht den Wunsch und sucht auf allen Laufwerken. Liest nur Namen, nie Inhalte."""
from __future__ import annotations

import os
import re
import threading
import time
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path

from .programme import aehnlich, norm

# Diese Dateien führen etwas aus. Friday startet sie nur nach einem „Ja“.
STARTBAR = frozenset(".exe .com .scr .pif .bat .cmd .ps1 .psm1 .vbs .vbe .js .jse .wsf .wsh .hta .msi .msp .mst .msix .appx .appinstaller .lnk .url .appref-ms .application .gadget "
                     ".reg .jar .py .pyw .msc .cpl .inf .scf .library-ms .settingcontent-ms .chm .hlp .iso .img .vhd .vhdx .rdp .xll .ahk .sh".split())
# Hier liegt fast nie, was jemand meint: kommt erst dran, wenn sonst nichts passt.
SPAETER = frozenset("windows appdata programdata node_modules __pycache__ winsxs $windows.~bt $windows.~ws windows.old site-packages perflogs recovery msocache $winreagent".split())
NIE = frozenset(("$recycle.bin", "system volume information", "$extend"))
GENUG = 200                 # so viele Treffer reichen immer

_BUCHSTABE = {"ah": "a", "be": "b", "bee": "b", "ce": "c", "ze": "c", "zeh": "c", "cee": "c", "de": "d", "dee": "d", "deh": "d", "eh": "e", "eff": "f", "ef": "f", "ge": "g", "geh": "g", "gee": "g",
              "ha": "h", "ih": "i", "jot": "j", "ka": "k", "kah": "k", "el": "l", "em": "m", "en": "n", "oh": "o", "pe": "p", "ku": "q", "er": "r", "es": "s", "te": "t", "uh": "u", "vau": "v", "we": "w",
              "ix": "x", "ypsilon": "y", "zett": "z", "zet": "z"}
_LW = r"(?:laufwerk|laufwerks|festplatte|platte|partition|ssd|hdd|datenträger)"
_BST = r"(?:[a-z]|" + "|".join(sorted(_BUCHSTABE, key=len, reverse=True)) + ")"
_VOR = r"(?:(?:auf|in|im|von|vom|unter|aus|bei)\s+)?(?:(?:der|dem|den|das|die|mein|meine|meiner|meinem|meinen)\s+)?"
LAUFWERK = re.compile(rf"{_VOR}(?:\b{_LW}\s*(?:mit dem buchstaben\s+)?(?P<a>{_BST})\b(?!-):?\\?|(?<![\w])(?P<b>[a-z])\s?:(?:\\(?!\w))?(?!\w)|\b(?P<c>[a-z])[- ]{_LW}\b)", re.I)
KURZ_LW = re.compile(r"\b(?:auf|in|von)\s+(?P<a>[A-Z])\b(?!\w|\s*:)")                       # „auf D“, nur groß geschrieben
PFAD = re.compile(r"(?<!\w)(?P<p>[a-z]:[\\/][^\"<>|?*\n]*)", re.I)
VERB = (r"(?:öffne?|oeffne|zeig(?:e)?|such(?:e)?|finde|geh(?:e)?|spring(?:e)?|wechsle|navigiere|mach(?:e)?|ruf(?:e)?|starte?|schau(?:e)?|guck(?:e)?|hol(?:e)?|bring(?:e)?)")
_FUELL = (r"(?:mir|mich|mal|bitte|und|dann|danach|dort|darin|darauf|drin|einfach|kurz|jetzt|doch|gleich|nach|heraus|raus|auf|in|im|von|vom|aus|unter|in den vordergrund|nach vorn(?:e)?|"
          r"namens|mit dem namen|der heißt|die heißt|das heißt|heißt|genannt|(?:hier )?(?:auf|von) (?:dem|meinem|diesem) (?:pc|computer|rechner)|auf allen laufwerken|überall)")
_ARTIKEL = r"(?:mein(?:e[nmrs]?)?|de[nrms]|die|das|eine?[nmr]?)"
VORN, HINTEN = re.compile(rf"^(?:{_FUELL}|{_ARTIKEL})(?=\s|$)\s*", re.I), re.compile(rf"(?:^|\s+)(?:{_FUELL}|{_ARTIKEL}|da|ihn)$", re.I)
GENANNT = re.compile(r"^(?:namens|mit dem namen|der heißt|die heißt|das heißt|heißt|genannt|mal|bitte)\s+", re.I)       # nach „Ordner“ gehört jedes weitere Wort zum Namen, auch „Die Siedler“
ANDERES = re.compile(r"\b(?:datei-?\s?explorer|dokumenten|wissensordner|unterlagen|viren\w*|sicherung|speicherplatz|papierkorb leeren|temperatur\w*|gesund\w*|zustand)\b|\bin (?:meinen|allen) dateien\b", re.I)
VORDERGRUND = re.compile(r"(?:\s*(?:,|\bund\b))?\s*(?:dann )?(?:hol|bring|zeig|setz|leg)\w* (?:ihn|sie|es|das|den|dies\w*|alles)(?: mir| bitte| dann)*(?: (?:in den vordergrund|nach vorn(?:e)?|nach oben|an))?$|\s*\b(?:in den|im) vordergrund$", re.I)

ART = r"(?:(?P<u>unter|haupt)?(?:-?ordner|verzeichnis)s?|(?P<d>datei|dokument)(?!-)|(?P<l>" + _LW + r"))"
ZAHLWORT = {"null": "0", "eins": "1", "ein": "1", "zwei": "2", "drei": "3", "vier": "4", "fünf": "5", "sechs": "6", "sieben": "7", "acht": "8", "neun": "9", "zehn": "10"}


@dataclass
class Teil:
    name: str
    datei: bool = False


@dataclass
class Wunsch:
    laufwerk: str = ""                                      # Buchstabe, groß
    name_laufwerk: str = ""                                 # „Festplatte Daten“, „USB-Stick“
    teile: list[Teil] = field(default_factory=list)         # von außen nach innen
    pfad: str = ""
    zeigen: bool = False                                    # nur gesucht: eine Datei wird gezeigt, nicht gestartet


@dataclass(frozen=True)
class Treffer:
    pfad: Path
    wert: float
    tiefe: int
    datei: bool = False
    name: str = ""              # wie Windows ihn anzeigt: „Dokumente“ heißt auf der Platte Documents
    system: bool = False        # liegt in Windows, AppData und Ähnlichem


def _rein(x: str, name: bool = False) -> str:
    """Füllwörter nur am Rand weg, damit „Fotos nach Datum“ ganz bleibt. name: steht hinter „Ordner“ oder „Datei“."""
    x, alt = " ".join(x.split()), None
    while x != alt:
        alt = x
        x = HINTEN.sub("", (GENANNT if name else VORN).sub("", x.strip(" |,:\"„“”'‚‘")))
    return x


def verstehe(text: str) -> Wunsch | None:
    """„Öffne Laufwerk D: und suche den Ordner 3D“ → Laufwerk D, Ordner 3D. None, wenn es nicht um Laufwerke, Ordner oder Dateien geht."""
    t = " ".join(text.replace("„", '"').replace("“", '"').split())
    k = re.match(rf"(?:(?:ich (?:will|möchte)|kannst du) )?{VERB}\b", t, re.I)
    if not k and not re.search(r"\b(?:öffnen|zeigen|suchen|finden|aufmachen)$", t, re.I):
        return None
    if ANDERES.search(t):
        return None
    w = Wunsch(zeigen=not re.search(r"\b(?:öffne?|öffnen|oeffne|starte?|mach(?:e)?|aufmachen)\b", t, re.I))
    t = VORDERGRUND.sub("", t)
    if p := PFAD.search(t):
        w.pfad = re.sub(r"\s+(?:öffnen|zeigen|auf)$", "", p["p"].strip(" \"'"), flags=re.I).replace("/", "\\")
        if len(w.pfad) > 3 or not t[p.end():].strip(' "'):
            return w
        w.pfad = ""
    genannt = False
    if m := LAUFWERK.search(t):
        b = (m["a"] or m["b"] or m["c"]).lower()
        w.laufwerk, genannt = _BUCHSTABE.get(b, b).upper(), True
        t = t[:m.start()] + " | " + t[m.end():]
    elif m := KURZ_LW.search(t):
        w.laufwerk, genannt = m["a"].upper(), True
        t = t[:m.start()] + " | " + t[m.end():]
    elif m := re.search(rf"{_VOR}\b(?:usb[- ]?)?(?:stick|usb[- ]?(?:stick|platte|festplatte|laufwerk)|speicherkarte|externe[nr]? festplatte)\b", t, re.I):
        w.name_laufwerk, genannt = "usb", True
        t = t[:m.start()] + " | " + t[m.end():]
    if not genannt and not re.search(rf"\b(?:{ART})\b", t, re.I):
        return None
    # Bindewörter mit neuem Verb trennen die Schritte: „und suche dort den Ordner …“
    t = re.sub(rf"(?:^|\s*(?:,|\||\bund\b|\bdann\b)\s*(?:und |dann |danach |dort |da |darin )*){VERB}\b", " | ", t, flags=re.I)
    t = re.sub(r"\s*,?\s*\bund (?:dann|danach|darin|dort|da|darunter)\b|\s*,\s*(?:dann|danach|darin|dort)\b", " | ", t, flags=re.I)
    t = re.sub(r"\b(?:öffnen|zeigen|suchen|finden|aufmachen)$", " ", t, flags=re.I)
    teile: list[tuple[int, Teil]] = []
    stellen = list(re.finditer(rf"(?P<vor>\b(?:in|im|aus|von|vom|unter)\s+(?:(?:dem|den|der|meinem|meinen)\s+)?)?\b{ART}\b", t, re.I))
    davor = _rein(t[:stellen[0].start()] if stellen else t.replace("|", " "))
    if not stellen:                                         # „öffne 3D auf D“
        if davor and not re.match(r"(?:was|alles|inhalt|den inhalt)\b", davor, re.I):
            teile.append((0, Teil(davor)))
    for i, m in enumerate(stellen):
        ende = stellen[i + 1].start() if i + 1 < len(stellen) else len(t)
        name = _rein(t[m.end():ende].replace("|", " "), True)
        if m["l"]:
            if name and not w.laufwerk:
                w.name_laufwerk = name
            continue
        if not name and i == 0 and davor:                   # „den Projekte-Ordner“
            name, davor = davor.rstrip(" -"), ""
        if name:
            teile.append((-i - 1 if m["vor"] and i else i + 1, Teil(name, bool(m["d"]))))
    if stellen and davor and teile and stellen[0]["vor"]:  # „öffne Modelle im Ordner 3D“
        teile.append((99, Teil(davor)))
    w.teile = [x for _, x in sorted(teile, key=lambda x: x[0])]
    if any(len(norm(x.name)) == 0 or len(x.name) > 120 for x in w.teile):
        return None
    return w if w.laufwerk or w.name_laufwerk or w.teile else None


def _formen(name: str) -> list[str]:
    """Wie der Name gemeint sein kann: „drei D“ ist auch „3D“."""
    aus = [name]
    ziffern = " ".join(ZAHLWORT.get(x.lower(), x) for x in name.split())
    if ziffern != name:
        aus.append(ziffern)
    if m := re.fullmatch(r"(null|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn)([a-z])", name, re.I):
        aus.append(ZAHLWORT[m[1].lower()] + m[2])
    return aus


def bewerte(gesucht: list[str], name: str, datei: bool = False) -> float:
    """1 = genau dieser Name. Leerzeichen, Striche, Groß- und Kleinschreibung zählen nicht."""
    wert = 0.0
    namen = [name, os.path.splitext(name)[0]] if datei else [name]
    for g in gesucht:
        eng = norm(g).replace(" ", "")
        for n in namen:
            e = norm(n).replace(" ", "")
            if not eng or not e:
                continue
            if eng == e:
                return 1.0
            if e[0] == eng[0] or eng in e:                  # der teure Vergleich nur, wenn es sich lohnen kann
                wert = max(wert, min(.97, aehnlich(g, n)))
                if len(eng) < 4 and re.search(rf"(?:^|\W|_){re.escape(g)}(?:$|\W|_)", n, re.I):
                    wert = max(wert, .87)                   # „3D“ in „Meine 3D-Modelle“
    return wert


class Suche:
    """Durchsucht Ebene für Ebene, jedes Laufwerk für sich. Was oben liegt, wird deshalb zuerst gefunden."""

    def __init__(self, wurzeln: list[Path], name: str, datei: bool = False, beide: bool = False):
        self.wurzeln, self.datei, self.beide = wurzeln, datei, beide
        self.gesucht = _formen(name)
        self.treffer: list[Treffer] = []
        self.stopp, self.fertig = threading.Event(), threading.Event()
        self._sperre = threading.Lock()
        self._offen = len(wurzeln)
        self._genau_tiefe: int | None = None
        self.gesehen = 0

    def starte(self) -> None:
        if not self.wurzeln:
            self.fertig.set()
        for w in self.wurzeln:
            threading.Thread(target=self._laufwerk, args=(w,), name="Ordnersuche", daemon=True).start()

    def _laufwerk(self, wurzel: Path) -> None:
        try:
            erst, dann, system = deque([(str(wurzel), 1)]), deque(), False
            while (erst or dann) and not self.stopp.is_set():
                if not erst:
                    if self.treffer:                        # es passt schon etwas: Systemordner bleiben zu
                        return
                    erst, dann, system = dann, deque(), True
                ordner, tiefe = erst.popleft()
                if self._genau_tiefe is not None and tiefe > self._genau_tiefe + 2:
                    return                                  # tiefer liegende Namensvettern verlängern nur das Warten
                self._ordner(ordner, tiefe, erst, dann, system)
        finally:
            with self._sperre:
                self._offen -= 1
                if not self._offen:
                    self.fertig.set()

    def _ordner(self, ordner: str, tiefe: int, erst: deque, dann: deque, system: bool = False) -> None:
        try:
            with os.scandir(ordner) as liste:
                for e in liste:
                    try:
                        ist_ordner = e.is_dir(follow_symlinks=False)
                        if ist_ordner and e.is_junction():
                            continue                        # Verknüpfungen im Dateisystem führen im Kreis
                    except OSError:
                        continue
                    klein = e.name.lower()
                    if ist_ordner:
                        self.gesehen += 1
                        if klein in NIE:
                            continue
                        (dann if klein in SPAETER else erst).append((e.path, tiefe + 1))
                    if ist_ordner != self.datei or self.beide:
                        wert = bewerte(self.gesucht, e.name, not ist_ordner)
                        if wert >= .8:
                            self._merke(Treffer(Path(e.path), wert, tiefe, not ist_ordner, system=system))
        except OSError:
            pass                                            # gesperrt oder gerade verschwunden

    def _merke(self, t: Treffer) -> None:
        with self._sperre:
            if t.wert == 1 and not t.system:
                self._genau_tiefe = min(t.tiefe, self._genau_tiefe if self._genau_tiefe is not None else 99)
            if len(self.treffer) < GENUG or t.wert == 1:
                self.treffer.append(t)

    def genau(self) -> bool:
        return self._genau_tiefe is not None

    def beste(self) -> list[Treffer]:
        """Nur die besten: genaue Namen, sonst die ähnlichsten. Was weiter oben liegt, zuerst."""
        with self._sperre:
            t = [x for x in self.treffer if not x.system] or list(self.treffer)
        if not t:
            return []
        oben = max(x.wert for x in t)
        return sorted((x for x in t if x.wert >= oben - .06 and (oben < 1 or x.wert == 1)), key=lambda x: (-round(x.wert, 1), x.tiefe, len(str(x.pfad)), str(x.pfad).lower()))


def suche(wurzeln: list[Path], name: str, frist: float, datei: bool = False, beide: bool = False, stopp: threading.Event | None = None) -> tuple[list[Treffer], Suche]:
    s = Suche(wurzeln, name, datei, beide)
    s.starte()
    ende, genau_seit = time.monotonic() + frist, None
    while not s.fertig.wait(.05):
        jetzt = time.monotonic()
        if stopp and stopp.is_set():
            s.stopp.set()
            return [], s
        if s.genau():
            genau_seit = genau_seit or jetzt
            if jetzt - genau_seit > 1.2:                    # die anderen Laufwerke bekommen noch einen Moment
                s.stopp.set()
                break
        if jetzt > ende:
            break
    return s.beste(), s
