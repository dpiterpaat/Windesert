import { FAILURE_MODE_LABELS } from "@/data/turbines";
import type { FailureModeId, Turbine } from "@/data/types";
import { STATUS_CLASSES, formatPercent, probabilityStatus } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

/** A mode counts as "detected" on a turbine at or above this probability */
const DETECTED = 0.25;

export function FailureModesPanel({ turbines, index }: { turbines: Turbine[]; index?: number }) {
  const rows = (Object.keys(FAILURE_MODE_LABELS) as FailureModeId[])
    .map((mode) => {
      const probs = turbines.map(
        (t) => t.failureModes.find((f) => f.mode === mode)?.probability ?? 0,
      );
      return {
        mode,
        max: Math.max(...probs),
        detectedOn: probs.filter((p) => p >= DETECTED).length,
      };
    })
    .sort((a, b) => b.max - a.max);

  return (
    <Panel title="Failure modes detected" aside="highest probability" index={index}>
      <ul className="flex h-full flex-col justify-between gap-1 px-1.5">
        {rows.map((r) => {
          const c = STATUS_CLASSES[probabilityStatus(r.max)];
          return (
            <li key={r.mode} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="truncate">{FAILURE_MODE_LABELS[r.mode]}</span>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                  {r.detectedOn > 0 ? `${r.detectedOn} turbine${r.detectedOn > 1 ? "s" : ""} · ` : ""}
                  <span className={c.text}>{formatPercent(r.max)}</span>
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full", c.bg)}
                  style={{ width: `${Math.max(r.max * 100, 2)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
