"""Server, Sicherheit und Ablauf mit echten Verbindungen, aber ohne Modelle und Internet."""
import json

import httpx
import pytest
from conftest import TestSystem, netz
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from friday import modelle, schluessel
from friday.assistent import Dienste
from friday.gehirn import Gehirn
from friday.server import baue_app
from friday.stimme import Stimme, StimmFehler
from friday.wissen import Wissen

TOKEN = "geheim-für-test"


def ollama(anfrage):
    if anfrage.url.path == "/api/tags":
        return httpx.Response(200, json={"models": [{"name": "qwen3.5:4b"}]})
    k = json.loads(anfrage.content)
    if "think" in k:
        return httpx.Response(400, json={"error": "does not support thinking"})
    assert k["messages"][0]["role"] == "system" and "Friday" in k["messages"][0]["content"]
    stuecke = ["Mir geht es ", "gut. Und ", "dir?"]
    return httpx.Response(200, text="".join(json.dumps({"message": {"content": s}}) + "\n" for s in stuecke) + '{"done":true}\n')


class LeiseStimme(Stimme):
    def sprich(self, satz, e):
        return b"RIFF" + satz.encode(), "test"


@pytest.fixture
def dienste(db):
    return Dienste(TestSystem(), db, Wissen(httpx.AsyncClient(transport=httpx.MockTransport(netz))),
                   Gehirn(httpx.AsyncClient(transport=httpx.MockTransport(ollama))), LeiseStimme(db))


@pytest.fixture
def ws(dienste):
    with TestClient(baue_app(TOKEN, dienste)) as c, c.websocket_connect("/ws") as w:
        w.send_json({"token": TOKEN})
        w.status = w.receive_json()
        yield w


def bis(w, art):
    liste, toene = [], []
    while True:
        n = w.receive_json()
        if n["type"] != "kalender":
            liste.append(n)
        if n["type"] == "ton":
            toene.append((n["satz"], w.receive_bytes()))
        if n["type"] == art:
            return n, liste, toene


@pytest.mark.parametrize("start, kopf", [({"token": "falsch"}, {}), ({}, {}), ([1], {}), ({"token": TOKEN}, {"origin": "https://boese.example"})])
def test_fremde_kommen_nicht_rein(dienste, start, kopf):
    with TestClient(baue_app(TOKEN, dienste)) as c, pytest.raises(WebSocketDisconnect):
        with c.websocket_connect("/ws", headers=kopf) as w:
            w.send_json(start)
            w.receive_json()


def test_befehl_mit_ton(ws, dienste):
    assert ws.status["type"] == "status" and set(ws.status["schluessel"].values()) == {False}
    ws.send_json({"type": "befehl", "text": "Lautstärke auf 30"})
    n, liste, toene = bis(ws, "sprechen_ende")
    assert liste[0] == {"type": "zustand", "name": "denken"} and liste[1]["text"] == "Lautstärke 30 %."
    assert toene[0][0] == "Lautstärke 30 %." and dienste.system.laut == 30


def test_gespraech_mit_ollama(ws, dienste):
    ws.send_json({"type": "befehl", "text": "Wie geht es dir?"})
    n, liste, toene = bis(ws, "sprechen_ende")
    assert [t[0] for t in toene] == ["Mir geht es gut.", "Und dir?"]
    assert [x["text"] for x in liste if x["type"] == "teil"][-1] == "Mir geht es gut. Und dir?"
    assert len(dienste.gehirn.verlauf) == 2 and dienste.system.aktionen == []


def test_rueckfrage_stopp_und_notaus(ws, dienste):
    ws.send_json({"type": "befehl", "text": "Fahre den Computer herunter"})
    n, *_ = bis(ws, "sprechen_ende")
    assert n["stimmung"] == "frage"
    ws.send_json({"type": "stopp"})
    bis(ws, "stopp")
    ws.send_json({"type": "befehl", "text": "Ja"})
    bis(ws, "sprechen_ende")
    assert dienste.system.aktionen == []
    ws.send_json({"type": "befehl", "text": "Timer auf 5 Minuten"})
    bis(ws, "sprechen_ende")
    ws.send_json({"type": "notaus"})
    bis(ws, "zustand")
    assert dienste.db.timer() == [] and dienste.system.aktionen == [("abbruch",)]


def test_einstellungen_werden_geprueft(ws, dienste):
    ws.send_json({"type": "einstellung", "werte": {"tempo": 9}})
    assert "nicht erlaubt" in bis(ws, "hinweis")[0]["text"]
    ws.send_json({"type": "einstellung", "werte": {"anrede": "Max", "tempo": 1.1}})
    bis(ws, "status")
    n = bis(ws, "status")[0]
    assert n["einstellungen"]["anrede"] == "Max" and dienste.db.lade_einstellungen().tempo == 1.1


def test_kaputte_nachrichten_beenden_nichts(ws):
    for x in ("kein json", "[]", '{"type":"notiz_loeschen","id":"x"}', '{"type":"gibtsnicht"}', '{"type":"befehl","text":null,"kontext":{"termine":5}}'):
        ws.send_text(x)
    ws.send_bytes(b"\x00" * 1001)
    ws.send_json({"type": "befehl", "text": "Wie spät ist es?"})
    while "Uhr" not in bis(ws, "antwort")[0]["text"]:
        pass


def test_gruss_nur_einmal(ws):
    ws.send_json({"type": "gruss", "start": True})
    a, *_ = bis(ws, "antwort")
    assert a["text"].startswith("Guten ") and a["text"].endswith("Wie kann ich dir helfen?")
    bis(ws, "sprechen_ende")
    ws.send_json({"type": "gruss", "start": True})
    ws.send_json({"type": "gruss"})
    assert bis(ws, "antwort")[0]["text"] == "Wie kann ich dir helfen?"


def test_elevenlabs_spricht_der_electron_teil(ws):
    ws.send_json({"type": "einstellung", "werte": {"stimme": "elevenlabs"}})
    bis(ws, "status")
    ws.send_json({"type": "befehl", "text": "Lautstärke auf 30"})
    n, liste, toene = bis(ws, "sprich")
    assert n["saetze"] == ["Lautstärke dreißig Prozent."] and n["nur_cache"] is False and not toene
    bis(ws, "sprechen_ende")
    ws.send_json({"type": "einstellung", "werte": {"ki_modus": "offline"}})
    ws.send_json({"type": "sag", "text": "Hallo. Du!"})
    n = bis(ws, "sprich")[0]
    assert n["saetze"] == ["Hallo.", "Du!"] and n["nur_cache"] is True
    # Striche und Quellen werden angezeigt, aber nie gesprochen
    ws.send_json({"type": "sag", "text": "Das ist neu – seit heute. ([a.de](https://a.de/x-y))\n\nQuellen:\n- https://a.de/x-y"})
    assert bis(ws, "sprich")[0]["saetze"] == ["Das ist neu, seit heute."]


def test_ohne_stimme_bleibt_text(ws):
    ws.send_json({"type": "einstellung", "werte": {"stimme": "aus"}})
    ws.send_json({"type": "befehl", "text": "Wie spät ist es?"})
    n, liste, toene = bis(ws, "sprechen_ende")
    assert not toene and any("Uhr" in x.get("text", "") for x in liste if x["type"] == "antwort") and not any(x["type"] == "sprich" for x in liste)


def test_modelle_laden_meldet_ergebnis(ws, monkeypatch):
    from friday.assistent import Assistent
    geladen = []

    async def nichts(self): pass
    monkeypatch.setattr(Assistent, "_aufwaermen", nichts)      # es gibt hier keine echten Modelldateien
    monkeypatch.setattr(modelle, "vorhanden", lambda k: k in geladen)
    monkeypatch.setattr(modelle, "lade", lambda k, melde: (melde(f"  {k}: 50 %"), geladen.append(k)))
    ws.send_json({"type": "modelle"})
    while not (n := bis(ws, "laden")[0]).get("fertig"):
        assert "50 %" in n["text"]
    assert len(geladen) == 3 and "installiert" in bis(ws, "hinweis")[0]["text"]


def test_alte_einstellungen_aus_020_stoeren_nicht(db):
    db._tu("INSERT INTO einstellungen VALUES ('eleven_modell','\"eleven_v4\"')")
    db._tu("INSERT INTO einstellungen VALUES ('original_clips','true')")
    db._tu("INSERT INTO einstellungen VALUES ('anrede','\"Max\"')")
    e = db.lade_einstellungen()
    assert e.anrede == "Max" and not hasattr(e, "eleven_modell")


def test_mein_tag_liefert_alles_mit_uhrzeit(ws):
    ws.send_json({"type": "kachel", "was": "timer", "neu": 20})
    bis(ws, "kachel")
    ws.send_json({"type": "routinen", "name": "Erinnerung Tabletten", "befehle": ["Sag: Tabletten."], "zeit": "18:00", "tage": "04"})
    bis(ws, "routinen")
    ws.send_json({"type": "kachel", "was": "tag"})
    n = bis(ws, "kachel")[0]
    assert n["was"] == "tag" and [t["name"] for t in n["daten"]["timer"]] == ["20 Minuten"]
    assert [(r["name"], r["zeit"], r["tage"]) for r in n["daten"]["routinen"]] == [("Erinnerung Tabletten", "18:00", "04")]   # ohne Uhrzeit nicht dabei


def test_routine_meldet_jeden_echten_schritt(ws):
    """Die Kachel „Routinen“ zeigt nur Schritte, die wirklich gelaufen sind, den Fehler an der richtigen Stelle."""
    ws.send_json({"type": "routinen", "name": "Probe", "befehle": ["Sag: Hallo.", "Blubberdiblub", "Sag: Fertig."]})
    nr = next(r["id"] for r in bis(ws, "routinen")[0]["liste"] if r["name"] == "Probe")
    ws.send_json({"type": "kachel", "was": "routinen"})
    assert next(r for r in bis(ws, "kachel")[0]["daten"] if r["id"] == nr)["schritte"] == 3
    ws.send_json({"type": "routine", "id": nr})
    stand = [(n["schritt"], n["von"], n["status"]) for n in (bis(ws, "routine_lauf")[0] for _ in range(6))]
    assert stand == [(0, 3, "läuft"), (0, 3, "fertig"), (1, 3, "läuft"), (1, 3, "fehler"), (2, 3, "läuft"), (2, 3, "fertig")]
