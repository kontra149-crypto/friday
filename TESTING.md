# Tests

```
cd backend
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m pytest
cd ..
npm test
```

615 automatische Tests (513 Backend, 102 Stimme, Laute, Gesicht, Bildtakt, Symbol, Temperaturen, Kacheln, Kachel-Animationen, Mein Tag und Team), alle mit simulierten Antworten und ohne Kosten: alle Beispielbefehle aus dem Master-Prompt, die schon umgesetzt sind, dazu Rückfragen, Datumsangaben, Aussprache,
Aktivierungswort, Anmeldung am Server, Kostenlimits, ElevenLabs-Fehler und Cache, Claude, GPT, Gemini, Spotify, Codex, Agenten, Routinen, Kalender, Sicherung und kaputte Eingaben. Kein Test fasst echte Programme an.

## Von Hand auf deinem PC prüfen

Diese Punkte gehen nur auf echtem Windows. Bitte beim ersten Start einmal durchgehen:

- [ ] `Start.cmd` läuft ohne Fehlermeldung durch, Friday begrüßt dich mit Ton
- [ ] Mikrofon anklicken: „Wie spät ist es?“
- [ ] Eine Fehlermeldung offen lassen, Maus auf denselben Monitor: „Was bedeutet dieser Fehler?“ Friday selbst darf das Fenster dahinter nicht verdecken
- [ ] „Mach einen Screenshot vom Fenster und kopiere ihn“, danach irgendwo einfügen
- [ ] Aktivierung einschalten: „Hey Friday, öffne Discord“
- [ ] „Schiebe Discord auf meinen zweiten Monitor“
- [ ] „Mach den Computer etwas leiser“
- [ ] „Fahre meinen Computer in 30 Minuten herunter“, dann „Nein“
- [ ] „Wie wird das Wetter für morgen?“, danach „Wie schnell warst du?“
- [ ] Etwas mit Websuche fragen: Es geht kein Fenster auf, unter der Antwort steht „1 Quelle“. „Zeig die Quellen“ öffnet es
- [ ] Während sie spricht: „Stopp“
- [ ] Friday neu starten, „Hey Friday“ ist an: Klingt die Begrüßung genauso laut wie die nächste Antwort? Danach „Sprich leiser“
- [ ] „Setze Milch auf die Einkaufsliste“, dann „Mach das rückgängig“
- [ ] „Wenn ich Feierabend sage, schließe Discord“, „Ja“, dann „Feierabend“
- [ ] „Öffne WhatsApp“, „Öffne Spotify“, „Schließe Spotify“
- [ ] Mini-Modus, dann „Hey Friday, wie spät ist es?“
- [ ] „Stelle den Ton auf …“, „Mach einen Screenshot“, „Starte den Arbeitsmodus“
- [ ] Installer ausführen, Friday starten, Sprachmodelle laden
- [ ] Zahnrad → Sprache und Ton → Lina einstellen: steht dort „Schlüssel ist gespeichert“? *Verbindung prüfen* (kostenlos)
- [ ] *Stimme testen* (kostet rund 55 Credits), zweimal hintereinander: der zweite Versuch kommt aus dem Speicher
- [ ] Fenster an Kopfleiste, Hintergrund und im Mini-Modus ziehen, auch auf den zweiten Monitor und aus der vollen Größe
- [ ] „Trage einen Termin morgen um 15 Uhr Test in Google Kalender ein“
- [ ] Smartphone verbinden, vom Handy „Was steht heute an?“ schreiben und eine Sprachnachricht schicken
- [ ] „Ruf … an“: Öffnet sich Smartphone-Link mit der Nummer?
- [ ] „Gibt es Unwetterwarnungen?“, „Wie warm ist meine Grafikkarte?“, einen Download abwarten
- [ ] „Recherchiere …“: Laufen Suchen und Seiten live mit?
- [ ] „Stopp“ sagen, während Friday spricht, über Lautsprecher und Kopfhörer
- [ ] „Hey Friday“ einschalten, Friday beenden und neu starten: Es ist noch an
- [ ] Zahnrad → Konten und Geräte → Temperaturen → *Einrichten*
- [ ] Mein Tag: Ring mit Maus und Mausrad drehen, Eintrag anklicken, Termin eintragen, ändern und löschen, „Jetzt“
- [ ] Team: „Team, plane …“ und „Recherchiere …“ in Mein Tag starten, Fortschritt auf dem Ring, danach zurück zum Tag
- [ ] Symbol: Desktop, Startmenü, Taskleiste, Alt+Tab und Infobereich zeigen Fridays Porträt
- [ ] Alle sieben Designs durchklicken, langsam und schnell
- [ ] Länger sprechen lassen, Lippen beobachten, dann „Stopp“ sagen. „Mama bringt Papa Blumen“, „Fünf flinke Vögel“, „Iris und Udo“
- [ ] Zahnrad → Design → Animation und Leistung → *Messen*, bei 2560 × 1440 im Vollbild
- [ ] Friday eine Minute zusehen, ohne zu sprechen: kleine Regungen, Lidschlag, nichts ruckt
- [ ] Ruhezustand und zurück: Das Gesicht lebt weiter
- [ ] Musik in Spotify starten: Titel und Cover in der Musikkarte, Pause und Weiter
- [ ] „Codex, erkläre mir dieses Projekt“
- [ ] Zahnrad → Konten und Geräte → E-Mail: GMX verbinden, dann „Habe ich neue Mails?“
- [ ] Claude-Schlüssel eintragen: „Was ist heute in Berlin los?“, danach Kosten im Zahnrad ansehen
- [ ] „Lass das Team einen Wochenplan für Sport erstellen“
- [ ] Fenster schließen: Im Task-Manager bleibt kein `python.exe` von FRIDAY übrig

## Mimik (ab 0.9.0)

- `tests/gefuehl.test.cjs` enthält die mitgelieferte Prüfung der Vorlage V6 (test6.cjs) und prüft unseren Mischer. `backend/tests/test_gefuehle.py` prüft die Deutung.
- Von Hand: Zahnrad → Avatar → „Ansehen“. Dann „Ich habe meine Prüfung nicht bestanden“, danach „Danke dir“: kein Lächeln.
