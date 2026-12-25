# Sicherheit und Datenschutz

- **Stufen:** 1 sofort, 2 sofort mit Protokoll, 3 nur nach „Ja“ (Herunterfahren, Neustart, Energiesparen, Löschen, Vergessen, Wiederherstellen, Namen merken). Unbekanntes zählt immer als Stufe 3. Eine Rückfrage verfällt nach 40 Sekunden, jeder andere Befehl verwirft sie.
- **Keine freien Shell-Befehle.** Die Cloud-KI darf nur dieselben Befehle geben wie du und kann eine Rückfrage nie selbst bestätigen. Sobald in einer Antwort Webseiten oder Dokumente gelesen wurden, sind alle Aktionen gesperrt. Ollama und das Agenten-Team können nur schreiben. Programme schließt Friday wie ein Klick auf das X, nie gewaltsam.
- **Mikrofon** ist aus, bis du es einschaltest. Aufnahmen und verworfene Sätze werden nirgends gespeichert.
- **Verbindung** nur auf 127.0.0.1 mit zufälligem Port und neuem Schlüssel je Start. Webseiten werden am Ursprung erkannt und abgewiesen.
- **Electron:** Context Isolation und Sandbox an, Node im Fenster aus, nur Mikrofon und Vollbild erlaubt, keine fremden Seiten.
- **Schlüssel, Mail-Passwort und Kalender-Adressen** nur im Windows-Anmeldeinformationsmanager, nie in Dateien, Protokollen oder im Dashboard.
- **ElevenLabs-Schlüssel:** weiterhin in `%APPDATA%\friday-pearl-studio\eleven.key`, verschlüsselt mit deinem Windows-Konto. Er kommt weder ins Dashboard noch ins Backend.
- **Sprach-Cache:** nur feste, unpersönliche Sätze aus einer Liste in `eleven.cjs`. Alles andere bleibt höchstens bis zum Beenden im Arbeitsspeicher.
- **Codex und Claude Code** starten nur nach deinem Ja, nur im gewählten Ordner, ohne Schreibrecht als Voreinstellung und mit höchstens 30 Minuten Laufzeit. Der Auftrag geht nie über eine Befehlszeile. Achtung: Beide Programme beachten Einstellungen und Hooks, die im Projektordner liegen. Wähle nur Ordner, denen du vertraust.
- **Updates** werden nur von der eingetragenen GitHub-Quelle geladen und per SHA-512 geprüft. Der Installer ist nicht signiert: Wer Schreibzugriff auf dein GitHub-Projekt hat, kann Updates verteilen. Schütze das Konto mit Zwei-Faktor-Anmeldung.
- **Downloads** der Sprachmodelle werden per SHA-256 geprüft.
- **Kosten:** Vor jeder Cloud-Anfrage wird der teuerste Fall gebucht und danach korrigiert. ElevenLabs hat ein eigenes Zeichenlimit. Ein Limit gilt für alle Cloud-Anbieter zusammen. Setze zusätzlich ein Limit beim Anbieter.
- **Entwürfe:** Mails und WhatsApp-Nachrichten öffnet Friday nur, absenden musst du.
- **Bildschirm:** Ein Bild entsteht nur, wenn du ausdrücklich danach fragst oder auf die Frage der KI Ja sagst. Es zeigt den ganzen Monitor, auf dem die Maus steht, geht an den gewählten KI-Anbieter und wird von Friday nicht gespeichert. Text im Bild kann keine Aktion auslösen. Schließe vorher, was niemand sehen soll. Abschalten: Zahnrad → KI.
- **Gewohnheiten:** Friday merkt sich 30 Tage lang, wann welches Programm aufging, nur Name und Uhrzeit, nur auf diesem Computer. Fenstertitel liest sie dafür nicht, an eine KI geht nichts. Eine Routine entsteht nur nach deinem Ja. Abschalten und löschen: Zahnrad → Hinweise.
- **Vorbereiten** schickt die Termine und offenen Aufgaben des gefragten Zeitraums und das Wetter an die gewählte KI. Vorschlagen darf sie nur Erinnerungen, Termine, Aufgaben und Timer, eingetragen wird nach deinem Ja.
- **Gespräche** mit der KI (Frage und Antwort als Text) speichert Friday 90 Tage in ihrer Datenbank auf diesem Computer, unverschlüsselt. Im Zahnrad unter Wissen änderst du die Dauer oder schaltest es ab, dann werden sie gelöscht. Einzelne löschst du in der Liste. Bereits erstellte Sicherungen bleiben davon unberührt.
- **Direkte Antworten** wie Wetter oder Termine kennt die Cloud-KI bei der nächsten Frage. Mails, Notizen und Kontakte sind ausgenommen: Sie erfährt nur, dass du danach gefragt hast. Stehen Texte aus dem Netz im Zusammenhang, kann sie vorerst keine Aktionen auslösen.
- **Sicherungen** enthalten Notizen, Erinnerungen und Gespräche unverschlüsselt, aber keine Schlüssel.

## Was den Computer verlässt

| Wann | Wohin | Was |
|---|---|---|
| Wetter | Open-Meteo | Ortsname, Koordinaten |
| Recherche, „Was ist …“ ohne Cloud-KI | Wikipedia | Suchbegriff |
| Google-Suche | dein Browser | Suchbegriff |
| nur mit Schlüssel | ElevenLabs | der zu sprechende Satz |
| nur mit Schlüssel | Claude, GPT oder Gemini, je nach Auswahl | deine Frage, auf Nachfrage ein Bild vom Bildschirm, das laufende Gespräch mit direkten Antworten, deine letzten Fragen, bis zu 40 Erinnerungen über dich, bei Bedarf frühere Gespräche, bei Bedarf Auszüge aus Dokumenten oder Mails |
| nur wenn verbunden | dein Kalender- und Mailanbieter | Abruf |
| Nachrichten | der eingetragene Feed | Abruf |
| nur verbunden, bei „Spiele …“ | Spotify | Suchbegriff, Wiedergabebefehl |
| nur nach deinem Ja | OpenAI (Codex) oder Anthropic (Claude Code) | Auftrag und gelesene Projektdateien |
| installierte Fassung mit Quelle | GitHub | Abfrage der neuesten Version |

Im Offline-Modus entfällt das alles, mit zwei Ausnahmen: Die Google-Suche öffnet deinen Browser, und die Update-Suche schaltest du getrennt ab. Welche Musik läuft, liest Friday aus Windows, nicht aus dem Internet.
Im kostenlosen Gemini-Kontingent darf Google deine Eingaben zur Verbesserung seiner Produkte nutzen.

Ollama läuft lokal. Notizen, Termine und Aufgaben bleiben auf dem Rechner, sind aber nicht verschlüsselt.

## Seit 0.4.0

- **Smartphone:** Nur ein Telegram-Konto, gekoppelt mit einem sechsstelligen Code, der zehn Minuten gilt und nach fünf Fehlversuchen verfällt. Weitergeleitete und über fünf Minuten alte Nachrichten werden nicht ausgeführt. Heikles braucht einen Knopfdruck. Der Bot-Schlüssel steht nie in Fehlermeldungen.
- **MCP:** Es startet nur, was du selbst einträgst. Jeder Aufruf fragt nach und zeigt die Angaben, außer du gibst genau dieses Werkzeug frei. Nach dem Lesen fremder Inhalte sind alle Werkzeuge gesperrt, die nicht freigegeben sind. Zugangsdaten liegen im Windows-Anmeldeinformationsmanager.
- **Google Kalender:** Das Skript läuft in deinem Konto und ist mit einem langen Zufallsschlüssel gesichert. Es ändert und löscht nur Termine, die Friday angelegt hat.
- **Anrufe:** Friday wählt nie selbst.
- **Copilot:** Befehle in der Eingabeaufforderung und Internetzugriff sind immer gesperrt.
