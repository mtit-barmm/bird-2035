import type {
  AllocationMap,
  MfsEffortLevel,
  MfsInputs,
  MfsPathway,
  MfsPathwayId,
  MfsPolicyLever,
  MfsPresetId,
} from "./types";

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

/**
 * Lever setting for each level of effort. Every pathway spends the same total
 * effort as the reference case (435 points over the eight policy levers) and
 * the same envelope, opening pipeline, confidence and jobs factor. Differences
 * between pathways therefore come only from where effort and capital go.
 */
export const PATHWAY_EFFORT: Record<MfsEffortLevel, number> = {
  lead: 75,
  supporting: 60,
  maintained: 45,
  deferred: 30,
};

/** Shock severity used when the four pathways are stress-tested side by side. */
export const PATHWAY_STRESS_SHOCK = 45;

/**
 * The four pathways of Chapter 3 (Section A.5, Tables 7 and 12). Emphasis
 * follows the report; the numbers are illustrative model settings, not
 * approved allocations or agency performance scores.
 */
export const MFS_PATHWAYS: readonly MfsPathway[] = [
  {
    id: "heds",
    code: "HEDS",
    name: "Halal Economy Dominance Strategy",
    thesis:
      "Build certified, processed and exported halal products, anchored on the Bangsamoro Halal Park, Polloc Freeport and provincial agro-industrial corridors.",
    tows: "SO-1, WO-3, ST-1",
    bindingConstraint: "Market access and certification",
    watchFor:
      "Processing and export capacity can outrun power, logistics and skills, so growth stalls at the Enablers ceiling.",
    settingsBasis:
      "Capital leads with Transformers, then Connectors for export markets. Pipeline development and investor promotion lead; certification rules, finance and delivery support them. Infrastructure and resilience are deferred.",
    allocations: {
      Foundations: 15,
      Transformers: 35,
      Enablers: 10,
      Connectors: 20,
      Financiers: 10,
      "Operating systems": 10,
    },
    effort: {
      pipelineDevelopment: "lead",
      investorPromotion: "lead",
      governanceEfficiency: "supporting",
      infrastructureReadiness: "deferred",
      financeAccess: "supporting",
      workforceSkills: "maintained",
      climateResilience: "deferred",
      projectDeliveryCapacity: "supporting",
    },
  },
  {
    id: "gems",
    code: "GEMS",
    name: "Green Economy Monetization Strategy",
    thesis:
      "Turn forests, watersheds, marine ecosystems and renewable resources into revenue through renewable energy, payment for ecosystem services, eco-tourism and eligible carbon instruments.",
    tows: "SO-2, ST-2, WT-3",
    bindingConstraint: "Unpriced natural capital",
    watchFor:
      "Revenue depends on legal instruments, measurement systems and buyers that are not yet in place.",
    settingsBasis:
      "Capital leads with Foundations, which hold energy, forestry and fisheries, then Financiers. Climate resilience and finance access lead; renewable infrastructure, project preparation and tenure governance support them. Promotion and delivery are deferred because buyers and institutions are still forming.",
    allocations: {
      Foundations: 35,
      Transformers: 10,
      Enablers: 15,
      Connectors: 10,
      Financiers: 20,
      "Operating systems": 10,
    },
    effort: {
      pipelineDevelopment: "supporting",
      investorPromotion: "deferred",
      governanceEfficiency: "supporting",
      infrastructureReadiness: "supporting",
      financeAccess: "lead",
      workforceSkills: "maintained",
      climateResilience: "lead",
      projectDeliveryCapacity: "deferred",
    },
  },
  {
    id: "ifes",
    code: "IFES",
    name: "Infrastructure-First Enabling Strategy",
    thesis:
      "Remove the binding infrastructure, energy and human-capital constraints first, then scale production.",
    tows: "WO-1, WO-2, WT-2",
    bindingConstraint: "Infrastructure and human capital",
    watchFor:
      "Capacity is built ahead of conversion, so value accumulates upstream and political support can erode before returns appear.",
    settingsBasis:
      "Capital leads with Enablers, then Foundations and the operating systems. Infrastructure and workforce lead; governance, delivery assurance and climate-proofing support them. Project preparation and investor promotion are deferred until capacity is in place.",
    allocations: {
      Foundations: 20,
      Transformers: 10,
      Enablers: 35,
      Connectors: 10,
      Financiers: 10,
      "Operating systems": 15,
    },
    effort: {
      pipelineDevelopment: "deferred",
      investorPromotion: "deferred",
      governanceEfficiency: "supporting",
      infrastructureReadiness: "lead",
      financeAccess: "maintained",
      workforceSkills: "lead",
      climateResilience: "supporting",
      projectDeliveryCapacity: "supporting",
    },
  },
  {
    id: "ieds",
    code: "IEDS",
    name: "Integrated Ecosystem Development Strategy",
    thesis:
      "Synchronise the strongest elements of the other three by dependency: Enablers and Foundations first, Transformers as prerequisites are verified, Connectors and Financiers as flows grow.",
    tows: "All fourteen, in three phases",
    bindingConstraint: "The weakest link in the chain, wherever it lies",
    watchFor:
      "Coordination overload: too many fronts for the available capacity unless one orchestration function and readiness gates are in place.",
    settingsBasis:
      "The simulated years fall in Phase 1 (2026–2028), so capital leads with Enablers, Foundations and the operating systems. No lever leads and none is deferred: five are supporting, while promotion, finance and resilience are maintained until later phases.",
    allocations: {
      Foundations: 20,
      Transformers: 15,
      Enablers: 25,
      Connectors: 10,
      Financiers: 10,
      "Operating systems": 20,
    },
    effort: {
      pipelineDevelopment: "supporting",
      investorPromotion: "maintained",
      governanceEfficiency: "supporting",
      infrastructureReadiness: "supporting",
      financeAccess: "maintained",
      workforceSkills: "supporting",
      climateResilience: "maintained",
      projectDeliveryCapacity: "supporting",
    },
  },
];

const PATHWAY_BY_ID = Object.fromEntries(
  MFS_PATHWAYS.map((pathway) => [pathway.id, pathway]),
) as Record<MfsPathwayId, MfsPathway>;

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

    case "heds":
    case "gems":
    case "ifes":
    case "ieds": {
      const pathway = PATHWAY_BY_ID[preset];
      next.scenarioName = `${pathway.code}: ${pathway.name}`;
      next.allocations = { ...pathway.allocations };
      for (const lever of Object.keys(pathway.effort) as MfsPolicyLever[]) {
        next.levers[lever] = PATHWAY_EFFORT[pathway.effort[lever]];
      }
      break;
    }

    case "reference":
    default:
      next.scenarioName = "Reference policy settings";
      break;
  }

  return next;
}

/** The pathway whose settings are currently loaded unchanged, if any. */
export function findMatchingPathway(inputs: MfsInputs): MfsPathway | undefined {
  return MFS_PATHWAYS.find((pathway) => {
    const preset = getPresetInputs(pathway.id);
    return (
      inputs.publicInvestmentEnvelopeB === preset.publicInvestmentEnvelopeB &&
      inputs.openingQualifiedPipelineB === preset.openingQualifiedPipelineB &&
      inputs.initialInvestorConfidence === preset.initialInvestorConfidence &&
      inputs.jobsPerCommissionedB === preset.jobsPerCommissionedB &&
      (Object.keys(preset.allocations) as (keyof AllocationMap)[]).every(
        (key) => inputs.allocations[key] === preset.allocations[key],
      ) &&
      (Object.keys(preset.levers) as (keyof MfsInputs["levers"])[]).every(
        (key) => inputs.levers[key] === preset.levers[key],
      )
    );
  });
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
