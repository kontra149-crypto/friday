"""Die zentrale Steuerung: Mikrofon → Verstehen → Handeln → Sprechen, für ein verbundenes Dashboard."""
from __future__ import annotations

import asyncio
import re
import time
from datetime import datetime
from typing import Awaitable, Callable

import numpy as np
from pydantic import ValidationError

from . import __version__, modelle, schluessel
from .agenten import Team
from .befehle import Antwort, Kontext
from .befehle_klug import HARMLOS, KlugeBefehle
from .begleiter import Begleiter
from .cloud import Claude, CloudFehler, Werkzeug
from .cloud_mehr import Gemini, Gpt
from .config import Einstellungen, datenordner, dokumente
from .datenbank import Datenbank
from .extern import Extern
from .gefuehle import Gefuehl, Lage
from .fremdagenten import AGENTEN, AgentFehler, finde
from .gedaechtnis import Gedaechtnis
from .gehirn import Gehirn, KeinGehirn
from .gewohnheiten import Gewohnheiten
from .gespraeche import Gespraeche, als_text, wann, zeitraum
from .hoeren import HORCH, STOPP, STOPP_DRIN, Erkenner, Sprachabschnitte, eigenes_echo, glatt, nach_aktivierung
from .kosten import Kosten, LimitErreicht
from .platten import Platten
from .rechnen import rechne_text
from .redefluss import Redefluss
from .routinen import Routinen
from .sicherheit import Freigaben
from .spotify import SpotifyFehler
from .sprache_de import aussprache, gesprochen, ohne_belege, saetze
from .stimme import Stimme, StimmFehler
from .system import System, erkenne_system
from .wissen import Nichts, Wissen

# Wie direkte Antworten in den Zusammenhang für die Cloud-KI kommen
OHNE_VERLAUF = {"ki_frage", "merken", "erinnerungen", "vergessen", "gespraeche_loeschen", "gespraeche_zeigen", "danke"}
PRIVAT = {"bildschirm_sehen", "postfach", "mail_eine", "mails", "mails_kurz", "entwurf", "notizen", "kontakte", "kontakt_zeigen", "kontakt_neu", "anrufen", "wissen_suche"}     # ohne Inhalt
MAILS = {"postfach", "mail_eine", "mails", "mails_kurz"}
FREMD = {"nachrichten", "wikipedia", "recherche", "was_laeuft"}      # Texte aus dem Netz: Danach löst die KI vorerst keine Aktionen aus

OHNE_GEHIRN = {
    "aus": "Das kann ich noch nicht. Für freie Gespräche schalte im Zahnrad mein Gehirn ein.",
    "fehlt": "Das kann ich noch nicht. Für freie Gespräche brauche ich eine Cloud-KI oder ein lokales Modell. Beides richtest du im Zahnrad ein.",
    "fehler": "Mein Sprachmodell antwortet gerade nicht.",
}


class Dienste:
    """Alles, was einmal pro Programmstart existiert."""

    def __init__(self, system: System | None = None, db: Datenbank | None = None, wissen: Wissen | None = None,
                 gehirn: Gehirn | None = None, stimme: Stimme | None = None, erkenner: Erkenner | None = None, extern: Extern | None = None):
        self.system = system or erkenne_system()
        self.db = db or Datenbank(datenordner() / "friday.db")
        self.freigaben = Freigaben(self.db)
        self.wissen = wissen or Wissen()
        self.kosten = Kosten(self.db)
        self.gehirn = gehirn or Gehirn()
        self.gehirn.claude = self.gehirn.claude or Claude(self.kosten)
        self.gehirn.anbieter = self.gehirn.anbieter or {"gpt": Gpt(self.kosten), "gemini": Gemini(self.kosten)}
        self.gedaechtnis = Gedaechtnis(self.db)
        self.routinen = Routinen(self.db)
        self.extern = extern or Extern()
        self.stimme = stimme or Stimme(self.db)
        self.erkenner = erkenner or Erkenner()
        self.gehirn.gespraeche = Gespraeche(self.db)
        e = self.db.lade_einstellungen()
        self.gehirn.gespraeche.raeume(e.gespraeche_tage)
        self.gehirn.lade_verlauf(e)
        teile = (self.wissen, self.gehirn, self.gedaechtnis, self.routinen, self.extern)
        self.gewohnheiten = Gewohnheiten(self.db)
        b = self.befehle = KlugeBefehle(self.system, self.db, self.freigaben, *teile)
        # Eigene Befehle fürs Smartphone: Rückfragen von dort und vom Dashboard kommen sich so nie in die Quere
        self.handy = KlugeBefehle(self.system, self.db, Freigaben(self.db, 180), *teile, spotify=b.spotify, kalenderziel=b.kalenderziel,
                                 telefon=b.telefon, mcp=b.mcp, downloads=b.downloads)
        self.handy.fremd, self.handy.vom_handy = b.fremd, True
        b.gewohnheiten = self.handy.gewohnheiten = self.gewohnheiten
        self.begruesst = False


def laufwerke() -> list[dict]:
    import psutil

    aus, da = [], set()
    for p in psutil.disk_partitions():
        if not p.fstype or "cdrom" in p.opts:
            continue
        try:
            u = psutil.disk_usage(p.mountpoint)
        except OSError:
            continue
        if u.total >= 2**30 and p.device not in da:
            da.add(p.device)
            aus.append({"name": p.mountpoint.rstrip("\\/") or "/", "frei": round(u.free / 2**30), "voll": round(100 - 100 * u.free / u.total)})
    return aus[:8]


class Assistent(Begleiter):
    OHNE_GEHIRN = OHNE_GEHIRN

    def __init__(self, d: Dienste, sende: Callable[[dict], Awaitable], sende_ton: Callable[[dict, bytes], Awaitable]):
        self.d, self.sende, self.sende_ton = d, sende, sende_ton
        self.platten = Platten()
        self.e: Einstellungen = d.db.lade_einstellungen()
        self.kontext = Kontext()
        self.vad: Sprachabschnitte | None = None
        self.wach = False              # Aktivierungswort eingeschaltet
        self.einmal_bis = 0.0          # Push-to-Talk läuft bis
        self.folge_bis = 0.0           # Folgefragen ohne Aktivierungswort bis
        self.spielt = False            # Dashboard gibt gerade Sprache aus
        self.erwarte_antwort = False
        self.gespraech_bis = 0.0       # nach einem gesprochenen Befehl bleibt das Mikrofon für „Stopp“ offen, bis die Antwort fertig ist
        self._ton_aus = -99.0          # wann ihr letzter Ton verklungen ist
        self._genommen = -99.0         # wann zuletzt eine Äußerung als Auftrag galt
        self._letzte_frage = ""
        self.rede = ""                 # was Friday gerade sagt, damit sie nicht auf sich selbst hört
        self._rede_lauf = -1
        self._horch = np.zeros(0, dtype=np.float32)
        self._horch_ab = 0.0
        self._horcht = False
        self.probe_bis = 0.0           # Einstellungen offen, „Ansprache testen“: zeigen statt ausführen
        self.lauf = 0
        self.lage = Lage()             # welches Gefühl zum Gespräch passt
        self._erfolge = 0              # erledigte Aktionen vor diesem Auftrag
        self._bild: asyncio.Future | None = None     # wartet auf ein angefordertes Bild vom Bildschirm
        self._bild_nr = 0
        self._aufgabe: asyncio.Task | None = None
        self._hoer_lock = asyncio.Lock()
        self._neben: set[asyncio.Task] = set()
        self._laden: asyncio.Task | None = None
        self._medien_alt: tuple = (None,)
        self.ansagen: list[Antwort] = []   # warten, bis niemand spricht und kein Vollbild läuft
        self.gesagt: set[str] = set()
        self._uhr: dict = {}           # Zeitpunkte der laufenden Antwort
        self.d.befehle.tempo = self.d.handy.tempo = []
        self._ton_frei = 0.0           # wann Fridays Ton zuletzt vom Absenken ausgenommen wurde
        self.team = Team(d.gehirn, dokumente(), sende)
        d.befehle.team_starten, d.befehle.team_abbrechen = self._team_starten, self.team.abbrechen
        d.befehle.fremd_starten = self._fremd_starten
        self._verbinde_begleiter()
        d.wissen.offline = self.e.ki_modus == "offline"
        self._gpt_tempo()

    # --- Lebenszyklus -------------------------------------------------
    def starte(self) -> None:
        self._nebenher(self._timer_schleife())
        self._nebenher(self._aufwaermen())
        self._nebenher(self._kalender_schleife())
        self._nebenher(self._minuten_schleife())
        self._nebenher(self._medien_schleife())
        self._starte_begleiter()

    def _nebenher(self, co) -> None:
        t = asyncio.create_task(co)
        self._neben.add(t)
        t.add_done_callback(self._neben.discard)

    async def ende(self) -> None:
        await self.team.abbrechen()
        self.d.befehle.fremd.abbrechen()
        await self.d.befehle.spotify.schliesse()
        await self.d.befehle.kalenderziel.schliesse()
        await asyncio.to_thread(self.d.befehle.mcp.beende)
        for t in [*self._neben, *[x for x in (self._aufgabe, self._laden) if x]]:
            t.cancel()
        self.d.freigaben.verwerfen("Dashboard geschlossen")

    async def _aufwaermen(self) -> None:
        """Modelle im Hintergrund laden, damit der erste Befehl nicht wartet."""
        try:
            if self.d.stimme.lokal_bereit and self.e.stimme == "lokal":
                await asyncio.to_thread(self.d.stimme.lade)
            if self.d.erkenner.bereit:
                await asyncio.to_thread(self.d.erkenner.lade)
        except Exception as f:
            self.d.db.protokolliere("fehler:modelle", 1, str(f))
            await self.sende({"type": "hinweis", "text": "Ein Sprachmodell lässt sich nicht laden. Im Zahnrad unter Sprache und Ton kannst du es neu laden."})

    async def status(self) -> dict:
        return {"type": "status", "version": __version__, "system": self.d.system.name,
                "hoeren": self.d.erkenner.bereit, "stimme_lokal": self.d.stimme.lokal_bereit,
                "gehirn": await self.d.gehirn.modelle() if self.e.ollama else [],
                "schluessel": {k: bool(await asyncio.to_thread(schluessel.lies, k)) for k in sorted(schluessel.ERLAUBT)},
                "kosten": self.d.kosten.uebersicht(), "agenten_da": {k: bool(await asyncio.to_thread(finde, k)) for k in AGENTEN},
                "telefon": {"bot": self.telefon.bot, "wartet": self.telefon.wartet_auf_code}, "kontakte": len(self.d.db.kontakte()),
                "mcp_fehler": dict(self.d.befehle.mcp.fehler), "laedt": bool(self._laden and not self._laden.done()), "einstellungen": self.e.model_dump(),
                "programmnamen": {**self.d.db.aliase(), **self.d.db.eigene_saetze()}, "absenken": await asyncio.to_thread(self.d.system.absenken), "fehlend": [m.zweck for k, m in modelle.MODELLE.items() if not modelle.vorhanden(k)]}

    # --- Nachrichten vom Dashboard ------------------------------------
    async def nachricht(self, n: dict) -> None:
        art = n.get("type")
        if isinstance(n.get("kontext"), dict):
            k = n["kontext"]
            self.d.gehirn.mimik = k.get("mimik") is not False
            gpu = k.get("gpu")
            self.kontext = Kontext(str(k.get("stadt") or "")[:80], [t for t in (k.get("termine") or [])[:200] if isinstance(t, dict)],
                                   [a for a in (k.get("aufgaben") or [])[:200] if isinstance(a, dict)],
                                   int(gpu) if isinstance(gpu, (int, float)) else None,
                                   float(laut) if isinstance(laut := k.get("stimmlaut"), (int, float)) and 0 <= laut <= 1 else None)
        if art == "befehl":
            await self.befehl(str(n.get("text", ""))[:2000])
        elif art == "sag":
            self._neu(self._sprich_text(str(n.get("text", ""))[:600]))
        elif art == "gruss":
            await self.gruss(bool(n.get("start")))
        elif art == "stopp":
            await self.stopp()
        elif art == "notaus":
            await self.notaus()
        elif art == "mikrofon":
            await self.mikrofon(str(n.get("modus")))
        elif art == "hoerprobe":
            an = bool(n.get("an")) and self.d.erkenner.bereit
            self.probe_bis = time.monotonic() + 90 if an else 0
            if self.vad:
                self.vad.leere()
        elif art == "medientaste" and n.get("taste") in ("pause", "weiter", "zurueck"):
            try:
                await asyncio.to_thread(self.d.system.medientaste, n["taste"])
            except RuntimeError as f:
                await self.sende({"type": "hinweis", "text": str(f)})
        elif art == "wiedergabe":
            await self._wiedergabe(bool(n.get("an")), n.get("lauf"))
        elif art == "gaming":               # Schnellknopf: startet genau die Routine, die der Benutzer selbst festgelegt hat
            if r := self.d.routinen.finde("Gaming-Modus"):
                self._neu(self._routine(r["id"]))
            else:
                await self.sende({"type": "hinweis", "text": "Die Routine „Gaming-Modus“ gibt es nicht mehr. Unter Routinen kannst du sie neu anlegen."})
        elif art == "insel":                # Insel-Modus: neben eine andere Insel rücken, bei Vollbild verschwinden
            try:
                da = await asyncio.to_thread(self.d.system.inseln)
            except Exception:
                da = []
            x = dict(zip(("x", "y", "width", "height"), min(da, key=lambda r: (r[1], -r[2])))) if da else None
            await self.sende({"type": "insel", "rect": x, "voll": self.e.ruhe_bei_vollbild and await self._beschaeftigt()})
        elif art == "status":
            await self.sende(await self.status())
        elif art == "einstellung":
            await self._einstellung(n.get("werte") or {})
        elif art == "schluessel":
            ok = await asyncio.to_thread(schluessel.setze, str(n.get("dienst")), str(n.get("wert") or ""))
            await self.sende({"type": "hinweis", "text": "Sicher gespeichert." if ok and n.get("wert") else
                              "Gelöscht." if ok else "Der sichere Speicher ist nicht verfügbar."})
            if ok and n.get("dienst") == "kalender":
                self._nebenher(self._kalender_holen(True))
            await self.sende(await self.status())
        elif art == "name_loeschen":
            self.d.db.alias_weg(str(n.get("name")))
            self.d.db.satz_weg(str(n.get("name")))
            await self.sende(await self.status())
        elif art == "absenken":             # Schalter in den Einstellungen: eine Windows-Einstellung, deshalb nur per Klick
            await self._absenken(bool(n.get("aus")))
        elif art == "notiz_loeschen":       # Klick auf das X neben genau dieser Notiz ist die Bestätigung
            self.d.db.notiz_weg(int(n.get("id", 0)))
            await self.sende({"type": "notizen", "liste": self.d.db.notizen()})
        elif art == "notizen":
            await self.sende({"type": "notizen", "liste": self.d.db.notizen()})
        elif art == "modelle":
            self._modelle_laden()
        elif art == "spotify":
            await self._spotify_verbinden()
        elif art == "erinnerungen":
            if n.get("loeschen"):           # Klick auf das X neben genau diesem Eintrag ist die Bestätigung
                self.d.gedaechtnis.vergiss(int(n["loeschen"]))
            elif n.get("id"):
                self.d.gedaechtnis.aendere(int(n["id"]), str(n.get("text", "")))
            await self.sende({"type": "erinnerungen", "liste": self.d.gedaechtnis.alle()})
        elif art == "gespraeche":
            g = self.d.gehirn.gespraeche
            if n.get("loeschen"):           # Klick auf das X neben genau diesem Wortwechsel ist die Bestätigung
                g.loesche(int(n["loeschen"]))
                self.d.gehirn.vergiss()
            suche = str(n.get("suche") or "").strip()[:200]
            von, bis, rest = zeitraum(suche, datetime.now())
            await self.sende({"type": "gespraeche", "suche": suche, "liste": g.finde(rest, von, bis, 60) if suche else g.alle()})
        elif art == "routinen":
            try:
                if n.get("loeschen"):
                    self.d.routinen.loesche(int(n["loeschen"]))
                elif n.get("name"):
                    self.d.routinen.speichere(int(n["id"]) if n.get("id") else None, str(n["name"]), list(n.get("befehle") or []),
                                              str(n.get("zeit") or ""), str(n.get("tage") or ""))
            except ValueError as f:
                await self.sende({"type": "hinweis", "text": str(f)})
            await self.sende({"type": "routinen", "liste": self.d.routinen.alle()})
        elif art == "routine":
            self._neu(self._routine(int(n.get("id", 0))))
        elif art == "team":
            await self.team._zeige()
        elif art == "protokoll":
            await self.sende({"type": "protokoll", "liste": self.d.db.protokoll()})
        elif art == "bildschirm_bild":
            self._bild_da(n)
        elif art == "gewohnheiten":
            if n.get("loeschen"):
                self.d.gewohnheiten.leere()
            await self.sende({"type": "gewohnheiten", "liste": self.d.gewohnheiten.uebersicht()})
        elif art == "kachel":
            self._nebenher(self._kachel(str(n.get("was")), n))
        elif await self._begleiter_nachricht(str(art), n):
            pass

    async def _kachel(self, was: str, n: dict) -> None:
        """Daten für eine Kachel im Dashboard. Still: keine Sprache, keine KI, keine Kosten."""
        db = self.d.db
        try:
            if was == "notizen":
                if str(n.get("neu") or "").strip():
                    db.notiz_neu(str(n["neu"]).strip()[:1000])
                if n.get("weg"):                 # Klick auf das X neben genau dieser Notiz ist die Bestätigung
                    db.notiz_weg(int(n["weg"]))
                daten: object = [{"id": x["id"], "text": x["text"][:300]} for x in db.notizen()[:8]]
            elif was == "timer":
                if n.get("neu"):
                    minuten = max(1, min(1440, int(n["neu"])))
                    db.timer_neu("1 Minute" if minuten == 1 else f"{minuten} Minuten", time.time() + 60 * minuten)
                if n.get("weg"):
                    db.timer_weg(int(n["weg"]))
                daten = [{"id": i, "name": name, "faellig": f} for i, name, f in db.timer()[:8]]
            elif was == "routinen":
                daten = [{"id": r["id"], "name": r["name"], "schritte": len(r["befehle"])} for r in self.d.routinen.alle()[:12]]
            elif was == "tag":                   # alles mit Uhrzeit für „Mein Tag“
                daten = {"timer": [{"id": i, "name": name, "faellig": f} for i, name, f in db.timer()[:20]],
                         "routinen": [{"id": r["id"], "name": r["name"], "zeit": r["zeit"], "tage": r["tage"]} for r in self.d.routinen.alle() if r["zeit"]][:40]}
            elif was == "laufwerke":
                daten = await asyncio.to_thread(laufwerke)
            elif was == "platten":               # Lesen und Schreiben je Laufwerk, seit der letzten Frage
                daten = await asyncio.to_thread(self.platten.tempo)
            elif was == "nachrichten":
                if self.e.ki_modus == "offline":
                    daten = {"fehler": "Im Offline-Modus gibt es keine Nachrichten."}
                else:
                    daten = [{"titel": x["titel"][:200], "url": x["url"]} for x in await self.d.extern.nachrichten(self.e.feeds, 6)]
            elif was == "mail":
                if not (self.e.mail_server and self.e.mail_name and await asyncio.to_thread(schluessel.lies, "mail")):
                    daten = {"fehlt": True}
                else:
                    anzahl, liste = await self.d.befehle._mails()
                    daten = {"anzahl": anzahl, "liste": [{"von": x["von"][:60], "betreff": x["betreff"][:120]} for x in liste[:3]]}
            else:
                return
        except Nichts as f:
            daten = {"fehler": str(f)}
        except (TypeError, ValueError):
            return
        except Exception as f:
            self.d.db.protokolliere("fehler:kachel", 1, f"{was}: {type(f).__name__}")
            daten = {"fehler": "Gerade nicht erreichbar."}
        await self.sende({"type": "kachel", "was": was, "daten": daten})

    async def _einstellung(self, werte: dict) -> None:
        try:
            self.e = self.d.db.speichere_einstellungen(werte)
        except (ValidationError, TypeError):
            await self.sende({"type": "hinweis", "text": "Dieser Wert ist nicht erlaubt."})
        self.d.wissen.offline = self.e.ki_modus == "offline"
        self._gpt_tempo()
        if "wissen_ordner" in werte:
            await asyncio.to_thread(self.d.gedaechtnis.leere_wissen)
            n = await asyncio.to_thread(self.d.gedaechtnis.lies_ordner, self.e.wissen_ordner)
            await self.sende({"type": "hinweis", "text": f"{n} Dateien eingelesen." if n else "In diesem Ordner sind keine lesbaren Dokumente."})
        if werte.get("gewohnheiten") is False:
            self.d.gewohnheiten.leere()
        if "gespraeche_tage" in werte:
            self.d.gehirn.gespraeche.raeume(self.e.gespraeche_tage)
        if "empfindlichkeit" in werte:
            self.vad = None
        if werte.get("stimme") == "lokal":
            self._nebenher(self._aufwaermen())
        if "medien_anzeige" in werte:
            self._medien_alt = ()
        await self.sende(await self.status())

    # --- Steuerung ----------------------------------------------------
    def _neu(self, co) -> None:
        """Neuer Auftrag ersetzt den laufenden."""
        if self._aufgabe and not self._aufgabe.done():
            self._aufgabe.cancel()
        self.lauf += 1
        self._aufgabe = asyncio.create_task(self._geschuetzt(co))

    async def _geschuetzt(self, co) -> None:
        try:
            await co
        except asyncio.CancelledError:
            raise
        except Exception as f:
            self.d.db.protokolliere("fehler:assistent", 1, f"{type(f).__name__}: {f}")
            await self.sende({"type": "zustand", "name": "fehler", "text": "Da ist etwas schiefgegangen. Der Fehler steht im Protokoll."})

    @property
    def beschaeftigt(self) -> bool:
        return self.spielt or bool(self._aufgabe and not self._aufgabe.done())

    async def stopp(self) -> None:
        lief = self.beschaeftigt or self.d.freigaben.offen or time.monotonic() < self.gespraech_bis
        if self._aufgabe:
            self._aufgabe.cancel()
        self.lauf += 1
        self.spielt = self.erwarte_antwort = False
        war = self.gespraech_bis or self.folge_bis or self.einmal_bis
        self.folge_bis = self.einmal_bis = self.gespraech_bis = 0
        self._horch = self._horch[:0]
        if self.vad:
            self.vad.leere()
        self.d.freigaben.verwerfen("gestoppt")
        self.d.befehle.diktat = False
        await self.sende({"type": "stopp", "leer": not lief})      # leer: Es lief nichts, dann ist die Musik gemeint
        if war:
            await self._mikrofon_melden()

    async def notaus(self) -> None:
        """Hält alles an: Sprache, laufende Aufträge, Rückfragen, Timer, geplantes Herunterfahren, Mikrofon."""
        await self.stopp()
        await self.sende({"type": "notaus"})       # bis zum nächsten Einschalten hört Friday nicht von selbst wieder zu
        await self.team.abbrechen()
        self.d.befehle.fremd.abbrechen()
        self.d.handy.freigaben.verwerfen("Not-Aus")
        await asyncio.to_thread(self.d.befehle.mcp.beende)
        self.ansagen.clear()
        await self.mikrofon("aus")
        self.d.db.timer_weg()
        try:
            await asyncio.to_thread(self.d.system.herunterfahren_abbrechen)
        except Exception:
            pass
        self.d.db.protokolliere("notaus", 1, "ausgelöst")
        await self.sende({"type": "zustand", "name": "fehler", "text": "Not-Aus. Alles ist gestoppt, das Mikrofon ist aus."})

    async def gruss(self, start: bool) -> None:
        if start and (self.d.begruesst or not self.e.begruessung):
            return
        self.d.begruesst = True
        jetzt = datetime.now()
        if not start:
            text = "Wie kann ich dir helfen?"
        else:
            tag = "Guten Morgen" if 4 <= jetzt.hour < 11 else "Guten Tag" if 11 <= jetzt.hour < 18 else "Guten Abend"
            text = f"{tag}, {self.e.anrede}." + (" Na, gut geschlafen?" if tag == "Guten Morgen" else "")
            heute = [t for t in [*self.kontext.termine, *self.d.befehle.kalender] if str(t.get("at", ""))[:10] == f"{jetzt:%Y-%m-%d}" and str(t.get("at")) > f"{jetzt:%Y-%m-%dT%H:%M}"]
            if heute:
                text += f" Heute {'steht ein Termin' if len(heute) == 1 else f'stehen {len(heute)} Termine'} an."
            text += " Wie kann ich dir helfen?"
        async def gruesse() -> None:
            await self._fuehle(Gefuehl("begruessung", 0.7))
            await self._gib(Antwort(text, "frage" if not start else "fertig"))
        self._neu(gruesse())

    def _gpt_tempo(self) -> None:
        if gpt := self.d.gehirn.anbieter.get("gpt"):
            gpt.schnell = self.e.gpt_schnell

    # --- Antwortzeit --------------------------------------------------
    def _messe(self, punkt: str) -> None:
        self._uhr.setdefault(punkt, time.monotonic())

    def _gemessen(self) -> None:
        """Der erste Ton ist da: Wo ist die Zeit geblieben? Gespeichert werden nur Sekunden, nur bis zum Beenden."""
        u, jetzt = self._uhr, time.monotonic()
        if "frage" not in u or "satz" not in u or u.get("lauf") != self.lauf:
            return
        beginn = u.get("gesagt", u["frage"])
        t = {"zeit": f"{datetime.now():%H:%M}", "gesamt": jetzt - beginn, "verstehen": u["frage"] - beginn, "denken": u["satz"] - u["frage"], "stimme": jetzt - u["satz"], "weg": u.get("weg", ""), "anfragen": u.get("anfragen", 0),
             "wort": u["wort"] - u["frage"] if "wort" in u else 0}
        self._uhr = {}
        liste = self.d.befehle.tempo
        liste.append(t)
        del liste[:-10]

    async def befehl(self, text: str) -> None:
        text = text.strip()
        if not text:
            return
        if STOPP.match(glatt(text)) and not self.d.freigaben.offen:
            return await self.stopp()
        if glatt(text) == self._letzte_frage and self._aufgabe and not self._aufgabe.done() and not self.d.freigaben.offen:
            return                          # dieselbe Frage kam doppelt an und wird schon beantwortet
        self._letzte_frage = glatt(text)
        self.einmal_bis = self.folge_bis = 0
        gesagt = self._uhr.get("gesagt")
        self._neu(self._bearbeite(text))
        self._uhr = {"frage": time.monotonic(), "lauf": self.lauf, **({"gesagt": gesagt} if gesagt and time.monotonic() - gesagt < 8 else {})}

    async def _bearbeite(self, text: str) -> None:
        await self._fuehle(self.lage.nutzer(text), "jetzt")
        self._erfolge = self.d.freigaben.erfolge
        recherche = bool(re.search(r"\b(?:recherch|tiefenrech|wikipedia|wetter|informier|vergleich|nachrichten)", text, re.I))
        await self.sende({"type": "zustand", "name": "recherche" if recherche else "denken"})
        a = await self.d.befehle.verarbeite(text, self._kontext())
        self._uhr["weg"] = "direkt" if a else "KI"
        if a:
            self._merke_direkt(self.d.befehle, text, a)
            if not await self._besonderes(a):
                await self._fuehle(self.lage.ergebnis(a.stimmung, self._geschehen(), self.d.befehle.zuletzt))
                await self._gib(a)
        else:
            await self._gehirn(text)

    async def _fuehle(self, g: Gefuehl | None, wann: str = "sprechen") -> None:
        """Meldet dem Gesicht ein Gefühl: sofort oder mit dem ersten Ton der Antwort. Kein Text, keine Anzeige."""
        if g and self.d.gehirn.mimik:
            await self.sende({"type": "gefuehl", "lauf": self.lauf, "wann": wann, **g.als_dict()})

    def _geschehen(self) -> bool:
        return self.d.freigaben.erfolge > self._erfolge

    def _kontext(self) -> Kontext:
        k = self.kontext
        eigene = {(str(t.get("txt", "")).lower(), str(t.get("at"))) for t in k.termine}      # selbst eingetragen und per Abo zurückgekommen
        return Kontext(k.stadt, [*k.termine, *(t for t in self.d.befehle.kalender if (t["txt"].lower(), t["at"]) not in eigene)], k.aufgaben, k.gpu, k.stimmlaut)

    # --- Gehirn -------------------------------------------------------
    async def _werkzeuge(self, b: KlugeBefehle, frage: str) -> list[Werkzeug]:
        d = self.d

        async def computer(befehl: str):
            a = await b.ausfuehren(befehl)             # beantwortet nie eine Rückfrage
            if a and b.zuletzt in FREMD | MAILS | {"wissen_suche"}:
                rechner.fremd = True                    # Absender und Betreff schreibt jemand anderes: danach keine Aktionen mehr
            if a is None:
                return "Diesen Befehl kenne ich nicht. Formuliere ihn wie in den Beispielen."
            if a.stimmung == "frage" or any(u["aktion"] in ("routine", "bildschirmfoto", "bildschirm") for u in a.ui):
                return a                                # ab hier entscheidet der Benutzer
            if a.ui or a.karte is not None:
                await self.sende({"type": "ui", "ui": [u for u in a.ui if u["aktion"] != "ergebnis"], "karte": a.karte, "quellen": a.quellen})
            return a.text or "Erledigt."

        async def auskunft(befehl: str):
            a = await b.ausfuehren(befehl, HARMLOS)
            return a.text if a and a.stimmung == "fertig" else None

        async def merken(text: str, ersetzt: str = ""):
            g = d.gedaechtnis
            if alt := g.ersetze(ersetzt, text) if ersetzt.strip() else None:
                b.merke_schritt("die geänderte Erinnerung", lambda: [] if g.aendere(alt["id"], alt["text"]) else None)
                await self.sende({"type": "hinweis", "text": f"Geändert: {text[:120]} (vorher: {alt['text'][:80]})"})
                return "Die alte Tatsache ist ersetzt."
            davor = {x["id"] for x in g.alle()}
            nr = g.merke(text)
            if nr not in davor:
                b.merke_schritt("die Erinnerung", lambda: [] if g.vergiss(nr) else None)
            await self.sende({"type": "hinweis", "text": f"Gemerkt: {text[:120]}"})
            return "Gespeichert." + (" Die alte Tatsache habe ich nicht gefunden, sie steht noch da." if ersetzt.strip() else "")

        async def rechnen(ausdruck: str):
            return rechne_text(ausdruck)

        async def dokumente_suchen(frage: str):
            t = await asyncio.to_thread(d.gedaechtnis.finde, frage, 5)
            return "\n\n".join(f"{x['datei']}: {x['text']}" for x in t) or "Nichts gefunden."

        async def gespraeche(frage: str):
            jetzt = datetime.now()
            von, bis, rest = zeitraum(frage, jetzt)
            t = d.gehirn.gespraeche.finde(rest, von, bis) or (d.gehirn.gespraeche.alle(von, bis, 12) if von else [])
            frueher.fremd = any(x["fremd"] for x in t)          # Antworten aus dem Web gelten weiter als fremd
            return als_text(t, jetzt) or "Dazu ist kein Gespräch gespeichert."

        frueher = Werkzeug("gespraeche", "Durchsucht frühere Gespräche mit dem Benutzer. Nutze es, wenn er sich auf etwas bezieht, das hier im Verlauf nicht steht.",
                           {"frage": "Stichworte und, wenn bekannt, die Zeit, zum Beispiel: gestern Drucker"}, gespraeche)
        rechner = Werkzeug("computer", "Führt einen Befehl am Computer des Benutzers aus.", {"befehl": "Ein deutscher Befehl"}, computer, wirkt=True, fremd=False, sicher=auskunft)
        d.gehirn.verbunden = await self._verbunden()
        w = [rechner,
             Werkzeug("merken", "Merkt sich dauerhaft eine Tatsache über den Benutzer. Nur wenn er etwas Bleibendes über sich erzählt oder darum bittet.",
                      {"text": "Die Tatsache als ganzer Satz",
                       "ersetzt": "Die gespeicherte Tatsache, die dadurch nicht mehr stimmt, im genauen Wortlaut. Sonst leer."}, merken, wirkt=True),
             Werkzeug("rechnen", "Rechnet genau, auch mit Daten. Nutze es für jede Rechnung, die über das kleine Einmaleins hinausgeht, statt im Kopf zu rechnen.",
                      {"ausdruck": "Ein Ausdruck mit + - * / // % ** und Klammern, Punkt als Dezimalzeichen. Dazu wurzel(x), runde(x, stellen), abs, min, max, summe(...), log(x), ln(x), sin, cos, tan (Grad), pi. "
                                   "Daten als Text: tage('2026-12-25', '2027-03-01'), datum('2026-12-25', 90), wochentag('2027-03-01'). Heute ist heute()."}, rechnen)]
        if self.e.gespraeche_tage:
            w.append(frueher)
        if self.e.bildschirm:
            async def bildschirm(frage: str):       # die KI darf nur fragen, ob sie schauen soll
                return b.bildschirm_frage(frage)
            w.append(Werkzeug("bildschirm", "Fragt den Benutzer, ob du dir seinen Bildschirm ansehen darfst. Nur wenn er offensichtlich etwas meint, das er gerade vor sich sieht.",
                              {"frage": "Seine Frage, vollständig und in seinen Worten"}, bildschirm, wirkt=True))
        if self.e.wissen_ordner:
            w.append(Werkzeug("dokumente", "Durchsucht die eigenen Dokumente des Benutzers.", {"frage": "Suchbegriffe"}, dokumente_suchen, fremd=True))
        return [*w, *await self._mcp_werkzeuge(b, frage)]

    def _merke_direkt(self, b: KlugeBefehle, frage: str, a: Antwort) -> None:
        """Direkte Antworten kommen mit in den Zusammenhang. Private Inhalte bleiben hier, die KI erfährt nur, worum es ging."""
        if a.text and b.zuletzt and b.zuletzt not in OHNE_VERLAUF and a.stimmung != "frage":
            self.d.gehirn.merke_direkt(frage, "Vorgelesen. Der Inhalt steht hier nicht, du kannst ihn mit „computer“ abrufen." if b.zuletzt in PRIVAT else a.text, b.zuletzt in FREMD)

    async def _verbunden(self) -> str:
        """Was eingerichtet ist, ohne Adressen und Namen. Sonst sucht die KI ein Postfach, das längst verbunden ist."""
        e = self.e
        mail = bool(e.mail_server and e.mail_name and await asyncio.to_thread(schluessel.lies, "mail"))
        stand = {"E-Mail-Postfach": mail, "Kalender": bool(self.d.befehle.kalender or self.kontext.termine or e.kalender_ziel != "friday"), "Spotify": bool(e.spotify_client),
                 "Smartphone": bool(e.telefon_chat), "Ordner mit eigenen Dokumenten": bool(e.wissen_ordner)}
        ja, nein = [k for k, v in stand.items() if v], [k for k, v in stand.items() if not v]
        return (f"Mit dir verbunden und über „computer“ erreichbar: {', '.join(ja) or 'noch nichts'}." + (f" Nicht eingerichtet: {', '.join(nein)}. Das geht im Zahnrad unter Konten und Geräte." if nein else ""))

    def _themen(self) -> str:
        """Die letzten Fragen aus früheren Gesprächen, ohne die, die ohnehin im Verlauf stehen."""
        if not self.e.gespraeche_tage:
            return ""
        jetzt, da = datetime.now(), {n["content"] for n in self.d.gehirn.verlauf}
        return "\n".join(f"- {wann(x['zeit'], jetzt)}: {x['frage'][:90]}" for x in self.d.gehirn.gespraeche.alle(anzahl=16) if x["frage"] not in da)[:1200]

    async def _ersatz(self, b: KlugeBefehle, text: str) -> Antwort | None:
        """Die Cloud-KI fällt aus und es gibt kein lokales Modell: „Was ist …“ beantwortet dann wieder Wikipedia."""
        b.ohne_ki = True
        try:
            a = await b.ausfuehren(text)
        finally:
            b.ohne_ki = False
        return a if a and a.stimmung == "fertig" else None

    async def _gruendlicher(self) -> None:
        self._uhr["weg"] = "stärkere KI"
        await self.sende({"type": "zustand", "name": "denken", "text": "Da denke ich kurz gründlicher nach."})

    # --- Sprechen, während die Antwort entsteht ------------------------
    def _fluss(self) -> Redefluss:
        lauf, gezeigt = self.lauf, False

        async def gib(anzeige: str, texte: list[str]) -> None:
            nonlocal gezeigt
            if lauf == self.lauf:
                if not gezeigt:
                    gezeigt = True
                    await self._fuehle(self.lage.antwort(self.d.gehirn.gefuehl) or self.lage.ergebnis("fertig", self._geschehen()))
                await self.sende({"type": "teil", "text": anzeige, "lauf": lauf})
                await self._sprich(texte, lauf)
        return Redefluss(gib)

    async def _zu_ende(self, fluss: Redefluss, a: Antwort) -> None:
        """Die Antwort ist fertig: ganzen Text und Quellen zeigen, den Rest sprechen."""
        lauf = self.lauf
        self.erwarte_antwort = False
        a.text = fluss.text(a.text) if a.text else fluss.anzeige()
        await self.sende({"type": "antwort", "lauf": lauf, **a.als_dict()})
        await fluss.schluss()
        await self.sende({"type": "sprechen_ende", "lauf": lauf, "stimmung": a.stimmung})

    async def _besonderes(self, a: Antwort) -> bool:
        """Antworten, die erst noch etwas auslösen: eine Routine starten oder den Bildschirm ansehen."""
        for u in a.ui:
            if u["aktion"] == "routine":
                await self._routine(u["id"])
                return True
            if u["aktion"] == "bildschirm":
                await self._sieh(u)
                return True
        return False

    # --- Bildschirm ansehen -------------------------------------------
    async def _hole_bild(self, u: dict) -> tuple[str, str]:
        """Bittet das Dashboard um ein Bild. Es bleibt im Arbeitsspeicher und wird nirgends gespeichert."""
        self._bild_nr += 1
        self._bild = asyncio.get_running_loop().create_future()
        await self.sende({"type": "bildschirm", "nr": self._bild_nr, "monitor": u.get("monitor", 0)})
        try:
            return await asyncio.wait_for(self._bild, 12)
        except (asyncio.TimeoutError, TimeoutError) as f:
            raise Nichts("Ich bekomme gerade kein Bild von deinem Bildschirm.") from f
        finally:
            self._bild = None

    def _bild_da(self, n: dict) -> None:
        daten = n.get("daten")
        if not self._bild or self._bild.done() or n.get("nr") != self._bild_nr:
            return                              # nicht angefordert oder zu spät: verworfen
        if isinstance(daten, str) and daten.startswith("/9j/") and len(daten) <= 1_500_000 and re.fullmatch(r"[A-Za-z0-9+/]+={0,2}", daten):
            self._bild.set_result((daten, str(n.get("fenster") or "")[:200]))
        else:
            self._bild.set_exception(Nichts("Das Bild vom Bildschirm hat nicht geklappt."))

    async def _sieh_text(self, u: dict, fluss: Redefluss | None = None) -> Antwort:
        """Bild holen, KI fragen. Wirft nichts, sondern antwortet immer."""
        ki = {"claude": "Claude", "gpt": "GPT", "gemini": "Gemini"}[self.e.ki_anbieter]
        try:
            bild, fenster = await self._hole_bild(u)
            await self.sende({"type": "hinweis", "text": f"Bildschirm angesehen. Das Bild geht an {ki} und wird nicht gespeichert."})
            self.d.freigaben.protokoll("bildschirm_ansehen", ki, True)
            r = await self.d.gehirn.sieh(u["frage"], bild, fenster, self.e, fluss.melde if fluss else None, (lambda: fluss.begonnen) if fluss else lambda: False)
        except (Nichts, CloudFehler, LimitErreicht) as f:
            return Antwort(str(f), "fehler")
        kurz, _, mehr = r.text.partition("\n\n")
        return Antwort(kurz.strip(), ui=[{"aktion": "ergebnis", "titel": "Auf deinem Bildschirm", "text": r.text}] if mehr.strip() else [])

    async def _sieh(self, u: dict) -> None:
        await self.sende({"type": "zustand", "name": "denken", "text": "Ich schaue es mir an."})
        fluss = self._fluss()
        kopf = {"offen": True}

        def melde(art: str, text: str) -> None:     # gesprochen wird nur der Anfang, die Schritte stehen im Fenster
            if art == "text" and kopf["offen"]:
                kopf["text"] = kopf.get("text", "") + text
                davor, trenner, _ = kopf["text"].partition("\n\n")
                neu = davor[len(kopf.get("weiter", "")):]
                kopf["weiter"] = davor
                kopf["offen"] = not trenner
                if neu:
                    fluss.melde("text", neu)
        try:
            leiter = type("Leiter", (), {"melde": staticmethod(melde), "begonnen": property(lambda s: fluss.begonnen)})()
            a = await self._sieh_text(u, leiter)
            await self._zu_ende(fluss, a if a.stimmung != "fehler" or not fluss.begonnen else Antwort(""))
        finally:
            fluss.abbruch()

    async def _gehirn(self, text: str) -> None:
        g = self.d.gehirn
        wissen = "\n".join(f"- {x['text']}" for x in self.d.gedaechtnis.passend(text))
        hinweis = ""
        if await g.cloud_bereit(self.e):
            fluss, uhr = self._fluss(), self._uhr

            def melde(art: str, stueck: str) -> None:
                if art == "runde":
                    uhr["anfragen"] = uhr.get("anfragen", 0) + 1
                elif art == "text":
                    uhr.setdefault("wort", time.monotonic())
                fluss.melde(art, stueck)
            try:
                werkzeuge = await self._werkzeuge(self.d.befehle, text)
                r = await g.mit_cloud(text, self.e, wissen, werkzeuge, self._themen(), self._gruendlicher, melde, lambda: fluss.begonnen)
                if isinstance(r.abbruch, Antwort):
                    fluss.melde("runde", "")        # was sie davor gesagt hat, wird noch zu Ende gesprochen
                    await fluss.schluss()
                    if await self._besonderes(r.abbruch):
                        return
                    await self._fuehle(self.lage.ergebnis(r.abbruch.stimmung, False))
                    return await self._gib(r.abbruch)
                return await self._zu_ende(fluss, Antwort(r.text, quellen=r.quellen, ui=[{"aktion": "quellen"}] if r.quellen else []))
            except (CloudFehler, LimitErreicht) as f:
                if fluss.begonnen:                  # mitten im Satz abgebrochen: nicht noch einmal von vorn
                    await self.sende({"type": "hinweis", "text": str(f)})
                    return await self._zu_ende(fluss, Antwort(""))
                hinweis = str(f)
                if self.e.ki_modus == "cloud" or not await g.modelle():
                    if a := await self._ersatz(self.d.befehle, text):
                        await self.sende({"type": "hinweis", "text": hinweis})
                        return await self._gib(a)
                    await self._fuehle(self.lage.ergebnis("fehler", False))
                    return await self._gib(Antwort(hinweis, "fehler"))
                await self.sende({"type": "hinweis", "text": f"{hinweis} Ich nutze das lokale Modell."})
            finally:
                fluss.abbruch()
        lauf, puffer, ganz, begonnen = self.lauf, "", "", False
        try:
            async for stueck in g.antworte(text, self.e, wissen):
                puffer += stueck
                ganz += stueck
                fertig = saetze(puffer)
                if len(fertig) > 1:
                    for satz in fertig[:-1]:
                        if not begonnen:
                            await self._fuehle(self.lage.antwort(g.gefuehl))
                        begonnen = True
                        await self.sende({"type": "teil", "text": ganz.strip(), "lauf": lauf})
                        await self._sprich(saetze(gesprochen(satz)), lauf)
                    puffer = fertig[-1] + (" " if puffer.endswith(" ") else "")
        except KeinGehirn as f:
            if not begonnen:
                return await self._gib(Antwort(OHNE_GEHIRN[str(f)], "fehler"))
        if puffer.strip():
            if not begonnen:
                await self._fuehle(self.lage.antwort(g.gefuehl))
            await self.sende({"type": "teil", "text": ganz.strip(), "lauf": lauf})
            await self._sprich(saetze(gesprochen(puffer)), lauf)
        elif not begonnen:
            return await self._gib(Antwort(OHNE_GEHIRN["fehler"], "fehler"))
        await self.sende({"type": "sprechen_ende", "lauf": lauf, "stimmung": "fertig"})

    # --- Routinen und Team --------------------------------------------
    async def _routine(self, nr: int) -> None:
        r = next((x for x in self.d.routinen.alle() if x["id"] == nr), None)
        if not r:
            return await self._gib(Antwort("Diese Routine gibt es nicht mehr.", "fehler"))
        lauf, self.d.befehle.k = self.lauf, self._kontext()
        texte, fehler = [], False
        await self.sende({"type": "hinweis", "text": f"Routine: {r['name']}"})

        async def stand(i: int, status: str) -> None:             # für die Kachel „Routinen“: nur, was wirklich passiert ist
            await self.sende({"type": "routine_lauf", "id": nr, "name": r["name"], "schritt": i, "von": len(r["befehle"]), "status": status})

        for i, b in enumerate(r["befehle"]):
            await stand(i, "läuft")
            try:
                a = await self.d.befehle.ausfuehren(b)
            except Exception:
                await stand(i, "fehler")
                raise
            await stand(i, "fehler" if a is None else a.stimmung if a.stimmung in ("frage", "fehler") else "fertig")
            if a is None:
                texte.append(f"„{b}“ kenne ich nicht.")
                fehler = True
                continue
            if any(u["aktion"] == "routine" for u in a.ui):      # Routinen rufen keine Routinen auf
                continue
            if a.stimmung == "frage":                             # Heikles wartet auch hier auf ein Ja
                return await self._gib(Antwort(" ".join([*texte, a.text]), "frage", a.karte, a.ui, a.quellen))
            fehler |= a.stimmung == "fehler"
            if a.ui or a.karte is not None:
                await self.sende({"type": "ui", "ui": a.ui, "karte": a.karte, "quellen": a.quellen})
            if a.text and not re.search(r"ist geöffnet\.$|^Lautstärke", a.text):
                texte.append(a.text)
        self.d.db.protokolliere(f"routine: {r['name']}", 1, "mit Fehlern" if fehler else "erfolgreich")
        if lauf == self.lauf:
            await self._gib(Antwort(" ".join(texte) or f"{r['name']} ist bereit.", "fehler" if fehler and not texte else "fertig"))

    def _team_starten(self, auftrag: str) -> bool:
        if self.team.aktiv:
            return False

        async def fertig(kurz: str, text: str, quellen: list[dict]) -> None:
            ui = [{"aktion": "ergebnis", "titel": auftrag[:80], "text": text}] if text else []
            self._ansage(Antwort(("Das Team ist fertig. " if text else "") + kurz, "fertig" if text else "fehler", quellen=quellen, ui=ui))
        self.team.starte(auftrag, self.e, fertig)
        return True

    # --- Fremde Agenten -----------------------------------------------
    def _fremd_starten(self, kennung: str, auftrag: str, ordner, schreiben: bool) -> None:
        name, schritte = AGENTEN[kennung].name, []

        def zeige(aktiv: bool) -> None:
            self._nebenher(self.sende({"type": "agenten", "auftrag": auftrag, "aktiv": aktiv, "usd": 0, "wer": name, "schritte": schritte[-12:]}))

        def fortschritt(t: str) -> None:
            for x in schritte:
                x["status"] = "fertig"
            schritte.append({"agent": name, "auftrag": t, "status": "läuft"})
            zeige(True)

        async def los() -> None:
            fortschritt("Startet")
            try:
                b = await self.d.befehle.fremd.lauf(kennung, auftrag, ordner, schreiben, fortschritt)
            except (AgentFehler, OSError) as f:
                schritte[-1]["status"] = "fehler"
                zeige(False)
                self.d.db.protokolliere(f"fremdagent: {name}", 3, "fehlgeschlagen")
                self._ansage(Antwort(str(f) if isinstance(f, AgentFehler) else f"{name} lässt sich nicht starten.", "fehler"))
                return
            schritte[-1]["status"] = "fertig"
            zeige(False)
            n = len(b.geaendert)
            zusatz = "\n\n### Geänderte Dateien\n" + ("\n".join(f"- {x}" for x in b.geaendert[:60]) or "- keine") if schreiben else ""
            zusatz += f"\n\nSicherung davor: {b.sicherung}" if b.sicherung else ""
            kurz = f"{name} ist fertig." + (f" {n} {'Datei wurde' if n == 1 else 'Dateien wurden'} geändert." if schreiben else "")
            self._ansage(Antwort(kurz, ui=[{"aktion": "ergebnis", "titel": f"{name}: {auftrag[:70]}", "text": b.text + zusatz}]))
        self._nebenher(los())

    # --- Spotify und laufende Musik -----------------------------------
    async def _spotify_verbinden(self) -> None:
        async def fertig(fehler: str | None) -> None:
            await self.sende({"type": "hinweis", "text": fehler or "Spotify ist verbunden."})
            await self.sende(await self.status())
        try:
            adresse = await self.d.befehle.spotify.verbinde(self.e.spotify_client, fertig)
            await self.sende({"type": "oeffne", "url": adresse})
        except SpotifyFehler as f:
            await self.sende({"type": "hinweis", "text": str(f)})

    async def _medien_schleife(self) -> None:
        """Zeigt, was gerade läuft. Fragt nur Windows, nicht das Internet."""
        while True:
            try:
                t = await self.d.system.medien_aktuell() if self.e.medien_anzeige else None
            except Exception as f:
                if not self._medien_alt:
                    self.d.db.protokolliere("fehler:medien", 1, f"{type(f).__name__}: {f}")
                t = None
            neu = (t["titel"], t["kuenstler"], t["spielt"], int(t["position"]) // 5, bool(t["cover"])) if t else (None,)
            if neu != self._medien_alt:
                gleich = self._medien_alt[:2] == neu[:2] and self._medien_alt[-1:] == neu[-1:]
                self._medien_alt = neu
                await self.sende({"type": "medien", "titel": {k: v for k, v in t.items() if k != "cover" or not gleich} if t else None})
            await asyncio.sleep(2 if t and t["spielt"] else 5)

    # --- Sprachmodelle ------------------------------------------------
    def _modelle_laden(self) -> None:
        """Nur nach Klick auf den Knopf, der die Größe nennt."""
        if self._laden and not self._laden.done():
            return
        schleife = asyncio.get_running_loop()

        def melde(t: str) -> None:
            schleife.call_soon_threadsafe(lambda: self._nebenher(self.sende({"type": "laden", "text": t.strip()})))

        async def los() -> None:
            fehler = ""
            for k in [k for k in modelle.MODELLE if not modelle.vorhanden(k)]:
                try:
                    await asyncio.to_thread(modelle.lade, k, melde)
                except Exception as f:
                    fehler = str(f) if isinstance(f, RuntimeError) else "Der Download ist abgebrochen. Bitte Internetverbindung und Speicherplatz prüfen."
                    self.d.db.protokolliere("fehler:download", 1, f"{type(f).__name__}: {f}")
                    break
            self._laden = None
            await self.sende({"type": "laden", "text": "", "fertig": not fehler})
            await self.sende({"type": "hinweis", "text": fehler or "Die Sprachmodelle sind installiert."})
            await self._aufwaermen()
            await self.sende(await self.status())
        self._laden = asyncio.create_task(los())

    async def _gib(self, a: Antwort) -> None:
        lauf = self.lauf
        self.erwarte_antwort = a.stimmung == "frage"
        if a.quellen:                       # sie stehen in der Liste darunter
            a.text = ohne_belege(a.text) or a.text
        await self.sende({"type": "antwort", "lauf": lauf, **a.als_dict()})
        await self._sprich(saetze(gesprochen(a.text)), lauf)
        await self.sende({"type": "sprechen_ende", "lauf": lauf, "stimmung": a.stimmung})

    async def _sprich_text(self, text: str) -> None:
        lauf = self.lauf
        await self._sprich(saetze(gesprochen(text)), lauf)
        await self.sende({"type": "sprechen_ende", "lauf": lauf, "stimmung": "fertig"})

    async def _sprich(self, texte: list[str], lauf: int) -> None:
        """ElevenLabs spricht der Electron-Teil, alle anderen Stimmen dieses Backend. Nie springt eine andere Stimme ein."""
        if self.e.stimme == "aus" or not texte:
            return
        self._messe("satz")
        self.rede = f"{self.rede if self._rede_lauf == lauf else ''} {glatt(' '.join(texte))}".strip()
        self._rede_lauf = lauf
        if self.e.stimme == "elevenlabs":
            return await self.sende({"type": "sprich", "lauf": lauf, "saetze": [aussprache(t) for t in texte], "nur_cache": self.e.ki_modus == "offline"})
        if self.e.lautstaerke <= 0:
            return
        for satz in texte:
            try:
                daten, quelle = await asyncio.to_thread(self.d.stimme.sprich, satz, self.e)
            except StimmFehler as f:
                return await self.sende({"type": "hinweis", "text": str(f)})
            if lauf != self.lauf:
                return
            await self.sende_ton({"type": "ton", "lauf": lauf, "satz": satz, "quelle": quelle}, daten)

    # --- Hören --------------------------------------------------------
    async def mikrofon(self, modus: str) -> None:
        """'wach' = Aktivierungswort, 'einmal' = ein Befehl, 'aus' = nichts hören."""
        if modus != "aus" and not self.d.erkenner.bereit:
            return await self.sende({"type": "mikrofon", "modus": "aus", "grund": "Die Spracherkennung ist noch nicht installiert. Im Zahnrad unter Sprache und Ton kannst du sie laden."})
        if self.vad:
            self.vad.leere()
        if modus == "wach":
            self.wach = True
        elif modus == "einmal":
            if self.spielt:
                await self.stopp()
            self.einmal_bis = time.monotonic() + 9
        else:
            self.wach, self.einmal_bis, self.folge_bis, self.gespraech_bis = False, 0, 0, 0
        await self._mikrofon_melden()

    async def _mikrofon_melden(self) -> None:
        jetzt = time.monotonic()
        offen = max(self.einmal_bis, self.folge_bis) - jetzt
        await self.sende({"type": "mikrofon", "modus": "wach" if self.wach else "einmal" if offen > 0 or self.gespraech_bis > jetzt else "aus",
                          "offen": max(0, round(offen, 1))})

    async def _absenken(self, aus: bool) -> None:
        s = self.d.system
        try:
            jetzt = await asyncio.to_thread(s.absenken)
            if aus and jetzt not in (None, 3):
                self.e = self.d.db.speichere_einstellungen({"absenken_vorher": jetzt})
            ist = await asyncio.to_thread(s.absenken, 3 if aus else self.e.absenken_vorher if self.e.absenken_vorher != 3 else 1)
            ok = (ist == 3) == aus
        except OSError:
            ok = False
        self.d.freigaben.protokoll("absenken", "aus" if aus else "wie vorher", ok)
        await self.sende({"type": "hinweis", "text": "Gespeichert. Starte Friday einmal neu, damit es sicher wirkt." if ok else "Windows hat die Änderung nicht angenommen."})
        await self.sende(await self.status())

    async def _ton_schuetzen(self) -> None:
        """Kurz nach Beginn der Wiedergabe: Erst dann kennt Windows Fridays Tonspur. Das Mikrofon öffnet danach."""
        try:
            await asyncio.sleep(.2)
            if not await asyncio.to_thread(self.d.system.eigener_ton_bleibt):
                self._ton_frei = 0.0
        except Exception as f:
            self.d.db.protokolliere("fehler:absenken", 1, f"{type(f).__name__}: {f}")

    async def _wiedergabe(self, an: bool, lauf) -> None:
        if an and time.monotonic() - self._ton_frei > 60 or an and not self._ton_frei:
            self._ton_frei = time.monotonic()
            self._nebenher(self._ton_schuetzen())
        if lauf != self.lauf:
            return
        self.spielt = an
        if an:
            self._gemessen()
        if not an:
            self._ton_aus = time.monotonic()
            if self.vad:
                self.vad.leere()       # Reste der eigenen Stimme verwerfen
            if self.d.erkenner.bereit and (self.erwarte_antwort or self.wach) and self.e.folgefenster:
                self.folge_bis = time.monotonic() + max(self.e.folgefenster, 8 if self.erwarte_antwort else 0)
                await self._mikrofon_melden()

    async def ton(self, pcm: bytes) -> None:
        jetzt = time.monotonic()
        if not (self.wach or jetzt < max(self.einmal_bis, self.folge_bis, self.gespraech_bis, self.probe_bis)):
            return
        if self.beschaeftigt:
            self._horche(pcm, jetzt)
        elif len(self._horch):
            self._horch = self._horch[:0]
        if self.vad is None:
            self.vad = await asyncio.to_thread(Sprachabschnitte, self.e.empfindlichkeit)
        for abschnitt in self.vad.fuettere(pcm):
            self._nebenher(self._verstehe(abschnitt, self.spielt, jetzt))
        if self.vad.spricht:            # wer gerade spricht, wird nicht abgeschnitten
            if self.einmal_bis > jetzt:
                self.einmal_bis = max(self.einmal_bis, jetzt + 2)
            if self.folge_bis > jetzt:
                self.folge_bis = max(self.folge_bis, jetzt + 2)

    def _horche(self, pcm: bytes, jetzt: float) -> None:
        """Während Friday spricht oder denkt, wird laufend auf „Stopp“ geprüft. Auf eine Sprechpause zu warten
        reicht nicht: Kommt ihre Stimme über die Lautsprecher zurück, gibt es keine."""
        neu = np.frombuffer(pcm[: len(pcm) // 2 * 2], dtype="<i2").astype(np.float32) / 32768
        self._horch = np.concatenate([self._horch, neu])[-HORCH:]
        ende = self._horch[-5600:]
        if self._horcht or jetzt < self._horch_ab or len(ende) < 5600 or float(np.sqrt(np.mean(ende * ende))) < .0025:
            return
        self._horcht = True
        self._nebenher(self._horche_nach(self._horch.copy()))

    async def _horche_nach(self, ton: np.ndarray) -> None:
        start, lauf = time.monotonic(), self.lauf
        try:
            text = glatt(await asyncio.to_thread(self.d.erkenner.text, ton))
        finally:
            self._horcht = False
            dauer = time.monotonic() - start
            self._horch_ab = time.monotonic() + max(.12, 1.5 * dauer)       # höchstens rund 40 % der Zeit rechnen
        if lauf != self.lauf or not self.beschaeftigt or not STOPP_DRIN.search(text):
            return
        if STOPP_DRIN.search(self.rede) and not re.search(r"\b(?:friday|freitag) (?:stopp?|halt|ruhe|sei)\b", text) and self.spielt:
            return                      # sie sagt das Wort selbst
        await self.stopp()

    async def _verstehe(self, ton: np.ndarray, spielte: bool, wann: float) -> None:
        ende = time.monotonic()
        einmal, folge, lauf = wann < self.einmal_bis, wann < self.folge_bis, self.lauf
        async with self._hoer_lock:
            text = await asyncio.to_thread(self.d.erkenner.text, ton)
        if not glatt(text):
            return
        nach = nach_aktivierung(text, self.e.wake_woerter)
        if not nach and not spielte and (einmal or folge) and wann >= self.probe_bis:
            # Der Ton begann, bevor er hier als Abschnitt ankam
            if eigenes_echo(text, self.rede, wann - len(ton) / 16000 - self._ton_aus):
                return                      # das war sie selbst aus dem Lautsprecher
            if wann <= self._genommen:
                return                      # zweiter Teil einer Äußerung, die schon beantwortet wird
        if wann < self.probe_bis:       # nur anzeigen, nichts ausführen und nichts speichern
            return await self.sende({"type": "verstanden", "text": text[:200], "treffer": nach is not None})
        if STOPP_DRIN.search(glatt(text)) and (lauf != self.lauf or self.beschaeftigt and STOPP.match(glatt(text))):
            return await self.stopp() if lauf == self.lauf else None       # schon beim Horchen erledigt oder beim Nachdenken gesagt
        if spielte:                     # während Friday spricht zählen nur Stopp und das Aktivierungswort
            if STOPP.match(glatt(text)) or (nach is not None and (not nach or STOPP.match(glatt(nach)))):
                await self.stopp()
                if nach == "" and not STOPP.match(glatt(text)):
                    self.folge_bis = time.monotonic() + max(6, self.e.folgefenster)
                    await self._mikrofon_melden()
            elif nach:
                await self._gehoert(nach, ende)
            return
        if einmal or folge:
            await self._gehoert(nach or text, ende) if nach != "" else await self.gruss(False)
        elif self.wach and nach is not None:
            await self._gehoert(nach, ende) if nach else await self.gruss(False)
        # alles andere wird verworfen und nirgends gespeichert

    async def _gehoert(self, text: str, gesagt: float = 0) -> None:
        """Das Dashboard bekommt den Text zuerst: Ansichten und Designs schaltet es selbst um."""
        self._uhr = {"gesagt": gesagt or time.monotonic()}
        self._genommen = time.monotonic()
        self.einmal_bis = self.folge_bis = 0
        self.gespraech_bis = 0 if self.wach else time.monotonic() + 5
        await self._mikrofon_melden()
        await self.sende({"type": "gehoert", "text": text})

    # --- Hintergrund --------------------------------------------------
    async def _timer_schleife(self) -> None:
        war_offen = False
        while True:
            await asyncio.sleep(.5)
            jetzt = time.monotonic()
            offen = jetzt < max(self.einmal_bis, self.folge_bis)
            if war_offen and not offen:
                self.erwarte_antwort = False
                await self._mikrofon_melden()
            war_offen = offen
            if self.gespraech_bis:
                if self.beschaeftigt:
                    self.gespraech_bis = jetzt + 5      # die Stimme braucht nach dem Text noch einen Moment
                elif jetzt > self.gespraech_bis:
                    self.gespraech_bis = 0
                    await self._mikrofon_melden()
            if self.spielt or offen or (self._aufgabe and not self._aufgabe.done()):
                continue
            if self.ansagen and not (self.e.ruhe_bei_vollbild and await self._beschaeftigt()):
                a = self.ansagen.pop(0)
                if a.ui and a.ui[0]["aktion"] == "routine":
                    self._neu(self._routine(a.ui[0]["id"]))
                elif a.ui and a.ui[0]["aktion"] == "gewohnheit":     # erst jetzt fragen, damit die Zeit zum Antworten ab jetzt läuft
                    self._neu(self._gib(self.d.befehle.gewohnheit_frage(a.ui[0]["muster"])))
                else:
                    self._neu(self._gib(a))
                continue
            for nr, name, faellig in self.d.db.timer():
                if faellig <= time.time():
                    self.d.db.timer_weg(nr)
                    spaet = time.time() - faellig > 90
                    text = f"Dein Timer über {name} ist abgelaufen" + (", während ich aus war." if spaet else ".")
                    await self.sende({"type": "hinweis", "text": text})
                    self._aufs_handy(text)
                    self._neu(self._gib(Antwort(text)))
                    break

    async def _beschaeftigt(self) -> bool:
        try:
            return await asyncio.to_thread(self.d.system.beschaeftigt)
        except Exception:
            return False

    def _sage_einmal(self, merkmal: str, text: str, karte: int | None = None) -> None:
        if merkmal not in self.gesagt:
            self.gesagt.add(merkmal)
            self._ansage(Antwort(text, karte=karte))

    async def _kalender_holen(self, melden: bool = False) -> None:
        adressen = await asyncio.to_thread(schluessel.liste, "kalender")
        if self.e.ki_modus == "offline" and not melden:
            return
        termine, kaputt = await self.d.extern.termine(adressen)
        self.d.befehle.kalender = termine
        await self.sende({"type": "kalender", "liste": termine})
        if melden:
            await self.sende({"type": "hinweis", "text": f"{kaputt} Kalender sind nicht lesbar. Bitte die geheime iCal-Adresse prüfen." if kaputt
                              else f"{len(termine)} Termine geladen." if adressen else "Kein Kalender verbunden."})

    async def _kalender_schleife(self) -> None:
        while True:
            try:
                await self._kalender_holen()
            except Exception as f:
                self.d.db.protokolliere("fehler:kalender", 1, type(f).__name__)
            await asyncio.sleep(900)

    async def _gewohnheiten(self, jetzt: datetime) -> None:
        """Merkt sich, welche Programme aufgehen, und schlägt höchstens einmal am Tag eine Routine vor."""
        g = self.d.gewohnheiten
        namen = await asyncio.to_thread(self.d.befehle.offene_programme)
        neu = await asyncio.to_thread(g.beobachte, namen, jetzt)
        if neu and (m := g.vorschlag(jetzt, self.d.routinen.alle())):
            self.ansagen.append(Antwort("", ui=[{"aktion": "gewohnheit", "muster": m}]))

    async def _minuten_schleife(self) -> None:
        import psutil

        aktiv_seit = time.monotonic()
        while True:
            await asyncio.sleep(20)
            try:
                jetzt, e = datetime.now(), self.e
                if e.gewohnheiten:
                    await self._gewohnheiten(jetzt)
                for r in self.d.routinen.faellig(jetzt):
                    self._ansage(Antwort("", ui=[{"aktion": "routine", "id": r["id"]}]))
                for t in self.d.befehle.kalender if e.kalender_vorlauf else []:
                    minuten = (datetime.fromisoformat(t["at"]) - jetzt).total_seconds() / 60
                    if not t.get("ganz") and 0 < minuten <= e.kalender_vorlauf:
                        n = max(1, round(minuten))
                        self._sage_einmal(f"termin {t['at']} {t['txt']}", f"In {n} {'Minute' if n == 1 else 'Minuten'}: {t['txt']}.", 1)
                if e.hinweis_speicher:
                    for p in psutil.disk_partitions():
                        if p.fstype and "cdrom" not in p.opts and "ro" not in p.opts.split(","):
                            try:
                                u = psutil.disk_usage(p.mountpoint)
                            except OSError:
                                continue
                            if u.total > 30 * 2**30 and u.free < 8 * 2**30:
                                self._sage_einmal(f"speicher {p.mountpoint} {jetzt:%Y-%m-%d}", f"Auf Laufwerk {p.mountpoint.rstrip(':/' + chr(92)) or 'System'} sind nur noch {round(u.free / 2**30)} GB frei.", 3)
                if e.hinweis_pause:
                    if await asyncio.to_thread(self.d.system.untaetig) > 300:
                        aktiv_seit = time.monotonic()
                    elif time.monotonic() - aktiv_seit > e.hinweis_pause * 60:
                        aktiv_seit = time.monotonic()
                        self._ansage(Antwort("Du sitzt schon eine Weile. Wie wäre es mit einer kurzen Pause?"))
            except Exception as f:
                self.d.db.protokolliere("fehler:hinweise", 1, f"{type(f).__name__}: {f}")
