import React, { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { useTr } from '@/lib/i18n';

/**
 * Asks for the authenticator code when an account with two-factor authentication
 * signs in. The database refuses the account's data until then (bird_session_ok),
 * so hiding this screen gives no access.
 */
const MfaGate: React.FC = () => {
  const tr = useTr();
  const { needsMfa, signOut, refreshSession } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!needsMfa) return null;

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const { data, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      // A person may have registered more than one device, so try each.
      let failed: Error | null = new Error(tr('No authenticator app is registered.'));
      for (const factor of data.totp) {
        failed = (await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code })).error;
        if (!failed) break;
      }
      if (failed) throw failed;
      await refreshSession();
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(/invalid|expired/i.test(message) ? tr('That code is not right. Wait for a new one and try again.') : message || tr('Please try again.'));
      setCode('');
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-[200] bg-[#011a12] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="mfa-title">
      <form onSubmit={verify} className="w-full max-w-sm bg-[#022c22] border border-[#C9A84C]/30 rounded-2xl p-6 text-center">
        <ShieldCheck className="w-10 h-10 text-[#C9A84C] mx-auto mb-3" aria-hidden="true" />
        <h1 id="mfa-title" className="text-xl font-bold text-white mb-1">{tr('Enter your code')}</h1>
        <p className="text-sm text-[#a3bfb3] mb-5">{tr('Open your authenticator app and type the 6-digit code for BIRD.')}</p>
        <label htmlFor="mfa-code" className="sr-only">{tr('6-digit code')}</label>
        <input id="mfa-code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          className="w-full text-center text-2xl tracking-[0.4em] font-bold px-3 py-3 bg-[#011a12] border border-[#C9A84C]/30 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-[#C9A84C]" />
        {error && <p role="alert" className="text-sm text-rose-300 mt-3">{tr(error)}</p>}
        <button disabled={busy || code.length !== 6} className="w-full mt-4 py-3 rounded-xl bg-[#C9A84C] text-[#022c22] font-bold text-sm disabled:opacity-50 flex items-center justify-center gap-2">
          {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} {tr('Continue')}
        </button>
        <button type="button" onClick={() => void signOut()} className="mt-4 text-sm text-[#a3bfb3] hover:text-white underline">{tr('Sign out')}</button>
        <p className="text-xs text-[#a3bfb3] mt-4">{tr('Lost your phone? Ask a BIRD administrator to reset two-factor authentication for your account.')}</p>
      </form>
    </div>
  );
};

export default MfaGate;
