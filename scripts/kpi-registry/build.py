#!/usr/bin/env python3
"""Generate the KPI data every dashboard reads from the Master KPI Registry workbook.

    python3 scripts/kpi-registry/build.py          # write the generated files
    python3 scripts/kpi-registry/build.py --check  # exit 1 if any of them is stale

Sources (edit these, never the outputs):
    docs/data/BIRD-Master-KPI-Registry-Integrated.xlsx   (save it in Excel first, so formulas hold values)
    docs/data/bird-kpi-notes.json                        (plain explanations, the key-indicator text, published PSA readings and province readings)

Outputs:
    public/data/bird-kpi-registry.json                                   web dashboards
    src/features/management-flight-simulator/model/kpiRegistry.ts        flight simulator
    scripts/report/dashboards.html                                       dashboard sheets for the integrated report

After a change, also run scripts/report/kpi_rows.py and scripts/kb/build.py.
Requires: openpyxl.
"""
from __future__ import annotations
import html, json, re, sys
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "docs" / "data" / "BIRD-Master-KPI-Registry-Integrated.xlsx"
NOTES = ROOT / "docs" / "data" / "bird-kpi-notes.json"
YEARS = range(2025, 2036)
VIEWS = [
    ("executive", "Executive", "Executive Dashboard"),
    ("beie", "BEIE", "BEIE Dashboard"),
    ("economics", "Investment Economics", "Investment Economics Dashboard"),
]
DIAGNOSTIC = "Executive diagnostic"


def sheet(wb, name: str) -> list[dict]:
    rows = wb[name].iter_rows(values_only=True)
    head = next(rows)
    return [dict(zip(head, r)) for r in rows if r[0]]


def num(v):
    if v in (None, ""):
        return None
    v = round(float(v), 4)
    return int(v) if v == int(v) else v


def fmt(v, unit: str, exact: bool = False) -> str:
    """Same rules as fmt() in public/assets/bird-dashboards.js. exact keeps a baseline as recorded (₱266.59B)."""
    if v == 0 and unit.startswith("₱"):
        return "₱0"
    if exact and unit != "count":
        s = f"{v:,}"
    elif unit == "count" or abs(v) >= 1000:
        s = f"{v:,.0f}"
    elif abs(v) < 10 and unit != "%":
        s = f"{v:.2f}".rstrip("0").rstrip(".")
    else:
        s = f"{v:.1f}".rstrip("0").rstrip(".")
    if unit.startswith("₱B"):
        return f"₱{s}B"
    if unit.startswith("₱M"):
        return f"₱{s}M"
    return s + {"%": "%", "percentage points": " pp", "score /10": "/10", "days": " days", "million arrivals": "M"}.get(unit, "")


def load() -> dict:
    wb = openpyxl.load_workbook(SRC, data_only=True)
    links = sheet(wb, "KPI-Location Crosswalk")
    kpis, sites = [], {}
    for l in links:
        s = sites.setdefault(l["Location ID"], {
            "id": l["Location ID"], "name": l["Mapped Site / Label"], "province": l["Province"],
            "lon": l["Longitude (WGS84)"], "lat": l["Latitude (WGS84)"], "category": l["Category"]})
        assert (s["lon"], s["lat"]) == (l["Longitude (WGS84)"], l["Latitude (WGS84)"]), l["Location ID"]
    for r in sheet(wb, "Master KPI Registry"):
        kid, unit = r["KPI ID"], r["Unit"]
        base, target = num(r["Baseline Value"]), num(r["Target 2035 Value"])
        years = {str(y): num(r[f"{y} (draft planning value)"]) for y in YEARS}
        if base is not None and None in years.values():
            sys.exit(f"{kid}: yearly values are empty. Open and save the workbook in Excel, then re-run.")
        q = r["Baseline Qualifier"]
        year = r["Baseline Reference Period"]
        lead = {"Upper bound": "Up to " if kid == "BIRD-015" else "Below ", "Estimate": "About "}.get(q, "") if base else ""
        falls = str(r["Direction"]).startswith("Decrease")
        code, _, objective = r["BSC Strategic Objective"].partition(": ")
        letter = {"Financial & Economic": "F", "Stakeholder": "S", "Internal Process": "P", "Learning & Growth": "L"}[r["BSC Perspective"]]
        assert code[0] == letter, f"{kid}: objective {code} is outside its BSC perspective"
        primary = next(l["Location ID"] for l in links if l["KPI ID"] == kid and l["Location Role"] == "Primary")
        assert (sites[primary]["lon"], sites[primary]["lat"]) == (r["Primary Longitude (WGS84)"], r["Primary Latitude (WGS84)"]), kid
        kpis.append({
            "id": kid, "name": r["Indicator"], "type": r["Indicator Type"], "status": r["Inventory Status"],
            "cluster": r["BEIE Cluster"], "pillar": r["Strategic Pillar (provisional)"], "perspective": r["BSC Perspective"],
            "objective": code, "objectiveName": objective,
            "lp": [x for x in [r["Primary LP (provisional)"], *str(r["Secondary LP(s) (provisional)"] or "").replace("|", ";").split(";")] if x and x.strip()],
            "views": [v.strip() for v in r["Dashboard View(s)"].split(";")],
            "unit": unit, "falls": falls,
            "baseline": base, "baselineYear": str(year) if base is not None else None,
            "baselineText": f"{lead}{fmt(base, unit, True)} ({year})" if base is not None else None,
            "provisional": q in ("Upper bound", "Estimate"),
            "target": target,
            "targetText": None if target is None else ("Below " if kid == "BIRD-006" else "≤ " if falls else "") + fmt(target, unit),
            "years": years if base is not None else None,
            "primary": primary,
            "sites": [l["Location ID"] for l in links if l["KPI ID"] == kid],
            "locationType": r["Location Assignment Type"],
        })
    boundaries = [{"name": b["Province / Area"], "geometry": json.loads(b["Geometry JSON"])} for b in sheet(wb, "Province Boundaries")]
    return {"kpis": kpis, "sites": sorted(sites.values(), key=lambda s: s["id"]), "boundaries": boundaries, "raw": sheet(wb, "Master KPI Registry")}


def in_view(k: dict, view: str) -> bool:
    label = next(l for key, l, _ in VIEWS if key == view)
    return label in k["views"] or (view == "executive" and DIAGNOSTIC in k["views"])


def readings(psa: dict) -> dict:
    """Published PSA figures for three KPIs that have no approved baseline yet. Ratios are computed here, never typed."""
    share = {y: round(psa["gfcfCurrent"][y] / psa["grdpCurrent"][y] * 100, 1) for y in psa["grdpCurrent"]}
    ys = sorted(psa["grdpReal"])[1:]
    before = {y: str(int(y) - 1) for y in ys}
    mfg = psa["manufacturingReal"]
    gain = {y: psa["grdpReal"][y] - psa["grdpReal"][before[y]] for y in ys}
    invest, extra = sum(psa["gfcfReal"][y] for y in ys) / len(ys), sum(gain.values()) / len(ys)
    last = ys[-1]
    farm = round(psa["orchardsAndBreedingStockCurrent"][last] / psa["gfcfCurrent"][last] * 100)
    grde, grdp = {"name": "PSA, GRDE 2023 to 2025", "url": psa["grde"]}, {"name": "PSA, GRDP 2023 to 2025", "url": psa["grdp"]}
    return {
        "BIRD-047": {"values": share, "farmShare": farm, "source": grde},
        "BIRD-048": {"values": {y: round(psa["gfcfReal"][y] / gain[y], 1) for y in ys}, "rolling": round(invest / extra, 1),
                     "farmShare": farm, "window": f"{ys[0]}–{ys[-1]}", "investment": round(invest / 1e6, 1), "gain": round(extra / 1e6, 1), "source": grde},
        "BIRD-050": {"values": {y: round((mfg[y] / mfg[before[y]] - 1) * 100, 1) for y in ys}, "source": grdp},
    }


def proxies(notes: dict, base: dict) -> dict:
    """Related published figures for KPIs nobody measures yet. Always shown as proxies, never as the KPI."""
    psa, bboi, fin = notes["psa"], notes["bboi"], notes["financing"]
    parts = ("constructionCurrent", "equipmentCurrent", "intellectualPropertyCurrent")
    for y, total in psa["gfcfCurrent"].items():  # the published parts must add up to the published total
        assert abs(sum(psa[p][y] for p in (*parts, "orchardsAndBreedingStockCurrent")) - total) <= 2, y
    now = bboi["period"]
    news = [{"name": "Bangsamoro Government", "url": bboi["url"]}]
    return {
        "BIRD-045": {"values": {y: round(sum(psa[p][y] for p in parts) / 1e6, 1) for y in psa["gfcfCurrent"]},
                     "sources": [{"name": "PSA, GRDE 2023 to 2025", "url": psa["grde"]}]},
        "BIRD-051": {"values": {y: round(v / 1e6, 1) for y, v in psa["manufacturingReal"].items()},
                     "sources": [{"name": "PSA, GRDP 2023 to 2025", "url": psa["grdp"]}]},
        "BIRD-052": {"values": {"2025": base["BIRD-007"], now: bboi["projectedJobs"]}, "sources": news},
        "BIRD-053": {"values": {"2025": round(base["BIRD-002"] * 1000 / base["BIRD-007"], 2),
                                now: round(bboi["approvals"] * 1000 / bboi["projectedJobs"], 2)}, "sources": news},
        "BIRD-055": {"values": {"BIRD plan": round(fin["privateSharePct"] / fin["publicSharePct"], 2),
                                "Lower-middle-income average": fin["benchmark"]}, "lead": "BIRD plan",
                     "sources": [{"name": fin["planSource"]}, {"name": "ODI, 2019", "url": fin["benchmarkUrl"]}]},
    }


def provinces(notes: dict) -> dict:
    """Published province readings for <bird-dashboard province="...">. Totals are computed here, never typed."""
    out = {}
    for name, p in notes.get("provinces", {}).items():
        sectors = p["gdp"]["sectors"]
        total = {y: round(sum(s[y] for s in sectors.values()), 2) for y in next(iter(sectors.values()))}
        assert sum(n for _, n in p["population"]["rows"]) == p["population"]["total"], f"{name}: towns do not add up to the province"
        # Readings that come from the industry rows: average yearly growth, and output in the last year
        ind, kpis = p["industries"], {}
        rows, span = {r[0]: r[1:] for r in ind["rows"]}, int(ind["to"]) - int(ind["from"])
        for i, k in p["kpis"].items():
            k = dict(k)
            if "growth" in k:
                a, z = rows[k.pop("growth")]
                k.update(value=f"{((z / a) ** (1 / span) - 1) * 100:.1f}%", note=f"average yearly growth, {ind['from']}–{ind['to']}", source=p["gdp"]["source"])
            elif "output" in k:
                k.update(value=f"₱{rows[k.pop('output')][1]}B", note=f"output of all manufacturing, {ind['to']}", source=p["gdp"]["source"])
            kpis[i] = k
        out[name] = {**{k: v for k, v in p.items() if k != "note"}, "gdp": {**p["gdp"], "total": total}, "kpis": kpis}
    return out


def key_indicators(kpis: list[dict], text: dict) -> dict:
    """The eight indicators of the Executive Dashboard, for every page that shows a headline set. The workbook's
    Dashboard View(s) column decides which they are; those with figures come first."""
    rank = lambda k: 0 if k["years"] else 1 if "actual" in k or "proxy" in k else 2
    items = []
    for k in sorted((k for k in kpis if "Executive" in k["views"]), key=rank):
        assert k.get("plain"), f"{k['id']}: a key indicator needs a plain explanation in {NOTES.name}"
        item = {"id": k["id"], "name": re.sub(r"\s*\([^()]*\)$", "", k["name"])}
        if k["years"]:
            m = re.match(r"(.*) \((.*)\)$", k["baselineText"])
            item.update(reading=m[1], when=m[2] + (", provisional baseline" if k["provisional"] else " baseline"))
        elif rank(k) == 1:
            r = k.get("actual") or k["proxy"]
            at = list(r["values"])[-1]
            item.update(reading=fmt(r["values"][at], k["unit"]), when=f"{at}, published by PSA" if "actual" in k else at)
            if "actual" not in k:
                item["proxy"] = k["proxyLabel"]
        items.append(item)
    assert len(items) == 8, f"{len(items)} key indicators; the pages say eight"
    return {**text, "items": items}


def data_json(d: dict) -> str:
    notes = json.loads(NOTES.read_text(encoding="utf-8"))
    actual = readings(notes["psa"])
    proxy = proxies(notes, {k["id"]: k["baseline"] for k in d["kpis"]})
    # The PSA series must be the one the registry's GRDP baseline comes from.
    assert round(notes["psa"]["grdpReal"]["2025"] / 1e6, 2) == d["kpis"][0]["baseline"], "PSA GRDP does not match BIRD-001"
    kpis = []
    for k, raw in zip(d["kpis"], d["raw"]):
        k = {**k, **notes["kpis"].get(k["id"], {})}
        _, found, formula = str(raw["Operational Definition / Formula"]).partition("Formula: ")
        if found:  # keep the formula itself; the drafting conditions after it stay in the workbook
            k["formula"] = re.split(r"[.;] |, with ", formula)[0].strip(". ")
        if k["id"] in actual:
            k["actual"] = actual[k["id"]]
        if k["id"] in proxy:
            k["proxy"] = proxy[k["id"]]
        kpis.append(k)
    out = {
        "source": "BIRD Master KPI Registry (integrated)",
        "note": "Yearly figures are draft planning values, not actuals or approved targets.",
        "years": list(YEARS), "views": [{"id": i, "label": l, "title": t} for i, l, t in VIEWS],
        "leveragePoints": notes["leveragePoints"], "scenarioIcor": notes["scenarioIcor"],
        "keyIndicators": key_indicators(kpis, notes["keyIndicators"]),
        "kpis": kpis, "sites": d["sites"], "boundaries": d["boundaries"],
        "provinces": provinces(notes),
    }
    return json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n"


TS_FIELDS = [
    ("kpiId", "KPI ID"), ("indicator", "Indicator"), ("indicatorType", "Indicator Type"), ("inventoryStatus", "Inventory Status"),
    ("beieCluster", "BEIE Cluster"), ("strategicPillar", "Strategic Pillar (provisional)"), ("bscCode", "BSC Code"),
    ("bscPerspective", "BSC Perspective"), ("bscObjective", "BSC Strategic Objective"), ("resultsLevel", "Results Level (provisional)"),
    ("primaryLeveragePoint", "Primary LP (provisional)"), ("secondaryLeveragePoints", "Secondary LP(s) (provisional)"),
    ("dashboardViews", "Dashboard View(s)"), ("unit", "Unit"), ("direction", "Direction"),
    ("baselineValue", "Baseline Value"), ("baselineReferencePeriod", "Baseline Reference Period"),
    ("baselineEvidenceClass", "Baseline Evidence Class"), ("baselineStatus", "Baseline Status"),
    ("target2035Value", "Target 2035 Value"), ("target2035Status", "Target 2035 Status"), ("targetApprovalStatus", "Target Approval Status"),
]


def registry_ts(d: dict) -> str:
    rows = []
    for r, k in zip(d["raw"], d["kpis"]):
        row = {ts: r[col] for ts, col in TS_FIELDS}
        row["baselineValue"], row["target2035Value"] = k["baseline"], k["target"]
        row["baselineReferencePeriod"] = k["baselineYear"]
        row["baselineText"], row["target2035Text"] = k["baselineText"], k["targetText"]
        row["planningValues"] = k["years"]
        rows.append(row)
    body = json.dumps(rows, ensure_ascii=False, indent=2)
    return (
        'import type { BirdKpiMetadata } from "./types";\n\n'
        "/**\n * GENERATED by scripts/kpi-registry/build.py from docs/data/BIRD-Master-KPI-Registry-Integrated.xlsx.\n"
        " * Do not edit: change the workbook and re-run the script.\n"
        " * planningValues are draft planning values, not actuals or approved targets.\n */\n"
        f"export const BIRD_KPI_REGISTRY: BirdKpiMetadata[] = {body};\n")


def report_sheets(d: dict) -> str:
    """One sheet per view. The table is the print / Word / no-script version; the script replaces it on screen."""
    e = html.escape
    out = []
    for view, _, title in VIEWS:
        rows = []
        for k in (k for k in d["kpis"] if in_view(k, view)):
            y = k["years"]
            cells = [k["id"], k["name"], k["baselineText"] or "To be established",
                     *(fmt(y[str(n)], k["unit"]) if y else "—" for n in (2028, 2030)), k["targetText"] or "To be set"]
            rows.append("<tr>" + "".join(f"<td>{e(str(c))}</td>" for c in cells) + "</tr>")
        out.append(
            f'<section class="sheet" data-group="KPI Dashboards" data-title="{title}" id="kd-{view}">\n'
            f'<div class="kicker"><span>BIRD 2026–2035</span><span>KPI Dashboards</span></div>\n<h2>{title}</h2>\n'
            f'<bird-dashboard view="{view}" single><p>Yearly figures are draft planning values, not actuals or approved targets.</p>\n'
            "<table><thead><tr><th>KPI ID</th><th>Indicator</th><th>Baseline</th><th>2028</th><th>2030</th><th>2035 target</th></tr></thead><tbody>\n"
            + "\n".join(rows) + "\n</tbody></table></bird-dashboard>\n</section>")
    return "\n".join(out) + "\n"


def main() -> int:
    d = load()
    outputs = {
        ROOT / "public/data/bird-kpi-registry.json": data_json(d),
        ROOT / "src/features/management-flight-simulator/model/kpiRegistry.ts": registry_ts(d),
        ROOT / "scripts/report/dashboards.html": report_sheets(d),
    }
    stale = [p for p, s in outputs.items() if not p.exists() or p.read_text(encoding="utf-8") != s]
    if "--check" in sys.argv:
        print("\n".join(f"stale: {p.relative_to(ROOT)}" for p in stale) or "KPI data matches the registry workbook")
        return 1 if stale else 0
    for p in stale:
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(outputs[p], encoding="utf-8")
        print(f"wrote {p.relative_to(ROOT)}")
    counts = {v: sum(in_view(k, v) for k in d["kpis"]) for v, _, _ in VIEWS}
    print(f"{len(d['kpis'])} KPIs, {len(d['sites'])} sites, views {counts}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
