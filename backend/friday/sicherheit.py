"""Berechtigungsstufen, Bestätigungen und Protokoll. Jede wirksame Aktion läuft hier durch."""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Awaitable, Callable

from .datenbank import Datenbank

# Stufe 1: sofort · Stufe 2: sofort, aber protokolliert und rückgängig machbar · Stufe 3: nur nach „Ja“
STUFEN = {
    "programm_oeffnen": 1, "ordner_oeffnen": 1, "datei_oeffnen": 1, "datei_starten": 3, "webseite_oeffnen": 1, "fenster": 1, "lautstaerke": 1, "medien": 1, "recherche": 1,
    "sperren": 1, "timer": 2, "notiz": 2, "programm_schliessen": 2, "notiz_loeschen": 3, "programmname": 3,
    "herunterfahren": 3, "neustart": 3, "energiesparen": 3, "erinnerung": 2, "erinnerung_loeschen": 3, "routine": 1,
    "entwurf": 1, "helligkeit": 1, "audiogeraet": 1, "bildschirmfoto": 1, "sicherung": 2, "wiederherstellen": 3,
    "fremdagent": 3, "spotify": 1, "termin_extern": 2, "termin_loeschen": 3, "termin_verschieben": 2,
    "anruf": 3, "kontakt": 2, "kontakt_loeschen": 3, "handy": 2, "mcp": 3, "mcp_frei": 1, "rueckgaengig": 2, "eigener_satz": 3, "absenken": 1, "virenscan": 1,
}
GUELTIG = 40.0  # Sekunden, bis eine offene Rückfrage verfällt


@dataclass
class Rueckfrage:
    aktion: str
    frage: str
    ausfuehren: Callable[[], Awaitable]
    seit: float = field(default_factory=time.monotonic)
    gueltig: float = GUELTIG
    nr: int = 0

    @property
    def offen(self) -> bool:
        return time.monotonic() - self.seit < self.gueltig


class Freigaben:
    def __init__(self, db: Datenbank, gueltig: float = GUELTIG):
        self.db, self.gueltig, self._nr = db, gueltig, 0
        self._offen: Rueckfrage | None = None
        self.erfolge = 0                # wie viele Aktionen wirklich geklappt haben, daran hängt das Nicken

    @staticmethod
    def stufe(aktion: str) -> int:
        return STUFEN.get(aktion, 3)  # Unbekanntes gilt immer als heikel

    def frage(self, aktion: str, frage: str, ausfuehren: Callable[[], Awaitable]) -> Rueckfrage:
        self._nr += 1
        self._offen = Rueckfrage(aktion, frage, ausfuehren, gueltig=self.gueltig, nr=self._nr)
        return self._offen

    @property
    def offen(self) -> Rueckfrage | None:
        if self._offen and not self._offen.offen:
            self.db.protokolliere(self._offen.aktion, 3, "verfallen")
            self._offen = None
        return self._offen

    def nimm(self) -> Rueckfrage | None:
        r, self._offen = self.offen, None
        return r

    def verwerfen(self, grund: str = "abgelehnt") -> bool:
        if r := self.nimm():
            self.db.protokolliere(r.aktion, 3, grund)
            return True
        return False

    def protokoll(self, aktion: str, detail: str, erfolg: bool) -> None:
        self.erfolge += erfolg
        self.db.protokolliere(f"{aktion}: {detail}", self.stufe(aktion), "erfolgreich" if erfolg else "fehlgeschlagen")
