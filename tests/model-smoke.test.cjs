const assert = require("node:assert/strict");
const { DEFAULT_INPUTS, getPresetInputs, normalizeAllocations } = require("./defaults.js");
const { simulateBIRD } = require("./simulate.js");
const { BIRD_KPI_REGISTRY } = require("./kpiRegistry.js");

assert.equal(BIRD_KPI_REGISTRY.length, 58, "Registry must contain 58 KPIs.");
assert.equal(new Set(BIRD_KPI_REGISTRY.map((kpi) => kpi.kpiId)).size, 58, "KPI IDs must be unique.");
assert.equal(BIRD_KPI_REGISTRY.filter((kpi) => kpi.baselineValue !== null).length, 44);
assert.equal(BIRD_KPI_REGISTRY.filter((kpi) => kpi.target2035Value !== null).length, 44);

const poverty = BIRD_KPI_REGISTRY.find((kpi) => kpi.kpiId === "BIRD-006");
assert.equal(poverty.baselineValue, 12.8);
assert.equal(poverty.unit, "%");
assert.equal(poverty.target2035Value, 8);
for (const kpi of BIRD_KPI_REGISTRY.filter((item) => item.planningValues)) {
  assert.equal(Object.keys(kpi.planningValues).length, 11, `${kpi.kpiId} must have a planning value for 2025–2035.`);
  assert.ok(Math.abs(kpi.planningValues["2035"] - kpi.target2035Value) < 1e-6, `${kpi.kpiId} must reach its 2035 target.`);
}

const outputs = {};
for (const preset of ["reference", "accelerated", "deliveryConstraint", "climateShock"]) {
  const result = simulateBIRD(getPresetInputs(preset));
  outputs[preset] = result;

  assert.equal(result.quarters.length, 8, `${preset}: expected eight quarterly periods.`);
  assert.equal(result.quarters[0].period, "Q1 2026");
  assert.equal(result.quarters[7].period, "Q4 2027");
  assert.ok(result.totals.cumulativeApprovalsB >= 0);
  assert.ok(result.totals.cumulativeRealisedB >= 0);
  assert.ok(result.totals.cumulativeCommissionedB >= 0);
  assert.ok(result.totals.cumulativeRealisedB <= result.totals.cumulativeApprovalsB + 1e-8);
  assert.ok(result.totals.cumulativeCommissionedB <= result.totals.cumulativeRealisedB + 1e-8);
  assert.ok(result.quarters.every((q) =>
    Object.values(q).every((value) => typeof value !== "number" || Number.isFinite(value))
  ));
  const allocationSum = Object.values(result.normalizedAllocations).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(allocationSum - 100) < 1e-7, `${preset}: allocation weights must normalise to 100%.`);
}

assert.ok(
  outputs.accelerated.totals.cumulativeApprovalsB >
    outputs.deliveryConstraint.totals.cumulativeApprovalsB,
  "Accelerated scenario should out-perform the delivery-constrained scenario on approvals."
);
assert.ok(
  outputs.accelerated.totals.cumulativeRealisedB >
    outputs.deliveryConstraint.totals.cumulativeRealisedB,
  "Accelerated scenario should out-perform the delivery-constrained scenario on realisation."
);
assert.ok(
  outputs.climateShock.totals.cumulativeRealisedB <
    outputs.reference.totals.cumulativeRealisedB,
  "Climate shock should reduce realised capital against the reference setting."
);

const noAllocation = normalizeAllocations({
  Foundations: 0, Transformers: 0, Enablers: 0,
  Connectors: 0, Financiers: 0, "Operating systems": 0,
});
assert.ok(Math.abs(Object.values(noAllocation).reduce((a, b) => a + b, 0) - 100) < 1e-7);

const custom = {
  ...DEFAULT_INPUTS,
  publicInvestmentEnvelopeB: 0,
  openingQualifiedPipelineB: 0,
  allocations: { ...DEFAULT_INPUTS.allocations },
};
const zero = simulateBIRD(custom);
assert.equal(zero.totals.cumulativeApprovalsB, 0);
assert.equal(zero.totals.cumulativeRealisedB, 0);
console.log("BIRD MFS model smoke tests passed.");
