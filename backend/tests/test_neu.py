"""Cloud-KI, Kosten, Gedächtnis, Agenten, Routinen, Kalender, Mail, Sicherung."""
import asyncio
import json
from datetime import datetime, timedelta

import httpx
import pytest
from conftest import TestSystem, netz

from friday import schluessel
from friday.agenten import Team, lies_plan
from friday.assistent import Assistent, Dienste
from friday.cloud import Claude, CloudFehler
from friday.extern import Extern, lies_ics, lies_mail
from friday.gehirn import Gehirn
from friday.kosten import Kosten, LimitErreicht, preis
from friday.routinen import Routinen, lies_tage
from friday.stimme import Stimme
from friday.wissen import Wissen


class LeiseStimme(Stimme):
    def sprich(self, satz, e):
        return b"x", "test"


class Welt:
    """Ein kompletter Assistent mit nachgestellter Claude-Antwortfolge."""

    def __init__(self, db, antworten, monkeypatch):
        self.anfragen, self.gesendet, self.antworten = [], [], list(antworten)
        monkeypatch.setattr(schluessel, "lies", lambda n: "k" if n == "anthropic" else None)

        def api(r):
            if r.url.host != "api.anthropic.com":
                return httpx.Response(404)
            self.anfragen.append(json.loads(r.content))
            a = self.antworten.pop(0)
            return a if isinstance(a, httpx.Response) else httpx.Response(200, json=a)
        http = httpx.AsyncClient(transport=httpx.MockTransport(api))
        self.sys = TestSystem()
        self.d = Dienste(self.sys, db, Wissen(httpx.AsyncClient(transport=httpx.MockTransport(netz))), Gehirn(http, Claude(Kosten(db), http)),
                         LeiseStimme(db), extern=Extern(httpx.AsyncClient(transport=httpx.MockTransport(netz))))
        self.d.befehle.warte = .1

        async def s(n): self.gesendet.append(n)
        async def t(k, b): self.gesendet.append(k)
        self.a = Assistent(self.d, s, t)

    async def sag(self, text):
        await self.a.befehl(text)
        await self.a._aufgabe
        return [n for n in self.gesendet if n["type"] == "antwort"][-1]


def claude(*inhalt, grund="end_turn", ein=1000, aus=50, suchen=0):
    return {"content": list(inhalt), "stop_reason": grund, "usage": {"input_tokens": ein, "output_tokens": aus, "server_tool_use": {"web_search_requests": suchen}}}


def text(t, *q): return {"type": "text", "text": t, "citations": [{"url": u, "title": u} for u in q]}
def werkzeug(name, **ein): return {"type": "tool_use", "id": "t1", "name": name, "input": ein}


def test_claude_gespraech_und_kosten(db, monkeypatch):
    w = Welt(db, [claude(text("Vierzig Grad?", "https://a.de/1"), suchen=1)], monkeypatch)
    n = asyncio.run(w.sag("Wie heiß wird es heute in Dubai?"))
    assert n["text"] == "Vierzig Grad?" and n["quellen"][0]["url"] == "https://a.de/1"
    k = w.anfragen[0]
    assert k["model"] == "claude-haiku-5-5" and "temperature" not in k and "thinking" not in k
    assert w.d.kosten.monat() == pytest.approx(preis("claude-haiku-5-5", 1000, 50, 1)) == pytest.approx(.010125)


def test_claude_fuehrt_befehl_aus(db, monkeypatch):
    w = Welt(db, [claude(werkzeug("computer", befehl="Öffne Discord"), grund="tool_use"), claude(text("Discord ist offen. Viel Spaß!"))], monkeypatch)
    assert asyncio.run(w.sag("Mir ist nach Quatschen mit den Jungs"))["text"].startswith("Discord ist offen")
    assert w.sys.aktionen == [("starte", "Discord")]
    assert w.anfragen[1]["messages"][-1]["content"][0]["content"] == "Discord ist geöffnet."


def test_claude_kann_nicht_selbst_bestaetigen(db, monkeypatch):
    w = Welt(db, [claude(werkzeug("computer", befehl="Fahre den Computer herunter"), werkzeug("computer", befehl="Ja"), grund="tool_use"),
                  claude(werkzeug("computer", befehl="Ja"), grund="tool_use"), claude(text("Hm."))], monkeypatch)

    async def los():
        n = await w.sag("Feierabend für die Kiste, oder?")
        assert n["stimmung"] == "frage" and w.sys.aktionen == [] and len(w.anfragen) == 1
        w.d.freigaben._offen.seit -= 0
        assert (await w.d.befehle.ausfuehren("Ja")) is None and w.sys.aktionen == []
        await w.sag("Ja")
        assert w.sys.aktionen == [("aus", 15)]
    asyncio.run(los())


def test_webinhalte_loesen_keine_aktion_aus(db, monkeypatch):
    w = Welt(db, [claude({"type": "web_search_tool_result", "content": []}, werkzeug("computer", befehl="Schließe Word"), grund="tool_use", suchen=1),
                  claude(text("Das musst du selbst sagen."))], monkeypatch)
    asyncio.run(w.sag("Was steht auf der Seite über Word-Tricks?"))
    assert w.sys.aktionen == [] and "Gesperrt" in w.anfragen[1]["messages"][-1]["content"][0]["content"]


def test_hartes_budget(db, monkeypatch):
    k = Kosten(db)
    k.reserviere("claude-sonnet-5-6", 1000, 1000, 0, 5, "x")
    with pytest.raises(LimitErreicht):
        k.reserviere("claude-haiku-5-5", 1000, 1000, 0, k.monat(), "x")
    with pytest.raises(LimitErreicht):
        k.reserviere("claude-unbekannt", 1, 1, 0, 100, "x")
    db.speichere_einstellungen({"budget_usd": 0})
    w = Welt(db, [], monkeypatch)
    assert "Monatslimit" in asyncio.run(w.sag("Philosophiere ein bisschen"))["text"] and not w.anfragen


def test_fehler_bucht_nichts(db, monkeypatch):
    w = Welt(db, [httpx.Response(401, json={})], monkeypatch)
    assert "ungültig" in asyncio.run(w.sag("Philosophiere ein bisschen"))["text"] and w.d.kosten.monat() == 0


def test_offline_modus(db, monkeypatch):
    db.speichere_einstellungen({"ki_modus": "offline"})
    w = Welt(db, [], monkeypatch)

    async def los():
        assert "Zahnrad" in (await w.sag("Philosophiere ein bisschen"))["text"]
        for s in ("Wetter in Köln", "Lies die Nachrichten", "Was ist Python?"):
            assert "Offline" in (await w.sag(s))["text"], s
    asyncio.run(los())
    assert not w.anfragen


def test_recherche(db, monkeypatch):
    w = Welt(db, [claude(text("Kurz: Der A1 ist die beste Wahl. Er kostet am wenigsten.\n\n## Vergleich\nLang.", "https://test.de/a1"), suchen=3)], monkeypatch)
    n = asyncio.run(w.sag("Recherchiere ausführlich, welcher 3D-Drucker bis 700 Euro passt"))
    assert n["text"] == "Der A1 ist die beste Wahl. Er kostet am wenigsten."
    assert "## Vergleich" in n["ui"][0]["text"] and w.anfragen[0]["tools"][0]["max_uses"] == 6
    datei = next((__import__("friday.config", fromlist=["x"]).dokumente() / "Recherchen").glob("*.md"))
    assert "https://test.de/a1" in datei.read_text("utf-8")


def test_recherche_ohne_cloud(frag):
    a = frag("Recherchiere Python")
    assert "nur auf Wikipedia" in a.text and a.quellen


def test_gedaechtnis(frag, b):
    assert frag("Merke dir, dass ich Kaffee ohne Zucker trinke").text == "Gemerkt."
    frag("Merk dir: Mein Auto ist ein Golf")
    assert "2 Dinge" in frag("Was weißt du über mich?").text and b.gedaechtnis.alle()[1]["text"] == "Ich trinke Kaffee ohne Zucker"
    assert frag("Vergiss das mit dem Kaffee").stimmung == "frage" and len(b.gedaechtnis.alle()) == 2
    frag("Ja")
    assert [x["text"] for x in b.gedaechtnis.alle()] == ["Mein Auto ist ein Golf"]
    assert "nichts gemerkt" in frag("Vergiss Schokolade").text


def test_gemerktes_steht_im_gespraech(db, monkeypatch):
    w = Welt(db, [claude(werkzeug("merken", text="Der Hund heißt Balu."), grund="tool_use"), claude(text("Süß!")), claude(text("Balu."))], monkeypatch)

    async def los():
        await w.sag("Übrigens, wir haben jetzt einen Hund, der heißt Balu")
        await w.sag("Und wie heißt unser Hund nochmal?")
    asyncio.run(los())
    assert "Der Hund heißt Balu." in w.anfragen[2]["system"]


def test_wissensordner(tmp_path, b, frag):
    o = tmp_path / "wissen"
    o.mkdir()
    (o / "router.md").write_text("# Router\n\nDas WLAN steht im Keller, Passwort hängt am Regal.", "utf-8")
    (o / "kaputt.pdf").write_bytes(b"kein pdf")
    (o / "geheim.exe").write_text("Keller")
    (tmp_path / "aussen.md").write_text("Keller außerhalb")
    (o / "link.md").symlink_to(tmp_path / "aussen.md")
    b.db.speichere_einstellungen({"wissen_ordner": str(o)})
    a = frag("Suche in meinen Dokumenten nach WLAN Keller")
    assert "router.md" in a.text and "außerhalb" not in a.ui[0]["text"]
    (o / "router.md").unlink()
    b.gedaechtnis.lies_ordner(str(o))
    assert b.gedaechtnis.finde("WLAN Keller") == [] and b.gedaechtnis.finde('") OR (') == []


def test_plan_lesen():
    p = lies_plan('Hier: [{"nr":1,"agent":"research","auftrag":"a"},{"nr":2,"agent":"X","auftrag":"b","braucht":[1,3]},{"nr":3,"agent":"Design","auftrag":""},5]', 5)
    assert [(s.nr, s.agent, s.braucht) for s in p] == [(1, "Research", []), (2, "Dokumente", [1])]
    assert lies_plan("kein json", 5) == [] and lies_plan("[{", 5) == []


def test_team(db, monkeypatch):
    plan = '[{"nr":1,"agent":"Research","auftrag":"Markt"},{"nr":2,"agent":"Design","auftrag":"Konzept","braucht":[1]},{"nr":3,"agent":"Coding","auftrag":"Plan"}]'
    w = Welt(db, [], monkeypatch)

    async def denke(system, t, e, zweck, suchen=0, max_aus=0, modell=None):
        from friday.cloud import Ergebnis
        await asyncio.sleep(.2)
        if "Plan" in zweck:
            return Ergebnis(plan)
        if "Coding" in zweck:
            raise CloudFehler("aus")
        if "Design" in zweck:
            assert "MARKTDATEN" in t
        if "Prüfung" in zweck:
            assert "Ausgefallen: Coding" in t
            return Ergebnis("Kurz: Die App lohnt sich.\n\nAlles Weitere.")
        return Ergebnis("MARKTDATEN" if "Research" in zweck else "ok", [{"titel": "Q", "url": "https://q.de"}], .01)
    monkeypatch.setattr(w.d.gehirn, "denke", denke)

    async def los():
        assert "losgeschickt" in (await w.sag("Lass das Team eine App-Idee prüfen"))["text"]
        assert "arbeitet noch" in (await w.sag("Team: noch etwas"))["text"]
        await w.a.team._lauf
    asyncio.run(los())
    letzte = [n for n in w.gesendet if n["type"] == "agenten"][-1]
    assert [s["status"] for s in letzte["schritte"]] == ["fertig", "fertig", "fehler", "fertig"] and not letzte["aktiv"]
    a = w.a.ansagen[0]
    assert a.text == "Das Team ist fertig. Die App lohnt sich." and a.quellen and "Alles Weitere" in a.ui[0]["text"]


def test_team_abbrechen_und_limit(db):
    class G:
        async def cloud_bereit(self, e): return True
        async def denke(self, *a, **k): await asyncio.sleep(30)

    async def los(tmp):
        gesendet = []
        async def m(n): gesendet.append(n)
        t = Team(G(), tmp, m)
        t.starte("x", db.lade_einstellungen(), None)
        await asyncio.sleep(.01)
        assert t.aktiv and await t.abbrechen()
        await asyncio.sleep(.01)
        assert not t.aktiv and not await t.abbrechen()
        t.usd = 99
        with pytest.raises(LimitErreicht):
            await t._denke("", "", db.lade_einstellungen(), "x")
    asyncio.run(los(None))


def test_routine(db, monkeypatch):
    w = Welt(db, [], monkeypatch)
    w.d.routinen.speichere(None, "Spielmodus", ["Öffne Discord", "Öffne Steam", "Öffne Spotify", "Mini"])
    n = asyncio.run(w.sag("Starte den Spielmodus"))
    assert [a[1] for a in w.sys.aktionen] == ["Discord", "Steam", "Spotify"] and n["text"] == "Spielmodus ist bereit."
    assert {"aktion": "ansicht", "text": "mini"} in [u for x in w.gesendet if x["type"] == "ui" for u in x["ui"]]


def test_routine_fragt_bei_heiklem(db, monkeypatch):
    w = Welt(db, [], monkeypatch)
    w.d.routinen.speichere(None, "Feierabend", ["Schließe Word", "Fahre den Computer herunter", "Öffne Steam"])
    n = asyncio.run(w.sag("Feierabend"))
    assert n["stimmung"] == "frage" and w.sys.aktionen == []


def test_zeitplan(db):
    r = Routinen(db)
    nr = r.speichere(None, "Test", ["Sag: Hallo"], "09:00", "0")
    db._tu("UPDATE routinen SET zuletzt='2026-01-01 00:00' WHERE id=?", nr)
    montag = datetime(2026, 12, 28, 9, 5)
    assert r.faellig(montag - timedelta(days=1)) == [] and r.faellig(montag.replace(hour=8)) == []
    assert [x["name"] for x in r.faellig(montag)] == ["Test"] and r.faellig(montag) == []
    db._tu("UPDATE routinen SET zuletzt='2026-01-01 00:00' WHERE id=?", nr)
    assert r.faellig(montag.replace(hour=12)) == []
    for falsch in (("", ["x"], ""), ("x", [], ""), ("x", ["y"], "25:00")):
        with pytest.raises(ValueError):
            r.speichere(None, *falsch)


@pytest.mark.parametrize("satz, zeit, tage, name", [
    ("Erinnere mich jeden Tag um 9 Uhr an die Tabletten", "09:00", "", "Erinnerung Tabletten"),
    ("Erinnere mich jeden Montag und Freitag um 18 Uhr 30 an den Müll", "18:30", "04", "Erinnerung Müll"),
    ("Erinnere mich werktags um 7 Uhr an Sport", "07:00", "01234", "Erinnerung Sport"),
    ("Erinnere mich jeden Abend um 8 Uhr an die Katze", "20:00", "", "Erinnerung Katze"),
])
def test_wiederkehrend(frag, b, satz, zeit, tage, name):
    a = frag(satz)
    r = b.routinen.alle()[-1]
    assert (r["zeit"], r["tage"], r["name"]) == (zeit, tage, name), a.text


def test_tage():
    assert [lies_tage(x) for x in ("jeden Tag", "werktags", "jeden Mittwoch", "am Wochenende", "morgen")] == ["", "01234", "2", "56", None]


ICS = """BEGIN:VCALENDAR
VERSION:2.0
PRODID:x
BEGIN:VEVENT
UID:1
DTSTART;TZID=Europe/Berlin:20260105T100000
DTEND;TZID=Europe/Berlin:20260105T110000
RRULE:FREQ=WEEKLY
SUMMARY:Teamrunde
END:VEVENT
BEGIN:VEVENT
UID:2
DTSTART;VALUE=DATE:20261229
SUMMARY:Geburtstag Tom
END:VEVENT
BEGIN:VEVENT
UID:3
DTSTART:20261228T120000Z
STATUS:CANCELLED
SUMMARY:Abgesagt
END:VEVENT
END:VCALENDAR
""".replace("\n", "\r\n").encode()


def test_kalender_abo():
    t = sorted(lies_ics(ICS, 7, datetime(2026, 12, 27, 8)), key=lambda x: x["at"])
    assert [(x["txt"], x["at"][:10], x["ganz"]) for x in t] == [("Teamrunde", "2026-12-28", False), ("Geburtstag Tom", "2026-12-29", True)]

    async def los():
        e = Extern(httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(200, content=b"<html>Login</html>"))))
        return await e.termine(["https://x.de/a.ics", "file:///etc/passwd"])
    assert asyncio.run(los()) == ([], 2)


def test_nachrichten_mail_entwurf(frag, sys_, monkeypatch):
    assert frag("Lies die Nachrichten").text == "Die Schlagzeilen: Erste & Meldung."
    assert "nicht eingerichtet" in frag("Habe ich neue Mails?").text
    m = lies_mail("From: \"Tom Bär\" <t@x.de>\r\nSubject: =?utf-8?q?Gr=C3=BC=C3=9Fe?=\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<style>x{}</style><p>Hallo <b>Boss</b></p>".encode())
    assert m == {"von": "Tom Bär", "betreff": "Grüße", "text": "Hallo Boss"}
    a = frag("Schreibe eine Mail an tom@x.de: bin um 8 da & bringe Kuchen")
    assert sys_.aktionen == [("entwurf", "mailto:tom@x.de?body=Bin%20um%208%20da%20%26%20bringe%20Kuchen")] and "Absenden musst du" in a.text
    frag("Schreibe eine WhatsApp-Nachricht an Lisa: komme später")
    assert sys_.aktionen[-1] == ("entwurf", "whatsapp://send?text=Komme%20sp%C3%A4ter")
    with pytest.raises(ValueError):
        sys_.oeffne_entwurf("file:///c:/x.exe")


def test_bildschirm_ton_energie(frag, sys_):
    assert frag("Stelle die Helligkeit auf 30 Prozent").text == "Helligkeit 30 %."
    assert frag("Mach den Bildschirm heller").text == "Helligkeit 45 %."
    assert "HyperX" in frag("Stelle den Ton auf Kopfhörer um").text and sys_.aktionen == [("audio", "b")]
    assert "finde ich nicht" in frag("Wechsle die Ausgabe auf Fernseher").text
    assert frag("Computer in den Energiesparmodus").stimmung == "frage"
    assert frag("Mach einen Screenshot").ui[0]["aktion"] == "bildschirmfoto"


def test_sicherung(frag, b, db):
    frag("Vergiss nicht, dass A gilt")
    assert "Sicherung liegt" in frag("Erstelle eine Sicherung").text
    frag("Merke dir, dass B gilt")
    assert frag("Letzte Sicherung wiederherstellen").stimmung == "frage"
    frag("Ja")
    assert [x["text"] for x in b.gedaechtnis.alle()] == ["A gilt"]
    db.notiz_neu("geht weiter")


def test_notch_befehl(db, monkeypatch):
    w = Welt(db, [], monkeypatch)
    for satz in ("Dynamic Island", "Geh in die Notch", "Notch"):
        assert asyncio.run(w.sag(satz))["ui"] == [{"aktion": "ansicht", "text": "notch"}], satz


def test_verstecken_und_zeigen(db, monkeypatch):
    w = Welt(db, [], monkeypatch)
    for ziel, saetze in {"verstecken": ("Versteck dich", "Verstecke dich bitte", "Minimier dich", "Blende dich aus", "Geh in den Hintergrund"),
                         "zeigen": ("Zeig dich", "Zeige dich wieder", "Zeig dich mal bitte", "Komm in den Vordergrund", "Komm wieder raus")}.items():
        for satz in saetze:
            assert asyncio.run(w.sag(satz))["ui"] == [{"aktion": "ansicht", "text": ziel}], satz


def test_vollbild_nur_bei_echtem_vollbild():
    from friday.system import ist_vollbild
    zwei = [(0, 0, 2560, 1440), (2560, 0, 4480, 1080)]
    assert not ist_vollbild("Progman", False, (0, 0, 4480, 1440), zwei)      # bewegter Hintergrund, Schreibtisch vorn
    assert not ist_vollbild("WorkerW", False, (0, 0, 2560, 1440), zwei)
    assert not ist_vollbild("Chrome_WidgetWin_1", True, (-8, -8, 2568, 1448), zwei)      # nur maximiert
    assert not ist_vollbild("Notepad", False, (100, 100, 900, 700), zwei)
    assert ist_vollbild("UnrealWindow", False, (0, 0, 2560, 1440), zwei) and ist_vollbild("Spiel", False, (2560, 0, 4480, 1080), zwei)


def test_gaming_modus_oeffnet_nichts(db, monkeypatch):
    from friday.routinen import Routinen
    w = Welt(db, [], monkeypatch)
    for satz in ("Gaming-Modus", "Starte den Gaming-Modus", "Gaming Modus an", "Schalte den Gaming-Modus ein"):
        assert asyncio.run(w.sag(satz))["ui"] == [{"aktion": "gaming", "an": True}], satz
    for satz in ("Gaming-Modus aus", "Beende den Gaming-Modus", "Schalte den Gaming-Modus wieder aus"):
        assert asyncio.run(w.sag(satz))["ui"] == [{"aktion": "gaming", "an": False}], satz
    assert not w.sys.aktionen and not w.anfragen
    r = Routinen(db)
    assert not r.finde("Gaming-Modus")
    r.speichere(None, "Gaming-Modus", ["Öffne Discord", "Öffne Steam", "Öffne Spotify", "Mini"])
    assert not Routinen(db).finde("Gaming-Modus")                      # alte Vorgabe verschwindet beim Update
    r.speichere(None, "Gaming-Modus", ["Öffne Steam"])
    assert Routinen(db).finde("Gaming-Modus")["befehle"] == ["Öffne Steam"]      # Eigenes bleibt
