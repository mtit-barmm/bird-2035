// Systems Diagnosis Workbench · colour tokens (BIRD deep-green + gold "Liquid Glass")
// Polarity follows the existing CLD Builder legend: + emerald, − red.
// Loops: reinforcing = gold, balancing = sky.
import type { NodeRole, SeriesRole } from '@/data/bird/archetypeExplorer';

// The values are in index.css, one set for each theme.
export const SD = {
  bg: 'var(--sd-bg)',
  panel: 'var(--sd-panel)',
  node: 'var(--sd-node)',
  ink: 'var(--sd-ink)',
  inkSoft: 'var(--sd-inkSoft)',
  rule: 'var(--sd-rule)',
  ruleSoft: 'var(--sd-ruleSoft)',
  gold: 'var(--sd-gold)',
  goldHi: 'var(--sd-goldHi)',
  plus: 'var(--sd-plus)',
  plusTint: 'var(--sd-plusTint)',
  minus: 'var(--sd-minus)',
  minusTint: 'var(--sd-minusTint)',
  loopR: 'var(--sd-loopR)',
  loopRTint: 'var(--sd-loopRTint)',
  loopB: 'var(--sd-loopB)',
  loopBTint: 'var(--sd-loopBTint)',
  delay: 'var(--sd-delay)',
};

export const ROLE_COLOR: Record<NodeRole, string> = {
  symptom: 'var(--sd-minus)',
  fix: 'var(--sd-violet)',
  lever: 'var(--sd-gold)',
  outcome: 'var(--sd-plus)',
  driver: 'var(--sd-loopB)',
  neutral: 'var(--sd-neutral)',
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
  symptom: 'var(--sd-minus)',
  fix: 'var(--sd-violet)',
  fundamental: 'var(--sd-gold)',
  outcome: 'var(--sd-plus)',
  driver: 'var(--sd-loopB)',
};

/** Meadows tier colours, matching the Leverage Points panel (L1–3, L4–6, L7–9, L10–12). */
export function meadowsTier(level: number): string {
  if (level <= 3) return 'bg-[#C9A84C] text-[#022c22]';
  if (level <= 6) return 'bg-red-500 text-white';
  if (level <= 9) return 'bg-amber-500 text-[#022c22]';
  return 'bg-slate-400 text-white';
}
