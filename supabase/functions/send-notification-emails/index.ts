// BIRD 2026–2035 · send-notification-emails
// Sends the emails that the database has queued (see migration 20261223170000).
// It takes no input: recipients and wording come only from the database, so a
// caller cannot choose who gets an email or what it says. Called every five
// minutes by pg_cron, and by the app right after an invitation or a comment.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, x-client-info, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') ?? 'noreply@mtit-barmm.com';
const SITE_URL = (Deno.env.get('SITE_URL') ?? 'https://bird2026-2035.mtit-barmm.com').replace(/\/+$/, '');

const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...CORS } });

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

interface Queued { source: string; id: string; email: string; title: string; message: string; link: string | null }

function html(q: Queued): string {
  const url = SITE_URL + (q.link?.startsWith('/') ? q.link : '/platform');
  const footer = q.source === 'invitation'
    ? 'If you did not expect this invitation, you can ignore this email.'
    : `You can turn these emails off in <a href="${SITE_URL}/settings" style="color:#C9A84C;">Settings, Notifications</a>.`;
  return `<!DOCTYPE html><html lang="en"><body style="margin:0;background:#011a12;font-family:Arial,sans-serif;">
<div style="max-width:560px;margin:0 auto;padding:32px 16px;"><div style="background:#022c22;border:1px solid #6b5d30;border-radius:16px;padding:32px;">
<p style="color:#C9A84C;font-size:12px;font-weight:bold;margin:0 0 16px;">BIRD 2026–2035 · BOI-MTIT, BARMM</p>
<h1 style="color:#E8C560;font-size:22px;margin:0 0 12px;">${esc(q.title)}</h1>
<p style="color:#ecfdf5;font-size:15px;line-height:1.6;margin:0 0 24px;">${esc(q.message)}</p>
<a href="${esc(url)}" style="display:inline-block;background:#C9A84C;color:#022c22;font-weight:bold;text-decoration:none;border-radius:10px;padding:12px 24px;">Open BIRD</a>
<p style="color:#a3bfb3;font-size:12px;line-height:1.5;margin:28px 0 0;">${footer}</p></div></div></body></html>`;
}

async function send(q: Queued): Promise<boolean> {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${RESEND_API_KEY}`, 'Idempotency-Key': q.id },
      body: JSON.stringify({ from: `BIRD 2026–2035 <${FROM_EMAIL}>`, to: [q.email], subject: q.title.replace(/[\r\n]+/g, ' '), html: html(q) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error('[send-notification-emails] Resend answered', res.status, (await res.text()).slice(0, 200));
    return res.ok;
  } catch (e) {
    console.error('[send-notification-emails]', e instanceof Error ? e.message : String(e));
    return false;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ success: false, error: 'Method not allowed' }, 405);
  // Leave the queue alone until the key exists; items older than two days are never sent.
  if (!RESEND_API_KEY) return json({ success: true, skipped: true, reason: 'Email service not configured' });

  const { data, error } = await supabase.rpc('claim_notification_emails', { p_limit: 20 });
  if (error) {
    console.error('[send-notification-emails] claim failed:', error.message);
    return json({ success: false, error: 'Internal error' }, 500);
  }
  for (const q of (data ?? []) as Queued[]) {
    const sent = await send(q);
    const { error: finishError } = await supabase.rpc('finish_notification_email', { p_source: q.source, p_id: q.id, p_sent: sent });
    if (finishError) console.error('[send-notification-emails] finish failed:', finishError.message);
    await new Promise((r) => setTimeout(r, 550)); // Resend allows two requests a second
  }
  return json({ success: true });
});
