import { useState, type CSSProperties, type ReactNode } from "react";
import { ArrowDown, ArrowUp, BrainCircuit, Equal, Factory } from "lucide-react";
import type { MaintenanceInterval, Turbine } from "@/data/types";
import { formatDays, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PART_BY_ID } from "./parts";

// Two fixed looks, used everywhere in this section, so the source of an interval is never in doubt:
// manufacturer = hatched gray with a factory icon, model = solid accent with a model icon.
const MANUFACTURER_BAR =
  "border border-muted-foreground/60 bg-[repeating-linear-gradient(135deg,color-mix(in_oklch,var(--muted-foreground)_55%,transparent)_0_2px,transparent_2px_6px)]";
const MODEL_BAR = "bg-primary";

const DAY_MS = 86_400_000;

const addDays = (iso: string, days: number) =>
  new Date(new Date(iso).getTime() + days * DAY_MS).toISOString().slice(0, 10);

interface Difference {
  label: string;
  detail: string;
  className: string;
  icon: ReactNode;
}

function difference(row: MaintenanceInterval): Difference {
  const diff = row.modelIntervalDays - row.manufacturerIntervalDays;
  const pct = Math.round((diff / row.manufacturerIntervalDays) * 100);
  if (diff === 0) {
    return {
      label: "Same interval",
      detail: "model agrees",
      className: "text-muted-foreground",
      icon: <Equal className="size-3.5" strokeWidth={2} />,
    };
  }
  if (diff < 0) {
    return {
      label: `${formatDays(-diff)} shorter`,
      detail: `${pct}% · do it sooner`,
      className: pct <= -50 ? "text-status-critical" : "text-status-warning",
      icon: <ArrowDown className="size-3.5" strokeWidth={2} />,
    };
  }
  return {
    label: `${formatDays(diff)} longer`,
    detail: `+${pct}% · can wait`,
    className: "text-status-monitor",
    icon: <ArrowUp className="size-3.5" strokeWidth={2} />,
  };
}

function SourceTag({ source, className }: { source: "manufacturer" | "model"; className?: string }) {
  const isModel = source === "model";
  const Icon = isModel ? BrainCircuit : Factory;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[11px] font-medium",
        isModel ? "text-primary" : "text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" strokeWidth={1.75} />
      {isModel ? "Model" : "Manufacturer"}
    </span>
  );
}

function IntervalBar({
  source,
  days,
  max,
  nextDue,
  today,
}: {
  source: "manufacturer" | "model";
  days: number;
  max: number;
  nextDue: string;
  today: string;
}) {
  const overdue = nextDue < today;
  return (
    <div className="grid grid-cols-[104px_1fr] items-center gap-x-3 gap-y-1 sm:grid-cols-[104px_1fr_auto]">
      <SourceTag source={source} />
      <div className="h-3 rounded-full bg-muted/60">
        <div
          className={cn("h-full rounded-full", source === "model" ? MODEL_BAR : MANUFACTURER_BAR)}
          style={{ width: `${Math.max(3, (days / max) * 100)}%` }}
        />
      </div>
      <div className="col-span-2 flex items-baseline gap-2 font-mono text-[13px] whitespace-nowrap tabular-nums sm:col-span-1 sm:col-start-3 sm:min-w-[164px]">
        <span className={cn("font-semibold", source === "model" ? "text-primary" : "text-foreground")}>
          every {formatDays(days)}
        </span>
        <span className={cn("text-[11px]", overdue ? "text-status-critical" : "text-muted-foreground")}>
          {overdue ? "overdue" : `next ${formatShortDate(nextDue)}`}
        </span>
      </div>
    </div>
  );
}

export function MaintenanceIntervals({ turbine }: { turbine: Turbine }) {
  const rows = turbine.maintenanceIntervals;
  // Read the clock once per mount, not on every render.
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const [showAll, setShowAll] = useState(false);
  // Only tasks the model wants done sooner need the operator's attention. Most shortened first.
  const shortened = rows
    .filter((r) => r.modelIntervalDays < r.manufacturerIntervalDays)
    .sort(
      (a, b) =>
        a.modelIntervalDays / a.manufacturerIntervalDays - b.modelIntervalDays / b.manufacturerIntervalDays,
    );
  const shown = showAll ? rows : shortened;
  const hidden = rows.length - shortened.length;

  return (
    <section
      aria-labelledby="intervals-heading"
      style={{ "--enter-delay": "240ms" } as CSSProperties}
      className="enter-up flex flex-col gap-4 rounded-md border border-border bg-card p-4 sm:p-5"
    >
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id="intervals-heading" className="text-base font-semibold tracking-tight">
            Maintenance intervals: manufacturer vs model
          </h2>
          <p className="max-w-[62ch] text-sm text-pretty text-muted-foreground">
            {shortened.length > 0
              ? `${shortened.length} task${shortened.length === 1 ? "" : "s"} should be done sooner than the manufacturer's plan.`
              : "No task needs to be done sooner than the manufacturer's plan."}
          </p>
        </div>

        {/* Legend: the key to the two looks */}
        <dl className="grid shrink-0 gap-2 sm:grid-cols-2">
          <div className="flex items-center gap-2.5 rounded-md border border-border px-3 py-2">
            <span className={cn("h-3 w-8 shrink-0 rounded-full", MANUFACTURER_BAR)} aria-hidden />
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium">
                <Factory className="size-3.5" strokeWidth={1.75} /> Manufacturer
              </dt>
              <dd className="text-[11px] text-muted-foreground">fixed service plan</dd>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-md border border-primary/40 px-3 py-2">
            <span className={cn("h-3 w-8 shrink-0 rounded-full", MODEL_BAR)} aria-hidden />
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-primary">
                <BrainCircuit className="size-3.5" strokeWidth={1.75} /> Model
              </dt>
              <dd className="text-[11px] text-muted-foreground">for this turbine</dd>
            </div>
          </div>
        </dl>
      </header>


      {shown.length > 0 && (
      <ul className="flex flex-col divide-y divide-border">
        {shown.map((row) => {
          const d = difference(row);
          const max = Math.max(row.manufacturerIntervalDays, row.modelIntervalDays);
          return (
            <li
              key={row.id}
              className="grid gap-3 py-4 first:pt-1 last:pb-1 sm:grid-cols-[1fr_auto] xl:grid-cols-[200px_1fr_160px] xl:items-center xl:gap-5"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-medium">{row.task}</div>
                <div className="text-xs text-muted-foreground">
                  {PART_BY_ID.get(row.component)?.name}
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 sm:row-start-2 xl:col-span-1 xl:col-start-2 xl:row-start-1">
                <IntervalBar
                  source="manufacturer"
                  days={row.manufacturerIntervalDays}
                  max={max}
                  nextDue={addDays(row.lastDone, row.manufacturerIntervalDays)}
                  today={today}
                />
                <IntervalBar
                  source="model"
                  days={row.modelIntervalDays}
                  max={max}
                  nextDue={addDays(row.lastDone, row.modelIntervalDays)}
                  today={today}
                />
                <p className="text-[11px] text-pretty text-muted-foreground">
                  <span className="text-primary">Model:</span> {row.reason}
                </p>
              </div>

              <div className={cn("flex flex-col sm:col-start-2 sm:row-start-1 sm:items-end sm:text-right xl:col-start-3", d.className)}>
                <span className="text-[11px] text-muted-foreground">Model vs manufacturer</span>
                <span className="flex items-center gap-1 font-mono text-sm font-semibold tabular-nums">
                  {d.icon}
                  {d.label}
                </span>
                <span className="font-mono text-[11px] tabular-nums">{d.detail}</span>
              </div>
            </li>
          );
        })}
      </ul>
      )}

      {hidden > 0 && (
        <Button variant="outline" size="sm" className="w-fit" onClick={() => setShowAll((v) => !v)}>
          {showAll
            ? "Show only tasks to do sooner"
            : `Show ${hidden} task${hidden === 1 ? "" : "s"} that follow or exceed the manufacturer plan`}
        </Button>
      )}

      <p className="text-[11px] text-muted-foreground">
        Next date = date last done + interval. Manufacturer intervals are placeholders until the
        values from the OEM service manual are added.
      </p>
    </section>
  );
}
