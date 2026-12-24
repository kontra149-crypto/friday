"""Lokale Stimme und Windows-Stimme. ElevenLabs läuft im Electron-Teil (eleven.cjs, voice.cjs).

Fällt eine Stimme aus, springt keine andere ein. Der Benutzer entscheidet selbst.
"""
from __future__ import annotations

import io
import os
import subprocess
import sys
import tempfile
import threading
import wave
from pathlib import Path

import numpy as np

from . import modelle
from .config import Einstellungen
from .datenbank import Datenbank
from .sprache_de import aussprache

class StimmFehler(RuntimeError):
    pass


def _wav(x: np.ndarray, rate: int) -> bytes:
    puffer = io.BytesIO()
    with wave.open(puffer, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    return puffer.getvalue()


class Stimme:
    def __init__(self, db: Datenbank):
        self.db = db
        self._tts = None
        self._lock = threading.Lock()

    @property
    def lokal_bereit(self) -> bool:
        return modelle.vorhanden("stimme")

    def lade(self) -> None:
        with self._lock:
            if self._tts is None:
                import sherpa_onnx as so

                m = modelle.pfad("stimme")
                self._tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(
                    supertonic=so.OfflineTtsSupertonicModelConfig(
                        duration_predictor=str(m / "duration_predictor.int8.onnx"),
                        text_encoder=str(m / "text_encoder.int8.onnx"),
                        vector_estimator=str(m / "vector_estimator.int8.onnx"),
                        vocoder=str(m / "vocoder.int8.onnx"), tts_json=str(m / "tts.json"),
                        unicode_indexer=str(m / "unicode_indexer.bin"), voice_style=str(m / "voice.bin")),
                    num_threads=2)))

    def sprich(self, satz: str, e: Einstellungen) -> tuple[bytes, str]:
        """Ein Satz als Audiodatei: (Daten, Quelle). Es spricht genau die gewählte Stimme oder keine."""
        text = aussprache(satz)
        if e.stimme == "windows":
            return self._windows(text), "windows"
        if not self.lokal_bereit:
            raise StimmFehler("Die lokale Stimme ist noch nicht installiert. Im Zahnrad unter Sprache und Ton kannst du sie laden.")
        return self._lokal(text, e), "lokal"

    def _lokal(self, text: str, e: Einstellungen) -> bytes:
        import sherpa_onnx as so

        self.lade()
        g = so.GenerationConfig()
        g.sid, g.speed, g.num_steps, g.silence_scale = e.sprecherin, e.tempo, 8, 0.4
        g.extra = {"lang": "de"}
        with self._lock:
            a = self._tts.generate(text, g)
        x = np.asarray(a.samples, dtype=np.float32)
        if not len(x):
            raise StimmFehler("Die lokale Stimme hat keinen Ton erzeugt.")
        laut = np.where(np.abs(x) > .004)[0]           # Stille am Rand kürzen: schnellere Antwort
        if len(laut):
            x = x[max(0, laut[0] - 900): laut[-1] + int(a.sample_rate * .16)]
        return _wav(x * min(3.0, .8 / max(.05, float(np.abs(x).max()))), a.sample_rate)

    @staticmethod
    def _windows(text: str) -> bytes:
        if sys.platform != "win32":
            raise StimmFehler("Es ist keine Stimme installiert.")
        skript = ("$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Speech;"
                  "$r=[IO.StreamReader]::new([Console]::OpenStandardInput(),[Text.Encoding]::UTF8);"
                  "$s=[Speech.Synthesis.SpeechSynthesizer]::new();"
                  "$s.SelectVoiceByHints('Female','NotSet',0,[Globalization.CultureInfo]::GetCultureInfo('de-DE'));"
                  "$s.SetOutputToWaveFile($env:FRIDAY_WAV);$s.Speak($r.ReadToEnd());$s.Dispose()")
        try:
            with tempfile.TemporaryDirectory(prefix="friday-") as ordner:
                ziel = Path(ordner) / "satz.wav"
                r = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", skript],
                                   input=text.encode("utf-8"), env={**os.environ, "FRIDAY_WAV": str(ziel)},
                                   capture_output=True, timeout=30, creationflags=0x08000000)
                daten = ziel.read_bytes() if ziel.is_file() else b""
        except (OSError, subprocess.SubprocessError) as f:
            raise StimmFehler("Die Windows-Stimme ist nicht verfügbar.") from f
        if r.returncode or len(daten) < 100:
            raise StimmFehler("Die Windows-Stimme ist nicht verfügbar.")
        return daten
