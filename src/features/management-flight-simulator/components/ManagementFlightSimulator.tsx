import React, { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BIRD_KPI_REGISTRY } from "../model/kpiRegistry";
import {
  DEFAULT_INPUTS,
  findMatchingPathway,
  getPresetInputs,
  MFS_PATHWAYS,
  normalizeAllocations,
  PATHWAY_EFFORT,
  PATHWAY_STRESS_SHOCK,
} from "../model/defaults";
import { comparePathways, simulateBIRD } from "../model/simulate";
import type {
  AllocationMap,
  BeieCluster,
  BirdKpiMetadata,
  MfsEffortLevel,
  MfsInputs,
  MfsPathwayResult,
  MfsPolicyLever,
  MfsPresetId,
  MfsScenarioRepository,
} from "../model/types";

type Props = {
  repository?: MfsScenarioRepository;
  className?: string;
};

const CLUSTERS: BeieCluster[] = [
  "Foundations",
  "Transformers",
  "Enablers",
  "Connectors",
  "Financiers",
  "Operating systems",
];

const LEVER_LABELS: Array<{
  key: keyof MfsInputs["levers"];
  label: string;
  hint: string;
}> = [
  {
    key: "pipelineDevelopment",
    label: "Pipeline development capability",
    hint: "Project preparation, feasibility work, investor-ready proposals and transaction support.",
  },
  {
    key: "investorPromotion",
    label: "Investor promotion and aftercare",
    hint: "Investor outreach, facilitation, aftercare and conversion of qualified leads.",
  },
  {
    key: "governanceEfficiency",
    label: "Governance and regulatory efficiency",
    hint: "Licensing, coordination, transparency, decision turnaround and institutional confidence.",
  },
  {
    key: "infrastructureReadiness",
    label: "Infrastructure, energy and connectivity readiness",
    hint: "Reliability of power, logistics, broadband and productive infrastructure.",
  },
  {
    key: "financeAccess",
    label: "Access to finance",
    hint: "Conventional and Shariah-compliant capital access for investable projects and enterprises.",
  },
  {
    key: "workforceSkills",
    label: "Workforce and enterprise capability",
    hint: "Skills supply, certification capacity, enterprise readiness and absorptive capability.",
  },
  {
    key: "climateResilience",
    label: "Climate and disaster resilience",
    hint: "Ability to absorb, adapt to and recover from climate, hazard and logistics disruption.",
  },
  {
    key: "projectDeliveryCapacity",
    label: "Project implementation capacity",
    hint: "Readiness to procure, execute, supervise and commission approved projects.",
  },
  {
    key: "shockSeverity",
    label: "External shock severity",
    hint: "Stress-test exposure to climate, conflict, energy, logistics or market disruption.",
  },
];

const COMPARE_OPTIONS: Array<{ value: MfsPresetId; label: string }> = [
  { value: "reference", label: "Reference policy settings" },
  { value: "accelerated", label: "Accelerated reforms" },
  { value: "deliveryConstraint", label: "Implementation bottleneck" },
  { value: "climateShock", label: "Climate and logistics shock" },
];

const POLICY_LEVERS = LEVER_LABELS.filter(
  (lever): lever is (typeof LEVER_LABELS)[number] & { key: MfsPolicyLever } =>
    lever.key !== "shockSeverity",
);

const EFFORT_LABELS: Record<MfsEffortLevel, string> = {
  lead: "Lead",
  supporting: "Supporting",
  maintained: "Maintained",
  deferred: "Deferred",
};

const PATHWAY_RESULTS = comparePathways();

const moneyB = (value: number) =>
  `₱${Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}B`;

const number = (value: number) =>
  Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 0 });

const PATHWAY_MEASURES: Array<{
  label: string;
  value: (row: MfsPathwayResult) => number;
  format: (value: number) => string;
}> = [
  { label: "Approvals", value: (row) => row.totals.cumulativeApprovalsB, format: moneyB },
  { label: "Realised capital", value: (row) => row.totals.cumulativeRealisedB, format: moneyB },
  { label: "Commissioned capital", value: (row) => row.totals.cumulativeCommissionedB, format: moneyB },
  { label: "Modelled jobs supported", value: (row) => row.totals.modelledJobsSupported, format: number },
  { label: "Investor confidence index", value: (row) => row.totals.finalInvestorConfidenceIndex, format: (value) => value.toFixed(1) },
  { label: "Implementation health index", value: (row) => row.totals.finalImplementationHealthIndex, format: (value) => value.toFixed(1) },
  {
    label: `Realised capital under a shock of ${PATHWAY_STRESS_SHOCK}`,
    value: (row) => row.stressRealisedChangePct,
    format: (value) => `${value.toFixed(1)}%`,
  },
];

function RangeControl({
  label,
  value,
  hint,
  onChange,
  min = 0,
  max = 100,
  warning = false,
}: {
  label: string;
  value: number;
  hint: string;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  warning?: boolean;
}) {
  return (
    <label className="block rounded-xl border border-slate-200 bg-white p-3">
      <span className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-slate-800">{label}</span>
        <span
          className={`min-w-12 rounded-md px-2 py-1 text-right text-sm font-bold tabular-nums ${
            warning ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"
          }`}
        >
          {value}
          {warning ? "" : "/100"}
        </span>
      </span>
      <input
        className="mt-3 w-full accent-emerald-800"
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="mt-1 block text-xs leading-relaxed text-slate-500">{hint}</span>
    </label>
  );
}

function MetricCard({
  label,
  value,
  subtitle,
}: {
  label: string;
  value: string;
  subtitle: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950">{value}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">{subtitle}</p>
    </div>
  );
}

export default function ManagementFlightSimulator({
  repository,
  className = "",
}: Props) {
  const [inputs, setInputs] = useState<MfsInputs>(() => ({
    ...DEFAULT_INPUTS,
    allocations: { ...DEFAULT_INPUTS.allocations },
    levers: { ...DEFAULT_INPUTS.levers },
  }));
  const [comparePreset, setComparePreset] = useState<MfsPresetId>("deliveryConstraint");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [showMethod, setShowMethod] = useState(false);
  const result = useMemo(() => simulateBIRD(inputs), [inputs]);
  const comparatorInputs = useMemo(
    () => getPresetInputs(comparePreset),
    [comparePreset],
  );
  const comparator = useMemo(
    () => simulateBIRD(comparatorInputs),
    [comparatorInputs],
  );

  const activePathway = useMemo(() => findMatchingPathway(inputs), [inputs]);

  const allocationTotal = CLUSTERS.reduce(
    (sum, cluster) => sum + (Number(inputs.allocations[cluster]) || 0),
    0,
  );
  const normalizedAllocations = normalizeAllocations(inputs.allocations);
  const comparisonData = result.quarters.map((quarter, index) => ({
    period: quarter.period,
    currentApprovals: quarter.cumulativeApprovalsB,
    referenceApprovals: comparator.quarters[index]?.cumulativeApprovalsB ?? 0,
    currentRealised: quarter.cumulativeRealisedB,
    referenceRealised: comparator.quarters[index]?.cumulativeRealisedB ?? 0,
    pipeline: quarter.pipelineStockB,
  }));

  const setLever = (key: keyof MfsInputs["levers"], value: number) => {
    setInputs((current) => ({
      ...current,
      levers: { ...current.levers, [key]: value },
    }));
  };

  const setAllocation = (key: BeieCluster, value: number) => {
    setInputs((current) => ({
      ...current,
      allocations: { ...current.allocations, [key]: Math.max(0, value) },
    }));
  };

  const applyPreset = (preset: MfsPresetId) => {
    // Keep the workshop note when switching settings; only Reset clears it.
    setInputs((current) => ({
      ...getPresetInputs(preset),
      facilitatorNote: preset === "reference" ? "" : current.facilitatorNote,
    }));
    setSaveMessage("");
  };

  const saveScenario = async () => {
    if (!repository) {
      setSaveMessage(
        "Persistence is not connected yet. Pass a Supabase-backed MfsScenarioRepository to enable saving.",
      );
      return;
    }
    setSaving(true);
    setSaveMessage("");
    try {
      const saved = await repository.save(inputs, result);
      setSaveMessage(`Scenario saved. Reference: ${saved.id}`);
    } catch (error) {
      setSaveMessage(
        error instanceof Error ? error.message : "The scenario could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const planValue = (kpi: BirdKpiMetadata, year: string) =>
    kpi.planningValues?.[year]?.toLocaleString("en-US", { maximumFractionDigits: 1 }) ?? "—";
  const evidenceKpis = BIRD_KPI_REGISTRY.filter(
    (kpi) => kpi.baselineValue !== null || kpi.target2035Value !== null,
  );

  return (
    <main
      className={`min-h-screen bg-slate-50 text-slate-900 ${className}`}
      aria-label="BIRD Management Flight Simulator"
    >
      <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300">
                BIRD 2026–2035 · Decision laboratory
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                Management Flight Simulator
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-emerald-50/90 sm:text-base">
                Test investment policy choices across the Bangsamoro Economic and
                Investment Ecosystem. See how pipeline, approvals, implementation,
                commissioning and market readiness respond over eight quarters.
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
              <p className="text-xs uppercase tracking-wider text-emerald-100/80">
                Simulation horizon
              </p>
              <p className="mt-1 text-2xl font-bold">Q1 2026 – Q4 2027</p>
              <p className="mt-1 text-xs text-emerald-100/80">
                Eight quarterly time steps · Model {result.modelVersion}
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <span className="rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs font-semibold text-amber-100">
              Scenario model · Not an official forecast
            </span>
            <span className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs text-white/90">
              Six BEIE groupings
            </span>
            <span className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs text-white/90">
              Five provisional leverage points
            </span>
            <a
              href="/management-flight-simulator"
              className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs text-white underline underline-offset-2 hover:bg-white/15"
            >
              Open the public web version
            </a>
          </div>
        </header>

        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4" role="note">
          <div className="flex gap-3">
            <span className="mt-0.5 text-lg" aria-hidden="true">⚠</span>
            <div>
              <h2 className="text-sm font-bold text-amber-950">
                Evidence and model-use warning
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-amber-900">
                The master registry contains 58 indicators; {evidenceKpis.length} have a
                baseline, a proposed 2035 target and draft yearly planning values.
                No verified 2026–2027 actuals are supplied. The default ₱10B
                envelope, ₱12B opening pipeline and all model coefficients below
                are editable illustrative assumptions, not approved BIRD allocations,
                commitments or observed results.
              </p>
            </div>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Simulated investment approvals"
            value={moneyB(result.totals.cumulativeApprovalsB)}
            subtitle="Cumulative model output · BIRD-002 proxy, not reported actuals"
          />
          <MetricCard
            label="Simulated realised capital"
            value={moneyB(result.totals.cumulativeRealisedB)}
            subtitle="Cumulative model output · BIRD-045 proxy, not verified reporting"
          />
          <MetricCard
            label="Modelled jobs supported"
            value={number(result.totals.modelledJobsSupported)}
            subtitle="Scenario estimate only · not BIRD-052 verified jobs"
          />
          <MetricCard
            label="Export readiness index"
            value={`${result.totals.finalExportReadinessIndex.toFixed(1)}/100`}
            subtitle="Synthetic readiness index · not BIRD-003 export value"
          />
        </section>

        <section
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          aria-labelledby="mfs-pathways-title"
        >
          <h2 id="mfs-pathways-title" className="text-lg font-bold">Choose a strategic pathway</h2>
          <p className="mt-1 max-w-4xl text-sm text-slate-500">
            Load one of the four options from Chapter 3, then adjust it below. All four use the same
            envelope and the same total policy effort, so only the emphasis differs.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {MFS_PATHWAYS.map((pathway) => {
              const active = activePathway?.id === pathway.id;
              return (
                <button
                  key={pathway.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyPreset(pathway.id)}
                  className={`flex flex-col rounded-xl border p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 ${
                    active
                      ? "border-emerald-800 bg-emerald-50 ring-1 ring-emerald-800"
                      : "border-slate-200 hover:border-emerald-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-lg font-bold text-emerald-900">{pathway.code}</span>
                    <span className={`text-xs font-semibold ${active ? "text-emerald-900" : "text-slate-500"}`}>
                      {active ? "Loaded" : "Load"}
                    </span>
                  </span>
                  <span className="mt-1 text-sm font-semibold text-slate-900">{pathway.name}</span>
                  <span className="mt-2 text-xs leading-relaxed text-slate-600">{pathway.thesis}</span>
                </button>
              );
            })}
          </div>
          {activePathway && (
            <dl className="mt-4 grid gap-4 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 lg:grid-cols-3">
              <div>
                <dt className="font-bold text-slate-900">Constraint it treats as binding</dt>
                <dd className="mt-1">
                  {activePathway.bindingConstraint}. TOWS strategies: {activePathway.tows}.
                </dd>
              </div>
              <div>
                <dt className="font-bold text-slate-900">What to watch for</dt>
                <dd className="mt-1">{activePathway.watchFor}</dd>
              </div>
              <div>
                <dt className="font-bold text-slate-900">How it is set here</dt>
                <dd className="mt-1">{activePathway.settingsBasis}</dd>
              </div>
            </dl>
          )}
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(360px,0.85fr)]">
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold">Scenario controls</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Change the decision environment and compare the resulting trajectory.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => applyPreset("reference")}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset("accelerated")}
                    className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                  >
                    Load accelerated
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset("climateShock")}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    Load shock test
                  </button>
                </div>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-3">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Scenario name
                  </span>
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none bg-white text-slate-900 placeholder:text-slate-500 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                    value={inputs.scenarioName}
                    onChange={(event) =>
                      setInputs((current) => ({
                        ...current,
                        scenarioName: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Two-year public investment-enabling programme envelope
                  </span>
                  <div className="mt-1 flex items-center rounded-lg border border-slate-300 px-3 focus-within:ring-2 focus-within:ring-emerald-100">
                    <span className="mr-2 text-sm text-slate-500">₱B</span>
                    <input
                      type="number"
                      min="0"
                      max="500"
                      step="0.25"
                      className="w-full py-2 text-sm outline-none bg-white text-slate-900 placeholder:text-slate-500"
                      value={inputs.publicInvestmentEnvelopeB}
                      onChange={(event) =>
                        setInputs((current) => ({
                          ...current,
                          publicInvestmentEnvelopeB: Math.max(0, Number(event.target.value)),
                        }))
                      }
                    />
                  </div>
                  <span className="mt-1 block text-xs text-slate-500">
                    Illustrative scenario input; replace with an approved envelope.
                  </span>
                </label>
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Opening qualified pipeline
                  </span>
                  <div className="mt-1 flex items-center rounded-lg border border-slate-300 px-3">
                    <span className="mr-2 text-sm text-slate-500">₱B</span>
                    <input
                      type="number"
                      min="0"
                      max="1000"
                      step="0.25"
                      className="w-full py-2 text-sm outline-none bg-white text-slate-900 placeholder:text-slate-500"
                      value={inputs.openingQualifiedPipelineB}
                      onChange={(event) =>
                        setInputs((current) => ({
                          ...current,
                          openingQualifiedPipelineB: Math.max(0, Number(event.target.value)),
                        }))
                      }
                    />
                  </div>
                  <span className="mt-1 block text-xs text-slate-500">
                    Not the 2024 approved-investment observation.
                  </span>
                </label>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="block rounded-xl border border-slate-200 p-3">
                  <span className="text-sm font-semibold text-slate-800">
                    Initial investor confidence index
                  </span>
                  <div className="mt-2 flex items-center gap-3">
                    <input
                      type="range"
                      min="10"
                      max="95"
                      value={inputs.initialInvestorConfidence}
                      onChange={(event) =>
                        setInputs((current) => ({
                          ...current,
                          initialInvestorConfidence: Number(event.target.value),
                        }))
                      }
                      className="w-full accent-emerald-800"
                    />
                    <strong className="w-12 text-right tabular-nums">
                      {inputs.initialInvestorConfidence}
                    </strong>
                  </div>
                </label>
                <label className="block rounded-xl border border-slate-200 p-3">
                  <span className="text-sm font-semibold text-slate-800">
                    Jobs per commissioned ₱B
                  </span>
                  <div className="mt-2 flex items-center gap-3">
                    <input
                      type="number"
                      min="0"
                      max="100000"
                      step="25"
                      value={inputs.jobsPerCommissionedB}
                      onChange={(event) =>
                        setInputs((current) => ({
                          ...current,
                          jobsPerCommissionedB: Math.max(0, Number(event.target.value)),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 placeholder:text-slate-500"
                    />
                    <span className="whitespace-nowrap text-xs text-slate-500">jobs/₱B</span>
                  </div>
                  <span className="mt-1 block text-xs text-slate-500">
                    Illustrative sensitivity factor; calibrate by sector and job quality.
                  </span>
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <h2 className="text-lg font-bold">BEIE capital allocation</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Set relative emphasis for the six registry groupings.
                  </p>
                </div>
                <div className="text-sm">
                  <span className="text-slate-500">Entered total: </span>
                  <strong className={Math.abs(allocationTotal - 100) < 0.01 ? "text-emerald-700" : "text-amber-700"}>
                    {allocationTotal.toFixed(1)}%
                  </strong>
                  <span className="ml-2 text-xs text-slate-500">
                    Normalised to 100% for calculation
                  </span>
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {CLUSTERS.map((cluster) => (
                  <label key={cluster} className="rounded-xl border border-slate-200 p-3">
                    <span className="flex justify-between gap-2 text-sm font-semibold">
                      <span>{cluster}</span>
                      <span className="tabular-nums text-emerald-800">
                        {inputs.allocations[cluster]}%
                      </span>
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={inputs.allocations[cluster]}
                      onChange={(event) => setAllocation(cluster, Number(event.target.value))}
                      className="mt-2 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm bg-white text-slate-900 placeholder:text-slate-500"
                    />
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-700"
                        style={{ width: `${normalizedAllocations[cluster]}%` }}
                      />
                    </div>
                    <span className="mt-1 block text-xs text-slate-500">
                      Modelled share: {normalizedAllocations[cluster].toFixed(1)}%
                    </span>
                  </label>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <h2 className="text-lg font-bold">Policy and implementation levers</h2>
                <p className="mt-1 text-sm text-slate-500">
                  These controls represent intervention strength or system conditions, not agency performance scores.
                </p>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {LEVER_LABELS.map((lever) => (
                  <RangeControl
                    key={lever.key}
                    label={lever.label}
                    value={inputs.levers[lever.key]}
                    hint={lever.hint}
                    onChange={(value) => setLever(lever.key, value)}
                    warning={lever.key === "shockSeverity"}
                    max={lever.key === "shockSeverity" ? 80 : 100}
                  />
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold">System state at Q4 2027</h2>
              <p className="mt-1 text-sm text-slate-500">
                End-of-horizon outputs from the current scenario.
              </p>
              <div className="mt-4 space-y-4">
                {[
                  ["Qualified pipeline remaining", moneyB(result.totals.finalPipelineStockB)],
                  ["Approved capital awaiting implementation", moneyB(result.totals.finalApprovalsAwaitingImplementationB)],
                  ["Investment realisation rate", `${result.totals.finalInvestmentRealisationRate.toFixed(1)}%`],
                  ["Approvals-to-public-envelope ratio", `${result.totals.approvalsToPublicEnvelopeRatio.toFixed(2)}x`],
                  ["Investor confidence index", `${result.totals.finalInvestorConfidenceIndex.toFixed(1)}/100`],
                  ["Implementation health index", `${result.totals.finalImplementationHealthIndex.toFixed(1)}/100`],
                  ["Economic momentum index", `${result.totals.finalEconomicMomentumIndex.toFixed(1)}/100`],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                    <span className="text-sm text-slate-600">{label}</span>
                    <strong className="text-right text-sm tabular-nums text-slate-950">{value}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold">Scenario comparison</h2>
              <p className="mt-1 text-sm text-slate-500">
                Compare the active settings with a standardised alternative.
              </p>
              <select
                value={comparePreset}
                onChange={(event) => setComparePreset(event.target.value as MfsPresetId)}
                aria-label="Comparison scenario"
                className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <optgroup label="Strategic pathways">
                  {MFS_PATHWAYS.map((pathway) => (
                    <option key={pathway.id} value={pathway.id}>
                      {pathway.code}: {pathway.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Test conditions">
                  {COMPARE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              </select>
              <div className="mt-4 space-y-3">
                {[
                  {
                    label: "Approvals",
                    current: result.totals.cumulativeApprovalsB,
                    compare: comparator.totals.cumulativeApprovalsB,
                  },
                  {
                    label: "Realised capital",
                    current: result.totals.cumulativeRealisedB,
                    compare: comparator.totals.cumulativeRealisedB,
                  },
                  {
                    label: "Commissioned capital",
                    current: result.totals.cumulativeCommissionedB,
                    compare: comparator.totals.cumulativeCommissionedB,
                  },
                ].map((item) => {
                  const delta = item.current - item.compare;
                  return (
                    <div key={item.label} className="rounded-xl bg-slate-50 p-3">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-slate-700">{item.label}</span>
                        <strong className={delta >= 0 ? "text-emerald-700" : "text-rose-700"}>
                          {delta >= 0 ? "+" : ""}{moneyB(delta)}
                        </strong>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Active {moneyB(item.current)} · comparator {moneyB(item.compare)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <h2 className="text-base font-bold text-emerald-950">Save this experiment</h2>
              <p className="mt-1 text-sm leading-relaxed text-emerald-900">
                Store the scenario inputs and complete eight-quarter output for later review.
                Saving becomes available when the app passes a Supabase-backed repository.
              </p>
              <button
                type="button"
                onClick={saveScenario}
                disabled={!repository || saving}
                className="mt-4 w-full rounded-lg bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-950 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving scenario…" : repository ? "Save scenario" : "Save not connected"}
              </button>
              {saveMessage && (
                <p className="mt-3 break-words text-xs text-emerald-950" role="status">
                  {saveMessage}
                </p>
              )}
            </section>
          </aside>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold">Four pathways side by side</h2>
          <p className="mt-1 max-w-4xl text-sm text-slate-500">
            Results at Q4 2027 with each pathway at its preset values; your changes above do not affect
            this table. The highest value in each row is in bold.
          </p>
          <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Pathway results table">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th scope="col" className="px-3 py-2 font-semibold">Result</th>
                  {PATHWAY_RESULTS.map(({ pathway }) => (
                    <th key={pathway.id} scope="col" className="px-3 py-2 text-right font-semibold">
                      <abbr title={pathway.name} className="no-underline">{pathway.code}</abbr>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PATHWAY_MEASURES.map((measure) => {
                  const best = Math.max(...PATHWAY_RESULTS.map(measure.value));
                  return (
                    <tr key={measure.label} className="border-b border-slate-100">
                      <th scope="row" className="px-3 py-2 font-normal text-slate-700">{measure.label}</th>
                      {PATHWAY_RESULTS.map((row) => {
                        const value = measure.value(row);
                        return (
                          <td
                            key={row.pathway.id}
                            className={`px-3 py-2 text-right tabular-nums ${
                              value === best ? "font-bold text-emerald-800" : "text-slate-700"
                            }`}
                          >
                            {measure.format(value)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 max-w-4xl text-sm leading-relaxed text-slate-600">
            This is a two-year view and does not replace the ten-year ranking in Chapter 3, where IEDS
            has the highest overall score across seven criteria. The model adds up cluster contributions; it does not
            multiply cluster readiness along the chain, which is the main argument for IEDS.
          </p>
          <details className="mt-3 rounded-xl border border-slate-200 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800">
              Preset settings for each pathway
            </summary>
            <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Pathway settings table">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                    <th scope="col" className="px-3 py-2 font-semibold">Setting</th>
                    {MFS_PATHWAYS.map((pathway) => (
                      <th key={pathway.id} scope="col" className="px-3 py-2 font-semibold">{pathway.code}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CLUSTERS.map((cluster) => (
                    <tr key={cluster} className="border-b border-slate-100">
                      <th scope="row" className="px-3 py-2 font-normal text-slate-700">Capital: {cluster}</th>
                      {MFS_PATHWAYS.map((pathway) => (
                        <td key={pathway.id} className="px-3 py-2 tabular-nums">{pathway.allocations[cluster]}%</td>
                      ))}
                    </tr>
                  ))}
                  {POLICY_LEVERS.map((lever) => (
                    <tr key={lever.key} className="border-b border-slate-100">
                      <th scope="row" className="px-3 py-2 font-normal text-slate-700">{lever.label}</th>
                      {MFS_PATHWAYS.map((pathway) => {
                        const effort = pathway.effort[lever.key];
                        return (
                          <td key={pathway.id} className="px-3 py-2 tabular-nums">
                            {PATHWAY_EFFORT[effort]} · {EFFORT_LABELS[effort]}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              The emphasis follows Chapter 3 (Section A.5, Tables 7 and 12). The percentages and lever
              values are illustrative and should be reviewed with BOI-MTIT.
            </p>
          </details>
        </section>

        <section className="grid gap-6 xl:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Investment pipeline and conversion</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Cumulative approvals and realised capital against the current scenario.
                </p>
              </div>
              <span className="text-xs text-slate-500">₱B · modelled</span>
            </div>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={comparisonData} margin={{ top: 8, right: 12, bottom: 4, left: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => moneyB(Number(value))} />
                  <Legend />
                  <Line type="monotone" dataKey="currentApprovals" name="Active · approvals" stroke="#047857" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="referenceApprovals" name="Comparator · approvals" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 4" dot={false} />
                  <Line type="monotone" dataKey="currentRealised" name="Active · realised" stroke="#d97706" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="referenceRealised" name="Comparator · realised" stroke="#cbd5e1" strokeWidth={2} strokeDasharray="5 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <h2 className="text-lg font-bold">Pipeline stock by quarter</h2>
              <p className="mt-1 text-sm text-slate-500">
                New qualified pipeline added, less the approvals flowing out of the stock.
              </p>
            </div>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={result.quarters} margin={{ top: 8, right: 12, bottom: 4, left: 2 }}>
                  <defs>
                    <linearGradient id="mfsPipelineFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#047857" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#047857" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => moneyB(Number(value))} />
                  <Area type="monotone" dataKey="pipelineStockB" name="Qualified pipeline" stroke="#047857" fill="url(#mfsPipelineFill)" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-bold">Confidence, delivery and momentum signals</h2>
            <p className="mt-1 text-sm text-slate-500">
              Synthetic indices that expose the feedback path; they are not official BIRD KPI scores.
            </p>
          </div>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={result.quarters} margin={{ top: 8, right: 12, bottom: 4, left: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => `${Number(value).toFixed(1)}/100`} />
                <Legend />
                <Line type="monotone" dataKey="investorConfidenceIndex" name="Investor confidence" stroke="#047857" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="implementationHealthIndex" name="Implementation health" stroke="#d97706" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="economicMomentumIndex" name="Economic momentum" stroke="#2563eb" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-lg font-bold">Eight-quarter simulation ledger</h2>
              <p className="mt-1 text-sm text-slate-500">
                Audit the sequence of stock changes, conversion flows and delays.
              </p>
            </div>
            <p className="text-xs text-slate-500">Currency values in ₱ billions unless stated otherwise</p>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-[1050px] w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  {["Quarter", "Pipeline additions", "Pipeline stock", "Approvals", "Cumulative approvals", "Realised", "Cumulative realised", "Commissioned", "Jobs supported", "Export readiness"].map((heading) => (
                    <th key={heading} className="px-3 py-3 font-semibold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.quarters.map((quarter) => (
                  <tr key={quarter.quarter} className="border-b border-slate-100 last:border-0">
                    <td className="px-3 py-3 font-semibold text-slate-800">{quarter.period}</td>
                    <td className="px-3 py-3 tabular-nums">{quarter.newQualifiedPipelineB.toFixed(2)}</td>
                    <td className="px-3 py-3 tabular-nums">{quarter.pipelineStockB.toFixed(2)}</td>
                    <td className="px-3 py-3 tabular-nums">{quarter.approvalsThisQuarterB.toFixed(2)}</td>
                    <td className="px-3 py-3 tabular-nums">{quarter.cumulativeApprovalsB.toFixed(2)}</td>
                    <td className="px-3 py-3 tabular-nums">{quarter.realisedThisQuarterB.toFixed(2)}</td>
                    <td className="px-3 py-3 tabular-nums">{quarter.cumulativeRealisedB.toFixed(2)}</td>
                    <td className="px-3 py-3 tabular-nums">{quarter.commissionedThisQuarterB.toFixed(2)}</td>
                    <td className="px-3 py-3 tabular-nums">{number(quarter.modelledJobsSupported)}</td>
                    <td className="px-3 py-3 tabular-nums">{quarter.exportReadinessIndex.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-bold">Facilitated flight session and debrief</h2>
            <p className="mt-1 text-sm text-slate-500">
              Use each run as a structured policy-learning exercise—not as a forecast approval.
            </p>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            {[
              ["1 · Brief", "Agree the decision question, time horizon, decision rights and constraints before changing the controls."],
              ["2 · First flight", "Run the reference case, then test one material policy change and note how the stocks and flows respond."],
              ["3 · Debrief", "Identify the binding bottleneck, the delay that mattered and any unintended consequence or feedback loop."],
              ["4 · Iterate", "Compare a second policy, then translate the learning into a measurable trigger, guardrail and accountable owner."],
            ].map(([title, description]) => (
              <div key={title} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-sm font-bold text-slate-800">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>
              </div>
            ))}
          </div>
          <label className="mt-4 block">
            <span className="text-sm font-semibold text-slate-800">
              Policy hypothesis, decision rule or debrief note
            </span>
            <textarea
              rows={3}
              value={inputs.facilitatorNote}
              onChange={(event) =>
                setInputs((current) => ({
                  ...current,
                  facilitatorNote: event.target.value,
                }))
              }
              placeholder="Example: If approvals awaiting implementation grow faster than realised capital for two consecutive quarters, prioritise project preparation and delivery capacity before expanding promotion."
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed outline-none bg-white text-slate-900 placeholder:text-slate-500 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
            />
            <span className="mt-1 block text-xs text-slate-500">
              Saved with the scenario as a workshop note. It does not trigger automated policy action.
            </span>
          </label>
        </section>

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">BIRD KPI registry evidence carried into the simulator</h2>
            <p className="mt-1 text-sm text-slate-500">
              Baselines, 2035 targets and draft planning values from the Master KPI Registry, for the simulated years. They are context for the discussion; the model does not use them as inputs.
            </p>
            <div className="mt-4 space-y-3">
              <div
                className="max-h-[560px] overflow-auto rounded-xl border border-slate-200"
                tabIndex={0}
                role="region"
                aria-label="KPI registry evidence table"
              >
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="sticky top-0 bg-slate-100 text-xs text-slate-700">
                    <tr>
                      <th scope="col" className="px-3 py-2">Indicator</th>
                      <th scope="col" className="px-3 py-2">Baseline</th>
                      <th scope="col" className="px-3 py-2 text-right">2026 plan</th>
                      <th scope="col" className="px-3 py-2 text-right">2027 plan</th>
                      <th scope="col" className="px-3 py-2 text-right">2035 target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evidenceKpis.map((kpi) => (
                      <tr key={kpi.kpiId} className="border-t border-slate-200 align-top text-slate-700">
                        <td className="px-3 py-2">
                          <span className="block font-semibold text-slate-800">{kpi.indicator}</span>
                          <span className="text-xs text-slate-500">{kpi.kpiId} · {kpi.bscObjective}</span>
                        </td>
                        <td className="px-3 py-2">{kpi.baselineText}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{planValue(kpi, "2026")}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{planValue(kpi, "2027")}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{kpi.target2035Text}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-bold text-slate-700">Additional investment reference observation</p>
                <p className="mt-1 text-sm text-slate-700">
                  The evidence register records ₱4.1022B in approved investments for 2024. The underlying PSA table and exact statistical coverage still require verification. This observation is not used as the opening pipeline or as a 2026 actual.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold">Feedback loops represented</h2>
              <div className="mt-4 space-y-4">
                <div className="border-l-4 border-emerald-600 pl-3">
                  <p className="text-sm font-bold text-slate-800">R1 · Investor confidence and investment growth</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    Governance, infrastructure and delivery experience influence confidence; confidence affects qualified pipeline formation; approvals and commissioned capacity reinforce investor interest.
                  </p>
                </div>
                <div className="border-l-4 border-amber-500 pl-3">
                  <p className="text-sm font-bold text-slate-800">B1 · Implementation capacity constraint</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    Faster approvals increase the backlog awaiting implementation. Unless project delivery, finance and infrastructure readiness improve, realised capital lags behind approvals.
                  </p>
                </div>
                <div className="border-l-4 border-rose-500 pl-3">
                  <p className="text-sm font-bold text-slate-800">B2 · External shock and resilience</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    Climate and logistics shocks slow pipeline conversion and delivery. Resilience investment dampens, but does not remove, disruption.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold">Data integrity gates before operational use</h2>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
                <li>• Validate the 2026–2027 annual planning and actual values with KPI custodians.</li>
                <li>• Restore exact baseline/source tables and reconcile geographic coverage, especially the post-Sulu series.</li>
                <li>• Validate the provisional BSC objective, strategic pillar and LP1–LP5 mappings against the approved Chapter 5 strategy map.</li>
                <li>• Treat the 174 KPI-location links as planning associations, not evidence of approved or operational projects.</li>
                <li>• Calibrate conversion rates, time delays, employment factors and sector elasticities using BOI project-level records.</li>
              </ul>
            </div>
          </section>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-4 text-left"
            onClick={() => setShowMethod((value) => !value)}
            aria-expanded={showMethod}
          >
            <span>
              <span className="block text-lg font-bold">Model logic, assumptions and limitations</span>
              <span className="mt-1 block text-sm text-slate-500">
                Open the model documentation and core equations.
              </span>
            </span>
            <span className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">
              {showMethod ? "Hide" : "Show"}
            </span>
          </button>
          {showMethod && (
            <div className="mt-5 grid gap-5 text-sm leading-relaxed text-slate-600 lg:grid-cols-2">
              <div>
                <h3 className="font-bold text-slate-800">Stocks and flows</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  <li>Qualified investment pipeline stock.</li>
                  <li>Investment approval flow into the approved-but-not-yet-implemented backlog.</li>
                  <li>Realised investment flow after an approval-to-implementation delay.</li>
                  <li>Commissioned productive capital after a further implementation delay.</li>
                  <li>Modelled jobs supported and export-readiness index as downstream proxies.</li>
                </ol>
              </div>
              <div>
                <h3 className="font-bold text-slate-800">Core modelling rules</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  <li>Pipeline additions depend on the envelope, normalised BEIE allocations, pipeline-development effort, promotion, investor confidence and system readiness.</li>
                  <li>Approval conversion depends on governance efficiency and finance access.</li>
                  <li>Realisation depends on delivery capacity, infrastructure readiness and governance, subject to delayed eligibility.</li>
                  <li>Commissioning depends on delivery and workforce capability, also subject to delay.</li>
                  <li>Shock severity is partly offset by climate resilience.</li>
                </ul>
              </div>
              <div className="lg:col-span-2">
                <h3 className="font-bold text-slate-800">Calibration status</h3>
                <p className="mt-2">
                  Version 0.1 is a transparent, deterministic policy sandbox, not a validated forecasting model. Coefficients are initial pedagogical assumptions. Before use for budget approval or public reporting, calibrate and back-test against historical BOI pipeline records, approval dates, project implementation milestones, realisation values, commissioning dates, jobs data and sector-specific output measures. Maintain separate model versions and scenario audit trails after calibration.
                </p>
              </div>
            </div>
          )}
        </section>

        <footer className="flex flex-col justify-between gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500 sm:flex-row">
          <span>BIRD Management Flight Simulator · BOI-MTIT / BARMM planning support</span>
          <span>Evidence base: BIRD-Master-KPI-Registry-Integrated.xlsx · Model {result.modelVersion}</span>
        </footer>
      </div>
    </main>
  );
}
