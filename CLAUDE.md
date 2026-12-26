# Projektgedächtnis für F.R.I.D.A.Y.

Persönliche Desktop-Assistentin. Sprache überall Deutsch. Zuerst lesen: PROJECT_STATUS.md, dann ARCHITECTURE.md.

## Feste Regeln
- `app/index.html` nur auf ausdrücklichen Auftrag ändern (Designwechsel und Mund-Shader liegen dort). Bilder, Farben und Anordnung bleiben. Neues Verhalten kommt in `app/friday-bridge.js`, Ton in `app/voice.js`, Laute in `app/laute.js`, Gesicht in `app/mimik.js`, Relief und Licht in `app/tiefe.js`, Bildtakt in `app/takt.js`.
- Lippen, Lider, Kopf und Brauen setzt nur `mimik.gesicht()`. Keine zweite Stelle, die dort schreibt. Welches Gefühl passt, entscheidet `gefuehle.py`, die Kurven stehen in `app/gefuehl.js`.
- `name` in package.json, `%APPDATA%\friday-pearl-studio` und `eleven.key` nie umbenennen: daran hängen Layout und Schlüssel.
- Nie eine andere Stimme einspringen lassen. Nie von selbst zu einem anderen Bezahlanbieter wechseln.
- Bei ElevenLabs, OpenAI, Google und Spotify nur mit simulierten Antworten testen (`FRIDAY_ELEVEN_TEST=http://127.0.0.1:PORT`).
- Keine neuen Fenster, Leisten oder Designänderungen ohne Auftrag.
- Keine laufenden Kosten ohne ausdrückliche Zustimmung. Bezahldienste sind aus und haben ein hartes Limit.
- Erfolg nur melden, wenn er geprüft wurde. Keine erfundenen Werte, Termine oder Quellen.
- Wirksame Aktionen laufen durch `sicherheit.py`. Neue Aktionen dort eintragen, sonst gelten sie als Stufe 3.
- Keine frei formulierten Shell-Befehle, keine Schlüssel in Dateien.
- Windows zuerst, Betriebssystem-Code nur in `system.py`.

## Arbeitsweise
- Neue Fähigkeit: Methode mit `@befehl(muster)` in `befehle.py` oder mit `vorrang=True` in `befehle_mehr.py`, Test in `backend/tests/`, Beispiel in `friday-bridge.js`. Die Reihenfolge der Methoden zählt.
- Tests: `cd backend`, dann `.venv\Scripts\python -m pytest`. Stimme: `npm test`.
- Der Charakter auf den sieben Bildern ist fest. Kein anderes Gesicht, keine 3D-Figur, auch nicht zur Auswahl (Entscheidung vom 24.12.2026).
- Neue Version: `version` in package.json und `__version__` in `backend/friday/__init__.py` gemeinsam erhöhen.
- Veröffentlichen: Änderung auf `main` hochladen. GitHub baut und veröffentlicht jede neue Versionsnummer selbst, installierte Fassungen holen sie sich.
- Das Projekt ist öffentlich: keine Namen, Schlüssel oder privaten Daten in Dateien.
- Nach jedem Schritt PROJECT_STATUS, ROADMAP und CHANGELOG aktualisieren.

## Entscheidungen
- Stimme: ElevenLabs-Stimme „Lina verspielt“ (`8bkXKIU114gu1wYZeU5W`) ist die Wunschstimme. Ausgangswerte in `eleven.cjs` (STANDARD). Lokal passt Sprecherin 0 am besten.
- Eine Sprachbibliothek (sherpa-onnx) für Erkennung, Stimme und Sprachaktivität.
- Die KI geht immer über `ausfuehren()`, nie über `verarbeite()`: nur Letzteres nimmt ein „Ja“ an.
- Neues Cloud-Modell nur mit Preis in `kosten.py`.
