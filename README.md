# F.R.I.D.A.Y. 0.9.12

Deine persönliche, sprachgesteuerte Assistentin für Windows 11. Hören, lokale Stimme und alle Befehle laufen auf
deinem Computer, ohne laufende Kosten. ElevenLabs und Cloud-KI sind freiwillig und haben harte Limits.

## Start

**Mit Installer:** `FRIDAY-Setup-0.9.12.exe` doppelklicken. Node.js und Python sind nicht nötig. Der Installer ist nicht signiert,
deshalb warnt Windows: *Weitere Informationen* → *Trotzdem ausführen*. Danach im Startfenster die Sprachmodelle laden (rund 590 MB).

**Aus dem Projektordner:** ZIP mit Rechtsklick „Alle extrahieren…“, dann `Start.cmd`. Braucht Node.js LTS und Python 3.11 bis 3.14 (64 Bit).

Beide Wege benutzen denselben Datenordner wie bisher (`%APPDATA%\friday-pearl-studio`). Dein Layout und dein verschlüsselter
ElevenLabs-Schlüssel bleiben erhalten.

## Stimme

Zahnrad → **Sprache und Ton** → *Lina einstellen (ElevenLabs)*. Dort stehen Stimmen-ID, Modell, alle Regler, Seed, Lautstärke, Testtext, Verbindungstest und Zurücksetzen.

- Es spricht genau die gewählte Stimme oder keine. Fällt sie aus, siehst du den Grund als Text.
- **Sprach-Cache:** Häufige, unpersönliche Sätze werden gespeichert und klingen dadurch exakt gleich, ohne neue Credits.
  Die Tonaufnahmen persönlicher Antworten werden nie auf der Festplatte gespeichert.
- **Stimmpaket:** 62 häufige Sätze auf einmal erzeugen, rund 1.400 Zeichen. Vor dem Laden fragt Friday nach.
- **Verbindung prüfen** kostet nichts. Dafür braucht der Schlüssel neben *Text to Speech* auch Leserechte für *Voices*, *Models* und *User*.

## Das Gehirn

| Weg | Kosten | Schlüssel |
|---|---|---|
| Ollama, lokal | 0 € | keiner: Ollama installieren, `ollama pull qwen3.5:4b` |
| Claude | Voreinstellung Haiku 5.5, $0,10 / $0,50 je Million Token | platform.claude.com |
| GPT | Voreinstellung GPT-6 Luna, $0,10 / $0,50 | platform.openai.com, ein ChatGPT-Abo zählt nicht |
| Gemini | Voreinstellung 3.5 Flash-Lite, $0,30 / $2,50 | aistudio.google.com, kostenloses Kontingent vorhanden |

„Wechsle zu Gemini“ stellt um, „Frag GPT: …“ fragt einmalig. Alle Anbieter teilen sich ein Monatslimit (voreingestellt $5).
Zu einem anderen Bezahlanbieter wechselt Friday nie von selbst.

## Spotify

- **Titel, Interpret und Cover** erscheinen in der Musikkarte ohne Anmeldung, egal aus welchem Programm die Musik kommt.
- **„Spiele … von …“, „Spiele die Playlist …“** braucht Spotify Premium und eine eigene Client-ID:
  developer.spotify.com → Dashboard → *Create app* → Redirect-URI `http://127.0.0.1:43879/callback`, *Web API* ankreuzen. Client-ID im Zahnrad
  unter *Konten und Geräte* → *Spotify und Musik* eintragen und verbinden. Ohne Anmeldung öffnet Friday die Suche in Spotify.

## Codex und Claude Code

Zahnrad → Konten und Geräte → *Codex, Claude Code und Copilot* → Projektordner wählen. Dann: „Codex, erkläre mir dieses Projekt“ oder „Lass Claude Code die Tests reparieren“.

- Nötig ist das jeweilige Kommandozeilenprogramm, einmal angemeldet: `npm install -g @openai/codex` oder `npm install -g @anthropic-ai/claude-code`.
- Friday fragt vor jedem Auftrag nach. Erlaubt ist nur Lesen, bis du *Darf Dateien ändern* einschaltest. Dann sichert sie den Ordner vorher.
- „Agent abbrechen“ oder der Not-Aus beendet alles sofort. Verbraucht wird dein Codex- oder Claude-Kontingent.

Copilot: `npm install -g @github/copilot`, dann `copilot` starten und mit `/login` anmelden.

## Termine in Google und Outlook

Zahnrad → **Konten und Geräte** → *Kalender*. „Trage einen Termin morgen von 15 bis 16 Uhr Zahnarzt ein“ landet dann auch dort.

- **Ohne Einrichtung:** *Formular öffnen* wählen. Im Browser klickst du nur noch auf Speichern.
- **Google, automatisch:** *Google Kalender verbinden* führt dich durch fünf Schritte. Ein kleines Skript läuft danach in deinem Google-Konto.
- **Outlook, automatisch:** entra.microsoft.com → App-Registrierungen → Neue Registrierung → Konten „in einem beliebigen Verzeichnis und persönliche Microsoft-Konten“ →
  Umleitungs-URI „Öffentlicher Client/nativ“ mit `http://localhost`. Die *Anwendungs-ID (Client)* in Friday eintragen und verbinden. Microsoft verlangt dafür
  inzwischen oft ein kostenloses Azure-Konto. Ist dir das zu viel, nimm *Formular öffnen*.

## Smartphone

1. In Telegram **@BotFather** öffnen, `/newbot` schicken, Namen wählen.
2. Den Schlüssel in Friday eintragen: Zahnrad → **Konten und Geräte** → *Smartphone* → *Speichern* → *Code anzeigen*.
3. Deinem Bot in Telegram den Code schicken.

Danach kannst du schreiben oder Sprachnachrichten schicken. Der Computer muss an sein und Friday geöffnet, auch im Infobereich.
Telegram kann Chats mit Bots lesen, schick dort nichts Geheimes.

## Anrufe

„Ruf Lisa an“ übergibt die Nummer an die Telefon-App, meist **Smartphone-Link** von Windows (Handy dort einmal koppeln). Auf *Anrufen* klickst du selbst.
Ist dein Handy über Telegram verbunden, kommt die Nummer auch dort an. Kontakte trägst du ein oder lädst sie als .vcf vom Handy.

## Kacheln und Mein Tag

Unten rechts öffnet der Knopf mit den vier Feldern die **Kacheln**. Ein Klick fügt eine hinzu oder entfernt sie. Es gibt 16 Stück. Per Stimme: „Füge die Kachel Notizen hinzu“, „Entferne die Musik-Kachel“.
*Anordnen* schaltet das Bearbeiten ein: Kacheln lassen sich dann frei ziehen, das rote X entfernt sie. Mit dem Regler-Symbol oder Escape beendest du es.
*Animationen* stellt die Bewegung ein: Stil, Stärke, Tempo, Partikel, Licht und Farbe für alle oder einzelne Kacheln, dazu Bildrate, Lichtverbindung und Gaming-Modus. Die Wetterkachel folgt dem Wetter und Sonnenstand deines Orts.
Passen nicht alle Kacheln in Ruhe auf eine Seite, verteilt Friday sie auf mehrere: blättern mit Mausrad, Bild auf und ab oder den Punkten unten links.

**Läuft es flüssig?** Sag „Miss die FPS“ oder öffne Zahnrad → Design → Animation und Leistung → *FPS messen*.

**Mein Tag** macht aus dem Lichtring eine Uhr: Vorn ist jetzt, rechts kommt, links war. Darauf stehen Termine, verbundene Kalender, Timer, Erinnerungen, Routinen mit Uhrzeit und Regen oder Schnee. Ziehen, Mausrad oder die Pfeiltasten drehen den Ring bis zu sieben Tage weiter, *Jetzt* bringt dich zurück. Ein Klick auf einen Eintrag öffnet ihn, das Plus unten rechts trägt einen Termin ein. Helles Gold auf dem Ring ist Tag, Blau ist Nacht. Die große Uhr zeigt die Zeit, die gerade vorn steht.

Läuft ein Auftrag, zeigt derselbe Ring das **Team**: wer arbeitet, wartet oder fertig ist. Danach kommt der Tag von selbst zurück. **Team** ist auch ein eigener Reiter. Per Stimme geht es mit „Zeig mir mein Team“ und „Zeig mir meinen Tag“. Ohne Auftrag stehen dort die KIs, die du eingerichtet hast.

## Temperaturen

Die Systemkarte zeigt neben der Auslastung die Temperatur von CPU, GPU, RAM und darunter die der Festplatte. NVIDIA-Grafikkarten gehen sofort, der Rest braucht den kostenlosen **LibreHardwareMonitor**:

1. Zahnrad → **Konten und Geräte** → *Temperaturen* → **Einrichten**. Friday lädt ihn aus der Paketquelle von Windows (winget), stellt ihn ein und startet ihn. Fragen von Windows mit *Ja* bestätigen.
2. Im Fenster von LibreHardwareMonitor unter *Options* **Run On Windows Startup** und **Start Minimized** ankreuzen, dann ist er nach jedem Neustart da. Das X legt ihn nur neben die Uhr.

Er läuft mit Administratorrechten, Friday nicht. Friday liest nur seine Messwerte auf Port 8085. RAM-Temperaturen gibt es nur, wenn die Riegel einen Fühler haben, bei DDR5 fast immer.

## MCP-Server

Zahnrad → **Konten und Geräte** → *MCP-Server* → *Verwalten*. Beispiel für einen Ordner: `npx -y @modelcontextprotocol/server-filesystem "C:\Users\du\Documents"` (braucht Node.js).
Adressen mit https gehen auch, den Zugang trägst du als `Authorization=Bearer …` ein. Friday fragt vor jedem Aufruf, außer du setzt beim Werkzeug den Haken.

## Automatische Updates

Updates kommen aus den Releases des GitHub-Projekts. In einer Fassung, die GitHub gebaut hat, steckt die Quelle schon. Sonst: Zahnrad → Allgemein →
Update-Quelle `name/projekt`. Friday sucht jede Stunde, lädt im Hintergrund und installiert beim Beenden.

Neue Version veröffentlichen: `version` in `package.json` und `backend/friday/__init__.py` erhöhen und auf `main` hochladen. GitHub testet, baut und
veröffentlicht den Installer selbst (`.github/workflows/release.yml`). Selbst bauen geht mit `Installer bauen.cmd`.

## Was du sagen kannst

- **Computer:** „Öffne Discord und Spotify“ · „Schiebe Discord auf den zweiten Monitor“ · „Stelle den Ton auf Kopfhörer“ · „Mach einen Screenshot“
- **Organisation:** „Erinnere mich jeden Tag um 9 Uhr an die Tabletten“ · „Was steht nächste Woche an?“ · „Timer auf 20 Minuten“ · „Notiz: …“
- **Recherche:** „Recherchiere …“ · „Recherchiere ausführlich …“ · „Tiefenrecherche …“ · „Lies die Nachrichten“
- **Gedächtnis:** „Merke dir, dass …“ · „Was weißt du über mich?“ · „Vergiss …“ · „Suche in meinen Dokumenten nach …“
- **Frühere Gespräche:** „Worüber haben wir gestern gesprochen?“ · „Was hatten wir letzte Woche wegen des Druckers besprochen?“ · „Zeig mir unsere Gespräche“ · „Lösche unsere Gespräche von heute“
- **Bildschirm:** „Was bedeutet dieser Fehler?“ · „Schau auf meinen Bildschirm und erkläre mir das“ · „Was siehst du auf meinem zweiten Monitor?“ · „Mach einen Screenshot vom Fenster und kopiere ihn“
- **Mails:** „Öffne mein Postfach“ · „Hat mir jemand geschrieben?“ · „Lies die Mail von Lisa vor“ · „Worum geht es in der letzten Mail?“ · „Fasse meine Mails zusammen“
- **Vorbereiten:** „Bereite mich auf morgen vor“ · „Plane mein Wochenende“ · „Was ist heute wichtig?“
- **Gewohnheiten:** „Welche Gewohnheiten hast du erkannt?“ · „Vergiss meine Gewohnheiten“
- **Gründlich:** „Denk gründlich nach: …“ geht direkt an das stärkere Modell
- **Team:** „Lass das Team ein Konzept für eine App erstellen“ · „Team abbrechen“
- **Musik:** „Was läuft gerade?“ · „Nächstes Lied“ · „Spiele Musik von …“
- **Termine:** „Trage einen Termin am Freitag um 10 Uhr Friseur ein“ · „Verschiebe den Termin Friseur auf 12 Uhr“ · „Lösche den Termin Friseur“
- **Im Blick:** „Gibt es Unwetterwarnungen?“ · „Wie warm ist mein PC?“ · „Was habe ich zuletzt heruntergeladen?“
- **Handy und Anrufe:** „Schick mir die Einkaufsliste aufs Handy“ · „Speichere die Nummer von Lisa: 0171 …“ · „Ruf Lisa an“
- **Kommunikation:** „Habe ich neue Mails?“ · „Schreibe eine WhatsApp-Nachricht an Lisa: …“ (nur Entwurf)

Alles zum Anklicken steht unten rechts bei **Befehle**.

| Taste | Wirkung |
|---|---|
| Strg+Umschalt+Leertaste | ein Befehl ohne Aktivierungswort |
| Escape | unterbrechen |
| Strg+Umschalt+F12 | Not-Aus |

## Kalender und Mail

- **Google-Kalender:** Einstellungen des Kalenders → *Privatadresse im iCal-Format* → Zahnrad → *Konten und Geräte* → *Kalender*. Outlook: *Kalender veröffentlichen* → ICS-Link.
- **Mail:** Zahnrad → *Konten und Geräte* → *E-Mail*. Anbieter wählen, Adresse und Passwort eintragen, *Verbinden*. Friday liest nur.
  - **GMX und WEB.DE:** vorher im Browser unter E-Mail → Einstellungen → *POP3/IMAP Abruf* den Zugriff erlauben. Mit Zwei-Faktor-Anmeldung brauchst du ein anwendungsspezifisches Passwort.
  - **Gmail, iCloud:** nur mit App-Passwort. **Outlook.com** lässt diese Anmeldung nicht mehr zu.

## Gesicht und Bildrate

Zahnrad → **Design**:

- *Gesicht beim Sprechen*: **Rosé** (neu) oder **Klassisch** (bisher).
- Für 120 Bilder muss Windows auf mindestens 120 Hz stehen (Einstellungen → System → Bildschirm → Erweiterte Anzeige).

## Wenn etwas nicht geht

| Problem | Lösung |
|---|---|
| Dateien fehlen beim Start | ZIP vollständig entpacken, dann `Start.cmd` im entpackten Ordner starten |
| Sie spricht nicht | Zahnrad → Sprache und Ton: Welche Stimme ist gewählt? Dann *Verbindung prüfen* |
| Sie hört nichts | Windows → Datenschutz → Mikrofon → Desktop-Apps erlauben, dann Zahnrad → Sprache und Ton → *Mikrofon testen* |
| Kein Cover in der Musikkarte | Zahnrad → Konten und Geräte → *Laufende Musik mit Cover zeigen*. Aus dem Projektordner ist dafür Python ab 3.11 nötig |
| Backend nicht verbunden | Details in `%APPDATA%\friday-pearl-studio\backend.log` |
| Ruckelt | Zahnrad → Design → *Animation und Leistung*, dort auch das FPS-Ziel senken |

Entfernen: Windows → Installierte Apps → FRIDAY. Deine Daten bleiben in `%LOCALAPPDATA%\FRIDAY` und `%APPDATA%\friday-pearl-studio`, bis du die Ordner löschst.
