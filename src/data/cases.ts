import casesJson from "./generated/cases.json";
import resultsJson from "./generated/results.json";
import type { CaseStudy, Turbine } from "./types";

// Real model output from model/pipeline.py (CARE to Compare, CC BY-SA 4.0). Regenerate with
// `model/.venv/bin/python model/pipeline.py export`. CARE is anonymised: no coordinates, no turbine
// model, no rated power, shifted dates. Map positions below are illustrative only.

export const CASES = casesJson as unknown as CaseStudy[];

const ILLUSTRATIVE_POSITIONS: [number, number][] = [
  [13.7325, 55.6255],
  [13.7408, 55.6268],
  [13.7478, 55.6202],
  [13.7396, 55.6168],
  [13.7318, 55.619],
];

export const caseTurbines: Turbine[] = CASES.map((c, i) => ({
  id: c.id,
  name: `${c.name} · event ${c.eventId}`,
  model: "Model not disclosed (anonymised)",
  // Not in the data: the panels that read these fields are hidden for case studies.
  ratedPowerMW: 0,
  position: ILLUSTRATIVE_POSITIONS[i % ILLUSTRATIVE_POSITIONS.length],
  operating: c.latest.operating,
  status: c.status,
  bearingHealth: 0,
  remainingUsefulLifeDays: 0,
  failureModes: [],
  bearingTemperatureC: c.latest.tempC ?? 0,
  vibrationRmsMmS: 0,
  powerOutputMW: 0,
  windSpeedMS: c.latest.windMS ?? 0,
  lastInspection: "",
  nextMaintenance: "",
  healthTrend: [],
  diagnosis: c.operatorCard.text,
  caseStudy: c,
}));

export const getCaseTurbine = (id: string) => caseTurbines.find((t) => t.id === id);

export interface ResultEvent {
  key: string;
  farm: string;
  eventId: number;
  assetId: number;
  set: "tuning" | "blind test";
  role: "fault" | "normal" | "contrast";
  group: string | null;
  component: string;
  description: string;
  alert: { time: string; sensor: string; lead_days_to_end: number | null; before_event_start: boolean } | null;
  alarm: { time: string; sensor: string; lead_days_to_end: number | null; before_event_start: boolean } | null;
}

export interface Tally {
  faults_total: number;
  caught: number;
  caught_ids: string[];
  missed_ids: string[];
  mean_lead_days_to_end: number | null;
  normal_total: number;
  false_alarms: number;
  false_alarm_ids: string[];
  contrast_total: number;
  contrast_alarms: number;
}

export const RESULTS = resultsJson as unknown as {
  generatedAt: string;
  model: string;
  frozenAt: string;
  tuningNote: string;
  blindFarms: string[];
  tuning: { alert: Tally; alarm: Tally };
  blind: { alert: Tally; alarm: Tally };
  events: ResultEvent[];
};
