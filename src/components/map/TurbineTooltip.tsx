import { MousePointerClick } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";
import { FAILURE_MODE_LABELS, STATUS_META } from "@/data/turbines";
import type { Turbine } from "@/data/types";
import { cn } from "@/lib/utils";
import { STATUS_DOT, STATUS_TEXT } from "./status-classes";

interface TurbineTooltipProps {
  turbine: Turbine | null;
  ref?: Ref<HTMLDivElement>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

/**
 * Hover card that follows the pointer. Always mounted so it can fade out with its last
 * content; the parent moves it with a transform (no React render per pointer move).
 */
export function TurbineTooltip({ turbine, ref }: TurbineTooltipProps) {
  // Keep the last turbine so the card fades out with content instead of going blank.
  const [shown, setShown] = useState(turbine);
  if (turbine && turbine !== shown) setShown(turbine);
  const t = turbine ?? shown;

  const topMode = t ? [...t.failureModes].sort((a, b) => b.probability - a.probability)[0] : undefined;

  return (
    <div
      ref={ref}
      aria-hidden={!turbine}
      className={cn(
        "pointer-events-none absolute top-0 left-0 z-20 w-72 rounded-xl border border-border bg-popover/95 p-3 text-xs text-popover-foreground shadow-xl backdrop-blur-md transition-opacity duration-150 ease-snappy",
        turbine ? "opacity-100" : "opacity-0",
      )}
    >
      {t && (
        <>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm leading-tight font-medium">{t.name}</p>
            <span className={cn("flex shrink-0 items-center gap-1.5 font-medium", STATUS_TEXT[t.status])}>
              <span aria-hidden className={cn("size-1.5 rounded-full", STATUS_DOT[t.status])} />
              {STATUS_META[t.status].label}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {t.model}
            {!t.operating && " · Rotor stopped"}
          </p>

          {t.caseStudy ? (
            <dl className="mt-2.5 space-y-1.5 border-t border-border pt-2.5">
              <Row label="Logged event">{t.caseStudy.eventDescription}</Row>
              <Row label="Model">
                {t.caseStudy.alarm
                  ? "Alarm"
                  : t.caseStudy.alert
                    ? t.caseStudy.eventLabel === "normal" ? "Alert (false alert)" : "Alert"
                    : t.caseStudy.eventLabel === "anomaly" ? "No alert (missed)" : "No alert"}
              </Row>
              <Row label="Sensor">{t.caseStudy.sensor}</Row>
            </dl>
          ) : (
          <dl className="mt-2.5 space-y-1.5 border-t border-border pt-2.5">
            <Row label="Main bearing health">
              <span className={cn("font-mono font-medium tabular-nums", STATUS_TEXT[t.status])}>
                {t.bearingHealth}
              </span>
              <span className="font-mono text-muted-foreground tabular-nums">/100</span>
            </Row>
            <Row label="Remaining useful life">
              <span className="font-mono tabular-nums">{t.remainingUsefulLifeDays.toLocaleString("en-US")}</span>
              <span className="text-muted-foreground"> days</span>
            </Row>
            {topMode && (
              <Row label="Top failure mode">
                <span>{FAILURE_MODE_LABELS[topMode.mode]}</span>{" "}
                <span className="font-mono text-muted-foreground tabular-nums">
                  {Math.round(topMode.probability * 100)}%
                </span>
              </Row>
            )}
          </dl>
          )}

          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <MousePointerClick aria-hidden className="size-3.5" />
            Click to inspect
          </p>
        </>
      )}
    </div>
  );
}
