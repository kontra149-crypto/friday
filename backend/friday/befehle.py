"""Versteht lokale Befehle ohne KI und führt sie aus.

Jede Fähigkeit ist eine Methode mit dem Dekorator @befehl(muster). Die Reihenfolge im Quelltext
entscheidet, welche zuerst geprüft wird. Neue Fähigkeit = neue Methode, sonst nichts.
Erfolg wird nur gemeldet, wenn er am System überprüft wurde.
"""
from __future__ import annotations

import asyncio
import random
import re
import time
from collections import deque
from dataclasses import asdict, dataclass, field
from datetime import date, datetime
from urllib.parse import quote_plus

import psutil

from .datenbank import Datenbank
from .programme import BROWSER, SEITENSUCHE, Programme, norm, verhoerte_seite, webadresse
from .sicherheit import Freigaben
from .sprache_de import _ZAHL, MONATE, TAGE, aufzaehlung, dauer, dauer_text, tag_text, zahl, zeitpunkt
from .system import NichtVerfuegbar, System
from .wissen import Nichts, Wissen

_BROWSER = r"(?P<b>google chrome|chrome|microsoft edge|edge|mozilla firefox|firefox|opera gx|opera|brave|vivaldi|(?:web)?browser)"
ZENTRALE = dict(wetter=0, kalender=1, aufgaben=2, system=3, musik=4, favoriten=5)  # Karten im Dashboard


@dataclass
class Antwort:
    text: str
    stimmung: str = "fertig"              # fertig | fehler | frage
    karte: int | None = None              # Dashboard-Karte, die aufleuchtet
    ui: list[dict] = field(default_factory=list)
    quellen: list[dict] = field(default_factory=list)

    def als_dict(self) -> dict:
        return asdict(self)


@dataclass
class Kontext:
    """Was das Dashboard zur Anfrage mitschickt."""
    stadt: str = ""
    termine: list[dict] = field(default_factory=list)
    aufgaben: list[dict] = field(default_factory=list)
    gpu: int | None = None
    stimmlaut: float | None = None        # wie laut Fridays Stimme gerade eingestellt ist, 0 bis 1


_BEFEHLE: list[tuple[re.Pattern, str]] = []


def befehl(*muster: str, vorrang: bool = False):
    """vorrang: wird vor allen anderen geprüft, für engere Muster aus später geladenen Modulen."""
    def deko(f):
        neu = [(re.compile(r"^(?:%s)$" % m, re.IGNORECASE), f.__name__) for m in muster]
        if vorrang:
            _BEFEHLE[:0] = neu
        else:
            _BEFEHLE.extend(neu)
        return f
    return deko


HOEFLICH = [r"^(?:und |ähm? |also |ach |okay |ok )+", r"^(?:kannst|könntest|würdest|magst) du (?:mir |mich )?(?:bitte |mal |bitte mal )*",
            r"\bbitte\b", r"\bfür mich\b", r"^(?:mal|dann|jetzt)\s+", r"\s+(?:mal|jetzt)$"]


def saeubere(text: str) -> str:
    t = re.sub(r"[!?]+", " ", text)
    t = re.sub(r"(?<!\d)[.,;](?=\s|$)|(?<=\d)[.,;](?=$)", " ", t)
    t = " ".join(t.split())
    for h in HOEFLICH:
        t = " ".join(re.sub(h, " ", t, flags=re.IGNORECASE).split())
    return t


JA = re.compile(r"^(?:ja|jap|jo|yeah|yes|klar|gerne?|ok(?:ay)?|sicher|genau|mach(?:e)? (?:das|es)|tu (?:das|es)|bestätig\w*|"
                r"ausführen|richtig|auf jeden fall)(?: .{0,20})?$", re.I)
NEIN = re.compile(r"^(?:nein|nee?|nö|nicht|lass(?: es| das)?|abbrechen|abbruch|stopp?|doch nicht|auf keinen fall)(?: .{0,20})?$", re.I)

WITZE = [
    "Mein Speicher ist voll. Aber nur mit guten Absichten.",
    "Warum gehen Programmierer so ungern raus? Zu viele Bugs.",
    "Ich wollte einen Witz über UDP erzählen. Aber ich weiß nie, ob er ankommt.",
    "Es gibt genau zehn Arten von Menschen. Die, die Binär verstehen, und die anderen.",
    "Ich habe versucht, meine Aufschieberitis zu heilen. Ich fange morgen damit an.",
]
MOTIVATION = [
    "Fang klein an. Fünf Minuten reichen, der Rest kommt meistens von selbst.",
    "Du musst nicht alles heute schaffen. Nur das Nächste.",
    "Fertig ist besser als perfekt. Und verbessern können wir es danach immer noch.",
    "Du hast schon kompliziertere Dinge hinbekommen. Ich war dabei. Na ja, fast.",
]


class Befehle:
    def __init__(self, system: System, db: Datenbank, freigaben: Freigaben, wissen: Wissen):
        self.system, self.db, self.freigaben, self.wissen = system, db, freigaben, wissen
        self.programme = Programme(system, db)
        self.diktat = False
        self._roh = ""
        self.k = Kontext()
        self.schritte: deque = deque(maxlen=12)     # was sich zurücknehmen lässt: (Zeit, Beschreibung, Funktion)
        self.warte = 6.0  # Sekunden, in denen ein gestartetes Programm ein Fenster zeigen soll

    # --- Einstieg -----------------------------------------------------
    async def verarbeite(self, text: str, kontext: Kontext) -> Antwort | None:
        """None heißt: kein lokaler Befehl, das Gehirn darf antworten."""
        self.k, self.zuletzt = kontext, ""
        roh, t = " ".join(text.split()), saeubere(text)
        if r := self.freigaben.offen:
            if NEIN.match(t):
                self.freigaben.verwerfen()
                return Antwort("In Ordnung, ich lasse es.")
            if JA.match(t):
                r = self.freigaben.nimm()
                return await self._sicher(r.ausfuehren, r.aktion)
            self.freigaben.verwerfen("durch neuen Befehl ersetzt")
        if self.diktat:
            self.diktat = False
            if NEIN.match(t):
                return Antwort("Gut, keine Notiz.")
            return self._notiz(roh)
        return await self.ausfuehren(text)

    async def ki_da(self) -> bool:
        return False

    async def ausfuehren(self, text: str, nur: frozenset[str] | None = None) -> Antwort | None:
        """Führt einen Befehl aus, ohne je eine Rückfrage zu beantworten. Für KI und Routinen. nur: allein diese Fähigkeiten sind erlaubt."""
        self._roh, t = " ".join(text.split()), saeubere(text)
        if eigener := self.db.eigene_saetze().get(t.lower()):
            self._roh, t = eigener, saeubere(eigener)
        for muster, name in _BEFEHLE:
            if (nur is None or name in nur) and (m := muster.match(t)):
                a = await self._sicher(lambda: getattr(self, name)(m), name)
                if a is not None:
                    self.zuletzt = name
                    return a
        return None

    def merke_schritt(self, was: str, zurueck) -> None:
        """zurueck: Funktion, die den Schritt aufhebt. Gibt Anweisungen fürs Dashboard zurück, None heißt: geht nicht mehr."""
        self.schritte.append((time.monotonic(), was, zurueck))

    def wortlaut(self, x: str) -> str:
        """Der Teil x, wie der Benutzer ihn wirklich geschrieben hat, mit Satzzeichen."""
        m = re.search(r"\W+".join(map(re.escape, x.split()[:2])) + r"(?!\w)", self._roh, re.I) if x.split() else None
        return self._roh[m.start():].strip() if m else x

    async def _sicher(self, f, name: str) -> Antwort | None:
        try:
            return await f()
        except (NichtVerfuegbar, Nichts) as e:
            return Antwort(str(e), "fehler")
        except Exception as e:  # eine defekte Fähigkeit darf das System nicht mitreißen
            self.db.protokolliere(f"fehler:{name}", 1, f"{type(e).__name__}: {e}")
            return Antwort("Dabei ist etwas schiefgegangen. Keine Sorge, wir kriegen das hin. Der Fehler steht im Protokoll.", "fehler")

    def _frage(self, aktion: str, frage: str, f) -> Antwort:
        self.freigaben.frage(aktion, frage, f)
        return Antwort(frage, "frage", ui=[{"aktion": "bestaetigen", "frage": frage}])

    # --- Energie ------------------------------------------------------
    @befehl(r"(?:brich|breche?) (?:das |den )?(?:herunterfahren|neustart|shutdown) ab",
            r"(?:das )?(?:herunterfahren|neustart) (?:abbrechen|stoppen)", r"nicht herunterfahren")
    async def herunterfahren_abbrechen(self, m):
        ok = await asyncio.to_thread(self.system.herunterfahren_abbrechen)
        self.freigaben.protokoll("herunterfahren", "Abbruch", ok)
        return Antwort("Herunterfahren abgebrochen." if ok else "Es war kein Herunterfahren geplant.")

    @befehl(r"(?:fahre?|schalte?) (?:den |meinen |das )?(?:computer|pc|rechner|system)?\s*(?P<z>.*?)\s*(?:herunter|runter|aus|ab)(?: (?P<z2>in .+))?",
            r"(?:(?:den |meinen )?(?:computer|pc|rechner) )?(?P<z>.*?)\s*(?:herunterfahren|runterfahren|ausschalten)(?: (?P<z2>in .+))?")
    async def herunterfahren(self, m):
        rest = f"{m['z'] or ''} {m['z2'] or ''}".strip()
        sek = dauer(rest) if rest else None
        if rest and not sek:
            return None
        return self._energie("herunterfahren", sek)

    @befehl(r"(?:starte (?:den |meinen )?(?:computer|pc|rechner) neu|(?:(?:den |meinen )?(?:computer|pc|rechner) )?neu ?start(?:en)?)(?: (?P<z>in .+))?")
    async def neustart(self, m):
        return self._energie("neustart", dauer(m["z"]) if m["z"] else None)

    def _energie(self, aktion: str, sek: int | None) -> Antwort:
        neu = aktion == "neustart"
        was = "neu starten" if neu else "herunterfahren"

        async def los():
            ok = await asyncio.to_thread(self.system.herunterfahren, sek or 15, neu)
            self.freigaben.protokoll(aktion, dauer_text(sek or 15), ok)
            if not ok:
                return Antwort("Windows hat das abgelehnt. Vielleicht ist schon etwas geplant.", "fehler")
            wann = f"In {dauer_text(sek or 15)}".replace("Tage ", "Tagen ")
            return Antwort(f"{wann} wird der Computer {'neu gestartet' if neu else 'heruntergefahren'}. "
                           "Du kannst es bis dahin abbrechen.")

        wann = f"in {dauer_text(sek)} " if sek else ""
        return self._frage(aktion, f"Soll ich den Computer wirklich {wann}{was}?", los)

    @befehl(r"(?:sperre? (?:den |meinen )?(?:computer|pc|rechner|bildschirm)|(?:(?:computer|pc|bildschirm) )?sperren)")
    async def sperren(self, m):
        ok = await asyncio.to_thread(self.system.sperren)
        self.freigaben.protokoll("sperren", "", ok)
        return Antwort("Gesperrt." if ok else "Das Sperren hat nicht geklappt.", "fertig" if ok else "fehler")

    # --- Timer und Erinnerungen --------------------------------------
    @befehl(r"(?:ich )?(?:stell(?:e|st)?|starte?|setze?|mach)?\s*(?:mir )?(?:einen |den |ein )?(?:timer|wecker|countdown|thema) (?:auf|für|über|von|in) (?P<d>.+)",
            r"timer (?P<d>\S+ \S+)", r"(?P<d>.+?) (?:timer|countdown)(?: stellen| starten)?")
    async def timer_neu(self, m):
        sek = dauer(m["d"])                 # „Thema“ ist ein häufiger Hörfehler für „Timer“
        if not sek and "thema" in m[0].lower():
            return None
        if not sek:
            ziel, _ = zeitpunkt(m["d"], datetime.now())
            if not ziel:
                return None
            sek = int((ziel - datetime.now()).total_seconds())
        if sek > 7 * 86400:
            return Antwort("Timer gehen bis sieben Tage. Für länger nimm besser einen Termin.", "fehler")
        nr = self.db.timer_neu(dauer_text(sek), time.time() + sek)
        self.merke_schritt(f"der Timer über {dauer_text(sek)}", lambda: [] if self.db.timer_weg(nr) else None)
        return Antwort(f"Timer läuft: {dauer_text(sek)}.")

    @befehl(r"(?:(?:lösche|stoppe?|beende|brich) )?(?:alle |den |die |meinen )?timer (?:ab|abbrechen|stoppen|löschen|beenden|aus)",
            r"(?:lösche|stoppe?|beende) (?:alle |den |die |meinen )?timer")
    async def timer_stopp(self, m):
        n = self.db.timer_weg()
        return Antwort("Es läuft kein Timer." if not n else "Timer gestoppt." if n == 1 else f"{n} Timer gestoppt.")

    @befehl(r"wie (?:lange|viel zeit) .*\btimer\b.*", r"(?:wie lange|wie viel zeit) (?:noch|habe ich noch|läuft er noch)")
    async def timer_rest(self, m):
        t = self.db.timer()
        if not t:
            return Antwort("Es läuft kein Timer.")
        return Antwort(f"Noch {dauer_text(t[0][2] - time.time())}." + (f" Insgesamt laufen {len(t)} Timer." if len(t) > 1 else ""))

    @befehl(r"(?:erinner(?:e|st)? mich|erinnerung|neue erinnerung|weck(?:e)? mich)\s+(?P<r>.+)",
            r"(?:trage?|setze?|erstelle?) (?:mir )?(?:einen |den )?termin (?P<r>.+?)(?: ein)?",
            r"(?P<x>neuer termin) (?P<r>.+)")
    async def erinnere(self, m):
        jetzt = datetime.now()
        ziel, rest = zeitpunkt(m["r"], jetzt)
        if not ziel:
            return Antwort("Für wann genau? Sag zum Beispiel: Erinnere mich morgen um 15 Uhr an den Zahnarzt.", "fehler")
        was = re.sub(r"^(?:(?:bitte|daran|dass ich|dass|an|ans|am|für|zum|zur|den|die|das|meinen?|dem)\s+)+", "", rest, flags=re.I).strip()
        was = (was[:1].upper() + was[1:])[:90] or "Erinnerung"
        at = ziel.strftime("%Y-%m-%dT%H:%M")
        self.merke_schritt(f"der Eintrag „{was}“", lambda: [{"aktion": "termin_weg", "txt": was, "at": at}])
        return Antwort(f"Eingetragen: {was}, {tag_text(ziel, jetzt)} um {ziel:%H:%M} Uhr.", karte=ZENTRALE["kalender"],
                       ui=[{"aktion": "termin", "txt": was, "at": ziel.strftime("%Y-%m-%dT%H:%M")}])

    @befehl(r"(?:zeig(?:e)? (?:mir )?)?(?:meine |alle )?(?:termine|kalender)(?: (?P<w>heute|morgen))?",
            r"was (?:steht|ist|habe ich)(?: (?P<w>heute|morgen))?(?: noch)?(?: alles)?(?: an| vor| geplant| los)?",
            r"(?:welche|was für) termine (?:habe ich|stehen)(?: (?P<w>heute|morgen))?(?: noch)?(?: an)?",
            r"(?:was|welche termine)(?: (?:genau|alles))? (?:steht|stehen|ist|sind|habe ich)(?: denn| so)?(?: (?P<w>heute|morgen))?(?: noch)?(?: alles)?"
            r" (?:in|im|auf) (?:meine[mnr]? |de[mn] )?(?:termin)?kalender(?: (?:für )?(?P<w2>heute|morgen))?(?: an| drin| eingetragen)?",
            r"(?:zeig|lies|sag|nenn)e? (?:mir )?(?:meine[n]? |die |den )?(?:termine|kalender)(?: (?:von |für )?(?P<w>heute|morgen))?(?: an| vor)?",
            r"habe ich(?: (?P<w>heute|morgen))?(?: noch)? (?:irgendwelche |einen )?termine?(?: (?P<w2>heute|morgen))?",
            r"(?:wann|was) ist (?:mein|der) (?P<naechster>nächste[r]?) termin")
    async def termine(self, m):
        jetzt = datetime.now()
        g = m.groupdict()
        tag = (g.get("w") or g.get("w2") or ("heute" if "steht" in m[0].lower() and "kalender" not in m[0].lower() else "")).lower()
        kommende = []
        for t in self.k.termine:
            try:
                wann = datetime.fromisoformat(str(t["at"]))
            except (KeyError, ValueError):
                continue
            tage = (wann.date() - jetzt.date()).days
            if wann >= jetzt and (not tag or tage == (tag == "morgen")):
                kommende.append((wann, str(t.get("txt", ""))))
        kommende.sort()
        if g.get("naechster") and kommende:
            w, x = kommende[0]
            return Antwort(f"Dein nächster Termin ist {tag_text(w, jetzt)} um {w:%H:%M} Uhr: {x}.", karte=ZENTRALE["kalender"])
        offen = sum(1 for a in self.k.aufgaben if not a.get("done"))
        dazu = f" Außerdem {'ist eine Aufgabe' if offen == 1 else f'sind {offen} Aufgaben'} offen." if offen and tag != "morgen" else ""
        if not kommende:
            return Antwort((f"{tag.capitalize()} steht nichts mehr an." if tag else "Es sind keine Termine eingetragen.") + dazu,
                           karte=ZENTRALE["kalender"])
        teile = [f"{'' if tag else tag_text(w, jetzt) + ' '}um {w:%H:%M} Uhr {x}" for w, x in kommende[:4]]
        kopf = f"{tag.capitalize()} " if tag else ""
        n = len(kommende)
        satz = f"{kopf}{'steht ein Termin' if n == 1 else f'stehen {n} Termine'} an: ".strip()
        return Antwort(satz[:1].upper() + satz[1:] + " " + aufzaehlung(teile) + "." + dazu, karte=ZENTRALE["kalender"])

    # --- Aufgaben und Notizen ----------------------------------------
    @befehl(r"(?:setze?|schreibe?|pack(?:e)?|nimm) (?P<x>.+?) auf (?:die|meine) (?:einkaufs|aufgaben|to ?do ?)?-?liste",
            r"(?:neue aufgabe|aufgabe(?: anlegen| erstellen)?|erstelle? (?:eine |die )?aufgabe)[: ]+(?P<x>.+)")
    async def aufgabe(self, m):
        einkauf = "einkauf" in m[0].lower()
        teile = [x.strip() for x in re.split(r",| und ", m["x"]) if x.strip()] if einkauf else [m["x"].strip()]
        teile = [(x[:1].upper() + x[1:])[:90] for x in teile]
        self.merke_schritt(f"{aufzaehlung(teile)} auf der Liste", lambda: [{"aktion": "aufgabe_weg", "txt": ("Einkauf: " if einkauf else "") + x} for x in teile])
        return Antwort(f"{aufzaehlung(teile)} {'steht' if len(teile) == 1 else 'stehen'} auf der Liste.",
                       karte=ZENTRALE["aufgaben"], ui=[{"aktion": "aufgabe", "txt": ("Einkauf: " if einkauf else "") + x} for x in teile])

    @befehl(r"(?:zeig(?:e)? (?:mir )?)?(?:meine |alle |offene )*(?:aufgaben|to ?dos?|einkaufsliste)", r"(?:welche|was für) aufgaben .*",
            r"was (?:muss|soll) ich (?:heute )?(?:noch )?(?:tun|machen|erledigen|einkaufen)")
    async def aufgaben(self, m):
        offen = [str(a.get("txt", "")) for a in self.k.aufgaben if not a.get("done")]
        if not offen:
            return Antwort("Es ist nichts offen.", karte=ZENTRALE["aufgaben"])
        mehr = f" und {len(offen) - 5} weitere" if len(offen) > 5 else ""
        return Antwort(f"{'Eine Aufgabe ist' if len(offen) == 1 else f'{len(offen)} Aufgaben sind'} offen: "
                       + (", ".join(offen[:5]) + mehr if mehr else aufzaehlung(offen)) + ".", karte=ZENTRALE["aufgaben"])

    @befehl(r"(?:notiz(?:en)?|notiere?|neue notiz|schreibe? (?:dir )?auf|mach(?:e)? (?:dir )?eine notiz|erstelle? (?:eine )?notiz)(?::| dass)? (?!vorlesen|zeigen|lesen|erstellen|machen|diktieren|suchen|löschen|\d)(?P<x>.+)")
    async def notiz(self, m):
        return self._notiz(m["x"])

    def _notiz(self, text: str) -> Antwort:
        text = text.strip()[:2000]
        nr = self.db.notiz_neu(text[:1].upper() + text[1:])
        self.merke_schritt("die Notiz", lambda: [{"aktion": "notizen_neu"}] if self.db.notiz_weg(nr) else None)
        self.freigaben.protokoll("notiz", "gespeichert", True)
        return Antwort("Notiert.", ui=[{"aktion": "notizen_neu"}])

    @befehl(r"(?:eine |neue )?notiz(?:en)? (?:erstellen|machen|diktieren|aufnehmen)", r"(?:neue notiz|notiz|mach(?:e)? eine notiz|erstelle? eine notiz|schreibe? (?:dir )?(?:das|was) auf)")
    async def notiz_diktat(self, m):
        self.diktat = True
        return Antwort("Ich höre. Was soll ich notieren?", "frage")

    @befehl(r"(?:lies|lese|zeig(?:e)?) (?:mir )?(?:meine |die |alle )?notizen(?: vor)?", r"(?:meine )?notizen(?: vorlesen| zeigen| lesen)?",
            r"(?:suche?|finde?) (?:in (?:meinen|den) )?notizen (?:nach|über|zu) (?P<x>.+)")
    async def notizen(self, m):
        suche = m.groupdict().get("x") or ""
        n = self.db.notizen(suche)
        if not n:
            return Antwort(f"Zu {suche} gibt es keine Notiz." if suche else "Du hast noch keine Notizen.")
        kopf = "Du hast eine Notiz: " if len(n) == 1 else f"Du hast {len(n)} Notizen. Die neuesten: " if not suche else f"{len(n)} Treffer: "
        return Antwort(kopf + " ".join(x["text"][:200].rstrip(".") + "." for x in n[:3]), ui=[{"aktion": "notizen", "liste": n}])

    @befehl(r"(?:lösche?|entferne?) (?:die )?(?P<l>letzte )?notiz(?: (?:nummer )?(?P<n>\d+))?")
    async def notiz_loeschen(self, m):
        n = self.db.notizen()
        ziel = next((x for x in n if m["n"] and x["id"] == int(m["n"])), n[0] if n and not m["n"] else None)
        if not ziel:
            return Antwort("Diese Notiz finde ich nicht.", "fehler")

        async def los():
            ok = self.db.notiz_weg(ziel["id"])
            self.freigaben.protokoll("notiz_loeschen", str(ziel["id"]), ok)
            return Antwort("Notiz gelöscht.", ui=[{"aktion": "notizen_neu"}])
        return self._frage("notiz_loeschen", f"Soll ich die Notiz „{ziel['text'][:60]}“ löschen?", los)

    # --- Eigene Namen -------------------------------------------------
    @befehl(r"(?:mit|unter) (?P<a>.+?) mein(?:e)? ich (?:immer |eigentlich )?(?P<z>.+)", r"wenn ich (?P<a>.+?) sage meine ich (?:immer )?(?P<z>.+)")
    async def programmname(self, m):
        a = re.sub(r"^(?:mein(?:e[nmr]?)?|de[nrm]|die|das) ", "", m["a"], flags=re.I)
        p, _ = await asyncio.to_thread(self.programme.finde, m["z"])
        if not p:
            return Antwort(f"{m['z']} finde ich auf diesem Computer nicht.", "fehler")

        async def los():
            self.db.alias_neu(a, p.name)
            self.freigaben.protokoll("programmname", f"{a} = {p.name}", True)
            return Antwort(f"Gemerkt. {a} heißt ab jetzt {p.name}.")
        return self._frage("programmname", f"Verstanden. Soll ich mir merken, dass {a} für {p.name} steht?", los)

    # --- Lautstärke und Musik ----------------------------------------
    @befehl(r"(?:(?:stelle?|setze?|mach(?:e)?|dreh(?:e)?) )?(?:die |den )?(?:lautstärke|ton|computer|pc|musik)(?: \w+)?? auf " + _ZAHL + r"(?: ?%| prozent)?(?: lautstärke)?")
    async def laut_auf(self, m):
        alt = await asyncio.to_thread(self.system.lautstaerke)
        ist = await asyncio.to_thread(self.system.lautstaerke, int(zahl(m[1])))
        self.merke_schritt("die Lautstärke", lambda: [] if self.system.lautstaerke(alt) == alt else None)
        return Antwort(f"Lautstärke {ist} %.")

    @befehl(r"(?:mach(?:e)?|stelle?|dreh(?:e)?)?\s*(?:den |die |das |es )?(?:computer|pc|ton|musik|lautstärke|rechner)?\s*(?P<v>etwas|ein bisschen|ein wenig|viel|deutlich)?\s*(?P<r>lauter|leiser)")
    async def laut_schritt(self, m):
        alt = await asyncio.to_thread(self.system.lautstaerke)
        schritt = 25 if (m["v"] or "").lower() in ("viel", "deutlich") else 10
        self.merke_schritt("die Lautstärke", lambda: [] if self.system.lautstaerke(alt) == alt else None)
        ist = await asyncio.to_thread(self.system.lautstaerke, alt + (schritt if m["r"].lower() == "lauter" else -schritt))
        return Antwort(f"Lautstärke {ist} %.")

    @befehl(r"(?:schalte? )?(?:den )?(?:ton|computer|pc|lautsprecher) (?P<w>aus|stumm|an|ein|wieder an)(?: ?schalten)?", r"(?P<w>stumm)(?: ?schalten)?")
    async def stumm(self, m):
        an = m["w"].lower() in ("aus", "stumm")
        ok = await asyncio.to_thread(self.system.stumm, an)
        return Antwort(("Ton aus." if an else "Ton an.") if ok else "Das hat nicht geklappt.", "fertig" if ok else "fehler")

    @befehl(r"(?:spiele?|starte?) (?:meine |lokale |etwas |die )*musik(?: ab)?", r"(?:meine )?musik (?:abspielen|starten|an)")
    async def musik(self, m):
        ordner = self.system.musikordner()
        endung = {".mp3", ".flac", ".wav", ".m4a", ".ogg", ".aac", ".opus"}

        def suche():
            if not ordner.is_dir():
                return []
            fund = []
            for p in ordner.rglob("*"):
                if p.suffix.lower() in endung and p.is_file():
                    fund.append(p)
                    if len(fund) >= 500:
                        break
            return sorted(fund)
        dateien = await asyncio.to_thread(suche)
        if not dateien:
            return Antwort("In deinem Musikordner liegen keine Musikdateien. Sag „Öffne Spotify“, wenn du dort hören willst.", "fehler")
        return Antwort(f"Ich spiele {dateien[0].stem}.", karte=ZENTRALE["musik"],
                       ui=[{"aktion": "musik", "titel": [{"name": p.name, "url": p.as_uri()} for p in dateien]}])

    @befehl(r"(?P<t>pause|pausiere?(?: die)?(?: musik)?|musik (?:pausieren|pause|stoppen|aus|weiter|fortsetzen)|weiter(?:spielen)?|(?:nächste[rs]?|vorherige[rs]?|letzte[rs]?) (?:titel|lied|song)|überspringen)")
    async def medien(self, m):
        t = m["t"].lower()
        taste = "weiter" if re.match(r"nächste|überspr", t) else "zurueck" if re.match(r"vorher|letzte", t) else "pause"
        return Antwort({"weiter": "Nächster Titel.", "zurueck": "Vorheriger Titel."}.get(taste, "Okay."),
                       ui=[{"aktion": "medien", "taste": taste}])

    # --- Fenster und Programme ---------------------------------------
    @befehl(r"(?:schiebe?|verschiebe?|bewege?|leg(?:e)?) (?P<p>.+?) auf (?:den |meinen |das )?(?:(?P<o>\w+) (?:monitor|bildschirm|display)|(?:monitor|bildschirm) (?P<n>\w+))")
    async def verschiebe(self, m):
        monitore = await asyncio.to_thread(self.system.monitore)
        wort = norm(m["o"] or m["n"] or "")
        nr = {"ersten": 0, "1": 0, "eins": 0, "haupt": 0, "zweiten": 1, "anderen": 1, "2": 1, "zwei": 1, "dritten": 2,
              "3": 2, "drei": 2, "vierten": 3, "4": 3}.get(wort)
        if wort in ("linken", "rechten") and monitore:
            nr = monitore.index((min if wort == "linken" else max)(monitore, key=lambda x: x[0]))
        if nr is None:
            return None
        if nr >= len(monitore):
            return Antwort(f"Ich sehe nur {len(monitore) or 'keinen'} {'Monitor' if len(monitore) == 1 else 'Monitore'}.", "fehler")
        return await self._mit_fenster(m["p"], lambda f: self.system.verschiebe(f, nr), "{} ist verschoben.", "verschoben")

    @befehl(r"(?P<v>minimiere?|maximiere?) (?P<p>.+)", r"(?P<p>.+?) (?P<v>minimieren|maximieren)")
    async def fenstergroesse(self, m):
        mini = m["v"].lower().startswith("mini")
        return await self._mit_fenster(m["p"], self.system.minimiere if mini else self.system.maximiere,
                                       "{} ist minimiert." if mini else "{} ist maximiert.", "minimiert" if mini else "maximiert")

    @befehl(r"(?:wechs(?:le|el|ele)|gehe?|spring(?:e)?) (?:zu[mr]?|in|nach) (?P<p>.+)", r"(?:hol(?:e)?|bring(?:e)?) (?P<p>.+?) (?:nach vorne?|in den vordergrund)")
    async def wechsle(self, m):
        return await self._mit_fenster(m["p"], self.system.nach_vorn, "{} ist vorne.", "vorne")

    async def _mit_fenster(self, name: str, tun, erfolg: str, detail: str) -> Antwort:
        f = await asyncio.to_thread(self.programme.fenster, name)
        schoen = self.programme.aufloesen(name).title() if not name[:1].isupper() else name
        if not f:
            return Antwort(f"{schoen} ist gerade nicht offen.", "fehler")
        ok = await asyncio.to_thread(tun, f[0])
        self.freigaben.protokoll("fenster", f"{schoen} {detail}", ok)
        return Antwort(erfolg.format(schoen) if ok else f"Windows hat das bei {schoen} nicht zugelassen.", "fertig" if ok else "fehler")

    @befehl(r"(?:schlie(?:ß|ss)e?|beende?) (?P<p>.+)", r"(?P<p>.+?) (?:schlie(?:ß|ss)en|beenden|zumachen)", r"mach (?P<p>.+?) zu")
    async def schliesse(self, m):
        texte, gut = [], True
        for name in self._namen(m["p"]):
            f = await asyncio.to_thread(self.programme.fenster, name)
            if not f:
                texte.append(f"{name} ist nicht offen.")
                continue
            for x in f:
                await asyncio.to_thread(self.system.schliesse, x)
            weg = await self._warte_auf(lambda: not self.programme.fenster(name), min(4, self.warte))
            self.freigaben.protokoll("programm_schliessen", name, weg)
            texte.append(f"{name} ist geschlossen." if weg else f"{name} ist noch offen. Vielleicht fragt es, ob du speichern willst.")
            gut &= weg
        return Antwort(" ".join(texte), "fertig" if gut else "fehler")

    @staticmethod
    def _namen(text: str) -> list[str]:
        teile = [re.sub(r"^(?:mein(?:e[nmr]?)?|de[nrm]|die|das|auch|noch)\s+", "", x.strip(), flags=re.I)
                 for x in re.split(r",| und (?:auch )?| sowie ", text)]
        return [x[:1].upper() + x[1:] for x in teile if x][:6]

    async def ordner_statt_programm(self, name: str) -> Antwort | None:     # siehe befehle_ablage
        return None

    async def _warte_auf(self, bedingung, sekunden: float) -> bool:
        ende = time.monotonic() + sekunden
        while True:
            if await asyncio.to_thread(bedingung):
                return True
            if time.monotonic() >= ende:
                return False
            await asyncio.sleep(.4)

    @befehl(r"(?:öffne?|oeffne|starte?|zeige?|ruf(?:e)?|geh(?:e)?|mach(?:e)?|spiele?)(?: mir| mal)* (?:auf |zu )?(?:die seite |die webseite )?(?P<x>.+?)(?: auf)?"
            rf" (?:in|im|mit|über|auf|bei)(?: dem| der| meinem)? {_BROWSER}(?: auf| öffnen| starten| zeigen)?",
            rf"(?:öffne?|oeffne|starte?|mach(?:e)?) {_BROWSER} (?:mit|und (?:dann )?(?:öffne|geh(?:e)? auf|geh(?:e)? zu|zeig(?:e)?|starte?|ruf(?:e)?)) (?:dort |da )?(?P<x>.+?)(?: auf)?",
            rf"(?P<x>.+?) (?:in|im|mit|über)(?: dem)? {_BROWSER} (?:öffnen|starten|aufmachen|zeigen)", vorrang=True)
    async def im_browser(self, m):
        """Eine Seite in genau dem genannten Browser."""
        name = m["x"].strip(" .")
        browser = BROWSER.get(" ".join(m["b"].lower().split()))                 # None: „im Browser“ meint den Standardbrowser
        web = webadresse(name, browser=True)
        ziel = web or "https://www.google.com/search?q=" + quote_plus(name)
        ok = bool(browser) and await asyncio.to_thread(self.system.oeffne_im_browser, browser, ziel)
        ersatz = not ok and await asyncio.to_thread(self.system.oeffne_url, ziel)
        self.freigaben.protokoll("webseite_oeffnen", f"{ziel[:200]} in {browser or 'Standardbrowser'}", ok or ersatz)
        if not ok and not ersatz:
            return Antwort("Der Browser lässt sich nicht öffnen.", "fehler")
        name = name[:1].upper() + name[1:]
        was = f"{name} ist" if web else f"Die Adresse von {name} kenne ich nicht. Die Google-Suche danach ist"
        if browser and not ok:
            return Antwort(f"{browser} finde ich auf diesem Computer nicht. {was} im Standardbrowser geöffnet.")
        return Antwort(f"{was} in {browser} geöffnet." if browser else f"{was} im Browser geöffnet.")

    def _seite(self, name: str) -> tuple[str, str] | None:
        """(Name, Adresse) einer bekannten Seite oder einer ausgesprochenen Internetadresse"""
        name = name.strip(" .")
        web = webadresse(name, browser=True)
        return (name[:1].upper() + name[1:], web) if web else verhoerte_seite(name)

    async def _oeffne_seite(self, web: str, text: str) -> Antwort:
        ok = await asyncio.to_thread(self.system.oeffne_url, web)
        self.freigaben.protokoll("webseite_oeffnen", web[:200], ok)
        return Antwort(text) if ok else Antwort("Der Browser lässt sich nicht öffnen.", "fehler")

    @befehl(r"(?:geh(?:e)?|navigiere|bring mich) (?:mal |bitte )*(?:auf|zu[mr]?) (?:die (?:web|internet)?seite )?(?:von )?(?P<x>.+)",
            r"ich (?:will|möchte|würde gern(?:e)?) (?:jetzt |mal )*(?:auf )?(?P<x>.+?) (?:schauen|gucken|sehen|öffnen|gehen|anschauen)", vorrang=True)
    async def gehe_auf(self, m):
        s = self._seite(m["x"])
        return await self._oeffne_seite(s[1], f"{s[0]} ist geöffnet.") if s else None

    @befehl(r"(?:öffne?|oeffne|zeig(?:e)?|ruf(?:e)?) (?:mir |mal )*(?:die |eine )?(?:web|internet)?seite (?:von |namens )?(?P<x>.+?)(?: auf)?", vorrang=True)
    async def webseite(self, m):
        if s := self._seite(m["x"]):
            return await self._oeffne_seite(s[1], f"{s[0]} ist geöffnet.")
        return await self._oeffne_seite("https://www.google.com/search?q=" + quote_plus(m["x"][:200]), f"Die Adresse von {m['x']} kenne ich nicht. Die Google-Suche danach ist geöffnet.")

    @befehl(r"(?:such(?:e)?|finde|schau) (?:mir |mal |bitte )*(?:auf|bei|in|im) (?P<s>[\w+. ]{2,25}?) (?:nach |mal nach )(?P<x>.+)",
            r"(?:such(?:e)?|finde|zeig(?:e)?|spiel(?:e)?) (?:mir |mal |bitte )*(?:nach )?(?P<x>.+) (?:auf|bei) (?P<s>[\w+. ]{2,25})", vorrang=True)
    async def seitensuche(self, m):
        """Sucht direkt auf der Seite. Seiten ohne bekannte Suche überlässt sie den anderen Befehlen."""
        web = webadresse(m["s"], browser=True)
        if web not in SEITENSUCHE:
            return None
        return await self._oeffne_seite(SEITENSUCHE[web] + quote_plus(m["x"][:200]), f"Die Suche nach {m['x']} auf {m['s'][:1].upper() + m['s'][1:]} ist geöffnet.")

    @befehl(r"(?:öffne?|oeffne|start(?:e|est)?|führe?|ruf(?:e)?) (?P<p>.+?)(?: auf| aus)?", r"(?P<p>.+?) (?:öffnen|starten|aufmachen)", r"mach (?P<p>.+?) auf")
    async def oeffne(self, m):
        offen, gestartet, fehlt = [], [], []
        for name in self._namen(m["p"]):
            p, mehrere = await asyncio.to_thread(self.programme.finde, name)
            web = webadresse(name)
            if web and not (p and (norm(p.name) == norm(name) or webadresse(p.name) == web)):
                p, mehrere = None, []       # „Google“ meint die Seite, nicht Google Chrome
            if mehrere:
                return Antwort(f"Meinst du {' oder '.join(x.name for x in mehrere)}?", "frage")
            if not p and not mehrere and not web:
                web = webadresse(name, browser=True)
                if not web and (v := verhoerte_seite(name)):
                    name, web = v
            if not p and web:
                (offen if self.system.oeffne_url(web) else fehlt).append(name)
                self.freigaben.protokoll("webseite_oeffnen", web, name in offen)
                continue
            if not p:
                if a := await self.ordner_statt_programm(name):
                    return a                        # „Öffne 3D“ meint oft einen Ordner
                fehlt.append(name)
                continue
            schon = await asyncio.to_thread(self.programme.fenster, name)
            if schon:
                await asyncio.to_thread(self.system.nach_vorn, schon[0])
                offen.append(p.name)
                continue
            await asyncio.to_thread(self.system.starte, p)
            da = p.art == "uri" or await self._warte_auf(lambda: self.programme.fenster(name) or self.programme.fenster(p.name), self.warte)
            self.freigaben.protokoll("programm_oeffnen", p.name, bool(da))
            (offen if da else gestartet).append(p.name)
        satz = []
        if offen:
            satz.append(f"{aufzaehlung(offen)} {'ist' if len(offen) == 1 else 'sind'} geöffnet.")
        if gestartet:
            satz.append(f"{aufzaehlung(gestartet)} habe ich gestartet, sehe aber noch kein Fenster.")
        if fehlt:
            satz.append(f"{aufzaehlung(fehlt)} finde ich weder als Programm noch als bekannte Seite.")
        return Antwort(" ".join(satz) or "Was soll ich öffnen?", "fehler" if fehlt or not satz else "fertig")

    # --- Auskunft -----------------------------------------------------
    @befehl(r"(?:wie (?:spät|viel uhr) ist es|wie spät|uhrzeit|wie viel uhr)")
    async def uhrzeit(self, m):
        return Antwort(f"Es ist {datetime.now():%H:%M} Uhr.")

    @befehl(r"(?:welcher tag ist (?:heute|morgen)|welches datum (?:ist|haben wir) ?(?:heute)?|(?:das )?datum(?: heute)?|der wievielte ist heute|was ist heute für ein tag|welchen tag haben wir(?: heute)?)")
    async def datum(self, m):
        d = datetime.now()
        return Antwort(f"Heute ist {TAGE[d.weekday()].capitalize()}, der {d.day}. {MONATE[d.month - 1].capitalize()} {d.year}.")

    @befehl(r"wie (?:viele tage|lange) (?:sind es |ist es |dauert es )?(?:noch )?bis (?:zu[mr]? )?(?P<z>.+)")
    async def tage_bis(self, m):
        heute = date.today()
        z = m["z"].lower()
        fest = {"weihnachten": (12, 24), "heiligabend": (12, 24), "heilig abend": (12, 24), "silvester": (12, 31),
                "neujahr": (1, 1), "nikolaus": (12, 6), "halloween": (10, 31), "valentinstag": (2, 14)}.get(z)
        if not fest:
            d = re.match(r"(\d{1,2})\. ?(%s)" % "|".join(MONATE), z)
            if not d:
                return None
            fest = (MONATE.index(d[2]) + 1, int(d[1]))
        try:
            ziel = date(heute.year, *fest)
            ziel = ziel if ziel >= heute else date(heute.year + 1, *fest)
        except ValueError:
            return Antwort("Dieses Datum gibt es nicht.", "fehler")
        n = (ziel - heute).days
        name = m["z"][:1].upper() + m["z"][1:]
        return Antwort(f"{name} ist heute." if not n else f"Bis {name} ist es noch {'ein Tag' if n == 1 else f'{n} Tage'}.")

    @befehl(r"(?:(?:wie (?:ist|wird)|zeig(?:e)?(?: mir)?) )?(?:das |der )?wetter(?:bericht)?(?: (?P<t1>heute|morgen|übermorgen))?(?: in (?P<o>.+?))?(?: (?P<t2>heute|morgen|übermorgen))?",
            r"(?:regnet es|wird es regnen|brauche ich (?:einen |heute einen )?(?:regen)?schirm|wie (?:warm|kalt) (?:ist|wird) es)(?: (?P<t1>heute|morgen|übermorgen))?(?: in (?P<o>.+?))?(?: (?P<t2>heute|morgen))?")
    async def wetter(self, m):
        ort = m["o"] or self.k.stadt
        if not ort:
            return Antwort("Für welchen Ort? Trag ihn einmal in der Wetterkarte ein, dann merke ich ihn mir.", "frage",
                           karte=ZENTRALE["wetter"], ui=[{"aktion": "ort"}])
        tag = {"morgen": 1, "übermorgen": 2}.get((m["t1"] or m.groupdict().get("t2") or "").lower(), 0)
        text = await self.wissen.wetter(ort, tag)
        if re.search(r"regen|schauer|niesel|gewitter", text.split("Regenrisiko")[0], re.I):
            text += " Nimm lieber einen Schirm mit."
        return Antwort(text, karte=ZENTRALE["wetter"],
                       quellen=[{"titel": "Open-Meteo", "url": "https://open-meteo.com/"}])

    @befehl(r"(?:wie geht(?:'s| es|s) (?:meinem|dem) (?:computer|pc|rechner|system)|system(?:status)?|(?:wie (?:hoch|stark) ist )?(?:meine |die )?(?:cpu|gpu|prozessor|system|arbeitsspeicher|ram|grafikkarten?)-?\s?(?:auslastung|last|verbrauch)?|wie viel (?:arbeitsspeicher|ram) .*)")
    async def auslastung(self, m):
        cpu = await asyncio.to_thread(psutil.cpu_percent, .6)
        ram = psutil.virtual_memory()
        gpu = f" Grafikkarte {self.k.gpu} %," if self.k.gpu is not None else ""
        return Antwort(f"Prozessor {round(cpu)} %,{gpu} Arbeitsspeicher {round(ram.percent)} %, davon sind noch "
                       f"{f'{ram.available / 2**30:.1f}'.replace('.', ',')} GB frei.", karte=ZENTRALE["system"])

    @befehl(r"(?:wie viel )?(?:freier )?(?:speicherplatz|festplatte|speicher)(?: .*)?")
    async def speicherplatz(self, m):
        teile = []
        for p in psutil.disk_partitions():
            if "cdrom" in p.opts or not p.fstype:
                continue
            try:
                u = psutil.disk_usage(p.mountpoint)
            except OSError:
                continue
            if u.total > 5 * 2**30:
                teile.append(f"{p.mountpoint.rstrip(chr(92)).rstrip(':') or '/'}: {round(u.free / 2**30)} GB frei")
        return Antwort("Laufwerk " + ", ".join(teile[:4]) + "." if teile else "Ich kann keine Laufwerke lesen.", karte=ZENTRALE["system"])

    # --- Recherche ----------------------------------------------------
    @befehl(r"(?:suche?|such|schau) (?:auf|bei|in) wikipedia (?:nach )?(?P<x>.+)", r"wikipedia(?:-?\s?suche)?(?: nach| zu)? (?P<x>.+)",
            r"(?:wer|was) (?:ist|war|sind|waren) (?:ein |eine |der |die |das )?(?P<x>[A-ZÄÖÜ0-9][^?]{1,60})")
    async def wikipedia(self, m):
        if not re.search(r"wikipedia", m[0], re.I) and await self.ki_da():
            return None                 # „Was ist …“ weiß die KI besser und versteht auch, worum es gerade ging
        w = await self.wissen.wikipedia(m["x"])
        kurz = ""
        for satz in re.split(r"(?<=[.!?])\s+(?=[A-ZÄÖÜ])", w["text"]):
            if kurz and len(kurz) + len(satz) > 320:
                break
            kurz = f"{kurz} {satz}".strip()
        return Antwort(kurz, quellen=[{"titel": f"Wikipedia: {w['titel']}", "url": w["url"]}],
                       ui=[{"aktion": "ergebnis", "titel": w["titel"], "text": w["text"]}])

    @befehl(r"(?:google?|suche?|such) (?:(?:bei|auf|mit) google |im (?:internet|web|netz) |online )?(?:mal )?(?:nach )?(?P<x>.+)", r"google-?\s?suche(?: nach)? (?P<x>.+)")
    async def google(self, m):
        ok = self.system.oeffne_url("https://www.google.com/search?q=" + quote_plus(m["x"]))
        self.freigaben.protokoll("webseite_oeffnen", "Google-Suche", ok)
        return Antwort(f"Ich habe die Google-Suche nach {m['x']} geöffnet." if ok else "Der Browser lässt sich nicht öffnen.",
                       "fertig" if ok else "fehler")

    # --- Plaudern ohne KI --------------------------------------------
    @befehl(r"(?:erzähl(?:e)? (?:mir )?)?(?:einen |noch einen )?witz(?: erzählen)?", r"noch einen?")
    async def witz(self, m):
        return Antwort(random.choice(WITZE))

    @befehl(r"(?:motiviere? mich|motivation|(?:gib mir |sag mir )?(?:einen )?(?:motivations)?spruch)")
    async def motivation(self, m):
        return Antwort(random.choice(MOTIVATION))

    @befehl(r"(?:danke?|danke schön|vielen dank|super|perfekt|gut gemacht)(?: friday| dir)?")
    async def danke(self, m):
        return Antwort(random.choice(["Gern.", "Immer wieder gern.", "Dafür bin ich da."]))

    @befehl(r"was kannst du(?: alles)?(?: tun| machen)?", r"hilfe", r"welche befehle (?:gibt es|kennst du)")
    async def koennen(self, m):
        return Antwort("Ich steuere deine Programme und Fenster, stelle Timer, trage Termine ein, schreibe Notizen, recherchiere, "
                       "merke mir Dinge, starte Routinen und leite ein Team aus KI-Agenten. Die ganze Liste steht unten bei Befehle.")

    @befehl(r"wer bist du", r"wie hei(?:ß|ss)t du", r"stell(?:e)? dich vor")
    async def vorstellung(self, m):
        return Antwort("Ich bin Friday, deine persönliche Assistentin. Ich laufe hier auf deinem Computer.")
