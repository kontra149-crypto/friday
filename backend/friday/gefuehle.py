"""Welches Gefühl passt gerade? Hier wird nur entschieden. Gezeigt wird es im Dashboard (app/gefuehl.js).

Drei Quellen, ohne eine einzige zusätzliche Anfrage:
- der Satz des Benutzers, geprüft auf diesem Computer: für die sofortige Reaktion
- eine unsichtbare Marke am Anfang der KI-Antwort, zum Beispiel [[freude 0.6]]: für die Stimmung der Antwort
- das Ergebnis eines Auftrags: genickt wird erst, wenn wirklich etwas geschehen ist
Im Zweifel bleibt das Gesicht ruhig.
"""
from __future__ import annotations

import re
import time
from dataclasses import dataclass

GEFUEHLE = ("begruessung", "zuhoeren", "humor", "nachdenken", "rueckfrage", "erklaeren", "dank", "mitgefuehl", "unsicherheit", "bestaetigung", "ruhe", "ueberraschung",
            "skepsis", "freude", "konzentration")
FROH = {"begruessung", "humor", "dank", "freude", "ueberraschung"}      # nach etwas Traurigem nicht
ERNST_FRAGEN, ERNST_SEKUNDEN = 4, 300                                  # so lange wirkt etwas Belastendes nach, höchstens
PAUSE_FROH = 18                                                        # Sekunden: nicht bei jeder Antwort lächeln

REGEL = """
Beginne jede Antwort mit einer Marke für deinen Gesichtsausdruck in doppelten eckigen Klammern: Wort und Stärke von 0.3 bis 1, zum Beispiel [[ruhe 0.5]] oder [[mitgefuehl 0.7]].
Erlaubt sind ruhe, erklaeren, rueckfrage, freude, humor, mitgefuehl, dank, unsicherheit, ueberraschung, skepsis, konzentration. Die Marke wird nie vorgelesen und nie angezeigt, erwähne sie nicht.
Wähle nach dem ganzen Gespräch, nicht nach einzelnen Wörtern, was ein aufmerksamer Mensch dabei zeigen würde. Meistens ist das ruhe. Im Zweifel auch. Bei Kummer, Krankheit, Verlust oder Misserfolg mitgefuehl, nie freude oder humor."""

_MARKE = re.compile(r"\s*\[\[\s*([A-Za-zäöüß]{3,16})(?:[\s:;,]+([01](?:[.,]\d+)?))?[^\[\]]{0,20}\]\]\s*")
_ANFANG = re.compile(r"\[(?:\[[^\[\]\n]{0,44}\]?)?$")                   # könnte noch eine Marke werden


@dataclass
class Gefuehl:
    gefuehl: str
    staerke: float = 0.65
    sicher: float = 0.9
    ernst: bool = False
    wechsel: bool = False       # die Lage hat sich eindeutig gewendet, zum Beispiel doch noch bestanden

    def als_dict(self) -> dict:
        return {"gefuehl": self.gefuehl, "staerke": round(self.staerke, 2), "sicher": self.sicher, "ernst": self.ernst, "wechsel": self.wechsel}


def _lies(m: re.Match) -> Gefuehl | None:
    name = m[1].lower().translate(str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"}))
    if name not in GEFUEHLE:
        return None
    return Gefuehl(name, min(1.0, max(0.3, float(m[2].replace(",", ".")))) if m[2] else 0.6)


def trenne(text: str) -> tuple[str, Gefuehl | None]:
    """Text ohne Marken und das erste gültige Gefühl darin."""
    gefunden = [g for m in _MARKE.finditer(text) if (g := _lies(m))]
    sauber = _MARKE.sub(lambda m: "" if not m.start() or m.end() == len(text) else " ", text)
    return sauber if gefunden or sauber != text else text, gefunden[0] if gefunden else None


class Filter:
    """Nimmt die Marke aus einem Text, der Stück für Stück ankommt. Nichts davon erreicht Anzeige oder Stimme."""

    def __init__(self):
        self._rest, self.gefuehl, self._leer = "", None, True

    def neu(self) -> str:
        """Eine neue Runde beginnt. Was noch zurückgehalten wurde, war doch gewöhnlicher Text."""
        rest, self._rest, self._leer = self._rest, "", True
        return "" if rest.startswith("[[") else rest

    def gib(self, stueck: str) -> str:
        text, g = trenne(self._rest + stueck)
        self.gefuehl = self.gefuehl or g
        m = _ANFANG.search(text)
        self._rest = text[m.start():] if m else ""
        text = text[: m.start()] if m else text
        if self._leer:
            text = text.lstrip()
            self._leer = not text
        return text


# ---- Der Satz des Benutzers -------------------------------------------------
_NICHT = r"(?:nicht|nich|net|kein\w*|nie|leider nicht)"
_TRAUER = re.compile(
    r"\b(?:gestorben|verstorben|tot|beerdigung|trauer\w*|eingeschläfert|verloren gegangen|schluss gemacht|verlassen (?:hat|worden)|getrennt|scheidung|gekündigt worden|entlassen worden|krebs|krankenhaus|unfall|fehlgeburt|"
    r"traurig|deprimiert|verzweifelt|einsam|überfordert|erschöpft|heulen|weinen|geweint|niedergeschlagen|hoffnungslos|enttäuscht|durchgefallen|"
    r"(?:job|arbeit|stelle|wohnung|vater|mutter|oma|opa|hund|katze|kater|freund|freundin)\w* verloren)\b|"
    r"\b(?:schlecht\w*|schlimm\w*|furchtbar\w*|schrecklich\w*|mies\w*|beschissen\w*|scheiß\w*|hart\w*|anstrengend\w*) (?:tag|woche|nacht|zeit|nachricht\w*)\b|"
    r"\b(?:mir|ihm|ihr|uns) (?:geht|ging|gehts) ?(?:es )?(?:\w+ ){0,3}(?:schlecht|mies|dreckig|nicht (?:so )?gut|nicht besonders)\b|\bgeht(?: es|'s|s)? mir (?:\w+ ){0,3}(?:schlecht|mies|dreckig|nicht (?:so )?gut)\b|"
    r"\b(?:ich habe? )?(?:angst|schmerzen|kummer|liebeskummer|heimweh)\b|\bich kann nicht mehr\b|\b(?:ist|war|läuft) (?:gerade )?alles (?:zu viel|sinnlos|schlecht)\b", re.I)
_ERFOLG = r"(?:bestanden|geschafft|gewonnen|befördert|hingekriegt|hinbekommen|geklappt|gelungen|gut (?:gegangen|ausgegangen|gelaufen)|zusage|eingestellt worden|verlobt|gesund)"
_FEHLSCHLAG = re.compile(rf"\b{_NICHT}\b(?:\s+\w+){{0,3}}\s+{_ERFOLG}\b|\b(?:absage|misslungen|schiefgegangen|schiefgelaufen|vermasselt|verhauen)\b", re.I)
_FREUDE = re.compile(rf"\b(?:habe?|hab|haben|bin|wurde|ist|hat|sind|war)\b.*\b{_ERFOLG}\b|\b(?:gute|tolle|super) (?:nachricht\w*|neuigkeit\w*)\b|\bich (?:freue? mich|bin (?:so |total |richtig |sehr |mega )?(?:glücklich|happy|froh|stolz))\b|"
                     r"\bich habe? (?:den|die|einen|eine) (?:neuen? )?(?:job|stelle|ausbildungsplatz|wohnung|zusage)(?! (?:verlor|abgesag|gekündig))", re.I)
_WENDE = re.compile(rf"\b(?:aber|doch|trotzdem|dann|zum glück)\b(?:(?!\bnicht\b).)*\b{_ERFOLG}\b", re.I)
_ANNAHME = re.compile(r"\b(?:ich dachte|dachte schon|hatte (?:schon )?(?:angst|befürchtet)|fast|beinahe|erst)\b", re.I)
_OFFEN = re.compile(r"\b(?:wenn|falls|ob|hoffentlich|hoffe|könnte|würde|vielleicht|morgen|bald|werde|wie|wer|wann|wo|was)\b", re.I)
_DANK = re.compile(r"\b(?:danke?|dankeschön|vielen dank|besten dank|tausend dank|ich danke dir)\b(?! nein)", re.I)
_WITZ = re.compile(r"\b(?:nur|bloß) (?:ein |'n |n )?(?:witz|scherz|spaß|spass)\b|\bspaß beiseite\b|\bhaha\w*|\bhihi\w*|\blol\b|😂|🤣|😄|\bich (?:mach|mache) nur spaß\b|\bwar (?:nur |doch )?(?:ein )?(?:witz|scherz|spaß)\b", re.I)
_KEIN_WITZ = re.compile(r"\b(?:kein|nicht)\w* (?:ein )?(?:witz|scherz|spaß|lustig|witzig)\b", re.I)
_ERZAEHL = re.compile(r"\bich (?:muss|möchte|will|wollte) dir (?:\w+ ){0,3}(?:erzählen|sagen|zeigen|berichten)\b|\bhör (?:mir )?(?:mal |bitte )?zu\b|\bweißt du was\b", re.I)
_STAUN = re.compile(r"\b(?:stell dir (?:mal )?vor|du glaubst (?:es )?nicht|rate mal|das errätst du nie)\b", re.I)
_GRUSS = re.compile(r"^(?:hallo|hi|hey|moin|servus|guten (?:morgen|tag|abend)|na)(?:,? (?:friday|freitag|lina|du))?[\s!.,]*$", re.I)
_FRAGE = re.compile(r"\?\s*$|^(?:wie|was|warum|wieso|weshalb|wer|wo|wann|welche\w*|kannst|könntest|kann|soll|hast|ist|sind|gibt|glaubst|findest)\b", re.I)
_ICH = re.compile(r"\b(?:ich|mir|mich|mein\w*|wir|uns|unser\w*)\b", re.I)
_BEFEHL = re.compile(r"^(?:bitte )?(?:öffne|schließe?|starte|stoppe?|spiele?|such\w*|google|zeige?|mach|stell(?! dir)\w*|setze?|schreib\w*|notiz|notiere|erinner\w*|trag\w*|lies|lösch\w*|ruf|schick\w*|recherch\w*|wikipedia)\b", re.I)


class Lage:
    """Das Gedächtnis der Mimik für ein Gespräch: Nach etwas Traurigem wird nicht gleich wieder gelächelt."""

    def __init__(self, uhr=time.monotonic):
        self._uhr = uhr
        self.neu()

    def neu(self) -> None:
        self._ernst_seit, self._ernst_noch, self._froh_seit, self._nutzer = -1e9, 0, -1e9, None

    @property
    def ernst(self) -> bool:
        return self._ernst_noch > 0 and self._uhr() - self._ernst_seit < ERNST_SEKUNDEN

    def _belastet(self) -> None:
        self._ernst_seit, self._ernst_noch = self._uhr(), ERNST_FRAGEN

    def nutzer(self, text: str) -> Gefuehl | None:
        """Sofortige Reaktion auf das Gesagte. None heißt: ruhig bleiben und zuhören."""
        g = self._nutzer = self._deute(" ".join(text.split()))
        if g and g.gefuehl == "mitgefuehl":
            self._belastet()
        elif g and g.wechsel:
            self._ernst_noch = 0
        else:
            self._ernst_noch = max(0, self._ernst_noch - 1)
            if g and g.gefuehl in FROH and self.ernst:
                g = self._nutzer = None
        if g and g.gefuehl in FROH:
            self._froh_seit = self._uhr()
        return g

    @staticmethod
    def _deute(t: str) -> Gefuehl | None:
        if not t or _BEFEHL.search(t):
            return None                         # „Google nach Krankenhaus“ ist ein Auftrag, kein Kummer
        frage, ich = bool(_FRAGE.search(t)), bool(_ICH.search(t))
        gewendet = _WENDE.search(t)
        if gewendet and not frage and (_ANNAHME.search(t) or _FEHLSCHLAG.search(t[: gewendet.start()]) or _TRAUER.search(t[: gewendet.start()])) and not _TRAUER.search(t[gewendet.end():]):
            return Gefuehl("freude", 0.7, 0.9, wechsel=True)
        if _FEHLSCHLAG.search(t) and (ich or not frage) and not re.search(rf"\bnoch nicht\b.*{_ERFOLG}", t, re.I) or _TRAUER.search(t) and ich and not (frage and re.search(r"\b(?:was ist|wie heißt|wer (?:war|ist)|wo ist)\b", t, re.I)):
            if not re.search(rf"\b{_NICHT} (?:mehr )?(?:so )?(?:traurig|enttäuscht|einsam|schlimm)\b|\bkeine (?:angst|schmerzen|sorge)\b", t, re.I):
                return Gefuehl("mitgefuehl", 0.8, 0.9, ernst=True)
        if _KEIN_WITZ.search(t):
            return None
        if _WITZ.search(t):
            return Gefuehl("humor", 0.6, 0.85)
        if _FREUDE.search(t) and not frage and not _OFFEN.search(t):
            return Gefuehl("freude", 0.65, 0.85)
        if _DANK.search(t):
            return Gefuehl("dank", 0.7, 0.9)
        if _STAUN.search(t):
            return Gefuehl("ueberraschung", 0.45, 0.75)
        if _ERZAEHL.search(t):
            return Gefuehl("zuhoeren", 0.75, 0.9)
        if _GRUSS.search(t):
            return Gefuehl("begruessung", 0.7, 0.9)
        return None

    def antwort(self, g: Gefuehl | None) -> Gefuehl | None:
        """Prüft, was die KI vorschlägt, gegen den Verlauf. Der Kontext geht vor."""
        if not g or g.gefuehl == "ruhe":
            return None
        if g.gefuehl == "mitgefuehl":
            self._belastet()
            g.ernst = True
            return g
        if g.gefuehl in FROH:
            if self.ernst:
                return None
            if g.staerke < 0.75 and self._uhr() - self._froh_seit < PAUSE_FROH and not (self._nutzer and self._nutzer.gefuehl == g.gefuehl):
                return None
            self._froh_seit = self._uhr()
        return g

    def ergebnis(self, stimmung: str, geschehen: bool) -> Gefuehl | None:
        """Für Antworten ohne KI. geschehen: Eine Aktion wurde wirklich ausgeführt und hat geklappt."""
        if stimmung == "fehler":
            return Gefuehl("unsicherheit", 0.5, 0.9)
        if stimmung == "frage":
            return Gefuehl("rueckfrage", 0.6, 0.9)
        if geschehen:
            return Gefuehl("bestaetigung", 0.6, 1.0)
        return None
