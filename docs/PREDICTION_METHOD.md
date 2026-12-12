# Prediction method: how the model behind the dashboard makes its predictions

**For every agent and person working on model output, the data contract (`src/data/types.ts`) or any page
that shows risk, remaining life or maintenance.** Decided by the team on 2026-12-12: the reliability workflow
below is **part of the basis** for the tool's predictions. The analysis itself is done in the team's
separate, private data repository. This repo only shows the model output. No data goes here.

## Source

C. D. Dao, I. Husayn, P. B. Dao, "Analysis of Failures, Downtimes and Reliability of Wind Turbines From SCADA
Data", *Wind Energy* 28 (2025) e70073. https://doi.org/10.1002/we.70073. The paper is open access under a
Creative Commons Attribution licence.

## The paper's workflow in short

1. **Find failures and downtimes in SCADA data.** For each failure in the failure log, look at the turbine's
   10-min SCADA around that time. A period counts as a failure downtime when the power is below a minimum
   while the wind speed is above cut-in. Confirm start and end with the turbine's status/alarm log. The
   result is the downtime per failure and the time between failures.
2. **Fit reliability models.** Times between failures are exact. The time before the first failure and
   after the last repair in the observation window is *censored*: the turbine survived at least that long.
   Fit exponential, Weibull and modified Weibull distributions by maximum likelihood with censoring, and
   pick the best by AIC and BIC.
3. **Compute metrics per subassembly** (generator, gearbox, hydraulics, transformer, ...): failure rate
   (failures per turbine-year), mean downtime per failure, and availability.

Main findings (one onshore farm in Portugal, 2016–2017, 27 failures):
- Failure times fit a Weibull better than the constant-rate (exponential) model often used.
- Downtimes fit an exponential.
- The generator group had the most failures and the longest downtime per failure.

## How it feeds the dashboard

The tool combines two layers:

- **Reliability layer (this paper):** a baseline failure probability over time and an expected downtime per
  subassembly.
- **Condition layer (the team's diagnostics):** each turbine's sensor data (temperatures, vibration, oil)
  moves that baseline up or down for that turbine.

How the fields in `src/data/types.ts` should be derived. This is the intended mapping, not code yet:

| Field | Derived from |
|---|---|
| `remainingUsefulLifeDays` | Residual life from the fitted Weibull at the turbine's age: the time t where R(age + t) / R(age) = 0.5, adjusted by the condition layer |
| `status` | Thresholds on the condition-adjusted failure probability for the coming period |
| `failureModes[].probability` | Condition-layer evidence per mode, weighted by how common each mode is |
| `nextMaintenance` | Date at which expected failure cost exceeds the cost of planned maintenance |
| `bearingHealth`, `healthTrend` | Condition layer: main bearing health index |

The cost terms (workflow step 6) need downtime: expected cost of a failure ≈ repair cost + mean downtime ×
lost production. The contract has no field for this yet. Possible additions, to be agreed with the
maintainer before anyone builds them: failure rate per year, expected downtime in hours, availability, and
expected cost per subassembly.
