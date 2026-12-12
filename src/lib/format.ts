import type { ComponentId, FailureModeId, HealthStatus, Turbine } from "@/data/types";

export const STATUS_ORDER: HealthStatus[] = ["critical", "warning", "monitor", "healthy"];

/** Tailwind classes per status, built only from theme tokens. */
export const STATUS_CLASSES: Record<
  HealthStatus,
  { text: string; bg: string; dot: string; border: string; stroke: string; soft: string }
> = {
  healthy: {
    text: "text-status-healthy",
    bg: "bg-status-healthy",
    dot: "bg-status-healthy",
    border: "border-status-healthy/25",
    stroke: "stroke-status-healthy",
    soft: "bg-linear-to-r from-status-healthy/12 to-status-healthy/2",
  },
  monitor: {
    text: "text-status-monitor",
    bg: "bg-status-monitor",
    dot: "bg-status-monitor",
    border: "border-status-monitor/25",
    stroke: "stroke-status-monitor",
    soft: "bg-linear-to-r from-status-monitor/12 to-status-monitor/2",
  },
  warning: {
    text: "text-status-warning",
    bg: "bg-status-warning",
    dot: "bg-status-warning",
    border: "border-status-warning/25",
    stroke: "stroke-status-warning",
    soft: "bg-linear-to-r from-status-warning/12 to-status-warning/2",
  },
  critical: {
    text: "text-status-critical",
    bg: "bg-status-critical",
    dot: "bg-status-critical",
    border: "border-status-critical/30",
    stroke: "stroke-status-critical",
    soft: "bg-linear-to-r from-status-critical/14 to-status-critical/2",
  },
};

/** Status for a probability, used to color failure mode bars. */
export const probabilityStatus = (p: number): HealthStatus =>
  p >= 0.6 ? "critical" : p >= 0.4 ? "warning" : p >= 0.2 ? "monitor" : "healthy";

export const formatPercent = (p: number) => `${Math.round(p * 100)}%`;

export const formatDays = (days: number) =>
  days >= 730 ? `${(days / 365).toFixed(1)} y` : `${days} d`;

export const formatShortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export const formatMonth = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { month: "short" });

export const topFailureMode = (t: Turbine): { mode: FailureModeId; probability: number } =>
  [...t.failureModes].sort((a, b) => b.probability - a.probability)[0];

/** Recommended next action for the main bearing, by status. */
export const NEXT_ACTION: Record<HealthStatus, string> = {
  critical: "Replace main bearing",
  warning: "Schedule borescope inspection",
  monitor: "Regrease and take oil sample",
  healthy: "Routine service",
};

/** The component the turbine's status refers to: the gearbox when the vibration model set it. */
export const alarmComponent = (t: Turbine): ComponentId => (t.vibrationCheck ? "gearbox" : "main-bearing");

/** Recommended next action: the vibration model's when it set the status, else the main bearing action. */
export const nextAction = (t: Turbine): string =>
  t.vibrationCheck ? (t.vibrationCheck.action ?? NEXT_ACTION.healthy) : NEXT_ACTION[t.status];

/** Only these statuses raise an alarm. Healthy and monitor are "normal" for the operator. */
export const isAlarm = (t: Turbine) => t.status === "critical" || t.status === "warning";

/** Alarm priority shown to the operator, as in a SCADA alarm list. */
export const ALARM_PRIORITY: Record<"critical" | "warning", { code: string; label: string }> = {
  critical: { code: "P1", label: "Critical" },
  warning: { code: "P2", label: "Warning" },
};

/** Active alarms: critical first, then the shortest remaining useful life. */
export const activeAlarms = (turbines: Turbine[]) =>
  turbines
    .filter(isAlarm)
    .sort(
      (a, b) =>
        STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
        a.remainingUsefulLifeDays - b.remainingUsefulLifeDays,
    );
