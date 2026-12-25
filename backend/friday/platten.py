"""Echte Lese- und Schreibwerte je Laufwerk, ohne Administratorrechte. Was Windows nicht hergibt, fehlt in der Antwort."""
from __future__ import annotations

import sys
import time


def _zaehler_windows() -> dict[str, tuple[int, int]]:
    """Fragt jedes Laufwerk selbst (IOCTL_DISK_PERFORMANCE). So bleiben zwei Laufwerke auf derselben Festplatte getrennt."""
    import ctypes
    from ctypes import wintypes

    import psutil

    class Leistung(ctypes.Structure):
        _fields_ = [("gelesen", ctypes.c_longlong), ("geschrieben", ctypes.c_longlong), ("zeiten", ctypes.c_longlong * 3),
                    ("anzahl", wintypes.DWORD * 4), ("stand", ctypes.c_longlong), ("nummer", wintypes.DWORD), ("name", wintypes.WCHAR * 8)]

    k = ctypes.WinDLL("kernel32", use_last_error=True)
    k.CreateFileW.restype = wintypes.HANDLE
    k.CreateFileW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, wintypes.LPVOID, wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE]
    k.DeviceIoControl.argtypes = [wintypes.HANDLE, wintypes.DWORD, wintypes.LPVOID, wintypes.DWORD, wintypes.LPVOID, wintypes.DWORD,
                                  ctypes.POINTER(wintypes.DWORD), wintypes.LPVOID]
    k.CloseHandle.argtypes = [wintypes.HANDLE]
    aus = {}
    for p in psutil.disk_partitions():
        name = p.mountpoint.rstrip("\\/")
        if len(name) != 2 or not p.fstype or "cdrom" in p.opts:
            continue
        h = k.CreateFileW(f"\\\\.\\{name}", 0, 3, None, 3, 0, None)     # Zugriff 0: nur Zähler, kein Lesen von Daten
        if h in (None, wintypes.HANDLE(-1).value):
            continue
        try:
            z, n = Leistung(), wintypes.DWORD()
            if k.DeviceIoControl(h, 0x70020, None, 0, ctypes.byref(z), ctypes.sizeof(z), ctypes.byref(n), None):
                aus[name] = (z.gelesen, z.geschrieben)
        finally:
            k.CloseHandle(h)
    return aus


def _zaehler_sonst() -> dict[str, tuple[int, int]]:
    import psutil

    alle = psutil.disk_io_counters(perdisk=True) or {}
    return {p.mountpoint.rstrip("/") or "/": (z.read_bytes, z.write_bytes) for p in psutil.disk_partitions()
            if (z := alle.get(p.device.rsplit("/", 1)[-1]))}


class Platten:
    def __init__(self, zaehler=None, uhr=time.monotonic):
        self.zaehler, self.uhr = zaehler or (_zaehler_windows if sys.platform == "win32" else _zaehler_sonst), uhr
        self.alt: dict[str, tuple[int, int]] = {}
        self.wann = 0.0

    def tempo(self) -> dict[str, dict[str, int]]:
        """Bytes je Sekunde seit der letzten Abfrage. Die erste Abfrage und lange Pausen ergeben noch keinen Wert."""
        try:
            neu, jetzt = self.zaehler(), self.uhr()
        except (OSError, RuntimeError):
            return {}
        alt, dauer = self.alt, jetzt - self.wann
        self.alt, self.wann = neu, jetzt
        if not alt or not 0.2 < dauer < 30:
            return {}
        return {n: {"lesen": max(0, round((a - alt[n][0]) / dauer)), "schreiben": max(0, round((b - alt[n][1]) / dauer))}
                for n, (a, b) in neu.items() if n in alt}
