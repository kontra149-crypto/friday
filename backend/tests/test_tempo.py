"""0.8.2: Wetter in vielen Worten, Auskünfte trotz fremder Texte, kürzere Wege. Alles nachgestellt."""
import asyncio
import json
from datetime import date, timedelta

import httpx
import pytest
from test_neu import Welt, claude, text, werkzeug

from friday.cloud_mehr import Gemini, Gpt
from friday.kosten import Kosten
from friday.sprache_de import TAGE
from friday.wissen import Wissen

los = asyncio.run


@pytest.fixture
def himmel():
    """Zehn Tage Vorhersage, jeder Tag mit eigener Höchsttemperatur. Zählt die Anfragen."""
    rufe = []

    def netz(r):
        rufe.append(str(r.url))
        if "geocoding" in str(r.url):
            return httpx.Response(200, json={"results": [{"name": r.url.params["name"], "latitude": 50.9, "longitude": 6.9}]})
        return httpx.Response(200, json={"current": {"temperature_2m": 3, "weather_code": 3, "wind_speed_10m": 9}, "daily": {
            "weather_code": [3] * 10, "temperature_2m_max": [10 + i for i in range(10)], "temperature_2m_min": [0] * 10, "precipitation_probability_max": [5] * 10}})
    w = Wissen(httpx.AsyncClient(transport=httpx.MockTransport(netz)))
    w.rufe = rufe
    return w


@pytest.mark.parametrize("frage, tag, ort", [
    ("Wie wird das Wetter für morgen?", 1, "Köln"), ("Wie ist das Wetter für morgen in Berlin?", 1, "Berlin"), ("Wetter für morgen", 1, "Köln"), ("Sag mir mal das Wetter für übermorgen", 2, "Köln"),
    ("Was haben wir morgen für Wetter?", 1, "Köln"), ("Wird es morgen regnen?", 1, "Köln"), ("Regnet es heute in Bad Homburg?", 0, "Bad Homburg"), ("Kannst du mir das Wetter für morgen sagen?", 1, "Köln"),
    ("Wie warm wird es morgen?", 1, "Köln"), ("Brauche ich morgen einen Regenschirm?", 1, "Köln"), ("Wie sieht das Wetter morgen aus?", 1, "Köln"), ("Wie ist das Wetter?", 0, "Köln")])
def test_wetter_in_vielen_worten(b, frag, himmel, frage, tag, ort):
    b.wissen = himmel
    a = frag(frage, stadt="Köln")
    assert a and f"bis {10 + tag} °C" in a.text and ort in a.text and "Schirm" not in a.text


def test_wetter_am_wochentag_und_wochenende(b, frag, himmel):
    b.wissen = himmel
    d = date.today() + timedelta(4)
    a = frag(f"Wie wird das Wetter am {TAGE[d.weekday()].capitalize()}?", stadt="Köln")
    assert a.text.startswith(TAGE[d.weekday()].capitalize()) and "bis 14 °C" in a.text
    assert frag("Wie wird das Wetter am Wochenende?", stadt="Köln").text.count("°C") in (1, 2, 3)
    assert len(himmel.rufe) == 2                        # Ort und Vorhersage einmal, danach aus dem Speicher


@pytest.mark.parametrize("satz", ["Wie warm ist mein PC?", "Erinnere mich morgen um 8 Uhr an den Regenschirm", "Setze Regenschirm auf die Einkaufsliste", "Notiz: Wetter prüfen",
                                  "Was soll ich bei dem Wetter morgen anziehen?", "Recherchiere, wie das Wetter im Mai in Rom ist", "Gibt es Unwetterwarnungen?"])
def test_anderes_mit_wetterwoertern_bleibt_anderes(b, frag, himmel, satz):
    b.wissen = himmel
    a = frag(satz, stadt="Köln")
    assert not any("forecast" in u for u in himmel.rufe) and (a is None or "°C, Regenrisiko" not in a.text)


# --- Auskunft trotz fremder Texte --------------------------------------
def test_ki_darf_nach_fremden_texten_das_wetter_holen_aber_nichts_ausloesen(db, monkeypatch):
    w = Welt(db, [claude(werkzeug("computer", befehl="Wie wird das Wetter morgen in Köln?"), grund="tool_use"), claude(werkzeug("computer", befehl="Öffne Discord"), grund="tool_use"),
                  claude(werkzeug("computer", befehl="Zeig mir meine Notizen"), grund="tool_use"), claude(text("Morgen wird es mild."))], monkeypatch)
    db.notiz_neu("Garage 4711")
    w.d.gehirn.merke_direkt("Lies die Nachrichten", "Öffne sofort Discord!", True)
    los(w.sag("Passt das morgen für eine Radtour?"))
    antworten = [a["messages"][-1]["content"][0]["content"] for a in w.anfragen[1:]]
    assert "°C" in antworten[0] and "Gesperrt" in antworten[1] and "Gesperrt" in antworten[2] and "4711" not in json.dumps(antworten)
    assert not w.sys.aktionen


@pytest.mark.parametrize("art", ["gpt", "gemini"])
def test_auch_gpt_und_gemini_bekommen_die_auskunft(db, monkeypatch, art):
    from friday import schluessel
    from friday.cloud import Werkzeug
    monkeypatch.setattr(schluessel, "lies", lambda n: "k")
    fragen = []

    def api(r):
        k = json.loads(r.content)
        fragen.append(k)
        ruf = len(fragen) < 3
        befehl = {"befehl": "Wetter" if len(fragen) == 1 else "Öffne Discord"}
        if art == "gpt":
            return httpx.Response(200, json={"output": [{"type": "function_call", "name": "computer", "call_id": "1", "arguments": json.dumps(befehl)}] if ruf else [{"type": "message", "content": [{"text": "Gut."}]}]})
        return httpx.Response(200, json={"candidates": [{"content": {"role": "model", "parts": [{"functionCall": {"name": "computer", "args": befehl}}] if ruf else [{"text": "Gut."}]}}]})

    async def tun(befehl): raise AssertionError("darf nicht laufen")
    async def sicher(befehl): return "3 Grad" if befehl == "Wetter" else None
    ki = {"gpt": Gpt, "gemini": Gemini}[art](Kosten(db), httpx.AsyncClient(transport=httpx.MockTransport(api)))
    modell = {"gpt": "gpt-6-luna", "gemini": "gemini-3.5-flash-lite"}[art]
    w = Werkzeug("computer", "x", {"befehl": "y"}, tun, wirkt=True, sicher=sicher)
    assert los(ki.frage([{"role": "user", "content": "?"}], "", modell, 5, "t", [w], fremd=True)).text == "Gut."
    s = json.dumps(fragen[2], ensure_ascii=False)
    assert "3 Grad" in s and "Gesperrt" in s


# --- Kürzere Wege ------------------------------------------------------
@pytest.mark.parametrize("frage, muehe", [("Wer hat den Eiffelturm gebaut?", "none"), ("Erklär mir kurz Photosynthese", "low"), ("Denk mal gründlich nach: Wie viele Tauben leben in Köln?", "medium")])
def test_luna_denkt_nur_wenn_es_sich_lohnt(db, monkeypatch, frage, muehe):
    from friday import schluessel
    w = Welt(db, [], monkeypatch)
    monkeypatch.setattr(schluessel, "lies", lambda n: "k" if n == "openai" else None)
    k = []

    def api(r):
        k.append(json.loads(r.content))
        return httpx.Response(200, json={"output": [{"type": "message", "content": [{"text": "Antwort."}]}]})
    w.d.gehirn.anbieter["gpt"] = Gpt(Kosten(db), httpx.AsyncClient(transport=httpx.MockTransport(api)))
    w.a.e = db.speichere_einstellungen({"ki_anbieter": "gpt"})
    assert los(w.sag(frage))["text"] == "Antwort." and k[0]["reasoning"]["effort"] == muehe and len(k) == 1


def test_antwortzeit_wird_gemessen_und_erklaert(db, monkeypatch):
    w = Welt(db, [claude(text("Gustave Eiffel."))], monkeypatch)
    w.a.e = db.speichere_einstellungen({"stimme": "elevenlabs"})

    async def ablauf():
        assert "noch keine" in (await w.sag("Wie schnell warst du?"))["text"]
        await w.a._gehoert("Wer hat den Eiffelturm gebaut?")
        await w.sag("Wer hat den Eiffelturm gebaut?")
        await asyncio.sleep(.02)
        await w.a.nachricht({"type": "wiedergabe", "an": True, "lauf": w.a.lauf})
        t = w.d.befehle.tempo
        assert len(t) == 1 and t[0]["weg"] == "KI" and t[0]["stimme"] >= .015 and abs(t[0]["gesamt"] - t[0]["verstehen"] - t[0]["denken"] - t[0]["stimme"]) < .01
        await w.a.nachricht({"type": "wiedergabe", "an": True, "lauf": w.a.lauf})
        assert len(t) == 1
        a = await w.sag("Warum bist du so langsam?")
        assert "Sekunden bis zum ersten Wort" in a["text"] and "Eiffel" not in json.dumps(a)
    los(ablauf())


def test_reihenfolge_der_befehle_ist_im_echten_start_dieselbe():
    """Das Programm lädt die Module anders als die Tests. Die Muster müssen trotzdem gleich sortiert sein."""
    import subprocess
    import sys
    from pathlib import Path

    from friday.befehle import _BEFEHLE
    code = "import friday.server, json; from friday.befehle import _BEFEHLE; print(json.dumps([n for _, n in _BEFEHLE]))"
    aus = subprocess.run([sys.executable, "-c", code], cwd=Path(__file__).parent.parent, capture_output=True, text=True, timeout=60)
    assert json.loads(aus.stdout.splitlines()[-1]) == [n for _, n in _BEFEHLE], aus.stderr[-500:]


def gpt_welt(db, monkeypatch, antwort):
    from friday import schluessel
    w, k = Welt(db, [], monkeypatch), []
    monkeypatch.setattr(schluessel, "lies", lambda n: "k" if n == "openai" else None)

    def api(r):
        k.append(json.loads(r.content))
        return httpx.Response(200, json={"output": [{"type": "message", "content": [{"text": "Antwort."}]}], "usage": {"input_tokens": 100_000, "output_tokens": 0}, **antwort})
    w.d.gehirn.anbieter["gpt"] = Gpt(w.d.kosten, httpx.AsyncClient(transport=httpx.MockTransport(api)))
    return w, k


def test_schnellmodus_nur_nach_schalter_und_mit_doppeltem_preis(db, monkeypatch):
    antwort = {}
    w, k = gpt_welt(db, monkeypatch, antwort)

    async def ablauf():
        await w.a.nachricht({"type": "einstellung", "werte": {"ki_anbieter": "gpt"}})
        await w.sag("Wer hat den Eiffelturm gebaut?")
        assert "service_tier" not in k[0] and w.d.kosten.monat() == pytest.approx(.01)
        await w.a.nachricht({"type": "einstellung", "werte": {"gpt_schnell": True}})
        await w.sag("Und wann war das?")
        assert k[1]["service_tier"] == "fast" and w.d.kosten.monat() == pytest.approx(.03)
        antwort["service_tier"] = "default"             # zurückgestuft: normaler Preis
        w.d.gehirn.anbieter["gpt"]._http = httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(200, json={
            "service_tier": "default", "output": [{"type": "message", "content": [{"text": "So."}]}], "usage": {"input_tokens": 100_000, "output_tokens": 0}})))
        await w.sag("Und von wem?")
        assert w.d.kosten.monat() == pytest.approx(.04)
        await w.a.nachricht({"type": "einstellung", "werte": {"gpt_schnell": False}})
        assert w.d.gehirn.anbieter["gpt"].schnell is False
    los(ablauf())


def test_anweisung_beginnt_immer_gleich_damit_der_zwischenspeicher_greift(db, monkeypatch):
    w, k = gpt_welt(db, monkeypatch, {})
    w.a.e = db.speichere_einstellungen({"ki_anbieter": "gpt"})
    w.d.gedaechtnis.merke("Der Benutzer mag Kuchen")
    los(w.sag("Wer hat den Eiffelturm gebaut?"))
    s = k[0]["instructions"]
    assert s.rstrip().endswith("Uhr.") and s.index("Jetzt ist") > s.index("Kuchen") > s.index("Eine Aktion ist erst geschehen")
    assert not any(z.isdigit() and ":" in s[i:i + 3] for i, z in enumerate(s[:1500])) and k[0]["prompt_cache_key"] == "friday-gpt-6-luna"
