"""Steuert Codex, Claude Code und GitHub Copilot, die der Benutzer selbst installiert und angemeldet hat.

Regeln: nur nach „Ja“, nur im gewählten Ordner, standardmäßig nur lesend. Der Auftrag geht über die Standardeingabe,
nie in eine Befehlszeile. Vor schreibenden Aufträgen entsteht eine Sicherung. Abbruch beendet den ganzen Prozessbaum.
"""
from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
import sys
import threading
import time
import zipfile
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Callable

import psutil

AUSLASSEN = {"node_modules", ".git", "build", "dist", ".dart_tool", ".venv", "venv", "__pycache__", ".gradle", ".idea", "target"}
MAX_SICHERUNG = 300 * 2**20
DAUER = 30 * 60


@dataclass(frozen=True)
class Agent:
    name: str
    programm: str
    lesen: tuple[str, ...]
    schreiben: tuple[str, ...]
    hilfe: str


AGENTEN = {
    "codex": Agent("Codex", "codex", ("exec", "--json", "--skip-git-repo-check", "--sandbox", "read-only", "-"),
                   ("exec", "--json", "--skip-git-repo-check", "--sandbox", "workspace-write", "-"),
                   "npm install -g @openai/codex, danach einmal codex starten und anmelden"),
    "claude": Agent("Claude Code", "claude", ("-p", "--output-format", "stream-json", "--verbose", "--permission-mode", "dontAsk", "--allowedTools", "Read,Grep,Glob"),
                    ("-p", "--output-format", "stream-json", "--verbose", "--permission-mode", "acceptEdits"),
                    "npm install -g @anthropic-ai/claude-code, danach einmal claude starten und anmelden"),
    # Befehle in der Eingabeaufforderung sind für Copilot immer gesperrt, auch wenn er Dateien ändern darf
    "copilot": Agent("Copilot", "copilot", ("--output-format=json", "--no-ask-user", "--disable-builtin-mcps", "--allow-tool=read", "--deny-tool=write", "--deny-tool=shell", "--deny-tool=url"),
                     ("--output-format=json", "--no-ask-user", "--disable-builtin-mcps", "--allow-tool=read", "--allow-tool=write", "--deny-tool=shell", "--deny-tool=url"),
                     "npm install -g @github/copilot, danach einmal copilot starten und mit /login anmelden"),
}


class AgentFehler(RuntimeError):
    """Text ist für den Benutzer gedacht."""


@dataclass
class Bericht:
    text: str
    geaendert: list[str] = field(default_factory=list)
    sicherung: Path | None = None


def finde(kennung: str) -> str | None:
    p = AGENTEN[kennung].programm
    mehr = os.pathsep.join([os.path.join(os.environ.get("APPDATA", ""), "npm"), str(Path.home() / ".local" / "bin")])
    return shutil.which(p) or shutil.which(p, path=mehr)


def pruefe_ordner(pfad: str) -> Path:
    if not pfad:
        raise AgentFehler("Wähle zuerst im Zahnrad unter Konten und Geräte einen Projektordner.")
    p = Path(pfad).resolve()
    if not p.is_dir():
        raise AgentFehler("Den Projektordner gibt es nicht mehr.")
    heim = Path.home().resolve()
    if p == Path(p.anchor) or p == heim or p in heim.parents or any(str(p).lower().startswith(str(Path(w).resolve()).lower())
                                                                    for w in (os.environ.get("SystemRoot"), os.environ.get("ProgramFiles")) if w):
        raise AgentFehler("Dieser Ordner ist zu weit gefasst. Bitte einen einzelnen Projektordner wählen.")
    return p


def _dateien(ordner: Path):
    for wurzel, unter, namen in os.walk(ordner):
        unter[:] = [u for u in unter if u not in AUSLASSEN and not os.path.islink(os.path.join(wurzel, u))]
        for n in namen:
            p = Path(wurzel) / n
            if not p.is_symlink():
                yield p


def stand(ordner: Path) -> dict[str, tuple[int, int]]:
    aus = {}
    for p in _dateien(ordner):
        try:
            s = p.stat()
            aus[p.relative_to(ordner).as_posix()] = (s.st_size, s.st_mtime_ns)
        except OSError:
            continue
    return aus


def sichere_ordner(ordner: Path, ziel: Path) -> Path:
    if sum(g for g, _ in stand(ordner).values()) > MAX_SICHERUNG:
        raise AgentFehler("Der Ordner ist für eine automatische Sicherung zu groß. Schreibende Aufträge sind dort gesperrt.")
    ziel.mkdir(parents=True, exist_ok=True)
    datei = ziel / f"{datetime.now():%Y-%m-%d %H%M%S} {ordner.name}.zip"
    with zipfile.ZipFile(datei, "w", zipfile.ZIP_DEFLATED) as z:
        for p in _dateien(ordner):
            z.write(p, Path(ordner.name) / p.relative_to(ordner))
    return datei


def lies_ereignis(d: dict) -> tuple[str | None, str | None, str | None]:
    """Eine JSON-Zeile → (Fortschritt, Endtext, Fehler)."""
    art = d.get("type")
    if art == "item.completed" or art == "item.started":       # Codex
        i = d.get("item") or {}
        if i.get("type") == "agent_message" and art == "item.completed":
            return None, str(i.get("text", "")), None
        if i.get("type") == "command_execution" and art == "item.started":
            return f"Befehl: {str(i.get('command', ''))[:160]}", None, None
        if i.get("type") == "file_change":
            return "Ändert " + ", ".join(str(c.get("path", "")).replace("\\", "/").rsplit("/", 1)[-1] for c in i.get("changes") or [])[:160], None, None
    if art in ("turn.failed", "error"):
        return None, None, str((d.get("error") or {}).get("message") or d.get("message") or "Unbekannter Fehler")[:300]
    w = d.get("data") if isinstance(d.get("data"), dict) else {}
    if art == "assistant.message":                              # Copilot
        return None, str(w.get("content") or "") or None, None
    if art == "tool.execution_start":
        e = w.get("arguments") if isinstance(w.get("arguments"), dict) else {}
        ziel = str(e.get("path") or e.get("pattern") or e.get("query") or "").replace("\\", "/").rsplit("/", 1)[-1]
        return f"{ {'view': 'Liest', 'edit': 'Ändert', 'create': 'Schreibt', 'apply_patch': 'Ändert', 'grep': 'Sucht', 'rg': 'Sucht', 'glob': 'Sucht'}.get(w.get('toolName'), w.get('toolName') or 'Arbeitet') } {ziel[:140]}".strip(), None, None
    if art == "session.error":
        return None, None, str(w.get("message") or "Unbekannter Fehler")[:300]
    if art == "assistant":                                      # Claude Code
        for b in (d.get("message") or {}).get("content") or []:
            if b.get("type") == "tool_use":
                e = b.get("input") or {}
                ziel = str(e.get("file_path") or e.get("pattern") or e.get("command") or "").replace("\\", "/").rsplit("/", 1)[-1]
                return f"{ {'Read': 'Liest', 'Edit': 'Ändert', 'Write': 'Schreibt', 'Grep': 'Sucht', 'Glob': 'Sucht'}.get(b.get('name'), b.get('name')) } {ziel[:140]}", None, None
    if art == "result":
        return (None, None, str(d.get("result") or d.get("subtype"))[:300]) if d.get("is_error") else (None, str(d.get("result") or ""), None)
    return None, None, None


class Fremdagenten:
    def __init__(self, sicherungen: Path):
        self.sicherungen = sicherungen
        self._proc: subprocess.Popen | None = None
        self.aktiv = False
        self._halt = False

    def abbrechen(self) -> bool:
        if not self.aktiv:
            return False
        self._halt = True
        self._toete()
        return True

    def _toete(self) -> None:
        if self._proc and self._proc.poll() is None:
            try:
                p = psutil.Process(self._proc.pid)
                for k in [*p.children(recursive=True), p]:
                    try:
                        k.kill()
                    except psutil.Error:
                        pass
            except psutil.Error:
                pass

    async def lauf(self, kennung: str, auftrag: str, ordner: Path, schreiben: bool, fortschritt: Callable[[str], None]) -> Bericht:
        if self.aktiv:
            raise AgentFehler("Es läuft schon ein Auftrag. Sag „Agent abbrechen“, wenn er enden soll.")
        a, exe = AGENTEN[kennung], finde(kennung)
        if not exe:
            raise AgentFehler(f"{a.name} ist nicht installiert. So geht es: {a.hilfe}.")
        self.aktiv, self._halt = True, False
        schleife = asyncio.get_running_loop()
        try:
            return await asyncio.to_thread(self._lauf, a, exe, auftrag, ordner, schreiben, lambda t: schleife.call_soon_threadsafe(fortschritt, t))
        except asyncio.CancelledError:
            self.abbrechen()
            raise
        finally:
            self.aktiv = False

    def _lauf(self, a: Agent, exe: str, auftrag: str, ordner: Path, schreiben: bool, melde) -> Bericht:
        sicherung = None
        if schreiben:
            melde("Sichert den Projektordner")
            sicherung = sichere_ordner(ordner, self.sicherungen)
        vorher = stand(ordner) if schreiben else {}
        if self._halt:
            raise AgentFehler("Der Auftrag ist abgebrochen.")
        umgebung = {k: v for k, v in os.environ.items() if not k.startswith("FRIDAY_")}
        self._proc = p = subprocess.Popen([exe, *(a.schreiben if schreiben else a.lesen)], cwd=ordner, env=umgebung, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                          stderr=subprocess.PIPE, creationflags=0x08000000 if sys.platform == "win32" else 0)
        fehlertext: list[bytes] = []
        leser = threading.Thread(target=lambda: fehlertext.append(p.stderr.read()[-4000:]), daemon=True)
        leser.start()
        uhr = threading.Timer(DAUER, self._toete)
        uhr.daemon = True
        uhr.start()
        start, text, fehler = time.monotonic(), "", None
        try:
            try:
                p.stdin.write(auftrag.encode("utf-8"))
                p.stdin.close()
            except OSError:
                pass
            for zeile in p.stdout:
                try:
                    d = json.loads(zeile)
                except ValueError:
                    continue
                if isinstance(d, dict):
                    schritt, ende, f = lies_ereignis(d)
                    text, fehler = ende or text, f or fehler
                    if schritt:
                        melde(schritt)
            code = p.wait(20)
        except subprocess.TimeoutExpired:
            self._toete()
            code = -1
        finally:
            uhr.cancel()
            leser.join(2)
            self._proc = None
        if self._halt:
            raise AgentFehler("Der Auftrag ist abgebrochen." + (" Einzelne Dateien können schon geändert sein, die Sicherung liegt in deinen Dokumenten." if schreiben else ""))
        if time.monotonic() - start > DAUER:
            raise AgentFehler(f"{a.name} hat das Zeitlimit von 30 Minuten erreicht.")
        if not text or code and fehler:
            rest = (fehlertext[0] if fehlertext else b"").decode("utf-8", "replace").strip().splitlines()
            raise AgentFehler(f"{a.name} meldet einen Fehler: {fehler or (rest[-1][:250] if rest else 'keine Antwort')}")
        nachher = stand(ordner) if schreiben else {}
        return Bericht(text, sorted(k for k in {*vorher, *nachher} if vorher.get(k) != nachher.get(k)), sicherung)
