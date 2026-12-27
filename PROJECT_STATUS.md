# Projektstand 27.12.2026, Version 0.9.25

## Nachweislich funktionsfähig

- **888 automatische Tests** mit simulierten Antworten, dazu ein Lauf gegen zwei offizielle MCP-Server.
- **Fenster verschieben** mit echter Mausbewegung: Kopfleiste, Hintergrund, Figur, Mini-Modus, aus der vollen Größe, Position nach Neustart.
- **In der echten Electron-App** (Linux, simuliertes Mikrofon, simulierter ElevenLabs-Server mit echtem Ton): Schlüssel speichern, kostenloser Verbindungstest,
  Sprechen, Abbruch, Cache, Fehlermeldungen ohne Ersatzstimme, Musikkarte mit Cover, Sprachgespräch, Agenten-Team, Einstellungen.
- **Mimik V6:** alle 15 Ausdrücke im echten Avatar gegen die HTML-Vorlage verglichen (Bilder zum selben Zeitpunkt), Lippenschluss mitten im Gefühl, schnelle Wechsel, Abbruch, 60 Sekunden Ruhe, 30 bis 280 Bilder pro Sekunde, Einstellungen nach Neustart. Rechenzeit der Mimik 8 µs je Bild, Speicher über 60 Sekunden gleich.
- **Gesichtsbewegung (0.9.13):** Bewegungskurven vorher und nachher verglichen, Lächeln und Kummer in allen 7 Designs angesehen, Vergleichsfilm. Rechenzeit rund 6 bis 8 µs je Bild
- **Kacheln** mit echter Mausbewegung: in die andere Spalte, auf eine neue Seite, in die Mitte, neue Kacheln verteilen sich auf beide Spalten.
- **Gepackte Fassung** (Linux-Nachbau): Pfade, Datenordner, Update-Einstellungen.
- **Windows-Installer** gebaut, Inhalt geprüft.

## Nicht getestet

- Das neue Gesicht auf echtem Windows. Installer, Start und Symbol prüft GitHub bei jeder Version dort
- Echte Antworten von ElevenLabs, Claude, Google, Spotify, Codex und Copilot, echtes Telegram, Google Kalender, Outlook und der Warndienst. GPT läuft laut Benutzer. Es gab keine kostenpflichtigen Aufrufe.
- Gemessen beim Benutzer mit 0.8.2: Verstehen 0,1 s, GPT 2,9 s, Stimme 0,5 s. Wirkung von Zwischenspeicher und Schnellmodus noch offen
- Bildrate mit Grafikkarte: hier gibt es keine, messen geht mit „Messung“ unter Design. Echtes Mikrofon
- Virenscan (0.9.18): als normaler Benutzer ohne Administratorrechte noch nicht geprüft
- Notch in EdgeGlass (seit 0.9.21): Verbindung, Bild, Befehle und Start ohne Fenster auf einem echten Windows geprüft. Seit 0.9.22 blendet das X mit EdgeGlass nur aus, dort ebenfalls geprüft. Seit 0.9.23 endet ein zweiter Start sofort. Offen: Bildrate mit Grafikkarte, zwei Bildschirme mit verschiedener Skalierung
- Laufwerke, Ordner und Dateien (0.9.25): Suche, Öffnen und Fenster nach vorn auf einem echten Windows geprüft. Offen: sehr große oder langsame Festplatten, Netzlaufwerke werden nur auf Nennung des Buchstabens durchsucht
- Doppelte Antworten (0.9.13): Ursachen nachgestellt und mit Tests belegt, am echten Mikrofon und mit echtem GPT noch offen
- Ob echte KI-Modelle die Gefühlsmarke immer passend setzen. Fehlt sie, bleibt das Gesicht ruhig
- Wie die Begrüßung als eine Aufnahme mit der echten Stimme klingt
- Gleichbleibende Lautstärke läuft laut Benutzer. Hilft es einmal nicht: Schalter „Windows soll anderen Ton nicht leiser machen“ unter Sprache und Ton

## Bekannte Punkte

- Anrufe: Friday übergibt die Nummer an die Telefon-App, gewählt wird dort von Hand. Windows bietet dafür keine offene Schnittstelle.
- Temperaturen von Prozessor, RAM und Festplatte gibt Windows ohne Administratorrechte nicht her. Dafür richtet Friday auf Klick LibreHardwareMonitor ein.
- Telegram-Chats mit Bots sind nicht Ende-zu-Ende verschlüsselt.
- Smartphone und Hinweise funktionieren nur, solange der Computer an und Friday geöffnet ist.
- Das Projekt ist öffentlich. F.R.I.D.A.Y. ist ein Name aus dem Marvel-Universum. Vor einer Veröffentlichung umbenennen.
- Der Installer ist nicht signiert, Windows warnt deshalb.
- Deine Hörprobe entstand mit Eleven v4. Multilingual v2 klingt gleichmäßiger, aber etwas anders. Beides steht zur Wahl.
- ElevenLabs garantiert auch mit festem Seed keine identische Ausgabe. Exakt gleich sind nur Sätze aus dem Cache.
- Friday nutzt den ElevenLabs-Endpunkt mit Buchstaben-Zeitpunkten. Die Doku nennt dafür keinen Aufpreis, bestätigt aber auch nicht ausdrücklich denselben Preis. Vergleiche nach dem ersten Test deinen Verbrauch.
- Zeitpläne und Erinnerungen laufen nur, solange Friday geöffnet ist (auch im Infobereich).


## Bestandsaufnahme des ursprünglichen Dashboards

| Stand | Funktionen |
|---|---|
| Vollständig | 7 Designs, 5 Ansichten, darunter Mein Tag mit Team, Augen, Kopf, Blinzeln, Licht, Orbit, Fenster, Farben, Layouts, Monitorwahl, Mini-Modus, Sensoren, Aufgaben, Termine, Musik, Wetter |
| Teilweise | Spracheingabe, Favoriten, Erinnerungen |
| Simuliert | Mundbewegung, „Denkt nach“, Sensorwerte im Browser |
| Fehlte | Stimme, KI, PC-Steuerung, Recherche, Notizen, Gedächtnis, Agenten, Sicherheit |

`app/index.html`: SHA-256 8a54d81a…f1851b (vor 0.4.1: 34f4e0d1…211537).

## Nächster Schritt

Checkliste in `TESTING.md` auf dem Windows-PC.
