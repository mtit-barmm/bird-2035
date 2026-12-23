import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { AUTO_SIGN_OUT_CHOICES, loadAutoSignOut, localAutoSignOut, saveAutoSignOut } from '@/lib/autoSignOut';
import { useTr } from '@/lib/i18n';

type Save = (action: () => Promise<unknown>) => Promise<void>;
interface Factor { id: string; friendly_name?: string; status: string; created_at: string }
interface Enrolment { id: string; qr: string; secret: string }

const BTN = 'px-5 py-2.5 rounded-xl font-bold text-sm disabled:opacity-50';
const GOLD = `${BTN} bg-[#C9A84C] text-[#022c22] hover:bg-[#E8C560]`;
const LINE = `${BTN} border border-[#C9A84C]/30 text-[#ecfdf5] hover:bg-white/5`;

export const TwoFactor: React.FC<{ save: Save; loading: boolean }> = ({ save, loading }) => {
  const tr = useTr();
  const { user, refreshSession } = useAuth();
  const userId = user?.id;
  const [factors, setFactors] = useState<Factor[] | null>(null);
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [code, setCode] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (!error) setFactors(data.all.filter((f) => f.factor_type === 'totp') as Factor[]);
  }, []);
  useEffect(() => { if (userId) void load(); }, [userId, load]);

  const active = (factors ?? []).filter((f) => f.status === 'verified');

  const start = () => save(async () => {
    // Clear set-ups that were started and never finished.
    for (const f of (factors ?? []).filter((x) => x.status !== 'verified')) await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp', issuer: 'BIRD 2026-2035', friendlyName: `Authenticator ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    });
    if (error) throw error;
    setCode('');
    setEnrolment({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  });

  const confirmCode = () => save(async () => {
    if (!enrolment) return;
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enrolment.id, code });
    if (error) throw new Error(tr('That code is not right. Wait for a new one and try again.'));
    setEnrolment(null);
    await Promise.all([load(), refreshSession()]);
  });

  const cancel = () => save(async () => {
    if (enrolment) await supabase.auth.mfa.unenroll({ factorId: enrolment.id });
    setEnrolment(null);
    await load();
  });

  const remove = (f: Factor) => save(async () => {
    if (!window.confirm(active.length > 1 ? tr('Remove this device?') : tr('Turn off two-factor authentication?'))) return;
    const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
    if (error) throw error;
    await supabase.auth.refreshSession();
    await load();
  });

  return (
    <section>
      <h3 className="font-bold text-white mb-1">{tr('Two-factor authentication')}</h3>
      <p className="text-sm text-[#ecfdf5]/85 mb-4">
        {tr('Asks for a 6-digit code from an app on your phone each time you sign in. You need an authenticator app, such as Google Authenticator or Microsoft Authenticator.')}
      </p>
      {active.map((f) => (
        <div key={f.id} className="flex flex-wrap items-center gap-3 p-4 mb-3 rounded-xl border border-[#C9A84C]/20">
          <ShieldCheck className="w-5 h-5 text-[#34d399]" aria-hidden="true" />
          <span className="flex-1 text-sm text-[#ecfdf5]"><strong>{tr('On.')}</strong> {tr('Added {date}', { date: new Date(f.created_at).toLocaleDateString() })}</span>
          <button disabled={loading} onClick={() => void remove(f)} className="text-sm font-semibold text-rose-300 hover:underline disabled:opacity-50">
            {active.length > 1 ? tr('Remove') : tr('Turn off')}
          </button>
        </div>
      ))}
      {enrolment ? (
        <div className="p-5 rounded-xl border border-[#C9A84C]/20 space-y-4">
          <p className="text-sm text-[#ecfdf5]">{tr('1. In your authenticator app, add an account and scan this picture.')}</p>
          <img src={enrolment.qr} alt={tr('QR code for your authenticator app')} className="w-44 h-44 bg-white p-2 rounded-lg" />
          <p className="text-sm text-[#a3bfb3]">{tr("Can't scan it? Type this key instead:")} <code className="break-all text-[#E8C560]">{enrolment.secret}</code></p>
          <label htmlFor="totp-code" className="block text-sm text-[#ecfdf5]">{tr('2. Type the 6-digit code the app shows.')}</label>
          <input id="totp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            className="w-40 text-center text-xl tracking-widest px-3 py-2 bg-background border border-[#C9A84C]/30 rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-[#C9A84C]" />
          <div className="flex gap-3">
            <button disabled={loading || code.length !== 6} onClick={() => void confirmCode()} className={GOLD}>{tr('Turn on')}</button>
            <button disabled={loading} onClick={() => void cancel()} className={LINE}>{tr('Cancel')}</button>
          </div>
        </div>
      ) : factors && (
        <>
          <button disabled={loading} onClick={() => void start()} className={active.length ? LINE : GOLD}>
            {active.length ? tr('Add a second device') : tr('Set up')}
          </button>
          {active.length === 1 && <p className="text-sm text-[#a3bfb3] mt-3">{tr('Add a second device too. If you lose your only phone, an administrator has to reset this for you.')}</p>}
        </>
      )}
    </section>
  );
};

export const AutoSignOutSetting: React.FC<{ save: Save; loading: boolean }> = ({ save, loading }) => {
  const tr = useTr();
  const { user } = useAuth();
  const userId = user?.id;
  const [minutes, setMinutes] = useState(() => (userId ? localAutoSignOut(userId) : 0));
  useEffect(() => { if (userId) loadAutoSignOut(userId).then(setMinutes).catch(() => undefined); }, [userId]);
  if (!userId) return null;

  return (
    <section>
      <h3 className="font-bold text-white mb-1">{tr('Automatic sign-out')}</h3>
      <p className="text-sm text-[#ecfdf5]/85 mb-3">{tr('Signs you out of this browser when you stop using BIRD for a while. You get a warning one minute before.')}</p>
      <label htmlFor="auto-sign-out" className="sr-only">{tr('Sign me out after')}</label>
      <select id="auto-sign-out" value={minutes} disabled={loading}
        onChange={(e) => { const next = Number(e.target.value); void save(async () => { await saveAutoSignOut(userId, next); setMinutes(next); }); }}
        className="px-4 py-2.5 bg-background border border-[#C9A84C]/30 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#C9A84C]">
        {AUTO_SIGN_OUT_CHOICES.map((m) => (
          <option key={m} value={m}>{m === 0 ? tr('Never') : m < 60 ? tr('After {count} minutes', { count: m }) : m === 60 ? tr('After 1 hour') : tr('After {count} hours', { count: m / 60 })}</option>
        ))}
      </select>
    </section>
  );
};
