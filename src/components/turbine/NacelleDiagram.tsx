// 2D side view of the nacelle in a SCADA / ISA-101 "high-performance HMI" style:
// flat gray equipment, thin outlines, ISA instrument bubbles with data blocks,
// and color used only for abnormal states. Rotor on the right, shaft axis at y = 250.
import { useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import type { HealthStatus, Turbine } from "@/data/types";
import { STATUS_META } from "@/data/turbines";
import { alarmComponent, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BreakdownMode, PartId } from "./parts";

const VIEWBOX = "10 10 1110 470";

/** Horizontal (and cover vertical) moves in the exploded view, in drawing units */
const EXPLODE: Record<PartId | "rotor" | "cover", [number, number]> = {
  generator: [-90, 0],
  gearbox: [-40, 0],
  "main-shaft": [50, 0],
  "main-bearing": [90, 0],
  rotor: [110, 0],
  cover: [0, -30],
};

const ABNORMAL: HealthStatus[] = ["warning", "critical"];

const STATUS_TEXT: Record<HealthStatus, string> = {
  healthy: "fill-status-healthy",
  monitor: "fill-status-monitor",
  warning: "fill-status-warning",
  critical: "fill-status-critical",
};
const STATUS_STROKE: Record<HealthStatus, string> = {
  healthy: "stroke-status-healthy",
  monitor: "stroke-status-monitor",
  warning: "stroke-status-warning",
  critical: "stroke-status-critical",
};

interface DiagramProps {
  turbine: Turbine;
  focus: PartId | null;
  mode: BreakdownMode;
  reducedMotion: boolean;
  onHover: (id: PartId | null) => void;
  onSelect: (id: PartId | null) => void;
}

export function NacelleDiagram({
  turbine,
  focus,
  mode,
  reducedMotion,
  onHover,
  onSelect,
}: DiagramProps) {
  const exploded = mode === "exploded";
  const scroller = useRef<HTMLDivElement>(null);

  // On narrow screens, open scrolled to the rotor end so the main bearing is in view.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);
  // The status belongs to the gearbox when the vibration model set it, else to the main bearing.
  const abnormal = ABNORMAL.includes(turbine.status);
  const bearingAlarm = abnormal && alarmComponent(turbine) === "main-bearing";
  const gearboxAlarm = abnormal && alarmComponent(turbine) === "gearbox";
  const vibration = turbine.vibrationCheck;

  /** Style for a moving, dimmable group */
  const groupStyle = (key: keyof typeof EXPLODE, partId: PartId | null): CSSProperties => {
    const [dx, dy] = exploded ? EXPLODE[key] : [0, 0];
    const dimmed = focus !== null && partId !== focus;
    const coverFade = key === "cover" && exploded ? 0.35 : 1;
    return {
      transform: `translate(${dx}px, ${dy}px)`,
      opacity: (dimmed ? 0.22 : 1) * coverFade,
      transition: reducedMotion
        ? "opacity 150ms ease"
        : "transform 500ms var(--ease-move), opacity 150ms ease",
    };
  };

  /** Pointer handlers for a hoverable part. Keyboard access is through the parts list. */
  const partProps = (id: PartId) => ({
    onPointerEnter: () => onHover(id),
    onPointerLeave: () => onHover(null),
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      onSelect(id);
    },
    className: "cursor-pointer",
  });

  /** Equipment shape classes: neutral gray, outlined in the accent when in focus */
  const shape = (id: PartId) =>
    cn(
      "stroke-[1.5] transition-[fill,stroke] duration-150",
      focus === id ? "fill-accent stroke-primary" : "fill-secondary stroke-muted-foreground",
    );
  const detail = (id: PartId) =>
    cn("fill-none stroke-1", focus === id ? "stroke-primary/70" : "stroke-muted-foreground/60");

  return (
    <div className="flex h-full flex-col">
      {/* SCADA title bar */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-2.5 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
        <span className="text-foreground">Nacelle drivetrain</span>
        <span>{turbine.id.toUpperCase()}</span>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn("size-2 rounded-full", turbine.operating ? "bg-status-healthy" : "bg-muted-foreground")}
          />
          {turbine.operating ? "Run" : "Stop"}
        </span>
        <span>
          {turbine.powerOutputMW.toFixed(1)} MW · {turbine.windSpeedMS.toFixed(1)} m/s
        </span>
        {abnormal ? (
          <span
            className={cn(
              "ml-auto flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5",
              turbine.status === "critical"
                ? "border-status-critical/40 text-status-critical"
                : "border-status-warning/40 text-status-warning",
            )}
          >
            <AlarmGlyph className="size-2.5" />
            ALM {gearboxAlarm ? "GB-VT" : "MB-VT"} {STATUS_META[turbine.status].label}
          </span>
        ) : (
          <span className="ml-auto">No active alarms</span>
        )}
      </div>

      {/* Below lg the drawing keeps a readable size and scrolls sideways, like a SCADA screen */}
      <div ref={scroller} className="min-h-0 flex-1 overflow-x-auto overscroll-x-contain">
      <svg
        viewBox={VIEWBOX}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`2D diagram of the nacelle drivetrain of ${turbine.name}`}
        className="h-full w-full min-w-[680px] select-none lg:min-w-0"
        onClick={() => onSelect(null)}
      >
        {/* Tower, yaw and bedplate: context, not hoverable */}
        <g style={groupStyle("cover", null)} className="pointer-events-none">
          <rect
            x={110}
            y={110}
            width={850}
            height={260}
            rx={36}
            className="fill-card/40 stroke-muted-foreground/50 stroke-1 [stroke-dasharray:6_4]"
          />
          {/* Anemometer and wind vane on the cover */}
          <line x1={150} y1={110} x2={150} y2={82} className="stroke-muted-foreground/60 stroke-1" />
          <line x1={140} y1={82} x2={162} y2={82} className="stroke-muted-foreground/60 stroke-1" />
        </g>
        <g style={groupStyle("cover", null)} className="pointer-events-none">
          <text x={124} y={128} className="fill-muted-foreground/70 font-mono text-[10px]">
            NACELLE COVER
          </text>
        </g>
        <g className="pointer-events-none" style={{ opacity: focus ? 0.22 : 1, transition: "opacity 150ms ease" }}>
          <polygon points="570,368 670,368 684,480 556,480" className="fill-secondary/50 stroke-muted-foreground/50 stroke-1" />
          <rect x={560} y={356} width={120} height={12} className="fill-secondary stroke-muted-foreground/60 stroke-1" />
          <polygon points="140,340 900,340 888,356 152,356" className="fill-secondary stroke-muted-foreground stroke-[1.5]" />
        </g>

        {/* Shaft centerline (dash-dot), as on a mechanical drawing */}
        <line
          x1={120}
          y1={250}
          x2={1010}
          y2={250}
          className="pointer-events-none stroke-muted-foreground/50 stroke-1 [stroke-dasharray:18_4_3_4]"
        />

        {/* D: Generator, with brake disc and coupling */}
        <g style={groupStyle("generator", "generator")} {...partProps("generator")}>
          <polygon points="140,250 180,180 320,180 320,320 180,320" className={shape("generator")} />
          {[200, 220, 240, 260, 280, 300].map((x) => (
            <line key={x} x1={x} y1={192} x2={x} y2={308} className={detail("generator")} />
          ))}
          <rect x={195} y={150} width={80} height={30} rx={2} className={shape("generator")} />
          <line x1={205} y1={165} x2={265} y2={165} className={detail("generator")} />
          <rect x={195} y={320} width={22} height={20} className={shape("generator")} />
          <rect x={283} y={320} width={22} height={20} className={shape("generator")} />
          <rect x={332} y={212} width={8} height={76} className={shape("generator")} />
          <rect x={340} y={239} width={40} height={22} className={shape("generator")} />
          <Instrument x={190} y={140} code="JT" to={[200, 180]} />
          <Instrument x={300} y={140} code="TT" to={[300, 180]} />
          <DataBlock x={140} y={20} tag="GEN-JT" value={`${turbine.powerOutputMW.toFixed(1)} MW`} bubble={[190, 128]} />
          <DataBlock x={250} y={20} tag="GEN-TT" value="n/a" muted bubble={[300, 128]} />
          <EquipmentTag x={230} letter="D" name="Generator" anchor={[230, 340]} active={focus === "generator"} />
        </g>

        {/* C: Gearbox (planetary stage symbol inside) */}
        <g style={groupStyle("gearbox", "gearbox")} {...partProps("gearbox")}>
          <polygon
            points="400,165 540,165 560,185 560,310 540,330 400,330 380,310 380,185"
            className={cn(shape("gearbox"), gearboxAlarm && focus !== "gearbox" && STATUS_STROKE[turbine.status])}
          />
          <circle cx={470} cy={250} r={50} className={detail("gearbox")} />
          <circle cx={470} cy={250} r={14} className={detail("gearbox")} />
          {[0, 120, 240].map((deg) => (
            <circle
              key={deg}
              cx={470 + 31 * Math.cos((deg * Math.PI) / 180)}
              cy={250 + 31 * Math.sin((deg * Math.PI) / 180)}
              r={11}
              className={detail("gearbox")}
            />
          ))}
          <rect x={400} y={330} width={24} height={10} className={shape("gearbox")} />
          <rect x={516} y={330} width={24} height={10} className={shape("gearbox")} />
          <Instrument x={470} y={140} code="VT" to={[470, 165]} alarm={gearboxAlarm ? turbine.status : undefined} />
          {vibration ? (
            <DataBlock
              x={420}
              y={20}
              tag="GB-VT"
              value={`${formatPercent(vibration.share.fused)} alarm`}
              bubble={[470, 128]}
              status={gearboxAlarm ? turbine.status : undefined}
            />
          ) : (
            <DataBlock x={420} y={20} tag="GB-VT" value="n/a" muted bubble={[470, 128]} />
          )}
          <EquipmentTag x={440} letter="C" name="Gearbox" anchor={[440, 340]} active={focus === "gearbox"} />
        </g>

        {/* B: Main shaft (tapered) with rotor flange */}
        <g style={groupStyle("main-shaft", "main-shaft")} {...partProps("main-shaft")}>
          <polygon points="560,226 880,214 880,286 560,274" className={shape("main-shaft")} />
          <rect x={880} y={190} width={16} height={120} className={shape("main-shaft")} />
          <EquipmentTag x={750} letter="B" name="Main shaft" anchor={[700, 278]} active={focus === "main-shaft"} />
        </g>

        {/* A: Main bearing (housing, bearing symbols, pedestal) */}
        <g style={groupStyle("main-bearing", "main-bearing")} {...partProps("main-bearing")}>
          <polygon points="752,308 824,308 834,340 742,340" className={shape("main-bearing")} />
          <rect
            x={760}
            y={192}
            width={56}
            height={116}
            rx={4}
            className={cn(
              shape("main-bearing"),
              bearingAlarm && focus !== "main-bearing" && STATUS_STROKE[turbine.status],
            )}
          />
          <BearingSymbol x={768} y={198} className={detail("main-bearing")} />
          <BearingSymbol x={768} y={284} className={detail("main-bearing")} />
          <Instrument x={735} y={160} code="TT" to={[760, 230]} />
          <Instrument x={788} y={150} code="VT" to={[788, 192]} alarm={bearingAlarm ? turbine.status : undefined} />
          <DataBlock
            x={660}
            y={20}
            tag="MB-TT"
            value={`${turbine.bearingTemperatureC.toFixed(1)} °C`}
            bubble={[735, 148]}
            status={bearingAlarm ? turbine.status : undefined}
          />
          <DataBlock
            x={790}
            y={20}
            tag="MB-VT"
            value={`${turbine.vibrationRmsMmS.toFixed(1)} mm/s`}
            bubble={[788, 138]}
            status={bearingAlarm ? turbine.status : undefined}
          />
          <EquipmentTag x={915} letter="A" name="Main bearing" anchor={[816, 330]} active={focus === "main-bearing"} />
        </g>

        {/* Rotor hub and blade roots: context */}
        <g style={groupStyle("rotor", null)} className="pointer-events-none">
          <g style={{ opacity: focus ? 0.22 : 1, transition: "opacity 150ms ease" }}>
            <path d="M896,196 H930 Q985,250 930,304 H896 Z" className="fill-secondary/60 stroke-muted-foreground/60 stroke-1" />
            <polygon points="915,196 925,40 945,44 935,198" className="fill-secondary/40 stroke-muted-foreground/50 stroke-1" />
            <polygon points="915,304 925,470 945,466 935,302" className="fill-secondary/40 stroke-muted-foreground/50 stroke-1" />
          </g>
        </g>
      </svg>
      </div>

      {/* Legend: what the symbols mean */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
        <Legend icon={<circle cx={7} cy={7} r={5.5} className="fill-none stroke-muted-foreground" />}>
          Instrument (VT vibration, TT temp, JT power)
        </Legend>
        <Legend
          icon={
            <>
              <rect x={1.5} y={3} width={11} height={8} className="fill-none stroke-muted-foreground" />
              <path d="M1.5,3 L12.5,11 M12.5,3 L1.5,11" className="stroke-muted-foreground" />
            </>
          }
        >
          Bearing
        </Legend>
        <Legend icon={<path d="M0,7 H6 M8,7 H9 M11,7 H14" className="stroke-muted-foreground" />}>Shaft axis</Legend>
        <Legend icon={<AlarmGlyph className="size-3.5 text-status-warning" />}>Alarm</Legend>
        <span className="ml-auto normal-case tracking-normal">Click a part to pin it</span>
      </div>
    </div>
  );
}

function Legend({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 shrink-0">
        {icon}
      </svg>
      {children}
    </span>
  );
}

/** ISA alarm marker: a diamond, so the alarm is shown by shape as well as color */
function AlarmGlyph({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 10 10" className={className}>
      <path d="M5,0.5 L9.5,5 L5,9.5 L0.5,5 Z" fill="currentColor" />
    </svg>
  );
}

function BearingSymbol({ x, y, className }: { x: number; y: number; className: string }) {
  return (
    <g className={className}>
      <rect x={x} y={y} width={40} height={18} />
      <path d={`M${x},${y} L${x + 40},${y + 18} M${x + 40},${y} L${x},${y + 18}`} />
    </g>
  );
}

/** ISA-5.1 instrument bubble with a line to the measuring point */
function Instrument({
  x,
  y,
  code,
  to,
  alarm,
}: {
  x: number;
  y: number;
  code: string;
  to: [number, number];
  alarm?: HealthStatus;
}) {
  return (
    <g>
      <line x1={x} y1={y + 12} x2={to[0]} y2={to[1]} className="stroke-muted-foreground/70 stroke-1" />
      <circle cx={x} cy={y} r={12} className={cn("fill-background stroke-1", alarm ? STATUS_STROKE[alarm] : "stroke-muted-foreground")} />
      <text x={x} y={y + 3.5} textAnchor="middle" className="fill-foreground font-mono text-[10px]">
        {code}
      </text>
    </g>
  );
}

/** SCADA data block: tag on top, live value and unit below */
function DataBlock({
  x,
  y,
  tag,
  value,
  bubble,
  status,
  muted,
}: {
  x: number;
  y: number;
  tag: string;
  value: string;
  bubble: [number, number];
  status?: HealthStatus;
  muted?: boolean;
}) {
  const width = 100;
  return (
    <g>
      <line x1={x + width / 2} y1={y + 44} x2={bubble[0]} y2={bubble[1]} className="stroke-muted-foreground/50 stroke-1 [stroke-dasharray:2_3]" />
      <rect
        x={x}
        y={y}
        width={width}
        height={44}
        rx={3}
        className={cn("fill-background stroke-1", status ? STATUS_STROKE[status] : "stroke-border")}
      />
      <text x={x + 8} y={y + 15} className="fill-muted-foreground font-mono text-[10px]">
        {tag}
      </text>
      {status && (
        <path
          d={`M${x + width - 12},${y + 6} l5,5 l-5,5 l-5,-5 Z`}
          className={STATUS_TEXT[status]}
        />
      )}
      <text
        x={x + 8}
        y={y + 35}
        className={cn(
          "font-mono text-[15px] tabular-nums",
          status ? STATUS_TEXT[status] : muted ? "fill-muted-foreground" : "fill-foreground",
        )}
      >
        {value}
      </text>
    </g>
  );
}

/** Equipment tag below the drawing: letter + name, with a leader to the part */
function EquipmentTag({
  x,
  letter,
  name,
  anchor,
  active,
}: {
  x: number;
  letter: string;
  name: string;
  anchor: [number, number];
  active: boolean;
}) {
  const width = 150;
  const y = 412;
  return (
    <g>
      <line x1={x} y1={y} x2={anchor[0]} y2={anchor[1]} className={cn("stroke-1", active ? "stroke-primary" : "stroke-muted-foreground/60")} />
      <circle cx={anchor[0]} cy={anchor[1]} r={3} className="fill-primary" />
      <rect
        x={x - width / 2}
        y={y}
        width={width}
        height={26}
        rx={3}
        className={cn("fill-background stroke-1 transition-[stroke] duration-150", active ? "stroke-primary" : "stroke-border")}
      />
      <text x={x - width / 2 + 10} y={y + 17} className="fill-primary font-mono text-[11px]">
        {letter}
      </text>
      <text x={x - width / 2 + 26} y={y + 17} className="fill-foreground font-mono text-[11px] uppercase">
        {name}
      </text>
    </g>
  );
}
