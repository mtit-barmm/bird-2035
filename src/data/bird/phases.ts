// ─────────────────────────────────────────────────────────────────────────────
// BIRD 2026–2035 · Implementation Roadmap Phases
// Single source of truth for Panel E (Phase Progress Tracker).
// Source: BIRD 2026–2035 Chapter 3 (Table 3-14) and Chapter 6 (6.3) — phases 2026–2028 / 2029–2031 / 2032–2035
// Total budget: ₱120–160B across three phased implementation windows.
// ─────────────────────────────────────────────────────────────────────────────

export type MilestoneStatus = 'done' | 'active' | 'pending';

export interface Milestone {
  text: string;
  status: MilestoneStatus;
}

export interface PhaseTracker {
  num: string;
  title: string;
  years: string;
  budget: string;
  budgetMin: number;
  budgetMax: number;
  budgetValue: number; // midpoint for aggregation
  focus: string;
  status: string;
  statusClass: 'in-progress' | 'upcoming' | 'not-started';
  progress: number;
  milestones: Milestone[];
}

/** BIRD Phase Color Mapping (Deep Green + Gold palette) */
export const PHASE_COLORS: Record<string, { bg: string; text: string; border: string; badge: string; bar: string }> = {
  '01': { bg: 'bg-[#064e3b]', text: 'text-[#ecfdf5]', border: 'border-[#059669]/30', badge: 'bg-[#059669]/20 text-[#6ee7b7]', bar: 'bg-[#059669]' },
  '02': { bg: 'bg-[#065f46]', text: 'text-[#ecfdf5]', border: 'border-[#10b981]/30', badge: 'bg-[#10b981]/20 text-[#34d399]', bar: 'bg-[#10b981]' },
  '03': { bg: 'bg-[#C9A84C]', text: 'text-[#022c22]', border: 'border-[#E8C560]/30', badge: 'bg-[#C9A84C]/20 text-[#E8C560]', bar: 'bg-[#C9A84C]' },
};

export const BIRD_COLORS = {
  darkGreen: '#022c22',
  midGreen: '#064e3b',
  gold: '#C9A84C',
  goldLight: '#E8C560',
  goldDark: '#8B6C28',
  cream: '#ecfdf5',
  muted: '#64748b',
} as const;

export const PHASES: PhaseTracker[] = [
  {
    num: '01',
    title: 'Foundation Building',
    years: '2026 – 2028',
    budget: '₱35–45B',
    budgetMin:  35_000_000_000,
    budgetMax:  45_000_000_000,
    budgetValue: 40_000_000_000, // midpoint
    focus: 'Activate governance and enablers',
    status: 'Current Phase',
    statusClass: 'in-progress',
    progress: 26,
    milestones: [
      { text: 'BHB operationalisation with OIC/SMIIC alignment — Q2 2026',     status: 'active'  },
      { text: 'Bangsamoro Forestry Code enacted & JMC 2026-01 signed — Q2 2026', status: 'active' },
      { text: '1-day digital business registration via BOI-MTIT (BEGMP) — Q3 2026',  status: 'pending' },
      { text: 'Bangsamoro Halal Park groundbreaking, Matanog — Q4 2026',         status: 'pending' },
      { text: 'ZBIP construction commenced; one electrification metric adopted — 2028', status: 'pending' },
      { text: 'BIF-Net secretariat designated within BOI-MTIT (first 180 days, Nov 2026–Apr 2027)', status: 'pending' },
    ],
  },
  {
    num: '02',
    title: 'Acceleration',
    years: '2029 – 2031',
    budget: '₱50–65B',
    budgetMin:  50_000_000_000,
    budgetMax:  65_000_000_000,
    budgetValue: 57_500_000_000,
    focus: 'Scale Transformers & Green Economy',
    status: 'Upcoming',
    statusClass: 'upcoming',
    progress: 0,
    milestones: [
      { text: 'Bangsamoro Halal Park Phase 1 operationalised with anchor tenants', status: 'pending' },
      { text: 'REDD+ registered; PES payments activated to LGUs/communities',       status: 'pending' },
      { text: 'Islamic banking expanded to all five provincial capitals',               status: 'pending' },
      { text: 'Cold chain & logistics hubs deployed; OIC full recognition achieved', status: 'pending' },
      { text: 'TVET-industry alignment scaled; functional literacy 72% (2030 checkpoint)',               status: 'pending' },
    ],
  },
  {
    num: '03',
    title: 'Consolidation & Global Integration',
    years: '2032 – 2035',
    budget: '₱35–50B',
    budgetMin:  35_000_000_000,
    budgetMax:  50_000_000_000,
    budgetValue: 42_500_000_000,
    focus: 'Consolidate Connectors & Global Maturity',
    status: 'Future Phase',
    statusClass: 'not-started',
    progress: 0,
    milestones: [
      { text: 'OIC endorsement & SMIIC Mutual Recognition Arrangement (MRA) secured', status: 'pending' },
      { text: '₱500M+ annual green revenue (carbon credits + PES)',                    status: 'pending' },
      { text: 'Full BIMP-EAGA integration; ZBIP fully operational',                    status: 'pending' },
      { text: 'GRDP reaches ₱550B+; poverty incidence below 8% of families',          status: 'pending' },
      { text: '90% household electrification (100% by 2040) & 85% broadband',      status: 'pending' },
    ],
  },
];

/** Total budget range for the full BIRD 2026–2035 programme */
export const TOTAL_BUDGET = {
  min: PHASES.reduce((s, p) => s + p.budgetMin, 0), // ₱120B
  max: PHASES.reduce((s, p) => s + p.budgetMax, 0), // ₱160B
  midpoint: PHASES.reduce((s, p) => s + p.budgetValue, 0),
  label: '₱120–160B',
};
