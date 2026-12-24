"""API-Schlüssel liegen im Windows-Anmeldeinformationsmanager, nie in Dateien oder Protokollen.

Ausnahme ElevenLabs: Dieser Schlüssel gehört dem Electron-Teil (voice.cjs) und kommt hier nie an.
"""
from __future__ import annotations

import re

import keyring
from keyring.errors import KeyringError

DIENST = "F.R.I.D.A.Y."
ERLAUBT = {"anthropic", "openai", "google", "spotify", "mail", "kalender", "telegram", "google_kalender", "outlook"}
MCP = re.compile(r"mcp:[a-z0-9_-]{1,24}")      # Zugangsdaten eines MCP-Servers
STUECK = 1000                                   # Windows speichert je Eintrag höchstens 2560 Byte


def _lies(name: str) -> str | None:
    return keyring.get_password(DIENST, name)


def lies(name: str) -> str | None:
    try:
        teile, n = [_lies(name)], 1
        while teile[-1] and len(teile[-1]) == STUECK and (mehr := _lies(f"{name}#{n}")):
            teile.append(mehr)
            n += 1
        return "".join(teile) if teile[0] else None
    except KeyringError:
        return None


def liste(name: str) -> list[str]:
    return [z.strip() for z in (lies(name) or "").splitlines() if z.strip()]


def setze(name: str, wert: str) -> bool:
    """Leerer Wert löscht den Schlüssel."""
    if name not in ERLAUBT and not MCP.fullmatch(name):
        raise ValueError("Unbekannter Dienst.")
    try:
        teile = [wert.strip()[i:i + STUECK] for i in range(0, len(wert.strip()), STUECK)]
        for i, t in enumerate(teile):
            keyring.set_password(DIENST, f"{name}#{i}" if i else name, t)
        i = len(teile)                          # Reste eines längeren alten Werts entfernen
        while _lies(rest := f"{name}#{i}" if i else name):
            keyring.delete_password(DIENST, rest)
            i += 1
        return True
    except KeyringError:
        return False
