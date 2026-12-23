// src/contexts/AuthContext.tsx
// BIRD 2026–2035 · Shared Supabase Auth Context (single source of truth)
//
// WHY THIS EXISTS
// Previously `useAuth()` held its own state and its own
// `supabase.auth.onAuthStateChange` subscription, and it was called from six
// components (AppLayout, AuthModal, UserProfileModal, SettingsPage,
// ActivityTimeline, useStrategicPlan, AdminDashboard). Every call created a
// separate subscription, a separate profile fetch and a separate copy of the
// session state, so components disagreed about who was signed in and OAuth /
// recovery redirects were processed several times.
//
// The implementation now lives here and runs ONCE, at the app root
// (<AuthProvider> in App.tsx). `src/hooks/useAuth.ts` re-exports
// `useAuthContext` as `useAuth`, so existing imports keep working unchanged.

/* eslint-disable react-refresh/only-export-components -- Provider + hook + small redirect helpers intentionally share this module */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getAppUrl, supabase } from '@/lib/supabase';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  organization: string | null;
  job_title: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
  notification_preferences: Record<string, boolean> | null;
}

interface AuthState {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  /** Signed in, but the two-factor code is still to be entered. */
  needsMfa: boolean;
}

const SIGNED_OUT: AuthState = {
  user: null,
  session: null,
  profile: null,
  isLoading: false,
  isAuthenticated: false,
  isAdmin: false,
  needsMfa: false,
};

/** sessionStorage key holding the in-app path to return to after an OAuth round-trip. */
export const POST_AUTH_REDIRECT_KEY = 'bird:post-auth-redirect';

/**
 * Accept only same-origin, absolute-path redirects ("/foo?x=1"). Rejects
 * "//evil.com", "https://evil.com" and "/\evil.com" to prevent open redirects.
 */
export function safeInternalPath(candidate: string | null | undefined, fallback = '/platform'): string {
  if (!candidate) return fallback;
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.startsWith('/\\')) return fallback;
  return candidate;
}

export function rememberPostAuthRedirect(path: string): void {
  try {
    sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, safeInternalPath(path));
  } catch {
    /* storage unavailable (private mode) — fall back to default landing page */
  }
}

export function consumePostAuthRedirect(fallback = '/platform'): string {
  try {
    const stored = sessionStorage.getItem(POST_AUTH_REDIRECT_KEY);
    sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    return safeInternalPath(stored, fallback);
  } catch {
    return fallback;
  }
}

const DEFAULT_NOTIFICATION_PREFS = {
  welcome_email: true,
  kpi_alerts: true,
  weekly_digest: true,
  stale_plan_reminders: true,
};

function useAuthState() {
  const [authState, setAuthState] = useState<AuthState>({ ...SIGNED_OUT, isLoading: true });
  const welcomeSentFor = useRef<string | null>(null);

  // Platform administrator, decided by the database so the page and the access
  // rules always agree. Team admins (organization_members.role) are separate.
  const checkAdmin = useCallback(async (): Promise<boolean> => {
    const { data, error } = await supabase.rpc('bird_is_admin');
    if (error) {
      console.error('Admin check failed:', error.message);
      return false;
    }
    return data === true;
  }, []);

  const fetchProfile = useCallback(async (user: User): Promise<UserProfile | null> => {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (error) throw error;
      if (data) return data as UserProfile;

      // The DB trigger normally creates this row; this is the safety net (RLS
      // policy `up_insert` allows auth.uid() = id). Google users arrive with
      // name/avatar in user_metadata, so seed from there.
      const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
      const { data: created, error: insertError } = await supabase
        .from('user_profiles')
        .insert({
          id: user.id,
          email: user.email ?? '',
          full_name: (meta.full_name as string) || (meta.name as string) || null,
          organization: null,
          job_title: null,
          phone: null,
          avatar_url: (meta.avatar_url as string) || (meta.picture as string) || null,
          notification_preferences: DEFAULT_NOTIFICATION_PREFS,
        })
        .select()
        .maybeSingle();
      if (insertError) {
        // Lost a race with the trigger — read the row it created.
        const { data: existing } = await supabase
          .from('user_profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        return (existing as UserProfile | null) ?? null;
      }
      return created as UserProfile | null;
    } catch (error) {
      console.error('Error fetching/creating profile:', error);
      return null;
    }
  }, []);

  const logVisit = useCallback(async (userId: string | null) => {
    try {
      // visit_logs columns: user_id, page, referrer, user_agent, ip_address.
      // (The old payload sent email/device/location, which do not exist, so
      // every insert failed silently.)
      await supabase.from('visit_logs').insert({
        user_id: userId,
        page: window.location.pathname,
        referrer: document.referrer || null,
        user_agent: navigator.userAgent,
      });
    } catch {
      // best-effort logging
    }
  }, []);

  /**
   * Welcome email — sent once, on a user's FIRST sign-in (email/password after
   * confirmation, or Google). The email-notifications Edge Function expects
   * `{ type, user_id }` and looks the recipient up itself; the previous client
   * sent `{ type, to, name }`, which the function rejected with HTTP 400 every
   * time (silently, because the call was best-effort).
   */
  const sendWelcomeIfFirstSignIn = useCallback(async (user: User) => {
    try {
      if (welcomeSentFor.current === user.id) return;
      const created = user.created_at ? Date.parse(user.created_at) : NaN;
      const lastIn = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : NaN;
      const isFirstSignIn = Number.isFinite(created) && Number.isFinite(lastIn) && Math.abs(lastIn - created) < 60_000;
      if (!isFirstSignIn) return;
      const guardKey = `bird:welcome-sent:${user.id}`;
      try {
        if (localStorage.getItem(guardKey)) return;
        localStorage.setItem(guardKey, '1');
      } catch {
        /* storage unavailable — the 60 s first-sign-in window still bounds duplicates */
      }
      welcomeSentFor.current = user.id;
      await supabase.functions.invoke('email-notifications', {
        body: { type: 'welcome', user_id: user.id },
      });
    } catch {
      // Email is never allowed to block authentication.
    }
  }, []);

  const hydrate = useCallback(
    async (session: Session) => {
      // The database decides whether this session has passed the second step.
      const { data: sessionOk } = await supabase.rpc('bird_session_ok');
      if (sessionOk === false) {
        setAuthState({ ...SIGNED_OUT, needsMfa: true });
        return;
      }
      const [profile, isAdmin] = await Promise.all([
        fetchProfile(session.user),
        checkAdmin(),
      ]);
      setAuthState({
        user: session.user,
        session,
        profile,
        isLoading: false,
        isAuthenticated: true,
        isAdmin,
        needsMfa: false,
      });
    },
    [fetchProfile, checkAdmin],
  );

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (cancelled) return;
        if (session?.user) {
          await hydrate(session);
          void logVisit(session.user.id);
          // A Google redirect completes during client start-up, *before* this
          // component subscribes, so its SIGNED_IN event is never delivered
          // here. Check on boot too; the first-sign-in window + guard dedupe.
          void sendWelcomeIfFirstSignIn(session.user);
        } else {
          setAuthState(SIGNED_OUT);
          void logVisit(null);
        }
      } catch (error) {
        console.error('Error initializing auth:', error);
        if (!cancelled) setAuthState((prev) => ({ ...prev, isLoading: false }));
      }
    };
    void init();

    // IMPORTANT: supabase-js holds an internal lock while this callback runs.
    // Awaiting another supabase call (profile fetch, admin check) *inside* the
    // callback can deadlock the client — so the heavy work is deferred with
    // setTimeout(0), the pattern recommended by the Supabase docs.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return; // handled by init() above
      setTimeout(() => {
        if (cancelled) return;
        if (session?.user) {
          void hydrate(session);
          if (event === 'SIGNED_IN') void sendWelcomeIfFirstSignIn(session.user);
        } else {
          setAuthState(SIGNED_OUT);
        }
      }, 0);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [hydrate, logVisit, sendWelcomeIfFirstSignIn]);

  // ── Email + password ───────────────────────────────────────────────────────
  const signUp = async (email: string, password: string, fullName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${getAppUrl()}/auth/callback`,
      },
    });
    if (error) throw error;
    return data;
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  /** Magic-link / OTP sign-in via email */
  const signInWithMagicLink = async (email: string) => {
    const { data, error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${getAppUrl()}/auth/callback` },
    });
    if (error) throw error;
    return data;
  };

  // ── Google OAuth ───────────────────────────────────────────────────────────
  // Google Sign In and Google Sign Up are the SAME call: Supabase signs an
  // existing Google identity in and creates the account for a new one. The
  // Google client ID/secret live in Supabase (Authentication → Providers →
  // Google), never in this bundle. The browser is redirected to Google, then to
  // Supabase (https://<project>.supabase.co/auth/v1/callback), then back to
  // /auth/callback on THIS app, which is a SPA route (the site root "/" is the
  // static roadmap page and does not run the auth client).
  const signInWithGoogle = async (returnTo?: string) => {
    rememberPostAuthRedirect(returnTo ?? `${window.location.pathname}${window.location.search}`);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${getAppUrl()}/auth/callback`,
        queryParams: { access_type: 'offline', prompt: 'select_account' },
      },
    });
    if (error) throw error;
    return data;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setAuthState(SIGNED_OUT);
  };

  /** Sign out of this browser only (automatic sign-out). */
  const signOutHere = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) console.error('Sign-out failed:', error.message);
    setAuthState(SIGNED_OUT);
  }, []);

  /** Read the session again, for example after the two-factor code. */
  const refreshSession = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) await hydrate(session);
  }, [hydrate]);

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${getAppUrl()}/reset-password`,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!authState.user) throw new Error('Not authenticated');
    const { data, error } = await supabase
      .from('user_profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', authState.user.id)
      .select()
      .maybeSingle();
    if (error) throw error;
    setAuthState((prev) => ({ ...prev, profile: data as UserProfile }));
    return data;
  };

  const refreshProfile = async () => {
    if (!authState.user) return;
    const profile = await fetchProfile(authState.user);
    setAuthState((prev) => ({ ...prev, profile }));
  };

  return {
    ...authState,
    signUp,
    signIn,
    signInWithMagicLink,
    signInWithGoogle,
    signOut,
    signOutHere,
    refreshSession,
    resetPassword,
    updatePassword,
    updateProfile,
    refreshProfile,
  };
}

type AuthContextType = ReturnType<typeof useAuthState>;

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const auth = useAuthState();
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
};

export const useAuthContext = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within <AuthProvider>. Wrap the app root in App.tsx.');
  }
  return ctx;
};