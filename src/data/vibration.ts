import vibrationJson from "./generated/vibration.json";
import type { Turbine, VibrationCheck } from "./types";

// Real model output from model/vibration/turbines.py: the gearbox failure detection model, run on real
// NREL GRC test-gearbox recordings, one per demo turbine. Regenerate with
// `model/.venv/bin/python model/vibration/turbines.py`. Summary numbers only: NREL data is team use only.

export interface VibrationResults {
  method: string;
  source: string;
  dataNote: string;
  limits: string;
  inputs: string;
  persistS: number;
  statusRule: Record<"critical" | "monitor" | "healthy", string>;
  /** Cross-validation on held-out recordings, as counts */
  evaluation: {
    folds: number;
    damagedAlarmed: number;
    damaged: number;
    healthyAlarmed: number;
    healthy: number;
    /** Share of seconds in fused alarm on healthy recordings when one sensor reads 1 dB too high */
    oneSensorPlus1dbFusedShare: number;
  };
  turbines: (VibrationCheck & { turbineId: string })[];
}

export const VIBRATION = vibrationJson as unknown as VibrationResults;

const BY_ID = new Map(VIBRATION.turbines.map(({ turbineId, ...check }) => [turbineId, check]));

/** The model sets status and diagnosis for the turbines it scored. Everything else stays as it was. */
export const applyVibrationCheck = (t: Turbine): Turbine => {
  const check = BY_ID.get(t.id);
  return check ? { ...t, status: check.status, diagnosis: check.diagnosis, vibrationCheck: check } : t;
};
