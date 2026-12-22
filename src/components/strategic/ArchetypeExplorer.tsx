// View 01 · Systems Archetypes & CLDs — the 12 diagrams validated in the BIRD survey.
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Download, ExternalLink, GitBranch, Image as ImageIcon, LineChart, Target, Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { calculateSWOTMetric } from '@/lib/formulas';
import type { SWOTItem } from '@/lib/strategicPlanStore';
import { EXPLORER_ARCHETYPES, type ExplorerArchetype } from '@/data/bird/archetypeExplorer';
import CLDDiagram from './CLDDiagram';
import { ROLE_COLOR, ROLE_LABEL, SD, meadowsTier } from './palette';

export interface ValidationStat {
  meanScore: number;
  pctAccurate: number;
  pctRevision: number;
  n: number;
}

interface Props {
  archId: string;
  onArchChange: (id: string) => void;
  validation: Record<string, ValidationStat>;
  swotBaseline: SWOTItem[];
  onOpenBot: (id: string) => void;
  onLoadToBuilder: (arch: ExplorerArchetype) => void;
}

const SWOT_INDEX_LABEL: Record<string, string> = {
  strength: 'RI', opportunity: 'RI', weakness: 'Risk', threat: 'VI',
};

const ArchetypeExplorer: React.FC<Props> = ({ archId, onArchChange, validation, swotBaseline, onOpenBot, onLoadToBuilder }) => {
  const arch = EXPLORER_ARCHETYPES.find(a => a.id === archId) ?? EXPLORER_ARCHETYPES[0];
  const [loopFilter, setLoopFilter] = useState('all');
  const [nodeId, setNodeId] = useState<string | null>(arch.nodes[0]?.id ?? null);
  const [showLevers, setShowLevers] = useState(true);

  useEffect(() => {
    setLoopFilter('all');
    setNodeId(arch.nodes[0]?.id ?? null);
  }, [arch]);

  const node = arch.nodes.find(n => n.id === nodeId) ?? arch.nodes[0];
  const nodeLabel = (id: string) => arch.nodes.find(n => n.id === id)?.label.replace('\n', ' ') ?? id;
  const related = arch.edges.filter(e => e.from === node.id || e.to === node.id);
  const activeLoop = arch.loops.find(l => l.id === loopFilter);
  const loopChain = useMemo(() => {
    if (!activeLoop) return [];
    const es = arch.edges.filter(e => e.loops.includes(activeLoop.id));
    if (!es.length) return [];
    const out = new Map(es.map(e => [e.from, e]));
    const chain = [es[0]];
    while (chain.length < es.length) {
      const nxt = out.get(chain[chain.length - 1].to);
      if (!nxt || nxt === es[0]) break;
      chain.push(nxt);
    }
    return chain;
  }, [arch, activeLoop]);

  const stat = arch.validationField ? validation[arch.validationField] : undefined;
  const swot = arch.swotIds.map(id => swotBaseline.find(s => s.id === id)).filter(Boolean) as SWOTItem[];
  const idx = EXPLORER_ARCHETYPES.findIndex(a => a.id === arch.id);

  return (
    <div className="space-y-4">
      {/* Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2" role="tablist" aria-label="Survey CLDs and archetypes">
        {EXPLORER_ARCHETYPES.map(a => {
          const sel = a.id === arch.id;
          const v = a.validationField ? validation[a.validationField] : undefined;
          return (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={sel}
              onClick={() => onArchChange(a.id)}
              className={cn(
                'text-left rounded-lg border border-l-4 px-3 py-2 min-h-[64px] flex flex-col gap-0.5 transition-colors',
                sel ? 'bg-[#C9A84C]/10 border-[#C9A84C]/50 border-l-[#C9A84C]' : 'bg-[#022c22]/60 border-[#C9A84C]/15 border-l-[#C9A84C]/15 hover:border-[#C9A84C]/40',
              )}
            >
              <span className={cn('text-[10px] font-bold uppercase tracking-wider', sel ? 'text-[#E8C560]' : 'text-[#a3bfb3]')}>
                {a.code}{v ? ` · ${v.meanScore.toFixed(2)}` : ''}
              </span>
              <span className="text-[13px] font-semibold text-[#ecfdf5] leading-tight">{a.name}</span>
              <span className="text-[11px] text-[#a3bfb3] leading-snug line-clamp-1">{a.tagline}</span>
            </button>
          );
        })}
      </div>

      {/* Banner */}
      <div className="rounded-xl border border-[#C9A84C]/25 border-l-4 border-l-[#C9A84C] bg-[#022c22]/60 p-4 flex flex-wrap gap-4 justify-between">
        <div className="min-w-0 flex-1 basis-[420px]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#C9A84C] mb-1">{arch.surveySection} · {arch.kind}</p>
          <h3 className="text-lg font-bold text-[#ecfdf5]">{arch.name}</h3>
          <p className="text-sm text-[#a3bfb3] mt-1 leading-relaxed max-w-3xl">{arch.summary}</p>
        </div>
        <div className="flex flex-wrap content-start gap-1.5 basis-[260px]">
          <span className="text-[11px] px-2 py-1 rounded border border-[#C9A84C]/30 text-[#ecfdf5]">{arch.cluster}</span>
          <span className="text-[11px] px-2 py-1 rounded border border-[#C9A84C]/40 bg-[#C9A84C]/10 text-[#E8C560] font-semibold">{arch.clp}</span>
          {stat && (
            <span
              className={cn('text-[11px] px-2 py-1 rounded border font-semibold',
                stat.meanScore >= 3 ? 'border-emerald-500/40 text-[#34d399]' : stat.meanScore < 2.75 ? 'border-red-500/40 text-red-300' : 'border-[#C9A84C]/40 text-[#E8C560]')}
              title="Survey mean on a 0–4 accuracy scale (Very accurately = 4)"
            >
              Survey {stat.meanScore.toFixed(2)}/4 · {stat.pctAccurate}% accurate+ · n={stat.n}
            </span>
          )}
          {arch.ch2Accuracy && (
            <span className="text-[11px] px-2 py-1 rounded border border-[#C9A84C]/30 text-[#a3bfb3]" title="Report Chapter 2: share rating it very or somewhat accurate">
              Ch. 2: {arch.ch2Accuracy} rated accurate
            </span>
          )}
        </div>
      </div>

      {arch.caveat && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-300 shrink-0" />
          <p className="text-xs text-[#ecfdf5]/80 leading-relaxed">{arch.caveat}</p>
        </div>
      )}

      {/* Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4 items-start">
        <div className="rounded-xl border border-[#C9A84C]/20 bg-[#022c22]/60 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter feedback loops">
              {[{ id: 'all', label: 'All loops', kind: null as null | 'R' | 'B' }, ...arch.loops.map(l => ({ id: l.id, label: `${l.id} · ${l.name}`, kind: l.kind }))].map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setLoopFilter(p.id)}
                  aria-pressed={loopFilter === p.id}
                  className={cn(
                    'px-2.5 py-1.5 rounded-md text-[11px] font-semibold border transition-colors min-h-[32px]',
                    loopFilter === p.id
                      ? p.kind === 'B' ? 'bg-sky-400 text-[#022c22] border-sky-400' : 'bg-[#C9A84C] text-[#022c22] border-[#C9A84C]'
                      : 'bg-transparent text-[#ecfdf5]/85 border-[#C9A84C]/25 hover:border-[#C9A84C]/60',
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {arch.nodes.some(n => n.role === 'lever') && (
              <button
                type="button"
                onClick={() => setShowLevers(v => !v)}
                aria-pressed={showLevers}
                className={cn('px-2.5 py-1.5 rounded-md text-[11px] font-semibold border min-h-[32px] flex items-center gap-1',
                  showLevers ? 'border-[#C9A84C]/60 text-[#E8C560] bg-[#C9A84C]/10' : 'border-[#C9A84C]/25 text-[#a3bfb3]')}
              >
                <Zap className="w-3 h-3" /> Policy levers {showLevers ? 'on' : 'off'}
              </button>
            )}
          </div>

          <div className="rounded-lg border border-[#C9A84C]/15 bg-[#022c22] overflow-hidden">
            <CLDDiagram
              arch={arch}
              loopFilter={loopFilter}
              selectedNodeId={loopFilter === 'all' ? node.id : null}
              showLevers={showLevers}
              onSelectNode={id => { setNodeId(id); setLoopFilter('all'); }}
              onSelectLoop={setLoopFilter}
            />
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#a3bfb3] px-1">
            <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 rounded" style={{ background: SD.plus }} />+ same direction</span>
            <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 rounded" style={{ background: SD.minus }} />− opposite direction</span>
            <span className="flex items-center gap-1.5"><strong style={{ color: SD.delay }}>||</strong> delay</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2" style={{ borderColor: SD.loopR }} />R reinforcing</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2" style={{ borderColor: SD.loopB }} />B balancing</span>
            <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-[#a3bfb3]" />policy lever (outside loops)</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-1 border-t border-[#C9A84C]/15">
            <button type="button" onClick={() => onArchChange(EXPLORER_ARCHETYPES[(idx - 1 + EXPLORER_ARCHETYPES.length) % EXPLORER_ARCHETYPES.length].id)}
              className="px-2.5 py-1.5 rounded-md text-xs border border-[#C9A84C]/25 text-[#ecfdf5]/85 hover:border-[#C9A84C]/60 flex items-center gap-1">
              <ArrowLeft className="w-3 h-3" /> Previous
            </button>
            <button type="button" onClick={() => onArchChange(EXPLORER_ARCHETYPES[(idx + 1) % EXPLORER_ARCHETYPES.length].id)}
              className="px-2.5 py-1.5 rounded-md text-xs border border-[#C9A84C]/25 text-[#ecfdf5]/85 hover:border-[#C9A84C]/60 flex items-center gap-1">
              Next <ArrowRight className="w-3 h-3" />
            </button>
            <span className="flex-1" />
            <a href={arch.imageUrl} target="_blank" rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-md text-xs border border-[#C9A84C]/25 text-[#a3bfb3] hover:text-[#E8C560] flex items-center gap-1">
              <ImageIcon className="w-3 h-3" /> Diagram as surveyed <ExternalLink className="w-3 h-3" />
            </a>
            <button type="button" onClick={() => onOpenBot(arch.id)}
              className="px-2.5 py-1.5 rounded-md text-xs font-semibold border border-sky-400/40 text-sky-300 hover:bg-sky-400/10 flex items-center gap-1">
              <LineChart className="w-3 h-3" /> Behaviour over time
            </button>
            <button type="button" onClick={() => onLoadToBuilder(arch)}
              className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[#C9A84C] text-[#022c22] hover:bg-[#E8C560] flex items-center gap-1">
              <Download className="w-3 h-3" /> Load into CLD Builder
            </button>
          </div>
        </div>

        {/* Inspector */}
        <div className="space-y-3">
          {activeLoop ? (
            <div className="rounded-xl border border-[#C9A84C]/20 border-t-4 bg-[#022c22]/60 p-4 space-y-3" style={{ borderTopColor: activeLoop.kind === 'R' ? SD.loopR : SD.loopB }} aria-live="polite">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded"
                  style={{ background: activeLoop.kind === 'R' ? SD.loopRTint : SD.loopBTint, color: activeLoop.kind === 'R' ? SD.goldHi : '#7dd3fc' }}>
                  {activeLoop.kind === 'R' ? 'Reinforcing loop' : 'Balancing loop'}
                </span>
                <button type="button" onClick={() => setLoopFilter('all')} className="text-[11px] text-[#a3bfb3] hover:text-[#E8C560]">Show all loops</button>
              </div>
              <h4 className="text-base font-bold text-[#ecfdf5]">{activeLoop.id}: {activeLoop.name}</h4>
              <p className="text-sm text-[#a3bfb3] leading-relaxed">{activeLoop.desc}</p>
              <ol className="space-y-1.5">
                {loopChain.map((e, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs rounded-md border border-[#C9A84C]/15 bg-[#022c22] p-2">
                    <PolBadge pol={e.pol} />
                    <div>
                      <strong className="text-[#ecfdf5]">{nodeLabel(e.from)} → {nodeLabel(e.to)}</strong>
                      {e.delay && <span className="ml-1 text-[10px] font-bold" style={{ color: SD.delay }}>|| delay</span>}
                      <p className="text-[#a3bfb3] mt-0.5">{e.note}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="text-[11px] text-[#a3bfb3]">
                {loopChain.filter(e => e.pol === '-').length} negative link(s): {loopChain.filter(e => e.pol === '-').length % 2 === 0 ? 'even → reinforcing' : 'odd → balancing'}.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#C9A84C]/20 border-t-4 bg-[#022c22]/60 p-4 space-y-3" style={{ borderTopColor: ROLE_COLOR[node.role] }} aria-live="polite">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded border" style={{ color: ROLE_COLOR[node.role], borderColor: ROLE_COLOR[node.role] }}>
                  {ROLE_LABEL[node.role]}
                </span>
                <span className="text-[10px] text-[#a3bfb3]">Click any variable or loop medallion</span>
              </div>
              <h4 className="text-base font-bold text-[#ecfdf5]">{node.label.replace('\n', ' ')}</h4>
              <p className="text-sm text-[#a3bfb3] leading-relaxed">{node.desc}</p>
              {node.evidence && (
                <div className="rounded-md border-l-2 border-[#C9A84C] bg-[#022c22] px-3 py-2 text-xs text-[#ecfdf5]/85">{node.evidence}</div>
              )}
              <ul className="space-y-1.5">
                {related.map((e, i) => {
                  const out = e.from === node.id;
                  return (
                    <li key={i} className="flex items-start gap-2 text-xs rounded-md border border-[#C9A84C]/15 bg-[#022c22] p-2">
                      <PolBadge pol={e.pol} />
                      <div className="min-w-0">
                        <strong className="text-[#ecfdf5]">{out ? `Drives → ${nodeLabel(e.to)}` : `← Driven by ${nodeLabel(e.from)}`}</strong>
                        {e.delay && <span className="ml-1 text-[10px] font-bold" style={{ color: SD.delay }}>|| delay</span>}
                        {e.loops.length > 0 && <span className="ml-1 text-[10px] text-[#a3bfb3]">[{e.loops.join(', ')}]</span>}
                        <p className="text-[#a3bfb3] mt-0.5">{e.note}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Leverage */}
          <div className="rounded-xl border border-[#C9A84C]/20 border-l-4 border-l-[#C9A84C] bg-[#022c22]/60 p-4 space-y-2.5">
            <h4 className="text-sm font-bold text-[#E8C560] flex items-center gap-1.5"><Target className="w-4 h-4" /> How BIRD breaks this pattern</h4>
            <p className="text-xs text-[#ecfdf5]/85 leading-relaxed">{arch.leverageResponse}</p>
            <ul className="space-y-1.5">
              {arch.meadows.map(m => (
                <li key={m.level + m.area} className="flex items-start gap-2 text-xs">
                  <span className={cn('shrink-0 text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums', meadowsTier(m.level))}>L{m.level}</span>
                  <span className="text-[#a3bfb3]"><strong className="text-[#ecfdf5]">{m.area}:</strong> {m.action}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Linked SWOT evidence (survey-scored, exact BIRD formulas) */}
          {swot.length > 0 && (
            <div className="rounded-xl border border-[#C9A84C]/20 bg-[#022c22]/60 p-4 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#a3bfb3] flex items-center gap-1.5"><GitBranch className="w-3.5 h-3.5" /> Linked SWOT evidence (survey-scored)</h4>
              {swot.map(s => (
                <div key={s.id} className="flex items-start justify-between gap-2 text-xs">
                  <span className="text-[#ecfdf5]/85 leading-snug">
                    <span className="uppercase text-[9px] font-bold mr-1 text-[#a3bfb3]">{s.category}</span>
                    {s.description.split(' — ')[0]}
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-[#E8C560]">
                    {SWOT_INDEX_LABEL[s.category]} {calculateSWOTMetric(s.category, s.impactScore, s.likelihoodScore).toFixed(2)}
                  </span>
                </div>
              ))}
              <p className="text-[10px] text-[#a3bfb3]">Respondent means for Impact and Likelihood, scored with the formulas in lib/formulas.ts.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const PolBadge: React.FC<{ pol: '+' | '-' }> = ({ pol }) => (
  <span
    className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[12px] font-black border"
    style={{ color: pol === '+' ? SD.plus : SD.minus, borderColor: pol === '+' ? SD.plus : SD.minus, background: pol === '+' ? SD.plusTint : SD.minusTint }}
    aria-label={pol === '+' ? 'same direction' : 'opposite direction'}
  >
    {pol === '+' ? '+' : '−'}
  </span>
);

export default ArchetypeExplorer;
