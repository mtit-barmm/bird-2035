import React, { useState, useMemo, useEffect } from 'react';
import { ISLAND_COVERAGE } from '@/lib/validationCoverage';
import { EDGE_FUNCTIONS } from '@/lib/supabase';
import { motion, AnimatePresence } from '@/lib/motion-shim';
import {
  DollarSign,
  Users,
  Cog,
  GraduationCap,
  Plus,
  Trash2,
  Edit2,
  ChevronDown,
  ChevronRight,
  Target,
  TrendingUp,
  Sparkles,
  Loader2,
  Check,
  X,
  Info,
  ArrowRight,
  Link2,
  AlertCircle,
  Cloud,
  Send,
  MessageSquare,
} from 'lucide-react';
import { BSCObjective, KPI, StrategicPlan, StrategicOption } from '@/lib/strategicPlanStore';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import { generateAnswer } from '@/lib/localKnowledgeEngine';
import { missingFrom, similarity, bestMatch, NOTHING_NEW } from '@/lib/localStrategist';
import ChatText from './ChatText';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { ROADMAP_MATH } from '@/data/bird/roadmapMath';
import { BIRD_KPI_REGISTRY } from '@/features/management-flight-simulator/model/kpiRegistry';

// Edge Function URLs
const SYNC_URL = EDGE_FUNCTIONS.STRATEGIC_PLANNER_SYNC;
const EMAIL_URL = EDGE_FUNCTIONS.EMAIL_NOTIFICATIONS;


interface BalancedScorecardProps {
  plan: StrategicPlan;
  onAddObjective: (objective: Omit<BSCObjective, 'id' | 'kpis'>) => void;
  onUpdateObjective: (id: string, updates: Partial<BSCObjective>) => void;
  onRemoveObjective: (id: string) => void;
  onAddKPI: (objectiveId: string, kpi: Omit<KPI, 'id' | 'objectiveId'>) => void;
  onUpdateKPI: (objectiveId: string, kpiId: string, updates: Partial<KPI>) => void;
  onRemoveKPI: (objectiveId: string, kpiId: string) => void;
}

const perspectiveConfig = {
  financial: {
    label: 'Financial',
    icon: DollarSign,
    color: 'emerald',
    bgGradient: 'from-emerald-500 to-teal-600',
    lightBg: 'bg-[#059669]/10',
    border: 'border-[#059669]/20',
    textColor: 'text-[#34d399]',
    description: 'How should we appear to funders, investors, and financial stakeholders to achieve our vision?',
    placeholder: 'e.g., Increase investment approvals to ₱15B p.a.',
  },
  stakeholder: {
    label: 'Stakeholder',
    icon: Users,
    color: 'blue',
    bgGradient: 'from-blue-500 to-indigo-600',
    lightBg: 'bg-[#C9A84C]/10',
    border: 'border-[#C9A84C]/20',
    textColor: 'text-[#C9A84C]',
    description: 'How should we appear to investors, MSMEs, communities, and beneficiaries?',
    placeholder: 'e.g., Reduce poverty incidence below 8% by 2035',
  },
  internal_process: {
    label: 'Internal Process',
    icon: Cog,
    color: 'purple',
    bgGradient: 'from-[#C9A84C] to-[#7a5c1e]',
    lightBg: 'bg-purple-500/10',
    border: 'border-purple-500/20',
    textColor: 'text-purple-400',
    description: 'What internal processes must we excel at to satisfy stakeholders and achieve financial objectives?',
    placeholder: 'e.g., Achieve 1-day digital business registration',
  },
  learning_growth: {
    label: 'Learning & Growth',
    icon: GraduationCap,
    color: 'amber',
    bgGradient: 'from-amber-500 to-orange-600',
    lightBg: 'bg-amber-500/10',
    border: 'border-amber-500/20',
    textColor: 'text-amber-400',
    description: 'How will we sustain our ability to change, improve, and achieve our vision?',
    placeholder: 'e.g., Improve functional literacy rate to 75%+',
  },
};

// ─── BIRD 2035 ROADMAP BSC TEMPLATE DATA ─────────────────────────
const BIRD_BSC_TEMPLATE_OBJECTS: BSCObjective[] = [
  // FINANCIAL PERSPECTIVE
  { id: 'bird-f1', perspective: 'financial', weight: 1, objective: 'F1: Increase Investment Approvals', description: 'Investment promotion roadshows; BIMP-EAGA missions; investor aftercare services', kpis: [{ id: 'bird-f1-k1', objectiveId: 'bird-f1', name: 'Annual investment approvals', description: 'Baseline ₱5.0B (2025); current ₱5.1B is January–April 2026.', baselineValue: 5.0, targetValue: 15, currentValue: 5.1, unit: '₱B', frequency: 'annually', owner: 'A. Silva / BOI-MTIT', status: 'on-track' }] },
  { id: 'bird-f2', perspective: 'financial', weight: 1, objective: 'F2: Grow Regional Economy', description: 'BEIE ecosystem synchronization; PPP frameworks; value chain development', kpis: [{ id: 'bird-f2-k1', objectiveId: 'bird-f2', name: 'BARMM GRDP', description: 'PSA five-province series, constant 2018 prices; ₱266.59B in 2025.', baselineValue: 266.59, targetValue: 550, currentValue: 266.59, unit: '₱B', frequency: 'annually', owner: 'BPDA', status: 'on-track' }] },
  { id: 'bird-f3', perspective: 'financial', weight: 1, objective: 'F3: Expand Export Revenue', description: 'UAE halal corridor; BIMP-EAGA trade facilitation; export readiness programs', kpis: [{ id: 'bird-f3-k1', objectiveId: 'bird-f3', name: 'Annual exports from BARMM', description: '', baselineValue: 10, targetValue: 40, currentValue: 10, unit: '₱B', frequency: 'annually', owner: 'MTIT', status: 'on-track' }] },
  { id: 'bird-f4', perspective: 'financial', weight: 1, objective: 'F4: Activate Green Economy Revenue', description: 'REDD+ program registration; JMC No. 2026-01 implementation; carbon market access', kpis: [{ id: 'bird-f4-k1', objectiveId: 'bird-f4', name: 'Carbon credit + PES revenue', description: '', baselineValue: 0, targetValue: 500, currentValue: 0, unit: '₱M', frequency: 'annually', owner: 'MENRE', status: 'on-track' }] },
  { id: 'bird-f5', perspective: 'financial', weight: 1, objective: 'F5: Mobilize Islamic Finance', description: 'Al-Amanah expansion; Islamic finance literacy; fintech integration', kpis: [{ id: 'bird-f5-k1', objectiveId: 'bird-f5', name: 'Islamic banking assets in BARMM', description: '', baselineValue: 2, targetValue: 20, currentValue: 2, unit: '₱B', frequency: 'annually', owner: 'BSP', status: 'on-track' }] },
  { id: 'bird-f6', perspective: 'financial', weight: 1, objective: 'F6: Attract Foreign Direct Investment', description: 'International investor missions; Polloc Freeport promotion; investment incentives optimization', kpis: [{ id: 'bird-f6-k1', objectiveId: 'bird-f6', name: 'Foreign investment approvals', description: '', baselineValue: 0, targetValue: 3, currentValue: 0, unit: '₱B', frequency: 'annually', owner: 'A. Silva / BOI-MTIT', status: 'on-track' }] },

  // STAKEHOLDER PERSPECTIVE
  { id: 'bird-s1', perspective: 'stakeholder', weight: 1, objective: 'S1: Enhance Investor Satisfaction', description: 'Aftercare service improvement; investor ombudsman; regulatory stability', kpis: [{ id: 'bird-s1-k1', objectiveId: 'bird-s1', name: 'Investor satisfaction score', description: '', baselineValue: 0, targetValue: 8, currentValue: 0, unit: '/10', frequency: 'annually', owner: 'A. Silva / BOI-MTIT', status: 'on-track' }] },
  { id: 'bird-s2', perspective: 'stakeholder', weight: 1, objective: 'S2: Retain Investment Projects', description: 'Problem resolution mechanisms; one-stop shop; regulatory predictability', kpis: [{ id: 'bird-s2-k1', objectiveId: 'bird-s2', name: 'Investment project retention rate', description: '', baselineValue: 0, targetValue: 85, currentValue: 0, unit: '%', frequency: 'annually', owner: 'A. Silva / BOI-MTIT', status: 'on-track' }] },
  { id: 'bird-s3', perspective: 'stakeholder', weight: 1, objective: 'S3: Empower MSMEs through Certification', description: 'BHB MSME certification program; BHIDP implementation; capacity building', kpis: [{ id: 'bird-s3-k1', objectiveId: 'bird-s3', name: 'MSMEs with halal certification', description: '', baselineValue: 500, targetValue: 5000, currentValue: 500, unit: 'count', frequency: 'annually', owner: 'BHB', status: 'on-track' }] },
  { id: 'bird-s4', perspective: 'stakeholder', weight: 1, objective: 'S4: Reduce Poverty through Investment', description: 'Jobs-focused investment facilitation; MSME development; inclusive value chains', kpis: [{ id: 'bird-s4-k1', objectiveId: 'bird-s4', name: 'Poverty incidence (BARMM)', description: 'Families, full-year 2025 (PSA, five-province series; 26.0% in 2023). Target below 8% by 2035, 10% or below by 2030.', baselineValue: 12.8, targetValue: 8, currentValue: 12.8, unit: '%', frequency: 'annually', owner: 'PSA', status: 'on-track' }] },
  { id: 'bird-s5', perspective: 'stakeholder', weight: 1, objective: 'S5: Improve Community Access to Finance', description: 'Islamic microfinance; fintech deployment; CARD expansion; waqf activation', kpis: [{ id: 'bird-s5-k1', objectiveId: 'bird-s5', name: 'Financial inclusion rate (adults)', description: '', baselineValue: 38, targetValue: 70, currentValue: 38, unit: '%', frequency: 'annually', owner: 'BSP', status: 'on-track' }] },
  { id: 'bird-s6', perspective: 'stakeholder', weight: 1, objective: 'S6: Create Quality Employment', description: 'Labor-intensive sector prioritization; skills matching; TESDA alignment', kpis: [{ id: 'bird-s6-k1', objectiveId: 'bird-s6', name: 'BOI-registered firm jobs created', description: '', baselineValue: 2029, targetValue: 20000, currentValue: 2029, unit: 'count', frequency: 'annually', owner: 'A. Silva / BOI-MTIT', status: 'on-track' }] },
  { id: 'bird-s7', perspective: 'stakeholder', weight: 1, objective: 'S7: Ensure Provincial Equity', description: 'Affirmative infrastructure investment; provincial facilitation offices', kpis: [{ id: 'bird-s7-k1', objectiveId: 'bird-s7', name: 'Inter-provincial growth disparity', description: '', baselineValue: 3.9, targetValue: 1.5, currentValue: 3.9, unit: 'pp', frequency: 'annually', owner: 'BPDA', status: 'on-track' }] },

  // INTERNAL PROCESS PERSPECTIVE
  { id: 'bird-p1', perspective: 'internal_process', weight: 1, objective: 'P1: Streamline Investment Facilitation', description: 'Digital BNR system; BEGMP e-governance; one-stop shop expansion', kpis: [{ id: 'bird-p1-k1', objectiveId: 'bird-p1', name: 'Business registration time', description: '', baselineValue: 5, targetValue: 1, currentValue: 5, unit: 'days', frequency: 'monthly', owner: 'MTIT', status: 'on-track' }] },
  { id: 'bird-p2', perspective: 'internal_process', weight: 1, objective: 'P2: Accelerate Permit Processing', description: 'One-stop shop expansion to all provinces; BPLS digitalization', kpis: [{ id: 'bird-p2-k1', objectiveId: 'bird-p2', name: 'Permit processing time', description: '', baselineValue: 15, targetValue: 7, currentValue: 15, unit: 'days', frequency: 'monthly', owner: 'MTIT', status: 'on-track' }] },
  { id: 'bird-p3', perspective: 'internal_process', weight: 1, objective: 'P3: Strengthen Halal Certification', description: 'BHB capacity building; international MRA signing; QA labs', kpis: [{ id: 'bird-p3-k1', objectiveId: 'bird-p3', name: 'BHB OIC/SMIIC accreditation progress', description: '', baselineValue: 0, targetValue: 100, currentValue: 0, unit: '%', frequency: 'quarterly', owner: 'BHB', status: 'on-track' }] },
  { id: 'bird-p4', perspective: 'internal_process', weight: 1, objective: 'P4: Accelerate Infrastructure Delivery', description: 'MPW–Bureau of Investments–LGU coordination; ROW resolution; PPP frameworks', kpis: [{ id: 'bird-p4-k1', objectiveId: 'bird-p4', name: 'Infrastructure budget execution rate', description: '', baselineValue: 80, targetValue: 90, currentValue: 80, unit: '%', frequency: 'quarterly', owner: 'MPW', status: 'on-track' }] },
  { id: 'bird-p5', perspective: 'internal_process', weight: 1, objective: 'P5: Synchronize BMOA Programs', description: 'Bangsamoro Corp institutionalization; joint M&E; MOAs', kpis: [{ id: 'bird-p5-k1', objectiveId: 'bird-p5', name: 'Inter-agency coordination score', description: '', baselineValue: 5.5, targetValue: 8, currentValue: 5.5, unit: '/10', frequency: 'quarterly', owner: 'BIF-Net secretariat (BOI-MTIT)', status: 'on-track' }] },
  { id: 'bird-p6', perspective: 'internal_process', weight: 1, objective: 'P6: Activate Green Economy Programs', description: 'MENRE-MILG coordination; LGU capacity building; MRV systems', kpis: [{ id: 'bird-p6-k1', objectiveId: 'bird-p6', name: 'JMC No. 2026-01 implementation rate', description: '', baselineValue: 0, targetValue: 100, currentValue: 0, unit: '%', frequency: 'quarterly', owner: 'MENRE', status: 'on-track' }] },
  { id: 'bird-p7', perspective: 'internal_process', weight: 1, objective: 'P7: Ensure Climate Resilience', description: 'Climate-resilient design standards; early warning systems', kpis: [{ id: 'bird-p7-k1', objectiveId: 'bird-p7', name: 'Climate-risk screening coverage', description: '', baselineValue: 0, targetValue: 100, currentValue: 0, unit: '%', frequency: 'quarterly', owner: 'MENRE', status: 'on-track' }] },

  // LEARNING & GROWTH PERSPECTIVE
  { id: 'bird-l1', perspective: 'learning_growth', weight: 1, objective: 'L1: Build Halal Expertise', description: 'Halal Training Academy; BHB-SMIIC partnership; international secondments', kpis: [{ id: 'bird-l1-k1', objectiveId: 'bird-l1', name: 'Halal certification officers trained', description: '', baselineValue: 50, targetValue: 100, currentValue: 50, unit: 'count', frequency: 'annually', owner: 'BHB', status: 'on-track' }] },
  { id: 'bird-l2', perspective: 'learning_growth', weight: 1, objective: 'L2: Develop Islamic Finance Professionals', description: 'BSP-aligned scholarship program; professional certification; IsDB training', kpis: [{ id: 'bird-l2-k1', objectiveId: 'bird-l2', name: 'Islamic finance professionals in BARMM', description: '', baselineValue: 20, targetValue: 50, currentValue: 20, unit: 'count', frequency: 'annually', owner: 'BSP', status: 'on-track' }] },
  { id: 'bird-l3', perspective: 'learning_growth', weight: 1, objective: 'L3: Strengthen IPA Capacity', description: 'Capacity building programmes; Bureau of Investments capacity-development plan; performance incentives', kpis: [{ id: 'bird-l3-k1', objectiveId: 'bird-l3', name: 'IPA staff with certification/training', description: '', baselineValue: 50, targetValue: 80, currentValue: 50, unit: '%', frequency: 'annually', owner: 'A. Silva / BOI-MTIT', status: 'on-track' }] },
  { id: 'bird-l4', perspective: 'learning_growth', weight: 1, objective: 'L4: Foster Digital Innovation', description: 'BEGMP implementation; DICT partnership; innovation labs', kpis: [{ id: 'bird-l4-k1', objectiveId: 'bird-l4', name: 'Digital services launched (BEGMP)', description: '', baselineValue: 5, targetValue: 20, currentValue: 5, unit: 'count', frequency: 'quarterly', owner: 'MICT', status: 'on-track' }] },
  { id: 'bird-l5', perspective: 'learning_growth', weight: 1, objective: 'L5: Improve Functional Literacy', description: 'TESDA programs; DepEd alternative learning; adult literacy campaigns', kpis: [{ id: 'bird-l5-k1', objectiveId: 'bird-l5', name: 'BARMM functional literacy rate', description: 'Ages 10–64, PSA 2024 FLEMMS.', baselineValue: 64.7, targetValue: 75, currentValue: 64.7, unit: '%', frequency: 'annually', owner: 'DepEd', status: 'on-track' }] },
  { id: 'bird-l6', perspective: 'learning_growth', weight: 1, objective: 'L6: Develop Green Economy Expertise', description: 'MENRE-DILG training program; JMC implementation; carbon accounting', kpis: [{ id: 'bird-l6-k1', objectiveId: 'bird-l6', name: 'LGU staff trained on carbon/PES', description: '', baselineValue: 0, targetValue: 200, currentValue: 0, unit: 'count', frequency: 'annually', owner: 'MENRE', status: 'on-track' }] },
  { id: 'bird-l7', perspective: 'learning_growth', weight: 1, objective: 'L7: Align TESDA with Industry', description: 'TESDA-industry councils; skills forecasting; curriculum development', kpis: [{ id: 'bird-l7-k1', objectiveId: 'bird-l7', name: 'Training regulations developed', description: '', baselineValue: 0, targetValue: 15, currentValue: 0, unit: 'TRs', frequency: 'annually', owner: 'TESDA', status: 'on-track' }] },
];


/* ═══════════════════════════════════════════════════════════════════════════
   BIRD 2026–2035 · SCORECARD VALIDATION & CASCADE ARITHMETIC
   ═══════════════════════════════════════════════════════════════════════════
   GEOPOLITICAL FRAME (post-2024 BARMM): Tawi-Tawi, Basilan (excluding Isabela
   City), Maguindanao del Norte, Maguindanao del Sur, Lanao del Sur, plus the
   Special Geographic Area and Cotabato City. SULU IS NOT PART OF BARMM.

   THE CASCADE IS CAUSAL, NOT DECORATIVE. Learning & Growth → Internal Process
   → Stakeholder → Financial. Financial outcomes are LAGGING indicators of
   capability built two tiers earlier, which is why they land in Phase 3 and
   why nothing done in 2032–35 can rescue a Phase-1 capability failure.

   THE FEASIBILITY QUESTION (data/bird/roadmapMath.ts). On the five-province
   basis adopted in report Table 7-6, GRDP must move ₱266.59B (2025) → ₱550B
   (2035): ~7.5% a year against 5.0% growth in 2025. At that rate BARMM lands at
   ~₱434B — a ~₱116B shortfall. ΔGRDP ~₱283B against a ₱140B public envelope
   implies a public-capital ICOR of ~0.49, against the 3.5–4.0 the report
   assumes. Public capital is a CATALYST, not the driver: the scorecard only
   closes if approvals compound at ~11.6% a year and private capital is crowded
   in at roughly 6x public spend.

   Survey evidence: n=76, 3–20 August 2026. Non-probability convenience sample.
   ═══════════════════════════════════════════════════════════════════════════ */

/** Section 12 perspective alignment, 1–5. Ordered by the causal cascade. */
const BSC_VALIDATION = [
  { tier: 1, key: 'learning_growth',  label: 'Learning & Growth', value: 4.32, n: 69,
    role: 'Enabler — capability that must exist first',
    reading: 'Highest-rated perspective, and the one carrying the highest-risk factor in the entire SWOT register: functional literacy (Risk 17.76, n=74).' },
  { tier: 2, key: 'internal_process', label: 'Internal Process',  value: 4.12, n: 74,
    role: 'Conversion — turns capability into throughput',
    reading: 'Lowest-rated perspective, yet it holds the binding constraint. At 80% budget execution ₱28B of the ₱140B envelope never converts; reaching 90% recovers ₱14B.' },
  { tier: 3, key: 'stakeholder',      label: 'Stakeholder',       value: 4.19, n: 74,
    role: 'Outcome — what beneficiaries experience',
    reading: 'Jobs, poverty and MSME certification. Provincial equity is the exposed KPI: disparity is widening at 3.9pp against a 1.5pp target.' },
  { tier: 4, key: 'financial',        label: 'Financial',         value: 4.16, n: 71,
    role: 'Lagging — realised economic return',
    reading: 'GRDP, exports and Islamic-finance assets. These are consequences of Tiers 1–3, not independent levers, and they resolve last by design.' },
] as const;

const BSC_FRAMING = [
  { label: 'BSC framework is useful', value: 4.16, n: 74 },
  { label: 'Mission alignment',       value: 4.16, n: 74 },
  { label: 'Vision is clear',         value: 4.05, n: 74 },
  { label: 'Vision is achievable',    value: 3.93, n: 74 },
] as const;

/** Section 11 KPI category importance, 1–5. */
const KPI_IMPORTANCE = [
  { label: 'Peace & Security KPIs', value: 4.42, n: 69 },
  { label: 'Inclusivity KPIs',      value: 4.25, n: 69 },
  { label: 'Governance KPIs',       value: 4.23, n: 69 },
  { label: 'Resilience KPIs',       value: 4.23, n: 66 },
] as const;

/** The arithmetic the scorecard has to satisfy (shared with the Activity Timeline). */
const SCORECARD_MATH = ROADMAP_MATH;

/** Phase in which each perspective's outcomes are expected to land. */
const CASCADE_PHASING: Record<string, string> = {
  learning_growth: 'Phase 1 · 2026–2028',
  internal_process: 'Phase 1–2 · 2026–2031',
  stakeholder: 'Phase 2–3 · 2029–2035',
  financial: 'Phase 3 · 2032–2035',
};

const BSC_SURVEY_FRAME = {
  n: 76, window: '3–20 August 2026',
  silentProvinces: ['Basilan', 'Tawi-Tawi'],
} as const;

// Scorecard KPI name → Master KPI Registry ID, for the draft planning values shown under each KPI.
const REGISTRY_ID: Record<string, string> = {
  'Annual investment approvals': 'BIRD-002', 'BARMM GRDP': 'BIRD-001', 'Annual exports from BARMM': 'BIRD-003',
  'Carbon credit + PES revenue': 'BIRD-005', 'Islamic banking assets in BARMM': 'BIRD-004', 'MSMEs with halal certification': 'BIRD-008',
  'Poverty incidence (BARMM)': 'BIRD-006', 'Financial inclusion rate (adults)': 'BIRD-009', 'BOI-registered firm jobs created': 'BIRD-007',
  'Inter-provincial growth disparity': 'BIRD-010', 'Infrastructure budget execution rate': 'BIRD-011', 'Inter-agency coordination score': 'BIRD-012',
  'JMC No. 2026-01 implementation rate': 'BIRD-013', 'Climate-risk screening coverage': 'BIRD-014', 'Halal certification officers trained': 'BIRD-019',
  'Islamic finance professionals in BARMM': 'BIRD-020', 'IPA staff with certification/training': 'BIRD-021', 'Digital services launched (BEGMP)': 'BIRD-022',
  'BARMM functional literacy rate': 'BIRD-018', 'LGU staff trained on carbon/PES': 'BIRD-023', 'Training regulations developed': 'BIRD-024',
};
const planningPath = (name: string): string | null => {
  const values = BIRD_KPI_REGISTRY.find((k) => k.kpiId === REGISTRY_ID[name])?.planningValues;
  if (!values) return null;
  return ['2026', '2028', '2030']
    .map((y) => `${y}: ${values[y].toLocaleString('en-US', { maximumFractionDigits: 1 })}`)
    .join(' · ');
};

const calculateProgress = (kpi: KPI): number => {
  if (kpi.targetValue === kpi.baselineValue) return 0;
  const progress = ((kpi.currentValue - kpi.baselineValue) / (kpi.targetValue - kpi.baselineValue)) * 100;
  return Math.min(Math.max(progress, 0), 100);
};

const STATUS_COLORS = {
  'on-track': 'bg-[#059669]/10 text-[#34d399]',
  'at-risk': 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
  delayed: 'bg-red-500/15 text-red-300 border border-red-500/30',
  completed: 'bg-[#C9A84C]/10 text-[#C9A84C]',
};

const StatusBadge: React.FC<{ status: KPI['status']; children: React.ReactNode }> = ({ status, children }) => (
  <span className={cn("px-2 py-1 rounded-full text-xs font-medium", STATUS_COLORS[status])}>
    {children}
  </span>
);

const ProgressMeter: React.FC<{ value: number }> = ({ value }) => {
  const getColor = () => {
    if (value >= 100) return 'bg-[#059669]';
    if (value >= 70) return 'bg-[#C9A84C]';
    if (value >= 40) return 'bg-amber-500';
    return 'bg-red-500';
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-[#ecfdf5]">{Math.round(value)}%</span>
            <div className="w-20 h-2 bg-[#022c22]/60 rounded-full overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-all duration-300", getColor())}
                style={{ width: `${Math.max(value, 0)}%` }}
              />
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-[200px] z-50">
          <div className="space-y-1">
            <p className="font-semibold text-[#ecfdf5]">Progress Tracking</p>
            <p className="text-xs text-[#a3bfb3]">Track achievement against targets</p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

const KPIRow: React.FC<{
  kpi: KPI;
  onUpdate: (updates: Partial<KPI>) => void;
  onRemove: () => void;
  isTemplate?: boolean;
}> = ({ kpi, onUpdate, onRemove, isTemplate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState(kpi);
  const progress = calculateProgress(kpi);

  const handleSave = () => {
    onUpdate(editData);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditData(kpi);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <tr className="bg-[#C9A84C]/10 animate-in fade-in slide-in-from-top-2">
        <td className="px-4 py-3">
          <input
            type="text"
            value={editData.name}
            onChange={(e) => setEditData((prev) => ({ ...prev, name: e.target.value }))}
            className="w-full px-2 py-1 text-sm border border-[#C9A84C]/20 rounded focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
            placeholder="KPI name"
          />
        </td>
        <td className="px-4 py-3">
          <input
            type="number"
            value={editData.baselineValue}
            onChange={(e) => setEditData((prev) => ({ ...prev, baselineValue: parseFloat(e.target.value) || 0 }))}
            className="w-20 px-2 py-1 text-sm border border-[#C9A84C]/20 rounded focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
          />
        </td>
        <td className="px-4 py-3">
          <input
            type="number"
            value={editData.targetValue}
            onChange={(e) => setEditData((prev) => ({ ...prev, targetValue: parseFloat(e.target.value) || 0 }))}
            className="w-20 px-2 py-1 text-sm border border-[#C9A84C]/20 rounded focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
          />
        </td>
        <td className="px-4 py-3">
          <input
            type="number"
            value={editData.currentValue}
            onChange={(e) => setEditData((prev) => ({ ...prev, currentValue: parseFloat(e.target.value) || 0 }))}
            className="w-20 px-2 py-1 text-sm border border-[#C9A84C]/20 rounded focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
          />
        </td>
        <td className="px-4 py-3">
          <input
            type="text"
            value={editData.unit}
            onChange={(e) => setEditData((prev) => ({ ...prev, unit: e.target.value }))}
            className="w-16 px-2 py-1 text-sm border border-[#C9A84C]/20 rounded focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
          />
        </td>
        <td className="px-4 py-3">
          <select
            value={editData.status}
            onChange={(e) => setEditData((prev) => ({ ...prev, status: e.target.value as KPI['status'] }))}
            className="w-full px-2 py-1 text-sm border border-[#C9A84C]/20 rounded focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
          >
            <option value="on-track">On Track</option>
            <option value="at-risk">At Risk</option>
            <option value="delayed">Delayed</option>
            <option value="completed">Completed</option>
          </select>
        </td>
        <td className="px-4 py-3">
          <input
            type="text"
            value={editData.owner}
            onChange={(e) => setEditData((prev) => ({ ...prev, owner: e.target.value }))}
            className="w-24 px-2 py-1 text-sm border border-[#C9A84C]/20 rounded focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
            placeholder="Owner"
          />
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-1">
            <button onClick={handleSave} className="p-1.5 text-[#34d399] hover:bg-[#059669]/10 rounded-lg">
              <Check className="w-4 h-4" />
            </button>
            <button onClick={handleCancel} className="p-1.5 text-[#a3bfb3] hover:bg-[#064e3b]/20 bg-[#022c22]/60 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="hover:bg-[#064e3b]/10 bg-[#022c22] group transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#a3bfb3]" />
          <span className="text-sm font-medium text-[#ecfdf5]/90">
            {kpi.name}
            {planningPath(kpi.name) && (
              <span className="block text-xs font-normal text-[#a3bfb3]">Draft plan {planningPath(kpi.name)}</span>
            )}
          </span>
        </div>
      </td>
      <td className="px-4 py-3 text-sm text-[#a3bfb3]">{kpi.baselineValue}</td>
      <td className="px-4 py-3 text-sm text-[#a3bfb3]">{kpi.targetValue}</td>
      <td className="px-4 py-3">
        <ProgressMeter value={progress} />
      </td>
      <td className="px-4 py-3 text-sm text-[#a3bfb3]">{kpi.unit}</td>
      <td className="px-4 py-3">
        <StatusBadge status={kpi.status}>{kpi.status.replace('-', ' ')}</StatusBadge>
      </td>
      <td className="px-4 py-3 text-sm text-[#a3bfb3]">{kpi.owner || 'Unassigned'}</td>
      <td className="px-4 py-3">
        {!isTemplate && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={() => setIsEditing(true)} className="p-1.5 text-[#a3bfb3] hover:bg-[#064e3b]/20 bg-[#022c22]/60 rounded-lg">
              <Edit2 className="w-4 h-4" />
            </button>
            <button onClick={onRemove} className="p-1.5 text-red-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </td>
    </tr>
  );
};

const ObjectiveCard: React.FC<{
  objective: BSCObjective;
  config: typeof perspectiveConfig.financial;
  linkedStrategies: StrategicOption[];
  onUpdate: (updates: Partial<BSCObjective>) => void;
  onRemove: () => void;
  onAddKPI: (kpi: Omit<KPI, 'id' | 'objectiveId'>) => void;
  onUpdateKPI: (kpiId: string, updates: Partial<KPI>) => void;
  onRemoveKPI: (kpiId: string) => void;
  plan: StrategicPlan;
  isTemplate?: boolean;
}> = ({ objective, config, linkedStrategies, onUpdate, onRemove, onAddKPI, onUpdateKPI, onRemoveKPI, plan, isTemplate }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isAddingKPI, setIsAddingKPI] = useState(false);
  const [isEditingObjective, setIsEditingObjective] = useState(false);
  const [editObjectiveData, setEditObjectiveData] = useState(objective);
  const [newKPI, setNewKPI] = useState({
    name: '',
    description: '',
    baselineValue: 0,
    targetValue: 0,
    currentValue: 0,
    unit: '',
    frequency: 'monthly' as const,
    owner: '',
    status: 'on-track' as KPI['status'],
  });
  const [isGeneratingKPIs, setIsGeneratingKPIs] = useState(false);

  const averageProgress = objective.kpis.length > 0
    ? objective.kpis.reduce((sum, kpi) => sum + calculateProgress(kpi), 0) / objective.kpis.length
    : 0;

  const handleSaveObjective = () => {
    onUpdate({ objective: editObjectiveData.objective, description: editObjectiveData.description });
    setIsEditingObjective(false);
  };

  const handleAddKPI = () => {
    if (!newKPI.name.trim()) return;
    onAddKPI(newKPI);
    setNewKPI({
      name: '', description: '', baselineValue: 0, targetValue: 0, currentValue: 0,
      unit: '', frequency: 'monthly', owner: '', status: 'on-track',
    });
    setIsAddingKPI(false);
  };

  // Local Strategist: proposes the KPIs from the BIRD BSC template objective
  // that best matches this objective, skipping KPIs the objective already has.
  const handleGenerateKPIs = async () => {
    setIsGeneratingKPIs(true);
    try {
      const pool = BIRD_BSC_TEMPLATE_OBJECTS.filter((t) => t.perspective === objective.perspective);
      const code = (objective.bscCode || objective.objective.match(/^([A-Z]{1,2}\d+)\s*:/)?.[1] || '').toUpperCase();
      const match = (code && pool.find((t) => t.objective.toUpperCase().startsWith(`${code}:`)))
        || bestMatch(`${objective.objective} ${objective.description}`, pool, (t) => `${t.objective} ${t.description}`);
      const kpis = match ? missingFrom(match.kpis, (objective.kpis || []).map((k) => k.name), (k) => k.name) : [];
      if (!kpis.length) {
        toast.info(match ? NOTHING_NEW : 'No BIRD template objective matches this one closely enough to suggest KPIs.');
        return;
      }
      kpis.forEach(({ id: _id, objectiveId: _o, ...k }) => {
        void _id; void _o;
        onAddKPI({ ...k, owner: k.owner || '' });
      });
    } finally {
      setIsGeneratingKPIs(false);
    }
  };

  return (
    <TooltipProvider>
      <div className={cn(
        "bg-[#022c22]/60 rounded-xl border overflow-hidden shadow-sm transition-shadow hover:shadow-md",
        config.border
      )}>
        <div
          className={cn(`${config.lightBg} px-4 py-3 flex items-center gap-3 cursor-pointer`)}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded ? <ChevronDown className="w-5 h-5 text-[#a3bfb3]" /> : <ChevronRight className="w-5 h-5 text-[#a3bfb3]" />}
          <Target className={`w-5 h-5 ${config.textColor}`} />
          <div className="flex-1 min-w-0">
            {isEditingObjective && !isTemplate ? (
              <input
                type="text"
                value={editObjectiveData.objective}
                onChange={(e) => setEditObjectiveData((prev) => ({ ...prev, objective: e.target.value }))}
                onClick={(e) => e.stopPropagation()}
                className="w-full px-2 py-1 text-sm font-medium border border-[#C9A84C]/30 rounded focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
              />
            ) : (
              <div className="flex items-center gap-2">
                <h4 className="font-semibold text-[#ecfdf5] truncate">{objective.objective}</h4>
                {!isTemplate && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setIsEditingObjective(true); }}
                    className="p-1 text-[#a3bfb3] hover:bg-[#064e3b]/60 rounded"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
            {isEditingObjective && !isTemplate ? (
              <textarea
                value={editObjectiveData.description}
                onChange={(e) => setEditObjectiveData((prev) => ({ ...prev, description: e.target.value }))}
                onClick={(e) => e.stopPropagation()}
                className="w-full px-2 py-1 text-xs border border-[#C9A84C]/30 rounded focus:outline-none focus:ring-2 focus:ring-[#C9A84C] resize-none mt-1"
                rows={1}
              />
            ) : (
              <p className="text-xs text-[#a3bfb3]">{objective.description}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            {linkedStrategies.length > 0 && (
              <div className="flex items-center gap-1 text-xs text-purple-400 bg-purple-500/10 px-2 py-1 rounded-full">
                <Link2 className="w-3 h-3" />
                <span className="font-medium">{linkedStrategies.length}</span>
              </div>
            )}
            {averageProgress > 0 && (
              <div className="hidden md:flex items-center gap-1 text-xs">
                <TrendingUp className="w-3 h-3 text-[#C9A84C]" />
                <span className="font-medium">{Math.round(averageProgress)}% avg</span>
              </div>
            )}
            <span className="text-sm text-[#a3bfb3]">{objective.kpis.length} KPIs</span>
            {!isTemplate && (
              <button
                onClick={(e) => { e.stopPropagation(); onRemove(); }}
                className="p-1 text-red-400 hover:text-red-400 hover:bg-red-500 rounded transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {isExpanded && (
          <div className="p-4 border-t border-[#C9A84C]/20">
            {linkedStrategies.length > 0 && (
              <div className="mb-4 p-3 bg-purple-500/10 rounded-lg border border-purple-500/20">
                <div className="flex items-center gap-2 mb-2">
                  <Link2 className="w-4 h-4 text-purple-400" />
                  <h5 className="text-sm font-semibold text-purple-300">Supporting Strategies</h5>
                </div>
                <div className="space-y-1">
                  {linkedStrategies.map((strategy) => (
                    <div key={strategy.id} className="text-xs text-purple-400 flex items-start gap-2">
                      <span className="px-1.5 py-0.5 bg-purple-500/25 text-[#ecfdf5] rounded text-[10px] font-bold mt-0.5">
                        {strategy.optionType}
                      </span>
                      <span className="flex-1">{strategy.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {objective.kpis.length > 0 && (
              <div className="overflow-x-auto mb-4">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[#C9A84C]/20">
                      <th className="px-4 py-2 text-left text-xs font-medium text-[#a3bfb3] uppercase">KPI</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-[#a3bfb3] uppercase">Baseline</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-[#a3bfb3] uppercase">Target</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-[#a3bfb3] uppercase">Current</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-[#a3bfb3] uppercase">Unit</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-[#a3bfb3] uppercase">Status</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-[#a3bfb3] uppercase">Owner</th>
                      <th className="px-4 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {objective.kpis.map((kpi) => (
                      <KPIRow
                        key={kpi.id}
                        kpi={kpi}
                        onUpdate={(updates) => onUpdateKPI(kpi.id, updates)}
                        onRemove={() => onRemoveKPI(kpi.id)}
                        isTemplate={isTemplate}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!isTemplate && (
              <div className="flex flex-col sm:flex-row gap-2 pb-4">
                {!isAddingKPI && (
                  <>
                    <button
                      onClick={() => setIsAddingKPI(true)}
                      className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#ecfdf5]/80 border border-[#C9A84C]/30 rounded-lg hover:bg-[#064e3b]/10 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Add KPI
                    </button>
                    <button
                      onClick={handleGenerateKPIs}
                      disabled={isGeneratingKPIs}
                      className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-purple-400 border border-purple-500/25 rounded-lg hover:bg-purple-500/10 transition-colors disabled:opacity-50"
                    >
                      {isGeneratingKPIs ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      Suggest BIRD KPIs
                    </button>
                  </>
                )}
              </div>
            )}

            {isAddingKPI && (
              <div className="bg-[#022c22] rounded-lg p-4 space-y-3 animate-in fade-in slide-in-from-top-2">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="col-span-1 md:col-span-2 lg:col-span-1">
                    <label className="block text-xs font-medium text-[#ecfdf5]/80 mb-1">KPI Name *</label>
                    <input
                      type="text"
                      value={newKPI.name}
                      onChange={(e) => setNewKPI((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border text-foreground bg-background border-[#C9A84C]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
                      placeholder="e.g., Stakeholder Satisfaction Rate"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#ecfdf5]/80 mb-1">Baseline</label>
                    <input
                      type="number"
                      value={newKPI.baselineValue}
                      onChange={(e) => setNewKPI((prev) => ({ ...prev, baselineValue: parseFloat(e.target.value) || 0 }))}
                      className="w-full px-3 py-2 text-sm border text-foreground bg-background border-[#C9A84C]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#ecfdf5]/80 mb-1">Target</label>
                    <input
                      type="number"
                      value={newKPI.targetValue}
                      onChange={(e) => setNewKPI((prev) => ({ ...prev, targetValue: parseFloat(e.target.value) || 0 }))}
                      className="w-full px-3 py-2 text-sm border text-foreground bg-background border-[#C9A84C]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#ecfdf5]/80 mb-1">Unit</label>
                    <input
                      type="text"
                      value={newKPI.unit}
                      onChange={(e) => setNewKPI((prev) => ({ ...prev, unit: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border text-foreground bg-background border-[#C9A84C]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
                      placeholder="% or $"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#ecfdf5]/80 mb-1">Frequency</label>
                    <select
                      value={newKPI.frequency}
                      onChange={(e) => setNewKPI((prev) => ({ ...prev, frequency: e.target.value as any }))}
                      className="w-full px-3 py-2 text-sm border text-foreground bg-background border-[#C9A84C]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
                    >
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">Quarterly</option>
                      <option value="annually">Annually</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#ecfdf5]/80 mb-1">Owner</label>
                    <input
                      type="text"
                      value={newKPI.owner}
                      onChange={(e) => setNewKPI((prev) => ({ ...prev, owner: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border text-foreground bg-background border-[#C9A84C]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
                      placeholder="e.g., CFO"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button onClick={() => setIsAddingKPI(false)} className="px-4 py-2 text-sm text-[#ecfdf5]/80 rounded-lg">Cancel</button>
                  <button
                    onClick={handleAddKPI}
                    disabled={!newKPI.name.trim()}
                    className="px-4 py-2 text-sm bg-[#C9A84C] text-[#022c22] rounded-lg hover:bg-[#C9A84C] disabled:opacity-50 transition-colors"
                  >
                    Add KPI
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </TooltipProvider>
  );
};

const BalancedScorecard: React.FC<BalancedScorecardProps> = ({
  plan,
  onAddObjective,
  onUpdateObjective,
  onRemoveObjective,
  onAddKPI,
  onUpdateKPI,
  onRemoveKPI,
}) => {
  const [newObjective, setNewObjective] = useState<{
    perspective: BSCObjective['perspective'] | null;
    objective: string;
    description: string;
  }>({ perspective: null, objective: '', description: '' });
  const [isGeneratingObjectives, setIsGeneratingObjectives] = useState(false);

  // ─── NEW: AI WIDGET STATE & LOGIC ────────────────────────────────────────────
  const [showAIChat, setShowAIChat] = useState(false);
  const [aiMessages, setAiMessages] = useState<{role: string, content: string}[]>([
    {
      role: 'assistant',
      content: 'Ask me about BSC objectives, KPIs and targets, or anything in the BIRD 2026–2035 report.'
    }
  ]);
  const [aiInput, setAiInput] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);

  const handleSendAiMessage = async () => {
    if (!aiInput.trim() || isAiLoading) return;
    const userMsg = { role: 'user', content: aiInput };
    const newMessages = [...aiMessages, userMsg];
    setAiMessages(newMessages);
    setAiInput('');
    setIsAiLoading(true);

    try {
      const reply = await generateAnswer({
        query: userMsg.content,
        activeView: 'scorecard',
        plan,
        history: newMessages.slice(0, -1),
      });
      setAiMessages(prev => [...prev, { role: 'assistant', content: reply }]);
    } finally {
      setIsAiLoading(false);
    }
  };
  // ─── END NEW AI WIDGET LOGIC ─────────────────────────────────────────────────

  const isPlanEmpty = !plan.objectives || plan.objectives.length === 0;
  const displayObjectives = isPlanEmpty ? BIRD_BSC_TEMPLATE_OBJECTS : (plan.objectives || []);

  // ─── EDGE FUNCTION INTEGRATIONS ─────────────────────────────────────────────
  
  // 1. Auto-Sync to Cloud (Debounced)
  useEffect(() => {
    const syncPlan = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) return;

        await fetch(SYNC_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ plan }),
        });
      } catch (error) {
        console.error('Failed to sync plan to cloud:', error);
      }
    };

    const timer = setTimeout(syncPlan, 2000); // Debounce by 2 seconds
    return () => clearTimeout(timer);
  }, [plan]);

  // 2. Email Notification for KPI Alerts
  const sendKpiAlertEmail = async (kpi: KPI, objectiveName: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) return;

      await fetch(EMAIL_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          type: 'kpi_alert',
          user_id: session.user.id,
          data: {
            kpi_name: kpi.name,
            current_value: kpi.currentValue,
            target: kpi.targetValue,
            plan_name: plan.name,
            plan_id: plan.id,
            objective_name: objectiveName,
          },
        }),
      });
    } catch (error) {
      console.error('Failed to send KPI alert email:', error);
    }
  };

  // Wrap mutation handlers to trigger emails and syncs
  const handleUpdateKPI = (objectiveId: string, kpiId: string, updates: Partial<KPI>) => {
    const objective = plan.objectives?.find(o => o.id === objectiveId);
    const kpi = objective?.kpis?.find(k => k.id === kpiId);
    
    onUpdateKPI(objectiveId, kpiId, updates);
    
    // Trigger email if status degrades to at-risk or delayed
    if (
      updates.status && 
      (updates.status === 'at-risk' || updates.status === 'delayed') && 
      kpi && 
      kpi.status !== updates.status
    ) {
      sendKpiAlertEmail({ ...kpi, ...updates } as KPI, objective?.objective || '');
    }
  };

  // ─── AI GENERATION & TEMPLATE LOADING ───────────────────────────────────────

  const handleLoadBIRDTemplate = () => {
    BIRD_BSC_TEMPLATE_OBJECTS.forEach(obj => {
      const kpiDetails = obj.kpis.map(k => `- ${k.name}: Baseline ${k.baselineValue} ${k.unit}, Target ${k.targetValue} ${k.unit}`).join('\n');
      onAddObjective({
        perspective: obj.perspective,
        objective: obj.objective,
        description: `${obj.description}\n\nKPIs:\n${kpiDetails}`,
        weight: obj.weight,
      });
    });
  };

  const selectedStrategies = useMemo(() => 
    (plan.strategicOptions || []).filter(opt => opt.selected),
    [plan.strategicOptions]
  );

  const getLinkedStrategies = (objective: BSCObjective): StrategicOption[] => {
    return selectedStrategies.filter(strategy => {
      const objText = `${objective.objective} ${objective.description}`.toLowerCase();
      const stratText = `${strategy.title} ${strategy.description}`.toLowerCase();
      const objWords = objText.split(/\s+/);
      const stratWords = stratText.split(/\s+/);
      const commonWords = objWords.filter(w => w.length > 3 && stratWords.includes(w));
      return commonWords.length > 0;
    });
  };

  const handleAddObjective = () => {
    if (!newObjective.perspective || !newObjective.objective.trim()) return;
    onAddObjective({
      perspective: newObjective.perspective,
      objective: newObjective.objective.trim(),
      description: newObjective.description.trim(),
      weight: 1,
    });
    setNewObjective({ perspective: null, objective: '', description: '' });
  };

  // Local Strategist: proposes BIRD BSC template objectives (with their KPIs)
  // that the plan does not yet have, those closest to the selected strategies first.
  const handleGenerateObjectives = async () => {
    setIsGeneratingObjectives(true);
    try {
      const focus = [plan.strategicIntent, ...selectedStrategies.map((s) => `${s.title} ${s.description}`)].filter(Boolean).join(' ');
      const missing = missingFrom(BIRD_BSC_TEMPLATE_OBJECTS, (plan.objectives || []).map((o) => o.objective), (o) => o.objective)
        .map((o) => ({ o, fit: focus ? similarity(focus, `${o.objective} ${o.description}`) : 0 }))
        .sort((x, y) => y.fit - x.fit)
        .slice(0, 8)
        .map(({ o }) => o);
      if (!missing.length) { toast.info(NOTHING_NEW); return; }
      missing.forEach(({ id: _id, ...o }) => {
        void _id;
        onAddObjective({ perspective: o.perspective, objective: o.objective, description: o.description, weight: o.weight || 1 });
      });
    } finally {
      setIsGeneratingObjectives(false);
    }
  };

  const getObjectivesByPerspective = (perspective: BSCObjective['perspective']) =>
    displayObjectives.filter((obj) => obj.perspective === perspective);

  const totalKPICount = displayObjectives.reduce((sum, obj) => sum + (obj.kpis?.length || 0), 0);
  const avgProgress = displayObjectives.reduce((sum, obj) => 
    sum + ((obj.kpis?.length || 0) > 0 
      ? obj.kpis.reduce((kSum, kpi) => kSum + calculateProgress(kpi), 0) / obj.kpis.length 
      : 0), 0) / Math.max(displayObjectives.length, 1);

  return (
    <TooltipProvider>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#ecfdf5]">Balanced Scorecard</h1>
            <p className="text-[#a3bfb3]">Define strategic objectives and measurable KPIs across four perspectives</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm">
              <div className="flex items-center gap-1">
                <Target className="w-4 h-4 text-[#C9A84C]" />
                <span className="text-[#ecfdf5]/80">
                  <span className="font-medium text-[#C9A84C]">{displayObjectives.length}</span> objectives
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-[#a3bfb3]" />
              <div className="flex items-center gap-1">
                <TrendingUp className="w-4 h-4 text-[#C9A84C]" />
                <span className="text-[#ecfdf5]/80">
                  <span className="font-medium text-[#C9A84C]">{totalKPICount}</span> KPIs
                </span>
              </div>
              {avgProgress > 0 && (
                <>
                  <ArrowRight className="w-4 h-4 text-[#a3bfb3]" />
                  <div className="flex items-center gap-1">
                    <span className="text-[#ecfdf5]/80">Avg:</span>
                    <span className="font-medium text-[#C9A84C]">{Math.round(avgProgress)}%</span>
                  </div>
                </>
              )}
            </div>
            {!isPlanEmpty && (
              <button
                onClick={handleGenerateObjectives}
                disabled={isGeneratingObjectives}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#065f46] to-[#4c1d95] text-white rounded-xl text-sm font-medium hover:shadow-lg hover:shadow-purple-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isGeneratingObjectives ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</>
                ) : (
                  <><Sparkles className="w-4 h-4" /> Add BIRD Objectives</>
                )}
              </button>
            )}
          </div>
        </div>

        {isPlanEmpty && (
          <div className="bg-[#022c22]/60 border border-[#C9A84C]/30 rounded-xl p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="text-[0.68rem] font-bold tracking-widest uppercase text-[#C9A84C] block mb-1">
                  Validation Survey · Sections 11–12
                </span>
                <h3 className="text-base font-bold text-[#E8C560]">Scorecard Validation &amp; Cascade Arithmetic</h3>
              </div>
              <span className="text-xs text-[#a7f3d0]/70 bg-[#C9A84C]/10 border border-[#C9A84C]/30 rounded-full px-3 py-1">
                n = {BSC_SURVEY_FRAME.n} · {BSC_SURVEY_FRAME.window}
              </span>
            </div>

            {/* The feasibility arithmetic the scorecard must satisfy */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { v: `${SCORECARD_MATH.requiredCAGR}%`, l: 'Required GRDP CAGR', s: `vs ${SCORECARD_MATH.runRate}% growth in ${SCORECARD_MATH.grdpBaseYear}`, c: 'text-red-400' },
                { v: `₱${SCORECARD_MATH.shortfallAtTrend}B`, l: 'Shortfall at trend', s: `lands ₱${SCORECARD_MATH.trendLanding}B of ₱${SCORECARD_MATH.grdpTarget}B`, c: 'text-amber-400' },
                { v: `${SCORECARD_MATH.impliedICOR}`, l: 'Public-capital ICOR', s: `report assumes ${SCORECARD_MATH.reportICOR}`, c: 'text-red-400' },
                { v: `${SCORECARD_MATH.crowdInMultiple}x`, l: 'Required crowd-in', s: 'private : public capital', c: 'text-[#C9A84C]' },
              ].map(m => (
                <div key={m.l} className="rounded-lg border border-[#C9A84C]/20 bg-white/[0.02] p-3">
                  <div className={cn('text-xl font-bold', m.c)}>{m.v}</div>
                  <div className="text-[0.66rem] text-[#a3bfb3] uppercase tracking-wider">{m.l}</div>
                  <div className="text-[0.6rem] text-[#a3bfb3] mt-0.5">{m.s}</div>
                </div>
              ))}
            </div>

            {/* Causal cascade — tier by tier */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#C9A84C] mb-2">
                Causal cascade · Learning &amp; Growth → Internal Process → Stakeholder → Financial
              </h4>
              <div className="space-y-2">
                {BSC_VALIDATION.map(t => (
                  <div key={t.key} className="rounded-lg border border-[#C9A84C]/20 bg-white/[0.02] p-3">
                    <div className="flex flex-wrap items-baseline gap-2 mb-1">
                      <span className="px-1.5 py-0.5 rounded text-[0.6rem] font-bold bg-[#C9A84C]/15 text-[#C9A84C] border border-[#C9A84C]/30">
                        T{t.tier}
                      </span>
                      <span className="text-sm font-semibold text-[#E8C560]">{t.label}</span>
                      <span className="text-[0.62rem] text-[#a3bfb3]">{CASCADE_PHASING[t.key]}</span>
                      <span className={cn('ml-auto text-sm font-bold tabular-nums', t.value >= 4.2 ? 'text-[#34d399]' : 'text-[#C9A84C]')}>
                        {t.value.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-white/10 overflow-hidden mb-1.5">
                      <div className="h-full rounded-full bg-[#C9A84C]/60" style={{ width: `${(t.value / 5) * 100}%` }} />
                    </div>
                    <div className="text-[0.62rem] text-[#a3bfb3] italic mb-1">{t.role} · n={t.n}</div>
                    <p className="text-[0.7rem] text-[#a3bfb3] leading-relaxed">{t.reading}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#C9A84C] mb-2">Framework acceptance (1–5)</h4>
                {BSC_FRAMING.map(r => (
                  <div key={r.label} className="mb-2">
                    <div className="flex justify-between items-baseline gap-2 mb-1">
                      <span className="text-xs text-[#a3bfb3]">{r.label}</span>
                      <span className={cn('text-xs font-bold tabular-nums', r.value < 4.0 ? 'text-amber-400' : 'text-[#C9A84C]')}>{r.value.toFixed(2)}</span>
                    </div>
                    <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                      <div className={cn('h-full rounded-full', r.value < 4.0 ? 'bg-amber-500/70' : 'bg-[#C9A84C]/60')} style={{ width: `${(r.value / 5) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#34d399] mb-2">KPI category importance (1–5)</h4>
                {KPI_IMPORTANCE.map(r => (
                  <div key={r.label} className="mb-2">
                    <div className="flex justify-between items-baseline gap-2 mb-1">
                      <span className="text-xs text-[#a3bfb3]">{r.label}</span>
                      <span className="text-xs font-bold tabular-nums text-[#34d399]">{r.value.toFixed(2)}</span>
                    </div>
                    <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-[#059669]/70" style={{ width: `${(r.value / 5) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-amber-500/35 bg-amber-500/[0.08] p-3">
              <p className="text-[0.72rem] text-amber-300 leading-relaxed">
                <strong>The gap worth naming.</strong> Stakeholders endorse the <em>framework</em> (4.16) more readily
                than the <em>targets</em>: vision achievability scores 3.93, the lowest item in the section. That is
                consistent with the arithmetic — a {SCORECARD_MATH.requiredCAGR}% required growth rate against {SCORECARD_MATH.runRate}% in{' '}
                {SCORECARD_MATH.grdpBaseYear}, and a public-capital ICOR of {SCORECARD_MATH.impliedICOR} against the {SCORECARD_MATH.reportICOR} the report assumes. The scepticism is
                well-founded, and the honest resolution is either a restated GRDP target or an explicit private-capital
                mobilisation strategy carrying {SCORECARD_MATH.crowdInMultiple}x public spend.
              </p>
            </div>

            <p className="text-[0.68rem] text-[#a3bfb3] leading-relaxed">
              Non-probability convenience sample — validation signals, not population estimates. {ISLAND_COVERAGE} Post-2024 BARMM comprises five provinces plus the SGA and
              Cotabato City; Sulu is not part of the region.
            </p>
          </div>
        )}

        {isPlanEmpty && (
          <div className="bg-[#059669]/10 border border-[#059669]/20 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Cloud className="w-6 h-6 text-[#34d399] flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-emerald-300 mb-1">BIRD 2035 Roadmap Template Loaded</h4>
                <p className="text-sm text-[#34d399]">
                  Pre-populated with 27 strategic objectives and KPIs across all 4 perspectives from the Bangsamoro Investment Roadmap. 
                  Click below to apply this template to your plan.
                </p>
              </div>
            </div>
            <button
              onClick={handleLoadBIRDTemplate}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors whitespace-nowrap shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              Apply Template to Plan
            </button>
          </div>
        )}

        {selectedStrategies.length > 0 && !isPlanEmpty && (
          <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-4 flex items-start gap-3">
            <Link2 className="w-5 h-5 text-purple-400 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-medium text-purple-300 mb-1">
                {selectedStrategies.length} Selected Strateg{selectedStrategies.length === 1 ? 'y' : 'ies'} Available
              </h4>
              <p className="text-sm text-purple-400">
                Your objectives will be automatically linked to relevant strategies from Strategic Options.
              </p>
            </div>
          </div>
        )}

        <div className="space-y-8">
          {(Object.entries(perspectiveConfig) as [BSCObjective['perspective'], typeof perspectiveConfig.financial][]).map(
            ([perspective, config]) => {
              const Icon = config.icon;
              const objectives = getObjectivesByPerspective(perspective);

              return (
                <div key={perspective} className="space-y-4">
                  <div className={cn(`bg-gradient-to-r ${config.bgGradient} rounded-xl px-6 py-4 shadow-sm`)}>
                    <div className="flex items-center gap-3">
                      <Icon className="w-6 h-6 text-white" />
                      <div className="flex-1">
                        <h2 className="text-lg font-semibold text-white">{config.label}</h2>
                        <p className="text-sm text-white/70">{config.description}</p>
                      </div>
                      <span className="ml-auto bg-white/20 px-3 py-1 rounded-full text-sm text-white backdrop-blur-sm">
                        {objectives.length} objective{objectives.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#022c22] rounded-xl p-4 space-y-4">
                    {objectives.map((objective) => (
                      <ObjectiveCard
                        key={objective.id}
                        objective={objective}
                        config={config}
                        linkedStrategies={getLinkedStrategies(objective)}
                        onUpdate={(updates) => onUpdateObjective(objective.id, updates)}
                        onRemove={() => onRemoveObjective(objective.id)}
                        onAddKPI={(kpi) => onAddKPI(objective.id, kpi)}
                        onUpdateKPI={(kpiId, updates) => handleUpdateKPI(objective.id, kpiId, updates)}
                        onRemoveKPI={(kpiId) => onRemoveKPI(objective.id, kpiId)}
                        plan={plan}
                        isTemplate={isPlanEmpty}
                      />
                    ))}

                    {!isPlanEmpty && (
                      newObjective.perspective === perspective ? (
                        <div className={cn("bg-[#022c22]/60 rounded-xl border p-4 space-y-3 animate-in fade-in slide-in-from-top-2", config.border)}>
                          <div>
                            <label className="block text-xs font-medium text-[#ecfdf5]/80 mb-1">Strategic Objective *</label>
                            <input
                              type="text"
                              value={newObjective.objective}
                              onChange={(e) => setNewObjective((prev) => ({ ...prev, objective: e.target.value }))}
                              className="w-full px-3 py-2 text-sm font-medium border border-[#C9A84C]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
                              placeholder={config.placeholder}
                              autoFocus
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#ecfdf5]/80 mb-1">Description / Context</label>
                            <textarea
                              value={newObjective.description}
                              onChange={(e) => setNewObjective((prev) => ({ ...prev, description: e.target.value }))}
                              className="w-full px-3 py-2 text-sm border text-foreground bg-background border-[#C9A84C]/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C9A84C] resize-none"
                              rows={2}
                              placeholder="Provide context about why this objective is important..."
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => setNewObjective({ perspective: null, objective: '', description: '' })}
                              className="px-4 py-2 text-sm text-[#ecfdf5]/80 rounded-lg"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={handleAddObjective}
                              disabled={!newObjective.objective.trim()}
                              className="px-4 py-2 text-sm bg-[#C9A84C] text-[#022c22] rounded-lg hover:bg-[#C9A84C] disabled:opacity-50 transition-colors"
                            >
                              Add Objective
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setNewObjective({ perspective, objective: '', description: '' })}
                          className={cn(
                            "w-full py-3 border-2 border-dashed rounded-xl text-sm font-medium text-[#a3bfb3] hover:text-[#E8C560]/90 hover:border-slate-400 transition-colors flex items-center justify-center gap-2",
                            config.lightBg
                          )}
                        >
                          <Plus className="w-4 h-4" />
                          Add {config.label} Objective
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            }
          )}
        </div>
      </div>

      {/* ─── NEW: FLOATING AI STRATEGIST WIDGET ────────────────────────────────── */}
      <AnimatePresence>
        {!showAIChat && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowAIChat(true)}
            className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-emerald-500 to-[#C9A84C] text-white shadow-xl shadow-[#059669]/30 flex items-center justify-center border border-emerald-400/50"
          >
            <Sparkles className="w-6 h-6" />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAIChat && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
              onClick={() => setShowAIChat(false)}
            />
            <motion.div
              initial={{ opacity: 0, x: 320 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 320 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 h-full w-full max-w-md z-50 bg-[#0B1426] border-l border-[#059669]/30 shadow-2xl flex flex-col"
            >
              {/* Header */}
              <div className="p-4 border-b border-[#059669]/20 flex items-center justify-between bg-[#0B1426]/90 backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#059669] to-[#C9A84C] flex items-center justify-center shadow-lg shadow-[#059669]/20">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-white font-bold text-sm tracking-wide">BIRD Local Intelligence</h3>
                    <p className="text-[#6ee7b7] text-xs font-medium">KPI & BSC Expert (Ch. 5 & 6)</p>
                  </div>
                </div>
                <button onClick={() => setShowAIChat(false)} className="text-[#a3bfb3] hover:text-white p-2 rounded-lg hover:bg-white/10 transition">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin scrollbar-thumb-emerald-800">
                {aiMessages.map((msg, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-br from-emerald-600 to-cyan-700 text-white rounded-br-sm shadow-lg'
                        : 'bg-[#131F38] text-[#ecfdf5]/90 border border-[#059669]/20 rounded-bl-sm'
                    }`}>
                      <div className="text-sm leading-relaxed">
                        {msg.role === 'assistant' ? <ChatText text={msg.content} /> : <span className="whitespace-pre-wrap">{msg.content}</span>}
                      </div>
                    </div>
                  </motion.div>
                ))}
                {isAiLoading && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
                    <div className="bg-[#131F38] border border-[#059669]/20 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 text-[#6ee7b7] animate-spin" />
                      <span className="text-xs text-[#a3bfb3]">Analyzing BSC framework...</span>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Input */}
              <div className="p-4 border-t border-[#059669]/20 bg-[#0B1426]/90 backdrop-blur-md">
                <div className="flex gap-2 items-end bg-[#131F38] border border-[#059669]/30 rounded-2xl px-4 py-3 focus-within:border-emerald-400 transition">
                  <textarea
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendAiMessage();
                      }
                    }}
                    placeholder="Ask about BSC perspectives, KPI benchmarks..."
                    rows={1}
                    className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 resize-none focus:outline-none leading-relaxed"
                    style={{ maxHeight: '100px' }}
                  />
                  <button
                    onClick={handleSendAiMessage}
                    disabled={!aiInput.trim() || isAiLoading}
                    className="p-2 rounded-xl bg-gradient-to-br from-emerald-500 to-[#C9A84C] text-white disabled:opacity-40 hover:shadow-lg hover:shadow-[#059669]/30 transition flex-shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[10px] text-[#a3bfb3] mt-2 text-center">BIRD Local Intelligence • Aligned with MTIT-BARMM Strategic Plan</p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      {/* ─── END FLOATING AI WIDGET ────────────────────────────────────────────── */}
    </TooltipProvider>
  );
};

export default BalancedScorecard;