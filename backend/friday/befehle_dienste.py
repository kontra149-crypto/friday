"""Befehle für Cloud-Anbieter, Spotify und fremde Agenten."""
from __future__ import annotations

import asyncio

from .befehle import ZENTRALE, Antwort, befehl
from .befehle_mehr import AlleBefehle
from .cloud import CloudFehler
from .config import dokumente
from .fremdagenten import AGENTEN, AgentFehler, Fremdagenten, finde, pruefe_ordner
from .kosten import LimitErreicht
from .spotify import Spotify, SpotifyFehler
from .wissen import Nichts

ANBIETER = {"claude": "Claude", "gpt": "GPT", "chatgpt": "GPT", "chat gpt": "GPT", "openai": "GPT", "gemini": "Gemini", "google gemini": "Gemini"}
_KI = r"(?P<ki>claude(?! code)|chat ?gpt|gpt|openai|(?:google )?gemini)"
_AGENT = r"(?P<a>codex|claude code|(?:github )?co-?\s?pilot)"


class DienstBefehle(AlleBefehle):
    def __init__(self, *a, spotify: Spotify | None = None):
        super().__init__(*a)
        self.spotify = spotify or Spotify()
        self.fremd = Fremdagenten(dokumente() / "Agenten-Sicherungen")
        self.fremd_starten = None       # setzt der Assistent

    # --- Cloud-Anbieter -----------------------------------------------
    @befehl(r"(?:wechsle|schalte|nutze|verwende|benutze)(?: ab jetzt)?(?: (?:zu|auf))? " + _KI + r"(?: als gehirn)?(?: um)?", vorrang=True)
    async def ki_wechsel(self, m):
        name = ANBIETER[m["ki"].lower()]
        e = self.db.speichere_einstellungen({"ki_anbieter": name.lower()})
        if not await self.gehirn.ki(e).bereit():
            return Antwort(f"Umgestellt auf {name}. Es fehlt noch der Schlüssel, den trägst du im Zahnrad unter Gehirn und Kosten ein.", "fehler", ui=[{"aktion": "neu_laden"}])
        return Antwort(f"Ab jetzt denke ich mit {name}.", ui=[{"aktion": "neu_laden"}])

    @befehl(r"frage? (?:mal )?" + _KI + r"(?:,|:)?(?: mal)?(?: nach)? (?P<x>.+)", vorrang=True)
    async def ki_frage(self, m):
        name = ANBIETER[m["ki"].lower()]
        e = self.e.model_copy(update={"ki_anbieter": name.lower()})
        if e.ki_modus == "offline":
            raise Nichts("Der Offline-Modus ist an. Dafür brauche ich das Internet.")
        if not await self.gehirn.ki(e).bereit():
            raise Nichts(f"Für {name} fehlt noch der Schlüssel. Den trägst du im Zahnrad unter Gehirn und Kosten ein.")
        try:
            r = await self.gehirn.mit_cloud(self.wortlaut(m["x"]), e, "", [])      # Einzelfrage: ohne Zugriff auf den Computer
        except (CloudFehler, LimitErreicht) as f:
            raise Nichts(str(f)) from f
        return Antwort(r.text, quellen=r.quellen, ui=[{"aktion": "quellen"}] if r.quellen else [])

    # --- Musik --------------------------------------------------------
    @befehl(r"(?:was|welche[rs]? (?:lied|song|titel|musik)) (?:läuft|spielt)(?: da)?(?: gerade)?", r"wie heißt (?:das|dieses|der) (?:lied|song|titel)", vorrang=True)
    async def was_laeuft(self, m):
        t = await self.system.medien_aktuell()
        if not t:
            return Antwort("Gerade läuft nichts, was ich erkennen kann.")
        return Antwort(f"{t['titel']}{' von ' + t['kuenstler'] if t['kuenstler'] else ''}{'' if t['spielt'] else ', gerade pausiert'}.", karte=ZENTRALE["musik"])

    @befehl(r"(?:spiele?|starte?) (?:mir )?(?:meine |die )?playlist (?P<pl>.+?)(?: (?:auf|bei|in) spotify)?(?: ab)?",
            r"(?:spiele?|starte?) (?:mir )?(?:das )?album (?P<al>.+?)(?: (?:auf|bei|in) spotify)?(?: ab)?",
            r"(?:spiele?|starte?) (?:mir )?(?:etwas |musik |lieder |songs )von (?P<ku>.+?)(?: (?:auf|bei|in) spotify)?(?: ab)?",
            r"(?:spiele?|starte?) (?:mir )?(?:das lied |den song |den titel )?(?P<ti>.+? von .+?)(?: (?:auf|bei|in) spotify)?(?: ab)?",
            r"(?:spiele?|starte?) (?:mir )?(?:das lied |den song |den titel )(?P<ti>.+?)(?: (?:auf|bei|in) spotify)?(?: ab)?",
            r"(?:spiele?|starte?) (?:mir )?(?P<ti>.+?) (?:auf|bei|in) spotify(?: ab)?", vorrang=True)
    async def spotify_spiele(self, m):
        art, x = next((k, v) for k, v in m.groupdict().items() if v)
        if self.e.ki_modus == "offline":
            raise Nichts("Der Offline-Modus ist an. Dafür brauche ich das Internet.")
        if not await self.spotify.verbunden():
            await asyncio.to_thread(self.system.oeffne_spotify, x)
            return Antwort(f"Ich habe in Spotify nach {x} gesucht. Zum direkten Abspielen verbinde Spotify im Zahnrad.")
        try:
            if art == "pl":
                fund = await self.spotify.eigene_playlist(x)
            else:
                fund = await self.spotify.suche(x.replace(" von ", " ") if art == "ti" else x, {"al": "album", "ku": "artist"}.get(art, "track"))
            if not fund:
                return Antwort(f"{x} finde ich bei Spotify nicht.", "fehler")
            await self.spotify.spiele(fund)
        except SpotifyFehler as f:
            raise Nichts(str(f)) from f
        self.freigaben.protokoll("spotify", fund["name"], True)
        von = ", ".join(k["name"] for k in fund.get("artists") or [] if k.get("name"))
        return Antwort(f"Ich spiele {fund['name']}{' von ' + von if von else ''}.", karte=ZENTRALE["musik"])

    # --- Fremde Agenten -----------------------------------------------
    @befehl(r"(?:lass|beauftrage?|sag|bitte|frage?) " + _AGENT + r"(?:,|:)?(?: (?:mal|bitte|soll|mit|dass er|er soll))* (?P<x>.+)", _AGENT + r"(?:,|:| soll)? (?P<x>.+)", vorrang=True)
    async def fremdagent(self, m):
        kennung = "codex" if m["a"].lower() == "codex" else "claude" if m["a"].lower().startswith("claude") else "copilot"
        a, e, x = AGENTEN[kennung], self.e, self.wortlaut(m["x"].strip())
        if e.ki_modus == "offline":
            raise Nichts("Der Offline-Modus ist an. Dafür brauche ich das Internet.")
        try:
            ordner = pruefe_ordner(e.agent_ordner)
        except AgentFehler as f:
            raise Nichts(str(f)) from f
        if not await asyncio.to_thread(finde, kennung):
            return Antwort(f"{a.name} ist auf diesem Computer nicht installiert. Die Anleitung steht in README.md.", "fehler")
        if self.fremd.aktiv:
            return Antwort("Es läuft schon ein Auftrag. Sag „Agent abbrechen“, wenn er enden soll.", "fehler")
        schreiben = e.agent_schreiben

        async def los():
            self.fremd_starten(kennung, x, ordner, schreiben)
            self.freigaben.protokoll("fremdagent", f"{a.name} in {ordner.name}", True)
            return Antwort(f"{a.name} arbeitet. Ich sage Bescheid, wenn es fertig ist.")
        darf = "Er darf dort Dateien ändern, vorher sichere ich den Ordner." if schreiben else "Er darf nur lesen."
        return self._frage("fremdagent", f"Soll {a.name} im Ordner {ordner.name} arbeiten? {darf} Auftrag: {x[:200]}", los)

    @befehl(r"(?:den |die )?(?:agent(?:en)?|codex|claude code|copilot)(?: auftrag)? (?:abbrechen|stoppen|anhalten)", r"(?:stoppe?|beende?) (?:den )?(?:agent(?:en)?|codex|claude code|copilot)", vorrang=True)
    async def fremdagent_halt(self, m):
        return Antwort("Der Auftrag ist abgebrochen." if self.fremd.abbrechen() else "Es läuft gerade kein Auftrag.")

