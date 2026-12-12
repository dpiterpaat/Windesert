import { useEffect, useState } from "react";
import { WIND_FARM } from "@/data/turbines";
import type { Turbine } from "@/data/types";
import { cn } from "@/lib/utils";

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function Cell({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col justify-center px-4", className)}>
      <span className="text-[10px] tracking-wider text-muted-foreground uppercase">{label}</span>
      <span className="font-mono text-sm font-semibold tabular-nums">{children}</span>
    </div>
  );
}

/** Alarm counter: gray when zero, solid alarm color when there is something to act on. */
function AlarmCount({ count, label, tone }: { count: number; label: string; tone: "critical" | "warning" }) {
  const active = count > 0;
  return (
    <div
      className={cn(
        "flex min-w-[92px] items-center justify-between gap-3 rounded-sm border px-2.5 py-1",
        !active && "border-border text-muted-foreground",
        active && tone === "critical" && "border-status-critical bg-status-critical text-background",
        active && tone === "warning" && "border-status-warning bg-status-warning text-background",
      )}
    >
      <span className="text-[11px] font-semibold tracking-wider uppercase">{label}</span>
      <span className="font-mono text-base font-bold tabular-nums">{count}</span>
    </div>
  );
}

/** Fixed plant status bar, as at the top of a SCADA overview screen. */
export function StatusBar({ turbines }: { turbines: Turbine[] }) {
  const now = useClock();
  const output = turbines.reduce((s, t) => s + t.powerOutputMW, 0);
  const rated = turbines.reduce((s, t) => s + t.ratedPowerMW, 0);
  const running = turbines.filter((t) => t.operating).length;
  const critical = turbines.filter((t) => t.status === "critical").length;
  const warning = turbines.filter((t) => t.status === "warning").length;

  return (
    <header className="flex flex-wrap items-stretch justify-between gap-y-2 border-b border-border bg-surface py-2 pr-3 pl-4">
      <div className="flex items-center gap-3">
        <h1 className="text-sm font-semibold tracking-tight">{WIND_FARM.name}</h1>
        <span className="rounded-sm border border-border px-1.5 py-0.5 text-[10px] tracking-wider text-muted-foreground uppercase">
          Demo data
        </span>
      </div>

      <div className="flex flex-wrap items-stretch gap-y-2 sm:divide-x sm:divide-border">
        <Cell label="Running">
          {running}/{turbines.length}
        </Cell>
        <Cell label="Output" className="hidden sm:flex">
          {output.toFixed(1)} / {rated.toFixed(1)} MW
        </Cell>
        <div className="flex items-center gap-2 px-4" role="status" aria-label="Active alarms">
          <AlarmCount count={critical} label="Crit" tone="critical" />
          <AlarmCount count={warning} label="Warn" tone="warning" />
        </div>
        <Cell label="Local time" className="hidden pr-0 md:flex">
          {now.toLocaleTimeString("en-GB")}
        </Cell>
      </div>
    </header>
  );
}
