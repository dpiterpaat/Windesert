import type { CaseStudy } from "@/data/types";

const W = 800;
const H = 260;
const PAD = { l: 40, r: 12, t: 12, b: 26 };
const DAY = 86_400_000;

/** Measured vs predicted for the case's sensor, with 2σ/3σ bands and event markers. */
export function MeasuredChart({ c }: { c: CaseStudy }) {
  const predStart = new Date(c.predStart).getTime();
  // Show the run-up: 90 days before the prediction rows start, to the end of the data.
  const from = predStart - 90 * DAY;
  const pts = c.series
    .map((p) => ({ t: new Date(p.t).getTime(), m: p.m, p: p.p }))
    .filter((p) => p.t >= from);
  if (pts.length < 2) return <p className="text-sm text-muted-foreground">No data in this window.</p>;

  const t0 = pts[0].t;
  const t1 = pts[pts.length - 1].t;
  const vals = pts.flatMap((p) => [p.m, p.p, p.p == null ? null : p.p + 3 * c.sigma]).filter((v): v is number => v != null);
  const lo = Math.floor(Math.min(...vals) - 2);
  const hi = Math.ceil(Math.max(...vals) + 2);
  const x = (t: number) => PAD.l + ((t - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);

  const line = (get: (p: (typeof pts)[number]) => number | null) => {
    let d = "";
    let pen = false;
    for (const p of pts) {
      const v = get(p);
      if (v == null) {
        pen = false;
        continue;
      }
      d += `${pen ? "L" : "M"}${x(p.t).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    }
    return d;
  };

  const marker = (iso: string | null | undefined) => (iso ? x(new Date(iso).getTime()) : null);
  const evStart = marker(c.eventStart);
  const evEnd = marker(c.eventEnd);
  const alertX = marker(c.alert?.time);
  const alarmX = marker(c.alarm?.time);
  const ticks = Array.from({ length: 5 }, (_, i) => t0 + ((t1 - t0) * i) / 4);
  const yTicks = Array.from({ length: 4 }, (_, i) => lo + ((hi - lo) * i) / 3);

  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${c.sensor}: measured versus predicted`}
      >
        {evStart != null && evEnd != null && (
          <rect x={evStart} y={PAD.t} width={Math.max(evEnd - evStart, 2)} height={H - PAD.t - PAD.b} className="fill-status-critical/10" />
        )}
        <line x1={x(predStart)} x2={x(predStart)} y1={PAD.t} y2={H - PAD.b} className="stroke-muted-foreground" strokeDasharray="3 3" />
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="stroke-border" />
            <text x={PAD.l - 6} y={y(v) + 3} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">
              {v.toFixed(0)}
            </text>
          </g>
        ))}
        {ticks.map((t) => (
          <text key={t} x={x(t)} y={H - 8} textAnchor="middle" className="fill-muted-foreground font-mono text-[10px]">
            {new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" })}
          </text>
        ))}
        <path d={line((p) => (p.p == null ? null : p.p + 3 * c.sigma))} className="fill-none stroke-status-critical/70" strokeDasharray="4 3" />
        <path d={line((p) => (p.p == null ? null : p.p + 2 * c.sigma))} className="fill-none stroke-status-warning/70" strokeDasharray="4 3" />
        <path d={line((p) => p.p)} className="fill-none stroke-primary" strokeWidth={1.5} />
        <path d={line((p) => p.m)} className="fill-none stroke-foreground" strokeWidth={1.25} />
        {alertX != null && <line x1={alertX} x2={alertX} y1={PAD.t} y2={H - PAD.b} className="stroke-status-warning" strokeWidth={2} />}
        {alarmX != null && <line x1={alarmX} x2={alarmX} y1={PAD.t} y2={H - PAD.b} className="stroke-status-critical" strokeWidth={2} />}
      </svg>
      <figcaption className="flex flex-col gap-1 text-[11px] text-muted-foreground">
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <span><span className="text-foreground">━</span> measured</span>
          <span><span className="text-primary">━</span> predicted (normal behaviour)</span>
          <span><span className="text-status-warning">┅</span> alert band 2σ</span>
          <span><span className="text-status-critical">┅</span> alarm band 3σ</span>
          <span><span className="text-status-critical">▮</span> logged fault window</span>
          <span>┆ start of prediction period</span>
        </span>
        <span>
          {c.sensor}, °C, 6-hour means. Trained on {c.trainStart.slice(0, 10)} to {c.predStart.slice(0, 10)} (normal
          operation and idling rows), predicted from {c.predStart.slice(0, 10)}. σ = {c.sigma} °C from held-out training
          rows. Dates are CARE's anonymised dates.
        </span>
      </figcaption>
    </figure>
  );
}
