# BIRD Management Flight Simulator — Model Specification

## Purpose

A risk-free decision environment for BOI-MTIT planners to test the sequencing and relative emphasis of investment-enabling interventions over Q1 2026–Q4 2027. As at 20 December 2026, Q1–Q3 2026 are elapsed; the simulator treats them as hypothetical scenario steps because no verified quarterly actual series is supplied. Rebase the model on verified actuals before using it as a current outlook. The model is deterministic and intended for strategy learning and hypothesis testing, not as an official forecast or budget approval model.

## System boundary

The first iteration covers:
- public investment-enabling envelope;
- BEIE cluster allocation;
- qualified investment pipeline;
- investment approvals;
- approvals awaiting implementation;
- realised investment;
- commissioned productive capital;
- modelled jobs supported;
- export readiness;
- investor confidence and implementation health.

It does not forecast actual GRDP, poverty, exports in pesos, household electrification, literacy or verified employment. Those require empirical time-series and causal calibration.

## Stocks, flows and delays

| Stock | Inflow | Outflow |
|---|---|---|
| Qualified pipeline (₱B) | New qualified project pipeline | Investment approvals |
| Approved but not yet implemented (₱B) | Approvals released after two quarters | Realised investment |
| Realised capital awaiting commissioning (implicit delay queue) | Realised investment | Commissioning after two quarters |
| Commissioned productive capital (₱B) | Commissioned investment | Not depleted in this two-year MVP |

Two quarter delays are explicit:
1. approval to implementation eligibility;
2. realised investment to commissioned productive capacity.

The delays are simplifications. Future versions should model project-specific lead times and a distribution of time-to-implementation.

## Feedback structure

### R1 — Confidence–investment reinforcement

Governance, infrastructure reliability, finance access and project delivery affect investor confidence. Confidence affects new qualified pipeline formation. More approvals and commissioned capacity can strengthen confidence through demonstrated delivery and market capacity.

### B1 — Implementation bottleneck

New approvals accumulate as a backlog. If implementation capacity, finance or infrastructure readiness is inadequate, realisation remains slow. More approvals alone can therefore increase the pending stock without proportionate economic conversion.

### B2 — Shock and resilience

External shock severity reduces pipeline conversion and delivery. Climate resilience dampens the modelled shock effect but does not eliminate it.

## Core equations (per quarter)

Let `qBudget = publicInvestmentEnvelope / 8`.

BEIE productivity weight:

```text
allocationProductivity =
  (Foundations × 0.65
  + Transformers × 1.00
  + Enablers × 0.70
  + Connectors × 0.60
  + Financiers × 0.75
  + OperatingSystems × 0.90) / 100
```

All allocation inputs are normalised to 100% before calculation.

Effective shock:

```text
effectiveShock = shockSeverity × (1 − climateResilience × 0.65 / 100)
shockFactor = clamp(1 − effectiveShock / 140, 0.45, 1)
```

Pipeline additions:

```text
newQualifiedPipeline =
  qBudget
  × allocationProductivity
  × (0.90 + 0.90 × pipelineDevelopment / 100)
  × (0.75 + 0.50 × investorPromotion / 100)
  × (0.80 + 0.12 × governanceEfficiency / 100
          + 0.08 × infrastructureReadiness / 100)
  × (0.70 + investorConfidence / 200)
  × shockFactor
  × 2.2
```

Approval rate:

```text
approvalRate = clamp(
  0.045
  + 0.00065 × governanceEfficiency
  + 0.00035 × financeAccess,
  0.04, 0.20
)
approvals = (openingPipeline + newQualifiedPipeline)
            × approvalRate × shockFactor
closingPipeline = openingPipeline + newQualifiedPipeline − approvals
```

Realisation rate:

```text
realisationRate = clamp(
  0.025
  + 0.00050 × projectDeliveryCapacity
  + 0.00022 × infrastructureReadiness
  + 0.00010 × governanceEfficiency,
  0.03, 0.13
)
realised = approvedBacklog × realisationRate × shockFactor
```

Commissioning factor:

```text
commissioningFactor = clamp(
  0.55
  + 0.003 × projectDeliveryCapacity
  + 0.001 × workforceSkills,
  0.55, 0.98
)
commissioned = eligibleRealisedCapitalAfterTwoQuarters × commissioningFactor
```

Modelled jobs supported:

```text
modelledJobsSupported =
  cumulativeCommissionedCapital × jobsPerCommissionedB
  × (0.50 + workforceSkills × 0.005)
```

This is not a verified employment count and must not be reported as BIRD-052 actuals.

## Strategic pathway presets

Four presets translate the strategic options of Chapter 3 (Section A.5, Tables 7 and 12) into model inputs. They are defined in `MFS_PATHWAYS` in `model/defaults.ts`. The equations are unchanged, so `MODEL_VERSION` is unchanged.

Common basis: ₱10B envelope, ₱12B opening pipeline, confidence 50, 750 jobs per ₱B, no shock, and 435 points of policy effort in total (the same as the reference case). Only the emphasis differs. Effort levels: lead 75, supporting 60, maintained 45, deferred 30.

| Input | HEDS | GEMS | IFES | IEDS |
|---|---|---|---|---|
| Foundations | 15% | 35% | 20% | 20% |
| Transformers | 35% | 10% | 10% | 15% |
| Enablers | 10% | 15% | 35% | 25% |
| Connectors | 20% | 10% | 10% | 10% |
| Financiers | 10% | 20% | 10% | 10% |
| Operating systems | 10% | 10% | 15% | 20% |
| Pipeline development | 75 | 60 | 30 | 60 |
| Investor promotion | 75 | 30 | 30 | 45 |
| Governance efficiency | 60 | 60 | 60 | 60 |
| Infrastructure readiness | 30 | 60 | 75 | 60 |
| Finance access | 60 | 75 | 45 | 45 |
| Workforce skills | 45 | 45 | 75 | 60 |
| Climate resilience | 30 | 75 | 60 | 45 |
| Project delivery capacity | 60 | 30 | 60 | 60 |

The report gives the emphasis; the numbers are assumptions to be reviewed with BOI-MTIT. IEDS uses the Phase 1 (2026–2028) cluster emphasis because the simulated years fall in that phase. The model adds cluster contributions and does not multiply cluster readiness along the chain, so it does not test the serial-throughput argument for IEDS and does not replace the Chapter 3 ranking.

`public/management-flight-simulator.html` is a standalone page with a compiled copy of `model/defaults.ts` and `model/simulate.ts`. `scripts/validate-model.sh` fails if the two give different results.

## Indicative outputs

- cumulative simulated approvals (₱B);
- cumulative simulated realised capital (₱B);
- cumulative commissioned capital (₱B);
- modelled jobs supported (scenario proxy);
- qualified pipeline stock remaining (₱B);
- approvals awaiting implementation (₱B);
- investment realisation rate (model-derived);
- approvals-to-public-envelope ratio (simulated approvals divided by the scenario public programme envelope; not BIRD-055 private capital mobilisation);
- export readiness index (synthetic);
- investor confidence index (synthetic);
- implementation health index (synthetic);
- economic momentum index (synthetic composite, not GRDP).

## Calibration requirements

Before operational policy use:
- obtain dated project pipeline snapshots and stage transitions;
- obtain approval amounts and approval dates;
- obtain implementation start dates, realised amounts and project status;
- obtain commissioning / operation dates and sector classification;
- obtain actual jobs created and sustained jobs, with job-quality and sex-disaggregation where available;
- obtain exports and sector output series with consistent territorial coverage;
- determine lag distributions, not only average lags;
- estimate sector-specific pipeline yield, approval probability, realisation and jobs-per-capital coefficients;
- validate all data with custodians and maintain data lineage.

Run sensitivity analysis and back-testing. Document model error and confidence ranges. Do not use this model for performance ranking until the underlying evidence and assumptions have been approved.

## Facilitated learning cycle

Use the simulator in four steps:
1. **Brief:** agree the decision question, system boundary, constraints and decision rights.
2. **First flight:** run a reference policy setting, then change a material lever and inspect the eight-quarter result.
3. **Debrief:** identify the binding stock, the delay that mattered, the feedback loop and any unintended consequence.
4. **Iteration and translation:** compare an alternative policy and record a testable rule, trigger, guardrail, metric and accountable owner.

The scenario's `facilitatorNote` stores a workshop hypothesis or debrief note. It is not an executable policy rule and does not trigger automated action.

## Versioning

Any change to equations, coefficients, delay assumptions or input semantics must increment `MODEL_VERSION` and be retained with scenario run snapshots.
