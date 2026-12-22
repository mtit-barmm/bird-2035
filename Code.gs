/**
 * BIRD 2026–2035 · LEDIPO Public Consultation · Apps Script web app
 * ------------------------------------------------------------------
 * Bound to the spreadsheet "LIDEPO_Consultation Responses"
 * (tabs: Responses, State, Log, README). Serves the page
 * public/lidepo-consultation.html.
 *
 * Question items and their rules are listed in QUESTIONS below; they mirror the page's question set.
 * Multi-select questions send one 0/1 flag per option: R5 (m0…m6) and C1 (A1…A5, none).
 *
 * Endpoints (all return JSON):
 *   GET  ?action=state&session=LEDIPO14     → current facilitator state
 *   GET  ?action=results&session=LEDIPO14   → latest answer per participant × question × item
 *   POST {action:'submit', session, participant, channel, profile:{…}, answers:[…]}
 *   POST {action:'admin',  session, pin, op, args}   op = check | set_state | export | reset
 *
 * Security
 *   - The facilitator PIN lives in Script properties as ADMIN_PIN, never in the sheet or the page.
 *   - Five wrong PINs lock admin calls for 10 minutes.
 *   - Every text cell that starts with = + - @ is prefixed with an apostrophe (no formula injection).
 *   - Question IDs, items, scores and text length are validated server-side.
 *   - No names, emails or phone numbers are collected (Data Privacy Act of 2012).
 */

const TAB = { RESP: 'Responses', STATE: 'State', LOG: 'Log' };
const HEADERS = ['received_at','session','participant','channel','respondent_type','territory','lgu','sector','question','item','score','text','client_at'];
const DEFAULT_SESSION = 'LEDIPO14';

// Question register: id → items, each with its own rule.
//   choice: text must be one of the listed choices · text: free text up to max · scale: 1–5, or a listed text such as "Not sure" · flag: 0 or 1
const R1_WHY = ['The role is right but too narrow', 'A different hub or anchor should lead', 'Our main value chain is missing', 'The order or timing is wrong', 'We should link to a different trade corridor', 'Other'];
const CONSTRAINTS = ['Power', 'Roads or ports', 'Permits and processing', 'Land tenure', 'Finance', 'Skills', 'Security', 'Other'];
const STAGES = ['Idea only', 'Site identified', 'Land status clear', 'Feasibility study done', 'Investor talks started', 'Already operating'];
const MISSED = ['A value chain or product', 'A project or site', 'A constraint we face', 'A partner or institution', 'A risk: conflict, climate or prices', 'A role or capacity of our LGU', 'Nothing major'];
const SCALE = { t: 'scale', min: 1, max: 5, texts: ['Not sure'] };
const FLAG = { t: 'flag' };
const QUESTIONS = {
  W0: { text: { t: 'text', max: 40 } },
  R1: { score: { t: 'choice', choices: ['Yes', 'Partly', 'No'] }, why: { t: 'choice', choices: R1_WHY }, note: { t: 'text', max: 160 } },
  R2: { score: { t: 'text', max: 120 }, other: { t: 'text', max: 120 } },   // options are territory-specific, shown from the page's context data
  R3: { score: { t: 'choice', choices: CONSTRAINTS }, other: { t: 'text', max: 120 } },
  R4: { site: { t: 'text', max: 200 }, stage: { t: 'choice', choices: STAGES }, other: { t: 'text', max: 160 } },
  // R5 is multi-select: one 0/1 flag per MISSED option (m0…m6, same order as MISSED; m6 = "Nothing major").
  // "score" stays valid so rows sent by the earlier single-choice page are still accepted and counted.
  R5: { m0: FLAG, m1: FLAG, m2: FLAG, m3: FLAG, m4: FLAG, m5: FLAG, m6: FLAG, score: { t: 'choice', choices: MISSED }, text: { t: 'text', max: 160 } },
  P1: { score: SCALE }, P2: { score: SCALE }, P3: { score: SCALE }, P4: { score: SCALE }, P5: { score: SCALE }, P6: { score: SCALE },
  C1: { A1: FLAG, A2: FLAG, A3: FLAG, A4: FLAG, A5: FLAG, none: FLAG }
};
const TERRITORIES = ['Maguindanao del Norte','Maguindanao del Sur','Lanao del Sur','Basilan','Tawi-Tawi','Special Geographic Area','Cotabato City','Outside BARMM'];
const TYPES = ['LEDIPO','Other LGU official','MTIT-BOI or BARMM ministry','National agency','Private sector','Academe or civil society','Other'];
const SECTORS = ['Agriculture and fishery','Halal industry','Tourism','Energy','Infrastructure and logistics','Finance','Trade and services','General or cross-sector'];
const MAX_ANSWERS_PER_CALL = 40;
const CACHE_STATE_S = 4;
const CACHE_RESULTS_S = 3;

/* ============================== HTTP ============================== */

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    const session = cleanSession_(p.session);
    if (p.action === 'state') return json_({ ok: true, state: getState_(), server_time: new Date().toISOString() });
    if (p.action === 'results') return json_(getResults_(session));
    if (p.action === 'ping') return json_({ ok: true, server_time: new Date().toISOString() });
    return json_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    log_('error', 'doGet ' + (p.action || ''), String(err));
    return json_({ ok: false, error: 'server_error' });
  }
}

function doPost(e) {
  let body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { return json_({ ok: false, error: 'bad_json' }); }
  try {
    if (body.action === 'submit') return json_(submit_(body));
    if (body.action === 'admin') return json_(admin_(body));
    return json_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    log_('error', 'doPost ' + (body.action || ''), String(err));
    return json_({ ok: false, error: 'server_error' });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ============================== STATE ============================== */

function getState_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('state');
  if (hit) return JSON.parse(hit);
  const sh = sheet_(TAB.STATE);
  const vals = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 2).getValues();
  const kv = {};
  vals.forEach(function (r) { if (r[0]) kv[String(r[0]).trim()] = r[1]; });
  const state = {
    session: String(kv.session || DEFAULT_SESSION),
    current_q: String(kv.current_q || 'W0'),
    mode: kv.mode === 'self' ? 'self' : 'paced',
    show_results: String(kv.show_results).toUpperCase() !== 'FALSE',
    closed: String(kv.closed || '').split(',').map(function (s) { return s.trim(); }).filter(String),
    timer_end: kv.timer_end ? String(kv.timer_end) : '',
    updated_at: kv.updated_at ? String(kv.updated_at) : ''
  };
  cache.put('state', JSON.stringify(state), CACHE_STATE_S);
  return state;
}

function setState_(changes) {
  const sh = sheet_(TAB.STATE);
  const last = Math.max(sh.getLastRow(), 1);
  const vals = sh.getRange(1, 1, last, 2).getValues();
  const rowOf = {};
  vals.forEach(function (r, i) { if (r[0]) rowOf[String(r[0]).trim()] = i + 1; });
  const allowed = { current_q: 1, mode: 1, show_results: 1, closed: 1, timer_end: 1 };
  const meaning = { timer_end: 'ISO time when the on-screen countdown ends; empty = no timer' };
  Object.keys(changes).forEach(function (k) {
    if (!allowed[k]) return;
    let v = changes[k];
    if (k === 'current_q' && !QUESTIONS[v]) throw new Error('bad_question');
    if (k === 'mode') v = v === 'self' ? 'self' : 'paced';
    if (k === 'show_results') v = v ? 'TRUE' : 'FALSE';
    if (k === 'closed') v = (Array.isArray(v) ? v : String(v).split(',')).map(function (s) { return String(s).trim(); }).filter(function (s) { return QUESTIONS[s]; }).join(',');
    if (k === 'timer_end') v = v ? new Date(v).toISOString() : '';
    if (rowOf[k]) sh.getRange(rowOf[k], 2).setValue(v);
    else { sh.appendRow([k, v, meaning[k] || '']); rowOf[k] = sh.getLastRow(); }
  });
  const now = new Date().toISOString();
  if (rowOf.updated_at) sh.getRange(rowOf.updated_at, 2).setValue(now); else sh.appendRow(['updated_at', now, 'Set by the script on every change']);
  CacheService.getScriptCache().remove('state');
  return getState_();
}

/* ============================== SUBMIT ============================== */

function submit_(body) {
  const state = getState_();
  const session = cleanSession_(body.session);
  if (session !== state.session) return { ok: false, error: 'wrong_session', state: state };

  const participant = String(body.participant || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (participant.length < 8) return { ok: false, error: 'bad_participant' };
  const channel = body.channel === 'paper' ? 'paper' : 'app';
  const prof = body.profile || {};
  const profile = {
    respondent_type: pick_(prof.respondent_type, TYPES),
    territory: pick_(prof.territory, TERRITORIES),
    lgu: safeText_(prof.lgu, 80),
    sector: pick_(prof.sector, SECTORS)
  };

  const answers = Array.isArray(body.answers) ? body.answers.slice(0, MAX_ANSWERS_PER_CALL) : [];
  if (!answers.length) return { ok: false, error: 'no_answers' };

  const rows = [];
  const now = new Date();
  for (let i = 0; i < answers.length; i++) {
    const a = answers[i] || {};
    const q = String(a.q || '');
    const def = QUESTIONS[q];
    if (!def) return { ok: false, error: 'bad_question', q: q };
    if (state.closed.indexOf(q) >= 0) return { ok: false, error: 'closed', q: q, state: state };
    const item = String(a.item || Object.keys(def)[0]);
    const rule = def[item];
    if (!rule) return { ok: false, error: 'bad_item', q: q, item: item };
    const hasScore = !(a.score === null || a.score === undefined || a.score === '');
    let score = hasScore ? Number(a.score) : '';
    let text = safeText_(a.text, rule.t === 'text' ? rule.max : 160);   // rule.max is a score bound for scales, not a length
    if (rule.t === 'scale') {
      if (hasScore) {
        if (!isFinite(score) || Math.round(score) !== score || score < rule.min || score > rule.max) return { ok: false, error: 'bad_score', q: q };
        text = '';
      } else if (rule.texts.indexOf(text) < 0) return { ok: false, error: 'bad_score', q: q };
    } else if (rule.t === 'flag') {
      if (score !== 0 && score !== 1) return { ok: false, error: 'bad_score', q: q };
      text = '';
    } else {
      if (hasScore) return { ok: false, error: 'bad_score', q: q };
      if (rule.t === 'choice' && rule.choices.indexOf(text) < 0) return { ok: false, error: 'bad_choice', q: q, item: item };
      if (rule.t === 'text' && !text) return { ok: false, error: 'empty_text', q: q, item: item };
    }
    rows.push([now, session, participant, channel, profile.respondent_type, profile.territory, profile.lgu, profile.sector,
      q, item, score, text, safeText_(a.client_at, 40)]);
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return { ok: false, error: 'busy_retry' };
  try {
    const sh = sheet_(TAB.RESP);
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, HEADERS.length).setValues(rows);
  } finally {
    lock.releaseLock();
  }
  CacheService.getScriptCache().remove('results_' + session);
  return { ok: true, saved: rows.length, state: state };
}

/* ============================== RESULTS ============================== */

function getResults_(session) {
  const cache = CacheService.getScriptCache();
  const key = 'results_' + session;
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);

  const state = getState_();
  const sh = sheet_(TAB.RESP);
  const last = sh.getLastRow();
  const latest = {};          // participant|q|item → row
  const people = {};          // participant → {t, ty, ch}
  if (last > 1) {
    const vals = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
    for (let i = 0; i < vals.length; i++) {
      const r = vals[i];
      if (String(r[1]) !== session) continue;
      const pid = String(r[2]);
      latest[pid + '|' + r[8] + '|' + r[9]] = r;
      people[pid] = { t: String(r[5] || ''), ty: String(r[4] || ''), ch: String(r[3] || 'app') };
    }
  }
  const ids = Object.keys(people);
  const short = {};
  ids.forEach(function (pid, i) { short[pid] = i + 1; });   // anonymous index, not the device ID
  const rows = [];
  Object.keys(latest).forEach(function (k) {
    const r = latest[k];
    const pid = String(r[2]);
    rows.push([String(r[8]), String(r[9]), r[10] === '' ? null : Number(r[10]), unprefix_(String(r[11] || '')), short[pid], String(r[5] || ''), String(r[4] || '')]);
  });
  const byChannel = { app: 0, paper: 0 };
  const byTerritory = {};
  ids.forEach(function (pid) {
    byChannel[people[pid].ch === 'paper' ? 'paper' : 'app']++;
    const t = people[pid].t || 'Not given';
    byTerritory[t] = (byTerritory[t] || 0) + 1;
  });
  const out = { ok: true, state: state, participants: ids.length, by_channel: byChannel, by_territory: byTerritory, rows: rows, generated_at: new Date().toISOString() };
  const s = JSON.stringify(out);
  if (s.length < 95000) cache.put(key, s, CACHE_RESULTS_S);
  return out;
}

/* ============================== ADMIN ============================== */

function admin_(body) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('pin_fails') || 0);
  if (fails >= 5) return { ok: false, error: 'locked_try_later' };
  const pin = PropertiesService.getScriptProperties().getProperty('ADMIN_PIN');
  if (!pin) return { ok: false, error: 'pin_not_configured' };
  if (String(body.pin || '') !== String(pin)) {
    cache.put('pin_fails', String(fails + 1), 600);
    log_('admin', 'bad_pin', '');
    return { ok: false, error: 'bad_pin' };
  }
  cache.remove('pin_fails');
  const op = String(body.op || '');
  const args = body.args || {};
  const session = getState_().session;

  if (op === 'check') return { ok: true, state: getState_(), sheet_url: SpreadsheetApp.getActive().getUrl() };

  if (op === 'set_state') {
    let st;
    try { st = setState_(args); } catch (err) { return { ok: false, error: String(err.message || err) }; }
    cache.remove('results_' + session);
    log_('admin', 'set_state', JSON.stringify(args));
    return { ok: true, state: st };
  }

  if (op === 'export') {
    const sh = sheet_(TAB.RESP);
    const last = sh.getLastRow();
    const rows = last > 1 ? sh.getRange(2, 1, last - 1, HEADERS.length).getValues()
      .filter(function (r) { return String(r[1]) === session; })
      .map(function (r) { return r.map(function (v) { return v instanceof Date ? v.toISOString() : v; }); }) : [];
    log_('admin', 'export', rows.length + ' rows');
    return { ok: true, headers: HEADERS, rows: rows };
  }

  if (op === 'reset') {
    if (String(args.confirm || '') !== 'RESET ' + session) return { ok: false, error: 'confirm_required' };
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return { ok: false, error: 'busy_retry' };
    try {
      const ss = SpreadsheetApp.getActive();
      const sh = sheet_(TAB.RESP);
      const name = 'Archive ' + Utilities.formatDate(new Date(), 'Asia/Manila', 'yyyyMMdd-HHmm');
      const copy = sh.copyTo(ss).setName(name);
      copy.hideSheet();
      const last = sh.getLastRow();
      if (last > 1) sh.getRange(2, 1, last - 1, HEADERS.length).clearContent();
      cache.remove('results_' + session);
      log_('admin', 'reset', 'archived as ' + name);
      return { ok: true, archived_as: name };
    } finally {
      lock.releaseLock();
    }
  }
  return { ok: false, error: 'unknown_op' };
}

/* ============================== SETUP ============================== */

/** Run once from the editor. Creates any missing tab or header; never deletes data. */
function setupSheets() {
  const ss = SpreadsheetApp.getActive();
  const resp = ss.getSheetByName(TAB.RESP) || ss.insertSheet(TAB.RESP);
  if (resp.getLastRow() === 0) resp.appendRow(HEADERS);
  resp.setFrozenRows(1);
  const st = ss.getSheetByName(TAB.STATE) || ss.insertSheet(TAB.STATE);
  if (st.getLastRow() === 0) {
    st.getRange(1, 1, 8, 3).setValues([
      ['key', 'value', 'meaning'],
      ['session', DEFAULT_SESSION, 'Session code; rows from other sessions are ignored in the live results'],
      ['current_q', 'W0', 'Question shown to participants in paced mode'],
      ['mode', 'paced', 'paced = facilitator moves everyone together; self = participants answer at their own pace'],
      ['show_results', 'TRUE', 'TRUE = participants see live results after answering'],
      ['closed', '', 'Comma-separated question IDs that no longer accept answers'],
      ['timer_end', '', 'ISO time when the on-screen countdown ends; empty = no timer'],
      ['updated_at', '', 'Set by the script on every change']
    ]);
  }
  const lg = ss.getSheetByName(TAB.LOG) || ss.insertSheet(TAB.LOG);
  if (lg.getLastRow() === 0) lg.appendRow(['at', 'kind', 'what', 'detail']);
  if (!PropertiesService.getScriptProperties().getProperty('ADMIN_PIN')) {
    Logger.log('Set the Script property ADMIN_PIN before the session (Project Settings → Script properties).');
  }
  CacheService.getScriptCache().removeAll(['state', 'results_' + DEFAULT_SESSION]);
}

/* ============================== HELPERS ============================== */

function sheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('missing_tab_' + name);
  return sh;
}
function cleanSession_(s) { return String(s || DEFAULT_SESSION).replace(/[^A-Za-z0-9]/g, '').slice(0, 20) || DEFAULT_SESSION; }
function pick_(v, list) { v = String(v || ''); return list.indexOf(v) >= 0 ? v : ''; }
function safeText_(v, max) {
  let s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function unprefix_(s) { return /^'[=+\-@]/.test(s) ? s.slice(1) : s; }
function log_(kind, what, detail) {
  try {
    const lg = SpreadsheetApp.getActive().getSheetByName(TAB.LOG);
    if (lg) lg.appendRow([new Date(), kind, what, String(detail || '').slice(0, 500)]);
  } catch (e) { /* logging must never break a request */ }
}
