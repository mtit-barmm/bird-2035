// ─────────────────────────────────────────────────────────────────────────────
// BIRD 2026–2035 · Supabase Client & Edge Function Service Layer
// Primary Supabase project: vlhhkrzvygabrcyuhoxd.supabase.co
// Edge functions hosted on: vlhhkrzvygabrcyuhoxd.supabase.co
// ─────────────────────────────────────────────────────────────────────────────

import { createClient } from '@supabase/supabase-js';

// ── Primary Supabase project (auth + data) ────────────────────────────────────
// Values come from VITE_ env vars (set them in Vercel → Project → Settings →
// Environment Variables). The fallbacks are the PUBLIC anon key of project
// vlhhkrzvygabrcyuhoxd (publishable key) — public by design, protected by RLS. Never put a
// service-role key here or in any VITE_ variable.
const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string) ||
  'https://vlhhkrzvygabrcyuhoxd.supabase.co';

// Accepts either the modern publishable key (sb_publishable_…, the name the
// Supabase dashboard now suggests) or the legacy anon JWT. Both are public.
const supabaseKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string) ||
  'sb_publishable_UP7B_YF2Id31a1t_UJABog_m9LRJK7l';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

// ── App origin ────────────────────────────────────────────────────────────────
// Origin used to build auth redirect URLs (Google OAuth, email confirmation,
// password recovery). Defaults to the origin the user is actually on, so local
// dev and Netlify/Vercel previews round-trip back to themselves. Set
// VITE_APP_URL (e.g. https://bird2026-2035.mtit-barmm.com) only to force a canonical
// origin. Every URL produced from this MUST be in Supabase → Authentication →
// URL Configuration → Redirect URLs.
export const getAppUrl = (): string => {
  const configured = (import.meta.env.VITE_APP_URL as string | undefined)?.trim();
  return (configured || window.location.origin).replace(/\/+$/, '');
};

// ── Supabase REST + Auth / OAuth 2.1 server endpoints ─────────────────────────
// REST (PostgREST) is what supabase.from() calls. The OAuth entries are what
// third-party apps use when this Supabase project acts as their OAuth 2.1 / OIDC
// provider; its consent screen is /oauth/consent (src/pages/OAuthConsent.tsx).
const SUPABASE_BASE = supabaseUrl.replace(/\/+$/, '');
export const SUPABASE_ENDPOINTS = {
  REST:            `${SUPABASE_BASE}/rest/v1/`,
  AUTH:            `${SUPABASE_BASE}/auth/v1`,
  OAUTH_AUTHORIZE: `${SUPABASE_BASE}/auth/v1/oauth/authorize`,
  OAUTH_TOKEN:     `${SUPABASE_BASE}/auth/v1/oauth/token`,
  JWKS:            `${SUPABASE_BASE}/auth/v1/.well-known/jwks.json`,
  OIDC_DISCOVERY:  `${SUPABASE_BASE}/auth/v1/.well-known/openid-configuration`,
} as const;

// ── Edge Function Endpoints ───────────────────────────────────────────────────
// Single source of truth for Edge Function URLs. All functions are deployed on
// the same project as auth/data (vlhhkrzvygabrcyuhoxd).
// Components must import from here — never hard-code a functions/v1 URL.
const EDGE_BASE =
  ((import.meta.env.VITE_SUPABASE_FUNCTIONS_URL as string) || `${supabaseUrl}/functions/v1`).replace(/\/$/, '');

export const EDGE_FUNCTIONS = {
  STRATEGIC_PLANNER_SYNC: `${EDGE_BASE}/strategic-planner-sync`,
  EMAIL_NOTIFICATIONS:    `${EDGE_BASE}/email-notifications`,
  CRM_DISPATCHER:         `${EDGE_BASE}/crm-dispatcher`,
} as const;

// ── Branding Assets (CDN) ─────────────────────────────────────────────────────
export const BRAND_ASSETS = {
  LOGO_URL: import.meta.env.VITE_BRAND_LOGO_URL || '/assets/MTIT-logo-circle.webp',
  AI_AVATAR_URL: import.meta.env.VITE_AI_STRATEGIST_AVATAR_URL || 'https://lydsisparsmvextskevw.supabase.co/storage/v1/object/public/bird-images/ASilva%20Innovations%20Logo.png',
  BANNER_URL: import.meta.env.VITE_BANNER_INVESTMENT_URL || 'https://lydsisparsmvextskevw.supabase.co/storage/v1/object/public/bird-images/1.Banner.png',
} as const;

// ── External URLs ──────────────────────────────────────────────────────────────
export const EXTERNAL_URLS = {
  PWA:          import.meta.env.VITE_PWA_EXTERNAL_URL      || 'https://bangsamoro-investment-roadmap.asilvainnovations.com',
  USER_MANUAL:  import.meta.env.VITE_USER_MANUAL_URL       || 'https://bird-user-manual.asilvainnovations.com',
  DEV_DOCS:     import.meta.env.VITE_DEVELOPER_DOCS_URL    || 'https://asilvainnovations.github.io/strat-planner-pwa/developer-doc.html',
} as const;

// ── Typed Headers Helper ──────────────────────────────────────────────────────
export const getAuthHeaders = (token: string): HeadersInit => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${token}`,
});

// ── EDGE FUNCTION SERVICE CALLS ───────────────────────────────────────────────

/** GET: Fetch the user's full strategic planner state from the sync edge function */
export async function fetchPlannerState(token: string): Promise<any | null> {
  try {
    const res = await fetch(EDGE_FUNCTIONS.STRATEGIC_PLANNER_SYNC, {
      method: 'GET',
      headers: getAuthHeaders(token),
    });
    if (!res.ok) {
      if (res.status === 404) return { plans: [], currentPlanId: null };
      throw new Error(`Sync fetch failed: ${res.statusText}`);
    }
    return res.json();
  } catch (err) {
    console.error('[supabase] fetchPlannerState error:', err);
    return null;
  }
}

/** POST: Save the full planner state (plans array + currentPlanId) */
export async function saveFullState(
  plans: any[],
  currentPlanId: string | null,
  token: string,
): Promise<boolean> {
  try {
    const res = await fetch(EDGE_FUNCTIONS.STRATEGIC_PLANNER_SYNC, {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify({ plans, currentPlanId }),
    });
    if (!res.ok) throw new Error(`Sync save failed: ${res.statusText}`);
    return true;
  } catch (err) {
    console.error('[supabase] saveFullState error:', err);
    return false;
  }
}

/** POST: Save a single plan (incremental update) */
export async function saveSinglePlan(plan: any, token: string): Promise<boolean> {
  try {
    const res = await fetch(EDGE_FUNCTIONS.STRATEGIC_PLANNER_SYNC, {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify({ plan }),
    });
    if (!res.ok) throw new Error(`Plan save failed: ${res.statusText}`);
    return true;
  } catch (err) {
    console.error('[supabase] saveSinglePlan error:', err);
    return false;
  }
}

/** DELETE: Soft-delete (archive) a plan */
export async function archivePlan(planId: string, token: string): Promise<boolean> {
  try {
    const res = await fetch(`${EDGE_FUNCTIONS.STRATEGIC_PLANNER_SYNC}?plan_id=${planId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(token),
    });
    if (!res.ok) throw new Error(`Archive failed: ${res.statusText}`);
    return true;
  } catch (err) {
    console.error('[supabase] archivePlan error:', err);
    return false;
  }
}

/** POST: Send welcome or notification email */
export async function triggerEmailNotification(
  type: 'welcome' | 'share' | 'kpi_alert' | 'weekly_digest',
  userId: string,
  metadata?: Record<string, unknown>,
): Promise<boolean> {
  try {
    const res = await fetch(EDGE_FUNCTIONS.EMAIL_NOTIFICATIONS, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, user_id: userId, ...metadata }),
    });
    return res.ok;
  } catch (err) {
    console.error('[supabase] triggerEmailNotification error:', err);
    return false;
  }
}
