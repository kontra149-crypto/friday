"""Langzeitgedächtnis (bestätigte Aussagen) und Wissensordner (Markdown, Text, PDF) mit Volltextsuche."""
from __future__ import annotations

import re
from datetime import datetime
from difflib import SequenceMatcher
from pathlib import Path

from .datenbank import Datenbank

ENDUNGEN = {".md", ".txt", ".pdf"}
FUELL = set("der die das den dem des ein eine einen einem einer und oder ist sind war was wer wie wo wann über mein meine meinen "
            "meinem ich mich mir du dir dich zu zum zur von vom mit für auf im in an am es habe hat steht weißt".split())


class Gedaechtnis:
    def __init__(self, db: Datenbank):
        self.db = db
        db._tu("CREATE TABLE IF NOT EXISTS erinnerungen (id INTEGER PRIMARY KEY, text TEXT NOT NULL, erstellt TEXT NOT NULL)")
        db._tu("CREATE TABLE IF NOT EXISTS dateien (pfad TEXT PRIMARY KEY, stand REAL NOT NULL)")
        db._tu("CREATE VIRTUAL TABLE IF NOT EXISTS wissen USING fts5(pfad UNINDEXED, text, tokenize='unicode61 remove_diacritics 0')")

    # Erinnerungen ------------------------------------------------------
    def merke(self, text: str) -> int:
        text = " ".join(text.split())[:500]
        text = text[:1].upper() + text[1:]
        for e in self.alle():
            if e["text"].lower().rstrip(".") == text.lower().rstrip("."):
                return e["id"]
        return self.db._tu("INSERT INTO erinnerungen(text, erstellt) VALUES (?,?)", text,
                           datetime.now().isoformat(timespec="seconds")).lastrowid

    def alle(self) -> list[dict]:
        return [dict(id=i, text=t, erstellt=z) for i, t, z in
                self.db._alle("SELECT id, text, erstellt FROM erinnerungen ORDER BY id DESC")]

    def ersetze(self, alt: str, neu: str) -> dict | None:
        """Eine überholte Tatsache austauschen. Gibt den alten Eintrag zurück, None wenn keiner eindeutig passt."""
        glatt = lambda t: " ".join(re.findall(r"\w+", t.lower()))
        beste = max(((SequenceMatcher(None, glatt(alt), glatt(e["text"])).ratio(), e) for e in self.alle()), key=lambda x: x[0], default=(0, None))
        if not glatt(alt) or beste[0] < .85:
            return None
        return beste[1] if self.aendere(beste[1]["id"], neu) else None

    def passend(self, frage: str, anzahl: int = 40) -> list[dict]:
        """Was zur Frage passt zuerst, dann das Neueste."""
        aus = {e["id"]: e for e in [*self.suche(frage)[:15], *self.alle()]}
        return list(aus.values())[:anzahl]

    def aendere(self, nr: int, text: str) -> bool:
        return bool(text.strip()) and self.db._tu("UPDATE erinnerungen SET text=? WHERE id=?", text.strip()[:500], nr).rowcount > 0

    def vergiss(self, nr: int) -> bool:
        return self.db._tu("DELETE FROM erinnerungen WHERE id=?", nr).rowcount > 0

    def suche(self, frage: str) -> list[dict]:
        w = self._woerter(frage)
        treffer = [(sum(1 for x in w if x in e["text"].lower()), e) for e in self.alle()]
        return [e for n, e in sorted(treffer, key=lambda x: -x[0]) if n]

    @staticmethod
    def _woerter(frage: str) -> list[str]:
        return [x for x in re.findall(r"[\wäöüß]{3,}", frage.lower()) if x not in FUELL]

    # Wissensordner -----------------------------------------------------
    def lies_ordner(self, ordner: str) -> int:
        """Liest neue und geänderte Dateien ein und entfernt gelöschte. Gibt die Zahl der Dateien zurück."""
        wurzel = Path(ordner)
        if not ordner or not wurzel.is_dir():
            return 0
        wurzel = wurzel.resolve()
        bekannt = dict(self.db._alle("SELECT pfad, stand FROM dateien"))
        da: set[str] = set()
        for p in wurzel.rglob("*"):
            if len(da) >= 5000:
                break
            if p.suffix.lower() not in ENDUNGEN or not p.is_file() or p.stat().st_size > 30_000_000:
                continue
            if wurzel not in p.resolve().parents:       # Verknüpfungen aus dem Ordner heraus zählen nicht
                continue
            s = str(p)
            da.add(s)
            if bekannt.get(s) == p.stat().st_mtime:
                continue
            text = self._text(p)
            self.db._tu("DELETE FROM wissen WHERE pfad=?", s)
            for teil in self._teile(text):
                self.db._tu("INSERT INTO wissen(pfad, text) VALUES (?,?)", s, teil)
            self.db._tu("INSERT OR REPLACE INTO dateien VALUES (?,?)", s, p.stat().st_mtime)
        for weg in set(bekannt) - da:
            self.db._tu("DELETE FROM wissen WHERE pfad=?", weg)
            self.db._tu("DELETE FROM dateien WHERE pfad=?", weg)
        return len(da)

    def leere_wissen(self) -> None:
        self.db._tu("DELETE FROM wissen")
        self.db._tu("DELETE FROM dateien")

    @staticmethod
    def _text(p: Path) -> str:
        try:
            if p.suffix.lower() == ".pdf":
                from pypdf import PdfReader
                return "\n".join((s.extract_text() or "") for s in PdfReader(str(p)).pages[:300])
            return p.read_text("utf-8", "replace")
        except Exception:               # eine kaputte Datei darf das Einlesen nicht stoppen
            return ""

    @staticmethod
    def _teile(text: str, groesse: int = 900) -> list[str]:
        teile, jetzt = [], ""
        for absatz in re.split(r"\n\s*\n", text):
            absatz = " ".join(absatz.split())
            while len(absatz) > groesse:
                teile.append(absatz[:groesse])
                absatz = absatz[groesse:]
            if len(jetzt) + len(absatz) > groesse:
                teile.append(jetzt)
                jetzt = ""
            jetzt = f"{jetzt} {absatz}".strip()
        return [t for t in [*teile, jetzt] if t]

    def finde(self, frage: str, anzahl: int = 4) -> list[dict]:
        w = self._woerter(frage)[:12]
        if not w:
            return []
        anfrage = " OR ".join(f'"{x}"*' for x in w)
        return [dict(datei=Path(p).name, pfad=p, text=t) for p, t in
                self.db._alle("SELECT pfad, text FROM wissen WHERE wissen MATCH ? ORDER BY rank LIMIT ?", anfrage, anzahl)]
