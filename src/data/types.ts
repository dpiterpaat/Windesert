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
  /** Set when this turbine is a real CARE case study (see src/data/cases.ts) */
  caseStudy?: CaseStudy;
}

// ---- Real model output (CARE to Compare case studies). Optional so mock data still type-checks. ----

export interface AlarmEvent {
  /** Timestamp of the row where the rule fired (anonymised CARE time) */
  time: string;
  sensor: string;
  component: string;
  /** Days from the first alert/alarm to the end of the logged fault window (anomalies only) */
  lead_days_to_end: number | null;
  before_event_start: boolean;
}

export interface SeriesPoint {
  t: string;
  /** Measured, 6-hour mean */
  m: number | null;
  /** Predicted by the normal-behaviour model, 6-hour mean */
  p: number | null;
}

export interface CaseStudy {
  id: string;
  farm: string;
  assetId: number;
  eventId: number;
  name: string;
  eventLabel: "anomaly" | "normal";
  eventDescription: string;
  /** Component of the logged fault, null for normal periods */
  component: string | null;
  status: HealthStatus;
  alert: AlarmEvent | null;
  alarm: AlarmEvent | null;
  /** Sensor shown in the chart */
  sensor: string;
  /** Residual standard deviation from held-out training rows, °C */
  sigma: number;
  peakResidualC: number | null;
  /** Latched duration of the alert / alarm, days */
  alertDays?: number | null;
  alarmDays?: number | null;
  peakZ: number | null;
  absLimitC: number | null;
  trainStart: string;
  predStart: string;
  eventStart: string | null;
  eventEnd: string | null;
  downtimeShareInWindow: number;
  latest: { powerNorm: number | null; windMS: number | null; tempC: number | null; operating: boolean };
  operatorCard: { text: string; generatedBy: "template" | "claude" };
  series: SeriesPoint[];
}
