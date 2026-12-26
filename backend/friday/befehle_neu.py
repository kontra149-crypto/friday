"""Befehle ab 0.4.0: Termine in Google und Outlook, Warnungen, Downloads, Temperaturen, Anrufe, Smartphone, MCP."""
from __future__ import annotations

import asyncio
import re
import time
from datetime import datetime, timedelta

import psutil

from .befehle import ZENTRALE, Antwort, befehl
from .befehle_dienste import DienstBefehle
from .kalenderziel import NAMEN, KalenderFehler, KalenderZiel, formular
from .mcp import Mcp
from .programme import aehnlich
from .sprache_de import MONATE, TAGE, aufzaehlung, dauer, tag_text, zeitpunkt
from .telefon import Telefon, TelefonFehler, international, nummer
from .warnungen import Downloads, hole, ort, satz, sprechname
from .wissen import Nichts

_KAL = r"(?:in|im|bei|auf|zu) (?:de[nmr] |meine[nmr]? |das )?(?P<ziel>google|outlook)(?:[- ]?kalender)?"
_TAGWORT = re.compile(r"\b(?:heute|morgen|übermorgen|%s|\d{1,2}\. ?(?:%s|\d{1,2}\.))" % ("|".join(TAGE), "|".join(MONATE)), re.I)


def heiss_ab(bauteil: str) -> int:
    return {"Prozessor": 90, "Grafikkarte": 85, "Arbeitsspeicher": 75}.get(bauteil, 65)


ZUSTAND = {"gut": "gesund", "warnung": "Windows warnt vor diesem Laufwerk", "defekt": "defekt", "unbekannt": "Windows nennt keinen Zustand"}


def platten_urteil(p: list[dict] | None) -> tuple[str, str]:
    """(gut | achtung | offen, Satz oder Satzteil)"""
    if not p or all(x["zustand"] == "unbekannt" for x in p):
        return "offen", "den Zustand der Festplatten"
    if krank := [x["name"] for x in p if x["zustand"] in ("warnung", "defekt")]:
        return "achtung", f"Windows meldet ein Problem mit {aufzaehlung(krank)}. Sichere deine Daten bald."
    n = sum(x["zustand"] == "gut" for x in p)
    return "gut", "das Laufwerk ist gesund" if n == len(p) == 1 else f"alle {n} Laufwerke sind gesund" if n == len(p) else f"{n} von {len(p)} Laufwerken sind gesund, der Rest nennt keinen Zustand"


def schutz_urteil(s: dict | None) -> tuple[str, str]:
    if not s:
        return "offen", "den Virenschutz"
    if s["funde"]:
        return "achtung", f"{s['name']} meldet eine aktive Bedrohung: {aufzaehlung(s['funde'][:2])}. Öffne bitte die Windows-Sicherheit."
    if not s["an"]:
        return "achtung", "Dein Virenschutz ist ausgeschaltet."
    if s["alter"] > 7:
        return "achtung", "Die Virenkennungen sind veraltet."
    return "gut", "der Virenschutz ist aktiv"


def schutz_zeilen(s: dict | None) -> list[str]:
    if not s:
        return ["- nicht prüfbar"]
    scan = f"- Letzter Scan: {datetime.fromtimestamp(s['scan']):%d.%m.%Y, %H:%M} Uhr" if s["scan"] else "- Letzter Scan: unbekannt"
    return [f"- {s['name']}: {'aktiv' if s['an'] else 'ausgeschaltet'}", "- Virenkennungen: " + ("aktuell" if s["alter"] <= 7 else "veraltet"), scan, *(f"- Bedrohung: {f}" for f in s["funde"])]


def update_urteil(u: dict | None) -> tuple[str, str]:
    if not u:
        return "offen", "die Windows-Updates"
    n = sum(not wahl for _, wahl in u["liste"])
    if u["neustart"]:
        return "achtung", "Windows braucht einen Neustart, um Updates abzuschließen."
    if n:
        return "achtung", "Ein Windows-Update wartet." if n == 1 else f"{n} Windows-Updates warten."
    return "gut", "Windows ist aktuell"


def update_zeilen(u: dict | None) -> list[str]:
    if not u:
        return ["- nicht prüfbar"]
    return [*([f"- {t}{' (wahlweise)' if w else ''}" for t, w in u["liste"][:12]] or ["- Kein Update wartet"]), *(["- Neustart nötig"] if u["neustart"] else []),
            f"- Windows hat zuletzt gesucht: {datetime.fromtimestamp(u['geprueft']):%d.%m.%Y, %H:%M} Uhr" if u["geprueft"] else "- Letzte Suche von Windows: unbekannt"]


def laufwerke() -> list[tuple[str, int, int]]:
    """(Name, frei, gesamt) in Bytes, ohne CD und Kleinstlaufwerke."""
    aus = []
    for p in psutil.disk_partitions():
        if "cdrom" in p.opts or not p.fstype:
            continue
        try:
            u = psutil.disk_usage(p.mountpoint)
        except OSError:
            continue
        if u.total > 5 * 2**30:
            aus.append((p.mountpoint.rstrip("\\").rstrip(":") or "/", u.free, u.total))
    return aus[:8]


def speicherfresser(anzahl: int = 3) -> list[tuple[str, int]]:
    """Programme mit dem meisten Arbeitsspeicher, gleiche Namen zusammengezählt."""
    summe: dict[str, int] = {}
    for p in psutil.process_iter(["name", "memory_info"]):
        if (n := p.info["name"]) and (s := p.info["memory_info"]) and n not in ("MemCompression", "System", "Registry"):
            n = re.sub(r"\.exe$", "", n, flags=re.I)
            summe[n] = summe.get(n, 0) + s.rss
    return sorted(summe.items(), key=lambda x: -x[1])[:anzahl]


class NeueBefehle(DienstBefehle):
    def __init__(self, *a, kalenderziel: KalenderZiel | None = None, telefon: Telefon | None = None, mcp: Mcp | None = None, downloads: Downloads | None = None, **k):
        super().__init__(*a, **k)
        self.kalenderziel = kalenderziel or KalenderZiel()
        self.telefon = telefon or Telefon()
        self.mcp = mcp or Mcp()
        self.downloads = downloads or Downloads()
        self.melde = None                      # sagt später Bescheid, setzt der Assistent
        self._scan: asyncio.Task | None = None

    def _online(self) -> None:
        if self.e.ki_modus == "offline":
            raise Nichts("Der Offline-Modus ist an. Dafür brauche ich das Internet.")

    # --- Termine ------------------------------------------------------
    @befehl(r"(?:trage?|setze?|erstelle?|mach(?:e)?|leg(?:e)?) (?:mir )?(?:einen |den )?(?:neuen )?termin (?P<r>.+?)(?: ein| an)?", r"neuer termin:? (?P<r>.+)",
            r"(?:trage?|schreibe?|setze?) (?:mir )?(?P<r>.+ (?:in|im) (?:den |meinen |meinem )?(?:(?:google|outlook)[- ]?)?kalender)(?: ein)?",
            r"termin:? (?!löschen|verschieben|absagen|verlegen)(?P<r>.+\b(?:uhr|heute|morgen|übermorgen|ganztägig|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b.*)", vorrang=True)
    async def termin_neu(self, m):
        jetzt, r = datetime.now(), m["r"]
        ziel_art = self.e.kalender_ziel
        if k := re.search(r"\b" + _KAL, r, re.I):
            wunsch = k["ziel"].lower()
            ziel_art = wunsch if ziel_art == wunsch or await self.kalenderziel.verbunden(wunsch) else wunsch + "_link"
            r = r[:k.start()] + " " + r[k.end():]
        r = " ".join(re.sub(r"\b(?:in|im) (?:den |meinen |meinem )?kalender\b", " ", r, flags=re.I).split())
        r, minuten = self._dauer_aus(r)
        ganz = bool(re.search(r"\bganztägig\w*\b|\bden ganzen tag\b", r, re.I))
        if ganz:
            r = re.sub(r"\bganztägig\w*\b|\bden ganzen tag\b", " ", r, flags=re.I) + " um 9 Uhr"
        ziel, rest = zeitpunkt(" ".join(r.split()), jetzt)
        if not ziel:
            return Antwort("Für wann genau? Sag zum Beispiel: Trage einen Termin morgen um 15 Uhr beim Zahnarzt ein.", "fehler")
        ende = getattr(self, "_ende", None)
        if ende and not ganz:
            e = ziel.replace(hour=ende[0], minute=ende[1])
            e = e + timedelta(hours=12) if e <= ziel and ende[0] < 12 else e
            minuten = max(5, int((e - ziel).total_seconds() // 60)) if e > ziel else 60
        was = re.sub(r"^(?:(?:an|ans|am|für|zum|zur|den|die|das|mit dem titel|namens|von)\s+)+", "", rest, flags=re.I).strip(" ,.")
        was = (was[:1].upper() + was[1:])[:90] or "Termin"
        at = ziel.strftime("%Y-%m-%dT%H:%M")
        wann = f"{tag_text(ziel, jetzt)}" + (", ganztägig" if ganz else f" um {ziel:%H:%M} Uhr")
        zusatz = await self._extern_eintragen(ziel_art, was, ziel, at, minuten, ganz)

        async def zurueck():
            for f in self.db.extern(was, at):
                await self.kalenderziel.loesche(f["ziel"], f["kennung"])
                self.db.extern_weg(was, at, f["ziel"])
            return [{"aktion": "termin_weg", "txt": was, "at": at}]
        if not ziel_art.endswith("_link"):          # was im Browser gespeichert wurde, kann Friday nicht zurücknehmen
            self.merke_schritt(f"der Termin „{was}“", zurueck)
        return Antwort(f"Eingetragen: {was}, {wann}.{zusatz}", karte=ZENTRALE["kalender"], ui=[{"aktion": "termin", "txt": was, "at": at}])

    def _dauer_aus(self, r: str) -> tuple[str, int]:
        """„von 15 bis 16 Uhr“ und „für zwei Stunden“ → Rest und Minuten."""
        self._ende = None
        if m := re.search(r"\b(?:von )?(\d{1,2})(?::(\d{2}))?(?: uhr)? bis (\d{1,2})(?::(\d{2}))? ?uhr\b", r, re.I):
            self._ende = (int(m[3]) % 24, int(m[4] or 0))
            return f"{r[:m.start()]} um {m[1]}:{m[2] or '00'} Uhr {r[m.end():]}", 60
        einheit = r"(?:minuten?|stunden?|viertelstunde|dreiviertelstunde)"
        for m in re.finditer(rf"\b(?:für|dauer(?: von)?|dauert) ((?:[\wäöüß,]+ ){{0,3}}?{einheit})\b", r, re.I):
            if sek := dauer(m[1]):
                return f"{r[:m.start()]} {r[m.end():]}", max(5, min(sek // 60, 24 * 60))
        return r, 60

    async def _extern_eintragen(self, art: str, was: str, ziel: datetime, at: str, minuten: int, ganz: bool) -> str:
        if art == "friday":
            return ""
        name = NAMEN[art]
        if self.e.ki_modus == "offline":
            return f" In {name} nicht, der Offline-Modus ist an."
        if art.endswith("_link"):
            await asyncio.to_thread(self.system.oeffne_url, formular(art, was, ziel, minuten, ganz))
            return f" In {name} musst du nur noch auf Speichern klicken."
        try:
            kennung = await self.kalenderziel.neu(art, was, ziel, minuten, ganz)
        except KalenderFehler as f:
            self.freigaben.protokoll("termin_extern", name, False)
            return f" In {name} hat es nicht geklappt: {f}"
        self.db.extern_neu(was, at, art, kennung, minuten, ganz)
        self.freigaben.protokoll("termin_extern", name, True)
        return f" Er steht auch in {name}."

    def _finde_termin(self, x: str) -> dict | None:
        jetzt = f"{datetime.now():%Y-%m-%dT%H:%M}"
        x = " ".join(re.sub(r"\b(?:am|um|beim|zum|zur|mit)\b", " ", x, flags=re.I).split())
        ziel, rest = zeitpunkt(x, datetime.now())
        suche = rest if ziel else x
        beste = [(aehnlich(suche, str(t.get("txt", ""))) + (.3 if ziel and str(t["at"]) == f"{ziel:%Y-%m-%dT%H:%M}" else 0) + (.4 if suche and suche.lower() in str(t.get("txt", "")).lower() else 0), t)
                 for t in self.k.termine if str(t.get("at", "")) >= jetzt]
        beste = [b for b in beste if b[0] >= .6]
        return max(beste, key=lambda b: (b[0], not b[1].get("extern")))[1] if beste else None

    @befehl(r"(?:lösche?|entferne?|streiche?) (?:den |meinen )?termin (?P<x>.+)", r"sag(?:e)? (?:den |meinen )?termin (?P<x>.+?) ab", r"(?:den |meinen )?termin (?P<x>.+?) (?:löschen|absagen|streichen)", vorrang=True)
    async def termin_loeschen(self, m):
        t = self._finde_termin(m["x"])
        if not t:
            return Antwort(f"Einen Termin {m['x']} finde ich nicht.", "fehler")
        wann = datetime.fromisoformat(str(t["at"]))
        if t.get("extern"):
            return Antwort(f"{t['txt']} habe nicht ich eingetragen. Lösche ihn bitte direkt in deinem Kalender.", "fehler")
        fern = self.db.extern(t["txt"], t["at"])
        wo = f" Auch in {aufzaehlung([NAMEN[f['ziel']] for f in fern])}." if fern else ""

        async def los():
            fehler = []
            for f in fern:
                try:
                    await self.kalenderziel.loesche(f["ziel"], f["kennung"])
                    self.db.extern_weg(t["txt"], t["at"], f["ziel"])
                except KalenderFehler as g:
                    fehler.append(f"In {NAMEN[f['ziel']]} hat es nicht geklappt: {g}")
            self.freigaben.protokoll("termin_loeschen", t["txt"][:40], not fehler)
            return Antwort(" ".join(["Der Termin ist gelöscht.", *fehler]), ui=[{"aktion": "termin_weg", "txt": t["txt"], "at": t["at"]}], karte=ZENTRALE["kalender"])
        return self._frage("termin_loeschen", f"Soll ich {t['txt']}, {tag_text(wann, datetime.now())} um {wann:%H:%M} Uhr, löschen?{wo}", los)

    @befehl(r"(?:verschiebe?|verleg(?:e)?) (?:den |meinen )?termin (?P<x>.+?) (?:auf|nach) (?P<r>(?:den |die )?.+)", vorrang=True)
    async def termin_verschieben(self, m):
        t = self._finde_termin(m["x"])
        if not t:
            return Antwort(f"Einen Termin {m['x']} finde ich nicht.", "fehler")
        if t.get("extern"):
            return Antwort(f"{t['txt']} habe nicht ich eingetragen. Verschiebe ihn bitte direkt in deinem Kalender.", "fehler")
        jetzt, alt = datetime.now(), datetime.fromisoformat(str(t["at"]))
        r = re.sub(r"^(?:den|die) ", "", m["r"], flags=re.I)
        if _TAGWORT.search(r):
            neu, _ = zeitpunkt(r, jetzt)
            neu = neu or zeitpunkt(f"{r} um {alt:%H:%M} Uhr", jetzt)[0]     # nur ein Tag: die Uhrzeit bleibt
        else:
            z, _ = zeitpunkt(r if re.search(r"uhr|halb|viertel|:", r, re.I) else r + " Uhr", alt.replace(hour=0, minute=0))
            neu = z and alt.replace(hour=z.hour, minute=z.minute)           # nur eine Uhrzeit: der Tag bleibt
        if not neu or neu <= jetzt:
            return Antwort("Auf wann genau? Sag zum Beispiel: Verschiebe den Termin Zahnarzt auf Freitag um 10 Uhr.", "fehler")
        at, fehler, gut = f"{neu:%Y-%m-%dT%H:%M}", [], []
        for f in self.db.extern(t["txt"], t["at"]):
            try:
                await self.kalenderziel.aendere(f["ziel"], f["kennung"], neu, f["dauer"])
                self.db.extern_weg(t["txt"], t["at"], f["ziel"])
                self.db.extern_neu(t["txt"], at, f["ziel"], f["kennung"], f["dauer"], False)
                gut.append(NAMEN[f["ziel"]])
            except KalenderFehler as g:
                fehler.append(f"In {NAMEN[f['ziel']]} hat es nicht geklappt: {g}")
        self.freigaben.protokoll("termin_verschieben", t["txt"][:40], not fehler)
        text = f"{t['txt']} ist jetzt {tag_text(neu, jetzt)} um {neu:%H:%M} Uhr" + (f", auch in {aufzaehlung(gut)}." if gut else ".")
        return Antwort(" ".join([text, *fehler]), ui=[{"aktion": "termin_aendern", "txt": t["txt"], "alt": t["at"], "at": at}], karte=ZENTRALE["kalender"])

    # --- Warnungen, Downloads, Temperaturen ---------------------------
    @befehl(r"(?:gibt es |sind |liegen )?(?:gerade |aktuell(?:e)? |amtliche |eine? |keine )*(?:un)?wetterwarnung(?:en)?(?: vor)?(?: (?:für|in) (?P<o>.+))?", r"(?:gibt es|kommt|zieht) (?:heute |gerade )?(?:ein )?unwetter(?: auf)?(?: in (?P<o>.+))?", vorrang=True)
    async def warnungen(self, m):
        self._online()
        name = m.groupdict().get("o") or self.k.stadt
        if not name:
            return Antwort("Für welchen Ort? Trag ihn einmal in der Wetterkarte ein, dann merke ich ihn mir.", "frage", karte=ZENTRALE["wetter"], ui=[{"aktion": "ort"}])
        name, breite, laenge = await ort(self.wissen, name)
        w = await hole(self.wissen, breite, laenge)
        q = [{"titel": "Deutscher Wetterdienst", "url": "https://www.dwd.de/warnungen"}]
        if not w:
            return Antwort(f"Für {name} gibt es gerade keine amtlichen Warnungen.", karte=ZENTRALE["wetter"], quellen=q)
        mehr = f" Dazu {'eine weitere' if len(w) == 2 else f'{len(w) - 1} weitere'}." if len(w) > 1 else ""
        text = "\n\n".join(f"### {x['titel'] or x['was']}\n{x['text']}" + (f"\n\n{x['rat']}" if x["rat"] else "") for x in w)
        return Antwort(satz(w[0], name) + mehr, karte=ZENTRALE["wetter"], quellen=q, ui=[{"aktion": "ergebnis", "titel": f"Warnungen für {name}", "text": text}])

    @befehl(r"was (?:habe ich|wurde) (?:zuletzt |als letztes )?(?:heruntergeladen|geladen|gedownloadet)", r"(?:zeig(?:e)? (?:mir )?)?(?:die |meine )?(?:letzten |neuen )?downloads", vorrang=True)
    async def downloads_letzte(self, m):
        d = await asyncio.to_thread(self.downloads.letzte)
        if not d:
            return Antwort("Im Download-Ordner liegt nichts.")
        return Antwort(f"Zuletzt geladen: {aufzaehlung([sprechname(p) for p in d[:3]])}.", ui=[{"aktion": "ergebnis", "titel": "Letzte Downloads", "text": "\n".join(f"- {p.name}" for p in d)}])

    @befehl(r"(?:öffne?|zeig(?:e)?) (?:mir )?(?:den |meinen )?(?:downloads?|download-?\s?ordner|downloadordner)", vorrang=True)
    async def downloads_ordner(self, m):
        await asyncio.to_thread(self.system.oeffne_ordner, self.downloads.ordner)
        return Antwort("Der Download-Ordner ist offen.")

    @befehl(r"(?:wie (?:warm|heiß|heiss) ist (?:mein(?:e)? |der |die |das )?(?P<a>computer|pc|rechner|cpu|prozessor|grafikkarte|gpu|festplatte|ssd|arbeitsspeicher|ram)|"
            r"(?:wie (?:hoch )?(?:ist|sind) |zeig(?:e)? (?:mir )?)?(?:die |meine )?(?:(?P<b>cpu|gpu|prozessor|grafikkarten?|pc|computer|system|ram|arbeitsspeicher|festplatten?|ssd)[- ]?)?temperatur(?:en)?(?: (?:vo[nm]|der|des) (?:meine[mnrs] |de[mr] )?(?P<c>computers?|pcs?|cpu|gpu|prozessors?|grafikkarte|ram|arbeitsspeichers?|festplatte|ssd))?)", vorrang=True)
    async def temperatur(self, m):
        werte = await asyncio.to_thread(self.system.temperaturen)
        x = (m["a"] or m["b"] or m["c"] or "").lower().rstrip("ns") if (m["a"] or m["b"] or m["c"]) else ""
        art = "Prozessor" if x.startswith(("cpu", "prozess")) else "Grafikkarte" if x.startswith(("gpu", "grafik")) else "Festplatte" if x.startswith(("fest", "ssd")) else "Arbeitsspeicher" if x.startswith(("ram", "arbeits")) else ""
        treffer = [(n, t) for n, t in werte if not art or n == art]
        if not treffer:
            fehlt = f"Die Temperatur {'des ' + art + 's' if art in ('Prozessor', 'Arbeitsspeicher') else 'der ' + art}" if art else "Die Temperaturen"
            return Antwort(f"{fehlt} gibt Windows ohne Administratorrechte nicht her. Mit dem kostenlosen LibreHardwareMonitor kann ich sie lesen. Einrichten geht unter Zahnrad, Konten und Geräte, Temperaturen.", "fehler", karte=ZENTRALE["system"])
        heiss = [n for n, t in treffer if t >= heiss_ab(n)]
        text = aufzaehlung([f"{n} {round(t)} °C" for n, t in treffer]) + "."
        if not art and not any(n == "Prozessor" for n, _ in werte):
            text += " Für den Prozessor brauche ich den LibreHardwareMonitor."
        return Antwort(text + (f" {aufzaehlung(heiss)} {'ist' if len(heiss) == 1 else 'sind'} ziemlich heiß." if heiss else ""), karte=ZENTRALE["system"])

    @befehl(r"(?:(?:mach(?:e)?|starte?|führ(?:e)?|prüf(?:e)?|zeig(?:e)?|gib|kannst du|könntest du|ich (?:möchte|will|brauche|hätte gern)) (?:mir |mal |bitte |jetzt )*)?(?:(?:ein(?:en?)?|den|die|das|mein(?:en?)?) )?(?:kurzen |kompletten |kleinen )?"
            r"(?:system|pc|computer|rechner)[- ]?(?:s?check(?:[- ]?up)?|scheck(?:[- ]?up)?|prüfung|überprüfung|diagnose|analyse|test)(?: (?:bitte|mal|jetzt|machen|starten|durchführen|durch|von meinem (?:pc|computer|rechner)))*",
            r"(?:check(?:e)?|prüf(?:e)?|überprüf(?:e)?|untersuch(?:e)?|teste?) (?:mal |bitte |jetzt )*(?:meine?n?|den|das|de[nr]) (?:pc|computer|rechner|system)(?: (?:durch|mal|bitte))*",
            r"(?:ist|läuft) (?:mit )?(?:mein(?:em?)?|der|dem|das) (?:pc|computer|rechner|system) (?:alles )?(?:in ordnung|okay|ok|gesund|gut|rund|normal)", vorrang=True)
    async def systemcheck(self, m):
        """Liest Auslastung, Laufwerke, Temperaturen, Virenschutz, Updates und Plattenzustand. Was nicht prüfbar ist, steht auch so da.
        Liegt der letzte Virenscan über einen Tag zurück, startet ein Schnellscan im Hintergrund."""
        schutz, neu, gesund, cpu, warm, platten, viel = await asyncio.gather(
            asyncio.to_thread(self.system.virenschutz), asyncio.to_thread(self.system.windows_updates), asyncio.to_thread(self.system.festplatten),
            asyncio.to_thread(psutil.cpu_percent, .8), asyncio.to_thread(self.system.temperaturen),
                                                       asyncio.to_thread(laufwerke), asyncio.to_thread(speicherfresser))
        sicher, offen, achtung = [], [], []
        for urteil in (platten_urteil(gesund), schutz_urteil(schutz), update_urteil(neu)):
            {"gut": sicher, "achtung": achtung, "offen": offen}[urteil[0]].append(urteil[1])
        ram, tage, gb = psutil.virtual_memory(), (time.time() - psutil.boot_time()) / 86400, lambda b: f"{b / 2**30:.1f}".replace(".", ",")
        gut = [f"Prozessor {round(cpu)} %"]
        if self.k.gpu is not None:
            gut.append(f"Grafikkarte {self.k.gpu} %")
        gut.append(f"Arbeitsspeicher {round(ram.percent)} %")
        if cpu >= 90:
            achtung.append(f"Der Prozessor ist mit {round(cpu)} % stark ausgelastet.")
        if ram.percent >= 88:
            achtung.append(f"Der Arbeitsspeicher ist zu {round(ram.percent)} % voll." + (f" Am meisten braucht {viel[0][0]}." if viel else ""))
        for n, frei, alles in platten:
            if frei / alles < .1 and frei < 50 * 2**30:
                achtung.append(f"Laufwerk {n} ist fast voll, nur noch {round(frei / 2**30)} GB frei.")
        achtung += [f"{n} ist mit {round(t)} °C ziemlich heiß." for n, t in warm if t >= heiss_ab(n)]
        if tage >= 14:
            achtung.append(f"Der Computer läuft seit {int(tage)} Tagen. Ein Neustart kann nicht schaden.")
        if warm:
            n, t = max(warm, key=lambda x: x[1] - heiss_ab(x[0]))
            gut.append(f"{n} {round(t)} °C")
        kurz = " ".join(achtung[:4]) if achtung else "Dein Computer ist in Ordnung. " + (aufzaehlung(sicher)[:1].upper() + aufzaehlung(sicher)[1:] + ". " if sicher else "") + aufzaehlung(gut) + "."
        if offen:
            kurz += f" Nicht prüfen konnte ich {aufzaehlung(offen)}."
        scan = ""
        if schutz and schutz["defender"] and time.time() - schutz["scan"] > 86400 and not await asyncio.to_thread(self.system.beschaeftigt):
            scan = self._starte_scan()
            kurz += " " + scan
        lauf = f"{int(tage)} Tage" if tage >= 2 else f"{round(tage * 24)} Stunden"
        text = "\n".join(["### Auffällig", *(f"- {x}" for x in achtung or ["Nichts"]),
                          "### Virenschutz", *schutz_zeilen(schutz), *([f"- {scan}"] if scan else []),
                          "### Windows-Updates", *update_zeilen(neu),
                          "### Zustand der Festplatten", *([f"- {p['name']} ({p['art']}, {p['gb']} GB): {ZUSTAND[p['zustand']]}" for p in gesund] if gesund else ["- nicht prüfbar"]),
                          "### Auslastung", f"- Prozessor: {round(cpu)} %", f"- Grafikkarte: {f'{self.k.gpu} %' if self.k.gpu is not None else 'nicht messbar'}",
                          f"- Arbeitsspeicher: {round(ram.percent)} %, {gb(ram.available)} von {gb(ram.total)} GB frei",
                          "### Freier Platz", *([f"- {n}: {round(f / 2**30)} von {round(a / 2**30)} GB frei" for n, f, a in platten] or ["- nicht messbar"]),
                          "### Temperaturen", *([f"- {n}: {round(t)} °C" for n, t in warm] or ["- nicht messbar"]),
                          *([] if any(n == "Prozessor" for n, _ in warm) else ["- Prozessor: dafür brauche ich den LibreHardwareMonitor (Zahnrad, Konten und Geräte)"]),
                          *(["### Größte Speichernutzer", *(f"- {n}: {gb(b)} GB" for n, b in viel)] if viel else []),
                          "### Laufzeit", f"- Seit dem letzten Start: {lauf}"])
        return Antwort(kurz, karte=ZENTRALE["system"], ui=[{"aktion": "ergebnis", "titel": "Systemcheck", "text": text}])

    def _starte_scan(self) -> str:
        if self._scan and not self._scan.done():
            return "Ein Virenscan läuft schon, ich melde mich, wenn er fertig ist."

        async def los():
            try:
                x = await asyncio.to_thread(self.system.virenscan)
            except Exception:
                x = "fehler"
            self.freigaben.protokoll("virenscan", x, x != "fehler")
            if self.melde:
                self.melde(Antwort({"sauber": "Der Virenscan ist fertig. Es wurde nichts gefunden.",
                                    "fund": "Achtung, der Virenscan hat etwas gefunden. Öffne bitte die Windows-Sicherheit und sieh dort unter Schutzverlauf nach."}
                                   .get(x, "Der Virenscan hat nicht geklappt. Starte ihn bitte in der Windows-Sicherheit unter Viren- und Bedrohungsschutz."),
                                   "fertig" if x == "sauber" else "fehler"))
        self._scan = asyncio.create_task(los())
        return "Einen Virenscan habe ich gestartet, ich melde mich, wenn er fertig ist."

    @befehl(r"(?:(?:mach(?:e)?|starte?|führ(?:e)?) (?:mal |bitte )*(?:einen? |den )?)?(?:schnellen )?viren[- ]?(?:scan|check|prüfung|test|suche)(?: (?:starten|machen|durchführen|durch))?",
            r"(?:prüf(?:e)?|überprüf(?:e)?|scann?(?:e)?|untersuch(?:e)?|check(?:e)?) (?:mal |bitte )*(?:(?:meinen|den) (?:pc|computer|rechner)|mein system|das system) (?:nach|auf) (?:viren|schadsoftware|malware|trojaner)",
            r"(?:hab(?:e)? ich|hat mein (?:pc|computer|rechner)|sind auf meinem (?:pc|computer|rechner)) (?:einen |irgendwelche )?(?:viren|virus|trojaner|schadsoftware)", vorrang=True)
    async def viren(self, m):
        s = await asyncio.to_thread(self.system.virenschutz)
        if not s:
            return Antwort("Den Virenschutz kann ich hier nicht abfragen.", "fehler")
        art, satz_ = schutz_urteil(s)
        satz_ = satz_ if art == "achtung" else f"{s['name']} ist aktiv."
        if not s["defender"]:
            return Antwort(satz_ + (f" Einen Scan startest du direkt in {s['name']}." if s["an"] else ""), "fertig" if art == "gut" else "fehler")
        return Antwort(f"{satz_} {self._starte_scan()}")

    @befehl(r"(?:(?:gibt es|habe ich|sind|stehen) (?:noch )?(?:neue |offene |irgendwelche )?)?windows[- ]?updates?(?: (?:da|offen|aus|prüfen|verfügbar|an))?", r"(?:prüf(?:e)?|such(?:e)?|check(?:e)?|schau) (?:mal |bitte )*(?:nach |die )?(?:neuen? )?windows[- ]?updates?",
            r"ist (?:mein )?windows (?:noch )?(?:aktuell|auf dem neuesten stand)", vorrang=True)
    async def updates(self, m):
        u = await asyncio.to_thread(self.system.windows_updates)
        art, satz_ = update_urteil(u)
        if art == "offen":
            return Antwort("Die Windows-Updates kann ich hier nicht abfragen.", "fehler")
        return Antwort("Windows ist aktuell, es wartet kein Update." if art == "gut" else satz_, ui=[{"aktion": "ergebnis", "titel": "Windows-Updates", "text": "\n".join(update_zeilen(u))}])

    @befehl(r"(?:wie gesund sind|wie geht es) (?:meinen?|den?|die) (?:festplatten?|ssds?|laufwerken?|laufwerke)", r"(?:festplatten?|ssd|laufwerks?)[- ]?(?:zustand|check|gesundheit|prüfung|test)",
            r"(?:zustand|gesundheit) (?:der|meiner) (?:festplatten?|ssds?|laufwerke)", r"(?:prüf(?:e)?|überprüf(?:e)?|check(?:e)?|teste?) (?:mal |bitte )*(?:meine|die) (?:festplatten?|ssds?|laufwerke)", vorrang=True)
    async def plattenzustand(self, m):
        p = await asyncio.to_thread(self.system.festplatten)
        if not p:
            return Antwort("Den Zustand der Festplatten kann ich hier nicht abfragen.", "fehler")
        art, satz_ = platten_urteil(p)
        return Antwort(satz_[:1].upper() + satz_[1:].rstrip(".") + ".", ui=[{"aktion": "ergebnis", "titel": "Zustand der Festplatten", "text": "\n".join(f"- {x['name']} ({x['art']}, {x['gb']} GB): {ZUSTAND[x['zustand']]}" for x in p)}])

    # --- Kontakte und Anrufe ------------------------------------------
    def _kontakt(self, name: str) -> dict | None:
        name = re.sub(r"^(?:mein(?:e[nmr]?)?|de[nrm]|die|bei)\s+", "", name.strip(), flags=re.I)
        k = max(self.db.kontakte(), key=lambda k: max(aehnlich(name, k["name"]), .9 if name.lower() in k["name"].lower().split() else 0), default=None)
        return k if k and max(aehnlich(name, k["name"]), .9 if name.lower() in k["name"].lower().split() else 0) >= .75 else None

    @befehl(r"(?:ruf(?:e)?|klingel(?:e)?) (?:mal )?(?:bei )?(?P<x>.+?) (?P<w>(?:über|per|mit|auf) (?:whatsapp|whats app) )?(?:mal )?an", r"(?:ruf(?:e)?) (?P<w2>über whatsapp|per whatsapp) (?P<x>.+?) an", r"(?:telefoniere?|anruf(?:en)?) (?:mit |bei |an )?(?P<x>.+)", r"wähl(?:e)? (?P<x>[\d +/()-]{3,})", r"(?P<x>.+?) anrufen", vorrang=True)
    async def anrufen(self, m):
        g = m.groupdict()
        x, wa = g["x"].strip(), bool(g.get("w") or g.get("w2"))
        if re.match(r"(?:mich|uns)\b", x, re.I):
            return None
        n = nummer(x)
        name = x if not n else ""
        if not n:
            k = self._kontakt(x)
            if not k:
                return Antwort(f"Die Nummer von {x} kenne ich nicht. Sag zum Beispiel: Speichere die Nummer von {x}: 0171 und so weiter.", "fehler")
            n, name = k["nummer"], k["name"]
        if n in ("110", "112", "+49110", "+49112"):
            return Antwort("Wähle im Notfall bitte direkt am Telefon. Von hier aus ist ein Anruf nicht zuverlässig.", "fehler")

        async def los():
            wo = []
            if wa:
                await asyncio.to_thread(self.system.oeffne_whatsapp, international(n))
                wo.append("Der Chat ist in WhatsApp offen. Tippe dort oben auf den Hörer.")
            else:
                if self.telefon.chat:
                    try:
                        await self.telefon.sende_kontakt(name or n, international(n))
                        wo.append("Die Nummer liegt auf deinem Handy. Einmal antippen, dann wählt es.")
                    except TelefonFehler:
                        pass
                if not wo or not getattr(self, "vom_handy", False):
                    await asyncio.to_thread(self.system.oeffne_anruf, n)
                    wo.insert(0, "Die Nummer steht in deiner Telefon-App. Klicke dort auf Anrufen.")
            self.freigaben.protokoll("anruf", name or "Nummer", True)
            return Antwort(" ".join(wo))
        return self._frage("anruf", f"Soll ich {name + ', ' if name else ''}{n} {'in WhatsApp öffnen' if wa else 'anrufen'}?", los)

    @befehl(r"(?:speichere?|merke? dir|notiere?) (?:dir )?(?:die |den )?(?:telefon|handy)?(?:nummer|kontakt) (?:von |für )?(?P<n>[^\d+]+?):? (?:ist |lautet )?(?P<t>\+?[\d /()-]{4,})", vorrang=True)
    async def kontakt_neu(self, m):
        n, name = nummer(m["t"]), m["n"].strip(" :,")
        if not n or not name:
            return Antwort("Diese Nummer verstehe ich nicht. Sag zum Beispiel: Speichere die Nummer von Lisa: 0171 2345678.", "fehler")
        name = (name[:1].upper() + name[1:])[:80]
        self.db.kontakt_neu(name, n)
        self.freigaben.protokoll("kontakt", "gespeichert", True)
        return Antwort(f"Gespeichert: {name}, {n}.")

    @befehl(r"(?:wie (?:ist|lautet)|was ist|zeig(?:e)? (?:mir )?) ?(?:die )?(?:telefon|handy)?nummer von (?P<x>.+)", vorrang=True)
    async def kontakt_zeigen(self, m):
        k = self._kontakt(m["x"])
        return Antwort(f"{k['name']}: {k['nummer']}.") if k else Antwort(f"Die Nummer von {m['x']} kenne ich nicht.", "fehler")

    @befehl(r"(?:lösche?|entferne?) (?:den |die )?(?:kontakt|(?:telefon|handy)?nummer von) (?P<x>.+)", vorrang=True)
    async def kontakt_loeschen(self, m):
        k = self._kontakt(m["x"])
        if not k:
            return Antwort(f"Den Kontakt {m['x']} gibt es nicht.", "fehler")

        async def los():
            ok = self.db.kontakt_weg(k["id"])
            self.freigaben.protokoll("kontakt_loeschen", "", ok)
            return Antwort(f"{k['name']} ist gelöscht.")
        return self._frage("kontakt_loeschen", f"Soll ich den Kontakt {k['name']} löschen?", los)

    @befehl(r"(?:zeig(?:e)? (?:mir )?)?(?:meine |alle )?kontakte", vorrang=True)
    async def kontakte(self, m):
        n = len(self.db.kontakte())
        return Antwort(f"Ich kenne {'einen Kontakt' if n == 1 else f'{n} Kontakte'}." if n else "Noch keine Kontakte. Du kannst sie hier eintragen oder aus einer Datei laden.", ui=[{"aktion": "kontakte"}])

    # --- Smartphone ---------------------------------------------------
    @befehl(r"(?:(?:schicke?|sende)(?: mir)?|schreibe? mir) (?:das |die |meine[n]? |eine nachricht )?(?P<x>.*?)\s*(?:auf|an|aufs|zum) (?:das |mein |meinem )?(?:handy|smartphone|telefon)(?::)?(?P<y> .+)?", vorrang=True)
    async def aufs_handy(self, m):
        if not self.telefon.chat:
            return Antwort("Dein Smartphone ist noch nicht verbunden. Das geht im Zahnrad unter Konten und Geräte.", "fehler")
        x, y = (m["x"] or "").strip(" :,"), (m["y"] or "").strip(" :,")
        klein = x.lower()
        if "einkauf" in klein or "aufgaben" in klein or "to do" in klein or "todo" in klein:
            offen = [str(a.get("txt", "")) for a in self.k.aufgaben if not a.get("done")]
            if "einkauf" in klein:
                offen = [o.removeprefix("Einkauf: ") for o in offen if o.startswith("Einkauf: ")]
            text = "\n".join(f"• {o}" for o in offen)
        elif "termine" in klein or "kalender" in klein:
            jetzt = f"{datetime.now():%Y-%m-%dT%H:%M}"
            t = sorted((t for t in self.k.termine if str(t.get("at", "")) >= jetzt), key=lambda t: t["at"])[:12]
            text = "\n".join(f"• {datetime.fromisoformat(t['at']):%d.%m. %H:%M} {t['txt']}" for t in t)
        elif "notizen" in klein:
            text = "\n".join(f"• {n['text']}" for n in self.db.notizen()[:15])
        else:
            text = self.wortlaut(y) if y else x[:1].upper() + x[1:]
            if not text or klein in ("das", "es", "nachricht"):
                return Antwort("Was soll ich dir schicken? Sag zum Beispiel: Schick mir die Einkaufsliste aufs Handy.", "fehler")
        if not text:
            return Antwort("Da steht gerade nichts drin.", "fehler")
        try:
            await self.telefon.sende(text)
        except TelefonFehler as f:
            raise Nichts(str(f)) from f
        self.freigaben.protokoll("handy", "gesendet", True)
        return Antwort("Ist auf deinem Handy.")

    # --- MCP ----------------------------------------------------------
    @befehl(r"(?:welche |zeig(?:e)? (?:mir )?(?:die |meine )?)?(?:mcp|m c p)(?:[- ]?(?:server|werkzeuge|verbindungen))?(?: sind verbunden| gibt es| habe ich)?", vorrang=True)
    async def mcp_liste(self, m):
        server = [s for s in self.e.mcp_server if s.an]
        if not server:
            return Antwort("Es ist noch kein MCP-Server eingetragen. Das geht im Zahnrad unter Konten und Geräte.")
        w = await self.mcp.werkzeuge(server, neu=True)
        teile = [f"{s.name} mit {n} {'Werkzeug' if n == 1 else 'Werkzeugen'}" for s in server if s.name not in self.mcp.fehler for n in [sum(x.server == s.name for x in w)]]
        kaputt = [f"{n} geht nicht: {f}" for n, f in self.mcp.fehler.items() if any(s.name == n for s in server)]
        text = "\n\n".join(f"### {s.name}\n" + ("\n".join(f"- **{x.name}**: {x.beschreibung[:160]}" for x in w if x.server == s.name) or self.mcp.fehler.get(s.name, "keine Werkzeuge")) for s in server)
        return Antwort(" ".join([f"Verbunden: {aufzaehlung(teile)}." if teile else "", *kaputt]).strip(), "fertig" if teile else "fehler", ui=[{"aktion": "ergebnis", "titel": "MCP-Server", "text": text}])
