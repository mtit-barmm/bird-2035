// View 02 · Behaviour Over Time — illustrative trajectories 2026–2035 for each archetype,
// status quo vs. BIRD intervention, with a time scrubber, playback and live readouts.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Info, Pause, Play, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BOT_PHASES, BOT_YEARS, EXPLORER_ARCHETYPES, botValues } from '@/data/bird/archetypeExplorer';
import { SD, SERIES_COLOR } from './palette';

type Regime = 'compare' | 'bird' | 'sq';

const W = 840;
const H = 340;
const PAD = { l: 52, r: 24, t: 34, b: 40 };
const PW = W - PAD.l - PAD.r;
const PH = H - PAD.t - PAD.b;
const STEPS = 90; // 0.1-year resolution across 9 intervals
const xAt = (i: number) => PAD.l + (i / 9) * PW;
const yAt = (v: number) => PAD.t + ((100 - v) / 100) * PH;

function interp(arr: number[], pos: number) {
  const i = Math.min(8, Math.floor(pos));
  const f = pos - i;
  return arr[i] + (arr[i + 1] - arr[i]) * f;
}

function smooth(vals: number[]) {
  const pts = vals.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const cx = ((pts[i].x + pts[i + 1].x) / 2).toFixed(1);
    d += ` C ${cx} ${pts[i].y.toFixed(1)}, ${cx} ${pts[i + 1].y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
  }
  return d;
}

interface Props {
  archId: string;
  onArchChange: (id: string) => void;
}

const BehaviorOverTime: React.FC<Props> = ({ archId, onArchChange }) => {
  const arch = EXPLORER_ARCHETYPES.find(a => a.id === archId) ?? EXPLORER_ARCHETYPES[0];
  const [regime, setRegime] = useState<Regime>('compare');
  const [step, setStep] = useState(STEPS);
  const [playing, setPlaying] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setStep(s => {
        if (s >= STEPS) { setPlaying(false); return STEPS; }
        return s + 1;
      });
    }, 70);
    return () => clearInterval(t);
  }, [playing]);

  const pos = step / 10; // 0–9
  const year = 2026 + pos;
  const playX = xAt(pos);

  const data = useMemo(() => arch.bot.series.map(s => ({
    spec: s,
    sq: botValues(s, 'sq'),
    bird: botValues(s, 'bird'),
    color: SERIES_COLOR[s.role],
  })), [arch]);

  const phaseIdx = BOT_PHASES.findIndex(p => Math.round(year) <= p.to);
  const phase = BOT_PHASES[phaseIdx === -1 ? 2 : phaseIdx];
  const phaseNote = arch.bot.phases[phaseIdx === -1 ? 2 : phaseIdx];

  const togglePlay = () => {
    if (playing) { setPlaying(false); return; }
    if (step >= STEPS) setStep(0);
    setPlaying(true);
  };

  const onChartClick = (e: React.MouseEvent<SVGRectElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const p = Math.max(0, Math.min(9, ((x - PAD.l) / PW) * 9));
    setPlaying(false);
    setStep(Math.round(p * 10));
  };

  const showSq = regime !== 'bird';
  const showBird = regime !== 'sq';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#C9A84C]/20 bg-[#022c22]/60 p-3">
        <label className="flex flex-col gap-1 flex-1 min-w-[220px]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#a3bfb3]">Archetype / CLD</span>
          <select
            value={arch.id}
            onChange={e => onArchChange(e.target.value)}
            className="h-10 rounded-lg bg-[#022c22] border border-[#C9A84C]/30 text-[#ecfdf5] text-sm px-3"
          >
            {EXPLORER_ARCHETYPES.map(a => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
          </select>
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#a3bfb3]">Trajectory</span>
          <div className="flex rounded-lg border border-[#C9A84C]/30 overflow-hidden" role="group" aria-label="Trajectory regime">
            {([['compare', 'Compare'], ['bird', 'BIRD intervention'], ['sq', 'Status quo']] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setRegime(id)} aria-pressed={regime === id}
                className={cn('px-3 h-10 text-xs font-semibold', regime === id ? 'bg-[#C9A84C] text-[#022c22]' : 'text-[#ecfdf5]/85 hover:bg-[#C9A84C]/10')}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <button type="button" onClick={togglePlay}
          className="h-10 px-4 rounded-lg bg-[#C9A84C] text-[#022c22] text-xs font-bold flex items-center gap-1.5 hover:bg-[#E8C560]">
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {playing ? 'Pause' : 'Play 2026 → 2035'}
        </button>
        <button type="button" onClick={() => { setPlaying(false); setStep(0); }}
          className="h-10 px-3 rounded-lg border border-[#C9A84C]/30 text-[#a3bfb3] text-xs flex items-center gap-1.5 hover:text-[#E8C560]">
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>

      <div className="rounded-xl border border-[#C9A84C]/20 bg-[#022c22]/60 p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h3 className="text-sm font-bold text-[#ecfdf5]">{arch.name}</h3>
            <p className="text-[11px] text-[#a3bfb3]">{arch.bot.yTitle} · click the chart or drag the scrubber</p>
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] text-[#a3bfb3]">
            {data.map(d => (
              <span key={d.spec.key} className="flex items-center gap-1.5">
                <span className="w-4 h-[3px] rounded" style={{ background: d.color }} />{d.spec.label}
              </span>
            ))}
            {regime === 'compare' && (
              <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-[#a3bfb3]" />status quo</span>
            )}
          </div>
        </div>

        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" style={{ minHeight: 240 }} role="img"
          aria-label={`Behaviour over time for ${arch.name}, ${regime === 'compare' ? 'comparing status quo and BIRD intervention' : regime === 'bird' ? 'BIRD intervention' : 'status quo'}`}>
          <defs>
            <clipPath id="bot-clip"><rect x={PAD.l - 4} y={0} width={Math.max(0, playX - PAD.l + 4)} height={H} /></clipPath>
          </defs>

          {/* Phase bands */}
          {BOT_PHASES.map((p, i) => {
            const x0 = xAt(Math.max(0, p.from - 2026 - (i ? 0.5 : 0)));
            const x1 = xAt(Math.min(9, p.to - 2026 + (i < 2 ? 0.5 : 0)));
            return (
              <g key={p.num}>
                <rect x={x0} y={PAD.t} width={x1 - x0} height={PH} fill={i % 2 ? 'rgba(201,168,76,0.05)' : 'rgba(52,211,153,0.04)'} />
                <text x={(x0 + x1) / 2} y={PAD.t - 12} textAnchor="middle" fontSize="11" fontWeight={700} fill={phase.num === p.num ? SD.goldHi : SD.inkSoft}>
                  Phase {p.num} · {p.title} ({p.from}–{p.to})
                </text>
              </g>
            );
          })}

          {[0, 25, 50, 75, 100].map(v => (
            <g key={v}>
              <line x1={PAD.l} x2={W - PAD.r} y1={yAt(v)} y2={yAt(v)} stroke={v === 0 ? 'rgba(236,253,245,0.4)' : SD.ruleSoft} strokeDasharray={v === 0 ? undefined : '3 4'} />
              <text x={PAD.l - 8} y={yAt(v) + 4} textAnchor="end" fontSize="11" fill={SD.inkSoft}>{v}</text>
            </g>
          ))}
          {BOT_YEARS.map((y, i) => (
            <text key={y} x={xAt(i)} y={H - 14} textAnchor="middle" fontSize="11" fill={SD.inkSoft}>{y}</text>
          ))}

          {/* Intervention start */}
          {showBird && (
            <g>
              <line x1={xAt(1)} x2={xAt(1)} y1={PAD.t} y2={PAD.t + PH} stroke={SD.gold} strokeDasharray="4 3" strokeWidth={1.3} />
              <text x={xAt(1) + 5} y={PAD.t + 13} fontSize="10" fontWeight={700} fill={SD.goldHi}>BIRD interventions begin</text>
            </g>
          )}

          <g clipPath="url(#bot-clip)">
            {data.map(d => (
              <g key={d.spec.key}>
                {showSq && (
                  <path d={smooth(d.sq)} fill="none" stroke={d.color} strokeWidth={regime === 'compare' ? 1.8 : 3}
                    strokeDasharray={regime === 'compare' ? '5 5' : undefined} opacity={regime === 'compare' ? 0.5 : 1} />
                )}
                {showBird && <path d={smooth(d.bird)} fill="none" stroke={d.color} strokeWidth={3} strokeLinecap="round" />}
              </g>
            ))}
          </g>

          {/* Playhead */}
          <line x1={playX} x2={playX} y1={PAD.t} y2={PAD.t + PH} stroke={SD.ink} strokeWidth={1.6} />
          {data.map(d => {
            const v = interp(regime === 'sq' ? d.sq : d.bird, pos);
            return <circle key={d.spec.key} cx={playX} cy={yAt(v)} r={5} fill={d.color} stroke={SD.bg} strokeWidth={2} />;
          })}

          <rect x={PAD.l} y={PAD.t} width={PW} height={PH} fill="transparent" style={{ cursor: 'crosshair' }} onClick={onChartClick} />
        </svg>

        <div className="rounded-lg border border-[#C9A84C]/15 bg-[#022c22] p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
            <label htmlFor="bot-scrubber" className="text-[#a3bfb3]">Time scrubber</label>
            <span className="text-[#E8C560] tabular-nums">{year.toFixed(1)} · Phase {phase.num}</span>
          </div>
          <input id="bot-scrubber" type="range" min={0} max={STEPS} value={step}
            onChange={e => { setPlaying(false); setStep(Number(e.target.value)); }}
            className="w-full accent-[#C9A84C] h-6 cursor-pointer" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {data.map(d => {
            const active = interp(regime === 'sq' ? d.sq : d.bird, pos);
            const base = interp(d.sq, pos);
            const delta = active - base;
            return (
              <div key={d.spec.key} className="rounded-lg border border-[#C9A84C]/15 bg-[#022c22] px-3 py-2" style={{ borderTop: `3px solid ${d.color}` }}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#a3bfb3]">{d.spec.label}</p>
                <p className="text-2xl font-bold tabular-nums text-[#ecfdf5]">{Math.round(active)}</p>
                {regime !== 'sq' && (
                  <p className="text-[11px] tabular-nums" style={{ color: Math.abs(delta) < 0.5 ? SD.inkSoft : SD.goldHi }}>
                    {delta >= 0 ? '+' : '−'}{Math.abs(Math.round(delta))} vs status quo
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-lg border-l-4 border-[#C9A84C] bg-[#022c22] px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#a3bfb3]">Systems reading · Phase {phase.num} {phase.title}</p>
          <p className="text-sm text-[#ecfdf5]/90 mt-0.5 leading-relaxed">{phaseNote}</p>
        </div>

        <p className="flex items-start gap-1.5 text-[11px] text-[#a3bfb3] leading-relaxed">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          Illustrative behaviour-over-time hypotheses on a normalised 0–100 index, drawn to show the dynamic each archetype predicts.
          They are not measured series, approved targets or forecasts. Phases follow the BIRD implementation roadmap.
        </p>
      </div>
    </div>
  );
};

export default BehaviorOverTime;
