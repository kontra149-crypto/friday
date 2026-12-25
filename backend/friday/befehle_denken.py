"""Befehle ab 0.8.0: genau rechnen, Letztes zurücknehmen, eigene Sätze lernen, Fridays Stimme lauter oder leiser."""
from __future__ import annotations

import inspect
import re
import time

from .befehle import JA, NEIN, Antwort, befehl
from .hoeren import STOPP, glatt
from .kalenderziel import KalenderFehler
from .rechnen import RechenFehler, aufgabe, rechne, schoen
from .sprache_de import _ZAHL, zahl

ZURUECK_BIS = 15 * 60       # Sekunden: Älteres nimmt „rückgängig“ nicht mehr zurück, das wäre eine Überraschung
_ETWAS = r"(?P<v>(?:etwas |ein bisschen |ein wenig |viel |deutlich |noch |mal |doch )*)"


class DenkBefehle:
    # --- Rechnen ------------------------------------------------------
    @befehl(r"(?:(?:was|wie ?viel) (?:ist|sind|macht|ergibt|gibt|wären?)|(?:be)?rechne)\b.*(?:\d|\b(?:mal|plus|minus|geteilt|durch|hoch|wurzel|prozent)\b).*", vorrang=True)
    async def rechnen(self, m):
        a = aufgabe(self._roh) or aufgabe(m[0])
        if not a:
            return None
        try:
            x = rechne(a[0])
        except RechenFehler as f:
            return Antwort(str(f), "fehler")
        t, rund = schoen(x, 2 if a[1] else 4)
        if a[1] and re.search(r",\d$", t):
            t += "0"
        return Antwort(f"Das {'ist' if t == '1' else 'sind'} {'rund ' if rund else ''}{t}{a[1]}.")

    # --- Zurücknehmen -------------------------------------------------
    @befehl(r"(?:mach(?:e)?|nimm) (?:das|es|den letzten schritt|die letzte aktion|das letzte)(?: wieder)? (?:rückgängig|zurück)", r"(?:das (?:wieder )?)?rückgängig(?: machen)?",
            r"(?:letzten schritt|letzte aktion) (?:rückgängig machen|zurücknehmen)", vorrang=True)
    async def rueckgaengig(self, m):
        while self.schritte and time.monotonic() - self.schritte[0][0] > ZURUECK_BIS:
            self.schritte.popleft()
        if not self.schritte:
            return Antwort("Da ist nichts, was ich zurücknehmen kann. Es geht bei Einträgen, Timern, Notizen, Erinnerungen und Lautstärke aus den letzten 15 Minuten.")
        _, was, tu = self.schritte.pop()
        try:
            ui = tu()
            ui = await ui if inspect.isawaitable(ui) else ui
        except KalenderFehler as f:
            return Antwort(f"Das hat nicht geklappt: {f}", "fehler")
        self.freigaben.protokoll("rueckgaengig", was[:40], ui is not None)
        if ui is None:
            return Antwort(f"Das geht nicht mehr: {was}.", "fehler")
        return Antwort(f"Zurückgenommen: {was}.", ui=ui)

    # --- Eigene Sätze -------------------------------------------------
    @befehl(r"wenn ich sage (?P<a>.+?) dann (?:sollst du |machst du |meine ich )?(?P<z>.+)",
            r"wenn ich (?P<a>.+?) sage (?:dann )?(?:meine ich (?:immer |damit )?|heißt das |bedeutet das |sollst du |machst du )?(?P<z>.+)", vorrang=True)
    async def eigener_satz(self, m):
        a, z = m["a"].strip(" „“\"'‚‘"), m["z"].strip(" „“\"'‚‘")
        if not self._art(z):
            if "meine ich" in m[0].lower():
                return None                 # vermutlich ein Programmname, den kennt „programmname“
            return Antwort(f"„{z}“ kenne ich nicht als Befehl. Für mehrere Schritte legst du besser eine Routine an.", "fehler")
        if len(a) < 3 or JA.match(a) or NEIN.match(a) or STOPP.match(glatt(a)) or self._art(a):
            return Antwort(f"„{a}“ hat schon eine Bedeutung. Nimm bitte einen anderen Satz.", "fehler")
        alt = self.db.eigene_saetze().get(a.lower())

        def zurueck():
            if alt:
                self.db.satz_neu(a, alt)
            elif not self.db.satz_weg(a):
                return None
            return [{"aktion": "neu_laden"}]

        async def los():
            self.db.satz_neu(a, z)
            self.merke_schritt(f"der Satz „{a}“", zurueck)
            self.freigaben.protokoll("eigener_satz", f"{a} = {z}", True)
            return Antwort(f"Gemerkt. Sag einfach: {a}.", ui=[{"aktion": "neu_laden"}])
        return self._frage("eigener_satz", f"Wenn du „{a}“ sagst, mache ich: „{z}“. Soll ich mir das merken?", los)

    # --- Fridays eigene Stimme ----------------------------------------
    @befehl(rf"(?:sprich|sprech|rede?) {_ETWAS}(?P<r>lauter|leiser)", rf"(?:du bist|du sprichst|du redest|deine stimme ist) (?:mir )?{_ETWAS}zu (?P<r>laut|leise)",
            rf"(?:mach|stell|dreh)e? deine (?:stimme|lautstärke) {_ETWAS}(?P<r>lauter|leiser)", rf"(?:mach|stell|dreh|setz)e? deine (?:stimme|lautstärke) auf (?P<n>{_ZAHL})(?: ?%| prozent)?", vorrang=True)
    async def stimme_laut(self, m):
        g = m.groupdict()
        alt = self.k.stimmlaut if self.k.stimmlaut is not None else self.e.lautstaerke
        if g.get("n"):
            neu = max(.05, min(1.0, zahl(g["n"]) / 100))
        else:
            lauter = g["r"].lower() in ("lauter", "leise")
            if lauter and alt >= 1:
                return Antwort("Meine Stimme steht schon auf 100 Prozent. Sag „Mach den Computer lauter“, wenn dir das nicht reicht.")
            schritt = .3 if re.search(r"viel|deutlich", g["v"]) else .15
            neu = max(.05, min(1.0, alt + (schritt if lauter else -schritt)))
        neu = round(neu, 2)
        self.merke_schritt("meine Lautstärke", lambda: [{"aktion": "stimme_laut", "wert": alt}])
        return Antwort(f"Okay, meine Stimme steht auf {round(neu * 100)} Prozent.", ui=[{"aktion": "stimme_laut", "wert": neu}])
