import { STATUS_META } from "@/data/turbines";
import type { Turbine } from "@/data/types";
import { STATUS_CLASSES, STATUS_ORDER } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

export function FleetStatusPanel({ turbines, index }: { turbines: Turbine[]; index?: number }) {
  return (
    <Panel title="Main bearing status" aside={`${turbines.length} turbines`} index={index}>
      <ul className="flex h-full flex-col gap-1.5">
        {STATUS_ORDER.map((status) => {
          const count = turbines.filter((t) => t.status === status).length;
          const c = STATUS_CLASSES[status];
          return (
            <li
              key={status}
              className={cn(
                "flex flex-1 items-center justify-between rounded-md border px-2.5",
                c.border,
                c.soft,
                count === 0 && "opacity-50",
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className={cn("size-2 shrink-0 rounded-full", c.dot)} />
                <span className="text-xs font-medium">{STATUS_META[status].label}</span>
                <span className="truncate text-[11px] text-muted-foreground">
                  {STATUS_META[status].description}
                </span>
              </div>
              <span className={cn("font-mono text-lg font-semibold tabular-nums", c.text)}>
                {count}
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
