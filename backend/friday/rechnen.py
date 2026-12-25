"""Genau rechnen, ohne KI und ohne eval: ein kleiner Auswerter für erlaubte Rechenarten, dazu gesprochene deutsche Aufgaben."""
from __future__ import annotations

import ast
import math
import re
from datetime import date, timedelta
from fractions import Fraction
from functools import lru_cache

from .sprache_de import TAGE, ZAHLWORT

BITS = 10_000       # größere Zahlen lehnt der Auswerter ab, bevor er sie ausrechnet


class RechenFehler(ValueError):
    """Text ist für den Benutzer gedacht."""


ZU_GROSS = "Das Ergebnis ist zu groß."


def _bits(x) -> int:
    return max(x.numerator.bit_length(), x.denominator.bit_length()) if isinstance(x, Fraction) else 64


def _zahl(x) -> Fraction | float:
    if isinstance(x, float):
        if not math.isfinite(x):
            raise RechenFehler(ZU_GROSS)
        return x
    if not isinstance(x, Fraction):
        raise RechenFehler("Hier fehlt eine Zahl.")
    if _bits(x) > BITS:
        raise RechenFehler(ZU_GROSS)
    return x


def _hoch(a, b):
    if isinstance(a, Fraction) and isinstance(b, Fraction) and b.denominator == 1:
        if abs(b) * _bits(a) > BITS:
            raise RechenFehler(ZU_GROSS)
        return a ** int(b)
    if a < 0:
        raise RechenFehler("Das hat keine reelle Lösung.")
    return float(a) ** float(b)


def _wurzel(x):
    if x < 0:
        raise RechenFehler("Aus einer negativen Zahl gibt es keine reelle Wurzel.")
    if isinstance(x, Fraction):
        z, n = math.isqrt(x.numerator), math.isqrt(x.denominator)
        if z * z == x.numerator and n * n == x.denominator:
            return Fraction(z, n)
    return math.sqrt(x)


def _tag(x) -> date:
    if isinstance(x, date):
        return x
    try:
        return date.fromisoformat(x)
    except (TypeError, ValueError) as f:
        raise RechenFehler("Ein Datum bitte so schreiben: '2026-12-25'.") from f


def _ganz(x) -> int:
    x = _zahl(x)
    if x != int(x):
        raise RechenFehler("Hier muss eine ganze Zahl stehen.")
    return int(x)


def _runde(x, n=Fraction(0)):
    n = _ganz(n)
    if abs(n) > 50:
        raise RechenFehler("So viele Stellen gehen nicht.")
    x = Fraction(_zahl(x)) * Fraction(10) ** n         # kaufmännisch: 2,5 wird 3
    return (Fraction(math.floor(abs(x) + Fraction(1, 2))) * (1 if x >= 0 else -1)) / Fraction(10) ** n


FUNKTIONEN = {
    "wurzel": lambda x: _wurzel(_zahl(x)), "runde": _runde, "abs": lambda x: abs(_zahl(x)),
    "min": lambda *x: min(map(_zahl, x)), "max": lambda *x: max(map(_zahl, x)), "summe": lambda *x: sum(map(_zahl, x), Fraction(0)),
    "log": lambda x: math.log10(_zahl(x)), "ln": lambda x: math.log(_zahl(x)),
    "sin": lambda x: math.sin(math.radians(_zahl(x))), "cos": lambda x: math.cos(math.radians(_zahl(x))), "tan": lambda x: math.tan(math.radians(_zahl(x))),
    "heute": date.today, "tage": lambda a, b: Fraction((_tag(b) - _tag(a)).days), "datum": lambda a, n: _tag(a) + timedelta(days=_ganz(n)),
    "wochentag": lambda a: TAGE[_tag(a).weekday()].capitalize(),
}
FUNKTIONEN |= {"sqrt": FUNKTIONEN["wurzel"], "round": _runde, "sum": FUNKTIONEN["summe"]}


def _knoten(k):
    match k:
        case ast.Constant(value=bool()):
            raise RechenFehler("Das kann ich nicht ausrechnen.")
        case ast.Constant(value=int() as w):
            return _zahl(Fraction(w))
        case ast.Constant(value=float() as w):
            return Fraction(repr(_zahl(w)))              # 0.1 bleibt genau ein Zehntel
        case ast.Constant(value=str() as w):
            return w
        case ast.Name(id="pi"):
            return math.pi
        case ast.UnaryOp(op=ast.USub(), operand=x):
            return -_zahl(_knoten(x))
        case ast.UnaryOp(op=ast.UAdd(), operand=x):
            return _zahl(_knoten(x))
        case ast.BinOp(left=l, op=op, right=r):
            a, b = _zahl(_knoten(l)), _zahl(_knoten(r))
            tun = {ast.Add: lambda: a + b, ast.Sub: lambda: a - b, ast.Mult: lambda: a * b, ast.Div: lambda: a / b,
                   ast.FloorDiv: lambda: Fraction(a // b), ast.Mod: lambda: a % b, ast.Pow: lambda: _hoch(a, b)}.get(type(op))
            if tun:
                return _zahl(tun())
        case ast.Call(func=ast.Name(id=name), args=args, keywords=[]) if name in FUNKTIONEN:
            aus = FUNKTIONEN[name](*[_knoten(x) for x in args])
            return aus if isinstance(aus, (str, date)) else _zahl(aus)
    raise RechenFehler("Das kann ich nicht ausrechnen.")


def rechne(ausdruck: str):
    """Wertet einen Ausdruck aus. Nur Zahlen, Grundrechenarten und die Funktionen oben."""
    if len(ausdruck) > 500:
        raise RechenFehler("Der Ausdruck ist zu lang.")
    try:
        return _knoten(ast.parse(ausdruck.strip().replace("^", "**").replace("×", "*").replace("÷", "/").replace("−", "-"), mode="eval").body)
    except ZeroDivisionError as f:
        raise RechenFehler("Durch null kann man nicht teilen.") from f
    except OverflowError as f:
        raise RechenFehler(ZU_GROSS) from f
    except RechenFehler:
        raise
    except (SyntaxError, ValueError, TypeError, RecursionError, MemoryError) as f:
        raise RechenFehler("Das kann ich nicht ausrechnen.") from f


def schoen(x, stellen: int = 4) -> tuple[str, bool]:
    """Deutsche Schreibweise und ob gerundet wurde."""
    if isinstance(x, str):
        return x, False
    if isinstance(x, date):
        return f"{x:%d.%m.%Y}", False
    genau = Fraction(x)
    if abs(genau) >= 10 ** 15 or genau and abs(genau) < Fraction(1, 10_000):
        try:
            m, e = f"{float(genau):.4e}".split("e")
        except OverflowError:                           # zu groß für eine Kommazahl: Länge zählen
            n = len(str(abs(int(genau)))) - 1
            m, e = f"{float(genau / Fraction(10) ** n):.4f}", str(n)
        return f"{m.rstrip('0').rstrip('.').replace('.', ',')} mal 10 hoch {int(e)}", True
    r = _runde(genau, Fraction(stellen))
    ganz, _, rest = f"{abs(r.numerator * 10 ** stellen // r.denominator):0{stellen + 1}d}"[:-stellen], "", f"{abs(r.numerator * 10 ** stellen // r.denominator):0{stellen + 1}d}"[-stellen:].rstrip("0")
    ganz = f"{int(ganz):,}".replace(",", ".") if len(ganz) > 4 else ganz
    # Kommazahlen aus Wurzel und Winkel sind nie ganz genau, bei glattem Ergebnis stört das nicht
    return ("-" if r < 0 else "") + ganz + (f",{rest}" if rest else ""), abs(r - genau) > Fraction(1, 10 ** 9)


def rechne_text(ausdruck: str) -> str:
    """Für die KI: Ergebnis oder verständlicher Fehler."""
    try:
        x = rechne(ausdruck)
    except RechenFehler as f:
        return str(f)
    if isinstance(x, Fraction) and x.denominator == 1 and abs(x) < 10 ** 40:
        return str(int(x))
    t, rund = schoen(x, 6)
    return ("rund " if rund else "") + t


# --- Gesprochene Aufgaben -------------------------------------------------
@lru_cache(1)
def _worte() -> tuple[re.Pattern, dict[str, int]]:
    from num2words import num2words

    w = {num2words(n, lang="de"): n for n in range(100, 1001)} | {k: v for k, v in ZAHLWORT.items() if not k.startswith("ein") or k == "eins" or len(k) > 5} | {"hundert": 100, "tausend": 1000}
    return re.compile(r"\b(" + "|".join(sorted(w, key=len, reverse=True)) + r")\b"), w


_KOPF = re.compile(r"^(?:(?P<frage>(?:was|wie ?viel) (?:ist|sind|macht|ergibt|gibt|wären?))|(?P<rechne>(?:be)?rechne)(?: mir)?(?: (?:mal|aus))?:?)\s+", re.I)
_Z = r"(\(?-?\d+(?:\.\d+)?\)?)"


def aufgabe(text: str) -> tuple[str, str] | None:
    """„Was sind 15 Prozent von 80 Euro“ → („(15/100)*80“, „ Euro“). None, wenn es keine reine Rechenaufgabe ist."""
    if not (k := _KOPF.match(text)):
        return None
    t = re.sub(r"\s+(?:aus|ergibt|ist)$", "", text[k.end():].lower().strip(" ?.!="))
    t = re.sub(r"\b(\d+) ?(?:€|euro) (\d\d)\b(?! ?(?:€|euro|prozent|%))", r"\1,\2 euro", t)        # drei Euro fünfzig
    t, euro = re.subn(r"\s*(?:€|\beuros?\b)", "", t)
    muster, w = _worte()
    t = muster.sub(lambda m: str(w[m[1]]), t)
    t = re.sub(r"\b\d{1,3}(?:\.\d{3})+\b", lambda m: m[0].replace(".", ""), t)
    t = re.sub(r"(?<=\d),(?=\d)", ".", t)
    if k["frage"] and re.search(r"\d[/-]\d", t):
        return None                                     # 24/7, 9/11 und 3-2-1 sind keine Rechnungen
    for a, b in [(r"\bprozent\b", "%"), (r"\b(?:geteilt durch|dividiert durch|durch)\b|÷|(?<=\d)\s*:\s*(?=\d)", "/"), (r"\b(?:mal|multipliziert mit)\b|×|(?<=\d)\s*x\s*(?=\d)", "*"),
                 (r"\bplus\b", "+"), (r"\b(?:minus|weniger)\b|−", "-"), (r"\bzum quadrat\b", "**2"), (r"\bhoch\b|\^", "**"),
                 (rf"\b(?:die )?(?:quadrat)?wurzel (?:aus|von) {_Z}", r"wurzel(\1)"),
                 (rf"{_Z}\s*% (?:von|aus)\s+", r"(\1/100)*"), (rf"^(.+?)\s*([+-])\s*{_Z}\s*%$", r"(\1)*(1\g<2>\3/100)")]:
        t = re.sub(a, b, t)
    if not re.fullmatch(r"(?:wurzel\(|[\d.\s+*/()-])+", t) or re.search(r"\d\s+\d", t) or not re.search(r"wurzel|\d\)?\s*(?:[*/+-])", t):
        return None
    t = " ".join(t.split())
    return t, " Euro" if euro else ""
