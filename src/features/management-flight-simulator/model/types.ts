export const BEIE_CLUSTERS = [
  "Foundations",
  "Transformers",
  "Enablers",
  "Connectors",
  "Financiers",
  "Operating systems",
] as const;

export type BeieCluster = (typeof BEIE_CLUSTERS)[number];
export type AllocationMap = Record<BeieCluster, number>;

export interface MfsLevers {
  pipelineDevelopment: number;
  investorPromotion: number;
  governanceEfficiency: number;
  infrastructureReadiness: number;
  financeAccess: number;
  workforceSkills: number;
  climateResilience: number;
  projectDeliveryCapacity: number;
  shockSeverity: number;
}

export interface MfsInputs {
  scenarioName: string;
  facilitatorNote: string;
  startYear: 2026;
  endYear: 2027;
  publicInvestmentEnvelopeB: number;
  openingQualifiedPipelineB: number;
  initialInvestorConfidence: number;
  jobsPerCommissionedB: number;
  allocations: AllocationMap;
  levers: MfsLevers;
}

export interface BirdKpiMetadata {
  kpiId: string;
  indicator: string;
  indicatorType: string;
  inventoryStatus: string;
  beieCluster: string;
  strategicPillar: string;
  bscCode: string;
  bscPerspective: string;
  bscObjective: string;
  resultsLevel: string;
  primaryLeveragePoint: string;
  secondaryLeveragePoints: string | null;
  dashboardViews: string;
  unit: string;
  direction: string;
  baselineValue: number | null;
  baselineReferencePeriod: string | null;
  baselineEvidenceClass: string;
  baselineStatus: string;
  target2035Value: number | null;
  target2035Status: string;
  targetApprovalStatus: string;
  /** Display text, e.g. "Below ₱10B (2024)". */
  baselineText: string | null;
  target2035Text: string | null;
  /** Draft planning value by year, 2025–2035; not actuals or approved targets. */
  planningValues: Record<string, number> | null;
}

export interface MfsQuarterResult {
  quarter: number;
  period: string;
  publicSpendB: number;
  newQualifiedPipelineB: number;
  pipelineStockB: number;
  approvalsThisQuarterB: number;
  cumulativeApprovalsB: number;
  approvalsAwaitingImplementationB: number;
  realisedThisQuarterB: number;
  cumulativeRealisedB: number;
  commissionedThisQuarterB: number;
  cumulativeCommissionedB: number;
  modelledJobsSupported: number;
  exportReadinessIndex: number;
  investorConfidenceIndex: number;
  implementationHealthIndex: number;
  investmentRealisationRate: number;
  approvalsToPublicEnvelopeRatio: number;
  economicMomentumIndex: number;
  effectiveShockSeverity: number;
}

export interface MfsSimulationResult {
  modelVersion: string;
  scenarioName: string;
  horizon: string;
  assumptionsNotice: string;
  normalizedAllocations: AllocationMap;
  quarters: MfsQuarterResult[];
  totals: {
    cumulativeApprovalsB: number;
    cumulativeRealisedB: number;
    cumulativeCommissionedB: number;
    modelledJobsSupported: number;
    finalPipelineStockB: number;
    finalApprovalsAwaitingImplementationB: number;
    finalExportReadinessIndex: number;
    finalInvestorConfidenceIndex: number;
    finalImplementationHealthIndex: number;
    finalInvestmentRealisationRate: number;
    approvalsToPublicEnvelopeRatio: number;
    finalEconomicMomentumIndex: number;
  };
  modelNotes: string[];
}

export type MfsPresetId =
  | "reference"
  | "accelerated"
  | "deliveryConstraint"
  | "climateShock";

export interface MfsScenarioRepository {
  save: (
    inputs: MfsInputs,
    result: MfsSimulationResult,
  ) => Promise<{ id: string }>;
}
