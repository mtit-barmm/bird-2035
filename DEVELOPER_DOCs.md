# BIRD 2026–2035: Developer Documentation

For people who maintain the platform. For how to *use* it, see the [user manual](public/user-manual.html), live at <https://bird2026-2035.mtit-barmm.com/user-manual>.

## Contents

1. [The system at a glance](#1-the-system-at-a-glance)
2. [Set up and run](#2-set-up-and-run)
3. [Pages and routes](#3-pages-and-routes)
4. [The strategy modules](#4-the-strategy-modules)
5. [Scoring formulas](#5-scoring-formulas)
6. [Where the data comes from](#6-where-the-data-comes-from)
7. [The BIRD Assistant](#7-the-bird-assistant)
8. [Backend: Supabase](#8-backend-supabase)
9. [Analytics and privacy](#9-analytics-and-privacy)
10. [Deployment](#10-deployment)
11. [Code shared with the survey repository](#11-code-shared-with-the-survey-repository)
12. [Common tasks](#12-common-tasks)
13. [Problems and fixes](#13-problems-and-fixes)

---

## 1. The system at a glance

| | Platform | Validation survey |
|---|---|---|
| Repository | `mtit-barmm/bird-2035` | `mtit-barmm/bird-validation-survey` |
| Address | <https://bird2026-2035.mtit-barmm.com> | <https://bird-validation-survey.mtit-barmm.com> |
| Purpose | Public roadmap pages and the planning app | 16-section stakeholder survey |
| Host | Vercel | Vercel |
| Backend | Supabase project `vlhhkrzvygabrcyuhoxd` | the same project |

```
docs/data/*.xlsx, *.csv, *.json          public/report/*.html, public/*.html
        │ scripts/kpi-registry/build.py            │
        ▼                                          │
public/data/bird-kpi-registry.json ───────┐        │
        │                                 ▼        ▼
        ▼                              scripts/kb/build.py
dashboards, KPI pages, simulator                   │
                                                   ▼
                                    src/data/bird/corpus.json
                                                   │
                                                   ▼
                               BIRD Assistant (runs in the browser)

React app ──► localStorage ──► strategic-planner-sync ──► Postgres (row level security)
```

The project has two kinds of page:

- **Static pages** in `public/`: the roadmap, dashboards, report, outlooks and user manual. Plain HTML with no build step.
- **The planning app** in `src/`: React 18, TypeScript, Vite 8, Tailwind CSS 3, shadcn/ui, Recharts 3 and React Query.

## 2. Set up and run

Needs Node.js 22 to 24 and npm 10 or later. Use npm only: a `yarn.lock` or `pnpm-lock.yaml` changes how the hosts install.

```bash
npm ci
npm run dev        # http://localhost:8080
npm run ci         # typecheck, lint and build: run before every pull request
npm run preview    # serve dist/ on port 4173
```

Browser variables are listed in `.env example`. Everything that starts with `VITE_` is readable by anyone, so never put a secret there.

The build makes `dist/`, then `scripts/postbuild-home.mjs` renames the app to `platform.html` and copies `roadmap.html` to `index.html`. That is why `/` is the roadmap and `/platform` is the app. In `npm run dev`, `/` is the app.

## 3. Pages and routes

App routes are declared in `src/App.tsx`; `AppLayout.tsx` picks the module.

| Route | Page |
|---|---|
| `/platform`, `/mel-dashboard` | MEL Dashboard |
| `/swot-analysis` | SWOT Analysis |
| `/systems-thinking` | Systems Thinking |
| `/strategy-matrix` | Strategic Options |
| `/balanced-scorecard` | Balanced Scorecard |
| `/paps-management` | PAPs Management |
| `/templates-library` | Templates Library |
| `/team-collaboration` | Team Collaboration |
| `/flight-simulator` | Management Flight Simulator |
| `/export-plan` | Plan Generator |
| `/settings` | Settings |
| `/admin` | Admin Dashboard: sign-ups, visits and plan changes across the platform, for platform administrators only |
| `/share/:shareId` | Shared plan, read only |
| `/auth/callback`, `/reset-password`, `/oauth/consent` | Sign-in pages |

`vercel.json` has `cleanUrls` on. Rewrites must point to `/platform`, not `/platform.html`.

## 4. The strategy modules

Each module reads what the one before it produced. All of them share one plan object, typed in `src/lib/strategicPlanStore.ts` and handled by `src/hooks/useStrategicPlan.ts`.

```
SWOT ► Systems Thinking ► Strategic Options ► Balanced Scorecard ► PAPs ► MEL Dashboard
```

| Module | File in `src/components/strategic/` |
|---|---|
| MEL Dashboard | `MELDashboard.tsx` |
| SWOT Analysis | `SWOTAnalysis.tsx` |
| Systems Thinking | `SystemsThinking.tsx`, `systems/` |
| Strategic Options | `StrategicOptions.tsx` |
| Balanced Scorecard | `BalancedScorecard.tsx` |
| PAPs Management | `PAPsManagement.tsx` |
| Templates, team, export | `TemplatesLibrary.tsx`, `TeamCollaboration.tsx`, `PlanExport.tsx` |
| BIRD Assistant | `FloatingAIAssistant.tsx`, `ChatText.tsx` |

**Saving.** A change goes to `localStorage` first, then to the `strategic-planner-sync` function when the user is signed in. The app keeps working offline.

**Leverage points.** Every new feature names the leverage point it serves (LP1 to LP5) in its component comment.

### Themes

- `theme-provider.tsx` holds the choice (dark, light, system) and puts the class `dark` or `light` on `<html>`. Dark is the default.
- Write components in the dark palette as usual. `theme-colors.mjs`, a PostCSS plugin, turns each color class into a variable and works out the light value. Dark output does not change.
- A color typed in JavaScript (a chart, an inline style) does not pass through the plugin. For text use `ink()` from `src/lib/ink.ts`; for diagrams use the `--sd-*` variables in `index.css`.
- Put the class `dark` on a section that must stay dark in both themes, such as the MEL Dashboard hero or the sign-in dialog.

### Languages

- `src/lib/i18n.ts` holds the choice (`bird-language` in the browser). Texts are written in English as `tr('English text')`, and `src/locales/fil.json` gives the Filipino for each. Part of a text that changes is `{name}`.
- Only the menus, sign-in, Settings and the notifications under the bell are translated. Planning screens, KPI names, the report, emails and Slack messages stay in English.
- Notifications are stored in English. The bell matches them to the entries that hold a `{name}`, so a change to a message in the database needs the same change in the language file.
- `npm run check:languages` fails if a text has no translation. To add a language, add its file and one line each in `LANGUAGES` and `TEXTS`.

## 5. Scoring formulas

They live in `src/lib/formulas.ts`. Never copy or approximate them elsewhere.

| Factor | Index | Formula | Range |
|---|---|---|---|
| Strength | Relevance Index | `(Impact × Likelihood) / 5` | 0.2–5 |
| Opportunity | Relevance Index | `√(Impact × Likelihood)` | 1–5 |
| Weakness | Risk Index | `Impact × Likelihood` | 1–25 |
| Threat | Vulnerability Index | `(Impact² × Likelihood) / 25` | 0.04–5 |

## 6. Where the data comes from

When two sources differ, the higher one in this list wins:

1. `docs/data/BIRD-Master-KPI-Registry-Integrated.xlsx`
2. `docs/DATA_REGISTER.md`, including its list of variants already corrected
3. The CSV files in `docs/data/`

| Output | Made by | Never edit by hand |
|---|---|---|
| `public/data/bird-kpi-registry.json`, the simulator's `kpiRegistry.ts` | `scripts/kpi-registry/build.py` | yes |
| `src/data/bird/corpus.json` | `scripts/kb/build.py` | yes |
| The generated block in `ai-strategy-assistant/index.ts` | `scripts/kb/build.py` | yes |

**The eight key indicators.** Every page that needs headline figures shows the eight indicators of the Executive Dashboard, never its own list. Their explanations are the `plain` texts, and the shared introduction and note are `keyIndicators`, both in `docs/data/bird-kpi-notes.json`. After a change, run `scripts/kpi-registry/build.py`, `scripts/report/kpi_rows.py` and `scripts/kb/build.py`, in that order.

- Public pages and slides: `<bird-dashboard brief></bird-dashboard>` with `assets/bird-dashboards.js`. Add `nosites` to leave out the mapped sites.
- Report pages: the blocks between `<!-- key-indicators:cards -->` or `<!-- key-indicators:rows -->` and `<!-- /key-indicators -->`, written by `kpi_rows.py`.
- BIRD Assistant: `keyIndicators` in `corpus.json`.

Hand-kept data in `src/data/bird/`: `actions.ts` (the ten 2026 actions), `clds.ts` (causal loops), `archetypeExplorer.ts`, `phases.ts`, `kpis.ts` and `roadmapMath.ts`. The knowledge build reads these too.

Validation survey results (August 2026, closed) are typed once, in `public/assets/bird-survey-results.js`. That element draws them on `survey-dashboard.html` and in Panel D of the MEL Dashboard. It makes no database call. If the report's survey figures change, change them there, and in the short fallback text on `survey-dashboard.html`.

BARMM here means five provinces, the Special Geographic Area and Cotabato City. Sulu and Isabela City are not part of it.

## 7. The BIRD Assistant

### Design

The assistant answers **in the browser, from local data**. On the platform, no question and no plan is sent to an AI service.

```
question
   │
   ▼
src/lib/localKnowledgeEngine.ts   askAssistant()
   │  tries in order: small talk and safety, the open plan, how-to guides,
   │  sums and scores, dataGuide() (below), exact look-ups (KPIs, provinces, actions, phases …)
   │     └─ src/lib/dataGuide.ts     what a KPI means, where a table or figure is, dashboards, slides
   │           └─ src/lib/kpiPlaces.ts   any KPI asked for any province, town or mapped site
   ▼
src/lib/birdCorpus.ts             answerFromCorpus(): ranked text search
   │
   ▼
{ text, prompts, found }          prompts = questions the reader can press next
   │
   ├─ platform:  found = false → says so plainly
   └─ survey:    found = false → asks the online function, and labels that answer
```

| File | Role |
|---|---|
| `src/lib/localKnowledgeEngine.ts` | Greeting, starter prompts, intent rules and exact answers |
| `src/lib/dataGuide.ts` | Interprets KPIs, and finds tables, figures, dashboards, slides and single numbers |
| `src/lib/kpiPlaces.ts` | Answers a KPI question about one place |
| `src/lib/birdKpis.ts` | Everyday names, number formats and small helpers for the 58 KPIs |
| `src/lib/birdCorpus.ts` | Loads `corpus.json` on first use and searches it |
| `src/data/bird/corpus.json` | Facts, report passages and structured data |
| `src/components/strategic/FloatingAIAssistant.tsx` | The chat window (`AssistantPanel`) and its button |
| `src/components/strategic/ChatText.tsx` | Shows bold, lists, tables and links safely |
| `src/bird-assistant.ts` | The same engine for static pages, built to `/bird-assistant.js` |
| `public/assets/assistant-chat.js` | The chat window on the public HTML pages |
| `docs/data/bird-kpi-guide.json` | Plain meaning of a KPI, and what to keep in mind when reading it |
| `src/lib/localStrategist.ts` | “Add from BIRD evidence” buttons inside the modules |
| `supabase/functions/ai-strategy-assistant/` | The online half, used by the survey |

### Rules for its language

- Greet first with “As-salamu alaykum”, then show questions the reader can press.
- Short sentences and everyday words. Explain a technical term the first time.
- Give a figure with its year and its source. Never guess one.
- General information only: no financial, legal or religious advice, and no promised returns.
- If the sources are silent, say so.
- A target is regional. For a province or town, say that first, give the figure as regional, then add what the sources hold for the place. Never divide a regional target between provinces.
- A yearly value is a planning value, never a result.

### Update its knowledge

```bash
pip install beautifulsoup4 openpyxl
python3 scripts/kb/build.py          # rebuild
python3 scripts/kb/build.py --check  # fails if the committed file is out of date
```

It reads the registry data, the location CSV, the KPI guide, the data register, the report, the public pages, the territorial map, the notes in `slides.html`, and the loop, model and Tawi-Tawi guides in `docs/`. The header of the script lists every source. Working papers with open questions, such as `docs/research/bpda-knowledge-portal.md`, are left out.

Run it after any change to one of these sources or `src/data/bird/*.ts`. Then copy the shared files to the survey repository (section 11).

To add an exact answer or a how-to, add a rule in `localKnowledgeEngine.ts`. Every prompt it offers must itself have an answer.

### The public pages

`public/assets/site-chrome.js` loads `assistant-chat.js`, so every page with the site menu has the assistant. A new page gets it by loading `site-chrome.js`. The chat is drawn in a shadow root, downloads the engine only when a reader opens it, and passes the page address, so the first questions fit the page. `pageStarters()` in `dataGuide.ts` sets those questions.

It stays off `slides.html`, which fills the screen, and off `user-manual.html`, which has its own chat window.

### Light and dark on the public pages

`public/assets/theme.js` gives every public page and report page both themes from the one palette it was written in. It reads the page's CSS in the browser and adds the other theme's colors after it. The choice is the platform's own (`bird-theme`). `site-chrome.js` draws the button in the menu bar.

- A new page needs `<script src="assets/theme.js"></script>` at the end of `<head>`, without `defer`. Add `data-native="light"` if the page is designed in light.
- `data-native="own"` is for a page with its own theme CSS and button, such as `bird-territorial-orchestration.html`.
- `data-theme-keep` on an element keeps it as designed in both themes.
- Nothing applies to print, so PDF output does not change. `slides.html` does not load the file.
- Do not add this through `scripts/site-chrome/apply.py`, which would bring back older menus.

### Use it in your own page code

```js
const ai = await import('/bird-assistant.js');
const reply = await ai.askAssistant({ query: 'What is BIRD?' });
element.innerHTML = ai.answerToHtml(reply.text);   // text is escaped first
```

`public/user-manual.html` is a working example. The file exists only after a build, so it does not load in `npm run dev`.

### The online function

`ai-strategy-assistant` calls the Anthropic Messages API. It owns its instructions: a system prompt sent by a browser is ignored. It accepts the survey's address and any in `EXTRA_ALLOWED_ORIGINS`, limits the number of requests, and does not look up or store plans. Do not add the platform's address, because the platform assistant is local by design.

## 8. Backend: Supabase

| Function | Purpose | Secrets |
|---|---|---|
| `strategic-planner-sync` | Loads, saves and archives plans | |
| `ai-strategy-assistant` | Online half of the assistant | `ANTHROPIC_API_KEY`, `IP_HASH_SALT`, `EXTRA_ALLOWED_ORIGINS` (optional) |
| `email-notifications` | Welcome email, only for the signed-in person | `RESEND_API_KEY`, `FROM_EMAIL`, `SITE_URL` |
| `send-notification-emails` | Sends the emails the database has queued. Takes no input. | `RESEND_API_KEY`, `FROM_EMAIL`, `SITE_URL` |
| `crm-dispatcher` | Sends contacts to the CRM | `CRM_API_KEY`, `CRM_BUILDER_URL`, `CRM_PROJECT_ID` |

- Secrets are set in Supabase under **Edge Functions → Secrets**. Supabase adds `SUPABASE_URL` and its keys by itself.
- `ai-strategy-assistant` runs with JWT verification **off**, because survey visitors have no account. Keep it off when you deploy.
- In a function, check a user with `getUser(token)`. `getSession()` is always empty there.
- Database functions run with an empty `search_path`, so write `public.table_name` in full.
- User tables have row level security. A person reads only their own plans and those shared with them.

**Teams, sharing and notifications** (`20261223170000_teams_sharing_notifications.sql`). People join a team or open a plan only by accepting an invitation (`team_invitations`, `respond_to_invitation`). `share_links` holds public links; `get_plan_by_link` returns the plan without email addresses. Database triggers write `user_notifications`: comments, team shares, and a KPI turning `at-risk` or `delayed` when `strategic_planner_state` is saved. `pg_cron` creates the weekly digest (Mondays 8 AM Manila) and calls `send-notification-emails` every five minutes. Queued emails older than two days are never sent.

**Slack and Zapier** (`20261224020000_slack_zapier.sql`). A trigger on `user_notifications` posts each one to the person's webhook through `pg_net`. The address is a secret: `user_webhooks` has no client access, and `my_webhooks()` returns only the result of the last send. A check on the table allows only the official Slack and Zapier addresses.

**Two-factor authentication.** `bird_session_ok()` is false when the account has a verified authenticator and the session has not passed it. The `second_step_required` policy applies it to every table with personal work, so give any new table of that kind the same policy, and call it in new `security definer` functions. To help someone who lost their phone, confirm who they are, then delete their row in `auth.mfa_factors` in the Supabase SQL editor.

**Administrators.** A platform administrator is an email in the `admins` table, added in the Supabase dashboard (Table Editor → `admins`). It counts only after that person confirms the address. `bird_is_admin()` decides, for the app and the access rules alike. A team admin is different: that is `organization_members.role`, for one organization, and it does not open `/admin`.

**Migrations.** Name each new file `YYYYMMDDHHMMSS_what_it_does.sql` in `supabase/migrations/`. Do not run `supabase db push`: the live history does not match the older files in that folder.

## 9. Analytics and privacy

- Google Tag Manager loads near the top of `<head>` in `index.html` and the public pages. The platform uses container `GTM-PQK6K26M`; the survey uses `GTM-N4JV36H6`. Add new tags in Tag Manager, not in the pages.
- Pages also load the GA4 tag `G-2CNG7D15Q7` directly. Do not add the same GA4 tag to the container, or visits count twice.
- Vercel Web Analytics: `src/App.tsx` for the platform, `public/assets/site-chrome.js` for the public pages. Both remove queries, hashes and share links from addresses first (`src/lib/analytics.ts`). It must also be switched on in the Vercel project.
- `public/cookie-policy.html` and `public/privacy-policy.html` describe all three. Update them when tracking changes (Data Privacy Act of 2012).

## 10. Deployment

1. Open a pull request. Vercel makes a preview.
2. Merge into `main`. Vercel publishes the site.
3. If the merge changed `supabase/functions/` or added a migration, the **Upload files to a pull request** workflow updates Supabase. It needs the GitHub secrets `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD`. It deploys only what changed and keeps each function's JWT setting.

To run step 3 by hand: **Actions → Upload files to a pull request → Run workflow**, and name the functions.

## 11. Code shared with the survey repository

These files must be the same in both repositories. Change them here, then copy them.

```
src/bird-assistant.ts
src/components/strategic/FloatingAIAssistant.tsx
src/components/strategic/ChatText.tsx
src/lib/localKnowledgeEngine.ts
src/lib/dataGuide.ts
src/lib/kpiPlaces.ts
src/lib/birdKpis.ts
src/lib/birdCorpus.ts
src/lib/formulas.ts
src/data/bird/corpus.json
supabase/functions/ai-strategy-assistant/index.ts
```

`public/assets/assistant-chat.js` is also the same file, but in the survey it is `public/assistant-chat.js`, because that site keeps `/assets/` in browsers for a year.

Both repositories deploy to the same Supabase project, so an older copy of the function in one can overwrite the newer one.

## 12. Common tasks

| Task | How |
|---|---|
| Change a KPI figure | Edit the workbook, then run `scripts/kpi-registry/build.py` and `scripts/kb/build.py` |
| Add a starter question | `STARTERS` in `localKnowledgeEngine.ts`, or `pageStarters()` in `dataGuide.ts` for a public page |
| Change how a KPI is explained | `docs/data/bird-kpi-guide.json`, then run `scripts/kb/build.py` |
| Change the online model | `ai-strategy-assistant/index.ts`, in both repositories |
| Add an app page | Route in `App.tsx`, view in `AppLayout.tsx`, item in `Sidebar.tsx` |
| Add a public page | HTML file in `public/`, with the Tag Manager snippet and the site menu, which also adds the assistant |

Do not run `scripts/site-chrome/apply.py` or `scripts/report/compile.py`. Both overwrite newer work in the pages.

## 13. Problems and fixes

| Problem | Likely cause |
|---|---|
| App routes give 404 | A rewrite points to `/platform.html` instead of `/platform` |
| Assistant says it could not load the data | The `corpus` chunk did not download; check the network tab |
| Survey assistant never answers unusual questions | `ANTHROPIC_API_KEY` is not set, or the site address is not allowed |
| New sign-ups fail | A trigger function uses a table name without `public.` |
| "cannot add `presence` callbacks … after `subscribe()`" | A component calls `useStrategicPlan()` again. Only `AppLayout` may call it; pass plans and actions down as props |
| Plans do not reach the cloud | The user is signed out, or `strategic-planner-sync` is not deployed |
| Function changes do not go live | The two GitHub secrets in section 10 are missing |
