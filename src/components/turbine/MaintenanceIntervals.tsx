import { useState, type CSSProperties, type ReactNode } from "react";
import { ArrowDown, ArrowUp, BrainCircuit, Equal, Factory } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MaintenanceInterval, Turbine } from "@/data/types";
import { formatDays } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PART_BY_ID } from "./parts";

// Two fixed looks, used everywhere in this section, so the source of a date is never in doubt:
// manufacturer = hatched gray with a factory icon, model = solid light bar with a model icon.
const MANUFACTURER_BAR =
  "border border-muted-foreground/60 bg-[repeating-linear-gradient(135deg,color-mix(in_oklch,var(--muted-foreground)_55%,transparent)_0_2px,transparent_2px_6px)]";
const MODEL_BAR = "bg-primary";

/** Model dates this close are shown as urgent. */
const URGENT_DAYS = 14;

const DAY_MS = 86_400_000;
const addDays = (iso: string, days: number) =>
  new Date(Date.parse(iso) + days * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** "26 Dec", with the year only when it is not this year. */
const formatDate = (iso: string, today: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: iso.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });

interface Row extends MaintenanceInterval {
  manufacturerNextDue: string;
  /** Model date minus manufacturer date, in days. Negative = the model wants it sooner. */
  shiftDays: number;
}

interface Difference {
  label: string;
  detail: string;
  className: string;
  icon: ReactNode;
}

function difference(row: Row, today: string): Difference {
  const d = row.shiftDays;
  if (d === 0) {
    return {
      label: "Same date",
      detail: "model agrees",
      className: "text-muted-foreground",
      icon: <Equal className="size-3.5" strokeWidth={2} />,
    };
  }
  if (d < 0) {
    const urgent = daysBetween(today, row.modelNextDue) <= URGENT_DAYS;
    return {
      label: `${formatDays(-d)} earlier`,
      detail: "than the manufacturer date",
      className: urgent ? "text-status-critical" : "text-status-warning",
      icon: <ArrowDown className="size-3.5" strokeWidth={2} />,
    };
  }
  return {
    label: `${formatDays(d)} later`,
    detail: "than the manufacturer date",
    className: "text-muted-foreground",
    icon: <ArrowUp className="size-3.5" strokeWidth={2} />,
  };
}

function SourceTag({ source }: { source: "manufacturer" | "model" }) {
  const isModel = source === "model";
  const Icon = isModel ? BrainCircuit : Factory;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[11px] font-medium",
        isModel ? "text-primary" : "text-muted-foreground",
      )}
    >
      <Icon className="size-3.5 shrink-0" strokeWidth={1.75} />
      {isModel ? "Model" : "Manufacturer"}
    </span>
  );
}

/** One source's next date: a bar for the time left from today, the date, and how it repeats. */
function NextDateBar({
  source,
  due,
  max,
  today,
  note,
}: {
  source: "manufacturer" | "model";
  due: string;
  max: number;
  today: string;
  note: string;
}) {
  const left = daysBetween(today, due);
  const overdue = left < 0;
  return (
    <div className="grid grid-cols-[104px_1fr] items-center gap-x-3 gap-y-1 sm:grid-cols-[104px_1fr_auto]">
      <SourceTag source={source} />
      <div className="h-3 rounded-full bg-muted/60">
        <div
          className={cn("h-full rounded-full", source === "model" ? MODEL_BAR : MANUFACTURER_BAR)}
          style={{ width: `${Math.max(3, (Math.max(0, left) / max) * 100)}%` }}
        />
      </div>
      <div className="col-span-2 flex items-baseline gap-2 font-mono text-[13px] whitespace-nowrap tabular-nums sm:col-span-1 sm:col-start-3 sm:min-w-[250px]">
        <span
          className={cn(
            "font-semibold",
            overdue ? "text-status-critical" : source === "model" ? "text-primary" : "text-foreground",
          )}
        >
          {overdue ? `overdue ${formatDays(-left)}` : left === 0 ? "today" : `in ${formatDays(left)}`}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {formatDate(due, today)} · {note}
        </span>
      </div>
    </div>
  );
}

export function MaintenanceIntervals({ turbine }: { turbine: Turbine }) {
  // Read the clock once per mount, not on every render.
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const [showAll, setShowAll] = useState(false);

  const rows: Row[] = turbine.maintenanceIntervals.map((r) => {
    const manufacturerNextDue = addDays(r.lastDone, r.manufacturerIntervalDays);
    return { ...r, manufacturerNextDue, shiftDays: daysBetween(manufacturerNextDue, r.modelNextDue) };
  });
  // Only tasks the model wants done sooner need the operator's attention. Soonest model date first.
  const sooner = rows
    .filter((r) => r.shiftDays < 0)
    .sort((a, b) => a.modelNextDue.localeCompare(b.modelNextDue));
  const shown = showAll ? rows : sooner;
  const hidden = rows.length - sooner.length;

  return (
    <section
      aria-labelledby="intervals-heading"
      style={{ "--enter-delay": "240ms" } as CSSProperties}
      className="enter-up flex flex-col gap-4 rounded-md border border-border bg-card p-4 sm:p-5"
    >
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id="intervals-heading" className="text-base font-semibold tracking-tight">
            Next maintenance: manufacturer vs model
          </h2>
          <p className="max-w-[62ch] text-sm text-pretty text-muted-foreground">
            {sooner.length > 0
              ? `The model recommends doing ${sooner.length} task${sooner.length === 1 ? "" : "s"} earlier than the manufacturer's plan.`
              : "The model does not recommend doing any task earlier than the manufacturer's plan."}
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
              <dd className="text-[11px] text-muted-foreground">fixed interval, repeats</dd>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-md border border-primary/40 px-3 py-2">
            <span className={cn("h-3 w-8 shrink-0 rounded-full", MODEL_BAR)} aria-hidden />
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-primary">
                <BrainCircuit className="size-3.5" strokeWidth={1.75} /> Model
              </dt>
              <dd className="text-[11px] text-muted-foreground">one date, from current condition</dd>
            </div>
          </div>
        </dl>
      </header>

      {shown.length > 0 && (
        <ul className="flex flex-col divide-y divide-border">
          {shown.map((row) => {
            const d = difference(row, today);
            const max = Math.max(
              1,
              daysBetween(today, row.manufacturerNextDue),
              daysBetween(today, row.modelNextDue),
            );
            return (
              <li
                key={row.id}
                className="grid gap-3 py-4 first:pt-1 last:pb-1 sm:grid-cols-[1fr_auto] xl:grid-cols-[200px_1fr_170px] xl:items-center xl:gap-5"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium">{row.task}</div>
                  <div className="text-xs text-muted-foreground">{PART_BY_ID.get(row.component)?.name}</div>
                </div>

                <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 sm:row-start-2 xl:col-span-1 xl:col-start-2 xl:row-start-1">
                  <NextDateBar
                    source="manufacturer"
                    due={row.manufacturerNextDue}
                    max={max}
                    today={today}
                    note={`repeats every ${formatDays(row.manufacturerIntervalDays)}`}
                  />
                  <NextDateBar source="model" due={row.modelNextDue} max={max} today={today} note="next time only" />
                  <p className="text-[11px] text-pretty text-muted-foreground">
                    <span className="text-primary">Model:</span> {row.reason}
                  </p>
                </div>

                <div
                  className={cn(
                    "flex flex-col sm:col-start-2 sm:row-start-1 sm:items-end sm:text-right xl:col-start-3",
                    d.className,
                  )}
                >
                  <span className="text-[11px] text-muted-foreground">Model vs manufacturer</span>
                  <span className="flex items-center gap-1 font-mono text-sm font-semibold tabular-nums">
                    {d.icon}
                    {d.label}
                  </span>
                  <span className="text-[11px]">{d.detail}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {hidden > 0 && (
        <Button variant="outline" size="sm" className="w-fit" onClick={() => setShowAll((v) => !v)}>
          {showAll
            ? "Show only tasks to do earlier"
            : `Show ${hidden} task${hidden === 1 ? "" : "s"} on or after the manufacturer date`}
        </Button>
      )}

      <p className="text-[11px] text-pretty text-muted-foreground">
        The model gives one date for the next time, from the turbine's condition today, and moves it
        when new data arrives. It does not change the manufacturer's interval. Manufacturer intervals
        are placeholders until the values from the OEM service manual are added.
      </p>
    </section>
  );
}
