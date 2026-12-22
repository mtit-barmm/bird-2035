# LEDIPO Consultation · Apps Script backend

Backend for `public/lidepo-consultation.html`: the live voting and results page for the BIRD 2026–2035 roadmap review at the LEDIPO Training, Davao City, 14 December 2026.

It stores answers in the Google Sheet **LIDEPO_Consultation Responses** (tabs `Responses`, `State`, `Log`, `README`) and serves live results to phones and the presenter screen.

## Set up (about 5 minutes, once)

1. Open the sheet → **Extensions → Apps Script**. Delete the sample code, paste `Code.gs` from this folder, and save.
2. **Project Settings** (gear icon) → **Script properties** → add `ADMIN_PIN` with the facilitator PIN. Do not write the PIN in the sheet.
3. In the editor, choose `setupSheets` and press **Run**. Approve the permission prompt. The function only adds missing tabs or headers and never deletes data.
4. **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**. Copy the web app URL (it ends in `/exec`).
5. Put the URL in `CONFIG.API_URL` in `public/lidepo-consultation.html` and push, so the QR code carries a short link. As a fallback, open `lidepo-consultation.html#admin`, paste the URL under **Data connection** and press **Save and test**. The page then adds the URL to the participant link it copies.
6. Rehearse with two phones, then in `#admin` unlock with the PIN and use **Archive and clear** (type `RESET LEDIPO14`).

After editing `Code.gs`, use **Deploy → Manage deployments → Edit → Version: New version**. The URL stays the same.

If "Anyone" is missing in step 4, your Google Workspace admin blocks public web apps. Deploy from a personal Google account that owns a copy of the sheet, or ask the admin to allow it.

## Question context

Each question shows the roadmap facts a participant needs for their territory: role, anchor, economy and cluster strength; the raw material, processing gap and value-chain options (Chapter 2, Tables 2-12, 2-13 and 2-17); the masterplan sites with status and source; and the official list of cities and municipalities. Links open the matching slide, the provincial outlook and the 3D map.

This context is generated from the repo's own data, not typed into the page:

```bash
python3 scripts/lidepo-consultation-data.py --write   # rebuilds the #ctxData block in public/lidepo-consultation.html
```

Sources: `public/assets/barmm_3d_map.csv`, the `#terrData` block in `public/slides.html`, and the Chapter 2 tables transcribed in the script. Rerun it after any of these change.

The question items and their rules live in `QUESTIONS` in `Code.gs`. Multi-select questions send one 0/1 flag per option: **R5** (`m0`…`m6`, in the order of the page's MISSED list; `m6` is "Nothing major" and is exclusive) and **C1** (`A1`…`A5`, `none`). R5 still accepts the earlier single-choice item `score`. When they change, paste the new `Code.gs` and publish a **new version** of the existing deployment, or the web app will reject the new items.

## Page views

| URL | Who | What |
| --- | --- | --- |
| `lidepo-consultation.html` | Participants | Join (anonymous), then answer the question the facilitator opens |
| `lidepo-consultation.html#present` | Projector | Live results; keys ← → browse, L follow live, S synthesis, Q big QR, F full screen |
| `lidepo-consultation.html#admin` | Facilitator | Data connection, PIN unlock, question control, paced or own-pace mode, close questions, countdown, paper sheets, CSV export, archive and clear |

Without a web app URL the page runs in **this-device mode**: answers stay in the browser and tabs on the same device stay in sync. Use it for rehearsal only.

## API

| Call | Purpose |
| --- | --- |
| `GET ?action=state&session=LEDIPO14` | Facilitator state: `current_q`, `mode`, `show_results`, `closed`, `timer_end` |
| `GET ?action=results&session=LEDIPO14` | Latest answer per participant × question × item, counts by territory and channel. Participants appear as an index, never the device ID |
| `POST {action:'submit', participant, channel, profile, answers}` | Appends rows. Validates question IDs, items, scores, choices and text length; rejects closed questions |
| `POST {action:'admin', pin, op, args}` | `check`, `set_state`, `export`, `reset` (archives to a hidden tab, then clears) |

POST bodies are sent as `text/plain` JSON to avoid a CORS preflight.

## Safeguards

- PIN in Script properties only; five wrong PINs lock admin calls for 10 minutes.
- Text starting with `=`, `+`, `-` or `@` is stored as text, so it cannot run as a formula.
- Writes use `LockService`; state and results are cached for 3–4 seconds so polling scales to a ballroom.
- No names, phone numbers or emails are collected (Data Privacy Act of 2012). Territory, respondent type, sector and an optional LGU name are the only profile fields.
- Phones queue answers offline and resend them when the signal returns.

## Capacity

Phones poll state every 5–6.5 seconds and results only after answering; the presenter polls every 3 seconds. With 80 phones that is roughly 15 short requests a second, each served from cache. Apps Script allows 30 simultaneous executions per script, so keep one presenter screen open, not several.

## Tests

`test/gas.test.cjs` runs `Code.gs` in Node against in-memory stand-ins for the Google services:

```bash
cd apps-script/lidepo-consultation && node test/gas.test.cjs
```

`test/gas-mock.cjs` can also serve the real backend logic on a local port for browser testing: `PORT=8790 node test/gas-mock.cjs`.
