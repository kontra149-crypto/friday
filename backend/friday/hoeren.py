"""Hören: Sprachaktivität, Spracherkennung und Aktivierungswort. Alles lokal, nichts wird gespeichert."""
from __future__ import annotations

import difflib
import os
import re
import threading

import numpy as np

from . import modelle

RATE = 16000
FENSTER = 512
VORLAUF = int(.5 * RATE)     # so viel Ton vor dem erkannten Beginn geht mit: Leise Anfänge wie „Hey“ fallen sonst weg
NACHLAUF = int(.15 * RATE)

STOPP = re.compile(r"^(?:(?:hey |hallo )?(?:friday|freitag)\s*)?(?:stopp?|halt|sei (?:kurz |mal )?(?:ruhig|still|leise)|"
                   r"ruhe|abbrechen|abbruch|warte(?: kurz| mal)?|moment(?: mal)?|genug|not ?aus)(?:\s+(?:friday|freitag|bitte))?$")

# Mitten im Mikrofonton, während Friday spricht: nur Wörter, die sonst kaum fallen. „Halt“ und „Ruhe“ zählen allein oder mit Namen.
STOPP_DRIN = re.compile(r"\bstopp?(?:en)?\b|\babbrechen\b|\bsei (?:\w+ )?(?:ruhig|still|leise)\b|\b(?:friday|freitag) (?:halt|ruhe)\b|^(?:halt|ruhe|genug)$")
HORCH = int(1.3 * RATE)      # so viel Ton wird dabei jeweils geprüft


def glatt(text: str) -> str:
    return " ".join(re.sub(r"[^\wäöüß]+", " ", text.lower()).split())


def eigenes_echo(text: str, rede: str, seit: float) -> bool:
    """Kam das aus dem eigenen Lautsprecher? rede: was Friday zuletzt gesagt hat, seit: Sekunden seit dem letzten Ton.

    Verglichen wird unscharf, weil ein Rest am Satzende oft verstümmelt ankommt. Kurze Antworten wie „Ja“ oder „Morgen“
    zählen nur unmittelbar danach als Echo."""
    w = glatt(text).split()
    r = glatt(rede).split()[-(len(w) + 5):]     # nachklingen kann nur das Ende
    if not w or not r or seit > (4 if len(w) > 2 else .7):
        return False
    treffer = sum(any(x == y or len(x) > 3 and difflib.SequenceMatcher(None, x, y).ratio() > .74 for y in r) for x in w)
    if treffer < .75 * len(w):
        return False
    paare = set(zip(r, r[1:]))              # die Wörter müssen auch zusammenhängen, „noch einen Witz“ ist kein Echo
    return len(w) <= 2 or sum(any(difflib.SequenceMatcher(None, f"{a} {b}", f"{c} {d}").ratio() > .8 for c, d in paare) for a, b in zip(w, w[1:])) >= .5 * (len(w) - 1)


class Erkenner:
    """Spracherkennung. Lädt erst beim ersten Gebrauch und wird thread-sicher benutzt."""

    def __init__(self):
        self._r = None
        self._lock = threading.Lock()

    @property
    def bereit(self) -> bool:
        return modelle.vorhanden("hoeren") and modelle.vorhanden("vad")

    def lade(self) -> None:
        with self._lock:
            if self._r is None:
                import sherpa_onnx as so

                m = modelle.pfad("hoeren")
                self._r = so.OfflineRecognizer.from_transducer(
                    encoder=str(m / "encoder.int8.onnx"), decoder=str(m / "decoder.int8.onnx"),
                    joiner=str(m / "joiner.int8.onnx"), tokens=str(m / "tokens.txt"), num_threads=min(4, max(2, (os.cpu_count() or 4) // 2)),
                    model_type="nemo_transducer")

    def text(self, ton: np.ndarray) -> str:
        self.lade()
        with self._lock:
            s = self._r.create_stream()
            s.accept_waveform(RATE, ton)
            self._r.decode_stream(s)
            return s.result.text.strip()


def angehoben(ton: np.ndarray) -> np.ndarray:
    """Leise Sprache auf normale Lautstärke bringen, laute bleibt unverändert."""
    spitze = float(np.percentile(np.abs(ton), 99.5)) if len(ton) else 0
    return np.clip(ton * min(30, .35 / spitze), -1, 1) if 1e-4 < spitze < .35 else ton


class Sprachabschnitte:
    """Zerlegt den Mikrofonstrom in gesprochene Abschnitte."""

    def __init__(self, schwelle: float = 0.5):
        import sherpa_onnx as so

        c = so.VadModelConfig()
        c.silero_vad.model = str(modelle.pfad("vad"))
        c.silero_vad.threshold = schwelle
        c.silero_vad.min_silence_duration = 0.55
        c.silero_vad.min_speech_duration = 0.2
        c.silero_vad.max_speech_duration = 20
        c.sample_rate = RATE
        self._vad = so.VoiceActivityDetector(c, buffer_size_in_seconds=40)
        self._rest = np.zeros(0, dtype=np.float32)
        self._leeren()

    def _leeren(self) -> None:
        self._alt = np.zeros(0, dtype=np.float32)      # der letzte Ton, nur im Arbeitsspeicher
        self._ab = self._ende = 0                      # erste Probe darin, Ende des letzten Abschnitts

    def fuettere(self, pcm16: bytes) -> list[np.ndarray]:
        neu = np.frombuffer(pcm16[: len(pcm16) // 2 * 2], dtype="<i2").astype(np.float32) / 32768
        self._rest = np.concatenate([self._rest, neu])
        while len(self._rest) >= FENSTER:
            self._vad.accept_waveform(self._rest[:FENSTER])
            self._alt = np.concatenate([self._alt, self._rest[:FENSTER]])
            self._rest = self._rest[FENSTER:]
        fertig = []
        while not self._vad.empty():
            beginn, laenge = self._vad.front.start, len(self._vad.front.samples)
            von, bis = max(beginn - VORLAUF, self._ende, self._ab), beginn + laenge + NACHLAUF
            fertig.append(angehoben(self._alt[von - self._ab:bis - self._ab]))
            self._ende = beginn + laenge
            self._vad.pop()
        zu_viel = len(self._alt) - 24 * RATE
        if zu_viel > RATE:
            self._alt, self._ab = self._alt[zu_viel:], self._ab + zu_viel
        return fertig

    @property
    def spricht(self) -> bool:
        return self._vad.is_speech_detected()

    def leere(self) -> None:
        self._vad.reset()
        self._rest = np.zeros(0, dtype=np.float32)
        self._leeren()


# So schreibt die Erkennung „Friday“, wenn es deutsch, schnell oder leise gesprochen ist: Freide, Fide, Fry die, Free day, Fi Day …
NAME = re.compile(r"f(?:r[aeiyäj]{1,3}|[aeiy]{1,2})d[aeiyäj]{1,3}")
NAMEN = {"friede", "frieda", "frida"}         # gibt es wirklich, zählen allein nur als Anrede mit Komma oder Punkt
GRUSS = {"hey": {"hey", "hei", "he", "ey", "hi", "hay", "ei", "eh", "heey"}, "hallo": {"hallo", "hello", "halo", "hal", "hall", "alo"}}
GRUSS_FRIDAY = {"a", "ay", "hej", "okay", "ok"}      # „A Friday“: halb gehörtes „Hey“, zählt nie vor „Freitag“


def _wie(a: str, b: str) -> float:
    return difflib.SequenceMatcher(None, a, b).ratio()


def nach_aktivierung(text: str, woerter: list[str]) -> str | None:
    """Gibt den Befehl nach dem Aktivierungswort zurück, '' bei bloßer Ansprache, None ohne Treffer.

    „Friday“ darf verschluckt oder deutsch klingen, wenn „Hey“ oder „Hallo“ davor steht oder danach eine Pause folgt.
    Ein einzelnes Wort zählt sonst nur ganz am Anfang, „Friday“ auch als letztes Wort („Wie spät ist es, Friday?“).
    „Freitag“ allein ist nie ein Aktivierungswort, solange es nicht ausdrücklich eingetragen wird.
    """
    gesagt = glatt(text).split()
    original = re.findall(r"\S+", re.sub(r"[^\w\säöüÄÖÜß.,:%'’!?-]+", " ", text))

    def rest(n: int) -> str:                 # aus dem Originaltext, damit Groß- und Kleinschreibung erhalten bleibt
        zaehler, i = 0, 0
        while i < len(original) and zaehler < n:
            zaehler += len(glatt(original[i]).split())
            i += 1
        return " ".join(original[i:]).strip(" ,.-!?")

    def pause_nach(n: int) -> bool:
        zaehler = 0
        for o in original:
            zaehler += len(glatt(o).split())
            if zaehler >= n:
                return zaehler >= len(gesagt) or o[-1] in ",.!?:"
        return True

    for wort in sorted(woerter, key=lambda w: -len(w.split())):
        soll = glatt(wort).split()
        for start in range(0, 2 if len(soll) > 1 else 1):   # ein Füllwort davor ist erlaubt („Ähm, hey Friday“)
            ist = gesagt[start:start + len(soll)]
            if len(soll) == 1 and ist and ist[0] in NAMEN and not pause_nach(start + 1):
                continue
            if len(ist) == len(soll) and all(a == b or (len(b) >= 4 and _wie(a, b) >= .8) or a in GRUSS.get(b, ()) or b == "hey" and soll[-1] == "friday" and a in GRUSS_FRIDAY for a, b in zip(ist, soll)):
                return rest(start + len(soll))
            if soll[-1] != "friday" or len(gesagt) <= start + len(soll) - 1 or len(soll) > 1 and gesagt[start] not in GRUSS.get(soll[0], {soll[0]}) | (GRUSS_FRIDAY if soll[0] == "hey" else set()):
                continue
            ab = start + len(soll) - 1
            for n in (2, 1):                 # „Fry die“ kommt als zwei Wörter an
                if len(gesagt) < ab + n:
                    continue
                name = "".join(gesagt[ab:ab + n])
                if len(soll) > 1:
                    treffer = bool(NAME.fullmatch(name)) or n == 1 and name != "freitag" and _wie(name, "friday") >= .65
                else:
                    treffer = bool(NAME.fullmatch(name)) and (pause_nach(ab + n) or n == 1 and name[1] == "r" and name not in NAMEN) and (name not in NAMEN or len(gesagt) <= 8)
                if treffer:
                    return rest(ab + n)
    if "friday" in (glatt(w) for w in woerter) and 2 < len(gesagt) <= 14 and gesagt[-1] == "friday" and gesagt[-2] != "black":
        return re.sub(r"[\s,.!?-]*\S+\s*$", "", " ".join(original)).strip(" ,.-!?")
    return None
