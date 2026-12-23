#!/usr/bin/env python3
"""Build the BIRD Assistant knowledge base from the canonical sources.

Sources (in order of authority):
  1. docs/DATA_REGISTER.md          -> "facts": the canonical figures
  2. public/report/*.html           -> the report, Executive Summary to Chapter 7,
                                       plus the preliminary pages (glossary)
  3. public/*-outlook.html and the other public pages listed in PAGES
                                    -> provincial outlooks, workshop findings, guides
  4. public/slides.html             -> its "How to read this slide" notes (read only)
     docs/cld_archetypes.md, docs/MODEL_SPECIFICATION.md, docs/tawi-tawi-guide.md
                                    -> loops, model assumptions, Tawi-Tawi briefing facts
  5. FIGURE_PAGES and the number tiles of every page -> "figures", used to trace a number
  6. "data": structured records the assistant can look up exactly
       public/data/bird-kpi-registry.json  -> 58 KPIs, 16 mapped sites, and the figures a
                                              province has of its own
                                              (itself built from the Master KPI Registry)
       docs/data/Updated-BIRD -Targets-with-Locations.csv -> the activity behind each KPI
       docs/data/bird-kpi-guide.json       -> plain meaning, and what to keep in mind
       the report and the public pages     -> where every table, figure and chart is
       bird-territorial-orchestration.html -> the towns and sites on the territorial map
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
import csv, json, re, subprocess, sys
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


# ─── Slides, reading guides and pages with figures ───────────────────────────
def slide_notes() -> list[dict]:
    """The "How to read this slide" notes: how to interpret each chart and figure."""
    soup = BeautifulSoup((ROOT / "public" / "slides.html").read_text(encoding="utf-8"), "lxml")
    out = []
    for sec in soup.select("section[id]"):
        title = clean(sec.get("data-title") or "")
        for p in sec.select("aside.notes p"):
            topic = clean(p.b.extract().get_text(" ")).rstrip(".") if p.b else title
            out.append({"slide": int(re.sub(r"\D", "", sec["id"])), "title": title, "topic": topic,
                        "text": clean(p.get_text(" ")), "href": f"/slides.html#{sec['id']}"})
    if len(out) < 40:
        sys.exit(f"reading notes not found in slides.html ({len(out)})")
    return out


def slide_passages(notes: list[dict]) -> list[dict]:
    return [{"kind": "page", "doc": f"Slide {n['slide']}", "title": f"{n['topic']}: how to read it",
             "href": n["href"], "text": f"{n['topic']}. {n['text']}"}
            for n in notes if len(n["text"]) > 60]


# Reader-facing guides in docs/, and the public page each one explains.
# The engineering files in docs/ (deployment, database, editing rules) and the
# research notes that list open data questions are left out on purpose.
GUIDES = [
    ("cld_archetypes.md", "Systems archetypes guide", "/report/Chapter3.html#ch3-b-2", None),
    ("MODEL_SPECIFICATION.md", "Flight simulator guide", "/management-flight-simulator.html",
     re.compile(r"^(Purpose|System boundary|Stocks|R1|B1|B2|Indicative outputs|Strategic pathway)")),
    ("tawi-tawi-guide.md", "Tawi-Tawi workshop guide", "/tawi-tawi-validation-workshop.html",
     re.compile(r"^(Briefing facts|Propositions)")),
]


def guide_passages() -> list[dict]:
    out = []
    for fname, doc, href, keep in GUIDES:
        title, buf = doc, []

        def flush():
            text = "\n".join(buf).strip()
            if len(text) > 80 and (keep is None or keep.match(title)):
                out.extend({"kind": "page", "doc": doc, "title": title, "href": href, "text": c} for c in split_long(text))
            buf.clear()

        for line in (ROOT / "docs" / fname).read_text(encoding="utf-8").splitlines() + ["# end"]:
            if line.startswith("#"):
                flush()
                title = re.sub(r"^\d+\.\s*", "", line.lstrip("# ").strip())
            elif line.startswith(("**Image", "---", "Use only", "Population:", "```")) or line.strip() == "**Description:**" or re.match(r"^\|[\s|:-]+\|$", line):
                continue
            elif line.strip():
                t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", line)
                t = re.sub(r"\*\*|`|\\", "", t).strip()
                buf.append(" | ".join(c.strip() for c in t.strip("|").split("|")) if t.startswith("|") else re.sub(r"^[-*]\s+", "• ", t))
    return out


# Other public pages. Searched only when a reader asks about one figure, because
# much of their text repeats the report.
FIGURE_PAGES = [
    ("action-plan.html", "2026 action plan page"),
    ("dashboard.html", "MEL dashboard page"),
    ("bangsamoro-investment-roadmap.html", "Roadmap overview page"),
    ("management-flight-simulator.html", "Flight simulator"),
    ("report/strategic-dashboard.html", "Executive strategic dashboard"),
    ("resources.html", "Resources page"),
    ("slides.html", "Slides"),
]


def tile_text(main: Tag) -> list[tuple[Tag, str]]:
    """Short number tiles (a figure and its label), which walk_sections leaves out."""
    out, seen = [], set()
    for el in main.find_all(["div", "li", "a", "article", "figcaption"]):
        t = clean(el.get_text(" "))
        if not (8 < len(t) <= 220 and re.search(r"\d", t)) or any(a in seen for a in map(id, el.parents)):
            continue
        if el.find_parent("table"):
            continue
        seen.add(id(el))
        out.append((el, t))
    return out


def figure_passages() -> list[dict]:
    out = []
    for fname, doc in PAGES + FIGURE_PAGES:
        soup = BeautifulSoup((ROOT / "public" / fname).read_text(encoding="utf-8"), "lxml")
        strip_noise(soup)
        for t in soup.select(".bird-reg, .bird-partner, .notes"):
            t.decompose()
        main = soup.find("main") or soup.body
        found = [(t, a, x) for t, a, x in walk_sections(main, doc, fname, doc, None)] if (fname, doc) in FIGURE_PAGES else []
        for el, t in tile_text(main):
            head = el.find_previous(["h1", "h2", "h3"])
            sec = el.find_parent(id=True)
            found.append((clean(head.get_text(" ")) if head else doc, (head.get("id") if head else None) or (sec.get("id") if sec else None), t))
        for title, anchor, text in found:
            for chunk in split_long(text):
                if not re.search(r"\d", chunk) or (OUT_OF_SCOPE.search(chunk) and not IN_SCOPE_NOTE.search(chunk)):
                    continue
                if any(chunk in o["text"] for o in out[-40:]):
                    continue
                out.append({"kind": "page", "doc": doc, "title": title, "href": f"/{fname}" + (f"#{anchor}" if anchor else ""), "text": chunk})
    return out


# ─── Where every table, figure and dashboard is ──────────────────────────────
KPI_ID = re.compile(r"BIRD-0\d\d")


def cut(t: str, n: int) -> str:
    """Shorten at a word, and say so."""
    return t if len(t) <= n else t[:n].rsplit(" ", 1)[0].rstrip(" ,;:|") + " …"


def exhibits() -> list[dict]:
    """Every numbered table and figure of the report, with what it shows and which KPIs it holds."""
    whole = BeautifulSoup((ROOT / "public" / "report" / "integrated-report.html").read_text(encoding="utf-8"), "lxml")
    full: dict[tuple[str, str, str], tuple[str, str]] = {}  # some titles are used in more than one chapter
    for c in whole.select("caption[data-label], figcaption[data-label]"):
        el, sec = c.find_parent(["table", "figure"]), c.find_parent("section", id=True)
        title = clean(c["data-title"])
        if "(continued)" in title:
            continue
        kind = c["data-label"].split()[0]
        full.setdefault((sec["id"].split("-")[0], kind, title), (c["data-label"].split()[1], (el.get("id") if el else None) or sec["id"]))
    out: list[dict] = []
    for fname, doc in REPORT[1:]:
        soup = BeautifulSoup((ROOT / "public" / "report" / fname).read_text(encoding="utf-8"), "lxml")
        by_title: dict[str, dict] = {}
        part = f"c{doc[-1]}" if doc.startswith("Chapter") else ""
        for c in soup.select("caption, figcaption"):
            el, sec = c.find_parent(["table", "figure"]), c.find_parent("section", id=True)
            m = re.match(r"(Table|Figure) (\d+)\s+(.*)", clean(c.get_text(" ")))
            if not m or not el:
                continue
            kind, num, title = m.groups()
            cont = title.endswith("(continued)")
            title = title.removesuffix("(continued)").strip()
            x = by_title.get(f"{kind} {num}")
            if x is None:
                x = by_title[f"{kind} {num}"] = {"kind": kind.lower(), "num": int(num), "doc": doc, "title": title,
                    "href": f"/report/{fname}#{el.get('id') or c.get('id') or (sec['id'] if sec else '')}", "kpis": []}
                at = full.get((part, kind, title)) or (None if part else next((v for (_, a, b), v in full.items() if (a, b) == (kind, title)), None))
                if at:
                    x["full"], x["fullHref"] = int(at[0]), f"/report/integrated-report.html#{at[1]}"
                out.append(x)
            x["kpis"] = sorted(set(x["kpis"]) | set(KPI_ID.findall(str(el))))
            note = el.select_one(".apa-note, .note") or (el.find_next_sibling() if kind == "Table" else None)
            if note is not None and re.match(r"\s*Note", note.get_text()):
                t = re.sub(r"^Note\s*\.\s*", "", clean(note.get_text(" ")))
                t = re.sub(r"\s*(?:From|Adapted from) BIRD 2026–2035: The Emerging Bangsamoro \[Slide deck\].*", "", t)
                x.setdefault("note", t if len(t) <= 520 else t[:520].rsplit(". ", 1)[0] + ".")
            img = el.find("img", alt=True)
            if img and len(img["alt"]) > 20:
                x.setdefault("alt", clean(img["alt"]))
            if kind == "Table":
                rows = [[clean(d.get_text(" ")).replace("\u00ad", "") for d in tr.find_all(["th", "td"])] for tr in el.find_all("tr")]
                rows = [r for r in rows if len(r) > 1]
                if rows and not cont:
                    x["cols"] = [r[:40] for r in rows[0]]
                x["rows"] = (x.get("rows", []) + [" | ".join(cut(d, 60) for d in r[:7]) for r in rows[1:]])[:14]
    if len(out) < 100:
        sys.exit(f"report tables and figures not found ({len(out)})")
    return out


def page_exhibits() -> list[dict]:
    """Tables, charts and KPI blocks on the public pages, by heading."""
    reg = json.loads((ROOT / "public" / "data" / "bird-kpi-registry.json").read_text(encoding="utf-8"))
    key_ids = [i["id"] for i in reg["keyIndicators"]["items"]]
    out = []
    names = dict(PAGES + FIGURE_PAGES) | {"kpi.html": "KPI page", "survey-dashboard.html": "Survey results page"}
    for fname, doc in names.items():
        if fname == "slides.html":
            continue
        soup = BeautifulSoup((ROOT / "public" / fname).read_text(encoding="utf-8"), "lxml")
        seen = set()
        for el in soup.find_all(["table", "canvas", "bird-dashboard", "bird-survey-results"]):
            head = el.find_previous(["h2", "h3", "h4"]) or el.find_previous("h1")
            sec = el.find_parent(id=True)
            if el.find_parent("bird-survey-results"):
                continue  # the fallback text of an exhibit already listed
            title = "Validation survey results" if el.name == "bird-survey-results" else "Eight key indicators" if el.has_attr("brief") else "Executive, BEIE and Investment Economics dashboards" if el.name == "bird-dashboard" and not el.get("province") else clean(head.get_text(" ")) if head else doc
            title = re.sub(r"^\W+|\s*Total Budget:.*", "", title) or doc
            if title in seen:
                continue
            seen.add(title)
            anchor = (head.get("id") if head and el.name != "bird-dashboard" else None) or (sec.get("id") if sec else None)
            kind = {"table": "table", "canvas": "chart", "bird-dashboard": "dashboard", "bird-survey-results": "dashboard"}[el.name]
            cap = el.find("caption") if el.name == "table" else None
            x = {"kind": kind, "doc": doc, "title": title, "href": f"/{fname}" + (f"#{anchor}" if anchor else ""),
                 "kpis": key_ids if el.has_attr("brief") else sorted(set(KPI_ID.findall(str(el))))}
            if el.name == "table":
                rows = [[clean(d.get_text(" ")) for d in tr.find_all(["th", "td"])] for tr in el.find_all("tr")]
                rows = [r for r in rows if len(r) > 1]
                if rows:
                    x["cols"] = [r[:40] for r in rows[0]]
                if not x["kpis"]:
                    x["rows"] = [" | ".join(r)[:120] for r in rows[1:15]]
            if cap and clean(cap.get_text(" ")) != title:
                x["note"] = clean(cap.get_text(" "))[:300]
            out.append(x)
    return out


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
    # What a province's own dashboard shows beside each regional KPI
    for name, p in registry["provinces"].items():
        out[name]["kpis"] = {i: {**{f: k[f] for f in ("value", "note", "focus") if f in k},
                                 **({"source": k["source"]["name"], "url": k["source"].get("url", "")} if "source" in k else {})}
                             for i, k in p["kpis"].items()}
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


def map_data() -> dict:
    """The data behind the territorial map: provinces, towns and the sites on each layer."""
    page = (ROOT / "public" / "bird-territorial-orchestration.html").read_text(encoding="utf-8")
    at = page.index("const DATA = ") + len("const DATA = ")
    return json.JSONDecoder().raw_decode(page[at:])[0]


def map_passages() -> list[dict]:
    """The sites on each layer of the territorial map, with their status and purpose."""
    data, out = map_data(), []
    for key, theme in data["planThemes"].items():
        rows = [f"• {x['name']} ({x['place']}, {x['prov']}): {x['status']}. {x['what']}" for x in data["plans"] if x["t"] == key]
        for chunk in split_long("\n".join(rows)):
            out.append({"kind": "page", "doc": "Territorial map", "title": theme["label"].replace("Forum · ", "Investment forum: ") + ("" if "Forum" in theme["label"] or theme["label"].endswith("sites") else " sites"),
                        "href": "/bird-territorial-orchestration.html", "text": chunk})
    if len(out) < 10:
        sys.exit(f"territorial map sites not found ({len(out)})")
    return out


def kpi_activities() -> dict[str, str]:
    """The economic activity each KPI is linked to, from the location file."""
    with open(ROOT / "docs" / "data" / "Updated-BIRD -Targets-with-Locations.csv", encoding="utf-8-sig", newline="") as f:
        return {r["KPI ID"]: clean(r["Indicative investment priority / economic activity"]) for r in csv.DictReader(f)
                if r["Indicative investment priority / economic activity"].strip()}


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


# Sites whose own name does not show the town they are in ("Map Feature Name" in the registry's crosswalk)
SITE_TOWN = {"LOC-115": "Parang"}


def structured() -> dict:
    reg = json.loads((ROOT / "public" / "data" / "bird-kpi-registry.json").read_text(encoding="utf-8"))
    keep = ["id", "name", "cluster", "perspective", "objective", "objectiveName", "lp", "unit", "falls",
            "baselineText", "targetText", "years", "sites", "plain", "formula", "lead", "type", "views",
            "baseline", "baselineYear", "target", "primary"]
    activity = kpi_activities()
    guide = json.loads((ROOT / "docs" / "data" / "bird-kpi-guide.json").read_text(encoding="utf-8"))["kpis"]
    kpis = []
    for k in reg["kpis"]:
        r = {f: k[f] for f in keep if k.get(f) not in (None, [], "")}
        r = {**guide.get(k["id"], {}), **r}
        if k["id"] in activity:
            r["activity"] = activity[k["id"]]
        if k.get("provisional"):
            r["start"] = "limit" if re.match(r"Below|Up to|₱0", k["baselineText"]) else "estimate"
        reading = k.get("actual") or k.get("proxy")
        if reading:
            r["reading"] = {"values": reading["values"], "proxy": "actual" not in k,
                            "source": (reading.get("source") or reading.get("sources", [{}])[0]).get("name", "")}
        kpis.append(r)
    return {
        "kpis": kpis,
        "views": reg["views"],
        "keyIndicators": reg["keyIndicators"],
        "scenarioIcor": reg["scenarioIcor"],
        "exhibits": exhibits() + page_exhibits(),
        "notes": slide_notes(),
        "sites": [{**{f: s[f] for f in ("id", "name", "province", "category", "lat", "lon")}, **({"town": SITE_TOWN[s["id"]]} if s["id"] in SITE_TOWN else {})} for s in reg["sites"]],
        "leveragePointNames": reg["leveragePoints"],
        "provinces": provinces(reg),
        "towns": [{"name": f["properties"]["name"], "province": f["properties"]["province"]} for f in map_data()["muni"]["features"]],
        "masterplan": masterplan_sites(),
        "glossary": glossary(),
        "swot": swot(),
        **ts_data(),
    }


def build() -> dict:
    passages = report_passages() + page_passages() + slide_passages(slide_notes()) + guide_passages() + map_passages()
    # de-duplicate identical text (repeated running heads, duplicated panels)
    seen, uniq = set(), []
    for p in passages:
        key = p["text"][:240]
        if key in seen:
            continue
        seen.add(key)
        uniq.append(p)
    facts = register_facts()
    figures = [p for p in figure_passages() if p["text"][:240] not in seen]
    return {"version": 3, "facts": facts, "data": structured(), "passages": uniq, "figures": figures}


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
