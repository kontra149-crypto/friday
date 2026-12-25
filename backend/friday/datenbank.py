"""SQLite-Speicher: Einstellungen, Notizen, Timer, Programmnamen, Protokoll, Verbrauch."""
from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime
from pathlib import Path

from .config import Einstellungen

SCHEMA = """
CREATE TABLE IF NOT EXISTS einstellungen (schluessel TEXT PRIMARY KEY, wert TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notizen (id INTEGER PRIMARY KEY, text TEXT NOT NULL, erstellt TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS timer (id INTEGER PRIMARY KEY, name TEXT NOT NULL, faellig REAL NOT NULL);
CREATE TABLE IF NOT EXISTS aliase (name TEXT PRIMARY KEY, ziel TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS eigene_saetze (satz TEXT PRIMARY KEY, befehl TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS protokoll (id INTEGER PRIMARY KEY, zeit TEXT NOT NULL, aktion TEXT NOT NULL,
  stufe INTEGER NOT NULL, ergebnis TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS kontakte (id INTEGER PRIMARY KEY, name TEXT NOT NULL, nummer TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS termine_extern (txt TEXT NOT NULL, at TEXT NOT NULL, ziel TEXT NOT NULL, kennung TEXT NOT NULL,
  dauer INTEGER NOT NULL DEFAULT 60, ganz INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (txt, at, ziel));
CREATE TABLE IF NOT EXISTS gesehen (merkmal TEXT PRIMARY KEY, zeit TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS verbrauch (monat TEXT PRIMARY KEY, zeichen INTEGER NOT NULL);
"""


class Datenbank:
    def __init__(self, pfad: Path | str):
        self._c = sqlite3.connect(str(pfad), check_same_thread=False)
        self._lock = threading.RLock()
        with self._lock, self._c:
            self._c.execute("PRAGMA journal_mode=WAL")
            self._c.executescript(SCHEMA)

    def _tu(self, sql: str, *werte) -> sqlite3.Cursor:
        with self._lock, self._c:
            return self._c.execute(sql, werte)

    def _alle(self, sql: str, *werte) -> list[tuple]:
        with self._lock:
            return self._c.execute(sql, werte).fetchall()

    def schliessen(self) -> None:
        with self._lock:
            self._c.close()

    # Einstellungen -----------------------------------------------------
    def lade_einstellungen(self) -> Einstellungen:
        e = Einstellungen()
        for k, w in self._alle("SELECT schluessel, wert FROM einstellungen"):
            try:  # ein kaputter Wert darf nicht alle anderen mitreißen
                setattr(e, k, json.loads(w))
            except (ValueError, AttributeError):
                continue
        return e

    def speichere_einstellungen(self, aenderung: dict) -> Einstellungen:
        neu = Einstellungen(**{**self.lade_einstellungen().model_dump(), **aenderung})
        for k in aenderung:
            self._tu("INSERT OR REPLACE INTO einstellungen VALUES (?,?)", k, json.dumps(neu.model_dump()[k]))
        return neu

    # Notizen -----------------------------------------------------------
    def notiz_neu(self, text: str) -> int:
        return self._tu("INSERT INTO notizen(text, erstellt) VALUES (?,?)", text,
                        datetime.now().isoformat(timespec="seconds")).lastrowid

    def notizen(self, suche: str = "") -> list[dict]:
        reihen = self._alle("SELECT id, text, erstellt FROM notizen ORDER BY id DESC")
        return [dict(id=i, text=t, erstellt=z) for i, t, z in reihen if suche.lower() in t.lower()]

    def notiz_weg(self, nr: int) -> bool:
        return self._tu("DELETE FROM notizen WHERE id=?", nr).rowcount > 0

    # Timer -------------------------------------------------------------
    def timer_neu(self, name: str, faellig: float) -> int:
        return self._tu("INSERT INTO timer(name, faellig) VALUES (?,?)", name, faellig).lastrowid

    def timer(self) -> list[tuple[int, str, float]]:
        return self._alle("SELECT id, name, faellig FROM timer ORDER BY faellig")

    def timer_weg(self, nr: int | None = None) -> int:
        if nr is None:
            return self._tu("DELETE FROM timer").rowcount
        return self._tu("DELETE FROM timer WHERE id=?", nr).rowcount

    # Eigene Programmnamen ---------------------------------------------
    def alias_neu(self, name: str, ziel: str) -> None:
        self._tu("INSERT OR REPLACE INTO aliase VALUES (?,?)", name.lower(), ziel)

    def aliase(self) -> dict[str, str]:
        return dict(self._alle("SELECT name, ziel FROM aliase ORDER BY name"))

    def alias_weg(self, name: str) -> bool:
        return self._tu("DELETE FROM aliase WHERE name=?", name.lower()).rowcount > 0

    # Eigene Sätze: „Feierabend“ → „Schließe Discord“ -----------------------
    def satz_neu(self, satz: str, befehl: str) -> None:
        self._tu("INSERT OR REPLACE INTO eigene_saetze VALUES (?,?)", satz.lower(), befehl)

    def eigene_saetze(self) -> dict[str, str]:
        return dict(self._alle("SELECT satz, befehl FROM eigene_saetze ORDER BY satz"))

    def satz_weg(self, satz: str) -> bool:
        return self._tu("DELETE FROM eigene_saetze WHERE satz=?", satz.lower()).rowcount > 0

    # Protokoll ---------------------------------------------------------
    def protokolliere(self, aktion: str, stufe: int, ergebnis: str) -> None:
        self._tu("INSERT INTO protokoll(zeit, aktion, stufe, ergebnis) VALUES (?,?,?,?)",
                 datetime.now().isoformat(timespec="seconds"), aktion[:200], stufe, ergebnis[:200])
        self._tu("DELETE FROM protokoll WHERE id <= (SELECT MAX(id) FROM protokoll) - 2000")

    def protokoll(self, anzahl: int = 50) -> list[dict]:
        reihen = self._alle("SELECT zeit, aktion, stufe, ergebnis FROM protokoll ORDER BY id DESC LIMIT ?", anzahl)
        return [dict(zeit=a, aktion=b, stufe=c, ergebnis=d) for a, b, c, d in reihen]

    # Kontakte ----------------------------------------------------------
    def kontakte(self) -> list[dict]:
        return [dict(id=i, name=n, nummer=t) for i, n, t in self._alle("SELECT id, name, nummer FROM kontakte ORDER BY name COLLATE NOCASE")]

    def kontakt_neu(self, name: str, nummer: str) -> None:
        """Gleicher Name: die Nummer wird ersetzt."""
        with self._lock:
            alt = next((k for k in self.kontakte() if k["name"].lower() == name.lower()), None)
            if alt:
                self._tu("UPDATE kontakte SET name=?, nummer=? WHERE id=?", name, nummer, alt["id"])
            else:
                self._tu("INSERT INTO kontakte(name, nummer) VALUES (?,?)", name, nummer)

    def kontakt_weg(self, nr: int) -> bool:
        return self._tu("DELETE FROM kontakte WHERE id=?", nr).rowcount > 0

    # Termine in Google und Outlook -------------------------------------
    def extern_neu(self, txt: str, at: str, ziel: str, kennung: str, dauer: int, ganz: bool) -> None:
        self._tu("INSERT OR REPLACE INTO termine_extern VALUES (?,?,?,?,?,?)", txt, at, ziel, kennung, dauer, int(ganz))

    def extern(self, txt: str, at: str) -> list[dict]:
        return [dict(ziel=z, kennung=k, dauer=d, ganz=bool(g)) for z, k, d, g in
                self._alle("SELECT ziel, kennung, dauer, ganz FROM termine_extern WHERE txt=? AND at=?", txt, at)]

    def extern_weg(self, txt: str, at: str, ziel: str) -> None:
        self._tu("DELETE FROM termine_extern WHERE txt=? AND at=? AND ziel=?", txt, at, ziel)

    # Schon gemeldete Hinweise, auch über einen Neustart hinweg ----------
    def neu_gesehen(self, merkmal: str) -> bool:
        self._tu("DELETE FROM gesehen WHERE zeit < datetime('now', '-30 days')")
        return self._tu("INSERT OR IGNORE INTO gesehen VALUES (?, datetime('now'))", merkmal[:200]).rowcount > 0

    # Verbrauch der kostenpflichtigen Stimme -----------------------------
    def verbrauch(self) -> int:
        r = self._alle("SELECT zeichen FROM verbrauch WHERE monat=?", datetime.now().strftime("%Y-%m"))
        return r[0][0] if r else 0

    def reserviere_zeichen(self, anzahl: int, limit: int) -> bool:
        """Bucht vor der Anfrage. Gibt False zurück, wenn das Monatslimit überschritten würde."""
        with self._lock:
            neu = self.verbrauch() + anzahl
            if neu > limit:
                return False
            self._tu("INSERT OR REPLACE INTO verbrauch VALUES (?,?)", datetime.now().strftime("%Y-%m"), neu)
            return True
