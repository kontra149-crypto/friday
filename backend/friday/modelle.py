"""Lädt die lokalen Sprachmodelle einmalig herunter und prüft ihre Prüfsummen.

Aufruf: python -m friday.modelle
"""
from __future__ import annotations

import hashlib
import shutil
import sys
import tarfile
from dataclasses import dataclass
from pathlib import Path

import httpx

from .config import modellordner

BASIS = "https://github.com/k2-fsa/sherpa-onnx/releases/download/"


@dataclass(frozen=True)
class Modell:
    name: str
    zweck: str
    url: str
    sha256: str
    mb: int
    pruefdatei: str


MODELLE = {
    "vad": Modell("silero_vad.onnx", "Sprachaktivität", BASIS + "asr-models/silero_vad.onnx",
                  "9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6", 1, "silero_vad.onnx"),
    "stimme": Modell("sherpa-onnx-supertonic-3-tts-int8-2026-05-11", "Deutsche Stimme",
                     BASIS + "tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2",
                     "82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427", 123,
                     "sherpa-onnx-supertonic-3-tts-int8-2026-05-11/vocoder.int8.onnx"),
    "hoeren": Modell("sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8", "Spracherkennung",
                     BASIS + "asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8.tar.bz2",
                     "a2bc508667e1016024d4a335627c1f3d866a0b9e70a2279fed299b18e756e3d1", 466,
                     "sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/encoder.int8.onnx"),
}


def pfad(schluessel: str) -> Path:
    return modellordner() / MODELLE[schluessel].name


def vorhanden(schluessel: str) -> bool:
    return (modellordner() / MODELLE[schluessel].pruefdatei).is_file()


def lade(schluessel: str, melde=print) -> None:
    m = MODELLE[schluessel]
    ordner = modellordner()
    ordner.mkdir(parents=True, exist_ok=True)
    teil = ordner / (m.name + ".teil")
    summe, geladen, letzte = hashlib.sha256(), 0, -1
    with httpx.stream("GET", m.url, follow_redirects=True, timeout=60) as r, teil.open("wb") as f:
        r.raise_for_status()
        gesamt = int(r.headers.get("content-length", m.mb * 1_000_000))
        for block in r.iter_bytes(1 << 20):
            f.write(block)
            summe.update(block)
            geladen += len(block)
            if (p := geladen * 100 // gesamt) >= letzte + 5:
                letzte = p
                melde(f"  {m.zweck}: {min(p, 100)} %")
    if summe.hexdigest() != m.sha256:
        teil.unlink()
        raise RuntimeError(f"{m.zweck}: Prüfsumme stimmt nicht. Download verworfen, bitte erneut starten.")
    if m.url.endswith(".tar.bz2"):
        melde(f"  {m.zweck}: wird entpackt ...")
        neu = ordner / (m.name + ".neu")
        shutil.rmtree(neu, ignore_errors=True)
        with tarfile.open(teil) as t:
            t.extractall(neu, filter="data")
        ziel = ordner / m.name
        shutil.rmtree(ziel, ignore_errors=True)
        (neu / m.name).rename(ziel)          # erst am Ende sichtbar: ein Abbruch hinterlässt nichts Halbes
        shutil.rmtree(neu, ignore_errors=True)
        teil.unlink()
    else:
        teil.replace(ordner / m.name)


def main() -> int:
    fehlend = [k for k in MODELLE if not vorhanden(k)]
    if not fehlend:
        print("Alle Sprachmodelle sind vorhanden.")
        return 0
    print(f"Lade {sum(MODELLE[k].mb for k in fehlend)} MB Sprachmodelle nach {modellordner()}")
    try:
        for k in fehlend:
            lade(k)
    except (httpx.HTTPError, OSError, RuntimeError, tarfile.TarError) as e:
        print(f"Fehler: {e}\nF.R.I.D.A.Y. startet trotzdem, aber ohne die fehlende Sprachfunktion.")
        return 1
    print("Fertig.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
