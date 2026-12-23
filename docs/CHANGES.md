# BIRD 2026-2035: changes, validation, deployment

## Changes (65 modified, 1 added, 1 deleted; full list below)
- Domain: bird-boi.mtit-barmm.com -> bird2026-2035.mtit-barmm.com (pages, SEO tags, sitemap, robots, app code, edge functions, email templates, generator scripts).
- asilvainnovations.github.io/BIRD-2026-2035 links -> the new domain.
- package.json: added homepage and repository (mtit-barmm/bird-2035).
- index.html: restored the hostname redirect map (the edited one compared hostnames with full URLs).
- src/main.tsx: Sentry environment back to import.meta.env.MODE (type error).
- src/App.tsx: loading title back to "BIRD 2026-2035".
- src/App.css: deleted (unused Vite starter CSS; importing it would distort the layout).
- eslint.config.js: ignore the script fragment scripts/beie/engine.body.js.
- public/assets/beie-engine.js: generated with scripts/beie/sync.py (the LIDEPO page loads it).
- public/kpi.html: fixed mobile/tablet overflow.
- public/lidepo-consultation.html: removed a dead URL shortening step.
- netlify.toml: 301 from /strategy-map(.html) to /mel-dashboard (already on Vercel).
- public/sitemap.xml: removed 3 entries for missing pages.
- src/components/ui, src/index.css, Tailwind config: reviewed, no change needed.

## Validation
- npm ci, typecheck, build: pass. Lint: 0 errors, 102 warnings.
- Model smoke test: pass with the project's local tsc on PATH (the newer global tsc here rejects the command).
- beie-engine.js sync check: pass.
- Old domain and old project-site links: none found.
- Width check (375/768/1440) on 7 pages, external requests blocked. Not a visual or functional review.
- Not run: component/browser integration tests, Netlify deploy, live Supabase.

## Open issues
- BLOCKER: public/assets/site-chrome.css, site-chrome.js, logos and report images are missing (list in MISSING_ASSETS.txt).
- Fixed 2026-12-23: survey-dashboard no longer reads survey_responses, so it cannot show respondent names or emails.
- Links to other projects (barmm-investment-roadmap, bird-validation-survey, strat-planner-pwa) left unchanged.
- Some links point to report pages that do not exist (executive-summary.html and others).

## Deployment
1. Add the missing assets to public/assets.
2. Commit on a branch in mtit-barmm/bird-2035, open a PR, check the Deploy Preview, merge.
3. Netlify: link that repo (npm ci && npm run build, publish dist); keep VITE_ variables set.
4. Netlify > Domain management: add bird2026-2035.mtit-barmm.com as primary; add the DNS CNAME it shows; wait for HTTPS. Keep the old domain as an alias so it redirects.
5. Supabase > Authentication > URL configuration: Site URL https://bird2026-2035.mtit-barmm.com; redirect URL https://bird2026-2035.mtit-barmm.com/**
6. Redeploy the edge functions (email-notifications, ai-strategy-assistant) and push email templates (scripts/push-email-templates.mjs).
7. Check Google OAuth origins and any custom CRM/webhook settings for the old domain.

## Files
M cld_archetypes.md
M docs/REPORT_STYLE.md
M docs/cld_archetypes.md
M eslint.config.js
M index.html
M netlify.toml
M package.json
M public/action-plan.html
M public/actors-value-network.html
A public/assets/beie-engine.js
M public/bangsamoro-investment-roadmap.html
M public/basilan-outlook.html
M public/bird-territorial-orchestration.html
M public/contact.html
M public/cookie-policy.html
M public/dashboard.html
M public/ieb.html
M public/kpi.html
M public/lanao-delsur-outlook.html
M public/lds-poa.html
M public/lidepo-consultation.html
M public/maguindanao-delnorte-outlook.html
M public/maguindanao-delsur-outlook.html
M public/options.html
M public/privacy-policy.html
M public/report/Chapter1.html
M public/report/Chapter2.html
M public/report/Chapter3.html
M public/report/Chapter4.html
M public/report/Chapter5.html
M public/report/Chapter6.html
M public/report/Chapter7.html
M public/report/Indexes.html
M public/report/integrated-report.html
M public/report/integrated.html
M public/report/strategic-dashboard.html
M public/resources.html
M public/roadmap.html
M public/robots.txt
M public/sga-outlook.html
M public/sitemap.xml
M public/slides.html
M public/student-guide.html
M public/survey-dashboard.html
M public/tawi-tawi-outlook.html
M public/tawi-tawi-validation-workshop.html
M public/terms-of-service.html
M public/user-manual.html
M scripts/apply_brand_refresh.py
M scripts/report/compile.py
M scripts/site-chrome/apply.py
D src/App.css
M src/App.tsx
M src/components/branding/PlatformBadge.tsx
M src/components/strategic/TeamCollaboration.tsx
M src/data/bird/corpus.json
M src/lib/supabase.ts
M src/main.tsx
M src/pages/OAuthConsent.tsx
M supabase/email-templates/confirmation.html
M supabase/email-templates/email_change.html
M supabase/email-templates/invite.html
M supabase/email-templates/magic_link.html
M supabase/email-templates/reauthentication.html
M supabase/email-templates/recovery.html
M supabase/functions/ai-strategy-assistant/index.ts
M supabase/functions/email-notifications/index.ts
