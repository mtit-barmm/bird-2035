import React, { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { sendQueuedEmails } from '@/lib/collaboration';
import { useTr } from '@/lib/i18n';

const CHOICES = [
  ['team_mentions', 'Team activity', 'New comments on your plans, mentions of your name, and plans shared with your team.'],
  ['kpi_alerts', 'KPI alerts', 'When a KPI in your plans, or in a plan shared with you, turns "at risk" or "delayed".'],
  ['weekly_digest', 'Weekly digest', 'Every Monday morning: KPIs that need attention, PAPs due soon and new comments.'],
] as const;

type Save = (action: () => Promise<unknown>) => Promise<void>;

const NotificationSettings: React.FC<{ save: Save; loading: boolean }> = ({ save, loading }) => {
  const tr = useTr();
  const { user, profile, updateProfile } = useAuth();
  const [emailOff, setEmailOff] = useState(false);
  const [plansOffline, setPlansOffline] = useState(false);
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    void sendQueuedEmails().then((r) => setEmailOff(r === 'not_set_up'));
    void supabase.from('strategic_planner_state').select('user_id').eq('user_id', userId)
      .then(({ data, error }) => setPlansOffline(!error && data.length === 0));
  }, [userId]);

  if (!profile) return <p className="text-sm text-[#ecfdf5]/85">{tr('Please sign in to choose your notifications.')}</p>;
  const prefs = profile.notification_preferences ?? {};
  const row = (key: string, title: string, text: string) => (
    <label key={key} className="flex items-start gap-4 py-4 border-b border-[#C9A84C]/10 cursor-pointer">
      <input
        type="checkbox" role="switch" className="mt-1 w-5 h-5 shrink-0 accent-[#C9A84C]"
        checked={prefs[key] !== false} disabled={loading}
        onChange={(e) => { const on = e.target.checked; void save(() => updateProfile({ notification_preferences: { ...prefs, [key]: on } })); }}
      />
      <span>
        <span className="block font-semibold text-white">{title}</span>
        <span className="block text-sm text-[#a3bfb3]">{text}</span>
      </span>
    </label>
  );

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-white">{tr('Notification Settings')}</h2>
      <p className="text-sm text-[#ecfdf5]/85">{tr('Notifications appear under the bell at the top of the page. Each change is saved at once. Invitations always appear.')}</p>
      <div>{CHOICES.map(([key, title, text]) => row(key, tr(title), tr(text)))}</div>
      {plansOffline && (
        <p className="rounded-xl border border-[#C9A84C]/20 p-4 text-sm text-[#ecfdf5]/85">
          <strong className="text-[#E8C560]">{tr('KPI alerts and the weekly digest have not started for you.')}</strong> {tr('They need your plans to be saved online, and so far your plans are only in this browser.')}
        </p>
      )}
      <h3 className="font-bold text-white pt-2">{tr('Email')}</h3>
      {row('email_notifications', tr('Also send these by email'), tr('To {email}. This also covers invitations.', { email: user?.email ?? '' }))}
      {emailOff && (
        <p className="rounded-xl border border-[#C9A84C]/20 p-4 text-sm text-[#ecfdf5]/85">
          <strong className="text-[#E8C560]">{tr('Emails are not being sent yet.')}</strong> {tr("BIRD's email service still has to be set up by an administrator. The bell works without it.")}
        </p>
      )}
    </div>
  );
};

export default NotificationSettings;
