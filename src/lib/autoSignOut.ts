// Automatic sign-out after a period without activity. The choice is saved in
// user_settings.ui_config and copied to this browser, so it also applies before the page has loaded it.
import { supabase } from '@/lib/supabase';

export const AUTO_SIGN_OUT_CHOICES = [0, 15, 30, 60, 240] as const;
export const AUTO_SIGN_OUT_CHANGED = 'bird:auto-sign-out-changed';
const minutesKey = (userId: string) => `bird:auto-sign-out:${userId}`;
export const LAST_ACTIVE_KEY = 'bird:last-active';

const valid = (n: unknown): number => ((AUTO_SIGN_OUT_CHOICES as readonly number[]).includes(Number(n)) ? Number(n) : 0);

export const localAutoSignOut = (userId: string): number => {
  try { return valid(localStorage.getItem(minutesKey(userId))); } catch { return 0; }
};

const remember = (userId: string, minutes: number) => {
  try { localStorage.setItem(minutesKey(userId), String(minutes)); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event(AUTO_SIGN_OUT_CHANGED));
};

export async function loadAutoSignOut(userId: string): Promise<number> {
  const { data, error } = await supabase.from('user_settings').select('ui_config').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  const minutes = valid((data?.ui_config as { auto_sign_out_minutes?: number } | null)?.auto_sign_out_minutes);
  if (minutes !== localAutoSignOut(userId)) remember(userId, minutes);
  return minutes;
}

export async function saveAutoSignOut(userId: string, minutes: number): Promise<void> {
  const { data, error } = await supabase.from('user_settings').select('ui_config').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  const ui_config = { ...((data?.ui_config as object | null) ?? {}), auto_sign_out_minutes: minutes };
  const { error: failed } = await supabase.from('user_settings').upsert({ user_id: userId, ui_config }, { onConflict: 'user_id' });
  if (failed) throw new Error(failed.message);
  remember(userId, minutes);
}
