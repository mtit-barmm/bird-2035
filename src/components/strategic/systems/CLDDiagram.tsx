// Interactive causal loop diagram for one survey archetype.
// Edges are quadratic curves trimmed to the node boxes; polarity badges sit at the
// curve midpoint; delays are drawn as the double-hash "||" across the link; loop
// medallions (R/B) are clickable filters.
import React, { useMemo } from 'react';
import type { ExplorerArchetype, ExplorerNode } from '@/data/bird/archetypeExplorer';
import { EXPLORER_VIEWBOX } from '@/data/bird/archetypeExplorer';
import { SD, ROLE_COLOR } from './palette';

const NODE_W = 176;
const NODE_H = 54;

type Pt = { x: number; y: number };

const inside = (p: Pt, n: ExplorerNode, pad: number) => {
  const w = (n.w ?? NODE_W) / 2 + pad;
  const h = (n.h ?? NODE_H) / 2 + pad;
  return Math.abs(p.x - n.x) <= w && Math.abs(p.y - n.y) <= h;
};

interface EdgeGeom {
  d: string;
  mid: Pt;
  delayPt: Pt;
  tangent: Pt;
}

/** Quadratic curve from node centre to node centre, trimmed where it leaves/enters the boxes. */
function edgeGeometry(src: ExplorerNode, dst: ExplorerNode, bow = 0): EdgeGeom {
  const dx = dst.x - src.x;
  const dy = dst.y - src.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const c = { x: (src.x + dst.x) / 2 + nx * bow, y: (src.y + dst.y) / 2 + ny * bow };
  const at = (t: number): Pt => ({
    x: (1 - t) ** 2 * src.x + 2 * (1 - t) * t * c.x + t * t * dst.x,
    y: (1 - t) ** 2 * src.y + 2 * (1 - t) * t * c.y + t * t * dst.y,
  });
  const N = 64;
  const pts = Array.from({ length: N + 1 }, (_, i) => at(i / N));
  let a = 0;
  while (a < N && inside(pts[a], src, 3)) a++;
  let b = N;
  while (b > a && inside(pts[b], dst, 7)) b--;
  const seg = pts.slice(a, b + 1);
  if (seg.length < 2) seg.push(pts[N]);
  const d = seg.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const midIdx = Math.floor(seg.length / 2);
  const delayIdx = Math.max(1, Math.floor(seg.length * 0.3));
  const p0 = seg[Math.max(0, delayIdx - 1)];
  const p1 = seg[Math.min(seg.length - 1, delayIdx + 1)];
  const tl = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
  return {
    d,
    mid: seg[midIdx],
    delayPt: seg[delayIdx],
    tangent: { x: (p1.x - p0.x) / tl, y: (p1.y - p0.y) / tl },
  };
}

interface Props {
  arch: ExplorerArchetype;
  loopFilter: string; // 'all' or loop id
  selectedNodeId: string | null;
  showLevers: boolean;
  onSelectNode: (id: string) => void;
  onSelectLoop: (id: string) => void;
}

const CLDDiagram: React.FC<Props> = ({ arch, loopFilter, selectedNodeId, showLevers, onSelectNode, onSelectLoop }) => {
  const nodeMap = useMemo(() => Object.fromEntries(arch.nodes.map(n => [n.id, n])), [arch]);
  const loopNodes = useMemo(() => {
    if (loopFilter === 'all') return null;
    const s = new Set<string>();
    arch.edges.filter(e => e.loops.includes(loopFilter)).forEach(e => { s.add(e.from); s.add(e.to); });
    return s;
  }, [arch, loopFilter]);

  const leverIds = useMemo(() => new Set(arch.nodes.filter(n => n.role === 'lever').map(n => n.id)), [arch]);
  const hiddenNode = (id: string) => !showLevers && leverIds.has(id) && !arch.edges.some(e => e.loops.length > 0 && (e.from === id || e.to === id));

  const { w: W, h: H } = EXPLORER_VIEWBOX;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto block select-none"
      style={{ minHeight: 320 }}
      role="img"
      aria-label={`Causal loop diagram: ${arch.name}`}
    >
      <defs>
        {[
          { id: 'sd-arr-plus', fill: SD.plus },
          { id: 'sd-arr-minus', fill: SD.minus },
          { id: 'sd-arr-dim', fill: '#4b6b5f' },
        ].map(m => (
          <marker key={m.id} id={m.id} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 1 L9 5 L0 9 z" fill={m.fill} />
          </marker>
        ))}
        <pattern id="sd-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill="rgba(236,253,245,0.07)" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={W} height={H} fill="url(#sd-grid)" />

      {/* Loop medallions (behind edges so arrows stay legible) */}
      {arch.loops.map(lp => {
        const active = loopFilter === lp.id;
        const dim = loopFilter !== 'all' && !active;
        const ring = lp.kind === 'R' ? SD.loopR : SD.loopB;
        const tint = lp.kind === 'R' ? SD.loopRTint : SD.loopBTint;
        return (
          <g
            key={lp.id}
            role="button"
            tabIndex={0}
            aria-pressed={active}
            aria-label={`${lp.kind === 'R' ? 'Reinforcing' : 'Balancing'} loop ${lp.id}: ${lp.name}`}
            onClick={() => onSelectLoop(active ? 'all' : lp.id)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectLoop(active ? 'all' : lp.id); } }}
            style={{ cursor: 'pointer', opacity: dim ? 0.25 : 1, transition: 'opacity 150ms' }}
            className="focus:outline-none"
          >
            <circle cx={lp.cx} cy={lp.cy} r={21} fill={active ? ring : tint} stroke={ring} strokeWidth={2} strokeDasharray="96 36" />
            <path d={`M ${lp.cx + 15} ${lp.cy - 18} l 7 2 l -5 5 z`} fill={ring} />
            <text x={lp.cx} y={lp.cy + 5} textAnchor="middle" fontSize="14" fontWeight={800} fill={active ? SD.bg : ring} style={{ pointerEvents: 'none' }}>
              {lp.id}
            </text>
          </g>
        );
      })}

      {/* Edges */}
      {arch.edges.map((e, i) => {
        const s = nodeMap[e.from];
        const t = nodeMap[e.to];
        if (!s || !t) return null;
        if (hiddenNode(e.from) || hiddenNode(e.to)) return null;
        const g = edgeGeometry(s, t, e.curve ?? 0);
        const exo = e.loops.length === 0;
        const inLoop = loopFilter === 'all' || e.loops.includes(loopFilter);
        const touchesSel = !!selectedNodeId && (e.from === selectedNodeId || e.to === selectedNodeId);
        const dim = !inLoop;
        const col = e.pol === '+' ? SD.plus : SD.minus;
        const stroke = dim ? '#4b6b5f' : col;
        const marker = dim ? 'url(#sd-arr-dim)' : e.pol === '+' ? 'url(#sd-arr-plus)' : 'url(#sd-arr-minus)';
        const perp = { x: -g.tangent.y, y: g.tangent.x };
        return (
          <g key={i} style={{ opacity: dim ? 0.35 : 1, transition: 'opacity 150ms' }}>
            <path d={g.d} fill="none" stroke={stroke} strokeWidth={dim ? 1.6 : touchesSel ? 3.2 : 2.2} strokeDasharray={exo ? '6 4' : undefined} markerEnd={marker} strokeLinecap="round" />
            {e.delay && (
              <g stroke={dim ? '#4b6b5f' : SD.delay} strokeWidth={2.4}>
                {[-3, 3].map(o => (
                  <line
                    key={o}
                    x1={g.delayPt.x + g.tangent.x * o - perp.x * 8}
                    y1={g.delayPt.y + g.tangent.y * o - perp.y * 8}
                    x2={g.delayPt.x + g.tangent.x * o + perp.x * 8}
                    y2={g.delayPt.y + g.tangent.y * o + perp.y * 8}
                  />
                ))}
              </g>
            )}
            <circle cx={g.mid.x} cy={g.mid.y} r={10.5} fill={SD.bg} stroke={stroke} strokeWidth={1.6} />
            <circle cx={g.mid.x} cy={g.mid.y} r={10.5} fill={dim ? 'transparent' : e.pol === '+' ? SD.plusTint : SD.minusTint} />
            <text x={g.mid.x} y={g.mid.y + 4.5} textAnchor="middle" fontSize="14" fontWeight={800} fill={stroke} style={{ pointerEvents: 'none' }}>
              {e.pol === '+' ? '+' : '−'}
            </text>
          </g>
        );
      })}

      {/* Nodes */}
      {arch.nodes.map(n => {
        if (hiddenNode(n.id)) return null;
        const w = n.w ?? NODE_W;
        const h = n.h ?? NODE_H;
        const x = n.x - w / 2;
        const y = n.y - h / 2;
        const sel = selectedNodeId === n.id;
        const dim = loopNodes ? !loopNodes.has(n.id) : false;
        const accent = ROLE_COLOR[n.role];
        const lines = n.label.split('\n');
        return (
          <g
            key={n.id}
            role="button"
            tabIndex={0}
            aria-pressed={sel}
            aria-label={n.label.replace('\n', ' ')}
            onClick={() => onSelectNode(n.id)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectNode(n.id); } }}
            style={{ cursor: 'pointer', opacity: dim ? 0.3 : 1, transition: 'opacity 150ms' }}
            className="focus:outline-none [&:focus-visible>rect:first-child]:stroke-[#E8C560]"
          >
            <rect x={x} y={y} width={w} height={h} rx={8} fill={sel ? 'var(--sd-nodeSel)' : SD.node} stroke={sel ? accent : 'rgba(201,168,76,0.28)'} strokeWidth={sel ? 2.6 : 1.3} />
            <rect x={x} y={y} width={6} height={h} rx={3} fill={accent} />
            {n.role === 'lever' && (
              <text x={x + w - 8} y={y + 13} textAnchor="end" fontSize="9" fontWeight={800} fill={SD.gold}>⚡</text>
            )}
            <text x={n.x + 3} y={lines.length > 1 ? n.y - 3 : n.y + 4} textAnchor="middle" fontSize="13.5" fontWeight={700} fill={SD.ink} style={{ pointerEvents: 'none' }}>
              {lines[0]}
            </text>
            {lines[1] && (
              <text x={n.x + 3} y={n.y + 14} textAnchor="middle" fontSize="12" fontWeight={600} fill={SD.inkSoft} style={{ pointerEvents: 'none' }}>
                {lines[1]}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

export default CLDDiagram;
