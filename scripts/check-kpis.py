#!/usr/bin/env python3
"""Reconcile the platform's KPI catalogue with the report's calibrated tables.

check-figures.py blocks values that are known to be wrong. This script works the
other way round: it reads the canonical tables and fails when the platform says
something different, so a new drift is caught even if nobody has listed it yet.

  src/data/bird/kpis.ts  ALL_BSC_KPIS (by bscCode)  <->  Chapter 5, Tables 5-2 to 5-5

For each baseline, 2030 and 2035 value, the platform's leading number must appear in
the matching report cell. A baseline may be a later reading than the report's draft
baseline only if the report cell quotes it too (e.g. "₱5.0B (2025); ₱5.1B ...").

Usage: python3 scripts/check-kpis.py        (exit 1 on any mismatch)
"""
from __future__ import annotations
import re, sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KPIS = ROOT / "src" / "data" / "bird" / "kpis.ts"

class Tables(HTMLParser):
    """Collect every <table> as (caption, [[cell text, ...], ...])."""

    def __init__(self) -> None:
        super().__init__()
        self.tables: list[tuple[str, list[list[str]]]] = []
        self._cap: list[str] | None = None
        self._rows: list[list[str]] | None = None
        self._cell: list[str] | None = None

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self._rows, self._capt = [], ""
        elif tag == "caption" and self._rows is not None:
            self._cap = []
        elif tag == "tr" and self._rows is not None:
            self._rows.append([])
        elif tag == "td" and self._rows is not None:
            self._cell = []

    def handle_endtag(self, tag):
        if tag == "caption" and self._cap is not None:
            self._capt = " ".join("".join(self._cap).split())
            self._cap = None
        elif tag == "td" and self._cell is not None and self._rows:
            self._rows[-1].append(" ".join("".join(self._cell).split()))
            self._cell = None
        elif tag == "table" and self._rows is not None:
            self.tables.append((self._capt, [r for r in self._rows if r]))
            self._rows = None

    def handle_data(self, data):
        if self._cap is not None:
            self._cap.append(data)
        if self._cell is not None:
            self._cell.append(data)


def tables(name: str, prefixes: tuple[str, ...]) -> list[list[str]]:
    p = Tables()
    p.feed((ROOT / "public" / "report" / name).read_text(encoding="utf-8"))
    return [r for cap, rows in p.tables if cap.startswith(prefixes) for r in rows]


def numbers(s: str) -> list[str]:
    """Numbers in a cell, ignoring years and the parenthesised dates after a value."""
    s = re.sub(r"\((?:[^()]*\b(?:19|20)\d\d\b[^()]*)\)", " ", s)
    s = re.sub(r"\b20[2-4]\d\b", " ", s)
    if re.search(r"none recorded|unstarted", s, re.I):
        s += " 0"
    return [n.replace(",", "") for n in re.findall(r"\d[\d,]*(?:\.\d+)?", s)]


def kpi_objects(section: str) -> list[dict[str, str]]:
    src = KPIS.read_text(encoding="utf-8")
    start = src.index(f"export const {section}")
    body = src[start: src.index("];", start)]
    out = []
    for block in re.split(r"\n  \{", body)[1:]:
        o = {}
        for key in ("label", "current", "target2030", "target", "bscCode"):
            m = re.search(rf"\b{key}:\s*'((?:[^'\\]|\\.)*)'", block)
            if m:
                o[key] = m.group(1)
        out.append(o)
    return out


def agrees(platform: str, report: str) -> bool:
    p, r = numbers(platform), numbers(report)
    if not p or not r:  # "Proposed; confirm..." on either side: nothing to compare
        return True
    return p[0] in r


def main() -> int:
    problems: list[str] = []
    bsc = kpi_objects("ALL_BSC_KPIS")

    # 1. Scorecard objectives against Chapter 5 (columns: objective, measure, baseline, 2030, 2035, ...)
    ch5 = {}
    for row in tables("Chapter5.html", ("Table 5-2", "Table 5-3", "Table 5-4", "Table 5-5")):
        m = re.match(r"([FSPL]\d)\b", row[0])
        if m and len(row) >= 5:
            ch5[m.group(1)] = row
    for o in bsc:
        code = o.get("bscCode", "").split(" ")[0]
        row = ch5.get(code)
        if not row:
            problems.append(f"{o.get('label')}: bscCode {code!r} has no row in Chapter 5 Tables 5-2 to 5-5")
            continue
        for key, cell in (("current", row[2]), ("target2030", row[3]), ("target", row[4])):
            if not agrees(o.get(key, ""), cell):
                problems.append(f"{code} {o['label']}: {key} = {o.get(key)!r}, Chapter 5 says {cell!r}")

    for p in problems:
        print(p)
    checked = len(bsc)
    print(f"{len(problems)} KPI mismatch(es)" if problems else f"KPIs consistent with Chapter 5 ({checked} checked)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
