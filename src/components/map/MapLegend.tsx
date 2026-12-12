import { useMemo } from "react";
import { STATUS_META } from "@/data/turbines";
import type { HealthStatus, Turbine } from "@/data/types";
import { cn } from "@/lib/utils";
import { GLASS, STATUS_DOT, STATUS_LEGEND_ORDER } from "./status-classes";

/** Status colors used by the rings, with how many turbines are in each. */
export function MapLegend({ turbines, className }: { turbines: Turbine[]; className?: string }) {
  const counts = useMemo(() => {
    const result: Record<HealthStatus, number> = { healthy: 0, monitor: 0, warning: 0, critical: 0 };
    for (const t of turbines) result[t.status] += 1;
    return result;
  }, [turbines]);

  return (
    <div className={cn(GLASS, "rounded-xl px-3 py-2", className)}>
      <p className="mb-1.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
        Main bearing health
      </p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1 sm:flex sm:items-center sm:gap-4">
        {STATUS_LEGEND_ORDER.map((status) => (
          <li key={status} className="flex items-center gap-1.5 text-xs">
            <span aria-hidden className={cn("size-2 rounded-full", STATUS_DOT[status])} />
            <span className="text-foreground">{STATUS_META[status].label}</span>
            <span className="font-mono text-muted-foreground tabular-nums">{counts[status]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
