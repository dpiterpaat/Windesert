import { Link } from "react-router-dom";
import { ChevronRight, CircleCheck } from "lucide-react";
import type { Turbine } from "@/data/types";
import {
  ALARM_PRIORITY,
  STATUS_CLASSES,
  activeAlarms,
  formatDays,
  formatShortDate,
  nextAction,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Active alarm list: the only list on the overview. Turbines without an alarm are not listed,
 * so the operator sees only what needs action, most urgent first.
 */
export function AlarmList({ turbines, className }: { turbines: Turbine[]; className?: string }) {
  const alarms = activeAlarms(turbines);
  const normal = turbines.length - alarms.length;

  return (
    <section aria-labelledby="alarm-heading" className={cn("flex flex-col bg-surface", className)}>
      <header className="flex items-baseline justify-between border-b border-border px-4 py-2.5">
        <h2 id="alarm-heading" className="text-[11px] font-semibold tracking-wider uppercase">
          Active alarms
        </h2>
        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{alarms.length}</span>
      </header>

      {alarms.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <CircleCheck className="size-5" strokeWidth={1.75} />
          No active alarms. All turbines are normal.
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {alarms.map((t) => {
            const priority = ALARM_PRIORITY[t.status as "critical" | "warning"];
            const c = STATUS_CLASSES[t.status];
            return (
              <li key={t.id}>
                <Link
                  to={`/turbines/${t.id}`}
                  className="group flex gap-3 py-3 pr-3 pl-0 transition-colors duration-100 hover:bg-accent focus-visible:bg-accent"
                >
                  <span aria-hidden className={cn("w-1 shrink-0", c.bg)} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold text-background",
                          c.bg,
                        )}
                      >
                        {priority.code} {priority.label.toUpperCase()}
                      </span>
                      <span className="truncate text-sm font-semibold">{t.name}</span>
                    </div>
                    <p className="line-clamp-2 text-xs text-pretty text-muted-foreground">{t.diagnosis}</p>
                    <p className="flex flex-wrap gap-x-3 text-xs">
                      <span className={cn("font-medium", c.text)}>{nextAction(t)}</span>
                      <span className="font-mono text-muted-foreground tabular-nums">
                        RUL {t.vibrationCheck ? "n/a" : formatDays(t.remainingUsefulLifeDays)} · due{" "}
                        {formatShortDate(t.nextMaintenance)}
                      </span>
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 self-center text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-auto border-t border-border px-4 py-2.5 text-[11px] text-muted-foreground">
        {normal} turbine{normal === 1 ? "" : "s"} without alarm, not listed. Click a turbine on the map
        to see it.
      </p>
    </section>
  );
}
