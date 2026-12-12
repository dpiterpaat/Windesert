// Data contract between the dashboard and the model team.
// The model output should match these shapes. Until it does, src/data/turbines.ts holds mock data.
// How the model derives these fields: docs/PREDICTION_METHOD.md.

export type HealthStatus = "healthy" | "monitor" | "warning" | "critical";

export type FailureModeId =
  | "fatigue"
  | "wear"
  | "lubrication"
  | "misalignment"
  | "contamination";

export interface FailureModeProbability {
  mode: FailureModeId;
  /** 0 to 1, the model's estimated probability that this mode is developing */
  probability: number;
}

export interface TrendPoint {
  /** ISO date, e.g. "2026-06-01" */
  date: string;
  value: number;
}

export interface Turbine {
  id: string;
  name: string;
  model: string;
  ratedPowerMW: number;
  /** [longitude, latitude] */
  position: [number, number];
  /** false = rotor stopped (shut down or curtailed) */
  operating: boolean;
  status: HealthStatus;
  /** Main bearing health index, 0 (failed) to 100 (new) */
  bearingHealth: number;
  /** Estimated remaining useful life of the main bearing, in days */
  remainingUsefulLifeDays: number;
  failureModes: FailureModeProbability[];
  bearingTemperatureC: number;
  /** Vibration RMS velocity at the main bearing, mm/s */
  vibrationRmsMmS: number;
  powerOutputMW: number;
  windSpeedMS: number;
  /** ISO dates */
  lastInspection: string;
  nextMaintenance: string;
  /** Monthly main bearing health index */
  healthTrend: TrendPoint[];
  /** One-line explanation from the model for the current status */
  diagnosis: string;
}
