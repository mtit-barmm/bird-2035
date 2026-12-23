import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { rpc } from '@/lib/collaboration';
import { useTr } from '@/lib/i18n';

type Service = 'slack' | 'zapier';
interface Hook { service: Service; sent_at: string | null; result: 'none' | 'sending' | 'ok' | 'failed' | 'unknown' }
type Save = (action: () => Promise<unknown>) => Promise<void>;

const SERVICES: { id: Service; name: string; text: string; example: string; guide: string; steps: string }[] = [
  {
    id: 'slack', name: 'Slack', example: 'https://hooks.slack.com/services/…',
    text: 'Sends your notifications to one Slack channel. Everyone in that channel can read them.',
    guide: 'https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/',
    steps: 'In Slack, create an app, turn on Incoming Webhooks, choose a channel, and copy the webhook address.',
  },
  {
    id: 'zapier', name: 'Zapier', example: 'https://hooks.zapier.com/hooks/catch/…',
    text: 'Sends your notifications to a Zap, which can pass them on to Gmail, Google Sheets, Google Calendar, Trello, WhatsApp Business, GitHub and others.',
    guide: 'https://help.zapier.com/hc/en-us/articles/8496288690317-Trigger-Zaps-from-webhooks',
    steps: 'In Zapier, create a Zap that starts with Webhooks by Zapier, Catch Hook, and copy its address. Zapier needs a paid plan for this.',
  },
];
const RESULT: Record<Hook['result'], string> = {
  none: 'Nothing sent yet.', sending: 'Sending…', ok: 'The last message arrived.',
  failed: 'The last message was refused. Please copy the address again and reconnect.', unknown: 'Connected.',
};
const button = 'px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-50';

const IntegrationSettings: React.FC<{ save: Save; loading: boolean }> = ({ save, loading }) => {
  const tr = useTr();
  const { user } = useAuth();
  const [hooks, setHooks] = useState<Hook[] | null>(null);
  const [urls, setUrls] = useState<Record<Service, string>>({ slack: '', zapier: '' });
  const [loadError, setLoadError] = useState(false);
  const userId = user?.id;
  const load = useCallback(async () => {
    try { setHooks(await rpc<Hook[]>('my_webhooks')); setLoadError(false); } catch { setLoadError(true); }
  }, []);
  useEffect(() => { if (userId) void load(); }, [userId, load]);
  const sending = hooks?.some((h) => h.result === 'sending');
  useEffect(() => {
    if (!sending) return;
    const timer = setInterval(() => void load(), 2000);
    return () => clearInterval(timer);
  }, [sending, load]);

  if (!user) return <p className="text-sm text-[#ecfdf5]/85">{tr('Please sign in to connect a service.')}</p>;
  if (loadError) return <p role="alert" className="text-sm text-rose-300">{tr('Your connections could not be loaded. Please reload the page.')}</p>;
  if (!hooks) return <p className="text-sm text-[#ecfdf5]/85">{tr('Loading…')}</p>;

  const run = (name: string, args: Record<string, unknown>) => save(async () => { await rpc(name, args); await load(); });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">{tr('Integrations')}</h2>
        <p className="text-sm text-[#ecfdf5]/85 mt-1">{tr('Get the notifications under your bell in another service too. What you turn off in Notifications is not sent.')}</p>
      </div>
      {SERVICES.map((s) => {
        const hook = hooks.find((h) => h.service === s.id);
        return (
          <section key={s.id} aria-label={s.name} className="rounded-xl border border-[#C9A84C]/20 bg-[#022c22]/60 p-4 space-y-3">
            <h3 className="font-bold text-white">{s.name}</h3>
            <p className="text-sm text-[#ecfdf5]/85">{tr(s.text)}</p>
            {hook ? (
              <>
                <p role="status" className={`text-sm ${hook.result === 'failed' ? 'text-rose-300' : 'text-[#6ee7b7]'}`}>{tr(RESULT[hook.result])}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={loading} onClick={() => void run('test_webhook', { p_service: s.id })}
                    className={`${button} bg-[#C9A84C] text-[#022c22]`}>{tr('Send a test')}</button>
                  <button type="button" disabled={loading} onClick={() => void run('delete_webhook', { p_service: s.id })}
                    className={`${button} border border-[#C9A84C]/30 text-white`}>{tr('Disconnect')}</button>
                </div>
              </>
            ) : (
              <form className="space-y-3" onSubmit={(e) => {
                e.preventDefault();
                void run('save_webhook', { p_service: s.id, p_url: urls[s.id] }).then(() => setUrls((u) => ({ ...u, [s.id]: '' })));
              }}>
                <p className="text-sm text-[#a3bfb3]">
                  {tr(s.steps)} <a href={s.guide} target="_blank" rel="noopener noreferrer" className="text-[#E8C560] underline">{tr('See the {name} guide', { name: s.name })}</a>
                </p>
                <label htmlFor={`hook-${s.id}`} className="block text-xs font-bold text-[#a3bfb3]">{tr('{name} webhook address', { name: s.name })}</label>
                <input id={`hook-${s.id}`} type="password" autoComplete="off" required placeholder={s.example}
                  value={urls[s.id]} onChange={(e) => setUrls((u) => ({ ...u, [s.id]: e.target.value }))}
                  className="w-full px-3 py-2 bg-background border border-[#C9A84C]/20 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#C9A84C]" />
                <button type="submit" disabled={loading || !urls[s.id].trim()} className={`${button} bg-[#C9A84C] text-[#022c22]`}>{tr('Connect {name}', { name: s.name })}</button>
              </form>
            )}
          </section>
        );
      })}
      <p className="text-sm text-[#a3bfb3]">
        {tr('Treat a webhook address like a password. BIRD keeps it on the server and never shows it again. BIRD does not read or change your files, calendar or email in any service.')}
      </p>
    </div>
  );
};

export default IntegrationSettings;
