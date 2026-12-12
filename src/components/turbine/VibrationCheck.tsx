import type { CSSProperties } from "react";
import { BrainCircuit } from "lucide-react";
import { STATUS_META } from "@/data/turbines";
import type { Turbine, VibrationDetector } from "@/data/types";
import { VIBRATION } from "@/data/vibration";
import { STATUS_CLASSES, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

const DETECTORS: { id: VibrationDetector; label: string; detail: string }[] = [
  { id: "q", label: "Q", detail: "Reconstruction error" },
  { id: "t2", label: "T²", detail: "Hotelling statistic" },
  { id: "sofm", label: "SOFM", detail: "Self-organising map" },
  { id: "fused", label: "Fused", detail: "2 of 3 agree" },
];

/** The gearbox vibration model's result for one turbine, with the data it came from and its limits. */
export function VibrationCheck({ turbine }: { turbine: Turbine }) {
  const check = turbine.vibrationCheck;
  if (!check) return null;
  const c = STATUS_CLASSES[check.status];
  const e = VIBRATION.evaluation;
  const alarmed = check.status === "critical" || check.status === "warning";
  const damaged = check.recordingFrom === "damaged";
  const outcome =
    alarmed === damaged ? "Correct" : alarmed ? "False alarm" : "Missed";

  return (
    <section
      aria-labelledby="vibration-heading"
      style={{ "--enter-delay": "160ms" } as CSSProperties}
      className="enter-up flex flex-col gap-4 rounded-md border border-border bg-card p-4 sm:p-5"
    >
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="vibration-heading" className="text-base font-semibold tracking-tight">
            Gearbox vibration: model check
          </h2>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary">
            <BrainCircuit className="size-3.5" strokeWidth={1.75} /> Model
          </span>
        </div>
        <p className="max-w-[72ch] text-sm text-pretty text-muted-foreground">{VIBRATION.dataNote}</p>
      </header>

      <div className={cn("flex overflow-hidden rounded-md border", c.border)}>
        <span aria-hidden className={cn("w-1 shrink-0", c.bg)} />
        <div className="flex flex-col gap-1 px-3 py-2.5">
          <span className={cn("text-sm font-semibold", c.text)}>{STATUS_META[check.status].label}</span>
          <p className="text-sm text-pretty">{check.diagnosis}</p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-4">
        {DETECTORS.map((d) => {
          const persistent = check.longestRunS[d.id] >= VIBRATION.persistS;
          return (
            <div key={d.id} className="bg-card px-4 py-3">
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                {d.label} · {d.detail}
              </dt>
              <dd
                className={cn(
                  "mt-0.5 font-mono text-lg font-semibold tabular-nums",
                  persistent && (d.id === "fused" ? STATUS_CLASSES.critical.text : STATUS_CLASSES.monitor.text),
                )}
              >
                {formatPercent(check.share[d.id])}
              </dd>
              <dd className="font-mono text-[11px] text-muted-foreground tabular-nums">
                of {check.seconds} s in alarm · longest {check.longestRunS[d.id]} s
              </dd>
            </div>
          );
        })}
      </dl>

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">Recording</dt>
          <dd>
            NREL GRC {check.recording}, {check.recordingFrom} test gearbox
          </dd>
        </div>
        <div>
          <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">Against the truth</dt>
          <dd className={cn(outcome !== "Correct" && STATUS_CLASSES.warning.text)}>
            {outcome}, held out in fold {check.heldOutFold} of {e.folds}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">Held-out test</dt>
          <dd>
            {e.damagedAlarmed} of {e.damaged} damaged and {e.healthyAlarmed} of {e.healthy} healthy recordings
            alarmed
          </dd>
        </div>
      </dl>

      <p className="border-t border-border pt-3 text-xs text-pretty text-muted-foreground">
        {VIBRATION.method} {VIBRATION.source} {VIBRATION.limits} Data: U.S. DOE / NREL.
      </p>
    </section>
  );
}
