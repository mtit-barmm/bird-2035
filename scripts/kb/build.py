#!/usr/bin/env python3
"""Build the BIRD Assistant knowledge base from the canonical sources.

Sources (in order of authority):
  1. docs/DATA_REGISTER.md          -> "facts": the canonical figures
  2. public/report/*.html           -> the report, Executive Summary to Chapter 7,
                                       plus the preliminary pages (glossary)
  3. public/*-outlook.html and the other public pages listed in PAGES
                                    -> provincial outlooks, workshop findings, guides
  4. "data": structured records the assistant can look up exactly
       public/data/bird-kpi-registry.json  -> 58 KPIs, 16 mapped sites, Basilan figures
                                              (itself built from the Master KPI Registry)
       src/data/bird/*.ts                  -> actions, phases, loops, archetypes,
                                              clusters, objectives, roadmap arithmetic
       docs/research/barmm-masterplan-sites.md -> named masterplan sites

Output: src/data/bird/corpus.json, loaded lazily by src/lib/birdCorpus.ts.
Also refreshes the KPI and action list between the GENERATED markers in
supabase/functions/ai-strategy-assistant/index.ts, the online half of the assistant.
Both files are copied to bird-validation-survey, so run this after any change to a
source and copy the results there.

Needs Python 3 with beautifulsoup4 and lxml, and Node 22 or later (the TypeScript
data modules are read with node --experimental-strip-types).

Usage:
  python3 scripts/kb/build.py           write the corpus
  python3 scripts/kb/build.py --check   exit 1 if the corpus is out of date (CI)
"""
from __future__ import annotations
import json, re, subprocess, sys
from pathlib import Path
from bs4 import BeautifulSoup, NavigableString, Tag

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src" / "data" / "bird" / "corpus.json"
FUNCTION = ROOT / "supabase" / "functions" / "ai-strategy-assistant" / "index.ts"

PRELIMS = ROOT / "docs" / "archive" / "report" / "integrated.html"
REPORT = [
    ("integrated.html", "Preliminary pages"),  # archived; read from PRELIMS, linked to the integrated report
    ("executive-summary.html", "Executive Summary"),
    ("Chapter1.html", "Chapter 1"),
    ("Chapter2.html", "Chapter 2"),
    ("Chapter3.html", "Chapter 3"),
    ("Chapter4.html", "Chapter 4"),
    ("Chapter5.html", "Chapter 5"),
    ("Chapter6.html", "Chapter 6"),
    ("Chapter7.html", "Chapter 7"),
]
PAGES = [
    ("basilan-outlook.html", "Basilan outlook"),
    ("lanao-delsur-outlook.html", "Lanao del Sur outlook"),
    ("maguindanao-delnorte-outlook.html", "Maguindanao del Norte outlook"),
    ("maguindanao-delsur-outlook.html", "Maguindanao del Sur outlook"),
    ("sga-outlook.html", "Special Geographic Area outlook"),
    ("tawi-tawi-outlook.html", "Tawi-Tawi outlook"),
    ("tawi-tawi-validation-workshop.html", "Tawi-Tawi validation workshop"),
    ("ieb.html", "Investment and economic brief"),
    ("roadmap.html", "Investment roadmap page"),
    ("options.html", "Strategy formulation page"),
    ("actors-value-network.html", "Actors and value network"),
    ("bird-territorial-orchestration.html", "Territorial orchestration page"),
    ("lds-poa.html", "Lanao del Sur programme of activities"),
    ("student-guide.html", "Student guide"),
    ("contact.html", "Contact page"),
]
# Areas outside BARMM: passages that describe them as if inside are not indexed.
OUT_OF_SCOPE = re.compile(r"\b(Sulu|Isabela City)\b")
IN_SCOPE_NOTE = re.compile(r"exclud|outside|not part|Medialdea", re.I)
SKIP_TITLES = re.compile(r"^(cover|contents|table of contents|references?|references \(continued\)|copyright.*|list of (tables|figures).*)$", re.I)
MAX_CHARS = 1400  # one passage; long sections are split


def clean(t: str) -> str:
    t = t.replace(" ", " ")
    return re.sub(r"\s+", " ", t).strip()


def block_text(el: Tag) -> str:
    """Readable text of a block; tables become 'a | b | c' rows."""
    if el.name == "table":
        rows = []
        cap = el.find("caption")
        if cap:
            rows.append(clean(cap.get_text(" ")))
        for tr in el.find_all("tr"):
            cells = [clean(c.get_text(" ")) for c in tr.find_all(["th", "td"])]
            cells = [c for c in cells if c]
            if cells:
                rows.append(" | ".join(cells))
        return "\n".join(rows)
    if el.name in ("ul", "ol"):
        return "\n".join("• " + clean(li.get_text(" ")) for li in el.find_all("li", recursive=False))
    return clean(el.get_text(" "))


def strip_noise(soup: BeautifulSoup) -> None:
    for t in soup(["script", "style", "noscript", "svg", "nav", "aside", "button", "form"]):
        t.decompose()
    for t in soup.select("[data-legacy-stub], .bc-bar, .bc-footer, footer, header.bar, #toc, .toc"):
        t.decompose()
    # site-chrome blocks are delimited by comments; drop their elements too
    for t in soup.select(".bc, [class^='bc-'], [class*=' bc-']"):
        if t.name not in ("html", "body", "main"):
            t.decompose()


def split_long(text: str) -> list[str]:
    if len(text) <= MAX_CHARS:
        return [text]
    parts, cur = [], ""
    for para in re.split(r"(?<=\n)|(?<=[.;:])\s+(?=[A-Z₱(•])", text):
        if not para:
            continue
        if len(cur) + len(para) > MAX_CHARS and cur:
            parts.append(cur.strip())
            cur = ""
        cur += (" " if cur and not cur.endswith("\n") else "") + para
    if cur.strip():
        parts.append(cur.strip())
    return parts


def walk_sections(container: Tag, doc: str, href: str, default_title: str, default_anchor: str | None):
    """Yield (title, anchor, text) for every heading-delimited run inside container."""
    title, anchor, buf = default_title, default_anchor, []
    blocks = ("p", "ul", "ol", "table", "blockquote", "dl")
    for el in container.descendants:
        if not isinstance(el, Tag):
            continue
        if el.name in ("h1", "h2", "h3", "h4"):
            if buf:
                yield title, anchor, "\n".join(buf)
                buf = []
            title = clean(el.get_text(" ")) or title
            anchor = el.get("id") or anchor
            continue
        if el.name in blocks and not el.find_parent(blocks):
            t = block_text(el)
            if t and len(t) > 2:
                buf.append(t)
        elif el.name == "div" and not el.find(blocks + ("h1", "h2", "h3", "h4", "div")) and not el.find_parent(blocks):
            t = clean(el.get_text(" "))
            if len(t) > 40:
                buf.append(t)
    if buf:
        yield title, anchor, "\n".join(buf)


def report_passages() -> list[dict]:
    out = []
    for fname, doc in REPORT:
        prelims = fname == "integrated.html"
        path = PRELIMS if prelims else ROOT / "public" / "report" / fname
        soup = BeautifulSoup(path.read_text(encoding="utf-8"), "lxml")
        strip_noise(soup)
        sheets = soup.select("section.sheet")
        containers = sheets if sheets else soup.select("main section, body > section") or [soup.body]
        for sec in containers:
            stitle = clean(sec.get("data-title") or "")
            sdoc = "Executive Summary" if sec.get("data-group") == "Executive Summary" else doc
            if prelims and sdoc == "Executive Summary":
                continue  # read from executive-summary.html
            if SKIP_TITLES.match(stitle or "x") and stitle:
                continue
            for title, anchor, text in walk_sections(sec, sdoc, fname, stitle or sdoc, sec.get("id")):
                if SKIP_TITLES.match(title) or len(text) < 60:
                    continue
                for i, chunk in enumerate(split_long(text)):
                    out.append({
                        "kind": "report", "doc": sdoc, "title": title,
                        "href": f"/report/integrated-report.html#p0-{anchor}" if prelims else f"/report/{fname}" + (f"#{anchor}" if anchor else ""),
                        "text": chunk,
                    })
    return out


def page_passages() -> list[dict]:
    out = []
    for fname, doc in PAGES:
        path = ROOT / "public" / fname
        if not path.exists():
            continue
        soup = BeautifulSoup(path.read_text(encoding="utf-8"), "lxml")
        strip_noise(soup)
        for t in soup.select(".bird-reg, .bird-partner"):
            t.decompose()  # the KPI registry block is in "data" already
        main = soup.find("main") or soup.body
        for title, anchor, text in walk_sections(main, doc, fname, doc, None):
            if len(text) < 60 or SKIP_TITLES.match(title):
                continue
            for chunk in split_long(text):
                if OUT_OF_SCOPE.search(chunk) and not IN_SCOPE_NOTE.search(chunk):
                    continue
                out.append({
                    "kind": "page", "doc": doc, "title": title,
                    "href": f"/{fname}" + (f"#{anchor}" if anchor else ""),
                    "text": chunk,
                })
    return out


def register_facts() -> list[dict]:
    md = (ROOT / "docs" / "DATA_REGISTER.md").read_text(encoding="utf-8")
    facts = []
    section = ""
    for line in md.splitlines():
        if line.startswith("#"):
            section = line.lstrip("# ").strip()
            continue
        if not line.startswith("|") or re.match(r"^\|\s*-", line):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 2 or cells[0].lower() in ("item", "indicator", "variant in circulation", "variant"):
            continue
        if re.search(r"supersed|variant|correction", section, re.I):
            continue  # the corrections table lists old values; never answer from it
        strip_md = lambda s: re.sub(r"\s*\((?:draft estimate; )?verify\)", " (estimate)", re.sub(r"\*\*|`|(?<!\w)\*|\*(?!\w)", "", s))
        facts.append({
            "kind": "fact", "doc": "BIRD data register", "title": strip_md(cells[0]),
            "href": "/report/Chapter7.html#ch7-r",
            "text": strip_md(cells[1]),
            "source": strip_md(cells[2]) if len(cells) > 2 else "",
            "note": strip_md(cells[3]) if len(cells) > 3 else "",
        })
    return facts


# ─── Structured data ─────────────────────────────────────────────────────────
def ts_data() -> dict:
    """Read the TypeScript data modules through Node, so there is no second copy."""
    d = (ROOT / "src" / "data" / "bird").as_uri()
    code = f"""
import {{ ACTION_PLAN_2026, ACTION_SUMMARY }} from '{d}/actions.ts';
import {{ PHASES, TOTAL_BUDGET }} from '{d}/phases.ts';
import {{ CAUSAL_LOOPS, SYSTEMS_ARCHETYPES, BEIE_CLUSTERS, LEVERAGE_POINTS }} from '{d}/clds.ts';
import {{ ALL_BSC_KPIS }} from '{d}/kpis.ts';
import {{ EXPLORER_ARCHETYPES }} from '{d}/archetypeExplorer.ts';
import {{ ROADMAP_MATH }} from '{d}/roadmapMath.ts';
const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, o[k]]));
console.log(JSON.stringify({{
  actions: ACTION_PLAN_2026.map((a) => pick(a, ['id', 'objective', 'lp', 'cluster', 'action', 'actionDesc', 'priority', 'due', 'status', 'budget', 'lead', 'support'])),
  actionsTotal: ACTION_SUMMARY.totalBudgetLabel,
  phases: PHASES.map((p) => ({{ ...pick(p, ['num', 'title', 'years', 'budget', 'focus']), milestones: p.milestones.map((m) => m.text) }})),
  envelope: TOTAL_BUDGET.label,
  loops: CAUSAL_LOOPS.map((l) => pick(l, ['id', 'type', 'name', 'desc', 'leveragePoint'])),
  archetypes: SYSTEMS_ARCHETYPES.map((a) => pick(a, ['id', 'name', 'pattern', 'birdContext', 'intervention', 'leveragePoint'])),
  explorer: EXPLORER_ARCHETYPES.map((a) => pick(a, ['id', 'code', 'name', 'summary', 'leverageResponse'])),
  clusters: BEIE_CLUSTERS.map((c) => pick(c, ['id', 'shortName', 'desc'])),
  leveragePoints: LEVERAGE_POINTS.map((l) => pick(l, ['id', 'name', 'desc'])),
  objectives: ALL_BSC_KPIS.map((k) => pick(k, ['bscCode', 'perspective', 'label', 'current', 'currentSub', 'target2030', 'target', 'leveragePoint'])),
  math: ROADMAP_MATH,
}}));
"""
    run = subprocess.run(
        ["node", "--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", code],
        capture_output=True, text=True, check=False)
    if run.returncode:
        sys.exit(f"could not read src/data/bird/*.ts with Node 22+:\n{run.stderr}")
    return json.loads(run.stdout)


PROVINCE_CODES = {"MDN": "Maguindanao del Norte", "MDS": "Maguindanao del Sur", "LDS": "Lanao del Sur"}


def masterplan_sites() -> list[dict]:
    """Named sites from the masterplan research, without its editorial remarks."""
    md = (ROOT / "docs" / "research" / "barmm-masterplan-sites.md").read_text(encoding="utf-8")
    out = []
    for line in md.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if not line.startswith("|") or len(cells) != 6 or cells[0] == "Sector" or cells[0].startswith("-") or cells[0].isdigit():
            continue
        sector, name, place, _, status, _ = cells
        if status == "same" and out:
            status = out[-1]["status"]
        for code, full in PROVINCE_CODES.items():
            place = re.sub(rf"\b{code}\b", full, place)
        paren = re.compile(r"\s*\([^)]*(?:assumed|unknown|not set|unverified|inferred|not |BGC|outlook only|centroid)[^)]*\)")
        name = name.replace('("ZBIP")', "(ZBIP)")
        place = paren.sub("", place).replace('"Maguindanao"', "Maguindanao")
        place = re.sub(r"^(Basilan) side unknown$", r"\1", place).replace("unnamed lakeside towns", "Lakeside towns")
        status = paren.sub("", status).split(";")[0]
        status = re.sub(r"\s*\(not BTDP-sourced\)|\d+ ha \(.*", "", status).strip()
        status = status.replace("BIRD Phase 2 deliverable", "Planned for Phase 2 (2029 to 2031)")
        status = re.sub(r"^Launched Dec$", "Launched", status)
        out.append({"sector": re.sub(r"\s*\(BTDP\)", "", sector), "name": name, "place": place, "status": status})
    return out


def provinces(registry: dict) -> dict:
    """GDP (2023) and strengths from the report, Chapter 2 section B.2; family poverty from the data register."""
    soup = BeautifulSoup((ROOT / "public" / "report" / "Chapter2.html").read_text(encoding="utf-8"), "lxml")
    names = ["Basilan", "Lanao del Sur", "Maguindanao del Norte", "Maguindanao del Sur", "Tawi-Tawi"]
    out: dict[str, dict] = {}
    for tr in soup.find_all("tr"):
        c = [clean(x.get_text(" ")) for x in tr.find_all(["td", "th"])]
        key = re.sub(r"\s*\(.*|[*†].*", "", c[0]).strip() if c else ""
        if len(c) >= 5 and key in names and c[1].startswith("₱") and key not in out:
            m = re.match(r"(₱[\d.]+B)", c[1])
            out[key] = {"gdp2023": m.group(1), "mix": c[2], "strengths": c[3]}
    missing = [n for n in names if n not in out]
    if missing:
        sys.exit(f"Chapter 2 provincial table not found for: {missing}")
    out["Special Geographic Area"] = {}
    out["Cotabato City"] = {}
    md = (ROOT / "docs" / "DATA_REGISTER.md").read_text(encoding="utf-8")
    row = next(l for l in md.splitlines() if l.startswith("|") and "Family poverty by province" in l)
    for n in out:
        m = re.search(re.escape(n) + r"[^·|]*?(\d+\.\d)% \((\d+\.\d)%", row)
        if m:
            out[n]["poverty2025"], out[n]["poverty2023"] = float(m.group(1)), float(m.group(2))
    bas = registry["provinces"]["Basilan"]
    out["Basilan"]["population"] = f"{bas['population']['total']:,} (2024 census)"
    out["Basilan"]["clusters"] = bas["clusters"]
    add_populations(out)
    return out


def add_populations(out: dict) -> None:
    """Census population of each province, from its own outlook page."""
    pages = {"Lanao del Sur": "lanao-delsur", "Maguindanao del Norte": "maguindanao-delnorte",
             "Maguindanao del Sur": "maguindanao-delsur", "Tawi-Tawi": "tawi-tawi"}
    for name, slug in pages.items():
        text = clean(BeautifulSoup((ROOT / "public" / f"{slug}-outlook.html").read_text(encoding="utf-8"), "lxml").get_text(" "))
        m = re.search(r"The (20\d\d) Census recorded .{0,60}?population at ((?:over )?[\d.,]+\d(?: million)?)", text)
        if m:
            out[name]["population"] = f"{m.group(2)} ({m.group(1)} census)"


def glossary() -> list[dict]:
    """Terms and definitions from the integrated report."""
    soup = BeautifulSoup((ROOT / "public" / "report" / "integrated-report.html").read_text(encoding="utf-8"), "lxml")
    out = [{"term": clean(t.strong.get_text(" ")), "text": clean(t.span.get_text(" "))}
           for t in soup.select(".glossary .term") if t.strong and t.span]
    if len(out) < 20:
        sys.exit(f"glossary not found in integrated-report.html ({len(out)} terms)")
    return out


def swot() -> dict:
    """The report's own strengths, weaknesses, opportunities and threats, from options.html."""
    soup = BeautifulSoup((ROOT / "public" / "options.html").read_text(encoding="utf-8"), "lxml")
    out: dict[str, list] = {}
    for key, name in {"S": "strength", "W": "weakness", "O": "opportunity", "T": "threat"}.items():
        out[name] = []
        for e in soup.select(f"#swot .swot-card.{key} .swot-entry"):
            tag = e.select_one(".se-kv").extract()
            out[name].append({"name": clean(tag.get_text(" ")).split(" · ")[0], "text": clean(e.get_text(" ")).replace("PHP ", "₱")})
        if not out[name]:
            sys.exit(f"SWOT list for {name} not found in options.html")
    return out


def structured() -> dict:
    reg = json.loads((ROOT / "public" / "data" / "bird-kpi-registry.json").read_text(encoding="utf-8"))
    keep = ["id", "name", "cluster", "perspective", "objective", "objectiveName", "lp", "unit", "falls",
            "baselineText", "targetText", "years", "sites", "plain", "formula", "lead"]
    kpis = []
    for k in reg["kpis"]:
        r = {f: k[f] for f in keep if k.get(f) not in (None, [], "")}
        reading = k.get("actual") or k.get("proxy")
        if reading:
            r["reading"] = {"values": reading["values"], "proxy": "actual" not in k,
                            "source": (reading.get("source") or reading.get("sources", [{}])[0]).get("name", "")}
        kpis.append(r)
    return {
        "kpis": kpis,
        "sites": [{f: s[f] for f in ("id", "name", "province", "category", "lat", "lon")} for s in reg["sites"]],
        "leveragePointNames": reg["leveragePoints"],
        "provinces": provinces(reg),
        "masterplan": masterplan_sites(),
        "glossary": glossary(),
        "swot": swot(),
        **ts_data(),
    }


def build() -> dict:
    passages = report_passages() + page_passages()
    # de-duplicate identical text (repeated running heads, duplicated panels)
    seen, uniq = set(), []
    for p in passages:
        key = p["text"][:240]
        if key in seen:
            continue
        seen.add(key)
        uniq.append(p)
    facts = register_facts()
    return {"version": 2, "facts": facts, "data": structured(), "passages": uniq}


def function_source(data: dict) -> str:
    """The Edge Function with its generated KPI and action list brought up to date."""
    lines = ["▌BIRD KPIs (Master KPI Registry): ID | measure | baseline | 2028 | 2030 | 2035 target | objective | leverage points"]
    for k in data["kpis"]:
        years = k.get("years", {})
        at = [f"{years[y]:,.{0 if abs(years[y]) >= 100 else 1}f}".removesuffix(".0")
              if isinstance(years.get(y), (int, float)) else "-" for y in ("2028", "2030")]
        lines.append(" | ".join([k["id"], k["name"], k.get("baselineText", "-"), *at, k.get("targetText", "-"),
                                 f"{k.get('objective', '-')} {k.get('objectiveName', '')}".strip(), "+".join(k.get("lp", []))]))
    lines += ["", "▌THE TEN ACTIONS OF 2026: action | due | budget | lead | priority | leverage point"]
    for a in data["actions"]:
        lines.append(f"{a['id']}. {a['action']} | {a['due']} | {a['budget']} | {a['lead']} | {a['priority']} | {a['lp']}")
    block = "\n".join(lines).replace("\\", "\\\\").replace("`", "'").replace("${", "$ {")
    begin, end = "// GENERATED by scripts/kb/build.py: begin", "// GENERATED by scripts/kb/build.py: end"
    src = FUNCTION.read_text(encoding="utf-8")
    head, rest = src.split(begin, 1)
    tail = rest.split(end, 1)[1]
    return f"{head}{begin}\nconst BIRD_DATA = `\n{block}\n`;\n{end}{tail}"


def main() -> int:
    data = build()
    function = function_source(data["data"])
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
    if "--check" in sys.argv:
        current = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if current != text or FUNCTION.read_text(encoding="utf-8") != function:
            print("corpus.json or the ai-strategy-assistant data is out of date: run python3 scripts/kb/build.py")
            return 1
        print(f"corpus up to date ({len(data['facts'])} facts, {len(data['passages'])} passages)")
        return 0
    OUT.write_text(text, encoding="utf-8")
    FUNCTION.write_text(function, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(data['facts'])} facts, {len(data['passages'])} passages, {len(text)//1024} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
