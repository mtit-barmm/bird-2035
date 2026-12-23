import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatTimeAgo } from '@/lib/collaboration';
import { useNotifications } from '@/hooks/useNotifications';
import { useTr } from '@/lib/i18n';

const INVITE_TEXT: Record<string, string> = {
  member: '{who} invited you to join the team {name} as a member.',
  admin: '{who} invited you to join the team {name} as an admin.',
  viewer: '{who} invited you to view the plan {name}.',
  comment: '{who} invited you to view the plan {name} and comment on it.',
};

/** Fills {who} and {name} in bold. Their order differs from language to language. */
const bold = (text: string, vars: Record<string, string>) =>
  text.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? <strong key={i}>{vars[part]}</strong> : part));

const NotificationBell: React.FC<{ userId?: string }> = ({ userId }) => {
  const tr = useTr();
  const navigate = useNavigate();
  const { notices, invitations, unread, error, markRead, respond, reload } = useNotifications(userId);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onClick); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const answer = async (id: string, accept: boolean) => {
    setBusy(true);
    await respond(id, accept);
    setBusy(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        id="topbar-btn-notifications"
        onClick={() => { setOpen((v) => !v); if (!open) void reload(); }}
        aria-label={unread ? tr('Notifications, {count} new', { count: unread }) : tr('Notifications')}
        aria-expanded={open}
        className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C560]/60"
      >
        <Bell className="w-4 h-4 text-[#E8C560]" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute top-16 sm:top-12 left-3 right-3 sm:left-auto sm:right-0 sm:w-96 rounded-xl border border-white/10 bg-[#022c22] shadow-2xl shadow-black/40 z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">{tr('Notifications')}</h2>
            {notices.some((n) => !n.is_read) && (
              <button onClick={() => void markRead()} className="text-xs font-semibold text-[#E8C560] hover:underline">{tr('Mark all as read')}</button>
            )}
          </div>
          {error && <p role="alert" className="px-4 py-2 text-xs text-rose-300 border-b border-white/10">{tr(error)}</p>}
          <div className="max-h-[60vh] overflow-y-auto">
            {invitations.map((i) => (
              <div key={i.id} className="px-4 py-3 border-b border-white/10 bg-[#C9A84C]/10">
                <p className="text-sm text-[#ecfdf5] break-words">
                  {bold(tr(INVITE_TEXT[i.role]), { who: i.invited_by_name, name: i.name })}
                </p>
                <div className="flex gap-2 mt-2">
                  <button disabled={busy} onClick={() => void answer(i.id, true)} className="px-3 py-1.5 rounded-lg bg-[#C9A84C] text-[#022c22] text-xs font-bold hover:bg-[#E8C560] disabled:opacity-50">{tr('Accept')}</button>
                  <button disabled={busy} onClick={() => void answer(i.id, false)} className="px-3 py-1.5 rounded-lg border border-white/20 text-[#ecfdf5] text-xs font-semibold hover:bg-white/5 disabled:opacity-50">{tr('Decline')}</button>
                </div>
              </div>
            ))}
            {notices.map((n) => (
              <button
                key={n.id}
                onClick={() => {
                  if (!n.is_read) void markRead(n.id);
                  if (n.link?.startsWith('/') && !n.link.startsWith('//')) navigate(n.link);
                  setOpen(false);
                }}
                className="w-full text-left px-4 py-3 border-b border-white/5 hover:bg-white/5 flex gap-3"
              >
                <span className={cn('w-2 h-2 mt-1.5 rounded-full shrink-0', n.is_read ? 'bg-transparent' : n.type === 'kpi_alert' ? 'bg-amber-400' : 'bg-[#34d399]')} aria-hidden="true" />
                <span className="min-w-0">
                  <span className={cn('block text-sm break-words', n.is_read ? 'text-[#a3bfb3]' : 'text-white font-semibold')}>{tr(n.title)}</span>
                  <span className="block text-xs text-[#a3bfb3] mt-0.5 break-words">{tr(n.message)}</span>
                  <span className="block text-[11px] text-[#a3bfb3]/80 mt-1">{tr(formatTimeAgo(n.created_at))}</span>
                </span>
              </button>
            ))}
            {!error && notices.length + invitations.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-[#a3bfb3]">{tr('No notifications yet.')}</p>
            )}
          </div>
          <button onClick={() => { navigate('/settings?tab=notifications'); setOpen(false); }} className="w-full px-4 py-2.5 text-xs font-semibold text-[#E8C560] hover:bg-white/5 border-t border-white/10">
            {tr('Choose what you are told about')}
          </button>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
