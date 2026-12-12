import { useState } from "react";
import { Label } from "@/components/ui/label";
import type { CaseStudy } from "@/data/types";

// Day-ahead price, SE4 mean 2025 (Rebase / ENTSO-E). Sourced.
const PRICE_EUR_MWH = 62.8;
// Assumption: mean output while producing, as a share of rated power. (unverified)
const MEAN_LOAD = 0.3;

const eur = (v: number) =>
  v.toLocaleString("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

function Slider({
  id,
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-normal">
          {label} <span className="text-muted-foreground">(assumption)</span>
        </Label>
        <span className="font-mono text-xs tabular-nums">{format(value)}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
    </div>
  );
}

/** Operator card: template text from the pipeline plus an assumption-driven cost line. */
export function OperatorCard({ c }: { c: CaseStudy }) {
  // Placeholder defaults, not sourced (unverified): change with the sliders.
  const [planned, setPlanned] = useState(50_000);
  const [unplanned, setUnplanned] = useState(400_000);
  const [weeks, setWeeks] = useState(8);
  const [ratedMW, setRatedMW] = useState(3);

  const lostPerHour = ratedMW * MEAN_LOAD * PRICE_EUR_MWH;
  const lost = lostPerHour * 24 * 7 * weeks;
  const unplannedTotal = unplanned + lost;
  const lvl = c.alarm ?? c.alert;

  return (
    <section aria-label="Operator card" className="flex flex-col gap-3 rounded-2xl border border-border bg-card/60 p-4">
      <header className="flex flex-col gap-1">
        <h2 className="text-base font-semibold tracking-tight">Operator card</h2>
        <p className="text-xs text-muted-foreground">
          {lvl ? `${lvl.component} · ${c.alarm ? "alarm" : "alert"} on ${lvl.sensor}` : `No alert · ${c.sensor}`}
          {c.peakResidualC != null && ` · peak ${c.peakResidualC.toFixed(1)} °C above expected`}
          {lvl && (c.alarmDays ?? c.alertDays) != null && ` · for about ${c.alarmDays ?? c.alertDays} days`}
        </p>
      </header>
      <p className="text-sm text-pretty">{c.operatorCard.text}</p>
      <p className="text-[11px] text-muted-foreground">
        {c.operatorCard.generatedBy === "claude"
          ? "Written by Claude from the alarm data."
          : "Template text generated from the alarm data (no LLM)."}{" "}
        Logged event: {c.eventDescription}.
      </p>

      <div className="flex flex-col gap-3 border-t border-border pt-3">
        <h3 className="text-xs font-medium">Cost of acting now vs waiting for failure</h3>
        <Slider id="planned" label="Planned repair now" value={planned} min={10_000} max={200_000} step={5_000} onChange={setPlanned} format={eur} />
        <Slider id="unplanned" label="Unplanned gearbox replacement (crane, parts)" value={unplanned} min={100_000} max={1_000_000} step={25_000} onChange={setUnplanned} format={eur} />
        <Slider id="weeks" label="Weeks of downtime if it fails" value={weeks} min={1} max={26} step={1} onChange={setWeeks} format={(v) => `${v} wk`} />
        <Slider id="rated" label="Rated power" value={ratedMW} min={1} max={8} step={0.5} onChange={setRatedMW} format={(v) => `${v} MW`} />
        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-md border border-border p-2.5">
            <dt className="text-muted-foreground">Planned repair now</dt>
            <dd className="mt-0.5 font-mono text-lg font-semibold text-status-healthy tabular-nums">{eur(planned)}</dd>
          </div>
          <div className="rounded-md border border-border p-2.5">
            <dt className="text-muted-foreground">Unplanned replacement + {weeks} wk lost production</dt>
            <dd className="mt-0.5 font-mono text-lg font-semibold text-status-critical tabular-nums">{eur(unplannedTotal)}</dd>
          </div>
        </dl>
        <p className="text-[11px] text-pretty text-muted-foreground">
          Lost production = rated power × {Math.round(MEAN_LOAD * 100)}% mean load (assumption) × {PRICE_EUR_MWH} EUR/MWh
          (SE4 day-ahead mean 2025, Rebase / ENTSO-E) ≈ {eur(lostPerHour)} per hour, {eur(lost)} in total. Typical
          downtime per gearbox failure: about 37 h (Dao et al. 2025, EDP farm); a full gearbox replacement takes far
          longer. Repair costs are placeholders, not sourced.
        </p>
      </div>
    </section>
  );
}
