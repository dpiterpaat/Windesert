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

export const STATUS_LEGEND_ORDER: HealthStatus[] = ["healthy", "monitor", "warning", "critical"];

/** Floating glass surface, same look as the dashboard's map header. */
export const GLASS = "border border-border bg-background/75 shadow-lg backdrop-blur-md";
