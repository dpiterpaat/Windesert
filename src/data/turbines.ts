import type { FailureModeId, HealthStatus, Turbine, TrendPoint } from "./types";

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

export const turbines: Turbine[] = [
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
  },
];

export const getTurbine = (id: string) => turbines.find((t) => t.id === id);
