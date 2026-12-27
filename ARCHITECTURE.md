# Architektur

```
Electron (main.cjs)              Fenster, Sensoren, Kurztasten, Autostart; startet und überwacht das Backend
 ├─ voice.cjs                    ElevenLabs-Schlüssel (safeStorage, eleven.key) und Schnittstelle zum Dashboard
 ├─ eleven.cjs                   Stimmkern ohne Electron: Einstellungen, Anfrage, Cache, Limit, Fehlertexte
 ├─ update.cjs                   automatische Updates der installierten Fassung
 └─ app/index.html               dein Dashboard mit voice.js-Anbindung, Designwechsel und Porträt-Shader
     ├─ app/friday.ico, friday.png  App-Symbol: Programm, Installer, Fenster, Infobereich, Verknüpfungen, Kopfzeile. Nie als Gesicht verwenden
     ├─ app/voice.js             Tonwerk für alle Stimmen, hörbare Stelle, Stimmfenster
     ├─ app/laute.js, mimik.js, takt.js  Laute, Gesicht, Bildtakt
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
 ├─ gehirn.py       wählt Cloud-Anbieter oder Ollama; Ollama ohne Werkzeuge; Zusammenhang mit direkten Antworten; schwere Fragen an das stärkere Modell
 ├─ cloud.py        Claude-API: Websuche, Werkzeuge, Sperre für fremde Inhalte
 ├─ cloud_mehr.py   GPT (Responses API) und Gemini (generateContent), gleiche Regeln
 ├─ spotify.py      Web-API mit PKCE-Anmeldung
 ├─ fremdagenten.py startet und beendet Codex und Claude Code
 ├─ kosten.py       Preistabelle, Buchung vor jeder Anfrage, hartes Limit
 ├─ agenten.py      Team: planen, verteilen, prüfen, zusammenfassen
 ├─ befehle_klug.py Bildschirm ansehen, auf einen Tag vorbereiten, Gewohnheiten
 ├─ befehle_denken.py rechnen, rückgängig, eigene Sätze, Fridays eigene Lautstärke
 ├─ rechnen.py      sicherer Rechner ohne eval, versteht auch „15 Prozent von 80 Euro“
 ├─ redefluss.py    gibt fertige Sätze frei, während die KI noch schreibt
 ├─ gewohnheiten.py welche Programme oft zusammen aufgehen, nur lokal
 ├─ gespraeche.py   frühere Gespräche: speichern, finden, ablaufen lassen, löschen; Zeitangaben wie „letzte Woche“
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

| Datei | Aufgabe |
|---|---|
| `app/laute.js` | Text → deutsche Laute, Ausrichtung am Ton, Bewegungskurven (40 Kanäle, 200 Stützstellen je Sekunde). Läuft im Hintergrund-Worker |
| `app/mimik.js` | Mischt Sprache, Stimmung, Lidschlag, Atem und Blick zu einem Gesicht und zeichnet Lippen, Zähne, Zunge und Mundraum |
| `notch.cjs` | Verbindung zu EdgeGlass über die Named Pipe `friday-notch`, eine JSON-Zeile je Nachricht. Prüft jeden Befehl. Dazu der Mauszeiger für den Blick |
| `app/notch.js` | Schickt Zustand, Text und das gezeichnete Gesicht an die Notch, führt deren Befehle aus. Gibt den Zeiger an den Blick weiter. Gegenstück: `FridayLink.cs` in EdgeGlass |
| `app/gaming.js` | Gaming-Modus: Schnellknopf, Effekte ruhen, höchstens 30 FPS, Mini-Modus. Öffnet keine Programme |
| `app/takt.js` | Bildtakt passend zum Monitor, Qualitätsstufen, Messung |
| `app/voice.js` | `sprachTon`: Wiedergabe und `lage()`, die gerade hörbare Stelle |

- **ElevenLabs** liefert über `/with-timestamps` den Zeitpunkt jedes Buchstabens. **Lokale Stimme** hat keine: Dort wird der Lauttext am fertigen Ton ausgerichtet (Lautstärke, Klang, Pausen). Gegen echte ElevenLabs-Zeiten liegt das im Mittel 12 ms daneben, bei 90 % der Laute unter 41 ms (sechs kurze Sätze).
- Jede Äußerung bekommt eigene Kurven und eine laufende Nummer. Gezeichnet wird immer die hörbare Stelle: Ausgelassene Bilder werden übersprungen, nie nachgeholt. Die Ausgabelatenz steckt genau einmal in `hoerzeit()`. Verspätete Ergebnisse abgebrochener Antworten fallen weg.
- m, b und p schließen beide Lippen ganz, f und w legen die Unterlippe an die oberen Schneidezähne, o und u runden, i wird breiter.
- Ein Lidschlag für beide Augen (83, 9 und 159 ms), unregelmäßig, beim Sprechen lieber in Pausen. Die Augen erfassen den Mauszeiger zuerst, der Kopf folgt gedämpft. Die Ringe hängen an keinem von beiden.
- **Kopf und Mimik beim Sprechen** (`gesten()` in `laute.js`): Die Satzmelodie hebt Kinn und Brauen, die kräftigsten Silben bekommen abwechselnd Nicken, Kinnheben oder Kopfwendung, die Augen springen klein umher. Kanäle ab `LANGSAM` klingen nach dem Satz über rund eine Sekunde aus (`Sprache` in `mimik.js`).
- **Grundspannung** (`Tonus` in `mimik.js`): Kopf, Wangen, Brauen und Lider bewegen sich immer ein wenig, mehrere langsame Schwingungen mit schwankender Stärke. Beim Reden lebhafter, bei Kummer ohne Lächeln, bei „Bewegung aus“ still. Die Phase läuft aufsummiert mit, sonst ruckt es beim Wechsel zwischen Reden und Ruhe.
- **Lächeln** (`steuerung.bild` in `gefuehl.js`, Shader in `KOPF_V`): eine Feder mit schnellem Anstieg und langsamem Abklingen treibt Mundwinkel, Wangen, Unterlider und Zähne gemeinsam.
- **Ruhiger Mund** (`stauche` in `gesicht()`): Die Lautkurven sind deutlich gesprochen und werden erst beim Zeichnen auf Gesprächsmaß gestaucht. Kleine Öffnungen und Lippenschluss bleiben.
- **Kieferkante** (`unter`, `gesichtW` in `KOPF_V`): Kurve am Kinnrand, in allen 7 Designs gleich. Darunter endet die Kieferbewegung. Der Übergang wächst mit der Öffnung, sonst überschlägt sich das Netz.
- **Tiefe** (`app/tiefe.js`): `FORM` modelliert große Formen und den Kinnschatten je Netzpunkt, `plastisch` nutzt die Bildhelligkeit in drei Größen als Höhe für Schärfe und Licht. Mund, offene Augen, Lider und glatte Haut sind ausgenommen.
- **Ziehen der Kacheln** (`luecke*` in `kacheln.js`, `ziehBild` in `index.html`): Lücke in der Spalte bestimmt den Platz, gemessen wird nur nach einem Tausch.
- **Mundtiefe** (`lippentiefe` in `MUND_F`): Rundung, Fältchen und wandernder Glanz je Bildpunkt. Der gemalte Glanz des Bildes wird gedämpft. Lippenfarbe: `rot` in `index.html`.
- **Relief** (`relief()` in `KOPF_V`): Höhe der Haut aus Kiefer, Rundung, Lächeln und Druck. Beleuchtung und Parallaxe werden daraus berechnet, weich begrenzt, damit keine Flecken entstehen.
- **Zwischen den Sätzen** (`Leben` in `mimik.js`): kaum merkliches Schweben, alle 7 bis 18 Sekunden eine kleine Regung, beim Zuhören ab und zu ein Nicken. Im Schlaf und bei „Bewegung aus“ steht alles.
- `lidHaut()` formt das geschlossene Lid als Rundung über dem Augapfel.
- `cfg.gesicht==='klassisch'` zeichnet den Mund von 0.4.x mit denselben Lauten.

## Gleichbleibende Lautstärke

- `tonAusgleich()` in `voice.js` misst jeden Satz (nur dort, wo gesprochen wird) und bringt ihn auf −20 dB, ohne zu übersteuern. Der Regler wirkt danach.
- Chromium öffnet das Mikrofon unter Windows als Telefonat. Windows macht dann andere Töne leiser, oft auch Fridays eigene. `eigener_ton_bleibt()` in `system.py` nimmt ihre Tonspuren kurz nach Beginn der Wiedergabe davon aus.
- Für alle Programme gilt nur der Schalter in den Einstellungen (`UserDuckingPreference`), nie von selbst. Der alte Wert wird gemerkt.

## Antwortzeit

- `teile()` in `eleven.cjs` schickt den ersten Satz allein los, einen sehr langen nur bis zum Komma. Zwei Stücke laden gleichzeitig. Die Zahl der Zeichen bleibt gleich.
- Kurze Alltagsfragen gehen an GPT-6 Luna mit `effort: none`. Das stärkere Modell denkt nur nach ausdrücklicher Bitte lange nach.
- Die Anweisung an die KI beginnt immer gleich, Uhrzeit und Erinnerungen stehen hinten. So kann der Anbieter den Anfang zwischenspeichern.
- Schnellmodus von OpenAI (`gpt_schnell`): aus, bis der Benutzer ihn einschaltet. `kosten.py` rechnet dann mit doppeltem Preis.
- „Wie schnell warst du?“ zeigt die letzten zehn Zeiten: Verstehen, Nachdenken, Stimme. Nur Sekunden, nur bis zum Beenden.

## Sperre nach fremden Texten

Hat die KI Web, Mail oder Bildschirm gelesen, darf sie nichts mehr auslösen. Ausgenommen sind reine Auskünfte ohne Persönliches (`HARMLOS` in `befehle_denken.py`). `ausfuehren(text, HARMLOS)` prüft dann nur deren Muster, ein anderer Befehl kann nicht durchrutschen.

## Fenster

Nichts öffnet sich von selbst über Friday. Quellen, Ergebnisse, Recherche und Team melden sich mit `biete(Name, Öffnen)` als Knopf unter der Antwort. Ausnahmen: Rückfragen mit Ja und Nein, und was der Benutzer mit „Zeig …“ oder „Öffne …“ ausdrücklich verlangt.

## Zurücknehmen

Wer etwas anlegt, ruft `merke_schritt(Beschreibung, Funktion)` auf. „Mach das rückgängig“ nimmt den jüngsten Schritt zurück, höchstens 15 Minuten alt.

## Bildrate

`takt.js` misst die Hz des Monitors und zeichnet jedes n-te Bild: 120 von 120, 144 von 144, 120 von 240. Mehr als das Ziel wird nie erzwungen. Bei Aussetzern wird erst der Hintergrund einfacher, dann nur jedes zweite Mal gezeichnet, zuletzt geht es auf 60 Bilder. Das Gesicht behält seine Qualität.
Verliert die Grafikkarte ihren Zustand (Ruhezustand, Treiberwechsel), steht kurz das Bild, dann baut sich das Gesicht selbst neu auf.

## Grenzen des Gesichts

Die sieben Designs sind Bilder auf einem Tiefennetz. Der Shader verformt Kinn, Wangen, Lider und Brauen um die gemessene Lippenlinie (`lippen` in `initPortrait`), der Mund ist ein eigenes Netz darüber. Seitliche Ansichten gibt es nicht.
Ein anderer Charakter ist nicht gewünscht. Alle Verbesserungen setzen auf den vorhandenen Bildern auf.

## Seit 0.4.0

| Datei | Aufgabe |
|---|---|
| `dateien.py` | Versteht Sätze über Laufwerke, Ordner und Dateien und durchsucht alle Laufwerke Ebene für Ebene. Liest nur Namen |
| `befehle_ablage.py` | Öffnet das Gefundene und holt das Fenster nach vorn. Programme und Skripte nur nach Ja, keine Netzwerkadressen |
| `befehle_neu.py` | Befehle für Termine, Warnungen, Downloads, Temperaturen, Anrufe, Smartphone, MCP |
| `begleiter.py` | Hintergrundaufgaben und Einrichtung, Teil von `Assistent` |
| `kalenderziel.py` | Google über ein Apps-Skript im Konto des Benutzers, Outlook über Microsoft Graph |
| `telefon.py` | Telegram-Bot mit Kopplungscode, eigener Satz Rückfragen (`Dienste.handy`) |
| `warnungen.py` | DWD-Warnungen über api.brightsky.dev, Beobachtung des Download-Ordners |
| `mcp.py` | MCP-Client für Programme und Adressen, Fassungen bis 2025-11-25 und 2026-07-28 |

Das Fenster verschiebt `main.cjs` selbst (`ziehen`), weil durchsichtige, rahmenlose Fenster unter Windows weder den Zustand „maximiert“ zuverlässig melden noch sich dann ziehen lassen.

## Designwechsel

`theme()` startet `starteWechsel()`, `wechselSchritt(dt)` läuft in der Bildschleife. Alle sieben Bilder liegen vorab auf der Grafikkarte, der Shader blendet zwei davon ineinander und richtet die Augen aufeinander aus. Bei einem Aussetzer dauert der Wechsel länger, statt zu springen. „Bewegung aus“ schaltet sofort um.

## Gefühle (ab 0.9.0)

- `backend/friday/gefuehle.py` entscheidet: `Lage.nutzer()` deutet den Satz sofort und lokal, `Lage.antwort()` prüft die Marke der KI gegen den Verlauf, `Lage.ergebnis()` nickt nur nach einer gelungenen Aktion (`Freigaben.erfolge`).
- Die KI beginnt ihre Antwort mit einer Marke wie `[[mitgefuehl]]`. `Gehirn._ohne_marke()` nimmt sie aus dem Strom, bevor Anzeige oder Stimme etwas davon sehen.
- Nachricht ans Dashboard: `{type:"gefuehl", gefuehl, staerke, sicher, ernst, wechsel, wann:"jetzt"|"sprechen", lauf}`. „sprechen“ wartet auf den ersten hörbaren Ton genau dieser Antwort.
- `app/gefuehl.js` enthält die Kurven der Vorlage V6 (`dialogueMotion`, Zahlen unverändert) und die Steuerung. `mimik.gesicht()` bleibt die einzige Stelle, die mischt: Lippen vor Gefühl, danach Lidschlag, Blick, Kopf, Atem. Der Shader bekommt die Gewichte in `a0` bis `a2`.
- Regler liegen in `cfg.mimik`, 1 ist immer die Vorlage. `gefuehl.pruefe()` fängt fehlende und kaputte Werte ab.
- Seit 0.9.2: `REST` in `gefuehl.js` hält ein Gefühl schwach, solange gesprochen wird. `hoerbar()` beginnt es, `ende()` lässt es ausklingen und zeigt bei Witzen erst dann das Schmunzeln. Nicken und Kopfschütteln zu „ja“ und „nein“ entstehen in `laute.js` an der Stelle des Wortes.
