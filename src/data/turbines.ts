import type {
  FailureModeId,
  HealthStatus,
  MaintenanceInterval,
  Turbine,
  TrendPoint,
} from "./types";
import { applyVibrationCheck } from "./vibration";

// MOCK DATA for the demo. Made-up wind farm, made-up positions.
// Replace with real model output when the dataset is ready (same shape, see types.ts).

export const WIND_FARM = {
  name: "Windesert Demo Farm",
  /** [longitude, latitude] of the map center */
  center: [13.7400, 55.6220] as [number, number],
};

export const STATUS_META: Record<
  HealthStatus,
  { label: string; description: string }
> = {
  healthy: { label: "Healthy", description: "No action needed" },
  monitor: { label: "Monitor", description: "Early signs, keep watching" },
  warning: { label: "Warning", description: "Plan maintenance soon" },
  critical: { label: "Critical", description: "Act now" },
};

export const FAILURE_MODE_LABELS: Record<FailureModeId, string> = {
  fatigue: "Rolling contact fatigue",
  wear: "Abrasive wear",
  lubrication: "Lubrication breakdown",
  misalignment: "Shaft misalignment",
  contamination: "Contamination",
};

const MONTHS = [
  "2026-01-01",
  "2026-02-01",
  "2026-03-01",
  "2026-04-01",
  "2026-05-01",
  "2026-06-01",
  "2026-07-01",
  "2026-08-01",
  "2026-09-01",
  "2026-10-01",
  "2026-11-01",
  "2026-12-01",
];

const trend = (values: number[]): TrendPoint[] =>
  values.map((value, i) => ({ date: MONTHS[i], value }));

// PLACEHOLDER manufacturer service plan, the same for every turbine of this type.
// Typical values for illustration only: replace with the figures from the OEM service manual.
export const MANUFACTURER_PLAN = {
  "mb-regrease": { component: "main-bearing", task: "Regrease main bearing", days: 182 },
  "mb-inspect": { component: "main-bearing", task: "Inspect main bearing", days: 365 },
  "gb-oil-sample": { component: "gearbox", task: "Take gearbox oil sample (lab)", days: 182 },
  "gb-oil-change": { component: "gearbox", task: "Change gearbox oil", days: 1095 },
  "gen-regrease": { component: "generator", task: "Regrease generator bearings", days: 182 },
} as const satisfies Record<
  string,
  { component: MaintenanceInterval["component"]; task: string; days: number }
>;

type PlanTask = keyof typeof MANUFACTURER_PLAN;

/** Last done date, the model's next date and its reason per task, merged with the manufacturer plan. */
const intervals = (
  rows: Record<PlanTask, [lastDone: string, modelNextDue: string, reason: string]>,
): MaintenanceInterval[] =>
  (Object.keys(MANUFACTURER_PLAN) as PlanTask[]).map((id) => {
    const oem = MANUFACTURER_PLAN[id];
    const [lastDone, modelNextDue, reason] = rows[id];
    return {
      id,
      component: oem.component,
      task: oem.task,
      manufacturerIntervalDays: oem.days,
      lastDone,
      modelNextDue,
      reason,
    };
  });

const mockTurbines: Turbine[] = [
  {
    id: "wt-01",
    name: "WT-01 North Ridge",
    model: "V136-4.2 MW",
    ratedPowerMW: 4.2,
    position: [13.7325, 55.6255],
    operating: true,
    status: "healthy",
    bearingHealth: 92,
    remainingUsefulLifeDays: 1460,
    failureModes: [
      { mode: "wear", probability: 0.06 },
      { mode: "fatigue", probability: 0.04 },
      { mode: "lubrication", probability: 0.03 },
    ],
    bearingTemperatureC: 41.2,
    vibrationRmsMmS: 1.1,
    powerOutputMW: 3.4,
    windSpeedMS: 10.8,
    lastInspection: "2026-09-14",
    nextMaintenance: "2027-03-10",
    healthTrend: trend([97, 97, 96, 96, 95, 95, 94, 94, 93, 93, 92, 92]),
    diagnosis: "All main bearing signals are within normal range.",
    maintenanceIntervals: intervals({
      "mb-regrease": ["2026-09-14", "2027-06-11", "Temperature and vibration are stable, so the grease lasts longer."],
      "mb-inspect": ["2026-09-14", "2028-03-12", "Health index 92/100 and no defect frequencies in the vibration."],
      "gb-oil-sample": ["2026-09-14", "2027-06-11", "Online particle sensor: low, stable count. A lab sample is not needed sooner."],
      "gb-oil-change": ["2025-03-02", "2029-03-01", "Particle count is low and the load history is light, so the oil ages slowly."],
      "gen-regrease": ["2026-09-14", "2027-04-12", "Generator temperature is normal."],
    }),
  },
  {
    id: "wt-02",
    name: "WT-02 North Field",
    model: "V136-4.2 MW",
    ratedPowerMW: 4.2,
    position: [13.7408, 55.6268],
    operating: true,
    status: "monitor",
    bearingHealth: 74,
    remainingUsefulLifeDays: 620,
    failureModes: [
      { mode: "lubrication", probability: 0.31 },
      { mode: "wear", probability: 0.18 },
      { mode: "fatigue", probability: 0.09 },
    ],
    bearingTemperatureC: 52.6,
    vibrationRmsMmS: 2.3,
    powerOutputMW: 3.1,
    windSpeedMS: 10.4,
    lastInspection: "2026-07-02",
    nextMaintenance: "2027-01-20",
    healthTrend: trend([90, 89, 88, 86, 85, 83, 81, 80, 78, 77, 75, 74]),
    diagnosis:
      "Bearing temperature is slowly rising. The pattern suggests aging grease.",
    maintenanceIntervals: intervals({
      "mb-regrease": ["2026-07-02", "2026-12-18", "Bearing temperature is rising, which points to aging grease."],
      "mb-inspect": ["2026-07-02", "2027-07-02", "No defect frequencies yet. The manufacturer date is enough."],
      "gb-oil-sample": ["2026-07-02", "2026-12-31", "Online particle sensor: normal count. Follow the manufacturer plan."],
      "gb-oil-change": ["2024-11-18", "2027-11-18", "No change from the manufacturer plan."],
      "gen-regrease": ["2026-07-02", "2026-12-31", "No change from the manufacturer plan."],
    }),
  },
  {
    id: "wt-03",
    name: "WT-03 Valley East",
    model: "V136-4.2 MW",
    ratedPowerMW: 4.2,
    position: [13.7478, 55.6202],
    operating: true,
    status: "warning",
    bearingHealth: 51,
    remainingUsefulLifeDays: 145,
    failureModes: [
      { mode: "fatigue", probability: 0.58 },
      { mode: "misalignment", probability: 0.27 },
      { mode: "wear", probability: 0.22 },
    ],
    bearingTemperatureC: 61.8,
    vibrationRmsMmS: 4.7,
    powerOutputMW: 2.6,
    windSpeedMS: 9.9,
    lastInspection: "2026-05-21",
    nextMaintenance: "2026-12-28",
    healthTrend: trend([86, 84, 81, 78, 74, 70, 66, 63, 60, 57, 54, 51]),
    diagnosis:
      "Vibration peaks at the outer race defect frequency point to early spalling.",
    maintenanceIntervals: intervals({
      "mb-regrease": ["2026-10-03", "2027-01-01", "Early spalling: fresh grease slows the damage and flushes out debris."],
      "mb-inspect": ["2026-10-28", "2026-12-27", "Outer race defect frequency is growing. Inspect to measure the spall."],
      "gb-oil-sample": ["2026-09-11", "2026-12-19", "Online particle sensor: count is rising. Take a lab sample to confirm what the particles are."],
      "gb-oil-change": ["2024-06-05", "2027-06-05", "No change from the manufacturer plan."],
      "gen-regrease": ["2026-08-20", "2027-02-18", "No change from the manufacturer plan."],
    }),
  },
  {
    id: "wt-04",
    name: "WT-04 Valley South",
    model: "V136-4.2 MW",
    ratedPowerMW: 4.2,
    position: [13.7396, 55.6168],
    operating: false,
    status: "critical",
    bearingHealth: 23,
    remainingUsefulLifeDays: 18,
    failureModes: [
      { mode: "fatigue", probability: 0.82 },
      { mode: "contamination", probability: 0.41 },
      { mode: "lubrication", probability: 0.36 },
    ],
    bearingTemperatureC: 78.4,
    vibrationRmsMmS: 9.6,
    powerOutputMW: 0,
    windSpeedMS: 10.1,
    lastInspection: "2026-04-08",
    nextMaintenance: "2026-12-15",
    healthTrend: trend([80, 77, 73, 68, 63, 57, 50, 44, 38, 32, 27, 23]),
    diagnosis:
      "Advanced spalling on the outer race. Turbine stopped by the protection system.",
    maintenanceIntervals: intervals({
      "mb-regrease": ["2026-11-20", "2026-12-14", "Advanced spalling: keep the bearing greased until it is replaced."],
      "mb-inspect": ["2026-12-01", "2026-12-15", "Bearing is close to failure. Inspect before the replacement is planned."],
      "gb-oil-sample": ["2026-10-15", "2026-12-14", "Online particle sensor: high, fast-rising iron count. Take a lab sample to confirm the source."],
      "gb-oil-change": ["2025-08-19", "2028-08-18", "Wait for the lab sample result before changing the oil."],
      "gen-regrease": ["2026-08-08", "2027-02-06", "No change from the manufacturer plan."],
    }),
  },
];

// The gearbox vibration model (src/data/vibration.ts) sets status and diagnosis of the turbines it
// scored. The other fields stay mock.
export const turbines: Turbine[] = mockTurbines.map(applyVibrationCheck);

export const getTurbine = (id: string) => turbines.find((t) => t.id === id);
