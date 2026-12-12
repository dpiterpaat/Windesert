import { useState } from "react";
import type { Turbine } from "@/data/types";
import { STATUS_CLASSES, formatMonth } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

const W = 600;
const H = 200;
const PAD_X = 6;
const PAD_Y = 10;
/** Below this health index the model recommends action */
const ACTION_THRESHOLD = 40;

const yFor = (v: number) => PAD_Y + (1 - v / 100) * (H - PAD_Y * 2);

/** Monotone cubic curve (Fritsch-Carlson): smooth, and never overshoots the data. */
function smoothPath(p: { x: number; y: number }[]) {
  const n = p.length;
  if (n < 2) return "";
  const m = p.slice(0, -1).map((a, i) => (p[i + 1].y - a.y) / (p[i + 1].x - a.x));
  const t = p.map((_, i) =>
    i === 0 ? m[0] : i === n - 1 ? m[n - 2] : m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2,
  );
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      t[i] = tau * a * m[i];
      t[i + 1] = tau * b * m[i];
    }
  }
  let d = `M ${p[0].x} ${p[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (p[i + 1].x - p[i].x) / 3;
    d += ` C ${p[i].x + dx} ${p[i].y + t[i] * dx}, ${p[i + 1].x - dx} ${p[i + 1].y - t[i + 1] * dx}, ${p[i + 1].x} ${p[i + 1].y}`;
  }
  return d;
}

export function HealthTrendPanel({ turbines, index }: { turbines: Turbine[]; index?: number }) {
  const months = turbines[0]?.healthTrend.map((p) => p.date) ?? [];
  const [active, setActive] = useState(months.length - 1);
  const step = (W - PAD_X * 2) / Math.max(1, months.length - 1);
  const xFor = (i: number) => PAD_X + i * step;
  const activeX = (xFor(active) / W) * 100;

  return (
    <Panel
      title="Main bearing health trend"
      aside={<span className="font-mono">{formatMonth(months[active])} 2026</span>}
      index={index}
    >
      <div className="flex h-full flex-col">
        <div className="flex min-h-0 flex-1 gap-1.5">
          <div className="flex flex-col justify-between py-1 font-mono text-[10px] text-muted-foreground">
            <span>100</span>
            <span>50</span>
            <span>0</span>
          </div>
          <div className="relative min-h-0 flex-1">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible"
              role="img"
              aria-label="Monthly main bearing health index per turbine"
            >
              {[25, 50, 75].map((v) => (
                <line
                  key={v}
                  x1={PAD_X}
                  x2={W - PAD_X}
                  y1={yFor(v)}
                  y2={yFor(v)}
                  className="stroke-border"
                  strokeDasharray="3 4"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <rect
                x={PAD_X}
                y={yFor(ACTION_THRESHOLD)}
                width={W - PAD_X * 2}
                height={yFor(0) - yFor(ACTION_THRESHOLD)}
                className="fill-status-critical/6"
              />
              <line
                x1={PAD_X}
                x2={W - PAD_X}
                y1={yFor(ACTION_THRESHOLD)}
                y2={yFor(ACTION_THRESHOLD)}
                className="stroke-status-critical/50"
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1={xFor(active)}
                x2={xFor(active)}
                y1={PAD_Y}
                y2={H - PAD_Y}
                className="stroke-primary/40"
                strokeDasharray="2 3"
                vectorEffect="non-scaling-stroke"
              />
              {turbines.map((t) => (
                <path
                  key={t.id}
                  d={smoothPath(t.healthTrend.map((p, i) => ({ x: xFor(i), y: yFor(p.value) })))}
                  fill="none"
                  strokeWidth={t.status === "critical" ? 2.25 : 1.5}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className={STATUS_CLASSES[t.status].stroke}
                />
              ))}
            </svg>
            <span className="pointer-events-none absolute left-1 font-mono text-[9px] text-status-critical/80" style={{ top: `calc(${(yFor(ACTION_THRESHOLD) / H) * 100}% + 2px)` }}>
              action threshold
            </span>
            {/* Hover targets, one per month */}
            <div className="absolute inset-0 flex">
              {months.map((m, i) => (
                <button
                  key={m}
                  type="button"
                  aria-label={`Show ${formatMonth(m)}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onClick={() => setActive(i)}
                  className="h-full flex-1 cursor-crosshair opacity-0"
                />
              ))}
            </div>
            {/* Values at the active month */}
            <div
              className={cn(
                "pointer-events-none absolute top-0 flex min-w-[76px] flex-col gap-0.5 rounded-md border border-border bg-popover/95 px-1.5 py-1 shadow-md",
                activeX > 50 ? "-translate-x-[calc(100%+8px)]" : "translate-x-2",
              )}
              style={{ left: `${activeX}%` }}
            >
              {turbines.map((t) => (
                <div key={t.id} className="flex items-center gap-1.5 font-mono text-[10px] whitespace-nowrap">
                  <span className={cn("size-1.5 rounded-full", STATUS_CLASSES[t.status].dot)} />
                  <span className="text-muted-foreground">{t.id.toUpperCase()}</span>
                  <span className="ml-auto tabular-nums">{t.healthTrend[active].value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-between pt-1.5 pl-6 font-mono text-[10px] text-muted-foreground">
          {months.map((m, i) =>
            i % 2 === 0 || i === months.length - 1 ? (
              <span key={m} className={cn(i === active && "text-primary")}>
                {formatMonth(m)}
              </span>
            ) : null,
          )}
        </div>
      </div>
    </Panel>
  );
}
