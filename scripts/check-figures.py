#!/usr/bin/env python3
"""Fail if a superseded BIRD figure appears anywhere people or the AI can read it.

The canonical values live in docs/DATA_REGISTER.md. Each rule below is a figure that
the register supersedes; a match is allowed only when the surrounding text marks it as
historical (e.g. "earlier drafts", "superseded", "before Sulu's exclusion").

Usage: python3 scripts/check-figures.py        (exit 1 on any finding)
"""
from __future__ import annotations
import html, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    [p for p in (ROOT / "public").glob("*.html")]
    + [p for p in (ROOT / "public" / "report").glob("*.html")]
    + [p for p in (ROOT / "src").rglob("*.ts*")]
    + [p for p in (ROOT / "supabase" / "functions").rglob("index.ts")]
    + [p for p in (ROOT / "src").rglob("*.js*")]
    + [ROOT / "public" / "manifest.json", ROOT / "public" / "assets" / "site-chrome.js"]
    + [p for p in ROOT.glob("*.md")]
    + [p for p in (ROOT / "docs").glob("*.md") if p.name != "DATA_REGISTER.md"]  # the register records old values on purpose
)
SKIP = {"integrated-report.html", "corpus.json"}  # generated from the parts; checked through them

# (label, pattern, words that make a nearby match acceptable)
HISTORICAL = r"earlier draft|superseded|supersedes|before Sulu|pre-exclusion|included Sulu|predates|first[- ]semester|1H 2023|Region IX|not \"Q1|never quote|do not use|values in circulation|Values in circulation"
RULES = [
    ("old total-investment estimate", r"1\.55\s*[–-]\s*1\.77", HISTORICAL),
    ("old leverage range", r"\b11\s*[–-]\s*14\s*×|11× to 14×", HISTORICAL),
    ("old GRDP milestones", r"₱\s?385\s?B|₱\s?440\s?B|PHP 400B|₱400B|target2030: 440|target2030: '₱440B'", HISTORICAL),
    ("old 2030 approvals milestone", r"target2030: '₱8B p\.a\.'|approvals[^\n]{0,40}₱8B \(2030\)", HISTORICAL),
    ("old option scores", r"\b8\.93\b|\b8\.33\b|\b7\.61\b", HISTORICAL),
    ("Region IX literacy figure", r"\b59\.3\s?%", HISTORICAL),
    ("approvals labelled Q1", r"₱?5\.1\s?B[^<\n]{0,30}Q1 2026|Q1 2026[^<\n]{0,20}₱?5\.1", HISTORICAL),
    ("old phase boundaries", r"2029\s?[–-]\s?2032|2033\s?[–-]\s?2035|<= 2032 \?", HISTORICAL),
    ("2024 GRDP used as baseline", r"299\.5", HISTORICAL + r"|2024\)|\(2024|in 2024|2024 GRDP|five-province|gdpPreExclusion"),
    ("poverty 34.8% without its first-semester basis", r"34\.8\s?%?", HISTORICAL + r"|first semester|semester"),
    ("population including Sulu", r"5\.69\s?(?:M\b|million)", HISTORICAL + r"|appears to include Sulu"),
    ("four leverage points", r"[Ff]our (?:[Cc]ritical )?[Ll]everage [Pp]oints", HISTORICAL),
    ("100% electrification by 2035", r"100% (?:household )?electrification (?:by|in) 2035|electrification[^\n<]{0,30}100% by 2035", HISTORICAL),
    ("island provinces framed as having no voice (both validated at provincial workshops)",
     r"[Nn]o [Vv]oice|[Zz]ero (?:validation-survey )?respondents|ZERO\b[^\n]{0,20}respondents|returned none|island quotas|0 of 76|moved to 26 October|Validation respondents from Basilan",
     r"(?!)"),
    ("80%-of-impact claim for the headline KPIs (Chapter 5 G.1 disclaims it)",
     r"(?:drive|drives|driving|explain|explains|collectively explain)[^\n<]{0,40}80\s?% of (?:the )?(?:strategic |IEDS'?s? (?:expected )?)?impact",
     r"not a claim|does not establish|not establish|should not be interpreted"),
    ("retired ₱55B roadmap budget (use the ₱120–160B public envelope)", r"(?:₱|PHP\s?)55\s?B\b|₱55 billion", HISTORICAL + r"|single ₱55B|retired"),
    ("pre-Chapter 5 scorecard codes (use F1–F6, S1–S7, P1–P7, L1–L7)", r"bscCode: '(?:IP|LG)\d|'(?:IP|LG)\d / |\b(?:IP|LG)[1-7]–(?:IP|LG)[1-7]", HISTORICAL),
    ("BBOI named as data owner (custody: A. Silva / BOI-MTIT)", r"owner: '[^']*BBOI|'BBOI Chair'|Data sources: PSA, BBOI", r"(?!)"),
    ("old 2030 checkpoints for exports (₱26B) and halal MSMEs (3,000)", r"target2030: '₱20B'|~ 2,000 by 2030|target2030: '2,000\+'", HISTORICAL),
    ("old broadband 2030 milestone (Table 4-2: 58% by 2028, 70% by 2030)", r"60\s?% broadband|broadband[^\n<]{0,40}60\s?% by 2030|▲ 60% by 2030", HISTORICAL),
    ("electrification baseline of ~75% (use ~39–40% of potential EC connections)", r"from ~?75\s?% \(2024\)", HISTORICAL),
    ("poverty 23.5% shown as the latest reading (latest is 12.8%, full-year 2025)", r"current: '23\.5%|current: 23\.5\b|Poverty incidence[^\n<]{0,40}: 23\.5%", HISTORICAL),
    ("superseded poverty target (use below 8% by 2035; 11% or below 2028; 10% or below 2030)",
     r"(?i)povert[^\n<]{0,60}(?:<|below |under )\s?(?:20|25)\s?%|(?:<|below )\s?(?:20|25)\s?% povert|poverty_target: '<20%|name: 'Poverty[^\n]{0,80}target(?:Value)?: 20\b", HISTORICAL),
    ("poverty described against an earlier draft target (2025 is the baseline)",
     r"(?i)povert[^\n<]{0,160}(?:already (?:been )?met|met in 2025|target met|met early|beat(?:ing|s)? the|surpass)", HISTORICAL),
    ("poverty trend pairs Sulu-inclusive figures with 2025 (use 26.0% (2023) -> 12.8% (2025))",
     r"(?:52\.9|23\.5)\s?%?[^\n<]{0,80}(?:→|->|\bto\b|falling to)\s?12\.8", HISTORICAL + r"|included Sulu|including Sulu|with Sulu"),
    ("Tawi-Tawi 2023 poverty is 32.3% (families, PSA), not 39.5%", r"39\.5\s?%", HISTORICAL),
    ("investment approvals credited to BOI-MTIT (approvals are BBOI's; custody stays A. Silva / BOI-MTIT)",
     r"BOI-MTIT (?:investment[- ]approval |investment )?(?:register|tracking|records)\b|BOI-MTIT approvals?(?: data)?\b|[Aa]pprovals from the Bureau of Investments", HISTORICAL),
    ("BBOI and BOI-MTIT conflated (separate bodies: BBOI approves; the Bureau of Investments sits in MTIT)",
     r"BBOI\s*[-–—/|]+\s*(?:MTIT|BOI)\b|(?:MTIT|BOI)\s*[-–—/|]+\s*BBOI\b|Bangsamoro Board of Investments\s*[-–—]\s*Ministry|(?<!Philippine )(?<!Bangsamoro )Board of Investments\s*[-–—]\s*Ministry of Trade", r"(?!)"),
    ("BICC presented as a separate body (BIF-Net is the mechanism; its secretariat sits in BOI-MTIT)",
     r"(?:Establish|Deploy|activat\w*|established)[^\n<]{0,60}\bBICC\b|Investment Command Cent(?:er|re) \(BICC\) (?:as|established)|\bBICC\b[^\n<]{0,12}(?:dashboard|established|activates|activation)", r"earlier drafts|proposed a Bangsamoro|Treat the command"),
    ("retired abbreviations (BDTA is BPDA; BIDP and PFEZ are not used)", r"\bBDTA\b|\bBIDP\b|\bPFEZ\b", r"(?!)"),
    ("Minister's name without middle initial", r"Faizal Padate", r"(?!)"),
    ("mainland share of the survey sample is 64% (49 of 76), not 78%", r"78\s?% of (?:the )?(?:sample|respondents)", r"(?!)"),
]

def text_of(path: Path) -> str:
    s = path.read_text(encoding="utf-8", errors="ignore")
    if path.suffix == ".html":
        s = re.sub(r"<style\b.*?</style>", " ", s, flags=re.S)
        s = re.sub(r"<[^>]+>", " ", s)
        # Decode entities (&ndash; &#8369; &nbsp; …) so a figure written as
        # "2029&ndash;2032" is checked exactly like "2029–2032".
        s = html.unescape(s)
    # One space for every non-breaking / thin / narrow space.
    s = re.sub(r"[\u00a0\u2009\u202f\u2007]", " ", s)
    return s

def main() -> int:
    findings = []
    for path in sorted(FILES):
        if path.name in SKIP:
            continue
        t = text_of(path)
        for label, pat, ok in RULES:
            for m in re.finditer(pat, t):
                ctx = t[max(0, m.start() - 90): m.end() + 90]
                if ok and re.search(ok, ctx, re.I):
                    continue
                line = t.count("\n", 0, m.start()) + 1
                findings.append(f"{path.relative_to(ROOT)}:{line}: {label}: …{' '.join(ctx.split())[:200]}…")
    for f in findings:
        print(f)
    print(f"{len(findings)} superseded figure(s) found" if findings else "figures consistent with docs/DATA_REGISTER.md")
    return 1 if findings else 0

if __name__ == "__main__":
    sys.exit(main())
