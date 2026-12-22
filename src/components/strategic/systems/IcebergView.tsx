// View 03 · Iceberg Model — Chapter 2, A.5 and Table 2-10.
import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { EXPLORER_ARCHETYPES, ICEBERG_LEVELS } from '@/data/bird/archetypeExplorer';

interface Props {
  onOpenArchetype: (id: string) => void;
}

const LAYER_BG = ['bg-[#C9A84C]/10', 'bg-[#064e3b]/50', 'bg-[#053f31]', 'bg-[#03291f]'];

const IcebergView: React.FC<Props> = ({ onOpenArchetype }) => {
  const [level, setLevel] = useState(4);
  const layer = ICEBERG_LEVELS.find(l => l.level === level) ?? ICEBERG_LEVELS[3];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)] gap-4 items-start">
      <div className="space-y-1.5" role="group" aria-label="Iceberg levels">
        {ICEBERG_LEVELS.map(l => (
          <React.Fragment key={l.level}>
            <button
              type="button"
              onClick={() => setLevel(l.level)}
              aria-pressed={level === l.level}
              className={cn(
                'w-full text-left rounded-lg border px-4 py-3 transition-all',
                LAYER_BG[l.level - 1],
                level === l.level ? 'border-[#C9A84C] border-l-4 shadow-md' : 'border-[#C9A84C]/15 hover:border-[#C9A84C]/50 hover:translate-x-0.5',
              )}
              style={{ marginLeft: `${(l.level - 1) * 4}%`, width: `${100 - (l.level - 1) * 4}%` }}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#C9A84C]">Level {l.level} · {l.question}</span>
              <span className="block text-sm font-bold text-[#ecfdf5]">{l.name}{l.level === 4 ? ' (highest leverage)' : ''}</span>
            </button>
            {l.level === 1 && (
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-sky-300 py-1" aria-hidden="true">
                <span className="flex-1 border-t-2 border-dashed border-sky-400/60" />waterline<span className="flex-1 border-t-2 border-dashed border-sky-400/60" />
              </div>
            )}
          </React.Fragment>
        ))}
        <p className="text-[11px] text-[#a3bfb3] pt-2">85% of survey respondents agreed the Iceberg Model describes BARMM's investment system (mean 4.26 / 5), per Chapter 2.</p>
      </div>

      <div className="rounded-xl border border-[#C9A84C]/20 border-t-4 border-t-[#C9A84C] bg-[#022c22]/60 p-4 space-y-3" aria-live="polite">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#C9A84C]">Chapter 2 · A.5 Deep presencing</span>
        <h3 className="text-base font-bold text-[#ecfdf5]">Level {layer.level}: {layer.name} — {layer.question}</h3>
        <p className="text-sm text-[#a3bfb3] leading-relaxed">{layer.desc}</p>
        <div className="overflow-x-auto rounded-lg border border-[#C9A84C]/15">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#022c22] text-[#a3bfb3] uppercase tracking-wider text-[10px]">
                <th className="text-left px-3 py-2">Indicator</th>
                <th className="text-left px-3 py-2">Target</th>
                <th className="text-left px-3 py-2">What it reveals</th>
              </tr>
            </thead>
            <tbody>
              {layer.indicators.map(r => (
                <tr key={r.indicator} className="border-t border-[#C9A84C]/10 text-[#ecfdf5]/85">
                  <td className="px-3 py-2 font-semibold">{r.indicator}</td>
                  <td className="px-3 py-2 tabular-nums text-[#E8C560]">{r.target}</td>
                  <td className="px-3 py-2">{r.reveals}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-[#a3bfb3]">Source: Table 2-10, Iceberg monitoring framework for the operating systems.</p>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#a3bfb3] mb-1.5">Related archetypes to explore</p>
          <div className="flex flex-wrap gap-1.5">
            {layer.archetypes.map(id => {
              const a = EXPLORER_ARCHETYPES.find(x => x.id === id);
              if (!a) return null;
              return (
                <button key={id} type="button" onClick={() => onOpenArchetype(id)}
                  className="text-[11px] px-2 py-1 rounded border border-[#C9A84C]/30 text-[#ecfdf5]/90 hover:bg-[#C9A84C]/10 hover:text-[#E8C560]">
                  {a.name} →
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default IcebergView;
