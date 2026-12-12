// Data contract between the dashboard and the model team.
// The model output should match these shapes. Until it does, src/data/turbines.ts holds mock data.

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

/** Drivetrain component a maintenance task belongs to. Same ids as the parts in the turbine views. */
export type ComponentId = "main-bearing" | "main-shaft" | "gearbox" | "generator";

/**
 * One recurring maintenance task. The manufacturer's service plan repeats it at a fixed interval.
 * The model does NOT set a new interval: it gives one recommended date for the next time,
 * from the turbine's current condition, and recomputes that date when new data arrives.
 */
export interface MaintenanceInterval {
  id: string;
  component: ComponentId;
  /** What is done, e.g. "Regrease main bearing" */
  task: string;
  /** Interval in the manufacturer's (OEM) service plan, in days. Fixed for the turbine type. */
  manufacturerIntervalDays: number;
  /** ISO date the task was last done. Manufacturer's next date = lastDone + manufacturerIntervalDays. */
  lastDone: string;
  /** ISO date the model recommends for the next time. A single date, not a repeating interval. */
  modelNextDue: string;
  /** One line from the model on why its date differs from the manufacturer's (or why it agrees) */
  reason: string;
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
  /** Manufacturer schedule vs the model's recommended next date, one entry per task */
  maintenanceIntervals: MaintenanceInterval[];
  /** Set when the gearbox vibration model scored this turbine. It then sets `status` and `diagnosis`. */
  vibrationCheck?: VibrationCheck;
}

// ---- Gearbox vibration model output (model/vibration/turbines.py). Optional so mock data still type-checks. ----

export type VibrationDetector = "q" | "t2" | "sofm" | "fused";

/** Result of the gearbox failure detection model for one turbine, from one real recording. */
export interface VibrationCheck {
  /** NREL GRC recording the turbine was scored on, e.g. "D4" */
  recording: string;
  /** Which test gearbox the recording comes from (the ground truth) */
  recordingFrom: "healthy" | "damaged";
  /** Cross-validation fold whose model did not see this recording in training */
  heldOutFold: number;
  seconds: number;
  status: HealthStatus;
  /** Share of seconds in alarm per detector, 0 to 1 */
  share: Record<VibrationDetector, number>;
  /** Longest run of consecutive seconds in alarm per detector */
  longestRunS: Record<VibrationDetector, number>;
  diagnosis: string;
  /** Recommended action, null when no action is needed */
  action: string | null;
}
