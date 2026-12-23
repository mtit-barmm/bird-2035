# BIRD 2026–2035 · Strat Planner Pro

<div align="center">

**Strategic Planning Platform for the Bangsamoro Investment Roadmap Development (BIRD) 2026–2035**

*Ministry of Trade, Investments and Tourism (BOI-MTIT), BARMM · Developed by ASilva Innovations*

[![Netlify Status](https://api.netlify.com/api/v1/badges/97bcbec2-0efd-4e61-b4c4-eaf2dc7060da/deploy-status)](https://app.netlify.com/projects/bird2035/deploys)
[![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.x-06B6D4?logo=tailwindcss)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Backend-3ECF8E?logo=supabase)](https://supabase.com/)
[![License](https://img.shields.io/badge/License-MIT-022c22)](LICENSE)

<p align="center">
  <img src="https://img.shields.io/badge/Pillars-4-C9A84C" alt="4 Pillars">
  <img src="https://img.shields.io/badge/Leverage_Points-5-1B4D3E" alt="5 CLPs">
  <img src="https://img.shields.io/badge/Planning_Modules-8-022c22" alt="8 Modules">
  <img src="https://img.shields.io/badge/Framework-BEIE-065f46" alt="BEIE">
</p>

</div>

---

## Table of Contents

- [Overview](#overview)
- [The BEIE Framework](#the-beie-framework)
- [Planning Modules](#planning-modules)
- [Architecture](#architecture)
  - [Technology Stack](#technology-stack)
  - [Project Structure](#project-structure)
  - [Data Flow](#data-flow)
- [BIRD Scoring Formulas](#bird-scoring-formulas)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Backend (Supabase)](#backend-supabase)
- [Deployment](#deployment)
- [Companion Apps & Static Pages](#companion-apps--static-pages)
- [Design System](#design-system)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

**BIRD 2026–2035** is the official strategic planning platform for the **Bangsamoro Investment Roadmap Development** — a ten-year roadmap to transform the Bangsamoro Autonomous Region in Muslim Mindanao (BARMM) into a competitive, ethical, and inclusive investment destination.

The platform operationalizes the roadmap through the **Strat Planner Pro** engine: a complete strategy workflow that takes planners from SWOT diagnosis, through systems-thinking analysis and TOWS strategy formulation, to Balanced Scorecard translation, PAP execution tracking, and MEL (Monitoring, Evaluation & Learning) reporting — all anchored on the **BEIE Framework** and validated by a region-wide stakeholder survey.

| | |
|---|---|
| **Owner** | BOI-MTIT, BARMM |
| **Developer** | [ASilva Innovations](https://asilvainnovations.com) |
| **Framework** | Bangsamoro Economic & Investment Ecosystem (BEIE) |
| **Horizon** | 2026–2035 (3 implementation phases) |
| **Companion app** | [BIRD Validation Survey](https://bird-validation-survey.mtit-barmm.com) · [repo](https://github.com/mtit-barmm/bird-validation-survey) |
| **Live site** | [bird2026-2035.mtit-barmm.com](https://bird2026-2035.mtit-barmm.com) · app at [/platform](https://bird2026-2035.mtit-barmm.com/platform) |

---

## The BEIE Framework

Every module in the platform maps to the BEIE Framework — anchored by **Moral Governance** and executed through **4 Strategic Pillars**:

| # | Pillar | Key Focus |
|---|--------|-----------|
| 1 | **Halal Industry & Ecosystem** | OIC/SMIIC certification, MSME capacity, halal tourism |
| 2 | **Governance & Institutional Reform** | BEGMP digital governance, BICC, moral governance |
| 3 | **Infrastructure & Connectivity** | ZBIP energy, solar mini-grids, broadband, Halal Park |
| 4 | **Islamic Finance & Inclusive Growth** | Al-Amanah Shariah financing, BIMP-EAGA, green economy |

### 5 Critical Leverage Points (CLPs)

Each feature declares which leverage point(s) it serves:

| CLP | Focus | Systems Archetype |
|-----|-------|-------------------|
| **LP1** | Halal Certification System Integrity | Fixes that Fail |
| **LP2** | Infrastructure–Energy–Connectivity Nexus | Limits to Growth |
| **LP3** | Governance–Investor Confidence Feedback | Growth and Underinvestment |
| **LP4** | Islamic Finance Ecosystem Development | Shifting the Burden |
| **LP5** | Green Economy Revenue Framework | Tragedy of the Commons |

---

## Planning Modules

The workflow is a single continuous pipeline — each module consumes the previous module's outputs:

```
SWOT ──► Systems Thinking ──► Strategic Options ──► Balanced Scorecard ──► PAPs ──► MEL Dashboard
 (diagnose)    (understand)        (choose)            (translate)      (execute)    (monitor)
```

| Module | What it does |
|--------|--------------|
| **MEL Dashboard** | Eight key indicators, strategy map, 2026 priority actions, stakeholder validation, implementation roadmap and evidence |
| **SWOT Analysis** | 4-quadrant diagnostic with computed Relevance / Risk / Vulnerability indices and bulk factor import |
| **Systems Thinking** | Causal Loop Diagram editor: node/link canvas, reinforcing and balancing loop detection, systems archetypes, CLP linkage |
| **Strategic Options** | TOWS-derived strategic options (SO / WO / ST / WT) scored on the 7-criteria matrix |
| **Balanced Scorecard** | 4 perspectives (Financial → Stakeholders → Internal Process → Learning & Growth) with causal-chain visualization, objectives, KPIs, targets |
| **PAPs Management** | Programs / Activities / Projects tracking: budgets, timelines, status, responsible units |
| **Management Flight Simulator** | Policy levers and scenarios to 2035; also public at `/management-flight-simulator` |
| **Plan Generator** | Exports the plan as PDF, Word or Excel, by section |
| **Team Collaboration** | Real-time presence, activity timeline, shared learning resources |
| **Templates Library** | Pre-built BIRD plan templates (incl. the official sample plan) for one-click plan creation |
| **BIRD Assistant** | Answers questions in plain words, in the platform and on the public pages, from the BIRD data and the open plan. Explains what each KPI means, shows where a table or figure is, and answers any KPI for any province. Greets first, then offers questions to press. Runs in the browser ([how it works](DEVELOPER_DOCs.md#7-the-bird-assistant)) |
| **Navigation Tutorial** | Interactive guided tour of every module |
| **Admin Dashboard** | Visit analytics, user management, platform health (`/admin`, role-gated) |

---

## Architecture

### Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 · TypeScript · Vite 8 (SWC) |
| Styling | Tailwind CSS 3 · shadcn/ui (Radix) · Liquid Glass aesthetic |
| State | Custom strategic-plan store + React Query (server state) |
| Charts | Recharts 3 |
| Backend | Supabase — Auth · Postgres (RLS) · Realtime presence · Edge Functions (Deno) |
| Validation | Zod |
| Toasts | sonner |
| Monitoring | Sentry (optional, via `VITE_SENTRY_DSN`) |
| Assistant | Local knowledge engine over `corpus.json`, built from the report, registry and pages |
| Analytics | Google Tag Manager `GTM-PQK6K26M` |
| Deploy | Vercel (`vercel.json`): static site and SPA with security headers. `netlify.toml` is kept for the older address |

### Project Structure

```
bird-2035/
├── DEVELOPER_DOCs.md                   # Developer guide
├── index.html                          # SPA entry (SEO/OG/JSON-LD); served as /platform after build
├── netlify.toml                        # Netlify build (Node 22, npm) + headers + SPA fallback
├── vercel.json                         # Vercel build + headers
├── src/
│   ├── bird-assistant.ts               # BIRD Assistant for static pages → /bird-assistant.js
│   ├── App.tsx                         # Routes (/…module paths /admin /share/:shareId /validation-survey→ext)
│   ├── components/
│   │   ├── AppLayout.tsx               # Shell: sidebar/topbar routing, auth, plan switching
│   │   ├── theme-provider.tsx          # Dark, light or device theme (key: bird-theme)
│   │   ├── auth/                       # AuthModal, UserProfileModal (Supabase Auth)
│   │   ├── branding/                   # StratLogo, PlatformBadge
│   │   ├── settings/SettingsPage.tsx
│   │   ├── strategic/                  # ── Strat Planner Pro engine ──
│   │   │   ├── MELDashboard.tsx        # KPI command center (default view)
│   │   │   ├── SWOTAnalysis.tsx        # 4-quadrant diagnostic + RI/Risk/VI scoring
│   │   │   ├── SystemsThinking.tsx     # CLD canvas + archetype detection
│   │   │   ├── StrategicOptions.tsx    # TOWS options + 7-criteria scoring
│   │   │   ├── BalancedScorecard.tsx   # 4-perspective objectives & KPIs
│   │   │   ├── PAPsManagement.tsx      # Programs/Activities/Projects
│   │   │   ├── PlanExport.tsx          # Document export
│   │   │   ├── TeamCollaboration.tsx   # Presence, activity, resources
│   │   │   ├── TemplatesLibrary.tsx    # Plan templates
│   │   │   ├── NavigationTutorial.tsx  # Guided tour
│   │   │   ├── FloatingAIAssistant.tsx # BIRD Assistant chat window
│   │   │   ├── HeroSection.tsx         # Landing page
│   │   │   ├── ActivityTimeline.tsx    # Audit log
│   │   │   ├── Sidebar.tsx / Topbar.tsx
│   │   └── ui/                         # shadcn/ui component set
│   ├── contexts/AppContext.tsx         # UI state (active view, modals, sidebar)
│   ├── data/bird/                      # BEIE datasets: kpis, phases, clds, actions, corpus.json (generated)
│   ├── hooks/
│   │   ├── useStrategicPlan.ts         # Plan CRUD + Supabase sync + presence
│   │   ├── useAuth.ts                  # Auth session, roles (admin)
│   │   └── useBIRDData.ts              # BEIE dataset access
│   ├── lib/
│   │   ├── strategicPlanStore.ts       # Types, store, KPI/status enums
│   │   ├── formulas.ts                 # ── Exact BIRD formulas (see below) ──
│   │   ├── localKnowledgeEngine.ts     # BIRD Assistant: rules and exact answers
│   │   ├── dataGuide.ts                # BIRD Assistant: what the data means and where it is
│   │   ├── kpiPlaces.ts                # BIRD Assistant: any KPI for any place
│   │   ├── birdKpis.ts                 # BIRD Assistant: KPI names and number formats
│   │   ├── birdCorpus.ts               # BIRD Assistant: search over corpus.json
│   │   ├── templateData.ts             # Template → plan converter data
│   │   ├── bird-urls.ts                # Asset registries + external app URLs
│   │   ├── supabase.ts                 # Client + EDGE_FUNCTIONS registry
│   │   ├── api.ts / utils.ts / motion-shim.tsx
│   └── pages/                          # Index, AdminDashboard, SharedPlanView, NotFound
├── supabase/
│   ├── functions/
│   │   ├── ai-strategy-assistant/      # Online half of the assistant (used by the survey)
│   │   ├── strategic-planner-sync/     # Plan state sync (GET/POST/DELETE)
│   │   ├── email-notifications/        # Welcome & alert emails (Resend)
│   │   └── crm-dispatcher/             # CRM webhooks
│   └── migrations/                     # New files: YYYYMMDDHHMMSS_name.sql
├── docs/data/                          # Master KPI Registry workbook and locations
├── scripts/kpi-registry/build.py       # Workbook → dashboards and simulator data
├── scripts/kb/build.py                 # Report, registry and pages → corpus.json
└── public/                             # 30+ static pages (see Companion Apps)
```

### Data Flow

```
Strategic modules (React)
        │  plan mutations
        ▼
useStrategicPlan hook ──local──► localStorage (instant, offline-first)
        │
        ▼ sync
strategic-planner-sync Edge Function (JWT-authenticated)
        │
        ▼
Supabase Postgres (RLS: users see only their own plans)
        │
        ├──► Realtime presence ──► TeamCollaboration (who's online)
        ├──► activity log ───────► ActivityTimeline (audit trail)
        └──► shares and comments ──► TeamCollaboration

corpus.json + open plan ──► localKnowledgeEngine ──► BIRD Assistant (in the browser)
```

---

## BIRD Scoring Formulas

The platform uses exact BIRD formulas — never approximations (`src/lib/formulas.ts`):

| Index | Quadrant | Formula | Scale |
|-------|----------|---------|-------|
| **Relevance Index (RI)** | Strengths | `(Impact × Likelihood) / 5` | 1–5 |
| **Relevance Index (RI)** | Opportunities | `√(Impact × Likelihood)` | 1–5 |
| **Risk Index** | Weaknesses | `Impact × Likelihood` | 1–25 |
| **Vulnerability Index (VI)** | Threats | `(Impact² × Likelihood) / 25` | 1–5 |

Supporting methodologies: **7-Criteria Matrix** (strategy scoring), **BSC causal linkage weighting**, **IEDS sequencing**, **R/B loop auto-detection**.

---

## Getting Started

### Prerequisites

- Node.js **22 to 24** (`.nvmrc`; `@supabase/supabase-js` ≥ 2.110 requires Node ≥ 22)
- npm 10+ — **npm only**. Do not commit `yarn.lock` / `pnpm-lock.yaml`: Netlify runs Yarn if it finds one.

### Installation

```bash
git clone https://github.com/mtit-barmm/bird-2035.git
cd bird-2035
npm ci
```

### Running Locally

```bash
npm run dev          # http://localhost:8080
```

### Quality Checks & Build

```bash
npm run build        # production build → dist/
npm run typecheck    # tsc on tsconfig.app.json + tsconfig.node.json (0 errors expected)
npm run lint         # eslint (0 errors expected)
npm run preview      # serve the production build
```

---

## Environment Variables

Copy `.env example` to `.env.local` for development; in production set these in **Vercel → Project → Settings → Environment Variables**. A fallback for the public key of project `vlhhkrzvygabrcyuhoxd` is baked in, but production should set them explicitly.

| Variable | Purpose |
|----------|---------|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (`sb_publishable_…`, preferred) |
| `VITE_SUPABASE_ANON_KEY` | Legacy anon JWT (used if no publishable key is set) |
| `VITE_SUPABASE_FUNCTIONS_URL` | Optional Edge Functions base; defaults to `${VITE_SUPABASE_URL}/functions/v1` |
| `VITE_SENTRY_DSN` | Enable Sentry error monitoring when set |
| `VITE_BRAND_LOGO_URL` | Override the MTIT logo asset |
| `VITE_PWA_EXTERNAL_URL` | Override the PWA companion URL |

> **Security note:** publishable/anon keys are public-by-design and gated by Row Level Security. Never put `SUPABASE_SECRET_KEY` or a service-role key in a `VITE_` variable or in the host settings — this is a static SPA with no server. Edge Functions get `SUPABASE_URL`, keys and the JWKS URL injected automatically.

---

## Backend (Supabase)

### Edge Functions

| Function | Purpose |
|----------|---------|
| `ai-strategy-assistant` | Online half of the BIRD Assistant (Anthropic Claude). Used by the survey when local data has no answer; the platform does not call it |
| `strategic-planner-sync` | Plan persistence: GET full state, POST save, DELETE archive |
| `email-notifications` | Welcome emails, share notifications, KPI alerts (Resend) |
| `crm-dispatcher` | Outbound CRM webhook dispatch |

Merging a change to `supabase/functions/` or a new timestamped migration into `main` deploys it through `.github/workflows/upload-release-asset.yml`. That needs the GitHub secrets `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD`. Do not use `supabase db push`: the live migration history differs from the older files.

### Database

Migrations live in `supabase/migrations/`. All user tables enforce **Row Level Security** — users can only read/write their own plans; shared plans open at `/share/:shareId`.

---

## Deployment

**Vercel** (`vercel.json`) publishes `main` and makes a preview for each pull request. `netlify.toml` is also kept:

- Build: `npm ci` → `npm run build` → output `dist/`
- Home page: `public/roadmap.html` is served at `/` and the platform SPA at `/platform` (`scripts/postbuild-home.mjs` renames the built files; unknown paths fall back to `/platform.html`)
- Security headers (a CSP is pending an audit of inline/CDN assets)
- Node 22 (`NODE_VERSION` in `netlify.toml`, `.nvmrc`, `engines`)

Any static host (Netlify, Cloudflare Pages, GitHub Pages + SPA fallback) works identically — the app is a pure static build that talks to Supabase over HTTPS.

---

## Companion Apps & Static Pages

| Asset | URL / Path |
|-------|-----------|
| **Validation Survey** (standalone app) | [bird-validation-survey.mtit-barmm.com](https://bird-validation-survey.mtit-barmm.com) · [repo](https://github.com/mtit-barmm/bird-validation-survey) |
| Roadmap & KPI pages | `public/roadmap.html`, `public/kpi.html`, `public/dashboard.html` |
| Strategy documents | `public/action-plan.html`, `public/options.html`, `public/bangsamoro-investment-roadmap.html`, `public/report/` |
| Provincial outlooks | `public/{basilan, lanao-delsur, maguindanao-delnorte, maguindanao-delsur, sga, tawi-tawi}-outlook.html` |
| Maps and simulator | `public/bird-territorial-orchestration.html`, `public/management-flight-simulator.html` |
| Stakeholder tools | `public/actors-value-network.html`, `public/survey-dashboard.html`, `public/ieb.html`, `public/contact.html` |
| Guides | `public/user-manual.html`, `public/student-guide.html`, `public/resources.html`, `public/slides.html` |
| Policies (DPA 2012) | `public/privacy-policy.html`, `public/cookie-policy.html`, `public/terms-of-service.html` |

---

## Design System

| Token | Value | Usage |
|-------|-------|-------|
| Deep Green | `#022c22` / `#011a12` | Primary surfaces, shell |
| Gold | `#C9A84C` / highlight `#E8C560` | Accents, CTAs, borders |
| Text | `#ecfdf5` on dark | Primary text |
| Muted | `#64748b` | Secondary text |
| Typography | Cinzel (headers) · DM Sans (body) | — |

The UI follows a **Liquid Glass** aesthetic: glassmorphism cards, gold hairline borders (`#C9A84C/15–30`), deep-green backdrop blur, and the MTIT logo badge (`PlatformBadge`) on every screen. Dark is the default; the Topbar button and Settings, Theme switch to light or to the device's setting.

---

## Documentation

| Document | Content |
|----------|---------|
| [User manual](public/user-manual.html) | End-user guide for every module, with the BIRD Assistant built in |
| [DEVELOPER_DOCs.md](DEVELOPER_DOCs.md) | Architecture, data pipeline, assistant, backend and deployment |
| [docs/DATA_REGISTER.md](docs/DATA_REGISTER.md) | Agreed figures and their sources |
| [docs/VALIDATION.md](docs/VALIDATION.md) | How the figures were validated |

---

## Contributing

1. Fork the repo and create a feature branch (`feat/<module>-<change>`).
2. Keep formulas **exact** — scoring changes must reference `src/lib/formulas.ts`.
3. Declare the **CLP mapping** in component annotations for any new feature.
4. Run `npm run ci` (typecheck → lint → build) before opening a PR; GitHub Actions runs the same on every PR.
5. Never hardcode secrets — Edge Functions use Supabase environment secrets.

---

## License

MIT © **BOI-MTIT, BARMM** · Developed by **[ASilva Innovations](https://asilvainnovations.com)**

*Anchored on Moral Governance. Built for the Bangsamoro.*
