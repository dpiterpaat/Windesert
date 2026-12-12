import { useMemo } from "react";
import type { Turbine } from "@/data/types";
import { cn } from "@/lib/utils";
import { GLASS, STATUS_DOT } from "./status-classes";

/** Ring colors: only alarms have a color, everything else is gray. */
export function MapLegend({ turbines, className }: { turbines: Turbine[]; className?: string }) {
  const counts = useMemo(() => {
    const critical = turbines.filter((t) => t.status === "critical").length;
    const warning = turbines.filter((t) => t.status === "warning").length;
    return { critical, warning, normal: turbines.length - critical - warning };
  }, [turbines]);

  const items = [
    { key: "critical", label: "Critical", dot: STATUS_DOT.critical, count: counts.critical },
    { key: "warning", label: "Warning", dot: STATUS_DOT.warning, count: counts.warning },
    { key: "normal", label: "No alarm", dot: STATUS_DOT.healthy, count: counts.normal },
  ];

  return (
    <div className={cn(GLASS, "rounded-md px-3 py-2", className)}>
      <ul className="flex items-center gap-4">
        {items.map((item) => (
          <li key={item.key} className="flex items-center gap-1.5 text-xs">
            <span aria-hidden className={cn("size-2 rounded-full", item.dot)} />
            <span className="text-foreground">{item.label}</span>
            <span className="font-mono text-muted-foreground tabular-nums">{item.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
