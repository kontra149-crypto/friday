"""GPT (OpenAI) und Gemini (Google) mit denselben Regeln wie Claude: Buchung vorab, Werkzeugsperre nach fremden Inhalten.

Quellen: developers.openai.com/api/docs (Responses API), ai.google.dev/api/generate-content
"""
from __future__ import annotations

import asyncio
import json

import httpx

from . import schluessel
from .cloud import OFFEN, CloudFehler, Ergebnis, Fortschritt, Schreiber, Werkzeug, _liste, ereignisse, schaetze
from .kosten import SCHNELL, Kosten


class _Basis:
    name = ""
    dienst = ""        # Name im Windows-Anmeldeinformationsmanager

    def __init__(self, kosten: Kosten, http: httpx.AsyncClient | None = None):
        self.kosten = kosten
        self._http = http or httpx.AsyncClient(timeout=httpx.Timeout(180, connect=8), limits=OFFEN)

    async def bereit(self) -> bool:
        return bool(await asyncio.to_thread(schluessel.lies, self.dienst))

    async def _key(self) -> str:
        if not (key := await asyncio.to_thread(schluessel.lies, self.dienst)):
            raise CloudFehler(f"Für {self.name} ist kein Schlüssel hinterlegt.")
        return key

    def _deute(self, status: int, text: str) -> str:
        t = text.lower()
        if status == 401 or "api_key_invalid" in t or "api key not valid" in t or "invalid_api_key" in t:
            return f"Der {self.name}-Schlüssel ist ungültig."
        if "insufficient_quota" in t or status == 402:
            return f"Dein Guthaben bei {self.name} ist aufgebraucht."
        if status == 429:
            return f"{self.name} hat gerade zu viele Anfragen, oder dein Kontingent ist erreicht."
        if status == 403:
            return f"Der {self.name}-Schlüssel hat keine Berechtigung."
        if status == 404 or "model_not_found" in t:
            return f"Dieses {self.name}-Modell ist für dein Konto nicht verfügbar."
        return f"{self.name} meldet Fehler {status}." if status < 500 else f"{self.name} hat gerade eine Störung."

    async def _sende(self, url: str, koerper: dict, kopf: dict, modell: str, max_aus: int, suchen: int, limit: float, zweck: str,
                     verzichtbar: tuple[str, ...] = (), sammle=None, faktor: float = 1) -> tuple[dict, int]:
        """Eine Anfrage mit vorheriger Buchung. `verzichtbar`: Felder, die bei Ablehnung einmal weggelassen werden."""
        geschaetzt = schaetze(koerper)
        for versuch in range(2):
            nr = self.kosten.reserviere(modell, geschaetzt, max_aus, suchen, limit, zweck, faktor)
            try:
                if sammle:                      # Antwort als Strom, damit der Fortschritt sichtbar wird
                    async with self._http.stream("POST", url, json=koerper, headers=kopf) as r:
                        if r.status_code == 200:
                            return (await sammle(r) if "event-stream" in r.headers.get("content-type", "") else json.loads(await r.aread())), nr
                        await r.aread()
                else:
                    r = await self._http.post(url, json=koerper, headers=kopf)
            except (httpx.ConnectError, httpx.ConnectTimeout) as f:
                self.kosten.verwerfe(nr)
                raise CloudFehler(f"{self.name} ist gerade nicht erreichbar.") from f
            except httpx.HTTPError as f:
                raise CloudFehler(f"Die Verbindung zu {self.name} ist abgebrochen.") from f
            if r.status_code == 200:
                return r.json(), nr
            self.kosten.verwerfe(nr)
            if versuch == 0 and r.status_code == 400 and any(w in r.text.lower() for w in ("reasoning", "thinking")) and verzichtbar:
                for pfad in verzichtbar:
                    *weg, letztes = pfad.split(".")
                    ziel = koerper
                    for w in weg:
                        ziel = ziel.get(w, {})
                    ziel.pop(letztes, None)
                continue
            raise CloudFehler(self._deute(r.status_code, r.text[:2000]))
        raise CloudFehler(f"{self.name} lehnt die Anfrage ab.")

    @staticmethod
    async def _tu(w: Werkzeug | None, werte: dict, fremd: bool):
        if not w:
            return "Dieses Werkzeug gibt es nicht."
        if w.wirkt and fremd:              # Fremde Texte dürfen nie eine Aktion auslösen
            return await w.gesperrt(werte)
        return await w.rufe(werte)


class Gpt(_Basis):
    name, dienst = "GPT", "openai"
    ADRESSE = "https://api.openai.com/v1/responses"
    schnell = False                    # Schnellmodus, nur nach dem Schalter in den Einstellungen

    @staticmethod
    async def _sammle(r: httpx.Response, melde: Fortschritt) -> dict:
        schreiber, begonnen, still = Schreiber(melde), False, False
        async for e in ereignisse(r):
            art = e.get("type")
            if art == "response.output_item.added" and (e.get("item") or {}).get("type") == "message":
                still = e["item"].get("phase") == "commentary"      # Selbstgespräch von GPT. Die Antwort kommt danach noch einmal richtig
                if begonnen:
                    melde("neu", "")        # GPT schickt manchmal zwei Nachrichten in einer Antwort, die letzte zählt
                begonnen = False
            if art == "response.output_item.done" and (e.get("item") or {}).get("type") == "web_search_call":
                a = e["item"].get("action") or {}
                for f in [a["query"]] if a.get("query") else a.get("queries") or []:
                    melde("suche", str(f))
                if a.get("url"):
                    melde("liest", str(a["url"]))
            elif art == "response.output_text.delta" and still:
                continue
            elif art == "response.output_text.delta":
                begonnen = True
                schreiber.dazu(str(e.get("delta", "")))
            elif art in ("response.completed", "response.incomplete"):
                return e.get("response") or {}
            elif art in ("response.failed", "error"):
                raise CloudFehler("GPT hat die Antwort abgebrochen.")
        raise CloudFehler("Die Verbindung zu GPT ist abgebrochen.")

    async def frage(self, nachrichten: list[dict], system: str, modell: str, limit: float, zweck: str,
                    werkzeuge: list[Werkzeug] = (), suchen: int = 0, max_aus: int = 1500, runden: int = 5, fortschritt: Fortschritt | None = None,
                    fremd: bool = False, muehe: str = "") -> Ergebnis:
        key = await self._key()
        eingabe, quellen, usd, rest, text = [dict(n) for n in nachrichten], {}, 0.0, suchen, ""
        tools = [{"type": "function", "name": w.name, "description": w.beschreibung, "strict": not w.schema,
                  "parameters": w.schema or {**w.parameter, "additionalProperties": False}} for w in werkzeuge]
        nach_name = {w.name: w for w in werkzeuge}
        for n in eingabe:
            if bild := n.pop("bild", None):
                n["content"] = [{"type": "input_text", "text": n["content"]}, {"type": "input_image", "image_url": f"data:image/jpeg;base64,{bild}", "detail": "high"}]
        for _ in range(runden):
            if fortschritt:
                fortschritt("runde", "")
            t = list(tools)
            aus = max_aus + 1500           # Nachdenken zählt als Ausgabe
            k = {"model": modell, "instructions": system, "input": eingabe, "max_output_tokens": aus, "store": False, "prompt_cache_key": "friday-" + modell,
                 "include": ["reasoning.encrypted_content"], "reasoning": {"effort": muehe or "low"}}
            if rest > 0:
                t.append({"type": "web_search", "user_location": {"type": "approximate", "country": "DE", "timezone": "Europe/Berlin"}})
                k["max_tool_calls"] = rest
            if t:
                k["tools"] = t
            if self.schnell:
                k["service_tier"] = "fast"
            if fortschritt:
                k["stream"] = True
            d, nr = await self._sende(self.ADRESSE, k, {"Authorization": f"Bearer {key}"}, modell, aus, max(0, rest), limit, zweck, ("reasoning", "include"),
                                       (lambda r: self._sammle(r, fortschritt)) if fortschritt else None, SCHNELL if self.schnell else 1)
            # Stuft OpenAI eine Anfrage zurück, kostet sie auch nur den normalen Preis
            faktor = SCHNELL if self.schnell and d.get("service_tier") != "default" else 1
            u, inhalt = d.get("usage") or {}, d.get("output") or []
            gesucht = sum(b.get("type") == "web_search_call" for b in inhalt)
            usd += self.kosten.buche(nr, modell, int(u.get("input_tokens") or 0), int(u.get("output_tokens") or 0), gesucht, faktor)
            rest -= gesucht
            fremd |= gesucht > 0
            neu = ""
            fertig = any(b.get("phase") == "final_answer" for b in inhalt)
            for b in inhalt:
                if fertig and b.get("phase") == "commentary":
                    continue
                if b.get("type") == "message" and any(c.get("text") for c in b.get("content") or []):
                    neu = ""
                for c in (b.get("content") or []) if b.get("type") == "message" else []:
                    if c.get("type") == "refusal":
                        raise CloudFehler("Dabei kann ich nicht helfen.")
                    neu += c.get("text", "")
                    for q in c.get("annotations") or []:
                        if q.get("type") == "url_citation" and str(q.get("url", "")).startswith("https://"):
                            quellen.setdefault(q["url"], q.get("title") or q["url"])
            text = neu.strip() or text
            rufe = [b for b in inhalt if b.get("type") == "function_call"]
            if not rufe:
                break
            eingabe += inhalt
            for b in rufe:
                w = nach_name.get(b.get("name"))
                try:
                    werte = json.loads(b.get("arguments") or "{}")
                except ValueError:
                    werte = {}
                aus_ = await self._tu(w, werte if isinstance(werte, dict) else {}, fremd)
                fremd |= bool(w and w.fremd)
                if not isinstance(aus_, str):
                    return Ergebnis(text, _liste(quellen), usd, aus_)
                eingabe.append({"type": "function_call_output", "call_id": b["call_id"], "output": aus_[:12_000]})
        if not text:
            raise CloudFehler("GPT hat keine Antwort geliefert.")
        return Ergebnis(text, _liste(quellen), usd)


class Gemini(_Basis):
    name, dienst = "Gemini", "google"
    ADRESSE = "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent"

    @staticmethod
    async def _sammle(r: httpx.Response, melde: Fortschritt) -> dict:
        d, k, gesucht, gelesen, schreiber = {}, {"content": {"role": "model", "parts": []}}, set(), set(), Schreiber(melde)
        async for e in ereignisse(r):
            d |= {x: e[x] for x in ("usageMetadata", "promptFeedback") if e.get(x)}
            for n in (e.get("candidates") or [])[:1]:
                for p in (n.get("content") or {}).get("parts") or []:
                    k["content"]["parts"].append(p)
                    if not p.get("thought"):
                        schreiber.dazu(p.get("text", ""))
                if n.get("finishReason"):
                    k["finishReason"] = n["finishReason"]
                if g := n.get("groundingMetadata"):
                    k["groundingMetadata"] = {**k.get("groundingMetadata", {}), **g}
                    for f in g.get("webSearchQueries") or []:
                        if f not in gesucht:
                            gesucht.add(f)
                            melde("suche", str(f))
                    for c in g.get("groundingChunks") or []:
                        t = (c.get("web") or {}).get("title")
                        if t and t not in gelesen and len(gelesen) < 8:
                            gelesen.add(t)
                            melde("liest", str(t))
        if not d and not k["content"]["parts"]:
            raise CloudFehler("Die Verbindung zu Gemini ist abgebrochen.")
        return {**d, "candidates": [k]}

    async def _los(self, inhalte, system, modell, max_aus, limit, zweck, tools, suchen, fortschritt=None, muehe=""):
        aus = max_aus + 2000               # Nachdenken zählt als Ausgabe
        k = {"systemInstruction": {"parts": [{"text": system}]}, "contents": inhalte,
             "generationConfig": {"maxOutputTokens": aus, "thinkingConfig": {"thinkingLevel": (muehe or "low").upper()}}}
        if tools:
            k["tools"] = tools
        url = self.ADRESSE.format(modell)
        d, nr = await self._sende(url.replace(":generateContent", ":streamGenerateContent?alt=sse") if fortschritt else url, k, {"x-goog-api-key": await self._key()}, modell, aus, suchen, limit, zweck,
                                  ("generationConfig.thinkingConfig",), (lambda r: self._sammle(r, fortschritt)) if fortschritt else None)
        u, kandidat = d.get("usageMetadata") or {}, (d.get("candidates") or [{}])[0]
        g = kandidat.get("groundingMetadata") or {}
        gesucht = len(g.get("webSearchQueries") or [])
        ein = int(u.get("promptTokenCount") or 0) + int(u.get("toolUsePromptTokenCount") or 0)
        usd = self.kosten.buche(nr, modell, ein, int(u.get("candidatesTokenCount") or 0) + int(u.get("thoughtsTokenCount") or 0), gesucht)
        if (d.get("promptFeedback") or {}).get("blockReason") or kandidat.get("finishReason") in ("SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST"):
            raise CloudFehler("Dabei kann ich nicht helfen.")
        q = {w["uri"]: w.get("title") or w["uri"] for c in g.get("groundingChunks") or [] if (w := c.get("web") or {}).get("uri", "").startswith("https://")}
        inhalt = kandidat.get("content") or {"role": "model", "parts": []}
        text = "".join(p.get("text", "") for p in inhalt.get("parts") or [] if not p.get("thought")).strip()
        return inhalt, text, q, usd, gesucht

    async def frage(self, nachrichten: list[dict], system: str, modell: str, limit: float, zweck: str,
                    werkzeuge: list[Werkzeug] = (), suchen: int = 0, max_aus: int = 1500, runden: int = 5, fortschritt: Fortschritt | None = None,
                    fremd: bool = False, muehe: str = "") -> Ergebnis:
        inhalte = [{"role": "model" if n["role"] == "assistant" else "user", "parts": [*([{"inlineData": {"mimeType": "image/jpeg", "data": n["bild"]}}] if n.get("bild") else []), {"text": n["content"]}]} for n in nachrichten]
        if not werkzeuge:
            _, text, q, usd, _ = await self._los(inhalte, system, modell, max_aus, limit, zweck, [{"google_search": {}}] if suchen else [], suchen, fortschritt, muehe)
            if not text:
                raise CloudFehler("Gemini hat keine Antwort geliefert.")
            return Ergebnis(text, _liste(q), usd)

        quellen, usd, rest, text = {}, 0.0, suchen, ""

        # Google-Suche und eigene Werkzeuge lassen sich nicht bei jedem Modell mischen: die Suche läuft als eigene Anfrage
        async def websuche(frage: str) -> str:
            nonlocal usd, rest
            if rest <= 0:
                return "Das Suchlimit für diese Antwort ist erreicht."
            rest -= 1
            if fortschritt:
                fortschritt("suche", frage)
            _, t, q, preis, _ = await self._los([{"role": "user", "parts": [{"text": frage}]}], "Beantworte die Frage knapp auf Deutsch mit Fakten aus der Suche.",
                                                modell, 900, limit, zweck, [{"google_search": {}}], 3)
            usd += preis
            quellen.update(q)
            return t or "Nichts gefunden."
        alle = [*werkzeuge, *([Werkzeug("websuche", "Sucht aktuelle Fakten im Web.", {"frage": "Die Suchfrage"}, websuche, fremd=True)] if suchen else [])]
        nach_name = {w.name: w for w in alle}
        tools = [{"functionDeclarations": [{"name": w.name, "description": w.beschreibung, "parametersJsonSchema": w.parameter} for w in alle]}]
        for _ in range(runden):
            if fortschritt:
                fortschritt("runde", "")
            inhalt, neu, _, preis, _ = await self._los(inhalte, system, modell, max_aus, limit, zweck, tools, 0, fortschritt, muehe)
            usd += preis
            text = neu or text
            rufe = [p["functionCall"] for p in inhalt.get("parts") or [] if p.get("functionCall")]
            if not rufe:
                break
            inhalte.append(inhalt)         # unverändert zurück, darin stecken die Signaturen des Modells
            antworten = []
            for r in rufe:
                w = nach_name.get(r.get("name"))
                aus = await self._tu(w, r.get("args") or {}, fremd)
                fremd |= bool(w and w.fremd)
                if not isinstance(aus, str):
                    return Ergebnis(text, _liste(quellen), usd, aus)
                antworten.append({"functionResponse": {**({"id": r["id"]} if r.get("id") else {}), "name": r.get("name"), "response": {"ergebnis": aus[:12_000]}}})
            inhalte.append({"role": "user", "parts": antworten})
        if not text:
            raise CloudFehler("Gemini hat keine Antwort geliefert.")
        return Ergebnis(text, _liste(quellen), usd)
