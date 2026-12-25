"""Gewohnheiten: welche Programme oft zusammen aufgehen. Gespeichert werden nur Programmname und Uhrzeit, nur auf diesem Computer, 30 Tage lang.

Nichts davon geht an eine Cloud-KI. Vorgeschlagen wird jedes Muster höchstens einmal, angelegt nur nach einem Ja.
"""
from __future__ import annotations

import re
from collections import defaultdict
from datetime import date, datetime, timedelta
from itertools import combinations

from .datenbank import Datenbank

TEILE = {"morgens": (5, 11), "mittags": (11, 14), "nachmittags": (14, 18), "abends": (18, 24), "nachts": (0, 5)}
NAMEN = {"morgens": "Morgenmodus", "mittags": "Mittagsmodus", "nachmittags": "Nachmittagsmodus", "abends": "Abendmodus", "nachts": "Nachtmodus"}
TAGESZEIT = {"morgens": "Morgen", "mittags": "Mittage", "nachmittags": "Nachmittage", "abends": "Abende", "nachts": "Nächte"}
ZUSAMMEN = 30        # Minuten: so dicht gehört es zusammen
MIN_TAGE, FENSTER, ANTEIL = 4, 14, .6


def teil_von(z: datetime) -> tuple[date, str]:
    """Tageszeit, die Stunden nach Mitternacht zählen noch zum Vortag."""
    if z.hour < 5:
        return z.date() - timedelta(1), "nachts"
    return z.date(), next(t for t, (a, b) in TEILE.items() if a <= z.hour < b)


class Gewohnheiten:
    def __init__(self, db: Datenbank):
        self.db = db
        self._da: set[str] | None = None        # beim ersten Blick offene Programme zählen nicht, ihr Start war nicht zu sehen
        db._tu("CREATE TABLE IF NOT EXISTS gewohnheiten (id INTEGER PRIMARY KEY, zeit TEXT NOT NULL, was TEXT NOT NULL)")
        db._tu("CREATE TABLE IF NOT EXISTS gewohnheiten_gefragt (merkmal TEXT PRIMARY KEY, zeit TEXT NOT NULL)")

    # --- Beobachten ---------------------------------------------------
    def beobachte(self, offen: set[str], jetzt: datetime) -> list[str]:
        """Trägt neu geöffnete Programme ein und gibt sie zurück."""
        neu = sorted(offen - self._da) if self._da is not None else []
        self._da = set(offen)
        grenze = (jetzt - timedelta(hours=2)).isoformat(timespec="seconds")
        aus = [x for x in neu if not self.db._alle("SELECT 1 FROM gewohnheiten WHERE was=? AND zeit>?", x, grenze)]    # kurz zu und wieder auf ist kein neuer Start
        for x in aus:
            self.db._tu("INSERT INTO gewohnheiten(zeit, was) VALUES (?,?)", jetzt.isoformat(timespec="seconds"), x)
        if aus:
            self.db._tu("DELETE FROM gewohnheiten WHERE zeit < ?", (jetzt - timedelta(days=30)).isoformat(timespec="seconds"))
        return aus

    def leere(self) -> None:
        self.db._tu("DELETE FROM gewohnheiten")
        self.db._tu("DELETE FROM gewohnheiten_gefragt")

    # --- Muster -------------------------------------------------------
    def muster(self, jetzt: datetime) -> list[dict]:
        """Programme, die in einer Tageszeit an den meisten Tagen dicht beieinander aufgehen. Größte Gruppen zuerst."""
        ab = (jetzt - timedelta(days=FENSTER)).isoformat(timespec="seconds")
        tage: dict[str, dict[date, dict[str, datetime]]] = defaultdict(lambda: defaultdict(dict))
        for zeit, was in self.db._alle("SELECT zeit, was FROM gewohnheiten WHERE zeit>? ORDER BY zeit", ab):
            z = datetime.fromisoformat(zeit)
            tag, teil = teil_von(z)
            tage[teil][tag].setdefault(was, z)
        aus = []
        for teil, je_tag in tage.items():
            def treffer(gruppe: tuple[str, ...]) -> list[date]:
                gut = []
                for tag, starts in je_tag.items():
                    z = [starts[x] for x in gruppe if x in starts]
                    if len(z) == len(gruppe) and (max(z) - min(z)).total_seconds() <= ZUSAMMEN * 60:
                        gut.append(tag)
                return gut
            reicht = lambda t: len(t) >= MIN_TAGE and len(t) >= ANTEIL * len(je_tag)     # noqa: E731
            alle = sorted({x for s in je_tag.values() for x in s})
            haeufig = [x for x in alle if sum(x in s for s in je_tag.values()) >= MIN_TAGE][:14]
            gefunden: list[tuple[tuple[str, ...], list[date]]] = []
            for n in (4, 3, 2):
                for g in combinations(haeufig, n):
                    if not any(set(g) <= set(h) for h, _ in gefunden) and reicht(t := treffer(g)):
                        gefunden.append((g, t))
            for g, t in gefunden:
                letzter = je_tag[max(t)]
                aus.append({"teil": teil, "was": sorted(g, key=lambda x: letzter[x]), "tage": len(t), "von": len(je_tag)})
        return sorted(aus, key=lambda m: (-len(m["was"]), -m["tage"]))

    @staticmethod
    def merkmal(m: dict) -> str:
        return f"{m['teil']}:{'|'.join(sorted(m['was']))}"

    def vorschlag(self, jetzt: datetime, routinen: list[dict]) -> dict | None:
        """Ein Muster, das gerade wieder passiert ist, noch nie vorgeschlagen wurde und zu dem es keine Routine gibt. Höchstens eins am Tag."""
        if self.db._alle("SELECT 1 FROM gewohnheiten_gefragt WHERE zeit LIKE ?", f"{jetzt:%Y-%m-%d}%"):
            return None
        frisch = {w for (w,) in self.db._alle("SELECT was FROM gewohnheiten WHERE zeit>?", (jetzt - timedelta(minutes=ZUSAMMEN + 5)).isoformat(timespec="seconds"))}
        for m in self.muster(jetzt):
            if m["teil"] != teil_von(jetzt)[1] or not set(m["was"]) <= frisch or self.erledigt(m, routinen):
                continue
            if self.db._alle("SELECT 1 FROM gewohnheiten_gefragt WHERE merkmal=?", self.merkmal(m)):
                continue
            self.db._tu("INSERT INTO gewohnheiten_gefragt VALUES (?,?)", self.merkmal(m), jetzt.isoformat(timespec="seconds"))
            return m
        return None

    @staticmethod
    def erledigt(m: dict, routinen: list[dict]) -> bool:
        """Gibt es schon eine Routine, die genau diese Programme öffnet? Eine größere wie der Gaming-Modus zählt nicht."""
        for r in routinen:
            auf = " , ".join(re.sub(r"^öffne\s+", "", b.lower()) for b in r["befehle"] if b.lower().startswith("öffne "))
            if all(w.lower() in auf for w in m["was"]) and len([x for x in re.split(r"\s*,\s*|\s+und\s+", auf) if x]) <= len(m["was"]):
                return True
        return False

    def uebersicht(self) -> list[dict]:
        """Was gespeichert ist, zum Nachsehen: je Programm Anzahl und letzter Start."""
        return [dict(was=w, anzahl=n, zuletzt=z) for w, n, z in
                self.db._alle("SELECT was, COUNT(*), MAX(zeit) FROM gewohnheiten GROUP BY was ORDER BY COUNT(*) DESC, was LIMIT 60")]
