// ─────────────────────────────────────────────────────────────────────────────
// BIRD 2026–2035 · Systems Diagnosis Workbench — archetype & CLD explorer data
//
// The 12 causal loop diagrams and systems archetypes shown to respondents in the
// BIRD 2026–2035 Validation Survey (Sections 3–11), drawn as interactive CLDs.
//
// Sources
//   • Validation survey instrument: "Causal Loop Diagrams & Systems Archetypes —
//     Validation Survey Questions & Descriptions" (variables, loops, narratives).
//   • Report Chapter 2 (public/report/Chapter2.html): cluster → archetype mapping,
//     Table 2-5 accuracy shares, leverage responses, Iceberg (A.5, Table 2-10).
//   • src/data/bird/clds.ts: Meadows-level interventions (SYSTEMS_ARCHETYPES).
//   • README CLP table: LP1–LP5 ↔ archetype mapping.
//
// BOT curves are ILLUSTRATIVE HYPOTHESES on a normalised 0–100 index — not
// measured series, approved targets or forecasts. Phases follow phases.ts
// (2026–2028 / 2029–2031 / 2032–2035).
// ─────────────────────────────────────────────────────────────────────────────

export type NodeRole = 'symptom' | 'fix' | 'lever' | 'outcome' | 'driver' | 'neutral';
export type LoopKind = 'R' | 'B';

export interface ExplorerNode {
  id: string;
  /** Centre position in the 760 × 460 CLD viewBox */
  x: number;
  y: number;
  w?: number;
  h?: number;
  /** Two-line label; use \n to break */
  label: string;
  role: NodeRole;
  desc: string;
  evidence?: string;
}

export interface ExplorerEdge {
  from: string;
  to: string;
  pol: '+' | '-';
  delay?: boolean;
  /** Loop ids this link belongs to; empty for exogenous policy levers */
  loops: string[];
  /** Perpendicular bow of the curve (px); sign picks the side */
  curve?: number;
  note: string;
}

export interface ExplorerLoop {
  id: string;
  kind: LoopKind;
  name: string;
  /** Medallion position in the viewBox */
  cx: number;
  cy: number;
  desc: string;
}

export type SeriesRole = 'symptom' | 'fix' | 'fundamental' | 'outcome' | 'driver';

export interface BotSeriesSpec {
  key: string;
  label: string;
  role: SeriesRole;
  /** Status quo: start → end over 2026–2035, with curvature (1 = linear, <1 early, >1 late) */
  sq: [number, number, number?];
  /** Optional Gaussian bump on the status-quo path: amplitude, centre index, width */
  bump?: [number, number, number];
  /** BIRD intervention: added gain reached by 2035, logistic ramp midpoint (index) and steepness */
  gain: number;
  mid: number;
  k?: number;
}

export interface MeadowsMove {
  level: number;
  area: string;
  action: string;
}

export interface ExplorerArchetype {
  id: string;
  code: string;
  name: string;
  tagline: string;
  kind: 'CLD' | 'Archetype';
  surveySection: string;
  cluster: string;
  clp: string;
  /** Field in ARCHETYPE_VALIDATION (SystemsThinking.tsx) for the 0–4 mean */
  validationField?: string;
  /** Chapter 2 Table 2-5 / figure captions: share rating it very or somewhat accurate */
  ch2Accuracy?: string;
  imageUrl: string;
  summary: string;
  nodes: ExplorerNode[];
  edges: ExplorerEdge[];
  loops: ExplorerLoop[];
  /** Linked items in the survey-scored SWOT baseline (ids) */
  swotIds: string[];
  leverageResponse: string;
  meadows: MeadowsMove[];
  bot: { yTitle: string; series: BotSeriesSpec[]; phases: [string, string, string] };
  caveat?: string;
}

export const EXPLORER_VIEWBOX = { w: 760, h: 460 };
export const BOT_YEARS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035];
export const BOT_PHASES = [
  { num: '01', title: 'Foundation Building', from: 2026, to: 2028 },
  { num: '02', title: 'Acceleration', from: 2029, to: 2031 },
  { num: '03', title: 'Consolidation & Global Integration', from: 2032, to: 2035 },
] as const;

const IMG = 'https://lydsisparsmvextskevw.supabase.co/storage/v1/object/public';

/** Generate the 10 yearly values of a BOT series. */
export function botValues(s: BotSeriesSpec, regime: 'sq' | 'bird'): number[] {
  const [a, b, c = 1] = s.sq;
  const k = s.k ?? 1;
  const logistic = (i: number) => 1 / (1 + Math.exp(-k * (i - s.mid)));
  const l0 = logistic(0);
  const l9 = logistic(9);
  return BOT_YEARS.map((_, i) => {
    let v = a + (b - a) * Math.pow(i / 9, c);
    if (s.bump) {
      const [amp, ctr, wid] = s.bump;
      v += amp * Math.exp(-((i - ctr) ** 2) / (2 * wid * wid));
    }
    if (regime === 'bird') v += s.gain * ((logistic(i) - l0) / (l9 - l0));
    return Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
  });
}

export const EXPLORER_ARCHETYPES: ExplorerArchetype[] = [
  // ── Section 3 · CLD 1 ───────────────────────────────────────────────────────
  {
    id: 'r1',
    code: 'CLD · R1',
    name: 'Investment–Development Virtuous Cycle',
    tagline: 'Investment → jobs → income → spending → climate',
    kind: 'CLD',
    surveySection: 'Section 3 · BEIE Framework',
    cluster: 'Cross-cluster engine (Foundations → Transformers)',
    clp: 'LP1',
    validationField: 'q3_cld1_investment_development',
    ch2Accuracy: '97%',
    imageUrl: `${IMG}/images-swot-systems-maps/14.%20Investment-Development%20Virtuous%20Cycle.png`,
    summary:
      'Strategic investment creates a self-sustaining cycle: investments create jobs and raise household incomes; people spend more in the local market, which improves the business climate and attracts more investment.',
    nodes: [
      { id: 'inv', x: 380, y: 66, label: 'Strategic\nInvestment', role: 'driver', desc: 'Capital committed to BARMM projects across the five BEIE clusters.', evidence: 'Investment approvals reached ₱5.1B in January–April 2026 (Chapter 2, Iceberg Level 1).' },
      { id: 'jobs', x: 630, y: 175, label: 'Jobs &\nEmployment', role: 'neutral', desc: 'New direct and indirect employment created by operating investments.' },
      { id: 'inc', x: 560, y: 380, label: 'Household\nIncome', role: 'outcome', desc: 'Earnings that lift purchasing power.', evidence: 'Poverty incidence of 12.8% of families (2025; 26.0% in 2023, five-province series) limits domestic market depth (SWOT baseline).' },
      { id: 'mkt', x: 200, y: 380, label: 'Local Market\nSpending', role: 'neutral', desc: 'Household consumption absorbed by local enterprises, including the halal consumer base.' },
      { id: 'clim', x: 130, y: 175, label: 'Business\nClimate', role: 'outcome', desc: 'Market depth, demand certainty and ease of doing business that investors weigh.' },
    ],
    edges: [
      { from: 'inv', to: 'jobs', pol: '+', delay: true, loops: ['R1'], curve: 28, note: 'Investments create jobs once projects become operational (construction and ramp-up delay).' },
      { from: 'jobs', to: 'inc', pol: '+', loops: ['R1'], curve: 28, note: 'More employment raises household earnings.' },
      { from: 'inc', to: 'mkt', pol: '+', loops: ['R1'], curve: 28, note: 'Higher incomes are spent in the local market.' },
      { from: 'mkt', to: 'clim', pol: '+', loops: ['R1'], curve: 28, note: 'Deeper local demand improves the business climate.' },
      { from: 'clim', to: 'inv', pol: '+', loops: ['R1'], curve: 28, note: 'A better climate attracts further investment, closing the virtuous cycle.' },
    ],
    loops: [
      { id: 'R1', kind: 'R', name: 'Investment–development', cx: 380, cy: 235, desc: 'Each turn amplifies development — or, run in reverse, amplifies decline.' },
    ],
    swotIds: ['bird-q5-s2-domestic-demand', 'bird-q6-w2-poverty', 'bird-q6-s1-youth-pop'],
    leverageResponse:
      'Protect the engine by fixing what slows each link: Chapter 2 shows readiness gaps multiply along the chain (≈69% average readiness, ≈11.5% system throughput), so the weakest cluster caps the loop.',
    meadows: [
      { level: 7, area: 'Positive Feedback Gain', action: 'Raise loop gain with local-sourcing and anchor-investor linkages so more of each peso of investment stays in BARMM.' },
      { level: 9, area: 'Delay Lengths', action: 'Shorten the investment-to-jobs delay through faster permits and aftercare (BIFOSS).' },
      { level: 10, area: 'Stock-Flow Structure', action: 'Sequence enabling infrastructure ahead of productive scale-up so the loop is not capped by Enablers.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'inv', label: 'Investment approvals', role: 'driver', sq: [30, 42], gain: 40, mid: 4, k: 1.1 },
        { key: 'clim', label: 'Business climate', role: 'fundamental', sq: [35, 40], gain: 40, mid: 4 },
        { key: 'inc', label: 'Household income', role: 'outcome', sq: [25, 33], gain: 38, mid: 5.5, k: 0.9 },
      ],
      phases: [
        'Phase 1: approvals rise first; household income lags behind the investment-to-jobs delay.',
        'Phase 2: incomes and local demand catch up, and the reinforcing loop becomes visible in the business climate.',
        'Phase 3: the loop compounds. Without the intervention it creeps along, because Enabler ceilings cap each turn.',
      ],
    },
  },

  // ── Section 3 · CLD 2 ───────────────────────────────────────────────────────
  {
    id: 'r2',
    code: 'CLD · R2',
    name: 'Governance–Investor Confidence Loop',
    tagline: 'Transparency → confidence → revenue → capacity',
    kind: 'CLD',
    surveySection: 'Section 3 · BEIE Framework',
    cluster: 'Operating systems: Moral Governance',
    clp: 'LP3',
    validationField: 'q3_cld2_governance_confidence',
    ch2Accuracy: '91%',
    imageUrl: `${IMG}/images-swot-systems-maps/Investment%20and%20Governance%20Cycles.png`,
    summary:
      'Transparent, accountable government builds investor trust. Confidence brings more approvals and a stronger tax base; the extra revenue funds infrastructure and services that strengthen governance capacity and attract more investment.',
    nodes: [
      { id: 'gov', x: 380, y: 66, label: 'Transparency &\nAccountability', role: 'lever', desc: 'Open, rules-based government: procurement disclosure, predictable approvals, published delivery data.' },
      { id: 'conf', x: 630, y: 180, label: 'Investor\nConfidence', role: 'neutral', desc: 'Investor belief that capital is safe and commitments will be honoured.' },
      { id: 'appr', x: 560, y: 385, label: 'Investment\nApprovals', role: 'outcome', desc: 'Approved and realised projects.' },
      { id: 'rev', x: 200, y: 385, label: 'Revenue &\nTax Base', role: 'neutral', desc: 'Own-source revenue generated by investment and economic activity.' },
      { id: 'cap', x: 130, y: 180, label: 'Governance\nCapacity', role: 'outcome', desc: 'Funded infrastructure, services and institutional capacity.', evidence: 'Budget execution below 80% is a visible event in the Chapter 2 Iceberg (Level 1).' },
    ],
    edges: [
      { from: 'gov', to: 'conf', pol: '+', loops: ['R2'], curve: 28, note: 'Transparent operations make investors confident that investments are safe.' },
      { from: 'conf', to: 'appr', pol: '+', loops: ['R2'], curve: 28, note: 'Confidence leads to more investment approvals.' },
      { from: 'appr', to: 'rev', pol: '+', loops: ['R2'], curve: 28, note: 'More investment strengthens the tax base.' },
      { from: 'rev', to: 'cap', pol: '+', delay: true, loops: ['R2'], curve: 28, note: 'Revenue funds infrastructure and services after budget cycles (delay).' },
      { from: 'cap', to: 'gov', pol: '+', loops: ['R2'], curve: 28, note: 'Greater capacity improves governance and attracts even more investment.' },
    ],
    loops: [
      { id: 'R2', kind: 'R', name: 'Governance–confidence', cx: 380, cy: 235, desc: 'Trust compounds when governance delivers; it erodes just as fast when it does not.' },
    ],
    swotIds: ['bird-q9-s1-policy-recognition', 'bird-q9-w2-underspending', 'bird-q9-w1-fragmented-policy', 'bird-q9-t4-political-transition'],
    leverageResponse:
      'Chapter 2 (A.5) asks for governance first: incentives without governance reform produce short-term approvals, not lasting transformation. Track procurement disclosure (target 100%) and budget execution (target above 90%).',
    meadows: [
      { level: 6, area: 'Information Flows', action: 'Publish real-time budget execution and procurement data so confidence rests on evidence.' },
      { level: 5, area: 'Rules', action: 'Protect institutional reforms from in-year budget cuts (Chapter 7).' },
      { level: 7, area: 'Positive Feedback Gain', action: 'Earmark part of investment-derived revenue for governance capacity.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'gov', label: 'Governance transparency', role: 'fundamental', sq: [35, 40], gain: 45, mid: 3 },
        { key: 'conf', label: 'Investor confidence', role: 'outcome', sq: [40, 42], gain: 38, mid: 4.5 },
        { key: 'rev', label: 'Revenue & tax base', role: 'driver', sq: [30, 36], gain: 35, mid: 5.5, k: 0.9 },
      ],
      phases: [
        'Phase 1: transparency reforms move first; confidence responds once results are published.',
        'Phase 2: approvals and the tax base respond. Revenue lags because of budget-cycle delays.',
        'Phase 3: the loop is self-funding. Under the status quo, political-transition risk holds confidence flat.',
      ],
    },
  },

  // ── Section 4 · Foundations ─────────────────────────────────────────────────
  {
    id: 'toc',
    code: 'C1 · Foundations',
    name: 'Tragedy of the Commons',
    tagline: 'Rational extraction depletes shared resources',
    kind: 'Archetype',
    surveySection: 'Section 4 · Cluster 1 Foundations',
    cluster: 'C1 Foundations',
    clp: 'LP5',
    validationField: 'q4_arch_tragedy_commons',
    ch2Accuracy: '99%',
    imageUrl: `${IMG}/validation-survey-images/Tragedy%20of%20the%20Commons%20Archetype.png`,
    summary:
      'Uncoordinated exploitation of shared natural resources (watersheds, fishing grounds, forests, land) leads to systemic collapse. Gains attract more actors, growing communities intensify use, and resource limits push back only after a delay — too late to prevent degradation.',
    nodes: [
      { id: 'gain', x: 120, y: 90, label: 'Economic Gains\nper Actor', role: 'outcome', desc: 'Short-term profit from extracting the shared resource.' },
      { id: 'act', x: 380, y: 66, label: 'Actors &\nExtraction Activity', role: 'symptom', desc: 'Number of actors and the intensity of fishing, logging, farming and water use.' },
      { id: 'use', x: 640, y: 110, label: 'Total Resource\nUse', role: 'symptom', desc: 'Aggregate pressure on the commons.' },
      { id: 'comm', x: 640, y: 345, label: 'Communities &\nIndustries', role: 'neutral', desc: 'Growing settlements and enterprises that multiply consumption.', evidence: 'Population growth of 3.43% a year, the highest in the Philippines (SWOT baseline).' },
      { id: 'stock', x: 420, y: 400, label: 'Shared Resource\nStock', role: 'outcome', desc: 'Watersheds, fishing grounds, forest reserves and agricultural land.', evidence: 'Rubber Pestalotiopsis disease in Basilan and climate-driven 4.2% AFF contraction in 2024 (SWOT baseline).' },
      { id: 'yield', x: 120, y: 330, label: 'Yield per\nActor', role: 'neutral', desc: 'Return each actor gets as the stock thins.' },
      { id: 'cm', x: 430, y: 250, w: 190, label: 'Co-management &\nForestry Code', role: 'lever', desc: 'Community co-management, the Bangsamoro Forestry Code, carbon markets and PES revenue.', evidence: 'Chapter 2: move from managing projects to managing the resource system that many projects share.' },
    ],
    edges: [
      { from: 'gain', to: 'act', pol: '+', loops: ['R1', 'B1'], curve: 22, note: 'Gains from extraction attract more actors and more activity.' },
      { from: 'act', to: 'use', pol: '+', loops: ['R1', 'B1', 'B2'], curve: 22, note: 'More actors and activity raise total resource use.' },
      { from: 'use', to: 'gain', pol: '+', loops: ['R1'], curve: -150, note: 'Each round of intensified extraction temporarily raises economic gains.' },
      { from: 'use', to: 'comm', pol: '+', loops: ['R2'], curve: 80, note: 'Resource-based income expands communities and industries…' },
      { from: 'comm', to: 'use', pol: '+', loops: ['R2'], curve: 80, note: '…which intensify resource use in turn.' },
      { from: 'use', to: 'stock', pol: '-', delay: true, loops: ['B1', 'B2'], curve: 30, note: 'Over-use depletes the stock, but environmental decline lags behind exploitation (delay).' },
      { from: 'stock', to: 'yield', pol: '+', loops: ['B1'], curve: 24, note: 'A thinner stock lowers yield per actor.' },
      { from: 'yield', to: 'gain', pol: '+', loops: ['B1'], curve: 20, note: 'Falling yields eventually push gains down — resource limits push back.' },
      { from: 'stock', to: 'cm', pol: '-', loops: ['B2'], curve: -20, note: 'Visible depletion raises pressure for shared governance.' },
      { from: 'cm', to: 'act', pol: '-', loops: ['B2'], curve: -20, note: 'Quotas, co-management and benefit sharing cap extraction before collapse.' },
    ],
    loops: [
      { id: 'R1', kind: 'R', name: 'Gains attract actors', cx: 300, cy: 132, desc: 'Profit pulls in more extraction, which briefly lifts profit again.' },
      { id: 'R2', kind: 'R', name: 'Growth intensifies use', cx: 640, cy: 228, desc: 'Larger communities and industries multiply consumption.' },
      { id: 'B1', kind: 'B', name: 'Delayed resource limits', cx: 250, cy: 290, desc: 'Finite capacity constrains extraction, but too late to prevent degradation.' },
      { id: 'B2', kind: 'B', name: 'Co-management', cx: 505, cy: 178, desc: 'Shared rules respond to depletion before collapse.' },
    ],
    swotIds: ['bird-q4-s1-aff-base', 'bird-q4-w1-land-tenure', 'bird-q4-o3-pes', 'bird-q4-o2-carbon-markets', 'bird-q4-t1-pestalotiopsis'],
    leverageResponse:
      'Co-manage watersheds and fisheries, adopt sustainable rubber standards, use carbon and PES revenue, and price ecological risk into project screening (Chapter 2, Cluster 1).',
    meadows: [
      { level: 4, area: 'Self-Organization', action: 'Empower LGUs, cooperatives and indigenous communities to co-manage watersheds, marine protected areas and forests.' },
      { level: 5, area: 'Rules', action: 'Fast-track the Bangsamoro Forestry Code; formalise carbon/PES benefit sharing.' },
      { level: 6, area: 'Information Flows', action: 'Publish resource depletion indicators so the delayed feedback becomes visible early.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'use', label: 'Extraction pressure', role: 'symptom', sq: [45, 80], gain: -35, mid: 3.5 },
        { key: 'stock', label: 'Shared resource stock', role: 'fundamental', sq: [70, 30, 1.6], gain: 38, mid: 4 },
        { key: 'yield', label: 'Yield per actor', role: 'outcome', sq: [60, 35, 1.8], bump: [8, 3, 1.5], gain: 25, mid: 5 },
      ],
      phases: [
        'Phase 1: yields still look healthy while the stock erodes — the delay that hides the tragedy.',
        'Phase 2: without co-management the stock falls faster than extraction can adjust; with it, quotas and PES slow the decline.',
        'Phase 3: the status quo approaches collapse as yields fall; the governed commons stabilises and recovers.',
      ],
    },
  },

  // ── Section 5 · Transformers ────────────────────────────────────────────────
  {
    id: 'gui',
    code: 'C2 · Transformers',
    name: 'Growth and Underinvestment',
    tagline: 'Investment growth outruns facilitation capacity',
    kind: 'Archetype',
    surveySection: 'Section 5 · Cluster 2 Transformers',
    cluster: 'C2 Transformers',
    clp: 'LP3',
    validationField: 'q5_arch_growth_underinvest',
    ch2Accuracy: '95%',
    imageUrl: `${IMG}/validation-survey-images/Growth%20and%20Underinvestment%20(1).png`,
    summary:
      'Rapid investment expansion stalls when institutional capacity fails to keep pace. Capacity constraints create backlogs and delays; delays erode attractiveness and demand. Underinvestment turns a virtuous growth cycle into stagnation.',
    nodes: [
      { id: 'dem', x: 120, y: 210, label: 'Investment\nDemand', role: 'driver', desc: 'Pipeline of halal, agro-processing and manufacturing investors.' },
      { id: 'thru', x: 380, y: 70, label: 'Processing &\nApprovals', role: 'outcome', desc: 'Certifications, permits and approvals completed.' },
      { id: 'back', x: 640, y: 150, label: 'Certification &\nFacilitation Backlog', w: 196, role: 'symptom', desc: 'Queue of applications waiting for certifiers, labs and staff.', evidence: 'Halal certification takes 45–60 days against Malaysia’s 15-day benchmark (survey instrument, Section 9).' },
      { id: 'attr', x: 360, y: 290, label: 'Perceived\nAttractiveness', role: 'neutral', desc: 'How investors judge speed and reliability of facilitation.' },
      { id: 'need', x: 360, y: 410, label: 'Perceived Need\nto Invest', role: 'neutral', desc: 'Recognition that certifiers, laboratories and processing nodes must expand.' },
      { id: 'cap', x: 660, y: 400, label: 'Facilitation\nCapacity', role: 'lever', desc: 'Certifiers, quality laboratories, shared processing and cold chain, digital facilitation.', evidence: 'Post-harvest losses of 20–40% reflect limited agro-processing and cold chain (SWOT baseline).' },
    ],
    edges: [
      { from: 'dem', to: 'thru', pol: '+', loops: ['R1'], curve: 80, note: 'More investment demand raises processing and approvals.' },
      { from: 'thru', to: 'dem', pol: '+', loops: ['R1', 'B2'], curve: 80, note: 'Successful approvals fuel further growth.' },
      { from: 'dem', to: 'back', pol: '+', loops: ['B2', 'B3'], curve: 0, note: 'Demand beyond capacity builds a backlog.' },
      { from: 'back', to: 'thru', pol: '-', loops: ['B2'], curve: 22, note: 'Backlogs slow processing and limit performance.' },
      { from: 'back', to: 'attr', pol: '-', loops: ['B3'], curve: 18, note: 'Delays and inefficiencies erode investor confidence.' },
      { from: 'attr', to: 'dem', pol: '+', loops: ['B3'], curve: 18, note: 'Lower attractiveness slows new investment.' },
      { from: 'back', to: 'need', pol: '+', loops: ['B4'], curve: 0, note: 'A visible backlog signals the need to invest in capacity.' },
      { from: 'need', to: 'cap', pol: '+', delay: true, loops: ['B4'], curve: -20, note: 'Hiring certifiers and building labs takes budget cycles (delay).' },
      { from: 'cap', to: 'back', pol: '-', loops: ['B4'], curve: 20, note: 'Added capacity clears the backlog.' },
    ],
    loops: [
      { id: 'R1', kind: 'R', name: 'Growth engine', cx: 250, cy: 140, desc: 'Investment → capacity → processing → approvals fuels further growth.' },
      { id: 'B2', kind: 'B', name: 'Capacity ceiling', cx: 390, cy: 150, desc: 'Backlogs cap throughput.' },
      { id: 'B3', kind: 'B', name: 'Attractiveness', cx: 300, cy: 225, desc: 'Delays reduce perceived attractiveness and demand.' },
      { id: 'B4', kind: 'B', name: 'Capacity investment', cx: 590, cy: 315, desc: 'Investing in capacity relieves the ceiling — after a delay.' },
    ],
    swotIds: ['bird-q5-w1-halal-cert', 'bird-q5-w2-cold-chain', 'bird-q5-s3-polloc-freeport', 'bird-q5-t1-standards-recognition'],
    leverageResponse:
      'Invest ahead of demand in certification capacity, quality laboratories, shared processing and cold-chain nodes, and digital facilitation, so that a successful pipeline does not become its own bottleneck (Chapter 2, Cluster 2).',
    meadows: [
      { level: 10, area: 'Stock-Flow Structure', action: 'Expand capacity ahead of demand: BHB certifiers, BBOI investment officers, TESDA instructors.' },
      { level: 9, area: 'Delay Lengths', action: 'Shorten the planning-to-completion delay for capacity investments.' },
      { level: 7, area: 'Positive Feedback Gain', action: 'Link disbursements to capacity KPIs so growth funds its own capacity.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'dem', label: 'Investment demand', role: 'driver', sq: [40, 55, 0.6], bump: [10, 3, 1.4], gain: 25, mid: 4.5 },
        { key: 'back', label: 'Facilitation backlog', role: 'symptom', sq: [35, 80], gain: -50, mid: 4 },
        { key: 'cap', label: 'Facilitation capacity', role: 'fundamental', sq: [30, 34], gain: 50, mid: 4.5, k: 0.9 },
      ],
      phases: [
        'Phase 1: demand surges and the backlog builds; capacity investments are committed but not yet online.',
        'Phase 2: with investment ahead of demand, new certifiers and labs clear the backlog; under the status quo, demand peaks and falls back.',
        'Phase 3: capacity scales with the pipeline. The status quo plateaus with a permanent queue.',
      ],
    },
  },

  // ── Section 6 · Enablers ────────────────────────────────────────────────────
  {
    id: 'ltg',
    code: 'C3 · Enablers',
    name: 'Limits to Growth',
    tagline: 'Infrastructure, skills and environmental ceilings bind',
    kind: 'Archetype',
    surveySection: 'Section 6 · Cluster 3 Enablers',
    cluster: 'C3 Enablers',
    clp: 'LP2',
    validationField: 'q6_arch_limits_growth',
    ch2Accuracy: '99%',
    imageUrl: `${IMG}/validation-survey-images/Limits%20to%20Growth%20Archetype.png`,
    summary:
      'An initially reinforcing investment cycle plateaus as structural ceilings — unreliable energy, poor roads, low literacy, resource depletion — are reached. Growth without parallel investment in enabling infrastructure and skills inevitably plateaus.',
    nodes: [
      { id: 'inv', x: 120, y: 200, label: 'Investment in\nProduction', role: 'driver', desc: 'Investment in productive capacity across the clusters.' },
      { id: 'perf', x: 380, y: 70, label: 'Economic\nPerformance', role: 'outcome', desc: 'Output, GRDP growth and returns that encourage further investment.' },
      { id: 'load', x: 640, y: 180, label: 'Load on Power,\nRoads & Skills', role: 'symptom', desc: 'Demand placed on energy, logistics, digital and human capital.' },
      { id: 'room', x: 560, y: 390, label: 'Remaining\nEnabling Capacity', w: 190, role: 'symptom', desc: 'Headroom left before bottlenecks bind.', evidence: 'Functional literacy 64.7% (PSA 2024 FLEMMS) and critical energy, transport, digital and water gaps (SWOT baseline).' },
      { id: 'build', x: 180, y: 390, label: 'Capacity Building\n(ZBIP, BSEMP, TVET)', w: 196, role: 'lever', desc: 'Energy interconnection, electrification, connectivity and workforce programmes.', evidence: 'Enablers has the widest urgency–readiness gap (4.04 vs 3.33) of any cluster (Table 2-5).' },
    ],
    edges: [
      { from: 'inv', to: 'perf', pol: '+', loops: ['R1'], curve: 80, note: 'Investment drives economic performance.' },
      { from: 'perf', to: 'inv', pol: '+', loops: ['R1'], curve: 80, note: 'Performance encourages further investment — the virtuous cycle.' },
      { from: 'perf', to: 'load', pol: '+', loops: ['B2'], curve: 24, note: 'Growth raises demand on infrastructure and skills.' },
      { from: 'load', to: 'room', pol: '-', loops: ['B2'], curve: 24, note: 'Rising load uses up the remaining enabling capacity.' },
      { from: 'room', to: 'perf', pol: '+', loops: ['B2'], curve: 10, note: 'As headroom disappears, bottlenecks cut efficiency and performance plateaus.' },
      { from: 'room', to: 'build', pol: '-', loops: ['B3'], curve: 80, note: 'Shrinking headroom raises pressure to build capacity.' },
      { from: 'build', to: 'room', pol: '+', delay: true, loops: ['B3'], curve: 80, note: 'New infrastructure and skills restore headroom — after construction and training delays.' },
    ],
    loops: [
      { id: 'R1', kind: 'R', name: 'Investment fuels growth', cx: 250, cy: 135, desc: 'Investment and performance reinforce each other.' },
      { id: 'B2', kind: 'B', name: 'Resource ceilings', cx: 535, cy: 250, desc: 'Bottlenecks push back as growth accelerates.' },
      { id: 'B3', kind: 'B', name: 'Capacity build (delayed)', cx: 370, cy: 390, desc: 'Capacity-building lifts the ceiling, after a delay.' },
    ],
    swotIds: ['bird-q6-w1-infra-deficits', 'bird-q6-w3-literacy', 'bird-q6-w5-skills-mismatch', 'bird-q6-t2-infra-cost-overruns'],
    leverageResponse:
      'Sequence infrastructure, connectivity and workforce capability ahead of productive scale-up. The test for any project is whether the enabling system can absorb and sustain the extra load (Chapter 2, Cluster 3).',
    meadows: [
      { level: 10, area: 'Stock-Flow Structure', action: 'Front-load power, ports and broadband before scaling production.' },
      { level: 9, area: 'Delay Lengths', action: 'Cut planning-to-completion time for enabling projects.' },
      { level: 5, area: 'Rules', action: 'Sequence investment approvals against enabling-capacity thresholds.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'perf', label: 'Economic performance', role: 'outcome', sq: [30, 52, 0.45], gain: 35, mid: 5 },
        { key: 'load', label: 'Constraint load', role: 'symptom', sq: [40, 85], gain: -40, mid: 4.5 },
        { key: 'room', label: 'Enabling capacity', role: 'fundamental', sq: [35, 38], gain: 50, mid: 4 },
      ],
      phases: [
        'Phase 1: early growth looks strong while the enabling ceiling is still loose.',
        'Phase 2: status-quo growth plateaus as power, logistics and skills bind; with capacity built ahead, the ceiling lifts.',
        'Phase 3: under the status quo, performance flattens near the ceiling; the sequenced pathway keeps growing.',
      ],
    },
    caveat:
      'Chapter 2 reads this as the island pattern: in Basilan and Tawi-Tawi, strong Foundation endowments hit hard Enabler ceilings.',
  },

  // ── Section 7 · Connectors ──────────────────────────────────────────────────
  {
    id: 'sts',
    code: 'C4 · Connectors',
    name: 'Success to the Successful',
    tagline: 'Mainland advantage vs. island disadvantage',
    kind: 'Archetype',
    surveySection: 'Section 7 · Cluster 4 Connectors',
    cluster: 'C4 Connectors',
    clp: 'LP3',
    validationField: 'q7_arch_success_successful',
    ch2Accuracy: '99%',
    imageUrl: `${IMG}/validation-survey-images/Success%20to%20the%20Successful%20Aarchetype.png`,
    summary:
      'Initial advantages reinforce uneven development: infrastructure, administrative centrality and larger economies draw more resources to the mainland, while isolation, thin connectivity and high logistics costs deepen the island provinces’ disadvantage.',
    nodes: [
      { id: 'resM', x: 630, y: 90, label: 'Mainland Infra\n& Investment', role: 'neutral', desc: 'Cotabato City, Polloc Freeport and mainland corridors.' },
      { id: 'sucM', x: 630, y: 370, label: 'Mainland\nSuccess', role: 'outcome', desc: 'Growth in Maguindanao del Norte and Lanao del Sur.', evidence: 'Maguindanao del Norte ₱81.91B GDP, 4.1% growth (survey instrument, Section 7).' },
      { id: 'alloc', x: 390, y: 230, label: 'Share of Resources\nto Mainland', w: 196, role: 'driver', desc: 'Allocation of investment, infrastructure and services between mainland and islands.' },
      { id: 'resI', x: 150, y: 90, label: 'Island Infra\n& Investment', role: 'neutral', desc: 'Cold chain, shipping, digital connectivity and Islamic banking access in the islands.', evidence: 'Digital connectivity below 30% in the islands (survey instrument, Section 7).' },
      { id: 'sucI', x: 150, y: 370, label: 'Island Province\nSuccess', role: 'symptom', desc: 'Growth in Tawi-Tawi and Basilan.', evidence: 'Tawi-Tawi 1.1%, Basilan 1.6% growth, despite 40% of national seaweed output and 48,366 ha of rubber (survey instrument).' },
      { id: 'eq', x: 390, y: 410, label: 'Corridor Equity\nRules & KPIs', role: 'lever', desc: 'Missing links, island logistics and trade facilitation, tracked by province.' },
    ],
    edges: [
      { from: 'alloc', to: 'resM', pol: '+', loops: ['R1'], curve: -20, note: 'A larger mainland share means more mainland infrastructure and investment.' },
      { from: 'resM', to: 'sucM', pol: '+', loops: ['R1'], curve: -30, note: 'Resources drive mainland growth.' },
      { from: 'sucM', to: 'alloc', pol: '+', loops: ['R1'], curve: -20, note: 'Higher growth justifies even greater allocation — success breeds success.' },
      { from: 'alloc', to: 'resI', pol: '-', loops: ['R2'], curve: 20, note: 'What goes to the mainland does not go to the islands.' },
      { from: 'resI', to: 'sucI', pol: '+', loops: ['R2'], curve: 30, note: 'Thin connectivity and high logistics costs hold island growth down.' },
      { from: 'sucI', to: 'alloc', pol: '-', loops: ['R2'], curve: 20, note: 'Weak island results make the mainland look like the safer bet.' },
      { from: 'eq', to: 'alloc', pol: '-', loops: [], curve: 0, note: 'Affirmative corridor allocation and provincial equity KPIs counter the drift (exogenous policy lever).' },
    ],
    loops: [
      { id: 'R1', kind: 'R', name: 'Mainland advantage', cx: 545, cy: 230, desc: 'Advantages attract more resources, perpetuating success.' },
      { id: 'R2', kind: 'R', name: 'Islands disadvantage', cx: 235, cy: 230, desc: 'Constraints reduce investment, deepening disadvantage.' },
    ],
    swotIds: ['bird-q7-s1-bimpeaga-location', 'bird-q4-s4-seaweed-dominance', 'bird-q7-o3-bimpeaga-integration', 'bird-q7-o5-landbridge'],
    leverageResponse:
      'Design corridors as an inclusion mechanism: prioritise missing links, island logistics and trade facilitation where they unlock stranded assets, and track corridor performance by province (Chapter 2, Cluster 4).',
    meadows: [
      { level: 10, area: 'Stock-Flow Structure', action: 'Build critical infrastructure in underserved areas — island ports, interconnection, bridges.' },
      { level: 5, area: 'Rules', action: 'Affirmative investment policies with minimum equity thresholds for archipelagic provinces.' },
      { level: 3, area: 'Goals', action: 'Set provincial equity KPIs alongside aggregate targets; publish disparity metrics quarterly.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'alloc', label: 'Mainland share of resources', role: 'driver', sq: [60, 78, 0.8], gain: -18, mid: 4 },
        { key: 'resI', label: 'Island connectivity', role: 'fundamental', sq: [25, 28], gain: 45, mid: 4 },
        { key: 'sucI', label: 'Island growth', role: 'outcome', sq: [30, 22], gain: 40, mid: 5 },
      ],
      phases: [
        'Phase 1: the mainland share keeps rising; island corridors are planned and financed.',
        'Phase 2: island logistics and connectivity come online, and stranded assets (seaweed, rubber) begin to move.',
        'Phase 3: the status quo widens the gap; the corridor pathway narrows it.',
      ],
    },
    caveat:
      'The online survey drew no respondents from Basilan or Tawi-Tawi — the provinces this archetype is about. Read it against the provincial workshop results.',
  },

  // ── Section 8 · Financiers ──────────────────────────────────────────────────
  {
    id: 'stb',
    code: 'C5 · Financiers',
    name: 'Shifting the Burden',
    tagline: 'Stopgap finance vs. Islamic finance capacity',
    kind: 'Archetype',
    surveySection: 'Section 8 · Cluster 5 Financiers',
    cluster: 'C5 Financiers',
    clp: 'LP4',
    validationField: 'q8_arch_shifting_burden',
    ch2Accuracy: '96% (28% “very”)',
    imageUrl: `${IMG}/validation-survey-images/Shifting%20the%20Burden.png`,
    summary:
      'Limited access to Shariah-compliant financing persists despite RA 11439. Conventional or ad hoc finance fills immediate capital needs (B1) but masks the institutional gap; fragmented governance and weak certification slow the fundamental solution (B2), and delays reduce demand for Islamic products (R).',
    nodes: [
      { id: 'gap', x: 130, y: 230, label: 'Unmet Shariah-\nCompliant Capital', role: 'symptom', desc: 'MSMEs and investors unable to access culturally aligned finance.', evidence: 'Minimal formal financial penetration, especially in rural and island areas (SWOT baseline).' },
      { id: 'fix', x: 390, y: 70, label: 'Conventional /\nStopgap Finance', role: 'fix', desc: 'Conventional banking and ad hoc capital used as a symptomatic solution.' },
      { id: 'dep', x: 640, y: 150, label: 'Dependence on\nStopgaps', role: 'symptom', desc: 'Side effect: the region gets used to conventional fixes.' },
      { id: 'isl', x: 390, y: 400, label: 'Islamic Finance\nInstitutions', role: 'lever', desc: 'Institutions, products, literacy, MSME readiness, Shariah governance and investable pipelines.', evidence: 'RA 11439 provides the legal framework (SWOT baseline).' },
      { id: 'dmd', x: 640, y: 330, label: 'Demand for Islamic\nFinance Products', w: 190, role: 'neutral', desc: 'Investor and MSME demand for purpose-built Islamic products.' },
    ],
    edges: [
      { from: 'gap', to: 'fix', pol: '+', loops: ['B1', 'R1'], curve: 80, note: 'Capital needs push actors to conventional finance.' },
      { from: 'fix', to: 'gap', pol: '-', loops: ['B1'], curve: 80, note: 'Stopgap finance meets short-term needs, masking the gap.' },
      { from: 'gap', to: 'isl', pol: '+', delay: true, loops: ['B2'], curve: -80, note: 'The gap also creates pressure to build Islamic finance institutions — slowly (delay).' },
      { from: 'isl', to: 'gap', pol: '-', loops: ['B2', 'R1'], curve: -80, note: 'Institutions and products close the gap for good.' },
      { from: 'fix', to: 'dep', pol: '+', loops: ['R1'], curve: 20, note: 'Repeated stopgaps create dependence.' },
      { from: 'dep', to: 'isl', pol: '-', loops: ['R1'], curve: 30, note: 'Dependence erodes urgency and capacity to build the fundamental solution.' },
      { from: 'isl', to: 'dmd', pol: '+', loops: ['R2'], curve: 80, note: 'Available, credible products build demand.' },
      { from: 'dmd', to: 'isl', pol: '+', delay: true, loops: ['R2'], curve: 80, note: 'Weak demand discourages capacity investment — a stagnation cycle when run in reverse.' },
    ],
    loops: [
      { id: 'B1', kind: 'B', name: 'Stopgap relief', cx: 260, cy: 150, desc: 'Conventional finance balances short-term demand.' },
      { id: 'B2', kind: 'B', name: 'Fundamental solution', cx: 260, cy: 315, desc: 'Islamic finance institutions close the gap, after a delay.' },
      { id: 'R1', kind: 'R', name: 'Dependence side effect', cx: 420, cy: 235, desc: 'Reliance on stopgaps weakens the fundamental solution.' },
      { id: 'R2', kind: 'R', name: 'Demand–capacity', cx: 515, cy: 365, desc: 'Products and demand grow — or stagnate — together.' },
    ],
    swotIds: ['bird-q8-w1-financial-penetration', 'bird-q8-s1-islamic-finance-framework', 'bird-q8-o1-islamic-ecosystem', 'bird-q9-t6-fragmented-mandates'],
    leverageResponse:
      'Build the fundamental solution: Islamic finance institutions, products, literacy, MSME readiness, Shariah governance and investable pipelines. Use blended finance to build market capacity, not permanent subsidy (Chapter 2, Cluster 5).',
    meadows: [
      { level: 4, area: 'Self-Organization', action: 'Empower LGUs and cooperatives to generate own revenue and Islamic finance vehicles (waqf, takaful).' },
      { level: 5, area: 'Rules', action: 'Make stopgap programmes time-bound and conditional on Islamic-product capacity milestones.' },
      { level: 2, area: 'Mindset / Paradigm', action: 'Measure institutional strengthening, not just volume of capital disbursed.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'fix', label: 'Stopgap reliance', role: 'fix', sq: [55, 78], gain: -45, mid: 4 },
        { key: 'gap', label: 'Unmet Shariah-compliant capital', role: 'symptom', sq: [70, 66], bump: [-10, 2, 1.2], gain: -40, mid: 5 },
        { key: 'isl', label: 'Islamic finance capacity', role: 'fundamental', sq: [20, 22], gain: 55, mid: 4.5, k: 0.9 },
      ],
      phases: [
        'Phase 1: stopgaps relieve the gap briefly; institution-building starts slowly.',
        'Phase 2: under the status quo the gap returns as dependence grows; with Islamic finance capacity, stopgaps are phased down.',
        'Phase 3: the fundamental solution carries demand; the status quo stays locked in dependence.',
      ],
    },
    caveat:
      'Weakest endorsement of any archetype (mean 2.50; 27.9% rate it accurate or better). The dependency framing may need reworking before publication.',
  },

  // ── Section 9 · Operating Systems ───────────────────────────────────────────
  {
    id: 'mg',
    code: 'OS · CLD',
    name: 'Moral Governance De-Risks Capital',
    tagline: 'Transparency → less friction → FDI → capacity',
    kind: 'CLD',
    surveySection: 'Section 9 · Operating Systems',
    cluster: 'Operating systems: Moral Governance',
    clp: 'LP3',
    imageUrl: `${IMG}/BEIE-images/How%20moral%20Governance%20De-Risks%20Capital.png`,
    summary:
      'Transparent systems such as BIFOSS lower bureaucratic friction, which raises investor confidence and FDI. More FDI boosts regional revenue, enabling stronger governance capacity — a self-reinforcing system of growth and stability.',
    nodes: [
      { id: 'tr', x: 390, y: 66, label: 'Transparent Systems\n(BIFOSS)', w: 190, role: 'lever', desc: 'One-stop facilitation, open procurement and predictable approvals.', evidence: 'Respondents named transparency the most important aspect of moral governance (42 mentions vs 18 Islamic ethics, 7 accountability, 6 efficiency).' },
      { id: 'fr', x: 640, y: 175, label: 'Bureaucratic\nFriction', role: 'symptom', desc: 'Delays, discretion and transaction costs faced by investors.' },
      { id: 'cf', x: 580, y: 385, label: 'Investor\nConfidence', role: 'neutral', desc: 'Perceived safety and predictability of investing in BARMM.' },
      { id: 'fdi', x: 200, y: 385, label: 'Foreign Direct\nInvestment', role: 'outcome', desc: 'Foreign and domestic capital inflows.' },
      { id: 'rv', x: 130, y: 175, label: 'Regional Revenue\n& Capacity', w: 180, role: 'neutral', desc: 'Revenue that funds governance capacity.' },
    ],
    edges: [
      { from: 'tr', to: 'fr', pol: '-', loops: ['R1'], curve: 28, note: 'Transparent systems lower bureaucratic friction.' },
      { from: 'fr', to: 'cf', pol: '-', loops: ['R1'], curve: 28, note: 'Less friction raises investor confidence.' },
      { from: 'cf', to: 'fdi', pol: '+', loops: ['R1'], curve: 28, note: 'Confidence brings more FDI.' },
      { from: 'fdi', to: 'rv', pol: '+', delay: true, loops: ['R1'], curve: 28, note: 'FDI boosts regional revenue over time (delay).' },
      { from: 'rv', to: 'tr', pol: '+', loops: ['R1'], curve: 28, note: 'Revenue enables stronger governance and more transparent systems.' },
    ],
    loops: [
      { id: 'R1', kind: 'R', name: 'De-risking loop', cx: 390, cy: 240, desc: 'Two negative links make a reinforcing loop: less friction, more capital, more capacity.' },
    ],
    swotIds: ['bird-q6-o2-digital-leapfrog', 'bird-q9-t3-security-incidents', 'bird-q9-w1-fragmented-policy'],
    leverageResponse:
      'Change the rules and information flows: tie incentives to performance, publish delivery data and protect institutional reforms from in-year budget cuts (Chapter 2, operating systems).',
    meadows: [
      { level: 6, area: 'Information Flows', action: 'Publish real-time facilitation times and procurement data.' },
      { level: 5, area: 'Rules', action: 'Merit-based processes and transparent procurement.' },
      { level: 2, area: 'Mindset / Paradigm', action: 'Shift from “incentives first” to “governance first” (Chapter 2, A.5).' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'fr', label: 'Bureaucratic friction', role: 'symptom', sq: [70, 62], gain: -45, mid: 3.5 },
        { key: 'tr', label: 'Governance capacity', role: 'fundamental', sq: [35, 40], gain: 45, mid: 4 },
        { key: 'cf', label: 'Investor confidence', role: 'outcome', sq: [40, 45], gain: 40, mid: 4 },
      ],
      phases: [
        'Phase 1: BIFOSS and procurement disclosure cut friction first.',
        'Phase 2: confidence and FDI follow; revenue returns to governance after a delay.',
        'Phase 3: the reinforcing loop sustains itself; without reform, friction stays high and confidence flat.',
      ],
    },
  },
  {
    id: 'ftf',
    code: 'OS · Archetype',
    name: 'Fixes that Fail',
    tagline: 'Short-term incentives defer institutional reform',
    kind: 'Archetype',
    surveySection: 'Section 9 · Operating Systems',
    cluster: 'Operating systems (dominant archetype)',
    clp: 'LP1',
    validationField: 'q9_arch_fixes_fail',
    ch2Accuracy: '96%',
    imageUrl: `${IMG}/validation-survey-images/Fixes%20that%20Fail%20Archetype.png`,
    summary:
      'Ad hoc tax incentives, fragmented subsidies and short-term security operations create the illusion of progress: approvals rise briefly, but institutional weaknesses persist. Each quick fix postpones systemic reform, trapping the region in recurring crisis management.',
    nodes: [
      { id: 'prob', x: 130, y: 230, label: 'Investor\nAttraction Gap', role: 'symptom', desc: 'Shortfall between the investment BARMM needs and what it attracts and retains.' },
      { id: 'fix', x: 390, y: 70, label: 'Ad Hoc Incentives\n& Subsidies', w: 190, role: 'fix', desc: 'Tax holidays, fragmented subsidies and one-off operations.' },
      { id: 'defer', x: 640, y: 230, label: 'Deferred\nInstitutional Reform', w: 180, role: 'symptom', desc: 'Reforms postponed because the fix appears to work.' },
      { id: 'weak', x: 390, y: 390, label: 'Institutional\nWeakness', role: 'symptom', desc: 'Slow procurement, slow certification, poor inter-agency coordination.', evidence: 'Procurement delays of 12–18 months; halal certification 45–60 days vs Malaysia’s 15 (survey instrument, Section 9).' },
      { id: 'perf', x: 640, y: 405, label: 'Performance-Linked\nIncentives', w: 186, role: 'lever', desc: 'Incentives tied to capacity milestones and published delivery data.' },
    ],
    edges: [
      { from: 'prob', to: 'fix', pol: '+', loops: ['B1', 'R2'], curve: 80, note: 'A visible gap triggers quick incentives.' },
      { from: 'fix', to: 'prob', pol: '-', loops: ['B1'], curve: 80, note: 'Incentives temporarily boost attraction — approvals rise briefly.' },
      { from: 'fix', to: 'defer', pol: '+', delay: true, loops: ['R2'], curve: 24, note: 'Each quick fix postpones systemic reform (delayed side effect).' },
      { from: 'defer', to: 'weak', pol: '+', loops: ['R2'], curve: 24, note: 'Deferred reform lets inefficiencies compound.' },
      { from: 'weak', to: 'prob', pol: '+', loops: ['R2'], curve: 24, note: 'Longer approval times and declining trust widen the original gap.' },
      { from: 'perf', to: 'defer', pol: '-', loops: [], curve: 0, note: 'Tying incentives to capacity milestones stops fixes from deferring reform (exogenous lever).' },
    ],
    loops: [
      { id: 'B1', kind: 'B', name: 'Short-term relief', cx: 260, cy: 150, desc: 'Incentives stabilise the system momentarily.' },
      { id: 'R2', kind: 'R', name: 'Weakness compounds', cx: 400, cy: 235, desc: 'Institutional weakness persists and compounds over time.' },
    ],
    swotIds: ['bird-q9-w2-underspending', 'bird-q9-w1-fragmented-policy', 'bird-q9-t6-fragmented-mandates', 'bird-q5-w1-halal-cert'],
    leverageResponse:
      'Change the rules and information flows: tie incentives to performance, publish delivery data and protect institutional reforms from in-year budget cuts (Chapter 2, operating systems).',
    meadows: [
      { level: 5, area: 'Rules', action: 'Pair fiscal incentives with mandatory capacity milestones.' },
      { level: 6, area: 'Information Flows', action: 'Publish real-time feedback on approvals, retention and delivery.' },
      { level: 8, area: 'Negative Feedback', action: 'Strengthen retention monitoring so failing fixes are caught early.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'fix', label: 'Incentive-driven approvals', role: 'fix', sq: [40, 38], bump: [25, 2, 1.5], gain: 30, mid: 4 },
        { key: 'weak', label: 'Institutional weakness', role: 'symptom', sq: [60, 78], gain: -50, mid: 4.5 },
        { key: 'ret', label: 'Investment retention', role: 'outcome', sq: [45, 35], gain: 40, mid: 5 },
      ],
      phases: [
        'Phase 1: incentive-driven approvals spike — the fix appears to work.',
        'Phase 2: under the status quo, approvals fade as institutional weakness compounds; performance-linked incentives keep reform moving.',
        'Phase 3: retention, not approvals, separates the two pathways.',
      ],
    },
  },
  {
    id: 'esc',
    code: 'OS · Archetype',
    name: 'Escalation',
    tagline: 'Clans, provinces and agencies in competitive spirals',
    kind: 'Archetype',
    surveySection: 'Section 9 · Operating Systems',
    cluster: 'Operating systems: Peace & Security',
    clp: 'LP3',
    validationField: 'q9_arch_escalation',
    imageUrl: `${IMG}/images-swot-systems-maps/Escalation.png`,
    summary:
      'When one group (clan, province or agency) perceives a threat, it mobilises; others read that as a threat and counter-mobilise. Rido, competition for block grants, agencies chasing the same donors and competition from established halal hubs divert resources from development.',
    nodes: [
      { id: 'actA', x: 140, y: 100, label: 'Mobilisation by\nGroup A', role: 'symptom', desc: 'Political consolidation, competing bids, rido or fragmented planning by one actor.' },
      { id: 'gainA', x: 140, y: 360, label: 'Position of\nGroup A', role: 'neutral', desc: 'Resources, influence and security secured by A.' },
      { id: 'rel', x: 390, y: 230, label: 'A’s Position\nRelative to B', role: 'driver', desc: 'Perceived balance between the groups.' },
      { id: 'actB', x: 640, y: 100, label: 'Mobilisation by\nGroup B', role: 'symptom', desc: 'Counter-mobilisation in response.' },
      { id: 'gainB', x: 640, y: 360, label: 'Position of\nGroup B', role: 'neutral', desc: 'Resources, influence and security secured by B.' },
      { id: 'cmp', x: 390, y: 410, label: 'Development\nCompacts', role: 'lever', desc: 'Inter-provincial compacts, formula-based allocation, mediation.', evidence: 'Security incidents carry the highest Threat VI (3.20) among operating-system threats (Chapter 2).' },
    ],
    edges: [
      { from: 'actA', to: 'gainA', pol: '+', loops: ['B1'], curve: 24, note: 'Mobilisation improves A’s position.' },
      { from: 'gainA', to: 'rel', pol: '+', loops: ['B1'], curve: 20, note: 'A gains relative to B.' },
      { from: 'rel', to: 'actA', pol: '-', loops: ['B1'], curve: 20, note: 'Once ahead, A eases off — unless B responds.' },
      { from: 'rel', to: 'actB', pol: '+', loops: ['B2'], curve: -20, note: 'B perceives A’s gain as a threat and mobilises.' },
      { from: 'actB', to: 'gainB', pol: '+', loops: ['B2'], curve: -24, note: 'Counter-mobilisation improves B’s position.' },
      { from: 'gainB', to: 'rel', pol: '-', loops: ['B2'], curve: -20, note: 'B’s gain lowers A’s relative position — and A escalates again.' },
      { from: 'cmp', to: 'gainA', pol: '-', loops: [], curve: 0, note: 'Shared superordinate goals and transparent allocation lower the stakes of contest (exogenous lever).' },
      { from: 'cmp', to: 'gainB', pol: '-', loops: [], curve: 0, note: 'Same for B: positive-sum rules replace zero-sum contest.' },
    ],
    loops: [
      { id: 'B1', kind: 'B', name: 'A responds', cx: 230, cy: 230, desc: 'A acts to restore its relative position.' },
      { id: 'B2', kind: 'B', name: 'B responds', cx: 550, cy: 230, desc: 'B acts to restore its relative position.' },
    ],
    swotIds: ['bird-q9-t3-security-incidents', 'bird-q7-t1-halal-competition', 'bird-q9-t6-fragmented-mandates', 'bird-q9-s2-peace-dividend'],
    leverageResponse:
      'Positive-sum governance compacts and transparent, formula-based allocation. The two balancing loops together form a reinforcing figure-eight: neither side can de-escalate alone without appearing weak.',
    meadows: [
      { level: 2, area: 'Mindset / Paradigm', action: 'Shift from zero-sum to positive-sum through shared goals (halal hub, BIMP-EAGA).' },
      { level: 5, area: 'Rules', action: 'Formula-based allocation of block grants and infrastructure sequencing.' },
      { level: 8, area: 'Negative Feedback', action: 'Conflict de-escalation mechanisms and security–investment dashboards.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'cont', label: 'Contestation intensity', role: 'symptom', sq: [45, 80, 1.2], gain: -50, mid: 3.5 },
        { key: 'div', label: 'Resources diverted to contest', role: 'fix', sq: [30, 60], gain: -35, mid: 4 },
        { key: 'comp', label: 'Collective competitiveness', role: 'outcome', sq: [50, 35], gain: 35, mid: 4.5 },
      ],
      phases: [
        'Phase 1: compacts and formula-based allocation are negotiated while contestation is still rising.',
        'Phase 2: transparent rules lower the stakes, and resources return to productive use.',
        'Phase 3: collective competitiveness in BIMP-EAGA improves; under the status quo, both sides end up worse off.',
      ],
    },
  },
  {
    id: 'bigman',
    code: 'OS · Archetype',
    name: 'The Big Man',
    tagline: 'Dominance, patronage, exclusion and depletion',
    kind: 'Archetype',
    surveySection: 'Section 9 · Operating Systems',
    cluster: 'Operating systems: Moral Governance',
    clp: 'LP3',
    validationField: 'q9_arch_big_man',
    imageUrl: `${IMG}/images-swot-systems-maps/The%20Big%20Man%20Archetype.png`,
    summary:
      'Concentrated political power around dominant clan leaders creates three reinforcing loops: patronage erodes institutional integrity (R1), exclusion breeds resentment and rido that justify dominance (R2), and patronage hiring drains resources from productive investment (R3).',
    nodes: [
      { id: 'dom', x: 420, y: 240, label: 'Big Man’s\nDominance', role: 'driver', desc: 'Concentration of political power in dominant clan leaders.' },
      { id: 'pat', x: 150, y: 90, label: 'Patronage &\nFavouritism', role: 'symptom', desc: 'Loyalty outweighs merit; resources flow through clan alliances.' },
      { id: 'integ', x: 640, y: 90, label: 'Institutional\nIntegrity', role: 'neutral', desc: 'Merit-based, rules-bound institutions.' },
      { id: 'excl', x: 640, y: 385, label: 'Exclusion, Resentment\n& Rido', w: 196, role: 'symptom', desc: 'Marginalised rival clans and non-aligned groups; rido and radicalism.' },
      { id: 'drain', x: 130, y: 255, label: 'Unqualified Hires\n& Budget Drain', w: 180, role: 'symptom', desc: 'Patronage-based hiring inflates bureaucracy and drains budgets.' },
      { id: 'prod', x: 250, y: 405, label: 'Productive\nInvestment', role: 'outcome', desc: 'Investment in development rather than networks.' },
      { id: 'tp', x: 395, y: 40, label: 'Transparency &\nMerit Rules', role: 'lever', desc: 'Merit-based civil service, transparent procurement, published budget execution.', evidence: 'Respondents named transparency the critical moral-governance lever by a margin larger than the other three options combined (42 of 73).' },
    ],
    edges: [
      { from: 'dom', to: 'pat', pol: '+', loops: ['R1', 'R3'], curve: 20, note: 'Power concentration fosters a patron–client mindset.' },
      { from: 'pat', to: 'integ', pol: '-', loops: ['R1'], curve: 60, note: 'Funds diverted to personal networks erode institutional integrity.' },
      { from: 'integ', to: 'dom', pol: '-', loops: ['R1'], curve: 20, note: 'Weaker institutions leave fewer checks, strengthening the Big Man’s hold.' },
      { from: 'dom', to: 'excl', pol: '+', loops: ['R2'], curve: 80, note: 'Patronage politics marginalise rival clans and non-aligned groups.' },
      { from: 'excl', to: 'dom', pol: '+', loops: ['R2'], curve: 80, note: 'Conflict justifies continued dominance “for clan survival”.' },
      { from: 'pat', to: 'drain', pol: '+', loops: ['R3'], curve: 20, note: 'Patronage hiring fills posts with unqualified staff and drains budgets.' },
      { from: 'drain', to: 'prod', pol: '-', loops: ['R3'], curve: 20, note: 'Productive investment declines.' },
      { from: 'prod', to: 'dom', pol: '-', loops: ['R3'], curve: 20, note: 'Development failure deepens dependence on the patron — a low-growth equilibrium.' },
      { from: 'tp', to: 'pat', pol: '-', loops: [], curve: 0, note: 'Transparent procurement and merit hiring cut the patronage link (exogenous lever).' },
    ],
    loops: [
      { id: 'R1', kind: 'R', name: 'Patronage–governance', cx: 420, cy: 155, desc: 'Patronage erodes governance, strengthening the hold.' },
      { id: 'R2', kind: 'R', name: 'Exclusion–conflict', cx: 530, cy: 312, desc: 'Exclusion breeds conflict that justifies dominance.' },
      { id: 'R3', kind: 'R', name: 'Resource depletion', cx: 275, cy: 240, desc: 'Patronage drains development resources.' },
    ],
    swotIds: ['bird-q9-t3-security-incidents', 'bird-q9-w2-underspending', 'bird-q9-t4-political-transition'],
    leverageResponse:
      'Shift from “power over” to “power with”: merit-based civil service, transparent procurement, barangay-level participatory governance and civil-society oversight.',
    meadows: [
      { level: 1, area: 'Transcend Paradigms', action: 'Redefine governance from “power over” to “power with”; clan-based to issue-based.' },
      { level: 5, area: 'Rules', action: 'Merit-based civil service, anti-patronage enforcement, transparent procurement.' },
      { level: 6, area: 'Information Flows', action: 'Publish real-time budget execution; citizen feedback mechanisms.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'pat', label: 'Patronage intensity', role: 'symptom', sq: [60, 75], gain: -40, mid: 5, k: 0.8 },
        { key: 'integ', label: 'Institutional integrity', role: 'fundamental', sq: [35, 28], gain: 45, mid: 5, k: 0.8 },
        { key: 'prod', label: 'Productive investment', role: 'outcome', sq: [35, 30], gain: 40, mid: 5.5, k: 0.9 },
      ],
      phases: [
        'Phase 1: paradigm and rule changes move slowly — patronage barely shifts.',
        'Phase 2: merit hiring and transparent procurement begin to restore institutional integrity.',
        'Phase 3: productive investment rises as the three loops weaken; the status quo locks in low growth.',
      ],
    },
  },

  // ── Section 11 · Metrics ────────────────────────────────────────────────────
  {
    id: 'dg',
    code: 'Metrics',
    name: 'Drifting Goals',
    tagline: 'Targets eroded instead of gaps closed',
    kind: 'Archetype',
    surveySection: 'Section 11 · Metrics',
    cluster: 'MEL / Balanced Scorecard',
    clp: 'All LPs (MEL targets)',
    validationField: 'q11_arch_drifting_goals',
    imageUrl: `${IMG}/images-swot-systems-maps/Drifting%20Goals.png`,
    summary:
      'Ambitious targets — electrification, literacy, halal certification — erode when agencies normalise “realistic” baselines rather than fixing constraints. Persistent gaps create pressure to lower targets (B1); corrective actions try to restore performance (B2) but rarely close structural gaps.',
    nodes: [
      { id: 'goal', x: 140, y: 90, label: 'Development\nTargets', role: 'driver', desc: 'Electrification, literacy, halal certification and other 2035 targets.' },
      { id: 'gap', x: 390, y: 230, label: 'Performance\nGap', role: 'symptom', desc: 'Difference between target and actual performance.' },
      { id: 'press', x: 140, y: 370, label: 'Pressure to\nLower Targets', role: 'symptom', desc: 'Institutional stress that pushes targets downward.' },
      { id: 'corr', x: 640, y: 90, label: 'Corrective\nAction', role: 'fix', desc: 'Training programmes, subsidies, ad hoc reforms.' },
      { id: 'act', x: 640, y: 370, label: 'Actual\nPerformance', role: 'outcome', desc: 'Measured results.' },
      { id: 'anch', x: 390, y: 420, label: 'Anchored KPIs\n(BSC & MEL)', role: 'lever', desc: 'Fixed 2035 targets, published dashboards, annual review against the original baseline.' },
    ],
    edges: [
      { from: 'goal', to: 'gap', pol: '+', loops: ['B1'], curve: 22, note: 'Higher targets reveal a larger gap.' },
      { from: 'gap', to: 'press', pol: '+', loops: ['B1'], curve: 22, note: 'Persistent gaps build pressure to redefine targets downward.' },
      { from: 'press', to: 'goal', pol: '-', loops: ['B1'], curve: 30, note: 'Lowering targets eases stress but undermines accountability.' },
      { from: 'gap', to: 'corr', pol: '+', loops: ['B2'], curve: 22, note: 'The gap also triggers corrective action.' },
      { from: 'corr', to: 'act', pol: '+', delay: true, loops: ['B2'], curve: 30, note: 'Corrective action improves performance — after a delay.' },
      { from: 'act', to: 'gap', pol: '-', loops: ['B2'], curve: 22, note: 'Better performance closes the gap.' },
      { from: 'anch', to: 'press', pol: '-', loops: [], curve: 0, note: 'Fixed, published targets block goal erosion (exogenous lever).' },
    ],
    loops: [
      { id: 'B1', kind: 'B', name: 'Goal erosion', cx: 230, cy: 230, desc: 'Lowered standards close the gap on paper.' },
      { id: 'B2', kind: 'B', name: 'Corrective action', cx: 560, cy: 230, desc: 'Real performance closes the gap, slowly.' },
    ],
    swotIds: ['bird-q9-t2-drifting-goals', 'bird-q9-w2-underspending', 'bird-q6-w3-literacy'],
    leverageResponse:
      'Hold firm to original targets and invest in capacity-building rather than redefining success downward. The BSC and MEL dashboard should report against fixed 2035 targets.',
    meadows: [
      { level: 3, area: 'Goals', action: 'Hold non-negotiable 2035 targets.' },
      { level: 5, area: 'Rules', action: 'Require any target revision to go through a documented, public review.' },
      { level: 6, area: 'Information Flows', action: 'Dashboard visibility to prevent normalised underperformance.' },
    ],
    bot: {
      yTitle: 'Normalised index (0–100)',
      series: [
        { key: 'goal', label: 'Working target level', role: 'driver', sq: [100, 70], gain: 28, mid: 2.5 },
        { key: 'act', label: 'Actual performance', role: 'outcome', sq: [35, 45, 0.7], gain: 40, mid: 5 },
        { key: 'press', label: 'Pressure to lower targets', role: 'symptom', sq: [40, 70], gain: -45, mid: 3 },
      ],
      phases: [
        'Phase 1: anchored KPIs stop the working target from sliding.',
        'Phase 2: corrective action, after its delay, lifts actual performance toward the target.',
        'Phase 3: under the status quo, the target meets performance halfway — the gap closes on paper only.',
      ],
    },
  },
];

// ─── Iceberg Model (Chapter 2, A.5 and Table 2-10) ───────────────────────────
export const ICEBERG_LEVELS = [
  {
    level: 1,
    name: 'Events',
    question: 'What is happening?',
    desc: 'Visible outcomes that trigger immediate responses: approvals rising to ₱5.1 billion in January–April 2026; capital that arrives with incentive announcements and leaves when incentive periods end; budget execution below 80 percent. Reacting only to events treats symptoms.',
    indicators: [{ indicator: 'Investment approvals (quarterly)', target: '₱15B a year by 2035', reveals: 'Short-term momentum' }],
    archetypes: ['ftf', 'r1'],
  },
  {
    level: 2,
    name: 'Patterns',
    question: 'What keeps recurring?',
    desc: 'Investment surges followed by slowdowns; persistent gaps between policy announcement and implementation; recurring delays in procurement, certification and aftercare. Isolated interventions produce temporary gains without changing the trajectory.',
    indicators: [{ indicator: 'Investment retention rate', target: '85%+', reveals: 'Whether capital stays after incentive periods end' }],
    archetypes: ['gui', 'dg'],
  },
  {
    level: 3,
    name: 'Structures',
    question: 'What produces the patterns?',
    desc: 'Incentives decoupled from institutional capacity; programme delivery fragmented across BMOAs; no real-time system linking governance performance to investment outcomes; weak feedback from investor experience to policy.',
    indicators: [
      { indicator: 'Budget execution rate', target: '>90%', reveals: 'Administrative capacity and fiscal discipline' },
      { indicator: 'Procurement disclosure', target: '100% public disclosure', reveals: 'Accountability in practice' },
      { indicator: 'Inter-agency coordination score', target: '8/10', reveals: 'Whether silos are being dismantled' },
    ],
    archetypes: ['stb', 'ltg', 'sts', 'toc'],
  },
  {
    level: 4,
    name: 'Mental models',
    question: 'What beliefs hold the system in place?',
    desc: 'The belief that fiscal incentives alone attract quality investment; that governance reform can follow production rather than precede it; that sectors work independently; and measuring success by approvals rather than retention, impact and inclusion. Shifting from “incentives first” to “governance first” changes the whole strategy.',
    indicators: [
      { indicator: 'Investor aftercare satisfaction', target: '8.0/10', reveals: 'Whether facilitation matches promotion' },
      { indicator: 'Community reconciliation coverage', target: '80%+', reveals: 'Whether peacebuilding is built into economic planning' },
    ],
    archetypes: ['bigman', 'esc', 'mg', 'r2'],
  },
] as const;
