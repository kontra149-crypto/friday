"""Kosten der Cloud-KI: Preistabelle, Buchung vor jeder Anfrage, hartes Monatslimit.

Preise in US-Dollar je Million Token, Stand 24.12.2026:
https://platform.claude.com/docs/en/about-claude/pricing · https://developers.openai.com/api/docs/pricing
https://ai.google.dev/gemini-api/docs/pricing
Ein Modell ohne Preis wird nie benutzt, weil sich das Limit sonst nicht einhalten ließe.
"""
from __future__ import annotations

from datetime import datetime, timedelta

from .datenbank import Datenbank

PREISE = {  # Modell: (Eingabe, Ausgabe, Eingabe und Ausgabe bei langen Anfragen, siehe LANG)
    "claude-haiku-5-5": (0.10, 0.50, 0.50, 2.50),
    "claude-sonnet-5-6": (2.0, 10.0, 2.0, 10.0),
    "claude-opus-5-6": (4.0, 20.0, 4.0, 20.0),
    "gpt-6-luna": (0.10, 0.50, 0.20, 0.75),
    "gpt-6.1-terra": (1.0, 5.0, 2.0, 7.5),
    "gpt-6.2-sol": (2.0, 10.0, 4.0, 15.0),
    "gemini-3.5-flash-lite": (0.30, 2.50, 0.30, 2.50),
    "gemini-3.8-flash": (1.50, 7.50, 1.50, 7.50),      # bis Ende 2026 die Hälfte, gerechnet wird mit dem höheren Preis
    "gemini-4-hydrogen": (1.50, 7.50, 1.50, 7.50),
}
LANG = {"claude": 100_000, "gpt": 272_000, "gemini": 10**9}
SCHNELL = 2                                       # OpenAI „Fast mode“: doppelter Preis je Token, openai.com/api-priority-processing
WEBSUCHE = {"claude": 0.01, "gpt": 0.01, "gemini": 0.014}  # je Suche; Googles Freikontingent wird nicht abgezogen


class LimitErreicht(RuntimeError):
    pass


def preis(modell: str, ein: int, aus: int, suchen: int = 0, faktor: float = 1) -> float:
    e, a, e_lang, a_lang = PREISE[modell]
    art = modell.split("-")[0]
    if ein > LANG[art]:
        e, a = e_lang, a_lang
    return faktor * (ein * e + aus * a) / 1_000_000 + suchen * WEBSUCHE[art]


class Kosten:
    def __init__(self, db: Datenbank):
        self.db = db
        db._tu("CREATE TABLE IF NOT EXISTS kosten (id INTEGER PRIMARY KEY, zeit TEXT, modell TEXT, ein INTEGER,"
               " aus INTEGER, suchen INTEGER, usd REAL, zweck TEXT)")

    def summe(self, praefix: str) -> float:
        return self.db._alle("SELECT COALESCE(SUM(usd),0) FROM kosten WHERE zeit LIKE ?", praefix + "%")[0][0]

    def monat(self) -> float:
        return self.summe(datetime.now().strftime("%Y-%m"))

    def reserviere(self, modell: str, ein: int, aus_max: int, suchen_max: int, limit: float, zweck: str, faktor: float = 1) -> int:
        """Bucht den schlimmsten Fall. Danach wird mit `buche` auf den echten Wert korrigiert."""
        if modell not in PREISE:
            raise LimitErreicht("Für dieses Modell kenne ich keinen Preis.")
        # Suchergebnisse zählen als Eingabe: je Suche großzügig 15.000 Token
        schlimm = preis(modell, ein + suchen_max * 15_000, aus_max, suchen_max, faktor)
        with self.db._lock:
            if self.monat() + schlimm > limit:
                raise LimitErreicht("Dein Monatslimit für die Cloud-KI ist erreicht.")
            return self.db._tu("INSERT INTO kosten(zeit, modell, ein, aus, suchen, usd, zweck) VALUES (?,?,?,?,?,?,?)",
                               datetime.now().isoformat(timespec="seconds"), modell, 0, 0, 0, schlimm, zweck[:60]).lastrowid

    def buche(self, nr: int, modell: str, ein: int, aus: int, suchen: int, faktor: float = 1) -> float:
        usd = preis(modell, ein, aus, suchen, faktor)
        self.db._tu("UPDATE kosten SET ein=?, aus=?, suchen=?, usd=? WHERE id=?", ein, aus, suchen, usd, nr)
        return usd

    def verwerfe(self, nr: int) -> None:
        """Nur wenn der Dienst die Anfrage sicher abgelehnt hat."""
        self.db._tu("DELETE FROM kosten WHERE id=?", nr)

    def uebersicht(self) -> dict:
        jetzt = datetime.now()
        m = self.db._alle("SELECT COUNT(*), COALESCE(SUM(ein),0), COALESCE(SUM(aus),0), COALESCE(SUM(suchen),0) FROM kosten"
                          " WHERE zeit LIKE ?", jetzt.strftime("%Y-%m") + "%")[0]
        return {"heute": round(self.summe(jetzt.strftime("%Y-%m-%d")), 4), "monat": round(self.monat(), 4),
                "anfragen": m[0], "ein": m[1], "aus": m[2], "suchen": m[3], "verlauf": self.verlauf()}

    def verlauf(self, tage: int = 14) -> list[float]:
        """Gebuchte Kosten je Tag, der letzte Wert ist heute."""
        heute = datetime.now().date()
        liste = [(heute - timedelta(days=i)).isoformat() for i in range(tage - 1, -1, -1)]
        da = dict(self.db._alle("SELECT substr(zeit,1,10), SUM(usd) FROM kosten WHERE zeit >= ? GROUP BY 1", liste[0]))
        return [round(da.get(t) or 0.0, 4) for t in liste]
