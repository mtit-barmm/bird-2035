# Validation record

The model was compiled with TypeScript 5.8.3 in strict mode and exercised through Node.js 22.16.0.

Smoke-test coverage:
- all 58 KPI identifiers are present and unique;
- the source registry's three numeric baselines and one numeric 2035 target are retained;
- the BIRD-006 source unit discrepancy (`count`) remains unchanged;
- each scenario returns eight quarters from Q1 2026 through Q4 2027;
- numeric outputs are finite and non-negative;
- normalised BEIE allocations sum to 100%;
- cumulative realised capital does not exceed cumulative approvals;
- cumulative commissioned capital does not exceed cumulative realised capital;
- accelerated reform settings exceed delivery-constrained settings for approvals and realisation;
- a climate/logistics shock reduces realised capital versus the reference setting;
- a zero-envelope / zero-pipeline case returns zero capital outputs.

Run from the BIRD repository root after copying the module:

```bash
bash scripts/validate-model.sh
```

The feature's TSX view was syntax/type-checked against lightweight local declarations for React/Recharts because the full BIRD package tree and its installed dependencies were not available in this work session. A full Vite production build, browser test, and live Supabase migration test remain integration gates.
