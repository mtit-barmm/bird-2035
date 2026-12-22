import type { AllocationMap, MfsInputs, MfsPresetId } from "./types";

export const MODEL_VERSION = "BIRD-MFS-0.1.0-un calibrated";

/**
 * All numeric scenario defaults below are illustrative model settings.
 * They are NOT approved BIRD budget allocations, annual targets, actuals,
 * or calibrated elasticity coefficients.
 */
export const DEFAULT_INPUTS: MfsInputs = {
  scenarioName: "Balanced policy experiment",
  facilitatorNote: "",
  startYear: 2026,
  endYear: 2027,
  publicInvestmentEnvelopeB: 10,
  openingQualifiedPipelineB: 12,
  initialInvestorConfidence: 50,
  jobsPerCommissionedB: 750,
  allocations: {
    Foundations: 18,
    Transformers: 22,
    Enablers: 25,
    Connectors: 12,
    Financiers: 13,
    "Operating systems": 10,
  },
  levers: {
    pipelineDevelopment: 55,
    investorPromotion: 55,
    governanceEfficiency: 60,
    infrastructureReadiness: 55,
    financeAccess: 50,
    workforceSkills: 50,
    climateResilience: 55,
    projectDeliveryCapacity: 55,
    shockSeverity: 0,
  },
};

export const MODEL_ASSUMPTIONS = {
  quarters: 8,
  approvalToImplementationDelayQuarters: 2,
  implementationToCommissioningDelayQuarters: 2,
  pipelineYieldMultiplier: 2.2,
  minimumApprovalRatePerQuarter: 0.04,
  maximumApprovalRatePerQuarter: 0.2,
  minimumRealisationRatePerQuarter: 0.03,
  maximumRealisationRatePerQuarter: 0.13,
  commissioningFloor: 0.55,
  shockDampeningByResilience: 0.65,
  shockScale: 140,
} as const;

const clone = (value: MfsInputs): MfsInputs => ({
  ...value,
  allocations: { ...value.allocations },
  levers: { ...value.levers },
});

export function getPresetInputs(preset: MfsPresetId): MfsInputs {
  const next = clone(DEFAULT_INPUTS);

  switch (preset) {
    case "accelerated":
      next.scenarioName = "Accelerated delivery and market access";
      next.publicInvestmentEnvelopeB = 12;
      next.allocations = {
        Foundations: 17,
        Transformers: 25,
        Enablers: 25,
        Connectors: 14,
        Financiers: 11,
        "Operating systems": 8,
      };
      next.levers = {
        pipelineDevelopment: 78,
        investorPromotion: 75,
        governanceEfficiency: 78,
        infrastructureReadiness: 68,
        financeAccess: 70,
        workforceSkills: 65,
        climateResilience: 58,
        projectDeliveryCapacity: 74,
        shockSeverity: 0,
      };
      break;

    case "deliveryConstraint":
      next.scenarioName = "Implementation bottleneck";
      next.publicInvestmentEnvelopeB = 10;
      next.levers = {
        pipelineDevelopment: 65,
        investorPromotion: 60,
        governanceEfficiency: 45,
        infrastructureReadiness: 38,
        financeAccess: 42,
        workforceSkills: 45,
        climateResilience: 45,
        projectDeliveryCapacity: 35,
        shockSeverity: 5,
      };
      break;

    case "climateShock":
      next.scenarioName = "Climate and logistics disruption";
      next.levers = {
        ...next.levers,
        infrastructureReadiness: 45,
        climateResilience: 35,
        projectDeliveryCapacity: 48,
        shockSeverity: 45,
      };
      break;

    case "reference":
    default:
      next.scenarioName = "Reference policy settings";
      break;
  }

  return next;
}

export function normalizeAllocations(input: AllocationMap): AllocationMap {
  const entries = Object.entries(input) as [keyof AllocationMap, number][];
  const safe = entries.map(([key, value]) => [key, Math.max(0, Number(value) || 0)] as const);
  const total = safe.reduce((sum, [, value]) => sum + value, 0);

  if (total <= 0) {
    return { ...DEFAULT_INPUTS.allocations };
  }

  return safe.reduce((output, [key, value]) => {
    output[key] = (value / total) * 100;
    return output;
  }, {} as AllocationMap);
}
