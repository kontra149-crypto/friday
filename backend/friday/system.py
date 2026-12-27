"""Betriebssystem-Schicht.

`System` beschreibt, was F.R.I.D.A.Y. am Rechner tun kann. `WindowsSystem` setzt es für Windows um.
Auf anderen Systemen meldet `System` ehrlich, dass eine Funktion fehlt. macOS bekommt später eine
eigene Unterklasse, ohne dass Fähigkeiten oder Dashboard geändert werden müssen.

Es gibt hier bewusst keinen Weg, frei formulierte Shell-Befehle auszuführen.
"""
from __future__ import annotations

import base64
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request
import webbrowser
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import quote


class NichtVerfuegbar(RuntimeError):
    """Funktion gibt es auf diesem System nicht."""


@dataclass(frozen=True)
class Programm:
    name: str
    start: str          # AppID, Pfad oder URI
    art: str = "app"    # app | pfad | uri


@dataclass(frozen=True)
class Fenster:
    hwnd: int
    titel: str
    prozess: str


@dataclass(frozen=True)
class Laufwerk:
    buchstabe: str
    name: str           # Bezeichnung im Explorer, kann leer sein
    art: str            # fest | wechsel | netz | cd
    wurzel: str


class System:
    name = "unbekannt"

    def _fehlt(self):
        raise NichtVerfuegbar("Das geht nur unter Windows.")

    def programme(self) -> list[Programm]: return []
    def starte(self, p: Programm) -> None: self._fehlt()
    def fenster(self) -> list[Fenster]: return []
    def nach_vorn(self, f: Fenster) -> bool: self._fehlt()
    def minimiere(self, f: Fenster) -> bool: self._fehlt()
    def maximiere(self, f: Fenster) -> bool: self._fehlt()
    def schliesse(self, f: Fenster) -> None: self._fehlt()
    def monitore(self) -> list[tuple[int, int, int, int]]: return []
    def verschiebe(self, f: Fenster, monitor: int) -> bool: self._fehlt()
    def lautstaerke(self, prozent: int | None = None) -> int: self._fehlt()
    def stumm(self, an: bool) -> bool: self._fehlt()
    def eigener_ton_bleibt(self, eigene: set[int] | None = None) -> int: return 0     # nimmt Fridays Ton vom Absenken bei offenem Mikrofon aus, Zahl der Tonspuren
    def absenken(self, wert: int | None = None) -> int | None: return None      # Windows: 0 stumm, 1 um 80 %, 2 um 50 %, 3 nichts tun
    def medientaste(self, taste: str) -> None: self._fehlt()
    async def medien_aktuell(self) -> dict | None: return None   # was gerade läuft, egal in welchem Programm
    def sperren(self) -> bool: self._fehlt()
    def herunterfahren(self, sekunden: int, neustart: bool = False) -> bool: self._fehlt()
    def herunterfahren_abbrechen(self) -> bool: self._fehlt()

    def energiesparen(self) -> bool: self._fehlt()
    def helligkeit(self, prozent: int | None = None) -> int: self._fehlt()
    def audiogeraete(self) -> list[tuple[str, str]]: return []
    def waehle_audiogeraet(self, kennung: str) -> bool: self._fehlt()
    def virenschutz(self) -> dict | None: return None      # name, an, alter (Tage), scan (Zeitpunkt), defender, funde
    def virenscan(self) -> str: self._fehlt()              # sauber | fund | fehler, dauert Minuten
    def windows_updates(self) -> dict | None: return None  # liste [(Titel, wahlweise)], neustart, geprueft
    def festplatten(self) -> list[dict] | None: return None     # name, art, zustand: gut | warnung | defekt | unbekannt
    def beschaeftigt(self) -> bool: return False      # Spiel, Präsentation oder Vollbild
    def untaetig(self) -> float: return 0.0           # Sekunden ohne Eingabe

    def temperaturen(self) -> list[tuple[str, float]]:
        """(Bauteil, °C). Quellen ohne Administratorrechte: LibreHardwareMonitor, falls es läuft, und die Grafikkarte."""
        aus = aus_lhm(_hole_lhm())
        if not any(n == "Grafikkarte" for n, _ in aus):
            aus += [("Grafikkarte", t) for t in self._nvidia()]
        return aus

    @staticmethod
    def _nvidia() -> list[float]:
        exe = shutil.which("nvidia-smi")
        if not exe:
            return []
        try:
            r = subprocess.run([exe, "--query-gpu=temperature.gpu", "--format=csv,noheader,nounits"], capture_output=True, timeout=8,
                               creationflags=0x08000000 if sys.platform == "win32" else 0)
            return [float(z) for z in r.stdout.decode().split() if z.replace(".", "", 1).isdigit()][:4]
        except (OSError, subprocess.SubprocessError, ValueError):
            return []

    def oeffne_ordner(self, ordner: Path) -> None:
        if not ordner.is_dir():
            raise NichtVerfuegbar("Diesen Ordner gibt es nicht.")
        self._oeffne_uri(str(ordner))

    def laufwerke(self) -> list[Laufwerk]: return []
    def bekannte_ordner(self) -> dict[str, Path]: return {}       # Name im Explorer → echter Ort, auch wenn er verlegt wurde

    def oeffne_pfad(self, pfad: Path) -> None:
        """Ein vorhandener Ordner im Explorer oder eine vorhandene Datei mit ihrem Programm. Netzwerkadressen sind ausgeschlossen."""
        if not pfad.is_absolute() or str(pfad).startswith(("\\\\", "//")) or not pfad.exists():
            raise NichtVerfuegbar("Diesen Ort gibt es nicht.")
        self._oeffne_uri(str(pfad))

    def zeige_im_ordner(self, pfad: Path) -> None: self._fehlt()

    def oeffne_anruf(self, nummer: str) -> None:
        """Übergibt die Nummer an die Telefon-App. Gewählt wird erst dort, vom Benutzer selbst."""
        if not re.fullmatch(r"\+?\d{3,15}", nummer):
            raise ValueError("Keine gültige Telefonnummer.")
        self._oeffne_uri("tel:" + nummer)

    def oeffne_whatsapp(self, nummer: str) -> None:
        if not re.fullmatch(r"\+\d{6,15}", nummer):
            raise ValueError("Keine gültige Telefonnummer.")
        self._oeffne_uri("whatsapp://send?phone=" + nummer[1:])

    def oeffne_entwurf(self, uri: str) -> None:
        """Öffnet einen Entwurf in Mail oder WhatsApp. Gesendet wird er nur vom Benutzer selbst."""
        if not uri.startswith(("mailto:", "whatsapp://send?text=", "whatsapp://send?phone=")):
            raise ValueError("Nur Entwürfe sind erlaubt.")
        self._oeffne_uri(uri)

    def oeffne_spotify(self, suche: str) -> None:
        self._oeffne_uri("spotify:search:" + quote(suche[:150], safe=""))

    def _oeffne_uri(self, uri: str) -> None: self._fehlt()

    def oeffne_url(self, url: str) -> bool:
        if not url.startswith(("https://", "http://")):
            raise ValueError("Nur Webadressen sind erlaubt.")
        return webbrowser.open(url)

    def oeffne_im_browser(self, browser: str, url: str) -> bool:
        """Öffnet eine Seite in genau diesem Browser. False, wenn er nicht installiert ist."""
        return False

    def musikordner(self) -> Path:
        return Path.home() / "Music"


def _hole_lhm() -> dict:
    """Messwerte des kostenlosen LibreHardwareMonitor, wenn dort „Remote Web Server“ eingeschaltet ist."""
    try:
        with urllib.request.urlopen("http://127.0.0.1:8085/data.json", timeout=1.5) as r:
            return json.loads(r.read(4_000_000))
    except (OSError, ValueError):
        return {}


BAUTEIL = {"cpu.png": "Prozessor", "nvidia.png": "Grafikkarte", "ati.png": "Grafikkarte", "amd.png": "Grafikkarte", "intel.png": "Grafikkarte",
           "ram.png": "Arbeitsspeicher", "mainboard.png": "Mainboard", "hdd.png": "Festplatte"}
KEINE_MESSUNG = re.compile(r"limit|resolution|warning|critical|distance", re.I)


def aus_lhm(d: dict) -> list[tuple[str, float]]:
    """Je Bauteil der aussagekräftigste Wert, ohne Grenzwerte. Dieselben Regeln wie `ausLhm` in sensoren.cjs."""
    geraete: list[tuple[str, int, list[tuple[int, float]]]] = []     # Bauteil, Vorrang, Werte

    def rang(art: str, n: str) -> int:
        if art == "Prozessor":
            return 0 if "package" in n or "tctl/tdie" in n else 3 if "ccd" in n else 1 if any(x in n for x in ("tctl", "core max", "cpu cores")) else 2
        if art == "Grafikkarte":
            return 0 if "gpu core" in n else 1
        return 0 if art == "Arbeitsspeicher" or n in ("temperature", "composite temperature") else 1

    def gehe(k: dict, werte: tuple | None, tiefe: int) -> None:
        bild = str(k.get("ImageURL", "")).rsplit("/", 1)[-1]
        if bild in BAUTEIL:
            werte = (BAUTEIL[bild], {"nvidia.png": 0, "intel.png": 2}.get(bild, 1), [])
            geraete.append(werte)
        text, wert = str(k.get("Text", "")).lower(), str(k.get("Value", ""))
        if werte and "°C" in wert and not KEINE_MESSUNG.search(text):
            try:
                t = float(wert.replace("°C", "").replace(",", ".").strip())
            except ValueError:
                t = 0
            if 5 < t < 130:
                werte[2].append((rang(werte[0], text), t))
        kinder = k.get("Children")
        for x in kinder if isinstance(kinder, list) and tiefe < 12 else []:
            if isinstance(x, dict):
                gehe(x, werte, tiefe + 1)
    if isinstance(d, dict):
        gehe(d, None, 0)
    aus = []
    for art in dict.fromkeys(["Prozessor", "Grafikkarte", "Arbeitsspeicher", "Mainboard", "Festplatte"]):
        da = [(v, max(t for r, t in w if r == min(r for r, _ in w))) for a, v, w in geraete if a == art and w]
        if da:
            aus.append((art, max(t for v, t in da if v == min(v for v, _ in da))))
    return aus


# Feste Abfragen ohne Administratorrechte. Nichts daraus wird aus Benutzertext gebaut.
_SCHUTZ = """$o=@{}
try{$d=Get-MpComputerStatus -ErrorAction Stop
$s=@($d.QuickScanEndTime,$d.FullScanEndTime|?{$_}|sort -Descending)
$o.defender=@{an=[bool]$d.AntivirusEnabled;echtzeit=[bool]$d.RealTimeProtectionEnabled;alter=[int64]$d.AntivirusSignatureAge;modus=[string]$d.AMRunningMode;scan=$(if($s){([datetimeoffset]$s[0]).ToUnixTimeSeconds()}else{0})}}catch{}
try{$o.produkte=@(Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct -ErrorAction Stop|%{@{name=[string]$_.displayName;stand=[int64]$_.productState}})}catch{}
try{$o.funde=@(Get-MpThreat -ErrorAction Stop|?{$_.IsActive}|%{[string]$_.ThreatName})}catch{}"""
_UPDATES = """$o=@{}
$q=(New-Object -ComObject Microsoft.Update.Session).CreateUpdateSearcher();$q.Online=$false
$o.liste=@($q.Search('IsInstalled=0 and IsHidden=0').Updates|%{@{titel=[string]$_.Title;wahl=[bool]$_.BrowseOnly}})
try{$o.neustart=[bool](New-Object -ComObject Microsoft.Update.SystemInfo).RebootRequired}catch{}
try{$t=(New-Object -ComObject Microsoft.Update.AutoUpdate).Results.LastSearchSuccessDate;if($t){$o.geprueft=([datetimeoffset][datetime]::SpecifyKind($t,'Utc')).ToUnixTimeSeconds()}}catch{}"""
_PLATTEN = """$o=@{}
$o.liste=@(Get-CimInstance -Namespace root/Microsoft/Windows/Storage -ClassName MSFT_PhysicalDisk -ErrorAction Stop|%{@{name=[string]$_.FriendlyName;art=[int]$_.MediaType;stand=[int]$_.HealthStatus;bytes=[int64]$_.Size}})"""


def lies_schutz(d: dict | None) -> dict | None:
    """Aus Defender und Sicherheitscenter wird eine Aussage. Ein fremder Virenschutz zählt genauso."""
    if not isinstance(d, dict):
        return None
    m, andere = d.get("defender") or {}, [p for p in d.get("produkte") or [] if "defender" not in p["name"].lower()]
    aktiv = [p for p in andere if p["stand"] & 0xF000 == 0x1000]
    funde = [f for f in d.get("funde") or [] if f]
    if aktiv and not m.get("echtzeit"):
        return {"name": aktiv[0]["name"], "an": True, "alter": 0 if not aktiv[0]["stand"] & 0xF0 else 99, "scan": 0, "defender": False, "funde": funde}
    if m:
        return {"name": "Microsoft Defender", "an": bool(m.get("an") and m.get("echtzeit")), "alter": int(m.get("alter") or 0), "scan": int(m.get("scan") or 0),
                "defender": bool(m.get("an")) and "passive" not in str(m.get("modus")).lower(), "funde": funde}
    if d.get("produkte"):
        p = next((p for p in d["produkte"] if p["stand"] & 0xF000 == 0x1000), d["produkte"][0])
        return {"name": p["name"], "an": p["stand"] & 0xF000 == 0x1000, "alter": 0 if not p["stand"] & 0xF0 else 99, "scan": 0, "defender": False, "funde": funde}
    return None


def lies_updates(d: dict | None) -> dict | None:
    if not isinstance(d, dict) or "liste" not in d:
        return None
    # Die Virenkennungen kommen mehrmals täglich von selbst und zählen nicht als offenes Update
    return {"liste": [(u["titel"], bool(u["wahl"])) for u in d["liste"] or [] if "KB2267602" not in u["titel"]], "neustart": bool(d.get("neustart")), "geprueft": int(d.get("geprueft") or 0)}


def lies_platten(d: dict | None) -> list[dict] | None:
    if not isinstance(d, dict) or not d.get("liste"):
        return None
    return [{"name": " ".join(p["name"].split()) or "Laufwerk", "art": {3: "Festplatte", 4: "SSD"}.get(p["art"], "Laufwerk"), "gb": round(p["bytes"] / 1e9),
             "zustand": {0: "gut", 1: "warnung", 2: "defekt"}.get(p["stand"], "unbekannt")} for p in d["liste"]]


def ist_vollbild(klasse: str, maximiert: bool, r: tuple[int, int, int, int], schirme: list[tuple[int, int, int, int]]) -> bool:
    """Füllt das vorderste Fenster einen ganzen Bildschirm? Schreibtisch, Taskleiste und maximierte Fenster zählen nicht."""
    if maximiert or klasse in ("Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd", "XamlExplorerHostIslandWindow"):
        return False
    return any(r[0] <= m[0] and r[1] <= m[1] and r[2] >= m[2] and r[3] >= m[3] for m in schirme)


class WindowsSystem(System):
    name = "Windows"
    OHNE_FENSTER = 0x08000000  # CREATE_NO_WINDOW

    def __init__(self):
        import ctypes
        from ctypes import wintypes as w

        self.ct, self.w = ctypes, w
        self.u = u = ctypes.WinDLL("user32", use_last_error=True)
        self.dwm = ctypes.WinDLL("dwmapi")
        self.ENUM = ctypes.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
        self.MONENUM = ctypes.WINFUNCTYPE(w.BOOL, w.HMONITOR, w.HDC, ctypes.POINTER(w.RECT), w.LPARAM)
        for fn, args, res in [
            ("EnumWindows", [self.ENUM, w.LPARAM], w.BOOL),
            ("IsWindowVisible", [w.HWND], w.BOOL),
            ("IsIconic", [w.HWND], w.BOOL),
            ("IsZoomed", [w.HWND], w.BOOL),
            ("GetWindowTextLengthW", [w.HWND], ctypes.c_int),
            ("GetWindowTextW", [w.HWND, w.LPWSTR, ctypes.c_int], ctypes.c_int),
            ("GetWindowThreadProcessId", [w.HWND, ctypes.POINTER(w.DWORD)], w.DWORD),
            ("GetWindowLongW", [w.HWND, ctypes.c_int], w.LONG),
            ("ShowWindow", [w.HWND, ctypes.c_int], w.BOOL),
            ("SetForegroundWindow", [w.HWND], w.BOOL),
            ("GetForegroundWindow", [], w.HWND),
            ("GetClassNameW", [w.HWND, w.LPWSTR, ctypes.c_int], ctypes.c_int),
            ("PostMessageW", [w.HWND, w.UINT, w.WPARAM, w.LPARAM], w.BOOL),
            ("GetWindowRect", [w.HWND, ctypes.POINTER(w.RECT)], w.BOOL),
            ("SetWindowPos", [w.HWND, w.HWND] + [ctypes.c_int] * 4 + [w.UINT], w.BOOL),
            ("EnumDisplayMonitors", [w.HDC, ctypes.POINTER(w.RECT), self.MONENUM, w.LPARAM], w.BOOL),
            ("GetMonitorInfoW", [w.HMONITOR, ctypes.c_void_p], w.BOOL),
            ("LockWorkStation", [], w.BOOL),
            ("keybd_event", [w.BYTE, w.BYTE, w.DWORD, ctypes.c_size_t], None),
            ("SetProcessDpiAwarenessContext", [ctypes.c_void_p], w.BOOL),
        ]:
            f = getattr(u, fn)
            f.argtypes, f.restype = args, res
        u.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))  # echte Pixel auf gemischten Monitoren

    # Programme ---------------------------------------------------------
    def programme(self) -> list[Programm]:
        gefunden: dict[str, Programm] = {}
        for ordner in {Path(os.environ.get("PUBLIC", "C:/Users/Public")) / "Desktop", Path.home() / "Desktop",
                       Path(os.environ.get("OneDrive", str(Path.home()))) / "Desktop"}:
            if ordner.is_dir():
                for p in ordner.iterdir():
                    if p.suffix.lower() in (".lnk", ".url"):
                        gefunden[p.stem.lower()] = Programm(p.stem, str(p), "pfad")
        for name, pfad in self._registry_pfade():
            gefunden.setdefault(name.lower(), Programm(name, pfad, "pfad"))
        # Startmenü und Microsoft Store: deckt fast alles ab und hat Vorrang.
        befehl = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | Select-Object Name,AppID | ConvertTo-Json"
        try:
            roh = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", befehl],
                                 capture_output=True, timeout=30, creationflags=self.OHNE_FENSTER).stdout
            daten = json.loads(roh.decode("utf-8", "replace") or "[]")
        except (OSError, subprocess.SubprocessError, ValueError):
            daten = []
        for d in daten if isinstance(daten, list) else [daten]:
            if d.get("Name") and d.get("AppID"):
                gefunden[d["Name"].lower()] = Programm(d["Name"], d["AppID"], "app")
        return [p for k, p in gefunden.items() if not any(x in k for x in ("uninstall", "deinstall"))]

    @staticmethod
    def _registry_pfade():
        import winreg

        for wurzel in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
            try:
                with winreg.OpenKey(wurzel, r"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths") as k:
                    for i in range(winreg.QueryInfoKey(k)[0]):
                        name = winreg.EnumKey(k, i)
                        try:
                            pfad = os.path.expandvars(winreg.QueryValue(k, name)).strip('"')
                        except OSError:
                            continue
                        if pfad and Path(pfad).is_file():
                            yield Path(name).stem, pfad
            except OSError:
                continue

    BROWSER = {"Google Chrome": ("chrome.exe", "chrome"), "Microsoft Edge": ("msedge.exe", "edge"), "Firefox": ("firefox.exe", "firefox"),
               "Opera": ("opera.exe", "opera"), "Brave": ("brave.exe", "brave"), "Vivaldi": ("vivaldi.exe", "vivaldi")}

    def browser_pfad(self, browser: str) -> str | None:
        """Sucht nur an den Stellen, an denen Windows Browser selbst einträgt."""
        import winreg

        exe, wort = self.BROWSER[browser]
        for wurzel in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
            orte = [rf"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\{exe}"]
            try:
                with winreg.OpenKey(wurzel, r"SOFTWARE\Clients\StartMenuInternet") as k:
                    orte += [rf"SOFTWARE\Clients\StartMenuInternet\{n}\shell\open\command" for i in range(winreg.QueryInfoKey(k)[0])
                             if wort in (n := winreg.EnumKey(k, i)).lower()]
            except OSError:
                pass
            for ort in orte:
                try:
                    pfad = os.path.expandvars(winreg.QueryValue(wurzel, ort)).strip().strip('"')
                except OSError:
                    continue
                if pfad.lower().endswith(".exe") and os.path.isfile(pfad):
                    return pfad
        return None

    def oeffne_im_browser(self, browser: str, url: str) -> bool:
        if not url.startswith(("https://", "http://")):
            raise ValueError("Nur Webadressen sind erlaubt.")
        pfad = self.browser_pfad(browser)
        if not pfad:
            return False
        subprocess.Popen([pfad, url], close_fds=True)  # noqa: S603 – fester Browser, geprüfte Adresse, keine Shell
        return True

    def laufwerke(self) -> list[Laufwerk]:
        k = self.ct.WinDLL("kernel32", use_last_error=True)
        k.SetThreadErrorMode(1, None)                       # leere Kartenleser melden sich sonst mit einem Fenster
        maske, aus = k.GetLogicalDrives(), []
        for i in range(26):
            if not maske >> i & 1:
                continue
            wurzel = f"{chr(65 + i)}:\\"
            art = {2: "wechsel", 3: "fest", 4: "netz", 5: "cd"}.get(k.GetDriveTypeW(wurzel))
            name = self.ct.create_unicode_buffer(261)
            if art and (k.GetVolumeInformationW(wurzel, name, 261, None, None, None, None, 0) or art == "netz"):
                aus.append(Laufwerk(chr(65 + i), name.value, art, wurzel))
        return aus

    def bekannte_ordner(self) -> dict[str, Path]:
        import winreg

        aus: dict[str, Path] = {}
        schluessel = {"Desktop": ("Desktop", "Schreibtisch"), "Personal": ("Dokumente", "Eigene Dokumente", "Documents"), "My Pictures": ("Bilder", "Eigene Bilder", "Fotos", "Pictures"),
                      "My Video": ("Videos", "Eigene Videos"), "My Music": ("Musik", "Eigene Musik", "Music"), "{374DE290-123F-4565-9164-39C4925E467B}": ("Downloads", "Download")}
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders") as k:
                for wert, namen in schluessel.items():
                    try:
                        p = Path(os.path.expandvars(winreg.QueryValueEx(k, wert)[0]))
                    except OSError:
                        continue
                    if p.is_dir():
                        aus.update(dict.fromkeys(namen, p))
        except OSError:
            pass
        aus.update(dict.fromkeys(("Benutzerordner", "Persönlicher Ordner", Path.home().name), Path.home()))
        for namen, umgebung in ((("Programme", "Program Files"), "ProgramFiles"), (("Programme x86", "Program Files x86"), "ProgramFiles(x86)"), (("AppData", "Roaming"), "APPDATA"), (("Windows",), "SystemRoot"), (("OneDrive",), "OneDrive")):
            if (p := os.environ.get(umgebung)) and Path(p).is_dir():
                aus.update(dict.fromkeys(namen, Path(p)))
        return aus

    def zeige_im_ordner(self, pfad: Path) -> None:
        if not pfad.is_absolute() or not pfad.exists():
            raise NichtVerfuegbar("Diese Datei gibt es nicht.")
        subprocess.Popen(f'explorer.exe /select,"{pfad}"')  # noqa: S603 – vorhandener Pfad, Anführungszeichen sind in Windows-Namen nicht möglich, keine Shell

    def starte(self, p: Programm) -> None:
        if p.art == "app":
            subprocess.Popen(["explorer.exe", "shell:AppsFolder\\" + p.start])
        else:
            os.startfile(p.start)  # noqa: S606 – nur gefundene oder fest hinterlegte Ziele

    # Fenster -----------------------------------------------------------
    def fenster(self) -> list[Fenster]:
        import psutil

        liste: list[Fenster] = []
        eigene = {os.getpid(), os.getppid()}

        def eins(hwnd, _):
            if not self.u.IsWindowVisible(hwnd) or self.u.GetWindowLongW(hwnd, -20) & 0x80:  # Toolfenster
                return True
            n = self.u.GetWindowTextLengthW(hwnd)
            if not n:
                return True
            verdeckt = self.w.DWORD()
            self.dwm.DwmGetWindowAttribute(self.w.HWND(hwnd), 14, self.ct.byref(verdeckt), 4)
            if verdeckt.value:
                return True
            puffer = self.ct.create_unicode_buffer(n + 1)
            self.u.GetWindowTextW(hwnd, puffer, n + 1)
            pid = self.w.DWORD()
            self.u.GetWindowThreadProcessId(hwnd, self.ct.byref(pid))
            if pid.value in eigene:
                return True
            try:
                proz = psutil.Process(pid.value).name()
            except psutil.Error:
                proz = ""
            if puffer.value != "Program Manager":
                liste.append(Fenster(int(hwnd), puffer.value, proz))
            return True

        self.u.EnumWindows(self.ENUM(eins), 0)
        return liste

    def nach_vorn(self, f: Fenster) -> bool:
        if self.u.IsIconic(f.hwnd):
            self.u.ShowWindow(f.hwnd, 9)
        self.u.keybd_event(0x12, 0, 0, 0)  # Alt: erlaubt den Fensterwechsel aus dem Hintergrund
        self.u.keybd_event(0x12, 0, 2, 0)
        self.u.SetForegroundWindow(f.hwnd)
        return self.u.GetForegroundWindow() == f.hwnd

    def minimiere(self, f: Fenster) -> bool:
        self.u.ShowWindow(f.hwnd, 6)
        return bool(self.u.IsIconic(f.hwnd))

    def maximiere(self, f: Fenster) -> bool:
        self.u.ShowWindow(f.hwnd, 3)
        return bool(self.u.IsZoomed(f.hwnd))

    def schliesse(self, f: Fenster) -> None:
        self.u.PostMessageW(f.hwnd, 0x0010, 0, 0)  # WM_CLOSE: Programm darf nach dem Speichern fragen

    def monitore(self) -> list[tuple[int, int, int, int]]:
        ct, w = self.ct, self.w

        class INFO(ct.Structure):
            _fields_ = [("cbSize", w.DWORD), ("rcMonitor", w.RECT), ("rcWork", w.RECT), ("dwFlags", w.DWORD)]

        gefunden = []

        def eins(h, *_):
            i = INFO(cbSize=ct.sizeof(INFO))
            if self.u.GetMonitorInfoW(h, ct.byref(i)):
                r = i.rcWork
                gefunden.append((not i.dwFlags & 1, r.left, r.top, r.right - r.left, r.bottom - r.top))
            return True

        self.u.EnumDisplayMonitors(None, None, self.MONENUM(eins), 0)
        return [m[1:] for m in sorted(gefunden)]  # Hauptmonitor zuerst, dann von links nach rechts

    def verschiebe(self, f: Fenster, monitor: int) -> bool:
        x, y, b, h = self.monitore()[monitor]
        voll = bool(self.u.IsZoomed(f.hwnd))
        self.u.ShowWindow(f.hwnd, 9)
        r = self.w.RECT()
        self.u.GetWindowRect(f.hwnd, self.ct.byref(r))
        breite, hoehe = min(b, r.right - r.left), min(h, r.bottom - r.top)
        self.u.SetWindowPos(f.hwnd, None, x + (b - breite) // 2, y + (h - hoehe) // 2, breite, hoehe, 0x0014)
        if voll:
            self.u.ShowWindow(f.hwnd, 3)
        self.u.GetWindowRect(f.hwnd, self.ct.byref(r))
        mx, my = (r.left + r.right) // 2, (r.top + r.bottom) // 2
        return x <= mx < x + b and y <= my < y + h

    # Ton ---------------------------------------------------------------
    @staticmethod
    def _regler():
        import comtypes
        from pycaw.pycaw import AudioUtilities

        comtypes.CoInitialize()
        return AudioUtilities.GetSpeakers().EndpointVolume

    def lautstaerke(self, prozent: int | None = None) -> int:
        r = self._regler()
        if prozent is not None:
            r.SetMasterVolumeLevelScalar(max(0, min(100, prozent)) / 100, None)
        return round(r.GetMasterVolumeLevelScalar() * 100)

    def eigener_ton_bleibt(self, eigene: set[int] | None = None) -> int:
        """Chromium öffnet das Mikrofon wie ein Telefonat. Windows macht dann andere Töne leiser, auch Fridays eigene Stimme."""
        import comtypes
        import psutil
        from pycaw.pycaw import AudioUtilities, IAudioSessionControl2

        comtypes.CoInitialize()
        if eigene is None:
            eltern = [p for p in psutil.Process().parents() if re.sub(r"\.exe$", "", p.name().lower()) in ("friday", "electron")]
            if not eltern:
                return 0
            eigene = {eltern[-1].pid, *(p.pid for p in eltern[-1].children(recursive=True))}
        n = 0
        for geraet in AudioUtilities.GetAllDevices(0, 1):       # Ausgaben, nur angeschlossene
            try:
                liste = geraet.AudioSessionManager.GetSessionEnumerator()
                for i in range(liste.GetCount()):
                    s = liste.GetSession(i).QueryInterface(IAudioSessionControl2)
                    if s.GetProcessId() in eigene:
                        s.SetDuckingPreferences(True)
                        n += 1
            except (OSError, AttributeError, comtypes.COMError):      # ein Gerät ohne Tonverwaltung darf die anderen nicht aufhalten
                continue
        return n

    def absenken(self, wert: int | None = None) -> int | None:
        import winreg

        pfad, name = r"Software\Microsoft\Multimedia\Audio", "UserDuckingPreference"
        if wert is not None:
            with winreg.CreateKey(winreg.HKEY_CURRENT_USER, pfad) as k:
                winreg.SetValueEx(k, name, 0, winreg.REG_DWORD, wert)
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, pfad) as k:
                return int(winreg.QueryValueEx(k, name)[0])
        except OSError:
            return 1            # nichts eingetragen: Windows senkt um 80 %

    def stumm(self, an: bool) -> bool:
        r = self._regler()
        r.SetMute(int(an), None)
        return bool(r.GetMute()) == an

    def medientaste(self, taste: str) -> None:
        code = {"pause": 0xB3, "weiter": 0xB0, "zurueck": 0xB1}[taste]
        self.u.keybd_event(code, 0, 0, 0)
        self.u.keybd_event(code, 0, 2, 0)

    async def medien_aktuell(self) -> dict | None:
        """Titel, Interpret und Cover aus der Mediensteuerung von Windows. Ohne Anmeldung, auch für Spotify."""
        try:
            from winrt.windows.media.control import GlobalSystemMediaTransportControlsSessionManager as Verwalter
        except ImportError:
            return None
        s = (await Verwalter.request_async()).get_current_session()
        if not s:
            return None
        m, zeit = await s.try_get_media_properties_async(), s.get_timeline_properties()
        if not m or not m.title:
            return None
        schluessel = (m.title, m.artist, m.album_title)
        if schluessel != getattr(self, "_cover_zu", None):
            self._cover, self._cover_zu = await self._lies_cover(m.thumbnail), schluessel
        return {"titel": m.title, "kuenstler": m.artist, "album": m.album_title, "programm": s.source_app_user_model_id, "spielt": int(s.get_playback_info().playback_status) == 4,
                "position": zeit.position.total_seconds(), "dauer": zeit.end_time.total_seconds(), "cover": self._cover}

    @staticmethod
    async def _lies_cover(bild) -> str:
        """Als data-URL für das Dashboard, höchstens 1,5 MB."""
        if not bild:
            return ""
        try:
            from winrt.windows.storage.streams import DataReader

            strom = await bild.open_read_async()
            if not 0 < strom.size <= 1_500_000:
                return ""
            leser = DataReader(strom.get_input_stream_at(0))
            n = await leser.load_async(strom.size)
            daten = bytearray(n)
            leser.read_bytes(daten)
        except OSError:
            return ""
        art = "png" if daten[:4] == b"\x89PNG" else "webp" if daten[8:12] == b"WEBP" else "jpeg" if daten[:2] == b"\xff\xd8" else ""
        return f"data:image/{art};base64,{base64.b64encode(daten).decode()}" if art else ""

    # Energie -----------------------------------------------------------
    def sperren(self) -> bool:
        return bool(self.u.LockWorkStation())

    def _shutdown(self, *args: str) -> bool:
        exe = Path(os.environ.get("SystemRoot", "C:/Windows")) / "System32" / "shutdown.exe"
        return subprocess.run([str(exe), *args], capture_output=True, timeout=15,
                              creationflags=self.OHNE_FENSTER).returncode == 0

    def herunterfahren(self, sekunden: int, neustart: bool = False) -> bool:
        return self._shutdown("/r" if neustart else "/s", "/t", str(int(sekunden)))

    def herunterfahren_abbrechen(self) -> bool:
        return self._shutdown("/a")


    def energiesparen(self) -> bool:
        return bool(self.ct.WinDLL("powrprof").SetSuspendState(0, 0, 0))

    # Anzeige, Audiogerät, Zustand ---------------------------------------
    def helligkeit(self, prozent: int | None = None) -> int:
        setzen = "" if prozent is None else ("Invoke-CimMethod -InputObject (Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightnessMethods"
                                             f" | Select-Object -First 1) -MethodName WmiSetBrightness -Arguments @{{Timeout=1;Brightness={max(0, min(100, int(prozent)))}}} | Out-Null;")
        r = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference='Stop';" + setzen +
                            "(Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightness | Select-Object -First 1).CurrentBrightness"],
                           capture_output=True, timeout=20, creationflags=self.OHNE_FENSTER)
        try:
            return int(r.stdout.decode().strip())
        except ValueError as f:
            raise NichtVerfuegbar("Dieser Monitor lässt sich nur an seinen eigenen Tasten regeln. Das geht meist nur bei Laptops.") from f

    def audiogeraete(self) -> list[tuple[str, str]]:
        import comtypes
        from pycaw.constants import DEVICE_STATE, EDataFlow
        from pycaw.pycaw import AudioUtilities

        comtypes.CoInitialize()
        return [(d.FriendlyName or "Gerät", d.id) for d in
                AudioUtilities.GetAllDevices(EDataFlow.eRender.value, DEVICE_STATE.ACTIVE.value)]

    def waehle_audiogeraet(self, kennung: str) -> bool:
        import comtypes
        from pycaw.constants import EDataFlow, ERole
        from pycaw.pycaw import AudioUtilities

        comtypes.CoInitialize()
        AudioUtilities.SetDefaultDevice(kennung, [ERole.eConsole, ERole.eMultimedia, ERole.eCommunications])
        return AudioUtilities.GetSpeakers().id == kennung

    def _abfrage(self, skript: str, sekunden: int) -> dict | None:
        befehl = "$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=[Text.Encoding]::UTF8;" + skript + "\n$o|ConvertTo-Json -Depth 4 -Compress"
        try:
            r = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", befehl], capture_output=True, timeout=sekunden, creationflags=self.OHNE_FENSTER)
            d = json.loads(r.stdout.decode("utf-8", "replace").lstrip("\ufeff") or "null")
        except (OSError, subprocess.SubprocessError, ValueError):
            return None
        return d if isinstance(d, dict) else None

    def virenschutz(self) -> dict | None:
        return lies_schutz(self._abfrage(_SCHUTZ, 25))

    def windows_updates(self) -> dict | None:
        return lies_updates(self._abfrage(_UPDATES, 40))

    def festplatten(self) -> list[dict] | None:
        return lies_platten(self._abfrage(_PLATTEN, 25))

    def virenscan(self) -> str:
        """Schnellscan mit dem Defender. Als gelungen gilt er nur, wenn Windows danach einen neuen Scan-Zeitpunkt nennt."""
        exe = Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Windows Defender" / "MpCmdRun.exe"
        vorher = self.virenschutz()
        if not vorher or not vorher["defender"] or not exe.is_file():
            return "fehler"
        try:
            r = subprocess.run([str(exe), "-Scan", "-ScanType", "1"], capture_output=True, timeout=3600, creationflags=self.OHNE_FENSTER)
        except (OSError, subprocess.SubprocessError):
            return "fehler"
        nachher = self.virenschutz()
        if not nachher or nachher["scan"] <= vorher["scan"]:
            return "fehler"
        return "fund" if nachher["funde"] or r.returncode == 2 else "sauber" if r.returncode == 0 else "fehler"

    def beschaeftigt(self) -> bool:
        zustand = self.ct.c_int()
        if self.ct.WinDLL("shell32").SHQueryUserNotificationState(self.ct.byref(zustand)):
            return False
        if zustand.value in (3, 4):      # Vollbildspiel, Präsentation
            return True
        return zustand.value == 2 and self._vollbild_vorn()      # 2 meldet Windows auch bei bewegten Hintergründen

    def _vollbild_vorn(self) -> bool:
        hwnd = self.u.GetForegroundWindow()
        r, name, pid = self.w.RECT(), self.ct.create_unicode_buffer(128), self.w.DWORD()
        if not hwnd or not self.u.GetWindowRect(hwnd, self.ct.byref(r)):
            return False
        self.u.GetClassNameW(hwnd, name, 128)
        self.u.GetWindowThreadProcessId(hwnd, self.ct.byref(pid))
        schirme: list[tuple[int, int, int, int]] = []

        def eins(_h, _dc, m, _p):
            schirme.append((m.contents.left, m.contents.top, m.contents.right, m.contents.bottom))
            return True

        self.u.EnumDisplayMonitors(None, None, self.MONENUM(eins), 0)
        return pid.value not in (os.getpid(), os.getppid()) and ist_vollbild(name.value, bool(self.u.IsZoomed(hwnd)), (r.left, r.top, r.right, r.bottom), schirme)

    def untaetig(self) -> float:
        ct, w = self.ct, self.w

        class EINGABE(ct.Structure):
            _fields_ = [("cbSize", w.UINT), ("dwTime", w.DWORD)]

        e = EINGABE(cbSize=ct.sizeof(EINGABE))
        if not self.u.GetLastInputInfo(ct.byref(e)):
            return 0.0
        return ((ct.WinDLL("kernel32").GetTickCount() - e.dwTime) & 0xFFFFFFFF) / 1000

    def _oeffne_uri(self, uri: str) -> None:
        os.startfile(uri)  # noqa: S606 – Schema wurde in oeffne_entwurf geprüft


def erkenne_system() -> System:
    return WindowsSystem() if sys.platform == "win32" else System()
