"""Befehle ab 0.8.0: genau rechnen, Letztes zurücknehmen, eigene Sätze lernen, Fridays Stimme lauter oder leiser."""
from __future__ import annotations

import inspect
import re
import time
from datetime import datetime

from .befehle import JA, NEIN, ZENTRALE, Antwort, befehl
from .hoeren import STOPP, glatt
from .kalenderziel import KalenderFehler
from .rechnen import RechenFehler, aufgabe, rechne, schoen
from .sprache_de import _ZAHL, MONATE, TAGE, zahl

ZURUECK_BIS = 15 * 60       # Sekunden: Älteres nimmt „rückgängig“ nicht mehr zurück, das wäre eine Überraschung
_ETWAS = r"(?P<v>(?:etwas |ein bisschen |ein wenig |viel |deutlich |noch |mal |doch )*)"


# Reine Auskünfte ohne Persönliches: Die darf die KI auch abrufen, nachdem sie fremde Texte gelesen hat
HARMLOS = frozenset({"wetter", "wetter_frage", "uhrzeit", "datum", "tage_bis", "timer_rest", "auslastung", "speicherplatz", "systemcheck", "rechnen"})
_WETTER = re.compile(r"\b(?:wetter(?:bericht|vorhersage|lage|aussichten)?|regne[nt]|regen|schnei(?:t|en)|schnee|(?:regen)?schirm|wie (?:warm|kalt)|temperatur(?:en)?|wieviel grad|wie viel grad)\b", re.I)
_TAGWORT = re.compile(r"\b(?:(?:am|für|den|das|dieses|kommenden|nächsten|kommendes|nächstes) )*(?:heute|übermorgen|morgen|wochenende|%s|\d{1,2}\. ?(?:%s))\b" % ("|".join(TAGE), "|".join(MONATE)), re.I)
_FUELL = set("wie was wird ist sind werden das der die den dem es denn so mal eigentlich mir uns sag sage zeig zeige gib nenn nenne kannst du für am um im zum hier bei draußen aus sieht soll gibt haben wir kriegen bekommen "
             "ich brauche brauch einen einem ein eine viel wieviel grad lautet dann noch und auch wissen will möchte gerne bitte aktuell aktuelle gerade jetzt nach schau check sagen zeigen in vorhersage bericht heißt hat regnerisch".split())


class DenkBefehle:
    tempo: list[dict] = []          # die letzten Antwortzeiten, setzt der Assistent. Nur Sekunden, keine Inhalte

    # --- Wetter, wie man eben danach fragt ----------------------------
    @befehl(r".*\b(?:wetter(?:bericht|vorhersage|lage|aussichten)?|regne[nt]|regen|schnei(?:t|en)|schnee|(?:regen)?schirm|wie (?:warm|kalt)|temperatur(?:en)?|grad)\b.*", vorrang=True)
    async def wetter_frage(self, m):
        from .befehle_klug import tage_aus

        roh = re.sub(r"[?!,.](?=\s|$)", " ", m[0])
        if not _WETTER.search(roh):
            return None
        ort = ""
        if o := re.search(r"\b(?:in|für) (?!(?:der|dem|den|das|die)\b)([A-ZÄÖÜ][\wäöüß-]+(?: (?:am|an der|im|bei|ob der)(?= [A-ZÄÖÜ]))?(?: [A-ZÄÖÜ][\wäöüß-]+)*)", roh):
            ort = _TAGWORT.sub(" ", o[1]).strip()
            ort = "" if ort.lower() in _FUELL or _WETTER.match(ort) else ort
            if ort:
                roh = roh.replace(ort, " ", 1)
        tagwort = _TAGWORT.search(roh)
        if re.search(r"temperatur", roh, re.I) and not (ort or tagwort):
            return None                     # die Temperaturen im Computer
        rest = _WETTER.sub(" ", _TAGWORT.sub(" ", roh)).lower().split()
        if any(w not in _FUELL for w in rest):
            return None                     # mehr als eine einfache Wetterfrage: Das versteht die KI besser
        ort = ort or self.k.stadt
        if not ort:
            return Antwort("Für welchen Ort? Trag ihn einmal in der Wetterkarte ein, dann merke ich ihn mir.", "frage", karte=ZENTRALE["wetter"], ui=[{"aktion": "ort"}])
        jetzt = datetime.now()
        von, bis = tage_aus(tagwort[0], jetzt)[:2] if tagwort else (jetzt.date(), jetzt.date())
        texte = [await self.wissen.wetter(ort, (von - jetzt.date()).days + i) for i in range(min(2, (bis - von).days + 1))]
        text = " ".join(texte)
        if re.search(r"regen|schauer|niesel|gewitter", re.sub(r"Regenrisiko \d+ %", "", text), re.I):
            text += " Nimm lieber einen Schirm mit."
        return Antwort(text, karte=ZENTRALE["wetter"], quellen=[{"titel": "Open-Meteo", "url": "https://open-meteo.com/"}])

    # --- Wie schnell war ich? -----------------------------------------
    @befehl(r"(?:warum|wieso|weshalb) (?:bist du|antwortest du|dauert (?:das|es|deine antwort)) (?:immer |heute |gerade |denn |bei dir )*(?:so )?(?:langsam|lange?)", r"wie schnell (?:warst|bist|antwortest) du",
            r"(?:zeig(?:e)? (?:mir )?)?(?:deine |die )?antwortzeiten?", vorrang=True)
    async def antwortzeit(self, m):
        if not self.tempo:
            return Antwort("Ich habe seit dem Start noch keine Antwort gemessen. Frag mich etwas und danach noch einmal.")
        s = lambda x: f"{x:.1f}".replace(".", ",")
        teile = {"verstehen": "Verstehen", "denken": "Nachdenken", "stimme": "Stimme laden"}
        x = self.tempo[-1]
        lang = max(teile, key=lambda k: x.get(k, 0))
        zeilen = [f"- {t['zeit']}: {s(t['gesamt'])} s, davon " + ", ".join(f"{n} {s(t.get(k, 0))} s" for k, n in teile.items()) + (f" ({t['weg']}" + (f", {t['anfragen']} {'Anfrage' if t['anfragen'] == 1 else 'Anfragen'}, erstes Wort nach {s(t['wort'])} s" if t.get("anfragen") else "") + ")" if t.get("weg") else "") for t in reversed(self.tempo)]
        return Antwort(f"Zuletzt {s(x['gesamt'])} Sekunden bis zum ersten Wort. Am längsten war {teile[lang]} mit {s(x.get(lang, 0))}.", ui=[{"aktion": "ergebnis", "titel": "Antwortzeiten", "text": "\n".join(zeilen)}])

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
