import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { AUTO_SIGN_OUT_CHANGED, LAST_ACTIVE_KEY, loadAutoSignOut, localAutoSignOut } from '@/lib/autoSignOut';
import { useTr } from '@/lib/i18n';

const WARNING_ID = 'auto-sign-out';
const read = () => { try { return Number(localStorage.getItem(LAST_ACTIVE_KEY)) || 0; } catch { return 0; } };
const write = () => { try { localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now())); } catch { /* storage unavailable */ } };

/** Signs the person out of this browser after the idle time chosen in Settings. All open tabs share one clock. */
const AutoSignOut: React.FC = () => {
  const tr = useTr();
  const { user, isLoading, signOutHere } = useAuth();
  const userId = user?.id;
  const [minutes, setMinutes] = useState(0);

  useEffect(() => {
    if (!userId) { setMinutes(0); return; }
    const update = () => setMinutes(localAutoSignOut(userId));
    update();
    loadAutoSignOut(userId).catch((e) => console.warn('Automatic sign-out setting:', e.message));
    window.addEventListener(AUTO_SIGN_OUT_CHANGED, update);
    window.addEventListener('storage', update);
    return () => { window.removeEventListener(AUTO_SIGN_OUT_CHANGED, update); window.removeEventListener('storage', update); };
  }, [userId]);

  useEffect(() => {
    if (!userId || isLoading || !minutes) return;
    const limit = minutes * 60_000;
    let last = read();
    // A fresh sign-in starts a new clock, even if this browser was idle before it.
    const signedIn = user?.last_sign_in_at ? Date.parse(user.last_sign_in_at) : 0;
    if (!last || signedIn > last) { write(); last = Date.now(); }
    let warned = false;
    let done = false;

    const check = () => {
      if (done) return;
      const idle = Date.now() - (read() || last);
      if (idle >= limit) {
        done = true;
        toast.dismiss(WARNING_ID);
        void signOutHere().then(() => toast.info(tr('You were signed out after {count} minutes without activity.', { count: minutes }), { duration: Infinity }));
      } else if (idle >= limit - 60_000 && !warned) {
        warned = true;
        toast.warning(tr('You will be signed out in one minute. Move the mouse or press a key to stay signed in.'), { id: WARNING_ID, duration: 60_000 });
      } else if (idle < limit - 60_000 && warned) {
        warned = false;
        toast.dismiss(WARNING_ID);
      }
    };
    const onActivity = () => {
      if (done) return;
      if (Date.now() - (read() || last) >= limit) { check(); return; } // came back too late, e.g. after the computer slept
      if (Date.now() - last > 5000 || warned) { last = Date.now(); write(); check(); }
    };

    check();
    const timer = setInterval(check, 5000);
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      toast.dismiss(WARNING_ID);
      events.forEach((e) => window.removeEventListener(e, onActivity, { capture: true }));
      document.removeEventListener('visibilitychange', check);
    };
  }, [userId, user?.last_sign_in_at, isLoading, minutes, signOutHere]);

  return null;
};

export default AutoSignOut;
