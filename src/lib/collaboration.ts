// Teams, invitations, plan sharing and comments. The rules live in the database
// (supabase/migrations/20261223170000_teams_sharing_notifications.sql); these are the calls the pages make.
import { supabase } from '@/lib/supabase';
import type { StrategicPlan } from '@/lib/strategicPlanStore';

export interface Invitation { id: string; kind: 'team' | 'plan'; name: string; role: string; invited_by_name: string; created_at: string }
export interface SharedWithMe { id: string; name: string; owner_name: string; permission: 'viewer' | 'comment' }
export interface PlanComment {
  id: string; user_id: string; user_name: string; content: string; is_resolved: boolean; can_resolve: boolean; created_at: string;
  pap_item_id?: string | null; pap_item_name?: string | null;
  urgency: 'low' | 'medium' | 'high' | 'critical'; importance: 'low' | 'medium' | 'high' | 'critical';
}
export interface PublicPlan {
  name: string; ownerName: string; updatedAt: string; organization?: string; vision?: string; mission?: string; strategicIntent?: string;
  swotItems: { id: string; category: string; description: string }[];
  cldNodes: { label?: string }[]; cldLinkCount: number;
  objectives: {
    id: string; objective: string; description?: string;
    kpis: { id: string; name: string; unit?: string; currentValue?: number; targetValue?: number; status?: string }[];
  }[];
  canComment?: boolean;
}

export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** Put the owner's plan online, or refresh the copy there. Sharing and comments need it. */
export async function savePlanOnline(plan: StrategicPlan, userId: string): Promise<void> {
  const { error } = await supabase.from('strategic_plans').upsert(
    { id: plan.id, user_id: userId, name: plan.name, title: plan.name || 'Untitled plan', data: plan, is_archived: false },
    { onConflict: 'id' },
  );
  // Plans in a shared browser can come from another account.
  if (error?.code === '42501') throw new Error('This plan belongs to another account. Please choose or create a plan of your own.');
  if (error) throw new Error(error.message);
}

/** Refresh the online copy only if the plan was already put online. */
export async function refreshPlanOnline(plan: StrategicPlan, userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('strategic_plans')
    .update({ name: plan.name, title: plan.name || 'Untitled plan', data: plan })
    .eq('id', plan.id).eq('user_id', userId).select('id');
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/** Send queued emails now instead of at the next five-minute run. */
export async function sendQueuedEmails(): Promise<'sent' | 'not_set_up' | 'failed'> {
  try {
    const { data, error } = await supabase.functions.invoke('send-notification-emails', { body: {} });
    if (error) return 'failed';
    return data?.skipped ? 'not_set_up' : 'sent';
  } catch {
    return 'failed';
  }
}

export const sharedPlanUrl = (token: string) => `${window.location.origin}/share/${token}`;

export const formatTimeAgo = (dateStr: string) => {
  const minutes = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days}d ago` : new Date(dateStr).toLocaleDateString();
};
