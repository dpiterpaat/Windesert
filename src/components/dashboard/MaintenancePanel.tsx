import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { Turbine } from "@/data/types";
import { NEXT_ACTION, STATUS_CLASSES, formatDays, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

export function MaintenancePanel({ turbines, index }: { turbines: Turbine[]; index?: number }) {
  const queue = [...turbines].sort(
    (a, b) => a.remainingUsefulLifeDays - b.remainingUsefulLifeDays,
  );

  return (
    <Panel title="Maintenance priority" aside="by remaining useful life" index={index}>
      <ul className="flex h-full flex-col gap-1">
        {queue.map((t) => {
          const c = STATUS_CLASSES[t.status];
          return (
            <li key={t.id} className="flex flex-1">
              <Link
                to={`/turbines/${t.id}`}
                className="group flex w-full items-center gap-2.5 rounded-md px-1.5 transition-[background-color] duration-150 hover:bg-accent"
              >
                <span className={cn("size-2 shrink-0 rounded-full", c.dot)} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium">{t.name}</div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    {NEXT_ACTION[t.status]} · due {formatShortDate(t.nextMaintenance)}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={cn("font-mono text-xs font-semibold tabular-nums", c.text)}>
                    {formatDays(t.remainingUsefulLifeDays)}
                  </div>
                  <div className="text-[10px] text-muted-foreground">RUL</div>
                </div>
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
