"""Routinen (Befehlslisten) und wiederkehrende Erinnerungen mit Zeitplan."""
from __future__ import annotations

import json
import re
from datetime import datetime

from .datenbank import Datenbank
from .sprache_de import TAGE

START = [
    ("Arbeitsmodus", ["Öffne Outlook", "Zentrale", "Was steht heute noch an?"], "", ""),
    ("Guten Morgen", ["Wie wird das Wetter?", "Was steht heute an?", "Welche Aufgaben sind offen?"], "", ""),
]


class Routinen:
    def __init__(self, db: Datenbank):
        self.db = db
        neu = not db._alle("SELECT 1 FROM sqlite_master WHERE name='routinen'")
        db._tu("CREATE TABLE IF NOT EXISTS routinen (id INTEGER PRIMARY KEY, name TEXT NOT NULL, befehle TEXT NOT NULL,"
               " zeit TEXT NOT NULL DEFAULT '', tage TEXT NOT NULL DEFAULT '', zuletzt TEXT NOT NULL DEFAULT '')")
        if neu:
            for n, b, z, t in START:
                self.speichere(None, n, b, z, t)
        # Bis 0.9.17 gab es den Gaming-Modus als Routine, die Programme öffnet. Nur die unveränderte Vorgabe verschwindet, eigene bleiben.
        for r in self.alle():
            if r["name"] == "Gaming-Modus" and not r["zeit"] and r["befehle"][:-1] == ["Öffne Discord", "Öffne Steam", "Öffne Spotify"] and r["befehle"][-1] in ("Mini", "Insel"):
                self.loesche(r["id"])

    def alle(self) -> list[dict]:
        return [dict(id=i, name=n, befehle=json.loads(b), zeit=z, tage=t) for i, n, b, z, t in
                self.db._alle("SELECT id, name, befehle, zeit, tage FROM routinen ORDER BY id")]

    def speichere(self, nr: int | None, name: str, befehle: list[str], zeit: str = "", tage: str = "") -> int:
        """tage: Ziffern 0 (Montag) bis 6 (Sonntag), leer heißt täglich."""
        name = " ".join(name.split())[:60]
        befehle = [" ".join(str(b).split())[:300] for b in befehle if str(b).strip()][:20]
        if not name or not befehle:
            raise ValueError("Name und mindestens ein Schritt sind nötig.")
        if zeit and not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", zeit):
            raise ValueError("Uhrzeit bitte wie 07:30.")
        tage = "".join(sorted(set(re.findall(r"[0-6]", tage))))
        # Neu geplant wird erst ab jetzt, damit eine Uhrzeit von heute früh nicht sofort losläuft
        wert = (name, json.dumps(befehle, ensure_ascii=False), zeit, tage, datetime.now().strftime("%Y-%m-%d %H:%M"))
        if nr:
            self.db._tu("UPDATE routinen SET name=?, befehle=?, zeit=?, tage=?, zuletzt=? WHERE id=?", *wert, nr)
            return nr
        return self.db._tu("INSERT INTO routinen(name, befehle, zeit, tage, zuletzt) VALUES (?,?,?,?,?)", *wert).lastrowid

    def loesche(self, nr: int) -> bool:
        return self.db._tu("DELETE FROM routinen WHERE id=?", nr).rowcount > 0

    def finde(self, gesagt: str) -> dict | None:
        def eng(x: str) -> str:
            x = re.sub(r"[^a-zäöüß0-9]+", "", x.lower())
            return re.sub(r"(modus|routine)$", "", x) or x
        ziel = eng(gesagt)
        return next((r for r in self.alle() if eng(r["name"]) == ziel), None) if ziel else None

    def faellig(self, jetzt: datetime) -> list[dict]:
        """Fällige Routinen, jede höchstens einmal am Tag. Mehr als 30 Minuten verpasst heißt ausgelassen."""
        aus = []
        for i, n, b, z, t, zuletzt in self.db._alle("SELECT id, name, befehle, zeit, tage, zuletzt FROM routinen WHERE zeit<>''"):
            if t and str(jetzt.weekday()) not in t:
                continue
            soll = jetzt.replace(hour=int(z[:2]), minute=int(z[3:]), second=0, microsecond=0)
            if soll <= jetzt and zuletzt < soll.strftime("%Y-%m-%d %H:%M"):
                self.db._tu("UPDATE routinen SET zuletzt=? WHERE id=?", jetzt.strftime("%Y-%m-%d %H:%M"), i)
                if (jetzt - soll).total_seconds() <= 1800:
                    aus.append(dict(id=i, name=n, befehle=json.loads(b), zeit=z, tage=t))
        return aus


def lies_tage(text: str) -> str | None:
    """'jeden Tag' → '', 'werktags' → '01234', 'jeden Montag und Freitag' → '04', sonst None."""
    t = text.lower()
    if re.search(r"\b(?:jeden tag|täglich|jeden morgen|jeden abend)\b", t):
        return ""
    if re.search(r"\b(?:werktags|jeden werktag|montags? bis freitags?|unter der woche)\b", t):
        return "01234"
    if re.search(r"\b(?:am wochenende|jedes wochenende)\b", t):
        return "56"
    if re.search(r"\bjeden\b|\b(?:%s)s\b" % "|".join(TAGE), t):
        d = "".join(str(i) for i, x in enumerate(TAGE) if re.search(rf"\b{x}s?\b", t))
        return d or None
    return None
