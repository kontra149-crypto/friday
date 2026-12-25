"""Frühere Gespräche: liegen nur in der Datenbank auf diesem Computer, laufen nach der eingestellten Zeit ab und sind einzeln löschbar."""
from __future__ import annotations

import re
from datetime import date, datetime, timedelta

from .datenbank import Datenbank
from .gedaechtnis import FUELL
from .sprache_de import MONATE, TAGE, _ZAHL, zahl

# Wörter, die nur sagen, dass es um ein früheres Gespräch geht
GEREDE = set("besprochen gesprochen gesagt gefragt geredet geschrieben erzählt empfohlen geraten geklärt unterhalten gespräch gespräche gesprächen thema themen "
             "nochmal noch mal letztens neulich damals zuletzt vorhin schon über wegen bezüglich worüber wovon hatten haben hattest wir uns unser unsere war waren "
             "genau eigentlich gemeinsam trick sache dich mich dir mir".split())
ZEIT_WORT = r"\b(?:%s|heute|gestern|vorgestern|woche|monat|tagen?|letzten?|vor)\b" % "|".join(TAGE)


def zeitraum(text: str, jetzt: datetime) -> tuple[date | None, date | None, str]:
    """„gestern wegen des Druckers“ → (gestern, gestern, „wegen des Druckers“). Ohne Zeitangabe zweimal None."""
    heute, t = jetzt.date(), text

    def raus(m, von: date, bis: date):
        return von, bis, " ".join((t[:m.start()] + " " + t[m.end():]).split())

    if m := re.search(r"\bvorgestern(?: abend| früh| morgen)?\b", t, re.I):
        return raus(m, heute - timedelta(2), heute - timedelta(2))
    if m := re.search(r"\bgestern(?: abend| früh| morgen| nachmittag)?\b", t, re.I):
        return raus(m, heute - timedelta(1), heute - timedelta(1))
    if m := re.search(r"\b(?:heute(?: morgen| früh| mittag)?|vorhin)\b", t, re.I):
        return raus(m, heute, heute)
    if m := re.search(rf"\bvor {_ZAHL} (tag|woche|monat)(?:en|e|n)?\b", t, re.I):
        n = int(zahl(m[1])) * {"tag": 1, "woche": 7, "monat": 30}[m[2].lower()]
        rand = 0 if m[2].lower() == "tag" else 4 if m[2].lower() == "woche" else 16
        return raus(m, heute - timedelta(n + rand), min(heute, heute - timedelta(max(0, n - rand))))
    montag = heute - timedelta(heute.weekday())
    if m := re.search(r"\b(?:in )?(?:der )?(?:letzten?|vergangenen?|vorigen?) woche\b", t, re.I):
        return raus(m, montag - timedelta(7), montag - timedelta(1))
    if m := re.search(r"\b(?:in )?dieser? woche\b", t, re.I):
        return raus(m, montag, heute)
    if m := re.search(r"\b(?:im )?(?:letzten|vergangenen|vorigen) monat\b", t, re.I):
        ende = heute.replace(day=1) - timedelta(1)
        return raus(m, ende.replace(day=1), ende)
    if m := re.search(r"\b(?:am )?(?:letzten |vergangenen )?(%s)(?:abend|morgen|nachmittag)?\b" % "|".join(TAGE), t, re.I):
        tag = heute - timedelta((heute.weekday() - TAGE.index(m[1].lower())) % 7 or 7)
        return raus(m, tag, tag)
    if m := re.search(r"\b(?:am |vom )?(\d{1,2})\. ?(?:(%s)|(\d{1,2})\b\.?)" % "|".join(MONATE), t, re.I):
        try:
            tag = date(heute.year, MONATE.index(m[2].lower()) + 1 if m[2] else int(m[3]), int(m[1]))
            tag = tag if tag <= heute else tag.replace(year=tag.year - 1)
            return raus(m, tag, tag)
        except ValueError:
            pass
    return None, None, t


def stichworte(text: str) -> list[str]:
    """Tragende Wörter, um Beugungen gekürzt: „Druckers“ findet „Drucker“."""
    aus = []
    for w in re.findall(r"[\wäöüß]{3,}", text.lower()):
        if w in FUELL or w in GEREDE:
            continue
        kurz = re.sub(r"(?:es|en|er|em|e|s|n)$", "", w) if len(w) > 5 else w
        if kurz not in aus:
            aus.append(kurz)
    return aus[:12]


class Gespraeche:
    def __init__(self, db: Datenbank):
        self.db = db
        db._alle("PRAGMA secure_delete=ON")         # Gelöschtes wird überschrieben
        db._tu("CREATE TABLE IF NOT EXISTS gespraeche (id INTEGER PRIMARY KEY, zeit TEXT NOT NULL, frage TEXT NOT NULL, antwort TEXT NOT NULL, fremd INTEGER NOT NULL DEFAULT 0)")
        db._tu("CREATE VIRTUAL TABLE IF NOT EXISTS gespraeche_suche USING fts5(text, tokenize='unicode61 remove_diacritics 0')")

    def speichere(self, frage: str, antwort: str, tage: int, fremd: bool = False) -> None:
        """`fremd`: Die Antwort stützt sich auf Texte aus dem Web."""
        frage, antwort = " ".join(frage.split())[:1000], antwort.strip()[:4000]
        if not (tage and frage and antwort):
            return
        with self.db._lock:
            nr = self.db._tu("INSERT INTO gespraeche(zeit, frage, antwort, fremd) VALUES (?,?,?,?)",
                             datetime.now().isoformat(timespec="seconds"), frage, antwort, int(fremd)).lastrowid
            self.db._tu("INSERT INTO gespraeche_suche(rowid, text) VALUES (?,?)", nr, f"{frage}\n{antwort}")
        self.raeume(tage)

    def raeume(self, tage: int) -> None:
        """Löscht alles, was älter ist als eingestellt. 0 löscht alles."""
        self._weg("zeit < ?", (datetime.now() - timedelta(days=tage)).isoformat(timespec="seconds") if tage else "9999")

    def _weg(self, wo: str, *werte) -> int:
        with self.db._lock:
            self.db._tu(f"DELETE FROM gespraeche_suche WHERE rowid IN (SELECT id FROM gespraeche WHERE {wo})", *werte)
            return self.db._tu(f"DELETE FROM gespraeche WHERE {wo}", *werte).rowcount

    def loesche(self, nr: int) -> bool:
        return self._weg("id = ?", nr) > 0

    def loesche_zeit(self, von: date | None = None, bis: date | None = None) -> int:
        return self._weg("substr(zeit,1,10) BETWEEN ? AND ?", *self._grenzen(von, bis))

    @staticmethod
    def _grenzen(von: date | None, bis: date | None) -> tuple[str, str]:
        return von.isoformat() if von else "0000", bis.isoformat() if bis else "9999"

    @staticmethod
    def _liste(reihen) -> list[dict]:
        return [dict(id=i, zeit=z, frage=f, antwort=a, fremd=bool(x)) for i, z, f, a, x in reihen]

    def alle(self, von: date | None = None, bis: date | None = None, anzahl: int = 200) -> list[dict]:
        """Neueste zuerst."""
        return self._liste(self.db._alle("SELECT id, zeit, frage, antwort, fremd FROM gespraeche WHERE substr(zeit,1,10) BETWEEN ? AND ? ORDER BY id DESC LIMIT ?",
                                         *self._grenzen(von, bis), anzahl))

    def finde(self, text: str, von: date | None = None, bis: date | None = None, anzahl: int = 8) -> list[dict]:
        """Die passendsten Wortwechsel, neueste zuerst. Ohne tragende Wörter alles aus dem Zeitraum."""
        w = stichworte(text)
        if not w:
            return self.alle(von, bis, 30) if von or bis else []
        reihen = self.db._alle("SELECT g.id, g.zeit, g.frage, g.antwort, g.fremd FROM gespraeche_suche s JOIN gespraeche g ON g.id = s.rowid "
                               "WHERE gespraeche_suche MATCH ? AND substr(g.zeit,1,10) BETWEEN ? AND ? ORDER BY bm25(gespraeche_suche) LIMIT ?",
                               " OR ".join(f'"{x}"*' for x in w), *self._grenzen(von, bis), anzahl)
        return sorted(self._liste(reihen), key=lambda x: -x["id"])

    def zu(self, tatsache: str) -> list[int]:
        """Wortwechsel, in denen eine gemerkte Tatsache vorkommt: alle ihre tragenden Wörter stehen darin."""
        w = stichworte(tatsache)
        if not w:
            return []
        return [i for (i,) in self.db._alle("SELECT rowid FROM gespraeche_suche WHERE gespraeche_suche MATCH ?", " AND ".join(f'"{x}"*' for x in w))]

    def letzte(self, stunden: float, anzahl: int) -> list[dict]:
        ab = (datetime.now() - timedelta(hours=stunden)).isoformat(timespec="seconds")
        return [x for x in reversed(self.alle(anzahl=anzahl)) if x["zeit"] >= ab]


def wann(zeit: str, jetzt: datetime) -> str:
    z = datetime.fromisoformat(zeit)
    tage = (jetzt.date() - z.date()).days
    return f"{'heute' if not tage else 'gestern' if tage == 1 else TAGE[z.weekday()].capitalize() + f', {z:%d.%m.%Y}'}, {z:%H:%M} Uhr"


def als_text(liste: list[dict], jetzt: datetime, laenge: int = 700) -> str:
    """In zeitlicher Reihenfolge, für die KI und zum Nachlesen."""
    return "\n\n".join(f"{wann(x['zeit'], jetzt)}\nDu: {x['frage']}\nFriday: {x['antwort'][:laenge]}{' …' if len(x['antwort']) > laenge else ''}" for x in sorted(liste, key=lambda x: x["id"]))
