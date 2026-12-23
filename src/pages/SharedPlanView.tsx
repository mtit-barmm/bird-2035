import ThemeToggle from '@/components/ThemeToggle';
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Eye, Loader2, Lock, MessageCircle } from 'lucide-react';
import { StratLogo } from '@/components/branding/Logo';
import { useAuth } from '@/hooks/useAuth';
import { formatTimeAgo, rpc, sendQueuedEmails, type PlanComment, type PublicPlan } from '@/lib/collaboration';
import { supabase } from '@/lib/supabase';

const CARD = 'bg-[#022c22]/70 border border-[#C9A84C]/20 rounded-2xl p-6';
const QUADRANTS = [['strength', 'Strengths'], ['weakness', 'Weaknesses'], ['opportunity', 'Opportunities'], ['threat', 'Threats']] as const;

/**
 * Read-only plan. /share/:shareId opens a public link for anyone;
 * /shared-plan/:planId opens a plan shared with the signed-in person.
 */
const SharedPlanView: React.FC = () => {
  const { shareId, planId } = useParams<{ shareId?: string; planId?: string }>();
  const { user, isLoading: authLoading } = useAuth();
  const userId = user?.id;
  const [plan, setPlan] = useState<PublicPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (planId && authLoading) return;
    let cancelled = false;
    (async () => {
      setLoading(true); setError(null);
      try {
        if (planId && !userId) throw new Error('Please sign in to open this plan.');
        const data = planId
          ? await rpc<PublicPlan | null>('get_shared_plan', { p_plan: planId })
          : await rpc<PublicPlan | null>('get_plan_by_link', { p_token: shareId });
        if (!data) {
          throw new Error(planId
            ? 'This plan is not shared with you, or it was removed.'
            : 'This link does not work any more. Ask the person who sent it for a new one.');
        }
        if (!cancelled) setPlan(data);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'The plan could not be opened.');
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [shareId, planId, userId, authLoading]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#011a12] flex items-center justify-center" role="status" aria-label="Opening the plan">
        <Loader2 className="w-8 h-8 text-[#C9A84C] animate-spin" />
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="min-h-screen bg-[#011a12] flex flex-col items-center justify-center text-center p-6">
        <Lock className="w-12 h-12 text-[#C9A84C] mb-4" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-white mb-2">Plan unavailable</h1>
        <p className="text-[#a3bfb3] mb-6">{error}</p>
        <Link to="/team-collaboration" className="px-5 py-2.5 rounded-xl bg-[#C9A84C] text-[#022c22] font-bold text-sm">Go to BIRD</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#011a12] text-[#ecfdf5]">
      <header className="bg-[#022c22] border-b border-[#C9A84C]/20 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="hidden sm:block"><StratLogo size="md" /></div>
            <div className="min-w-0">
              <h1 className="font-bold text-lg text-white truncate">{plan.name}</h1>
              <p className="text-xs text-[#a3bfb3]">Shared by {plan.ownerName} · Updated {formatTimeAgo(plan.updatedAt)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
          <span className="px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 bg-[#C9A84C]/15 text-[#E8C560]">
            {plan.canComment ? <><MessageCircle className="w-3 h-3" /> Can comment</> : <><Eye className="w-3 h-3" /> View only</>}
          </span>
          <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
        <section className={CARD}>
          <h2 className="text-xl font-bold text-white mb-3">{plan.organization || plan.name}</h2>
          {([['Vision', plan.vision], ['Mission', plan.mission], ['Strategic intent', plan.strategicIntent]] as const).map(([label, text]) => (
            text ? <p key={label} className="text-sm mt-2 leading-relaxed"><strong className="text-[#E8C560]">{label}:</strong> {text}</p> : null
          ))}
        </section>

        {plan.swotItems.length > 0 && (
          <section className={CARD}>
            <h2 className="text-lg font-bold text-white mb-3">SWOT Analysis</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {QUADRANTS.map(([category, label]) => (
                <div key={category}>
                  <h3 className="font-bold text-sm text-[#E8C560] mb-2">{label}</h3>
                  <ul className="space-y-2 text-sm list-disc pl-5">
                    {plan.swotItems.filter((i) => i.category === category).map((i) => <li key={i.id}>{i.description}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {plan.cldNodes.length > 0 && (
          <section className={CARD}>
            <h2 className="text-lg font-bold text-white mb-1">Causal Loop Diagram</h2>
            <p className="text-xs text-[#a3bfb3] mb-3">{plan.cldNodes.length} variables, {plan.cldLinkCount} links</p>
            <div className="flex flex-wrap gap-2">
              {plan.cldNodes.map((n, i) => <span key={i} className="bg-[#064e3b]/40 rounded-lg px-3 py-1.5 text-xs">{n.label || `Variable ${i + 1}`}</span>)}
            </div>
          </section>
        )}

        {plan.objectives.length > 0 && (
          <section className={CARD}>
            <h2 className="text-lg font-bold text-white mb-3">Strategic Objectives</h2>
            <ul className="space-y-5">
              {plan.objectives.map((o) => (
                <li key={o.id}>
                  <h3 className="font-bold text-white text-sm">{o.objective}</h3>
                  {o.description && <p className="text-sm text-[#a3bfb3] mt-1">{o.description}</p>}
                  <ul className="mt-2 space-y-1">
                    {o.kpis.map((k) => (
                      <li key={k.id} className="text-sm flex flex-wrap justify-between gap-x-4 border-t border-[#C9A84C]/10 pt-1">
                        <span>{k.name}</span>
                        <span className="text-[#E8C560]">{k.currentValue ?? '-'} of {k.targetValue ?? '-'} {k.unit}{k.status && ` · ${k.status.replace('-', ' ')}`}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        )}

        {planId && userId && <Comments planId={planId} userId={userId} canComment={!!plan.canComment} />}
      </main>
    </div>
  );
};

const Comments: React.FC<{ planId: string; userId: string; canComment: boolean }> = ({ planId, userId, canComment }) => {
  const [comments, setComments] = useState<PlanComment[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setComments((await rpc<PlanComment[]>('list_plan_comments', { p_plan: planId })) ?? []); }
    catch { setError('Comments could not be loaded.'); }
  }, [planId]);
  useEffect(() => { void load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const { error: failed } = await supabase.from('plan_comments').insert({ plan_id: planId, user_id: userId, content: text.trim() });
    if (failed) setError('Your comment was not saved. Please try again.');
    else { setText(''); await load(); void sendQueuedEmails(); }
    setBusy(false);
  };

  return (
    <section id="comments" className={CARD}>
      <h2 className="text-lg font-bold text-white mb-3">Comments</h2>
      {canComment && (
        <form onSubmit={submit} className="mb-5">
          <label htmlFor="shared-comment" className="sr-only">Your comment</label>
          <textarea id="shared-comment" value={text} onChange={(e) => setText(e.target.value)} maxLength={5000} rows={3} placeholder="Write a comment"
            className="w-full p-3 rounded-xl bg-[#011a12] border border-[#C9A84C]/30 text-sm text-[#ecfdf5] placeholder:text-[#a3bfb3] focus:outline-none focus:ring-2 focus:ring-[#C9A84C]" />
          <button disabled={busy || !text.trim()} className="mt-2 px-5 py-2.5 rounded-xl bg-[#C9A84C] text-[#022c22] font-bold text-sm disabled:opacity-50">Add comment</button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-rose-300 mb-3">{error}</p>}
      {comments.length === 0 && !error && <p className="text-sm text-[#a3bfb3]">No comments yet.</p>}
      <ul className="space-y-4">
        {comments.map((c) => (
          <li key={c.id} className="border-t border-[#C9A84C]/10 pt-3">
            <p className="text-sm"><strong className="text-white">{c.user_name}</strong> <span className="text-xs text-[#a3bfb3]">{formatTimeAgo(c.created_at)}{c.is_resolved && ' · Resolved'}</span></p>
            <p className="text-sm mt-1 whitespace-pre-wrap break-words">{c.content}</p>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default SharedPlanView;
