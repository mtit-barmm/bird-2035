#!/usr/bin/env python3
"""
KPI rows and cards for the written report, drawn from the registry.

    python3 scripts/report/kpi_rows.py          # refresh the figures in place
    python3 scripts/report/kpi_rows.py --check  # exit 1 if a page is out of step

Source: public/data/bird-kpi-registry.json (built from the Master KPI Registry
workbook by scripts/kpi-registry/build.py). In the report pages, each registry
KPI is a <tr data-kpi="BIRD-001"> and each card a <div class="kx-card"
data-card="BIRD-001">. This script rewrites the first six cells of those rows and
the whole card; the remaining cells (policy anchor, data source) are kept.
KPIs the registry holds no figures for are left alone.

The eight key indicators of the Executive Dashboard are whole blocks between
<!-- key-indicators:cards --> (or :rows, inside a <tbody>) and <!-- /key-indicators -->.
Their explanations and readings come from docs/data/bird-kpi-notes.json, through
the registry file, so every page words them the same way.
"""
from __future__ import annotations
import json, re, sys
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PAGES = [ROOT / "public/report" / f for f in ("executive-summary.html", "Chapter4.html", "Chapter5.html", "integrated-report.html", "integrated.html")]
DATA = json.loads((ROOT / "public/data/bird-kpi-registry.json").read_text(encoding="utf-8"))
KPIS = {k["id"]: k for k in DATA["kpis"]}
SITES = {s["id"]: s["name"] for s in DATA["sites"]}

# Report wording. Figures never go here, except readings the registry does not carry.
NAMES = {
    "BIRD-001": "BARMM GRDP (five provinces, constant 2018 prices)",
    "BIRD-002": "Annual investment approvals",
    "BIRD-003": "Total export value",
    "BIRD-005": "Green revenue: carbon credits and PES",
    "BIRD-006": "Poverty incidence among families",
    "BIRD-009": "Adult financial inclusion rate",
    "BIRD-013": "JMC No. 2026–01 implementation",
    "BIRD-018": "Functional literacy rate (ages 10–64)",
    "BIRD-026": "Household electrification (EC areas)",
}
SHORT = {"BIRD-001": "BARMM GRDP", "BIRD-002": "Investment approvals", "BIRD-026": "Household electrification", "BIRD-005": "Green-economy revenue",
         "BIRD-006": "Poverty incidence (families)", "BIRD-007": "Jobs in investment-approved firms"}
BASE_NOTE = {"BIRD-002": "₱5.1B Jan–Apr 2026", "BIRD-006": "26.0% in 2023"}
TARGET_NOTE = {"BIRD-026": "100% by 2040"}
# Targets that are floors ("or more") or ceilings in the report.
FLOOR = {f"BIRD-{n:03d}" for n in (1, 2, 3, 4, 7, 8, 9, 11, 18, 19, 20, 22, 23, 28, 30, 31, 32, 33, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44)}
CEILING = {"BIRD-006": "≤", "BIRD-010": "<", "BIRD-015": "≤"}
SPELL = (("Realized", "Realised"), ("realization", "realisation"), ("mobilization", "mobilisation"), ("Mobilize", "Mobilise"),
         ("Synchronize", "Synchronise"))


def british(s: str) -> str:
    for a, b in SPELL:
        s = s.replace(a, b)
    return s


def name(k: dict, short: bool = False) -> str:
    if short and k["id"] in SHORT:
        return SHORT[k["id"]]
    n = NAMES.get(k["id"]) or re.sub(r"\s*\((?:[^()]*↓|no\.|%|₱[^()]*|/10|M|₱M/job|days)\)$", "", k["name"])
    return british(n)


def num(v: float, unit: str) -> str:
    """Planning values come from rounded progress shares; show them at the precision they support."""
    if unit == "count":
        if v >= 1000:
            v = round(v, -2)
        return f"{v:,.0f}"
    if unit.startswith("₱B (2018"):
        return f"{v:,.0f}"
    r = round(v, 1)
    if abs(r - round(r)) < 0.05 or abs(v - round(v)) < 0.03:
        return f"{round(v):,}"
    return f"{r:,.1f}"


def fmt(k: dict, v: float) -> str:
    u, n = k["unit"], num(v, k["unit"])
    if u.startswith("₱B"):
        return f"₱{n}B"
    if u.startswith("₱M"):
        return f"₱{n}M"
    return {"%": f"{n}%", "count": n, "percentage points": f"{n} pp", "score /10": f"{n}/10",
            "days": f"{n} days", "million arrivals": f"{n}M"}.get(u, n)


def milestone(k: dict, year: str) -> str:
    return CEILING.get(k["id"], "") + fmt(k, k["years"][year])


def target(k: dict) -> str:
    if k["id"] == "BIRD-006":
        return "<8%"
    if k["id"] in CEILING:
        return ("≤" if k["id"] == "BIRD-010" else CEILING[k["id"]]) + fmt(k, k["target"])
    return fmt(k, k["target"]) + ("+" if k["id"] in FLOOR else "")


def baseline(k: dict) -> tuple[str, str]:
    t = k["baselineText"]
    m = re.match(r"(.*?)\s*\((\d{4})\)$", t)
    v, year = m.group(1), m.group(2)
    v = v.replace("Below ", "<").replace("About ", "~").replace("Up to ", "≤")
    if k["id"] == "BIRD-002":
        v = "₱5.0B"
    return v, year + (" · provisional" if k["provisional"] else "")


def shares(k: dict) -> tuple[int, int]:
    b, t = k["baseline"], k["target"]
    f = lambda y: round(100 * (k["years"][y] - b) / (t - b))
    return f("2028"), f("2030")


def bar(p28: int, p30: int) -> str:
    return (f'<span class="kx-bar" role="img" aria-label="{p28}% of the change by 2028, {p30}% by 2030, all of it by 2035">'
            f'<i style="width:{p28}%"></i><i style="width:{p30 - p28}%"></i><i style="width:{100 - p30}%"></i></span>'
            f'<small>{p28}% · {p30}%</small>')


def tip(k: dict) -> str:
    lines = [name(k), f'{k["id"]} · {k["cluster"]} · {k["perspective"]}',
             f'Objective: {k["objective"]} {british(k["objectiveName"])}', "Leverage points: " + ", ".join(k["lp"])]
    if k["years"]:
        b, y = baseline(k)
        lines += [f"Baseline: {b} ({y.replace(' · ', ', ')})",
                  "Draft planning path: " + ", ".join(f"{milestone(k, y)} ({y})" for y in ("2028", "2030", "2031")) + f", {target(k)} (2035)"]
    else:
        lines += ["Baseline and target: to be established"]
    kind = "Mapped sites" if k["locationType"].startswith("Candidate") else "Monitoring points"
    lines.append(f"{kind}: " + ", ".join(SITES[s] for s in k["sites"]))
    return "|".join(lines)


def label(k: dict, text: str | None = None) -> str:
    return f'<span class="kx-k" data-tip="{escape(tip(k))}" tabindex="0">{escape(text or name(k))}</span>'


def code(k: dict) -> str:
    s = f'{k["id"]} · {k["objective"]} · {" ".join(k["lp"])}'
    if k["locationType"].startswith("Candidate"):
        s += f' · {SITES[k["primary"]]}'
    return f'<small class="kx-code">{escape(s)}</small>'


def cells(k: dict) -> str:
    b, by = baseline(k)
    note, tn = BASE_NOTE.get(k["id"]), TARGET_NOTE.get(k["id"])
    return (f'<td>{label(k)}{code(k)}</td>'
            f'<td class="kx-n">{escape(b)}<small>{by}{"<br/>" + note if note else ""}</small></td>'
            f'<td class="kx-p">{bar(*shares(k))}</td>'
            f'<td class="kx-n">{escape(milestone(k, "2028"))}</td><td class="kx-n">{escape(milestone(k, "2030"))}</td>'
            f'<td class="kx-n kx-t">{escape(target(k))}{f"<small>{tn}</small>" if tn else ""}</td>')


def row(kid: str, tail: str = "") -> str:
    return f'<tr data-kpi="{kid}">{cells(KPIS[kid])}{tail}</tr>'


def card(kid: str, note: str = "") -> str:
    k = KPIS[kid]
    b, by = baseline(k)
    ys = [int(k["baselineYear"])] if int(k["baselineYear"]) < 2025 else []
    pts = [(ys[0], k["baseline"])] if ys else []
    pts += [(int(y), v) for y, v in k["years"].items()]
    pts = [p for i, p in enumerate(pts) if i == 0 or p[0] > pts[i - 1][0]]
    x0, x1 = pts[0][0], 2035
    vals = [v for _, v in pts]
    lo, hi = min(vals), max(vals)
    X = lambda y: 8 + (y - x0) / (x1 - x0) * 184
    Y = lambda v: 50 - (v - lo) / (hi - lo) * 32
    line = " ".join(f"{X(y):.1f},{Y(v):.1f}" for y, v in pts)
    down = k["falls"]
    marks = ""
    for y in (2028, 2030):
        v = k["years"][str(y)]
        cx, cy = X(y), Y(v)
        ty = cy - 7 if not down else cy + 13
        anchor = "end" if not down else "start"
        tx = cx - 3 if down else cx + (3 if y == 2028 else 5)
        marks += (f'<circle class="kx-dot" cx="{cx:.1f}" cy="{cy:.1f}" r="3.2"/>'
                  f'<text x="{tx:.1f}" y="{ty:.1f}" text-anchor="{anchor if y == 2028 else "middle"}">{escape(milestone(k, str(y)))}</text>'
                  f'<text class="kx-yr" x="{cx:.1f}" y="66" text-anchor="middle">{y}</text>')
    hits = "".join(
        f'<rect data-tip="{escape(name(k, True))}|{y}: {escape((b + " baseline") if i == 0 else (target(k) + " target" if y == 2035 else fmt(k, v) + " draft planning value"))}" '
        f'x="{X(y) - 92 / (x1 - x0):.1f}" y="8" width="{184 / (x1 - x0):.1f}" height="48"/>' for i, (y, v) in enumerate(pts))
    svg = (f'<svg aria-label="{escape(name(k, True))}: {escape(b)} in {pts[0][0]}, {escape(milestone(k, "2028"))} in 2028, {escape(milestone(k, "2030"))} in 2030, {escape(target(k))} in 2035" '
           f'role="img" viewBox="0 8 200 60"><line class="kx-ax" x1="8" x2="192" y1="55" y2="55"/><polyline points="{line}"/>'
           f'<circle class="kx-dot{" kx-open" if k["provisional"] else ""}" cx="{X(x0):.1f}" cy="{Y(pts[0][1]):.1f}" r="3.2"/>'
           f'<circle class="kx-dot kx-end" cx="{X(2035):.1f}" cy="{Y(pts[-1][1]):.1f}" r="4"/>{marks}'
           f'<text class="kx-yr" x="8" y="66" text-anchor="start">{x0}</text><text class="kx-yr" x="192" y="66" text-anchor="end">2035</text>'
           f'<g class="kx-hit">{hits}</g></svg>')
    return (f'<div class="kx-card" data-card="{kid}"><div class="kx-top">{label(k, name(k, True))}<span class="kx-lp">{" ".join(k["lp"])}</span></div>'
            f'<div class="kx-fig"><b>{escape(target(k))}</b><small>from {escape(b)} in {pts[0][0]}</small></div>{svg}'
            f'<p><span data-note="">{note}</span></p></div>')


def key_name(k: dict, item: dict) -> str:
    return name(k, True) if k["years"] else british(item["name"])


def key_reading(item: dict) -> tuple[str, str]:
    if "reading" not in item:
        return "Not yet measured", ""
    return item["reading"].replace("Below ", "<"), british(". ".join(x for x in (item["when"], item.get("proxy")) if x))


def key_cards() -> str:
    out = []
    for item in DATA["keyIndicators"]["items"]:
        k = KPIS[item["id"]]
        b, small = key_reading(item)
        goal = target(k) if k["years"] else "to be established"
        none = "" if "reading" in item else ' class="kx-none"'
        out.append(f'<div class="kx-key"><h4>{label(k, key_name(k, item))}</h4><p>{escape(british(k["plain"]))}</p>'
                   f'<div class="kx-now"><b{none}>{escape(b)}</b><small>{escape(small)}</small></div>'
                   f'<div class="kx-goal">2035 target: <strong>{escape(goal)}</strong></div></div>')
    return '<div class="kx-keys">' + "".join(out) + "</div>"


def key_rows() -> str:
    out = []
    for item in DATA["keyIndicators"]["items"]:
        k = KPIS[item["id"]]
        b, small = key_reading(item)
        if k["years"]:
            goal = (f'<td class="kx-n">{escape(milestone(k, "2028"))}</td><td class="kx-n">{escape(milestone(k, "2030"))}</td>'
                    f'<td class="kx-n kx-t">{escape(target(k))}</td>')
        else:
            goal = '<td class="kx-m" colspan="3">Baseline and target to be established</td>'
        out.append(f'<tr data-key="{k["id"]}"><td>{label(k, key_name(k, item))}{code(k)}</td><td>{escape(british(k["plain"]))}</td>'
                   f'<td class="kx-n">{escape(b)}<small>{escape(small)}</small></td>{goal}</tr>')
    return "\n".join(out)


KEY_BLOCKS = {"cards": key_cards, "rows": key_rows}


def refresh(html: str) -> str:
    html = re.sub(r"(<!-- key-indicators:(cards|rows) -->).*?(<!-- /key-indicators -->)",
                  lambda m: m.group(1) + KEY_BLOCKS[m.group(2)]() + m.group(3), html, flags=re.S)

    def r(m):
        k = KPIS[m.group(1)]
        if not k["years"]:
            return m.group(0)
        tail = re.findall(r"<td\b.*?</td>", m.group(2), re.S)[6:]
        return row(m.group(1), "".join(tail))
    html = re.sub(r'<tr data-kpi="(BIRD-\d{3})">(.*?)</tr>', r, html, flags=re.S)
    return re.sub(r'<div class="kx-card" data-card="(BIRD-\d{3})">.*?<span data-note="">(.*?)</span></p></div>',
                  lambda m: card(m.group(1), m.group(2)), html, flags=re.S)


def main() -> int:
    stale = []
    for p in PAGES:
        old = p.read_text(encoding="utf-8")
        new = refresh(old)
        if new != old:
            stale.append(p.name)
            if "--check" not in sys.argv:
                p.write_text(new, encoding="utf-8")
    print(("out of step: " if "--check" in sys.argv else "refreshed: ") + ", ".join(stale) if stale else "KPI rows match the registry")
    return 1 if stale and "--check" in sys.argv else 0


if __name__ == "__main__":
    sys.exit(main())
