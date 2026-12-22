const assert = require("node:assert/strict");
const { DEFAULT_INPUTS, findMatchingPathway, getPresetInputs, MFS_PATHWAYS, normalizeAllocations } = require("./defaults.js");
const { comparePathways, simulateBIRD } = require("./simulate.js");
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
const PRESETS = ["reference", "accelerated", "deliveryConstraint", "climateShock", "heds", "gems", "ifes", "ieds"];
for (const preset of PRESETS) {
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

// Pathways: same envelope and total effort as the reference case, so only emphasis differs.
const policyEffort = (inputs) =>
  Object.entries(inputs.levers).reduce((sum, [key, value]) => (key === "shockSeverity" ? sum : sum + value), 0);
const reference = getPresetInputs("reference");
assert.deepEqual(MFS_PATHWAYS.map((pathway) => pathway.code), ["HEDS", "GEMS", "IFES", "IEDS"]);
for (const pathway of MFS_PATHWAYS) {
  const inputs = getPresetInputs(pathway.id);
  assert.equal(Object.values(inputs.allocations).reduce((a, b) => a + b, 0), 100, `${pathway.code}: allocations must total 100%.`);
  assert.equal(policyEffort(inputs), policyEffort(reference), `${pathway.code}: total effort must match the reference case.`);
  assert.equal(inputs.publicInvestmentEnvelopeB, reference.publicInvestmentEnvelopeB);
  assert.equal(inputs.openingQualifiedPipelineB, reference.openingQualifiedPipelineB);
  assert.equal(inputs.levers.shockSeverity, 0);
  assert.equal(findMatchingPathway(inputs).id, pathway.id);
}
assert.equal(findMatchingPathway(reference), undefined);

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
// The standalone page carries a compiled copy of the model; it must give identical results.
if (process.env.MFS_PAGE) {
  const page = require("node:fs").readFileSync(process.env.MFS_PAGE, "utf8");
  const block = page.match(/\/\* mfs-model:start[\s\S]*?mfs-model:end \*\//);
  assert.ok(block, "Standalone page must contain the model block.");
  const pageModel = new Function(`${block[0]}\nreturn MFS;`)();
  const same = (actual, expected, message) =>
    assert.equal(JSON.stringify(actual), JSON.stringify(expected), message);
  for (const preset of PRESETS) {
    const inputs = getPresetInputs(preset);
    same(pageModel.getPresetInputs(preset), inputs, `${preset}: page preset differs from the app.`);
    for (const shockSeverity of [inputs.levers.shockSeverity, 45, 80]) {
      const run = { ...inputs, levers: { ...inputs.levers, shockSeverity } };
      same(pageModel.simulateBIRD(run), simulateBIRD(run), `${preset}: page result differs from the app.`);
    }
  }
  same(pageModel.comparePathways(), comparePathways(), "Pathway comparison differs from the app.");
}
console.log("BIRD MFS model smoke tests passed.");
