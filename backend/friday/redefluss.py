"""Antworten schon sprechen, während sie noch entstehen: gibt fertige Sätze frei, sobald sie sicher sind."""
from __future__ import annotations

import asyncio
import re
from typing import Awaitable, Callable

from .sprache_de import gesprochen, ohne_belege, saetze

ERSTER = 25          # so viele Zeichen braucht der Anfang, sonst klingt „Klar!“ abgehackt
PAKET = 160          # danach größere Stücke: Zusammenhängender Text klingt natürlicher
# „Discord ist geöffnet“ darf erst gesagt werden, wenn es stimmt. Folgt ein Werkzeug, wird der Satz verworfen.
BEHAUPTET = re.compile(r"\b(?:ist|sind|habe?|wurden?|läuft|steht)\b.*\b(?:ge(?:öffnet|schlossen|startet|stellt|speichert|löscht|merkt|sendet|schickt|setzt|macht)|einge(?:tragen|stellt|schaltet)|"
                       r"ausge(?:führt|schaltet)|erledigt|notiert|hinzugefügt|verschoben|erstellt|fertig|offen|aktiviert)\b|\b(?:erledigt|gemacht|fertig)\b[.!]", re.I)


def _kern(t: str) -> str:
    return re.sub(r"[\W_]+", " ", t.lower()).strip()


class Redefluss:
    """`gib(anzeige, saetze)` bekommt den ganzen bisherigen Text und die neu freigegebenen Sätze, immer der Reihe nach."""

    def __init__(self, gib: Callable[[str, list[str]], Awaitable[None]]):
        self._gib = gib
        self._fertig: list[str] = []       # gesprochener Text früherer Runden, etwa „Moment, ich schaue nach.“
        self._jetzt, self._n = "", 0       # Text der laufenden Runde, davon freigegebene Sätze
        self._offen: list[str] = []        # freigegeben, noch nicht losgeschickt
        self._gesagt: set[str] = set()     # was in dieser Antwort schon dran war: Nichts wird zweimal vorgelesen
        self._neu = asyncio.Event()
        self._ende = False
        self.begonnen = False
        self._bote = asyncio.create_task(self._trage())

    # --- Eingang: von der KI, Stück für Stück -------------------------
    def melde(self, art: str, text: str) -> None:
        if art in ("runde", "neu"):
            self._abschluss()
        elif art == "text":
            self._jetzt += text
            self._frei(False)

    def _saetze(self) -> list[str]:
        return saetze(gesprochen(ohne_belege(self._jetzt) or self._jetzt))

    def _frei(self, alles: bool, sicher: bool = False) -> None:
        s = self._saetze()
        bis = len(s) if alles else len(s) - 1
        while self._n < bis:
            if not sicher and BEHAUPTET.search(s[self._n]):
                break                      # erst am Ende der Antwort
            kern = _kern(s[self._n])
            if len(kern.split()) < 3 or kern not in self._gesagt:      # „Ja.“ darf öfter kommen
                self._offen.append(s[self._n])
            self._gesagt.add(kern)
            self._n += 1
        if self._offen and (self.begonnen or alles or sum(map(len, self._offen)) >= ERSTER):
            self.begonnen = True
            self._neu.set()

    def _abschluss(self) -> None:
        """Eine Runde endet mit einem Werkzeug: Was schon freigegeben ist, bleibt, der Rest zählt nicht."""
        if self._n:
            self._fertig.append(" ".join(self._saetze()[:self._n]))
            if self._offen:
                self.begonnen = True
                self._neu.set()
        self._jetzt, self._n = "", 0

    def anzeige(self) -> str:
        jetzt = (ohne_belege(self._jetzt) or self._jetzt).strip()
        return "\n".join(x for x in [*(f for f in self._fertig if _kern(f) not in _kern(jetzt)), jetzt] if x)

    # --- Ausgang ------------------------------------------------------
    async def _trage(self) -> None:
        erstes = True
        while True:
            await self._neu.wait()
            self._neu.clear()
            while self._offen and (erstes or self._ende or sum(map(len, self._offen)) >= PAKET):
                stueck, self._offen = self._offen, []
                erstes = False
                await self._gib(self.anzeige(), stueck)
            if self._ende and not self._offen:
                return

    def text(self, antwort: str) -> str:
        """Der ganze Text, wenn die Antwort fertig ist. Ohne Strom kommt er hier zum ersten Mal an."""
        if antwort.strip() != self._jetzt.strip() and antwort.strip() not in self._fertig:
            self._jetzt, self._n = antwort, self._n if antwort.startswith(self._jetzt.strip()) else 0
        return self.anzeige()

    async def schluss(self) -> None:
        """Gibt den Rest frei und wartet, bis alles losgeschickt ist."""
        self._frei(True, True)
        self._ende = True
        self._neu.set()
        await self._bote

    def abbruch(self) -> None:
        self._bote.cancel()
