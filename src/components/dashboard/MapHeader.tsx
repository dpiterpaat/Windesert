import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WIND_FARM } from "@/data/turbines";
import type { Turbine } from "@/data/types";
import { cn } from "@/lib/utils";

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex flex-col px-3 first:pl-0 last:pr-0">
      <span className="text-[10px] tracking-wide text-muted-foreground uppercase">{label}</span>
      <span className={cn("font-mono text-sm font-semibold tabular-nums", className)}>{value}</span>
    </div>
  );
}

const glass = "pointer-events-auto rounded-xl border border-border bg-background/75 shadow-lg backdrop-blur-md";

/** Floating bar over the top of the map. Lets map drags pass through the gaps. */
export function MapHeader({ turbines, className }: { turbines: Turbine[]; className?: string }) {
  const output = turbines.reduce((s, t) => s + t.powerOutputMW, 0);
  const rated = turbines.reduce((s, t) => s + t.ratedPowerMW, 0);
  const avgHealth = Math.round(turbines.reduce((s, t) => s + t.bearingHealth, 0) / turbines.length);
  const critical = turbines.filter((t) => t.status === "critical").length;
  const running = turbines.filter((t) => t.operating).length;

  return (
    <div className={cn("pointer-events-none flex flex-wrap items-start justify-between gap-2", className)}>
      <div className={cn(glass, "flex items-center gap-3 px-3.5 py-2")}>
        <div>
          <h1 className="text-base leading-tight font-semibold tracking-tight">{WIND_FARM.name}</h1>
          <p className="text-[11px] text-muted-foreground">
            Main bearing diagnostics · {running}/{turbines.length} turbines running
          </p>
        </div>
        <span className="rounded-full border border-status-warning/30 bg-status-warning/10 px-2 py-0.5 text-[10px] font-medium text-status-warning">
          Demo data
        </span>
      </div>

      <div className="flex items-start gap-2">
        <div className={cn(glass, "hidden divide-x divide-border px-3.5 py-2 md:flex")}>
          <Stat label="Output" value={`${output.toFixed(1)} / ${rated.toFixed(1)} MW`} />
          <Stat label="Avg bearing health" value={`${avgHealth}/100`} />
          <Stat
            label="Critical"
            value={String(critical)}
            className={critical > 0 ? "text-status-critical" : "text-status-healthy"}
          />
        </div>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={`${critical} critical alert${critical === 1 ? "" : "s"}`}
          className={cn(glass, "relative size-11 rounded-xl")}
        >
          <Bell className="size-4" strokeWidth={1.75} />
          {critical > 0 && (
            <span className="absolute top-2.5 right-2.5 size-1.5 rounded-full bg-status-critical" />
          )}
        </Button>
      </div>
    </div>
  );
}
