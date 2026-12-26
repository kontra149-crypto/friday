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
PLAUDERN = {"witz": "humor", "motivation": "freude", "vorstellung": "begruessung"}      # eingebaute Antworten ohne KI
PAUSE_FROH = 18                                                        # Sekunden: nicht bei jeder Antwort lächeln

REGEL = """
Beginne jede Antwort mit einer Marke für deinen Gesichtsausdruck: genau ein Wort in doppelten eckigen Klammern, zum Beispiel [[ruhe]] oder [[mitgefuehl]]. Direkt danach beginnt die Antwort. Keine Zahl, kein weiteres Wort.
Erlaubt sind ruhe, erklaeren, rueckfrage, freude, humor, mitgefuehl, dank, unsicherheit, ueberraschung, skepsis, konzentration. Die Marke wird nie vorgelesen und nie angezeigt, erwähne sie nicht.
Wähle nach dem ganzen Gespräch, nicht nach einzelnen Wörtern, was ein aufmerksamer Mensch dabei zeigen würde. Meistens ist das ruhe. Im Zweifel auch. Marken früherer Antworten gelten nur für jene Antworten. Bei Kummer, Krankheit, Verlust oder Misserfolg mitgefuehl, nie freude oder humor. Wechselt er das Thema, wechselst du mit.
Du hast ein Gesicht auf dem Bildschirm: Du kannst lächeln, schmunzeln, nicken, den Kopf neigen und mitfühlend, überrascht, skeptisch oder nachdenklich schauen. Hände sieht man nicht. Bittet er dich um einen Ausdruck, zeigst du ihn und sagst dazu höchstens einen kurzen Satz."""

# KI-Modelle halten sich nicht immer an die Vorgabe: andere Wörter, eine Zahl dahinter, einfache Klammern. Nichts davon darf zu hören sein
_ANDERS = {"mitgefuehl": "traurig trauer trauernd mitfuehlend mitleid empathie empathisch empathy sad verstaendnis verstaendnisvoll betroffen", "freude": "freudig froh froehlich gluecklich laecheln laechelnd begeistert stolz joy happy",
           "humor": "lustig witzig schmunzeln schmunzelnd amuesiert verspielt frech ironie", "ruhe": "neutral ruhig normal entspannt gelassen", "nachdenken": "nachdenklich", "ueberraschung": "ueberrascht erstaunt staunen",
           "skepsis": "skeptisch zweifel", "konzentration": "konzentriert ernst sachlich", "unsicherheit": "unsicher", "rueckfrage": "fragend frage neugier neugierig", "erklaeren": "erklaerend erklaerung", "dank": "dankbar", "begruessung": "begruessen gruss",
           "zuhoeren": "zuhoerend aufmerksam", "bestaetigung": "bestaetigen zustimmung"}
_NAME = {w: g for g in GEFUEHLE for w in (g, *_ANDERS.get(g, "").split())}
_WORT = r"(?:" + "|".join(sorted({*_NAME, *(w.replace("ue", "ü").replace("ae", "ä").replace("oe", "ö") for w in _NAME)}, key=len, reverse=True)) + r")(?![A-Za-zäöüß])"
_ZAHL, _NACHZAHL = r"(?:[01]?[.,]\d{1,2}|0\d{1,2}|1)(?!\d)", r"(?:[01]?\.\d{1,2}|0\d{1,2})(?!\d|[.,]\d)"     # hinter der Klammer nur „0.7“: „0,5 Liter“ ist Text
_FUELL = rf"(?:[\s:;,|=(–—-]+(?:stärke|staerke|gefühl|gefuehl|{_WORT}))*[\s:;,|=(–—-]*"
_KOPF = [re.compile(x, re.I) for x in (
    rf"[\s*_`]*[\[({{<]{{1,2}}\s*(?P<w>{_WORT}){_FUELL}(?P<z>{_ZAHL})?[\s)]*[\])}}>]{{0,2}}",
    rf"[\s*_`]*\[\[\s*(?P<w>[A-Za-zäöüß]{{3,20}})?{_FUELL}(?P<z>{_ZAHL})?\s*\]{{1,2}}",
    rf"[\s*_`]*(?P<w>{_WORT})[\s:;,|=(–—-]+(?P<z>{_NACHZAHL})[\s):;,–—-]*",
    rf"\s*(?P<w>(?!))?(?P<z>{_NACHZAHL})[\s:–—-]+(?-i:(?=[A-ZÄÖÜ„]))")]
_KOPF_REST = [re.compile(rf"[\s\[\](){{}}<>*_`:;|,–—-]*(?P<z>{_NACHZAHL})[\s\])}}>*_`:;,–—-]*"), re.compile(r"[\s\])}>*_`]*")]
# Mitten im Text: doppelte Klammern immer, einfache nur mit Wort und Zahl darin
_MARKE = re.compile(rf"\s*(?:\[\[\s*(?:[A-Za-zäöüß]{{3,20}}(?:[\s:;,|=(-]+[^\[\]\n]{{0,24}})?|{_ZAHL}\s*)\]\](?:\s*{_NACHZAHL}(?=\s))?|\[\s*{_WORT}[\s:;,|=]+(?:{_ZAHL})\s*\])\s*", re.I)
_KLAMMER_AUF = re.compile(r"\[(?:[\[A-Za-zäöüß0-9.,:;|=() -]{0,40}\]?)?$")       # könnte noch eine Marke werden


@dataclass
class Gefuehl:
    gefuehl: str
    staerke: float = 0.65
    sicher: float = 0.9
    ernst: bool = False
    wechsel: bool = False       # die Lage hat sich eindeutig gewendet, zum Beispiel doch noch bestanden

    def als_dict(self) -> dict:
        return {"gefuehl": self.gefuehl, "staerke": round(self.staerke, 2), "sicher": self.sicher, "ernst": self.ernst, "wechsel": self.wechsel}


def _baue(wort: str, zahl: str) -> Gefuehl | None:
    name = _NAME.get(wort.lower().translate(str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})))
    if not name:
        return None
    z = re.sub(r"^0(?=\d)", "0.", (zahl or "").replace(",", "."))
    return Gefuehl(name, min(1.0, max(0.3, float(z)))) if z else Gefuehl(name)


def _kopf(t: str) -> tuple[int, str, str]:
    """Wie weit reicht die Marke am Anfang? Gibt das Ende (0 = keine), Wort und Zahl zurück."""
    m = next((m for k in _KOPF if (m := k.match(t))), None)
    if not m:
        return 0, "", ""
    ende, zahl = m.end(), m["z"] or ""
    for k in _KOPF_REST:                        # eine nachgeschobene Zahl oder übrige Klammern
        if r := k.match(t, ende):
            ende, zahl = r.end(), zahl or r.groupdict().get("z") or ""
    return ende, m["w"] or "", zahl


class Filter:
    """Nimmt die Marke aus einem Text, der Stück für Stück ankommt. Nichts davon erreicht Anzeige oder Stimme."""

    def __init__(self):
        self._rest, self.gefuehl, self._anfang = "", None, True

    def neu(self) -> str:
        """Die Runde ist zu Ende: Rest ohne Marke herausgeben, danach beginnt eine neue."""
        aus = self._raus(True)
        self._rest, self._anfang = "", True
        return aus

    def gib(self, stueck: str) -> str:
        self._rest += stueck
        return self._raus(False)

    def _raus(self, schluss: bool) -> str:
        t = self._rest
        if self._anfang:
            ende, wort, zahl = _kopf(t)
            danach = t[ende:].lstrip()
            # Erst weiter, wenn ein ganzes Wort nach der Marke da ist: Sonst rutscht eine nachgeschobene Zahl durch
            offen = danach[:1] in "[({<" and danach and not re.search(r"[\])}>]", danach)
            danach_erstes = re.sub(rf"^[\W_]*{_WORT}", "", danach, count=1, flags=re.I)
            if not schluss and len(danach) < (48 if offen else 30) and (offen or not re.search(r"[A-Za-zÄÖÜäöüß]\S*\s", danach_erstes)):
                return ""
            if ende:
                self.gefuehl = self.gefuehl or _baue(wort, zahl)
            if schluss and re.fullmatch(r"\[{1,2}[A-Za-zäöüß]{0,16}[\s\d.,]*", danach):
                danach = ""                         # mitten in der Marke abgebrochen
            t, self._anfang = danach, False
        t = _MARKE.sub(lambda m: " " if m.start() and m.end() < len(m.string) else "", t)
        offen = None if schluss else _KLAMMER_AUF.search(t)
        self._rest = t[offen.start():] if offen else ""
        return t[: offen.start()] if offen else t


def trenne(text: str) -> tuple[str, Gefuehl | None]:
    """Text ohne Marken und das Gefühl vom Anfang."""
    f = Filter()
    aus = f.gib(text)
    return aus + f.neu(), f.gefuehl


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


# „Kannst du lächeln?“, „Schau mal traurig“: Er möchte es sehen, also zeigt sie es sofort
_AN_SIE = re.compile(r"\b(?:(?:kannst|könntest|magst|würdest|willst|sollst) du|du (?:sollst|kannst|musst|darfst)|dass du|siehst du|will|möchte)\b|\b(?:schau|guck|mach|mache|zeig|zeige|sei|setz|versuch|bitte|mal|einmal|hör auf)\b|"
                     r"^(?:jetzt |friday,? |und |nun )*(?:lächel|lächle|lach|lache|grins|schmunzel|nick|nicke|staun)\w*\b|\b(?:schauen|gucken|aussehen)[.!?]*$", re.I)
_NICHT_SO = re.compile(r"\b(?:nicht|statt|anstatt|nie|kein\w*|ohne|weniger|hör\w* (?:bitte )?auf|aufhören)\b(?: (?:zu|mehr|so|ein|mal|bitte|immer|nur|zum|dem|das))* \w+", re.I)
_WUNSCH = [(re.compile(x, re.I), g) for x, g in (
    (r"\b(?:schmunzel\w*|grins\w*|frech|verschmitzt|lustig\w*)\b", "humor"), (r"\b(?:lächel\w*|lächle\w*|lach|lache|lachen|freundlich\w*|fröhlich\w*|glücklich\w*|froh|freu dich)\b", "begruessung"),
    (r"\b(?:traurig\w*|mitfühlend\w*|betrübt\w*|wein|weine|weinen)\b", "mitgefuehl"), (r"\b(?:überrascht\w*|erstaunt\w*|staun\w*|erschrocken\w*)\b", "ueberraschung"), (r"\b(?:skeptisch\w*|misstrauisch\w*)\b", "skepsis"),
    (r"\b(?:nachdenklich\w*)\b", "nachdenken"), (r"\b(?:konzentriert\w*|ernst\w*|streng\w*|böse\w*|wütend\w*)\b", "konzentration"), (r"\b(?:fragend\w*|verwirrt\w*)\b", "unsicherheit"), (r"\bnick(?:e|en)?\b", "dank"))]
_GESICHT = re.compile(r"\b(?:gesicht|blick|lächel\w*|lächle\w*|lach|lache|lachen|grins\w*|schmunzel\w*|nick|nicke|nicken|schau\w*|guck\w*|staun\w*|wein|weine|weinen|siehst|aussehen|sei)\b", re.I)
_WITZWUNSCH = re.compile(r"\b(?:erzähl\w*|kennst|sag|hast|noch|mach)\b.*\b(?:witz|scherz|was lustiges|etwas lustiges)\w*\b|\bbring mich zum lachen\b", re.I)


class Lage:
    """Das Gedächtnis der Mimik für ein Gespräch: Nach etwas Traurigem wird nicht gleich wieder gelächelt."""

    def __init__(self, uhr=time.monotonic):
        self._uhr = uhr
        self.neu()

    def neu(self) -> None:
        self._ernst_seit, self._ernst_noch, self._froh_seit, self._nutzer = -1e9, 0, -1e9, None
        self._wunsch = False

    @property
    def ernst(self) -> bool:
        return self._ernst_noch > 0 and self._uhr() - self._ernst_seit < ERNST_SEKUNDEN

    def _belastet(self) -> None:
        self._ernst_seit, self._ernst_noch = self._uhr(), ERNST_FRAGEN

    def nutzer(self, text: str) -> Gefuehl | None:
        """Sofortige Reaktion auf das Gesagte. None heißt: ruhig bleiben und zuhören."""
        t = " ".join(text.split())
        wunsch = self._gewuenscht(t)
        self._wunsch = bool(wunsch)
        if wunsch or _WITZWUNSCH.search(t) and not _KEIN_WITZ.search(t):       # damit ist das traurige Thema erst einmal vorbei
            self._ernst_noch = 0
            self._nutzer = wunsch
            return wunsch
        g = self._nutzer = self._deute(t)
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
    def _gewuenscht(t: str) -> Gefuehl | None:
        if len(t.split()) > 14 or not _AN_SIE.search(t) or re.match(r"(?:warum|wieso|weshalb|wann|ich (?:kann|muss|bin|habe?|war)|öffne|spiele?|starte)\b", t, re.I):
            return None
        t = _NICHT_SO.sub(" ", t)                # „nicht lächeln, schau traurig“: Es zählt, was übrig bleibt
        if not _GESICHT.search(t) or re.search(r"\b(?:nicht|nie)\b|\bmusik\b|\blicht\b|\bfilme?\b|\bvideos?\b", t, re.I):
            return None
        da = sorted((m.start(), g) for muster, g in _WUNSCH if (m := muster.search(t)))
        return Gefuehl(da[0][1], 1.0, 1.0, wechsel=True) if da else None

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
        if not g or g.gefuehl == "ruhe" or self._wunsch:       # was er sehen wollte, bleibt stehen
            return None
        if g.gefuehl == "mitgefuehl":
            if self._uhr() - self._ernst_seit >= ERNST_SEKUNDEN:       # sonst hielte sich die Trauer mit jeder Antwort selbst am Leben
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

    def ergebnis(self, stimmung: str, geschehen: bool, befehl: str = "") -> Gefuehl | None:
        """Für Antworten ohne KI. geschehen: Eine Aktion wurde wirklich ausgeführt und hat geklappt."""
        if stimmung == "fehler":
            return Gefuehl("unsicherheit", 0.5, 0.9)
        if stimmung == "frage":
            return Gefuehl("rueckfrage", 0.6, 0.9)
        if geschehen:
            return Gefuehl("bestaetigung", 0.6, 1.0)
        if befehl in PLAUDERN and not (self.ernst and PLAUDERN[befehl] in FROH):
            return Gefuehl(PLAUDERN[befehl], 0.7, 1.0)
        return None
