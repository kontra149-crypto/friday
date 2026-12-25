# Architektur

```
Electron (main.cjs)              Fenster, Sensoren, Kurztasten, Autostart; startet und überwacht das Backend
 ├─ voice.cjs                    ElevenLabs-Schlüssel (safeStorage, eleven.key) und Schnittstelle zum Dashboard
 ├─ eleven.cjs                   Stimmkern ohne Electron: Einstellungen, Anfrage, Cache, Limit, Fehlertexte
 ├─ update.cjs                   automatische Updates der installierten Fassung
 └─ app/index.html               dein Dashboard mit voice.js-Anbindung, Designwechsel und Porträt-Shader
     ├─ app/friday.ico, friday.png  App-Symbol: Programm, Installer, Fenster, Infobereich, Verknüpfungen, Kopfzeile. Nie als Gesicht verwenden
     ├─ app/voice.js             Tonwerk für alle Stimmen, Mundbilder, Gesicht beim Sprechen, Stimmfenster
     ├─ app/bewegung.js          Bewegung in den Kacheln: ein Ablauf aus der Hauptschleife, je Kachel eine Zeichenfläche, Ereignisse aus friday-nachricht
     └─ app/friday-bridge.js     wird nach dem Laden eingefügt, ersetzt nur simulierte Funktionen
          │  WebSocket, nur 127.0.0.1, zufälliger Port, neuer Schlüssel pro Start
Python (backend/friday/)
 ├─ server.py       Verbindung, Anmeldung, genau ein Dashboard
 ├─ assistent.py    zentrale Steuerung: hören → verstehen → handeln → sprechen, Unterbrechung, Folgefragen
 ├─ befehle.py      lokale Befehle ohne KI; neue Fähigkeit = eine Methode mit @befehl(...)
 ├─ programme.py    unscharfe Suche nach Programmen und Fenstern
 ├─ system.py       Betriebssystem-Schicht: System (Schnittstelle), WindowsSystem; später MacSystem
 ├─ hoeren.py       Sprachaktivität, Spracherkennung, Aktivierungswort
 ├─ stimme.py       lokale Stimme und Windows-Stimme, ohne gegenseitigen Ersatz
 ├─ befehle_mehr.py Gedächtnis, Recherche, Team, Routinen, Mail, Bildschirm, Sicherung
 ├─ befehle_dienste.py  GPT, Gemini, Spotify, Codex, Claude Code
 ├─ gehirn.py       wählt Cloud-Anbieter oder Ollama; Ollama ohne Werkzeuge
 ├─ cloud.py        Claude-API: Websuche, Werkzeuge, Sperre für fremde Inhalte
 ├─ cloud_mehr.py   GPT (Responses API) und Gemini (generateContent), gleiche Regeln
 ├─ spotify.py      Web-API mit PKCE-Anmeldung
 ├─ fremdagenten.py startet und beendet Codex und Claude Code
 ├─ kosten.py       Preistabelle, Buchung vor jeder Anfrage, hartes Limit
 ├─ agenten.py      Team: planen, verteilen, prüfen, zusammenfassen
 ├─ gedaechtnis.py  Erinnerungen, Wissensordner mit Volltextsuche (SQLite FTS5)
 ├─ routinen.py     Routinen und Zeitpläne
 ├─ extern.py       Kalender-Abos, Postfach (nur lesen), RSS
 ├─ wissen.py       Wetter, Wikipedia
 ├─ sicherheit.py   Stufen, Rückfragen, Protokoll
 ├─ datenbank.py    SQLite: Einstellungen, Notizen, Timer, Namen, Protokoll, Verbrauch
 └─ modelle.py      Download mit Prüfsumme
```

## Weg eines Satzes

1. Der Browser-Teil nimmt auf. So wirkt die Echo-Unterdrückung von Chromium gegen Fridays eigene Stimme.
2. Das Backend schneidet Sprachabschnitte heraus und erkennt sie. Ohne Aktivierungswort, Klick oder Folgefenster wird der Text sofort verworfen.
3. Ansichten und Designs schaltet das Dashboard selbst. Alles andere geht an `befehle.py`, erst danach an das Gehirn.
4. Bei der lokalen Stimme kommt fertiger Ton zurück. Bei ElevenLabs kommt nur der Text, den Ton holt `voice.cjs`. Alles spielt dasselbe Tonwerk in `voice.js` ab.

## Abweichungen vom Master-Prompt, mit Grund

| Vorgabe | Gewählt | Grund |
|---|---|---|
| Faster-Whisper | Parakeet TDT 0.6B v3 über sherpa-onnx | eine Bibliothek für Erkennung, Stimme und Sprachaktivität; im Test rund 0,3 s je Befehl auf zwei CPU-Kernen |
| openWakeWord | Aktivierungswort über die Spracherkennung | „Hey Friday“ und eigene Wörter gehen ohne Training; der Rechner arbeitet nur, wenn jemand spricht |
| pyttsx3 | Windows-Stimme direkt | gleiche Stimme, eine Abhängigkeit weniger |
| Agenten-Framework (Hermes) | eigenes Team, rund 200 Zeilen | Kostenlimit, Abbruch und Freigaben greifen so an einer Stelle |
| Vektordatenbank | SQLite-Volltextsuche | reicht für persönliche Ordner, kein weiteres Modell nötig |
| Cover über die Spotify-API | Mediensteuerung von Windows | braucht keine Anmeldung und kein Kontingent und kennt jedes Programm |
| ElevenLabs im Backend | im Electron-Teil | dein Schlüssel bleibt an seinem Ort und verlässt den Prozess nur in Richtung ElevenLabs |

## Schnittstelle Dashboard ↔ Backend

An das Backend: `befehl`, `sag`, `gruss`, `stopp`, `notaus`, `mikrofon` (wach/einmal/aus), `wiedergabe`, `medientaste`,
`einstellung`, `schluessel`, `status`, `notizen`, `protokoll`; Mikrofon als PCM 16 Bit, 16 kHz, mono.

An das Dashboard: `status`, `zustand`, `antwort`, `teil`, `ton` (danach die Audiodatei), `sprechen_ende`, `gehoert`,
`mikrofon`, `hinweis`, `stopp`, `notizen`, `protokoll`.

Für ElevenLabs zusätzlich `sprich` (Sätze), dazu `medien` (Titel, Cover), `agenten`, `laden` und `oeffne`.

## Lippensynchronisation

- **ElevenLabs** liefert über `/with-timestamps` den Zeitpunkt jedes Buchstabens. Daraus entstehen deutsche Mundbilder (`mundbilder()` in `voice.js`), gewichtet mit der gerade messbaren Lautstärke. Jeder Laut gibt je Sprechwerkzeug ein Ziel und seine Durchsetzung an (`MUND`), Nachbarlaute mischen sich, gedämpfte Federn bewegen Kiefer, Lippen und Zunge. Bei m, b und p schließen die Lippen.
- **Lokale Stimme** hat keine Zeitpunkte. Dort schätzt eine Echtzeitanalyse aus den Formanten die Öffnung und Breite des Mundes.
- Pausen, Nicken bei betonten Silben, Blinzeln in Pausen und Blickwechsel hängen am hörbaren Ton. Ein Abbruch leert die Warteschlange, der Mund schließt in etwa 0,1 s.

## Grenzen des Gesichts

Die sieben Designs sind Bilder auf einem Tiefennetz. Der Shader verformt Lippen, Kinn und Wangen um die gemessene Lippenlinie (`lippen` in `initPortrait`) und zeichnet Zähne, Zunge und Mundraum. Gesteuert wird er über `jaw` und `mundform` (breit, rund, zu, zunge). Seitliche Ansichten gibt es nicht.
Ein anderer Charakter ist nicht gewünscht. Alle Verbesserungen setzen auf den vorhandenen Bildern auf.

## Seit 0.4.0

| Datei | Aufgabe |
|---|---|
| `befehle_neu.py` | Befehle für Termine, Warnungen, Downloads, Temperaturen, Anrufe, Smartphone, MCP |
| `begleiter.py` | Hintergrundaufgaben und Einrichtung, Teil von `Assistent` |
| `kalenderziel.py` | Google über ein Apps-Skript im Konto des Benutzers, Outlook über Microsoft Graph |
| `telefon.py` | Telegram-Bot mit Kopplungscode, eigener Satz Rückfragen (`Dienste.handy`) |
| `warnungen.py` | DWD-Warnungen über api.brightsky.dev, Beobachtung des Download-Ordners |
| `mcp.py` | MCP-Client für Programme und Adressen, Fassungen bis 2025-11-25 und 2026-07-28 |

Das Fenster verschiebt `main.cjs` selbst (`ziehen`), weil durchsichtige, rahmenlose Fenster unter Windows weder den Zustand „maximiert“ zuverlässig melden noch sich dann ziehen lassen.

## Designwechsel

`theme()` startet `starteWechsel()`, `wechselSchritt(dt)` läuft in der Bildschleife. Alle sieben Bilder liegen vorab auf der Grafikkarte, der Shader blendet zwei davon ineinander und richtet die Augen aufeinander aus. Bei einem Aussetzer dauert der Wechsel länger, statt zu springen. „Bewegung aus“ schaltet sofort um.
