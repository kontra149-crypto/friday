"""Deutsche Textwerkzeuge: Aussprache, Zahlen, Dauer und Datumsangaben."""
from __future__ import annotations

import re
from datetime import datetime, timedelta

from num2words import num2words

MONATE = ["januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober",
          "november", "dezember"]
TAGE = ["montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag", "sonntag"]

ZAHLWORT = {num2words(n, lang="de"): n for n in range(0, 100)}
ZAHLWORT |= {"ein": 1, "eine": 1, "einer": 1, "einem": 1, "einen": 1, "eins": 1, "zwo": 2}
_ZAHL = r"(\d+(?:[.,]\d+)?|" + "|".join(sorted(ZAHLWORT, key=len, reverse=True)) + r")"


def zahl(wort: str) -> float:
    wort = wort.lower()
    return float(ZAHLWORT[wort]) if wort in ZAHLWORT else float(wort.replace(",", "."))


# --- Aussprache ---------------------------------------------------------
def aussprache(text: str) -> str:
    """Schreibt Zahlen, Uhrzeiten und Einheiten aus, damit jede Stimme sie richtig liest."""
    t = text.replace("F.R.I.D.A.Y.", "Friday").replace("FRIDAY", "Friday")
    t = re.sub(r"https?://\S+", "", t)
    t = re.sub(r"[*_#`>|\[\]]+", " ", t)

    def uhr(m):
        h, mi = int(m[1]), int(m[2])
        if h > 23 or mi > 59:
            return m[0]
        w = "ein" if h == 1 else num2words(h, lang="de")
        return f"{w} Uhr" + (f" {num2words(mi, lang='de')}" if mi else "")

    t = re.sub(r"\b(\d{1,2}):(\d{2})(?:\s*Uhr)?\b", uhr, t)
    t = re.sub(r"\b1 Uhr\b", "ein Uhr", t)
    t = re.sub(r"\b(der |Der )?(\d{1,2})\. (?=(?:%s)\b)" % "|".join(m.capitalize() for m in MONATE),
               lambda m: (m[1] or "") + num2words(int(m[2]), lang="de", to="ordinal") + (" " if m[1] else "n "), t)
    for muster, wort in [(r"\s*°\s*C\b", " Grad"), (r"\s*%", " Prozent"), (r"\s*km/h\b", " Kilometer pro Stunde"),
                         (r"\s*GB\b", " Gigabyte"), (r"\s*€", " Euro"), (r"\bz\. ?B\.", "zum Beispiel"),
                         (r"\bca\.", "circa"), (r"\s&\s", " und ")]:
        t = re.sub(muster, wort, t)
    t = re.sub(r"(?<![\w,.])[-−–](?=\d)", "minus ", t)

    def z(m):
        roh = m[0]
        if "," in roh:
            return num2words(float(roh.replace(".", "").replace(",", ".")), lang="de")
        n = int(roh.replace(".", ""))
        if len(roh) > 9:
            return " ".join(num2words(int(c), lang="de") for c in roh if c.isdigit())
        return num2words(n, lang="de", to="year") if 1100 <= n < 2000 and "." not in roh else num2words(n, lang="de")

    t = re.sub(r"\b\d{1,3}(?:\.\d{3})+(?:,\d+)?\b|\b\d+(?:,\d+)?\b", z, t)
    t = re.sub(r"\beins (Minute|Stunde|Sekunde|Notiz|Aufgabe)\b", r"eine \1", t)
    t = re.sub(r"\beins (Tag|Termin|Grad|Prozent|Euro|Gigabyte)\b", r"ein \1", t)
    return " ".join(t.split())


def saetze(text: str) -> list[str]:
    """Teilt in sprechbare Sätze. Abkürzungen und Ordnungszahlen bleiben zusammen."""
    teile = re.split(r"(?<=[.!?…])(?<!\b\d\.)(?<!\b\d\d\.)(?<!\b[A-Za-z]\.)(?<!\bca\.)(?<!\bbzw\.)\s+(?=[A-ZÄÖÜ„\"0-9])",
                     text.strip())
    fertig: list[str] = []
    for satz in teile:
        while len(satz) > 260:  # sehr lange Sätze am Komma teilen
            schnitt = satz.rfind(", ", 80, 260) + 1 or satz.rfind(" ", 80, 260)
            if schnitt <= 0:
                schnitt = 260
            fertig.append(satz[:schnitt].strip())
            satz = satz[schnitt:].strip()
        if re.search(r"\w", satz):
            fertig.append(satz)
    return fertig


def aufzaehlung(dinge: list[str]) -> str:
    return dinge[0] if len(dinge) == 1 else ", ".join(dinge[:-1]) + " und " + dinge[-1]


# --- Dauer --------------------------------------------------------------
def dauer(text: str) -> int | None:
    """'20 Minuten', 'anderthalb Stunden', 'eine Stunde und 5 Minuten' → Sekunden."""
    t = text.lower()
    summe = 0.0
    for muster, sek in [(r"\bdreiviertelstunde\b", 2700), (r"\bviertelstunde\b|\bviertel stunde\b", 900),
                        (r"\bhalbe[nr]? stunde\b", 1800),
                        (r"\b(?:anderthalb|eineinhalb) stunden\b", 5400),
                        (r"\b(?:anderthalb|eineinhalb) minuten\b", 90)]:
        t, treffer = re.subn(muster, " ", t)
        summe += treffer * sek
    for m in re.finditer(r"\b" + _ZAHL + r"\s*(sekunden?|minuten?|min|stunden?|std)\b", t):
        faktor = 60 if m[2].startswith("m") else 1 if m[2].startswith("se") else 3600
        summe += zahl(m[1]) * faktor
    return int(summe) or None


def dauer_text(sek: float) -> str:
    sek = max(0, int(round(sek)))
    h, rest = divmod(sek, 3600)
    m, s = divmod(rest, 60)
    teile = []
    for n, eins, viele in [(h, "Stunde", "Stunden"), (m, "Minute", "Minuten"),
                           (0 if h else s, "Sekunde", "Sekunden")]:
        if n:
            teile.append(f"{n} {eins if n == 1 else viele}")
    return aufzaehlung(teile) if teile else "0 Sekunden"


# --- Zeitpunkte ---------------------------------------------------------
def zeitpunkt(text: str, jetzt: datetime) -> tuple[datetime | None, str]:
    """Findet einen Zeitpunkt und gibt ihn mit dem übrigen Text zurück.

    Ohne Uhrzeit und ohne Dauer gibt es keinen Treffer: raten wäre schlechter als nachfragen.
    """
    rest = text

    def tief() -> str:
        return rest.lower()

    def ohne(m) -> str:
        return " ".join((rest[:m.start()] + " " + rest[m.end():]).split())

    einheit = r"(?:sekunden?|minuten?|stunden?|viertelstunde|dreiviertelstunde)"
    if m := re.search(rf"\bin ((?:[\wäöüß,]+ ){{0,3}}?{einheit}(?: und [\wäöüß]+ {einheit})?)\b", tief()):
        if sek := dauer(m[1]):
            return jetzt + timedelta(seconds=sek), ohne(m)

    tag, heute = None, False
    if m := re.search(r"\bübermorgen\b", tief()):
        tag = jetzt.date() + timedelta(days=2)
    elif m := re.search(r"\bmorgen\b", tief()):
        tag = jetzt.date() + timedelta(days=1)
    elif m := re.search(r"\bheute\b", tief()):
        tag, heute = jetzt.date(), True
    elif m := re.search(r"\b(?:(?:am|nächsten|kommenden) )*(%s)\b" % "|".join(TAGE), tief()):
        tag = jetzt.date() + timedelta(days=(TAGE.index(m[1]) - jetzt.weekday()) % 7 or 7)
    elif m := re.search(r"\b(?:am )?(\d{1,2})\. ?(?:(%s)|(\d{1,2})\.)(?: ?(\d{4}))?" % "|".join(MONATE), tief()):
        try:
            tag = datetime(int(m[4] or jetzt.year), MONATE.index(m[2]) + 1 if m[2] else int(m[3]), int(m[1])).date()
            if not m[4] and tag < jetzt.date():
                tag = tag.replace(year=tag.year + 1)
        except ValueError:
            return None, text
    if m:
        rest = ohne(m)

    stunde = minute = None
    vor = r"\b(?:(?:um|gegen|ab) )?"
    if m := re.search(vor + r"(\d{1,2}):(\d{2})(?: uhr)?\b", tief()):
        stunde, minute = int(m[1]), int(m[2])
    elif m := re.search(vor + _ZAHL + r" uhr(?: " + _ZAHL + r"\b)?", tief()):
        stunde, minute = int(zahl(m[1])), int(zahl(m[2])) if m[2] else 0
    elif m := re.search(vor + r"halb " + _ZAHL + r"\b", tief()):
        stunde, minute = (int(zahl(m[1])) - 1) % 24, 30
    elif m := re.search(vor + r"viertel (vor|nach) " + _ZAHL + r"\b", tief()):
        stunde, minute = int(zahl(m[2])) - (m[1] == "vor"), 45 if m[1] == "vor" else 15
    if stunde is None or not (0 <= stunde <= 23 and 0 <= minute <= 59):
        return None, text
    rest = ohne(m)

    genau = False
    if m := re.search(r"\b(?:am )?(früh|vormittags?|nachmittags?|abends?)\b", tief()):
        genau = True
        if m[1].startswith(("nachm", "abend")) and stunde < 12:
            stunde += 12
        rest = ohne(m)

    if tag and not heute and not genau and stunde < 6:
        stunde += 12                         # „am Freitag um halb vier“ meint den Nachmittag
    ziel = datetime.combine(tag or jetzt.date(), datetime.min.time()).replace(hour=stunde, minute=minute)
    if ziel <= jetzt and (tag is None or heute):
        if not genau and stunde < 12 and ziel + timedelta(hours=12) > jetzt:
            ziel += timedelta(hours=12)      # „um 3“ am Mittag meint 15 Uhr
        elif heute:
            return None, text                # „heute um 8“ ist schon vorbei
        else:
            ziel += timedelta(days=1)
    return ziel, rest


def tag_text(ziel: datetime, jetzt: datetime) -> str:
    diff = (ziel.date() - jetzt.date()).days
    if diff in (0, 1, 2):
        return ["heute", "morgen", "übermorgen"][diff]
    return f"am {TAGE[ziel.weekday()].capitalize()}, dem {ziel.day}. {MONATE[ziel.month - 1].capitalize()}"
