"""Gefühle: Der Zusammenhang zählt, nicht das einzelne Wort. Und die Marke der KI bleibt unsichtbar."""
import asyncio
import json

import httpx
import pytest
from test_neu import Welt, claude, text, werkzeug

from friday.gefuehle import Filter, Gefuehl, Lage, trenne


def deute(*saetze):
    lage = Lage()
    for s in saetze:
        g = lage.nutzer(s)
    return g.gefuehl if g else None


@pytest.mark.parametrize("satz, soll", [
    ("Hallo Friday", "begruessung"), ("Guten Morgen!", "begruessung"),
    ("Ich hatte heute einen richtig schlechten Tag.", "mitgefuehl"), ("Mir geht es heute gar nicht gut", "mitgefuehl"), ("Geht mir echt mies", "mitgefuehl"),
    ("Ich habe meine Prüfung bestanden!", "freude"), ("Ich bin so stolz auf mich", "freude"), ("Ich habe den Job bekommen", "freude"),
    ("Ich habe meine Prüfung nicht bestanden.", "mitgefuehl"), ("Ich habe die Prüfung leider nicht mehr bestanden", "mitgefuehl"), ("Ich bin durchgefallen", "mitgefuehl"),
    ("Mein Hund ist gestern gestorben", "mitgefuehl"), ("Meine Freundin hat Schluss gemacht", "mitgefuehl"),
    ("Ich dachte, ich hätte nicht bestanden, aber ich habe es geschafft!", "freude"),
    ("Vielen Dank für deine Hilfe.", "dank"), ("Danke, aber ich bin traurig", "mitgefuehl"),
    ("Das war doch nur ein Witz.", "humor"), ("Haha, der war gut", "humor"), ("Das ist kein Witz, mir geht es schlecht", "mitgefuehl"), ("Das ist kein Witz", None),
    ("Erzähl mir einen Witz", None), ("Ich muss dir etwas erzählen.", "zuhoeren"), ("Stell dir vor, was heute los war", "ueberraschung"),
    ("Wie können wir dieses Problem lösen?", None), ("Wie wird das Wetter morgen?", None), ("Öffne Discord", None), ("Hallo Friday, öffne Discord", None),
    ("Was ist Krebs?", None), ("Google nach Krankenhaus", None), ("Wer hat das Spiel gewonnen?", None), ("Wenn ich die Prüfung bestanden habe, feiern wir", None),
    ("Ich bin nicht mehr traurig", None), ("Hoffentlich habe ich bestanden", None), ("Mach das Licht im Krankenhaus aus", None),
])
def test_ein_satz(satz, soll):
    assert deute(satz) == soll


def test_nach_kummer_wird_nicht_gelaechelt():
    assert deute("Ich habe meine Prüfung nicht bestanden", "Danke für deine Hilfe") is None
    lage = Lage()
    lage.nutzer("Mein Opa ist gestorben")
    for x in ("freude", "humor", "dank", "ueberraschung"):
        assert lage.antwort(Gefuehl(x, 0.9)) is None
    assert lage.antwort(Gefuehl("mitgefuehl")).ernst and lage.antwort(Gefuehl("erklaeren")).gefuehl == "erklaeren"


def test_eindeutige_wende_hebt_die_sperre_auf():
    lage = Lage()
    lage.nutzer("Ich hatte einen schlechten Tag")
    g = lage.nutzer("Ich dachte, ich hätte nicht bestanden, aber ich habe es geschafft")
    assert g.gefuehl == "freude" and g.wechsel and not lage.ernst


@pytest.mark.parametrize("satz, soll", [
    ("Kannst du lächeln?", "begruessung"), ("Kannst du auch mal lächeln", "begruessung"), ("Lächle mal", "begruessung"), ("Lächel doch mal für mich", "begruessung"), ("Schau mal traurig", "mitgefuehl"),
    ("Mach mal ein überraschtes Gesicht", "ueberraschung"), ("Kannst du skeptisch gucken?", "skepsis"), ("Nick mal", "dank"), ("Kannst du auch grinsen?", "humor"), ("Du sollst traurig schauen", "mitgefuehl"), ("Ich will, dass du traurig schaust", "mitgefuehl"), ("Sei mal traurig", "mitgefuehl"), ("Nicht lächeln, schau traurig", "mitgefuehl"),
    ("Kannst du statt lächeln mal traurig schauen", "mitgefuehl"), ("Hör auf traurig zu schauen, lächle", "begruessung"), ("Kann ich mal lustige Videos schauen?", None), ("Bitte mach die lustige Musik an", None),
    ("Warum lächelst du nicht?", None), ("Hör auf zu lächeln", None), ("Ich kann gerade nicht lächeln", None), ("Mach lustige Musik an", None), ("Mach das Licht freundlicher", None), ("Kannst du mir beim Nachdenken helfen?", None)])
def test_ausdruck_auf_wunsch_auch_nach_kummer(satz, soll):
    """0.9.0: Nach dem Hamster gefragt, ob sie lächeln kann, zog sie die Mundwinkel nach unten."""
    lage = Lage()
    lage.nutzer("Mein Hamster ist gestorben")
    g = lage.nutzer(satz)
    assert (g and g.gefuehl) == soll
    if soll:
        assert g.wechsel and lage.antwort(Gefuehl("mitgefuehl", 0.8)) is None


def test_witz_nach_kummer_darf_wieder_lustig_sein():
    lage = Lage()
    lage.nutzer("Mein Hamster ist gestorben")
    assert lage.nutzer("Erzähl mir bitte einen Witz") is None and lage.antwort(Gefuehl("humor", 0.7)).gefuehl == "humor"


def test_trauer_haelt_sich_nicht_selbst_am_leben():
    lage = Lage()
    lage.nutzer("Mein Hamster ist gestorben")
    for _ in range(5):
        lage.antwort(Gefuehl("mitgefuehl", 0.8))
        lage.nutzer("Was gibt es Neues?")
    assert not lage.ernst


def test_der_ernst_vergeht():
    jetzt = [0.0]
    lage = Lage(lambda: jetzt[0])
    lage.nutzer("Ich bin traurig")
    assert lage.ernst
    jetzt[0] = 400
    assert not lage.ernst and lage.nutzer("Danke dir").gefuehl == "dank"


def test_kein_laecheln_bei_jeder_antwort():
    jetzt = [100.0]
    lage = Lage(lambda: jetzt[0])
    assert lage.antwort(Gefuehl("freude", 0.6))
    jetzt[0] += 5
    assert lage.antwort(Gefuehl("freude", 0.6)) is None and lage.antwort(Gefuehl("ruhe")) is None
    jetzt[0] += 30
    assert lage.antwort(Gefuehl("humor", 0.6))


def test_genickt_wird_nur_nach_echtem_erfolg():
    lage = Lage()
    assert lage.ergebnis("fertig", True).gefuehl == "bestaetigung" and lage.ergebnis("fertig", False) is None
    assert lage.ergebnis("fehler", False).gefuehl == "unsicherheit" and lage.ergebnis("frage", False).gefuehl == "rueckfrage"


def test_marke_wird_getrennt():
    assert trenne("[[freude 0.6]] Glückwunsch!") == ("Glückwunsch!", Gefuehl("freude", 0.6))
    assert trenne("[[Mitgefühl: 0,8]]\nDas tut mir leid.")[1] == Gefuehl("mitgefuehl", 0.8)
    assert trenne("[[quatsch 0.5]] Hallo") == ("Hallo", None)
    assert trenne("Liste [1] und [[a]] bleibt") == ("Liste [1] und [[a]] bleibt", None)


@pytest.mark.parametrize("weite", [1, 2, 3, 5, 9, 40])
def test_marke_kommt_nie_durch_den_strom(weite):
    text = "[[mitgefuehl 0.7]] Das tut mir leid. [Klammern] bleiben, auch [1]."
    f = Filter()
    aus = "".join(f.gib(text[i:i + weite]) for i in range(0, len(text), weite)) + f.neu()
    assert aus == "Das tut mir leid. [Klammern] bleiben, auch [1]." and f.gefuehl.gefuehl == "mitgefuehl"


MARKEN = ["[[mitgefuehl 0.8]]", "[[mitgefuehl]] 0.8", "[[mitgefuehl]] [[0.8]]", "[[mitgefuehl]][0.8]", "[mitgefuehl 0.8]", "[[mitgefuehl]\n0.8]", "[[mitgefuehl][0.8]]", "[[mitgefuehl|0.8]]", "[[Mitgefühl, Stärke 0,8]]",
          "[[mitgefuehl (0.8)]]", "**[[mitgefuehl 0.8]]**", "mitgefuehl 0.8", "[[mitgefuehl 0.8]] 0.8", "[[mitgefuehl 0.8", "[[mitgefuehl .8]]", "[[mitgefuehl: 0.8]]\n\n"]


@pytest.mark.parametrize("marke", MARKEN)
def test_auch_ungenaue_marken_sind_nie_zu_hoeren(marke):
    """0.9.0: GPT schrieb die Zahl hinter die Klammer, Friday sagte „0.8“."""
    for satz in ("Das tut mir leid. Er war sicher ein toller Hamster.", "Dank dir weiß ich das jetzt.", "Oh."):
        for weite in (1, 2, 3, 7, 200):
            f, t = Filter(), marke + " " + satz
            aus = "".join(f.gib(t[i:i + weite]) for i in range(0, len(t), weite)) + f.neu()
            assert aus == satz and f.gefuehl == Gefuehl("mitgefuehl", 0.8), (weite, aus)


@pytest.mark.parametrize("marke", ["[[traurig 0.7]]", "[[traurig]] 0.7", "[traurig 0.7]", "traurig 0.7", "[[traurig]]\n0.7\n", "[[Trauer: 0.7]]", "[[mitgefühl traurig 0.7]]", "(mitgefuehl 0.7)", "{{traurig 0.7}}", "[mitgefuehl] [0.7]",
                                   "[[mitgefuehl 07]]", "[[mitgefuehl]] 07", "[[mitgefuehl]] – 0.7 –", "mitgefuehl, 0.7:", "[[mitgefuehl-0.7]]", "[[mitgefuehl]]", "[[traurig]]", "0.7", "[[0.7]]", "[[quatsch]] 0.7", "[[mitgefuehl 0.7]] [[ruhe 0.5]]"])
def test_andere_woerter_und_nachgeschobene_zahlen_bleiben_stumm(marke):
    """0.9.1: Auf „Schau traurig“ schrieb die KI „traurig“ statt „mitgefuehl“, übrig blieb „0.7“."""
    for satz in ("So sehe ich aus, wenn ich traurig bin.", "Na gut."):
        for weite in (1, 2, 4, 9, 200):
            f, t = Filter(), marke + " " + satz
            assert "".join(f.gib(t[i:i + weite]) for i in range(0, len(t), weite)) + f.neu() == satz, weite
            assert ("0.7" == marke or "[[0.7]]" == marke or "quatsch" in marke) == (f.gefuehl is None) and (not f.gefuehl or f.gefuehl.gefuehl == "mitgefuehl")


@pytest.mark.parametrize("satz", ["0,5 Liter reichen.", "Freude ist ein Gefühl.", "Ruhe bitte!", "[1] sagt das.", "Dank dir ist es fertig.", "1 Kachel ist da.", "Skepsis: 3 Gründe gibt es.", "Ernst gemeint?"])
def test_gewoehnlicher_text_bleibt_ganz(satz):
    assert trenne("0.8 ist die Antwort.")[0] == "0.8 ist die Antwort."
    assert trenne(satz)[0] == satz and trenne("[[ruhe 0.5]] " + satz)[0] == satz


def test_abgebrochene_marke_bleibt_unsichtbar():
    f = Filter()
    assert f.gib("[[freu") == "" and f.neu() == ""


# ---- Im ganzen Ablauf, mit nachgestellter KI
def gefuehle(w): return [(n["gefuehl"], n["wann"]) for n in w.gesendet if n["type"] == "gefuehl"]


def test_marke_geht_nur_ans_gesicht_und_kostet_keine_eigene_anfrage(db, monkeypatch):
    w = Welt(db, [claude(text("[[mitgefuehl 0.8]] Das tut mir leid. Magst du erzählen, was los war?"))], monkeypatch)
    w.a.e = db.speichere_einstellungen({"stimme": "elevenlabs"})
    a = asyncio.run(w.sag("Der Chef war heute wieder unmöglich zu mir"))
    assert a["text"].startswith("Das tut mir leid.") and len(w.anfragen) == 1 and gefuehle(w) == [("mitgefuehl", "sprechen")]
    assert "[[" not in json.dumps([n for n in w.gesendet if n["type"] != "gefuehl"], ensure_ascii=False)
    assert "[[" not in json.dumps([dict(x) for x in w.d.gehirn.gespraeche.alle()], ensure_ascii=False, default=str)
    art = [n["type"] for n in w.gesendet]
    assert art.index("gefuehl") < art.index("sprich")


def test_strom_der_ki_wird_unterwegs_gereinigt(db, monkeypatch):
    w, da = Welt(db, [], monkeypatch), []
    melde = w.d.gehirn._ohne_marke(lambda art, t: da.append((art, t)))
    for x in ("[", "[freu", "de 0.7]", "] Glück", "wunsch!"):
        melde("text", x)
    melde("runde", "")
    assert "".join(t for a, t in da if a == "text") == "Glückwunsch!" and da[-1][0] == "runde" and w.d.gehirn.gefuehl.gefuehl == "freude"


def test_sofortige_reaktion_und_nicken_nach_erfolg(db, monkeypatch):
    w = Welt(db, [], monkeypatch)
    asyncio.run(w.sag("Notiz: Milch kaufen"))
    assert gefuehle(w) == [("bestaetigung", "sprechen")]
    w.gesendet.clear()
    asyncio.run(w.sag("Wie spät ist es?"))
    assert gefuehle(w) == []


def test_ki_lacht_nicht_ueber_kummer(db, monkeypatch):
    w = Welt(db, [claude(text("[[freude 0.9]] Kopf hoch!"))], monkeypatch)
    asyncio.run(w.sag("Ich habe meine Prüfung nicht bestanden."))
    assert gefuehle(w) == [("mitgefuehl", "jetzt")]


def test_nicken_auch_wenn_die_ki_den_auftrag_erledigt(db, monkeypatch):
    w = Welt(db, [claude(werkzeug("computer", befehl="Öffne Discord"), grund="tool_use"), claude(text("[[ruhe 0.5]] Discord ist offen."))], monkeypatch)
    a = asyncio.run(w.sag("Mir ist nach Quatschen mit den Jungs"))
    assert a["text"] == "Discord ist offen." and gefuehle(w) == [("bestaetigung", "sprechen")]


def test_mimik_aus_heisst_keine_marke_in_der_anweisung(db, monkeypatch):
    w = Welt(db, [claude(text("Vanille.")), claude(text("Vanille."))], monkeypatch)

    async def ablauf():
        await w.sag("Welches Eis magst du am liebsten?")
        await w.a.nachricht({"type": "kontext", "kontext": {"mimik": False}})
        await w.sag("Und welches noch?")
    asyncio.run(ablauf())
    assert "[[ruhe" in json.dumps(w.anfragen[0]) and "[[ruhe" not in json.dumps(w.anfragen[1])


def test_witz_wird_nur_einmal_erzaehlt(db, monkeypatch):
    """GPT schickt den Text manchmal in zwei Nachrichten oder der fertige Text weicht vom Strom ab."""
    from friday import schluessel
    from friday.cloud_mehr import Gpt
    witz = "Warum können Geister so schlecht lügen? Weil man direkt durch sie hindurchsieht."

    def strom(*nachrichten, ende=None):
        z = []
        for n in nachrichten:
            z.append({"type": "response.output_item.added", "item": {"type": "message"}})
            z += [{"type": "response.output_text.delta", "delta": n[i:i + 7]} for i in range(0, len(n), 7)]
        z.append({"type": "response.completed", "response": {"output": [{"type": "message", "content": [{"type": "output_text", "text": n}]} for n in (ende or nachrichten)]}})
        return "".join(f"data: {json.dumps(x)}\n\n" for x in z)
    for fall in (strom("[[humor 0.7]] " + witz, "[[humor 0.7]] " + witz), strom("[[humor]] 0.8 " + witz), strom("[[humor 0.7]] " + witz, ende=["[[humor 0.7]]\n" + witz.replace("? ", "?\n\n")]),
                 strom("[[humor 0.7]] " + witz + "\n\n" + witz)):
        w = Welt(db, [], monkeypatch)
        monkeypatch.setattr(schluessel, "lies", lambda n: "k" if n == "openai" else None)
        w.d.gehirn.anbieter["gpt"] = Gpt(w.d.kosten, httpx.AsyncClient(transport=httpx.MockTransport(lambda r, f=fall: httpx.Response(200, text=f, headers={"content-type": "text/event-stream"}))))
        w.a.e = db.speichere_einstellungen({"ki_anbieter": "gpt", "stimme": "elevenlabs"})
        asyncio.run(w.sag("Hast du was Lustiges über Geister auf Lager?"))
        rede = " ".join(s for n in w.gesendet if n["type"] == "sprich" for s in n["saetze"])
        assert rede.count("Geister") == 1 and rede.count("hindurchsieht") == 1 and rede.startswith("Warum") and "0" not in rede, rede
        assert gefuehle(w) == [("humor", "sprechen")]


def test_eingebauter_witz_bringt_ein_schmunzeln(db, monkeypatch):
    w = Welt(db, [], monkeypatch)
    asyncio.run(w.sag("Erzähl mir einen Witz"))
    assert gefuehle(w) == [("humor", "sprechen")]


# ---- 0.9.7: Nichts wird doppelt beantwortet
@pytest.mark.parametrize("gehoert, seit, soll", [
    ("durch sie hindurchsieht", .3, True), ("weil man direkt durch sie hin durch sieht", .5, True), ("hindurchsieht", .2, True), ("Weil man direkt durch sie hindurchsieht", 9, False),
    ("noch einen Witz", .5, False), ("Kannst du mir das erklären", .4, False), ("ja", 1.5, False), ("den verstehe ich nicht", .5, False), ("warum können Geister das", 1, False), ("", 1, False)])
def test_ihr_eigenes_echo_ist_keine_frage(gehoert, seit, soll):
    from friday.hoeren import eigenes_echo
    assert eigenes_echo(gehoert, "warum können geister so schlecht lügen weil man direkt durch sie hindurchsieht", seit) is soll


def test_echo_nach_der_antwort_loest_keine_zweite_aus(db, monkeypatch):
    import time

    import numpy as np
    w = Welt(db, [], monkeypatch)
    a = w.a

    async def ablauf():
        for text, ton_her in (("durch sie hindurchsieht", 0.1), ("Und jetzt noch einen anderen", 1.5)):
            a.rede, jetzt = "weil man direkt durch sie hindurchsieht", time.monotonic()
            a._ton_aus, a.folge_bis = jetzt - .5 - ton_her, jetzt + 5
            monkeypatch.setattr(type(w.d.erkenner), "text", lambda s, t, x=text: x)
            await a._verstehe(np.zeros(8000), False, jetzt)
    asyncio.run(ablauf())
    assert [n["text"] for n in w.gesendet if n["type"] == "gehoert"] == ["Und jetzt noch einen anderen"]


def test_eine_aeusserung_in_zwei_stuecken_gibt_eine_antwort(db, monkeypatch):
    import time

    import numpy as np
    w = Welt(db, [], monkeypatch)
    a = w.a

    async def ablauf():
        a.folge_bis = time.monotonic() + 5
        monkeypatch.setattr(type(w.d.erkenner), "text", lambda s, t: "Erzähl mir was über Hamster")
        jetzt = time.monotonic()
        await asyncio.gather(a._verstehe(np.zeros(8000), False, jetzt), a._verstehe(np.zeros(8000), False, jetzt))
    asyncio.run(ablauf())
    assert sum(n["type"] == "gehoert" for n in w.gesendet) == 1


def _rede(runden, ende):
    from friday.redefluss import Redefluss
    aus = []

    async def lauf():
        async def gib(_, s):
            aus.extend(s)
        f = Redefluss(gib)
        for i, t in enumerate(runden):
            if i:
                f.melde("runde", "")
            for k in range(0, len(t), 5):
                f.melde("text", t[k:k + 5])
                await asyncio.sleep(0)
        f.text(ende)
        await f.schluss()
    asyncio.run(lauf())
    return aus


def test_zweite_runde_sagt_nicht_dasselbe_mit_anderen_worten():
    aus = _rede(["Morgen wird es in Berlin regnerisch bei acht Grad. Moment noch.", "Morgen wird es in Berlin bei acht Grad regnerisch. Nimm einen Schirm mit."], "Morgen wird es in Berlin bei acht Grad regnerisch. Nimm einen Schirm mit.")
    assert sum("Berlin" in s for s in aus) == 1 and any("Schirm" in s for s in aus)
    # Innerhalb einer Antwort dürfen Sätze ähnlich sein
    t = "Am Montag wird es sonnig bei acht Grad. Am Dienstag wird es sonnig bei neun Grad. Am Mittwoch wird es sonnig bei zehn Grad."
    assert len(_rede([t], t)) == 3


def test_aufzaehlung_mit_link_wiederholt_nichts():
    t = "Das Sonnensystem hat acht Planeten:\n- Merkur\n- Venus\n- Erde\n\nDer größte ist Jupiter ([Wikipedia](https://de.wikipedia.org/wiki/Jupiter)). Er ist riesig."
    for ende in (t, t.replace("\n\n", "\n")):
        assert " ".join(_rede([t], ende)).count("Venus") == 1


def test_gpt_selbstgespraech_wird_nicht_gesprochen():
    import json

    from friday.cloud_mehr import Gpt

    class Antwort:
        def __init__(self, zeilen):
            self.zeilen = zeilen

        async def aiter_lines(self):
            for z in self.zeilen:
                yield z

    def strom(*teile):
        aus = []
        for phase, text in teile:
            aus.append({"type": "response.output_item.added", "item": {"type": "message", "phase": phase}})
            aus.append({"type": "response.output_text.delta", "delta": text})
        return Antwort([z for e in [*aus, {"type": "response.completed", "response": {"ok": 1}}] for z in ("data: " + json.dumps(e), "")])

    def lauf(*teile):
        aus = []
        asyncio.run(Gpt._sammle(strom(*teile), lambda art, t: aus.append((art, t))))
        return "".join(t for art, t in aus if art == "text")
    assert lauf(("commentary", "Ich schaue kurz nach dem Wetter."), ("final_answer", "Morgen regnet es.")) == "Morgen regnet es."
    assert lauf((None, "Morgen regnet es.")) == "Morgen regnet es."
