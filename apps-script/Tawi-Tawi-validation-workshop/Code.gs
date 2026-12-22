function myFunction() {
  
}
/**
 * BIRD 2026–2035 · Tawi-Tawi Validation Workshop — vote collector
 * Google Apps Script bound to the "Live Responses" spreadsheet.
 *
 * SET-UP (once, about 5 minutes)
 *  1. In the spreadsheet: Extensions → Apps Script. Replace Code.gs with this file. Save.
 *  2. Project Settings (gear) → Script properties → Add property:
 *        FACILITATOR_PIN = <your PIN>
 *  3. Run the function `setupSheets` once (Run ▶). Approve the permission prompt.
 *  4. Deploy → New deployment → type "Web app".
 *        Execute as: Me      Who has access: Anyone
 *     Copy the Web app URL (ends in /exec) and paste it into the workshop app (Admin → Data connection),
 *     or into CONFIG.API_URL at the top of tawi-tawi-validation-workshop.html.
 *  5. After any edit to this script: Deploy → Manage deployments → Edit → Version: New version.
 *
 * DATA MODEL: one row per participant × question × item (upserted).
 * Organisation (M3) is stored in the sheet but never returned to the room.
 */

const SESSION_CODE = 'TAWI28';
const PROVINCE = 'Tawi-Tawi';
const SOURCE = 'workshop_pulse';
const SHEET_RESP = 'Responses';
const SHEET_SESS = 'Session';
const HIDDEN_QUESTIONS = ['M3'];
const RESP_HEADERS = ['Submitted (PHT)', 'Updated (PHT)', 'Session', 'Participant ID', 'Channel',
  'Question', 'Item', 'Score', 'Text', 'Source', 'Province'];
const QUESTION_RE = /^M([1-9]|1[0-6])$/;
const ITEM_RE = /^[A-Za-z0-9_]{1,20}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* ---------------- HTTP entry points ---------------- */

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (String(p.session || '').toUpperCase() !== SESSION_CODE) return json_({ ok: false, error: 'unknown_session' });
    if (p.action === 'state') return json_({ ok: true, state: getState_() });
    if (p.action === 'results') return json_(Object.assign({ ok: true, state: getState_() }, getResults_()));
    return json_({ ok: true, service: 'BIRD Tawi-Tawi workshop collector', session: SESSION_CODE });
  } catch (err) {
    return json_({ ok: false, error: 'server_error', detail: String(err) });
  }
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_json' }); }
  try {
    if (String(body.session || '').toUpperCase() !== SESSION_CODE) return json_({ ok: false, error: 'unknown_session' });
    if (body.action === 'submit') return json_(submit_(body));
    if (body.action === 'admin') return json_(admin_(body));
    return json_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return json_({ ok: false, error: 'server_error', detail: String(err) });
  }
}

/* ---------------- Participant submission ---------------- */

function submit_(b) {
  const state = getState_();
  if (state.locked) return { ok: false, error: 'voting_closed' };
  if (!UUID_RE.test(String(b.participant || ''))) return { ok: false, error: 'bad_participant' };
  const channel = b.channel === 'paper' ? 'paper' : 'app';
  const answers = Array.isArray(b.answers) ? b.answers : [];
  if (!answers.length || answers.length > 25) return { ok: false, error: 'bad_answers' };

  const clean = [];
  for (const a of answers) {
    const q = String(a.q || ''), item = String(a.item || 'score');
    if (!QUESTION_RE.test(q) || !ITEM_RE.test(item)) return { ok: false, error: 'bad_question' };
    let score = '';
    if (a.score !== null && a.score !== undefined && a.score !== '') {
      score = Number(a.score);
      if (!(score >= 1 && score <= 5) || Math.round(score) !== score) return { ok: false, error: 'bad_score' };
    }
    let text = a.text == null ? '' : String(a.text).slice(0, 500).trim();
    if (/^[=+\-@]/.test(text)) text = "'" + text;           // block formula injection
    clean.push([q, item, score, text]);
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return { ok: false, error: 'busy_retry' };
  try {
    const sh = sheet_(SHEET_RESP);
    const last = sh.getLastRow();
    const index = {};
    if (last > 1) {
      const keys = sh.getRange(2, 4, last - 1, 4).getValues();   // D:G participant, channel, question, item
      keys.forEach((r, i) => { index[r[0] + '|' + r[2] + '|' + r[3]] = i + 2; });
    }
    const now = new Date();
    const appends = [];
    clean.forEach(([q, item, score, text]) => {
      const key = b.participant + '|' + q + '|' + item;
      if (index[key]) {
        sh.getRange(index[key], 2).setValue(now);
        sh.getRange(index[key], 5).setValue(channel);
        sh.getRange(index[key], 8, 1, 2).setValues([[score, text]]);
      } else {
        appends.push([now, now, SESSION_CODE, b.participant, channel, q, item, score, text, SOURCE, PROVINCE]);
      }
    });
    if (appends.length) sh.getRange(sh.getLastRow() + 1, 1, appends.length, RESP_HEADERS.length).setValues(appends);
    CacheService.getScriptCache().remove('results');
  } finally {
    lock.releaseLock();
  }
  return { ok: true, saved: clean.length };
}

/* ---------------- Results for the room (no IDs, no organisation) ---------------- */

function getResults_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('results');
  if (hit) return JSON.parse(hit);
  const sh = sheet_(SHEET_RESP);
  const last = sh.getLastRow();
  const rows = [], people = {}, byChannel = { app: {}, paper: {} };
  if (last > 1) {
    sh.getRange(2, 4, last - 1, 6).getValues().forEach(r => {   // D:I
      const [pid, channel, q, item, score, text] = r;
      if (!pid) return;
      people[pid] = 1;
      (byChannel[channel] || (byChannel[channel] = {}))[pid] = 1;
      if (HIDDEN_QUESTIONS.indexOf(q) >= 0) return;
      rows.push([q, item, score === '' ? null : Number(score), String(text || '').replace(/^'/, ''),
        hashPid_(pid)]);
    });
  }
  const out = {
    participants: Object.keys(people).length,
    by_channel: { app: Object.keys(byChannel.app || {}).length, paper: Object.keys(byChannel.paper || {}).length },
    rows: rows
  };
  const s = JSON.stringify(out);
  if (s.length < 90000) cache.put('results', s, 3);
  return out;
}

// Short one-way token so the room can cross-tabulate by sector without seeing participant IDs.
function hashPid_(pid) {
  const d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, pid + '|' + SESSION_CODE);
  return Utilities.base64EncodeWebSafe(d).slice(0, 10);
}

/* ---------------- Facilitator actions (PIN) ---------------- */

function admin_(b) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('pin_fails') || 0);
  if (fails >= 10) return { ok: false, error: 'pin_locked' };
  const pin = PropertiesService.getScriptProperties().getProperty('FACILITATOR_PIN');
  if (!pin) return { ok: false, error: 'pin_not_set' };
  if (String(b.pin || '') !== pin) {
    cache.put('pin_fails', String(fails + 1), 900);
    return { ok: false, error: 'bad_pin' };
  }
  cache.remove('pin_fails');
  const args = b.args || {};

  if (b.op === 'check') return { ok: true };

  if (b.op === 'set_state') {
    const allowed = { current_q: 1, mode: 1, locked: 1, show_results: 1 };
    const sh = sheet_(SHEET_SESS);
    const vals = sh.getRange(1, 1, sh.getLastRow(), 2).getValues();
    Object.keys(args).forEach(k => {
      if (!allowed[k]) return;
      let v = args[k];
      if (k === 'current_q' && v && !QUESTION_RE.test(String(v))) return;
      if (k === 'mode' && ['paced', 'self'].indexOf(v) < 0) return;
      if (k === 'locked' || k === 'show_results') v = v === true || v === 'true';
      const row = vals.findIndex(r => r[0] === k);
      if (row >= 0) sh.getRange(row + 1, 2).setValue(v);
    });
    const urow = vals.findIndex(r => r[0] === 'updated_at');
    if (urow >= 0) sh.getRange(urow + 1, 2).setValue(new Date());
    cache.remove('state');
    return { ok: true, state: getState_() };
  }

  if (b.op === 'export') {
    const sh = sheet_(SHEET_RESP);
    const last = sh.getLastRow();
    const rows = last > 1 ? sh.getRange(2, 1, last - 1, RESP_HEADERS.length).getDisplayValues() : [];
    return { ok: true, headers: RESP_HEADERS, rows: rows };
  }

  if (b.op === 'delete_participant') {
    const target = String(args.participant_id || '');
    if (!UUID_RE.test(target)) return { ok: false, error: 'bad_participant' };
    const lock = LockService.getScriptLock(); lock.waitLock(25000);
    try {
      const sh = sheet_(SHEET_RESP);
      const last = sh.getLastRow(); let n = 0;
      if (last > 1) {
        const ids = sh.getRange(2, 4, last - 1, 1).getValues();
        for (let i = ids.length - 1; i >= 0; i--) if (ids[i][0] === target) { sh.deleteRow(i + 2); n++; }
      }
      cache.remove('results');
      return { ok: true, deleted: n };
    } finally { lock.releaseLock(); }
  }

  if (b.op === 'reset') {
    if (args.confirm !== 'RESET ' + SESSION_CODE) return { ok: false, error: 'confirm_required' };
    const lock = LockService.getScriptLock(); lock.waitLock(25000);
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sh = sheet_(SHEET_RESP);
      const stamp = Utilities.formatDate(new Date(), 'Asia/Manila', 'yyyyMMdd-HHmm');
      sh.copyTo(ss).setName('Archive ' + stamp);              // archive first, never lose data
      const last = sh.getLastRow();
      if (last > 1) sh.getRange(2, 1, last - 1, RESP_HEADERS.length).clearContent();
      cache.remove('results');
      return { ok: true, archived_as: 'Archive ' + stamp };
    } finally { lock.releaseLock(); }
  }

  return { ok: false, error: 'unknown_action' };
}

/* ---------------- Session state ---------------- */

function getState_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('state');
  if (hit) return JSON.parse(hit);
  const vals = sheet_(SHEET_SESS).getDataRange().getValues();
  const st = {};
  vals.forEach(r => { if (r[0]) st[String(r[0])] = r[1]; });
  const out = {
    code: SESSION_CODE,
    title: st.title || 'BIRD 2026–2035 Tawi-Tawi Validation Workshop',
    current_q: st.current_q || 'M1',
    mode: st.mode === 'self' ? 'self' : 'paced',
    locked: st.locked === true || String(st.locked).toUpperCase() === 'TRUE',
    show_results: !(st.show_results === false || String(st.show_results).toUpperCase() === 'FALSE'),
    updated_at: st.updated_at ? new Date(st.updated_at).toISOString() : null
  };
  cache.put('state', JSON.stringify(out), 2);
  return out;
}

/* ---------------- Helpers ---------------- */

function sheet_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw new Error('Missing sheet: ' + name + '. Run setupSheets once.');
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor. Safe to re-run: it only adds missing headers and keys. */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const resp = ss.getSheetByName(SHEET_RESP) || ss.insertSheet(SHEET_RESP);
  if (resp.getRange(1, 1).getValue() !== RESP_HEADERS[0]) {
    resp.getRange(1, 1, 1, RESP_HEADERS.length).setValues([RESP_HEADERS]).setFontWeight('bold');
    resp.setFrozenRows(1);
  }
  const sess = ss.getSheetByName(SHEET_SESS) || ss.insertSheet(SHEET_SESS);
  const want = [['session_code', SESSION_CODE], ['title', 'BIRD 2026–2035 Tawi-Tawi Validation Workshop'],
    ['current_q', 'M1'], ['mode', 'paced'], ['locked', false], ['show_results', true], ['updated_at', new Date()]];
  const have = sess.getDataRange().getValues().map(r => r[0]);
  want.forEach(r => { if (have.indexOf(r[0]) < 0) sess.appendRow(r); });
  if (!PropertiesService.getScriptProperties().getProperty('FACILITATOR_PIN')) {
    throw new Error('Add the script property FACILITATOR_PIN (Project Settings → Script properties), then run setupSheets again.');
