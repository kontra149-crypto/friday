"""Hören: Sprachaktivität, Spracherkennung und Aktivierungswort. Alles lokal, nichts wird gespeichert."""
from __future__ import annotations

import difflib
import re
import threading

import numpy as np

from . import modelle

RATE = 16000
FENSTER = 512

STOPP = re.compile(r"^(?:(?:hey |hallo )?(?:friday|freitag)\s*)?(?:stopp?|halt|sei (?:kurz |mal )?(?:ruhig|still|leise)|"
                   r"ruhe|abbrechen|abbruch|warte(?: kurz| mal)?|moment(?: mal)?|genug|not ?aus)(?:\s+(?:friday|freitag|bitte))?$")

# Mitten im Mikrofonton, während Friday spricht: nur Wörter, die sonst kaum fallen. „Halt“ und „Ruhe“ zählen allein oder mit Namen.
STOPP_DRIN = re.compile(r"\bstopp?(?:en)?\b|\babbrechen\b|\bsei (?:\w+ )?(?:ruhig|still|leise)\b|\b(?:friday|freitag) (?:halt|ruhe)\b|^(?:halt|ruhe|genug)$")
HORCH = int(1.3 * RATE)      # so viel Ton wird dabei jeweils geprüft


def glatt(text: str) -> str:
    return " ".join(re.sub(r"[^\wäöüß]+", " ", text.lower()).split())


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
                    joiner=str(m / "joiner.int8.onnx"), tokens=str(m / "tokens.txt"), num_threads=2,
                    model_type="nemo_transducer")

    def text(self, ton: np.ndarray) -> str:
        self.lade()
        with self._lock:
            s = self._r.create_stream()
            s.accept_waveform(RATE, ton)
            self._r.decode_stream(s)
            return s.result.text.strip()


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

    def fuettere(self, pcm16: bytes) -> list[np.ndarray]:
        neu = np.frombuffer(pcm16[: len(pcm16) // 2 * 2], dtype="<i2").astype(np.float32) / 32768
        self._rest = np.concatenate([self._rest, neu])
        while len(self._rest) >= FENSTER:
            self._vad.accept_waveform(self._rest[:FENSTER])
            self._rest = self._rest[FENSTER:]
        fertig = []
        while not self._vad.empty():
            fertig.append(np.array(self._vad.front.samples, dtype=np.float32))
            self._vad.pop()
        return fertig

    @property
    def spricht(self) -> bool:
        return self._vad.is_speech_detected()

    def leere(self) -> None:
        self._vad.reset()
        self._rest = np.zeros(0, dtype=np.float32)


def nach_aktivierung(text: str, woerter: list[str]) -> str | None:
    """Gibt den Befehl nach dem Aktivierungswort zurück, '' bei bloßer Ansprache, None ohne Treffer.

    Ein einzelnes Wort wie „Friday“ zählt nur ganz am Anfang. „Freitag“ allein ist nie ein
    Aktivierungswort, solange es nicht ausdrücklich eingetragen wird.
    """
    gesagt = glatt(text).split()
    for wort in sorted(woerter, key=lambda w: -len(w.split())):
        soll = glatt(wort).split()
        for start in range(0, 2 if len(soll) > 1 else 1):   # ein Füllwort davor ist erlaubt („Ähm, hey Friday“)
            ist = gesagt[start:start + len(soll)]
            if len(ist) < len(soll):
                continue
            if all(a == b or (len(b) >= 4 and difflib.SequenceMatcher(None, a, b).ratio() >= .8) or
                   (b == "hey" and a in ("hei", "he", "ey", "hi")) for a, b in zip(ist, soll)):
                # Rest aus dem Originaltext, damit Groß- und Kleinschreibung erhalten bleibt
                original = re.findall(r"\S+", re.sub(r"[^\w\säöüÄÖÜß.,:%'’-]+", " ", text))
                zaehler, i = 0, 0
                while i < len(original) and zaehler < start + len(soll):
                    zaehler += len(glatt(original[i]).split())
                    i += 1
                return " ".join(original[i:]).strip(" ,.-")
    return None
