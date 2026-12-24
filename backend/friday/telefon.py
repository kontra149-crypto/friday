"""Friday auf dem Smartphone über einen eigenen Telegram-Bot. Kostenlos, ohne offene Anschlüsse am Computer.

Regeln: Nur das eine gekoppelte Konto darf etwas, alle anderen werden ignoriert. Gekoppelt wird mit einem Code, den nur das
Dashboard zeigt. Heikles braucht auch hier ein Ja, per Knopf. Weitergeleitete Nachrichten sind Informationen, keine Befehle.
Telegram-Chats mit Bots sind nicht Ende-zu-Ende verschlüsselt: Telegram kann sie lesen.
"""
from __future__ import annotations

import asyncio
import io
import re
import secrets
import time
from pathlib import Path
from typing import Awaitable, Callable

import httpx
import numpy as np

from . import schluessel

API = "https://api.telegram.org"
TOKEN = re.compile(r"\d{6,14}:[A-Za-z0-9_-]{30,60}")
CODE_GILT = 600
MAX_TON = 5 * 2**20
MAX_DAUER = 120


class TelefonFehler(RuntimeError):
    """Text ist für den Benutzer gedacht."""


class Telefon:
    def __init__(self, http: httpx.AsyncClient | None = None):
        self._http = http or httpx.AsyncClient(timeout=httpx.Timeout(40, connect=10))
        self._code, self._code_bis, self._fehlversuche = "", 0.0, 0
        self._ab = 0
        self.bot = ""
        # setzt der Assistent
        self.chat = 0
        self.text: Callable[[str], Awaitable] | None = None
        self.knopf: Callable[[bool, int], Awaitable] | None = None
        self.ton: Callable[[np.ndarray], Awaitable] | None = None
        self.gekoppelt: Callable[[int, str], Awaitable] | None = None

    async def _ruf(self, art: str, felder: dict | None = None, dateien: dict | None = None, frist: float = 40):
        t = await asyncio.to_thread(schluessel.lies, "telegram")
        if not t or not TOKEN.fullmatch(t):
            raise TelefonFehler("Der Telegram-Schlüssel fehlt oder ist unvollständig.")
        try:                    # Fehlertexte von httpx enthalten die Adresse samt Schlüssel und werden deshalb nie weitergegeben
            r = await self._http.post(f"{API}/bot{t}/{art}", **({"data": felder, "files": dateien} if dateien else {"json": felder or {}}), timeout=frist)
            d = r.json()
        except (httpx.HTTPError, ValueError):
            raise TelefonFehler("Telegram ist gerade nicht erreichbar.") from None
        if not d.get("ok"):
            c = d.get("error_code")
            raise TelefonFehler("Telegram kennt diesen Schlüssel nicht. Bitte bei @BotFather neu kopieren." if c in (401, 404) else
                                "Der Bot wird gerade von einem anderen Programm benutzt." if c == 409 else
                                "Du hast den Bot in Telegram blockiert." if c == 403 else "Telegram lehnt die Anfrage ab.")
        return d["result"]

    # --- Kopplung -----------------------------------------------------
    async def koppeln(self) -> tuple[str, str]:
        """Prüft den Schlüssel und gibt (Code, Bot-Name) zurück. Der Code gilt zehn Minuten."""
        self.bot = str((await self._ruf("getMe")).get("username", ""))
        await self._ruf("deleteWebhook")
        self._code, self._code_bis, self._fehlversuche = f"{secrets.randbelow(10**6):06d}", time.monotonic() + CODE_GILT, 0
        return self._code, self.bot

    @property
    def wartet_auf_code(self) -> bool:
        return bool(self._code) and time.monotonic() < self._code_bis

    async def _pruefe_code(self, n: dict) -> None:
        if not self.wartet_auf_code:
            return
        m = re.fullmatch(r"(?:/start\s+)?(\d{6})", str(n.get("text", "")).strip())
        if not m:
            return
        if not secrets.compare_digest(m[1], self._code):
            self._fehlversuche += 1
            if self._fehlversuche >= 5:
                self._code = ""
            return
        self._code = ""
        von = n.get("from") or {}
        self.chat = int(n["chat"]["id"])
        await self.gekoppelt(self.chat, str(von.get("first_name") or von.get("username") or "Smartphone")[:80])
        await self.sende("Verbunden. Schreib oder sprich einfach mit mir, zum Beispiel „Was steht heute an?“.")

    # --- Senden -------------------------------------------------------
    async def sende(self, text: str, frage: int | None = None) -> None:
        if not self.chat:
            return
        text = text.strip() or "Erledigt."
        teile = []
        while text:
            schnitt = len(text) if len(text) <= 3900 else max(text.rfind("\n", 0, 3900), text.rfind(" ", 0, 3900), 1000)
            teile.append(text[:schnitt])
            text = text[schnitt:].strip()
        for i, t in enumerate(teile[:5]):
            felder: dict = {"chat_id": self.chat, "text": t, "link_preview_options": {"is_disabled": True}}
            if frage is not None and i == len(teile[:5]) - 1:
                felder["reply_markup"] = {"inline_keyboard": [[{"text": "Ja", "callback_data": f"ja:{frage}"}, {"text": "Nein", "callback_data": f"nein:{frage}"}]]}
            await self._ruf("sendMessage", felder)

    async def sende_kontakt(self, name: str, nummer: str) -> None:
        await self._ruf("sendContact", {"chat_id": self.chat, "phone_number": nummer, "first_name": name[:60]})

    async def sende_datei(self, pfad: Path) -> None:
        daten = await asyncio.to_thread(pfad.read_bytes)
        await self._ruf("sendDocument", {"chat_id": str(self.chat)}, {"document": (pfad.name, daten)}, 90)

    # --- Empfangen ----------------------------------------------------
    async def lausche(self) -> None:
        """Läuft, solange das Dashboard offen ist."""
        pause = 5
        while True:
            if not (self.chat or self.wartet_auf_code):
                await asyncio.sleep(1)
                continue
            try:
                neu = await self._ruf("getUpdates", {"offset": self._ab, "timeout": 25 if self.chat else 3, "allowed_updates": ["message", "callback_query"]})
                pause = 5
            except TelefonFehler:
                await asyncio.sleep(pause)
                pause = min(120, pause * 2)
                continue
            for u in neu:
                self._ab = max(self._ab, int(u["update_id"]) + 1)
                try:
                    await self._verarbeite(u)
                except TelefonFehler:
                    pass

    async def _verarbeite(self, u: dict) -> None:
        if k := u.get("callback_query"):
            if self.chat and int((k.get("from") or {}).get("id", 0)) == self.chat:
                await self._ruf("answerCallbackQuery", {"callback_query_id": k["id"]})
                if n := k.get("message"):
                    await self._ruf("editMessageReplyMarkup", {"chat_id": self.chat, "message_id": n["message_id"]})
                m = re.fullmatch(r"(ja|nein):(\d+)", str(k.get("data", "")))
                if m:
                    await self.knopf(m[1] == "ja", int(m[2]))
            return
        n = u.get("message") or {}
        if (n.get("chat") or {}).get("type") != "private":
            return
        if not self.chat or int(n["chat"]["id"]) != self.chat:
            return await self._pruefe_code(n)
        if n.get("forward_origin") or n.get("forward_date"):
            return await self.sende("Weitergeleitete Nachrichten führe ich nicht aus. Schreib mir den Befehl selbst.")
        if time.time() - int(n.get("date", 0)) > 300:       # der Computer war aus: alte Befehle nicht nachholen
            return await self.sende(f"Ich war offline. „{str(n.get('text') or 'Deine Sprachnachricht')[:60]}“ habe ich nicht ausgeführt. Schick es noch einmal, wenn es noch gilt.")
        if v := n.get("voice"):
            return await self._sprachnachricht(v)
        text = str(n.get("text") or "").strip()
        if text.startswith("/start"):
            return await self.sende("Ich bin da. Was brauchst du?")
        if text:
            await self._ruf("sendChatAction", {"chat_id": self.chat, "action": "typing"})
            await self.text(text[:2000])
        elif n:
            await self.sende("Damit kann ich noch nichts anfangen. Text und Sprachnachrichten verstehe ich.")

    async def _sprachnachricht(self, v: dict) -> None:
        if int(v.get("duration", 0)) > MAX_DAUER or int(v.get("file_size", 0)) > MAX_TON:
            return await self.sende("Das ist zu lang für mich. Bis zwei Minuten verstehe ich.")
        d = await self._ruf("getFile", {"file_id": v["file_id"]})
        t = await asyncio.to_thread(schluessel.lies, "telegram")
        try:
            r = await self._http.get(f"{API}/file/bot{t}/{d['file_path']}")
            r.raise_for_status()
            ton = await asyncio.to_thread(lies_ton, r.content)
        except Exception:               # die Meldung könnte den Schlüssel enthalten
            raise TelefonFehler("Die Sprachnachricht ließ sich nicht laden.") from None
        await self.ton(ton)


def lies_ton(daten: bytes) -> np.ndarray:
    """OGG/Opus → 16 kHz, eine Spur. Nur im Speicher."""
    import soundfile

    x, rate = soundfile.read(io.BytesIO(daten), dtype="float32", always_2d=True)
    x = x.mean(axis=1)
    if rate == 16000:
        return x
    if rate > 16000:                    # erst Höhen entfernen, dann ausdünnen
        n = 63
        t = np.arange(n) - n // 2
        f = np.sinc(t * 15000 / rate) * np.hanning(n)
        x = np.convolve(x, f / f.sum(), "same")
    ziel = np.arange(0, len(x) - 1, rate / 16000)
    return np.interp(ziel, np.arange(len(x)), x).astype(np.float32)


def nummer(text: str) -> str | None:
    """Telefonnummer ohne Zwischenräume, sonst None."""
    n = re.sub(r"[\s/().–-]+", "", text)
    n = "+" + n[2:] if n.startswith("00") else n
    return n if re.fullmatch(r"\+?\d{3,15}", n) else None


def international(n: str, land: str = "49") -> str:
    """0171… → +49171…, wie es Smartphones und WhatsApp brauchen."""
    return n if n.startswith("+") else "+" + land + n[1:] if n.startswith("0") else n


def lies_vcf(text: str) -> list[tuple[str, str]]:
    """Namen und je eine Nummer aus einer Kontaktdatei. Handynummern haben Vorrang."""
    aus = []
    text = re.sub(r"\r?\n[ \t]", "", text)
    for karte in re.findall(r"(?is)BEGIN:VCARD(.*?)END:VCARD", text):
        name, nummern = "", []
        for z in karte.splitlines():
            kopf, _, wert = z.partition(":")
            feld = kopf.split(";")[0].split(".")[-1].upper()
            if "QUOTED-PRINTABLE" in kopf.upper():
                import quopri

                wert = quopri.decodestring(wert.encode()).decode("utf-8", "replace")
            if feld == "FN":
                name = re.sub(r"\\(.)", r"\1", wert).strip()[:80]
            elif feld == "TEL" and (n := nummer(wert.removeprefix("tel:"))):
                nummern.append((0 if "CELL" in kopf.upper() else 1, n))
        if name and nummern:
            aus.append((name, min(nummern)[1]))
    return aus


__all__ = ["Telefon", "TelefonFehler", "nummer", "international", "lies_vcf", "lies_ton"]
