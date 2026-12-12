import type { HealthStatus } from "@/data/types";

/** Tailwind classes per status, from theme tokens only. */
export const STATUS_TEXT: Record<HealthStatus, string> = {
  healthy: "text-status-healthy",
  monitor: "text-status-monitor",
  warning: "text-status-warning",
  critical: "text-status-critical",
};

export const STATUS_DOT: Record<HealthStatus, string> = {
  healthy: "bg-status-healthy",
  monitor: "bg-status-monitor",
  warning: "bg-status-warning",
  critical: "bg-status-critical",
};

/** Floating surface over the map: solid panel, no glass effect (operator style). */
export const GLASS = "border border-border bg-surface/95 shadow-md";
