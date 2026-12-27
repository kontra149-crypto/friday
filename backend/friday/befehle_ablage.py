"""Laufwerke, Ordner und Dateien öffnen und nach vorn holen. Gesucht wird auf allen Laufwerken, siehe dateien.py."""
from __future__ import annotations

import asyncio
import re
import threading
import time
from pathlib import Path, PureWindowsPath

from .befehle import Antwort, Befehle, befehl
from .dateien import STARTBAR, Teil, Treffer, Wunsch, bewerte, suche, verstehe
from .programme import aehnlich, norm
from .sprache_de import aufzaehlung

NAH = 300.0         # Sekunden: So lange gilt „der Ordner darin“ für das zuletzt Geöffnete
GEDULD = 14.0       # danach sucht Friday im Hintergrund weiter und meldet sich
LANGE = 240.0


def ort(p: Path) -> str:
    """„auf Laufwerk D“, für die Stimme"""
    b = PureWindowsPath(p).drive[:1]
    return f"auf Laufwerk {b.upper()}" if b else f"in {p.parent.name or '/'}"


class AblageBefehle(Befehle):
    def __init__(self, *a, **k):
        super().__init__(*a, **k)
        self.geduld = GEDULD
        self._zuletzt: tuple[float, Path] | None = None         # zuletzt geöffneter Ordner
        self._weitere: tuple[float, list[Treffer], bool] = (0, [], False)
        self._suche: asyncio.Task | None = None

    @befehl(r"(?=.*(?:laufwerk|platte\b|partition|\bssd\b|\bhdd\b|datenträger|ordner\b|verzeichnis\b|\bdatei\b|\bdokument\b|\busb|stick\b|speicherkarte|(?<!\w)[a-z]\s?:|\b(?:auf|in|von) [a-z]\b)).{4,300}", vorrang=True)
    async def ablage(self, m):
        w = verstehe(m[0])
        return await self._ablage(w) if w else None

    @befehl(r"(?:nein )?(?:öffne?|zeig(?:e)?|nimm|nicht der|ich meine?) ?(?:mir )?(?:lieber )?(?:den|die|das) (?:nächste[nrs]?|andere[nrs]?)(?: (?:ordner|datei|treffer))?", r"nein (?:den|die|das) (?:nächste[nrs]?|andere[nrs]?)(?: (?:ordner|datei))?", vorrang=True)
    async def naechster_treffer(self, m):
        seit, rest, zeigen = self._weitere
        if not rest or time.monotonic() - seit > NAH:
            return None
        return await self._oeffne_treffer(rest, zeigen)

    # --- Ablauf -------------------------------------------------------
    async def _ablage(self, w: Wunsch) -> Antwort:
        alle = await asyncio.to_thread(self.system.laufwerke)
        if w.pfad:
            return await self._pfad(w)
        start = [Path(x.wurzel) for x in alle if x.art in ("fest", "wechsel")]
        if w.laufwerk or w.name_laufwerk:
            passt = [x for x in alle if x.buchstabe == w.laufwerk] if w.laufwerk else self._benannt(alle, w.name_laufwerk)
            if not passt:
                da = aufzaehlung([x.buchstabe for x in alle])
                was = f"Laufwerk {w.laufwerk}" if w.laufwerk else "Einen USB-Stick" if w.name_laufwerk == "usb" else f"Ein Laufwerk namens {w.name_laufwerk}"
                return Antwort(f"{was} finde ich nicht." + (f" Vorhanden {'ist' if len(alle) == 1 else 'sind'} {da}." if da else ""), "fehler")
            start = [Path(passt[0].wurzel)]
            if not w.teile:
                return await self._oeffne(start[0], f"Laufwerk {passt[0].buchstabe} ist offen.", passt[0].buchstabe)
        elif not start:
            return Antwort("Ich kann hier keine Laufwerke lesen.", "fehler")
        fest = bool(w.laufwerk or w.name_laufwerk)
        treffer, laeuft = await self._finde(start, w.teile, fest)
        if treffer:
            return await self._oeffne_treffer(treffer, w.zeigen, w.teile[-1].name)
        was = f"{'eine Datei' if w.teile[-1].datei else 'einen Ordner'} namens {w.teile[-1].name}"
        wo = f"Auf Laufwerk {passt[0].buchstabe}" if fest else "Auf deinen Laufwerken"
        if laeuft:
            self._weitersuchen(laeuft, w, was, wo)
            return Antwort(f"{wo} habe ich {was} noch nicht gefunden. Ich suche weiter und melde mich.")
        if fest:                                            # wenigstens das Laufwerk zeigen
            a = await self._oeffne(start[0], "", passt[0].buchstabe)
            return Antwort(f"{wo} finde ich {was.replace('eine', 'keine', 1)}. Das Laufwerk ist offen." if a.stimmung == "fertig" else f"{wo} finde ich {was.replace('eine', 'keine', 1)}.", "fehler")
        return Antwort(f"{wo} finde ich {was.replace('eine', 'keine', 1)}.", "fehler")

    @staticmethod
    def _benannt(alle: list, name: str) -> list:
        if name == "usb":
            return [x for x in alle if x.art == "wechsel"]
        werte = sorted(((aehnlich(name, x.name), x) for x in alle if x.name), key=lambda x: -x[0])
        return [x for wert, x in werte if wert >= .8]

    async def _pfad(self, w: Wunsch) -> Antwort:
        roh = w.pfad.rstrip(" .")
        while True:                                         # hinter dem Pfad kann noch gesprochener Text stehen
            p = Path(roh)
            if await asyncio.to_thread(p.exists):
                break
            if " " not in roh.rsplit("\\", 1)[-1]:
                return Antwort("Diesen Pfad gibt es nicht.", "fehler")
            roh = roh.rsplit(" ", 1)[0]
        return await self._oeffne_treffer([Treffer(p, 1, 0, not p.is_dir())], w.zeigen, p.name)

    async def _finde(self, start: list[Path], teile: list[Teil], fest: bool, nur_genau: bool = False, beide: bool = False):
        """(Treffer, noch laufende Suche). Mehrere Teile: der erste umschließt den nächsten."""
        erster, rest = teile[0], teile[1:]
        kandidaten: list[Treffer] = []
        laeuft = None
        if not fest and not erster.datei:
            bekannt = await asyncio.to_thread(self.system.bekannte_ordner)
            for name, p in bekannt.items():
                if norm(name).replace(" ", "") == norm(erster.name).replace(" ", ""):
                    kandidaten = [Treffer(p, 1, 0, name=name)]
                    break
            if not kandidaten and self._zuletzt and time.monotonic() - self._zuletzt[0] < NAH:
                kandidaten, _ = await self._suche_in([self._zuletzt[1]], erster, 3, beide)
                kandidaten = [x for x in kandidaten if x.wert == 1]
        if fest and not erster.datei:                       # „der Ordner Benutzer auf C“ heißt auf der Platte Users
            for deutsch, echt in {"Benutzer": "Users", "Programme": "Program Files", "Programme x86": "Program Files (x86)"}.items():
                if len(start) == 1 and bewerte([erster.name], deutsch) == 1 and await asyncio.to_thread((start[0] / echt).is_dir):
                    kandidaten = [Treffer(start[0] / echt, 1, 1, name=deutsch)]
        if not kandidaten:
            kandidaten, laeuft = await self._suche_in(start, erster, self.geduld, beide)
        if nur_genau:
            kandidaten = [x for x in kandidaten if x.wert == 1]
        if not rest or not kandidaten:
            return kandidaten, laeuft
        for k in kandidaten[:6]:
            innen, _ = await self._finde([k.pfad], rest, True)
            if innen:
                return innen, None
        return [], None

    async def _suche_in(self, wurzeln: list[Path], teil: Teil, frist: float, beide: bool = False):
        stopp = threading.Event()
        try:
            treffer, s = await asyncio.to_thread(suche, wurzeln, teil.name, frist, teil.datei, beide, stopp)
        except asyncio.CancelledError:                      # „Stopp“
            stopp.set()
            raise
        if treffer or s.fertig.is_set():
            s.stopp.set()
            return treffer, None
        return [], s

    def _weitersuchen(self, s, w: Wunsch, was: str, wo: str) -> None:
        if self._suche and not self._suche.done():
            self._suche.cancel()

        async def los():
            try:
                ende = time.monotonic() + LANGE
                while not s.fertig.is_set() and not s.genau() and time.monotonic() < ende:
                    await asyncio.sleep(.4)
                t, ganz = s.beste(), s.fertig.is_set()
            finally:
                s.stopp.set()
            if t and len(w.teile) > 1:
                t, _ = await self._finde([t[0].pfad], w.teile[1:], True)
            nichts = f"{wo} gibt es {was.replace('eine', 'keine', 1)}." if ganz else f"{wo} habe ich {was} auch nach vier Minuten nicht gefunden. Nenn mir am besten das Laufwerk."
            a = await self._oeffne_treffer(t, w.zeigen, w.teile[-1].name) if t else Antwort(nichts, "fehler")
            if melde := getattr(self, "melde", None):
                melde(a)
        self._suche = asyncio.create_task(los())

    def suche_stopp(self) -> None:
        if self._suche and not self._suche.done():
            self._suche.cancel()

    # --- Öffnen -------------------------------------------------------
    async def _oeffne_treffer(self, treffer: list[Treffer], zeigen: bool, gesucht: str = "") -> Antwort:
        t, rest = treffer[0], treffer[1:]
        self._weitere = (time.monotonic(), rest, zeigen)
        art, name = ("Die Datei", t.pfad.name) if t.datei else ("Der Ordner", t.name or t.pfad.name or str(t.pfad))
        anders = f"{'Eine Datei' if t.datei else 'Einen Ordner'} namens {gesucht} gibt es nicht genau so. " if gesucht and t.wert < 1 else ""
        mehr = f" Es gibt noch {'einen weiteren Treffer' if len(rest) == 1 else f'{len(rest)} weitere Treffer'}, sag dafür „Öffne den nächsten“." if rest else ""
        if t.datei and zeigen:
            a = await self._oeffne(t.pfad, f"{anders}{art} {name} liegt {ort(t.pfad)}. Ich habe sie dir im Ordner markiert.{mehr}", t.pfad.parent.name, markieren=True)
        elif t.datei and t.pfad.suffix.lower() in STARTBAR:
            async def los():
                return await self._oeffne(t.pfad, f"{name} ist gestartet.", t.pfad.stem, aktion="datei_starten")
            return self._frage("datei_starten", f"{anders}{name} liegt {ort(t.pfad)} und ist ein Programm. Soll ich es starten?", los)
        else:
            a = await self._oeffne(t.pfad, f"{anders}{art} {name} {ort(t.pfad)} ist offen.{mehr}", t.pfad.stem if t.datei else t.pfad.name)
        if rest and a.stimmung == "fertig":
            a.ui.append({"aktion": "ergebnis", "titel": "Gefunden", "text": "\n".join(f"- {x.pfad}" for x in treffer[:40])})
        return a

    async def _oeffne(self, p: Path, text: str, titel: str, markieren: bool = False, aktion: str = "") -> Antwort:
        ordner = markieren or await asyncio.to_thread(p.is_dir)
        aktion = aktion or ("ordner_oeffnen" if ordner else "datei_oeffnen")
        vorher = {f.hwnd for f in await asyncio.to_thread(self.system.fenster)}
        try:
            await asyncio.to_thread(self.system.zeige_im_ordner if markieren else self.system.oeffne_pfad, p)
        except OSError as e:
            self.freigaben.protokoll(aktion, str(p)[:200], False)
            keins = getattr(e, "winerror", 0) == 1155
            return Antwort("Für diese Datei ist in Windows kein Programm eingestellt." if keins else "Windows lässt mich das nicht öffnen.", "fehler")
        if ordner:
            self._zuletzt = (time.monotonic(), p.parent if markieren else p)
        f = await self._neues_fenster(vorher, titel, ordner)
        vorn = bool(f) and await asyncio.to_thread(self.system.nach_vorn, f)
        self.freigaben.protokoll(aktion, str(p)[:200], bool(f) or not ordner)
        if ordner and not f:
            return Antwort("Der Ordner ist geöffnet, ich sehe aber noch kein Fenster.")
        return Antwort(text + ("" if vorn or not f else " Er liegt aber hinter einem anderen Fenster." if ordner else ""))

    async def _neues_fenster(self, vorher: set[int], titel: str, ordner: bool):
        """Das Fenster, das gerade dazukam. Zeigt der Explorer den Ordner schon, nimmt Windows das vorhandene."""
        beginn, klein = time.monotonic(), titel.lower()

        def passt(f) -> bool:
            t = f.titel.lower()
            if ordner and f.prozess.lower() != "explorer.exe":
                return False
            return f"({klein}:)" in t if ordner and len(klein) == 1 and klein.isalpha() and f"({klein}:)" in t else bool(klein) and (t.startswith(klein) if ordner else klein in t) or bool(re.search(r"\\" + re.escape(klein) + r"(?:$|\W)", t))
        while True:
            alle = await asyncio.to_thread(self.system.fenster)
            neu = [f for f in alle if f.hwnd not in vorher and (not ordner or f.prozess.lower() == "explorer.exe")]
            dauer = time.monotonic() - beginn
            if gut := [f for f in neu if passt(f)] or (neu if dauer > min(1.2, self.warte / 2) else []):
                return gut[0]
            if dauer > min(1.6, self.warte / 2) and (alt := [f for f in alle if passt(f)]):
                return alt[0]
            if dauer > self.warte:
                return None
            await asyncio.sleep(.12)

    async def ordner_statt_programm(self, name: str) -> Antwort | None:
        """„Öffne 3D“ ohne das Wort Ordner: nur bei genau diesem Namen und nur kurz gesucht."""
        start = [Path(x.wurzel) for x in await asyncio.to_thread(self.system.laufwerke) if x.art in ("fest", "wechsel")]
        if not start or len(norm(name)) < 2:
            return None
        geduld, self.geduld = self.geduld, min(5.0, self.geduld)
        try:
            t, s = await self._finde(start, [Teil(name)], False, nur_genau=True, beide=True)
        finally:
            self.geduld = geduld
        if s:
            s.stopp.set()
        t = [x for x in t if x.wert == 1]
        return await self._oeffne_treffer(sorted(t, key=lambda x: x.datei), False, name) if t else None
