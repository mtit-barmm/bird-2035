// src/pages/AuthCallback.tsx
// Landing route for Google OAuth, email-confirmation and magic-link redirects
// (https://<app>/auth/callback). supabase-js (detectSessionInUrl) exchanges the
// tokens / code in the URL; this page waits for the session, surfaces any
// provider error, then forwards to the page the user came from.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { consumePostAuthRedirect } from '@/contexts/AuthContext';
import { useTr } from '@/lib/i18n';

const WAIT_MS = 12_000;

function readUrlError(): string | null {
  const search = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const description = search.get('error_description') ?? hash.get('error_description');
  const code = search.get('error') ?? hash.get('error');
  if (description) return description.replace(/\+/g, ' ');
  if (code) return code;
  return null;
}

export default function AuthCallback() {
  const tr = useTr();
  const { isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const urlError = useMemo(readUrlError, []);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (urlError) return;
    if (!isLoading && isAuthenticated) {
      navigate(consumePostAuthRedirect('/platform'), { replace: true });
    }
  }, [isAuthenticated, isLoading, urlError, navigate]);

  useEffect(() => {
    if (urlError) return;
    const t = setTimeout(() => setTimedOut(true), WAIT_MS);
    return () => clearTimeout(t);
  }, [urlError]);

  const failed = urlError || (timedOut && !isAuthenticated);

  return (
    <div className="min-h-screen bg-[#011a12] text-[#ecfdf5] flex items-center justify-center p-6">
      <div className="text-center max-w-md">
        {failed ? (
          <>
            <h1 className="text-2xl font-bold mb-2">{tr('Sign-in could not be completed')}</h1>
            <p className="text-[#a3bfb3] text-sm mb-5">
              {(urlError && tr(urlError)) ?? tr('The sign-in link is invalid or has expired.')}
            </p>
            <a
              href="/platform"
              className="inline-block px-4 py-2 rounded-lg bg-[#C9A84C] text-[#011a12] font-semibold text-sm hover:bg-[#C9A84C]/90 transition-all"
            >
              {tr('Back to BIRD')}
            </a>
          </>
        ) : (
          <div role="status" aria-live="polite">
            <div className="w-10 h-10 mx-auto mb-4 border-2 border-[#C9A84C] border-t-transparent rounded-full animate-spin" />
            <p className="text-[#a3bfb3] text-sm">{tr('Completing sign-in…')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
