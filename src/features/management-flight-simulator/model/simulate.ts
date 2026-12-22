import {
  getPresetInputs,
  MFS_PATHWAYS,
  MODEL_ASSUMPTIONS,
  MODEL_VERSION,
  normalizeAllocations,
  PATHWAY_STRESS_SHOCK,
} from "./defaults";
import type {
  MfsInputs,
  MfsPathwayResult,
  MfsQuarterResult,
  MfsSimulationResult,
} from "./types";

const clamp = (value: number, min = 0, max = 100) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

const round = (value: number, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

const periodLabel = (quarterIndex: number) => {
  const year = 2026 + Math.floor(quarterIndex / 4);
  const quarter = (quarterIndex % 4) + 1;
  return `Q${quarter} ${year}`;
};

export function simulateBIRD(inputs: MfsInputs): MfsSimulationResult {
  const allocations = normalizeAllocations(inputs.allocations);
  const levers = {
    pipelineDevelopment: clamp(inputs.levers.pipelineDevelopment),
    investorPromotion: clamp(inputs.levers.investorPromotion),
    governanceEfficiency: clamp(inputs.levers.governanceEfficiency),
    infrastructureReadiness: clamp(inputs.levers.infrastructureReadiness),
    financeAccess: clamp(inputs.levers.financeAccess),
    workforceSkills: clamp(inputs.levers.workforceSkills),
    climateResilience: clamp(inputs.levers.climateResilience),
    projectDeliveryCapacity: clamp(inputs.levers.projectDeliveryCapacity),
    shockSeverity: clamp(inputs.levers.shockSeverity, 0, 80),
  };

  const envelope = Math.max(0, Number(inputs.publicInvestmentEnvelopeB) || 0);
  const openingPipeline = Math.max(0, Number(inputs.openingQualifiedPipelineB) || 0);
  const jobsPerB = Math.max(0, Number(inputs.jobsPerCommissionedB) || 0);
  const quarterlyBudget = envelope / MODEL_ASSUMPTIONS.quarters;

  let pipelineStock = openingPipeline;
  let approvalsAwaitingImplementation = 0;
  let cumulativeApprovals = 0;
  let cumulativeRealised = 0;
  let cumulativeCommissioned = 0;
  let exportReadiness = 28;
  let investorConfidence = clamp(inputs.initialInvestorConfidence, 10, 95);
  const approvalDelayQueue: number[] = [];
  const commissioningDelayQueue: number[] = [];
  const quarters: MfsQuarterResult[] = [];

  const allocationProductivity =
    (allocations.Foundations * 0.65 +
      allocations.Transformers * 1.0 +
      allocations.Enablers * 0.7 +
      allocations.Connectors * 0.6 +
      allocations.Financiers * 0.75 +
      allocations["Operating systems"] * 0.9) /
    100;

  const productionAndTradeShare =
    (allocations.Foundations + allocations.Transformers + allocations.Connectors) / 100;

  for (let i = 0; i < MODEL_ASSUMPTIONS.quarters; i += 1) {
    // Climate and logistics stress is partly, but not fully, dampened by resilience.
    const effectiveShock =
      levers.shockSeverity *
      (1 - (levers.climateResilience / 100) * MODEL_ASSUMPTIONS.shockDampeningByResilience);
    const shockFactor = clamp(
      1 - effectiveShock / MODEL_ASSUMPTIONS.shockScale,
      0.45,
      1,
    );

    const confidenceFactor = 0.7 + investorConfidence / 200;
    const pipelineDevelopmentFactor = 0.9 + (levers.pipelineDevelopment / 100) * 0.9;
    const promotionFactor = 0.75 + (levers.investorPromotion / 100) * 0.5;
    const institutionalReadinessFactor =
      0.8 +
      (levers.governanceEfficiency / 100) * 0.12 +
      (levers.infrastructureReadiness / 100) * 0.08;

    const newQualifiedPipeline =
      quarterlyBudget *
      allocationProductivity *
      pipelineDevelopmentFactor *
      promotionFactor *
      institutionalReadinessFactor *
      confidenceFactor *
      shockFactor *
      MODEL_ASSUMPTIONS.pipelineYieldMultiplier;

    const approvalRate = clamp(
      0.045 +
        levers.governanceEfficiency * 0.00065 +
        levers.financeAccess * 0.00035,
      MODEL_ASSUMPTIONS.minimumApprovalRatePerQuarter,
      MODEL_ASSUMPTIONS.maximumApprovalRatePerQuarter,
    );

    const approvalsThisQuarter = Math.min(
      pipelineStock + newQualifiedPipeline,
      (pipelineStock + newQualifiedPipeline) * approvalRate * shockFactor,
    );

    pipelineStock = Math.max(
      0,
      pipelineStock + newQualifiedPipeline - approvalsThisQuarter,
    );
    cumulativeApprovals += approvalsThisQuarter;

    // Explicit two-quarter lag from approval to implementation eligibility.
    approvalDelayQueue.push(approvalsThisQuarter);
    const implementationEligible =
      approvalDelayQueue.length > MODEL_ASSUMPTIONS.approvalToImplementationDelayQuarters
        ? approvalDelayQueue.shift() ?? 0
        : 0;
    approvalsAwaitingImplementation += implementationEligible;

    const realisationRate = clamp(
      0.025 +
        levers.projectDeliveryCapacity * 0.0005 +
        levers.infrastructureReadiness * 0.00022 +
        levers.governanceEfficiency * 0.0001,
      MODEL_ASSUMPTIONS.minimumRealisationRatePerQuarter,
      MODEL_ASSUMPTIONS.maximumRealisationRatePerQuarter,
    );

    const realisedThisQuarter = Math.min(
      approvalsAwaitingImplementation,
      approvalsAwaitingImplementation * realisationRate * shockFactor,
    );
    approvalsAwaitingImplementation = Math.max(
      0,
      approvalsAwaitingImplementation - realisedThisQuarter,
    );
    cumulativeRealised += realisedThisQuarter;

    // Explicit two-quarter lag from realised investment to commissioned capacity.
    commissioningDelayQueue.push(realisedThisQuarter);
    const commissioningEligible =
      commissioningDelayQueue.length >
      MODEL_ASSUMPTIONS.implementationToCommissioningDelayQuarters
        ? commissioningDelayQueue.shift() ?? 0
        : 0;

    const commissioningFactor = clamp(
      MODEL_ASSUMPTIONS.commissioningFloor +
        levers.projectDeliveryCapacity * 0.003 +
        levers.workforceSkills * 0.001,
      0.55,
      0.98,
    );
    const commissionedThisQuarter = commissioningEligible * commissioningFactor;
    cumulativeCommissioned += commissionedThisQuarter;

    // These are simulated jobs supported, not verified jobs created or BIRD-052 actuals.
    const jobsFactor = 0.5 + levers.workforceSkills * 0.005;
    const modelledJobsSupported = cumulativeCommissioned * jobsPerB * jobsFactor;

    exportReadiness = clamp(
      exportReadiness +
        commissionedThisQuarter * productionAndTradeShare * 1.4 +
        (levers.infrastructureReadiness - 50) * 0.004 +
        (levers.governanceEfficiency - 50) * 0.002,
      0,
      100,
    );

    const implementationHealth = clamp(
      levers.projectDeliveryCapacity * 0.3 +
        levers.governanceEfficiency * 0.25 +
        levers.infrastructureReadiness * 0.2 +
        levers.workforceSkills * 0.15 +
        levers.financeAccess * 0.1 -
        effectiveShock * 0.18,
      0,
      100,
    );

    investorConfidence = clamp(
      investorConfidence +
        (levers.governanceEfficiency - 50) * 0.025 +
        (levers.infrastructureReadiness - 50) * 0.015 +
        (levers.projectDeliveryCapacity - 50) * 0.018 +
        (levers.financeAccess - 50) * 0.012 +
        (exportReadiness - 40) * 0.003 -
        effectiveShock * 0.03,
      10,
      95,
    );

    const investmentRealisationRate =
      cumulativeApprovals > 0 ? (cumulativeRealised / cumulativeApprovals) * 100 : 0;
    const approvalsToEnvelopeRatio = envelope > 0 ? cumulativeApprovals / envelope : 0;
    const economicMomentumIndex = clamp(
      investorConfidence * 0.2 +
        implementationHealth * 0.2 +
        exportReadiness * 0.3 +
        investmentRealisationRate * 0.3,
      0,
      100,
    );

    quarters.push({
      quarter: i + 1,
      period: periodLabel(i),
      publicSpendB: round(quarterlyBudget),
      newQualifiedPipelineB: round(newQualifiedPipeline),
      pipelineStockB: round(pipelineStock),
      approvalsThisQuarterB: round(approvalsThisQuarter),
      cumulativeApprovalsB: round(cumulativeApprovals),
      approvalsAwaitingImplementationB: round(approvalsAwaitingImplementation),
      realisedThisQuarterB: round(realisedThisQuarter),
      cumulativeRealisedB: round(cumulativeRealised),
      commissionedThisQuarterB: round(commissionedThisQuarter),
      cumulativeCommissionedB: round(cumulativeCommissioned),
      modelledJobsSupported: Math.round(modelledJobsSupported),
      exportReadinessIndex: round(exportReadiness, 1),
      investorConfidenceIndex: round(investorConfidence, 1),
      implementationHealthIndex: round(implementationHealth, 1),
      investmentRealisationRate: round(investmentRealisationRate, 1),
      approvalsToPublicEnvelopeRatio: round(approvalsToEnvelopeRatio, 2),
      economicMomentumIndex: round(economicMomentumIndex, 1),
      effectiveShockSeverity: round(effectiveShock, 1),
    });
  }

  const final = quarters[quarters.length - 1];
  const totals = {
    cumulativeApprovalsB: round(cumulativeApprovals),
    cumulativeRealisedB: round(cumulativeRealised),
    cumulativeCommissionedB: round(cumulativeCommissioned),
    modelledJobsSupported: final?.modelledJobsSupported ?? 0,
    finalPipelineStockB: round(pipelineStock),
    finalApprovalsAwaitingImplementationB: round(approvalsAwaitingImplementation),
    finalExportReadinessIndex: final?.exportReadinessIndex ?? 0,
    finalInvestorConfidenceIndex: final?.investorConfidenceIndex ?? 0,
    finalImplementationHealthIndex: final?.implementationHealthIndex ?? 0,
    finalInvestmentRealisationRate: final?.investmentRealisationRate ?? 0,
    approvalsToPublicEnvelopeRatio: final?.approvalsToPublicEnvelopeRatio ?? 0,
    finalEconomicMomentumIndex: final?.economicMomentumIndex ?? 0,
  };

  return {
    modelVersion: MODEL_VERSION,
    scenarioName: inputs.scenarioName,
    horizon: "Q1 2026 – Q4 2027",
    assumptionsNotice:
      "Illustrative system-dynamics experiment. Outputs are not official forecasts, approved commitments, recorded actuals, or verified BIRD KPI results.",
    normalizedAllocations: allocations,
    quarters,
    totals,
    modelNotes: [
      "The model uses eight quarterly steps for Q1 2026–Q4 2027.",
      "A two-quarter delay is applied between investment approval and implementation eligibility.",
      "A further two-quarter delay is applied between realised investment and commissioning.",
      "Budget envelope, opening qualified pipeline, jobs-per-commissioned-capital factor, allocations, and all decision levers are scenario inputs.",
      "Pipeline yield, conversion rates, commissioning factor, starting indices, and feedback coefficients are illustrative placeholders pending calibration with BOI-MTIT evidence.",
      "Modelled jobs supported are not verified jobs created and must not be reported as BIRD-052 actuals.",
      "Export readiness and economic momentum are synthetic indices; neither is a forecast of BIRD-003 export value or BIRD-001 GRDP.",
      "Poverty, electrification, functional literacy, and other social indicators are not forecast by this first model.",
    ],
  };
}

/** Runs the four pathways at their preset values, then again under the stress shock. */
export function comparePathways(): MfsPathwayResult[] {
  return MFS_PATHWAYS.map((pathway) => {
    const inputs = getPresetInputs(pathway.id);
    const { totals } = simulateBIRD(inputs);
    const stressed = simulateBIRD({
      ...inputs,
      levers: { ...inputs.levers, shockSeverity: PATHWAY_STRESS_SHOCK },
    });
    return {
      pathway,
      totals,
      stressRealisedChangePct:
        totals.cumulativeRealisedB > 0
          ? round((stressed.totals.cumulativeRealisedB / totals.cumulativeRealisedB - 1) * 100, 1)
          : 0,
    };
  });
}
