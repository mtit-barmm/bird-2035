import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { rpc, type Invitation } from '@/lib/collaboration';

export interface AppNotification {
  id: string; type: string; title: string; message: string; link: string | null;
  is_read: boolean; created_at: string; data: { invitation_id?: string } | null;
}

/** Tells open pages that an invitation was accepted or a share changed. */
export const COLLABORATION_CHANGED = 'bird:collaboration-changed';

/** The signed-in person's notifications and open invitations, kept live. Use once, in the bell. */
export function useNotifications(userId?: string) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [list, open] = await Promise.all([
        supabase.from('user_notifications').select('id,type,title,message,link,is_read,created_at,data')
          .order('created_at', { ascending: false }).limit(30),
        rpc<Invitation[]>('my_invitations'),
      ]);
      if (list.error) throw new Error(list.error.message);
      setItems((list.data ?? []) as AppNotification[]);
      setInvitations(open ?? []);
      setError(null);
    } catch (e) {
      console.warn('Notifications:', e instanceof Error ? e.message : e);
      setError('Notifications could not be loaded.');
    }
  }, [userId]);

  useEffect(() => {
    setItems([]); setInvitations([]);
    if (!userId) return;
    void load();
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'user_notifications', filter: `user_id=eq.${userId}` }, () => void load())
      .subscribe();
    const onFocus = () => void load(); // covers a dropped live connection
    window.addEventListener('focus', onFocus);
    return () => { window.removeEventListener('focus', onFocus); void supabase.removeChannel(channel); };
  }, [userId, load]);

  const markRead = useCallback(async (id?: string) => {
    if (!userId) return;
    setItems((prev) => prev.map((n) => (!id || n.id === id ? { ...n, is_read: true } : n)));
    let query = supabase.from('user_notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
    if (id) query = query.eq('id', id);
    const { error: failed } = await query;
    if (failed) { setError('That was not saved. Please try again.'); void load(); }
  }, [userId, load]);

  const respond = useCallback(async (id: string, accept: boolean) => {
    try {
      await rpc('respond_to_invitation', { p_id: id, p_accept: accept });
      window.dispatchEvent(new Event(COLLABORATION_CHANGED));
      await load();
    } catch (e) {
      await load();
      setError(e instanceof Error ? e.message : 'That was not saved. Please try again.');
    }
  }, [load]);

  // An open invitation has its own card, so its plain notice is left out.
  const open = new Set(invitations.map((i) => i.id));
  const notices = items.filter((n) => !(n.data?.invitation_id && open.has(n.data.invitation_id)));
  return { notices, invitations, error, unread: notices.filter((n) => !n.is_read).length + invitations.length, markRead, respond, reload: load };
}
