"""Pfade und Einstellungen. Einstellungen liegen in SQLite, Schlüssel nie hier."""
from __future__ import annotations

import os
import sys
from pathlib import Path

from pydantic import BaseModel, Field, field_validator, model_validator

BACKEND = Path(__file__).resolve().parent.parent


def datenordner() -> Path:
    if eigener := os.environ.get("FRIDAY_DATA"):
        ordner = Path(eigener)
    elif sys.platform == "win32":
        ordner = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "FRIDAY"
    elif sys.platform == "darwin":
        ordner = Path.home() / "Library" / "Application Support" / "FRIDAY"
    else:
        ordner = Path.home() / ".local" / "share" / "friday"
    ordner.mkdir(parents=True, exist_ok=True)
    return ordner


def dokumente() -> Path:
    """Sichtbarer Ordner für Berichte und Sicherungen."""
    if eigener := os.environ.get("FRIDAY_DATA"):
        return Path(eigener) / "Dokumente"
    basis = Path(os.environ.get("OneDrive", "")) / "Dokumente"
    return (basis if os.environ.get("OneDrive") and basis.is_dir() else Path.home() / "Documents") / "FRIDAY"


def modellordner() -> Path:
    return Path(os.environ.get("FRIDAY_MODELLE") or datenordner() / "modelle")


class McpServer(BaseModel):
    """Ein eingetragener MCP-Server: entweder ein Programm (befehl, args) oder eine Adresse (url)."""

    model_config = {"extra": "forbid"}

    name: str = Field(pattern=r"^[a-z0-9_-]{1,24}$")
    befehl: str = Field("", max_length=300)
    args: list[str] = Field([], max_length=30)
    url: str = Field("", max_length=400, pattern=r"^(https://\S+|http://(127\.0\.0\.1|localhost)(:\d+)?(/\S*)?)?$")
    an: bool = True
    frei: list[str] = Field([], max_length=60)      # Werkzeuge ohne Rückfrage

    @model_validator(mode="after")
    def _eins(self):
        if bool(self.befehl.strip()) == bool(self.url):
            raise ValueError("Befehl oder Adresse eintragen.")
        return self


class Einstellungen(BaseModel):
    """Alle änderbaren Einstellungen mit Grenzen. Unbekannte Felder werden abgelehnt."""

    model_config = {"extra": "forbid", "validate_assignment": True}

    anrede: str = Field("Boss", max_length=30)
    begruessung: bool = True

    stimme: str = Field("lokal", pattern="^(lokal|windows|elevenlabs|aus)$")
    sprecherin: int = Field(0, ge=0, le=4)
    tempo: float = Field(1.03, ge=0.7, le=1.4)
    lautstaerke: float = Field(1.0, ge=0, le=1)

    absenken_vorher: int = Field(1, ge=0, le=3)   # Windows-Wert, bevor Friday ihn auf Wunsch geändert hat

    wake_woerter: list[str] = ["hey friday", "hallo friday", "hey freitag", "hallo freitag", "hey lina", "hallo lina", "friday"]
    folgefenster: int = Field(8, ge=0, le=30)
    empfindlichkeit: float = Field(0.5, ge=0.2, le=0.9)

    ki_modus: str = Field("hybrid", pattern="^(offline|hybrid|cloud)$")
    claude_modell: str = Field("claude-haiku-5-5", pattern="^claude-(haiku-5-5|sonnet-5-6|opus-5-6)$")
    ki_anbieter: str = Field("claude", pattern="^(claude|gpt|gemini)$")
    gpt_modell: str = Field("gpt-6-luna", pattern="^gpt-(6-luna|6.1-terra|6.2-sol)$")
    gemini_modell: str = Field("gemini-3.5-flash-lite", pattern="^gemini-(3.5-flash-lite|3.8-flash|4-hydrogen)$")
    budget_usd: float = Field(5.0, ge=0, le=500)
    auftrag_usd: float = Field(0.5, ge=0.02, le=20)
    gpt_schnell: bool = False                    # OpenAI-Schnellmodus: doppelter Preis, nur auf Wunsch
    klug: bool = True                            # schwere Fragen gehen an ein stärkeres Modell desselben Anbieters
    gespraeche_tage: int = Field(90, ge=0, le=365)      # so lange bleiben Gespräche gespeichert, 0 = gar nicht
    bildschirm: bool = True                      # auf Nachfrage ein Bild vom Bildschirm an die Cloud-KI geben
    gewohnheiten: bool = True                    # Programmstarts beobachten und Routinen vorschlagen, nur auf diesem Computer
    ollama: bool = True
    ollama_modell: str = Field("", max_length=80)

    medien_anzeige: bool = True
    spotify_client: str = Field("", pattern="^([0-9a-f]{32})?$")
    agent_ordner: str = Field("", max_length=400)
    agent_schreiben: bool = False

    wissen_ordner: str = Field("", max_length=400)
    mail_server: str = Field("", max_length=120, pattern=r"^[A-Za-z0-9.-]*$")
    mail_name: str = Field("", max_length=120)
    feeds: list[str] = ["https://www.tagesschau.de/index~rss2.xml"]

    ruhe_bei_vollbild: bool = True
    hinweis_speicher: bool = True
    hinweis_pause: int = Field(0, ge=0, le=240)
    kalender_vorlauf: int = Field(10, ge=0, le=120)
    warnung_ab: str = Field("moderate", pattern="^(minor|moderate|severe|aus)$")     # Stufen des Deutschen Wetterdienstes
    hinweis_download: bool = True

    kalender_ziel: str = Field("friday", pattern="^(friday|google_link|outlook_link|google|outlook)$")
    outlook_client: str = Field("", pattern="^([0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})?$")

    telefon_chat: int = 0                       # gekoppeltes Telegram-Konto, 0 = keines
    telefon_name: str = Field("", max_length=80)
    telefon_hinweise: str = Field("abwesend", pattern="^(immer|abwesend|aus)$")

    mcp_server: list[McpServer] = Field([], max_length=12)

    @field_validator("feeds")
    @classmethod
    def _feeds(cls, werte: list[str]) -> list[str]:
        return [w.strip() for w in werte if w.strip().startswith("https://")][:6]

    @field_validator("wake_woerter")
    @classmethod
    def _woerter(cls, werte: list[str]) -> list[str]:
        sauber = [" ".join(w.lower().split()) for w in werte if len(w.strip()) >= 3]
        if not sauber:
            raise ValueError("Mindestens ein Aktivierungswort mit drei Zeichen ist nötig.")
        return sauber[:12]
