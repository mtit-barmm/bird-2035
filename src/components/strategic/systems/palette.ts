// Systems Diagnosis Workbench · colour tokens (BIRD deep-green + gold "Liquid Glass")
// Polarity follows the existing CLD Builder legend: + emerald, − red.
// Loops: reinforcing = gold, balancing = sky.
import type { NodeRole, SeriesRole } from '@/data/bird/archetypeExplorer';

export const SD = {
  bg: '#022c22',
  panel: '#03362a',
  node: '#053f31',
  ink: '#ecfdf5',
  inkSoft: '#a3bfb3',
  rule: 'rgba(201,168,76,0.22)',
  ruleSoft: 'rgba(163,191,179,0.18)',
  gold: '#C9A84C',
  goldHi: '#E8C560',
  plus: '#34d399',
  plusTint: 'rgba(52,211,153,0.16)',
  minus: '#f87171',
  minusTint: 'rgba(248,113,113,0.16)',
  loopR: '#C9A84C',
  loopRTint: 'rgba(201,168,76,0.18)',
  loopB: '#38bdf8',
  loopBTint: 'rgba(56,189,248,0.16)',
  delay: '#fbbf24',
};

export const ROLE_COLOR: Record<NodeRole, string> = {
  symptom: '#f87171',
  fix: '#c084fc',
  lever: '#C9A84C',
  outcome: '#34d399',
  driver: '#38bdf8',
  neutral: '#64748b',
};

export const ROLE_LABEL: Record<NodeRole, string> = {
  symptom: 'Problem / symptom',
  fix: 'Symptomatic fix',
  lever: 'Leverage point',
  outcome: 'Outcome',
  driver: 'Driver',
  neutral: 'Intermediate variable',
};

export const SERIES_COLOR: Record<SeriesRole, string> = {
  symptom: '#f87171',
  fix: '#c084fc',
  fundamental: '#C9A84C',
  outcome: '#34d399',
  driver: '#38bdf8',
};

/** Meadows tier colours, matching the Leverage Points panel (L1–3, L4–6, L7–9, L10–12). */
export function meadowsTier(level: number): string {
  if (level <= 3) return 'bg-[#C9A84C] text-[#022c22]';
  if (level <= 6) return 'bg-red-500 text-white';
  if (level <= 9) return 'bg-amber-500 text-[#022c22]';
  return 'bg-slate-400 text-white';
}
